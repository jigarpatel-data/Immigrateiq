"use client";

import { Suspense, useState, useEffect, type ReactNode } from "react";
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
  MB_EOI_AGE_OPTIONS,
  MB_EOI_CONNECTION_OPTIONS,
  MB_EOI_EDUCATION_OPTIONS,
  MB_EOI_MAX_SCORE,
  MB_EOI_OFFICIAL_URL,
  MB_EOI_SECTION_MAX,
  MB_EOI_WORK_EXPERIENCE_OPTIONS,
  MB_PATHWAY_OPTIONS,
  MB_SWO_MAX_SCORE,
  MB_SWO_MIN_PASSING_SCORE,
  MB_SWO_OFFICIAL_URL,
  MB_SWO_SECTION_MAX,
  calculateManitobaEoi,
  canClaimEoiSecondLanguageBonus,
  canClaimUnifiedRegionalBonus,
  getSwoAgePoints,
  getSwoConnectionPoints,
  getSwoEducationPoints,
  getSwoWorkExperiencePoints,
  inferMbPathway,
  isManitobaDemandConnection,
  mbLanguageBandLabel,
  resolveMbEoiFirstLanguagePoints,
  type ManitobaEoiInput,
  type ManitobaEoiOutput,
  type MbAgeBracket,
  type MbEoiEducationLevel,
  type MbPathway,
  type MbWorkExperienceLevel,
} from "@/lib/manitoba-eoi";
import {
  getManitobaEoiScoreOnce,
  saveManitobaEoiScore,
} from "@/lib/manitoba-eoi-storage";
import {
  setDashboardCardVisible,
  subscribeDashboardPreferences,
} from "@/lib/dashboard-preferences";
import {
  ManitobaEoiLanguageScoreFields,
  applyMbEoiTestScoresToClbAbilities,
  type ManitobaEoiLanguageEntryValue,
} from "@/components/manitoba-eoi-language-score-fields";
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
  ShieldAlert,
} from "lucide-react";

const defaultInput: ManitobaEoiInput = {
  pathway: "",
  swmGraduatedOtherProvince: false,
  swmMeetsWorkRequirement: true,

  languageMode: "",
  clbReading: "",
  clbWriting: "",
  clbListening: "",
  clbSpeaking: "",
  hasSecondOfficialLanguageClb5: false,

  age: "",

  workExperience: "",
  isFullyRecognizedByLicensingBody: false,

  education: "",

  manitobaConnection: "",
  hasRegionalDestinationOutsideWinnipeg: false,

  hasWorkExperienceOtherProvince: false,
  hasStudiesOtherProvince: false,
  hasCloseRelativeOtherProvince: false,
  hasPreviousApplicationOtherProvince: false,
};

const defaultLangEntry: ManitobaEoiLanguageEntryValue = {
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
  languageReading: 0,
  languageWriting: 0,
  languageListening: 0,
  languageSpeaking: 0,
  languageFirstTotal: 0,
  languageSecond: 0,
  languageTotal: 0,
  ageTotal: 0,
  workExperienceYears: 0,
  workExperienceLicensing: 0,
  workExperienceTotal: 0,
  educationTotal: 0,
  adaptabilityConnection: 0,
  adaptabilityRegional: 0,
  adaptabilityTotal: 0,
  riskWorkOtherProvince: 0,
  riskStudiesOtherProvince: 0,
  riskTotal: 0,
  positiveSubtotal: 0,
};

const initialResult: ManitobaEoiOutput = {
  pathway: "",
  isPoolEligible: false,
  swmRequiredMonths: null,
  swmMeetsWorkRequirement: null,
  swoEligibility: null,
  totalScore: 0,
  rawScore: 0,
  maxScore: MB_EOI_MAX_SCORE,
  hasManitobaConnection: false,
  warnings: [],
  advisories: [],
  breakdown: emptyBreakdown,
};

