/**
 * Central handling for Firestore onSnapshot failures (network, SDK internal assertions, etc.).
 * Dispatches a browser event so the UI can show a debounced "refresh" toast once.
 */

export const FIRESTORE_LISTENER_ERROR_EVENT = "firestore-listener-error";

export type FirestoreListenerErrorDetail = {
  source: string;
  message: string;
};

function firebaseErrorCode(err: unknown): string | undefined {
  if (err && typeof err === "object" && "code" in err && typeof (err as { code: unknown }).code === "string") {
    return (err as { code: string }).code;
  }
  return undefined;
}

/** Errors that should not alarm users with a global toast (listener teardown / benign). */
function shouldSuppressToast(err: unknown): boolean {
  const code = firebaseErrorCode(err);
  if (!code) return false;
  return code === "cancelled" || code === "aborted";
}

export function notifyFirestoreListenerError(source: string, err: unknown): void {
  if (typeof window === "undefined") return;

  if (shouldSuppressToast(err)) {
    console.warn(`[Firestore listener] ${source} (suppressed toast):`, err);
    return;
  }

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
