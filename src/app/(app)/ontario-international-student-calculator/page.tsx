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
  calculateOntarioInternationalStudent,
  type OntarioInternationalStudentInput,
  type OntarioInternationalStudentOutput,
  type NocTeer,
  type NocCategory,
  type WageRange,
  type WorkStudyPermitStatus,
  type JobTenure,
  type EarningsHistory,
  type EducationLevel,
  type FieldOfStudy,
  type CanadianEducationExperience,
  type ClbLevel,
  type OfficialLanguages,
  type JobLocation,
  type StudyLocation,
} from "@/lib/ontario-international-student";
import {
  getOntarioInternationalStudentScoreOnce,
  saveOntarioInternationalStudentScore,
} from "@/lib/ontario-international-student-storage";
import { setDashboardCardVisible, subscribeDashboardPreferences } from "@/lib/dashboard-preferences";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Calculator, HelpCircle, Loader2, Save, LayoutDashboard } from "lucide-react";
import { Separator } from "@/components/ui/separator";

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

const WORK_STUDY_PERMIT_OPTIONS: { value: WorkStudyPermitStatus; label: string }[] = [
  { value: "with", label: "With valid work or study permit" },
  { value: "without", label: "Without valid work or study permit" },
];

const JOB_TENURE_OPTIONS: { value: JobTenure; label: string }[] = [
  { value: "6_months_plus", label: "6 months or more working in job offer position" },
  { value: "less_than_6_months", label: "Less than 6 months or not currently working in position" },
];

const EARNINGS_OPTIONS: { value: EarningsHistory; label: string }[] = [
  { value: "40k_plus", label: "$40k or more earnings in a year (per CRA Notice of Assessment)" },
  { value: "under_40k", label: "Less than $40k earnings in a year" },
];

const EDUCATION_LEVEL_OPTIONS: { value: EducationLevel; label: string }[] = [
  { value: "phd", label: "PhD" },
  { value: "masters", label: "Masters" },
  { value: "bachelors", label: "Bachelors or equivalent" },
  { value: "graduate_diploma", label: "Graduate diploma or certificate" },
  { value: "undergraduate_diploma", label: "Undergraduate diploma or certificate" },
  { value: "apprenticeship_trades", label: "Apprenticeship or trades certificate or diploma" },
  { value: "less_than_college", label: "Less than college or trade certificate" },
];

const FIELD_OF_STUDY_OPTIONS: { value: FieldOfStudy; label: string }[] = [
  { value: "stem_health_trades", label: "STEM/Health and Trades (Engineering, Health, Math, Computer Science, etc.)" },
  { value: "business_admin", label: "Business and administration, social, legal, education, etc." },
  { value: "arts_humanities", label: "Arts and humanities, BHASE, programs n.e.c." },
];

const CANADIAN_EDUCATION_OPTIONS: { value: CanadianEducationExperience; label: string }[] = [
  { value: "more_than_one", label: "More than one Canadian credential" },
  { value: "one", label: "One Canadian credential" },
  { value: "none", label: "None" },
];

const CLB_OPTIONS: { value: ClbLevel; label: string }[] = [
  { value: "9_plus", label: "CLB 9 or higher" },
  { value: "8", label: "CLB 8" },
  { value: "7", label: "CLB 7" },
  { value: "6_or_lower", label: "CLB 6 or lower" },
];

const OFFICIAL_LANGUAGES_OPTIONS: { value: OfficialLanguages; label: string }[] = [
  { value: "two", label: "2 Official Languages (CLB 7+ in one, CLB 6+ in second)" },
  { value: "one", label: "1 Official Language" },
];

const JOB_LOCATION_OPTIONS: { value: JobLocation; label: string }[] = [
  { value: "northern_ontario", label: "Northern Ontario" },
  { value: "outside_gta", label: "Other areas outside GTA (except Northern Ontario)" },
  { value: "inside_gta", label: "Inside GTA (except Toronto)" },
  { value: "toronto", label: "Toronto" },
];

const STUDY_LOCATION_OPTIONS: { value: StudyLocation; label: string }[] = [
  { value: "northern_ontario", label: "Northern Ontario" },
  { value: "outside_gta", label: "Other areas outside GTA (except Northern Ontario)" },
  { value: "inside_gta", label: "Inside GTA (except Toronto)" },
  { value: "toronto", label: "Toronto" },
  { value: "no_in_person", label: "Credential completed without physically attending (in-person) classes" },
];

