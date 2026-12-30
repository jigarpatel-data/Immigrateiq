"use client";

import { ExternalLink } from "lucide-react";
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
  LANGUAGE_TEST_OPTIONS,
  getModuleScoreOptions,
  type LanguageModule,
  type LanguageTestType,
} from "@/lib/clb-conversion";
import {
  AB_CLB_ABILITY_OPTIONS,
  AB_ENGLISH_BAND_POINTS,
  AB_EOI_SECTION_MAX,
  AB_FRENCH_BAND_POINTS,
  AB_NCLC_ABILITY_OPTIONS,
  IRCC_LANGUAGE_EQUIVALENCY_URL,
  abLanguageBandLabel,
  convertAbModuleScoresToClb,
  deriveAbLanguageBand,
  type AbEoiClbAbility,
  type AbEoiLanguageMode,
} from "@/lib/alberta-eoi";

export type AlbertaLanguageEntryValue = {
  mode: AbEoiLanguageMode | "";
  testType: LanguageTestType | "";
  clbReading: AbEoiClbAbility | "";
  clbWriting: AbEoiClbAbility | "";
  clbListening: AbEoiClbAbility | "";
  clbSpeaking: AbEoiClbAbility | "";
  rawReading: number | "";
  rawWriting: number | "";
  rawListening: number | "";
  rawSpeaking: number | "";
};

type Props = {
  language: "english" | "french";
  value: AlbertaLanguageEntryValue;
  onChange: (partial: Partial<AlbertaLanguageEntryValue>) => void;
};

const MODULES: LanguageModule[] = [
  "reading",
  "writing",
  "listening",
  "speaking",
];

const MODULE_LABEL: Record<LanguageModule, string> = {
  reading: "Reading",
  writing: "Writing",
  listening: "Listening",
  speaking: "Speaking",
};

const ENGLISH_TEST_OPTIONS = LANGUAGE_TEST_OPTIONS.filter(
  (opt) =>
    opt.value === "celpip_g" ||
    opt.value === "ielts" ||
    opt.value === "pte_core"
);

const FRENCH_TEST_OPTIONS = LANGUAGE_TEST_OPTIONS.filter(
  (opt) => opt.value === "tef_canada" || opt.value === "tcf_canada"
);

function clbField(
  module: LanguageModule
): "clbReading" | "clbWriting" | "clbListening" | "clbSpeaking" {
  if (module === "reading") return "clbReading";
  if (module === "writing") return "clbWriting";
  if (module === "listening") return "clbListening";
  return "clbSpeaking";
}

function rawField(
  module: LanguageModule
): "rawReading" | "rawWriting" | "rawListening" | "rawSpeaking" {
  if (module === "reading") return "rawReading";
  if (module === "writing") return "rawWriting";
  if (module === "listening") return "rawListening";
  return "rawSpeaking";
}

function getAbModuleScoreOptions(
  test: LanguageTestType,
  module: LanguageModule
): { value: number; label: string }[] {
  const base = getModuleScoreOptions(test, module);
  if (test === "celpip_g") {
    return [{ value: 3, label: "Below 4 (Below CLB 4)" }, ...base];
  }
  if (test === "ielts") {
    return [{ value: 3.0, label: "3.0 or below (Below CLB 4)" }, ...base];
  }
  if (test === "pte_core") {
    return [...base, { value: 0, label: "Below CLB 4 minimum" }];
  }
  if (test === "tef_canada") {
    return [...base, { value: 0, label: "Below NCLC 4 minimum" }];
  }
  if (test === "tcf_canada") {
    return [...base, { value: 0, label: "Below NCLC 4 minimum" }];
  }
  return base;
}

