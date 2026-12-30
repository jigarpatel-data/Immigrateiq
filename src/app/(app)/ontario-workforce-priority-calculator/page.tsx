"use client";

import { useState, useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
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
  calculateOntarioWorkforcePriority,
  clbLevelLabel,
  deriveOwpsClbLevelFromAbilities,
  normalizeOwpsEarningsHistory,
  resolveOwpsClbLevel,
  type OntarioWorkforcePriorityInput,
  type OntarioWorkforcePriorityOutput,
  type OwpsApplicantType,
  type OwpsNocTeer,
  type OwpsNocCategory,
  type OwpsWageRange,
  type OwpsJobOfferTenure,
  type OwpsOntarioGeneralWork,
  type OwpsMedicalPractice,
  type OwpsEarningsHistory,
  type OwpsLegalStatus,
  type OwpsEducationLevel,
  type OwpsCanadianCredentials,
  type OwpsClbAbility,
  type OwpsOfficialLanguages,
  type OwpsRegion,
  OWPS_MAX_SCORE_JOB_OFFER,
} from "@/lib/ontario-workforce-priority";
import {
  APPLICANT_TYPE_OPTIONS,
  NOC_TEER_OPTIONS,
  NOC_CATEGORY_OPTIONS,
  WAGE_OPTIONS,
  JOB_OFFER_TENURE_OPTIONS,
  ONTARIO_GENERAL_WORK_OPTIONS,
  MEDICAL_PRACTICE_OPTIONS,
  EARNINGS_OPTIONS,
  LEGAL_STATUS_OPTIONS,
  EDUCATION_OPTIONS,
  CANADIAN_CREDENTIALS_OPTIONS,
  OFFICIAL_LANGUAGES_OPTIONS,
  REGION_OPTIONS,
} from "@/lib/owps-interview-schema";
import {
  getOntarioWorkforcePriorityScoreOnce,
  saveOntarioWorkforcePriorityScore,
} from "@/lib/ontario-workforce-priority-storage";
import { setDashboardCardVisible, subscribeDashboardPreferences } from "@/lib/dashboard-preferences";
import { OwpsNocPicker } from "@/components/owps-noc-picker";
import {
  OwpsLanguageScoreFields,
  applyTestScoresToClbAbilities,
  type OwpsLanguageEntryValue,
} from "@/components/owps-language-score-fields";
import { OwpsScoreAssistantChat } from "@/components/owps-score-assistant-chat";
import { CalculatorEstimateDisclaimer } from "@/components/calculator-estimate-disclaimer";
import type { OwpsNocLookupMatch } from "@/lib/owps-noc-lookup";
import { useAuth } from "@/hooks/use-auth";
import { usePrimaryOccupation } from "@/hooks/use-primary-occupation";
import { useToast } from "@/hooks/use-toast";
import {
  Briefcase,
  GraduationCap,
  HelpCircle,
  Languages,
  LayoutDashboard,
  Loader2,
  MapPin,
  RotateCcw,
  Save,
} from "lucide-react";

const defaultInput: OntarioWorkforcePriorityInput = {
  applicantType: "",
  nocTeer: "",
  nocCategory: "",
  wageRange: "",
  jobOfferTenure: "",
  ontarioGeneralWork: "",
  medicalPractice: "",
  earningsHistory: "",
  legalStatus: "",
  educationLevel: "",
  canadianCredentials: "",
  clbReading: "",
  clbWriting: "",
  clbListening: "",
  clbSpeaking: "",
  clbLevel: "",
  officialLanguages: "",
  region: "",
};

const defaultLangEntry: OwpsLanguageEntryValue = {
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
  nocTeer: 0,
  nocCategory: 0,
  wage: 0,
  ontarioWork: 0,
  earningsHistory: 0,
  legalStatus: 0,
  education: 0,
  canadianCredentials: 0,
  officialLanguage: 0,
  knowledgeOfLanguages: 0,
  regionalization: 0,
};

