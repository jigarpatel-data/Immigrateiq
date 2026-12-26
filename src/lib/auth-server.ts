import { cookies } from "next/headers";
import { getAdminAuth, getAdminFirestore } from "@/lib/firebase-admin";
import { SESSION_COOKIE_NAME } from "@/lib/session-constants";

export { SESSION_COOKIE_NAME };

export type SessionUser = {
  uid: string;
  email?: string;
  emailVerified: boolean;
};

/** Verify the Firebase session cookie. Returns null if missing/invalid. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const session = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!session || session === "1" || session.split(".").length !== 3) {
    return null;
  }
  try {
    const decoded = await getAdminAuth().verifySessionCookie(session, true);
    return {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified: !!decoded.email_verified,
    };
  } catch {
    return null;
  }
}

/** Require a verified session; throws if unauthenticated. */
export async function requireAuth(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new AuthError("Authentication required.", 401);
  }
  return user;
}

/** True if the user has an active/trialing Stripe subscription in Firestore. */
export async function userHasActiveSubscription(uid: string): Promise<boolean> {
  const db = getAdminFirestore();
  const snap = await db
    .collection("customers")
    .doc(uid)
    .collection("subscriptions")
    .where("status", "in", ["trialing", "active"])
    .limit(1)
    .get();
  return !snap.empty;
}

/** Require auth + active subscription (premium AI features). */
export async function requirePremium(): Promise<SessionUser> {
  const user = await requireAuth();
  const ok = await userHasActiveSubscription(user.uid);
  if (!ok) {
    throw new AuthError("Premium subscription required.", 403);
  }
  return user;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "AuthError";
    this.status = status;
  }
}

/** Map AuthError to a JSON Response for Route Handlers. */
export function authErrorResponse(err: unknown): Response | null {
  if (err instanceof AuthError) {
    return Response.json({ error: err.message }, { status: err.status });
  }
  return null;
}