/** Apply raw test scores → AAIP CLB/NCLC abilities (with 3 representing Below 4). */
export function applyAbTestScoresToClbAbilities(
  value: AlbertaLanguageEntryValue
): Partial<AlbertaLanguageEntryValue> | null {
  if (
    value.mode !== "test_scores" ||
    !value.testType ||
    value.rawReading === "" ||
    value.rawWriting === "" ||
    value.rawListening === "" ||
    value.rawSpeaking === ""
  ) {
    return null;
  }
  const converted = convertAbModuleScoresToClb(value.testType, {
    reading: value.rawReading,
    writing: value.rawWriting,
    listening: value.rawListening,
    speaking: value.rawSpeaking,
  });
  return {
    clbReading: converted.reading,
    clbWriting: converted.writing,
    clbListening: converted.listening,
    clbSpeaking: converted.speaking,
  };
}

const ENGLISH_MODE_CHOICES: { value: AbEoiLanguageMode; label: string }[] = [
  { value: "clb", label: "CLB levels" },
  { value: "test_scores", label: "Test scores" },
  { value: "no_test", label: "No test" },
];

const FRENCH_MODE_CHOICES: { value: AbEoiLanguageMode; label: string }[] = [
  { value: "no_test", label: "No test" },
  { value: "clb", label: "NCLC levels" },
  { value: "test_scores", label: "Test scores" },
];

