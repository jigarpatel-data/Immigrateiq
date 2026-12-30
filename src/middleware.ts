import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/session-constants";

const protectedPaths = [
  "/dashboard",
  "/draw-tracker",
  "/program-tracker",
  "/program-finder",
  "/score-calculator",
  "/crs-calculator",
  "/crs-ai-calculator",
  "/ontario-workforce-priority-calculator",
  "/ontario-workforce-priority-ai-calculator",
  "/bc-skills-immigration-calculator",
  "/bc-entrepreneur-base-calculator",
  "/manitoba-swo-calculator",
  "/manitoba-eoi-calculator",
  "/saskatchewan-sinp-calculator",
  "/alberta-eoi-calculator",
  "/chatbot",
  "/faq",
  "/profile",
];

function isProtected(pathname: string): boolean {
  return protectedPaths.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );
}

/** Reject forgeable flag cookies ("1"); require JWT-shaped Firebase session cookie. */
function isLikelyFirebaseSessionCookie(value: string | undefined): boolean {
  if (!value || value === "1" || value.length < 100) return false;
  const parts = value.split(".");
  return parts.length === 3 && parts.every((p) => p.length > 0);
}

export function middleware(request: NextRequest) {
  const session = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  if (isProtected(request.nextUrl.pathname) && !isLikelyFirebaseSessionCookie(session)) {
    return NextResponse.redirect(new URL("/signin/auth", request.url));
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api).*)"],
};
