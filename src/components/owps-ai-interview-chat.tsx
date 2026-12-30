"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Bot, Loader2, RotateCcw, Send, User } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  applyOwpsNocLookup,
  getOwpsInterviewSession,
  resetOwpsInterviewSession,
  saveOwpsAiInterviewToDashboard,
  selectOwpsInterviewOption,
  sendOwpsInterviewMessage,
  type InterviewChatMessage,
  type OwpsInterviewTurnResult,
} from "@/lib/owps-interview-actions";
import type {
  InterviewChoiceOption,
  OwpsInterviewQuestionId,
} from "@/lib/owps-interview-schema";
import {
  clbLevelLabel,
  OWPS_MAX_SCORE_JOB_OFFER,
  OWPS_MAX_SCORE_PHYSICIAN,
  type OntarioWorkforcePriorityOutput,
} from "@/lib/ontario-workforce-priority";
import { OwpsNocPicker } from "@/components/owps-noc-picker";
import { CalculatorEstimateDisclaimer } from "@/components/calculator-estimate-disclaimer";
import type { OwpsNocLookupMatch } from "@/lib/owps-noc-lookup";
import { setDashboardCardVisible } from "@/lib/dashboard-preferences";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";

type Inputs = { message: string };

const DROPDOWN_QUESTION_IDS = new Set<OwpsInterviewQuestionId>([
  "lang_reading",
  "lang_writing",
  "lang_listening",
  "lang_speaking",
]);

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
      content.startsWith("Your estimated Ontario Workforce Priority EOI score is ") ||
      content.includes("See the full factor breakdown")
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

function BreakdownRow({ label, points, max }: { label: string; points: number; max: number }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">
        {points} / {max}
      </span>
    </div>
  );
}

function ScoreSummary({
  result,
  isPhysician,
}: {
  result: OntarioWorkforcePriorityOutput;
  isPhysician: boolean;
}) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const b = result.breakdown;
  const displayMaxScore = isPhysician
    ? OWPS_MAX_SCORE_PHYSICIAN
    : OWPS_MAX_SCORE_JOB_OFFER;

  const onSaveToDashboard = async () => {
    setSaving(true);
    const out = await saveOwpsAiInterviewToDashboard();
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
    if (user?.uid) {
      void setDashboardCardVisible(user.uid, "showOntarioWorkforcePriorityAi", true);
    }
    toast({
      title: "Saved to Dashboard",
      description: `OWPS Score (AI): ${out.totalScore ?? result.totalScore}`,
    });
  };

  return (
    <Card className="border-primary/40 bg-primary/5">
      <CardHeader className="pb-2">
        <CardTitle className="text-[15px] sm:text-base font-medium text-foreground">Your EOI score</CardTitle>
        <CardDescription className="text-xs sm:text-[13px]">
          {saved
            ? "Saved to Dashboard as OWPS Score (AI). Restart will not remove that saved score."
            : "Not on your Dashboard until you save. Restart only clears this interview."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="text-3xl sm:text-4xl font-semibold tracking-tight text-foreground tabular-nums">
            {result.totalScore}
            <span className="ml-2 text-base font-normal text-muted-foreground">
              / {displayMaxScore}
            </span>
          </p>
          <CalculatorEstimateDisclaimer className="mt-1.5" />
        </div>

        <div className="space-y-2" translate="no">
          <h4 className="font-medium text-sm">Factor breakdown</h4>
          <BreakdownRow label="NOC TEER" points={b.nocTeer} max={9} />
          <BreakdownRow label="NOC category" points={b.nocCategory} max={10} />
          {!isPhysician && <BreakdownRow label="Hourly wage" points={b.wage} max={15} />}
          <BreakdownRow
            label={isPhysician ? "Ontario medical practice" : "Ontario work experience"}
            points={b.ontarioWork}
            max={18}
          />
          <BreakdownRow label="Earnings history" points={b.earningsHistory} max={10} />
          <BreakdownRow label="Legal status" points={b.legalStatus} max={10} />
          <BreakdownRow label="Highest education" points={b.education} max={10} />
          <BreakdownRow
            label="Canadian credentials"
            points={b.canadianCredentials}
            max={10}
          />
          <BreakdownRow
            label={
              result.lowestClb != null
                ? `Official language (lowest CLB ${result.lowestClb} → ${clbLevelLabel(result.derivedClbLevel)})`
                : "Official language"
            }
            points={b.officialLanguage}
            max={15}
          />
          <BreakdownRow
            label="Knowledge of languages"
            points={b.knowledgeOfLanguages}
            max={10}
          />
          <BreakdownRow label="Regionalization" points={b.regionalization} max={15} />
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
      </CardContent>
    </Card>
  );
}

