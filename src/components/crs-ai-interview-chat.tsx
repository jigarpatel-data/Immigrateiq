"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Bot, ChevronDown, Loader2, RotateCcw, Send, User } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  applyCrsHighWageNocLookup,
  getCrsInterviewSession,
  resetCrsInterviewSession,
  saveCrsAiInterviewToDashboard,
  selectCrsInterviewOption,
  sendCrsInterviewMessage,
  type CrsInterviewTurnResult,
  type InterviewChatMessage,
} from "@/lib/crs-interview-actions";
import {
  isHighWageQuestion,
  isRawLanguageScoreQuestion,
  toCrsInput,
  type CrsInterviewCollected,
  type CrsInterviewQuestionId,
  type InterviewChoiceOption,
} from "@/lib/crs-interview-schema";
import type { CrsOutput } from "@/lib/crs";
import { IRCC_HIGH_WAGE_SOURCE_URL } from "@/lib/ircc-high-wage-nocs";
import { OwpsNocPicker } from "@/components/owps-noc-picker";
import { CrsHypotheticalSimulator } from "@/components/crs-hypothetical-simulator";
import type { OwpsNocLookupMatch } from "@/lib/owps-noc-lookup";
import { useToast } from "@/hooks/use-toast";

type Inputs = { message: string };

const DROPDOWN_QUESTION_IDS = new Set<CrsInterviewQuestionId>([
  "age",
  "first_lang_raw_speaking",
  "first_lang_raw_listening",
  "first_lang_raw_reading",
  "first_lang_raw_writing",
  "first_lang_reading",
  "first_lang_writing",
  "first_lang_speaking",
  "first_lang_listening",
  "second_lang_raw_speaking",
  "second_lang_raw_listening",
  "second_lang_raw_reading",
  "second_lang_raw_writing",
  "second_lang_reading",
  "second_lang_writing",
  "second_lang_speaking",
  "second_lang_listening",
  "spouse_lang_reading",
  "spouse_lang_writing",
  "spouse_lang_speaking",
  "spouse_lang_listening",
]);

/** Split completed history from help chat that belongs with the live question. */
function splitInterviewThread(
  messages: InterviewChatMessage[],
  currentQuestionText: string,
  showLivePanel: boolean
): { history: InterviewChatMessage[]; liveHelp: InterviewChatMessage[] } {
  if (!showLivePanel || !currentQuestionText.trim()) {
    return { history: messages, liveHelp: [] };
  }

  let questionIdx = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role !== "assistant") continue;
    const content = m.content.trim();
    if (content === currentQuestionText || content.endsWith(currentQuestionText)) {
      questionIdx = i;
      break;
    }
  }

  if (questionIdx < 0) {
    return { history: messages, liveHelp: [] };
  }

  const history = messages.slice(0, questionIdx);
  const questionMsg = messages[questionIdx];
  const qContent = questionMsg.content.trim();
  if (qContent !== currentQuestionText) {
    const without = qContent.slice(0, -currentQuestionText.length).trim();
    if (without) history.push({ ...questionMsg, content: without });
  }

  const liveHelp: InterviewChatMessage[] = [];
  for (const m of messages.slice(questionIdx + 1)) {
    if (m.role === "assistant") {
      const content = m.content.trim();
      if (content === currentQuestionText) continue;
      if (content.endsWith(currentQuestionText)) {
        const without = content.slice(0, -currentQuestionText.length).trim();
        if (without) liveHelp.push({ ...m, content: without });
        continue;
      }
    }
    liveHelp.push(m);
  }

  return { history, liveHelp };
}

/** Split completed interview Q&A from post-score follow-up chat. */
function splitCompletedThread(
  messages: InterviewChatMessage[]
): { interviewMessages: InterviewChatMessage[]; postScoreMessages: InterviewChatMessage[] } {
  let completionIdx = -1;
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role !== "assistant") continue;
    const content = m.content.trim();
    if (
      content.startsWith("Your estimated CRS score is ") ||
      content.includes("See the full component breakdown")
    ) {
      completionIdx = i;
      break;
    }
  }

  if (completionIdx < 0) {
    return { interviewMessages: messages, postScoreMessages: [] };
  }

  return {
    interviewMessages: messages.slice(0, completionIdx + 1),
    postScoreMessages: messages.slice(completionIdx + 1),
  };
}

