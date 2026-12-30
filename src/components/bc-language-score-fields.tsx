"use client";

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
  BC_CLB_ABILITY_OPTIONS,
  bcLanguageBandLabel,
  convertBcModuleScoresToClb,
  deriveBcLanguageBand,
  type BcClbAbility,
} from "@/lib/bc-skills-immigration";

export type BcLanguageEntryMode = "no_test" | "clb" | "test_scores";

export type BcLanguageEntryValue = {
  mode: BcLanguageEntryMode | "";
  testType: LanguageTestType | "";
  clbReading: BcClbAbility | "";
  clbWriting: BcClbAbility | "";
  clbListening: BcClbAbility | "";
  clbSpeaking: BcClbAbility | "";
  rawReading: number | "";
  rawWriting: number | "";
  rawListening: number | "";
  rawSpeaking: number | "";
};

type Props = {
  value: BcLanguageEntryValue;
  onChange: (partial: Partial<BcLanguageEntryValue>) => void;
};

const MODULES: LanguageModule[] = ["reading", "writing", "listening", "speaking"];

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

function getBcModuleScoreOptions(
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
  if (test === "tef_canada") {
    return [...base, { value: 0, label: "Below CLB 4 minimum" }];
  }
  if (test === "tcf_canada") {
    return [...base, { value: 0, label: "Below CLB 4 minimum" }];
  }
  return base;
}

/** Apply test scores → BC CLB abilities (with 3 representing Below CLB 4). */
export function applyBcTestScoresToClbAbilities(
  value: BcLanguageEntryValue
): Partial<BcLanguageEntryValue> | null {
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
  const converted = convertBcModuleScoresToClb(value.testType, {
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

const ENTRY_MODE_CHOICES: { value: BcLanguageEntryMode; label: string }[] = [
  { value: "clb", label: "CLB / NCLC levels" },
  { value: "test_scores", label: "Test scores (IELTS, CELPIP, etc.)" },
  { value: "no_test", label: "No language test (0 pts)" },
];

export function BcLanguageScoreFields({ value, onChange }: Props) {
  const testPreview =
    value.mode === "test_scores" &&
    value.testType &&
    value.rawReading !== "" &&
    value.rawWriting !== "" &&
    value.rawListening !== "" &&
    value.rawSpeaking !== ""
      ? convertBcModuleScoresToClb(value.testType, {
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
      ? deriveBcLanguageBand(
          value.clbReading,
          value.clbWriting,
          value.clbListening,
          value.clbSpeaking
        )
      : null;

  const formatClb = (n: BcClbAbility) => (n <= 3 ? "Below 4" : String(n));

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label
          id="bc-language-entry-mode"
          className="text-sm font-normal text-foreground/90 block leading-snug"
        >
          How would you like to enter your language score?
        </Label>
        <div
          role="group"
          aria-labelledby="bc-language-entry-mode"
          className="grid grid-cols-1 sm:grid-cols-3 gap-2"
        >
          {ENTRY_MODE_CHOICES.map((opt) => {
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

      {value.mode === "no_test" && (
        <div className="rounded-lg border border-border/70 bg-muted/30 px-4 py-3 text-xs sm:text-sm text-muted-foreground">
          <span className="font-medium text-foreground">0 language points</span> — Optional for TEER
          0 or 1 unless claiming points; TEER 2–5 requires at least CLB 4 in all four
          skills.
        </div>
      )}

      {value.mode === "clb" && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {MODULES.map((mod) => {
              const field = clbField(mod);
              const current = value[field];
              return (
                <div key={mod} className="space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">
                    {MODULE_LABEL[mod]} CLB
                  </Label>
                  <Select
                    value={current === "" ? "select" : String(current)}
                    onValueChange={(v) =>
                      onChange({
                        [field]: v === "select" ? "" : (Number(v) as BcClbAbility),
                      })
                    }
                  >
                    <SelectTrigger className="h-10 text-sm">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="select">Select...</SelectItem>
                      {BC_CLB_ABILITY_OPTIONS.map((opt) => (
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
            <p className="text-xs sm:text-sm text-muted-foreground">
              Lowest competency:{" "}
              <span className="font-medium text-foreground tabular-nums">
                {bcLanguageBandLabel(clbPreview.band)}
              </span>{" "}
              (used for language points)
            </p>
          )}
        </>
      )}

      {value.mode === "test_scores" && (
        <>
          <div className="space-y-1.5">
            <Label className="text-sm font-normal text-foreground/90 block leading-snug">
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
              Accepted: CELPIP-General, IELTS General (no One Skill Retake), PTE Core, TEF
              Canada, TCF Canada.
            </p>
          </div>

          {value.testType ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {MODULES.map((mod) => {
                const field = rawField(mod);
                const opts = getBcModuleScoreOptions(value.testType as LanguageTestType, mod);
                const current = value[field];
                return (
                  <div key={mod} className="space-y-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      {MODULE_LABEL[mod]} score (
                      {LANGUAGE_TEST_OPTIONS.find((t) => t.value === value.testType)?.label})
                    </Label>
                    <Select
                      value={current === "" ? "select" : String(current)}
                      onValueChange={(v) => {
                        const nextRaw = v === "select" ? "" : Number(v);
                        onChange({
                          [field]: nextRaw,
                        } as Partial<BcLanguageEntryValue>);
                      }}
                    >
                      <SelectTrigger className="h-10 text-sm">
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        <SelectItem value="select">Select...</SelectItem>
                        {opts.map((opt) => (
                          <SelectItem key={`${mod}-${opt.value}`} value={String(opt.value)}>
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
            <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs sm:text-sm">
              <p className="font-medium text-foreground">Converted CLB / NCLC</p>
              <p className="mt-1 text-muted-foreground tabular-nums">
                R {formatClb(testPreview.reading)} · W {formatClb(testPreview.writing)} · L{" "}
                {formatClb(testPreview.listening)} · S {formatClb(testPreview.speaking)}
              </p>
              <p className="mt-1 text-muted-foreground">
                Lowest (used for points):{" "}
                <span className="font-medium text-foreground tabular-nums">
                  {bcLanguageBandLabel(testPreview.band)}
                </span>
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
