import Link from "next/link";
import { BRAND_NAME } from "@/components/brand-mark";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-white/10 bg-background text-landing-muted print:hidden">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-[5%] py-12 sm:flex-row">
        <p className="text-sm text-center sm:text-left">
          © {new Date().getFullYear()} {BRAND_NAME}. All rights reserved.
        </p>
        <nav className="flex flex-wrap items-center justify-center gap-6 text-sm font-medium">
          <Link
            href="/#features"
            className="transition-colors hover:text-white"
          >
            Features
          </Link>
          <Link
            href="/#pricing"
            className="transition-colors hover:text-white"
          >
            Pricing
          </Link>
          <Link
            href="/#faq"
            className="transition-colors hover:text-white"
          >
            FAQ
          </Link>
          <Link
            href="/signin/auth"
            className="transition-colors hover:text-white"
          >
            Sign In
          </Link>
        </nav>
      </div>
    </footer>
  );
}