export function AlbertaEoiLanguageScoreFields({
  language,
  value,
  onChange,
}: Props) {
  const isEnglish = language === "english";
  const maxPoints = isEnglish
    ? AB_EOI_SECTION_MAX.englishLanguage
    : AB_EOI_SECTION_MAX.frenchLanguage;
  const bandPointsTable = isEnglish
    ? AB_ENGLISH_BAND_POINTS
    : AB_FRENCH_BAND_POINTS;
  const modeChoices = isEnglish ? ENGLISH_MODE_CHOICES : FRENCH_MODE_CHOICES;
  const testOptions = isEnglish ? ENGLISH_TEST_OPTIONS : FRENCH_TEST_OPTIONS;
  const abilityOptions = isEnglish
    ? AB_CLB_ABILITY_OPTIONS
    : AB_NCLC_ABILITY_OPTIONS;
  const scaleLabel = isEnglish ? "CLB" : "NCLC";
  const labelId = isEnglish ? "ab-eoi-english-mode" : "ab-eoi-french-mode";
  const heading = isEnglish ? "English (CLB)" : "French (NCLC)";

  const testPreview =
    value.mode === "test_scores" &&
    value.testType &&
    value.rawReading !== "" &&
    value.rawWriting !== "" &&
    value.rawListening !== "" &&
    value.rawSpeaking !== ""
      ? convertAbModuleScoresToClb(value.testType, {
          reading: value.rawReading,
          writing: value.rawWriting,
          listening: value.rawListening,
          speaking: value.rawSpeaking,
        })
      : null;

  const clbPreview =
    value.mode === "clb" &&
    typeof value.clbReading === "number" &&
    typeof value.clbWriting === "number" &&
    typeof value.clbListening === "number" &&
    typeof value.clbSpeaking === "number"
      ? deriveAbLanguageBand(
          value.clbReading,
          value.clbWriting,
          value.clbListening,
          value.clbSpeaking
        )
      : null;

  const formatAbility = (n: AbEoiClbAbility) =>
    n <= 3 ? "Below 4" : String(n);

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label
            id={labelId}
            className="text-sm font-medium text-foreground block leading-snug"
          >
            {heading}
          </Label>
          <span className="text-xs font-normal text-muted-foreground tabular-nums">
            Max {maxPoints} pts
          </span>
        </div>
        <div
          role="group"
          aria-labelledby={labelId}
          className="grid grid-cols-1 sm:grid-cols-3 gap-2"
        >
          {modeChoices.map((opt) => {
            const selected = value.mode === opt.value;
            return (
              <Button
                key={opt.value}
                type="button"
                variant={selected ? "accentSoft" : "outline"}
                aria-pressed={selected}
                onClick={() =>
                  onChange({
                    mode: opt.value,
                    ...(opt.value === "clb"
                      ? {
                          testType: "",
                          rawReading: "",
                          rawWriting: "",
                          rawListening: "",
                          rawSpeaking: "",
                        }
                      : opt.value === "no_test"
                        ? {
                            testType: "",
                            clbReading: "",
                            clbWriting: "",
                            clbListening: "",
                            clbSpeaking: "",
                            rawReading: "",
                            rawWriting: "",
                            rawListening: "",
                            rawSpeaking: "",
                          }
                        : {}),
                  })
                }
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

      {value.mode === "clb" && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {MODULES.map((mod) => {
              const field = clbField(mod);
              const current = value[field];
              return (
                <div key={mod} className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">
                    {MODULE_LABEL[mod]} {scaleLabel}
                  </Label>
                  <Select
                    value={current === "" ? "select" : String(current)}
                    onValueChange={(v) =>
                      onChange({
                        [field]:
                          v === "select" ? "" : (Number(v) as AbEoiClbAbility),
                      })
                    }
                  >
                    <SelectTrigger className="h-10 text-sm">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="select">Select...</SelectItem>
                      {abilityOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              );
            })}
          </div>
          {clbPreview && (
            <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2">
              <p className="text-muted-foreground">
                Lowest:{" "}
                <span className="font-medium text-foreground">
                  {abLanguageBandLabel(clbPreview.band, language)}
                </span>
              </p>
              <span className="font-medium tabular-nums text-foreground">
                {bandPointsTable[clbPreview.band]} / {maxPoints} pts
              </span>
            </div>
          )}
        </>
      )}

      {value.mode === "test_scores" && (
        <>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-xs font-medium text-muted-foreground">
                Language test
              </Label>
              <a
                href={IRCC_LANGUAGE_EQUIVALENCY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
              >
                IRCC conversion chart
                <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            </div>
            <Select
              value={value.testType || "select"}
              onValueChange={(v) =>
                onChange({
                  testType: v === "select" ? "" : (v as LanguageTestType),
                  rawReading: "",
                  rawWriting: "",
                  rawListening: "",
                  rawSpeaking: "",
                })
              }
            >
              <SelectTrigger className="h-10 text-sm">
                <SelectValue placeholder="Select..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="select">Select...</SelectItem>
                {testOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {value.testType ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {MODULES.map((mod) => {
                const field = rawField(mod);
                const opts = getAbModuleScoreOptions(
                  value.testType as LanguageTestType,
                  mod
                );
                const current = value[field];
                return (
                  <div key={mod} className="space-y-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      {MODULE_LABEL[mod]}
                    </Label>
                    <Select
                      value={current === "" ? "select" : String(current)}
                      onValueChange={(v) => {
                        const nextRaw = v === "select" ? "" : Number(v);
                        onChange({
                          [field]: nextRaw,
                        } as Partial<AlbertaLanguageEntryValue>);
                      }}
                    >
                      <SelectTrigger className="h-10 text-sm">
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        <SelectItem value="select">Select...</SelectItem>
                        {opts.map((opt) => (
                          <SelectItem
                            key={`${language}-${mod}-${opt.value}`}
                            value={String(opt.value)}
                          >
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                );
              })}
            </div>
          ) : null}

          {testPreview && (
            <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2">
              <p className="text-muted-foreground tabular-nums">
                R {formatAbility(testPreview.reading)} · W{" "}
                {formatAbility(testPreview.writing)} · L{" "}
                {formatAbility(testPreview.listening)} · S{" "}
                {formatAbility(testPreview.speaking)}{" "}
                <span className="text-foreground font-medium">
                  → {abLanguageBandLabel(testPreview.band, language)}
                </span>
              </p>
              <span className="font-medium tabular-nums text-foreground">
                {bandPointsTable[testPreview.band]} / {maxPoints} pts
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