export function OwpsAiInterviewChat() {
  const [messages, setMessages] = useState<InterviewChatMessage[]>([]);
  const [progress, setProgress] = useState({ answered: 0, total: 0, currentLabel: "" });
  const [status, setStatus] = useState<"in_progress" | "completed">("in_progress");
  const [result, setResult] = useState<OntarioWorkforcePriorityOutput | null>(null);
  const [choiceOptions, setChoiceOptions] = useState<InterviewChoiceOption[]>([]);
  const [currentQuestionId, setCurrentQuestionId] = useState<OwpsInterviewQuestionId | null>(
    null
  );
  const [collectedAnswers, setCollectedAnswers] = useState<
    OwpsInterviewTurnResult["collectedAnswers"]
  >({});
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scoreSummaryRef = useRef<HTMLDivElement>(null);
  const form = useForm<Inputs>();

  const applyTurn = (turn: OwpsInterviewTurnResult) => {
    if (!turn.success && turn.error) setError(turn.error);
    else setError(null);
    setMessages(turn.messages);
    setProgress(turn.progress);
    setStatus(turn.status);
    setResult(turn.result ?? null);
    setChoiceOptions(turn.choiceOptions ?? []);
    setCurrentQuestionId(turn.currentQuestionId);
    setCollectedAnswers(turn.collectedAnswers ?? {});
  };

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      const turn = await getOwpsInterviewSession();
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
    const turn = await sendOwpsInterviewMessage(message);
    applyTurn(turn);
    setSending(false);
  });

  const onSelectOption = async (opt: InterviewChoiceOption) => {
    if (!currentQuestionId || sending || status === "completed") return;
    setSending(true);
    const turn = await selectOwpsInterviewOption(currentQuestionId, opt.value, opt.label);
    applyTurn(turn);
    setSending(false);
  };

  const onNocLookupSelect = async (match: OwpsNocLookupMatch) => {
    if (sending || status === "completed") return;
    setSending(true);
    const turn = await applyOwpsNocLookup({
      nocCode: match.nocCode,
      jobTitle: match.jobTitle,
      nocTeer: match.nocTeer,
      nocCategory: match.nocCategory,
      nocTeerLabel: match.nocTeerLabel,
      nocCategoryLabel: match.nocCategoryLabel,
    });
    applyTurn(turn);
    setSending(false);
  };

  const onReset = async () => {
    setSending(true);
    const turn = await resetOwpsInterviewSession();
    applyTurn(turn);
    setSending(false);
  };

  const showNocPicker =
    status === "in_progress" &&
    (currentQuestionId === "noc_teer" || currentQuestionId === "noc_category");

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
            isPhysician={collectedAnswers.applicantType === "physician"}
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

                {showNocPicker && (
                  <OwpsNocPicker
                    compact
                    disabled={sending}
                    onSelect={(match) => void onNocLookupSelect(match)}
                  />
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
                      <SelectValue placeholder="Select CLB level…" />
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
                    {showNocPicker && (
                      <p className="text-xs text-muted-foreground">Or choose manually:</p>
                    )}
                    {choiceOptions.map((opt) => (
                      <Button
                        key={opt.value}
                        type="button"
                        variant="outline"
                        className="h-auto w-full justify-start whitespace-normal px-4 py-3 text-left font-normal"
                        disabled={sending}
                        onClick={() => void onSelectOption(opt)}
                      >
                        {opt.label}
                      </Button>
                    ))}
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
                ? "Ask about your EOI breakdown (uses AI)."
                : "Need help? Type a clarification (uses AI). Selecting an option above does not."}
            </p>
            <div className="flex gap-2">
              <Textarea
                {...form.register("message")}
                placeholder={
                  status === "completed"
                    ? "Ask how to improve your score, or about a scoring factor…"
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
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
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
