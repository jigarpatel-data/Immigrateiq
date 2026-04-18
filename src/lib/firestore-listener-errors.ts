/**
 * Central handling for Firestore onSnapshot failures (network, SDK internal assertions, etc.).
 * Dispatches a browser event so the UI can show a debounced "refresh" toast once.
 */

export const FIRESTORE_LISTENER_ERROR_EVENT = "firestore-listener-error";

export type FirestoreListenerErrorDetail = {
  source: string;
  message: string;
};

export function notifyFirestoreListenerError(source: string, err: unknown): void {
  if (typeof window === "undefined") return;

  const message =
    err && typeof err === "object" && "message" in err && typeof (err as { message: unknown }).message === "string"
      ? (err as { message: string }).message
      : err instanceof Error
        ? err.message
        : String(err);

  console.warn(`[Firestore listener] ${source}:`, err);

  window.dispatchEvent(
    new CustomEvent(FIRESTORE_LISTENER_ERROR_EVENT, {
      detail: { source, message } satisfies FirestoreListenerErrorDetail,
    })
  );
}
