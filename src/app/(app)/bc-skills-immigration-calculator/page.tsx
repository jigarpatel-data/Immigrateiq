"use client";

import { useState, useEffect, useMemo, type ReactNode } from "react";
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
import { Input } from "@/components/ui/input";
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
  BC_APPENDIX_A_GENERAL_CRITERIA,
  BC_APPENDIX_A_GROUPS,
  BC_EDUCATION_OPTIONS,
  BC_ELIGIBLE_PROFESSIONAL_DESIGNATIONS,
  BC_SI_MAX_ECONOMIC,
  BC_SI_MAX_HUMAN_CAPITAL,
  BC_SI_MAX_SCORE,
  BC_SI_SECTION_MAX,
  BC_WORK_EXPERIENCE_OPTIONS,
  bcLanguageBandLabel,
  calculateBcSkillsImmigration,
  canClaimBilingualBonus,
  canClaimCanadaOneYearBonus,
  computeBcEffectiveHourlyWage,
  findBcProfessionalDesignationByNoc,
  isPostSecondaryEducation,
  lookupBcAppendixANoc,
  resolveBcLanguageBand,
  type BcEducationLevel,
  type BcEducationLocation,
  type BcEmploymentArea,
  type BcSkillsImmigrationInput,
  type BcSkillsImmigrationOutput,
  type BcWageInputMode,
  type BcWorkExperienceLevel,
} from "@/lib/bc-skills-immigration";
import {
  getBcSkillsImmigrationScoreOnce,
  saveBcSkillsImmigrationScore,
} from "@/lib/bc-skills-immigration-storage";
import {
  setDashboardCardVisible,
  subscribeDashboardPreferences,
} from "@/lib/dashboard-preferences";
import {
  BcLanguageScoreFields,
  applyBcTestScoresToClbAbilities,
  type BcLanguageEntryValue,
} from "@/components/bc-language-score-fields";
import { CalculatorEstimateDisclaimer } from "@/components/calculator-estimate-disclaimer";
import { useAuth } from "@/hooks/use-auth";
import { usePrimaryOccupation } from "@/hooks/use-primary-occupation";
import { useToast } from "@/hooks/use-toast";
import {
  Briefcase,
  ChevronDown,
  DollarSign,
  FileText,
  GraduationCap,
  HelpCircle,
  Info,
  Languages,
  LayoutDashboard,
  Loader2,
  MapPin,
  RotateCcw,
  Save,
  Search,
} from "lucide-react";

const defaultInput: BcSkillsImmigrationInput = {
  workExperience: "",
  hasOneYearCanadaExperience: false,
  currentlyWorkingFullTimeInBc: false,

  educationLevel: "",
  educationLocation: "",
  hasEligibleProfessionalDesignation: false,

  hasNoLanguageTest: false,
  clbReading: "",
  clbWriting: "",
  clbListening: "",
  clbSpeaking: "",
  languageBand: "",
  hasBothEnglishAndFrenchClb4: false,

  wageMode: "hourly",
  hourlyWage: "",
  annualWage: "",
  hoursPerWeek: 40,
  isElementaryOrSecondaryTeacher: false,

  areaOfEmployment: "",
  regionalBonus: "none",
};

