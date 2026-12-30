"use client";

import { useState, useMemo, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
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
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Calculator, Loader2, AlertCircle, ChevronDown, Save, RotateCcw } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  calculateCrs,
  resolveFrenchAndEnglishScores,
  type CrsInput,
  type CrsOutput,
  type EducationLevel,
  type HighWageTier,
  type LanguageScores,
} from "@/lib/crs";
import {
  applyCrsFormDraft,
  buildCrsFormDraft,
  getHydratedStepIndices,
  isCrsFormDraft,
} from "@/lib/crs-form-draft";
import { getCrsScoreOnce, saveCrsScore, saveHypotheticalCrsScore } from "@/lib/crs-storage";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { CrsScoreAssistantChat } from "@/components/crs-score-assistant-chat";
import { CalculatorEstimateDisclaimer } from "@/components/calculator-estimate-disclaimer";
import { OwpsNocPicker } from "@/components/owps-noc-picker";
import { usePrimaryOccupation } from "@/hooks/use-primary-occupation";
import type { OwpsNocLookupMatch } from "@/lib/owps-noc-lookup";
import {
  getHighWagePointsForTier,
  getHighWageTierLabel,
} from "@/lib/ircc-high-wage-nocs";

const EDUCATION_OPTIONS: { value: EducationLevel; label: string }[] = [
  { value: "less_than_high_school", label: "None, or less than secondary (high school)" },
  { value: "high_school", label: "Secondary diploma (high school graduation)" },
  { value: "one_year_postsecondary", label: "One-year program at a university, college, trade or technical school, or other institute" },
  { value: "two_year_postsecondary", label: "Two-year program at a university, college, trade or technical school, or other institute" },
  { value: "bachelor_or_3plus_year", label: "Bachelor's degree (three or more year program at a university, college, trade or technical school, or other institute)" },
  { value: "two_or_more_postsecondary", label: "Two or more certificates, diplomas or degrees. One must be for a program of three or more years" },
  { value: "masters_or_professional", label: "Master's degree, or professional degree needed to practice in a licensed profession (see Help)" },
  { value: "phd", label: "Doctoral level university degree (PhD)" },
];

const CLB_OPTIONS = [
  { value: 0, label: "Less than CLB 4" },
  { value: 4, label: "CLB 4 or 5" },
  { value: 6, label: "CLB 6" },
  { value: 7, label: "CLB 7" },
  { value: 8, label: "CLB 8" },
  { value: 9, label: "CLB 9" },
  { value: 10, label: "CLB 10 or more" },
];

const CLB_SECOND_LANG_OPTIONS = [
  { value: 0, label: "CLB 4 or less" },
  { value: 5, label: "CLB 5 or 6" },
  { value: 7, label: "CLB 7 or 8" },
  { value: 9, label: "CLB 9 or more" },
];

/** CLB options for score variation simulator (4–10) */
const CLB_SIMULATOR_OPTIONS = [4, 5, 6, 7, 8, 9, 10].map((v) => ({
  value: v,
  label: v === 10 ? "CLB 10+" : `CLB ${v}`,
}));

type TestScores = { speaking: number; listening: number; reading: number; writing: number };

/** Convert test scores to CLB based on test type */
function testScoresToClb(
  testType: string,
  scores: TestScores
): LanguageScores {
  if (testType === "ielts") {
    return {
      speaking_clb: ieltsToClb("speaking", scores.speaking),
      listening_clb: ieltsToClb("listening", scores.listening),
      reading_clb: ieltsToClb("reading", scores.reading),
      writing_clb: ieltsToClb("writing", scores.writing),
    };
  }
  if (testType === "celpip_g") {
    return {
      speaking_clb: celpipToClb(scores.speaking),
      listening_clb: celpipToClb(scores.listening),
      reading_clb: celpipToClb(scores.reading),
      writing_clb: celpipToClb(scores.writing),
    };
  }
  if (testType === "pte_core") {
    return {
      speaking_clb: pteToClb("speaking", scores.speaking),
      listening_clb: pteToClb("listening", scores.listening),
      reading_clb: pteToClb("reading", scores.reading),
      writing_clb: pteToClb("writing", scores.writing),
    };
  }
  if (testType === "tef_canada") {
    return {
      speaking_clb: tefToNclc("speaking", scores.speaking),
      listening_clb: tefToNclc("listening", scores.listening),
      reading_clb: tefToNclc("reading", scores.reading),
      writing_clb: tefToNclc("writing", scores.writing),
    };
  }
  if (testType === "tcf_canada") {
    return {
      speaking_clb: tcfToNclc("speaking", scores.speaking),
      listening_clb: tcfToNclc("listening", scores.listening),
      reading_clb: tcfToNclc("reading", scores.reading),
      writing_clb: tcfToNclc("writing", scores.writing),
    };
  }
  return {
    speaking_clb: scores.speaking,
    listening_clb: scores.listening,
    reading_clb: scores.reading,
    writing_clb: scores.writing,
  };
}

/** Get representative test scores for a given CLB (for preset buttons). Uses minimum band/score per IRCC tables. */
function getTestScoresForClb(
  testType: string,
  clb: number
): TestScores {
  if (testType === "ielts") {
    const byMod: Record<number, TestScores> = {
      4: { speaking: 4, listening: 4, reading: 4, writing: 4 },
      5: { speaking: 5, listening: 5, reading: 4, writing: 5 },
      6: { speaking: 5.5, listening: 5.5, reading: 5, writing: 5.5 },
      7: { speaking: 6, listening: 6, reading: 6, writing: 6 },
      8: { speaking: 6.5, listening: 7.5, reading: 6.5, writing: 6.5 },
      9: { speaking: 7, listening: 8, reading: 7, writing: 7 },
      10: { speaking: 7.5, listening: 8.5, reading: 8, writing: 7.5 },
    };
    return byMod[clb] ?? byMod[7];
  }
  if (testType === "celpip_g") {
    const s = Math.min(Math.max(clb, 5), 12);
    return { speaking: s, listening: s, reading: s, writing: s };
  }
  if (testType === "pte_core") {
    const byMod: Record<number, TestScores> = {
      4: { speaking: 39, listening: 39, reading: 42, writing: 39 },
      5: { speaking: 51, listening: 39, reading: 42, writing: 51 },
      6: { speaking: 59, listening: 50, reading: 51, writing: 60 },
      7: { speaking: 68, listening: 60, reading: 60, writing: 69 },
      8: { speaking: 76, listening: 71, reading: 69, writing: 79 },
      9: { speaking: 84, listening: 82, reading: 78, writing: 88 },
      10: { speaking: 89, listening: 89, reading: 88, writing: 90 },
    };
    return byMod[clb] ?? byMod[7];
  }
  if (testType === "tef_canada") {
    const byMod: Record<number, TestScores> = {
      5: { speaking: 226, listening: 181, reading: 151, writing: 226 },
      6: { speaking: 271, listening: 217, reading: 181, writing: 271 },
      7: { speaking: 310, listening: 249, reading: 207, writing: 310 },
      8: { speaking: 349, listening: 280, reading: 233, writing: 349 },
      9: { speaking: 371, listening: 298, reading: 248, writing: 371 },
      10: { speaking: 371, listening: 298, reading: 248, writing: 371 },
    };
    return byMod[clb] ?? byMod[7];
  }
  if (testType === "tcf_canada") {
    const byMod: Record<number, TestScores> = {
      5: { speaking: 6, listening: 369, reading: 375, writing: 6 },
      6: { speaking: 7, listening: 398, reading: 406, writing: 7 },
      7: { speaking: 10, listening: 458, reading: 453, writing: 10 },
      8: { speaking: 12, listening: 503, reading: 499, writing: 12 },
      9: { speaking: 14, listening: 523, reading: 524, writing: 14 },
      10: { speaking: 16, listening: 549, reading: 549, writing: 16 },
    };
    return byMod[clb] ?? byMod[7];
  }
  return { speaking: clb, listening: clb, reading: clb, writing: clb };
}

const MARITAL_STATUS_OPTIONS = [
  { value: "never_married", label: "Never Married / Single", hasSpouse: false },
  { value: "married", label: "Married", hasSpouse: true },
  { value: "common_law", label: "Common-Law", hasSpouse: true },
  { value: "divorced", label: "Divorced / Separated", hasSpouse: false },
  { value: "legally_separated", label: "Legally Separated", hasSpouse: false },
  { value: "widowed", label: "Widowed", hasSpouse: false },
  { value: "annulled", label: "Annulled Marriage", hasSpouse: false },
];

const YES_NO_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

const FIRST_LANG_TEST_OPTIONS = [
  { value: "celpip_g", label: "CELPIP-G" },
  { value: "ielts", label: "IELTS" },
  { value: "pte_core", label: "PTE Core" },
  { value: "tef_canada", label: "TEF Canada" },
  { value: "tcf_canada", label: "TCF Canada" },
] as const;

const EDUCATION_IN_CANADA_LEVEL_CHIP_OPTIONS = [
  { value: "secondary", label: "Secondary (high school) or less" },
  { value: "one_two_year", label: "One- or two-year diploma or certificate" },
  {
    value: "three_plus_year",
    label:
      "Degree/diploma of 3+ years OR Master's, professional, or doctoral degree",
  },
] as const;

