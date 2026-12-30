"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useForm } from "react-hook-form";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Bot, Loader2, MessageCircle, Minus, Send, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { PremiumContent } from "@/components/premium-content";
import {
  sendOwpsScoreAssistantMessage,
  type InterviewChatMessage,
} from "@/lib/owps-interview-actions";
import type {
  OntarioWorkforcePriorityInput,
  OntarioWorkforcePriorityOutput,
} from "@/lib/ontario-workforce-priority";

type Inputs = { message: string };

/**
 * Non-modal OWPS assistant panel (no overlay) so the classic form stays usable
 * while chatting before or after calculating. Minimize keeps history.
 */
export function OwpsScoreAssistantChat({
  owpsInput,
  result = null,
  source = "classic_form",
}: {
  owpsInput: OntarioWorkforcePriorityInput;
  result?: OntarioWorkforcePriorityOutput | null;
  source?: "classic_form" | "ai_interview";
}) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<InterviewChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasScore = Boolean(result && typeof result.totalScore === "number");

  const minimize = () => setOpen(false);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full sm:w-auto"
        onClick={() => setOpen(true)}
      >
        <MessageCircle className="mr-2 h-4 w-4" />
        {hasScore ? "Ask AI about this score" : "Ask AI"}
        {messages.length > 0 ? ` (${messages.length})` : ""}
      </Button>

      {!open && (
        <Button
          type="button"
          size="lg"
          className="fixed bottom-6 right-6 z-40 h-12 gap-2 rounded-full px-5 shadow-lg"
          onClick={() => setOpen(true)}
        >
          <MessageCircle className="h-5 w-5" />
          <span className="hidden sm:inline">Ask AI</span>
          {messages.length > 0 && (
            <span className="ml-0.5 rounded-full bg-primary-foreground/20 px-1.5 text-xs tabular-nums">
              {messages.length}
            </span>
          )}
        </Button>
      )}

      {open && (
        <aside
          className="fixed bottom-0 right-0 top-0 z-40 flex w-full max-w-md flex-col border-l bg-background shadow-2xl sm:bottom-4 sm:right-4 sm:top-auto sm:h-[min(640px,calc(100vh-2rem))] sm:rounded-xl sm:border"
          role="complementary"
          aria-label="Ontario Workforce Priority score assistant"
        >
          <div className="relative shrink-0 border-b px-4 py-3 pr-12">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Bot className="h-4 w-4 text-accent/90" />
              OWPS score assistant
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {hasScore
                ? "The form stays usable behind this panel. Minimize to keep your chat."
                : "Ask about any OWPS factor while filling out the form. Minimize to keep your chat."}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-2 top-2 h-8 w-8"
              onClick={minimize}
              aria-label="Minimize chat"
              title="Minimize"
            >
              <Minus className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-4">
            <PremiumContent>
              <OwpsScoreAssistantChatInner
                owpsInput={owpsInput}
                result={result}
                source={source}
                active={open}
                messages={messages}
                setMessages={setMessages}
                sending={sending}
                setSending={setSending}
                error={error}
                setError={setError}
              />
            </PremiumContent>
          </div>
        </aside>
      )}
    </>
  );
}

function OwpsScoreAssistantChatInner({
  owpsInput,
  result,
  source,
  active,
  messages,
  setMessages,
  sending,
  setSending,
  error,
  setError,
}: {
  owpsInput: OntarioWorkforcePriorityInput;
  result?: OntarioWorkforcePriorityOutput | null;
  source: "classic_form" | "ai_interview";
  active: boolean;
  messages: InterviewChatMessage[];
  setMessages: Dispatch<SetStateAction<InterviewChatMessage[]>>;
  sending: boolean;
  setSending: Dispatch<SetStateAction<boolean>>;
  error: string | null;
  setError: Dispatch<SetStateAction<string | null>>;
}) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const form = useForm<Inputs>();
  const hasScore = Boolean(result && typeof result.totalScore === "number");

  useEffect(() => {
    if (!active) return;
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, sending, active]);

  const onSubmit = form.handleSubmit(async ({ message }) => {
    if (!message.trim() || sending) return;
    const trimmed = message.trim();
    form.reset();
    setSending(true);
    setError(null);

    const history = messages;
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);

    const turn = await sendOwpsScoreAssistantMessage({
      message: trimmed,
      chatHistory: history,
      owpsInput,
      result: result ?? null,
      source,
    });

    setSending(false);
    if (!turn.success || !turn.assistantMessage) {
      setError(turn.error ?? "Could not get a reply.");
      return;
    }
    setMessages((prev) => [...prev, { role: "assistant", content: turn.assistantMessage! }]);
  });

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto rounded-lg border bg-muted/30 p-3">
        {messages.length === 0 && !sending && (
          <div className="space-y-2 text-sm text-muted-foreground">
            <p>Try asking:</p>
            <ul className="list-disc space-y-1 pl-4">
              {hasScore ? (
                <>
                  <li>How can I improve my EOI score?</li>
                  <li>Why is my language factor that number?</li>
                  <li>What does regionalization mean for me?</li>
                  <li>How does the physician path differ from a job offer?</li>
                </>
              ) : (
                <>
                  <li>Am I a job-offer applicant or a self-employed physician?</li>
                  <li>How do I find my NOC TEER and broad category?</li>
                  <li>How does the Ontario work experience fallback work?</li>
                  <li>Which Ontario regions qualify for regionalization points?</li>
                </>
              )}
            </ul>
          </div>
        )}
        {messages.map((m, i) => (
          <div
            key={`${m.role}-${i}`}
            className={cn("flex gap-2", m.role === "user" ? "justify-end" : "justify-start")}
          >
            {m.role === "assistant" && (
              <Avatar className="mt-0.5 h-7 w-7 shrink-0">
                <AvatarFallback>
                  <Bot className="h-3.5 w-3.5" />
                </AvatarFallback>
              </Avatar>
            )}
            <div
              className={cn(
                "max-w-[90%] whitespace-pre-wrap rounded-md px-3 py-2 text-sm leading-relaxed",
                m.role === "user" ? "bg-primary text-primary-foreground" : "bg-background"
              )}
            >
              {m.content.replace(/\*\*(.*?)\*\*/g, "$1")}
            </div>
            {m.role === "user" && (
              <Avatar className="mt-0.5 h-7 w-7 shrink-0">
                <AvatarFallback>
                  <User className="h-3.5 w-3.5" />
                </AvatarFallback>
              </Avatar>
            )}
          </div>
        ))}
        {sending && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Thinking…
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <form onSubmit={onSubmit} className="shrink-0 space-y-2 border-t pt-3">
        <div className="flex gap-2">
          <Textarea
            {...form.register("message")}
            placeholder={
              hasScore
                ? "How can I improve my EOI score?"
                : "Ask about any OWPS scoring factor or field…"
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
    </div>
  );
}
