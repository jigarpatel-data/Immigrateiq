"use client";

import { FirebaseApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  addDoc,
  collection,
  getFirestore,
  onSnapshot,
} from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";

export const getCheckoutUrl = async (
  app: FirebaseApp,
  priceId: string
): Promise<string> => {
  const auth = getAuth(app);
  const userId = auth.currentUser?.uid;
  if (!userId) throw new Error("User is not authenticated");

  const db = getFirestore(app);
  const checkoutSessionRef = collection(
    db,
    "customers",
    userId,
    "checkout_sessions"
  );

  const docRef = await addDoc(checkoutSessionRef, {
    price: priceId,
    success_url: `${window.location.origin}/dashboard`,
    cancel_url: window.location.origin,
  });

  return new Promise<string>((resolve, reject) => {
    let unsubscribe: (() => void) | undefined;
    unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        const { error, url } = snap.data() as {
          error?: { message: string };
          url?: string;
        };
        if (error) {
          unsubscribe?.();
          reject(new Error(`An error occurred: ${error.message}`));
        }
        if (url) {
          console.log("Stripe Checkout URL:", url);
          unsubscribe?.();
          resolve(url);
        }
      },
      (err) => {
        unsubscribe?.();
        reject(err);
      }
    );
  });
};

export const getPortalUrl = async (app: FirebaseApp): Promise<string> => {
  const auth = getAuth(app);
  const user = auth.currentUser;

  if (!user) throw new Error("User is not authenticated.");

  let dataWithUrl: any;
  try {
    const functions = getFunctions(app, "us-central1");
    // The function name is provided by the Stripe extension.
    const functionRef = httpsCallable(
      functions,
      "ext-firestore-stripe-payments-createPortalLink"
    );
    const { data } = await functionRef({
      returnUrl: `${window.location.origin}/profile`,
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