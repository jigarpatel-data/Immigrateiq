"use client";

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
  convertModuleScoresToClb,
  getModuleScoreOptions,
  type LanguageModule,
  type LanguageTestType,
} from "@/lib/clb-conversion";
import type { OwpsClbAbility } from "@/lib/ontario-workforce-priority";
import { CLB_ABILITY_OPTIONS } from "@/lib/owps-interview-schema";

export type LanguageEntryMode = "clb" | "test_scores";

export type OwpsLanguageEntryValue = {
  mode: LanguageEntryMode | "";
  testType: LanguageTestType | "";
  clbReading: OwpsClbAbility | "";
  clbWriting: OwpsClbAbility | "";
  clbListening: OwpsClbAbility | "";
  clbSpeaking: OwpsClbAbility | "";
  rawReading: number | "";
  rawWriting: number | "";
  rawListening: number | "";
  rawSpeaking: number | "";
};

type Props = {
  value: OwpsLanguageEntryValue;
  onChange: (partial: Partial<OwpsLanguageEntryValue>) => void;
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

/** Apply test scores → CLB abilities on the value object. */
export function applyTestScoresToClbAbilities(
  value: OwpsLanguageEntryValue
): Partial<OwpsLanguageEntryValue> | null {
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
  const converted = convertModuleScoresToClb(value.testType, {
    reading: value.rawReading,
    writing: value.rawWriting,
    listening: value.rawListening,
    speaking: value.rawSpeaking,
  });
  const clamp = (n: number): OwpsClbAbility =>
    (Math.min(10, Math.max(4, n)) as OwpsClbAbility);
  return {
    clbReading: clamp(converted.reading),
    clbWriting: clamp(converted.writing),
    clbListening: clamp(converted.listening),
    clbSpeaking: clamp(converted.speaking),
  };
}

export function OwpsLanguageScoreFields({ value, onChange }: Props) {
  const preview =
    value.mode === "test_scores" &&
    value.testType &&
    value.rawReading !== "" &&
    value.rawWriting !== "" &&
    value.rawListening !== "" &&
    value.rawSpeaking !== ""
      ? convertModuleScoresToClb(value.testType, {
          reading: value.rawReading,
          writing: value.rawWriting,
          listening: value.rawListening,
          speaking: value.rawSpeaking,
        })
      : null;

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label className="text-sm font-normal text-foreground/90 block leading-snug">
          How do you want to enter language ability?
        </Label>
        <Select
          value={value.mode || "select"}
          onValueChange={(v) =>
            onChange({
              mode: v === "select" ? "" : (v as LanguageEntryMode),
              ...(v === "clb"
                ? {
                    testType: "",
                    rawReading: "",
                    rawWriting: "",
                    rawListening: "",
                    rawSpeaking: "",
                  }
                : {}),
            })
          }
        >
          <SelectTrigger className="h-10 text-sm">
            <SelectValue placeholder="Select..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="select">Select...</SelectItem>
            <SelectItem value="clb">I know my CLB / NCLC for each module</SelectItem>
            <SelectItem value="test_scores">
              Enter my language test scores (convert to CLB)
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {value.mode === "clb" && (
        <>
          <p className="text-xs text-muted-foreground leading-relaxed">
            If you tested in both English and French, use the higher of the two tests for each
            ability. Scoring uses your lowest CLB across the four modules.
          </p>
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
                        [field]: v === "select" ? "" : (Number(v) as OwpsClbAbility),
                      })
                    }
                  >
                    <SelectTrigger className="h-10 text-sm">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="select">Select...</SelectItem>
                      {CLB_ABILITY_OPTIONS.map((opt) => (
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
          </div>

          {value.testType ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {MODULES.map((mod) => {
                const field = rawField(mod);
                const opts = getModuleScoreOptions(value.testType as LanguageTestType, mod);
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
                        const next = { [field]: nextRaw } as Partial<OwpsLanguageEntryValue>;
                        onChange(next);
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

          {preview && (
            <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs sm:text-sm">
              <p className="font-medium text-foreground">Converted CLB / NCLC</p>
              <p className="mt-1 text-muted-foreground tabular-nums">
                R {preview.reading} · W {preview.writing} · L {preview.listening} · S{" "}
                {preview.speaking}
              </p>
              <p className="mt-1 text-muted-foreground">
                Lowest (used for points):{" "}
                <span className="font-medium text-foreground tabular-nums">CLB {preview.lowest}</span>
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
