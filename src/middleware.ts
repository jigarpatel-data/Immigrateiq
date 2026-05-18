import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const protectedPaths = [
  "/dashboard",
  "/draw-tracker",
  "/program-tracker",
  "/score-calculator",
  "/crs-calculator",
  "/ontario-indemand-calculator",
  "/ontario-international-student-calculator",
  "/ontario-foreign-worker-calculator",
  "/chatbot",
  "/faq",
  "/profile",
];

function isProtected(pathname: string): boolean {
  return protectedPaths.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );
}

export function middleware(request: NextRequest) {
  const session = request.cookies.get("__auth_session");

  if (!session && isProtected(request.nextUrl.pathname)) {
    return NextResponse.redirect(new URL("/auth", request.url));
  }

  if (session && request.nextUrl.pathname.startsWith("/auth")) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api).*)"],
};
