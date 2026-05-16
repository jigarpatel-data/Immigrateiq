"use client";

import type { NocAlternatesResult } from "@/components/noc/types";
import { cn } from "@/lib/utils";

type Props = {
  data: NocAlternatesResult;
  onSelect: (text: string) => void;
};

const RANK_COLORS: Record<number, string> = {
  0: "bg-secondary text-muted-foreground",
  1: "bg-secondary text-muted-foreground",
  2: "bg-secondary text-muted-foreground",
};

export function NocAlternatesCard({ data, onSelect }: Props) {
  const { candidates, message, comparison } = data;

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-border/60 bg-card text-foreground">
      <div className="p-5 pb-3">
        <p className="text-sm leading-relaxed text-foreground">{message}</p>
      </div>

      {/* ── Comparison table (top 3 only) ── */}
      {comparison && comparison.entries.length > 0 ? (
        <div className="border-t border-border/40 px-5 py-3">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Key differences
          </p>
          <div className="overflow-x-auto rounded-xl border border-border/40">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/40 bg-secondary/40">
                  <th className="w-24 px-3 py-2" />
                  {comparison.entries.map((entry, i) => {
                    const candidate = candidates.find((c) => c.code === entry.code);
                    return (
                      <th
                        key={entry.code}
                        className="h-px min-w-[120px] px-3 py-2 text-left font-medium text-foreground"
                      >
                        <button
                          type="button"
                          onClick={() => onSelect(`Tell me about NOC ${entry.code}`)}
                          className="group flex h-full w-full flex-col justify-between gap-1 text-left"
                        >
                          <span
                            className={cn(
                              "inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                              RANK_COLORS[i] ?? RANK_COLORS[2]
                            )}
                          >
                            #{i + 1}
                          </span>
                          <span className="flex-1 break-words leading-snug group-hover:underline">
                            {candidate?.title ?? entry.code}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                            NOC {entry.code}
                          </span>
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {comparison.dimensions.map((dim, dimIdx) => (
                  <tr
                    key={dim}
                    className={cn(
                      "border-b border-border/30 last:border-b-0",
                      dimIdx % 2 === 0 ? "" : "bg-secondary/20"
                    )}
                  >
                    <td className="px-3 py-2 font-medium text-muted-foreground">
                      {dim}
                    </td>
                    {comparison.entries.map((entry) => (
                      <td
                        key={entry.code}
                        className="px-3 py-2 text-foreground/80"
                      >
                        {entry.values[dimIdx] ?? "-"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* ── Candidate buttons ── */}
      {candidates.length > 0 ? (
        <div className="border-t border-border/40 px-5 py-3">
          <p className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            {comparison ? "Select one to explore in full:" : "Possible matches — click to explore:"}
          </p>
          <div className="flex flex-col gap-2">
            {candidates.map((c, i) => (
              <button
                key={c.code}
                type="button"
                onClick={() => onSelect(`Tell me about NOC ${c.code}`)}
                className="flex items-center justify-between rounded-xl border border-border/60 bg-secondary/40 px-4 py-2.5 text-left transition-colors hover:border-accent/40 hover:bg-accent/5"
              >
                <div className="min-w-0">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {c.title || "-"}
                  </span>
                  <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
                    NOC {c.code}
                  </span>
                </div>
                <span
                  className={cn(
                    "ml-3 shrink-0 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-bold",
                    RANK_COLORS[i] ?? RANK_COLORS[2]
                  )}
                >
                  #{i + 1}
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
