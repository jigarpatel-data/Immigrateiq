"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { usePrimaryOccupation } from "@/hooks/use-primary-occupation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  browseProgramEligibility,
  searchProgramsByOccupation,
} from "@/lib/supabase-program-finder";
import {
  groupNocEligibilityByProgram,
  isEligible,
  type NocProgramEligibility,
  type PathwayRequirements,
} from "@/lib/program-finder-noc-group";
import { sortBrowseStreams } from "@/lib/program-finder-browse-group";
import type {
  ProgramBrowseRow,
  ProgramEligibilityRow,
  ProgramFinderFilterOptions,
  ProgramFinderMode,
} from "@/lib/program-finder-types";
import { Check, Filter, Loader2, Search, X } from "lucide-react";

type ProgramFinderClientProps = {
  filterOptions: ProgramFinderFilterOptions;
  filterError?: string;
};

const DEFAULT_OCCUPATION_NOC = "41220";

/** Shown on NOC results when program_id is Express Entry. */
const EXPRESS_ENTRY_PROGRAM_ID = "program_1";

const EXPRESS_ENTRY_HINT = {
  intro: "If you want to apply for PR, here's how it works.",
  pathwaysIntro:
    "Express Entry has 3 pathways, and you must qualify for at least one:",
  pathways: [
    {
      name: "FSWP",
      detail: "skilled work experience abroad + good language scores + usually a degree",
    },
    {
      name: "FSTP",
      detail:
        "hands-on trade skills (electrician, welder, etc.) with a job offer or certification",
    },
    {
      name: "CEC",
      detail: "already worked in Canada at least a year and want to stay",
    },
  ],
  pool:
    "Once you qualify for any one of these, you join a talent pool. Everyone in the pool gets a score (CRS) based on age, education, experience, and language ability.",
  inviteIntro: "Then Canada invites people from the pool in two ways:",
  invites: [
    {
      name: "General draw",
      detail: "open to everyone, just need a high enough score",
    },
    {
      name: "Category draw",
      detail:
        "like CEC for Canadian experience candidates, or education category draw for specific educational NOC",
    },
  ],
  example:
    "Example: A high school teacher could qualify for the pool via FSWP, FSTP, or CEC, then get invited through either a general draw or an education-category draw — the pathway and the draw type are separate; you just need one of each.",
};

function ExpressEntryHint() {
  return (
    <Accordion type="single" collapsible defaultValue="ee-hint" className="rounded-lg border border-border/60 px-4">
      <AccordionItem value="ee-hint" className="border-b-0">
        <AccordionTrigger className="text-left text-sm font-semibold hover:no-underline">
          How Express Entry works
        </AccordionTrigger>
        <AccordionContent>
          <div className="space-y-4 pb-2 text-sm leading-relaxed text-muted-foreground">
            <p className="text-foreground">{EXPRESS_ENTRY_HINT.intro}</p>
            <div className="space-y-2">
              <p>{EXPRESS_ENTRY_HINT.pathwaysIntro}</p>
              <ul className="list-disc space-y-2 pl-5">
                {EXPRESS_ENTRY_HINT.pathways.map((p) => (
                  <li key={p.name}>
                    <span className="font-medium text-foreground">{p.name}</span>
                    {" – "}
                    {p.detail}
                  </li>
                ))}
              </ul>
            </div>
            <p>{EXPRESS_ENTRY_HINT.pool}</p>
            <div className="space-y-2">
              <p>{EXPRESS_ENTRY_HINT.inviteIntro}</p>
              <ul className="list-disc space-y-2 pl-5">
                {EXPRESS_ENTRY_HINT.invites.map((i) => (
                  <li key={i.name}>
                    <span className="font-medium text-foreground">{i.name}</span>
                    {" – "}
                    {i.detail}
                  </li>
                ))}
              </ul>
            </div>
            <p className="rounded-md bg-muted/40 p-3 text-foreground/90">
              {EXPRESS_ENTRY_HINT.example}
            </p>
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

function formatUserError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("authentication required") || lower.includes("sign in")) {
    return "Please sign in again to use Program Finder.";
  }
  if (lower.includes("fetch failed") || lower.includes("enotfound")) {
    return "Cannot reach Supabase. Check that your project is active and env keys are set.";
  }
  return message;
}

