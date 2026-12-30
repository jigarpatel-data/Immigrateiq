"use client";

import { useEffect, useMemo, useState } from "react";
import type { NocResult } from "@/components/noc/types";
import { cn } from "@/lib/utils";

const LINE_REVEAL_MS = 420;
const SECTION_REVEAL_MS = 160;
const CURSOR_BLINK_MS = 530;

function normalizeTeer(teer: NocResult["teer"]): 0 | 1 | 2 | 3 | 4 | 5 {
  if (teer == null || teer === "") return 5;
  const n = typeof teer === "number" ? teer : parseInt(String(teer), 10);
  if (n === 0 || n === 1 || n === 2 || n === 3 || n === 4 || n === 5) return n;
  return 5;
}

function teerBadgeClasses(teer: 0 | 1 | 2 | 3 | 4 | 5): string {
  if (teer <= 3) return "bg-secondary border border-border/40 text-muted-foreground";
  return "bg-secondary border border-border/40 text-muted-foreground";
}

function confidenceBadgeClasses(pct: number): string {
  if (pct >= 60) return "bg-secondary border border-border/40 text-muted-foreground";
  return "bg-red-500/8 border border-red-500/20 text-red-700 dark:text-red-400/80";
}

function splitExplanationIntoLines(text: string): string[] {
  const t = text.trim();
  if (!t) return [];
  const byNl = t.split(/\n+/).map((s) => s.trim()).filter(Boolean);
  if (byNl.length > 1) return byNl;
  const sentences = t.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  if (sentences.length > 1) return sentences;
  if (t.length <= 120) return [t];
  const chunks: string[] = [];
  const words = t.split(/\s+/);
  let buf = "";
  for (const w of words) {
    const next = buf ? `${buf} ${w}` : w;
    if (next.length > 90 && buf) { chunks.push(buf); buf = w; }
    else { buf = next; }
  }
  if (buf) chunks.push(buf);
  return chunks.length > 0 ? chunks : [t];
}

function parseExampleTitlePills(text: string): string[] {
  return text.split("\n").map((s) => s.trim()).filter(Boolean);
}

const LABEL = "text-[12px] font-medium uppercase tracking-widest text-foreground mb-2";
const DIVIDER = "border-t border-border/40 my-4";

// ── AlsoKnownAs modal ────────────────────────────────────────────────────────

const PILLS_SHOW = 12;

