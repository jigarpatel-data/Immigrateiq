"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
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
  IRCC_LANGUAGE_EQUIVALENCY_URL,
  SK_SINP_AGE_OPTIONS,
  SK_SINP_EDUCATION_OPTIONS,
  SK_SINP_FACTOR1_MAX,
  SK_SINP_FACTOR2_MAX,
  SK_SINP_MAX_SCORE,
  SK_SINP_MIN_ELIGIBLE_SCORE,
  SK_SINP_OFFICIAL_URL,
  SK_SINP_SECTION_MAX,
  SK_SINP_SUBCATEGORY_OPTIONS,
  SK_SINP_WORK_6_TO_10_OPTIONS,
  SK_SINP_WORK_RECENT5_OPTIONS,
  calculateSaskatchewanSinp,
  getSkSubcategoryShortLabel,
  isSkEoiSubcategory,
  resolveSkFirstLanguagePoints,
  resolveSkSecondLanguagePoints,
  skLanguageBandLabel,
  type SaskatchewanSinpInput,
  type SaskatchewanSinpOutput,
  type SkSinpAgeBracket,
  type SkSinpEducationLevel,
  type SkSinpSubcategory,
  type SkSinpWork6To10,
  type SkSinpWorkRecent5,
} from "@/lib/saskatchewan-sinp";
import {
  getSaskatchewanSinpScoreOnce,
  saveSaskatchewanSinpScore,
} from "@/lib/saskatchewan-sinp-storage";
import {
  setDashboardCardVisible,
  subscribeDashboardPreferences,
} from "@/lib/dashboard-preferences";
import {
  SaskatchewanSinpLanguageScoreFields,
  applySkTestScoresToClbAbilities,
  type SaskatchewanLanguageEntryValue,
} from "@/components/saskatchewan-sinp-language-score-fields";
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
  Compass,
  ExternalLink,
  FileText,
  GanttChart,
  Globe,
  GraduationCap,
  HelpCircle,
  Info,
  Languages,
  LayoutDashboard,
  Loader2,
  MapPin,
  RotateCcw,
  Save,
  Users,
} from "lucide-react";

const defaultInput: SaskatchewanSinpInput = {
  subcategory: "",

  education: "",
  workRecent5: "",
  work6To10: "",

  firstLanguageMode: "",
  firstLanguageTestType: "",
  firstClbReading: "",
  firstClbWriting: "",
  firstClbListening: "",
  firstClbSpeaking: "",

  secondLanguageMode: "not_applicable",
  secondLanguageTestType: "",
  secondClbReading: "",
  secondClbWriting: "",
  secondClbListening: "",
  secondClbSpeaking: "",

  age: "",

  hasSkEmploymentOffer: false,

  hasCloseRelativeInSk: false,
  hasPastWorkInSk: false,
  hasPastStudyInSk: false,
};

