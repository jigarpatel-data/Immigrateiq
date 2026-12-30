import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import Link from "next/link";

export default function SignUpAuthPage() {
  return (
    <div className="relative flex items-center justify-center w-full min-h-screen bg-background editorial-grid-bg dark:bg-sidebar-background dark:bg-none text-foreground dark:text-sidebar-foreground">
      <div className="fixed right-4 top-4 z-20 sm:right-6 sm:top-6">
        <ThemeToggle compact />
      </div>
      <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-8">
        <div className="w-full max-w-md space-y-6">
          <div className="flex justify-center flex-col items-center gap-4">
            <Link href="/" className="flex flex-col items-center gap-2 text-center">
              <h1 className="text-2xl">
                <BrandMark showTagline className="items-center" />
              </h1>
            </Link>
            <p className="text-sm text-muted-foreground text-center">
              Create an account to continue.
            </p>
            <p className="text-center text-sm text-muted-foreground">
              Have an account?{" "}
              <Link
                href="/signin/auth"
                className="font-medium text-foreground underline underline-offset-2"
              >
                Sign in
              </Link>
            </p>
          </div>
          <Suspense fallback={<div className="text-center text-sm text-muted-foreground py-8">Loading...</div>}>
            <AuthForm mode="signup" />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