const initialResult: OntarioWorkforcePriorityOutput = {
  totalScore: 0,
  maxScore: OWPS_MAX_SCORE_JOB_OFFER,
  derivedClbLevel: null,
  lowestClb: null,
  breakdown: emptyBreakdown,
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
      <span className="text-sm font-medium tabular-nums text-foreground">
        {points} / {maxPoints}
      </span>
    </div>
  );
}

const REGIONALIZATION_TOOLTIP = (
  <>
    <p className="font-medium mb-2">Regional definitions:</p>
    <ul className="space-y-1.5 text-xs">
      <li>
        <strong>Northern Ontario</strong> – Muskoka, Haliburton, Nipissing, Parry Sound,
        Manitoulin, Sudbury, Greater Sudbury, Timiskaming, Cochrane, Algoma, Thunder Bay,
        Rainy River, Kenora
      </li>
      <li>
        <strong>Eastern Ontario</strong> – Frontenac, Hastings, Kawartha Lakes, Lanark, Leeds
        and Grenville, Lennox and Addington, Northumberland, Ottawa, Peterborough, Prescott
        and Russell, Prince Edward, Renfrew, Stormont, Dundas and Glengarry
      </li>
      <li>
        <strong>Central Ontario (excl. GTA)</strong> – Dufferin, Grey, Simcoe, Waterloo,
        Wellington
      </li>
      <li>
        <strong>Southwestern Ontario</strong> – Brant, Bruce, Chatham-Kent, Elgin, Essex,
        Haldimand-Norfolk, Hamilton, Huron, Lambton, Middlesex, Niagara, Oxford, Perth
      </li>
      <li>
        <strong>Inside GTA (except Toronto)</strong> – Durham, Halton, Peel, York
      </li>
      <li>
        <strong>Toronto</strong> – City of Toronto
      </li>
    </ul>
  </>
);

function FieldSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: T | "") => void;
  hint?: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-sm font-normal text-foreground/90 block leading-snug">
        {label}
      </Label>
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

