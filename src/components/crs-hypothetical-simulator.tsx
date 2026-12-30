"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronDown, Loader2, Save } from "lucide-react";
import {
  calculateCrs,
  resolveFrenchAndEnglishScores,
  type CrsInput,
  type CrsOutput,
  type LanguageScores,
  type OfficialLanguageTestType,
} from "@/lib/crs";
import {
  LANGUAGE_TEST_OPTIONS,
  getModuleScoreOptions,
  getRepresentativeScoresForClb,
  type LanguageModule,
} from "@/lib/clb-conversion";
import { crsScoreToClb } from "@/lib/crs-interview-schema";
import { saveHypotheticalCrsScore } from "@/lib/crs-storage";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type RawScores = {
  speaking: number;
  listening: number;
  reading: number;
  writing: number;
};

const SHORT_TEST_NAMES: Record<OfficialLanguageTestType, string> = {
  ielts: "IELTS",
  celpip_g: "CELPIP",
  pte_core: "PTE",
  tef_canada: "TEF",
  tcf_canada: "TCF",
};

const MODULES: LanguageModule[] = ["speaking", "listening", "reading", "writing"];

function deriveScoresFromInput(
  testType: OfficialLanguageTestType,
  lang: LanguageScores
): RawScores {
  const clampClb = (c: number) => Math.min(Math.max(Number.isFinite(c) ? Math.round(c) : 7, 4), 10);
  return {
    speaking: getRepresentativeScoresForClb(testType, clampClb(lang.speaking_clb)).speaking,
    listening: getRepresentativeScoresForClb(testType, clampClb(lang.listening_clb)).listening,
    reading: getRepresentativeScoresForClb(testType, clampClb(lang.reading_clb)).reading,
    writing: getRepresentativeScoresForClb(testType, clampClb(lang.writing_clb)).writing,
  };
}

function hasAllPositiveScores(s: RawScores | null | undefined): s is RawScores {
  return (
    !!s &&
    s.speaking > 0 &&
    s.listening > 0 &&
    s.reading > 0 &&
    s.writing > 0
  );
}

function formatScore(v: number): string {
  return v % 1 === 0 ? String(v) : v.toFixed(1);
}

function isFrenchTest(test: OfficialLanguageTestType): boolean {
  return test === "tef_canada" || test === "tcf_canada";
}

