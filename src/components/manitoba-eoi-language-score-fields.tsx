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
  MB_CLB_ABILITY_OPTIONS,
  MB_EOI_SECTION_MAX,
  clbNumberToMbBand,
  clbToMbEoiBandPoints,
  convertMbEoiModuleScoresToClb,
  mbLanguageBandLabel,
  type MbClbAbility,
  type MbEoiLanguageMode,
} from "@/lib/manitoba-eoi";
import { MB_FIRST_LANGUAGE_BAND_POINTS } from "@/lib/manitoba-swo";

export type ManitobaEoiLanguageEntryValue = {
  mode: MbEoiLanguageMode | "";
  testType: LanguageTestType | "";
  clbReading: MbClbAbility | "";
  clbWriting: MbClbAbility | "";
  clbListening: MbClbAbility | "";
  clbSpeaking: MbClbAbility | "";
  rawReading: number | "";
  rawWriting: number | "";
  rawListening: number | "";
  rawSpeaking: number | "";
};

type Props = {
  value: ManitobaEoiLanguageEntryValue;
  onChange: (partial: Partial<ManitobaEoiLanguageEntryValue>) => void;
  allowNativeSpeaker?: boolean;
  showSwoPreview?: boolean;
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

function getMbModuleScoreOptions(
  test: LanguageTestType,
  module: LanguageModule
): { value: number; label: string }[] {
  const base = getModuleScoreOptions(test, module);
  if (test === "celpip_g") {
    return [{ value: 3, label: "Below 4 (CLB 3 or lower)" }, ...base];
  }
  if (test === "ielts") {
    return [{ value: 3.0, label: "3.0 or below" }, ...base];
  }
  if (test === "tef_canada") {
    return [...base, { value: 0, label: "Below NCLC 4 minimum" }];
  }
  if (test === "tcf_canada") {
    return [...base, { value: 0, label: "Below NCLC 4 minimum" }];
  }
  return base;
}

/** Apply raw test scores → Manitoba EOI CLB/NCLC abilities (with 3 representing CLB 3 or lower). */
export function applyMbEoiTestScoresToClbAbilities(
  value: ManitobaEoiLanguageEntryValue
): Partial<ManitobaEoiLanguageEntryValue> | null {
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
  const converted = convertMbEoiModuleScoresToClb(value.testType, {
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

const BASE_ENTRY_MODE_CHOICES: { value: MbEoiLanguageMode; label: string }[] = [
  { value: "clb", label: "CLB / NCLC levels" },
  { value: "test_scores", label: "Test scores (IELTS, CELPIP, etc.)" },
  { value: "no_test", label: "No language test (0 pts)" },
];

const SWO_ENTRY_MODE_CHOICES: { value: MbEoiLanguageMode; label: string }[] = [
  { value: "clb", label: "CLB / NCLC levels" },
  { value: "test_scores", label: "Test scores (IELTS, CELPIP, etc.)" },
  { value: "native_speaker", label: "Native speaker (SWO 20 pts)" },
  { value: "no_test", label: "No language test (0 pts)" },
];

export function ManitobaEoiLanguageScoreFields({
  value,
  onChange,
  allowNativeSpeaker = false,
  showSwoPreview = false,
}: Props) {
  const entryModeChoices = allowNativeSpeaker
    ? SWO_ENTRY_MODE_CHOICES
    : BASE_ENTRY_MODE_CHOICES;
  const testPreview =
    value.mode === "test_scores" &&
      value.testType &&
      value.rawReading !== "" &&
      value.rawWriting !== "" &&
      value.rawListening !== "" &&
      value.rawSpeaking !== ""
      ? convertMbEoiModuleScoresToClb(value.testType, {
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
      ? {
        reading: value.clbReading,
        writing: value.clbWriting,
        listening: value.clbListening,
        speaking: value.clbSpeaking,
        readingPoints: clbToMbEoiBandPoints(value.clbReading),
        writingPoints: clbToMbEoiBandPoints(value.clbWriting),
        listeningPoints: clbToMbEoiBandPoints(value.clbListening),
        speakingPoints: clbToMbEoiBandPoints(value.clbSpeaking),
        firstLanguageTotal:
          clbToMbEoiBandPoints(value.clbReading) +
          clbToMbEoiBandPoints(value.clbWriting) +
          clbToMbEoiBandPoints(value.clbListening) +
          clbToMbEoiBandPoints(value.clbSpeaking),
      }
      : null;

  const formatBand = (clb: MbClbAbility, pts: number) =>
    `CLB ${clb <= 3 ? "≤ 3" : clb} (${pts})`;

  const renderSwoLine = (
    reading: MbClbAbility,
    writing: MbClbAbility,
    listening: MbClbAbility,
    speaking: MbClbAbility
  ) => {
    if (!showSwoPreview) return null;
    const lowest = Math.min(reading, writing, listening, speaking);
    const band = clbNumberToMbBand(lowest);
    return (
      <p className="text-xs text-muted-foreground border-t border-border/60 pt-1.5 mt-1.5 tabular-nums">
        SWO Eligibility (lowest skill):{" "}
        <span className="font-medium text-foreground">
          {mbLanguageBandLabel(band)} → {MB_FIRST_LANGUAGE_BAND_POINTS[band]} / 20 pts
        </span>
      </p>
    );
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label
          id="mb-eoi-language-entry-mode"
          className="text-sm font-normal text-foreground/90 block leading-snug"
        >
          First official language (English or French)
        </Label>
        <div
          role="group"
          aria-labelledby="mb-eoi-language-entry-mode"
          className={`grid grid-cols-1 sm:grid-cols-2 ${allowNativeSpeaker ? "lg:grid-cols-4" : "sm:grid-cols-3"
            } gap-2`}
        >
          {entryModeChoices.map((opt) => {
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
                      : opt.value === "no_test" || opt.value === "native_speaker"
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

      {value.mode === "native_speaker" && (
        <div className="rounded-lg border border-border/70 bg-muted/30 px-4 py-3 text-xs sm:text-sm text-muted-foreground space-y-1">
          <p>
            <span className="font-medium text-foreground">
              SWO: 20 / 20 pts · EOI: 0 / 100 pts
            </span>{" "}
            — Used English or French since early childhood as your primary language in a
            country where it is official.
          </p>
          <p className="text-xs">
            Official test results (within 2 years) are required to claim EOI language
            points.
          </p>
        </div>
      )}

      {value.mode === "no_test" && (
        <div className="rounded-lg border border-border/70 bg-muted/30 px-4 py-3 text-xs sm:text-sm text-muted-foreground">
          <span className="font-medium text-foreground">0 language points</span> — Official test
          results (within 2 years) are required to claim points. TEER 4 or 5 jobs need at
          least CLB/NCLC 4 in all four skills.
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
                    {MODULE_LABEL[mod]} CLB / NCLC
                  </Label>
                  <Select
                    value={current === "" ? "select" : String(current)}
                    onValueChange={(v) =>
                      onChange({
                        [field]: v === "select" ? "" : (Number(v) as MbClbAbility),
                      })
                    }
                  >
                    <SelectTrigger className="h-10 text-sm">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="select">Select...</SelectItem>
                      {MB_CLB_ABILITY_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label} ({clbToMbEoiBandPoints(Number(opt.value))} pts)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              );
            })}
          </div>
          {clbPreview && (
            <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs sm:text-sm space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium text-foreground">Per-band EOI points</p>
                <span className="font-medium tabular-nums text-foreground">
                  {clbPreview.firstLanguageTotal} / {MB_EOI_SECTION_MAX.languageFirst} pts
                </span>
              </div>
              <p className="text-muted-foreground text-xs sm:text-sm tabular-nums">
                R {formatBand(clbPreview.reading, clbPreview.readingPoints)} · W{" "}
                {formatBand(clbPreview.writing, clbPreview.writingPoints)} · L{" "}
                {formatBand(clbPreview.listening, clbPreview.listeningPoints)} · S{" "}
                {formatBand(clbPreview.speaking, clbPreview.speakingPoints)}
              </p>
              {renderSwoLine(
                clbPreview.reading,
                clbPreview.writing,
                clbPreview.listening,
                clbPreview.speaking
              )}
            </div>
          )}
        </>
      )}

      {value.mode === "test_scores" && (
        <>
          <div className="space-y-1.5">
            <Label className="text-sm font-normal text-foreground/90 block leading-snug">
              Language test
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
              Accepted by MPNP (valid within 2 years): CELPIP-General, IELTS General
              Training, PTE Core, TEF Canada, TCF Canada.
            </p>
          </div>

          {value.testType ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {MODULES.map((mod) => {
                const field = rawField(mod);
                const opts = getMbModuleScoreOptions(
                  value.testType as LanguageTestType,
                  mod
                );
                const current = value[field];
                return (
                  <div key={mod} className="space-y-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      {MODULE_LABEL[mod]} score (
                      {LANGUAGE_TEST_OPTIONS.find((t) => t.value === value.testType)?.label}
                      )
                    </Label>
                    <Select
                      value={current === "" ? "select" : String(current)}
                      onValueChange={(v) => {
                        const nextRaw = v === "select" ? "" : Number(v);
                        onChange({
                          [field]: nextRaw,
                        } as Partial<ManitobaEoiLanguageEntryValue>);
                      }}
                    >
                      <SelectTrigger className="h-10 text-sm">
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-72">
                        <SelectItem value="select">Select...</SelectItem>
                        {opts.map((opt) => (
                          <SelectItem
                            key={`${mod}-${opt.value}`}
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
                  Converted CLB / NCLC &amp; per-band points
                </p>
                <span className="font-medium tabular-nums text-foreground">
                  {testPreview.firstLanguageTotal} / {MB_EOI_SECTION_MAX.languageFirst} pts
                </span>
              </div>
              <p className="text-muted-foreground text-xs sm:text-sm tabular-nums">
                R {formatBand(testPreview.reading, testPreview.readingPoints)} · W{" "}
                {formatBand(testPreview.writing, testPreview.writingPoints)} · L{" "}
                {formatBand(testPreview.listening, testPreview.listeningPoints)} · S{" "}
                {formatBand(testPreview.speaking, testPreview.speakingPoints)}
              </p>
              {renderSwoLine(
                testPreview.reading,
                testPreview.writing,
                testPreview.listening,
                testPreview.speaking
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
