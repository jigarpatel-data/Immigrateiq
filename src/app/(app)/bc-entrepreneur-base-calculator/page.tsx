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
  BC_EI_AGE_OPTIONS,
  BC_EI_BASE_MAX_BUSINESS_CONCEPT,
  BC_EI_BASE_MAX_SCORE,
  BC_EI_BASE_MAX_SELF_DECLARED,
  BC_EI_BASE_MIN_BUSINESS_CONCEPT,
  BC_EI_BASE_MIN_TOTAL,
  BC_EI_BASE_SECTION_MAX,
  BC_EI_BASE_SECTION_MIN,
  BC_EI_BUSINESS_MODEL_OPTIONS,
  BC_EI_CURRENT_ASSETS_OPTIONS,
  BC_EI_DEVELOPMENT_REGION_OPTIONS,
  BC_EI_EDUCATION_OPTIONS,
  BC_EI_ELIGIBLE_INVESTMENT_OPTIONS,
  BC_EI_EXPLORATORY_VISIT_OPTIONS,
  BC_EI_FTE_JOBS_OPTIONS,
  BC_EI_HIGH_SKILLED_JOBS_OPTIONS,
  BC_EI_INELIGIBLE_BUSINESSES,
  BC_EI_INVESTMENT_ASSESSMENT_OPTIONS,
  BC_EI_JOBS_ASSESSMENT_OPTIONS,
  BC_EI_KEY_SECTORS,
  BC_EI_LANGUAGE_OPTIONS,
  BC_EI_MARKET_PRODUCT_OPTIONS,
  BC_EI_MINIMUM_LANGUAGE_SCORES,
  BC_EI_OWNER_MANAGER_EXP_OPTIONS,
  BC_EI_OWNERSHIP_PERCENTAGE_OPTIONS,
  BC_EI_PERSONAL_NET_WORTH_OPTIONS,
  BC_EI_SENIOR_MANAGER_EXP_OPTIONS,
  BC_EI_SIGNIFICANT_ECONOMIC_BENEFITS,
  BC_EI_TOTAL_INVESTMENT_OPTIONS,
  BC_EI_TRANSFER_OWNER_OPTIONS,
  BC_EI_TRANSFER_SENIOR_OPTIONS,
  calculateBcEntrepreneurBase,
  calculateKeySectorBenefitPoints,
  calculateTransferabilityPoints,
  formatBcEiScore,
  type BcEiAgeBand,
  type BcEiBusinessModel,
  type BcEiCurrentAssets,
  type BcEiEducationLevel,
  type BcEiEligibleInvestment,
  type BcEiExploratoryVisit,
  type BcEiFteJobs,
  type BcEiHighSkilledJobs,
  type BcEiInvestmentAssessment,
  type BcEiJobsAssessment,
  type BcEiMarketProduct,
  type BcEiOwnerManagerExp,
  type BcEiOwnershipPercentage,
  type BcEiPersonalNetWorth,
  type BcEiSeniorManagerExp,
  type BcEiTotalPersonalInvestment,
  type BcEiTransferOwnerExp,
  type BcEiTransferSeniorExp,
  type BcEntrepreneurBaseInput,
  type BcEntrepreneurBaseOutput,
} from "@/lib/bc-entrepreneur-base";
import {
  getBcEntrepreneurBaseScoreOnce,
  saveBcEntrepreneurBaseScore,
} from "@/lib/bc-entrepreneur-base-storage";
import {
  setDashboardCardVisible,
  subscribeDashboardPreferences,
} from "@/lib/dashboard-preferences";
import { CalculatorEstimateDisclaimer } from "@/components/calculator-estimate-disclaimer";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import {
  AlertTriangle,
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  DollarSign,
  FileWarning,
  Globe,
  HelpCircle,
  Info,
  Languages,
  LayoutDashboard,
  Loader2,
  MapPin,
  RotateCcw,
  Save,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";

const defaultInput: BcEntrepreneurBaseInput = {
  ownerManagerExp: "",
  seniorManagerExp: "",
  has100PercentOwnership36Of60Months: false,

  currentAssets: "",
  personalNetWorth: "",

  totalPersonalInvestment: "",
  fteJobs: "",
  developmentRegion: "",

  languageProficiency: "",
  educationLevel: "",
  ageBand: "",
  exploratoryVisit: "",
  hasCanadianExperience12Months: false,

  businessModel: "",
  marketProduct: "",
  eligibleInvestment: "",
  investmentAssessment: "",
  ownershipPercentage: "",
  riskExternalFinancing: false,
  riskOver50PercentPnw: false,
  riskCoRegistrant: false,

  transferOwnerExp: "",
  transferSeniorExp: "",

  keySectors: [],
  significantBenefits: [],
  jobsAssessment: "",
  highSkilledJobs: "",
};

const emptyBreakdown: BcEntrepreneurBaseOutput["breakdown"] = {
  experienceOwnerPoints: 0,
  experienceSeniorPoints: 0,
  experienceCombinedPoints: 0,
  ownershipBonusPoints: 0,
  experienceAndOwnershipTotal: 0,

  currentAssetsPoints: 0,
  personalNetWorthPoints: 0,
  netWorthTotal: 0,

  totalPersonalInvestmentTotal: 0,
  jobsTotal: 0,
  developmentRegionTotal: 0,

  languagePoints: 0,
  educationPoints: 0,
  agePoints: 0,
  exploratoryVisitPoints: 0,
  canadianExperiencePoints: 0,
  adaptabilityTotal: 0,

  businessModelPoints: 0,
  marketProductPoints: 0,
  eligibleInvestmentPoints: 0,
  investmentAssessmentPoints: 0,
  ownershipPercentagePoints: 0,
  riskFactorsPoints: 0,
  commercialViabilityTotal: 0,

  transferOwnerPoints: 0,
  transferSeniorPoints: 0,
  transferUsedWorkOnlyOverride: false,
  transferabilityTotal: 0,

  keySectorBenefitPoints: 0,
  jobsAssessmentPoints: 0,
  highSkilledJobsPoints: 0,
  economicBenefitsTotal: 0,
};

const initialResult: BcEntrepreneurBaseOutput = {
  totalScore: 0,
  maxScore: BC_EI_BASE_MAX_SCORE,
  selfDeclaredTotal: 0,
  businessConceptTotal: 0,
  qualifiesForPool: false,
  disqualificationReasons: [],
  advisories: [],
  breakdown: emptyBreakdown,
};

function BreakdownItem({
  label,
  points,
  maxPoints,
  minPoints,
  indented = false,
}: {
  label: string;
  points: number;
  maxPoints?: number;
  minPoints?: number;
  indented?: boolean;
}) {
  const meetsMin = minPoints == null || points >= minPoints;
  return (
    <div
      className={`flex justify-between items-center gap-3 py-2 border-b border-border/70 last:border-0 ${
        indented ? "pl-4" : ""
      }`}
    >
      <span
        className={`text-sm ${
          indented ? "font-normal text-muted-foreground" : "font-normal text-foreground/90"
        }`}
      >
        {label}
        {minPoints != null ? (
          <span
            className={`ml-2 text-xs font-normal ${
              meetsMin ? "text-muted-foreground" : "text-destructive font-medium"
            }`}
          >
            (min {minPoints})
          </span>
        ) : null}
      </span>
      <span
        className={`tabular-nums text-sm shrink-0 ${
          !meetsMin
            ? "font-medium text-destructive"
            : indented
              ? "font-normal text-muted-foreground"
              : "font-medium text-foreground"
        }`}
      >
        {maxPoints != null
          ? `${formatBcEiScore(points)} / ${maxPoints}`
          : `+${formatBcEiScore(points)}`}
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
                  className="inline-flex text-muted-foreground hover:text-foreground shrink-0"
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
        <SelectTrigger className="h-auto min-h-10 py-2 text-left text-sm">
          <SelectValue placeholder="Select..." />
        </SelectTrigger>
        <SelectContent className="max-w-[min(92vw,36rem)]">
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

const EXPERIENCE_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">Non-duplicated periods over the last 10 years:</p>
    <p>
      <strong>Active business owner-manager:</strong> Active day-to-day management with 10%+
      ownership.
    </p>
    <p>
      <strong>Senior manager:</strong> Under 10% (or no) ownership, NOC TEER 0 or 1,
      supervising 3+ full-time employees. You cannot claim senior manager experience at a
      company where you owned 10%+ during the same period.
    </p>
    <p>
      Combined Experience is capped at <strong>20 pts</strong> (minimum{" "}
      <strong>8 pts</strong> required).
    </p>
  </div>
);

const NET_WORTH_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">Includes spouse/common-law partner &amp; dependent children:</p>
    <p>
      <strong>Current assets:</strong> Bank deposits, stocks, bonds, term deposits redeemable
      within 12 months, and other liquid assets.
    </p>
    <p>
      <strong>Other assets:</strong> Real property, book value of business ownership,
      pensions, and other assets — minus mortgages and personal debts. Future inheritances
      cannot be included.
    </p>
    <p>
      If invited to apply, net worth must be verified by a BC PNP-authorized accounting firm.
    </p>
  </div>
);

const FTE_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">Full-Time Equivalent (FTE) rules:</p>
    <p>
      At least <strong>30 hours/week</strong> on average (1,560 hours/year) worked by
      Canadian citizens or permanent residents at the primary place of business (no remote
      workers, independent contractors, or 10%+ shareholders).
    </p>
    <p>
      Your position and your spouse&apos;s do not qualify. If purchasing an existing
      business, include both maintained existing jobs and newly created jobs.
    </p>
  </div>
);

