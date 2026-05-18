import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from "firebase/firestore";

// Disable Next.js body parsing — we need the raw body for Stripe signature verification.
export const dynamic = "force-dynamic";

function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  return new Stripe(key, { apiVersion: "2024-06-20" });
}

function inferPlanTier(subscription: Stripe.Subscription): "basic" | "premium" | null {
  const basicPriceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_BASIC?.trim();
  const premiumPriceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_ID?.trim();

  for (const item of subscription.items.data) {
    const priceId = item.price.id;
    if (premiumPriceId && priceId === premiumPriceId) return "premium";
    if (basicPriceId && priceId === basicPriceId) return "basic";
  }
  return null;
}

/**
 * Find the Firebase UID for a Stripe customer ID by querying the customers collection.
 * The Firebase Stripe Extension stores stripeId on the customer document.
 */
async function findUidByStripeCustomerId(customerId: string): Promise<string | null> {
  if (!db) return null;
  try {
    const customersRef = collection(db, "customers");
    const q = query(customersRef, where("stripeId", "==", customerId));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs[0].id;
  } catch (err) {
    console.warn("[stripe-webhook] Failed to look up customer by stripeId:", err);
    return null;
  }
}

async function updateCustomerSubscription(
  uid: string,
  subscription: Stripe.Subscription
): Promise<void> {
  if (!db) return;
  const planTier = inferPlanTier(subscription);
  const customerRef = doc(db, "customers", uid);

  await setDoc(
    customerRef,
    {
      plan_tier: planTier,
      subscriptionStatus: subscription.status,
    },
    { merge: true }
  );

  // Also update / create the subscription sub-document so useAuth can read it.
  const subRef = doc(db, "customers", uid, "subscriptions", subscription.id);
  await setDoc(
    subRef,
    {
      status: subscription.status,
      plan: planTier,
      current_period_end: subscription.current_period_end,
    },
    { merge: true }
  );
}

async function clearCustomerSubscription(uid: string): Promise<void> {
  if (!db) return;
  const customerRef = doc(db, "customers", uid);
  await setDoc(customerRef, { plan_tier: null, subscriptionStatus: "canceled" }, { merge: true });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const stripe = getStripe();
  if (!stripe) {
    console.error("[stripe-webhook] STRIPE_SECRET_KEY is not set.");
    return NextResponse.json({ error: "Stripe not configured." }, { status: 500 });
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.warn("[stripe-webhook] STRIPE_WEBHOOK_SECRET is not set — skipping signature verification.");
  }

  const rawBody = await req.text();
  const signature = req.headers.get("stripe-signature") ?? "";

  let event: Stripe.Event;
  try {
    if (webhookSecret) {
      event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    } else {
      // No secret configured — parse without verification (development only).
      event = JSON.parse(rawBody) as Stripe.Event;
    }
  } catch (err) {
    console.error("[stripe-webhook] Signature verification failed:", err);
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = typeof subscription.customer === "string"
          ? subscription.customer
          : subscription.customer.id;

        const uid = await findUidByStripeCustomerId(customerId);
        if (uid) {
          await updateCustomerSubscription(uid, subscription);
          console.log(`[stripe-webhook] Updated subscription for uid=${uid}, status=${subscription.status}`);
        } else {
          console.warn(`[stripe-webhook] No Firebase UID found for Stripe customer ${customerId}`);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = typeof subscription.customer === "string"
          ? subscription.customer
          : subscription.customer.id;

        const uid = await findUidByStripeCustomerId(customerId);
        if (uid) {
          await clearCustomerSubscription(uid);
          console.log(`[stripe-webhook] Cleared subscription for uid=${uid}`);
        } else {
          console.warn(`[stripe-webhook] No Firebase UID found for Stripe customer ${customerId}`);
        }
        break;
      }

      default:
        // Acknowledge all other events without processing.
        break;
    }
  } catch (err) {
    console.error(`[stripe-webhook] Error handling event ${event.type}:`, err);
    return NextResponse.json({ error: "Webhook handler error." }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
