import Link from "next/link";
import { BRAND_NAME, BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <>
      {/* Editorial Warm Minimalism — Deep Dark Anchor Footer */}
      <footer className="dark:hidden mt-auto border-t border-anchor-border bg-anchor text-anchor-foreground editorial-grid-bg-dark print:hidden">
        <div className="mx-auto max-w-7xl px-[5%] py-16">
          <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
            <div className="space-y-4">
              <Link href="/" className="inline-flex">
                <BrandMark showTagline inverted className="text-lg" />
              </Link>
              <p className="max-w-xs text-sm leading-relaxed text-anchor-muted">
                Clear, structured intelligence for Express Entry, Provincial
                Nominee Programs, and Canadian permanent residence planning.
              </p>
            </div>

            <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:gap-10">
              <nav className="flex flex-wrap items-center gap-x-7 gap-y-3 text-sm text-anchor-muted">
                <Link
                  href="/#features"
                  className="transition-colors hover:text-anchor-foreground"
                >
                  Capabilities
                </Link>
                <Link
                  href="/#methodology"
                  className="transition-colors hover:text-anchor-foreground"
                >
                  Process
                </Link>
                <Link
                  href="/#pricing"
                  className="transition-colors hover:text-anchor-foreground"
                >
                  Pricing
                </Link>
                <Link
                  href="/#faq"
                  className="transition-colors hover:text-anchor-foreground"
                >
                  FAQ
                </Link>
                <Link
                  href="/signin/auth"
                  className="transition-colors hover:text-anchor-foreground"
                >
                  Sign In
                </Link>
              </nav>
              <ThemeToggle inverted compact />
            </div>
          </div>

          <div className="mt-12 flex flex-col gap-3 border-t border-anchor-border pt-6 font-mono text-[11px] uppercase tracking-[0.12em] text-anchor-muted sm:flex-row sm:items-center sm:justify-between">
            <p className="tabular-nums">
              © {year} {BRAND_NAME}. All rights reserved.
            </p>
            <p>
              Independent Canadian immigration intelligence · Not legal advice
            </p>
          </div>
        </div>
      </footer>

      {/* Classic Dark Footer (preserved verbatim) */}
      <footer className="hidden dark:block mt-auto border-t border-white/10 bg-background text-landing-muted print:hidden">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-[5%] py-12 sm:flex-row">
          <p className="text-sm text-center sm:text-left">
            © {year} {BRAND_NAME}. All rights reserved.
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
    </>
  );
}
