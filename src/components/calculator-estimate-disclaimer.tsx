import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

export function CalculatorEstimateDisclaimer({
  className,
}: {
  className?: string;
}) {
  return (
    <p
      className={cn(
        "flex items-center gap-1.5 text-xs text-muted-foreground",
        className
      )}
    >
      <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Results are estimates and may differ from official scores.</span>
    </p>
  );
}