/** Chip / segmented choice control for short option lists. */
function ChoiceChips({
  options,
  value,
  onChange,
  layout = "wrap",
}: {
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  layout?: "wrap" | "grid2" | "stack";
}) {
  return (
    <div
      role="listbox"
      aria-orientation="horizontal"
      className={cn(
        "gap-2",
        layout === "wrap" && "flex flex-wrap",
        layout === "grid2" && "grid grid-cols-1 sm:grid-cols-2",
        layout === "stack" && "flex flex-col"
      )}
    >
      {options.map((o) => {
        const selected = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="option"
            aria-selected={selected}
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-md border px-4 py-2.5 text-left text-sm transition-colors",
              selected
                ? "border-accent bg-accent/15 font-medium text-foreground shadow-[0_0_0_1px_hsl(var(--accent)/0.35)]"
                : "border-border bg-card dark:bg-transparent dark:border-white/15 font-normal text-muted-foreground hover:border-foreground/30 dark:hover:border-white/25 hover:text-foreground"
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const AGE_OPTIONS = [
  { value: 17, label: "17 years of age or less" },
  { value: 18, label: "18 years of age" },
  { value: 19, label: "19 years of age" },
  ...Array.from({ length: 25 }, (_, i) => ({
    value: 20 + i,
    label: `${20 + i} years of age`,
  })),
  { value: 45, label: "45 years of age or more" },
];

const CANADIAN_WORK_OPTIONS = [
  { value: 0, label: "None or less than a year" },
  { value: 1, label: "1 year" },
  { value: 2, label: "2 years" },
  { value: 3, label: "3 years" },
  { value: 4, label: "4 years" },
  { value: 5, label: "5 years or more" },
];

const FOREIGN_WORK_OPTIONS = [
  { value: 0, label: "None or less than a year" },
  { value: 1, label: "1 year" },
  { value: 2, label: "2 years" },
  { value: 3, label: "3 years or more" },
];

const EDUCATION_IN_CANADA_LEVEL_OPTIONS: Record<string, string> = {
  secondary: "Secondary (high school) or less",
  one_two_year: "One- or two-year diploma or certificate",
  three_plus_year: "Degree, diploma or certificate of three years or longer OR Master's/professional/doctoral degree",
};

const LANGUAGE_TEST_OPTIONS: Record<string, string> = {
  celpip_g: "CELPIP-G",
  ielts: "IELTS",
  pte_core: "PTE Core",
  tef_canada: "TEF Canada",
  tcf_canada: "TCF Canada",
};

const defaultLanguageScores = (clb: number): LanguageScores => ({
  reading_clb: clb,
  writing_clb: clb,
  speaking_clb: clb,
  listening_clb: clb,
});

/** IELTS band scores 4.0–9.0 in 0.5 increments */
const IELTS_BAND_OPTIONS = Array.from({ length: 11 }, (_, i) => {
  const band = 4 + i * 0.5;
  return { value: band, label: band.toString() };
});

/** Convert IELTS module score to CLB per IRCC table */
function ieltsToClb(module: "speaking" | "listening" | "reading" | "writing", band: number): number {
  if (!Number.isFinite(band) || band < 4) return 4;
  const tables = {
    speaking: [
      [10, 7.5], [9, 7], [8, 6.5], [7, 6], [6, 5.5], [5, 5],
    ] as [number, number][],
    listening: [
      [10, 8.5], [9, 8], [8, 7.5], [7, 6], [6, 5.5], [5, 5],
    ] as [number, number][],
    reading: [
      [10, 8], [9, 7], [8, 6.5], [7, 6], [6, 5], [5, 4],
    ] as [number, number][],
    writing: [
      [10, 7.5], [9, 7], [8, 6.5], [7, 6], [6, 5.5], [5, 5],
    ] as [number, number][],
  };
  const t = tables[module];
  for (const [clb, minBand] of t) {
    if (band >= minBand) return clb;
  }
  return 4;
}

/** CELPIP: 1:1 with CLB for 5–8; 9+ = CLB 9+ */
const CELPIP_OPTIONS = [5, 6, 7, 8, 9, 10, 11, 12].map((v) => ({ value: v, label: v === 12 ? "12 (9+)" : String(v) }));
function celpipToClb(score: number): number {
  if (!Number.isFinite(score) || score < 5) return 4;
  return Math.min(score, 10);
}

/** PTE Core: convert module score to CLB per IRCC table */
const PTE_OPTIONS = Array.from({ length: 52 }, (_, i) => ({ value: 39 + i, label: String(39 + i) }));
function pteToClb(module: "speaking" | "listening" | "reading" | "writing", score: number): number {
  if (!Number.isFinite(score) || score < 39) return 4;
  const tables = {
    speaking: [[10, 89], [9, 84], [8, 76], [7, 68], [6, 59], [5, 51]] as [number, number][],
    listening: [[10, 89], [9, 82], [8, 71], [7, 60], [6, 50], [5, 39]] as [number, number][],
    reading: [[10, 88], [9, 78], [8, 69], [7, 60], [6, 51], [5, 42]] as [number, number][],
    writing: [[10, 90], [9, 88], [8, 79], [7, 69], [6, 60], [5, 51]] as [number, number][],
  };
  const t = tables[module];
  for (const [clb, minScore] of t) {
    if (score >= minScore) return clb;
  }
  return 4;
}

/** TEF Canada: range options per IRCC table. Value = min of range for conversion. */
const TEF_SPEAKING_OPTIONS = [
  { value: 371, label: "371+ (NCLC 9+)" },
  { value: 349, label: "349-370 (NCLC 8)" },
  { value: 310, label: "310-348 (NCLC 7)" },
  { value: 271, label: "271-309 (NCLC 6)" },
  { value: 226, label: "226-270 (NCLC 5)" },
];
const TEF_LISTENING_OPTIONS = [
  { value: 298, label: "298+ (NCLC 9+)" },
  { value: 280, label: "280-297 (NCLC 8)" },
  { value: 249, label: "249-279 (NCLC 7)" },
  { value: 217, label: "217-248 (NCLC 6)" },
  { value: 181, label: "181-216 (NCLC 5)" },
];
const TEF_READING_OPTIONS = [
  { value: 248, label: "248+ (NCLC 9+)" },
  { value: 233, label: "233-247 (NCLC 8)" },
  { value: 207, label: "207-232 (NCLC 7)" },
  { value: 181, label: "181-206 (NCLC 6)" },
  { value: 151, label: "151-180 (NCLC 5)" },
];
const TEF_WRITING_OPTIONS = [
  { value: 371, label: "371+ (NCLC 9+)" },
  { value: 349, label: "349-370 (NCLC 8)" },
  { value: 310, label: "310-348 (NCLC 7)" },
  { value: 271, label: "271-309 (NCLC 6)" },
  { value: 226, label: "226-270 (NCLC 5)" },
];
function tefToNclc(module: "speaking" | "listening" | "reading" | "writing", score: number): number {
  if (!Number.isFinite(score)) return 4;
  const tables = {
    speaking: [[9, 371], [8, 349], [7, 310], [6, 271], [5, 226]] as [number, number][],
    listening: [[9, 298], [8, 280], [7, 249], [6, 217], [5, 181]] as [number, number][],
    reading: [[9, 248], [8, 233], [7, 207], [6, 181], [5, 151]] as [number, number][],
    writing: [[9, 371], [8, 349], [7, 310], [6, 271], [5, 226]] as [number, number][],
  };
  const t = tables[module];
  for (const [nclc, minScore] of t) {
    if (score >= minScore) return nclc;
  }
  return 4;
}

/** TCF Canada: range options per IRCC table. Value = min of range for conversion. */
const TCF_SW_OPTIONS = [
  { value: 16, label: "16-20 (NCLC 10+)" },
  { value: 14, label: "14-15 (NCLC 9)" },
  { value: 12, label: "12-13 (NCLC 8)" },
  { value: 10, label: "10-11 (NCLC 7)" },
  { value: 7, label: "7-9 (NCLC 6)" },
  { value: 6, label: "6 (NCLC 5)" },
];
const TCF_LISTENING_OPTIONS = [
  { value: 549, label: "549-699 (NCLC 10+)" },
  { value: 523, label: "523-548 (NCLC 9)" },
  { value: 503, label: "503-522 (NCLC 8)" },
  { value: 458, label: "458-502 (NCLC 7)" },
  { value: 398, label: "398-457 (NCLC 6)" },
  { value: 369, label: "369-397 (NCLC 5)" },
];
const TCF_READING_OPTIONS = [
  { value: 549, label: "549-699 (NCLC 10+)" },
  { value: 524, label: "524-548 (NCLC 9)" },
  { value: 499, label: "499-523 (NCLC 8)" },
  { value: 453, label: "453-498 (NCLC 7)" },
  { value: 406, label: "406-452 (NCLC 6)" },
  { value: 375, label: "375-405 (NCLC 5)" },
];
function tcfToNclc(module: "speaking" | "listening" | "reading" | "writing", score: number): number {
  if (!Number.isFinite(score)) return 4;
  if (module === "speaking" || module === "writing") {
    const t: [number, number][] = [[10, 16], [9, 14], [8, 12], [7, 10], [6, 7], [5, 6]];
    for (const [nclc, minScore] of t) {
      if (score >= minScore) return nclc;
    }
    return 4;
  }
  if (module === "listening") {
    const t: [number, number][] = [[10, 549], [9, 523], [8, 503], [7, 458], [6, 398], [5, 369]];
    for (const [nclc, minScore] of t) {
      if (score >= minScore) return nclc;
    }
    return 4;
  }
  const t: [number, number][] = [[10, 549], [9, 524], [8, 499], [7, 453], [6, 406], [5, 375]];
  for (const [nclc, minScore] of t) {
    if (score >= minScore) return nclc;
  }
  return 4;
}

const AGE_SELECT = 0;
const CLB_SELECT = -1;
const WORK_SELECT = -1;

const HIGH_WAGE_OCCUPATIONS_URL =
  "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/high-wage.html#list";

const CANADIAN_WORK_HIGH_WAGE_OPTIONS: readonly { value: HighWageTier; label: string }[] = [
  { value: "none", label: "No — none of these apply (+0 pts)" },
  {
    value: "tier_1_3x",
    label: "Yes — at least 1.3× (and under 1.5×) national median wage (+20 pts)",
  },
  {
    value: "tier_1_5x",
    label: "Yes — at least 1.5× (and under 2×) national median wage (+40 pts)",
  },
  {
    value: "tier_2x",
    label: "Yes — at least 2× national median wage (+70 pts)",
  },
];

const JOB_OFFER_HIGH_WAGE_OPTIONS: readonly { value: HighWageTier; label: string }[] = [
  { value: "none", label: "No — not on the high-wage occupation list (0 pts)" },
  {
    value: "tier_1_3x",
    label: "Yes — at least 1.3× (and under 1.5×) national median wage (50 pts)",
  },
  {
    value: "tier_1_5x",
    label: "Yes — at least 1.5× (and under 2×) national median wage (70 pts)",
  },
  {
    value: "tier_2x",
    label: "Yes — at least 2× national median wage (100 pts)",
  },
];

function syncFrenchFromInput(next: CrsInput): CrsInput {
  const { french } = resolveFrenchAndEnglishScores(next);
  return {
    ...next,
    french: {
      nclc_reading: french.reading_clb,
      nclc_writing: french.writing_clb,
      nclc_speaking: french.speaking_clb,
      nclc_listening: french.listening_clb,
    },
  };
}

const defaultCrsInput: CrsInput = {
  has_spouse: false,
  age: AGE_SELECT,
  education_level: "select" as unknown as EducationLevel,
  first_official_language: defaultLanguageScores(CLB_SELECT),
  second_official_language: null,
  canadian_work_experience_years: WORK_SELECT,
  canadian_work_high_wage_tier: "none",
  foreign_work_experience_years: WORK_SELECT,
  spouse: null,
  has_trade_certificate_of_qualification: false,
  has_sibling_in_canada: false,
  french: {
    nclc_reading: 0,
    nclc_writing: 0,
    nclc_speaking: 0,
    nclc_listening: 0,
  },
  education_in_canada: {
    has_credential: false,
    years_of_study: 0,
  },
  has_provincial_nomination: false,
  has_valid_job_offer: false,
  job_offer_high_wage_tier: "none",
};

type StepId =
  | "marital"
  | "spouse_canadian"
  | "spouse_coming"
  | "age"
  | "education"
  | "education_in_canada"
  | "education_in_canada_level"
  | "spouse_factors"
  | "first_lang_recent"
  | "first_lang_test"
  | "first_lang_clb"
  | "first_lang_ielts"
  | "first_lang_celpip"
  | "first_lang_pte"
  | "first_lang_tef"
  | "first_lang_tcf"
  | "second_lang_test"
  | "second_lang_ielts"
  | "second_lang_celpip"
  | "second_lang_pte"
  | "second_lang_tef"
  | "second_lang_tcf"
  | "second_lang_clb"
  | "canadian_work"
  | "canadian_work_high_wage"
  | "foreign_work"
  | "trade_certificate"
  | "job_offer"
  | "job_offer_high_wage"
  | "nomination"
  | "sibling";

function CrsBreakdownSection({
  title,
  total,
  children,
}: {
  title: string;
  total: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="space-y-1.5">
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 rounded-md py-0.5 text-left font-medium hover:bg-muted/50">
        <span className="flex min-w-0 items-center gap-1.5">
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform",
              !open && "-rotate-90"
            )}
          />
          <span className="truncate">{title}</span>
        </span>
        <span className="shrink-0 tabular-nums">{total}</span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="ml-5 grid gap-1 text-muted-foreground">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export default function CrsCalculatorPage() {
  const [input, setInput] = useState<CrsInput>(defaultCrsInput);
  const [maritalStatus, setMaritalStatus] = useState("");
  const [spouseCanadian, setSpouseCanadian] = useState<boolean | null>(null);
  const [spouseComing, setSpouseComing] = useState<boolean | null>(null);
  const [educationInCanadaAnswer, setEducationInCanadaAnswer] = useState<"select" | "yes" | "no">("select");
  const [educationInCanadaLevel, setEducationInCanadaLevel] = useState<"select" | "secondary" | "one_two_year" | "three_plus_year">("select");
  const [firstLangTestRecent, setFirstLangTestRecent] = useState<"select" | "yes" | "no">("select");
  const [firstLangTestType, setFirstLangTestType] = useState<"select" | "celpip_g" | "ielts" | "pte_core" | "tef_canada" | "tcf_canada">("select");
  const [ieltsScores, setIeltsScores] = useState<{ speaking: number; listening: number; reading: number; writing: number } | null>(null);
  const [celpipScores, setCelpipScores] = useState<{ speaking: number; listening: number; reading: number; writing: number } | null>(null);
  const [pteScores, setPteScores] = useState<{ speaking: number; listening: number; reading: number; writing: number } | null>(null);
  const [tefScores, setTefScores] = useState<{ speaking: number; listening: number; reading: number; writing: number } | null>(null);
  const [tcfScores, setTcfScores] = useState<{ speaking: number; listening: number; reading: number; writing: number } | null>(null);
  const [secondLangTestType, setSecondLangTestType] = useState<"select" | "celpip_g" | "ielts" | "pte_core" | "tef_canada" | "tcf_canada" | "not_applicable">("select");
  const [secondIeltsScores, setSecondIeltsScores] = useState<TestScores | null>(null);
  const [secondCelpipScores, setSecondCelpipScores] = useState<TestScores | null>(null);
  const [secondPteScores, setSecondPteScores] = useState<TestScores | null>(null);
  const [secondTefScores, setSecondTefScores] = useState<TestScores | null>(null);
  const [secondTcfScores, setSecondTcfScores] = useState<TestScores | null>(null);
  const [hypotheticalTestScores, setHypotheticalTestScores] = useState<TestScores | null>(null);
  const [tradeCertificateAnswer, setTradeCertificateAnswer] = useState<"select" | "yes" | "no">("select");
  const [canadianWorkHighWageTier, setCanadianWorkHighWageTier] = useState<"select" | HighWageTier>("select");
  const [jobOfferAnswer, setJobOfferAnswer] = useState<"select" | "yes" | "no">("select");
  const [jobOfferHighWageTier, setJobOfferHighWageTier] = useState<"select" | HighWageTier>("select");
  const [nominationAnswer, setNominationAnswer] = useState<"select" | "yes" | "no">("select");
  const [siblingAnswer, setSiblingAnswer] = useState<"select" | "yes" | "no">("select");
  const [stepIndex, setStepIndex] = useState(0);
  const [answeredStepIndex, setAnsweredStepIndex] = useState(-1);
  const [result, setResult] = useState<CrsOutput | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [editingSavedProfile, setEditingSavedProfile] = useState(false);
  const [needsHydrateExpand, setNeedsHydrateExpand] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();
  const { primaryOccupation } = usePrimaryOccupation();
  const [altOccupationOpen, setAltOccupationOpen] = useState(false);
  const [altOccupationMatch, setAltOccupationMatch] = useState<OwpsNocLookupMatch | null>(null);
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const visibleSteps = useMemo((): StepId[] => {
    const steps: StepId[] = ["marital"];
    if (input.has_spouse) {
      steps.push("spouse_canadian");
      if (spouseCanadian === false) steps.push("spouse_coming");
    }
    steps.push("age");
    steps.push("education");
    steps.push("education_in_canada");
    if (educationInCanadaAnswer === "yes") steps.push("education_in_canada_level");
    steps.push("first_lang_recent");
    if (firstLangTestRecent === "yes") steps.push("first_lang_test");
    if (firstLangTestType === "ielts") steps.push("first_lang_ielts");
    else if (firstLangTestType === "celpip_g") steps.push("first_lang_celpip");
    else if (firstLangTestType === "pte_core") steps.push("first_lang_pte");
    else if (firstLangTestType === "tef_canada") steps.push("first_lang_tef");
    else if (firstLangTestType === "tcf_canada") steps.push("first_lang_tcf");
    else if (firstLangTestType !== "select") steps.push("first_lang_clb");
    if (firstLangTestType !== "select") steps.push("second_lang_test");
    if (secondLangTestType === "ielts") steps.push("second_lang_ielts");
    else if (secondLangTestType === "celpip_g") steps.push("second_lang_celpip");
    else if (secondLangTestType === "pte_core") steps.push("second_lang_pte");
    else if (secondLangTestType === "tef_canada") steps.push("second_lang_tef");
    else if (secondLangTestType === "tcf_canada") steps.push("second_lang_tcf");
    else if (secondLangTestType !== "select" && secondLangTestType !== "not_applicable") steps.push("second_lang_clb");
    steps.push("canadian_work");
    if (input.canadian_work_experience_years >= 1) steps.push("canadian_work_high_wage");
    steps.push("foreign_work");
    steps.push("trade_certificate");
    steps.push("job_offer");
    if (jobOfferAnswer === "yes") steps.push("job_offer_high_wage");
    steps.push("nomination");
    steps.push("sibling");
    if (input.spouse) steps.push("spouse_factors");
    return steps;
  }, [
    input.has_spouse,
    input.spouse,
    input.canadian_work_experience_years,
    spouseCanadian,
    spouseComing,
    educationInCanadaAnswer,
    firstLangTestRecent,
    firstLangTestType,
    secondLangTestType,
    jobOfferAnswer,
  ]);

  const prevStepsLengthRef = useRef(visibleSteps.length);
  const lastSanitizedInputRef = useRef<CrsInput | null>(null);

  useEffect(() => {
    const newLength = visibleSteps.length;
    prevStepsLengthRef.current = newLength;
    const maxIdx = Math.max(0, newLength - 1);
    // Wizard: clamp indices only — never jump to the end when conditional steps appear
    setStepIndex((prev) => Math.max(0, Math.min(prev, maxIdx)));
    setAnsweredStepIndex((prev) => Math.min(prev, maxIdx));
  }, [visibleSteps.length]);

  useLayoutEffect(() => {
    const uid = user?.uid;
    if (!uid) {
      setProfileLoading(false);
      setEditingSavedProfile(false);
      setNeedsHydrateExpand(false);
      return;
    }

    let cancelled = false;
    setProfileLoading(true);

    void getCrsScoreOnce(uid)
      .then((doc) => {
        if (cancelled) return;

        if (doc?.formDraft && isCrsFormDraft(doc.formDraft)) {
          applyCrsFormDraft(doc.formDraft, {
            setInput,
            setMaritalStatus,
            setSpouseCanadian,
            setSpouseComing,
            setEducationInCanadaAnswer,
            setEducationInCanadaLevel,
            setFirstLangTestRecent,
            setFirstLangTestType,
            setIeltsScores,
            setCelpipScores,
            setPteScores,
            setTefScores,
            setTcfScores,
            setSecondLangTestType,
            setSecondIeltsScores,
            setSecondCelpipScores,
            setSecondPteScores,
            setSecondTefScores,
            setSecondTcfScores,
            setTradeCertificateAnswer,
            setCanadianWorkHighWageTier,
            setJobOfferAnswer,
            setJobOfferHighWageTier,
            setNominationAnswer,
            setSiblingAnswer,
          });
          setNeedsHydrateExpand(true);
          setEditingSavedProfile(true);
          if (doc.result) {
            setResult(doc.result);
            lastSanitizedInputRef.current = doc.input;
          }
        } else if (doc && !doc.formDraft) {
          toastRef.current({
            description:
              "No saved form answers found. Complete the questionnaire and calculate to save your answers.",
          });
        }
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  useEffect(() => {
    if (!needsHydrateExpand) return;
    setNeedsHydrateExpand(false);
    const { stepIndex: nextStep, answeredStepIndex: nextAnswered } =
      getHydratedStepIndices(visibleSteps.length);
    setStepIndex(nextStep);
    setAnsweredStepIndex(nextAnswered);
  }, [needsHydrateExpand, visibleSteps.length]);

  const buildCurrentFormDraft = () =>
    buildCrsFormDraft({
      input,
      maritalStatus,
      spouseCanadian,
      spouseComing,
      educationInCanadaAnswer,
      educationInCanadaLevel,
      firstLangTestRecent,
      firstLangTestType,
      ieltsScores,
      celpipScores,
      pteScores,
      tefScores,
      tcfScores,
      secondLangTestType,
      secondIeltsScores,
      secondCelpipScores,
      secondPteScores,
      secondTefScores,
      secondTcfScores,
      tradeCertificateAnswer,
      canadianWorkHighWageTier,
      jobOfferAnswer,
      jobOfferHighWageTier,
      nominationAnswer,
      siblingAnswer,
    });

  const persistCrsToProfile = async (
    sanitized: CrsInput,
    output: CrsOutput,
    formDraft: ReturnType<typeof buildCurrentFormDraft>
  ) => {
    if (!user?.uid) return;
    const { error: saveError } = await saveCrsScore(user.uid, sanitized, output, formDraft);
    if (saveError) {
      toastRef.current({
        variant: "destructive",
        title: "Could not save to profile",
        description: saveError,
      });
    } else {
      setEditingSavedProfile(true);
    }
  };

  const updateInput = (partial: Partial<CrsInput>) => {
    setInput((prev) => ({ ...prev, ...partial }));
    setResult(null);
    setError(null);
  };

  const handleReset = () => {
    setInput(defaultCrsInput);
    setMaritalStatus("");
    setSpouseCanadian(null);
    setSpouseComing(null);
    setEducationInCanadaAnswer("select");
    setEducationInCanadaLevel("select");
    setFirstLangTestRecent("select");
    setFirstLangTestType("select");
    setIeltsScores(null);
    setCelpipScores(null);
    setPteScores(null);
    setTefScores(null);
    setTcfScores(null);
    setSecondLangTestType("select");
    setSecondIeltsScores(null);
    setSecondCelpipScores(null);
    setSecondPteScores(null);
    setSecondTefScores(null);
    setSecondTcfScores(null);
    setHypotheticalTestScores(null);
    setTradeCertificateAnswer("select");
    setCanadianWorkHighWageTier("select");
    setJobOfferAnswer("select");
    setJobOfferHighWageTier("select");
    setAltOccupationOpen(false);
    setAltOccupationMatch(null);
    setNominationAnswer("select");
    setSiblingAnswer("select");
    setStepIndex(0);
    setAnsweredStepIndex(-1);
    setResult(null);
    setError(null);
    setLoading(false);
    setEditingSavedProfile(false);
    setNeedsHydrateExpand(false);
    lastSanitizedInputRef.current = null;
    prevStepsLengthRef.current = 1;
  };

  const handleCalculate = () => {
    setLoading(true);
    setError(null);
    setResult(null);

    requestAnimationFrame(() => {
      void (async () => {
        try {
          const baseSanitized: CrsInput = {
            ...input,
            age: input.age === AGE_SELECT ? 30 : input.age,
            education_level:
              (input.education_level as string) === "select"
                ? "bachelor_or_3plus_year"
                : input.education_level,
            first_official_language:
              input.first_official_language.reading_clb === CLB_SELECT
                ? defaultLanguageScores(7)
                : input.first_official_language,
            second_language_test_type:
              secondLangTestType === "select" ? "not_applicable" : secondLangTestType,
            canadian_work_experience_years:
              input.canadian_work_experience_years === WORK_SELECT
                ? 0
                : input.canadian_work_experience_years,
            canadian_work_high_wage_tier:
              input.canadian_work_experience_years >= 1
                ? canadianWorkHighWageTier === "select"
                  ? "none"
                  : canadianWorkHighWageTier
                : "none",
            foreign_work_experience_years:
              input.foreign_work_experience_years === WORK_SELECT
                ? 0
                : input.foreign_work_experience_years,
            has_valid_job_offer: jobOfferAnswer === "yes",
            job_offer_high_wage_tier:
              jobOfferAnswer === "yes"
                ? jobOfferHighWageTier === "select"
                  ? "none"
                  : jobOfferHighWageTier
                : "none",
            spouse: input.spouse
              ? {
                  ...input.spouse,
                  education_level:
                    (input.spouse.education_level as string) === "select"
                      ? "bachelor_or_3plus_year"
                      : input.spouse.education_level,
                  first_official_language:
                    input.spouse.first_official_language.reading_clb === CLB_SELECT
                      ? defaultLanguageScores(7)
                      : input.spouse.first_official_language,
                  canadian_work_experience_years:
                    input.spouse.canadian_work_experience_years === WORK_SELECT
                      ? 0
                      : input.spouse.canadian_work_experience_years,
                }
              : input.spouse,
          };
          const sanitized = syncFrenchFromInput(baseSanitized);
          const output = calculateCrs(sanitized);
          const formDraft = buildCurrentFormDraft();
          lastSanitizedInputRef.current = sanitized;
          setResult(output);

          const maxIdx = Math.max(0, visibleSteps.length - 1);
          setStepIndex(maxIdx);
          setAnsweredStepIndex(maxIdx);

          await persistCrsToProfile(sanitized, output, formDraft);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Failed to calculate CRS");
        } finally {
          setLoading(false);
        }
      })();
    });
  };

  const testScoresComplete = (scores: TestScores | null) =>
    !!scores &&
    scores.speaking > 0 &&
    scores.listening > 0 &&
    scores.reading > 0 &&
    scores.writing > 0;

  const isStepComplete = (stepId: StepId): boolean => {
    switch (stepId) {
      case "marital":
        return Boolean(maritalStatus);
      case "spouse_canadian":
        return spouseCanadian !== null;
      case "spouse_coming":
        return spouseComing !== null;
      case "age":
        return input.age !== AGE_SELECT;
      case "education":
        return (input.education_level as string) !== "select";
      case "education_in_canada":
        return educationInCanadaAnswer !== "select";
      case "education_in_canada_level":
        return educationInCanadaLevel !== "select";
      case "first_lang_recent":
        return firstLangTestRecent !== "select";
      case "first_lang_test":
        return firstLangTestType !== "select";
      case "first_lang_ielts":
        return testScoresComplete(ieltsScores);
      case "first_lang_celpip":
        return testScoresComplete(celpipScores);
      case "first_lang_pte":
        return testScoresComplete(pteScores);
      case "first_lang_tef":
        return testScoresComplete(tefScores);
      case "first_lang_tcf":
        return testScoresComplete(tcfScores);
      case "first_lang_clb":
        return input.first_official_language.reading_clb !== CLB_SELECT;
      case "second_lang_test":
        return secondLangTestType !== "select";
      case "second_lang_ielts":
        return testScoresComplete(secondIeltsScores);
      case "second_lang_celpip":
        return testScoresComplete(secondCelpipScores);
      case "second_lang_pte":
        return testScoresComplete(secondPteScores);
      case "second_lang_tef":
        return testScoresComplete(secondTefScores);
      case "second_lang_tcf":
        return testScoresComplete(secondTcfScores);
      case "second_lang_clb":
        return (
          !!input.second_official_language &&
          input.second_official_language.reading_clb !== CLB_SELECT
        );
      case "canadian_work":
        return input.canadian_work_experience_years !== WORK_SELECT;
      case "canadian_work_high_wage":
        return canadianWorkHighWageTier !== "select";
      case "foreign_work":
        return input.foreign_work_experience_years !== WORK_SELECT;
      case "trade_certificate":
        return tradeCertificateAnswer !== "select";
      case "job_offer":
        return jobOfferAnswer !== "select";
      case "job_offer_high_wage":
        return jobOfferHighWageTier !== "select";
      case "nomination":
        return nominationAnswer !== "select";
      case "sibling":
        return siblingAnswer !== "select";
      case "spouse_factors":
        return (
          !!input.spouse &&
          (input.spouse.education_level as string) !== "select" &&
          input.spouse.first_official_language.reading_clb !== CLB_SELECT &&
          input.spouse.canadian_work_experience_years !== WORK_SELECT
        );
      default:
        return false;
    }
  };

  /** Mark step answered only — wizard advances via Next, not on change. */
  const handleStepChange = (stepId: StepId) => {
    const idx = visibleSteps.indexOf(stepId);
    if (idx < 0) return;
    setAnsweredStepIndex((prev) => Math.max(prev, idx));
  };

  const currentStepId =
    visibleSteps[Math.min(Math.max(0, stepIndex), Math.max(0, visibleSteps.length - 1))] ??
    null;

  useEffect(() => {
    setAltOccupationOpen(false);
  }, [stepIndex]);

  const applySyncedHighWageTier = (
    tier: HighWageTier,
    sourceStep: "canadian_work_high_wage" | "job_offer_high_wage"
  ) => {
    setCanadianWorkHighWageTier(tier);
    setJobOfferHighWageTier(tier);
    updateInput({
      canadian_work_high_wage_tier: tier,
      job_offer_high_wage_tier: tier,
    });
    handleStepChange(sourceStep);
  };

  useEffect(() => {
    const activeTier = altOccupationMatch?.highWageTier ?? primaryOccupation?.highWageTier ?? null;
    if (!activeTier) return;
    const isWorkStep = currentStepId === "canadian_work_high_wage";
    const isOfferStep = currentStepId === "job_offer_high_wage";
    if (!isWorkStep && !isOfferStep) return;

    const needsSync =
      canadianWorkHighWageTier === "select" || jobOfferHighWageTier === "select";
    if (!needsSync) return;

    setCanadianWorkHighWageTier((prev) => (prev === "select" ? activeTier : prev));
    setJobOfferHighWageTier((prev) => (prev === "select" ? activeTier : prev));
    setInput((prev) => ({
      ...prev,
      canadian_work_high_wage_tier:
        canadianWorkHighWageTier === "select" ? activeTier : prev.canadian_work_high_wage_tier,
      job_offer_high_wage_tier:
        jobOfferHighWageTier === "select" ? activeTier : prev.job_offer_high_wage_tier,
    }));
    if (isWorkStep) {
      setAnsweredStepIndex((prev) =>
        Math.max(prev, visibleSteps.indexOf("canadian_work_high_wage"))
      );
    }
    if (isOfferStep) {
      setAnsweredStepIndex((prev) =>
        Math.max(prev, visibleSteps.indexOf("job_offer_high_wage"))
      );
    }
  }, [
    currentStepId,
    altOccupationMatch,
    primaryOccupation,
    canadianWorkHighWageTier,
    jobOfferHighWageTier,
    visibleSteps,
  ]);
  const isLastStep = stepIndex >= visibleSteps.length - 1;
  const canGoNext = currentStepId ? isStepComplete(currentStepId) : false;
  const progressPct =
    visibleSteps.length > 0
      ? ((stepIndex + 1) / visibleSteps.length) * 100
      : 0;

  const handleBack = () => {
    setStepIndex((i) => Math.max(0, i - 1));
  };

  const handleNext = () => {
    if (!canGoNext || !currentStepId) return;
    setAnsweredStepIndex((prev) => Math.max(prev, stepIndex));
    if (isLastStep) {
      handleCalculate();
      return;
    }
    setStepIndex((i) => Math.min(i + 1, visibleSteps.length - 1));
  };

  const StepFormContent = ({ formStepId }: { formStepId: StepId }) => {
    const step = formStepId;
    return (
      <>
        {step === "marital" && (
          <div className="space-y-4">
            <Label htmlFor="marital_status" className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              1) What is your marital status?
            </Label>
            <ChoiceChips
              layout="grid2"
              options={MARITAL_STATUS_OPTIONS}
              value={maritalStatus}
              onChange={(v) => {
                setMaritalStatus(v);
                const option = MARITAL_STATUS_OPTIONS.find((o) => o.value === v);
                const hasSpouse = option?.hasSpouse ?? false;
                if (!hasSpouse) {
                  setSpouseCanadian(null);
                  setSpouseComing(null);
                }
                updateInput({
                  has_spouse: hasSpouse,
                  spouse_is_canadian_pr_or_citizen: undefined,
                  spouse: hasSpouse
                    ? {
                        education_level: "select" as unknown as EducationLevel,
                        first_official_language: defaultLanguageScores(CLB_SELECT),
                        canadian_work_experience_years: WORK_SELECT,
                      }
                    : null,
                });
                handleStepChange("marital");
              }}
            />
          </div>
        )}
        {step === "spouse_canadian" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              2) Is your spouse or common-law partner a citizen or permanent resident of Canada?
            </Label>
            <ChoiceChips
              options={YES_NO_OPTIONS}
              value={spouseCanadian === null ? "" : spouseCanadian ? "yes" : "no"}
              onChange={(v) => {
                const val = v === "yes";
                setSpouseCanadian(val);
                if (val) setSpouseComing(null);
                updateInput({
                  spouse_is_canadian_pr_or_citizen: val,
                  spouse: val ? null : undefined,
                });
                handleStepChange("spouse_canadian");
              }}
            />
          </div>
        )}
        {step === "spouse_coming" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              2) ii. Will your spouse or common-law partner come with you to Canada?
            </Label>
            <p className="text-sm text-muted-foreground">
              If your spouse or partner is not a citizen or permanent resident of Canada, they will be included in your application. Answer &quot;No&quot; if they will not be accompanying you.
            </p>
            <ChoiceChips
              options={YES_NO_OPTIONS}
              value={spouseComing === null ? "" : spouseComing ? "yes" : "no"}
              onChange={(v) => {
                const val = v === "yes";
                setSpouseComing(val);
                updateInput({
                  spouse:
                    spouseCanadian === false && val
                      ? {
                          education_level: "select" as unknown as EducationLevel,
                          first_official_language: defaultLanguageScores(CLB_SELECT),
                          canadian_work_experience_years: WORK_SELECT,
                        }
                      : null,
                });
                handleStepChange("spouse_coming");
              }}
            />
          </div>
        )}
        {step === "age" && (
          <div className="space-y-4">
            <Label htmlFor="age" className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              3) How old are you?
            </Label>
            <p className="text-sm text-muted-foreground">
              Choose the best answer:
              <br />
              • If you&apos;ve been invited to apply, enter your age on the date you were invited.
              <br />
              • If you plan to complete an Express Entry profile, enter your current age.
            </p>
            <Select
              value={input.age === AGE_SELECT ? "select" : String(input.age)}
              onValueChange={(v) => {
                updateInput({ age: v === "select" ? AGE_SELECT : Number(v) });
                handleStepChange("age");
              }}
            >
              <SelectTrigger id="age" className="mt-1 h-10 w-full max-w-md text-sm">
                <SelectValue placeholder="Select..." />
              </SelectTrigger>
              <SelectContent
                position="popper"
                sideOffset={4}
                collisionPadding={16}
                className="max-h-[min(20rem,var(--radix-select-content-available-height))] w-[var(--radix-select-trigger-width)] min-w-[var(--radix-select-trigger-width)]"
              >
                <SelectItem value="select">Select...</SelectItem>
                {AGE_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={String(o.value)}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {step === "education" && (
          <div className="space-y-4">
            <div>
              <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
                4) What is your level of education?
              </Label>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                Enter the highest level of education for which you earned a <span className="font-medium text-foreground">Canadian degree, diploma or certificate</span> or had an Educational Credential Assessment (ECA) if you did your study outside Canada.
              </p>
            </div>
            <Select
              value={(input.education_level as string) === "select" ? "select" : input.education_level}
              onValueChange={(v) => {
                updateInput({ education_level: (v === "select" ? "select" : v) as EducationLevel });
                handleStepChange("education");
              }}
            >
              <SelectTrigger className="h-10 text-sm">
                <SelectValue placeholder="Select..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="select">Select...</SelectItem>
                {EDUCATION_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {step === "education_in_canada" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              4b) Have you earned a Canadian degree, diploma or certificate?
            </Label>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>
                <span className="font-medium text-foreground">Note: to answer yes</span>
              </p>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  English or French as a Second Language must not have made up more than half your study
                </li>
                <li>
                  you must not have studied under an award that required you to return to your home country after graduation to apply your skills and knowledge
                </li>
                <li>
                  you must have studied at a school within Canada (foreign campuses don’t count)
                </li>
                <li>
                  you had to be enrolled full time for at least eight months, unless you completed the study or training program (in whole or in part) between March 2020 and August 2022
                </li>
                <li>
                  you had to have been physically present in Canada for at least eight months, unless you completed the study or training program (in whole or in part) between March 2020 and August 2022
                </li>
              </ul>
            </div>
            <ChoiceChips
              options={YES_NO_OPTIONS}
              value={educationInCanadaAnswer === "select" ? "" : educationInCanadaAnswer}
              onChange={(v) => {
                const answer = v as "yes" | "no";
                setEducationInCanadaAnswer(answer);
                if (answer !== "yes") setEducationInCanadaLevel("select");
                updateInput({
                  education_in_canada: {
                    ...input.education_in_canada,
                    has_credential: answer === "yes",
                    years_of_study:
                      answer === "yes" ? input.education_in_canada.years_of_study : 0,
                  },
                });
                handleStepChange("education_in_canada");
              }}
            />
          </div>
        )}
        {step === "education_in_canada_level" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              4c) Choose the best answer to describe this level of education.
            </Label>
            <ChoiceChips
              layout="stack"
              options={EDUCATION_IN_CANADA_LEVEL_CHIP_OPTIONS}
              value={educationInCanadaLevel === "select" ? "" : educationInCanadaLevel}
              onChange={(v) => {
                const level = v as "secondary" | "one_two_year" | "three_plus_year";
                setEducationInCanadaLevel(level);
                const years =
                  level === "secondary" ? 0 : level === "one_two_year" ? 2 : 3;
                updateInput({
                  education_in_canada: {
                    ...input.education_in_canada,
                    years_of_study: years,
                  },
                });
                handleStepChange("education_in_canada_level");
              }}
            />
          </div>
        )}
        {step === "first_lang_recent" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              5i) Are your language test results less than two years old?
            </Label>
            <p className="text-sm text-muted-foreground mt-1 mb-2">
              You need to submit language test results that are less than two years old for all programs under Express Entry.
            </p>
            <ChoiceChips
              options={YES_NO_OPTIONS}
              value={firstLangTestRecent === "select" ? "" : firstLangTestRecent}
              onChange={(v) => {
                const answer = v as "yes" | "no";
                setFirstLangTestRecent(answer);
                updateInput({ first_language_test_less_than_two_years: answer === "yes" });
                handleStepChange("first_lang_recent");
              }}
            />
          </div>
        )}
        {step === "first_lang_test" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              5ii) Which language test did you take for your first official language?
            </Label>
            <p className="text-sm text-muted-foreground">
              After calculating your score, use the "Advanced: Score variation" section to see how
              different language scores would affect your CRS.
            </p>
            <ChoiceChips
              options={FIRST_LANG_TEST_OPTIONS}
              value={firstLangTestType === "select" ? "" : firstLangTestType}
              onChange={(v) => {
                const test = v as
                  | "celpip_g"
                  | "ielts"
                  | "pte_core"
                  | "tef_canada"
                  | "tcf_canada";
                setFirstLangTestType(test);
                if (test !== "ielts") setIeltsScores(null);
                if (test !== "celpip_g") setCelpipScores(null);
                if (test !== "pte_core") setPteScores(null);
                if (test !== "tef_canada") setTefScores(null);
                if (test !== "tcf_canada") setTcfScores(null);
                updateInput({
                  first_language_test_type: test,
                  second_official_language: input.second_official_language,
                });
                handleStepChange("first_lang_test");
              }}
            />
          </div>
        )}
        {step === "first_lang_ielts" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              Enter your IELTS scores by module
            </Label>
            <p className="text-sm text-muted-foreground mb-4">
              Enter your band score for each module. CLB level will be calculated automatically.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ielts-speaking" className="text-xs font-medium text-muted-foreground">Speaking</Label>
                <Select
                  value={ieltsScores?.speaking != null ? String(ieltsScores.speaking) : "select"}
                  onValueChange={(v) => {
                    const band = v === "select" ? 0 : Number(v);
                    const next = ieltsScores ? { ...ieltsScores, speaking: band } : { speaking: band, listening: 0, reading: 0, writing: 0 };
                    setIeltsScores(next);
                    if (band > 0) {
                      updateInput({
                        first_official_language: {
                          ...input.first_official_language,
                          speaking_clb: ieltsToClb("speaking", band),
                          listening_clb: next.listening > 0 ? ieltsToClb("listening", next.listening) : input.first_official_language.listening_clb,
                          reading_clb: next.reading > 0 ? ieltsToClb("reading", next.reading) : input.first_official_language.reading_clb,
                          writing_clb: next.writing > 0 ? ieltsToClb("writing", next.writing) : input.first_official_language.writing_clb,
                        },
                      });
                    }
                    handleStepChange("first_lang_ielts");
                  }}
                >
                  <SelectTrigger id="ielts-speaking" className="h-10 text-sm">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="select">Select...</SelectItem>
                    {IELTS_BAND_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ielts-listening" className="text-xs font-medium text-muted-foreground">Listening</Label>
                <Select
                  value={ieltsScores?.listening != null && ieltsScores.listening > 0 ? String(ieltsScores.listening) : "select"}
                  onValueChange={(v) => {
                    const band = v === "select" ? 0 : Number(v);
                    const next = ieltsScores ? { ...ieltsScores, listening: band } : { speaking: 0, listening: band, reading: 0, writing: 0 };
                    setIeltsScores(next);
                    if (band > 0) {
                      updateInput({
                        first_official_language: {
                          ...input.first_official_language,
                          speaking_clb: next.speaking > 0 ? ieltsToClb("speaking", next.speaking) : input.first_official_language.speaking_clb,
                          listening_clb: ieltsToClb("listening", band),
                          reading_clb: next.reading > 0 ? ieltsToClb("reading", next.reading) : input.first_official_language.reading_clb,
                          writing_clb: next.writing > 0 ? ieltsToClb("writing", next.writing) : input.first_official_language.writing_clb,
                        },
                      });
                    }
                    handleStepChange("first_lang_ielts");
                  }}
                >
                  <SelectTrigger id="ielts-listening" className="h-10 text-sm">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="select">Select...</SelectItem>
                    {IELTS_BAND_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ielts-reading" className="text-xs font-medium text-muted-foreground">Reading</Label>
                <Select
                  value={ieltsScores?.reading != null && ieltsScores.reading > 0 ? String(ieltsScores.reading) : "select"}
                  onValueChange={(v) => {
                    const band = v === "select" ? 0 : Number(v);
                    const next = ieltsScores ? { ...ieltsScores, reading: band } : { speaking: 0, listening: 0, reading: band, writing: 0 };
                    setIeltsScores(next);
                    if (band > 0) {
                      updateInput({
                        first_official_language: {
                          ...input.first_official_language,
                          speaking_clb: next.speaking > 0 ? ieltsToClb("speaking", next.speaking) : input.first_official_language.speaking_clb,
                          listening_clb: next.listening > 0 ? ieltsToClb("listening", next.listening) : input.first_official_language.listening_clb,
                          reading_clb: ieltsToClb("reading", band),
                          writing_clb: next.writing > 0 ? ieltsToClb("writing", next.writing) : input.first_official_language.writing_clb,
                        },
                      });
                    }
                    handleStepChange("first_lang_ielts");
                  }}
                >
                  <SelectTrigger id="ielts-reading" className="h-10 text-sm">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="select">Select...</SelectItem>
                    {IELTS_BAND_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ielts-writing" className="text-xs font-medium text-muted-foreground">Writing</Label>
                <Select
                  value={ieltsScores?.writing != null && ieltsScores.writing > 0 ? String(ieltsScores.writing) : "select"}
                  onValueChange={(v) => {
                    const band = v === "select" ? 0 : Number(v);
                    const next = ieltsScores ? { ...ieltsScores, writing: band } : { speaking: 0, listening: 0, reading: 0, writing: band };
                    setIeltsScores(next);
                    if (band > 0) {
                      updateInput({
                        first_official_language: {
                          ...input.first_official_language,
                          speaking_clb: next.speaking > 0 ? ieltsToClb("speaking", next.speaking) : input.first_official_language.speaking_clb,
                          listening_clb: next.listening > 0 ? ieltsToClb("listening", next.listening) : input.first_official_language.listening_clb,
                          reading_clb: next.reading > 0 ? ieltsToClb("reading", next.reading) : input.first_official_language.reading_clb,
                          writing_clb: ieltsToClb("writing", band),
                        },
                      });
                    }
                    handleStepChange("first_lang_ielts");
                  }}
                >
                  <SelectTrigger id="ielts-writing" className="h-10 text-sm">
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="select">Select...</SelectItem>
                    {IELTS_BAND_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {ieltsScores && (ieltsScores.speaking > 0 || ieltsScores.listening > 0 || ieltsScores.reading > 0 || ieltsScores.writing > 0) && (
              <div className="mt-4 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="font-medium mb-2">Calculated CLB levels</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {ieltsScores.speaking > 0 && <span>Speaking: CLB {ieltsToClb("speaking", ieltsScores.speaking)}</span>}
                  {ieltsScores.listening > 0 && <span>Listening: CLB {ieltsToClb("listening", ieltsScores.listening)}</span>}
                  {ieltsScores.reading > 0 && <span>Reading: CLB {ieltsToClb("reading", ieltsScores.reading)}</span>}
                  {ieltsScores.writing > 0 && <span>Writing: CLB {ieltsToClb("writing", ieltsScores.writing)}</span>}
                </div>
              </div>
            )}
          </div>
        )}
        {step === "first_lang_celpip" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              Enter your CELPIP scores by module
            </Label>
            <p className="text-sm text-muted-foreground mb-4">
              Enter your score for each module (5–12). CLB level equals CELPIP score; 9+ = CLB 9+.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["speaking", "listening", "reading", "writing"] as const).map((mod) => (
                <div key={mod} className="space-y-1.5">
                  <Label htmlFor={`celpip-${mod}`} className="text-xs font-medium text-muted-foreground">{mod.charAt(0).toUpperCase() + mod.slice(1)}</Label>
                  <Select
                    value={celpipScores?.[mod] != null && celpipScores[mod] > 0 ? String(celpipScores[mod]) : "select"}
                    onValueChange={(v) => {
                      const score = v === "select" ? 0 : Number(v);
                      const next = celpipScores ? { ...celpipScores, [mod]: score } : { speaking: 0, listening: 0, reading: 0, writing: 0, [mod]: score };
                      setCelpipScores(next);
                      if (score > 0) {
                        updateInput({
                          first_official_language: {
                            ...input.first_official_language,
                            speaking_clb: next.speaking > 0 ? celpipToClb(next.speaking) : input.first_official_language.speaking_clb,
                            listening_clb: next.listening > 0 ? celpipToClb(next.listening) : input.first_official_language.listening_clb,
                            reading_clb: next.reading > 0 ? celpipToClb(next.reading) : input.first_official_language.reading_clb,
                            writing_clb: next.writing > 0 ? celpipToClb(next.writing) : input.first_official_language.writing_clb,
                          },
                        });
                      }
                      handleStepChange("first_lang_celpip");
                    }}
                  >
                    <SelectTrigger id={`celpip-${mod}`} className="h-10 text-sm">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="select">Select...</SelectItem>
                      {CELPIP_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
            {celpipScores && (celpipScores.speaking > 0 || celpipScores.listening > 0 || celpipScores.reading > 0 || celpipScores.writing > 0) && (
              <div className="mt-4 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="font-medium mb-2">Calculated CLB levels</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {celpipScores.speaking > 0 && <span>Speaking: CLB {celpipToClb(celpipScores.speaking)}</span>}
                  {celpipScores.listening > 0 && <span>Listening: CLB {celpipToClb(celpipScores.listening)}</span>}
                  {celpipScores.reading > 0 && <span>Reading: CLB {celpipToClb(celpipScores.reading)}</span>}
                  {celpipScores.writing > 0 && <span>Writing: CLB {celpipToClb(celpipScores.writing)}</span>}
                </div>
              </div>
            )}
          </div>
        )}
        {step === "first_lang_pte" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              Enter your PTE Core scores by module
            </Label>
            <p className="text-sm text-muted-foreground mb-4">
              Enter your score for each module (0–90). CLB level will be calculated automatically.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["speaking", "listening", "reading", "writing"] as const).map((mod) => (
                <div key={mod} className="space-y-1.5">
                  <Label htmlFor={`pte-${mod}`} className="text-xs font-medium text-muted-foreground">{mod.charAt(0).toUpperCase() + mod.slice(1)}</Label>
                  <Select
                    value={pteScores?.[mod] != null && pteScores[mod] > 0 ? String(pteScores[mod]) : "select"}
                    onValueChange={(v) => {
                      const score = v === "select" ? 0 : Number(v);
                      const next = pteScores ? { ...pteScores, [mod]: score } : { speaking: 0, listening: 0, reading: 0, writing: 0, [mod]: score };
                      setPteScores(next);
                      if (score > 0) {
                        updateInput({
                          first_official_language: {
                            ...input.first_official_language,
                            speaking_clb: next.speaking > 0 ? pteToClb("speaking", next.speaking) : input.first_official_language.speaking_clb,
                            listening_clb: next.listening > 0 ? pteToClb("listening", next.listening) : input.first_official_language.listening_clb,
                            reading_clb: next.reading > 0 ? pteToClb("reading", next.reading) : input.first_official_language.reading_clb,
                            writing_clb: next.writing > 0 ? pteToClb("writing", next.writing) : input.first_official_language.writing_clb,
                          },
                        });
                      }
                      handleStepChange("first_lang_pte");
                    }}
                  >
                    <SelectTrigger id={`pte-${mod}`} className="h-10 text-sm">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="select">Select...</SelectItem>
                      {PTE_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
            {pteScores && (pteScores.speaking > 0 || pteScores.listening > 0 || pteScores.reading > 0 || pteScores.writing > 0) && (
              <div className="mt-4 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="font-medium mb-2">Calculated CLB levels</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {pteScores.speaking > 0 && <span>Speaking: CLB {pteToClb("speaking", pteScores.speaking)}</span>}
                  {pteScores.listening > 0 && <span>Listening: CLB {pteToClb("listening", pteScores.listening)}</span>}
                  {pteScores.reading > 0 && <span>Reading: CLB {pteToClb("reading", pteScores.reading)}</span>}
                  {pteScores.writing > 0 && <span>Writing: CLB {pteToClb("writing", pteScores.writing)}</span>}
                </div>
              </div>
            )}
          </div>
        )}
        {step === "first_lang_tef" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              Enter your TEF Canada scores by module
            </Label>
            <p className="text-sm text-muted-foreground mb-4">
              Select the range that includes your score for each module. NCLC level will be calculated automatically.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["speaking", "listening", "reading", "writing"] as const).map((mod) => {
                const tefOpts = mod === "speaking" ? TEF_SPEAKING_OPTIONS : mod === "listening" ? TEF_LISTENING_OPTIONS : mod === "reading" ? TEF_READING_OPTIONS : TEF_WRITING_OPTIONS;
                return (
                  <div key={mod} className="space-y-1.5">
                    <Label htmlFor={`tef-${mod}`} className="text-xs font-medium text-muted-foreground">{mod.charAt(0).toUpperCase() + mod.slice(1)}</Label>
                    <Select
                      value={tefScores?.[mod] != null && tefScores[mod] > 0 ? String(tefScores[mod]) : "select"}
                      onValueChange={(v) => {
                        const score = v === "select" ? 0 : Number(v);
                        const next = tefScores ? { ...tefScores, [mod]: score } : { speaking: 0, listening: 0, reading: 0, writing: 0, [mod]: score };
                        setTefScores(next);
                        if (score > 0) {
                          updateInput({
                            first_official_language: {
                              ...input.first_official_language,
                              speaking_clb: next.speaking > 0 ? tefToNclc("speaking", next.speaking) : input.first_official_language.speaking_clb,
                              listening_clb: next.listening > 0 ? tefToNclc("listening", next.listening) : input.first_official_language.listening_clb,
                              reading_clb: next.reading > 0 ? tefToNclc("reading", next.reading) : input.first_official_language.reading_clb,
                              writing_clb: next.writing > 0 ? tefToNclc("writing", next.writing) : input.first_official_language.writing_clb,
                            },
                          });
                        }
                        handleStepChange("first_lang_tef");
                      }}
                    >
                      <SelectTrigger id={`tef-${mod}`} className="h-10 text-sm">
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="select">Select...</SelectItem>
                        {tefOpts.map((o) => (
                          <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                );
              })}
            </div>
            {tefScores && (tefScores.speaking > 0 || tefScores.listening > 0 || tefScores.reading > 0 || tefScores.writing > 0) && (
              <div className="mt-4 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="font-medium mb-2">Calculated NCLC (CLB) levels</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {tefScores.speaking > 0 && <span>Speaking: NCLC {tefToNclc("speaking", tefScores.speaking)}</span>}
                  {tefScores.listening > 0 && <span>Listening: NCLC {tefToNclc("listening", tefScores.listening)}</span>}
                  {tefScores.reading > 0 && <span>Reading: NCLC {tefToNclc("reading", tefScores.reading)}</span>}
                  {tefScores.writing > 0 && <span>Writing: NCLC {tefToNclc("writing", tefScores.writing)}</span>}
                </div>
              </div>
            )}
          </div>
        )}
        {step === "first_lang_tcf" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              Enter your TCF Canada scores by module
            </Label>
            <p className="text-sm text-muted-foreground mb-4">
              Speaking & Writing: 0–20 scale. Listening & Reading: 0–699 scale. NCLC level (equivalent to CLB) will be calculated.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["speaking", "listening", "reading", "writing"] as const).map((mod) => {
                const isSw = mod === "speaking" || mod === "writing";
                const options = isSw ? TCF_SW_OPTIONS : mod === "listening" ? TCF_LISTENING_OPTIONS : TCF_READING_OPTIONS;
                return (
                  <div key={mod} className="space-y-1.5">
                    <Label htmlFor={`tcf-${mod}`} className="text-xs font-medium text-muted-foreground">{mod.charAt(0).toUpperCase() + mod.slice(1)}</Label>
                    <Select
                      value={tcfScores?.[mod] != null && tcfScores[mod] > 0 ? String(tcfScores[mod]) : "select"}
                      onValueChange={(v) => {
                        const score = v === "select" ? 0 : Number(v);
                        const next = tcfScores ? { ...tcfScores, [mod]: score } : { speaking: 0, listening: 0, reading: 0, writing: 0, [mod]: score };
                        setTcfScores(next);
                        if (score > 0) {
                          updateInput({
                            first_official_language: {
                              ...input.first_official_language,
                              speaking_clb: next.speaking > 0 ? tcfToNclc("speaking", next.speaking) : input.first_official_language.speaking_clb,
                              listening_clb: next.listening > 0 ? tcfToNclc("listening", next.listening) : input.first_official_language.listening_clb,
                              reading_clb: next.reading > 0 ? tcfToNclc("reading", next.reading) : input.first_official_language.reading_clb,
                              writing_clb: next.writing > 0 ? tcfToNclc("writing", next.writing) : input.first_official_language.writing_clb,
                            },
                          });
                        }
                        handleStepChange("first_lang_tcf");
                      }}
                    >
                      <SelectTrigger id={`tcf-${mod}`} className="h-10 text-sm">
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="select">Select...</SelectItem>
                        {options.map((o) => (
                          <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                );
              })}
            </div>
            {tcfScores && (tcfScores.speaking > 0 || tcfScores.listening > 0 || tcfScores.reading > 0 || tcfScores.writing > 0) && (
              <div className="mt-4 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="font-medium mb-2">Calculated NCLC (CLB) levels</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {tcfScores.speaking > 0 && <span>Speaking: NCLC {tcfToNclc("speaking", tcfScores.speaking)}</span>}
                  {tcfScores.listening > 0 && <span>Listening: NCLC {tcfToNclc("listening", tcfScores.listening)}</span>}
                  {tcfScores.reading > 0 && <span>Reading: NCLC {tcfToNclc("reading", tcfScores.reading)}</span>}
                  {tcfScores.writing > 0 && <span>Writing: NCLC {tcfToNclc("writing", tcfScores.writing)}</span>}
                </div>
              </div>
            )}
          </div>
        )}
        {step === "first_lang_clb" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              Enter your first language test scores (CLB level)
            </Label>
            <p className="text-sm text-muted-foreground mb-2">
              Same for all abilities (reading, writing, speaking, listening)
            </p>
            <ChoiceChips
              options={CLB_OPTIONS.map((o) => ({
                value: String(o.value),
                label: o.label,
              }))}
              value={
                input.first_official_language.reading_clb === CLB_SELECT
                  ? ""
                  : String(input.first_official_language.reading_clb)
              }
              onChange={(v) => {
                updateInput({ first_official_language: defaultLanguageScores(Number(v)) });
                handleStepChange("first_lang_clb");
              }}
            />
          </div>
        )}
        {step === "second_lang_test" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              5iii) Do you have other language results?
            </Label>
            <p className="text-sm text-muted-foreground mb-2">
              Which language test did you take for your second official language? Test results must be less than two years old.
            </p>
            <ChoiceChips
              options={[
                ...(["celpip_g", "ielts", "pte_core"].includes(firstLangTestType)
                  ? [
                      { value: "tef_canada", label: "TEF Canada" },
                      { value: "tcf_canada", label: "TCF Canada" },
                    ]
                  : [
                      { value: "celpip_g", label: "CELPIP-G" },
                      { value: "ielts", label: "IELTS" },
                      { value: "pte_core", label: "PTE Core" },
                    ]),
                { value: "not_applicable", label: "Not applicable" },
              ]}
              value={secondLangTestType === "select" ? "" : secondLangTestType}
              onChange={(v) => {
                const test = v as
                  | "celpip_g"
                  | "ielts"
                  | "pte_core"
                  | "tef_canada"
                  | "tcf_canada"
                  | "not_applicable";
                setSecondLangTestType(test);
                if (test !== "ielts") setSecondIeltsScores(null);
                if (test !== "celpip_g") setSecondCelpipScores(null);
                if (test !== "pte_core") setSecondPteScores(null);
                if (test !== "tef_canada") setSecondTefScores(null);
                if (test !== "tcf_canada") setSecondTcfScores(null);
                updateInput({
                  second_language_test_type: test,
                  second_official_language:
                    test === "not_applicable" ? null : defaultLanguageScores(5),
                });
                handleStepChange("second_lang_test");
              }}
            />
          </div>
        )}
        {step === "second_lang_ielts" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              Enter your second language (IELTS) scores by module
            </Label>
            <p className="text-sm text-muted-foreground mb-4">
              Enter your band score for each module. CLB level will be calculated automatically.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["speaking", "listening", "reading", "writing"] as const).map((mod) => (
                <div key={mod} className="space-y-1.5">
                  <Label htmlFor={`second-ielts-${mod}`} className="text-xs font-medium text-muted-foreground">{mod.charAt(0).toUpperCase() + mod.slice(1)}</Label>
                  <Select
                    value={secondIeltsScores?.[mod] != null && secondIeltsScores[mod] > 0 ? String(secondIeltsScores[mod]) : "select"}
                    onValueChange={(v) => {
                      const band = v === "select" ? 0 : Number(v);
                      const next = secondIeltsScores ? { ...secondIeltsScores, [mod]: band } : { speaking: 0, listening: 0, reading: 0, writing: 0, [mod]: band };
                      setSecondIeltsScores(next);
                      if (band > 0) {
                        updateInput({
                          second_official_language: {
                            ...(input.second_official_language ?? defaultLanguageScores(5)),
                            speaking_clb: next.speaking > 0 ? ieltsToClb("speaking", next.speaking) : (input.second_official_language?.speaking_clb ?? 5),
                            listening_clb: next.listening > 0 ? ieltsToClb("listening", next.listening) : (input.second_official_language?.listening_clb ?? 5),
                            reading_clb: next.reading > 0 ? ieltsToClb("reading", next.reading) : (input.second_official_language?.reading_clb ?? 5),
                            writing_clb: next.writing > 0 ? ieltsToClb("writing", next.writing) : (input.second_official_language?.writing_clb ?? 5),
                          },
                        });
                      }
                      handleStepChange("second_lang_ielts");
                    }}
                  >
                    <SelectTrigger id={`second-ielts-${mod}`} className="h-10 text-sm">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="select">Select...</SelectItem>
                      {IELTS_BAND_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
            {secondIeltsScores && (secondIeltsScores.speaking > 0 || secondIeltsScores.listening > 0 || secondIeltsScores.reading > 0 || secondIeltsScores.writing > 0) && (
              <div className="mt-4 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="font-medium mb-2">Calculated CLB levels</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {secondIeltsScores.speaking > 0 && <span>Speaking: CLB {ieltsToClb("speaking", secondIeltsScores.speaking)}</span>}
                  {secondIeltsScores.listening > 0 && <span>Listening: CLB {ieltsToClb("listening", secondIeltsScores.listening)}</span>}
                  {secondIeltsScores.reading > 0 && <span>Reading: CLB {ieltsToClb("reading", secondIeltsScores.reading)}</span>}
                  {secondIeltsScores.writing > 0 && <span>Writing: CLB {ieltsToClb("writing", secondIeltsScores.writing)}</span>}
                </div>
              </div>
            )}
          </div>
        )}
        {step === "second_lang_celpip" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              Enter your second language (CELPIP) scores by module
            </Label>
            <p className="text-sm text-muted-foreground mb-4">
              Enter your score for each module (5–12). CLB level equals CELPIP score; 9+ = CLB 9+.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["speaking", "listening", "reading", "writing"] as const).map((mod) => (
                <div key={mod} className="space-y-1.5">
                  <Label htmlFor={`second-celpip-${mod}`} className="text-xs font-medium text-muted-foreground">{mod.charAt(0).toUpperCase() + mod.slice(1)}</Label>
                  <Select
                    value={secondCelpipScores?.[mod] != null && secondCelpipScores[mod] > 0 ? String(secondCelpipScores[mod]) : "select"}
                    onValueChange={(v) => {
                      const score = v === "select" ? 0 : Number(v);
                      const next = secondCelpipScores ? { ...secondCelpipScores, [mod]: score } : { speaking: 0, listening: 0, reading: 0, writing: 0, [mod]: score };
                      setSecondCelpipScores(next);
                      if (score > 0) {
                        updateInput({
                          second_official_language: {
                            ...(input.second_official_language ?? defaultLanguageScores(5)),
                            speaking_clb: next.speaking > 0 ? celpipToClb(next.speaking) : (input.second_official_language?.speaking_clb ?? 5),
                            listening_clb: next.listening > 0 ? celpipToClb(next.listening) : (input.second_official_language?.listening_clb ?? 5),
                            reading_clb: next.reading > 0 ? celpipToClb(next.reading) : (input.second_official_language?.reading_clb ?? 5),
                            writing_clb: next.writing > 0 ? celpipToClb(next.writing) : (input.second_official_language?.writing_clb ?? 5),
                          },
                        });
                      }
                      handleStepChange("second_lang_celpip");
                    }}
                  >
                    <SelectTrigger id={`second-celpip-${mod}`} className="h-10 text-sm">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="select">Select...</SelectItem>
                      {CELPIP_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
            {secondCelpipScores && (secondCelpipScores.speaking > 0 || secondCelpipScores.listening > 0 || secondCelpipScores.reading > 0 || secondCelpipScores.writing > 0) && (
              <div className="mt-4 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="font-medium mb-2">Calculated CLB levels</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {secondCelpipScores.speaking > 0 && <span>Speaking: CLB {celpipToClb(secondCelpipScores.speaking)}</span>}
                  {secondCelpipScores.listening > 0 && <span>Listening: CLB {celpipToClb(secondCelpipScores.listening)}</span>}
                  {secondCelpipScores.reading > 0 && <span>Reading: CLB {celpipToClb(secondCelpipScores.reading)}</span>}
                  {secondCelpipScores.writing > 0 && <span>Writing: CLB {celpipToClb(secondCelpipScores.writing)}</span>}
                </div>
              </div>
            )}
          </div>
        )}
        {step === "second_lang_pte" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              Enter your second language (PTE Core) scores by module
            </Label>
            <p className="text-sm text-muted-foreground mb-4">
              Enter your score for each module (39–90). CLB level will be calculated automatically.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["speaking", "listening", "reading", "writing"] as const).map((mod) => (
                <div key={mod} className="space-y-1.5">
                  <Label htmlFor={`second-pte-${mod}`} className="text-xs font-medium text-muted-foreground">{mod.charAt(0).toUpperCase() + mod.slice(1)}</Label>
                  <Select
                    value={secondPteScores?.[mod] != null && secondPteScores[mod] > 0 ? String(secondPteScores[mod]) : "select"}
                    onValueChange={(v) => {
                      const score = v === "select" ? 0 : Number(v);
                      const next = secondPteScores ? { ...secondPteScores, [mod]: score } : { speaking: 0, listening: 0, reading: 0, writing: 0, [mod]: score };
                      setSecondPteScores(next);
                      if (score > 0) {
                        updateInput({
                          second_official_language: {
                            ...(input.second_official_language ?? defaultLanguageScores(5)),
                            speaking_clb: next.speaking > 0 ? pteToClb("speaking", next.speaking) : (input.second_official_language?.speaking_clb ?? 5),
                            listening_clb: next.listening > 0 ? pteToClb("listening", next.listening) : (input.second_official_language?.listening_clb ?? 5),
                            reading_clb: next.reading > 0 ? pteToClb("reading", next.reading) : (input.second_official_language?.reading_clb ?? 5),
                            writing_clb: next.writing > 0 ? pteToClb("writing", next.writing) : (input.second_official_language?.writing_clb ?? 5),
                          },
                        });
                      }
                      handleStepChange("second_lang_pte");
                    }}
                  >
                    <SelectTrigger id={`second-pte-${mod}`} className="h-10 text-sm">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="select">Select...</SelectItem>
                      {PTE_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
            {secondPteScores && (secondPteScores.speaking > 0 || secondPteScores.listening > 0 || secondPteScores.reading > 0 || secondPteScores.writing > 0) && (
              <div className="mt-4 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="font-medium mb-2">Calculated CLB levels</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {secondPteScores.speaking > 0 && <span>Speaking: CLB {pteToClb("speaking", secondPteScores.speaking)}</span>}
                  {secondPteScores.listening > 0 && <span>Listening: CLB {pteToClb("listening", secondPteScores.listening)}</span>}
                  {secondPteScores.reading > 0 && <span>Reading: CLB {pteToClb("reading", secondPteScores.reading)}</span>}
                  {secondPteScores.writing > 0 && <span>Writing: CLB {pteToClb("writing", secondPteScores.writing)}</span>}
                </div>
              </div>
            )}
          </div>
        )}
        {step === "second_lang_tef" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              Enter your second language (TEF Canada) scores by module
            </Label>
            <p className="text-sm text-muted-foreground mb-4">
              Select the range that includes your score for each module. NCLC level will be calculated automatically.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["speaking", "listening", "reading", "writing"] as const).map((mod) => {
                const tefOpts = mod === "speaking" ? TEF_SPEAKING_OPTIONS : mod === "listening" ? TEF_LISTENING_OPTIONS : mod === "reading" ? TEF_READING_OPTIONS : TEF_WRITING_OPTIONS;
                return (
                  <div key={mod} className="space-y-1.5">
                    <Label htmlFor={`second-tef-${mod}`} className="text-xs font-medium text-muted-foreground">{mod.charAt(0).toUpperCase() + mod.slice(1)}</Label>
                    <Select
                      value={secondTefScores?.[mod] != null && secondTefScores[mod] > 0 ? String(secondTefScores[mod]) : "select"}
                      onValueChange={(v) => {
                        const score = v === "select" ? 0 : Number(v);
                        const next = secondTefScores ? { ...secondTefScores, [mod]: score } : { speaking: 0, listening: 0, reading: 0, writing: 0, [mod]: score };
                        setSecondTefScores(next);
                        if (score > 0) {
                          updateInput({
                            second_official_language: {
                              ...(input.second_official_language ?? defaultLanguageScores(5)),
                              speaking_clb: next.speaking > 0 ? tefToNclc("speaking", next.speaking) : (input.second_official_language?.speaking_clb ?? 5),
                              listening_clb: next.listening > 0 ? tefToNclc("listening", next.listening) : (input.second_official_language?.listening_clb ?? 5),
                              reading_clb: next.reading > 0 ? tefToNclc("reading", next.reading) : (input.second_official_language?.reading_clb ?? 5),
                              writing_clb: next.writing > 0 ? tefToNclc("writing", next.writing) : (input.second_official_language?.writing_clb ?? 5),
                            },
                          });
                        }
                        handleStepChange("second_lang_tef");
                      }}
                    >
                      <SelectTrigger id={`second-tef-${mod}`} className="h-10 text-sm">
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="select">Select...</SelectItem>
                        {tefOpts.map((o) => (
                          <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                );
              })}
            </div>
            {secondTefScores && (secondTefScores.speaking > 0 || secondTefScores.listening > 0 || secondTefScores.reading > 0 || secondTefScores.writing > 0) && (
              <div className="mt-4 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="font-medium mb-2">Calculated NCLC (CLB) levels</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {secondTefScores.speaking > 0 && <span>Speaking: NCLC {tefToNclc("speaking", secondTefScores.speaking)}</span>}
                  {secondTefScores.listening > 0 && <span>Listening: NCLC {tefToNclc("listening", secondTefScores.listening)}</span>}
                  {secondTefScores.reading > 0 && <span>Reading: NCLC {tefToNclc("reading", secondTefScores.reading)}</span>}
                  {secondTefScores.writing > 0 && <span>Writing: NCLC {tefToNclc("writing", secondTefScores.writing)}</span>}
                </div>
              </div>
            )}
          </div>
        )}
        {step === "second_lang_tcf" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              Enter your second language (TCF Canada) scores by module
            </Label>
            <p className="text-sm text-muted-foreground mb-4">
              Speaking & Writing: 0–20 scale. Listening & Reading: 0–699 scale. NCLC level (equivalent to CLB) will be calculated.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["speaking", "listening", "reading", "writing"] as const).map((mod) => {
                const isSw = mod === "speaking" || mod === "writing";
                const options = isSw ? TCF_SW_OPTIONS : mod === "listening" ? TCF_LISTENING_OPTIONS : TCF_READING_OPTIONS;
                return (
                  <div key={mod} className="space-y-1.5">
                    <Label htmlFor={`second-tcf-${mod}`} className="text-xs font-medium text-muted-foreground">{mod.charAt(0).toUpperCase() + mod.slice(1)}</Label>
                    <Select
                      value={secondTcfScores?.[mod] != null && secondTcfScores[mod] > 0 ? String(secondTcfScores[mod]) : "select"}
                      onValueChange={(v) => {
                        const score = v === "select" ? 0 : Number(v);
                        const next = secondTcfScores ? { ...secondTcfScores, [mod]: score } : { speaking: 0, listening: 0, reading: 0, writing: 0, [mod]: score };
                        setSecondTcfScores(next);
                        if (score > 0) {
                          updateInput({
                            second_official_language: {
                              ...(input.second_official_language ?? defaultLanguageScores(5)),
                              speaking_clb: next.speaking > 0 ? tcfToNclc("speaking", next.speaking) : (input.second_official_language?.speaking_clb ?? 5),
                              listening_clb: next.listening > 0 ? tcfToNclc("listening", next.listening) : (input.second_official_language?.listening_clb ?? 5),
                              reading_clb: next.reading > 0 ? tcfToNclc("reading", next.reading) : (input.second_official_language?.reading_clb ?? 5),
                              writing_clb: next.writing > 0 ? tcfToNclc("writing", next.writing) : (input.second_official_language?.writing_clb ?? 5),
                            },
                          });
                        }
                        handleStepChange("second_lang_tcf");
                      }}
                    >
                      <SelectTrigger id={`second-tcf-${mod}`} className="h-10 text-sm">
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="select">Select...</SelectItem>
                        {options.map((o) => (
                          <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                );
              })}
            </div>
            {secondTcfScores && (secondTcfScores.speaking > 0 || secondTcfScores.listening > 0 || secondTcfScores.reading > 0 || secondTcfScores.writing > 0) && (
              <div className="mt-4 rounded-lg border bg-muted/30 p-4 text-sm">
                <p className="font-medium mb-2">Calculated NCLC (CLB) levels</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {secondTcfScores.speaking > 0 && <span>Speaking: NCLC {tcfToNclc("speaking", secondTcfScores.speaking)}</span>}
                  {secondTcfScores.listening > 0 && <span>Listening: NCLC {tcfToNclc("listening", secondTcfScores.listening)}</span>}
                  {secondTcfScores.reading > 0 && <span>Reading: NCLC {tcfToNclc("reading", secondTcfScores.reading)}</span>}
                  {secondTcfScores.writing > 0 && <span>Writing: NCLC {tcfToNclc("writing", secondTcfScores.writing)}</span>}
                </div>
              </div>
            )}
          </div>
        )}
        {step === "second_lang_clb" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              Enter your second language test scores (CLB level)
            </Label>
            <ChoiceChips
              options={CLB_SECOND_LANG_OPTIONS.map((o) => ({
                value: String(o.value),
                label: o.label,
              }))}
              value={String(input.second_official_language?.reading_clb ?? "")}
              onChange={(v) => {
                updateInput({ second_official_language: defaultLanguageScores(Number(v)) });
                handleStepChange("second_lang_clb");
              }}
            />
          </div>
        )}
        {step === "canadian_work" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              6i) In the last 10 years, how many years of skilled work experience in Canada do you have?
            </Label>
            <p className="text-sm text-muted-foreground mt-2 mb-2">
              Skilled work must be paid, full-time (or equivalent part-time), in Canada, for a Canadian employer, NOC TEER 0, 1, 2, or 3.{" "}
              <a href="https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/eligibility/find-noc-occupation.html" target="_blank" rel="noopener noreferrer" className="text-primary underline hover:no-underline">Find your NOC</a>
            </p>
            <ChoiceChips
              layout="grid2"
              options={CANADIAN_WORK_OPTIONS.map((o) => ({
                value: String(o.value),
                label: o.label,
              }))}
              value={
                input.canadian_work_experience_years === WORK_SELECT
                  ? ""
                  : String(input.canadian_work_experience_years)
              }
              onChange={(v) => {
                const years = Number(v);
                updateInput({
                  canadian_work_experience_years: years,
                });
                handleStepChange("canadian_work");
              }}
            />
          </div>
        )}
        {step === "canadian_work_high_wage" && (
          <div className="space-y-4">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Labour Market Integration — Extra Points
            </span>
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block mt-1 leading-snug">
              6i-b) Do you have at least 12 months of Canadian skilled work experience in a high-wage occupation?
            </Label>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Choose the highest wage tier where you have at least 12 months (1,560 hours) of eligible Canadian experience in the last 10 years. Tiers are based on the occupation&apos;s national median wage (NOC), not your personal salary.{" "}
              <a
                href={HIGH_WAGE_OCCUPATIONS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline hover:no-underline"
              >
                Check the high-wage occupation list
              </a>
            </p>
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3 space-y-2.5 text-sm">
              {altOccupationMatch ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-muted-foreground">
                    Synced occupation for this calculation:{" "}
                    <span className="font-medium text-foreground">
                      NOC {altOccupationMatch.nocCode} — {altOccupationMatch.jobTitle}
                    </span>{" "}
                    ({getHighWageTierLabel(altOccupationMatch.highWageTier)} → +
                    {getHighWagePointsForTier(altOccupationMatch.highWageTier).workExtra} pts)
                  </p>
                  <div className="flex items-center gap-2">
                    {primaryOccupation && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => {
                          setAltOccupationMatch(null);
                          setAltOccupationOpen(false);
                          applySyncedHighWageTier(
                            primaryOccupation.highWageTier,
                            "canadian_work_high_wage"
                          );
                        }}
                      >
                        Use primary NOC
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => setAltOccupationOpen((o) => !o)}
                    >
                      {altOccupationOpen ? "Hide search" : "Search another"}
                    </Button>
                  </div>
                </div>
              ) : primaryOccupation ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-muted-foreground">
                    Using your primary occupation:{" "}
                    <span className="font-medium text-foreground">
                      NOC {primaryOccupation.nocCode} — {primaryOccupation.jobTitle}
                    </span>{" "}
                    ({getHighWageTierLabel(primaryOccupation.highWageTier)} → +
                    {getHighWagePointsForTier(primaryOccupation.highWageTier).workExtra} pts)
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2.5 text-xs"
                    onClick={() => setAltOccupationOpen((o) => !o)}
                  >
                    {altOccupationOpen ? "Hide search" : "Use a different occupation"}
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-muted-foreground">
                    Not sure which wage tier your occupation falls under?
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2.5 text-xs"
                    onClick={() => setAltOccupationOpen((o) => !o)}
                  >
                    {altOccupationOpen ? "Hide search" : "Search by NOC / job title"}
                  </Button>
                </div>
              )}
              {altOccupationOpen && (
                <OwpsNocPicker
                  compact
                  showHighWageBadge
                  showOwpsMapping={false}
                  hideSelectedBanner
                  onSelect={(m) => {
                    setAltOccupationMatch(m);
                    setAltOccupationOpen(false);
                    applySyncedHighWageTier(m.highWageTier, "canadian_work_high_wage");
                  }}
                />
              )}
            </div>
            <ChoiceChips
              layout="stack"
              options={CANADIAN_WORK_HIGH_WAGE_OPTIONS}
              value={canadianWorkHighWageTier === "select" ? "" : canadianWorkHighWageTier}
              onChange={(v) => {
                applySyncedHighWageTier(v as HighWageTier, "canadian_work_high_wage");
              }}
            />
          </div>
        )}
        {step === "foreign_work" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              6ii) In the last 10 years, how many total years of foreign skilled work experience do you have?
            </Label>
            <p className="text-sm text-muted-foreground mt-2 mb-2">
              Paid, full-time (or equal part-time), in one occupation (NOC TEER 0, 1, 2 or 3).
            </p>
            <ChoiceChips
              layout="grid2"
              options={FOREIGN_WORK_OPTIONS.map((o) => ({
                value: String(o.value),
                label: o.label,
              }))}
              value={
                input.foreign_work_experience_years === WORK_SELECT
                  ? ""
                  : String(Math.min(input.foreign_work_experience_years, 3))
              }
              onChange={(v) => {
                updateInput({ foreign_work_experience_years: Number(v) });
                handleStepChange("foreign_work");
              }}
            />
          </div>
        )}
        {step === "spouse_factors" && input.spouse && (
          <div className="space-y-4">
            <h3 className="text-lg font-medium tracking-[-0.015em] text-foreground leading-snug">B. Spouse or common-law partner factors</h3>
            <div className="space-y-1.5">
              <Label className="text-sm font-normal text-foreground/90 leading-snug">Spouse&apos;s level of education</Label>
              <Select
                value={(input.spouse.education_level as string) === "select" ? "select" : input.spouse.education_level}
                onValueChange={(v) => {
                  updateInput({
                    spouse: { ...input.spouse!, education_level: (v === "select" ? "select" : v) as EducationLevel },
                  });
                  handleStepChange("spouse_factors");
                }}
              >
                <SelectTrigger className="h-10 text-sm">
                  <SelectValue placeholder="Select..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="select">Select...</SelectItem>
                  {EDUCATION_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-normal text-foreground/90 leading-snug">Spouse&apos;s first official language (CLB)</Label>
              <ChoiceChips
                options={CLB_SECOND_LANG_OPTIONS.map((o) => ({
                  value: String(o.value),
                  label: o.label,
                }))}
                value={
                  input.spouse.first_official_language.reading_clb === CLB_SELECT
                    ? ""
                    : String(input.spouse.first_official_language.reading_clb)
                }
                onChange={(v) => {
                  updateInput({
                    spouse: {
                      ...input.spouse!,
                      first_official_language: defaultLanguageScores(Number(v)),
                    },
                  });
                  handleStepChange("spouse_factors");
                }}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-normal text-foreground/90 block leading-snug">
                12) In the last 10 years, how many years of skilled work experience in Canada does your spouse/common-law partner have?
              </Label>
              <p className="text-sm text-muted-foreground">
                It must have been paid, full-time (or an equal amount in part-time), and in one or more NOC TEER category 0, 1, 2, or 3 jobs.
              </p>
              <ChoiceChips
                layout="grid2"
                options={CANADIAN_WORK_OPTIONS.map((o) => ({
                  value: String(o.value),
                  label: o.label,
                }))}
                value={
                  input.spouse.canadian_work_experience_years === WORK_SELECT
                    ? ""
                    : String(
                        Math.min(
                          Math.floor(input.spouse.canadian_work_experience_years),
                          5
                        )
                      )
                }
                onChange={(v) => {
                  updateInput({
                    spouse: {
                      ...input.spouse!,
                      canadian_work_experience_years: Number(v),
                    },
                  });
                  handleStepChange("spouse_factors");
                }}
              />
            </div>
          </div>
        )}
        {step === "trade_certificate" && (
          <div className="space-y-4">
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block leading-snug">
              7) Do you have a certificate of qualification from a Canadian province, territory or federal body?
            </Label>
            <p className="text-sm text-muted-foreground mt-2 mb-2">
              A certificate lets people work in some skilled trades in Canada. This isn&apos;t the same as a provincial nomination.
            </p>
            <ChoiceChips
              options={YES_NO_OPTIONS}
              value={tradeCertificateAnswer === "select" ? "" : tradeCertificateAnswer}
              onChange={(v) => {
                const answer = v as "yes" | "no";
                setTradeCertificateAnswer(answer);
                updateInput({ has_trade_certificate_of_qualification: answer === "yes" });
                handleStepChange("trade_certificate");
              }}
            />
          </div>
        )}
        {step === "job_offer" && (
          <div className="space-y-4">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Labour Market Integration
            </span>
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block mt-1 leading-snug">
              8) Do you have a qualifying job offer in Canada?
            </Label>
            <p className="text-sm text-muted-foreground mt-2 mb-2 leading-relaxed">
              As of November 3, 2026, an LMIA is no longer required for Express Entry job offer points. The job offer must be full-time, continuous, non-seasonal, for at least 1 year in a skilled occupation (NOC TEER 0–3). Points are awarded only if the occupation is on the high-wage occupation list.
            </p>
            <ChoiceChips
              options={YES_NO_OPTIONS}
              value={jobOfferAnswer === "select" ? "" : jobOfferAnswer}
              onChange={(v) => {
                const answer = v as "yes" | "no";
                setJobOfferAnswer(answer);
                updateInput({
                  has_valid_job_offer: answer === "yes",
                });
                handleStepChange("job_offer");
              }}
            />
          </div>
        )}
        {step === "job_offer_high_wage" && (
          <div className="space-y-4">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Labour Market Integration — Job Offer
            </span>
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block mt-1 leading-snug">
              8b) Is your qualifying job offer in a high-wage occupation?
            </Label>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Under Labour Market Integration, IRCC awards the <span className="font-medium text-foreground">higher</span> of your Canadian work experience points or your qualifying high-wage job offer points (never both combined).{" "}
              <a
                href={HIGH_WAGE_OCCUPATIONS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline hover:no-underline"
              >
                Check the high-wage occupation list
              </a>
            </p>
            <div className="rounded-lg border border-border/70 bg-muted/30 p-3 space-y-2.5 text-sm">
              {altOccupationMatch ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-muted-foreground">
                    Synced occupation for this calculation:{" "}
                    <span className="font-medium text-foreground">
                      NOC {altOccupationMatch.nocCode} — {altOccupationMatch.jobTitle}
                    </span>{" "}
                    ({getHighWageTierLabel(altOccupationMatch.highWageTier)} →{" "}
                    {getHighWagePointsForTier(altOccupationMatch.highWageTier).jobOffer} pts)
                  </p>
                  <div className="flex items-center gap-2">
                    {primaryOccupation && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => {
                          setAltOccupationMatch(null);
                          setAltOccupationOpen(false);
                          applySyncedHighWageTier(
                            primaryOccupation.highWageTier,
                            "job_offer_high_wage"
                          );
                        }}
                      >
                        Use primary NOC
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => setAltOccupationOpen((o) => !o)}
                    >
                      {altOccupationOpen ? "Hide search" : "Search another"}
                    </Button>
                  </div>
                </div>
              ) : primaryOccupation ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-muted-foreground">
                    Using your primary occupation:{" "}
                    <span className="font-medium text-foreground">
                      NOC {primaryOccupation.nocCode} — {primaryOccupation.jobTitle}
                    </span>{" "}
                    ({getHighWageTierLabel(primaryOccupation.highWageTier)} →{" "}
                    {getHighWagePointsForTier(primaryOccupation.highWageTier).jobOffer} pts)
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2.5 text-xs"
                    onClick={() => setAltOccupationOpen((o) => !o)}
                  >
                    {altOccupationOpen ? "Hide search" : "Use a different occupation"}
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-muted-foreground">
                    Not sure which wage tier this job offer falls under?
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2.5 text-xs"
                    onClick={() => setAltOccupationOpen((o) => !o)}
                  >
                    {altOccupationOpen ? "Hide search" : "Search by NOC / job title"}
                  </Button>
                </div>
              )}
              {altOccupationOpen && (
                <OwpsNocPicker
                  compact
                  showHighWageBadge
                  showOwpsMapping={false}
                  hideSelectedBanner
                  onSelect={(m) => {
                    setAltOccupationMatch(m);
                    setAltOccupationOpen(false);
                    applySyncedHighWageTier(m.highWageTier, "job_offer_high_wage");
                  }}
                />
              )}
            </div>
            <ChoiceChips
              layout="stack"
              options={JOB_OFFER_HIGH_WAGE_OPTIONS}
              value={jobOfferHighWageTier === "select" ? "" : jobOfferHighWageTier}
              onChange={(v) => {
                applySyncedHighWageTier(v as HighWageTier, "job_offer_high_wage");
              }}
            />
          </div>
        )}
        {step === "nomination" && (
          <div className="space-y-4">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Additional Points</span>
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block mt-1 leading-snug">
              9) Do you have a nomination certificate from a province or territory?
            </Label>
            <ChoiceChips
              options={YES_NO_OPTIONS}
              value={nominationAnswer === "select" ? "" : nominationAnswer}
              onChange={(v) => {
                const answer = v as "yes" | "no";
                setNominationAnswer(answer);
                updateInput({ has_provincial_nomination: answer === "yes" });
                handleStepChange("nomination");
              }}
            />
          </div>
        )}
        {step === "sibling" && (
          <div className="space-y-4">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Additional Points</span>
            <Label className="text-lg font-medium tracking-[-0.015em] text-foreground block mt-1 leading-snug">
              10) Do you or your spouse have at least one brother or sister living in Canada who is a citizen or permanent resident?
            </Label>
            <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
              Must be 18+, related by blood, marriage, common-law or adoption, with a parent in common.
            </p>
            <ChoiceChips
              options={YES_NO_OPTIONS}
              value={siblingAnswer === "select" ? "" : siblingAnswer}
              onChange={(v) => {
                const answer = v as "yes" | "no";
                setSiblingAnswer(answer);
                updateInput({ has_sibling_in_canada: answer === "yes" });
                handleStepChange("sibling");
              }}
            />
          </div>
        )}
      </>
    );
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground leading-relaxed">
          Calculate your Comprehensive Ranking System score for Express Entry.
        </p>
        <CalculatorEstimateDisclaimer />
      </div>

      {editingSavedProfile && !profileLoading && (
        <p className="rounded-lg border border-border/60 bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          Editing your saved CRS profile. Step through each answer, then recalculate and save on the last step.
        </p>
      )}

      <form
        className="space-y-6"
        onSubmit={(e) => e.preventDefault()}
      >
        <Card className="shadow-sm rounded-2xl border-border/60">
          <CardContent className="flex min-h-[22rem] flex-col p-8 pt-8 sm:min-h-[24rem]">
            {profileLoading ? (
              <div className="space-y-6">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-2 w-full" />
                <Skeleton className="h-8 w-3/4 max-w-md" />
                <Skeleton className="h-11 w-full max-w-lg" />
              </div>
            ) : currentStepId ? (
              <>
                <div className="mb-8 space-y-3">
                  <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
                    <span>
                      Step {stepIndex + 1} of {visibleSteps.length}
                    </span>
                    <button
                      type="button"
                      onClick={handleReset}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset
                    </button>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex-1">
                  <StepFormContent formStepId={currentStepId} />
                </div>

                <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-border/40 pt-6">
                  <Button
                    type="button"
                    variant="hexOutline"
                    onClick={handleBack}
                    disabled={stepIndex === 0 || loading}
                    className="rounded-md"
                  >
                    Back
                  </Button>
                  <Button
                    type="button"
                    variant="hexHighlight"
                    onClick={handleNext}
                    disabled={!canGoNext || loading}
                    className="rounded-md min-w-[9rem]"
                  >
                    {loading && isLastStep ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Calculating...
                      </>
                    ) : isLastStep ? (
                      <>
                        <Calculator className="mr-2 h-4 w-4" />
                        Calculate
                      </>
                    ) : (
                      "Next"
                    )}
                  </Button>
                </div>
              </>
            ) : null}
          </CardContent>
        </Card>

        {error && (
          <div className="flex items-center gap-2 p-4 rounded-lg bg-destructive/10 text-destructive">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <p>{error}</p>
          </div>
        )}
      </form>

      {result && (
        <Card className="border-primary/50" translate="no">
          <CardHeader>
            <CardTitle className="text-[15px] sm:text-base font-medium text-foreground">Your CRS Score</CardTitle>
            <CardDescription className="text-xs sm:text-[13px]">Comprehensive Ranking System breakdown</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <p className="text-xs text-muted-foreground">
              This is an estimate only. Official CRS scores are determined by IRCC. Always verify with
              official sources.
            </p>
            <div className="text-center">
              <p className="text-4xl sm:text-5xl font-semibold tracking-tight text-foreground tabular-nums">{result.total_crs}</p>
              <p className="text-sm text-muted-foreground mt-1">Total points (out of 1,270)</p>
              {user && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  disabled={saving || !lastSanitizedInputRef.current}
                  onClick={async () => {
                    const sanitized = lastSanitizedInputRef.current;
                    if (!sanitized || !result) return;
                    setSaving(true);
                    const formDraft = buildCurrentFormDraft();
                    const { error: saveError } = await saveCrsScore(
                      user.uid,
                      sanitized,
                      result,
                      formDraft
                    );
                    setSaving(false);
                    if (saveError) {
                      toast({
                        variant: "destructive",
                        title: "Failed to save",
                        description: saveError,
                      });
                    } else {
                      setEditingSavedProfile(true);
                      toast({
                        title: "Saved to profile",
                        description: "Your CRS score has been saved to your profile.",
                      });
                    }
                  }}
                >
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Save to profile
                </Button>
              )}
            </div>

            <Separator />

            <div className="space-y-3 text-sm" translate="no">
              <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Component breakdown</h4>

              <CrsBreakdownSection
                title="A. Core human capital"
                total={result.components.core_human_capital}
              >
                <div className="flex justify-between">
                  <span>Age</span>
                  <span className="tabular-nums">{result.details.age_core}</span>
                </div>
                <div className="flex justify-between">
                  <span>Education</span>
                  <span className="tabular-nums">{result.details.education_core}</span>
                </div>
                <div className="flex justify-between">
                  <span>First official language</span>
                  <span className="tabular-nums">{result.details.first_language_core}</span>
                </div>
                <div className="flex justify-between">
                  <span>Second official language</span>
                  <span className="tabular-nums">{result.details.second_language_core}</span>
                </div>
                <div className="flex justify-between font-medium text-foreground pt-1">
                  <span>Labour market integration</span>
                  <span className="tabular-nums">
                    {result.details.labour_market_integration ?? result.details.canadian_work_core}
                  </span>
                </div>
                <div className="ml-2 flex justify-between">
                  <span>Canadian work experience (base)</span>
                  <span className="tabular-nums">{result.details.canadian_work_core}</span>
                </div>
                <div className="ml-2 flex justify-between">
                  <span>High-wage Canadian work extra</span>
                  <span className="tabular-nums">+{result.details.canadian_work_high_wage_extra ?? 0}</span>
                </div>
                <div className="ml-2 flex justify-between">
                  <span>Qualifying high-wage job offer</span>
                  <span className="tabular-nums">{result.details.job_offer_high_wage ?? 0}</span>
                </div>
                {((result.details.canadian_work_total ?? result.details.canadian_work_core) > 0 ||
                  (result.details.job_offer_high_wage ?? 0) > 0) && (
                  <p className="ml-2 text-xs text-muted-foreground/80">
                    Higher of Canadian work experience or qualifying job offer applies (
                    {(result.details.job_offer_high_wage ?? 0) >
                    (result.details.canadian_work_total ?? result.details.canadian_work_core)
                      ? "job offer applied"
                      : "Canadian work experience applied"}
                    ).
                  </p>
                )}
              </CrsBreakdownSection>

              <Separator />

              <CrsBreakdownSection
                title="B. Spouse factors"
                total={result.components.spouse_factors}
              >
                <div className="flex justify-between">
                  <span>Spouse education</span>
                  <span className="tabular-nums">{result.details.spouse_education}</span>
                </div>
                <div className="flex justify-between">
                  <span>Spouse language</span>
                  <span className="tabular-nums">{result.details.spouse_language}</span>
                </div>
                <div className="flex justify-between">
                  <span>Spouse Canadian work</span>
                  <span className="tabular-nums">{result.details.spouse_canadian_work}</span>
                </div>
              </CrsBreakdownSection>

              <Separator />

              <CrsBreakdownSection
                title="C. Skill transferability"
                total={result.components.skill_transferability}
              >
                <div className="flex justify-between font-medium text-foreground">
                  <span>Education (max 50)</span>
                  <span className="tabular-nums">{result.details.transfer_education}</span>
                </div>
                <div className="ml-2 flex justify-between">
                  <span>Education + language</span>
                  <span className="tabular-nums">{result.details.transfer_edu_language}</span>
                </div>
                <div className="ml-2 flex justify-between">
                  <span>Education + Canadian work</span>
                  <span className="tabular-nums">{result.details.transfer_edu_canadian_work}</span>
                </div>
                <div className="flex justify-between font-medium text-foreground">
                  <span>Foreign work (max 50)</span>
                  <span className="tabular-nums">{result.details.transfer_foreign_work}</span>
                </div>
                <div className="ml-2 flex justify-between">
                  <span>Foreign work + language</span>
                  <span className="tabular-nums">{result.details.transfer_foreign_language}</span>
                </div>
                <div className="ml-2 flex justify-between">
                  <span>Foreign work + Canadian work</span>
                  <span className="tabular-nums">{result.details.transfer_foreign_canadian_work}</span>
                </div>
                <div className="flex justify-between">
                  <span>Trade certificate (max 50)</span>
                  <span className="tabular-nums">{result.details.transfer_trade_certificate}</span>
                </div>
              </CrsBreakdownSection>

              <Separator />

              <CrsBreakdownSection
                title="D. Additional points"
                total={result.components.additional_points}
              >
                <div className="flex justify-between">
                  <span>Sibling in Canada</span>
                  <span className="tabular-nums">{result.details.additional_sibling}</span>
                </div>
                <div className="flex justify-between">
                  <span>French language bonus</span>
                  <span className="tabular-nums">{result.details.additional_french}</span>
                </div>
                <div className="flex justify-between">
                  <span>Education in Canada</span>
                  <span className="tabular-nums">{result.details.additional_education_canada}</span>
                </div>
                <div className="flex justify-between">
                  <span>Provincial nomination</span>
                  <span className="tabular-nums">{result.details.additional_pnp}</span>
                </div>
              </CrsBreakdownSection>
            </div>

            {lastSanitizedInputRef.current && (
              <div className="pt-2">
                <CrsScoreAssistantChat
                  crsInput={lastSanitizedInputRef.current}
                  result={result}
                  source="classic_form"
                />
              </div>
            )}

            <Collapsible className="mt-4">
              <CollapsibleTrigger className="flex items-center gap-2 text-sm font-medium text-primary hover:underline">
                <ChevronDown className="h-4 w-4" />
                Advanced: See how different language scores would affect your CRS
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="mt-4 space-y-4 rounded-lg border bg-muted/30 p-4">
                  {(() => {
                    const testType = firstLangTestType === "select" ? "ielts" : firstLangTestType;
                    const baseScores: TestScores =
                      hypotheticalTestScores ??
                      (testType === "ielts" && ieltsScores && (ieltsScores.speaking > 0 || ieltsScores.listening > 0 || ieltsScores.reading > 0 || ieltsScores.writing > 0)
                        ? ieltsScores
                        : testType === "celpip_g" && celpipScores && (celpipScores.speaking > 0 || celpipScores.listening > 0 || celpipScores.reading > 0 || celpipScores.writing > 0)
                          ? celpipScores
                          : testType === "pte_core" && pteScores && (pteScores.speaking > 0 || pteScores.listening > 0 || pteScores.reading > 0 || pteScores.writing > 0)
                            ? pteScores
                            : testType === "tef_canada" && tefScores && (tefScores.speaking > 0 || tefScores.listening > 0 || tefScores.reading > 0 || tefScores.writing > 0)
                              ? tefScores
                              : testType === "tcf_canada" && tcfScores && (tcfScores.speaking > 0 || tcfScores.listening > 0 || tcfScores.reading > 0 || tcfScores.writing > 0)
                                ? tcfScores
                                : (() => {
                                    const fl = input.first_official_language;
                                    const norm = (c: number) => (c === CLB_SELECT || c < 4 ? 7 : Math.min(c, 10));
                                    return {
                                      speaking: norm(fl?.speaking_clb ?? 7),
                                      listening: norm(fl?.listening_clb ?? 7),
                                      reading: norm(fl?.reading_clb ?? 7),
                                      writing: norm(fl?.writing_clb ?? 7),
                                    };
                                  })());
                    const getOptions = (mod: "speaking" | "listening" | "reading" | "writing") => {
                      if (testType === "ielts") return IELTS_BAND_OPTIONS;
                      if (testType === "celpip_g") return CELPIP_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
                      if (testType === "pte_core") return PTE_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
                      if (testType === "tef_canada") {
                        if (mod === "speaking") return TEF_SPEAKING_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
                        if (mod === "listening") return TEF_LISTENING_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
                        if (mod === "reading") return TEF_READING_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
                        return TEF_WRITING_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
                      }
                      if (testType === "tcf_canada") {
                        if (mod === "speaking" || mod === "writing") return TCF_SW_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
                        if (mod === "listening") return TCF_LISTENING_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
                        return TCF_READING_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
                      }
                      return CLB_SIMULATOR_OPTIONS;
                    };
                    const displayScores = baseScores;
                    const displayLang = testScoresToClb(testType, displayScores);
                    return (
                    <>
                      <p className="text-sm text-muted-foreground">
                        Enter hypothetical {testType === "ielts" ? "IELTS" : testType === "celpip_g" ? "CELPIP" : testType === "pte_core" ? "PTE Core" : testType === "tef_canada" ? "TEF Canada" : testType === "tcf_canada" ? "TCF Canada" : "CLB"} scores to see how your CRS would change. Save a hypothetical score separately—it appears in its own card on your dashboard with the language breakdown (e.g. L:8 R:7 S:6 W:8), without overwriting your current score.
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {(["speaking", "listening", "reading", "writing"] as const).map((mod) => {
                          const options = getOptions(mod);
                          return (
                            <div key={mod} className="space-y-1.5">
                              <Label className="text-xs font-medium text-muted-foreground">{mod.charAt(0).toUpperCase() + mod.slice(1)}</Label>
                              <Select
                                value={displayScores[mod] > 0 ? String(displayScores[mod]) : "select"}
                                onValueChange={(v) => {
                                  const val = v === "select" ? 0 : Number(v);
                                  setHypotheticalTestScores((prev) => ({
                                    ...(prev ?? baseScores),
                                    [mod]: val,
                                  }));
                                }}
                              >
                                <SelectTrigger className="h-9">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="select">Select...</SelectItem>
                                  {options.map((o) => (
                                    <SelectItem key={o.value} value={String(o.value)}>
                                      {o.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          );
                        })}
                      </div>
                      {displayScores.speaking > 0 || displayScores.listening > 0 || displayScores.reading > 0 || displayScores.writing > 0 ? (
                        <div className="rounded border bg-background/50 p-2 text-xs text-muted-foreground">
                          <span className="font-medium">Calculated CLB: </span>
                          Speaking {displayLang.speaking_clb}, Listening {displayLang.listening_clb}, Reading {displayLang.reading_clb}, Writing {displayLang.writing_clb}
                        </div>
                      ) : null}
                      <div className="flex flex-wrap gap-2">
                        {[7, 8, 9, 10].map((clb) => (
                          <Button
                            key={clb}
                            variant="outline"
                            size="sm"
                            onClick={() => setHypotheticalTestScores(getTestScoresForClb(testType, clb))}
                          >
                            All CLB {clb}
                          </Button>
                        ))}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setHypotheticalTestScores(null)}
                        >
                          Reset to current
                        </Button>
                      </div>
                      {(() => {
                        const baseSanitized: CrsInput = {
                          ...input,
                          age: input.age === AGE_SELECT ? 30 : input.age,
                          education_level:
                            (input.education_level as string) === "select"
                              ? "bachelor_or_3plus_year"
                              : input.education_level,
                          first_official_language: displayLang,
                          second_language_test_type:
                            secondLangTestType === "select" ? "not_applicable" : secondLangTestType,
                          canadian_work_experience_years:
                            input.canadian_work_experience_years === WORK_SELECT
                              ? 0
                              : input.canadian_work_experience_years,
                          canadian_work_high_wage_tier:
                            input.canadian_work_experience_years >= 1
                              ? canadianWorkHighWageTier === "select"
                                ? "none"
                                : canadianWorkHighWageTier
                              : "none",
                          foreign_work_experience_years:
                            input.foreign_work_experience_years === WORK_SELECT
                              ? 0
                              : input.foreign_work_experience_years,
                          has_valid_job_offer: jobOfferAnswer === "yes",
                          job_offer_high_wage_tier:
                            jobOfferAnswer === "yes"
                              ? jobOfferHighWageTier === "select"
                                ? "none"
                                : jobOfferHighWageTier
                              : "none",
                          spouse: input.spouse
                            ? {
                                ...input.spouse,
                                education_level:
                                  (input.spouse.education_level as string) === "select"
                                    ? "bachelor_or_3plus_year"
                                    : input.spouse.education_level,
                                first_official_language:
                                  input.spouse.first_official_language.reading_clb === CLB_SELECT
                                    ? defaultLanguageScores(7)
                                    : input.spouse.first_official_language,
                                canadian_work_experience_years:
                                  input.spouse.canadian_work_experience_years === WORK_SELECT
                                    ? 0
                                    : input.spouse.canadian_work_experience_years,
                              }
                            : input.spouse,
                        };
                        const sanitized = syncFrenchFromInput(baseSanitized);
                        const hypoResult = calculateCrs(sanitized);
                        const diff = hypoResult.total_crs - (result?.total_crs ?? 0);
                        const hasAllScores = displayScores.speaking > 0 && displayScores.listening > 0 && displayScores.reading > 0 && displayScores.writing > 0;
                        const formatScore = (v: number) => (v % 1 === 0 ? String(v) : v.toFixed(1));
                        const langLabel = `L:${formatScore(displayScores.listening)} R:${formatScore(displayScores.reading)} S:${formatScore(displayScores.speaking)} W:${formatScore(displayScores.writing)}`;
                        const testName = testType === "ielts" ? "IELTS" : testType === "celpip_g" ? "CELPIP" : testType === "pte_core" ? "PTE" : testType === "tef_canada" ? "TEF" : testType === "tcf_canada" ? "TCF" : "CLB";
                        return (
                          <div className="space-y-3">
                            <div className="text-sm font-medium">
                              <span className="text-muted-foreground">With these scores, your CRS would be: </span>
                              <span className="font-medium text-foreground tabular-nums">{hypoResult.total_crs}</span>
                              {diff !== 0 && (
                                <span className={diff > 0 ? "text-green-600" : "text-destructive"}>
                                  {" "}
                                  ({diff > 0 ? "+" : ""}
                                  {diff} pts)
                                </span>
                              )}
                            </div>
                            {hasAllScores && (
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs text-muted-foreground">
                                  {testName} {langLabel}
                                </span>
                                {user && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={saving}
                                    onClick={async () => {
                                      setSaving(true);
                                      const { error: saveError } = await saveHypotheticalCrsScore(
                                        user.uid,
                                        sanitized,
                                        hypoResult,
                                        `${testName} ${langLabel}`
                                      );
                                      setSaving(false);
                                      if (saveError) {
                                        toast({
                                          variant: "destructive",
                                          title: "Failed to save",
                                          description: saveError,
                                        });
                                      } else {
                                        toast({
                                          title: "Hypothetical score saved",
                                          description: `Shown separately on your dashboard (${testName} ${langLabel}).`,
                                        });
                                      }
                                    }}
                                  >
                                    {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                    Save as hypothetical
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </>
                    );
                  })()}
                </div>
              </CollapsibleContent>
            </Collapsible>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
