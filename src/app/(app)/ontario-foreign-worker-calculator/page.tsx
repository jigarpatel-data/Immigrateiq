"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  calculateOntarioForeignWorker,
  type OntarioForeignWorkerInput,
  type OntarioForeignWorkerOutput,
  type NocTeer,
  type NocCategory,
  type WageRange,
  type WorkPermitStatus,
  type JobTenure,
  type EarningsHistory,
  type ClbLevel,
  type OfficialLanguages,
  type JobLocation,
} from "@/lib/ontario-foreign-worker";
import {
  getOntarioForeignWorkerScoreOnce,
  saveOntarioForeignWorkerScore,
} from "@/lib/ontario-foreign-worker-storage";
import { setDashboardCardVisible, subscribeDashboardPreferences } from "@/lib/dashboard-preferences";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Calculator, HelpCircle, Loader2, Save, LayoutDashboard } from "lucide-react";

const NOC_TEER_OPTIONS: { value: NocTeer; label: string }[] = [
  { value: "0_1", label: "NOC TEER 0 or 1" },
  { value: "2_3", label: "NOC TEER 2 or 3" },
  { value: "4", label: "NOC TEER 4" },
  { value: "5", label: "NOC TEER 5" },
];

const NOC_CATEGORY_OPTIONS: { value: NocCategory; label: string }[] = [
  { value: "0_2_3", label: "Occupational Category 0, 2, or 3" },
  { value: "7", label: "Occupational Category 7" },
  { value: "1_9", label: "Occupational Category 1 or 9" },
  { value: "4_8", label: "Occupational Category 4 or 8" },
  { value: "5_6", label: "Occupational Category 5 or 6" },
];

const WAGE_OPTIONS: { value: WageRange; label: string }[] = [
  { value: "40_plus", label: "$40 per hour or higher" },
  { value: "35_to_39", label: "$35 to $39.99 per hour" },
  { value: "30_to_34", label: "$30 to $34.99 per hour" },
  { value: "25_to_29", label: "$25 to $29.99 per hour" },
  { value: "20_to_24", label: "$20 to $24.99 per hour" },
  { value: "under_20", label: "Less than $20 per hour" },
];

const WORK_PERMIT_OPTIONS: { value: WorkPermitStatus; label: string }[] = [
  { value: "with", label: "With valid work permit" },
  { value: "without", label: "Without valid work permit" },
];

const JOB_TENURE_OPTIONS: { value: JobTenure; label: string }[] = [
  { value: "6_months_plus", label: "6 months or more working in job offer position" },
  { value: "less_than_6_months", label: "Less than 6 months or not currently working in position" },
];

const EARNINGS_OPTIONS: { value: EarningsHistory; label: string }[] = [
  { value: "40k_plus", label: "$40k or more earnings in a year (per CRA Notice of Assessment)" },
  { value: "under_40k", label: "Less than $40k earnings in a year" },
];

const CLB_OPTIONS: { value: ClbLevel; label: string }[] = [
  { value: "9_plus", label: "CLB 9 or higher" },
  { value: "8", label: "CLB 8" },
  { value: "7", label: "CLB 7" },
  { value: "6_or_lower", label: "CLB 6 or lower" },
];

const OFFICIAL_LANGUAGES_OPTIONS: { value: OfficialLanguages; label: string }[] = [
  { value: "two", label: "2 Official Languages" },
  { value: "one", label: "1 Official Language" },
];

const JOB_LOCATION_OPTIONS: { value: JobLocation; label: string }[] = [
  { value: "northern_ontario", label: "Northern Ontario" },
  { value: "outside_gta", label: "Other areas outside GTA (except Northern Ontario)" },
  { value: "inside_gta", label: "Inside GTA (except Toronto)" },
  { value: "toronto", label: "Toronto" },
];

const defaultInput: OntarioForeignWorkerInput = {
  nocTeer: "",
  nocCategory: "",
  wageRange: "",
  workPermitStatus: "",
  jobTenure: "",
  earningsHistory: "",
  clbLevel: "",
  officialLanguages: "",
  jobLocation: "",
};

function BreakdownItem({
  label,
  points,
  maxPoints,
}: {
  label: string;
  points: number;
  maxPoints: number;
}) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-border last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="font-medium">
        {points} / {maxPoints}
      </span>
    </div>
  );
}

const initialResult: OntarioForeignWorkerOutput = {
  totalScore: 0,
  maxScore: 76,
  breakdown: {
    nocTeer: 0,
    nocCategory: 0,
    wage: 0,
    workPermit: 0,
    jobTenure: 0,
    earningsHistory: 0,
    officialLanguage: 0,
    knowledgeOfLanguages: 0,
    regionalization: 0,
  },
};