export function CrsHypotheticalSimulator({
  baseInput,
  baseResult,
  initialTestType,
  initialRawScores,
}: {
  baseInput: CrsInput;
  baseResult: CrsOutput;
  initialTestType?: OfficialLanguageTestType;
  initialRawScores?: RawScores | null;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const defaultTest: OfficialLanguageTestType =
    initialTestType ?? baseInput.first_language_test_type ?? "ielts";

  const [open, setOpen] = useState(false);
  const [testType, setTestType] = useState<OfficialLanguageTestType>(defaultTest);
  const [customScores, setCustomScores] = useState<RawScores | null>(null);
  const [saving, setSaving] = useState(false);

  const currentScores: RawScores = useMemo(() => {
    if (customScores) return customScores;
    if (testType === initialTestType && hasAllPositiveScores(initialRawScores)) {
      return initialRawScores;
    }
    return deriveScoresFromInput(testType, baseInput.first_official_language);
  }, [customScores, testType, initialTestType, initialRawScores, baseInput.first_official_language]);

  const convertedLang: LanguageScores = useMemo(
    () => ({
      speaking_clb: crsScoreToClb(testType, "speaking", currentScores.speaking),
      listening_clb: crsScoreToClb(testType, "listening", currentScores.listening),
      reading_clb: crsScoreToClb(testType, "reading", currentScores.reading),
      writing_clb: crsScoreToClb(testType, "writing", currentScores.writing),
    }),
    [testType, currentScores]
  );

  const { hypoInput, hypoResult } = useMemo(() => {
    const draft: CrsInput = {
      ...baseInput,
      first_language_test_type: testType,
      first_language_test_less_than_two_years: true,
      first_official_language: convertedLang,
    };
    const { french } = resolveFrenchAndEnglishScores(draft);
    const synced: CrsInput = {
      ...draft,
      french: {
        nclc_reading: french.reading_clb,
        nclc_writing: french.writing_clb,
        nclc_speaking: french.speaking_clb,
        nclc_listening: french.listening_clb,
      },
    };
    return {
      hypoInput: synced,
      hypoResult: calculateCrs(synced),
    };
  }, [baseInput, testType, convertedLang]);

  const diff = hypoResult.total_crs - baseResult.total_crs;
  const isFrench = isFrenchTest(testType);
  const shortName = SHORT_TEST_NAMES[testType];
  const langLabel = `L:${formatScore(currentScores.listening)} R:${formatScore(currentScores.reading)} S:${formatScore(currentScores.speaking)} W:${formatScore(currentScores.writing)}`;
  const allPositive = hasAllPositiveScores(currentScores);

  const handleSave = async () => {
    if (!user?.uid || !allPositive) return;
    setSaving(true);
    const { error } = await saveHypotheticalCrsScore(
      user.uid,
      hypoInput,
      hypoResult,
      `${shortName} ${langLabel}`
    );
    setSaving(false);
    if (error) {
      toast({
        variant: "destructive",
        title: "Failed to save",
        description: error,
      });
    } else {
      toast({
        title: "Hypothetical score saved",
        description: `Shown separately on your dashboard (${shortName} ${langLabel}).`,
      });
    }
  };

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="pt-2">
      <CollapsibleTrigger className="flex items-center gap-2 text-left text-sm font-medium text-primary hover:underline">
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 transition-transform", !open && "-rotate-90")}
        />
        Advanced: See how different language scores would affect your CRS
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-4 space-y-4 rounded-lg border bg-muted/30 p-4">
          <p className="text-sm text-muted-foreground">
            Test hypothetical language scores to see how your CRS would change. Save a
            hypothetical score separately — it appears in its own card on your dashboard without
            overwriting your saved score.
          </p>

          <div className="space-y-1.5">
            <Label htmlFor="hypo-test-type" className="text-xs font-medium text-muted-foreground">
              Language test
            </Label>
            <Select
              value={testType}
              onValueChange={(v) => {
                setTestType(v as OfficialLanguageTestType);
                setCustomScores(null);
              }}
            >
              <SelectTrigger id="hypo-test-type" className="h-9 max-w-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LANGUAGE_TEST_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {MODULES.map((mod) => {
              const options = getModuleScoreOptions(testType, mod).map((o) => {
                if (testType === "ielts") {
                  const clb = crsScoreToClb(testType, mod, o.value);
                  return {
                    value: o.value,
                    label: clb > 0 ? `${o.label} (CLB ${clb})` : `${o.label} (Below CLB 4)`,
                  };
                }
                return o;
              });
              return (
                <div key={mod} className="space-y-1.5">
                  <Label htmlFor={`hypo-${mod}`} className="text-xs font-medium text-muted-foreground">
                    {mod.charAt(0).toUpperCase() + mod.slice(1)}
                  </Label>
                  <Select
                    value={currentScores[mod] > 0 ? String(currentScores[mod]) : "select"}
                    onValueChange={(v) => {
                      const val = v === "select" ? 0 : Number(v);
                      setCustomScores((prev) => ({
                        ...(prev ?? currentScores),
                        [mod]: val,
                      }));
                    }}
                  >
                    <SelectTrigger id={`hypo-${mod}`} className="h-9">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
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

          {allPositive && (
            <div className="rounded border bg-background/50 p-2 text-xs text-muted-foreground">
              <span className="font-medium">
                Calculated {isFrench ? "NCLC" : "CLB"}:{" "}
              </span>
              Speaking {convertedLang.speaking_clb}, Listening {convertedLang.listening_clb},
              Reading {convertedLang.reading_clb}, Writing {convertedLang.writing_clb}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {[7, 8, 9, 10].map((clb) => (
              <Button
                key={clb}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setCustomScores(getRepresentativeScoresForClb(testType, clb));
                }}
              >
                All {isFrench ? "NCLC" : "CLB"} {clb}
              </Button>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setTestType(defaultTest);
                setCustomScores(null);
              }}
            >
              Reset to current
            </Button>
          </div>

          <div className="space-y-3">
            <div className="text-sm font-medium">
              <span className="text-muted-foreground">
                With these scores, your CRS would be:{" "}
              </span>
              <span className="font-medium text-foreground tabular-nums">{hypoResult.total_crs}</span>
              {diff !== 0 && (
                <span className={diff > 0 ? "text-green-600" : "text-destructive"}>
                  {" "}
                  ({diff > 0 ? "+" : ""}
                  {diff} pts)
                </span>
              )}
            </div>

            {allPositive && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  {shortName} {langLabel}
                </span>
                {user && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={saving}
                    onClick={() => void handleSave()}
                  >
                    {saving ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="mr-2 h-4 w-4" />
                    )}
                    Save as hypothetical
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
