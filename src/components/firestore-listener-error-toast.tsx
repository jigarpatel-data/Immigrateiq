"use client";

import { useEffect, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import {
  FIRESTORE_LISTENER_ERROR_EVENT,
  type FirestoreListenerErrorDetail,
} from "@/lib/firestore-listener-errors";
import { ToastAction } from "@/components/ui/toast";

const DEBOUNCE_MS = 30_000;

/**
 * Listens for Firestore listener failures and shows one debounced toast with a Refresh action.
 * Mount once under the app shell (e.g. root layout).
 */
export function FirestoreListenerErrorToast() {
  const { toast } = useToast();
  const lastShown = useRef(0);

  useEffect(() => {
    const handler = (e: Event) => {
      const now = Date.now();
      if (now - lastShown.current < DEBOUNCE_MS) return;
      lastShown.current = now;

      const detail = (e as CustomEvent<FirestoreListenerErrorDetail>).detail;
      const hint = detail?.source
        ? ` (${detail.source})`
        : "";
      toast({
        variant: "destructive",
        title: "Live data could not sync",
        description:
          `Your connection to the database was interrupted${hint}. Refresh the page if scores or billing look wrong.`,
        action: (
          <ToastAction altText="Refresh page" onClick={() => window.location.reload()}>
            Refresh
          </ToastAction>
        ),
      });
      if (process.env.NODE_ENV === "development" && detail?.source) {
        console.info("[FirestoreListenerErrorToast] source:", detail.source, detail.message);
      }
    };

    window.addEventListener(FIRESTORE_LISTENER_ERROR_EVENT, handler);
    return () => window.removeEventListener(FIRESTORE_LISTENER_ERROR_EVENT, handler);
  }, [toast]);

  return null;
}