function BreakdownItem({
  label,
  points,
  maxPoints,
  indented = false,
  negative = false,
  riskBadge = false,
}: {
  label: string;
  points: number;
  maxPoints?: number;
  indented?: boolean;
  negative?: boolean;
  riskBadge?: boolean;
}) {
  const formatted =
    maxPoints != null
      ? `${points} / ${maxPoints}`
      : negative || points < 0
        ? String(points)
        : `+${points}`;

  return (
    <div
      className={`flex justify-between items-center py-2 border-b border-border/70 last:border-0 ${indented ? "pl-4" : ""
        }`}
    >
      <span
        className={`text-sm ${indented ? "font-normal text-muted-foreground" : "font-normal text-foreground/90"
          }`}
      >
        {label}
      </span>
      <span
        className={`tabular-nums text-sm ${riskBadge && points < 0
          ? "font-medium text-destructive"
          : indented
            ? "font-normal text-muted-foreground"
            : "font-medium text-foreground"
          }`}
      >
        {formatted}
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
  badgeVariant = "secondary",
  checked,
  disabled = false,
  tooltip,
  onCheckedChange,
}: {
  id: string;
  label: string;
  description: ReactNode;
  pointsBadge: string;
  badgeVariant?: "secondary" | "outline" | "destructive";
  checked: boolean;
  disabled?: boolean;
  tooltip?: ReactNode;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-border/70 p-4 transition-colors ${disabled ? "opacity-60 bg-muted/20" : "bg-card/50"
        }`}
    >
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Label id={id} className="text-sm font-normal text-foreground leading-snug">
            {label}
          </Label>
          <Badge variant={badgeVariant} className="text-xs font-normal tabular-nums">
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

const LANGUAGE_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">How language points are scored:</p>
    <p>
      <strong>EOI Ranking (1,000 pts):</strong> Scored separately for each band (R, W,
      L, S): CLB 8+ = 25, CLB 7 = 22, CLB 6 = 20, CLB 5 = 17, CLB 4 = 12, CLB 3 or lower
      = 0, plus +25 for CLB/NCLC 5+ in a second official language (max 125).
    </p>
    <p>
      <strong>SWO Eligibility (100 pts):</strong> Scored by your <em>lowest</em> band:
      CLB 8+ / native speaker = 20, CLB 7 = 18, CLB 6 = 16, CLB 5 = 14, CLB 4 = 12, plus
      +5 for a second official language (max 25).
    </p>
  </div>
);

const WORK_EXPERIENCE_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">Eligible work experience:</p>
    <p>
      Count full years of full-time paid work (at least 30 hrs/week) gained within the{" "}
      <strong>past 5 years</strong>.
    </p>
    <p>
      On the EOI ranking grid, full recognition by a Manitoba provincial licensing body
      adds <strong>+100 pts</strong> (max 175 pts total).
    </p>
  </div>
);

const EDUCATION_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">Education requirements:</p>
    <p>
      Points are awarded for your highest completed post-secondary program or trade
      certificate from a recognized institution (on EOI, 3+ year programs score 110 pts
      and 2-year programs score 100 pts; on SWO, both score 20 pts).
    </p>
  </div>
);

const ADAPTABILITY_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">Mandatory Manitoba connection:</p>
    <p>
      All candidates must have at least one connection to Manitoba. If you qualify for
      multiple connections, select your <strong>highest-scoring connection</strong>.
    </p>
    <p>
      Regional Development adds <strong>+50 EOI pts</strong> (with non-Demand
      connections) and <strong>+5 SWO pts</strong> (with any valid SWO connection) when
      settling outside Winnipeg.
    </p>
  </div>
);

const RISK_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">Risk Assessment (EOI only, up to -200 pts):</p>
    <p>
      Applies to the 1,000-point EOI ranking score (not the 100-point SWO eligibility
      grid). Work experience and studies in another Canadian province each deduct{" "}
      <strong>-100 pts</strong>.
    </p>
    <p>
      A close relative in another province (with no close relative in Manitoba) and a
      previous immigration application to another province deduct <strong>0 pts</strong>,
      but must still be truthfully declared.
    </p>
  </div>
);

const OFFICIAL_EOI_GRID_ROWS: {
  factor: string;
  max: string;
  details: string[];
}[] = [
    {
      factor: "Factor 1: Language Proficiency",
      max: "125",
      details: [
        "First official language (per band — R, W, L, S): CLB 8+ = 25, CLB 7 = 22, CLB 6 = 20, CLB 5 = 17, CLB 4 = 12, CLB 3 or lower = 0 (max 100)",
        "Second official language (CLB/NCLC 5+ overall): +25",
      ],
    },
    {
      factor: "Factor 2: Age",
      max: "75",
      details: [
        "21–45 = 75, 20 or 46 = 40, 19 or 47 = 30, 18 or 48 = 20, 49 = 10, Under 18 or 50+ = 0",
      ],
    },
    {
      factor: "Factor 3: Work Experience",
      max: "175",
      details: [
        "Full-time work in past 5 years: 4+ yrs = 75, 3 yrs = 60, 2 yrs = 50, 1 yr = 40, Less than 1 yr = 0",
        "Fully recognized by a provincial licensing body: +100",
      ],
    },
    {
      factor: "Factor 4: Education",
      max: "125",
      details: [
        "Master's or Doctorate = 125, Two post-secondary programs (2+ yrs each) = 115, One post-secondary program (3+ yrs) = 110, One post-secondary program (2 yrs) = 100, One-year post-secondary = 70, Trade certificate = 70, No post-secondary = 0",
      ],
    },
    {
      factor: "Factor 5: Adaptability",
      max: "500",
      details: [
        "Manitoba Demand: Ongoing MB employment (6+ mo + long-term job offer) = 500, Strategic Initiative ITA = 500",
        "Connection: Close relative = 200, Previous MB work (6+ mo) = 100, Completed MB post-secondary (2+ yrs) = 100, Completed MB post-secondary (1 yr) = 50, Close friend or distant relative = 50, None = 0",
        "Regional Development (outside Winnipeg, with non-Demand connection): +50",
      ],
    },
    {
      factor: "Factor 6: Risk Assessment",
      max: "-200",
      details: [
        "Work experience in another province = -100, Studies in another province = -100",
        "Close relative in another province (no close relative in MB) = 0 (must declare), Previous immigration application to another province = 0 (must declare)",
      ],
    },
  ];

const OFFICIAL_SWO_GRID_ROWS: {
  factor: string;
  max: number;
  details: string[];
}[] = [
    {
      factor: "Factor 1: Language Proficiency",
      max: 25,
      details: [
        "First official language (lowest of R/W/L/S): CLB 8+ or native speaker = 20, CLB 7 = 18, CLB 6 = 16, CLB 5 = 14, CLB 4 = 12, CLB 3 or lower = 0",
        "Second official language (CLB/NCLC 5+): +5",
      ],
    },
    {
      factor: "Factor 2: Age",
      max: 10,
      details: [
        "21–45 = 10, 20 or 46 = 8, 19 or 47 = 6, 18 or 48 = 4, 49 = 2, Under 18 or 50+ = 0",
      ],
    },
    {
      factor: "Factor 3: Work Experience",
      max: 15,
      details: [
        "Full-time work within past 5 years: 4+ yrs = 15, 3 yrs = 12, 2 yrs = 10, 1 yr = 8, Less than 1 yr = 0",
      ],
    },
    {
      factor: "Factor 4: Education",
      max: 25,
      details: [
        "Master's or doctorate = 25, Two post-secondary programs (2+ yrs each) = 23, One post-secondary program (2+ yrs) = 20, One 1-year post-secondary program = 14, Trade certificate = 14, No post-secondary = 0",
      ],
    },
    {
      factor: "Factor 5: Adaptability (Connection to Manitoba)",
      max: 25,
      details: [
        "Close relative in MB = 20, Strategic Recruitment Initiative ITA = 20, Previous MB work (6+ mo) = 12, Completed MB post-secondary (2+ yrs) = 12, Completed MB post-secondary (1 yr) = 10, Friend or distant relative = 10, None = 0 (Ineligible)",
        "Regional immigration (settlement outside Winnipeg, requires connection): +5",
      ],
    },
  ];

function SectionTooltip({ label, content }: { label: string; content: ReactNode }) {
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

function ManitobaUnifiedCalculatorContent() {
  const searchParams = useSearchParams();
  const [input, setInput] = useState<ManitobaEoiInput>(defaultInput);
  const [langEntry, setLangEntry] =
    useState<ManitobaEoiLanguageEntryValue>(defaultLangEntry);
  const [result, setResult] = useState<ManitobaEoiOutput>(initialResult);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [showOnDashboard, setShowOnDashboard] = useState(true);
  const [referenceOpen, setReferenceOpen] = useState(false);
  const [loadedFromFirestore, setLoadedFromFirestore] = useState(false);

  const { user } = useAuth();
  const { toast } = useToast();

  // Pre-select pathway from query param (?pathway=swo or ?pathway=swm) if nothing saved was loaded
  useEffect(() => {
    if (loadedFromFirestore) return;
    const qp = searchParams.get("pathway")?.toLowerCase();
    if (qp !== "swo" && qp !== "swm") return;
    setInput((prev) => {
      if (prev.pathway) return prev;
      return {
        ...prev,
        pathway: qp,
        manitobaConnection: qp === "swm" ? "ongoing_employment_mb" : "",
      };
    });
  }, [searchParams, loadedFromFirestore]);

  useEffect(() => {
    if (!user) return;
    return subscribeDashboardPreferences(user.uid, (prefs) => {
      setShowOnDashboard(prefs.showManitobaEoi);
    });
  }, [user]);

  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;

    let cancelled = false;
    void getManitobaEoiScoreOnce(uid).then((doc) => {
      if (cancelled || !doc) return;
      const inferredPathway = inferMbPathway(doc.input);
      const loaded: ManitobaEoiInput = {
        ...defaultInput,
        ...doc.input,
        pathway: inferredPathway,
        swmGraduatedOtherProvince: doc.input.swmGraduatedOtherProvince ?? false,
        swmMeetsWorkRequirement:
          doc.input.swmMeetsWorkRequirement ??
          (inferredPathway === "swm" ? true : true),
      };
      setInput(loaded);
      if (loaded.languageMode === "native_speaker") {
        setLangEntry({ ...defaultLangEntry, mode: "native_speaker" });
      } else if (loaded.languageMode === "no_test") {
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
      // Re-run calculation so legacy saved docs automatically populate SWO/SWM gate fields
      const recomputed = calculateManitobaEoi(loaded);
      setResult(recomputed);
      setLoadedFromFirestore(true);
      setSaved(true);
      setHasCalculated(true);
    });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const pathway = input.pathway || "";
  const isSwm = pathway === "swm";
  const isSwo = pathway === "swo";

  const resolvedLang = resolveMbEoiFirstLanguagePoints(input);
  const canClaimSecondLang = canClaimEoiSecondLanguageBonus(
    resolvedLang.firstLanguageTotal
  );
  const canClaimRegional = canClaimUnifiedRegionalBonus(
    pathway,
    input.manitobaConnection
  );
  const isDemandConnection = isManitobaDemandConnection(input.manitobaConnection);
  const hasCloseRelativeInMb = input.manitobaConnection === "close_relative";

  const selectPathway = (nextPathway: MbPathway) => {
    if (nextPathway === pathway) return;

    if (nextPathway === "swm" && langEntry.mode === "native_speaker") {
      setLangEntry(defaultLangEntry);
    }

    setInput((prev) => {
      const next: ManitobaEoiInput = {
        ...prev,
        pathway: nextPathway,
      };
      if (nextPathway === "swm") {
        if (next.languageMode === "native_speaker") {
          next.languageMode = "";
          next.clbReading = "";
          next.clbWriting = "";
          next.clbListening = "";
          next.clbSpeaking = "";
        }
        next.manitobaConnection = "ongoing_employment_mb";
        next.hasRegionalDestinationOutsideWinnipeg = false;
        next.swmGraduatedOtherProvince = prev.swmGraduatedOtherProvince ?? false;
        next.swmMeetsWorkRequirement = prev.swmMeetsWorkRequirement ?? true;
      } else {
        if (next.manitobaConnection === "ongoing_employment_mb") {
          next.manitobaConnection = "";
        }
      }
      return next;
    });
    setResult(initialResult);
    setSaved(false);
    setHasCalculated(false);
  };

  const updateInput = (partial: Partial<ManitobaEoiInput>) => {
    setInput((prev) => {
      const next: ManitobaEoiInput = { ...prev, ...partial };
      if (
        !canClaimUnifiedRegionalBonus(
          next.pathway || "",
          next.manitobaConnection
        )
      ) {
        next.hasRegionalDestinationOutsideWinnipeg = false;
      }
      if (next.manitobaConnection === "close_relative") {
        next.hasCloseRelativeOtherProvince = false;
      }
      return next;
    });
    setResult(initialResult);
    setSaved(false);
    setHasCalculated(false);
  };

  const updateLangEntry = (partial: Partial<ManitobaEoiLanguageEntryValue>) => {
    setLangEntry((prev) => {
      const next: ManitobaEoiLanguageEntryValue = { ...prev, ...partial };
      const converted =
        next.mode === "test_scores"
          ? applyMbEoiTestScoresToClbAbilities(next)
          : null;
      if (converted) Object.assign(next, converted);

      const langPatch: Partial<ManitobaEoiInput> =
        next.mode === "native_speaker"
          ? {
            languageMode: "native_speaker",
            clbReading: "",
            clbWriting: "",
            clbListening: "",
            clbSpeaking: "",
            hasSecondOfficialLanguageClb5: false,
          }
          : next.mode === "no_test"
            ? {
              languageMode: "no_test",
              clbReading: "",
              clbWriting: "",
              clbListening: "",
              clbSpeaking: "",
              hasSecondOfficialLanguageClb5: false,
            }
            : next.mode === "clb"
              ? {
                languageMode: "clb",
                clbReading: next.clbReading,
                clbWriting: next.clbWriting,
                clbListening: next.clbListening,
                clbSpeaking: next.clbSpeaking,
              }
              : next.mode === "test_scores"
                ? converted
                  ? {
                    languageMode: "test_scores",
                    clbReading: converted.clbReading ?? "",
                    clbWriting: converted.clbWriting ?? "",
                    clbListening: converted.clbListening ?? "",
                    clbSpeaking: converted.clbSpeaking ?? "",
                  }
                  : {
                    languageMode: "test_scores",
                    clbReading: "",
                    clbWriting: "",
                    clbListening: "",
                    clbSpeaking: "",
                  }
                : {
                  languageMode: "",
                  clbReading: "",
                  clbWriting: "",
                  clbListening: "",
                  clbSpeaking: "",
                };

      setInput((inp) => {
        const merged = { ...inp, ...langPatch };
        const resolved = resolveMbEoiFirstLanguagePoints(merged);
        if (!canClaimEoiSecondLanguageBonus(resolved.firstLanguageTotal)) {
          merged.hasSecondOfficialLanguageClb5 = false;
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
    if (!pathway) {
      toast({
        variant: "destructive",
        title: "Choose how you are applying",
        description:
          "Select Skilled Worker in Manitoba (SWM) or Skilled Worker Overseas (SWO) first.",
      });
      return;
    }

    if (!langEntry.mode) {
      toast({
        variant: "destructive",
        title: "Language proficiency required",
        description: isSwo
          ? "Choose how to enter your first official language score (CLB levels, test scores, native speaker, or no test)."
          : "Choose how to enter your first official language score (CLB levels, test scores, or no test).",
      });
      return;
    }

    if (langEntry.mode === "clb" || langEntry.mode === "test_scores") {
      const resolved = resolveMbEoiFirstLanguagePoints(input);
      if (!resolved.hasAllBands) {
        toast({
          variant: "destructive",
          title: "Language scores incomplete",
          description:
            "Enter all four abilities (Reading, Writing, Listening, Speaking), or choose 'No language test'.",
        });
        return;
      }
    }

    if (!input.age) {
      toast({
        variant: "destructive",
        title: "Age bracket required",
        description: "Select your age on the day you submit your EOI.",
      });
      return;
    }

    if (!input.workExperience) {
      toast({
        variant: "destructive",
        title: "Work experience required",
        description:
          "Select your years of full-time work experience within the past 5 years.",
      });
      return;
    }

    if (!input.education) {
      toast({
        variant: "destructive",
        title: "Education level required",
        description: "Select your highest completed level of education.",
      });
      return;
    }

    if (!input.manitobaConnection) {
      toast({
        variant: "destructive",
        title: "Manitoba connection required",
        description:
          "Select your highest-scoring connection to Manitoba (or choose 'No established connection to Manitoba').",
      });
      return;
    }

    const scoredInput: ManitobaEoiInput = { ...input };

    setLoading(true);
    setResult(initialResult);
    setSaved(false);
    requestAnimationFrame(() => {
      try {
        const output = calculateManitobaEoi(scoredInput);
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
        description: "Sign in to save your Manitoba MPNP score to your profile.",
      });
      return;
    }
    setSaving(true);
    const { error } = await saveManitobaEoiScore(user.uid, input, result);
    setSaving(false);
    if (error) {
      toast({ variant: "destructive", title: "Failed to save", description: error });
    } else {
      setSaved(true);
      void setDashboardCardVisible(user.uid, "showManitobaEoi", true);
      toast({
        title: "Saved to profile",
        description: "Your Manitoba EOI & eligibility result has been saved.",
      });
    }
  };

  const b = result.breakdown;
  const swo = result.swoEligibility;

  const renderSectionBadge = (points: number, max: number) => (
    <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-normal tabular-nums text-muted-foreground">
      {hasCalculated ? `${points} / ${max} pts` : `Max ${max} pts`}
    </span>
  );

  const demandOptions = MB_EOI_CONNECTION_OPTIONS.filter(
    (o) => o.category === "Manitoba Demand"
  ).filter((o) => (isSwo ? o.value !== "ongoing_employment_mb" : true));

  const connectionOptions = MB_EOI_CONNECTION_OPTIONS.filter(
    (o) => o.category === "Connection"
  );
  const noneOption = MB_EOI_CONNECTION_OPTIONS.find((o) => o.category === "None");

  const renderConnectionCard = (
    opt: (typeof MB_EOI_CONNECTION_OPTIONS)[number],
    fullWidth = false
  ) => {
    const selected = input.manitobaConnection === opt.value;
    const isNone = opt.value === "none";
    const isDemand = opt.category === "Manitoba Demand";
    const swoPts = getSwoConnectionPoints(opt.value);
    return (
      <button
        key={opt.value}
        type="button"
        aria-pressed={selected}
        onClick={() => updateInput({ manitobaConnection: opt.value })}
        className={`rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${fullWidth ? "md:col-span-2" : ""
          } ${selected
            ? isNone
              ? "border-destructive/60 bg-destructive/10"
              : "border-accent/60 bg-accent/10"
            : "border-border/70 bg-card/50 hover:border-accent/40"
          }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1 min-w-0">
            <span className="text-sm font-medium text-foreground block leading-snug">
              {opt.label}
            </span>
            <Badge
              variant={isNone ? "destructive" : isDemand ? "secondary" : "outline"}
              className="text-[11px] font-normal"
            >
              {isNone ? "Ineligible" : opt.category}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {isSwo && !isNone && (
              <Badge
                variant="outline"
                className="text-[11px] font-normal tabular-nums"
              >
                SWO +{swoPts}
              </Badge>
            )}
            <Badge
              variant={selected ? "secondary" : "outline"}
              className="text-xs font-normal tabular-nums"
            >
              {opt.points > 0 ? (isSwo ? `EOI +${opt.points}` : `+${opt.points} pts`) : "0 pts"}
            </Badge>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
          {opt.description}
        </p>
      </button>
    );
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* ─── Header & How MPNP Works ───────────────────────────────────────── */}
      <div className="space-y-4">
        <div className="space-y-2">
          <p className="max-w-3xl text-sm text-muted-foreground leading-relaxed">
            Manitoba&apos;s Skilled Worker PNP is a two-step filter: first confirm you
            meet the <span className="font-medium text-foreground">entry eligibility gate</span>{" "}
            for your lane, then calculate your{" "}
            <span className="font-medium text-foreground">1,000-point EOI ranking score</span>{" "}
            to enter the pool for draws (
            <a
              href={MB_EOI_OFFICIAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
            >
              EOI grid
              <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
            {" · "}
            <a
              href={MB_SWO_OFFICIAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
            >
              SWO grid
              <ExternalLink className="h-3 w-3" aria-hidden />
            </a>
            ).
          </p>
          <CalculatorEstimateDisclaimer />
        </div>
      </div>

      {/* ─── Pathway Selection ──────────────────────────────────────────────── */}
      <Card className="shadow-sm rounded-2xl border-primary/40">
        <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
          <CardTitle className="text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
            How are you applying?
          </CardTitle>
        </CardHeader>
        <CardContent className="px-6 pb-6 sm:px-8 sm:pb-8">
          <div
            role="group"
            aria-label="How are you applying?"
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            {MB_PATHWAY_OPTIONS.map((opt) => {
              const selected = pathway === opt.value;
              const Icon = opt.value === "swm" ? Building2 : Globe;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => selectPathway(opt.value)}
                  className={`rounded-xl border p-5 text-left transition-all flex flex-col gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${selected
                    ? "border-accent bg-accent/10 shadow-sm"
                    : "border-border/70 bg-card/50 hover:border-accent/50"
                    }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${selected
                          ? "bg-accent/20 text-accent"
                          : "bg-muted text-muted-foreground"
                          }`}
                      >
                        <Icon className="h-5 w-5" aria-hidden />
                      </span>
                      <span className="text-sm font-medium text-foreground leading-snug">
                        {opt.title}
                      </span>
                    </div>
                    <Badge
                      variant={selected ? "secondary" : "outline"}
                      className="text-[11px] font-normal shrink-0"
                    >
                      {opt.badge}
                    </Badge>
                  </div>
                  <p className="text-xs sm:text-[13px] text-foreground/85 leading-relaxed">
                    {opt.summary}
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {opt.requirement}
                  </p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* ─── EOI Ranking Form (Factors 1–6) ─────────────────────────────────── */}
      {pathway ? (
        <div className="space-y-8">
          {/* ─── Factor 1: Language Proficiency ─────────────────────────────── */}
          <Card className="shadow-sm rounded-2xl border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                  <Languages className="h-4 w-4 shrink-0 text-accent/90" />
                  Language Proficiency
                  <SectionTooltip
                    label="Language scoring info"
                    content={LANGUAGE_TOOLTIP}
                  />
                </CardTitle>
                {renderSectionBadge(b.languageTotal, MB_EOI_SECTION_MAX.language)}
              </div>
            </CardHeader>
            <CardContent className="space-y-5 px-6 pb-6 sm:px-8 sm:pb-8">
              <ManitobaEoiLanguageScoreFields
                value={langEntry}
                onChange={updateLangEntry}
                allowNativeSpeaker={isSwo}
                showSwoPreview={isSwo}
              />

              <YesNoRow
                id="mb-eoi-second-language"
                label="Second official language (CLB/NCLC 5+)"
                pointsBadge={isSwo ? "+5 SWO · +25 EOI" : "+25 pts"}
                checked={input.hasSecondOfficialLanguageClb5}
                disabled={!canClaimSecondLang}
                onCheckedChange={(checked) =>
                  updateInput({ hasSecondOfficialLanguageClb5: checked })
                }
                description={
                  canClaimSecondLang
                    ? "Valid test (within 2 years) in French if English is first, or English if French is first."
                    : "Enter a first official language score (CLB 4+) above first."
                }
              />
            </CardContent>
          </Card>

          {/* ─── Factor 2: Age ──────────────────────────────────────────────── */}
          <Card className="shadow-sm rounded-2xl border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                  <Calendar className="h-4 w-4 shrink-0 text-accent/90" />
                  Age
                </CardTitle>
                {renderSectionBadge(b.ageTotal, MB_EOI_SECTION_MAX.age)}
              </div>
            </CardHeader>
            <CardContent className="px-6 pb-6 sm:px-8 sm:pb-8">
              <FieldSelect<MbAgeBracket>
                value={input.age}
                options={MB_EOI_AGE_OPTIONS.map((o) => ({
                  value: o.value,
                  label: isSwo
                    ? `${o.label} (${o.points} EOI · ${getSwoAgePoints(o.value)} SWO)`
                    : `${o.label} (${o.points} pts)`,
                }))}
                onChange={(v) => updateInput({ age: v })}
                hint="Your age on the day you submit your EOI."
              />
            </CardContent>
          </Card>

          {/* ─── Factor 3: Work Experience ──────────────────────────────────── */}
          <Card className="shadow-sm rounded-2xl border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                  <Briefcase className="h-4 w-4 shrink-0 text-accent/90" />
                  Work Experience (past 5 years)
                  <SectionTooltip
                    label="Work experience info"
                    content={WORK_EXPERIENCE_TOOLTIP}
                  />
                </CardTitle>
                {renderSectionBadge(
                  b.workExperienceTotal,
                  MB_EOI_SECTION_MAX.workExperience
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-5 px-6 pb-6 sm:px-8 sm:pb-8">
              <FieldSelect<MbWorkExperienceLevel>
                value={input.workExperience}
                options={MB_EOI_WORK_EXPERIENCE_OPTIONS.map((o) => ({
                  value: o.value,
                  label: isSwo
                    ? `${o.label} (${o.points} EOI · ${getSwoWorkExperiencePoints(o.value)} SWO)`
                    : `${o.label} (${o.points} pts)`,
                }))}
                onChange={(v) => updateInput({ workExperience: v })}
                hint="Full-time paid work (30+ hrs/week) in continuous stretches of 6+ months."
              />

              <YesNoRow
                id="mb-eoi-licensing"
                label="Fully licensed in Manitoba (regulated occupation)"
                pointsBadge={isSwo ? "+100 EOI pts" : "+100 pts"}
                checked={input.isFullyRecognizedByLicensingBody}
                onCheckedChange={(checked) =>
                  updateInput({ isFullyRecognizedByLicensingBody: checked })
                }
                description={
                  isSwo
                    ? "Only if your job is regulated in Manitoba and you already hold full provincial licensing/certification (EOI ranking only)."
                    : "Only if your job is regulated in Manitoba and you already hold full provincial licensing/certification."
                }
              />
            </CardContent>
          </Card>

          {/* ─── Factor 4: Education ────────────────────────────────────────── */}
          <Card className="shadow-sm rounded-2xl border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                  <GraduationCap className="h-4 w-4 shrink-0 text-accent/90" />
                  Education
                  <SectionTooltip
                    label="Education info"
                    content={EDUCATION_TOOLTIP}
                  />
                </CardTitle>
                {renderSectionBadge(b.educationTotal, MB_EOI_SECTION_MAX.education)}
              </div>
            </CardHeader>
            <CardContent className="px-6 pb-6 sm:px-8 sm:pb-8">
              <FieldSelect<MbEoiEducationLevel>
                value={input.education}
                options={MB_EOI_EDUCATION_OPTIONS.map((o) => ({
                  value: o.value,
                  label: isSwo
                    ? `${o.label} (${o.points} EOI · ${getSwoEducationPoints(o.value)} SWO)`
                    : `${o.label} (${o.points} pts)`,
                }))}
                onChange={(v) => updateInput({ education: v })}
                hint="Highest completed degree, diploma, or trade certificate from a recognized school."
              />
            </CardContent>
          </Card>

          {/* ─── Factor 5: Adaptability ─────────────────────────────────────── */}
          <Card className="shadow-sm rounded-2xl border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                  <MapPin className="h-4 w-4 shrink-0 text-accent/90" />
                  Manitoba Connection
                  <SectionTooltip
                    label="Adaptability and connection info"
                    content={ADAPTABILITY_TOOLTIP}
                  />
                </CardTitle>
                {renderSectionBadge(b.adaptabilityTotal, MB_EOI_SECTION_MAX.adaptability)}
              </div>
              <CardDescription>
                Pick your single strongest connection to Manitoba (connections do not stack).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5 px-6 pb-6 sm:px-8 sm:pb-8">
              <div
                role="group"
                aria-label="Manitoba Connection"
                className="space-y-4"
              >
                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {isSwo
                      ? "Manitoba Invitation (500 EOI · 20 SWO)"
                      : "Manitoba Demand (500 pts)"}
                  </p>
                  <div
                    className={`grid grid-cols-1 ${demandOptions.length > 1 ? "md:grid-cols-2" : ""
                      } gap-3`}
                  >
                    {demandOptions.map((opt) => renderConnectionCard(opt))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    {isSwo
                      ? "Manitoba Support & Experience (up to 200 EOI · up to 20 SWO)"
                      : "Other Connections to Manitoba (up to 200 pts)"}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {connectionOptions.map((opt) => renderConnectionCard(opt))}
                    {noneOption ? renderConnectionCard(noneOption, true) : null}
                  </div>
                </div>
              </div>

              <YesNoRow
                id="mb-eoi-regional-bonus"
                label="Settling outside Winnipeg"
                pointsBadge={
                  isSwo
                    ? isDemandConnection
                      ? "+5 SWO · +0 EOI (500 max)"
                      : "+5 SWO · +50 EOI"
                    : "+50 pts"
                }
                checked={input.hasRegionalDestinationOutsideWinnipeg}
                disabled={!canClaimRegional}
                onCheckedChange={(checked) =>
                  updateInput({ hasRegionalDestinationOutsideWinnipeg: checked })
                }
                description={
                  isSwo && isDemandConnection
                    ? "+5 pts on SWO grid only (EOI Adaptability is already at 500 max)."
                    : isDemandConnection
                      ? "Not stacked with ongoing MB employment (already 500 max)."
                      : canClaimRegional
                        ? "Your connection and permanent settlement plan are in Manitoba outside the Winnipeg Capital Region."
                        : "Select a qualifying Manitoba connection above first."
                }
              />
            </CardContent>
          </Card>

          {/* ─── Factor 6: Risk Assessment ──────────────────────────────────── */}
          <Card className="shadow-sm rounded-2xl border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-accent/90" />
                  Risk Assessment (ties to other provinces)
                  <SectionTooltip label="Risk assessment info" content={RISK_TOOLTIP} />
                </CardTitle>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${hasCalculated && b.riskTotal < 0
                    ? "bg-destructive/15 text-destructive"
                    : "bg-muted text-muted-foreground"
                    }`}
                >
                  {hasCalculated ? `${b.riskTotal} pts` : "Up to -200 pts"}
                </span>
              </div>
              <CardDescription>
                Applies to you or your spouse. Deducts from EOI ranking only.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 px-6 pb-6 sm:px-8 sm:pb-8">
              <YesNoRow
                id="mb-eoi-risk-work"
                label="Work experience in another province"
                pointsBadge="-100 pts"
                badgeVariant="destructive"
                checked={input.hasWorkExperienceOtherProvince}
                onCheckedChange={(checked) =>
                  updateInput({ hasWorkExperienceOtherProvince: checked })
                }
                description="Previous work in any Canadian province/territory outside Manitoba."
              />

              <YesNoRow
                id="mb-eoi-risk-studies"
                label="Studies in another province"
                pointsBadge="-100 pts"
                badgeVariant="destructive"
                checked={input.hasStudiesOtherProvince}
                onCheckedChange={(checked) =>
                  updateInput({ hasStudiesOtherProvince: checked })
                }
                description="Completed or attended post-secondary school outside Manitoba."
              />

              <YesNoRow
                id="mb-eoi-risk-relative"
                label="Close relative in another province"
                pointsBadge="0 pts · Declaration"
                badgeVariant="outline"
                checked={input.hasCloseRelativeOtherProvince}
                disabled={hasCloseRelativeInMb}
                onCheckedChange={(checked) =>
                  updateInput({ hasCloseRelativeOtherProvince: checked })
                }
                description={
                  hasCloseRelativeInMb
                    ? "Not applicable — close relative in Manitoba selected."
                    : "Only if you have a close relative in another province and none in Manitoba (0 pts; must declare)."
                }
              />

              <YesNoRow
                id="mb-eoi-risk-prev-app"
                label="Previous application to another province"
                pointsBadge="0 pts · Declaration"
                badgeVariant="outline"
                checked={input.hasPreviousApplicationOtherProvince}
                onCheckedChange={(checked) =>
                  updateInput({ hasPreviousApplicationOtherProvince: checked })
                }
                description="Any past provincial or federal application targeting another province (0 pts; must declare)."
              />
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
              ) : isSwo ? (
                "Check Eligibility & EOI"
              ) : (
                "Calculate EOI Score"
              )}
            </Button>
          </div>
        </div>
      ) : null}

      {/* ─── Unified Results Cards ──────────────────────────────────────────── */}
      {hasCalculated && (
        <div className="space-y-6">
          <Card className="border-primary/50 rounded-2xl shadow-sm">
          <CardHeader className="px-6 pt-6 sm:px-8 sm:pt-8">
            <CardTitle className="text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
              Your Manitoba PNP Results ({result.pathway === "swm" ? "SWM" : "SWO"})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8">
            {/* Eligibility Gate Result Banner */}
            {result.pathway === "swo" && swo ? (
              swo.isEligible ? (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-medium text-sm">
                    <CheckCircle2 className="h-5 w-5 shrink-0" />
                    <span>
                      SWO Eligible ({swo.totalScore} / {MB_SWO_MAX_SCORE})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="secondary" className="text-xs tabular-nums">
                      SWO: {swo.totalScore} / {MB_SWO_MAX_SCORE} (Min{" "}
                      {MB_SWO_MIN_PASSING_SCORE})
                    </Badge>
                    <Badge variant="secondary" className="text-xs">
                      MB Connection: Met
                    </Badge>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-destructive font-medium text-sm">
                      <AlertTriangle className="h-5 w-5 shrink-0" />
                      <span>
                        Not SWO Eligible ({swo.totalScore} / {MB_SWO_MAX_SCORE})
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge
                        variant={swo.meetsMinimumPoints ? "secondary" : "destructive"}
                        className="text-xs tabular-nums"
                      >
                        SWO: {swo.totalScore} / {MB_SWO_MAX_SCORE} (Min{" "}
                        {MB_SWO_MIN_PASSING_SCORE})
                      </Badge>
                      <Badge
                        variant={swo.hasManitobaConnection ? "secondary" : "destructive"}
                        className="text-xs"
                      >
                        MB Connection:{" "}
                        {swo.hasManitobaConnection ? "Met" : "Required"}
                      </Badge>
                    </div>
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-xs text-foreground/90 leading-relaxed">
                    {swo.ineligibilityReasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
              )
            ) : result.pathway === "swm" && result.warnings.length > 0 ? (
              <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 space-y-2">
                <div className="flex items-center gap-2 text-destructive font-medium text-sm">
                  <AlertTriangle className="h-5 w-5 shrink-0" />
                  <span>Eligibility Warning</span>
                </div>
                <ul className="list-disc pl-5 space-y-1 text-xs text-foreground/90 leading-relaxed">
                  {result.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* EOI Pool Ranking Score (Hero) */}
            <div className="text-center space-y-3 pt-2">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                1,000-Point EOI Ranking Score
              </p>
              <div>
                <p className="text-4xl sm:text-5xl font-semibold tracking-tight text-foreground tabular-nums">
                  {result.totalScore}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  / {result.maxScore} points
                </p>
                {!result.isPoolEligible && (
                  <p className="text-xs text-destructive mt-1.5 font-medium">
                    Projected EOI Score — Entry eligibility must be met before entering
                    the pool
                  </p>
                )}
                <CalculatorEstimateDisclaimer className="justify-center mt-2" />
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                <Badge variant="outline" className="uppercase">
                  Pathway: {result.pathway === "swm" ? "SWM" : "SWO"}
                </Badge>
                <Badge variant="secondary" className="tabular-nums">
                  Positive Subtotal: {b.positiveSubtotal} / {result.maxScore}
                </Badge>
                {b.riskTotal < 0 && (
                  <Badge variant="destructive" className="tabular-nums">
                    Risk Deductions: {b.riskTotal}
                  </Badge>
                )}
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

            {/* EOI 1,000-Point Ranking Breakdown */}
            <div className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground pb-1">
                EOI 1,000-Point Ranking Breakdown
              </p>
              <BreakdownItem
                label="Factor 1: Language Proficiency"
                points={b.languageTotal}
                maxPoints={MB_EOI_SECTION_MAX.language}
              />
              <BreakdownItem label="Reading" points={b.languageReading} indented />
              <BreakdownItem label="Writing" points={b.languageWriting} indented />
              <BreakdownItem label="Listening" points={b.languageListening} indented />
              <BreakdownItem label="Speaking" points={b.languageSpeaking} indented />
              <BreakdownItem
                label="Second official language (CLB/NCLC 5+)"
                points={b.languageSecond}
                indented
              />

              <BreakdownItem
                label="Factor 2: Age"
                points={b.ageTotal}
                maxPoints={MB_EOI_SECTION_MAX.age}
              />

              <BreakdownItem
                label="Factor 3: Work Experience"
                points={b.workExperienceTotal}
                maxPoints={MB_EOI_SECTION_MAX.workExperience}
              />
              <BreakdownItem
                label="Full-time work experience (past 5 years)"
                points={b.workExperienceYears}
                indented
              />
              <BreakdownItem
                label="Provincial licensing body recognition"
                points={b.workExperienceLicensing}
                indented
              />

              <BreakdownItem
                label="Factor 4: Education"
                points={b.educationTotal}
                maxPoints={MB_EOI_SECTION_MAX.education}
              />

              <BreakdownItem
                label="Factor 5: Adaptability"
                points={b.adaptabilityTotal}
                maxPoints={MB_EOI_SECTION_MAX.adaptability}
              />
              <BreakdownItem
                label="Primary Manitoba connection / demand"
                points={b.adaptabilityConnection}
                indented
              />
              <BreakdownItem
                label="Regional development (outside Winnipeg)"
                points={b.adaptabilityRegional}
                indented
              />

              <BreakdownItem
                label="Factor 6: Risk Assessment"
                points={b.riskTotal}
                negative={b.riskTotal < 0}
                riskBadge
              />
              <BreakdownItem
                label="Work experience in another province"
                points={b.riskWorkOtherProvince}
                indented
                negative={b.riskWorkOtherProvince < 0}
                riskBadge
              />
              <BreakdownItem
                label="Studies in another province"
                points={b.riskStudiesOtherProvince}
                indented
                negative={b.riskStudiesOtherProvince < 0}
                riskBadge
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

        {/* SWO 100-Point Eligibility Breakdown (separate card for readability) */}
        {result.pathway === "swo" && swo && (
          <Card className="rounded-2xl shadow-sm border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <CardTitle className="text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                    SWO 100-Point Eligibility Breakdown
                  </CardTitle>
                  <CardDescription>
                    Baseline eligibility gate (minimum {MB_SWO_MIN_PASSING_SCORE} points
                    + Manitoba connection required)
                  </CardDescription>
                </div>
                <Badge
                  variant={swo.isEligible ? "secondary" : "destructive"}
                  className="shrink-0 text-xs font-medium tabular-nums"
                >
                  {swo.totalScore} / {MB_SWO_MAX_SCORE} ·{" "}
                  {swo.isEligible ? "Eligible" : "Not Eligible"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="px-6 pb-6 sm:px-8 sm:pb-8 pt-0">
              <div className="space-y-1">
                <BreakdownItem
                  label={
                    swo.derivedClbBand
                      ? `Factor 1: Language Proficiency (${mbLanguageBandLabel(swo.derivedClbBand)})`
                      : "Factor 1: Language Proficiency"
                  }
                  points={swo.breakdown.languageTotal}
                  maxPoints={MB_SWO_SECTION_MAX.language}
                />
                <BreakdownItem
                  label="First official language"
                  points={swo.breakdown.languageFirst}
                  indented
                />
                <BreakdownItem
                  label="Second official language (CLB/NCLC 5+)"
                  points={swo.breakdown.languageSecond}
                  indented
                />
                <BreakdownItem
                  label="Factor 2: Age"
                  points={swo.breakdown.ageTotal}
                  maxPoints={MB_SWO_SECTION_MAX.age}
                />
                <BreakdownItem
                  label="Factor 3: Work Experience"
                  points={swo.breakdown.workExperienceTotal}
                  maxPoints={MB_SWO_SECTION_MAX.workExperience}
                />
                <BreakdownItem
                  label="Factor 4: Education"
                  points={swo.breakdown.educationTotal}
                  maxPoints={MB_SWO_SECTION_MAX.education}
                />
                <BreakdownItem
                  label="Factor 5: Adaptability (Connection to Manitoba)"
                  points={swo.breakdown.adaptabilityTotal}
                  maxPoints={MB_SWO_SECTION_MAX.adaptability}
                />
                <BreakdownItem
                  label="Primary Manitoba connection"
                  points={swo.breakdown.adaptabilityConnection}
                  indented
                />
                <BreakdownItem
                  label="Regional immigration (outside Winnipeg)"
                  points={swo.breakdown.adaptabilityRegional}
                  indented
                />
              </div>
            </CardContent>
          </Card>
        )}
      </div>
      )}

      {/* ─── Official Points Grids Reference (EOI + SWO) ────────────────────── */}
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
                    Official MPNP Points Grids Reference (EOI 1,000 + SWO 100)
                  </CardTitle>
                  <CardDescription>
                    Compare the 1,000-point EOI ranking grid and the 100-point SWO
                    baseline eligibility grid side by side.
                  </CardDescription>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${referenceOpen ? "rotate-180" : ""
                    }`}
                />
              </button>
            </CollapsibleTrigger>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8 pt-0">
              <div className="space-y-2">
                <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  1. EOI Ranking Points Grid (1,000 Points — All Skilled Workers)
                </h3>
                <div className="rounded-lg border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="min-w-[200px]">Ranking Factor</TableHead>
                        <TableHead className="w-[80px] text-right">Max</TableHead>
                        <TableHead>Points Breakdown</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {OFFICIAL_EOI_GRID_ROWS.map((row) => (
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
                          Maximum Total
                        </TableCell>
                        <TableCell className="text-xs text-right tabular-nums font-medium">
                          {MB_EOI_MAX_SCORE}
                        </TableCell>
                        <TableCell className="text-xs font-medium text-foreground">
                          At least one qualifying Manitoba connection is mandatory to
                          submit an EOI.
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  2. SWO Baseline Eligibility Grid (100 Points — Skilled Worker Overseas)
                </h3>
                <div className="rounded-lg border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="min-w-[200px]">Assessment Factor</TableHead>
                        <TableHead className="w-[80px] text-right">Max</TableHead>
                        <TableHead>Points Breakdown</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {OFFICIAL_SWO_GRID_ROWS.map((row) => (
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
                        <TableCell className="text-xs font-semibold">Total</TableCell>
                        <TableCell className="text-xs text-right tabular-nums font-medium">
                          {MB_SWO_MAX_SCORE}
                        </TableCell>
                        <TableCell className="text-xs font-medium text-foreground">
                          Minimum {MB_SWO_MIN_PASSING_SCORE} points + established
                          Manitoba connection required to qualify.
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>

              <div className="rounded-lg border border-border/70 bg-muted/30 p-4 space-y-1.5 text-xs text-muted-foreground">
                <p>
                  EOI Ranking:{" "}
                  <a
                    href={MB_EOI_OFFICIAL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
                  >
                    immigratemanitoba.com/mpnp/apply/eoi/#ranking
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                </p>
                <p>
                  SWO Eligibility:{" "}
                  <a
                    href={MB_SWO_OFFICIAL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
                  >
                    immigratemanitoba.com/mpnp/skilled-worker/swo/eligibility/#points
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

export default function ManitobaEoiCalculatorPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto py-12 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <ManitobaUnifiedCalculatorContent />
    </Suspense>
  );
}