const defaultFirstLangEntry: SaskatchewanLanguageEntryValue = {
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

const defaultSecondLangEntry: SaskatchewanLanguageEntryValue = {
  mode: "not_applicable",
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
  education: 0,
  workExperienceRecent5: 0,
  workExperience6To10: 0,
  workExperienceTotal: 0,
  languageFirst: 0,
  languageSecond: 0,
  languageTotal: 0,
  age: 0,
  factor1Total: 0,
  employmentOffer: 0,
  closeRelative: 0,
  pastWorkSk: 0,
  pastStudySk: 0,
  factor2Total: 0,
};

const initialResult: SaskatchewanSinpOutput = {
  subcategory: "",
  totalScore: 0,
  maxScore: SK_SINP_MAX_SCORE,
  meetsMinimumPoints: false,
  isEligible: false,
  derivedFirstLanguageBand: null,
  derivedSecondLanguageBand: null,
  warnings: [],
  advisories: [],
  breakdown: emptyBreakdown,
};

const FACTOR1_REFERENCE_ROWS: {
  factor: string;
  max: string;
  details: string[];
}[] = [
  {
    factor: "Education and Training",
    max: "23",
    details: [
      "Master's or Doctorate degree (Canadian equivalency): 23",
      "Bachelor's degree OR at least a three-year degree at a university or college: 20",
      "Trade certification equivalent to journeyperson status in Saskatchewan: 20",
      "Canadian equivalency diploma (2 to less than 3 years post-secondary): 15",
      "Canadian equivalency certificate or at least 2 semesters (less than 2 years post-secondary): 12",
    ],
  },
  {
    factor: "Skilled Work Experience — a) Past 5 years prior to application",
    max: "10",
    details: [
      "5 years: 10 · 4 years: 8 · 3 years: 6 · 2 years: 4 · 1 year: 2",
      "Must relate to the job listed on your application (1 year = 12 full months).",
    ],
  },
  {
    factor: "Skilled Work Experience — b) 6–10 years prior to application",
    max: "5",
    details: [
      "5 years: 5 · 4 years: 4 · 3 years: 3 · 2 years: 2 · Less than 1 year: 0",
    ],
  },
  {
    factor: "Language Ability — a) First Language Test (English or French)",
    max: "20",
    details: [
      "CLB 8 and higher: 20 · CLB 7: 18 · CLB 6: 16 · CLB 5: 14 · CLB 4: 12",
      "English or French speaker without language test results: 0",
    ],
  },
  {
    factor: "Language Ability — b) Second Language Test (English or French)",
    max: "10",
    details: [
      "CLB 8 or higher: 10 · CLB 7: 8 · CLB 6: 6 · CLB 5: 4 · CLB 4: 2 · Not Applicable: 0",
    ],
  },
  {
    factor: "Age",
    max: "12",
    details: [
      "Less than 18 years: 0 · 18–21 years: 8 · 22–34 years: 12 · 35–45 years: 10 · 46–50 years: 8 · More than 50 years: 0",
    ],
  },
];

const FACTOR2_REFERENCE_ROWS: {
  subcategory: string;
  factor: string;
  max: string;
  details: string;
}[] = [
  {
    subcategory: "Employment Offer only",
    factor: "High skilled employment offer from a Saskatchewan employer",
    max: "30",
    details: "Approved full-time, permanent high-skilled job offer in Saskatchewan.",
  },
  {
    subcategory: "Express Entry & Occupations In-Demand only",
    factor: "Close family relative in Saskatchewan",
    max: "20",
    details:
      "Parent, sibling, grandparent, aunt, uncle, niece, nephew, first cousin, step-family members, or in-laws of the same relationships who are Canadian citizens or PRs living in Saskatchewan.",
  },
  {
    subcategory: "Express Entry & Occupations In-Demand only",
    factor: "Past work experience in Saskatchewan",
    max: "5",
    details: "At least 12 months of work in the past five years on a valid work permit.",
  },
  {
    subcategory: "Express Entry & Occupations In-Demand only",
    factor: "Past student experience in Saskatchewan",
    max: "5",
    details:
      "At least one full-time academic year at a recognized Saskatchewan post-secondary institution on a valid study permit.",
  },
];

function BreakdownItem({
  label,
  points,
  maxPoints,
  indented = false,
  bold = false,
}: {
  label: string;
  points: number;
  maxPoints?: number;
  indented?: boolean;
  bold?: boolean;
}) {
  const formatted =
    maxPoints != null ? `${points} / ${maxPoints}` : `+${points}`;

  return (
    <div
      className={`flex justify-between items-center py-2 border-b border-border/70 last:border-0 ${
        indented ? "pl-4" : ""
      }`}
    >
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
      <span
        className={`tabular-nums text-sm ${
          indented
            ? "font-normal text-muted-foreground"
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
        <TooltipContent side="top" className="max-w-sm text-left">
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
      {hint ? <p className="text-xs text-muted-foreground leading-relaxed">{hint}</p> : null}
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
        <p className="text-xs text-muted-foreground leading-relaxed">
          {description}
        </p>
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

function SaskatchewanSinpCalculatorContent() {
  const searchParams = useSearchParams();
  const [input, setInput] = useState<SaskatchewanSinpInput>(defaultInput);
  const [firstLangEntry, setFirstLangEntry] =
    useState<SaskatchewanLanguageEntryValue>(defaultFirstLangEntry);
  const [secondLangEntry, setSecondLangEntry] =
    useState<SaskatchewanLanguageEntryValue>(defaultSecondLangEntry);
  const [result, setResult] = useState<SaskatchewanSinpOutput>(initialResult);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [showOnDashboard, setShowOnDashboard] = useState(true);
  const [referenceOpen, setReferenceOpen] = useState(false);
  const [loadedFromFirestore, setLoadedFromFirestore] = useState(false);

  const { user } = useAuth();
  const { toast } = useToast();

  // Pre-select subcategory from query param if nothing saved was loaded
  useEffect(() => {
    if (loadedFromFirestore) return;
    const qp = searchParams.get("subcategory")?.toLowerCase();
    if (
      qp !== "express_entry" &&
      qp !== "occupations_in_demand" &&
      qp !== "employment_offer"
    ) {
      return;
    }
    setInput((prev) => {
      if (prev.subcategory) return prev;
      return {
        ...prev,
        subcategory: qp,
        hasSkEmploymentOffer: qp === "employment_offer",
        ...(qp === "employment_offer"
          ? {
              hasCloseRelativeInSk: false,
              hasPastWorkInSk: false,
              hasPastStudyInSk: false,
            }
          : {}),
      };
    });
  }, [searchParams, loadedFromFirestore]);

  useEffect(() => {
    if (!user) return;
    return subscribeDashboardPreferences(user.uid, (prefs) => {
      setShowOnDashboard(prefs.showSaskatchewanSinp);
    });
  }, [user]);

  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;

    let cancelled = false;
    void getSaskatchewanSinpScoreOnce(uid).then((doc) => {
      if (cancelled || !doc) return;
      const loaded: SaskatchewanSinpInput = {
        ...defaultInput,
        ...doc.input,
      };
      setInput(loaded);

      if (loaded.firstLanguageMode === "no_test") {
        setFirstLangEntry({ ...defaultFirstLangEntry, mode: "no_test" });
      } else if (
        typeof loaded.firstClbReading === "number" &&
        typeof loaded.firstClbWriting === "number" &&
        typeof loaded.firstClbListening === "number" &&
        typeof loaded.firstClbSpeaking === "number"
      ) {
        setFirstLangEntry({
          ...defaultFirstLangEntry,
          mode: "clb",
          clbReading: loaded.firstClbReading,
          clbWriting: loaded.firstClbWriting,
          clbListening: loaded.firstClbListening,
          clbSpeaking: loaded.firstClbSpeaking,
        });
      }

      if (
        loaded.secondLanguageMode === "not_applicable" ||
        !loaded.secondLanguageMode
      ) {
        setSecondLangEntry({
          ...defaultSecondLangEntry,
          mode: "not_applicable",
        });
      } else if (
        typeof loaded.secondClbReading === "number" &&
        typeof loaded.secondClbWriting === "number" &&
        typeof loaded.secondClbListening === "number" &&
        typeof loaded.secondClbSpeaking === "number"
      ) {
        setSecondLangEntry({
          ...defaultSecondLangEntry,
          mode: "clb",
          clbReading: loaded.secondClbReading,
          clbWriting: loaded.secondClbWriting,
          clbListening: loaded.secondClbListening,
          clbSpeaking: loaded.secondClbSpeaking,
        });
      }

      const recomputed = calculateSaskatchewanSinp(loaded);
      setResult(recomputed);
      setLoadedFromFirestore(true);
      setSaved(true);
      setHasCalculated(true);
    });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const subcategory = input.subcategory;
  const isEoi = isSkEoiSubcategory(subcategory);
  const isEmploymentOffer = subcategory === "employment_offer";

  const firstLangResolved = resolveSkFirstLanguagePoints(input);
  const canClaimSecondLanguage = firstLangResolved.points > 0;

  const selectSubcategory = (nextSub: SkSinpSubcategory) => {
    if (nextSub === subcategory) return;
    setInput((prev) => ({
      ...prev,
      subcategory: nextSub,
      ...(nextSub === "employment_offer"
        ? {
            hasSkEmploymentOffer: true,
            hasCloseRelativeInSk: false,
            hasPastWorkInSk: false,
            hasPastStudyInSk: false,
          }
        : {
            hasSkEmploymentOffer: false,
          }),
    }));
    setResult(initialResult);
    setSaved(false);
    setHasCalculated(false);
  };

  const updateInput = (partial: Partial<SaskatchewanSinpInput>) => {
    setInput((prev) => ({ ...prev, ...partial }));
    setResult(initialResult);
    setSaved(false);
    setHasCalculated(false);
  };

  const updateFirstLangEntry = (
    partial: Partial<SaskatchewanLanguageEntryValue>
  ) => {
    setFirstLangEntry((prev) => {
      const next: SaskatchewanLanguageEntryValue = { ...prev, ...partial };
      const converted =
        next.mode === "test_scores"
          ? applySkTestScoresToClbAbilities(next)
          : null;
      if (converted) Object.assign(next, converted);

      const patch: Partial<SaskatchewanSinpInput> =
        next.mode === "no_test"
          ? {
              firstLanguageMode: "no_test",
              firstLanguageTestType: "",
              firstClbReading: "",
              firstClbWriting: "",
              firstClbListening: "",
              firstClbSpeaking: "",
            }
          : next.mode === "clb"
            ? {
                firstLanguageMode: "clb",
                firstLanguageTestType: "",
                firstClbReading: next.clbReading,
                firstClbWriting: next.clbWriting,
                firstClbListening: next.clbListening,
                firstClbSpeaking: next.clbSpeaking,
              }
            : next.mode === "test_scores"
              ? converted
                ? {
                    firstLanguageMode: "test_scores",
                    firstLanguageTestType: next.testType,
                    firstClbReading: converted.clbReading ?? "",
                    firstClbWriting: converted.clbWriting ?? "",
                    firstClbListening: converted.clbListening ?? "",
                    firstClbSpeaking: converted.clbSpeaking ?? "",
                  }
                : {
                    firstLanguageMode: "test_scores",
                    firstLanguageTestType: next.testType,
                    firstClbReading: "",
                    firstClbWriting: "",
                    firstClbListening: "",
                    firstClbSpeaking: "",
                  }
              : {
                  firstLanguageMode: "",
                  firstLanguageTestType: "",
                  firstClbReading: "",
                  firstClbWriting: "",
                  firstClbListening: "",
                  firstClbSpeaking: "",
                };

      setInput((inp) => ({ ...inp, ...patch }));
      setResult(initialResult);
      setSaved(false);
      setHasCalculated(false);
      return next;
    });
  };

  const updateSecondLangEntry = (
    partial: Partial<SaskatchewanLanguageEntryValue>
  ) => {
    setSecondLangEntry((prev) => {
      const next: SaskatchewanLanguageEntryValue = { ...prev, ...partial };
      const converted =
        next.mode === "test_scores"
          ? applySkTestScoresToClbAbilities(next)
          : null;
      if (converted) Object.assign(next, converted);

      const patch: Partial<SaskatchewanSinpInput> =
        next.mode === "not_applicable"
          ? {
              secondLanguageMode: "not_applicable",
              secondLanguageTestType: "",
              secondClbReading: "",
              secondClbWriting: "",
              secondClbListening: "",
              secondClbSpeaking: "",
            }
          : next.mode === "clb"
            ? {
                secondLanguageMode: "clb",
                secondLanguageTestType: "",
                secondClbReading: next.clbReading,
                secondClbWriting: next.clbWriting,
                secondClbListening: next.clbListening,
                secondClbSpeaking: next.clbSpeaking,
              }
            : next.mode === "test_scores"
              ? converted
                ? {
                    secondLanguageMode: "test_scores",
                    secondLanguageTestType: next.testType,
                    secondClbReading: converted.clbReading ?? "",
                    secondClbWriting: converted.clbWriting ?? "",
                    secondClbListening: converted.clbListening ?? "",
                    secondClbSpeaking: converted.clbSpeaking ?? "",
                  }
                : {
                    secondLanguageMode: "test_scores",
                    secondLanguageTestType: next.testType,
                    secondClbReading: "",
                    secondClbWriting: "",
                    secondClbListening: "",
                    secondClbSpeaking: "",
                  }
              : {
                  secondLanguageMode: "not_applicable",
                  secondLanguageTestType: "",
                  secondClbReading: "",
                  secondClbWriting: "",
                  secondClbListening: "",
                  secondClbSpeaking: "",
                };

      setInput((inp) => ({ ...inp, ...patch }));
      setResult(initialResult);
      setSaved(false);
      setHasCalculated(false);
      return next;
    });
  };

  const handleCalculate = () => {
    if (!subcategory) {
      toast({
        variant: "destructive",
        title: "Select a subcategory",
        description:
          "Choose Saskatchewan Express Entry, Occupations In-Demand, or Employment Offer first.",
      });
      return;
    }

    if (!input.education) {
      toast({
        variant: "destructive",
        title: "Education required",
        description: "Select your highest level of education and training.",
      });
      return;
    }

    if (!input.workRecent5) {
      toast({
        variant: "destructive",
        title: "Recent work experience required",
        description:
          "Select your skilled work experience in the 5 years prior to application.",
      });
      return;
    }

    if (!input.work6To10) {
      toast({
        variant: "destructive",
        title: "Prior work experience required",
        description:
          "Select your skilled work experience in the 6–10 years prior to application.",
      });
      return;
    }

    if (!firstLangEntry.mode) {
      toast({
        variant: "destructive",
        title: "First language required",
        description:
          "Choose how to enter your first language score (CLB levels, test scores, or no language test).",
      });
      return;
    }

    if (
      firstLangEntry.mode === "clb" ||
      firstLangEntry.mode === "test_scores"
    ) {
      if (!firstLangResolved.hasAllBands) {
        toast({
          variant: "destructive",
          title: "First language scores incomplete",
          description:
            "Enter all four abilities (Reading, Writing, Listening, Speaking), or choose 'No language test'.",
        });
        return;
      }
    }

    if (
      canClaimSecondLanguage &&
      (secondLangEntry.mode === "clb" ||
        secondLangEntry.mode === "test_scores")
    ) {
      const secondResolved = resolveSkSecondLanguagePoints(
        input,
        firstLangResolved.points
      );
      if (!secondResolved.hasAllBands) {
        toast({
          variant: "destructive",
          title: "Second language scores incomplete",
          description:
            "Enter all four abilities for your second language test, or choose 'Not applicable'.",
        });
        return;
      }
    }

    if (!input.age) {
      toast({
        variant: "destructive",
        title: "Age bracket required",
        description: "Select your age range.",
      });
      return;
    }

    const scoredInput: SaskatchewanSinpInput = { ...input };

    setLoading(true);
    setResult(initialResult);
    setSaved(false);
    requestAnimationFrame(() => {
      try {
        const output = calculateSaskatchewanSinp(scoredInput);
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
    setFirstLangEntry(defaultFirstLangEntry);
    setSecondLangEntry(defaultSecondLangEntry);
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
        description: "Sign in to save your Saskatchewan SINP score to your profile.",
      });
      return;
    }
    setSaving(true);
    const { error } = await saveSaskatchewanSinpScore(user.uid, input, result);
    setSaving(false);
    if (error) {
      toast({
        variant: "destructive",
        title: "Failed to save",
        description: error,
      });
    } else {
      setSaved(true);
      void setDashboardCardVisible(user.uid, "showSaskatchewanSinp", true);
      toast({
        title: "Saved to profile",
        description: "Your Saskatchewan SINP score has been saved.",
      });
    }
  };

  const b = result.breakdown;

  const renderSectionBadge = (points: number, max: number) => (
    <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-normal tabular-nums text-muted-foreground">
      {hasCalculated ? `${points} / ${max} pts` : `Max ${max} pts`}
    </span>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* ─── Header ─────────────────────────────────────────────────────────── */}
      <div className="space-y-4">
        <div className="space-y-2">
          <p className="max-w-3xl text-sm text-muted-foreground leading-relaxed">
            Saskatchewan&apos;s International Skilled Worker category uses a{" "}
            <span className="font-medium text-foreground">single 110-point grid</span>.
            You need at least{" "}
            <span className="font-medium text-foreground">60 / 110 points</span> to be
            eligible. For{" "}
            <span className="font-medium text-foreground">Express Entry</span> and{" "}
            <span className="font-medium text-foreground">Occupations In-Demand</span>,
            60 / 110 enters the EOI pool and that same score ranks you in draws (
            <a
              href={SK_SINP_OFFICIAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
            >
              SINP grid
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
            ).
          </p>
          <CalculatorEstimateDisclaimer />
        </div>
      </div>

      {/* ─── Subcategory Selector ───────────────────────────────────────────── */}
      <Card className="shadow-sm rounded-2xl border-primary/40">
        <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
          <CardTitle className="text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
            Choose your ISW subcategory
          </CardTitle>
          <CardDescription>
            Factor II points depend on whether you apply through Employment
            Offer or an EOI subcategory (Express Entry / Occupations In-Demand).
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6 pb-6 sm:px-8 sm:pb-8">
          <div
            role="group"
            aria-label="ISW subcategory"
            className="grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            {SK_SINP_SUBCATEGORY_OPTIONS.map((opt) => {
              const selected = subcategory === opt.value;
              const Icon =
                opt.value === "express_entry"
                  ? Globe
                  : opt.value === "occupations_in_demand"
                    ? Compass
                    : Building2;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => selectSubcategory(opt.value)}
                  className={`rounded-xl border p-4 text-left transition-all flex flex-col gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                    selected
                      ? "border-accent bg-accent/10 shadow-sm"
                      : "border-border/70 bg-card/50 hover:border-accent/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        selected
                          ? "bg-accent/20 text-accent"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden />
                    </span>
                    <Badge
                      variant={selected ? "secondary" : "outline"}
                      className="text-[11px] font-normal shrink-0"
                    >
                      {opt.badge}
                    </Badge>
                  </div>
                  <div className="space-y-1.5">
                    <span className="text-sm font-medium text-foreground block leading-snug">
                      {opt.title}
                    </span>
                    <p className="text-xs text-foreground/85 leading-relaxed">
                      {opt.summary}
                    </p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {opt.requirement}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* ─── Scoring Form ───────────────────────────────────────────────────── */}
      {subcategory ? (
        <div className="space-y-8">
          {/* Factor I Divider */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2.5">
            <div>
              <h2 className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
                Factor I: Labour Market Success
              </h2>
              <p className="text-xs text-muted-foreground/80 mt-0.5">
                Education, skilled work experience, official language ability,
                and age.
              </p>
            </div>
            {renderSectionBadge(b.factor1Total, SK_SINP_FACTOR1_MAX)}
          </div>

          {/* ─── Education and Training ─────────────────────────────────────── */}
          <Card className="shadow-sm rounded-2xl border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                  <GraduationCap className="h-4 w-4 shrink-0 text-accent/90" />
                  Education and Training
                  <SectionTooltip
                    label="Education scoring info"
                    content={
                      <p className="text-xs leading-relaxed">
                        Foreign credentials must be assessed for Canadian
                        equivalency (ECA) unless you hold a Saskatchewan
                        journeyperson trade certificate or equivalent.
                      </p>
                    }
                  />
                </CardTitle>
                {renderSectionBadge(b.education, SK_SINP_SECTION_MAX.education)}
              </div>
            </CardHeader>
            <CardContent className="px-6 pb-6 sm:px-8 sm:pb-8">
              <FieldSelect<SkSinpEducationLevel>
                value={input.education}
                options={SK_SINP_EDUCATION_OPTIONS.map((o) => ({
                  value: o.value,
                  label: `${o.label} (${o.points} pts)`,
                }))}
                onChange={(v) => updateInput({ education: v })}
                hint="Select your highest completed post-secondary credential or trade certification."
              />
            </CardContent>
          </Card>

          {/* ─── Skilled Work Experience ────────────────────────────────────── */}
          <Card className="shadow-sm rounded-2xl border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                  <Briefcase className="h-4 w-4 shrink-0 text-accent/90" />
                  Skilled Work Experience
                </CardTitle>
                {renderSectionBadge(
                  b.workExperienceTotal,
                  SK_SINP_SECTION_MAX.workExperience
                )}
              </div>
              <CardDescription>
                Your work experience must relate to the job you have put on your
                application. One year of work experience equals 12 full months.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8">
              <FieldSelect<SkSinpWorkRecent5>
                label="a) Work experience in the 5 years prior to application submission date"
                value={input.workRecent5}
                options={SK_SINP_WORK_RECENT5_OPTIONS.map((o) => ({
                  value: o.value,
                  label: `${o.label} (${o.points} pts)`,
                }))}
                onChange={(v) => updateInput({ workRecent5: v })}
                hint="Maximum 10 points."
              />

              <FieldSelect<SkSinpWork6To10>
                label="b) Work experience in the 6–10 years prior to application submission date"
                value={input.work6To10}
                options={SK_SINP_WORK_6_TO_10_OPTIONS.map((o) => ({
                  value: o.value,
                  label: `${o.label} (${o.points} pts)`,
                }))}
                onChange={(v) => updateInput({ work6To10: v })}
                hint="Maximum 5 points. Count only experience from years 6 to 10 before applying."
              />
            </CardContent>
          </Card>

          {/* ─── Language Ability ───────────────────────────────────────────── */}
          <Card className="shadow-sm rounded-2xl border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                  <Languages className="h-4 w-4 shrink-0 text-accent/90" />
                  Language Ability
                </CardTitle>
                {renderSectionBadge(
                  b.languageTotal,
                  SK_SINP_SECTION_MAX.language
                )}
              </div>
              <CardDescription>
                SINP scores your lowest CLB/NCLC level across Reading, Writing,
                Listening, and Speaking.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8">
              <SaskatchewanSinpLanguageScoreFields
                slot="first"
                value={firstLangEntry}
                onChange={updateFirstLangEntry}
              />

              <div className="border-t border-border/70 pt-6">
                <SaskatchewanSinpLanguageScoreFields
                  slot="second"
                  value={secondLangEntry}
                  onChange={updateSecondLangEntry}
                  disabled={!canClaimSecondLanguage}
                />
              </div>
            </CardContent>
          </Card>

          {/* ─── Age ────────────────────────────────────────────────────────── */}
          <Card className="shadow-sm rounded-2xl border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                  <Calendar className="h-4 w-4 shrink-0 text-accent/90" />
                  Age
                </CardTitle>
                {renderSectionBadge(b.age, SK_SINP_SECTION_MAX.age)}
              </div>
            </CardHeader>
            <CardContent className="px-6 pb-6 sm:px-8 sm:pb-8">
              <FieldSelect<SkSinpAgeBracket>
                value={input.age}
                options={SK_SINP_AGE_OPTIONS.map((o) => ({
                  value: o.value,
                  label: `${o.label} (${o.points} pts)`,
                }))}
                onChange={(v) => updateInput({ age: v })}
                hint="Your age on the date you submit your SINP application or EOI."
              />
            </CardContent>
          </Card>

          {/* Factor II Divider */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2.5">
            <div>
              <h2 className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
                Factor II: Connection to Saskatchewan Labour Market &amp;
                Adaptability
              </h2>
              <p className="text-xs text-muted-foreground/80 mt-0.5">
                {isEmploymentOffer
                  ? "Employment Offer subcategory points only."
                  : "Occupations In-Demand and Saskatchewan Express Entry subcategory points only."}
              </p>
            </div>
            {renderSectionBadge(b.factor2Total, SK_SINP_FACTOR2_MAX)}
          </div>

          {/* ─── Factor II Card ─────────────────────────────────────────────── */}
          <Card className="shadow-sm rounded-2xl border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                  {isEmploymentOffer ? (
                    <Building2 className="h-4 w-4 shrink-0 text-accent/90" />
                  ) : (
                    <MapPin className="h-4 w-4 shrink-0 text-accent/90" />
                  )}
                  {isEmploymentOffer
                    ? "Saskatchewan Employment Offer"
                    : "Saskatchewan Connections"}
                </CardTitle>
                {renderSectionBadge(b.factor2Total, SK_SINP_FACTOR2_MAX)}
              </div>
              <CardDescription>
                Points are given for having a connection to the Saskatchewan
                labour market showing your ability to settle as a permanent
                resident.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 px-6 pb-6 sm:px-8 sm:pb-8">
              {isEmploymentOffer ? (
                <>
                  <YesNoRow
                    id="sk-sinp-job-offer"
                    label="High skilled employment offer from a Saskatchewan employer"
                    pointsBadge="+30 pts"
                    checked={input.hasSkEmploymentOffer}
                    onCheckedChange={(checked) =>
                      updateInput({ hasSkEmploymentOffer: checked })
                    }
                    description="Permanent, full-time, high-skilled job offer supported by an approved SINP Job Approval Letter."
                  />
                  <p className="text-xs text-muted-foreground rounded-lg border border-border/70 bg-muted/30 px-4 py-3 leading-relaxed">
                    Close family relative, past work experience in Saskatchewan,
                    and past student experience in Saskatchewan points apply
                    only to the Occupations In-Demand and Saskatchewan Express
                    Entry subcategories.
                  </p>
                </>
              ) : (
                <>
                  <YesNoRow
                    id="sk-sinp-close-relative"
                    label="Close family relative in Saskatchewan"
                    pointsBadge="+20 pts"
                    checked={input.hasCloseRelativeInSk}
                    onCheckedChange={(checked) =>
                      updateInput({ hasCloseRelativeInSk: checked })
                    }
                    tooltip={
                      <p className="text-xs leading-relaxed">
                        If your close relative previously supported another
                        relative, you must submit proof that the previously
                        supported nominee has settled successfully in
                        Saskatchewan for at least six months.
                      </p>
                    }
                    description="You or your accompanying spouse has a Canadian citizen or PR relative living in SK who is not currently supporting another relative (parent, sibling, grandparent, aunt, uncle, niece, nephew, first cousin, step-family, or in-laws of the same relationships)."
                  />
                  <YesNoRow
                    id="sk-sinp-past-work"
                    label="Past work experience in Saskatchewan"
                    pointsBadge="+5 pts"
                    checked={input.hasPastWorkInSk}
                    onCheckedChange={(checked) =>
                      updateInput({ hasPastWorkInSk: checked })
                    }
                    description="At least 12 months of work in the past five years on a valid work permit."
                  />
                  <YesNoRow
                    id="sk-sinp-past-study"
                    label="Past student experience in Saskatchewan"
                    pointsBadge="+5 pts"
                    checked={input.hasPastStudyInSk}
                    onCheckedChange={(checked) =>
                      updateInput({ hasPastStudyInSk: checked })
                    }
                    description="At least one full-time academic year at a recognized Saskatchewan post-secondary education institution on a valid study permit."
                  />
                  <p className="text-xs text-muted-foreground rounded-lg border border-border/70 bg-muted/30 px-4 py-3 leading-relaxed">
                    The 30-point Saskatchewan employment offer factor applies
                    only to the Employment Offer subcategory.
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          {/* ─── Actions ────────────────────────────────────────────────────── */}
          <div className="flex flex-wrap gap-3">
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
                "Calculate SINP Score"
              )}
            </Button>
          </div>
        </div>
      ) : null}

      {/* ─── Results Card ───────────────────────────────────────────────────── */}
      {hasCalculated && (
        <Card className="border-primary/50 rounded-2xl shadow-sm">
          <CardHeader className="px-6 pt-6 sm:px-8 sm:pt-8">
            <CardTitle className="text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
              Your Saskatchewan SINP Results (
              {getSkSubcategoryShortLabel(result.subcategory)})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8">
            {/* Eligibility Banner */}
            {result.isEligible ? (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-medium text-sm">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span>
                    Eligible ({result.totalScore} / {result.maxScore})
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="secondary" className="text-xs tabular-nums">
                    Min {SK_SINP_MIN_ELIGIBLE_SCORE} / {SK_SINP_MAX_SCORE}
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    {getSkSubcategoryShortLabel(result.subcategory)}
                  </Badge>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-destructive font-medium text-sm">
                    <AlertTriangle className="h-5 w-5 shrink-0" />
                    <span>
                      Not Eligible ({result.totalScore} / {result.maxScore})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge
                      variant={
                        result.meetsMinimumPoints ? "secondary" : "destructive"
                      }
                      className="text-xs tabular-nums"
                    >
                      Min {SK_SINP_MIN_ELIGIBLE_SCORE} / {SK_SINP_MAX_SCORE}
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      {getSkSubcategoryShortLabel(result.subcategory)}
                    </Badge>
                  </div>
                </div>
                {result.warnings.length > 0 && (
                  <ul className="list-disc pl-5 space-y-1 text-xs text-foreground/90 leading-relaxed">
                    {result.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Hero Score */}
            <div className="text-center space-y-3 pt-2">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {isSkEoiSubcategory(result.subcategory)
                  ? "SINP EOI Eligibility & Ranking Score"
                  : "SINP International Skilled Worker Score"}
              </p>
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
                  Factor I: {b.factor1Total} / {SK_SINP_FACTOR1_MAX}
                </Badge>
                <Badge variant="secondary" className="tabular-nums">
                  Factor II: {b.factor2Total} / {SK_SINP_FACTOR2_MAX}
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

            {/* Advisories */}
            {result.advisories.length > 0 && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-2">
                <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 font-medium text-sm">
                  <Info className="h-4 w-4 shrink-0" />
                  <span>Important Program Notes</span>
                </div>
                <ul className="list-disc pl-5 space-y-1 text-xs text-foreground/90 leading-relaxed">
                  {result.advisories.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Breakdown */}
            <div className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground pb-1">
                Points Breakdown
              </p>
              <BreakdownItem
                label="Factor I: Labour Market Success"
                points={b.factor1Total}
                maxPoints={SK_SINP_FACTOR1_MAX}
                bold
              />
              <BreakdownItem
                label="Education and Training"
                points={b.education}
                maxPoints={SK_SINP_SECTION_MAX.education}
              />
              <BreakdownItem
                label="Skilled Work Experience"
                points={b.workExperienceTotal}
                maxPoints={SK_SINP_SECTION_MAX.workExperience}
              />
              <BreakdownItem
                label="a) Past 5 years prior to application"
                points={b.workExperienceRecent5}
                indented
              />
              <BreakdownItem
                label="b) 6–10 years prior to application"
                points={b.workExperience6To10}
                indented
              />
              <BreakdownItem
                label="Language Ability"
                points={b.languageTotal}
                maxPoints={SK_SINP_SECTION_MAX.language}
              />
              <BreakdownItem
                label={`a) First language (${skLanguageBandLabel(result.derivedFirstLanguageBand)})`}
                points={b.languageFirst}
                indented
              />
              <BreakdownItem
                label={
                  result.derivedSecondLanguageBand
                    ? `b) Second language (${skLanguageBandLabel(result.derivedSecondLanguageBand)})`
                    : "b) Second language (Not applicable)"
                }
                points={b.languageSecond}
                indented
              />
              <BreakdownItem
                label="Age"
                points={b.age}
                maxPoints={SK_SINP_SECTION_MAX.age}
              />

              <div className="pt-3" />
              <BreakdownItem
                label="Factor II: Connection to Saskatchewan Labour Market & Adaptability"
                points={b.factor2Total}
                maxPoints={SK_SINP_FACTOR2_MAX}
                bold
              />
              {result.subcategory === "employment_offer" ? (
                <BreakdownItem
                  label="High skilled employment offer from a Saskatchewan employer"
                  points={b.employmentOffer}
                  maxPoints={SK_SINP_SECTION_MAX.employmentOffer}
                />
              ) : (
                <>
                  <BreakdownItem
                    label="Close family relative in Saskatchewan"
                    points={b.closeRelative}
                    maxPoints={SK_SINP_SECTION_MAX.closeRelative}
                  />
                  <BreakdownItem
                    label="Past work experience in Saskatchewan"
                    points={b.pastWorkSk}
                    maxPoints={SK_SINP_SECTION_MAX.pastWorkSk}
                  />
                  <BreakdownItem
                    label="Past student experience in Saskatchewan"
                    points={b.pastStudySk}
                    maxPoints={SK_SINP_SECTION_MAX.pastStudySk}
                  />
                </>
              )}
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
          <CardHeader className="px-6 py-5 sm:px-8">
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 text-left"
              >
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <FileText className="h-4 w-4 shrink-0 text-accent/90" />
                    Official SINP International Skilled Worker Points Grid (110)
                  </CardTitle>
                  <CardDescription>
                    Full Factor I (max 80) and Factor II (max 30) assessment
                    grid. Minimum 60 / 110 required.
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
            <CardContent className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8 pt-0">
              <div className="space-y-2">
                <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Factor I: Labour Market Success (Maximum 80 Points)
                </h3>
                <div className="rounded-lg border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="min-w-[200px]">Factor</TableHead>
                        <TableHead className="w-[70px] text-right">
                          Max
                        </TableHead>
                        <TableHead>Points Breakdown</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {FACTOR1_REFERENCE_ROWS.map((row) => (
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
                      <TableRow>
                        <TableCell className="text-xs font-semibold">
                          Maximum Points for Factor I
                        </TableCell>
                        <TableCell className="text-xs text-right tabular-nums font-medium">
                          80
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          Sum of Education, Work Experience, Language, and Age.
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                  <Users className="h-4 w-4 text-accent/90" />
                  Factor II: Connection to Saskatchewan Labour Market &amp;
                  Adaptability (Maximum 30 Points)
                </h3>
                <div className="rounded-lg border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="min-w-[160px]">
                          Subcategory
                        </TableHead>
                        <TableHead className="min-w-[180px]">Factor</TableHead>
                        <TableHead className="w-[70px] text-right">
                          Max
                        </TableHead>
                        <TableHead>Details</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {FACTOR2_REFERENCE_ROWS.map((row) => (
                        <TableRow key={row.factor}>
                          <TableCell className="align-top text-xs text-muted-foreground">
                            {row.subcategory}
                          </TableCell>
                          <TableCell className="align-top text-xs font-medium">
                            {row.factor}
                          </TableCell>
                          <TableCell className="align-top text-xs text-right tabular-nums font-medium">
                            {row.max}
                          </TableCell>
                          <TableCell className="align-top text-xs text-muted-foreground">
                            {row.details}
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow>
                        <TableCell
                          colSpan={2}
                          className="text-xs font-semibold"
                        >
                          Maximum Points Total (Factor I + Factor II)
                        </TableCell>
                        <TableCell className="text-xs text-right tabular-nums font-medium">
                          110
                        </TableCell>
                        <TableCell className="text-xs font-medium text-foreground">
                          Minimum 60 / 110 required to be eligible.
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div className="rounded-lg border border-border/70 bg-muted/30 p-4 space-y-1.5 text-xs text-muted-foreground">
                <p>
                  Official SINP Assessment Grid:{" "}
                  <a
                    href={SK_SINP_OFFICIAL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
                  >
                    saskatchewan.ca (SINP International Skilled Worker)
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                </p>
                <p>
                  IRCC Language Test Equivalency Charts:{" "}
                  <a
                    href={IRCC_LANGUAGE_EQUIVALENCY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
                  >
                    canada.ca (Test Equivalency Charts)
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

export default function SaskatchewanSinpCalculatorPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto py-12 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <SaskatchewanSinpCalculatorContent />
    </Suspense>
  );
}
