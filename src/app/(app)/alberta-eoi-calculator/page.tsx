"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AB_AAIP_OFFICIAL_URL,
  AB_CALGARY_CMA_URL,
  AB_DESIGNATED_TRADES_URL,
  AB_EDMONTON_CMA_URL,
  AB_EOI_AGE_OPTIONS,
  AB_EOI_CANADA_WORK_OPTIONS,
  AB_EOI_ECONOMIC_MAX,
  AB_EOI_EDUCATION_LEVEL_OPTIONS,
  AB_EOI_EDUCATION_LOCATION_OPTIONS,
  AB_EOI_HUMAN_CAPITAL_MAX,
  AB_EOI_JOB_OFFER_LOCATION_OPTIONS,
  AB_EOI_JOB_OFFER_RURAL_OR_SECTOR_OPTIONS,
  AB_EOI_MAX_SCORE,
  AB_EOI_PDF_URL,
  AB_EOI_SECTION_MAX,
  AB_EOI_TOTAL_WORK_OPTIONS,
  AB_REGULATORY_BODIES_PDF_URL,
  AB_RURAL_RENEWAL_COMMUNITIES_URL,
  IRCC_LANGUAGE_EQUIVALENCY_URL,
  NAICS_2022_URL,
  NOC_2021_URL,
  abLanguageBandLabel,
  calculateAlbertaEoi,
  resolveAbEnglishPoints,
  resolveAbFrenchPoints,
  type AbEoiAgeBracket,
  type AbEoiCanadaWork,
  type AbEoiEducationLevel,
  type AbEoiEducationLocation,
  type AbEoiJobOfferLocation,
  type AbEoiJobOfferRuralOrSector,
  type AbEoiTotalWork,
  type AlbertaEoiInput,
  type AlbertaEoiOutput,
} from "@/lib/alberta-eoi";
import {
  getAlbertaEoiScoreOnce,
  saveAlbertaEoiScore,
} from "@/lib/alberta-eoi-storage";
import {
  setDashboardCardVisible,
  subscribeDashboardPreferences,
} from "@/lib/dashboard-preferences";
import {
  AlbertaEoiLanguageScoreFields,
  applyAbTestScoresToClbAbilities,
  type AlbertaLanguageEntryValue,
} from "@/components/alberta-eoi-language-score-fields";
import { CalculatorEstimateDisclaimer } from "@/components/calculator-estimate-disclaimer";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import {
  AlertTriangle,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  FileText,
  GanttChart,
  GraduationCap,
  HelpCircle,
  Info,
  Languages,
  LayoutDashboard,
  Loader2,
  MapPin,
  RotateCcw,
  Save,
  ShieldCheck,
  Users,
} from "lucide-react";

const defaultInput: AlbertaEoiInput = {
  educationLevel: "",
  educationLocation: "",

  englishMode: "",
  englishTestType: "",
  englishClbReading: "",
  englishClbWriting: "",
  englishClbListening: "",
  englishClbSpeaking: "",

  frenchMode: "no_test",
  frenchTestType: "",
  frenchClbReading: "",
  frenchClbWriting: "",
  frenchClbListening: "",
  frenchClbSpeaking: "",

  totalWorkExperience: "",
  canadianWorkExperience: "",

  age: "",

  hasFamilyInAlberta: false,

  hasAlbertaJobOffer: false,
  jobOfferRuralOrSector: "none",
  jobOfferLocation: "",
  hasRegulatedOccupationCert: false,
};

const defaultEnglishEntry: AlbertaLanguageEntryValue = {
  mode: "",
  testType: "",
  clbReading: "",
  clbWriting: "",
  clbListening: "",
  clbSpeaking: "",
  rawReading: "",
  rawWriting: "",
  rawListening: "",
  rawSpeaking: "",
};

const defaultFrenchEntry: AlbertaLanguageEntryValue = {
  mode: "no_test",
  testType: "",
  clbReading: "",
  clbWriting: "",
  clbListening: "",
  clbSpeaking: "",
  rawReading: "",
  rawWriting: "",
  rawListening: "",
  rawSpeaking: "",
};

const emptyBreakdown = {
  educationLevel: 0,
  educationLocation: 0,
  educationTotal: 0,
  englishPoints: 0,
  frenchPoints: 0,
  generalLanguage: 0,
  generalLanguageSource: "none" as const,
  bilingual: 0,
  languageTotal: 0,
  totalWork: 0,
  canadaWork: 0,
  workExperienceTotal: 0,
  age: 0,
  familyConnection: 0,
  humanCapitalTotal: 0,
  jobOfferBase: 0,
  jobOfferRuralOrSector: 0,
  albertaJobOfferTotal: 0,
  jobOfferLocation: 0,
  regulatedOccupation: 0,
  economicTotal: 0,
};

const initialResult: AlbertaEoiOutput = {
  totalScore: 0,
  maxScore: AB_EOI_MAX_SCORE,
  meetsLanguageMinimum: false,
  derivedEnglishBand: null,
  derivedFrenchBand: null,
  warnings: [],
  advisories: [],
  breakdown: emptyBreakdown,
};