function RequirementsBlock({ text }: { text: string | null }) {
  if (!text?.trim()) {
    return <p className="text-sm text-muted-foreground">No additional requirements listed.</p>;
  }
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length <= 1) {
    return <p className="text-sm leading-relaxed text-muted-foreground whitespace-pre-wrap">{text}</p>;
  }
  return (
    <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

function DetailField({ label, value }: { label: string; value: string | null }) {
  if (!value?.trim()) return null;
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <RequirementsBlock text={value} />
    </div>
  );
}

function PathwayRequirementsSection({
  pathwayReqs,
}: {
  pathwayReqs: PathwayRequirements[];
}) {
  const allReqsIdentical =
    pathwayReqs.length > 1 &&
    pathwayReqs.every((r) => {
      const first = pathwayReqs[0];
      return (
        (r.main_requirements || "") === (first.main_requirements || "") &&
        (r.work_experience || "") === (first.work_experience || "") &&
        (r.language_requirement || "") === (first.language_requirement || "") &&
        (r.job_offer_required || "") === (first.job_offer_required || "") &&
        (r.other || "") === (first.other || "")
      );
    });

  if (
    pathwayReqs.length === 0 ||
    !pathwayReqs.some(
      (r) =>
        r.main_requirements?.trim() ||
        r.work_experience?.trim() ||
        r.language_requirement?.trim() ||
        r.job_offer_required?.trim() ||
        r.other?.trim()
    )
  ) {
    return null;
  }

  if (allReqsIdentical || pathwayReqs.length === 1) {
    return (
      <div className="space-y-4 rounded-lg border border-border/60 bg-muted/30 p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Pathway requirements
        </p>
        <DetailField label="Main requirements" value={pathwayReqs[0].main_requirements} />
        <DetailField label="Work experience" value={pathwayReqs[0].work_experience} />
        <DetailField label="Language requirement" value={pathwayReqs[0].language_requirement} />
        <DetailField label="Job offer required" value={pathwayReqs[0].job_offer_required} />
        <DetailField label="Other" value={pathwayReqs[0].other} />
      </div>
    );
  }

  return (
    <Accordion type="multiple" className="rounded-lg border border-border/60 px-4">
      {pathwayReqs.map((req) => (
        <AccordionItem key={req.pathway} value={req.pathway}>
          <AccordionTrigger className="text-left text-sm font-medium hover:no-underline">
            {req.pathway} — requirements
          </AccordionTrigger>
          <AccordionContent>
            <div className="space-y-4 pb-2">
              <DetailField label="Main requirements" value={req.main_requirements} />
              <DetailField label="Work experience" value={req.work_experience} />
              <DetailField label="Language requirement" value={req.language_requirement} />
              <DetailField label="Job offer required" value={req.job_offer_required} />
              <DetailField label="Other" value={req.other} />
            </div>
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

function NocProgramCard({
  card,
}: {
  card: NocProgramEligibility;
}) {
  const pathwayReqs = card.pathwayRequirements;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-xl leading-snug md:text-2xl">
            {card.program_name}
          </CardTitle>
          <Badge variant="secondary">1 program</Badge>
        </div>
        <CardDescription className="text-sm leading-relaxed">
          <span className="font-mono font-medium text-foreground">{card.noc_code}</span>
          {card.occupation ? (
            <>
              {" · "}
              <span className="text-foreground">{card.occupation}</span>
            </>
          ) : null}
          {card.teer_category ? (
            <>
              {" · "}
              TEER {card.teer_category}
            </>
          ) : null}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {card.program_id === EXPRESS_ENTRY_PROGRAM_ID && <ExpressEntryHint />}

        <PathwayRequirementsSection pathwayReqs={pathwayReqs} />

        <div>
          <h3 className="mb-3 text-sm font-semibold tracking-tight">Can be invited through</h3>
          {card.pathways.length === 0 || card.categories.length === 0 ? (
            <p className="text-sm text-muted-foreground">No draw categories listed.</p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[140px]">Draw category</TableHead>
                    {card.pathways.map((pathway) => (
                      <TableHead key={pathway} className="whitespace-nowrap text-center">
                        {pathway}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {card.categories.map((category) => (
                    <TableRow key={category.raw}>
                      <TableCell className="font-medium">{category.label}</TableCell>
                      {card.pathways.map((pathway) => {
                        const ok = isEligible(card, category.raw, pathway);
                        return (
                          <TableCell key={pathway} className="text-center">
                            {ok ? (
                              <Check
                                className="mx-auto h-4 w-4 text-primary"
                                aria-label={`Eligible: ${category.label} × ${pathway}`}
                              />
                            ) : (
                              <span className="text-muted-foreground/40" aria-label="Not eligible">
                                —
                              </span>
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            Pathways are how you apply. Draw categories are how you may be invited. A checkmark
            means this NOC is eligible for that pathway × draw combination.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function BrowseStreamCard({ row }: { row: ProgramBrowseRow }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-xl leading-snug md:text-2xl">{row.stream_name}</CardTitle>
          <Badge variant="secondary">{row.program_name}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {row.program_id === EXPRESS_ENTRY_PROGRAM_ID && <ExpressEntryHint />}

        {row.program_requirement?.trim() ? (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold tracking-tight">Stream requirements</h3>
            <RequirementsBlock text={row.program_requirement} />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No stream requirements listed.</p>
        )}
      </CardContent>
    </Card>
  );
}

export function ProgramFinderClient({
  filterOptions,
  filterError,
}: ProgramFinderClientProps) {
  const searchParams = useSearchParams();
  const { primaryOccupation } = usePrimaryOccupation();
  const effectiveDefaultNoc = primaryOccupation?.nocCode || DEFAULT_OCCUPATION_NOC;
  const userEditedSearchRef = useRef(false);

  const [mode, setMode] = useState<ProgramFinderMode>("occupation");
  const [searchInput, setSearchInput] = useState(effectiveDefaultNoc);
  const [appliedSearch, setAppliedSearch] = useState(effectiveDefaultNoc);
  const [programFilter, setProgramFilter] = useState("All");
  const [streamFilter, setStreamFilter] = useState("All");

  const [occupationRows, setOccupationRows] = useState<ProgramEligibilityRow[]>([]);
  const [browseRows, setBrowseRows] = useState<ProgramBrowseRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(filterError ?? null);
  const [hasSearchedOccupation, setHasSearchedOccupation] = useState(false);
  const [hasSearchedBrowse, setHasSearchedBrowse] = useState(false);

  const browseFilters = useMemo(
    () => ({
      programId: programFilter,
      streamName: streamFilter,
    }),
    [programFilter, streamFilter]
  );

  const hasActiveFilters =
    programFilter !== "All" ||
    streamFilter !== "All" ||
    searchInput.trim().length > 0 ||
    hasSearchedBrowse;

  const browseStreams = useMemo(() => sortBrowseStreams(browseRows), [browseRows]);
  const nocProgramCards = useMemo(() => groupNocEligibilityByProgram(occupationRows), [occupationRows]);

  const runSearch = useCallback(
    async (term: string, searchMode: ProgramFinderMode) => {
      setLoading(true);
      setError(null);

      if (searchMode === "occupation") {
        setHasSearchedOccupation(true);
        const result = await searchProgramsByOccupation(term, {
          programId: "All",
          streamName: "All",
          categoryName: "All",
        });
        if (result.error) {
          setError(formatUserError(result.error));
          setOccupationRows([]);
        } else {
          setOccupationRows(result.rows ?? []);
          setError(null);
        }
      } else {
        setHasSearchedBrowse(true);
        const result = await browseProgramEligibility(term, browseFilters);
        if (result.error) {
          setError(formatUserError(result.error));
          setBrowseRows([]);
        } else {
          setBrowseRows(result.rows ?? []);
          setError(null);
        }
      }
      setLoading(false);
    },
    [browseFilters]
  );

  useEffect(() => {
    const noc = searchParams.get("noc")?.trim();
    const program = searchParams.get("program")?.trim();
    if (noc) {
      userEditedSearchRef.current = true;
      setMode("occupation");
      setSearchInput(noc);
      setAppliedSearch(noc);
      void runSearch(noc, "occupation");
    } else if (program) {
      userEditedSearchRef.current = true;
      setMode("program");
      setSearchInput(program);
      setAppliedSearch(program);
      const match = filterOptions.programs.find(
        (p) => p.name.toLowerCase() === program.toLowerCase() || p.id === program
      );
      if (match) setProgramFilter(match.id);
      void runSearch(program, "program");
    } else {
      setMode("occupation");
      setSearchInput(effectiveDefaultNoc);
      setAppliedSearch(effectiveDefaultNoc);
      void runSearch(effectiveDefaultNoc, "occupation");
    }
    // Only on mount / URL change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    if (!primaryOccupation) return;
    if (searchParams.get("noc")?.trim() || searchParams.get("program")?.trim()) return;
    if (userEditedSearchRef.current) return;
    if (mode !== "occupation") return;
    if (appliedSearch === primaryOccupation.nocCode) return;
    setSearchInput(primaryOccupation.nocCode);
    setAppliedSearch(primaryOccupation.nocCode);
    void runSearch(primaryOccupation.nocCode, "occupation");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primaryOccupation?.nocCode]);

  const handleSearch = () => {
    userEditedSearchRef.current = true;
    const term = searchInput.trim() || (mode === "occupation" ? effectiveDefaultNoc : "");
    if (mode === "occupation" && !searchInput.trim()) {
      setSearchInput(effectiveDefaultNoc);
    }
    setAppliedSearch(term);
    void runSearch(term, mode);
  };

  const handleReset = () => {
    userEditedSearchRef.current = false;
    setProgramFilter("All");
    setStreamFilter("All");
    setError(null);
    if (mode === "occupation") {
      setSearchInput(effectiveDefaultNoc);
      setAppliedSearch(effectiveDefaultNoc);
      void runSearch(effectiveDefaultNoc, "occupation");
    } else {
      setSearchInput("");
      setAppliedSearch("");
      setBrowseRows([]);
      setHasSearchedBrowse(false);
    }
  };

  const resultSummary = () => {
    if (mode === "occupation" && hasSearchedOccupation && appliedSearch) {
      const n = nocProgramCards.length;
      return `${n} program${n === 1 ? "" : "s"} found for "${appliedSearch}"`;
    }
    if (mode === "program" && hasSearchedBrowse) {
      const n = browseStreams.length;
      return `${n} stream${n === 1 ? "" : "s"} found`;
    }
    return null;
  };

  const hasSearched = mode === "occupation" ? hasSearchedOccupation : hasSearchedBrowse;
  const currentRowsEmpty =
    mode === "occupation" ? occupationRows.length === 0 : browseRows.length === 0;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="space-y-2">
        <h1 className="font-headline text-2xl font-semibold tracking-tight md:text-3xl">
          Program Finder
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          Find immigration programs and streams you may be eligible for based on your occupation or
          NOC code, or browse programs to explore pathways and requirements.
        </p>
      </div>

      <Card className="shadow-md">
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Search</CardTitle>
          <CardDescription>
            Switch between occupation lookup and program browse. Use filters to narrow results.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs
            value={mode}
            onValueChange={(v) => {
              const next = v as ProgramFinderMode;
              setMode(next);
              setError(null);
              if (next === "occupation") {
                setProgramFilter("All");
                setStreamFilter("All");
                setSearchInput(effectiveDefaultNoc);
                setAppliedSearch(effectiveDefaultNoc);
                void runSearch(effectiveDefaultNoc, "occupation");
              } else {
                setError(null);
                setSearchInput("");
                setAppliedSearch("");
              }
            }}
          >
            <TabsList className="grid w-full max-w-md grid-cols-2">
              <TabsTrigger value="occupation">By occupation / NOC</TabsTrigger>
              <TabsTrigger value="program">Browse by program</TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="flex flex-col gap-4 lg:flex-row lg:items-end">
            <div className="relative min-w-0 flex-1 space-y-2">
              <Label htmlFor="program-finder-search" className="text-xs text-muted-foreground">
                {mode === "occupation" ? "Occupation or NOC code" : "Program, stream, or keyword"}
              </Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  id="program-finder-search"
                  className="pl-9"
                  placeholder={
                    mode === "occupation"
                      ? "e.g. 41220, secondary school teacher"
                      : "e.g. Express Entry, stream name"
                  }
                  value={searchInput}
                  onChange={(e) => {
                    userEditedSearchRef.current = true;
                    setSearchInput(e.target.value);
                  }}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  autoComplete="off"
                />
              </div>
            </div>
            <Button type="button" onClick={handleSearch} disabled={loading} className="lg:mb-0.5">
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Searching…
                </>
              ) : (
                "Search"
              )}
            </Button>
          </div>

          {mode === "occupation" && primaryOccupation && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {appliedSearch === primaryOccupation.nocCode ? (
                <span>
                  Showing programs for your primary occupation:{" "}
                  <span className="font-medium text-foreground">
                    NOC {primaryOccupation.nocCode} — {primaryOccupation.jobTitle}
                  </span>
                </span>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => {
                    userEditedSearchRef.current = false;
                    setSearchInput(primaryOccupation.nocCode);
                    setAppliedSearch(primaryOccupation.nocCode);
                    void runSearch(primaryOccupation.nocCode, "occupation");
                  }}
                >
                  Use my primary NOC ({primaryOccupation.nocCode})
                </Button>
              )}
            </div>
          )}

          {mode === "program" && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="grid flex-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">
                    Program {filterOptions.programs.length > 0 && `(${filterOptions.programs.length})`}
                  </Label>
                  <Select value={programFilter} onValueChange={setProgramFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder="All programs" />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="All">All programs</SelectItem>
                      {filterOptions.programs.map((program) => (
                        <SelectItem key={program.id} value={program.id}>
                          {program.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">
                    Stream {filterOptions.streamNames.length > 0 && `(${filterOptions.streamNames.length})`}
                  </Label>
                  <Select value={streamFilter} onValueChange={setStreamFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder="All streams" />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      <SelectItem value="All">All streams</SelectItem>
                      {filterOptions.streamNames.map((name) => (
                        <SelectItem key={name} value={name}>
                          {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleReset}
                  className="shrink-0"
                >
                  <X className="mr-2 h-4 w-4" />
                  Clear filters
                </Button>
              )}
            </div>
          )}

          {hasSearched && resultSummary() && (
            <div className="text-xs text-muted-foreground">{resultSummary()}</div>
          )}
        </CardContent>
      </Card>

      <div>
        {loading ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Loader2 className="mb-4 h-12 w-12 animate-spin text-primary" />
            <p className="text-lg font-semibold">Loading programs…</p>
          </div>
        ) : error ? (
          <div className="rounded-lg border border-destructive bg-destructive/10 p-6 text-center text-destructive">
            <X className="mx-auto mb-4 h-12 w-12" />
            <p className="text-lg font-semibold">Failed to load data</p>
            <p className="mt-2 text-sm">{error}</p>
          </div>
        ) : !hasSearched && mode === "occupation" ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <Search className="mx-auto mb-4 h-12 w-12 opacity-50" />
              <p className="text-lg font-semibold">Search by your occupation or NOC</p>
              <p className="mt-2 text-sm">
                Enter a 5-digit NOC code or occupation title to see eligible programs, pathways, and
                draw categories.
              </p>
            </CardContent>
          </Card>
        ) : !hasSearched && mode === "program" ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <Filter className="mx-auto mb-4 h-12 w-12 opacity-50" />
              <p className="text-lg font-semibold">Browse programs and streams</p>
              <p className="mt-2 text-sm">
                Use filters or search, then click Search to see program pathways and requirements.
              </p>
            </CardContent>
          </Card>
        ) : currentRowsEmpty ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <Filter className="mx-auto mb-4 h-12 w-12 opacity-50" />
              <p className="text-lg font-semibold">No programs found</p>
              <p className="mt-2 text-sm">Try a different NOC, occupation, or filter combination.</p>
            </CardContent>
          </Card>
        ) : mode === "occupation" ? (
          <div className="space-y-8">
            {nocProgramCards.map((card) => (
              <NocProgramCard key={card.program_id} card={card} />
            ))}
          </div>
        ) : (
          <div className="space-y-8">
            {browseStreams.map((row) => (
              <BrowseStreamCard key={row.stream_id} row={row} />
            ))}
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        This tool is for informational purposes only and does not constitute legal or immigration
        advice. Always verify eligibility on official government sources.
      </p>
    </div>
  );
}