const BUSINESS_MODEL_TOOLTIP = (
  <div className="space-y-2 text-xs">
    <p className="font-medium">Business Model Rubric (Guide pp.73–74):</p>
    <p>
      <strong>Unsatisfactory (1 pt):</strong> Any gap — unclear operations or
      products/services, scale inconsistent with industry norms, missing applicant role or
      partner info, no prior working relationship with co-registrants, or weak/ineligible
      expansion plan.
    </p>
    <p>
      <strong>Fair / Good (5 pts):</strong> Meets all core criteria — clear operations start
      to finish, clear products/services, industry-consistent scale, and substantive partner
      info.
    </p>
    <p>
      <strong>Excellent (10 pts):</strong> Fair/Good plus at least <strong>3 of 4</strong>:
      (1) investment &amp; jobs plan score 6 pts each, (2) clear commercial viability
      strategy, (3) internally consistent operational plan, (4) applicant duties match
      experience.
    </p>
  </div>
);

const MARKET_PRODUCT_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">4 Critical Market / Product Factors (Guide pp.74–75):</p>
    <ul className="list-disc pl-4 space-y-1">
      <li>
        <strong>Competitive edge:</strong> Distinct from local competitors.
      </li>
      <li>
        <strong>High-value:</strong> Specialized rather than generic mid/low-value offerings.
      </li>
      <li>
        <strong>New product/service:</strong> &ldquo;New to the market&rdquo; or &ldquo;new
        to the world&rdquo; locally.
      </li>
      <li>
        <strong>Competitive analysis / market entry strategy:</strong> Competitors, strengths
        &amp; weaknesses, differentiation, and how target customers are attracted.
      </li>
    </ul>
  </div>
);

const ELIGIBLE_INVESTMENT_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">Eligible vs Ineligible Personal Investment (pp.21–23):</p>
    <p>
      <strong>Eligible (personal funds only):</strong> New equipment, leasehold improvements,
      marketing, start-up inventory (max 3 mo), operating expenses (max 6 mo new non-franchise;
      max 3 mo existing/new franchise), vehicle (essential only, max $15,000), existing
      business purchase value (max $150,000) + $50,000+ expansion/upgrade.
    </p>
    <p>
      <strong>Ineligible:</strong> Cash/reserves, wages to yourself/family/co-owners,
      refundable deposits, real estate, R&amp;D, and immigration/application fees.
    </p>
  </div>
);

const INVESTMENT_ASSESSMENT_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">Assessment of Proposed Personal Investment (p.76):</p>
    <p>
      <strong>0 pts:</strong> Unsubstantiated, overstated, or unreasonable for the type and
      scale of business.
    </p>
    <p>
      <strong>4 pts:</strong> Substantiated — appears to match type and scale of business.
    </p>
    <p>
      <strong>6 pts:</strong> Well-substantiated &amp; researched — significant due diligence
      matching type, scale, market, products/services, business model, and industry standard.
    </p>
  </div>
);

const JOBS_ASSESSMENT_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">Jobs Assessment Criteria (p.82):</p>
    <p>
      <strong>0 pts:</strong> Insufficient info or positions typically contracted out / under
      30 hrs/week (1,560 hrs/yr).
    </p>
    <p>
      <strong>1 pt:</strong> Unsubstantiated, overstated, or inconsistent with expansion plan
      / industry norms.
    </p>
    <p>
      <strong>6 pts:</strong> Substantiated — consistent with business model, type, and scale.
    </p>
  </div>
);

const HIGH_SKILLED_JOBS_TOOLTIP = (
  <div className="space-y-1.5 text-xs">
    <p className="font-medium">High-Skilled Jobs — NOC TEER 0 or 1 (pp.82–83):</p>
    <p>
      Assessed on whether the NOC code matches the job title and duties, whether the role is
      typically full-time in that industry/scale, and whether proposed wages match industry
      norms.
    </p>
  </div>
);