const HUMAN_CAPITAL_REFERENCE_ROWS: {
  factor: string;
  max: string;
  details: string[];
}[] = [
  {
    factor: "Education — Level",
    max: "12",
    details: [
      "Doctorate: 12 · Master's: 10 · Bachelor's: 7 · Trades Certificate/Diploma: 7 · Diploma/Certificate: 4 · Secondary or lower: 0",
    ],
  },
  {
    factor: "Education — Location in Canada",
    max: "10",
    details: ["Alberta: 10 · Other province/territory: 6 · Outside Canada: 0"],
  },
  {
    factor: "Language — General (higher of EN/FR)",
    max: "10",
    details: [
      "EN (CLB): 6+ → 10 · 5 → 8 · 4 → 5 · ≤3 / None → 0",
      "FR (NCLC): 6+ → 8 · 5 → 5 · 4 → 3 · ≤3 / None → 0",
    ],
  },
  {
    factor: "Language — Bilingual Bonus",
    max: "3",
    details: ["CLB 4+ (English) AND NCLC 4+ (French): 3"],
  },
  {
    factor: "Work Experience — Total",
    max: "11",
    details: ["12+ months: 11 · 6–11 months: 7 · <6 months: 3"],
  },
  {
    factor: "Work Experience — In Canada",
    max: "10",
    details: ["6+ mo Alberta: 10 · 6+ mo other province/territory: 6 · <6 mo: 0"],
  },
  {
    factor: "Age",
    max: "5",
    details: ["18–20: 3 · 21–34: 5 · 35–49: 4 · 50+: 3"],
  },
  {
    factor: "Family Connection in Alberta",
    max: "8",
    details: ["Parent, child, or sibling (citizen/PR, 18+, not in-laws): 8"],
  },
];

const ECONOMIC_REFERENCE_ROWS: {
  factor: string;
  max: string;
  details: string[];
}[] = [
  {
    factor: "Job Offer — Permanent Full-Time",
    max: "10",
    details: ["Permanent full-time employment in Alberta: 10"],
  },
  {
    factor: "Job Offer — Rural / Sector Bonus",
    max: "6",
    details: [
      "Rural Renewal endorsement · Tourism & Hospitality member employer · AACP law enforcement employer: 6 (max one)",
    ],
  },
  {
    factor: "Job Offer Location",
    max: "5",
    details: [
      "Calgary/Edmonton CMA: 0 · Rural Renewal community: 5 · Other Alberta community: 5",
    ],
  },
  {
    factor: "Regulated Occupation & Licensing",
    max: "10",
    details: [
      "Alberta regulatory body license or Alberta/AIT trade certificate required. Non-compulsory roles without a trade certificate earn 0.",
    ],
  },
];

function BreakdownItem({
  label,
  points,
  maxPoints,
  indented = false,
  bold = false,
  note,
}: {
  label: string;
  points: number;
  maxPoints?: number;
  indented?: boolean;
  bold?: boolean;
  note?: string;
}) {
  const formatted =
    maxPoints != null ? `${points} / ${maxPoints}` : `+${points}`;

  return (
    <div
      className={`flex justify-between items-center gap-3 py-2 border-b border-border/70 last:border-0 ${
        indented ? "pl-4" : ""
      }`}
    >
      <div className="min-w-0">
        <span
          className={`text-sm ${
            indented
              ? "font-normal text-muted-foreground"
              : bold
                ? "font-medium text-foreground"
                : "font-normal text-foreground/90"
          }`}
        >
          {label}
        </span>
        {note ? (
          <p className="text-xs text-muted-foreground mt-0.5">{note}</p>
        ) : null}
      </div>
      <span
        className={`shrink-0 tabular-nums text-sm ${
          indented
            ? "font-normal text-muted-foreground"
            : bold
              ? "font-medium text-foreground"
              : "font-medium text-foreground"
        }`}
      >
        {formatted}
      </span>
    </div>
  );
}

function SectionTooltip({
  label,
  content,
}: {
  label: string;
  content: ReactNode;
}) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="inline-flex text-muted-foreground hover:text-foreground"
            aria-label={label}
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs text-left">
          {content}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function FieldSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
  tooltip,
}: {
  label?: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: T | "") => void;
  hint?: ReactNode;
  tooltip?: ReactNode;
}) {
  return (
    <div className="space-y-2">
      {label ? (
        <div className="flex items-center gap-1.5">
          <Label className="text-sm font-normal text-foreground/90 leading-snug">
            {label}
          </Label>
          {tooltip ? (
            <SectionTooltip label={`${label} info`} content={tooltip} />
          ) : null}
        </div>
      ) : null}
      <Select
        value={value || "select"}
        onValueChange={(v) => onChange(v === "select" ? "" : (v as T))}
      >
        <SelectTrigger className="h-10 text-sm">
          <SelectValue placeholder="Select..." />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="select">Select...</SelectItem>
          {options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hint ? (
        <div className="text-xs text-muted-foreground leading-relaxed">
          {hint}
        </div>
      ) : null}
    </div>
  );
}

