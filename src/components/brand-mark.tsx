import { cn } from "@/lib/utils";

type BrandMarkProps = {
  className?: string;
};

/** Product wordmark — white + landing highlight (Hex palette). */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <span
      className={cn(
        "font-brand inline-flex items-baseline gap-[0.35em] text-[1.15em] font-bold uppercase tracking-[0.12em]",
        className
      )}
      aria-label={BRAND_NAME}
    >
      <span className="text-white">Next</span>
      <span className="text-accent">Stop</span>
    </span>
  );
}

export const BRAND_NAME = "Next Stop";
