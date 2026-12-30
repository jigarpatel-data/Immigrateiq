"use server";

import { cookies } from "next/headers";
import { getAdminAuth } from "@/lib/firebase-admin";
import { SESSION_COOKIE_NAME } from "@/lib/session-constants";

/** 14 days — matches previous cookie maxAge and Firebase session cookie limits. */
const SESSION_EXPIRES_MS = 60 * 60 * 24 * 14 * 1000;

function cookieSecure(): boolean {
  return process.env.NODE_ENV === "production";
}

export type SessionCookieResult =
  | { ok: true }
  | { ok: false; error: string };

/**
 * Exchange a Firebase ID token for a signed session cookie.
 * Call after client sign-in with `await user.getIdToken()`.
 */
export async function setSessionCookie(idToken: string): Promise<SessionCookieResult> {
  if (!idToken?.trim()) {
    return {
      ok: false,
      error: "Missing authentication token. Please try signing in again.",
    };
  }
  try {
    const sessionCookie = await getAdminAuth().createSessionCookie(idToken, {
      expiresIn: SESSION_EXPIRES_MS,
    });
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, sessionCookie, {
      httpOnly: true,
      secure: cookieSecure(),
      path: "/",
      sameSite: "lax",
      maxAge: SESSION_EXPIRES_MS / 1000,
    });
    // Non-httpOnly hint so the client can detect a pending session during Firebase hydration.
    cookieStore.set("__auth_hint", "1", {
      httpOnly: false,
      secure: cookieSecure(),
      path: "/",
      sameSite: "lax",
      maxAge: SESSION_EXPIRES_MS / 1000,
    });
    return { ok: true };
  } catch (err) {
    console.error("[setSessionCookie] Failed to create session cookie:", err);
    return {
      ok: false,
      error: "Could not start your session on the server. Please try again in a moment.",
    };
  }
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: cookieSecure(),
    path: "/",
    sameSite: "lax",
    maxAge: 0,
  });
  cookieStore.set("__auth_hint", "", {
    httpOnly: false,
    secure: cookieSecure(),
    path: "/",
    sameSite: "lax",
    maxAge: 0,
  });
}
