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
  IRCC_LANGUAGE_EQUIVALENCY_URL,
  SK_CLB_ABILITY_OPTIONS,
  SK_FIRST_LANGUAGE_BAND_POINTS,
  SK_SECOND_LANGUAGE_BAND_POINTS,
  SK_SINP_SECTION_MAX,
  convertSkModuleScoresToClb,
  deriveSkLanguageBand,
  skLanguageBandLabel,
  type SkSinpClbAbility,
  type SkSinpFirstLanguageMode,
  type SkSinpSecondLanguageMode,
} from "@/lib/saskatchewan-sinp";

export type SaskatchewanLanguageEntryMode =
  | SkSinpFirstLanguageMode
  | SkSinpSecondLanguageMode;

export type SaskatchewanLanguageEntryValue = {
  mode: SaskatchewanLanguageEntryMode | "";
  testType: LanguageTestType | "";
  clbReading: SkSinpClbAbility | "";
  clbWriting: SkSinpClbAbility | "";
  clbListening: SkSinpClbAbility | "";
  clbSpeaking: SkSinpClbAbility | "";
  rawReading: number | "";
  rawWriting: number | "";
  rawListening: number | "";
  rawSpeaking: number | "";
};

type Props = {
  slot: "first" | "second";
  value: SaskatchewanLanguageEntryValue;
  onChange: (partial: Partial<SaskatchewanLanguageEntryValue>) => void;
  disabled?: boolean;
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

function getSkModuleScoreOptions(
  test: LanguageTestType,
  module: LanguageModule
): { value: number; label: string }[] {
  const base = getModuleScoreOptions(test, module);
  if (test === "celpip_g") {
    return [{ value: 3, label: "Below 4 (Below CLB 4)" }, ...base];
  }
  if (test === "ielts") {
    return [{ value: 3.0, label: "3.0 or below" }, ...base];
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

/** Apply raw test scores → SINP CLB/NCLC abilities (with 3 representing Below CLB 4). */
export function applySkTestScoresToClbAbilities(
  value: SaskatchewanLanguageEntryValue
): Partial<SaskatchewanLanguageEntryValue> | null {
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
  const converted = convertSkModuleScoresToClb(value.testType, {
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

const FIRST_MODE_CHOICES: { value: SkSinpFirstLanguageMode; label: string }[] =
  [
    { value: "clb", label: "CLB / NCLC levels" },
    { value: "test_scores", label: "Test scores (IELTS, CELPIP, etc.)" },
    { value: "no_test", label: "No language test (0 pts)" },
  ];

const SECOND_MODE_CHOICES: {
  value: SkSinpSecondLanguageMode;
  label: string;
}[] = [
  { value: "not_applicable", label: "Not applicable (0 pts)" },
  { value: "clb", label: "CLB / NCLC levels" },
  { value: "test_scores", label: "Test scores (IELTS, CELPIP, etc.)" },
];

export function SaskatchewanSinpLanguageScoreFields({
  slot,
  value,
  onChange,
  disabled = false,
}: Props) {
  const isFirst = slot === "first";
  const maxPoints = isFirst
    ? SK_SINP_SECTION_MAX.languageFirst
    : SK_SINP_SECTION_MAX.languageSecond;
  const bandPointsTable = isFirst
    ? SK_FIRST_LANGUAGE_BAND_POINTS
    : SK_SECOND_LANGUAGE_BAND_POINTS;
  const modeChoices = isFirst ? FIRST_MODE_CHOICES : SECOND_MODE_CHOICES;
  const labelId = isFirst
    ? "sk-sinp-first-lang-mode"
    : "sk-sinp-second-lang-mode";
  const heading = isFirst
    ? "a) First Language Test (English or French)"
    : "b) Second Language Test (English or French)";

  const testPreview =
    value.mode === "test_scores" &&
    value.testType &&
    value.rawReading !== "" &&
    value.rawWriting !== "" &&
    value.rawListening !== "" &&
    value.rawSpeaking !== ""
      ? convertSkModuleScoresToClb(value.testType, {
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
      ? deriveSkLanguageBand(
          value.clbReading,
          value.clbWriting,
          value.clbListening,
          value.clbSpeaking
        )
      : null;

  const formatClb = (n: SkSinpClbAbility) => (n <= 3 ? "Below 4" : String(n));

  return (
    <div className={`space-y-4 ${disabled ? "opacity-60" : ""}`}>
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
        {isFirst && (
          <p className="text-xs text-muted-foreground leading-relaxed">
            Check{" "}
            <a
              href={IRCC_LANGUAGE_EQUIVALENCY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-4 hover:text-accent inline-flex items-center gap-1"
            >
              IRCC&apos;s language equivalency charts
              <ExternalLink className="h-3 w-3" aria-hidden />
            </a>{" "}
            to convert IELTS, CELPIP, PTE Core, TEF, or TCF scores to CLB 4–10.
          </p>
        )}
        {!isFirst && disabled && (
          <p className="text-xs text-muted-foreground">
            Enter a qualifying first official language score (CLB 4+) above to
            claim second-language points.
          </p>
        )}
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
                disabled={disabled}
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
                      : opt.value === "no_test" ||
                          opt.value === "not_applicable"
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

      {value.mode === "no_test" && (
        <div className="rounded-lg border border-border/70 bg-muted/30 px-4 py-3 text-xs sm:text-sm text-muted-foreground">
          <span className="font-medium text-foreground">0 language points</span> —
          English or French speaker without language test results receives 0
          points.
        </div>
      )}

      {value.mode === "not_applicable" && !disabled && (
        <div className="rounded-lg border border-border/70 bg-muted/30 px-4 py-3 text-xs sm:text-sm text-muted-foreground">
          <span className="font-medium text-foreground">0 points</span> — No second
          official language test claimed.
        </div>
      )}

      {value.mode === "clb" && !disabled && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {MODULES.map((mod) => {
              const field = clbField(mod);
              const current = value[field];
              return (
                <div key={mod} className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">
                    {MODULE_LABEL[mod]} CLB / NCLC
                  </Label>
                  <Select
                    value={current === "" ? "select" : String(current)}
                    onValueChange={(v) =>
                      onChange({
                        [field]:
                          v === "select" ? "" : (Number(v) as SkSinpClbAbility),
                      })
                    }
                  >
                    <SelectTrigger className="h-10 text-sm">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="select">Select...</SelectItem>
                      {SK_CLB_ABILITY_OPTIONS.map((opt) => (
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
                Lowest competency:{" "}
                <span className="font-medium text-foreground">
                  {skLanguageBandLabel(clbPreview.band)}
                </span>
              </p>
              <span className="font-medium tabular-nums text-foreground">
                {bandPointsTable[clbPreview.band]} / {maxPoints} pts
              </span>
            </div>
          )}
        </>
      )}

      {value.mode === "test_scores" && !disabled && (
        <>
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground block">
              Which language test did you take?
            </Label>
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
                {LANGUAGE_TEST_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Accepted tests: CELPIP-General, IELTS General Training, PTE Core,
              TEF Canada, TCF Canada.
            </p>
          </div>

          {value.testType ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {MODULES.map((mod) => {
                const field = rawField(mod);
                const opts = getSkModuleScoreOptions(
                  value.testType as LanguageTestType,
                  mod
                );
                const current = value[field];
                return (
                  <div key={mod} className="space-y-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      {MODULE_LABEL[mod]} score (
                      {
                        LANGUAGE_TEST_OPTIONS.find(
                          (t) => t.value === value.testType
                        )?.label
                      }
                      )
                    </Label>
                    <Select
                      value={current === "" ? "select" : String(current)}
                      onValueChange={(v) => {
                        const nextRaw = v === "select" ? "" : Number(v);
                        onChange({
                          [field]: nextRaw,
                        } as Partial<SaskatchewanLanguageEntryValue>);
                      }}
                    >
                      <SelectTrigger className="h-10 text-sm">
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        <SelectItem value="select">Select...</SelectItem>
                        {opts.map((opt) => (
                          <SelectItem
                            key={`${slot}-${mod}-${opt.value}`}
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
            <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs sm:text-sm space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium text-foreground">
                  Converted CLB / NCLC
                </p>
                <span className="font-medium tabular-nums text-foreground">
                  {bandPointsTable[testPreview.band]} / {maxPoints} pts
                </span>
              </div>
              <p className="text-muted-foreground text-xs sm:text-sm tabular-nums">
                R {formatClb(testPreview.reading)} · W{" "}
                {formatClb(testPreview.writing)} · L{" "}
                {formatClb(testPreview.listening)} · S{" "}
                {formatClb(testPreview.speaking)}
              </p>
              <p className="text-xs text-muted-foreground">
                Lowest (used for points):{" "}
                <span className="font-medium text-foreground">
                  {skLanguageBandLabel(testPreview.band)}
                </span>
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
