"use client";

import { FirebaseApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getFirestore,
  onSnapshot,
  setDoc,
  waitForPendingWrites,
} from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";

/** If the Stripe extension never writes `url`/`error`, the UI would spin forever without a cap. */
const CHECKOUT_SESSION_TIMEOUT_MS = 120_000;

function inferPlanTierFromPriceId(priceId: string): "basic" | "premium" | null {
  const basicPriceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_BASIC?.trim();
  const premiumPriceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_ID?.trim();
  if (basicPriceId && priceId === basicPriceId) return "basic";
  if (premiumPriceId && priceId === premiumPriceId) return "premium";
  return null;
}

function isPrivateLanHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === "localhost" || h === "127.0.0.1") return false;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  return /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(h);
}

/**
 * Stripe Checkout often rejects success_url / cancel_url on private LAN IPs (e.g. 192.168.x.x).
 * Use NEXT_PUBLIC_STRIPE_CHECKOUT_ORIGIN when set; otherwise map LAN → 127.0.0.1 with same port
 * (works when the browser runs on the same machine as Next). For checkout from another device on
 * Wi‑Fi, set NEXT_PUBLIC_STRIPE_CHECKOUT_ORIGIN to an https tunnel URL (e.g. ngrok).
 */
function resolveCheckoutOrigin(): string {
  const fromEnv =
    typeof process !== "undefined"
      ? process.env.NEXT_PUBLIC_STRIPE_CHECKOUT_ORIGIN?.trim()
      : undefined;
  if (fromEnv) return fromEnv.replace(/\/$/, "");

  if (typeof window === "undefined") return "";

  const { hostname, port } = window.location;
  if (isPrivateLanHost(hostname)) {
    const p = port ? `:${port}` : "";
    if (typeof console !== "undefined" && typeof console.warn === "function") {
      console.warn(
        "[Stripe] Using http://127.0.0.1" +
          p +
          " for checkout return URLs (Stripe rejects many LAN hosts). Open the app via that URL on this machine, or set NEXT_PUBLIC_STRIPE_CHECKOUT_ORIGIN to an https tunnel for phones."
      );
    }
    return `http://127.0.0.1${p}`;
  }
  return window.location.origin;
}

export type GetCheckoutUrlOptions = {
  /** Override default 60s wait (e.g. dev diagnostics). */
  timeoutMs?: number;
};

