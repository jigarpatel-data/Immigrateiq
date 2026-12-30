"use client";

import type { NocComparisonItem, NocComparisonResult } from "@/components/noc/types";
import { cn } from "@/lib/utils";

function normalizeTeer(teer: NocComparisonItem["teer"]): 0 | 1 | 2 | 3 | 4 | 5 {
  if (teer == null || teer === "") return 5;
  const n = typeof teer === "number" ? teer : parseInt(String(teer), 10);
  if (n === 0 || n === 1 || n === 2 || n === 3 || n === 4 || n === 5) return n;
  return 5;
}

function teerBadgeClasses(teer: 0 | 1 | 2 | 3 | 4 | 5) {
  if (teer <= 3) return "bg-accent/15 text-accent";
  return "bg-amber-500/10 text-amber-700 dark:text-amber-400";
}

function prBadge(eligible: boolean) {
  return eligible
    ? { label: "PR Eligible", cls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" }
    : { label: "Not PR Eligible", cls: "bg-red-500/10 text-red-700 dark:text-red-400" };
}

const TEER_LABELS: Record<0 | 1 | 2 | 3 | 4 | 5, string> = {
  0: "0 — Management",
  1: "1 — University degree",
  2: "2 — College / apprenticeship",
  3: "3 — College / apprenticeship",
  4: "4 — High school",
  5: "5 — On-the-job training",
};

type RowProps = { label: string; a: React.ReactNode; b: React.ReactNode };

function CompareRow({ label, a, b }: RowProps) {
  return (
    <tr className="border-t border-border/30">
      <td className="py-2.5 pr-3 text-xs font-medium text-muted-foreground whitespace-nowrap align-top w-28">
        {label}
      </td>
      <td className="py-2.5 pr-3 text-sm text-foreground align-top">{a}</td>
      <td className="py-2.5 text-sm text-foreground align-top">{b}</td>
    </tr>
  );
}

type Props = { data: NocComparisonResult };

export function NocComparisonCard({ data }: Props) {
  if (data.items.length < 2) return null;

  const [itemA, itemB] = data.items;
  const teerA = normalizeTeer(itemA.teer);
  const teerB = normalizeTeer(itemB.teer);
  const prA = prBadge(itemA.pr_eligible);
  const prB = prBadge(itemB.pr_eligible);

  const DutyList = ({ duties }: { duties: string[] }) => (
    <ul className="space-y-0.5 list-disc list-inside">
      {duties.slice(0, 3).map((d, i) => (
        <li key={i} className="text-xs leading-relaxed">{d}</li>
      ))}
    </ul>
  );

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-border/60 bg-card text-foreground">
      {/* Column headers */}
      <div className="grid grid-cols-[7rem_1fr_1fr] gap-x-3 border-b border-border/40 bg-secondary/30 px-4 py-3">
        <div />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-snug tracking-tight">{itemA.occupation_title || "-"}</p>
          <p className="mt-0.5 font-mono text-xs text-muted-foreground">{itemA.noc_code}</p>
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-snug tracking-tight">{itemB.occupation_title || "-"}</p>
          <p className="mt-0.5 font-mono text-xs text-muted-foreground">{itemB.noc_code}</p>
        </div>
      </div>

      {/* Comparison rows */}
      <div className="px-4 pb-1">
        <table className="w-full table-fixed">
          <colgroup>
            <col className="w-28" />
            <col />
            <col />
          </colgroup>
          <tbody>
            <CompareRow
              label="TEER"
              a={
                <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", teerBadgeClasses(teerA))}>
                  {TEER_LABELS[teerA]}
                </span>
              }
              b={
                <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", teerBadgeClasses(teerB))}>
                  {TEER_LABELS[teerB]}
                </span>
              }
            />
            <CompareRow
              label="PR eligibility"
              a={<span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", prA.cls)}>{prA.label}</span>}
              b={<span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", prB.cls)}>{prB.label}</span>}
            />
            {(itemA.pr_note?.trim() || itemB.pr_note?.trim()) ? (
              <CompareRow
                label="PR note"
                a={
                  <p className={cn("text-xs leading-relaxed", itemA.pr_eligible ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400")}>
                    {itemA.pr_note || "-"}
                  </p>
                }
                b={
                  <p className={cn("text-xs leading-relaxed", itemB.pr_eligible ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400")}>
                    {itemB.pr_note || "-"}
                  </p>
                }
              />
            ) : null}
            <CompareRow
              label="Education"
              a={<span className="text-xs">{itemA.education_typically_required || "-"}</span>}
              b={<span className="text-xs">{itemB.education_typically_required || "-"}</span>}
            />
            <CompareRow
              label="Category"
              a={<span className="text-xs">{[itemA.broad_category, itemA.major_group].filter(Boolean).join(" › ") || "-"}</span>}
              b={<span className="text-xs">{[itemB.broad_category, itemB.major_group].filter(Boolean).join(" › ") || "-"}</span>}
            />
            {(itemA.example_duties.length > 0 || itemB.example_duties.length > 0) && (
              <CompareRow
                label="Example duties"
                a={<DutyList duties={itemA.example_duties} />}
                b={<DutyList duties={itemB.example_duties} />}
              />
            )}
            <CompareRow
              label="Summary"
              a={<p className="text-xs leading-relaxed text-muted-foreground">{itemA.explanation || "-"}</p>}
              b={<p className="text-xs leading-relaxed text-muted-foreground">{itemB.explanation || "-"}</p>}
            />
          </tbody>
        </table>
      </div>

      {/* Overall comparison summary */}
      {data.summary?.trim() ? (
        <div className="border-t border-border/40 bg-secondary/20 px-4 py-3">
          <p className="mb-1 text-xs font-medium uppercase tracking-widest text-muted-foreground">
            Immigration summary
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">{data.summary}</p>
        </div>
      ) : null}
    </div>
  );
}