const REGIONALIZATION_TOOLTIP = (
  <>
    <p className="font-medium mb-2">Regional definitions:</p>
    <ul className="space-y-1.5 text-xs">
      <li><strong>Northern Ontario</strong> – Muskoka, Haliburton, Nipissing, Parry Sound, Manitoulin, Sudbury, Greater Sudbury/Grand Sudbury, Timiskaming, Cochrane, Algoma, Thunder Bay, Rainy River, Kenora</li>
      <li><strong>Other areas outside GTA</strong> – All Ontario regions except Toronto, GTA and Northern Ontario</li>
      <li><strong>GTA (except Toronto)</strong> – Durham, Halton, Peel and York</li>
      <li><strong>Toronto</strong> – City of Toronto</li>
    </ul>
  </>
);

export default function OntarioForeignWorkerCalculatorPage() {
  const [input, setInput] = useState<OntarioForeignWorkerInput>(defaultInput);
  const [result, setResult] = useState<OntarioForeignWorkerOutput>(initialResult);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [showOnDashboard, setShowOnDashboard] = useState(true);
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (!user) return;
    return subscribeDashboardPreferences(user.uid, (prefs) => {
      setShowOnDashboard(prefs.showOntarioForeignWorker);
    });
  }, [user]);

  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;

    let cancelled = false;
    void getOntarioForeignWorkerScoreOnce(uid).then((doc) => {
      if (cancelled || !doc) return;
      setInput(doc.input);
      setResult(doc.result);
      setSaved(true);
      setHasCalculated(true);
    });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const updateInput = (partial: Partial<OntarioForeignWorkerInput>) => {
    setInput((prev) => ({ ...prev, ...partial }));
    setResult(initialResult);
    setSaved(false);
    setHasCalculated(false);
  };

  const handleCalculate = () => {
    setLoading(true);
    setResult(initialResult);
    setSaved(false);
    requestAnimationFrame(() => {
      void (async () => {
        try {
          const output = calculateOntarioForeignWorker(input);
          setResult(output);
          setHasCalculated(true);

          if (user?.uid) {
            setSaving(true);
            const { error } = await saveOntarioForeignWorkerScore(user.uid, input, output);
            if (error) {
              setSaved(false);
              toast({
                variant: "destructive",
                title: "Score calculated",
                description: `Could not save to profile: ${error}`,
              });
            } else {
              setSaved(true);
              void setDashboardCardVisible(user.uid, "showOntarioForeignWorker", true);
            }
          }
        } finally {
          setSaving(false);
          setLoading(false);
        }
      })();
    });
  };

  const handleSave = async () => {
    if (!user || !hasCalculated) return;
    setSaving(true);
    const { error } = await saveOntarioForeignWorkerScore(user.uid, input, result);
    setSaving(false);
    if (error) {
      toast({ variant: "destructive", title: "Failed to save", description: error });
    } else {
      setSaved(true);
      setDashboardCardVisible(user.uid, "showOntarioForeignWorker", true);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Ontario: Employer Job Offer Foreign Worker Stream
        </h1>
        <p className="text-muted-foreground mt-1">
          Estimate your EOI points for the Foreign Worker stream. You must meet all stream criteria and provide supporting documents when invited. Scoring factors do not apply to physicians eligible without a job offer.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5" />
            Scoring Factors
          </CardTitle>
          <CardDescription>
            Answer each question based on your job offer, work history, and language ability.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <h4 className="font-medium text-sm">Employment / labour market factors</h4>
          <div className="space-y-2">
            <Label>Job offer: NOC TEER category</Label>
            <Select
              value={input.nocTeer || "select"}
              onValueChange={(v) => updateInput({ nocTeer: v === "select" ? "" : (v as NocTeer) })}
            >
              <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="select">Select...</SelectItem>
                {NOC_TEER_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Find your NOC at{" "}
              <a href="https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/find-national-occupation-code.html" target="_blank" rel="noopener noreferrer" className="underline hover:text-primary">
                Canada.ca
              </a>
            </p>
          </div>
          <div className="space-y-2">
            <Label>Job offer: NOC broad occupational category</Label>
            <Select
              value={input.nocCategory || "select"}
              onValueChange={(v) => updateInput({ nocCategory: v === "select" ? "" : (v as NocCategory) })}
            >
              <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="select">Select...</SelectItem>
                {NOC_CATEGORY_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Job offer: wage (per hour)</Label>
            <Select
              value={input.wageRange || "select"}
              onValueChange={(v) => updateInput({ wageRange: v === "select" ? "" : (v as WageRange) })}
            >
              <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="select">Select...</SelectItem>
                {WAGE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Work permit status</Label>
            <Select
              value={input.workPermitStatus || "select"}
              onValueChange={(v) => updateInput({ workPermitStatus: v === "select" ? "" : (v as WorkPermitStatus) })}
            >
              <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="select">Select...</SelectItem>
                {WORK_PERMIT_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              The work permit must confer legal status.
            </p>
          </div>
          <div className="space-y-2">
            <Label>Job tenure with job offer employer</Label>
            <Select
              value={input.jobTenure || "select"}
              onValueChange={(v) => updateInput({ jobTenure: v === "select" ? "" : (v as JobTenure) })}
            >
              <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="select">Select...</SelectItem>
                {JOB_TENURE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Work in the job offer position must have occurred within Ontario.
            </p>
          </div>
          <div className="space-y-2">
            <Label>Canadian work experience: earnings history</Label>
            <Select
              value={input.earningsHistory || "select"}
              onValueChange={(v) => updateInput({ earningsHistory: v === "select" ? "" : (v as EarningsHistory) })}
            >
              <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="select">Select...</SelectItem>
                {EARNINGS_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Based on a Notice of Assessment from CRA in the last five years.
            </p>
          </div>

          <h4 className="font-medium text-sm pt-2">Language</h4>
          <div className="space-y-2">
            <Label>Official language ability (CLB)</Label>
            <Select
              value={input.clbLevel || "select"}
              onValueChange={(v) => updateInput({ clbLevel: v === "select" ? "" : (v as ClbLevel) })}
            >
              <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="select">Select...</SelectItem>
                {CLB_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Knowledge of official languages</Label>
            <Select
              value={input.officialLanguages || "select"}
              onValueChange={(v) => updateInput({ officialLanguages: v === "select" ? "" : (v as OfficialLanguages) })}
            >
              <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="select">Select...</SelectItem>
                {OFFICIAL_LANGUAGES_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <h4 className="font-medium text-sm pt-2">Regionalization</h4>
          <div className="space-y-2">
            <div className="flex items-center gap-1.5">
              <Label>Location of job offer</Label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button type="button" className="inline-flex text-muted-foreground hover:text-foreground" aria-label="Regional definitions">
                      <HelpCircle className="h-4 w-4" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-sm text-left">
                    {REGIONALIZATION_TOOLTIP}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <Select
              value={input.jobLocation || "select"}
              onValueChange={(v) => updateInput({ jobLocation: v === "select" ? "" : (v as JobLocation) })}
            >
              <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="select">Select...</SelectItem>
                {JOB_LOCATION_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button onClick={handleCalculate} disabled={loading} className="w-full sm:w-auto">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Calculate Score"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your EOI Score</CardTitle>
          <CardDescription>
            Points assigned based on your answers. Higher scores improve your chances of receiving an invitation.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-center py-4">
            <span className="text-4xl font-bold text-primary">{result.totalScore}</span>
            <span className="text-muted-foreground text-lg ml-2">/ {result.maxScore}</span>
            {user && (
              <div className="mt-4 flex flex-col items-center gap-2">
                <Button variant="outline" size="sm" disabled={saving || !hasCalculated} onClick={handleSave}>
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : saved ? (
                    "Saved"
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Save to profile
                    </>
                  )}
                </Button>
                {!showOnDashboard && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground"
                    onClick={() => user && setDashboardCardVisible(user.uid, "showOntarioForeignWorker", true)}
                  >
                    <LayoutDashboard className="mr-2 h-4 w-4" />
                    Display on dashboard
                  </Button>
                )}
              </div>
            )}
          </div>
          <div className="space-y-0">
            <BreakdownItem label="Job offer: NOC TEER" points={result.breakdown.nocTeer} maxPoints={10} />
            <BreakdownItem label="Job offer: NOC category" points={result.breakdown.nocCategory} maxPoints={10} />
            <BreakdownItem label="Job offer: wage" points={result.breakdown.wage} maxPoints={10} />
            <BreakdownItem label="Work permit status" points={result.breakdown.workPermit} maxPoints={10} />
            <BreakdownItem label="Job tenure" points={result.breakdown.jobTenure} maxPoints={3} />
            <BreakdownItem label="Earnings history" points={result.breakdown.earningsHistory} maxPoints={3} />
            <BreakdownItem label="Official language (CLB)" points={result.breakdown.officialLanguage} maxPoints={10} />
            <BreakdownItem label="Knowledge of languages" points={result.breakdown.knowledgeOfLanguages} maxPoints={10} />
            <BreakdownItem label="Regionalization: job location" points={result.breakdown.regionalization} maxPoints={10} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