export default function BcEntrepreneurBaseCalculatorPage() {
  const [input, setInput] = useState<BcEntrepreneurBaseInput>(defaultInput);
  const [result, setResult] = useState<BcEntrepreneurBaseOutput>(initialResult);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [showOnDashboard, setShowOnDashboard] = useState(true);
  const [langTableOpen, setLangTableOpen] = useState(false);
  const [ineligibleOpen, setIneligibleOpen] = useState(false);
  const [langRefOpen, setLangRefOpen] = useState(false);

  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (!user) return;
    return subscribeDashboardPreferences(user.uid, (prefs) => {
      setShowOnDashboard(prefs.showBcEntrepreneurBase);
    });
  }, [user]);

  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;

    let cancelled = false;
    void getBcEntrepreneurBaseScoreOnce(uid).then((doc) => {
      if (cancelled || !doc) return;
      const loaded: BcEntrepreneurBaseInput = {
        ...defaultInput,
        ...doc.input,
        keySectors: Array.isArray(doc.input?.keySectors) ? doc.input.keySectors : [],
        significantBenefits: Array.isArray(doc.input?.significantBenefits)
          ? doc.input.significantBenefits
          : [],
      };
      setInput(loaded);
      setResult({
        ...initialResult,
        ...doc.result,
        breakdown: { ...emptyBreakdown, ...doc.result?.breakdown },
        disqualificationReasons: Array.isArray(doc.result?.disqualificationReasons)
          ? doc.result.disqualificationReasons
          : [],
        advisories: Array.isArray(doc.result?.advisories) ? doc.result.advisories : [],
      });
      setSaved(true);
      setHasCalculated(true);
    });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const updateInput = (partial: Partial<BcEntrepreneurBaseInput>) => {
    setInput((prev) => ({ ...prev, ...partial }));
    setResult(initialResult);
    setSaved(false);
    setHasCalculated(false);
  };

  const toggleListItem = (
    field: "keySectors" | "significantBenefits",
    id: string
  ) => {
    setInput((prev) => {
      const current = prev[field];
      const next = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id];
      return { ...prev, [field]: next };
    });
    setResult(initialResult);
    setSaved(false);
    setHasCalculated(false);
  };

  const livePreview = useMemo(() => calculateBcEntrepreneurBase(input), [input]);

  const liveTransferCalc = useMemo(() => {
    const ownerPts =
      BC_EI_TRANSFER_OWNER_OPTIONS.find((o) => o.value === input.transferOwnerExp)
        ?.points ?? 0;
    const seniorPts =
      BC_EI_TRANSFER_SENIOR_OPTIONS.find((o) => o.value === input.transferSeniorExp)
        ?.points ?? 0;
    return calculateTransferabilityPoints(ownerPts, seniorPts);
  }, [input.transferOwnerExp, input.transferSeniorExp]);

  const liveKeySectorPts = useMemo(
    () =>
      calculateKeySectorBenefitPoints(
        input.keySectors.length,
        input.significantBenefits.length
      ),
    [input.keySectors.length, input.significantBenefits.length]
  );

  const hasAnyRiskFactor =
    input.riskExternalFinancing || input.riskOver50PercentPnw || input.riskCoRegistrant;

  const showEducationIneligibleHint =
    input.educationLevel === "secondary_or_less" &&
    !input.has100PercentOwnership36Of60Months;

  const handleCalculate = () => {
    if (!input.businessModel || !input.marketProduct) {
      toast({
        variant: "destructive",
        title: "Business Concept selections required",
        description:
          "Please select an option for both Business Model and Market & Products/Services (these factors start at 1 point).",
      });
      return;
    }

    setLoading(true);
    setResult(initialResult);
    setSaved(false);
    requestAnimationFrame(() => {
      try {
        const output = calculateBcEntrepreneurBase(input);
        setResult(output);
        setHasCalculated(true);
      } finally {
        setLoading(false);
      }
    });
  };

  const handleReset = () => {
    setInput(defaultInput);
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
        description:
          "Sign in to save your BC Entrepreneur Immigration – Base score to your profile.",
      });
      return;
    }
    setSaving(true);
    const { error } = await saveBcEntrepreneurBaseScore(user.uid, input, result);
    setSaving(false);
    if (error) {
      toast({ variant: "destructive", title: "Failed to save", description: error });
    } else {
      setSaved(true);
      void setDashboardCardVisible(user.uid, "showBcEntrepreneurBase", true);
      toast({
        title: "Saved to profile",
        description:
          "Your BC Entrepreneur Immigration – Base score has been saved to your profile.",
      });
    }
  };

  const b = result.breakdown;

  const renderSectionBadge = (points: number, max: number, min?: number) => {
    const label = hasCalculated
      ? `${formatBcEiScore(points)} / ${max} pts${min != null ? ` · min ${min}` : ""}`
      : `Max ${max} pts${min != null ? ` · min ${min}` : ""}`;
    return (
      <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-normal tabular-nums text-muted-foreground">
        {label}
      </span>
    );
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* ─── Header & Stream Requirements ───────────────────────────────────── */}
      <div className="space-y-4">
        <div className="space-y-2">
          <p className="max-w-3xl text-sm text-muted-foreground leading-relaxed">
            Estimate your BC PNP Entrepreneur Immigration – Base stream registration score
            (max <span className="font-medium text-foreground">200 points</span>: 120 Self-Declared +
            80 Business Concept). Based on Part 5 of the{" "}
            <span className="font-medium text-foreground">
              EI – Base Program Guide (effective May 27, 2024)
            </span>
            .
          </p>
          <CalculatorEstimateDisclaimer />
        </div>

        <div className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-xs sm:text-sm flex items-start gap-3">
          <Info className="h-4 w-4 text-accent shrink-0 mt-0.5" aria-hidden />
          <p className="text-foreground/90 leading-relaxed">
            <span className="font-medium text-foreground">Key minimums to qualify:</span> $600,000+
            verifiable personal net worth · $200,000+ eligible personal investment (plus
            $50,000+ expansion if buying an existing business) · at least 33.33% ownership
            (or $1M+ equity) · 1+ FTE job for a Canadian citizen/PR · active day-to-day
            management within 50 km of the business · minimum{" "}
            <span className="font-medium text-foreground">{BC_EI_BASE_MIN_BUSINESS_CONCEPT}</span> pts in Business Concept and{" "}
            <span className="font-medium text-foreground">{BC_EI_BASE_MIN_TOTAL}</span> pts overall.
          </p>
        </div>
      </div>

      {/* ─── Part 5.1: Self-Declared Scores (Max 120) ───────────────────────── */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2.5">
          <h2 className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
            Part 5.1: Self-Declared Scores
          </h2>
          <Badge variant="outline" className="text-xs font-normal tabular-nums">
            {hasCalculated
              ? `${formatBcEiScore(result.selfDeclaredTotal)} / ${BC_EI_BASE_MAX_SELF_DECLARED} pts`
              : `Max ${BC_EI_BASE_MAX_SELF_DECLARED} pts`}
          </Badge>
        </div>

        {/* 5.1 (A) Experience & Business Ownership */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <Briefcase className="h-4 w-4 shrink-0 text-accent/90" />
                5.1 (A) Experience &amp; Business Ownership
              </CardTitle>
              {renderSectionBadge(
                b.experienceAndOwnershipTotal,
                BC_EI_BASE_SECTION_MAX.experienceAndOwnership,
                BC_EI_BASE_SECTION_MIN.experience
              )}
            </div>
            <CardDescription>
              Non-duplicated experience over the last 10 years. Minimum 8 points required in
              Experience (excluding the 100% ownership bonus).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 px-6 pb-6 sm:px-8 sm:pb-8">
            <FieldSelect<BcEiOwnerManagerExp>
              label="Active business owner-manager experience (10%+ ownership)"
              value={input.ownerManagerExp}
              options={BC_EI_OWNER_MANAGER_EXP_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ ownerManagerExp: v })}
              tooltip={EXPERIENCE_TOOLTIP}
            />

            <FieldSelect<BcEiSeniorManagerExp>
              label="Senior manager work experience (TEER 0 or 1, supervising 3+ FTEs)"
              value={input.seniorManagerExp}
              options={BC_EI_SENIOR_MANAGER_EXP_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ seniorManagerExp: v })}
              hint="Combined owner-manager + senior manager experience is capped at 20 pts."
            />

            {(input.ownerManagerExp !== "" || input.seniorManagerExp !== "") &&
              livePreview.breakdown.experienceCombinedPoints <
                BC_EI_BASE_SECTION_MIN.experience && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    Experience score is currently{" "}
                    <strong>{livePreview.breakdown.experienceCombinedPoints} pts</strong>.
                    You need at least <strong>8 pts</strong> in Experience to qualify (the
                    +4 ownership bonus does not count toward this minimum).
                  </span>
                </div>
              )}

            <YesNoRow
              id="ei-ownership-bonus"
              label="Have you held 100% ownership of a business for at least 36 of the past 60 months?"
              pointsBadge="+4 pts"
              checked={input.has100PercentOwnership36Of60Months}
              onCheckedChange={(checked) =>
                updateInput({ has100PercentOwnership36Of60Months: checked })
              }
              description="The 100% ownership may be shared between you, your spouse/common-law partner, and/or dependent child(ren). Also satisfies the Education eligibility requirement."
            />
          </CardContent>
        </Card>

        {/* 5.1 (B) Personal Net Worth */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <Wallet className="h-4 w-4 shrink-0 text-accent/90" />
                5.1 (B) Personal Net Worth
              </CardTitle>
              {renderSectionBadge(
                b.netWorthTotal,
                BC_EI_BASE_SECTION_MAX.netWorth,
                BC_EI_BASE_SECTION_MIN.netWorth
              )}
            </div>
            <CardDescription>
              Legally obtained and verifiable net worth in CAD, including spouse/partner and
              dependent children. Minimum 5 points required.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 px-6 pb-6 sm:px-8 sm:pb-8">
            <FieldSelect<BcEiCurrentAssets>
              label="Total current assets (cash and liquid funds)"
              value={input.currentAssets}
              options={BC_EI_CURRENT_ASSETS_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ currentAssets: v })}
              tooltip={NET_WORTH_TOOLTIP}
              hint="Bank deposits, stocks, bonds, term deposits redeemable within 12 months."
            />

            <FieldSelect<BcEiPersonalNetWorth>
              label="Total personal net worth (all assets minus liabilities)"
              value={input.personalNetWorth}
              options={BC_EI_PERSONAL_NET_WORTH_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ personalNetWorth: v })}
              hint="Minimum $600,000 CAD total net worth required."
            />
          </CardContent>
        </Card>

        {/* 5.1 (C) Total Personal Investment */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <DollarSign className="h-4 w-4 shrink-0 text-accent/90" />
                5.1 (C) Total Personal Investment
              </CardTitle>
              {renderSectionBadge(
                b.totalPersonalInvestmentTotal,
                BC_EI_BASE_SECTION_MAX.totalPersonalInvestment,
                BC_EI_BASE_SECTION_MIN.totalPersonalInvestment
              )}
            </div>
            <CardDescription>
              Proposed total personal investment for the business (CAD). Minimum 8 points
              required.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-6 pb-6 sm:px-8 sm:pb-8">
            <FieldSelect<BcEiTotalPersonalInvestment>
              label="Proposed total personal investment"
              value={input.totalPersonalInvestment}
              options={BC_EI_TOTAL_INVESTMENT_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ totalPersonalInvestment: v })}
              hint="May differ from Eligible Personal Investment scored in Part 5.2(B)(c). Personal funds only."
            />
          </CardContent>
        </Card>

        {/* 5.1 (D) Jobs Created / Maintained */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <Users className="h-4 w-4 shrink-0 text-accent/90" />
                5.1 (D) Jobs Created / Maintained
              </CardTitle>
              {renderSectionBadge(
                b.jobsTotal,
                BC_EI_BASE_SECTION_MAX.jobs,
                BC_EI_BASE_SECTION_MIN.jobs
              )}
            </div>
            <CardDescription>
              Proposed full-time equivalent (FTE) jobs for Canadian citizens or permanent
              residents. Minimum 4 points (at least 1 FTE) required.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-6 pb-6 sm:px-8 sm:pb-8">
            <FieldSelect<BcEiFteJobs>
              label="Total proposed FTE jobs (created + maintained if purchasing existing)"
              value={input.fteJobs}
              options={BC_EI_FTE_JOBS_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ fteJobs: v })}
              tooltip={FTE_TOOLTIP}
              hint="If partnering with a co-registrant, include only the FTEs you will personally create/maintain."
            />
          </CardContent>
        </Card>

        {/* 5.1 (E) B.C. Development Region */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <MapPin className="h-4 w-4 shrink-0 text-accent/90" />
                5.1 (E) B.C. Development Region
              </CardTitle>
              {renderSectionBadge(
                b.developmentRegionTotal,
                BC_EI_BASE_SECTION_MAX.developmentRegion
              )}
            </div>
            <CardDescription>
              You must work at the primary place of business and reside within 50 km of it.
              No minimum score required for this section.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-6 pb-6 sm:px-8 sm:pb-8">
            <div
              role="group"
              aria-label="B.C. Development Region"
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              {BC_EI_DEVELOPMENT_REGION_OPTIONS.map((opt) => {
                const selected = input.developmentRegion === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updateInput({ developmentRegion: opt.value })}
                    className={`rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                      selected
                        ? "border-accent/60 bg-accent/10"
                        : "border-border/70 bg-card/50 hover:border-accent/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-medium text-foreground leading-snug">
                        {opt.label}
                      </span>
                      <Badge
                        variant={selected ? "secondary" : "outline"}
                        className="text-xs font-normal tabular-nums shrink-0"
                      >
                        {opt.points} pts
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                      {opt.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* 5.1 (F) Adaptability Factors */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <Globe className="h-4 w-4 shrink-0 text-accent/90" />
                5.1 (F) Adaptability Factors
              </CardTitle>
              {renderSectionBadge(
                b.adaptabilityTotal,
                BC_EI_BASE_SECTION_MAX.adaptability
              )}
            </div>
            <CardDescription>
              Language proficiency, education, age, exploratory visits, and Canadian
              experience. No minimum section score (except Education eligibility rule).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8">
            {/* (i) Language */}
            <div className="space-y-3">
              <Label
                id="ei-language"
                className="text-sm font-normal text-foreground/90 block leading-snug"
              >
                Language proficiency (English or French)
              </Label>
              <div
                role="group"
                aria-labelledby="ei-language"
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
              >
                {BC_EI_LANGUAGE_OPTIONS.map((opt) => {
                  const selected = input.languageProficiency === opt.value;
                  return (
                    <Button
                      key={opt.value}
                      type="button"
                      variant={selected ? "accentSoft" : "outline"}
                      aria-pressed={selected}
                      onClick={() => updateInput({ languageProficiency: opt.value })}
                      className={`h-auto min-h-10 py-2 text-sm whitespace-normal leading-tight ${
                        selected ? "font-medium" : "font-normal"
                      }`}
                    >
                      {opt.shortLabel} ({opt.points} pts)
                    </Button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">
                If claiming language points at registration, valid test results (within 24
                months) must be uploaded. CLB 4 is mandatory at the Final Report stage.
              </p>

              <Collapsible open={langTableOpen} onOpenChange={setLangTableOpen}>
                <CollapsibleTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-auto px-2 py-1 text-xs text-muted-foreground hover:text-foreground gap-1.5"
                  >
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${
                        langTableOpen ? "rotate-180" : ""
                      }`}
                    />
                    View minimum CLB 4 test scores (Section 2.1(C))
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="pt-2">
                  <div className="rounded-lg border overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Test</TableHead>
                          <TableHead>Listening</TableHead>
                          <TableHead>Reading</TableHead>
                          <TableHead>Writing</TableHead>
                          <TableHead>Speaking</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {BC_EI_MINIMUM_LANGUAGE_SCORES.map((row) => (
                          <TableRow key={row.test}>
                            <TableCell className="text-xs font-medium">{row.test}</TableCell>
                            <TableCell className="text-xs tabular-nums">
                              {row.listening}
                            </TableCell>
                            <TableCell className="text-xs tabular-nums">
                              {row.reading}
                            </TableCell>
                            <TableCell className="text-xs tabular-nums">
                              {row.writing}
                            </TableCell>
                            <TableCell className="text-xs tabular-nums">
                              {row.speaking}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>

            {/* (ii) Education */}
            <div className="space-y-3">
              <FieldSelect<BcEiEducationLevel>
                label="Highest level of completed education"
                value={input.educationLevel}
                options={BC_EI_EDUCATION_OPTIONS.map((o) => ({
                  value: o.value,
                  label: `${o.label} (${o.points} pts)`,
                }))}
                onChange={(v) => updateInput({ educationLevel: v })}
                hint="Language training (such as ESL) does not qualify as post-secondary education."
              />
              {showEducationIneligibleHint && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-sm text-destructive flex items-start gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    Secondary school or less (0 pts) is ineligible to register unless you
                    have at least 36 months of active management with 100% ownership in the
                    last 60 months (check &ldquo;Yes&rdquo; in Section 5.1 (A) if
                    applicable).
                  </span>
                </div>
              )}
            </div>

            {/* (iv) Age */}
            <FieldSelect<BcEiAgeBand>
              label="Age"
              value={input.ageBand}
              options={BC_EI_AGE_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ ageBand: v })}
              hint="No age limits apply, though age awards points during registration."
            />

            {/* (iii) Exploratory Visits */}
            <FieldSelect<BcEiExploratoryVisit>
              label="Previous business exploratory visit(s) to B.C."
              value={input.exploratoryVisit}
              options={BC_EI_EXPLORATORY_VISIT_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ exploratoryVisit: v })}
              hint="Evidence of cities visited and entry/exit dates is required if invited to apply."
            />

            {/* (v) Canadian Experience */}
            <YesNoRow
              id="ei-canadian-exp"
              label="Canadian work, business, or full-time study experience (12+ consecutive months)"
              pointsBadge="+8 pts"
              checked={input.hasCanadianExperience12Months}
              onCheckedChange={(checked) =>
                updateInput({ hasCanadianExperience12Months: checked })
              }
              description="Obtained in Canada within the last 10 years on a valid work or study permit (minimum 2 consecutive semesters for study; excludes ESL/language training)."
            />
          </CardContent>
        </Card>
      </div>

      {/* ─── Part 5.2: Business Concept Scoring (Max 80, Min 40) ────────────── */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2.5">
          <h2 className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
            Part 5.2: Business Concept Scoring (Self-Estimate)
          </h2>
          <Badge variant="outline" className="text-xs font-normal tabular-nums">
            {hasCalculated
              ? `${formatBcEiScore(result.businessConceptTotal)} / ${BC_EI_BASE_MAX_BUSINESS_CONCEPT} pts · min ${BC_EI_BASE_MIN_BUSINESS_CONCEPT}`
              : `Max ${BC_EI_BASE_MAX_BUSINESS_CONCEPT} pts · min ${BC_EI_BASE_MIN_BUSINESS_CONCEPT}`}
          </Badge>
        </div>

        <div className="rounded-xl border border-border/70 bg-muted/30 px-4 py-3 text-sm flex items-start gap-3">
          <Info className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" aria-hidden />
          <p className="text-muted-foreground leading-relaxed">
            In an actual registration, the{" "}
            <strong className="text-foreground">BC PNP scores the Business Concept</strong>{" "}
            section separately within approximately 6 weeks of submission. Use the official
            rubrics below to estimate your score. Minimum{" "}
            <strong className="text-foreground">40 / 80 points</strong> required to enter
            the qualified pool.
          </p>
        </div>

        {/* 5.2 (B) Commercial Viability */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <Building2 className="h-4 w-4 shrink-0 text-accent/90" />
                5.2 (B) Commercial Viability
              </CardTitle>
              {renderSectionBadge(
                b.commercialViabilityTotal,
                BC_EI_BASE_SECTION_MAX.commercialViability
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8">
            {/* Business Model (1 / 5 / 10) */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5">
                <Label
                  id="ei-business-model"
                  className="text-sm font-normal text-foreground/90 leading-snug"
                >
                  (a) Business model
                </Label>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex text-muted-foreground hover:text-foreground"
                        aria-label="Business model rubric info"
                      >
                        <HelpCircle className="h-4 w-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-sm text-left">
                      {BUSINESS_MODEL_TOOLTIP}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <div
                role="group"
                aria-labelledby="ei-business-model"
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
              >
                {BC_EI_BUSINESS_MODEL_OPTIONS.map((opt) => {
                  const selected = input.businessModel === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        updateInput({ businessModel: opt.value as BcEiBusinessModel })
                      }
                      className={`rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                        selected
                          ? "border-accent/60 bg-accent/10"
                          : "border-border/70 bg-card/50 hover:border-accent/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-foreground">
                          {opt.label}
                        </span>
                        <Badge
                          variant={selected ? "secondary" : "outline"}
                          className="text-xs font-normal tabular-nums shrink-0"
                        >
                          {opt.points} pts
                        </Badge>
                      </div>
                      <p className="mt-1.5 text-xs text-muted-foreground leading-snug">
                        {opt.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Market & Products/Services (1 / 4) */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5">
                <Label
                  id="ei-market-product"
                  className="text-sm font-normal text-foreground/90 leading-snug"
                >
                  (b) Market and products / services
                </Label>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex text-muted-foreground hover:text-foreground"
                        aria-label="Market and products rubric info"
                      >
                        <HelpCircle className="h-4 w-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-sm text-left">
                      {MARKET_PRODUCT_TOOLTIP}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <div
                role="group"
                aria-labelledby="ei-market-product"
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
              >
                {BC_EI_MARKET_PRODUCT_OPTIONS.map((opt) => {
                  const selected = input.marketProduct === opt.value;
                  return (
                    <Button
                      key={opt.value}
                      type="button"
                      variant={selected ? "accentSoft" : "outline"}
                      aria-pressed={selected}
                      onClick={() =>
                        updateInput({ marketProduct: opt.value as BcEiMarketProduct })
                      }
                      className={`h-auto min-h-11 py-2.5 px-4 text-left justify-between gap-3 whitespace-normal ${
                        selected ? "font-medium" : "font-normal"
                      }`}
                    >
                      <span className="text-xs sm:text-sm font-medium leading-snug">
                        {opt.label}
                      </span>
                      <Badge variant="secondary" className="text-xs tabular-nums shrink-0">
                        {opt.points} pts
                      </Badge>
                    </Button>
                  );
                })}
              </div>
            </div>

            {/* Eligible Personal Investment (0–4, min 1) */}
            <FieldSelect<BcEiEligibleInvestment>
              label="(c) Eligible personal investment (min 1 pt required)"
              value={input.eligibleInvestment}
              options={BC_EI_ELIGIBLE_INVESTMENT_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ eligibleInvestment: v })}
              tooltip={ELIGIBLE_INVESTMENT_TOOLTIP}
              hint="Personal funds only — external financing, mortgages, and loans do not count."
            />

            {/* Assessment of Proposed Personal Investment (0 / 4 / 6) */}
            <FieldSelect<BcEiInvestmentAssessment>
              label="(d) Assessment of proposed personal investment"
              value={input.investmentAssessment}
              options={BC_EI_INVESTMENT_ASSESSMENT_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ investmentAssessment: v })}
              tooltip={INVESTMENT_ASSESSMENT_TOOLTIP}
            />

            {/* Ownership Percentage (4 / 3 / 0) */}
            <FieldSelect<BcEiOwnershipPercentage>
              label="(e) Proposed ownership percentage"
              value={input.ownershipPercentage}
              options={BC_EI_OWNERSHIP_PERCENTAGE_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ ownershipPercentage: v })}
              hint="Points are only awarded for a controlling interest (more than 50%)."
            />

            {/* Risk Factors (0 or 2) */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-sm font-normal text-foreground/90 leading-snug">
                  (f) Risk factors
                </Label>
                <Badge
                  variant={hasAnyRiskFactor ? "outline" : "secondary"}
                  className="text-xs tabular-nums"
                >
                  {hasAnyRiskFactor ? "0 / 2 pts (risk factor applies)" : "+2 / 2 pts"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Answer &ldquo;No&rdquo; to all three to earn 2 points. If any applies, this
                factor scores 0 points.
              </p>
              <div className="space-y-2.5">
                <YesNoRow
                  id="ei-risk-external"
                  label="Proposing external financing?"
                  pointsBadge={input.riskExternalFinancing ? "0 pts" : "OK"}
                  checked={input.riskExternalFinancing}
                  onCheckedChange={(checked) =>
                    updateInput({ riskExternalFinancing: checked })
                  }
                  description="External loans, mortgages, or partner financing beyond personal funds."
                />
                <YesNoRow
                  id="ei-risk-50-pnw"
                  label="Proposing to invest more than 50% of your personal net worth?"
                  pointsBadge={input.riskOver50PercentPnw ? "0 pts" : "OK"}
                  checked={input.riskOver50PercentPnw}
                  onCheckedChange={(checked) =>
                    updateInput({ riskOver50PercentPnw: checked })
                  }
                  description="Based on total proposed personal investment vs. total declared net worth."
                />
                <YesNoRow
                  id="ei-risk-coregistrant"
                  label="Proposing to partner with a BC PNP co-registrant?"
                  pointsBadge={input.riskCoRegistrant ? "0 pts" : "OK"}
                  checked={input.riskCoRegistrant}
                  onCheckedChange={(checked) =>
                    updateInput({ riskCoRegistrant: checked })
                  }
                  description="Both co-registrants must register within 30 days and receive the lowest score of the pair."
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 5.2 (C) Transferability of Skills */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <Award className="h-4 w-4 shrink-0 text-accent/90" />
                5.2 (C) Transferability of Skills
              </CardTitle>
              {renderSectionBadge(
                b.transferabilityTotal,
                BC_EI_BASE_SECTION_MAX.transferabilityOfSkills
              )}
            </div>
            <CardDescription className="text-xs sm:text-[13px] leading-relaxed">
              Similarity of your past 10 years of experience to the proposed B.C. business
              using NAICS codes:{" "}
              <span className="font-medium text-foreground">Direct</span> = same first 4 digits ·{" "}
              <span className="font-medium text-foreground">Related</span> = same first 3 digits.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 px-6 pb-6 sm:px-8 sm:pb-8">
            <FieldSelect<BcEiTransferOwnerExp>
              label="(a) Business owner-manager experience (last 10 years)"
              value={input.transferOwnerExp}
              options={BC_EI_TRANSFER_OWNER_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ transferOwnerExp: v })}
            />

            <FieldSelect<BcEiTransferSeniorExp>
              label="(b) Senior manager work experience (under 10% ownership, last 10 years)"
              value={input.transferSeniorExp}
              options={BC_EI_TRANSFER_SENIOR_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ transferSeniorExp: v })}
            />

            <div className="rounded-lg border bg-muted/40 px-4 py-3 text-sm space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  Combined formula preview:
                </span>
                <span className="font-medium tabular-nums text-foreground">
                  {formatBcEiScore(liveTransferCalc.total)} /{" "}
                  {BC_EI_BASE_SECTION_MAX.transferabilityOfSkills} pts
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {liveTransferCalc.usedWorkOnlyOverride
                  ? `Senior manager only (${liveTransferCalc.seniorPoints} pts) exceeds combined total (${liveTransferCalc.ownerPoints} + 50% × ${liveTransferCalc.seniorPoints} = ${formatBcEiScore(liveTransferCalc.combinedRaw)}), so work-only score applies.`
                  : `(${liveTransferCalc.ownerPoints} owner pts) + (50% × ${liveTransferCalc.seniorPoints} senior pts) = ${formatBcEiScore(liveTransferCalc.combinedRaw)}${liveTransferCalc.combinedRaw > 15 ? " (capped at 15)" : ""}.`}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* 5.2 (D) Economic Benefits */}
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                <TrendingUp className="h-4 w-4 shrink-0 text-accent/90" />
                5.2 (D) Economic Benefits
              </CardTitle>
              {renderSectionBadge(
                b.economicBenefitsTotal,
                BC_EI_BASE_SECTION_MAX.economicBenefits
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8">
            {/* (a) Key Sectors & Significant Economic Benefits */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Label className="text-sm font-normal text-foreground/90 leading-snug">
                    (a) Key sectors &amp; significant economic benefits
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    None = 3 pts · 1 key sector <em>or</em> 1+ benefit = 10 pts · 1+ key
                    sector &amp; 1 benefit = 16 pts · 1+ key sector &amp; 2+ benefits = 23
                    pts.
                  </p>
                </div>
                <Badge variant="secondary" className="text-xs font-normal tabular-nums shrink-0">
                  {liveKeySectorPts} / 23 pts
                </Badge>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    Key Sectors ({input.keySectors.length} selected)
                  </p>
                  {input.keySectors.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-auto px-2 py-0.5 text-xs text-muted-foreground"
                      onClick={() => updateInput({ keySectors: [] })}
                    >
                      Clear
                    </Button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {BC_EI_KEY_SECTORS.map((sector) => {
                    const selected = input.keySectors.includes(sector.id);
                    return (
                      <Button
                        key={sector.id}
                        type="button"
                        size="sm"
                        variant={selected ? "accentSoft" : "outline"}
                        aria-pressed={selected}
                        onClick={() => toggleListItem("keySectors", sector.id)}
                        className="h-auto py-1.5 px-3 text-xs whitespace-normal text-left"
                      >
                        {sector.label}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    Significant Economic Benefits ({input.significantBenefits.length}{" "}
                    selected)
                  </p>
                  {input.significantBenefits.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-auto px-2 py-0.5 text-xs text-muted-foreground"
                      onClick={() => updateInput({ significantBenefits: [] })}
                    >
                      Clear
                    </Button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {BC_EI_SIGNIFICANT_ECONOMIC_BENEFITS.map((benefit) => {
                    const selected = input.significantBenefits.includes(benefit.id);
                    return (
                      <button
                        key={benefit.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleListItem("significantBenefits", benefit.id)}
                        className={`rounded-xl border px-3.5 py-2.5 text-left text-xs sm:text-sm transition-colors flex items-start gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                          selected
                            ? "border-accent/60 bg-accent/10 text-foreground"
                            : "border-border/70 bg-card/50 text-muted-foreground hover:border-accent/40 hover:text-foreground"
                        }`}
                      >
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 mt-0.5 ${
                            selected ? "text-accent" : "text-muted-foreground/40"
                          }`}
                        />
                        <span className="leading-snug">{benefit.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* (b) Jobs Assessment */}
            <FieldSelect<BcEiJobsAssessment>
              label="(b) Jobs assessment (min 1 pt required)"
              value={input.jobsAssessment}
              options={BC_EI_JOBS_ASSESSMENT_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ jobsAssessment: v })}
              tooltip={JOBS_ASSESSMENT_TOOLTIP}
            />

            {/* (c) High-Skilled Jobs */}
            <FieldSelect<BcEiHighSkilledJobs>
              label="(c) High-skilled jobs (NOC TEER 0 or 1)"
              value={input.highSkilledJobs}
              options={BC_EI_HIGH_SKILLED_JOBS_OPTIONS.map((o) => ({
                value: o.value,
                label: `${o.label} (${o.points} pts)`,
              }))}
              onChange={(v) => updateInput({ highSkilledJobs: v })}
              tooltip={HIGH_SKILLED_JOBS_TOOLTIP}
            />
          </CardContent>
        </Card>
      </div>

      {/* ─── Actions ────────────────────────────────────────────────────────── */}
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

      {/* ─── Results Card ───────────────────────────────────────────────────── */}
      {hasCalculated && (
        <Card className="border-primary/50 rounded-2xl shadow-sm">
          <CardHeader className="px-6 pt-6 sm:px-8 sm:pt-8">
            <CardTitle className="text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
              Your estimated BC Entrepreneur – Base score
            </CardTitle>
            <CardDescription className="text-xs sm:text-[13px] leading-relaxed">
              Registration score breakdown (max 200 points)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8">
            <div className="text-center space-y-3">
              <div>
                <p className="text-4xl sm:text-5xl font-semibold tracking-tight text-foreground tabular-nums">
                  {formatBcEiScore(result.totalScore)}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  / {result.maxScore} points
                </p>
                <CalculatorEstimateDisclaimer className="justify-center mt-2" />
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                <Badge variant="outline" className="tabular-nums">
                  Self-Declared: {formatBcEiScore(result.selfDeclaredTotal)} /{" "}
                  {BC_EI_BASE_MAX_SELF_DECLARED}
                </Badge>
                <Badge
                  variant={
                    result.businessConceptTotal >= BC_EI_BASE_MIN_BUSINESS_CONCEPT
                      ? "outline"
                      : "destructive"
                  }
                  className="tabular-nums"
                >
                  Business Concept: {formatBcEiScore(result.businessConceptTotal)} /{" "}
                  {BC_EI_BASE_MAX_BUSINESS_CONCEPT} (min {BC_EI_BASE_MIN_BUSINESS_CONCEPT})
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

            {/* Qualified Pool Status Banner */}
            {result.qualifiesForPool ? (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                <div className="space-y-1 text-sm">
                  <p className="font-medium text-foreground">
                    Meets Qualified Pool Minimums
                  </p>
                  <p className="text-muted-foreground leading-relaxed">
                    Your estimated score meets all section minimums, the 40-point Business
                    Concept minimum, and the 115-point overall minimum. Registrations remain
                    in the qualified pool for up to 180 days.
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-destructive font-medium text-sm">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    Does Not Qualify ({result.disqualificationReasons.length}{" "}
                    {result.disqualificationReasons.length === 1 ? "issue" : "issues"})
                  </span>
                </div>
                <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-destructive/95">
                  {result.disqualificationReasons.map((reason) => (
                    <li key={reason.section}>
                      <strong>{reason.section}:</strong> {reason.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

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

            {/* Itemized Breakdown */}
            <div className="space-y-4">
              <div className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground pb-1">
                  Part 5.1 — Self-Declared Scores (Max 120)
                </p>
                <BreakdownItem
                  label="Experience & Business Ownership"
                  points={b.experienceAndOwnershipTotal}
                  maxPoints={BC_EI_BASE_SECTION_MAX.experienceAndOwnership}
                />
                <BreakdownItem
                  label="Combined Experience (owner + senior, capped at 20)"
                  points={b.experienceCombinedPoints}
                  maxPoints={BC_EI_BASE_SECTION_MAX.experience}
                  minPoints={BC_EI_BASE_SECTION_MIN.experience}
                  indented
                />
                <BreakdownItem
                  label="100% ownership (36 of last 60 months)"
                  points={b.ownershipBonusPoints}
                  indented
                />

                <BreakdownItem
                  label="Personal Net Worth"
                  points={b.netWorthTotal}
                  maxPoints={BC_EI_BASE_SECTION_MAX.netWorth}
                  minPoints={BC_EI_BASE_SECTION_MIN.netWorth}
                />
                <BreakdownItem
                  label="Current assets (cash & liquid)"
                  points={b.currentAssetsPoints}
                  indented
                />
                <BreakdownItem
                  label="Total personal net worth"
                  points={b.personalNetWorthPoints}
                  indented
                />

                <BreakdownItem
                  label="Total Personal Investment"
                  points={b.totalPersonalInvestmentTotal}
                  maxPoints={BC_EI_BASE_SECTION_MAX.totalPersonalInvestment}
                  minPoints={BC_EI_BASE_SECTION_MIN.totalPersonalInvestment}
                />

                <BreakdownItem
                  label="Jobs Created / Maintained"
                  points={b.jobsTotal}
                  maxPoints={BC_EI_BASE_SECTION_MAX.jobs}
                  minPoints={BC_EI_BASE_SECTION_MIN.jobs}
                />

                <BreakdownItem
                  label="B.C. Development Region"
                  points={b.developmentRegionTotal}
                  maxPoints={BC_EI_BASE_SECTION_MAX.developmentRegion}
                />

                <BreakdownItem
                  label="Adaptability Factors"
                  points={b.adaptabilityTotal}
                  maxPoints={BC_EI_BASE_SECTION_MAX.adaptability}
                />
                <BreakdownItem
                  label="Language proficiency"
                  points={b.languagePoints}
                  indented
                />
                <BreakdownItem label="Education level" points={b.educationPoints} indented />
                <BreakdownItem label="Age" points={b.agePoints} indented />
                <BreakdownItem
                  label="Business exploratory visits"
                  points={b.exploratoryVisitPoints}
                  indented
                />
                <BreakdownItem
                  label="Canadian work/business/study (12+ mo)"
                  points={b.canadianExperiencePoints}
                  indented
                />
              </div>

              <div className="space-y-1 pt-2">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground pb-1">
                  Part 5.2 — Business Concept Scoring (Max 80 · Min 40)
                </p>
                <BreakdownItem
                  label="Commercial Viability"
                  points={b.commercialViabilityTotal}
                  maxPoints={BC_EI_BASE_SECTION_MAX.commercialViability}
                />
                <BreakdownItem
                  label="Business model"
                  points={b.businessModelPoints}
                  indented
                />
                <BreakdownItem
                  label="Market & products / services"
                  points={b.marketProductPoints}
                  indented
                />
                <BreakdownItem
                  label="Eligible personal investment"
                  points={b.eligibleInvestmentPoints}
                  maxPoints={BC_EI_BASE_SECTION_MAX.eligibleInvestment}
                  minPoints={BC_EI_BASE_SECTION_MIN.eligibleInvestment}
                  indented
                />
                <BreakdownItem
                  label="Assessment of proposed personal investment"
                  points={b.investmentAssessmentPoints}
                  indented
                />
                <BreakdownItem
                  label="Ownership percentage"
                  points={b.ownershipPercentagePoints}
                  indented
                />
                <BreakdownItem
                  label="Risk factors"
                  points={b.riskFactorsPoints}
                  indented
                />

                <BreakdownItem
                  label={
                    b.transferUsedWorkOnlyOverride
                      ? "Transferability of Skills (senior-only override)"
                      : "Transferability of Skills"
                  }
                  points={b.transferabilityTotal}
                  maxPoints={BC_EI_BASE_SECTION_MAX.transferabilityOfSkills}
                />
                <BreakdownItem
                  label="Business owner-manager (raw)"
                  points={b.transferOwnerPoints}
                  indented
                />
                <BreakdownItem
                  label="Senior manager (raw, weighted 50% in formula)"
                  points={b.transferSeniorPoints}
                  indented
                />

                <BreakdownItem
                  label="Economic Benefits"
                  points={b.economicBenefitsTotal}
                  maxPoints={BC_EI_BASE_SECTION_MAX.economicBenefits}
                />
                <BreakdownItem
                  label="Key sectors & significant economic benefits"
                  points={b.keySectorBenefitPoints}
                  indented
                />
                <BreakdownItem
                  label="Jobs assessment"
                  points={b.jobsAssessmentPoints}
                  maxPoints={BC_EI_BASE_SECTION_MAX.jobsAssessment}
                  minPoints={BC_EI_BASE_SECTION_MIN.jobsAssessment}
                  indented
                />
                <BreakdownItem
                  label="High-skilled jobs (NOC TEER 0 or 1)"
                  points={b.highSkilledJobsPoints}
                  indented
                />
              </div>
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

      {/* ─── Reference Card: Ineligible Businesses (2.3(B)) ─────────────────── */}
      <Card className="shadow-sm rounded-2xl border-border/60">
        <Collapsible open={ineligibleOpen} onOpenChange={setIneligibleOpen}>
          <CardHeader className="px-6 py-5 sm:px-8">
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 text-left"
              >
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <FileWarning className="h-4 w-4 shrink-0 text-accent/90" />
                    Section 2.3(B): Ineligible Businesses
                  </CardTitle>
                  <CardDescription>
                    Proposed businesses disqualified under the BC PNP EI – Base stream.
                  </CardDescription>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                    ineligibleOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </CollapsibleTrigger>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="px-6 pb-6 sm:px-8 sm:pb-8 pt-0">
              <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {BC_EI_INELIGIBLE_BUSINESSES.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      {/* ─── Reference Card: Minimum Language Test Scores (2.1(C)) ──────────── */}
      <Card className="shadow-sm rounded-2xl border-border/60">
        <Collapsible open={langRefOpen} onOpenChange={setLangRefOpen}>
          <CardHeader className="px-6 py-5 sm:px-8">
            <CollapsibleTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 text-left"
              >
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <Languages className="h-4 w-4 shrink-0 text-accent/90" />
                    Section 2.1(C): Minimum Language Test Scores (CLB 4)
                  </CardTitle>
                  <CardDescription>
                    Valid for 24 months from issuance. Required in all four competencies by
                    the Final Report stage.
                  </CardDescription>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                    langRefOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </CollapsibleTrigger>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="px-6 pb-6 sm:px-8 sm:pb-8 pt-0">
              <div className="rounded-lg border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Test</TableHead>
                      <TableHead>Listening</TableHead>
                      <TableHead>Reading</TableHead>
                      <TableHead>Writing</TableHead>
                      <TableHead>Speaking</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {BC_EI_MINIMUM_LANGUAGE_SCORES.map((row) => (
                      <TableRow key={row.test}>
                        <TableCell className="text-xs sm:text-sm font-medium">
                          {row.test}
                        </TableCell>
                        <TableCell className="text-xs sm:text-sm tabular-nums">
                          {row.listening}
                        </TableCell>
                        <TableCell className="text-xs sm:text-sm tabular-nums">
                          {row.reading}
                        </TableCell>
                        <TableCell className="text-xs sm:text-sm tabular-nums">
                          {row.writing}
                        </TableCell>
                        <TableCell className="text-xs sm:text-sm tabular-nums">
                          {row.speaking}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>
    </div>
  );
}
