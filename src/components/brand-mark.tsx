import { cn } from "@/lib/utils";

type BrandMarkProps = {
  className?: string;
  showTagline?: boolean;
  inverted?: boolean;
};

/** Dual-theme wordmark: Editorial serif (italic accent) + Classic Dark Outfit uppercase. */
export function BrandMark({
  className,
  showTagline = false,
  inverted = false,
}: BrandMarkProps) {
  return (
    <>
      {/* Editorial Warm wordmark */}
      <span
        className={cn(
          "dark:hidden inline-flex",
          showTagline ? "flex-col items-start" : "items-baseline",
          className
        )}
        aria-label={BRAND_NAME}
      >
        <span className="font-serif inline-flex items-baseline gap-[0.18em] text-[1.3em] font-normal leading-none tracking-[-0.02em]">
          <span
            className={
              inverted ? "text-anchor-foreground" : "text-foreground"
            }
          >
            Next
          </span>
          <span
            className={cn(
              "italic",
              inverted
                ? "text-[hsl(var(--brand-accent-inverted))]"
                : "text-[hsl(var(--brand-accent))]"
            )}
          >
            Stop
          </span>
        </span>
        {showTagline && (
          <span
            className={cn(
              "mt-1 font-mono text-[9px] font-normal uppercase leading-none tracking-[0.22em]",
              inverted ? "text-anchor-muted" : "text-muted-foreground"
            )}
          >
            Canada Immigration
          </span>
        )}
      </span>

      {/* Classic Dark wordmark (preserved verbatim) */}
      <span
        className={cn(
          "hidden dark:inline-flex font-brand items-baseline gap-[0.35em] text-[1.15em] font-bold uppercase tracking-[0.12em]",
          className
        )}
        aria-label={BRAND_NAME}
      >
        <span className="text-white">Next</span>
        <span className="text-accent">Stop</span>
      </span>
    </>
  );
}

export const BRAND_NAME = "Next Stop";