export default function OntarioWorkforcePriorityCalculatorPage() {
  const [input, setInput] = useState<OntarioWorkforcePriorityInput>(defaultInput);
  const [langEntry, setLangEntry] = useState<OwpsLanguageEntryValue>(defaultLangEntry);
  const [result, setResult] = useState<OntarioWorkforcePriorityOutput>(initialResult);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hasCalculated, setHasCalculated] = useState(false);
  const [savedDocChecked, setSavedDocChecked] = useState(false);
  const [showOnDashboard, setShowOnDashboard] = useState(true);
  const { user } = useAuth();
  const { primaryOccupation } = usePrimaryOccupation();
  const autoFilledPrimaryRef = useRef(false);
  const { toast } = useToast();

  const isPhysician = input.applicantType === "physician";
  const isJobOffer = input.applicantType === "job_offer";
  const showGeneralOntarioWork =
    isJobOffer && input.jobOfferTenure === "under_6_or_not_in_position";

  useEffect(() => {
    if (!user) return;
    return subscribeDashboardPreferences(user.uid, (prefs) => {
      setShowOnDashboard(prefs.showOntarioWorkforcePriority);
    });
  }, [user]);

  useEffect(() => {
    const uid = user?.uid;
    if (!uid) {
      setSavedDocChecked(true);
      return;
    }

    let cancelled = false;
    setSavedDocChecked(false);
    void getOntarioWorkforcePriorityScoreOnce(uid).then((doc) => {
      if (cancelled) return;
      setSavedDocChecked(true);
      if (!doc) return;
      const loaded = { ...defaultInput, ...doc.input };
      loaded.earningsHistory = normalizeOwpsEarningsHistory(loaded.earningsHistory);
      // Migrate legacy single-band saves into per-ability fields for editing.
      if (
        loaded.clbLevel &&
        (loaded.clbReading === "" || loaded.clbReading == null) &&
        (loaded.clbWriting === "" || loaded.clbWriting == null)
      ) {
        const bandToAbility: Record<string, OwpsClbAbility> = {
          "9_plus": 9,
          "8": 8,
          "7": 7,
          "6": 6,
          "5_or_lower": 5,
        };
        const n = bandToAbility[loaded.clbLevel] ?? 5;
        loaded.clbReading = n;
        loaded.clbWriting = n;
        loaded.clbListening = n;
        loaded.clbSpeaking = n;
      }
      setInput(loaded);
      if (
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
        derivedClbLevel: doc.result.derivedClbLevel ?? null,
        lowestClb: doc.result.lowestClb ?? null,
        breakdown: { ...emptyBreakdown, ...doc.result.breakdown },
      });
      setSaved(true);
      setHasCalculated(true);
    });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  useEffect(() => {
    if (!savedDocChecked || !primaryOccupation || autoFilledPrimaryRef.current) return;
    if (input.nocTeer === "" && input.nocCategory === "") {
      autoFilledPrimaryRef.current = true;
      setInput((prev) => ({
        ...prev,
        nocTeer: primaryOccupation.nocTeer,
        nocCategory: primaryOccupation.nocCategory,
      }));
    }
  }, [savedDocChecked, primaryOccupation, input.nocTeer, input.nocCategory]);

  const updateInput = (partial: Partial<OntarioWorkforcePriorityInput>) => {
    setInput((prev) => {
      const next = { ...prev, ...partial };
      if (partial.applicantType === "physician") {
        next.wageRange = "";
        next.jobOfferTenure = "";
        next.ontarioGeneralWork = "";
      }
      if (partial.applicantType === "job_offer") {
        next.medicalPractice = "";
      }
      if (
        partial.jobOfferTenure &&
        partial.jobOfferTenure !== "under_6_or_not_in_position"
      ) {
        next.ontarioGeneralWork = "";
      }
      return next;
    });
    setResult(initialResult);
    setSaved(false);
    setHasCalculated(false);
  };

  const updateLangEntry = (partial: Partial<OwpsLanguageEntryValue>) => {
    setLangEntry((prev) => {
      const next: OwpsLanguageEntryValue = { ...prev, ...partial };
      const converted =
        next.mode === "test_scores" ? applyTestScoresToClbAbilities(next) : null;
      if (converted) Object.assign(next, converted);

      const clbPatch: Partial<OntarioWorkforcePriorityInput> =
        next.mode === "clb"
          ? {
              clbReading: next.clbReading,
              clbWriting: next.clbWriting,
              clbListening: next.clbListening,
              clbSpeaking: next.clbSpeaking,
              clbLevel: "",
            }
          : converted
            ? {
                clbReading: converted.clbReading ?? "",
                clbWriting: converted.clbWriting ?? "",
                clbListening: converted.clbListening ?? "",
                clbSpeaking: converted.clbSpeaking ?? "",
                clbLevel: "",
              }
            : {
                clbReading: "",
                clbWriting: "",
                clbListening: "",
                clbSpeaking: "",
                clbLevel: "",
              };

      setInput((inp) => ({ ...inp, ...clbPatch }));
      setResult(initialResult);
      setSaved(false);
      setHasCalculated(false);
      return next;
    });
  };

  const handleCalculate = () => {
    if (!input.applicantType) {
      toast({
        variant: "destructive",
        title: "Select applicant type",
        description: "Choose whether you are a self-employed physician or applying with a job offer.",
      });
      return;
    }
    const resolved = resolveOwpsClbLevel(input);
    if (!resolved.level) {
      toast({
        variant: "destructive",
        title: "Language scores required",
        description:
          "Enter CLB for each module, or choose your language test and enter all four module scores.",
      });
      return;
    }

    const scoredInput: OntarioWorkforcePriorityInput = {
      ...input,
      clbLevel: resolved.level,
    };

    setLoading(true);
    setResult(initialResult);
    setSaved(false);
    requestAnimationFrame(() => {
      try {
        const output = calculateOntarioWorkforcePriority(scoredInput);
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
        description: "Sign in to save your EOI score to your profile.",
      });
      return;
    }
    setSaving(true);
    const { error } = await saveOntarioWorkforcePriorityScore(user.uid, input, result);
    setSaving(false);
    if (error) {
      toast({ variant: "destructive", title: "Failed to save", description: error });
    } else {
      setSaved(true);
      void setDashboardCardVisible(user.uid, "showOntarioWorkforcePriority", true);
      toast({
        title: "Saved to profile",
        description: "Your Ontario Workforce Priority score has been saved to your profile.",
      });
    }
  };

  const b = result.breakdown;
  const employmentMax = isPhysician ? 57 : 72;
  const employmentPoints =
    b.nocTeer + b.nocCategory + b.wage + b.ontarioWork + b.earningsHistory + b.legalStatus;
  const educationPoints = b.education + b.canadianCredentials;
  const languagePoints = b.officialLanguage + b.knowledgeOfLanguages;

  const renderSectionBadge = (points: number, max: number) => (
    <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-normal tabular-nums text-muted-foreground">
      {hasCalculated ? `${points} / ${max} pts` : `Max ${max} pts`}
    </span>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl space-y-2">
          <p className="text-sm text-muted-foreground leading-relaxed">
            Estimate your EOI points for the Ontario Workforce Priority stream. Scoring factors
            are not the same as stream eligibility — you must meet all criteria when invited.
          </p>
          <CalculatorEstimateDisclaimer />
        </div>
        <OwpsScoreAssistantChat
          owpsInput={input}
          result={hasCalculated ? result : null}
          source="classic_form"
        />
      </div>

      <Card className="shadow-sm rounded-2xl border-border/60">
        <CardContent className="p-6 sm:p-8">
          <FieldSelect<OwpsApplicantType>
            label="How are you applying?"
            value={input.applicantType}
            options={APPLICANT_TYPE_OPTIONS}
            onChange={(v) => updateInput({ applicantType: v })}
          />
        </CardContent>
      </Card>

      {input.applicantType ? (
        <>
          <Card className="shadow-sm rounded-2xl border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                  <Briefcase className="h-4 w-4 shrink-0 text-accent/90" />
                  Employment &amp; Labour Market
                </CardTitle>
                {renderSectionBadge(employmentPoints, employmentMax)}
              </div>
            </CardHeader>
            <CardContent className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8">
              {isPhysician && (
                <FieldSelect<OwpsMedicalPractice>
                  label="Cumulative medical practice in Ontario"
                  value={input.medicalPractice}
                  options={MEDICAL_PRACTICE_OPTIONS}
                  onChange={(v) => updateInput({ medicalPractice: v })}
                />
              )}

              {primaryOccupation && (
                <div className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                  <p className="text-muted-foreground">
                    Primary occupation:{" "}
                    <span className="font-medium text-foreground">
                      NOC {primaryOccupation.nocCode} — {primaryOccupation.jobTitle}
                    </span>{" "}
                    ({primaryOccupation.nocTeerLabel}; {primaryOccupation.nocCategoryLabel})
                  </p>
                  {input.nocTeer !== primaryOccupation.nocTeer ||
                  input.nocCategory !== primaryOccupation.nocCategory ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={() =>
                        updateInput({
                          nocTeer: primaryOccupation.nocTeer,
                          nocCategory: primaryOccupation.nocCategory,
                        })
                      }
                    >
                      Apply primary NOC
                    </Button>
                  ) : (
                    <span className="text-muted-foreground/80">
                      Pre-filled · search below to use a different occupation
                    </span>
                  )}
                </div>
              )}

              <OwpsNocPicker
                subtle
                onSelect={(match: OwpsNocLookupMatch) => {
                  updateInput({
                    nocTeer: match.nocTeer,
                    nocCategory: match.nocCategory,
                  });
                }}
              />

              <FieldSelect<OwpsNocTeer>
                label={isPhysician ? "NOC TEER category" : "Job offer: NOC TEER category"}
                value={input.nocTeer}
                options={NOC_TEER_OPTIONS}
                onChange={(v) => updateInput({ nocTeer: v })}
                hint="Auto-filled from NOC search above, or select manually."
              />

              <FieldSelect<OwpsNocCategory>
                label={
                  isPhysician
                    ? "NOC broad occupational category"
                    : "Job offer: NOC broad occupational category"
                }
                value={input.nocCategory}
                options={NOC_CATEGORY_OPTIONS}
                onChange={(v) => updateInput({ nocCategory: v })}
              />

              {isJobOffer && (
                <>
                  <FieldSelect<OwpsWageRange>
                    label="Job offer: hourly wage"
                    value={input.wageRange}
                    options={WAGE_OPTIONS}
                    onChange={(v) => updateInput({ wageRange: v })}
                  />
                  <FieldSelect<OwpsJobOfferTenure>
                    label="Ontario work experience in the job offer position"
                    value={input.jobOfferTenure}
                    options={JOB_OFFER_TENURE_OPTIONS}
                    onChange={(v) => updateInput({ jobOfferTenure: v })}
                  />
                  {showGeneralOntarioWork && (
                    <FieldSelect<OwpsOntarioGeneralWork>
                      label="Ontario work experience (general)"
                      value={input.ontarioGeneralWork}
                      options={ONTARIO_GENERAL_WORK_OPTIONS}
                      onChange={(v) => updateInput({ ontarioGeneralWork: v })}
                      hint="Used when you have less than 6 months in the job offer position."
                    />
                  )}
                </>
              )}

              <FieldSelect<OwpsEarningsHistory>
                label="Canadian work experience: earnings history"
                value={input.earningsHistory}
                options={EARNINGS_OPTIONS}
                onChange={(v) => updateInput({ earningsHistory: v })}
                hint="Based on a Notice of Assessment from CRA in the last five years."
              />

              <FieldSelect<OwpsLegalStatus>
                label="Legal status in Canada"
                value={input.legalStatus}
                options={LEGAL_STATUS_OPTIONS}
                onChange={(v) => updateInput({ legalStatus: v })}
                hint="The work or study permit must confer legal status."
              />
            </CardContent>
          </Card>

          <Card className="shadow-sm rounded-2xl border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                  <GraduationCap className="h-4 w-4 shrink-0 text-accent/90" />
                  Education
                </CardTitle>
                {renderSectionBadge(educationPoints, 20)}
              </div>
            </CardHeader>
            <CardContent className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8">
              <FieldSelect<OwpsEducationLevel>
                label="Highest level of education"
                value={input.educationLevel}
                options={EDUCATION_OPTIONS}
                onChange={(v) => updateInput({ educationLevel: v })}
                hint="Canadian credential or ECA required."
              />
              <FieldSelect<OwpsCanadianCredentials>
                label="Number of Canadian education credentials"
                value={input.canadianCredentials}
                options={CANADIAN_CREDENTIALS_OPTIONS}
                onChange={(v) => updateInput({ canadianCredentials: v })}
              />
            </CardContent>
          </Card>

          <Card className="shadow-sm rounded-2xl border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                  <Languages className="h-4 w-4 shrink-0 text-accent/90" />
                  Language
                </CardTitle>
                {renderSectionBadge(languagePoints, 25)}
              </div>
            </CardHeader>
            <CardContent className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8">
              <OwpsLanguageScoreFields value={langEntry} onChange={updateLangEntry} />
              {typeof input.clbReading === "number" &&
                typeof input.clbWriting === "number" &&
                typeof input.clbListening === "number" &&
                typeof input.clbSpeaking === "number" &&
                langEntry.mode === "clb" && (
                  <p className="text-sm text-muted-foreground">
                    Lowest CLB:{" "}
                    <span className="font-medium text-foreground">
                      {
                        deriveOwpsClbLevelFromAbilities(
                          input.clbReading,
                          input.clbWriting,
                          input.clbListening,
                          input.clbSpeaking
                        ).lowest
                      }{" "}
                      →{" "}
                      {clbLevelLabel(
                        deriveOwpsClbLevelFromAbilities(
                          input.clbReading,
                          input.clbWriting,
                          input.clbListening,
                          input.clbSpeaking
                        ).level
                      )}
                    </span>{" "}
                    (used for language points)
                  </p>
                )}
              <FieldSelect<OwpsOfficialLanguages>
                label="Knowledge of official languages"
                value={input.officialLanguages}
                options={OFFICIAL_LANGUAGES_OPTIONS}
                onChange={(v) => updateInput({ officialLanguages: v })}
                hint="For 2 official languages, both tests must be at least CLB 6 across all four abilities."
              />
            </CardContent>
          </Card>

          <Card className="shadow-sm rounded-2xl border-border/60">
            <CardHeader className="px-6 pt-6 pb-4 sm:px-8 sm:pt-8">
              <div className="flex items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
                  <MapPin className="h-4 w-4 shrink-0 text-accent/90" />
                  Regionalization
                </CardTitle>
                {renderSectionBadge(b.regionalization, 15)}
              </div>
            </CardHeader>
            <CardContent className="space-y-2 px-6 pb-6 sm:px-8 sm:pb-8">
              <div className="flex items-center gap-1.5">
                <Label className="text-sm font-normal text-foreground/90 leading-snug">
                  {isPhysician
                    ? "Location of Ontario practice address"
                    : "Location of job offer work location"}
                </Label>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="inline-flex text-muted-foreground hover:text-foreground"
                        aria-label="Regional definitions"
                      >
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
                value={input.region || "select"}
                onValueChange={(v) =>
                  updateInput({ region: v === "select" ? "" : (v as OwpsRegion) })
                }
              >
                <SelectTrigger className="h-10 text-sm">
                  <SelectValue placeholder="Select..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="select">Select...</SelectItem>
                  {REGION_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>
        </>
      ) : null}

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
          disabled={loading || !input.applicantType}
          className="w-full sm:w-auto rounded-md min-w-[10rem]"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Calculate Score"}
        </Button>
      </div>

      {hasCalculated && (
        <Card className="border-primary/50 rounded-2xl shadow-sm">
          <CardHeader className="px-6 pt-6 sm:px-8 sm:pt-8">
            <CardTitle className="text-[15px] sm:text-base font-medium tracking-[-0.01em] text-foreground leading-snug">
              Your estimated EOI score
            </CardTitle>
            <CardDescription className="text-xs sm:text-[13px] leading-relaxed">
              Ontario Workforce Priority Stream breakdown
              {isPhysician ? " (physician path — wage factor N/A)" : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 px-6 pb-6 sm:px-8 sm:pb-8">
            <div className="text-center">
              <p className="text-4xl sm:text-5xl font-semibold tracking-tight text-foreground tabular-nums">{result.totalScore}</p>
              <p className="text-sm text-muted-foreground mt-1">
                / {result.maxScore} points
              </p>
              <CalculatorEstimateDisclaimer className="justify-center mt-2" />
              {user && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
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
              <BreakdownItem label="NOC TEER category" points={b.nocTeer} maxPoints={9} />
              <BreakdownItem
                label="NOC broad occupational category"
                points={b.nocCategory}
                maxPoints={10}
              />
              {!isPhysician && (
                <BreakdownItem label="Hourly wage" points={b.wage} maxPoints={15} />
              )}
              <BreakdownItem
                label={isPhysician ? "Ontario medical practice" : "Ontario work experience"}
                points={b.ontarioWork}
                maxPoints={18}
              />
              <BreakdownItem label="Earnings history" points={b.earningsHistory} maxPoints={10} />
              <BreakdownItem label="Legal status" points={b.legalStatus} maxPoints={10} />
              <BreakdownItem label="Highest education" points={b.education} maxPoints={10} />
              <BreakdownItem
                label="Canadian education credentials"
                points={b.canadianCredentials}
                maxPoints={10}
              />
              <BreakdownItem
                label={
                  result.lowestClb != null
                    ? `Official language (lowest CLB ${result.lowestClb} → ${clbLevelLabel(result.derivedClbLevel)})`
                    : "Official language ability"
                }
                points={b.officialLanguage}
                maxPoints={15}
              />
              <BreakdownItem
                label="Knowledge of official languages"
                points={b.knowledgeOfLanguages}
                maxPoints={10}
              />
              <BreakdownItem label="Regionalization" points={b.regionalization} maxPoints={15} />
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
    </div>
  );
}