function YesNoRow({
  id,
  label,
  description,
  pointsBadge,
  checked,
  tooltip,
  onCheckedChange,
}: {
  id: string;
  label: string;
  description: ReactNode;
  pointsBadge: string;
  checked: boolean;
  tooltip?: ReactNode;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-border/70 p-4 bg-card/50">
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Label id={id} className="text-sm font-normal text-foreground leading-snug">
            {label}
          </Label>
          <Badge variant="secondary" className="text-xs font-normal tabular-nums">
            {pointsBadge}
          </Badge>
          {tooltip ? (
            <SectionTooltip label={`${label} info`} content={tooltip} />
          ) : null}
        </div>
        <div className="text-xs text-muted-foreground leading-relaxed">
          {description}
        </div>
      </div>
      <div
        role="group"
        aria-labelledby={id}
        className="flex shrink-0 items-center gap-2"
      >
        <Button
          type="button"
          size="sm"
          variant={checked ? "accentSoft" : "outline"}
          aria-pressed={checked}
          onClick={() => onCheckedChange(true)}
          className="min-w-[4rem]"
        >
          Yes
        </Button>
        <Button
          type="button"
          size="sm"
          variant={!checked ? "accentSoft" : "outline"}
          aria-pressed={!checked}
          onClick={() => onCheckedChange(false)}
          className="min-w-[4rem]"
        >
          No
        </Button>
      </div>
    </div>
  );
}

