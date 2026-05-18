"use server";

import { cookies } from "next/headers";

export async function setSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set("__auth_session", "1", {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete("__auth_session");
}