const defaultLangEntry: BcLanguageEntryValue = {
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

const emptyBreakdown = {
  workExperienceBase: 0,
  workExperienceCanadaBonus: 0,
  workExperienceCurrentBcBonus: 0,
  workExperienceTotal: 0,
  educationBase: 0,
  educationLocationBonus: 0,
  educationDesignationBonus: 0,
  educationTotal: 0,
  languageBase: 0,
  languageBilingualBonus: 0,
  languageTotal: 0,
  hourlyWageTotal: 0,
  areaBase: 0,
  areaRegionalBonus: 0,
  areaTotal: 0,
};

const initialResult: BcSkillsImmigrationOutput = {
  totalScore: 0,
  maxScore: BC_SI_MAX_SCORE,
  humanCapitalTotal: 0,
  economicTotal: 0,
  effectiveHourlyWage: null,
  derivedClbBand: null,
  lowestClb: null,
  breakdown: emptyBreakdown,
};

function BreakdownItem({
  label,
  points,
  maxPoints,
  indented = false,
}: {
  label: string;
  points: number;
  maxPoints?: number;
  indented?: boolean;
}) {
  return (
    <div
      className={`flex justify-between items-center py-2 border-b border-border/70 last:border-0 ${
        indented ? "pl-4" : ""
      }`}
    >
      <span
        className={`text-sm ${
          indented ? "font-normal text-muted-foreground" : "font-normal text-foreground/90"
        }`}
      >
        {label}
      </span>
      <span
        className={`tabular-nums text-sm ${
          indented ? "font-normal text-muted-foreground" : "font-medium text-foreground"
        }`}
      >
        {maxPoints != null ? `${points} / ${maxPoints}` : `+${points}`}
      </span>
    </div>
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
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: T | "") => void;
  hint?: ReactNode;
  tooltip?: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <Label className="text-sm font-normal text-foreground/90 leading-snug">
          {label}
        </Label>
        {tooltip ? (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="inline-flex text-muted-foreground hover:text-foreground"
                  aria-label={`${label} info`}
                >
                  <HelpCircle className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-sm text-left">
                {tooltip}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : null}
      </div>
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
  disabled = false,
  tooltip,
  onCheckedChange,
}: {
  id: string;
  label: string;
  description: ReactNode;
  pointsBadge: string;
  checked: boolean;
  disabled?: boolean;
  tooltip?: ReactNode;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-border/70 p-4 transition-colors ${
        disabled ? "opacity-60 bg-muted/20" : "bg-card/50"
      }`}
    >
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Label id={id} className="text-sm font-normal text-foreground leading-snug">
            {label}
          </Label>
          <Badge variant="secondary" className="text-xs font-normal tabular-nums">
            {pointsBadge}
          </Badge>
          {tooltip ? (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex text-muted-foreground hover:text-foreground"
                    aria-label={`${label} info`}
                  >
                    <HelpCircle className="h-4 w-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-sm text-left">
                  {tooltip}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
      </div>
      <div
        role="group"
        aria-labelledby={id}
        className="flex items-center gap-2 shrink-0"
      >
        <Button
          type="button"
          size="sm"
          variant={checked ? "accentSoft" : "outline"}
          disabled={disabled}
          aria-pressed={checked}
          onClick={() => onCheckedChange(true)}
          className="min-w-[4.5rem]"
        >
          Yes
        </Button>
        <Button
          type="button"
          size="sm"
          variant={!checked ? "accentSoft" : "outline"}
          disabled={disabled}
          aria-pressed={!checked}
          onClick={() => onCheckedChange(false)}
          className="min-w-[4.5rem]"
        >
          No
        </Button>
      </div>
    </div>
  );
}

const EDUCATION_LOCATION_CHOICES: { value: BcEducationLocation; label: string }[] = [
  { value: "bc", label: "In B.C. (+8)" },
  { value: "canada_outside_bc", label: "In Canada (outside B.C.) (+6)" },
  { value: "outside_canada", label: "Outside Canada (0)" },
];

const WAGE_MODE_CHOICES: { value: BcWageInputMode; label: string }[] = [
  { value: "hourly", label: "Hourly wage (CAD/hr)" },
  { value: "annual", label: "Annual salary (CAD/yr)" },
];

const AREA_CHOICES: {
  value: BcEmploymentArea;
  title: string;
  points: string;
  subtitle: string;
}[] = [
  {
    value: "area_1",
    title: "Area 1",
    points: "0 pts",
    subtitle: "Metro Vancouver (MVRD)",
  },
  {
    value: "area_2",
    title: "Area 2",
    points: "+5 pts",
    subtitle: "Squamish, Abbotsford, Agassiz, Mission, Chilliwack",
  },
  {
    value: "area_3",
    title: "Area 3",
    points: "+15 pts",
    subtitle: "All other areas of B.C.",
  },
];

const EDUCATION_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">Education eligibility notes:</p>
    <p>
      Must be a completed credential over 6 months in duration. Partial completion is not
      recognized, and Canadian distance education programs are excluded.
    </p>
    <p>
      <strong>*Post-graduate certificates/diplomas</strong> require a bachelor&apos;s degree
      as the minimum admission requirement (normally 2+ terms).
    </p>
  </div>
);

const WORK_EXPERIENCE_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">What counts as directly related experience:</p>
    <p>
      Paid work in the same NOC as your B.C. job offer, or in a related occupation at an
      equal or higher TEER (for TEER 0 offers, related TEER 1 work may also count).
    </p>
    <p>
      Must be within the last 10 years. Full-time is 30+ hrs/week; part-time is credited at
      50%. Extended leaves are excluded, while reasonable vacations count. Eligible paid
      co-op and doctoral work may also qualify.
    </p>
  </div>
);

const WAGE_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">How hourly wage points are scored:</p>
    <p>Under $16.00/hr = 0 pts, $16.00/hr = 1 pt, up to $70.00+/hr = 55 pts.</p>
    <p>
      Only regular hourly base pay counts — bonuses, commissions, tips, overtime, housing
      allowances, and room &amp; board are excluded.
    </p>
  </div>
);

const AREA_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">How area of employment is determined:</p>
    <p>
      Scored based on your main work location in B.C. — where you regularly and physically
      report to work and can reasonably perform your job duties.
    </p>
    <p>
      If you work from home, your area of employment is determined by your residential
      address.
    </p>
  </div>
);

const REGIONAL_BONUS_TOOLTIP = (
  <div className="space-y-2 text-xs">
    <p className="font-medium">Area 2 or Area 3 job offers only (max +10 pts):</p>
    <p>
      <strong>Regional Experience:</strong> At least 1 year of full-time (or FTE) paid
      employment in Area 2 or 3 (outside MVRD) within 5 years prior to registering.
    </p>
    <p>
      <strong>Regional Alumni:</strong> Graduated from a <strong>public</strong> B.C.
      post-secondary institution outside MVRD (attended while residing outside MVRD) within
      3 years prior to registering. Must be at least 8 months (2 semesters) of FT coursework
      excluding co-op, practicums, and internships. No private schools, language training, or
      distance education.
    </p>
  </div>
);

function parseNumberOrEmpty(raw: string): number | "" {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : "";
}

export default function BcSkillsImmigrationCalculatorPage() {
  const [input, setInput] = useState<BcSkillsImmigrationInput>(defaultInput);
  const [langEntry, setLangEntry] = useState<BcLanguageEntryValue>(defaultLangEntry);
  const [result, setResult] = useState<BcSkillsImmigrationOutput>(initialResult);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [showOnDashboard, setShowOnDashboard] = useState(true);
  const [designationsOpen, setDesignationsOpen] = useState(false);
  const [appendixOpen, setAppendixOpen] = useState(false);
  const [appendixQuery, setAppendixQuery] = useState("");

  const { user } = useAuth();
  const { primaryOccupation } = usePrimaryOccupation();
  const { toast } = useToast();

  useEffect(() => {
    if (!user) return;
    return subscribeDashboardPreferences(user.uid, (prefs) => {
      setShowOnDashboard(prefs.showBcSkillsImmigration);
    });
  }, [user]);

  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;

    let cancelled = false;
    void getBcSkillsImmigrationScoreOnce(uid).then((doc) => {
      if (cancelled || !doc) return;
      const loaded: BcSkillsImmigrationInput = {
        ...defaultInput,
        ...doc.input,
      };
      setInput(loaded);
      if (loaded.hasNoLanguageTest) {
        setLangEntry({ ...defaultLangEntry, mode: "no_test" });
      } else if (
        typeof loaded.clbReading === "number" &&
        typeof loaded.clbWriting === "number" &&
        typeof loaded.clbListening === "number" &&
        typeof loaded.clbSpeaking === "number"
      ) {
        setLangEntry({
          ...defaultLangEntry,
          mode: "clb",
          clbReading: loaded.clbReading,
          clbWriting: loaded.clbWriting,
          clbListening: loaded.clbListening,
          clbSpeaking: loaded.clbSpeaking,
        });
      }
      setResult({
        ...initialResult,
        ...doc.result,
        breakdown: { ...emptyBreakdown, ...doc.result.breakdown },
      });
      setSaved(true);
      setHasCalculated(true);
    });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const primaryNocAppendix = primaryOccupation
    ? lookupBcAppendixANoc(primaryOccupation.nocCode)
    : null;
  const primaryNocDesignation = primaryOccupation
    ? findBcProfessionalDesignationByNoc(primaryOccupation.nocCode)
    : null;
  const isPrimaryTeacher =
    primaryOccupation?.nocCode === "41220" || primaryOccupation?.nocCode === "41221";

  const canClaimCanadaExp = canClaimCanadaOneYearBonus(input.workExperience);
  const showEducationLocation = isPostSecondaryEducation(input.educationLevel);
  const resolvedLang = resolveBcLanguageBand(input);
  const canClaimBilingual = canClaimBilingualBonus(resolvedLang.band);
  const isArea2Or3 =
    input.areaOfEmployment === "area_2" || input.areaOfEmployment === "area_3";

  const liveHourlyWage = useMemo(
    () =>
      computeBcEffectiveHourlyWage({
        wageMode: input.wageMode,
        hourlyWage: input.hourlyWage,
        annualWage: input.annualWage,
        hoursPerWeek: input.hoursPerWeek,
        isElementaryOrSecondaryTeacher: input.isElementaryOrSecondaryTeacher,
      }),
    [
      input.wageMode,
      input.hourlyWage,
      input.annualWage,
      input.hoursPerWeek,
      input.isElementaryOrSecondaryTeacher,
    ]
  );

  const hoursOutOfRange =
    input.wageMode === "annual" &&
    !input.isElementaryOrSecondaryTeacher &&
    input.hoursPerWeek !== "" &&
    (input.hoursPerWeek < 30 || input.hoursPerWeek > 40);

  const filteredAppendixGroups = useMemo(() => {
    const q = appendixQuery.trim().toLowerCase();
    if (!q) return BC_APPENDIX_A_GROUPS;
    return BC_APPENDIX_A_GROUPS.map((group) => ({
      ...group,
      occupations: group.occupations.filter(
        (occ) =>
          occ.noc.toLowerCase().includes(q) ||
          occ.title.toLowerCase().includes(q) ||
          group.title.toLowerCase().includes(q)
      ),
    })).filter((group) => group.occupations.length > 0);
  }, [appendixQuery]);

  const updateInput = (partial: Partial<BcSkillsImmigrationInput>) => {
    setInput((prev) => {
      const next: BcSkillsImmigrationInput = { ...prev, ...partial };
      if (!canClaimCanadaOneYearBonus(next.workExperience)) {
        next.hasOneYearCanadaExperience = false;
      }
      if (!isPostSecondaryEducation(next.educationLevel)) {
        next.educationLocation = "";
      }
      if (next.areaOfEmployment === "area_1" || next.areaOfEmployment === "") {
        next.regionalBonus = "none";
      }
      if (next.isElementaryOrSecondaryTeacher) {
        next.hoursPerWeek = 30;
      }
      return next;
    });
    setResult(initialResult);
    setSaved(false);
    setHasCalculated(false);
  };

  const updateLangEntry = (partial: Partial<BcLanguageEntryValue>) => {
    setLangEntry((prev) => {
      const next: BcLanguageEntryValue = { ...prev, ...partial };
      const converted =
        next.mode === "test_scores" ? applyBcTestScoresToClbAbilities(next) : null;
      if (converted) Object.assign(next, converted);

      const langPatch: Partial<BcSkillsImmigrationInput> =
        next.mode === "no_test"
          ? {
              hasNoLanguageTest: true,
              clbReading: "",
              clbWriting: "",
              clbListening: "",
              clbSpeaking: "",
              languageBand: "below_4_or_none",
              hasBothEnglishAndFrenchClb4: false,
            }
          : next.mode === "clb"
            ? {
                hasNoLanguageTest: false,
                clbReading: next.clbReading,
                clbWriting: next.clbWriting,
                clbListening: next.clbListening,
                clbSpeaking: next.clbSpeaking,
                languageBand: "",
              }
            : converted
              ? {
                  hasNoLanguageTest: false,
                  clbReading: converted.clbReading ?? "",
                  clbWriting: converted.clbWriting ?? "",
                  clbListening: converted.clbListening ?? "",
                  clbSpeaking: converted.clbSpeaking ?? "",
                  languageBand: "",
                }
              : {
                  hasNoLanguageTest: false,
                  clbReading: "",
                  clbWriting: "",
                  clbListening: "",
                  clbSpeaking: "",
                  languageBand: "",
                };

      setInput((inp) => {
        const merged = { ...inp, ...langPatch };
        const band = resolveBcLanguageBand(merged).band;
        if (!canClaimBilingualBonus(band)) {
          merged.hasBothEnglishAndFrenchClb4 = false;
        }
        return merged;
      });
      setResult(initialResult);
      setSaved(false);
      setHasCalculated(false);
      return next;
    });
  };

  const handleCalculate = () => {
    if (langEntry.mode === "clb" || langEntry.mode === "test_scores") {
      const resolved = resolveBcLanguageBand(input);
      if (!resolved.band) {
        toast({
          variant: "destructive",
          title: "Language scores incomplete",
          description:
            "Enter CLB levels for all four modules, complete your test scores, or select 'No valid language test submitted'.",
        });
        return;
      }
    }

    if (input.wageMode === "hourly" && input.hourlyWage === "") {
      toast({
        variant: "destructive",
        title: "Hourly wage required",
        description: "Enter your offered hourly wage in CAD, or switch to annual salary.",
      });
      return;
    }

    if (input.wageMode === "annual") {
      if (input.annualWage === "" || input.annualWage <= 0) {
        toast({
          variant: "destructive",
          title: "Annual salary required",
          description: "Enter your gross annual salary in CAD.",
        });
        return;
      }
      if (
        !input.isElementaryOrSecondaryTeacher &&
        (input.hoursPerWeek === "" || input.hoursPerWeek < 30 || input.hoursPerWeek > 40)
      ) {
        toast({
          variant: "destructive",
          title: "Invalid weekly hours",
          description:
            "The BC PNP accepts annual-to-hourly calculations between 30 and 40 regular hours per week.",
        });
        return;
      }
    }

    const scoredInput: BcSkillsImmigrationInput = {
      ...input,
      languageBand: resolveBcLanguageBand(input).band,
    };

    setLoading(true);
    setResult(initialResult);
    setSaved(false);
    requestAnimationFrame(() => {
      try {
        const output = calculateBcSkillsImmigration(scoredInput);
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
    setLangEntry(defaultLangEntry);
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
        description: "Sign in to save your BC Skills Immigration score to your profile.",
      });
      return;
    }
    setSaving(true);
    const { error } = await saveBcSkillsImmigrationScore(user.uid, input, result);
    setSaving(false);
    if (error) {
      toast({ variant: "destructive", title: "Failed to save", description: error });
    } else {
      setSaved(true);
      void setDashboardCardVisible(user.uid, "showBcSkillsImmigration", true);
      toast({
        title: "Saved to profile",
        description: "Your BC Skills Immigration score has been saved to your profile.",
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
      <div className="space-y-4">
        <div className="space-y-2">
          <p className="max-w-3xl text-sm text-muted-foreground leading-relaxed">
            Estimate your BC PNP Skills Immigration registration score (max{" "}
            <span className="font-medium text-foreground">200 points</span>). Scoring factors are
            separate from stream eligibility.
          </p>
          <CalculatorEstimateDisclaimer />
        </div>

        <div className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-xs sm:text-sm flex items-start gap-3">
          <Info className="h-4 w-4 text-accent shrink-0 mt-0.5" aria-hidden />
          <p className="text-foreground/90 leading-relaxed">
            <span className="font-medium text-foreground">Job offer required:</span> BC PNP Skills
            Immigration registration is for candidates with a valid, full-time B.C. job offer
            from an eligible employer (indeterminate, or 1+ year limited-term for Appendix A
            occupations). Health Authority stream applicants — including physicians, nurse
            practitioners, and midwives with health authority support — apply directly
            without registration.
          </p>
        </div>
      </div>

      {primaryOccupation && (
        <div className="rounded-xl border border-border/70 bg-muted/30 px-4 py-3 text-sm space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-muted-foreground">
              Primary occupation:{" "}
              <span className="font-medium text-foreground">
                NOC {primaryOccupation.nocCode} — {primaryOccupation.jobTitle}
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {primaryNocAppendix && (
                <Badge variant="secondary" className="text-xs">
                  Appendix A: Limited-term eligible
                </Badge>
              )}
              {primaryNocDesignation && (
                <Badge variant="secondary" className="text-xs">
                  Eligible B.C. Designation (+5)
                </Badge>
              )}
              {isPrimaryTeacher && (
                <Badge variant="outline" className="text-xs">
                  Teacher wage rule (÷ 30 hrs)
                </Badge>
              )}
            </div>
          </div>
          {(primaryNocAppendix || primaryNocDesignation || isPrimaryTeacher) && (
            <p className="text-xs text-muted-foreground">
              {primaryNocAppendix
                ? `Matches Appendix A (${primaryNocAppendix.group.title}). `
                : ""}
              {primaryNocDesignation
                ? `May qualify for +5 pts under ${primaryNocDesignation.occupation} if certified/registered in B.C. `
                : ""}
              {isPrimaryTeacher
                ? "Annual salary for K–12 teachers uses annual ÷ 52 ÷ 30 hours."
                : ""}
            </p>
          )}
        </div>
      )}

      {/* ─── Human Capital Factors ───────────────────────────────────────────── */}
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
          <h2 className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">Human Capital Factors</h2>
          <Badge variant="outline" className="text-xs font-normal tabular-nums">
            {hasCalculated
              ? `${result.humanCapitalTotal} / ${BC_SI_MAX_HUMAN_CAPITAL} pts`
              : `Max ${BC_SI_MAX_HUMAN_CAPITAL} pts`}
          </Badge>
        </div>

        {/* 8.1 Directly Related Work Experience */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <Briefcase className="h-4 w-4 shrink-0 text-accent/90" />
                Directly Related Work Experience
              </CardTitle>
              {renderSectionBadge(b.workExperienceTotal, BC_SI_SECTION_MAX.workExperience)}
            </div>
          </CardHeader>
          <CardContent className="space-y-5 px-6 pb-6 sm:px-8 sm:pb-8">
            <FieldSelect<BcWorkExperienceLevel>
              label="How many years of experience do you have in the same job offer occupation (NOC)?"
              value={input.workExperience}
              options={BC_WORK_EXPERIENCE_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ workExperience: v })}
              tooltip={WORK_EXPERIENCE_TOOLTIP}
              hint="Paid work in the last 10 years (part-time counts at 50%). Related equal/higher TEER may also count."
            />

            <div className="space-y-3">
              <YesNoRow
                id="bc-canada-exp"
                label="Do you have at least 1 year of this experience in Canada?"
                pointsBadge="+10 pts"
                checked={input.hasOneYearCanadaExperience}
                disabled={!canClaimCanadaExp}
                onCheckedChange={(checked) =>
                  updateInput({ hasOneYearCanadaExperience: checked })
                }
                description={
                  canClaimCanadaExp
                    ? "Paid, legally authorized work in Canada (12+ months full-time or 24+ months part-time)."
                    : "Select at least 1 year of total experience above to unlock."
                }
              />

              <YesNoRow
                id="bc-current-bc"
                label="Are you currently working full-time in B.C. in this job?"
                pointsBadge="+10 pts"
                checked={input.currentlyWorkingFullTimeInBc}
                onCheckedChange={(checked) =>
                  updateInput({ currentlyWorkingFullTimeInBc: checked })
                }
                description="30+ paid hrs/week in the same occupation (NOC) for the B.C. employer offering the job."
              />
            </div>
          </CardContent>
        </Card>

        {/* 8.2 Highest Level of Education */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <GraduationCap className="h-4 w-4 shrink-0 text-accent/90" />
                Highest Level of Education
              </CardTitle>
              {renderSectionBadge(b.educationTotal, BC_SI_SECTION_MAX.education)}
            </div>
          </CardHeader>
          <CardContent className="space-y-5 px-6 pb-6 sm:px-8 sm:pb-8">
            <FieldSelect<BcEducationLevel>
              label="What is your highest completed level of education?"
              value={input.educationLevel}
              options={BC_EDUCATION_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ educationLevel: v })}
              tooltip={EDUCATION_TOOLTIP}
              hint="Must be completed and over 6 months (excludes Canadian online/distance programs)."
            />

            {showEducationLocation && (
              <div className="space-y-2">
                <Label
                  id="bc-education-location"
                  className="text-sm font-normal text-foreground/90 block leading-snug"
                >
                  Where did you complete this highest degree/diploma?
                </Label>
                <div
                  role="group"
                  aria-labelledby="bc-education-location"
                  className="grid grid-cols-1 sm:grid-cols-3 gap-2"
                >
                  {EDUCATION_LOCATION_CHOICES.map((opt) => {
                    const selected = input.educationLocation === opt.value;
                    return (
                      <Button
                        key={opt.value}
                        type="button"
                        variant={selected ? "accentSoft" : "outline"}
                        aria-pressed={selected}
                        onClick={() => updateInput({ educationLocation: opt.value })}
                        className={`h-10 text-sm whitespace-normal leading-tight ${
                          selected ? "font-medium" : "font-normal"
                        }`}
                      >
                        {opt.label}
                      </Button>
                    );
                  })}
                </div>
                <p className="text-sm text-muted-foreground">
                  Only your highest credential counts (excludes ESL and online/distance
                  programs).
                </p>
              </div>
            )}

            <YesNoRow
              id="bc-prof-designation"
              label="Do you have an eligible B.C. trade or professional license?"
              pointsBadge="+5 pts"
              checked={input.hasEligibleProfessionalDesignation}
              onCheckedChange={(checked) =>
                updateInput({ hasEligibleProfessionalDesignation: checked })
              }
              description="For eligible trades or listed B.C. regulated jobs (see list below)."
            />

            <Collapsible open={designationsOpen} onOpenChange={setDesignationsOpen}>
              <CollapsibleTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-auto px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground gap-1.5"
                >
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      designationsOpen ? "rotate-180" : ""
                    }`}
                  />
                  View eligible B.C. professional designations
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="pt-3">
                <div className="rounded-lg border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="min-w-[180px]">Occupation</TableHead>
                        <TableHead>Eligible Professional Designation in B.C.</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {BC_ELIGIBLE_PROFESSIONAL_DESIGNATIONS.map((row) => (
                        <TableRow key={row.occupation}>
                          <TableCell className="align-top text-xs font-medium">
                            {row.occupation}
                            {row.nocCode ? (
                              <span className="block font-mono text-muted-foreground mt-0.5">
                                NOC {row.nocCode}
                              </span>
                            ) : null}
                          </TableCell>
                          <TableCell className="align-top text-xs text-muted-foreground">
                            <p className="text-foreground/90">{row.designation}</p>
                            {row.note ? (
                              <p className="mt-1 text-muted-foreground">{row.note}</p>
                            ) : null}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CollapsibleContent>
            </Collapsible>
          </CardContent>
        </Card>

        {/* 8.3 Language Proficiency */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <Languages className="h-4 w-4 shrink-0 text-accent/90" />
                Language Proficiency in English or French
              </CardTitle>
              {renderSectionBadge(b.languageTotal, BC_SI_SECTION_MAX.language)}
            </div>
          </CardHeader>
          <CardContent className="space-y-5 px-6 pb-6 sm:px-8 sm:pb-8">
            <BcLanguageScoreFields value={langEntry} onChange={updateLangEntry} />

            <YesNoRow
              id="bc-bilingual"
              label="Do you have valid test results in both English and French?"
              pointsBadge="+10 pts"
              checked={input.hasBothEnglishAndFrenchClb4}
              disabled={!canClaimBilingual}
              onCheckedChange={(checked) =>
                updateInput({ hasBothEnglishAndFrenchClb4: checked })
              }
              description={
                canClaimBilingual
                  ? "CLB 4 or higher in all four skills on both tests (taken within the last 2 years)."
                  : "Requires a valid language test at CLB 4+ in all four skills above."
              }
            />
          </CardContent>
        </Card>
      </div>

      {/* ─── Economic Factors ────────────────────────────────────────────────── */}
      <div className="space-y-6">
        <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
          <h2 className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">Economic Factors</h2>
          <Badge variant="outline" className="text-xs font-normal tabular-nums">
            {hasCalculated
              ? `${result.economicTotal} / ${BC_SI_MAX_ECONOMIC} pts`
              : `Max ${BC_SI_MAX_ECONOMIC} pts`}
          </Badge>
        </div>

        {/* 8.4 Hourly Wage of the B.C. Job Offer */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <DollarSign className="h-4 w-4 shrink-0 text-accent/90" />
                Hourly Wage of the B.C. Job Offer
              </CardTitle>
              {renderSectionBadge(b.hourlyWageTotal, BC_SI_SECTION_MAX.hourlyWage)}
            </div>
          </CardHeader>
          <CardContent className="space-y-5 px-6 pb-6 sm:px-8 sm:pb-8">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Label
                  id="bc-wage-mode"
                  className="text-sm font-normal text-foreground/90 leading-snug"
                >
                  How is your job offer pay listed?
                </Label>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex text-muted-foreground hover:text-foreground"
                        aria-label="Hourly wage scoring info"
                      >
                        <HelpCircle className="h-4 w-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-sm text-left">
                      {WAGE_TOOLTIP}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <div
                role="group"
                aria-labelledby="bc-wage-mode"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2"
              >
                {WAGE_MODE_CHOICES.map((opt) => {
                  const selected = input.wageMode === opt.value;
                  return (
                    <Button
                      key={opt.value}
                      type="button"
                      variant={selected ? "accentSoft" : "outline"}
                      aria-pressed={selected}
                      onClick={() => updateInput({ wageMode: opt.value })}
                      className={`h-10 text-sm whitespace-normal leading-tight ${
                          selected ? "font-medium" : "font-normal"
                        }`}
                    >
                      {opt.label}
                    </Button>
                  );
                })}
              </div>
            </div>

            {input.wageMode === "hourly" ? (
              <div className="space-y-2">
                <Label htmlFor="bc-hourly-wage" className="text-xs font-medium text-muted-foreground">
                  Offered hourly wage (CAD)
                </Label>
                <Input
                  id="bc-hourly-wage"
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  placeholder="e.g. 42.50"
                  className="h-10 text-sm"
                  value={input.hourlyWage === "" ? "" : String(input.hourlyWage)}
                  onChange={(e) =>
                    updateInput({ hourlyWage: parseNumberOrEmpty(e.target.value) })
                  }
                />
              </div>
            ) : (
              <div className="space-y-4">
                <YesNoRow
                  id="bc-teacher-wage"
                  label="Is your job offer for a full-time K–12 school teacher in B.C.?"
                  pointsBadge="Special rule"
                  checked={input.isElementaryOrSecondaryTeacher}
                  onCheckedChange={(checked) =>
                    updateInput({
                      isElementaryOrSecondaryTeacher: checked,
                      hoursPerWeek: checked ? 30 : input.hoursPerWeek || 40,
                    })
                  }
                  description="BC PNP calculates teachers' hourly rate as annual salary ÷ 52 ÷ 30 hours."
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="bc-annual-wage" className="text-xs font-medium text-muted-foreground">
                      Annual gross salary (CAD)
                    </Label>
                    <Input
                      id="bc-annual-wage"
                      type="number"
                      min={0}
                      step="100"
                      inputMode="decimal"
                      placeholder="e.g. 85000"
                      className="h-10 text-sm"
                      value={input.annualWage === "" ? "" : String(input.annualWage)}
                      onChange={(e) =>
                        updateInput({ annualWage: parseNumberOrEmpty(e.target.value) })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="bc-hours-week" className="text-xs font-medium text-muted-foreground">
                      Regular hours per week (30–40)
                    </Label>
                    <Input
                      id="bc-hours-week"
                      type="number"
                      min={30}
                      max={40}
                      step="0.5"
                      disabled={input.isElementaryOrSecondaryTeacher}
                      className="h-10 text-sm"
                      value={
                        input.isElementaryOrSecondaryTeacher
                          ? "30"
                          : input.hoursPerWeek === ""
                            ? ""
                            : String(input.hoursPerWeek)
                      }
                      onChange={(e) =>
                        updateInput({ hoursPerWeek: parseNumberOrEmpty(e.target.value) })
                      }
                    />
                    {hoursOutOfRange && (
                      <p className="text-xs text-destructive">
                        BC PNP only accepts calculations between 30 and 40 hours per week.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {liveHourlyWage != null && (
              <div className="rounded-lg border bg-muted/40 px-4 py-2.5 text-sm flex flex-wrap items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {input.wageMode === "annual"
                    ? "Calculated hourly wage:"
                    : "Entered hourly wage:"}
                </span>
                <span className="font-medium tabular-nums text-foreground">
                  ${liveHourlyWage.toFixed(2)} CAD/hr
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 8.5 Area of Employment Within B.C. */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <MapPin className="h-4 w-4 shrink-0 text-accent/90" />
                Area of Employment Within B.C.
              </CardTitle>
              {renderSectionBadge(b.areaTotal, BC_SI_SECTION_MAX.areaOfEmployment)}
            </div>
          </CardHeader>
          <CardContent className="space-y-5 px-6 pb-6 sm:px-8 sm:pb-8">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Label
                  id="bc-area-of-employment"
                  className="text-sm font-normal text-foreground/90 leading-snug"
                >
                  Where in B.C. will you work?
                </Label>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex text-muted-foreground hover:text-foreground"
                        aria-label="Area of employment info"
                      >
                        <HelpCircle className="h-4 w-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-sm text-left">
                      {AREA_TOOLTIP}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <div
                role="group"
                aria-labelledby="bc-area-of-employment"
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
              >
                {AREA_CHOICES.map((opt) => {
                  const selected = input.areaOfEmployment === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => updateInput({ areaOfEmployment: opt.value })}
                      className={`rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                        selected
                          ? "border-accent/60 bg-accent/10"
                          : "border-border/70 bg-card/50 hover:border-accent/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-foreground">
                          {opt.title}
                        </span>
                        <Badge
                          variant={selected ? "secondary" : "outline"}
                          className="text-xs font-normal tabular-nums shrink-0"
                        >
                          {opt.points}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground leading-snug">
                        {opt.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {isArea2Or3 ? (
              <YesNoRow
                id="bc-regional-bonus"
                label="Have you worked or studied in B.C. outside Metro Vancouver?"
                pointsBadge="+10 pts"
                tooltip={REGIONAL_BONUS_TOOLTIP}
                checked={input.regionalBonus !== "" && input.regionalBonus !== "none"}
                onCheckedChange={(checked) =>
                  updateInput({
                    regionalBonus: checked ? "regional_experience" : "none",
                  })
                }
                description="1+ yr full-time work outside MVRD (last 5 yrs) OR graduated from a public B.C. school outside MVRD (last 3 yrs). Max +10 pts."
              />
            ) : input.areaOfEmployment === "area_1" ? (
              <p className="text-xs sm:text-sm text-muted-foreground rounded-lg border border-border/70 bg-muted/30 px-4 py-3">
                Jobs in <span className="font-medium text-foreground">Metro Vancouver (Area 1)</span>{" "}
                don&apos;t qualify for the +10 regional work/study bonus.
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* ─── Actions ─────────────────────────────────────────────────────────── */}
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
          className="w-full sm:w-auto rounded-md min-w-[10rem]"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Calculate Score"}
        </Button>
      </div>

      {/* ─── Results Card ────────────────────────────────────────────────────── */}
      {hasCalculated && (
        <Card className="border-primary/50 rounded-2xl shadow-sm">
          <CardHeader className="px-6 pt-6 sm:px-8 sm:pt-8">
            <CardTitle className="text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
              Your estimated BC Skills Immigration score
            </CardTitle>
            <CardDescription className="text-xs sm:text-[13px] leading-relaxed">
              Registration score breakdown (max 200 points)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8">
            <div className="text-center space-y-3">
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
                <Badge variant="outline" className="tabular-nums">
                  Human Capital: {result.humanCapitalTotal} / {BC_SI_MAX_HUMAN_CAPITAL}
                </Badge>
                <Badge variant="outline" className="tabular-nums">
                  Economic: {result.economicTotal} / {BC_SI_MAX_ECONOMIC}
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

            <div className="space-y-1">
              <BreakdownItem
                label="Directly Related Work Experience"
                points={b.workExperienceTotal}
                maxPoints={BC_SI_SECTION_MAX.workExperience}
              />
              <BreakdownItem
                label="Base experience years"
                points={b.workExperienceBase}
                indented
              />
              <BreakdownItem
                label="1+ year directly related in Canada"
                points={b.workExperienceCanadaBonus}
                indented
              />
              <BreakdownItem
                label="Currently working FT in B.C. for supporting employer"
                points={b.workExperienceCurrentBcBonus}
                indented
              />

              <BreakdownItem
                label="Highest Level of Education"
                points={b.educationTotal}
                maxPoints={BC_SI_SECTION_MAX.education}
              />
              <BreakdownItem label="Base education level" points={b.educationBase} indented />
              <BreakdownItem
                label="Post-secondary completed in B.C. / Canada"
                points={b.educationLocationBonus}
                indented
              />
              <BreakdownItem
                label="Eligible B.C. professional designation"
                points={b.educationDesignationBonus}
                indented
              />

              <BreakdownItem
                label={
                  result.derivedClbBand
                    ? `Language Proficiency (${bcLanguageBandLabel(result.derivedClbBand)})`
                    : "Language Proficiency"
                }
                points={b.languageTotal}
                maxPoints={BC_SI_SECTION_MAX.language}
              />
              <BreakdownItem label="Base CLB score" points={b.languageBase} indented />
              <BreakdownItem
                label="Both English and French (CLB 4+)"
                points={b.languageBilingualBonus}
                indented
              />

              <BreakdownItem
                label={
                  result.effectiveHourlyWage != null
                    ? `Hourly Wage ($${result.effectiveHourlyWage.toFixed(2)} CAD/hr)`
                    : "Hourly Wage"
                }
                points={b.hourlyWageTotal}
                maxPoints={BC_SI_SECTION_MAX.hourlyWage}
              />

              <BreakdownItem
                label="Area of Employment Within B.C."
                points={b.areaTotal}
                maxPoints={BC_SI_SECTION_MAX.areaOfEmployment}
              />
              <BreakdownItem label="Base area points" points={b.areaBase} indented />
              <BreakdownItem
                label="Regional Experience or Regional Alumni"
                points={b.areaRegionalBonus}
                indented
              />
            </div>

            {(showOnDashboard || saved) && (
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link href="/dashboard">
                    <LayoutDashboard className="mr-1 h-3.5 w-3.5" />
                    Dashboard
                  </Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ─── Appendix A: Limited-Term Job Offers Reference ───────────────────── */}
      <Card className="shadow-sm rounded-2xl border-border/60">
        <Collapsible open={appendixOpen} onOpenChange={setAppendixOpen}>
          <CardHeader className="px-6 py-5 sm:px-8">
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 text-left"
              >
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <FileText className="h-4 w-4 shrink-0 text-accent/90" />
                    Appendix A: Limited-Term Job Offers (38 Eligible NOCs)
                  </CardTitle>
                  <CardDescription className="text-xs sm:text-[13px] leading-relaxed">
                    Occupations eligible for a 1+ year limited-term job offer.
                  </CardDescription>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                    appendixOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </CollapsibleTrigger>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="space-y-5 px-6 pb-6 sm:px-8 sm:pb-8 pt-0">
              <div className="rounded-lg border border-border/70 bg-muted/30 p-4 space-y-2">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  All criteria required
                </p>
                <ul className="list-disc pl-5 space-y-1 text-xs text-muted-foreground">
                  {BC_APPENDIX_A_GENERAL_CRITERIA.map((criterion) => (
                    <li key={criterion}>{criterion}</li>
                  ))}
                </ul>
              </div>

              <div className="relative">
                <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={appendixQuery}
                  onChange={(e) => setAppendixQuery(e.target.value)}
                  placeholder="Filter by 5-digit NOC code or job title..."
                  className="pl-9 h-10"
                />
              </div>

              {filteredAppendixGroups.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No Appendix A occupations match &ldquo;{appendixQuery}&rdquo;.
                </p>
              ) : (
                <div className="space-y-5">
                  {filteredAppendixGroups.map((group) => (
                    <div key={group.id} className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                          {group.title}
                        </h3>
                        <Badge variant="outline" className="text-xs tabular-nums">
                          {group.occupations.length}
                        </Badge>
                      </div>
                      {group.criteria.length > 0 && (
                        <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-0.5">
                          {group.criteria.map((c) => (
                            <li key={c}>{c}</li>
                          ))}
                        </ul>
                      )}
                      <div className="rounded-lg border overflow-hidden">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead className="w-[100px]">NOC</TableHead>
                              <TableHead>Occupation Title</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {group.occupations.map((occ) => (
                              <TableRow key={occ.noc}>
                                <TableCell className="font-mono text-xs font-medium">
                                  {occ.noc}
                                </TableCell>
                                <TableCell className="text-xs">{occ.title}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    </div>
  );
}
