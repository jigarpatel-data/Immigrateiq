"use client";

import { THEME_ORDER, useTheme, type SiteTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

type ThemeToggleProps = {
  className?: string;
  compact?: boolean;
  inverted?: boolean;
  showLabel?: boolean;
};

const THEME_META: Record<
  SiteTheme,
  { label: string; bg: string; accent: string }
> = {
  editorial: {
    label: "Pistachio",
    bg: "#F5F7F2",
    accent: "#52794A",
  },
  maple: {
    label: "Maple",
    bg: "#FAF9F6",
    accent: "#C8102E",
  },
  dark: {
    label: "Dark",
    bg: "#0D0C0E",
    accent: "#DDAEC6",
  },
};

export function ThemeToggle({
  className,
  compact = false,
  inverted = false,
  showLabel = true,
}: ThemeToggleProps) {
  const { theme, mounted, toggleTheme } = useTheme();
  const activeTheme: SiteTheme = mounted ? theme : "editorial";
  const nextIndex = (THEME_ORDER.indexOf(activeTheme) + 1) % THEME_ORDER.length;
  const nextTheme = THEME_ORDER[nextIndex];

  const meta = THEME_META[activeTheme];
  const nextMeta = THEME_META[nextTheme];
  const ariaLabel = `Theme: ${meta.label} — switch to ${nextMeta.label}`;

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={ariaLabel}
      title={ariaLabel}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        compact ? "h-8 px-2.5 text-[11px]" : "h-8 px-3 text-xs",
        "font-mono uppercase tracking-[0.08em] dark:font-body dark:normal-case dark:tracking-normal dark:font-medium",
        inverted
          ? "border-anchor-border bg-anchor-foreground/5 text-anchor-foreground/90 hover:bg-anchor-foreground/10 hover:text-anchor-foreground"
          : "border-border bg-card/80 text-foreground hover:bg-muted dark:border-white/15 dark:bg-white/[0.04] dark:text-landing-muted dark:hover:border-white/25 dark:hover:bg-white/[0.08] dark:hover:text-white",
        className
      )}
    >
      <i
        aria-hidden="true"
        className="flex h-3.5 w-3.5 shrink-0 overflow-hidden rounded-full border border-current/25 not-italic"
      >
        <em className="block h-full w-1/2" style={{ backgroundColor: meta.bg }} />
        <em
          className="block h-full w-1/2"
          style={{ backgroundColor: meta.accent }}
        />
      </i>
      {showLabel && <span className="leading-none">{meta.label}</span>}
    </button>
  );
}