function AlbertaEoiCalculatorContent() {
  const [input, setInput] = useState<AlbertaEoiInput>(defaultInput);
  const [englishEntry, setEnglishEntry] =
    useState<AlbertaLanguageEntryValue>(defaultEnglishEntry);
  const [frenchEntry, setFrenchEntry] =
    useState<AlbertaLanguageEntryValue>(defaultFrenchEntry);
  const [result, setResult] = useState<AlbertaEoiOutput>(initialResult);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [showOnDashboard, setShowOnDashboard] = useState(true);
  const [referenceOpen, setReferenceOpen] = useState(false);

  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (!user) return;
    return subscribeDashboardPreferences(user.uid, (prefs) => {
      setShowOnDashboard(prefs.showAlbertaEoi);
    });
  }, [user]);

  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;

    let cancelled = false;
    void getAlbertaEoiScoreOnce(uid).then((doc) => {
      if (cancelled || !doc) return;
      const loaded: AlbertaEoiInput = {
        ...defaultInput,
        ...doc.input,
      };
      setInput(loaded);

      if (loaded.englishMode === "no_test") {
        setEnglishEntry({ ...defaultEnglishEntry, mode: "no_test" });
      } else if (
        typeof loaded.englishClbReading === "number" &&
        typeof loaded.englishClbWriting === "number" &&
        typeof loaded.englishClbListening === "number" &&
        typeof loaded.englishClbSpeaking === "number"
      ) {
        setEnglishEntry({
          ...defaultEnglishEntry,
          mode: "clb",
          clbReading: loaded.englishClbReading,
          clbWriting: loaded.englishClbWriting,
          clbListening: loaded.englishClbListening,
          clbSpeaking: loaded.englishClbSpeaking,
        });
      }

      if (loaded.frenchMode === "no_test" || !loaded.frenchMode) {
        setFrenchEntry({ ...defaultFrenchEntry, mode: "no_test" });
      } else if (
        typeof loaded.frenchClbReading === "number" &&
        typeof loaded.frenchClbWriting === "number" &&
        typeof loaded.frenchClbListening === "number" &&
        typeof loaded.frenchClbSpeaking === "number"
      ) {
        setFrenchEntry({
          ...defaultFrenchEntry,
          mode: "clb",
          clbReading: loaded.frenchClbReading,
          clbWriting: loaded.frenchClbWriting,
          clbListening: loaded.frenchClbListening,
          clbSpeaking: loaded.frenchClbSpeaking,
        });
      }

      const recomputed = calculateAlbertaEoi(loaded);
      setResult(recomputed);
      setSaved(true);
      setHasCalculated(true);
    });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const updateInput = (partial: Partial<AlbertaEoiInput>) => {
    setInput((prev) => ({ ...prev, ...partial }));
    setResult(initialResult);
    setSaved(false);
    setHasCalculated(false);
  };

  const handleJobOfferToggle = (checked: boolean) => {
    if (checked) {
      updateInput({ hasAlbertaJobOffer: true });
    } else {
      updateInput({
        hasAlbertaJobOffer: false,
        jobOfferRuralOrSector: "none",
        jobOfferLocation: "",
        hasRegulatedOccupationCert: false,
      });
    }
  };

  const updateEnglishEntry = (partial: Partial<AlbertaLanguageEntryValue>) => {
    setEnglishEntry((prev) => {
      const next: AlbertaLanguageEntryValue = { ...prev, ...partial };
      const converted =
        next.mode === "test_scores"
          ? applyAbTestScoresToClbAbilities(next)
          : null;
      if (converted) Object.assign(next, converted);

      const patch: Partial<AlbertaEoiInput> =
        next.mode === "no_test"
          ? {
              englishMode: "no_test",
              englishTestType: "",
              englishClbReading: "",
              englishClbWriting: "",
              englishClbListening: "",
              englishClbSpeaking: "",
            }
          : next.mode === "clb"
            ? {
                englishMode: "clb",
                englishTestType: "",
                englishClbReading: next.clbReading,
                englishClbWriting: next.clbWriting,
                englishClbListening: next.clbListening,
                englishClbSpeaking: next.clbSpeaking,
              }
            : next.mode === "test_scores"
              ? converted
                ? {
                    englishMode: "test_scores",
                    englishTestType: next.testType,
                    englishClbReading: converted.clbReading ?? "",
                    englishClbWriting: converted.clbWriting ?? "",
                    englishClbListening: converted.clbListening ?? "",
                    englishClbSpeaking: converted.clbSpeaking ?? "",
                  }
                : {
                    englishMode: "test_scores",
                    englishTestType: next.testType,
                    englishClbReading: "",
                    englishClbWriting: "",
                    englishClbListening: "",
                    englishClbSpeaking: "",
                  }
              : {
                  englishMode: "",
                  englishTestType: "",
                  englishClbReading: "",
                  englishClbWriting: "",
                  englishClbListening: "",
                  englishClbSpeaking: "",
                };

      setInput((inp) => ({ ...inp, ...patch }));
      setResult(initialResult);
      setSaved(false);
      setHasCalculated(false);
      return next;
    });
  };

  const updateFrenchEntry = (partial: Partial<AlbertaLanguageEntryValue>) => {
    setFrenchEntry((prev) => {
      const next: AlbertaLanguageEntryValue = { ...prev, ...partial };
      const converted =
        next.mode === "test_scores"
          ? applyAbTestScoresToClbAbilities(next)
          : null;
      if (converted) Object.assign(next, converted);

      const patch: Partial<AlbertaEoiInput> =
        next.mode === "no_test"
          ? {
              frenchMode: "no_test",
              frenchTestType: "",
              frenchClbReading: "",
              frenchClbWriting: "",
              frenchClbListening: "",
              frenchClbSpeaking: "",
            }
          : next.mode === "clb"
            ? {
                frenchMode: "clb",
                frenchTestType: "",
                frenchClbReading: next.clbReading,
                frenchClbWriting: next.clbWriting,
                frenchClbListening: next.clbListening,
                frenchClbSpeaking: next.clbSpeaking,
              }
            : next.mode === "test_scores"
              ? converted
                ? {
                    frenchMode: "test_scores",
                    frenchTestType: next.testType,
                    frenchClbReading: converted.clbReading ?? "",
                    frenchClbWriting: converted.clbWriting ?? "",
                    frenchClbListening: converted.clbListening ?? "",
                    frenchClbSpeaking: converted.clbSpeaking ?? "",
                  }
                : {
                    frenchMode: "test_scores",
                    frenchTestType: next.testType,
                    frenchClbReading: "",
                    frenchClbWriting: "",
                    frenchClbListening: "",
                    frenchClbSpeaking: "",
                  }
              : {
                  frenchMode: "no_test",
                  frenchTestType: "",
                  frenchClbReading: "",
                  frenchClbWriting: "",
                  frenchClbListening: "",
                  frenchClbSpeaking: "",
                };

      setInput((inp) => ({ ...inp, ...patch }));
      setResult(initialResult);
      setSaved(false);
      setHasCalculated(false);
      return next;
    });
  };

  const englishResolved = resolveAbEnglishPoints(input);
  const frenchResolved = resolveAbFrenchPoints(input);
  const liveGeneralMax = Math.max(englishResolved.points, frenchResolved.points);
  const liveBilingual =
    englishResolved.meetsMinClb4 && frenchResolved.meetsMinNclc4 ? 3 : 0;
  const liveCountedLabel =
    englishResolved.points === frenchResolved.points
      ? `Tie (${englishResolved.points} pts)`
      : englishResolved.points > frenchResolved.points
        ? `English (${englishResolved.points} pts)`
        : `French (${frenchResolved.points} pts)`;

  const handleCalculate = () => {
    if (!input.educationLevel) {
      toast({
        variant: "destructive",
        title: "Education level required",
        description: "Select your highest education completed.",
      });
      return;
    }

    if (!input.educationLocation) {
      toast({
        variant: "destructive",
        title: "Education location required",
        description: "Select where your highest education was completed.",
      });
      return;
    }

    if (!englishEntry.mode) {
      toast({
        variant: "destructive",
        title: "English required",
        description: "Choose CLB levels, Test scores, or No test.",
      });
      return;
    }

    if (
      (englishEntry.mode === "clb" || englishEntry.mode === "test_scores") &&
      !englishResolved.hasAllBands
    ) {
      toast({
        variant: "destructive",
        title: "English scores incomplete",
        description: "Enter all 4 skills or select No test.",
      });
      return;
    }

    if (
      (frenchEntry.mode === "clb" || frenchEntry.mode === "test_scores") &&
      !frenchResolved.hasAllBands
    ) {
      toast({
        variant: "destructive",
        title: "French scores incomplete",
        description: "Enter all 4 skills or select No test.",
      });
      return;
    }

    if (!input.totalWorkExperience) {
      toast({
        variant: "destructive",
        title: "Total work experience required",
        description: "Select your total work experience.",
      });
      return;
    }

    if (!input.canadianWorkExperience) {
      toast({
        variant: "destructive",
        title: "Canadian work experience required",
        description: "Select your Canadian work experience.",
      });
      return;
    }

    if (!input.age) {
      toast({
        variant: "destructive",
        title: "Age required",
        description: "Select your age range.",
      });
      return;
    }

    if (input.hasAlbertaJobOffer && !input.jobOfferLocation) {
      toast({
        variant: "destructive",
        title: "Job location required",
        description: "Select your Alberta job offer location.",
      });
      return;
    }

    const scoredInput: AlbertaEoiInput = { ...input };

    setLoading(true);
    setResult(initialResult);
    setSaved(false);
    requestAnimationFrame(() => {
      try {
        const output = calculateAlbertaEoi(scoredInput);
        setInput(scoredInput);
        setResult(output);
        setHasCalculated(true);
      } finally {
        setLoading(false);
      }
    });
  };

  const handleReset = () => {
    setInput(defaultInput);
    setEnglishEntry(defaultEnglishEntry);
    setFrenchEntry(defaultFrenchEntry);
    setResult(initialResult);
    setLoading(false);
    setSaving(false);
    setSaved(false);
    setHasCalculated(false);
  };

  const handleSave = async () => {
    if (!user || !hasCalculated) {
      toast({
        variant: "destructive",
        title: "Sign in required",
        description: "Sign in to save your Alberta EOI score.",
      });
      return;
    }
    setSaving(true);
    const { error } = await saveAlbertaEoiScore(user.uid, input, result);
    setSaving(false);
    if (error) {
      toast({
        variant: "destructive",
        title: "Failed to save",
        description: error,
      });
    } else {
      setSaved(true);
      void setDashboardCardVisible(user.uid, "showAlbertaEoi", true);
      toast({
        title: "Saved to profile",
        description: "Your Alberta EOI score has been saved.",
      });
    }
  };

  const b = result.breakdown;

  const renderSectionBadge = (points: number, max: number) => (
    <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-normal tabular-nums text-muted-foreground">
      {hasCalculated ? `${points} / ${max} pts` : `Max ${max} pts`}
    </span>
  );

  const generalLanguageWinnerNote =
    b.generalLanguageSource === "english"
      ? "From English"
      : b.generalLanguageSource === "french"
        ? "From French"
        : b.generalLanguageSource === "tie"
          ? "Tie (counted once)"
          : undefined;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* ─── Header ─────────────────────────────────────────────────────────── */}
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground leading-relaxed">
          Calculate your AAIP Worker EOI score out of 100 (69 Human Capital + 31
          Economic). Minimum CLB 4 / NCLC 4 required.{" "}
          <a
            href={AB_EOI_PDF_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
          >
            Official PDF
            <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
          {" · "}
          <a
            href={IRCC_LANGUAGE_EQUIVALENCY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
          >
            IRCC CLB charts
            <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        </p>
        <CalculatorEstimateDisclaimer />
      </div>

      {/* ─── Human Capital Factors ──────────────────────────────────────────── */}
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2.5">
          <h2 className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
            Human Capital Factors
          </h2>
          {renderSectionBadge(b.humanCapitalTotal, AB_EOI_HUMAN_CAPITAL_MAX)}
        </div>

        {/* 1. Education */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-5 pb-3 sm:px-8">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <GraduationCap className="h-4 w-4 shrink-0 text-accent/90" />
                Education
              </CardTitle>
              {renderSectionBadge(b.educationTotal, AB_EOI_SECTION_MAX.education)}
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-5 px-6 pb-6 sm:px-8">
            <FieldSelect<AbEoiEducationLevel>
              label="Highest education completed"
              value={input.educationLevel}
              options={AB_EOI_EDUCATION_LEVEL_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ educationLevel: v })}
            />

            <FieldSelect<AbEoiEducationLocation>
              label="Where was it completed?"
              value={input.educationLocation}
              options={AB_EOI_EDUCATION_LOCATION_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ educationLocation: v })}
            />
          </CardContent>
        </Card>

        {/* 2. Language */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-5 pb-3 sm:px-8">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <Languages className="h-4 w-4 shrink-0 text-accent/90" />
                Language
              </CardTitle>
              {renderSectionBadge(b.languageTotal, AB_EOI_SECTION_MAX.language)}
            </div>
            <CardDescription className="text-xs sm:text-[13px] leading-relaxed">
              Scored on your lowest of 4 skills. Higher of English or French
              counts; both at 4+ adds +3 bilingual pts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 px-6 pb-6 sm:px-8">
            <AlbertaEoiLanguageScoreFields
              language="english"
              value={englishEntry}
              onChange={updateEnglishEntry}
            />

            <div className="border-t border-border/70 pt-5">
              <AlbertaEoiLanguageScoreFields
                language="french"
                value={frenchEntry}
                onChange={updateFrenchEntry}
              />
            </div>

            {liveGeneralMax > 0 && (
              <div className="rounded-lg border border-border/70 bg-muted/30 px-4 py-2.5 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2">
                <span className="text-foreground font-medium tabular-nums">
                  Counted: {liveCountedLabel}
                </span>
                <Badge
                  variant={liveBilingual > 0 ? "secondary" : "outline"}
                  className="text-xs tabular-nums"
                >
                  Bilingual: {liveBilingual > 0 ? "+3 pts" : "0 pts"}
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 3. Work Experience */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-5 pb-3 sm:px-8">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <Briefcase className="h-4 w-4 shrink-0 text-accent/90" />
                Work Experience
              </CardTitle>
              {renderSectionBadge(
                b.workExperienceTotal,
                AB_EOI_SECTION_MAX.workExperience
              )}
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-5 px-6 pb-6 sm:px-8">
            <FieldSelect<AbEoiTotalWork>
              label="Total work experience (Canada & abroad)"
              value={input.totalWorkExperience}
              options={AB_EOI_TOTAL_WORK_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ totalWorkExperience: v })}
            />

            <FieldSelect<AbEoiCanadaWork>
              label="Canadian work experience"
              value={input.canadianWorkExperience}
              options={AB_EOI_CANADA_WORK_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ canadianWorkExperience: v })}
              tooltip={
                <p className="text-xs leading-relaxed">
                  If you have 6+ months in both Alberta and another province,
                  select Alberta (higher score counts).
                </p>
              }
            />
          </CardContent>
        </Card>

        {/* 4. Age */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-5 pb-3 sm:px-8">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <Calendar className="h-4 w-4 shrink-0 text-accent/90" />
                Age
              </CardTitle>
              {renderSectionBadge(b.age, AB_EOI_SECTION_MAX.age)}
            </div>
          </CardHeader>
          <CardContent className="px-6 pb-6 sm:px-8">
            <FieldSelect<AbEoiAgeBracket>
              value={input.age}
              options={AB_EOI_AGE_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ age: v })}
            />
          </CardContent>
        </Card>

        {/* 5. Family Connection */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-5 pb-3 sm:px-8">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <Users className="h-4 w-4 shrink-0 text-accent/90" />
                Family Connection in Alberta
              </CardTitle>
              {renderSectionBadge(
                b.familyConnection,
                AB_EOI_SECTION_MAX.familyConnection
              )}
            </div>
          </CardHeader>
          <CardContent className="px-6 pb-6 sm:px-8">
            <YesNoRow
              id="ab-eoi-family-connection"
              label="Parent, child, or sibling in Alberta"
              pointsBadge="+8 pts"
              checked={input.hasFamilyInAlberta}
              onCheckedChange={(checked) =>
                updateInput({ hasFamilyInAlberta: checked })
              }
              description="Canadian citizen or PR, age 18+, living in Alberta (in-laws excluded)."
            />
          </CardContent>
        </Card>

        {/* ─── Economic Factors ─────────────────────────────────────────────── */}
        <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2.5 pt-2">
          <h2 className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
            Economic Factors
          </h2>
          {renderSectionBadge(b.economicTotal, AB_EOI_ECONOMIC_MAX)}
        </div>

        {/* 6. Alberta Job Offer */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-5 pb-3 sm:px-8">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <Building2 className="h-4 w-4 shrink-0 text-accent/90" />
                Alberta Job Offer
              </CardTitle>
              {renderSectionBadge(
                b.albertaJobOfferTotal,
                AB_EOI_SECTION_MAX.albertaJobOffer
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4 px-6 pb-6 sm:px-8">
            <YesNoRow
              id="ab-eoi-job-offer"
              label="Permanent, full-time job offer in Alberta"
              pointsBadge="+10 pts"
              checked={input.hasAlbertaJobOffer}
              onCheckedChange={handleJobOfferToggle}
              description="Required to claim Economic Factor points (+10 base, up to +31 total)."
            />

            {input.hasAlbertaJobOffer ? (
              <FieldSelect<AbEoiJobOfferRuralOrSector>
                label="Rural community or sector bonus"
                value={input.jobOfferRuralOrSector}
                options={AB_EOI_JOB_OFFER_RURAL_OR_SECTOR_OPTIONS.map((o) => ({
                  value: o.value,
                  label: `${o.label} (${o.points} pts)`,
                }))}
                onChange={(v) =>
                  updateInput({ jobOfferRuralOrSector: v || "none" })
                }
                tooltip={
                  <p className="text-xs leading-relaxed">
                    Max one category (6 pts): Rural Renewal community
                    endorsement, Tourism &amp; Hospitality sector association
                    employer, or AACP law enforcement employer.
                  </p>
                }
              />
            ) : (
              <p className="text-xs text-muted-foreground">
                Select Yes if you have an Alberta job offer to enter location,
                rural/sector, and regulated occupation details.
              </p>
            )}
          </CardContent>
        </Card>

        {/* 7 & 8: Shown only when user has an Alberta job offer */}
        {input.hasAlbertaJobOffer && (
          <>
            <Card className="shadow-sm rounded-2xl border-border/60">
              <CardHeader className="px-6 pt-5 pb-3 sm:px-8">
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                    <MapPin className="h-4 w-4 shrink-0 text-accent/90" />
                    Alberta Job Offer Location
                  </CardTitle>
                  {renderSectionBadge(
                    b.jobOfferLocation,
                    AB_EOI_SECTION_MAX.jobOfferLocation
                  )}
                </div>
              </CardHeader>
              <CardContent className="px-6 pb-6 sm:px-8">
                <FieldSelect<AbEoiJobOfferLocation>
                  value={input.jobOfferLocation}
                  options={AB_EOI_JOB_OFFER_LOCATION_OPTIONS.map((o) => ({
                    value: o.value,
                    label: `${o.label} (${o.points} pts)`,
                  }))}
                  onChange={(v) => updateInput({ jobOfferLocation: v })}
                  hint={
                    <span className="flex flex-wrap gap-x-3 gap-y-1">
                      <a
                        href={AB_CALGARY_CMA_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
                      >
                        Calgary CMA
                        <ExternalLink className="h-3 w-3" aria-hidden />
                      </a>
                      <a
                        href={AB_EDMONTON_CMA_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
                      >
                        Edmonton CMA
                        <ExternalLink className="h-3 w-3" aria-hidden />
                      </a>
                      <a
                        href={AB_RURAL_RENEWAL_COMMUNITIES_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
                      >
                        Rural Renewal list
                        <ExternalLink className="h-3 w-3" aria-hidden />
                      </a>
                    </span>
                  }
                />
              </CardContent>
            </Card>

            <Card className="shadow-sm rounded-2xl border-border/60">
              <CardHeader className="px-6 pt-5 pb-3 sm:px-8">
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-accent/90" />
                    Regulated Occupation &amp; Licensing
                  </CardTitle>
                  {renderSectionBadge(
                    b.regulatedOccupation,
                    AB_EOI_SECTION_MAX.regulatedOccupation
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3 px-6 pb-6 sm:px-8">
                <YesNoRow
                  id="ab-eoi-regulated-occ"
                  label="Regulated occupation with Alberta license or trade certificate"
                  pointsBadge="+10 pts"
                  checked={input.hasRegulatedOccupationCert}
                  onCheckedChange={(checked) =>
                    updateInput({ hasRegulatedOccupationCert: checked })
                  }
                  description="Requires Alberta regulatory licensure or an Alberta/AIT-recognized trade certificate."
                  tooltip={
                    <p className="text-xs leading-relaxed">
                      If certification is not compulsory in your occupation and
                      you do not hold an Alberta Qualification Certificate or
                      AIT-recognized trade certificate, select No.
                    </p>
                  }
                />
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <a
                    href={AB_REGULATORY_BODIES_PDF_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
                  >
                    Regulatory bodies PDF
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                  <a
                    href={AB_DESIGNATED_TRADES_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
                  >
                    Tradesecrets
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {/* ─── Actions ──────────────────────────────────────────────────────── */}
        <div className="flex flex-wrap gap-3 pt-1">
          <Button
            type="button"
            variant="hexOutline"
            onClick={handleReset}
            disabled={loading}
            className="w-full sm:w-auto rounded-md"
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Reset
          </Button>
          <Button
            variant="hexHighlight"
            onClick={handleCalculate}
            disabled={loading}
            className="w-full sm:w-auto rounded-md min-w-[12rem]"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              "Calculate AAIP Score"
            )}
          </Button>
        </div>
      </div>

      {/* ─── Results Card ───────────────────────────────────────────────────── */}
      {hasCalculated && (
        <Card className="border-primary/50 rounded-2xl shadow-sm">
          <CardHeader className="px-6 pt-6 sm:px-8">
            <CardTitle className="text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
              Your AAIP Worker EOI Score
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 px-6 pb-6 sm:px-8">
            {result.meetsLanguageMinimum ? (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-medium text-sm">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span>EOI Eligible</span>
                </div>
                <Badge variant="secondary" className="text-xs font-normal tabular-nums">
                  {result.totalScore} / {result.maxScore}
                </Badge>
              </div>
            ) : (
              <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-destructive font-medium text-sm">
                    <AlertTriangle className="h-5 w-5 shrink-0" />
                    <span>Min CLB 4 / NCLC 4 Required</span>
                  </div>
                  <Badge variant="destructive" className="text-xs font-normal">
                    Not Eligible
                  </Badge>
                </div>
                {result.warnings.map((w) => (
                  <p key={w} className="text-xs text-foreground/90 leading-relaxed">
                    {w}
                  </p>
                ))}
              </div>
            )}

            <div className="text-center space-y-3 pt-1">
              <div>
                <p className="text-4xl sm:text-5xl font-semibold tracking-tight text-foreground tabular-nums">
                  {result.totalScore}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  / {result.maxScore} points
                </p>
                <CalculatorEstimateDisclaimer className="justify-center mt-2" />
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                <Badge variant="secondary" className="tabular-nums">
                  Human Capital: {b.humanCapitalTotal} /{" "}
                  {AB_EOI_HUMAN_CAPITAL_MAX}
                </Badge>
                <Badge variant="secondary" className="tabular-nums">
                  Economic: {b.economicTotal} / {AB_EOI_ECONOMIC_MAX}
                </Badge>
              </div>

              {user && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  disabled={saving}
                  onClick={() => void handleSave()}
                >
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  {saved ? "Saved to profile" : "Save to profile"}
                </Button>
              )}
            </div>

            {result.advisories.length > 0 && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-medium text-xs">
                  <Info className="h-4 w-4 shrink-0" />
                  <span>Notes</span>
                </div>
                <ul className="list-disc pl-5 space-y-1 text-xs text-foreground/90 leading-relaxed">
                  {result.advisories.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground pb-1">
                Breakdown
              </p>

              <BreakdownItem
                label="Human Capital Factors"
                points={b.humanCapitalTotal}
                maxPoints={AB_EOI_HUMAN_CAPITAL_MAX}
                bold
              />
              <BreakdownItem
                label="Education"
                points={b.educationTotal}
                maxPoints={AB_EOI_SECTION_MAX.education}
              />
              <BreakdownItem
                label="Highest education"
                points={b.educationLevel}
                indented
              />
              <BreakdownItem
                label="Canadian study location"
                points={b.educationLocation}
                indented
              />

              <BreakdownItem
                label="Language"
                points={b.languageTotal}
                maxPoints={AB_EOI_SECTION_MAX.language}
              />
              <BreakdownItem
                label={`English (${abLanguageBandLabel(result.derivedEnglishBand, "english")})`}
                points={b.englishPoints}
                maxPoints={AB_EOI_SECTION_MAX.englishLanguage}
                indented
              />
              <BreakdownItem
                label={`French (${abLanguageBandLabel(result.derivedFrenchBand, "french")})`}
                points={b.frenchPoints}
                maxPoints={AB_EOI_SECTION_MAX.frenchLanguage}
                indented
              />
              <BreakdownItem
                label="General language"
                points={b.generalLanguage}
                maxPoints={AB_EOI_SECTION_MAX.generalLanguage}
                indented
                note={generalLanguageWinnerNote}
              />
              <BreakdownItem
                label="Bilingual bonus"
                points={b.bilingual}
                maxPoints={AB_EOI_SECTION_MAX.bilingual}
                indented
              />

              <BreakdownItem
                label="Work Experience"
                points={b.workExperienceTotal}
                maxPoints={AB_EOI_SECTION_MAX.workExperience}
              />
              <BreakdownItem
                label="Total work"
                points={b.totalWork}
                indented
              />
              <BreakdownItem
                label="Canadian work"
                points={b.canadaWork}
                indented
              />

              <BreakdownItem
                label="Age"
                points={b.age}
                maxPoints={AB_EOI_SECTION_MAX.age}
              />
              <BreakdownItem
                label="Family Connection"
                points={b.familyConnection}
                maxPoints={AB_EOI_SECTION_MAX.familyConnection}
              />

              <div className="pt-3" />
              <BreakdownItem
                label="Economic Factors"
                points={b.economicTotal}
                maxPoints={AB_EOI_ECONOMIC_MAX}
                bold
              />
              <BreakdownItem
                label="Alberta Job Offer"
                points={b.albertaJobOfferTotal}
                maxPoints={AB_EOI_SECTION_MAX.albertaJobOffer}
              />
              <BreakdownItem
                label="Permanent full-time offer"
                points={b.jobOfferBase}
                indented
              />
              <BreakdownItem
                label="Rural / sector bonus"
                points={b.jobOfferRuralOrSector}
                indented
              />
              <BreakdownItem
                label="Job location"
                points={b.jobOfferLocation}
                maxPoints={AB_EOI_SECTION_MAX.jobOfferLocation}
              />
              <BreakdownItem
                label="Regulated occupation"
                points={b.regulatedOccupation}
                maxPoints={AB_EOI_SECTION_MAX.regulatedOccupation}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {(showOnDashboard || saved) && (
                <Button asChild size="sm" variant="outline">
                  <Link href="/dashboard">
                    <LayoutDashboard className="mr-1 h-3.5 w-3.5" />
                    Dashboard
                  </Link>
                </Button>
              )}
              <Button asChild size="sm" variant="outline">
                <Link href="/draw-tracker">
                  <GanttChart className="mr-1 h-3.5 w-3.5" />
                  Draw Tracker
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ─── Official Points Grid Reference ─────────────────────────────────── */}
      <Card className="shadow-sm rounded-2xl border-border/60">
        <Collapsible open={referenceOpen} onOpenChange={setReferenceOpen}>
          <CardHeader className="px-6 py-4 sm:px-8">
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 text-left"
              >
                <div className="space-y-0.5">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <FileText className="h-4 w-4 shrink-0 text-accent/90" />
                    Official Points Grid Reference (100)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Human Capital (69), Economic (31), and non-scored draw
                    factors.
                  </CardDescription>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                    referenceOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </CollapsibleTrigger>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="space-y-5 px-6 pb-6 sm:px-8 pt-0">
              <div className="space-y-2">
                <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Human Capital Factors (69 pts)
                </h3>
                <div className="rounded-lg border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="min-w-[180px]">Factor</TableHead>
                        <TableHead className="w-[60px] text-right">
                          Max
                        </TableHead>
                        <TableHead>Points</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {HUMAN_CAPITAL_REFERENCE_ROWS.map((row) => (
                        <TableRow key={row.factor}>
                          <TableCell className="align-top text-xs font-medium">
                            {row.factor}
                          </TableCell>
                          <TableCell className="align-top text-xs text-right tabular-nums font-medium">
                            {row.max}
                          </TableCell>
                          <TableCell className="align-top text-xs text-muted-foreground space-y-1">
                            {row.details.map((d) => (
                              <p key={d}>{d}</p>
                            ))}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Economic Factors (31 pts)
                </h3>
                <div className="rounded-lg border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="min-w-[180px]">Factor</TableHead>
                        <TableHead className="w-[60px] text-right">
                          Max
                        </TableHead>
                        <TableHead>Points</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {ECONOMIC_REFERENCE_ROWS.map((row) => (
                        <TableRow key={row.factor}>
                          <TableCell className="align-top text-xs font-medium">
                            {row.factor}
                          </TableCell>
                          <TableCell className="align-top text-xs text-right tabular-nums font-medium">
                            {row.max}
                          </TableCell>
                          <TableCell className="align-top text-xs text-muted-foreground space-y-1">
                            {row.details.map((d) => (
                              <p key={d}>{d}</p>
                            ))}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div className="rounded-lg border border-border/70 bg-muted/30 p-3.5 space-y-1.5 text-xs text-muted-foreground">
                <p className="font-medium text-foreground">
                  Non-scored draw selection factors
                </p>
                <p>
                  AAIP also collects IRCC status (work permit / Express Entry),{" "}
                  <a
                    href={NOC_2021_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
                  >
                    NOC 2021
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                  , and employer{" "}
                  <a
                    href={NAICS_2022_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
                  >
                    4-digit NAICS 2022
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>{" "}
                  codes.{" "}
                  <a
                    href={AB_AAIP_OFFICIAL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
                  >
                    AAIP website
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                </p>
              </div>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    </div>
  );
}

export default function AlbertaEoiCalculatorPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto py-12 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <AlbertaEoiCalculatorContent />
    </Suspense>
  );
}
