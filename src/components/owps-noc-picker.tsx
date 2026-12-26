"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { OwpsNocLookupMatch } from "@/lib/owps-noc-lookup";
import { getHighWageTierLabel } from "@/lib/ircc-high-wage-nocs";

type Props = {
  onSelect: (match: OwpsNocLookupMatch) => void;
  disabled?: boolean;
  className?: string;
  /** Compact layout for AI interview / inline override panels. */
  compact?: boolean;
  label?: string;
  placeholder?: string;
  showHighWageBadge?: boolean;
  showOwpsMapping?: boolean;
  hideSelectedBanner?: boolean;
  subtle?: boolean;
  onClear?: () => void;
};

export function OwpsNocPicker({
  onSelect,
  disabled,
  className,
  compact,
  label = "Find your NOC (optional)",
  placeholder = "e.g. 21231, software developer, nurse…",
  showHighWageBadge = false,
  showOwpsMapping = true,
  hideSelectedBanner = false,
  subtle = false,
  onClear,
}: Props) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<OwpsNocLookupMatch[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<OwpsNocLookupMatch | null>(null);
  const [open, setOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runSearch = useCallback(async (q: string) => {
    abortRef.current?.abort();
    if (q.trim().length < 2) {
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/owps-noc-search?q=${encodeURIComponent(q.trim())}`, {
        signal: controller.signal,
      });
      const data = (await res.json()) as {
        results?: OwpsNocLookupMatch[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Search failed");
        setResults([]);
        return;
      }
      setResults(data.results ?? []);
      setOpen(true);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError("Could not search NOCs. Try again.");
      setResults([]);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.trim().length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(() => {
      void runSearch(query);
    }, 350);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, runSearch]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleSelect = (match: OwpsNocLookupMatch) => {
    setSelected(match);
    setOpen(false);
    setQuery(match.jobTitle);
    onSelect(match);
  };

  const clearSelection = () => {
    setSelected(null);
    setQuery("");
    setResults([]);
    setOpen(false);
    onClear?.();
  };

  return (
    <div className={cn(subtle ? "space-y-1.5" : "space-y-2", className)}>
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label
            htmlFor={inputId}
            className="text-xs font-normal text-muted-foreground"
          >
            {label}
          </Label>
          <Link
            href="/chatbot"
            className="text-xs text-muted-foreground/80 underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            Open full NOC Finder
          </Link>
        </div>
      )}
      {compact && (
        <p className="text-xs text-muted-foreground">
          {showOwpsMapping
            ? "Not sure? Search your job title to auto-fill TEER and occupational category."
            : "Search by job title or 5-digit NOC code to look up TEER and high-wage tier."}
        </p>
      )}

      <div className="relative">
        <Search
          className={cn(
            "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2",
            subtle ? "h-3.5 w-3.5 text-muted-foreground/70" : "h-4 w-4 text-muted-foreground"
          )}
        />
        <Input
          id={inputId}
          value={query}
          disabled={disabled}
          placeholder={placeholder}
          className={cn(
            "pl-9 pr-9",
            subtle &&
              "h-9 border-border/60 bg-muted/20 text-sm placeholder:text-muted-foreground/70 focus-visible:bg-background"
          )}
          onChange={(e) => {
            setSelected(null);
            setQuery(e.target.value);
          }}
          onFocus={() => {
            if (results.length > 0) setOpen(true);
          }}
          autoComplete="off"
        />
        {(loading || query) && (
          <button
            type="button"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            onClick={() => {
              if (loading) return;
              clearSelection();
            }}
            aria-label={loading ? "Searching" : "Clear"}
            disabled={disabled}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <X className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {error && <p className="text-xs text-destructive">{error}</p>}

      {open && results.length > 0 && !selected && (
        <ul className="max-h-64 overflow-y-auto rounded-md border bg-background shadow-sm">
          {results.map((r) => (
            <li key={r.nocCode}>
              <button
                type="button"
                disabled={disabled}
                className="flex w-full flex-col gap-1 px-3 py-2.5 text-left text-sm hover:bg-muted/80 disabled:opacity-50"
                onClick={() => handleSelect(r)}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium leading-snug">
                    {r.nocCode} — {r.jobTitle}
                  </span>
                  {showHighWageBadge && r.highWageTier !== "none" && (
                    <Badge
                      variant="secondary"
                      className="h-5 border-accent/40 bg-accent/15 px-1.5 text-[11px] font-medium text-foreground"
                    >
                      High-wage ·{" "}
                      {r.highWageTier === "tier_2x"
                        ? "2×"
                        : r.highWageTier === "tier_1_5x"
                          ? "1.5×"
                          : "1.3×"}
                    </Badge>
                  )}
                </div>
                <span className="text-xs text-muted-foreground">
                  {showOwpsMapping
                    ? `TEER ${r.teer} → ${r.nocTeerLabel} · Category ${r.broadDigit} → ${r.nocCategoryLabel}`
                    : `TEER ${r.teer} · ${getHighWageTierLabel(r.highWageTier)}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && !loading && query.trim().length >= 2 && results.length === 0 && !error && (
        <p className="text-xs text-muted-foreground">
          {showOwpsMapping
            ? "No matches. Try another title, or pick TEER and category manually below."
            : "No matches. Try another job title or 5-digit NOC code."}
        </p>
      )}

      {selected && !hideSelectedBanner && (
        <div className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-medium">
                  {selected.nocCode} — {selected.jobTitle}
                </p>
                {showHighWageBadge && selected.highWageTier !== "none" && (
                  <Badge
                    variant="secondary"
                    className="h-5 border-accent/40 bg-accent/15 px-1.5 text-[11px] font-medium text-foreground"
                  >
                    High-wage · {getHighWageTierLabel(selected.highWageTier)}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {showOwpsMapping
                  ? `Filled: ${selected.nocTeerLabel}; ${selected.nocCategoryLabel}`
                  : `TEER ${selected.teer} · ${getHighWageTierLabel(selected.highWageTier)}`}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 shrink-0 px-2"
              onClick={clearSelection}
              disabled={disabled}
            >
              Clear
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