function AlsoKnownAs({ pills }: { pills: string[] }) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = query.trim()
    ? pills.filter((p) => p.toLowerCase().includes(query.toLowerCase()))
    : pills;

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      setQuery("");
    }
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  const visible = showAll ? pills : pills.slice(0, PILLS_SHOW);
  const remaining = pills.length - PILLS_SHOW;

  return (
    <div className={DIVIDER}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-[12px] font-medium uppercase tracking-widest text-foreground mb-2 text-center">Also known as</p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <span>{pills.length} titles</span>
          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {visible.map((label, i) => (
          <span
            key={`${label}-${i}`}
            className="text-[11px] text-foreground/75 bg-secondary border border-border/40 rounded-full px-2.5 py-1"
          >
            {label}
          </span>
        ))}
        {!showAll && remaining > 0 ? (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="text-[11px] text-muted-foreground transition-colors hover:text-foreground cursor-pointer px-2.5 py-1"
          >
            +{remaining} more
          </button>
        ) : null}
      </div>

      {/* Modal */}
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center"
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
        >
          <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-2xl bg-card border border-border/60 sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-border/40 px-5 py-4">
              <div>
                <p className="font-semibold text-foreground">Alternate job titles</p>
                <p className="text-xs text-muted-foreground mt-0.5">{pills.length} official NOC titles</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-border/40 text-muted-foreground transition-colors hover:text-foreground hover:bg-secondary"
                aria-label="Close"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            {pills.length > 10 ? (
              <div className="border-b border-border/40 px-5 py-3">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search titles…"
                  className="w-full rounded-xl border border-border/60 bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>
            ) : null}
            <div className="flex-1 overflow-y-auto px-5 py-3">
              {filtered.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No titles match &ldquo;{query}&rdquo;</p>
              ) : (
                <ul className="columns-1 gap-x-6 sm:columns-2">
                  {filtered.map((label, i) => (
                    <li key={`${label}-${i}`} className="break-inside-avoid py-1.5 text-sm text-muted-foreground">
                      {label}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="border-t border-border/40 px-5 py-3">
              <p className="text-xs text-muted-foreground/60">
                {query ? `${filtered.length} of ${pills.length} titles` : `${pills.length} titles total`}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ── Main card ────────────────────────────────────────────────────────────────

type Props = {
  data: NocResult;
  streamReveal?: boolean;
};

export function NocResultCard({ data, streamReveal = true }: Props) {
  const teer = normalizeTeer(data.teer);
  const confidencePct = Math.round(Math.min(100, Math.max(0, Number(data.confidence) || 0)));
  const duties = (data.example_duties ?? []).slice(0, 8);

  const requirementBullets = useMemo(() => {
    const raw = data.employment_requirements?.trim();
    if (!raw) return [];
    return raw.split(">").map((s) => s.trim()).filter(Boolean);
  }, [data.employment_requirements]);

  const examplePills = useMemo(
    () => (data.example_titles ? parseExampleTitlePills(data.example_titles) : []),
    [data.example_titles]
  );

  const breadcrumb = [data.broad_category, data.major_group].filter(Boolean).join(" › ");

  const explLines = useMemo(() => splitExplanationIntoLines(data.class_definition ?? ""), [data.class_definition]);
  const summaryReqBullets = requirementBullets.slice(0, 2);

  const [visibleExplLines, setVisibleExplLines] = useState(0);
  const [showDetails, setShowDetails] = useState(!streamReveal);
  const [dutyShown, setDutyShown] = useState(0);
  const [showAlternates, setShowAlternates] = useState(!streamReveal);
  const [cursorOn, setCursorOn] = useState(true);

  const explanationDone = !streamReveal || visibleExplLines >= explLines.length;
  const visibleExplChunks = explLines.slice(0, visibleExplLines);
  const showCursor = streamReveal && explLines.length > 0 && !explanationDone;

  useEffect(() => {
    if (!streamReveal) {
      setVisibleExplLines(explLines.length);
      setShowDetails(true);
      setDutyShown(duties.length);
      setShowAlternates(true);
      return;
    }
    setVisibleExplLines(0);
    setShowDetails(false);
    setDutyShown(0);
    setShowAlternates(false);
  }, [data, streamReveal, explLines.length, duties.length]);

  useEffect(() => {
    if (!streamReveal || explLines.length === 0) return;
    if (visibleExplLines >= explLines.length) return;
    const t = window.setTimeout(() => setVisibleExplLines((n) => n + 1), LINE_REVEAL_MS);
    return () => window.clearTimeout(t);
  }, [streamReveal, explLines.length, visibleExplLines]);

  useEffect(() => {
    if (!streamReveal || !explanationDone) return;
    const t = window.setTimeout(() => setShowDetails(true), 200);
    return () => window.clearTimeout(t);
  }, [streamReveal, explanationDone]);

  useEffect(() => {
    if (!streamReveal || !showDetails || duties.length === 0) return;
    if (dutyShown >= duties.length) return;
    const t = window.setTimeout(() => setDutyShown((d) => d + 1), SECTION_REVEAL_MS);
    return () => window.clearTimeout(t);
  }, [streamReveal, showDetails, duties.length, dutyShown]);

  useEffect(() => {
    if (!streamReveal || !showDetails) return;
    const delay = Math.max(0, duties.length * SECTION_REVEAL_MS + 200);
    const t = window.setTimeout(() => setShowAlternates(true), delay);
    return () => window.clearTimeout(t);
  }, [streamReveal, showDetails, duties.length]);

  useEffect(() => {
    if (!streamReveal || explanationDone) return;
    const id = window.setInterval(() => setCursorOn((c) => !c), CURSOR_BLINK_MS);
    return () => window.clearInterval(id);
  }, [streamReveal, explanationDone]);

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-border/60 bg-card p-6 text-foreground">

      {/* Code-corrected warning */}
      {data.code_corrected ? (
        <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[12px] text-amber-700 dark:text-amber-400">
          NOC code auto-corrected from database
        </div>
      ) : null}

      {/* Header */}
      <h3 className="text-xl font-semibold leading-tight text-foreground mb-2 tracking-tight">
        NOC {data.noc_code || "-"} – {data.occupation_title || "-"}
      </h3>

      {/* Badges row */}
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <span className={cn("text-xs font-medium rounded-full px-2.5 py-0.5", teerBadgeClasses(teer))}>
          TEER {teer}
        </span>
        <span
          className={cn("text-xs font-medium rounded-full px-2.5 py-0.5", confidenceBadgeClasses(confidencePct))}
          title="Model-assessed fit for your description (0-100%)"
        >
          Confidence {confidencePct}%
        </span>
      </div>

      {/* Breadcrumb */}
      {breadcrumb ? (
        <p className="text-xs text-muted-foreground leading-relaxed">{breadcrumb}</p>
      ) : null}

      {/* Summary */}
      <div className={DIVIDER} />
      <p className={LABEL}>Summary</p>
      <div className="bg-secondary/30 border border-border/40 rounded-xl p-3.5">
        <div className="min-h-[3rem] space-y-2 text-[13px] text-foreground/80 leading-relaxed">
          {explLines.length === 0 ? (
            <p>-</p>
          ) : visibleExplChunks.length === 0 && streamReveal ? (
            <p className="text-muted-foreground/30">…</p>
          ) : (
            visibleExplChunks.map((line, i) => (
              <p key={`${i}-${line.slice(0, 32)}`} className="animate-in fade-in duration-300">
                {line}
              </p>
            ))
          )}
          {showCursor ? (
            <span
              className={cn("ml-0.5 inline-block h-3 w-0.5 align-text-bottom", cursorOn ? "bg-muted-foreground/50" : "bg-transparent")}
              aria-hidden
            />
          ) : null}
        </div>
        {explanationDone && summaryReqBullets.length > 0 ? (
          <ul className="mt-2 space-y-0.5 border-t border-border/40 pt-2">
            {summaryReqBullets.map((req, i) => (
              <li key={i} className="flex gap-1.5 text-[13px] leading-relaxed text-foreground/80 animate-in fade-in duration-300">
                <span className="mt-0.5 shrink-0 text-foreground/40">•</span>
                <span>{req}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* Details — revealed after summary */}
      {showDetails ? (
        <div className="animate-in fade-in duration-500">

          {/* Key duties */}
          {duties.length > 0 ? (
            <>
              <div className={DIVIDER} />
              <p className={LABEL}>Key duties</p>
              <ul className="list-none space-y-2">
                {duties.slice(0, dutyShown).map((d, i) => (
                  <li key={i} className="relative pl-4 text-sm text-foreground/80 leading-relaxed before:absolute before:left-0 before:content-['•'] before:text-foreground/40">
                    {d}
                  </li>
                ))}
              </ul>
            </>
          ) : null}

          {/* Job requirements */}
          {data.employment_requirements?.trim() ? (
            <>
              <div className={DIVIDER} />
              <p className={LABEL}>Job Requirements</p>
              {requirementBullets.length > 0 ? (
                <ul className="list-none space-y-2">
                  {requirementBullets.map((line, i) => (
                    <li key={i} className="relative pl-4 text-[13px] text-foreground/80 leading-relaxed before:absolute before:left-0 before:content-['•'] before:text-foreground/40">
                      {line}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground leading-relaxed">{data.employment_requirements}</p>
              )}
            </>
          ) : null}

          {/* Also known as */}
          {examplePills.length > 0 ? (
            <AlsoKnownAs pills={examplePills} />
          ) : null}

          {/* PR note */}
          {data.pr_note?.trim() ? (
            <>
              <div className={DIVIDER} />
              <p className={LABEL}>PR Eligibility</p>
              <div
                className={cn(
                  "rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed border-l-[3px]",
                  data.pr_eligible
                    ? "bg-accent/10 border-l-accent text-accent"
                    : "bg-red-500/10 border-l-red-500 text-red-700 dark:text-red-400"
                )}
              >
                {data.pr_note}
              </div>
            </>
          ) : null}

          {/* Related NOC codes */}
          {data.alternate_codes.length > 0 && showAlternates ? (
            <>
              <div className={DIVIDER} />
              <p className={LABEL}>Related NOC codes</p>
              <div className="flex flex-wrap gap-2">
                {data.alternate_codes.map((a) => (
                  <span
                    key={a.code}
                    title={a.title ? `${a.code} - ${a.title}` : a.code}
                    className="inline-flex cursor-default items-center gap-1.5 rounded-xl border border-border/50 bg-secondary px-2.5 py-1 font-mono text-[12px] text-muted-foreground transition-colors hover:border-accent/40 hover:text-foreground"
                  >
                    {a.code}
                  </span>
                ))}
              </div>
            </>
          ) : null}

        </div>
      ) : null}
    </div>
  );
}