export const getCheckoutUrl = async (
  app: FirebaseApp,
  priceId: string,
  options?: GetCheckoutUrlOptions
): Promise<string> => {
  const timeoutMs = options?.timeoutMs ?? CHECKOUT_SESSION_TIMEOUT_MS;
  const auth = getAuth(app);
  if (typeof auth.authStateReady === "function") {
    await auth.authStateReady();
  }
  const userId = auth.currentUser?.uid;
  if (!userId) throw new Error("User is not authenticated");

  const db = getFirestore(app);

  // Stripe Firebase extension expects a customer doc; syncing email helps Checkout / Customer creation.
  await setDoc(
    doc(db, "customers", userId),
    { email: auth.currentUser?.email ?? null },
    { merge: true }
  );

  // Persist selected plan tier as soon as checkout starts.
  // Access is still enforced by active/trialing subscription status elsewhere.
  const selectedPlanTier = inferPlanTierFromPriceId(priceId);
  if (selectedPlanTier) {
    await setDoc(
      doc(db, "customers", userId),
      { plan_tier: selectedPlanTier },
      { merge: true }
    );
  }

  // Stripe extension passes shipping_address_collection to Stripe; empty allowed_countries breaks
  // session creation. Ensure products/shipping_countries exists + request collection on the session.
  try {
    await setDoc(
      doc(db, "products", "shipping_countries"),
      { allowed_countries: ["CA", "US"] },
      { merge: true }
    );
  } catch (e: unknown) {
    const code = (e as { code?: string })?.code;
    const msg = e instanceof Error ? e.message : String(e);
    if (code === "permission-denied" || /permission/i.test(msg)) {
      throw new Error(
        "Firestore blocked writing products/shipping_countries. Deploy the latest firestore.rules (npm run deploy:rules), then try again."
      );
    }
    throw e;
  }

  const checkoutOrigin = resolveCheckoutOrigin();

  const checkoutSessionRef = collection(
    db,
    "customers",
    userId,
    "checkout_sessions"
  );

  const docRef = await addDoc(checkoutSessionRef, {
    mode: "subscription",
    price: priceId,
    plan_tier: selectedPlanTier,
    collect_shipping_address: true,
    billing_address_collection: "auto",
    success_url: `${checkoutOrigin}/dashboard`,
    cancel_url: checkoutOrigin,
  });

  await waitForPendingWrites(db);

  const readCheckoutPayload = (data: Record<string, unknown> | undefined) => {
    if (!data) return { url: undefined as string | undefined, err: undefined as string | undefined };
    const url = typeof data.url === "string" ? data.url : undefined;
    const raw = data.error;
    let err: string | undefined;
    if (typeof raw === "string") err = raw;
    else if (raw && typeof raw === "object" && "message" in raw) {
      err = String((raw as { message: unknown }).message);
    }
    return { url, err };
  };

  return new Promise<string>((resolve, reject) => {
    let unsubscribe: (() => void) | undefined;
    let settled = false;

    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      unsubscribe?.();
      fn();
    };

    const tryConsumeDoc = (data: Record<string, unknown> | undefined) => {
      const { url, err } = readCheckoutPayload(data);
      if (err) {
        finish(() => reject(new Error(`An error occurred: ${err}`)));
        return;
      }
      if (url) {
        finish(() => resolve(url));
      }
    };

    const timeoutId = setTimeout(() => {
      finish(() =>
        reject(
          new Error(
            "Checkout timed out waiting for Stripe. Open Google Cloud → Logging and search for ext-firestore-stripe-payments-createCheckoutSession, or Firebase → Functions → that function’s logs. In Firestore, open this checkout_sessions document again for an error field. Confirm: extension on the same project as the app, Stripe key mode matches price_ ids, and gcf-sources bucket IAM (Compute default SA) is fixed if deploys failed."
          )
        )
      );
    }, timeoutMs);

    unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        tryConsumeDoc(snap.data() as Record<string, unknown> | undefined);
      },
      (err) => {
        finish(() => reject(err));
      }
    );
  });
};

export const getPortalUrl = async (app: FirebaseApp): Promise<string> => {
  const auth = getAuth(app);
  const user = auth.currentUser;

  if (!user) throw new Error("User is not authenticated.");

  const returnOrigin = resolveCheckoutOrigin();

  let dataWithUrl: any;
  try {
    const functions = getFunctions(app, "us-central1");
    // The function name is provided by the Stripe extension.
    const functionRef = httpsCallable(
      functions,
      "ext-firestore-stripe-payments-createPortalLink"
    );
    const { data } = await functionRef({
      returnUrl: `${returnOrigin}/profile`,
    });

    dataWithUrl = data as { url: string };
  } catch (error: any) {
    console.error(error);
    // Provide a more specific error message if possible.
    if (error instanceof Error && 'details' in error) {
        const details = (error as any).details;
        if (details && details.code === 'unauthenticated') {
            throw new Error("Authentication error: You must be logged in to manage billing.");
        }
    }
    // Pass along the specific error from the function call
    throw new Error(error.message || "Failed to create billing portal link.");
  }

  if (dataWithUrl.url) {
    return dataWithUrl.url;
  } else {
    // This can happen if the user has no active subscriptions or if there's a configuration issue.
    throw new Error("No portal URL returned. This can happen if there are no active subscriptions or if the Stripe Customer Portal is not configured.");
  }
};