const defaultInput: OntarioInternationalStudentInput = {
  nocTeer: "",
  nocCategory: "",
  wageRange: "",
  workStudyPermitStatus: "",
  jobTenure: "",
  earningsHistory: "",
  educationLevel: "",
  fieldOfStudy: "",
  canadianEducationExperience: "",
  clbLevel: "",
  officialLanguages: "",
  jobLocation: "",
  studyLocation: "",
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

const initialResult: OntarioInternationalStudentOutput = {
  totalScore: 0,
  maxScore: 118,
  breakdown: {
    nocTeer: 0,
    nocCategory: 0,
    wage: 0,
    workStudyPermit: 0,
    jobTenure: 0,
    earningsHistory: 0,
    educationLevel: 0,
    fieldOfStudy: 0,
    canadianEducation: 0,
    officialLanguage: 0,
    knowledgeOfLanguages: 0,
    regionalizationJob: 0,
    regionalizationStudy: 0,
  },
};

const REGIONALIZATION_TOOLTIP = (
  <>
    <p className="font-medium mb-2">Regional definitions:</p>
    <ul className="space-y-1.5 text-xs">
      <li><strong>Northern Ontario</strong> – Muskoka Haliburton, Nipissing, Parry Sound, Manitoulin, Sudbury, Greater Sudbury/Grand Sudbury, Timiskaming, Cochrane, Algoma, Thunder Bay, Rainy River and Kenora</li>
      <li><strong>Other areas outside GTA</strong> – All Ontario regions except Toronto, GTA and Northern Ontario</li>
      <li><strong>GTA (except Toronto)</strong> – Durham, Halton, Peel and York</li>
      <li><strong>Toronto</strong> – City of Toronto</li>
    </ul>
  </>
);

function SelectField<T extends string>({
  label,
  value,
  onChange,
  options,
  hint,
  tooltip,
}: {
  label: string;
  value: string;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  hint?: React.ReactNode;
  tooltip?: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5">
        <Label>{label}</Label>
        {tooltip && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button type="button" className="inline-flex text-muted-foreground hover:text-foreground" aria-label="Info">
                  <HelpCircle className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-sm text-left">
                {tooltip}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
      <Select value={value || "select"} onValueChange={(v) => onChange(v === "select" ? ("" as T) : (v as T))}>
        <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
        <SelectContent>
          <SelectItem value="select">Select...</SelectItem>
          {options.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default function OntarioInternationalStudentCalculatorPage() {
  const [input, setInput] = useState<OntarioInternationalStudentInput>(defaultInput);
  const [result, setResult] = useState<OntarioInternationalStudentOutput>(initialResult);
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
      setShowOnDashboard(prefs.showOntarioInternationalStudent);
    });
  }, [user]);

  useEffect(() => {
    const uid = user?.uid;
    if (!uid) return;

    let cancelled = false;
    void getOntarioInternationalStudentScoreOnce(uid).then((doc) => {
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

  const updateInput = (partial: Partial<OntarioInternationalStudentInput>) => {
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
          const output = calculateOntarioInternationalStudent(input);
          setResult(output);
          setHasCalculated(true);

          if (user?.uid) {
            setSaving(true);
            const { error } = await saveOntarioInternationalStudentScore(user.uid, input, output);
            if (error) {
              setSaved(false);
              toast({
                variant: "destructive",
                title: "Score calculated",
                description: `Could not save to profile: ${error}`,
              });
            } else {
              setSaved(true);
              void setDashboardCardVisible(user.uid, "showOntarioInternationalStudent", true);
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
    const { error } = await saveOntarioInternationalStudentScore(user.uid, input, result);
    setSaving(false);
    if (error) {
      toast({ variant: "destructive", title: "Failed to save", description: error });
    } else {
      setSaved(true);
      setDashboardCardVisible(user.uid, "showOntarioInternationalStudent", true);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Ontario: International Student Stream
        </h1>
        <p className="text-muted-foreground mt-1">
          Estimate your EOI points for the International Student stream. You must meet all stream criteria and provide supporting documents when invited.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calculator className="h-5 w-5" />
            Scoring Factors
          </CardTitle>
          <CardDescription>
            Answer each question based on your job offer, education, and language ability.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <h4 className="font-medium text-sm">Employment / labour market factors</h4>
          <SelectField
            label="Job offer: NOC TEER category"
            value={input.nocTeer}
            onChange={(v) => updateInput({ nocTeer: v })}
            options={NOC_TEER_OPTIONS}
            hint={
              <a href="https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/find-national-occupation-code.html" target="_blank" rel="noopener noreferrer" className="underline hover:text-primary">
                Find your NOC at Canada.ca
              </a>
            }
          />
          <SelectField
            label="Job offer: NOC broad occupational category"
            value={input.nocCategory}
            onChange={(v) => updateInput({ nocCategory: v })}
            options={NOC_CATEGORY_OPTIONS}
          />
          <SelectField
            label="Job offer: wage (per hour)"
            value={input.wageRange}
            onChange={(v) => updateInput({ wageRange: v })}
            options={WAGE_OPTIONS}
          />
          <SelectField
            label="Work or study permit status"
            value={input.workStudyPermitStatus}
            onChange={(v) => updateInput({ workStudyPermitStatus: v })}
            options={WORK_STUDY_PERMIT_OPTIONS}
            hint="The work or study permit must confer legal status."
          />
          <SelectField
            label="Job tenure with job offer employer"
            value={input.jobTenure}
            onChange={(v) => updateInput({ jobTenure: v })}
            options={JOB_TENURE_OPTIONS}
            hint="Work in the job offer position must have occurred within Ontario."
          />
          <SelectField
            label="Earnings history"
            value={input.earningsHistory}
            onChange={(v) => updateInput({ earningsHistory: v })}
            options={EARNINGS_OPTIONS}
            hint="Based on a Notice of Assessment from CRA in the last five years."
          />

          <Separator />

          <h4 className="font-medium text-sm">Education</h4>
          <SelectField
            label="Highest level of education"
            value={input.educationLevel}
            onChange={(v) => updateInput({ educationLevel: v })}
            options={EDUCATION_LEVEL_OPTIONS}
            hint="Canadian credential or Educational Credential Assessment required."
          />
          <SelectField
            label="Field of study"
            value={input.fieldOfStudy}
            onChange={(v) => updateInput({ fieldOfStudy: v })}
            options={FIELD_OF_STUDY_OPTIONS}
            hint="Based on the field of study of the eligible education credential."
          />
          <SelectField
            label="Canadian education experience"
            value={input.canadianEducationExperience}
            onChange={(v) => updateInput({ canadianEducationExperience: v })}
            options={CANADIAN_EDUCATION_OPTIONS}
            hint={
              <>
                Post-secondary credential from{" "}
                <a
                  href="https://www.ontario.ca/page/oinp-employer-job-offer-international-student-stream#eligible-colleges-universities"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-primary"
                >
                  eligible Canadian institution
                </a>
                , at least one year full-time.
              </>
            }
          />

          <Separator />

          <h4 className="font-medium text-sm">Language</h4>
          <SelectField
            label="Official language ability (CLB)"
            value={input.clbLevel}
            onChange={(v) => updateInput({ clbLevel: v })}
            options={CLB_OPTIONS}
          />
          <SelectField
            label="Knowledge of official languages"
            value={input.officialLanguages}
            onChange={(v) => updateInput({ officialLanguages: v })}
            options={OFFICIAL_LANGUAGES_OPTIONS}
          />

          <Separator />

          <h4 className="font-medium text-sm">Regionalization</h4>
          <SelectField
            label="Location of job offer"
            value={input.jobLocation}
            onChange={(v) => updateInput({ jobLocation: v })}
            options={JOB_LOCATION_OPTIONS}
            tooltip={REGIONALIZATION_TOOLTIP}
          />
          <SelectField
            label="Location of study (where you physically attended classes)"
            value={input.studyLocation}
            onChange={(v) => updateInput({ studyLocation: v })}
            options={STUDY_LOCATION_OPTIONS}
            tooltip={REGIONALIZATION_TOOLTIP}
          />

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
                    onClick={() => user && setDashboardCardVisible(user.uid, "showOntarioInternationalStudent", true)}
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
            <BreakdownItem label="Work/study permit" points={result.breakdown.workStudyPermit} maxPoints={10} />
            <BreakdownItem label="Job tenure" points={result.breakdown.jobTenure} maxPoints={3} />
            <BreakdownItem label="Earnings history" points={result.breakdown.earningsHistory} maxPoints={3} />
            <BreakdownItem label="Education level" points={result.breakdown.educationLevel} maxPoints={10} />
            <BreakdownItem label="Field of study" points={result.breakdown.fieldOfStudy} maxPoints={12} />
            <BreakdownItem label="Canadian education" points={result.breakdown.canadianEducation} maxPoints={10} />
            <BreakdownItem label="Official language (CLB)" points={result.breakdown.officialLanguage} maxPoints={10} />
            <BreakdownItem label="Knowledge of languages" points={result.breakdown.knowledgeOfLanguages} maxPoints={10} />
            <BreakdownItem label="Regionalization: job" points={result.breakdown.regionalizationJob} maxPoints={10} />
            <BreakdownItem label="Regionalization: study" points={result.breakdown.regionalizationStudy} maxPoints={10} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
