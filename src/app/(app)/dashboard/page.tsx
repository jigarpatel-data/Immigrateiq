
"use client";

import { useState, useEffect } from "react";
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
import { Bar, BarChart, CartesianGrid, XAxis, Pie, PieChart } from "recharts";
import { TrendingUp, Target, Users, CheckCircle, Calculator, Sparkles, Maximize2, Minimize2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { subscribeCrsScore, subscribeHypotheticalCrsScore, type CrsScoreDocument } from "@/lib/crs-storage";
import { subscribeOntarioIndemandScore, type OntarioIndemandScoreDocument } from "@/lib/ontario-indemand-storage";
import { subscribeOntarioInternationalStudentScore, type OntarioInternationalStudentScoreDocument } from "@/lib/ontario-international-student-storage";
import { subscribeOntarioForeignWorkerScore, type OntarioForeignWorkerScoreDocument } from "@/lib/ontario-foreign-worker-storage";
import { subscribeDashboardPreferences, type DashboardCardPreferences } from "@/lib/dashboard-preferences";
import type { ChartConfig } from "@/components/ui/chart";
import { cn } from "@/lib/utils";

function formatFirestoreDate(ts: unknown): string {
  if (ts && typeof ts === "object" && "seconds" in ts) {
    const s = (ts as { seconds: number }).seconds;
    if (typeof s === "number") return new Date(s * 1000).toLocaleDateString();
  }
  return "—";
}

const chartData = [
  { month: "January", score: 480 },
  { month: "February", score: 485 },
  { month: "March", score: 490 },
  { month: "April", score: 488 },
  { month: "May", score: 495 },
  { month: "June", score: 501 },
];

const chartConfig = {
  score: {
    label: "CRS Score",
    color: "hsl(var(--chart-1))",
  },
} satisfies ChartConfig;

const eligibilityData = [
  { program: "Express Entry", value: 45, fill: "hsl(var(--chart-1))" },
  { program: "PNP", value: 30, fill: "hsl(var(--chart-2))" },
  { program: "Other", value: 25, fill: "hsl(var(--chart-3))" },
];

const eligibilityConfig = {
    value: {
      label: "Eligibility",
    },
    "Express Entry": {
      label: "Express Entry",
      color: "hsl(var(--chart-1))",
    },
    PNP: {
      label: "PNP",
      color: "hsl(var(--chart-2))",
    },
    Other: {
      label: "Other",
      color: "hsl(var(--chart-3))",
    },
} satisfies ChartConfig;


const recentDraws = [
  { date: "2024-07-19", program: "General", invitations: "4,500", score: "522" },
  { date: "2024-07-02", program: "PNP", invitations: "1,250", score: "698" },
  { date: "2024-06-19", program: "General", invitations: "3,000", score: "525" },
  { date: "2024-05-31", program: "CEC", invitations: "3,000", score: "522" },
  { date: "2024-05-30", program: "PNP", invitations: "2,985", score: "676" },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const [crsScore, setCrsScore] = useState<CrsScoreDocument | null>(null);
  const [hypotheticalScore, setHypotheticalScore] = useState<CrsScoreDocument | null>(null);
  const [ontarioScore, setOntarioScore] = useState<OntarioIndemandScoreDocument | null>(null);
  const [ontarioStudentScore, setOntarioStudentScore] = useState<OntarioInternationalStudentScoreDocument | null>(null);
  const [ontarioForeignWorkerScore, setOntarioForeignWorkerScore] = useState<OntarioForeignWorkerScoreDocument | null>(null);
  const [dashboardPrefs, setDashboardPrefs] = useState<DashboardCardPreferences>({
    showCurrentCrs: true,
    showHypotheticalCrs: true,
    showOntarioIndemand: true,
    showOntarioInternationalStudent: true,
    showOntarioForeignWorker: true,
  });
  const [ontarioTableOpen, setOntarioTableOpen] = useState(true);

  const showOntarioSection =
    dashboardPrefs.showOntarioIndemand ||
    dashboardPrefs.showOntarioInternationalStudent ||
    dashboardPrefs.showOntarioForeignWorker;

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

      unsubs.push(
        subscribeCrsScore(user.uid, setCrsScore),
        subscribeHypotheticalCrsScore(user.uid, setHypotheticalScore),
        subscribeOntarioIndemandScore(user.uid, setOntarioScore),
        subscribeOntarioInternationalStudentScore(user.uid, setOntarioStudentScore),
        subscribeOntarioForeignWorkerScore(user.uid, setOntarioForeignWorkerScore),
        subscribeDashboardPreferences(user.uid, setDashboardPrefs)
      );
    })();

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [user]);

  return (
    <div className="space-y-6">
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
            {crsScore ? (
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
                <Link href="/crs-calculator">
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
                <Link href="/crs-calculator">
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
        {dashboardPrefs.showHypotheticalCrs && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Hypothetical CRS Score
            </CardTitle>
            <Sparkles className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {hypotheticalScore ? (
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
                <Link href="/crs-calculator">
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
                <Link href="/crs-calculator">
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
            <div className="text-xl md:text-2xl font-bold">Eligible</div>
            <p className="text-xs text-muted-foreground">
              For Express Entry Pool
            </p>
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
            <div className="text-xl md:text-2xl font-bold">522</div>
            <p className="text-xs text-muted-foreground">General Draw</p>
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
            <div className="text-xl md:text-2xl font-bold">3</div>
            <p className="text-xs text-muted-foreground">
              Programs you may be eligible for
            </p>
          </CardContent>
        </Card>
      </div>

      {showOntarioSection && (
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
                    {dashboardPrefs.showOntarioIndemand && (
                      <TableRow>
                        <TableCell className="font-medium">Ontario In-Demand Skills</TableCell>
                        <TableCell>
                          {ontarioScore ? (
                            <span>
                              {ontarioScore.result.totalScore}
                              <span className="text-muted-foreground">
                                {" "}
                                / {ontarioScore.result.maxScore}
                              </span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {formatFirestoreDate(ontarioScore?.updatedAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link href="/ontario-indemand-calculator">
                            <Button variant="link" className="h-auto p-0 text-sm">
                              {ontarioScore ? "Recalculate" : (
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
                    {dashboardPrefs.showOntarioInternationalStudent && (
                      <TableRow>
                        <TableCell className="font-medium">Ontario International Student</TableCell>
                        <TableCell>
                          {ontarioStudentScore ? (
                            <span>
                              {ontarioStudentScore.result.totalScore}
                              <span className="text-muted-foreground">
                                {" "}
                                / {ontarioStudentScore.result.maxScore}
                              </span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {formatFirestoreDate(ontarioStudentScore?.updatedAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link href="/ontario-international-student-calculator">
                            <Button variant="link" className="h-auto p-0 text-sm">
                              {ontarioStudentScore ? "Recalculate" : (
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
                    {dashboardPrefs.showOntarioForeignWorker && (
                      <TableRow>
                        <TableCell className="font-medium">Ontario Foreign Worker</TableCell>
                        <TableCell>
                          {ontarioForeignWorkerScore ? (
                            <span>
                              {ontarioForeignWorkerScore.result.totalScore}
                              <span className="text-muted-foreground">
                                {" "}
                                / {ontarioForeignWorkerScore.result.maxScore}
                              </span>
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {formatFirestoreDate(ontarioForeignWorkerScore?.updatedAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link href="/ontario-foreign-worker-calculator">
                            <Button variant="link" className="h-auto p-0 text-sm">
                              {ontarioForeignWorkerScore ? "Recalculate" : (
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
            <CardTitle>CRS Score Trend</CardTitle>
            <CardDescription>Your estimated score over the last 6 months.</CardDescription>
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
                  tickFormatter={(value) => value.slice(0, 3)}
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
            <CardTitle>Program Eligibility</CardTitle>
            <CardDescription>Breakdown of your potential eligibility.</CardDescription>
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
                    <TableRow key={draw.date}>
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
              <div key={draw.date} className="rounded-lg border p-4 space-y-3">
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
        </CardContent>
      </Card>
    </div>
  );
}
