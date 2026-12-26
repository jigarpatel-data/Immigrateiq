"use client";

import Link from "next/link";
import { Building, Calendar, ExternalLink, Info } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { Draw } from "@/lib/draw-types";

type DrawRowCardProps = {
  draw: Draw;
  selected?: boolean;
  onSelect: () => void;
};

export function DrawRowCard({ draw, selected, onSelect }: DrawRowCardProps) {
  return (
    <Card
      onClick={onSelect}
      className={cn(
        "cursor-pointer border border-border bg-card text-card-foreground shadow-sm transition-colors hover:border-accent/50",
        selected && "border-accent ring-1 ring-accent/40"
      )}
    >
      <div className="p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {draw["Draw Date"]}
          </span>
          <div className="flex shrink-0 items-center gap-2">
            <Badge
              variant="outline"
              className="flex items-center gap-1.5 py-0 text-xs font-normal"
            >
              <Building className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {draw.Province}
            </Badge>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0"
              asChild
              onClick={(e) => e.stopPropagation()}
            >
              <Link href={draw.URL} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" />
                <span className="sr-only">Open source</span>
              </Link>
            </Button>
          </div>
        </div>

        <Separator className="my-3" />

        <p className="text-base font-semibold leading-snug text-foreground">
          {draw.Category}
        </p>

        <div className="mt-3 flex flex-row flex-wrap items-center gap-x-3 gap-y-2 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Min. Score:</span>
            <span className="font-semibold tabular-nums text-foreground">
              {draw.Score || "N/A"}
            </span>
          </div>
          <Separator orientation="vertical" className="hidden h-4 sm:block" />
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Invitations:</span>
            <span className="font-semibold tabular-nums text-foreground">
              {draw["Total Draw Invitations"] || "N/A"}
            </span>
            <TooltipProvider delayDuration={200}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex shrink-0 rounded-sm text-muted-foreground hover:text-foreground"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Info className="h-4 w-4" />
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
        </div>

        <div className="mt-3 flex flex-col gap-1 text-sm sm:flex-row sm:items-start sm:gap-2">
          <span className="shrink-0 text-muted-foreground">
            NOC/Occupations/Teer:
          </span>
          <span
            className="font-semibold text-foreground sm:min-w-0 sm:flex-1"
            title={draw["NOC/Other"] || "Not specified"}
          >
            {draw["NOC/Other"] || "Not specified"}
          </span>
        </div>
      </div>
    </Card>
  );
}