function MessageBubble({ message }: { message: InterviewChatMessage }) {
  return (
    <div className={cn("flex gap-3", message.role === "user" ? "justify-end" : "justify-start")}>
      {message.role === "assistant" && (
        <Avatar className="mt-0.5 h-8 w-8 shrink-0">
          <AvatarFallback>
            <Bot className="h-4 w-4" />
          </AvatarFallback>
        </Avatar>
      )}
      <div
        className={cn(
          "max-w-[90%] whitespace-pre-wrap rounded-lg px-4 py-3 text-sm leading-relaxed",
          message.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"
        )}
      >
        {message.content.replace(/\*\*(.*?)\*\*/g, "$1")}
      </div>
      {message.role === "user" && (
        <Avatar className="mt-0.5 h-8 w-8 shrink-0">
          <AvatarFallback>
            <User className="h-4 w-4" />
          </AvatarFallback>
        </Avatar>
      )}
    </div>
  );
}

function BreakdownRow({
  label,
  value,
  className,
}: {
  label: string;
  value: number;
  className?: string;
}) {
  return (
    <div className={cn("flex justify-between", className)}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function BreakdownSection({
  title,
  total,
  defaultOpen = false,
  children,
}: {
  title: string;
  total: number;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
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

function ScoreSummary({
  result,
  collectedAnswers,
  isStalePreNov2026,
  onRestart,
  restarting,
}: {
  result: CrsOutput;
  collectedAnswers: CrsInterviewCollected;
  isStalePreNov2026: boolean;
  onRestart: () => void;
  restarting: boolean;
}) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const d = result.details;
  const baseInput = useMemo(() => toCrsInput(collectedAnswers), [collectedAnswers]);
  const initialRawScores = useMemo(() => {
    if (
      collectedAnswers.firstLangEntryMode === "test_scores" &&
      typeof collectedAnswers.first_lang_raw_speaking === "number" &&
      collectedAnswers.first_lang_raw_speaking > 0 &&
      typeof collectedAnswers.first_lang_raw_listening === "number" &&
      collectedAnswers.first_lang_raw_listening > 0 &&
      typeof collectedAnswers.first_lang_raw_reading === "number" &&
      collectedAnswers.first_lang_raw_reading > 0 &&
      typeof collectedAnswers.first_lang_raw_writing === "number" &&
      collectedAnswers.first_lang_raw_writing > 0
    ) {
      return {
        speaking: collectedAnswers.first_lang_raw_speaking,
        listening: collectedAnswers.first_lang_raw_listening,
        reading: collectedAnswers.first_lang_raw_reading,
        writing: collectedAnswers.first_lang_raw_writing,
      };
    }
    return null;
  }, [collectedAnswers]);

  const onSaveToDashboard = async () => {
    setSaving(true);
    const out = await saveCrsAiInterviewToDashboard();
    setSaving(false);
    if (!out.success) {
      toast({
        variant: "destructive",
        title: "Could not save",
        description: out.error ?? "Please try again.",
      });
      return;
    }
    setSaved(true);
    toast({
      title: "Saved to Dashboard",
      description: `CRS Score (AI): ${out.totalCrs ?? result.total_crs}`,
    });
  };

  return (
    <Card className="border-primary/40 bg-primary/5">
      <CardHeader className="pb-2">
        <CardTitle className="text-[15px] sm:text-base font-medium text-foreground">Your CRS score</CardTitle>
        <CardDescription className="text-xs sm:text-[13px]">
          {saved
            ? "Saved to Dashboard as CRS Score (AI). Restart will not remove that saved score."
            : "Not on your Dashboard until you save. Restart only clears this interview."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isStalePreNov2026 && (
          <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
            <p className="font-medium text-foreground">
              This interview was completed before IRCC&apos;s November 3, 2026 CRS update.
            </p>
            <p className="text-muted-foreground">
              Updated rules add the Labour Market Integration factor (high-wage Canadian work
              extra points or qualifying high-wage job offer without an LMIA, max 1,270 points).
            </p>
            <Button type="button" size="sm" variant="outline" onClick={onRestart} disabled={restarting}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Recalculate with Nov 2026 rules
            </Button>
          </div>
        )}

        <div>
          <p className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground tabular-nums">{result.total_crs}</p>
          <p className="mt-1 text-xs text-muted-foreground">Total points (out of 1,270)</p>
          <p className="mt-1 text-xs text-muted-foreground">
            This is an estimate only. Official CRS scores are determined by IRCC.
          </p>
        </div>

        <div className="space-y-3 text-sm" translate="no">
          <h4 className="font-medium">Component breakdown</h4>

          <BreakdownSection title="A. Core human capital" total={result.components.core_human_capital} defaultOpen={false}>
            <BreakdownRow label="Age" value={d.age_core ?? 0} />
            <BreakdownRow label="Education" value={d.education_core ?? 0} />
            <BreakdownRow label="First official language" value={d.first_language_core ?? 0} />
            <BreakdownRow label="Second official language" value={d.second_language_core ?? 0} />
            <BreakdownRow
              label="Labour market integration"
              value={d.labour_market_integration ?? d.canadian_work_core ?? 0}
              className="font-medium text-foreground"
            />
            <BreakdownRow
              label="Option A — Canadian work (length + high-wage)"
              value={d.canadian_work_total ?? d.canadian_work_core ?? 0}
              className="ml-2"
            />
            <BreakdownRow
              label="Work length"
              value={d.canadian_work_core ?? 0}
              className="ml-5 text-xs"
            />
            <BreakdownRow
              label="High-wage extra"
              value={d.canadian_work_high_wage_extra ?? 0}
              className="ml-5 text-xs"
            />
            <BreakdownRow
              label="Option B — High-wage job offer"
              value={d.job_offer_high_wage ?? 0}
              className="ml-2"
            />
            <p className="ml-2 text-xs text-muted-foreground/80">
              IRCC counts the higher option, never both (
              {(d.job_offer_high_wage ?? 0) > (d.canadian_work_total ?? d.canadian_work_core ?? 0)
                ? "Option B applied"
                : "Option A applied"}
              ).
            </p>
          </BreakdownSection>

          <Separator />

          <BreakdownSection title="B. Spouse factors" total={result.components.spouse_factors} defaultOpen={false}>
            <BreakdownRow label="Spouse education" value={d.spouse_education ?? 0} />
            <BreakdownRow label="Spouse language" value={d.spouse_language ?? 0} />
            <BreakdownRow label="Spouse Canadian work" value={d.spouse_canadian_work ?? 0} />
          </BreakdownSection>

          <Separator />

          <BreakdownSection title="C. Skill transferability" total={result.components.skill_transferability} defaultOpen={false}>
            <BreakdownRow
              label="Education (max 50)"
              value={d.transfer_education ?? 0}
              className="font-medium text-foreground"
            />
            <BreakdownRow
              label="Education + language"
              value={d.transfer_edu_language ?? 0}
              className="ml-2"
            />
            <BreakdownRow
              label="Education + Canadian work"
              value={d.transfer_edu_canadian_work ?? 0}
              className="ml-2"
            />
            <BreakdownRow
              label="Foreign work (max 50)"
              value={d.transfer_foreign_work ?? 0}
              className="font-medium text-foreground"
            />
            <BreakdownRow
              label="Foreign work + language"
              value={d.transfer_foreign_language ?? 0}
              className="ml-2"
            />
            <BreakdownRow
              label="Foreign work + Canadian work"
              value={d.transfer_foreign_canadian_work ?? 0}
              className="ml-2"
            />
            <BreakdownRow
              label="Trade certificate (max 50)"
              value={d.transfer_trade_certificate ?? 0}
            />
          </BreakdownSection>

          <Separator />

          <BreakdownSection title="D. Additional points" total={result.components.additional_points} defaultOpen={false}>
            <BreakdownRow label="Sibling in Canada" value={d.additional_sibling ?? 0} />
            <BreakdownRow label="French language bonus" value={d.additional_french ?? 0} />
            <BreakdownRow label="Education in Canada" value={d.additional_education_canada ?? 0} />
            <BreakdownRow label="Provincial nomination" value={d.additional_pnp ?? 0} />
          </BreakdownSection>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          <Button type="button" size="sm" onClick={() => void onSaveToDashboard()} disabled={saving}>
            {saving ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : null}
            {saved ? "Saved — update again" : "Save to Dashboard"}
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/dashboard">View Dashboard</Link>
          </Button>
        </div>

        {baseInput && !isStalePreNov2026 && (
          <CrsHypotheticalSimulator
            baseInput={baseInput}
            baseResult={result}
            initialTestType={collectedAnswers.firstLangTestType}
            initialRawScores={initialRawScores}
          />
        )}
      </CardContent>
    </Card>
  );
}

export function CrsAiInterviewChat() {
  const [messages, setMessages] = useState<InterviewChatMessage[]>([]);
  const [progress, setProgress] = useState({ answered: 0, total: 0, currentLabel: "" });
  const [status, setStatus] = useState<"in_progress" | "completed">("in_progress");
  const [result, setResult] = useState<CrsOutput | null>(null);
  const [choiceOptions, setChoiceOptions] = useState<InterviewChoiceOption[]>([]);
  const [currentQuestionId, setCurrentQuestionId] = useState<CrsInterviewQuestionId | null>(null);
  const [collectedAnswers, setCollectedAnswers] = useState<CrsInterviewCollected>({});
  const [isStalePreNov2026, setIsStalePreNov2026] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scoreSummaryRef = useRef<HTMLDivElement>(null);
  const form = useForm<Inputs>();

  const applyTurn = (turn: CrsInterviewTurnResult) => {
    if (!turn.success && turn.error) setError(turn.error);
    else setError(null);
    setMessages(turn.messages);
    setProgress(turn.progress);
    setStatus(turn.status);
    setResult(turn.result ?? null);
    setChoiceOptions(turn.choiceOptions ?? []);
    setCurrentQuestionId(turn.currentQuestionId);
    setCollectedAnswers(turn.collectedAnswers ?? {});
    setIsStalePreNov2026(!!turn.isStalePreNov2026);
  };

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      const turn = await getCrsInterviewSession();
      if (!cancelled) {
        applyTurn(turn);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const { history: historyMessages, liveHelp } = useMemo(
    () =>
      splitInterviewThread(
        messages,
        progress.currentLabel,
        status === "in_progress" && choiceOptions.length > 0
      ),
    [messages, progress.currentLabel, status, choiceOptions.length]
  );

  const { interviewMessages, postScoreMessages } = useMemo(
    () =>
      status === "completed"
        ? splitCompletedThread(historyMessages)
        : { interviewMessages: historyMessages, postScoreMessages: [] },
    [historyMessages, status]
  );

  useEffect(() => {
    if (status === "completed" && result && postScoreMessages.length === 0 && !sending) {
      scoreSummaryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [historyMessages, liveHelp, sending, choiceOptions, status, result, postScoreMessages]);

  const onSubmit = form.handleSubmit(async ({ message }) => {
    if (!message.trim() || sending) return;
    setSending(true);
    form.reset();
    const turn = await sendCrsInterviewMessage(message);
    applyTurn(turn);
    setSending(false);
  });

  const onSelectOption = async (opt: InterviewChoiceOption) => {
    if (!currentQuestionId || sending || status === "completed") return;
    setSending(true);
    const turn = await selectCrsInterviewOption(currentQuestionId, opt.value, opt.label);
    applyTurn(turn);
    setSending(false);
  };

  const onHighWageNocSelect = async (match: OwpsNocLookupMatch) => {
    if (sending || status === "completed") return;
    setSending(true);
    const turn = await applyCrsHighWageNocLookup({
      nocCode: match.nocCode,
      jobTitle: match.jobTitle,
    });
    applyTurn(turn);
    setSending(false);
  };

  const onReset = async () => {
    setSending(true);
    const turn = await resetCrsInterviewSession();
    applyTurn(turn);
    setSending(false);
  };

  const showHighWageNocPicker =
    status === "in_progress" && isHighWageQuestion(currentQuestionId);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>
          Progress: {progress.answered}/{progress.total || "—"}
        </span>
      </div>

      {error && (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {/* Prior Q&A only — live question lives with options below */}
      <div className="space-y-6">
        {interviewMessages.map((m, i) => (
          <MessageBubble key={`${m.role}-${i}`} message={m} />
        ))}

        {sending && status !== "completed" && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Thinking…
          </div>
        )}
      </div>

      {result && status === "completed" && (
        <div ref={scoreSummaryRef}>
          <ScoreSummary
            result={result}
            collectedAnswers={collectedAnswers}
            isStalePreNov2026={isStalePreNov2026}
            onRestart={() => void onReset()}
            restarting={sending}
          />
        </div>
      )}

      {status === "completed" && (postScoreMessages.length > 0 || sending) && (
        <div className="space-y-6">
          {postScoreMessages.map((m, i) => (
            <MessageBubble key={`post-${m.role}-${i}`} message={m} />
          ))}

          {sending && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Thinking…
            </div>
          )}
        </div>
      )}

      <Card>
          <CardContent className="space-y-4 p-4 sm:p-6">
            {status !== "completed" && choiceOptions.length > 0 && progress.currentLabel ? (
              <div className="space-y-4">
                <div className="flex gap-3">
                  <Avatar className="mt-0.5 h-8 w-8 shrink-0">
                    <AvatarFallback>
                      <Bot className="h-4 w-4" />
                    </AvatarFallback>
                  </Avatar>
                  <p className="text-sm font-medium leading-relaxed">{progress.currentLabel}</p>
                </div>

                {liveHelp.length > 0 && (
                  <div className="space-y-3 rounded-lg border border-border/60 bg-muted/40 p-3">
                    {liveHelp.map((m, i) => (
                      <div
                        key={`help-${m.role}-${i}`}
                        className={cn(
                          "flex gap-2",
                          m.role === "user" ? "justify-end" : "justify-start"
                        )}
                      >
                        <div
                          className={cn(
                            "max-w-[95%] whitespace-pre-wrap rounded-md px-3 py-2 text-sm leading-relaxed",
                            m.role === "user"
                              ? "bg-primary text-primary-foreground"
                              : "bg-background"
                          )}
                        >
                          {m.content.replace(/\*\*(.*?)\*\*/g, "$1")}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {showHighWageNocPicker && (
                  <div className="space-y-2.5 rounded-lg border border-border/70 bg-muted/30 p-3">
                    <p className="text-xs text-muted-foreground">
                      Tiers depend on your occupation&apos;s national median wage (NOC), not your
                      personal salary.{" "}
                      <a
                        href={IRCC_HIGH_WAGE_SOURCE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary underline hover:no-underline"
                      >
                        Check IRCC&apos;s high-wage occupation list
                      </a>
                    </p>
                    <OwpsNocPicker
                      compact
                      showHighWageBadge
                      showOwpsMapping={false}
                      hideSelectedBanner
                      disabled={sending}
                      onSelect={(match) => void onHighWageNocSelect(match)}
                    />
                  </div>
                )}

                {currentQuestionId && DROPDOWN_QUESTION_IDS.has(currentQuestionId) ? (
                  <Select
                    key={currentQuestionId}
                    disabled={sending}
                    onValueChange={(value) => {
                      const opt = choiceOptions.find((o) => o.value === value);
                      if (opt) void onSelectOption(opt);
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue
                        placeholder={
                          currentQuestionId === "age"
                            ? "Select your age…"
                            : isRawLanguageScoreQuestion(currentQuestionId)
                              ? "Select your test score…"
                              : "Select CLB level…"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {choiceOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <div className="flex flex-col gap-2">
                    {showHighWageNocPicker && (
                      <p className="text-xs text-muted-foreground">
                        Or choose a wage tier below:
                      </p>
                    )}
                    {choiceOptions.map((opt) => {
                      const isShortcut = opt.value.startsWith("__");
                      return (
                        <Button
                          key={opt.value}
                          type="button"
                          variant="outline"
                          className={cn(
                            "h-auto w-full justify-start whitespace-normal border-border/80 bg-background/60 px-4 py-3 text-left font-normal text-foreground transition-colors hover:border-accent/70 hover:bg-accent/15 hover:text-foreground",
                            isShortcut &&
                              "border-accent/60 bg-accent/15 font-medium text-foreground hover:border-accent hover:bg-accent/25 hover:text-foreground"
                          )}
                          disabled={sending}
                          onClick={() => void onSelectOption(opt)}
                        >
                          {opt.label}
                        </Button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : null}

            <form
              onSubmit={onSubmit}
              className={cn(
                "space-y-2",
                status !== "completed" && choiceOptions.length > 0 && "border-t pt-4"
              )}
            >
              <p className="text-xs text-muted-foreground">
                {status === "completed"
                  ? "Ask about your CRS breakdown (uses AI)."
                  : "Need help? Type a clarification (uses AI). Selecting an option above does not."}
              </p>
              <div className="flex gap-2">
                <Textarea
                  {...form.register("message")}
                  placeholder={
                    status === "completed"
                      ? "Ask how to improve your score, or about age/language points…"
                      : "Ask what a question means…"
                  }
                  className="min-h-[44px] resize-none"
                  rows={2}
                  disabled={sending}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void onSubmit();
                    }
                  }}
                />
                <Button type="submit" size="icon" disabled={sending} className="shrink-0">
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

      <div className="flex items-center justify-end">
        <Button type="button" variant="outline" size="sm" onClick={onReset} disabled={sending}>
          <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
          Restart
        </Button>
      </div>

      <div ref={bottomRef} />
    </div>
  );
}
