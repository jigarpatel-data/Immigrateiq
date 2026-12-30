"use client";

import Link from "next/link";
import {
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Info,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatOccupationScope, parseNocItem } from "@/lib/draw-grouping";
import { cn } from "@/lib/utils";
import type { Draw } from "@/lib/draw-types";

type DrawRowCardProps = {
  draw: Draw;
  selected?: boolean;
  isOccupationSearch?: boolean;
  onSelect: () => void;
};

const UNSPECIFIED_NOC = "Not specified";

export function DrawRowCard({
  draw,
  selected,
  isOccupationSearch = false,
  onSelect,
}: DrawRowCardProps) {
  const rawFallback = (draw["NOC/Other"] ?? "").trim();
  const nocItems =
    Array.isArray(draw.matchedNocs) && draw.matchedNocs.length > 0
      ? draw.matchedNocs
      : rawFallback && rawFallback !== UNSPECIFIED_NOC
        ? [rawFallback]
        : [];
  const scopeLabel = formatOccupationScope(nocItems);
  const visibleNocs = nocItems.slice(0, 2);
  const remainingCount = nocItems.length - visibleNocs.length;

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-pressed={Boolean(selected)}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={cn(
        "group editorial-card-lift editorial-card-surface flex h-full cursor-pointer flex-col overflow-hidden border border-border/80 bg-card text-card-foreground shadow-sm transition-all hover:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        selected && "border-accent bg-accent/[0.03] ring-2 ring-accent/25"
      )}
    >
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <Badge
            variant="secondary"
            className="max-w-[65%] gap-1.5 rounded-full border border-border/60 bg-secondary/70 px-2.5 py-0.5 text-[11px] font-medium text-secondary-foreground"
            title={draw.Province}
          >
            <Building2 className="h-3 w-3 shrink-0 text-accent" aria-hidden />
            <span className="truncate">{draw.Province}</span>
          </Badge>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground tabular-nums">
            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {draw["Draw Date"]}
          </span>
        </div>

        <h3
          className="mt-3 line-clamp-2 min-h-[2.625rem] text-[15px] font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-accent sm:text-base"
          title={draw.Category}
        >
          {draw.Category}
        </h3>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          <div className="rounded-lg border border-border/60 bg-muted/35 px-3 py-2.5">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Min. Score
            </p>
            <p
              className={cn(
                "mt-1 text-lg font-semibold leading-none tracking-tight tabular-nums",
                draw.Score ? "text-foreground" : "text-muted-foreground"
              )}
            >
              {draw.Score || "—"}
            </p>
          </div>
          <div className="rounded-lg border border-border/60 bg-muted/35 px-3 py-2.5">
            <div className="flex items-center justify-between gap-1">
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Invitations
              </p>
              <TooltipProvider delayDuration={200}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      className="inline-flex shrink-0 rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Info className="h-3.5 w-3.5" aria-hidden />
                      <span className="sr-only">About invitations</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="max-w-xs">
                      Invitations for this specific draw, not just this occupation.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <p
              className={cn(
                "mt-1 text-lg font-semibold leading-none tracking-tight tabular-nums",
                draw["Total Draw Invitations"]
                  ? "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              {draw["Total Draw Invitations"] || "—"}
            </p>
          </div>
        </div>

        {isOccupationSearch ? (
          <div className="mt-3.5 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-accent">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
                {nocItems.length === 1 ? "Matched occupation" : "Matched occupations"}
              </span>
              {nocItems.length > 1 && (
                <span className="shrink-0 text-[11px] font-medium text-muted-foreground tabular-nums">
                  {nocItems.length}
                </span>
              )}
            </div>

            {nocItems.length === 0 ? (
              <p className="mt-1.5 text-xs text-muted-foreground">Not specified</p>
            ) : (
              <div className="mt-1.5 space-y-1.5">
                {visibleNocs.map((raw) => {
                  const parsed = parseNocItem(raw);
                  return (
                    <div
                      key={raw}
                      title={raw}
                      className="flex items-center gap-1.5 rounded-md border border-accent/30 bg-accent/[0.06] px-2 py-1 text-xs"
                    >
                      {parsed.nocCode && (
                        <span className="shrink-0 rounded bg-accent/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold leading-none text-foreground">
                          {parsed.nocCode}
                        </span>
                      )}
                      {parsed.title && (
                        <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                          {parsed.title}
                        </span>
                      )}
                      {parsed.teer !== undefined && (
                        <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          TEER {parsed.teer}
                        </span>
                      )}
                    </div>
                  );
                })}
                {remainingCount > 0 && (
                  <p className="text-xs font-medium text-accent">
                    +{remainingCount} more matching occupation{remainingCount === 1 ? "" : "s"}
                  </p>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="mt-3 flex-1">
            {scopeLabel && (
              <Badge
                variant="secondary"
                className="gap-1.5 rounded-full border border-border/50 bg-muted/60 px-2.5 py-0.5 text-[11px] font-normal text-muted-foreground tabular-nums"
              >
                <Briefcase className="h-3 w-3 shrink-0" aria-hidden />
                {scopeLabel}
              </Badge>
            )}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors group-hover:text-foreground">
            View details
            <ChevronRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
            asChild
            onClick={(e) => e.stopPropagation()}
          >
            <Link href={draw.URL} target="_blank" rel="noopener noreferrer">
              Source
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    </Card>
  );
}
