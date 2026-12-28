
"use client";

import { useState, useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { Bar, BarChart, CartesianGrid, XAxis, Pie, PieChart } from "recharts";
import { TrendingUp, Target, Users, CheckCircle, Calculator, Sparkles, Bot, Maximize2, Minimize2, Briefcase } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { usePrimaryOccupation } from "@/hooks/use-primary-occupation";
import { OwpsNocPicker } from "@/components/owps-noc-picker";
import {
  getHighWagePointsForTier,
  getHighWageTierLabel,
} from "@/lib/ircc-high-wage-nocs";
import { subscribeCrsScore, subscribeHypotheticalCrsScore, subscribeCrsAiScore, type CrsScoreDocument } from "@/lib/crs-storage";
import {
  subscribeOntarioWorkforcePriorityScore,
  subscribeOntarioWorkforcePriorityAiScore,
  type OntarioWorkforcePriorityScoreDocument,
} from "@/lib/ontario-workforce-priority-storage";
import {
  subscribeBcSkillsImmigrationScore,
  type BcSkillsImmigrationScoreDocument,
} from "@/lib/bc-skills-immigration-storage";
import {
  subscribeBcEntrepreneurBaseScore,
  type BcEntrepreneurBaseScoreDocument,
} from "@/lib/bc-entrepreneur-base-storage";
import {
  subscribeManitobaEoiScore,
  type ManitobaEoiScoreDocument,
} from "@/lib/manitoba-eoi-storage";
import { subscribeDashboardPreferences, type DashboardCardPreferences } from "@/lib/dashboard-preferences";
import { getSupabaseDraws } from "@/lib/supabase-draws";
import { TRACKED_PROGRAMS } from "@/lib/program-tracker-data";
import type { ChartConfig } from "@/components/ui/chart";
import { cn } from "@/lib/utils";
import {
  readDashboardStash,
  writeDashboardStash,
  type DashboardLatestDraw,
} from "@/lib/dashboard-stash";

function formatFirestoreDate(ts: unknown): string {
  if (ts && typeof ts === "object" && "seconds" in ts) {
    const s = (ts as { seconds: number }).seconds;
    if (typeof s === "number") return new Date(s * 1000).toLocaleDateString();
  }
  return "—";
}

function formatChartDateLabel(rawDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(rawDate.trim());
  if (!match) return rawDate;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(d.getTime())) return rawDate;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

type RecentDrawRow = {
  id: string;
  date: string;
  program: string;
  invitations: string;
  score: string;
};

const chartConfig = {
  score: {
    label: "CRS Cutoff",
    color: "hsl(var(--chart-1))",
  },
  yours: {
    label: "Your CRS",
    color: "hsl(var(--chart-2))",
  },
} satisfies ChartConfig;

const eligibilityConfig = {
    value: {
      label: "Scores saved",
    },
    "Express Entry": {
      label: "Express Entry",
      color: "hsl(var(--chart-1))",
    },
    PNP: {
      label: "PNP Streams",
      color: "hsl(var(--chart-2))",
    },
    Other: {
      label: "Not calculated",
      color: "hsl(var(--chart-3))",
    },
} satisfies ChartConfig;

export default function DashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const {
    primaryOccupation,
    loading: primaryOccLoading,
    saving: primaryOccSaving,
    saveFromMatch: savePrimaryOccupation,
    clear: clearPrimaryOccupation,
  } = usePrimaryOccupation();
  const [editingPrimaryOcc, setEditingPrimaryOcc] = useState(false);
  const userId = user?.uid ?? "";
  const hydratedUserRef = useRef<string | null>(null);

  const [crsScore, setCrsScore] = useState<CrsScoreDocument | null>(null);
  const [crsAiScore, setCrsAiScore] = useState<CrsScoreDocument | null>(null);
  const [hypotheticalScore, setHypotheticalScore] = useState<CrsScoreDocument | null>(null);
  const [owpsScore, setOwpsScore] = useState<OntarioWorkforcePriorityScoreDocument | null>(null);
  const [owpsAiScore, setOwpsAiScore] = useState<OntarioWorkforcePriorityScoreDocument | null>(null);
  const [bcSiScore, setBcSiScore] = useState<BcSkillsImmigrationScoreDocument | null>(null);
  const [bcEiBaseScore, setBcEiBaseScore] =
    useState<BcEntrepreneurBaseScoreDocument | null>(null);
  const [mbEoiScore, setMbEoiScore] = useState<ManitobaEoiScoreDocument | null>(null);
  const [dashboardPrefs, setDashboardPrefs] = useState<DashboardCardPreferences>({
    showCurrentCrs: true,
    showHypotheticalCrs: true,
    showOntarioWorkforcePriority: true,
    showOntarioWorkforcePriorityAi: true,
    showBcSkillsImmigration: true,
    showBcEntrepreneurBase: true,
    showManitobaEoi: true,
  });
  const [firestoreReady, setFirestoreReady] = useState(false);
  const [ontarioTableOpen, setOntarioTableOpen] = useState(true);
  const [latestDraw, setLatestDraw] = useState<DashboardLatestDraw | null>(null);
  const [latestDrawLoading, setLatestDrawLoading] = useState(true);
  const [latestDrawRefreshing, setLatestDrawRefreshing] = useState(false);
  const [recentDraws, setRecentDraws] = useState<RecentDrawRow[]>([]);
  const [recentDrawsLoading, setRecentDrawsLoading] = useState(true);

  /** Restore cached dashboard snapshot before paint (per user). */
  useLayoutEffect(() => {
    if (!userId) {
      hydratedUserRef.current = null;
      return;
    }
    if (hydratedUserRef.current === userId) return;
    hydratedUserRef.current = userId;

    const stash = readDashboardStash(userId);
    if (!stash) return;

    setOntarioTableOpen(stash.ontarioTableOpen);
    if (stash.hasValidLatestDraw && stash.latestDraw) {
      setLatestDraw(stash.latestDraw);
      setLatestDrawLoading(false);
    }
    if (stash.hasValidScores) {
      setCrsScore(stash.crsScore);
      setCrsAiScore(stash.crsAiScore);
      setHypotheticalScore(stash.hypotheticalScore);
      setOwpsScore(stash.owpsScore);
      setOwpsAiScore(stash.owpsAiScore);
      setBcSiScore(stash.bcSiScore);
      setBcEiBaseScore(stash.bcEiBaseScore);
      setMbEoiScore(stash.mbEoiScore);
      setDashboardPrefs(stash.dashboardPrefs);
      setFirestoreReady(true);
    }
  }, [userId]);

  const showOtherScoresSection =
    dashboardPrefs.showOntarioWorkforcePriority ||
    dashboardPrefs.showBcSkillsImmigration ||
    dashboardPrefs.showBcEntrepreneurBase ||
    dashboardPrefs.showManitobaEoi;

  useEffect(() => {
    if (!user) return;

    let cancelled = false;
    const unsubs: Array<() => void> = [];

    void (async () => {
      try {
        // Ensure Auth token is attached to Firestore before listeners start (avoids transient permission-denied).
        await user.getIdToken(true);
      } catch (e) {
        console.warn("[dashboard] getIdToken before Firestore listeners:", e);
      }
      if (cancelled) return;
      setFirestoreReady(true);

      unsubs.push(
        subscribeCrsScore(user.uid, setCrsScore),
        subscribeCrsAiScore(user.uid, setCrsAiScore),
        subscribeHypotheticalCrsScore(user.uid, setHypotheticalScore),
        subscribeOntarioWorkforcePriorityScore(user.uid, setOwpsScore),
        subscribeOntarioWorkforcePriorityAiScore(user.uid, setOwpsAiScore),
        subscribeBcSkillsImmigrationScore(user.uid, setBcSiScore),
        subscribeBcEntrepreneurBaseScore(user.uid, setBcEiBaseScore),
        subscribeManitobaEoiScore(user.uid, setMbEoiScore),
        subscribeDashboardPreferences(user.uid, setDashboardPrefs)
      );
    })();

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [user]);

  /** Persist scores, prefs, and UI (not latest draw — separate TTL). */
  useEffect(() => {
    if (!userId) return;
    writeDashboardStash(userId, {
      ontarioTableOpen,
      crsScore,
      crsAiScore,
      hypotheticalScore,
      owpsScore,
      owpsAiScore,
      bcSiScore,
      bcEiBaseScore,
      mbEoiScore,
      dashboardPrefs,
    });
  }, [
    userId,
    ontarioTableOpen,
    crsScore,
    crsAiScore,
    hypotheticalScore,
    owpsScore,
    owpsAiScore,
    bcSiScore,
    bcEiBaseScore,
    mbEoiScore,
    dashboardPrefs,
  ]);

  useEffect(() => {
    if (!userId) return;
    writeDashboardStash(userId, { latestDraw });
  }, [userId, latestDraw]);

  /** Stale-while-revalidate: show cached latest draw, refresh recent draws in background. */
  useEffect(() => {
    if (!userId) return;

    const stash = readDashboardStash(userId);
    const hasCachedDraw = stash?.hasValidLatestDraw && !!stash.latestDraw;
    if (!hasCachedDraw) {
      setLatestDrawLoading(true);
    } else {
      setLatestDrawRefreshing(true);
    }
    setRecentDrawsLoading(true);

    let active = true;
    void (async () => {
      try {
        const result = await getSupabaseDraws(undefined, { province: "Express Entry" });
        if (!active) return;
        const draws = result.draws ?? [];
        const seenDrawKeys = new Set<string>();
        const uniqueDraws: typeof draws = [];
        for (const d of draws) {
          const date = d.fields["Draw Date"] ?? "—";
          const category = d.fields["Category"] || d.fields["Province"] || "Express Entry";
          const score = d.fields["Score"] ?? "—";
          const invitations = d.fields["Total Draw Invitations"] ?? "—";
          const key = d.id?.trim() || `${date}|${category}|${score}|${invitations}`;
          if (seenDrawKeys.has(key)) continue;
          seenDrawKeys.add(key);
          uniqueDraws.push(d);
        }
        const mapped: RecentDrawRow[] = uniqueDraws.slice(0, 8).map((d) => {
          const date = d.fields["Draw Date"] ?? "—";
          const program = d.fields["Category"] || d.fields["Province"] || "Express Entry";
          const invitations = d.fields["Total Draw Invitations"] ?? "—";
          const score = d.fields["Score"] ?? "—";
          return {
            id: d.id?.trim() || `${date}|${program}|${score}|${invitations}`,
            date,
            program,
            invitations,
            score,
          };
        });
        setRecentDraws(mapped);

        const first = uniqueDraws[0];
        if (first) {
          const draw: DashboardLatestDraw = {
            score: first.fields["Score"] ?? "—",
            program: "Express Entry",
            date: first.fields["Draw Date"] ?? "",
          };
          setLatestDraw(draw);
          writeDashboardStash(userId, { latestDraw: draw });
        } else if (!hasCachedDraw) {
          setLatestDraw(null);
          writeDashboardStash(userId, { latestDraw: null });
        }
      } catch (e) {
        console.warn("[dashboard] failed to fetch draws:", e);
      } finally {
        if (active) {
          setLatestDrawLoading(false);
          setLatestDrawRefreshing(false);
          setRecentDrawsLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [userId]);

  const chartData = (() => {
    const points = recentDraws
      .slice(0, 6)
      .map((d) => {
        const n = Number(String(d.score).replace(/,/g, ""));
        const label = formatChartDateLabel(d.date);
        return {
          month: label,
          score: Number.isFinite(n) ? n : 0,
        };
      })
      .reverse();
    return points.length > 0 ? points : [{ month: "—", score: 0 }];
  })();

  const eligibilityData = (() => {
    const ee = crsScore ? 1 : 0;
    const pnp =
      (owpsScore ? 1 : 0) +
      (bcSiScore ? 1 : 0) +
      (bcEiBaseScore ? 1 : 0) +
      (mbEoiScore ? 1 : 0);
    if (!ee && !pnp) {
      return [{ program: "Other", value: 1, fill: "hsl(var(--chart-3))" }];
    }
    const rows: { program: string; value: number; fill: string }[] = [];
    if (ee) rows.push({ program: "Express Entry", value: ee, fill: "hsl(var(--chart-1))" });
    if (pnp) rows.push({ program: "PNP", value: pnp, fill: "hsl(var(--chart-2))" });
    return rows;
  })();

  const eligibilityStatus = (() => {
    if (!firestoreReady || latestDrawLoading) return null;
    if (!crsScore || !latestDraw || !latestDraw.score || latestDraw.score === "—") return null;
    const drawScore = Number(latestDraw.score.replace(/,/g, ""));
    if (isNaN(drawScore)) return null;
    return crsScore.result.total_crs >= drawScore ? "Likely Eligible" : "Below Cutoff";
  })();

  return (
    <div className="space-y-6">
      <Card className="border shadow-sm">
        <CardContent className="p-4 sm:p-5">
          {primaryOccLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-8 w-full max-w-md" />
            </div>
          ) : primaryOccupation && !editingPrimaryOcc ? (
            (() => {
              const pts = getHighWagePointsForTier(primaryOccupation.highWageTier);
              const isHighWage = primaryOccupation.highWageTier !== "none";
              return (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <Briefcase className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      <span>Primary Occupation</span>
                    </div>
                    <p className="text-base font-semibold leading-snug text-foreground">
                      <span className="font-mono">{primaryOccupation.nocCode}</span>
                      {" — "}
                      {primaryOccupation.jobTitle}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">TEER {primaryOccupation.teer}</Badge>
                      <Badge variant={primaryOccupation.teer <= 3 ? "secondary" : "outline"}>
                        {primaryOccupation.teer <= 3
                          ? "Express Entry Eligible"
                          : "Check PNP Pathways"}
                      </Badge>
                      {isHighWage ? (
                        <Badge
                          variant="secondary"
                          className="border-accent/40 bg-accent/15 text-foreground"
                        >
                          High-Wage · {getHighWageTierLabel(primaryOccupation.highWageTier)} (+
                          {pts.workExtra} work / {pts.jobOffer} job offer)
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="font-normal text-muted-foreground"
                        >
                          Standard wage
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    <Button variant="outline" size="sm" asChild>
                      <Link href="/program-finder">Eligible Programs</Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/draw-tracker?noc=${primaryOccupation.nocCode}`}>
                        Relevant Draws
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingPrimaryOcc(true)}
                    >
                      Change
                    </Button>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-accent" aria-hidden />
                    <h2 className="text-sm font-semibold">Primary Occupation</h2>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Add your current occupation.
                  </p>
                </div>
                {primaryOccupation && (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={primaryOccSaving}
                      onClick={() => setEditingPrimaryOcc(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={primaryOccSaving}
                      onClick={async () => {
                        const { error } = await clearPrimaryOccupation();
                        if (error) {
                          toast({
                            variant: "destructive",
                            title: "Could not clear occupation",
                            description: error,
                          });
                        } else {
                          setEditingPrimaryOcc(false);
                          toast({ title: "Primary occupation cleared" });
                        }
                      }}
                    >
                      Clear
                    </Button>
                  </div>
                )}
              </div>
              <OwpsNocPicker
                label="Search by job title or 5-digit NOC"
                showHighWageBadge
                showOwpsMapping={false}
                hideSelectedBanner
                disabled={primaryOccSaving}
                onSelect={async (match) => {
                  const { error } = await savePrimaryOccupation(match);
                  if (error) {
                    toast({
                      variant: "destructive",
                      title: "Could not save primary occupation",
                      description: error,
                    });
                  } else {
                    setEditingPrimaryOcc(false);
                    toast({
                      title: "Primary occupation saved",
                      description: `NOC ${match.nocCode} (${getHighWageTierLabel(
                        match.highWageTier
                      )})`,
                    });
                  }
                }}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {dashboardPrefs.showCurrentCrs && (
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="min-w-0 flex-1 text-sm font-medium leading-snug break-words">
              Current CRS Score
            </CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {!firestoreReady ? (
              <>
                <Skeleton className="h-8 w-24 mb-2" />
                <Skeleton className="h-3 w-36" />
              </>
            ) : crsScore ? (
              <>
                <div className="text-xl md:text-2xl font-bold">{crsScore.result.total_crs}</div>
                {crsScore.languageScoreLabel && (
                  <p className="text-xs text-muted-foreground font-mono">
                    {crsScore.languageScoreLabel}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  {crsScore.updatedAt && "seconds" in crsScore.updatedAt
                    ? `Saved ${new Date(crsScore.updatedAt.seconds * 1000).toLocaleDateString()}`
                    : "Saved to profile"}
                </p>
                <Link href="/crs-calculator?from=dashboard">
                  <Button
                    variant="link"
                    className="h-auto w-full justify-start whitespace-normal p-0 text-left text-xs mt-1"
                  >
                    Recalculate
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <div className="text-xl md:text-2xl font-bold text-muted-foreground">—</div>
                <p className="text-xs text-muted-foreground">No score saved yet</p>
                <Link href="/crs-calculator?from=dashboard">
                  <Button
                    variant="link"
                    className="h-auto w-full justify-start whitespace-normal p-0 text-left text-xs mt-1"
                  >
                    <Calculator className="h-3 w-3 mr-1 inline" />
                    Calculate CRS Score
                  </Button>
                </Link>
              </>
            )}
          </CardContent>
        </Card>
        )}
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="min-w-0 flex-1 text-sm font-medium leading-snug break-words">
              CRS Score (AI)
            </CardTitle>
            <Bot className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {!firestoreReady ? (
              <>
                <Skeleton className="h-8 w-24 mb-2" />
                <Skeleton className="h-3 w-36" />
              </>
            ) : crsAiScore ? (
              <>
                <div className="text-xl md:text-2xl font-bold">{crsAiScore.result.total_crs}</div>
                <p className="text-xs text-muted-foreground">
                  {crsAiScore.updatedAt && "seconds" in crsAiScore.updatedAt
                    ? `Saved ${new Date(crsAiScore.updatedAt.seconds * 1000).toLocaleDateString()}`
                    : "From AI interview"}
                </p>
                <Link href="/crs-ai-calculator">
                  <Button
                    variant="link"
                    className="h-auto w-full justify-start whitespace-normal p-0 text-left text-xs mt-1"
                  >
                    Recalculate with AI
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <div className="text-xl md:text-2xl font-bold text-muted-foreground">—</div>
                <p className="text-xs text-muted-foreground">No AI CRS score saved yet</p>
                <Link href="/crs-ai-calculator">
                  <Button
                    variant="link"
                    className="h-auto w-full justify-start whitespace-normal p-0 text-left text-xs mt-1"
                  >
                    <Calculator className="h-3 w-3 mr-1 inline" />
                    Calculate with AI
                  </Button>
                </Link>
              </>
            )}
          </CardContent>
        </Card>
        {dashboardPrefs.showHypotheticalCrs && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Hypothetical CRS Score
            </CardTitle>
            <Sparkles className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {!firestoreReady ? (
              <>
                <Skeleton className="h-8 w-24 mb-2" />
                <Skeleton className="h-3 w-36" />
              </>
            ) : hypotheticalScore ? (
              <>
                <div className="text-xl md:text-2xl font-bold">{hypotheticalScore.result.total_crs}</div>
                {hypotheticalScore.languageScoreLabel && (
                  <p className="text-xs text-muted-foreground font-mono">
                    {hypotheticalScore.languageScoreLabel}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  {hypotheticalScore.updatedAt && "seconds" in hypotheticalScore.updatedAt
                    ? `Saved ${new Date(hypotheticalScore.updatedAt.seconds * 1000).toLocaleDateString()}`
                    : "From Advanced section"}
                </p>
                <Link href="/crs-calculator?from=dashboard">
                  <Button
                    variant="link"
                    className="h-auto w-full justify-start whitespace-normal p-0 text-left text-xs mt-1"
                  >
                    Update hypothetical
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <div className="text-xl md:text-2xl font-bold text-muted-foreground">—</div>
                <p className="text-xs text-muted-foreground">No hypothetical score saved</p>
                <Link href="/crs-calculator?from=dashboard">
                  <Button
                    variant="link"
                    className="h-auto w-full justify-start whitespace-normal p-0 text-left text-xs mt-1"
                  >
                    <Calculator className="h-3 w-3 mr-1 inline" />
                    Try Advanced: Score variation
                  </Button>
                </Link>
              </>
            )}
          </CardContent>
        </Card>
        )}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Eligibility Status
            </CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {!firestoreReady || latestDrawLoading ? (
              <>
                <Skeleton className="h-8 w-32 mb-2" />
                <Skeleton className="h-3 w-40" />
              </>
            ) : eligibilityStatus ? (
              <>
                <div className="text-xl md:text-2xl font-bold">{eligibilityStatus}</div>
                <p className="text-xs text-muted-foreground">
                  {eligibilityStatus === "Likely Eligible"
                    ? "Your CRS meets the latest draw cutoff"
                    : "Your CRS is below the latest draw cutoff"}
                </p>
              </>
            ) : (
              <>
                <div className="text-xl md:text-2xl font-bold text-muted-foreground">—</div>
                <p className="text-xs text-muted-foreground">Calculate your CRS score to see eligibility</p>
                <Link href="/crs-calculator?from=dashboard">
                  <Button variant="link" className="h-auto w-full justify-start p-0 text-xs mt-1">
                    <Calculator className="h-3 w-3 mr-1 inline" />
                    Calculate CRS Score
                  </Button>
                </Link>
              </>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Latest Draw Score
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {latestDrawLoading ? (
              <>
                <Skeleton className="h-8 w-20 mb-2" />
                <Skeleton className="h-3 w-28" />
              </>
            ) : latestDraw ? (
              <>
                <div className="text-xl md:text-2xl font-bold">{latestDraw.score}</div>
                <p className="text-xs text-muted-foreground">{latestDraw.program}</p>
                {latestDraw.date && (
                  <p className="text-xs text-muted-foreground">{latestDraw.date}</p>
                )}
                {latestDrawRefreshing && (
                  <p className="text-xs text-muted-foreground">Updating…</p>
                )}
              </>
            ) : (
              <>
                <div className="text-xl md:text-2xl font-bold text-muted-foreground">—</div>
                <p className="text-xs text-muted-foreground">No draw data available</p>
              </>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Active Programs
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl md:text-2xl font-bold">{TRACKED_PROGRAMS.length}</div>
            <p className="text-xs text-muted-foreground">
              Programs tracked by Next Stop
            </p>
            <Link href="/program-tracker">
              <Button variant="link" className="h-auto w-full justify-start p-0 text-xs mt-1">
                View all programs
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      {showOtherScoresSection && (
        <Card>
          <CardHeader
            className={cn(
              "flex flex-row flex-wrap items-start justify-between gap-2 space-y-0",
              ontarioTableOpen && "pb-3"
            )}
          >
            <CardTitle className="text-base">Other Score</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 gap-2"
              onClick={() => setOntarioTableOpen((o) => !o)}
              aria-expanded={ontarioTableOpen}
              aria-label={ontarioTableOpen ? "Minimize table" : "Maximize table"}
            >
              {ontarioTableOpen ? (
                <>
                  <Minimize2 className="h-4 w-4" />
                  Minimize
                </>
              ) : (
                <>
                  <Maximize2 className="h-4 w-4" />
                  Maximize
                </>
              )}
            </Button>
          </CardHeader>
          {ontarioTableOpen && (
            <CardContent className="pt-0">
              <div className="relative w-full overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[180px]">Program</TableHead>
                      <TableHead className="min-w-[100px]">Score</TableHead>
                      <TableHead className="min-w-[110px]">Saved</TableHead>
                      <TableHead className="w-[140px] text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dashboardPrefs.showOntarioWorkforcePriority && (
                      <TableRow>
                        <TableCell className="font-medium">
                          Ontario Workforce Priority
                        </TableCell>
                        <TableCell>
                          {!firestoreReady ? (
                            <Skeleton className="h-4 w-16" />
                          ) : owpsScore ? (
                            <span>
                              {owpsScore.result.totalScore}
                              <span className="text-muted-foreground">
                                {" "}
                                / {owpsScore.result.maxScore}
                              </span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {!firestoreReady ? (
                            <Skeleton className="h-4 w-20" />
                          ) : (
                            formatFirestoreDate(owpsScore?.updatedAt)
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link href="/ontario-workforce-priority-calculator?from=dashboard">
                            <Button variant="link" className="h-auto p-0 text-sm">
                              {owpsScore ? (
                                "Recalculate"
                              ) : (
                                <>
                                  <Calculator className="h-3 w-3 mr-1 inline" />
                                  Calculate EOI
                                </>
                              )}
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    )}
                    {dashboardPrefs.showBcSkillsImmigration && (
                      <TableRow>
                        <TableCell className="font-medium">
                          BC Skills Immigration
                        </TableCell>
                        <TableCell>
                          {!firestoreReady ? (
                            <Skeleton className="h-4 w-16" />
                          ) : bcSiScore ? (
                            <span>
                              {bcSiScore.result.totalScore}
                              <span className="text-muted-foreground">
                                {" "}
                                / {bcSiScore.result.maxScore}
                              </span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {!firestoreReady ? (
                            <Skeleton className="h-4 w-20" />
                          ) : (
                            formatFirestoreDate(bcSiScore?.updatedAt)
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link href="/bc-skills-immigration-calculator?from=dashboard">
                            <Button variant="link" className="h-auto p-0 text-sm">
                              {bcSiScore ? (
                                "Recalculate"
                              ) : (
                                <>
                                  <Calculator className="h-3 w-3 mr-1 inline" />
                                  Calculate Score
                                </>
                              )}
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    )}
                    {dashboardPrefs.showBcEntrepreneurBase && (
                      <TableRow>
                        <TableCell className="font-medium">
                          BC Entrepreneur – Base
                        </TableCell>
                        <TableCell>
                          {!firestoreReady ? (
                            <Skeleton className="h-4 w-16" />
                          ) : bcEiBaseScore ? (
                            <span>
                              {bcEiBaseScore.result.totalScore}
                              <span className="text-muted-foreground">
                                {" "}
                                / {bcEiBaseScore.result.maxScore}
                              </span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {!firestoreReady ? (
                            <Skeleton className="h-4 w-20" />
                          ) : (
                            formatFirestoreDate(bcEiBaseScore?.updatedAt)
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link href="/bc-entrepreneur-base-calculator?from=dashboard">
                            <Button variant="link" className="h-auto p-0 text-sm">
                              {bcEiBaseScore ? (
                                "Recalculate"
                              ) : (
                                <>
                                  <Calculator className="h-3 w-3 mr-1 inline" />
                                  Calculate Score
                                </>
                              )}
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    )}
                    {dashboardPrefs.showManitobaEoi && (
                      <TableRow>
                        <TableCell className="font-medium">
                          Manitoba PNP Calculator
                        </TableCell>
                        <TableCell>
                          {!firestoreReady ? (
                            <Skeleton className="h-4 w-16" />
                          ) : mbEoiScore ? (
                            <span className="inline-flex flex-wrap items-center gap-2">
                              <span>
                                {mbEoiScore.result.totalScore}
                                <span className="text-muted-foreground">
                                  {" "}
                                  / {mbEoiScore.result.maxScore}
                                </span>
                              </span>
                              {mbEoiScore.result.pathway ? (
                                <Badge
                                  variant="outline"
                                  className="text-[11px] font-medium uppercase"
                                >
                                  {mbEoiScore.result.pathway}
                                </Badge>
                              ) : null}
                              {mbEoiScore.result.pathway === "swo" &&
                              mbEoiScore.result.swoEligibility ? (
                                <Badge
                                  variant={
                                    mbEoiScore.result.swoEligibility.isEligible
                                      ? "secondary"
                                      : "destructive"
                                  }
                                  className="text-[11px] font-medium tabular-nums"
                                >
                                  SWO {mbEoiScore.result.swoEligibility.totalScore}/100 ·{" "}
                                  {mbEoiScore.result.swoEligibility.isEligible
                                    ? "Eligible"
                                    : "Ineligible"}
                                </Badge>
                              ) : mbEoiScore.result.isPoolEligible === false ? (
                                <Badge
                                  variant="destructive"
                                  className="text-[11px] font-medium"
                                >
                                  Not Eligible
                                </Badge>
                              ) : !mbEoiScore.result.hasManitobaConnection ? (
                                <Badge
                                  variant="destructive"
                                  className="text-[11px] font-medium"
                                >
                                  Connection Required
                                </Badge>
                              ) : null}
                              {mbEoiScore.result.breakdown.riskTotal < 0 ? (
                                <Badge
                                  variant="outline"
                                  className="text-[11px] font-medium text-destructive border-destructive/40 tabular-nums"
                                >
                                  {mbEoiScore.result.breakdown.riskTotal} risk
                                </Badge>
                              ) : null}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {!firestoreReady ? (
                            <Skeleton className="h-4 w-20" />
                          ) : (
                            formatFirestoreDate(mbEoiScore?.updatedAt)
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link href="/manitoba-eoi-calculator?from=dashboard">
                            <Button variant="link" className="h-auto p-0 text-sm">
                              {mbEoiScore ? (
                                "Recalculate"
                              ) : (
                                <>
                                  <Calculator className="h-3 w-3 mr-1 inline" />
                                  Calculate Score
                                </>
                              )}
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          )}
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="hidden sm:block">
          <CardHeader>
            <CardTitle>CRS Cutoff Trend</CardTitle>
            <CardDescription>Recent Express Entry draw CRS cutoffs.</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-64 w-full">
              <BarChart accessibilityLayer data={chartData}>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="month"
                  tickLine={false}
                  tickMargin={10}
                  axisLine={false}
                />
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent />}
                />
                <Bar dataKey="score" fill="var(--color-score)" radius={4} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Score Coverage</CardTitle>
            <CardDescription>
              Calculators you have saved (Express Entry CRS vs PNP streams).
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-center">
             <ChartContainer
              config={eligibilityConfig}
              className="mx-auto aspect-square h-full max-h-[250px]"
            >
              <PieChart>
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent hideLabel />}
                />
                <Pie
                  data={eligibilityData}
                  dataKey="value"
                  nameKey="program"
                  innerRadius={60}
                />
                <ChartLegend
                  content={<ChartLegendContent nameKey="program" />}
                />
              </PieChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Draws History</CardTitle>
          <CardDescription>
            A look at the most recent Express Entry draws.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {recentDrawsLoading && recentDraws.length === 0 ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : recentDraws.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No draw data available.{" "}
              <Link href="/draw-tracker" className="underline underline-offset-2">
                Open Draw Tracker
              </Link>
            </p>
          ) : (
          <>
          <div className="hidden lg:block">
            <div className="relative w-full overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Program</TableHead>
                    <TableHead className="text-right">Invitations</TableHead>
                    <TableHead className="text-right">CRS Score</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentDraws.map((draw) => (
                    <TableRow key={draw.id}>
                      <TableCell className="font-medium">{draw.date}</TableCell>
                      <TableCell>
                        <Badge variant={'outline'} className="font-normal">{draw.program}</Badge>
                      </TableCell>
                      <TableCell className="text-right">{draw.invitations}</TableCell>
                      <TableCell className="text-right font-semibold">{draw.score}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
          <div className="grid gap-4 lg:hidden">
            {recentDraws.map((draw) => (
              <div key={draw.id} className="rounded-lg border p-4 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="font-semibold text-sm">{draw.date}</span>
                  <Badge variant={'outline'} className="font-normal">{draw.program}</Badge>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Invitations:</span>
                  <span>{draw.invitations}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">CRS Score:</span>
                  <span className="font-bold">{draw.score}</span>
                </div>
              </div>
            ))}
          </div>
          </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
