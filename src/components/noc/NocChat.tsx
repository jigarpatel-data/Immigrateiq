"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Check, FileText, Leaf, Loader2 } from "lucide-react";
import { NocResultCard } from "@/components/noc/NocResultCard";
import { NocComparisonCard } from "@/components/noc/NocComparisonCard";
import { NocAlternatesCard } from "@/components/noc/NocAlternatesCard";
import { NocRedirectCard } from "@/components/noc/NocRedirectCard";
import type {
  ChatMessage,
  Message,
  NocResult,
  NocComparisonResult,
  NocAlternatesResult,
  NocAlternatesComparison,
  NocRedirectResult,
} from "@/components/noc/types";
import { cn } from "@/lib/utils";
import { hydrateNocChatMessages, saveNocChatMessages } from "@/lib/noc-chat-storage";
import { Skeleton } from "@/components/ui/skeleton";

function newChatMessageId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") {
    return c.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function toApiMessages(msgs: ChatMessage[]): Message[] {
  return msgs.map((m) => {
    if (m.role === "user") return { role: "user", content: m.content };
    if (m.nocResult) {
      const r = m.nocResult;
      const conf = Math.round(Math.min(100, Math.max(0, Number(r.confidence) || 0)));
      const sem =
        r.match_similarity != null && r.match_similarity > 0
          ? Math.round(
              r.match_similarity <= 1 ? r.match_similarity * 100 : Math.min(100, r.match_similarity)
            )
          : null;
      const header = `Matched occupation: NOC ${r.noc_code} — ${r.occupation_title} (TEER ${r.teer}). Confidence ${conf}%${
        sem != null ? `; semantic match ${sem}%` : ""
      }.`;
      const body = r.explanation?.trim();
      return {
        role: "assistant",
        content: body ? `${header}\n\n${body}` : header,
      };
    }
    if (m.nocComparison) {
      const c = m.nocComparison;
      const codes = c.items.map((i) => `NOC ${i.noc_code} (${i.occupation_title}, TEER ${i.teer})`).join(" vs ");
      return {
        role: "assistant",
        content: `Compared: ${codes}. ${c.summary}`,
      };
    }
    if (m.nocAlternates) {
      const count = m.nocAlternates.candidates.length;
      return {
        role: "assistant",
        content: `${m.content} [Showed ${count} possible match${count !== 1 ? "es" : ""} for user to choose from]`,
      };
    }
    if (m.nocRedirect) {
      return { role: "assistant", content: m.nocRedirect.message };
    }
    return { role: "assistant", content: m.content };
  });
}

const STARTER_CHIPS = [
  "Software developer at a startup",
  "Registered nurse in ICU",
  "Truck driver, long haul",
  "High school math teacher",
  "Welder in fabrication shop",
  "Restaurant manager",
];

type FormValues = { message: string };

type NocAlternate = { code: string; title: string; similarity?: number };

type NocApiResponse = {
  result?: NocResult | null;
  message?: string;
  follow_up?: string;
  raw?: { text?: string };
  parseError?: boolean;
  error?: string;
  alternates?: NocAlternate[];
  needsMoreInfo?: boolean;
  /** Alternates path: AI-generated comparison table for the top 3 candidates. */
  alternatesComparison?: NocAlternatesComparison;
  /** Comparison path: side-by-side structured result for two NOC codes. */
  comparison?: NocComparisonResult;
  details?: NocResult[];
  redirect?: NocRedirectResult;
};

const REASONING_STEPS = [
  { id: "understand", label: "Understanding your question" },
  { id: "search", label: "Searching the NOC occupation database" },
  { id: "analyze", label: "Ranking closest matches" },
  { id: "compose", label: "Writing your answer" },
] as const;

const REASONING_MIN_MS = 2000;
const REASONING_STEP_MS = 650;
const REVEAL_PAUSE_MS = 450;

function NocReasoningPanel({ activeIndex }: { activeIndex: number }) {
  return (
    <div
      className="max-w-lg rounded-xl border border-border/40 bg-secondary px-4 py-3"
      role="status"
      aria-live="polite"
      aria-label="Assistant is working"
    >
      <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Working on your request
      </p>
      <ol className="space-y-2.5">
        {REASONING_STEPS.map((step, i) => {
          const done = i < activeIndex;
          const current = i === activeIndex;
          return (
            <li key={step.id} className="flex items-start gap-2.5 text-sm">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                {done ? (
                  <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden />
                ) : current ? (
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />
                ) : (
                  <span className="block h-2 w-2 rounded-full bg-muted-foreground/25" aria-hidden />
                )}
              </span>
              <span
                className={cn(
                  "leading-snug transition-colors duration-300",
                  current && "font-medium text-foreground",
                  done && "text-muted-foreground line-through decoration-muted-foreground/40",
                  !done && !current && "text-muted-foreground/70"
                )}
              >
                {step.label}
                {current ? "…" : done ? "" : ""}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function NocChatHistorySkeleton() {
  return (
    <div className="flex min-h-[240px] flex-col gap-4" aria-busy="true" aria-label="Loading conversation">
      <NocChatSkeletonRow align="end" />
      <NocChatSkeletonRow align="start" tall />
      <NocChatSkeletonRow align="end" />
    </div>
  );
}

function NocChatSkeletonRow({ align, tall }: { align: "start" | "end"; tall?: boolean }) {
  return (
    <div className={cn("flex gap-2", align === "end" && "flex-row-reverse")}>
      <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
      <Skeleton className={cn("rounded-xl", tall ? "h-32 w-full max-w-md" : "h-12 w-48 sm:w-64")} />
    </div>
  );
}

export default function NocChat({
  userId,
  authLoading = false,
}: {
  userId: string;
  authLoading?: boolean;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [storageHydrated, setStorageHydrated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [reasoningStepIndex, setReasoningStepIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const submittingRef = useRef(false);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useLayoutEffect(() => {
    if (authLoading) return;
    if (!userId) {
      setMessages([]);
      messagesRef.current = [];
      setStorageHydrated(true);
      return;
    }
    const loaded = hydrateNocChatMessages(userId);
    setMessages(loaded);
    messagesRef.current = loaded;
    setStorageHydrated(true);
  }, [userId, authLoading]);

  useEffect(() => {
    if (!storageHydrated || !userId) return;
    saveNocChatMessages(messages, userId);
  }, [messages, storageHydrated, userId]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    defaultValues: { message: "" },
  });

  const messageValue = watch("message") ?? "";
  const { ref: registerRef, ...messageField } = register("message", {
    required: "Please describe your job",
    minLength: { value: 5, message: "Please add more detail" },
  });

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading, error, reasoningStepIndex, scrollToBottom]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
  }, [messageValue]);

  useEffect(() => {
    if (!loading && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [loading]);

  const appendAssistantText = (content: string) => {
    setMessages((prev) => {
      const next = [
        ...prev,
        {
          id: newChatMessageId(),
          role: "assistant" as const,
          content,
          timestamp: new Date(),
        },
      ];
      messagesRef.current = next;
      return next;
    });
  };

  async function sendWithText(rawText: string) {
    const text = rawText.trim();
    if (text.length < 5) {
      setError("Please add a bit more detail (at least 5 characters).");
      return;
    }
    if (loading || submittingRef.current) return;
    submittingRef.current = true;

    const userMessage: ChatMessage = {
      id: newChatMessageId(),
      role: "user",
      content: text,
      timestamp: new Date(),
    };

    const nextMessages = [...messagesRef.current, userMessage];
    messagesRef.current = nextMessages;
    setMessages(nextMessages);
    reset({ message: "" });
    setError(null);
    setReasoningStepIndex(0);
    setLoading(true);

    // P4: Detect if last assistant turn was a clarifying question
    const lastAssistant = [...messagesRef.current]
      .slice(0, -1) // exclude the user message we just added
      .reverse()
      .find((m) => m.role === "assistant");
    const isAwaitingClarification = lastAssistant?.conversationState === "awaiting_clarification";

    const flowStart = Date.now();
    const stepTimers: number[] = [];
    for (let s = 1; s < REASONING_STEPS.length; s++) {
      stepTimers.push(
        window.setTimeout(() => {
          if (!submittingRef.current) return;
          setReasoningStepIndex((prev) => Math.max(prev, s));
        }, s * REASONING_STEP_MS)
      );
    }

    const payload = toApiMessages(nextMessages);

    const clearStepTimers = () => {
      stepTimers.forEach((id) => window.clearTimeout(id));
    };

    const waitReasoningMinimum = async () => {
      const elapsed = Date.now() - flowStart;
      const wait = Math.max(0, REASONING_MIN_MS - elapsed);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      setReasoningStepIndex(REASONING_STEPS.length - 1);
    };

    try {
      const res = await fetch("/api/noc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: payload,
          // P4: tell route to skip needs-more-info gate
          ...(isAwaitingClarification ? { conversationState: "awaiting_clarification" } : {}),
        }),
      });

      const body = (await res.json()) as NocApiResponse;

      if (!res.ok) {
        clearStepTimers();
        setError(body.error || "Request failed");
        return;
      }

      // ── P6: Redirect card ─────────────────────────────────────────────────
      if (body.redirect) {
        await waitReasoningMinimum();
        clearStepTimers();
        await new Promise((r) => setTimeout(r, REVEAL_PAUSE_MS));
        const redirectMsg: ChatMessage = {
          id: newChatMessageId(),
          role: "assistant",
          content: body.redirect.message,
          nocRedirect: body.redirect,
          timestamp: new Date(),
        };
        setMessages((prev) => {
          const next = [...prev, redirectMsg];
          messagesRef.current = next;
          return next;
        });
        return;
      }

      // ── P2: Alternates card (needs-more-info with candidates) ─────────────
      const alternateCandidates = (body.alternates ?? [])
        .map((a) => ({
          code: String(a.code ?? "").trim(),
          title: String(a.title ?? "").trim(),
          similarity: a.similarity ?? 0,
        }))
        .filter((a) => a.code.length > 0);

      // Only enter this path when there are real candidates to show.
      if (!body.result && alternateCandidates.length > 0) {
        await waitReasoningMinimum();
        clearStepTimers();
        await new Promise((r) => setTimeout(r, REVEAL_PAUSE_MS));

        const message =
          body.message ??
          "Here are possible NOC matches. Select one below, or add more detail about your duties.";

        const nocAlternates: NocAlternatesResult = {
          candidates: alternateCandidates,
          message,
          ...(body.alternatesComparison ? { comparison: body.alternatesComparison } : {}),
        };
        const alternatesMsg: ChatMessage = {
          id: newChatMessageId(),
          role: "assistant",
          content: message,
          nocAlternates,
          conversationState: "awaiting_clarification", // P4
          timestamp: new Date(),
        };
        setMessages((prev) => {
          const next = [...prev, alternatesMsg];
          messagesRef.current = next;
          return next;
        });
        return;
      }

      // ── Comparison card ───────────────────────────────────────────────────
      const comparison = body.comparison;
      const hasComparison =
        comparison != null &&
        Array.isArray(comparison.items) &&
        comparison.items.length >= 2;

      if (!body.result && hasComparison && comparison) {
        await waitReasoningMinimum();
        clearStepTimers();
        await new Promise((r) => setTimeout(r, REVEAL_PAUSE_MS));
        const header = comparison.items.map((i) => `NOC ${i.noc_code}`).join(" vs ");
        const comparisonMsg: ChatMessage = {
          id: newChatMessageId(),
          role: "assistant",
          content: `Comparing: ${header}`,
          nocComparison: comparison,
          timestamp: new Date(),
        };
        setMessages((prev) => {
          const next = [...prev, comparisonMsg];
          messagesRef.current = next;
          return next;
        });
        return;
      }

      // ── Details list ──────────────────────────────────────────────────────
      const details = body.details;
      const hasDetails = Array.isArray(details) && details.length > 0;

      if (!body.result && hasDetails && details) {
        await waitReasoningMinimum();
        clearStepTimers();
        await new Promise((r) => setTimeout(r, REVEAL_PAUSE_MS));
        const detailMessages: ChatMessage[] = details.map((detail) => ({
          id: newChatMessageId(),
          role: "assistant" as const,
          content: detail.explanation || `NOC ${detail.noc_code}: ${detail.occupation_title}`,
          nocResult: detail,
          timestamp: new Date(),
        }));
        setMessages((prev) => {
          const next = [...prev, ...detailMessages];
          messagesRef.current = next;
          return next;
        });
        return;
      }

      // ── Plain message fallback ────────────────────────────────────────────
      if (!body.result) {
        await waitReasoningMinimum();
        clearStepTimers();
        if (typeof body.message === "string" && body.message.trim()) {
          const main = body.message.trim();
          appendAssistantText(main);
          const fu = typeof body.follow_up === "string" ? body.follow_up.trim() : "";
          if (fu && fu !== main) {
            window.setTimeout(() => appendAssistantText(fu), 400);
          }
          return;
        }
        if (body.parseError) {
          const fallback =
            typeof body.raw?.text === "string" ? body.raw.text : "Could not parse AI response.";
          appendAssistantText(fallback);
          return;
        }
        appendAssistantText("No result returned.");
        return;
      }

      // ── Single result card ────────────────────────────────────────────────
      const result = body.result;
      await waitReasoningMinimum();
      clearStepTimers();
      await new Promise((r) => setTimeout(r, REVEAL_PAUSE_MS));

      setMessages((prev) => {
        const merged = [
          ...prev,
          {
            id: newChatMessageId(),
            role: "assistant" as const,
            content: result.explanation,
            nocResult: result,
            timestamp: new Date(),
          },
        ];
        messagesRef.current = merged;
        return merged;
      });

      const follow = result.follow_up?.trim();
      if (follow) {
        window.setTimeout(() => {
          appendAssistantText(follow);
        }, 400);
      }
    } catch (e) {
      clearStepTimers();
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      submittingRef.current = false;
      setLoading(false);
      setReasoningStepIndex(0);
    }
  }

  const onSubmit = async (data: FormValues) => {
    await sendWithText(data.message);
  };

  return (
    <div className="flex w-full min-w-0 flex-col rounded-2xl border border-border/60 bg-background">
      <header className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-3 border-b border-border/60 header-glass px-3 py-3 rounded-t-2xl sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Leaf className="h-8 w-8 shrink-0 text-accent" strokeWidth={1.75} aria-hidden />
          <h1 className="min-w-0 truncate text-base font-semibold sm:text-lg">NOC Code Finder</h1>
        </div>
        <span className="shrink-0 rounded-full bg-secondary border border-border/40 px-2.5 py-1 text-[10px] font-medium text-muted-foreground sm:text-xs">
          Powered by AI
        </span>
      </header>

      <div className="px-3 py-4 sm:px-4">
        {authLoading || !storageHydrated ? (
          <NocChatHistorySkeleton />
        ) : messages.length === 0 ? (
          <div className="flex min-h-[240px] flex-col items-center justify-center gap-4 text-center">
            <FileText className="h-14 w-14 text-accent/40" aria-hidden />
            <div>
              <h2 className="text-lg font-semibold">Find your NOC code</h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Describe your job title, main duties, and industry. We match against the official NOC 2021 database
                and explain eligibility for Express Entry.
              </p>
            </div>
            <div className="flex max-w-lg flex-wrap justify-center gap-2">
              {STARTER_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className="rounded-full border border-border/60 px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:border-accent hover:text-accent hover:bg-accent/5"
                  onClick={() => void sendWithText(chip)}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ul className="flex flex-col gap-4">
            {messages.map((m) => (
              <li key={m.id}>
                {m.role === "user" ? (
                  <div className="flex flex-row-reverse gap-2">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary border border-border/40 text-xs font-medium text-muted-foreground"
                      aria-hidden
                    >
                      You
                    </div>
                    <div className="max-w-[85%] rounded-xl rounded-tr-sm bg-secondary border border-border/40 px-3 py-2 text-sm text-foreground sm:max-w-xs">
                      {m.content}
                    </div>
                  </div>
                ) : m.nocComparison ? (
                  <div className="flex gap-2">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary border border-border/40 text-xs font-medium text-muted-foreground"
                      aria-hidden
                    >
                      AI
                    </div>
                    <div className="min-w-0 max-w-3xl flex-1">
                      <NocComparisonCard data={m.nocComparison} />
                    </div>
                  </div>
                ) : m.nocResult ? (
                  <div className="flex gap-2">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary border border-border/40 text-xs font-medium text-muted-foreground"
                      aria-hidden
                    >
                      AI
                    </div>
                    <div className="min-w-0 w-full max-w-3xl flex-1">
                      <NocResultCard data={m.nocResult} />
                    </div>
                  </div>
                ) : m.nocAlternates ? (
                  <div className="flex gap-2">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary border border-border/40 text-xs font-medium text-muted-foreground"
                      aria-hidden
                    >
                      AI
                    </div>
                    <div className="min-w-0 w-full max-w-3xl flex-1">
                      <NocAlternatesCard
                        data={m.nocAlternates}
                        onSelect={(text) => void sendWithText(text)}
                      />
                    </div>
                  </div>
                ) : m.nocRedirect ? (
                  <div className="flex gap-2">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary border border-border/40 text-xs font-medium text-muted-foreground"
                      aria-hidden
                    >
                      AI
                    </div>
                    <div className="min-w-0 w-full max-w-3xl flex-1">
                      <NocRedirectCard data={m.nocRedirect} />
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary border border-border/40 text-xs font-medium text-muted-foreground"
                      aria-hidden
                    >
                      AI
                    </div>
                    <div className="max-w-lg rounded-xl rounded-tl-sm bg-secondary px-3 py-2 text-sm text-foreground leading-relaxed">
                      {m.content}
                    </div>
                  </div>
                )}
              </li>
            ))}
            {loading ? (
              <li className="flex gap-2">
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary border border-border/40 text-xs font-medium text-muted-foreground"
                  aria-hidden
                >
                  AI
                </div>
                <div className="min-w-0 max-w-lg flex-1 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <NocReasoningPanel activeIndex={reasoningStepIndex} />
                </div>
              </li>
            ) : null}
            {error ? (
              <li className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-400">
                {error}
              </li>
            ) : null}
            <div ref={bottomRef} />
          </ul>
        )}
      </div>

      <footer className="sticky bottom-0 border-t border-border/60 bg-background/90 backdrop-blur-md px-3 py-3 rounded-b-2xl sm:px-4">
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-1.5">
          <div className="flex items-end gap-2">
            <textarea
              rows={1}
              style={{ resize: "none" }}
              placeholder="Describe your job title, duties, and industry…"
              className={cn(
                "min-h-[44px] w-full rounded-xl border border-input bg-background px-4 py-2.5 text-sm outline-none transition-colors",
                "focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/20"
              )}
              disabled={loading}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleSubmit(onSubmit)();
                }
              }}
              ref={(el) => {
                registerRef(el);
                textareaRef.current = el;
              }}
              {...messageField}
              aria-invalid={errors.message ? "true" : "false"}
            />
            <button
              type="submit"
              disabled={loading || !messageValue.trim()}
              aria-label="Send message"
              className="shrink-0 rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent/90 disabled:pointer-events-none disabled:opacity-50"
            >
              Send
            </button>
          </div>
          {errors.message ? (
            <p className="text-xs text-red-500">{errors.message.message}</p>
          ) : null}
          <p className="text-xs text-muted-foreground">
            Tip: IRCC matches job duties to verify NOC, not job titles.
          </p>
          <p className="text-xs text-muted-foreground/70">
            AI-generated results - always verify with{" "}
            <a
              href="https://noc.esdc.gc.ca"
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-muted-foreground"
            >
              official NOC sources
            </a>{" "}
            before making immigration decisions.
          </p>
        </form>
      </footer>
    </div>
  );
}
