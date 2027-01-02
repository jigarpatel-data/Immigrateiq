"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useForm, type SubmitHandler } from "react-hook-form";
import {
  Bot,
  Briefcase,
  Calculator,
  ExternalLink,
  Loader2,
  Send,
  Sparkles,
  Square,
  Trash2,
  User,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { usePrimaryOccupation } from "@/hooks/use-primary-occupation";
import { renderChatMarkdown } from "@/lib/chat-markdown";
import {
  subscribeCrsAiScore,
  subscribeCrsScore,
  type CrsScoreDocument,
} from "@/lib/crs-storage";
import { cn } from "@/lib/utils";

const MAX_MESSAGES = 50;
const MAX_TEXTAREA_HEIGHT_PX = 160;

/** Legacy single key (pre–per-user storage); migrated on first read. */
const LEGACY_STORAGE_KEY = "chatbot-messages";

type ChatSource = {
  label: string;
  url: string;
};

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  sources?: ChatSource[];
};

type StreamEventPayload =
  | { type: "status"; label: string }
  | { type: "delta"; text: string }
  | { type: "sources"; sources: ChatSource[] }
  | { type: "done" }
  | { type: "error"; message: string };

const STARTER_PROMPTS = [
  "Which Express Entry categories am I eligible for?",
  "What were the latest CEC and Healthcare draw cutoffs?",
  "Compare CEC vs. FSWP eligibility requirements",
  "How do the Nov 2026 high-wage & job offer CRS rules work?",
] as const;

function storageKey(userId: string): string {
  return `${LEGACY_STORAGE_KEY}:${userId}`;
}

function loadMessages(userId: string): ChatMessage[] {
  if (!userId || typeof window === "undefined") return [];
  try {
    const key = storageKey(userId);
    let raw = localStorage.getItem(key);
    if (!raw) {
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        raw = legacy;
        localStorage.setItem(key, legacy);
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    }
    return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

function saveMessages(messages: ChatMessage[], userId: string): void {
  if (!userId || typeof window === "undefined") return;
  try {
    const trimmed = messages.slice(-MAX_MESSAGES);
    localStorage.setItem(storageKey(userId), JSON.stringify(trimmed));
  } catch {
    // Storage full or unavailable — fail silently.
  }
}

type Inputs = {
  message: string;
};

export function ChatInterface({
  userId,
  initialMessage,
}: {
  userId: string;
  initialMessage?: string;
}) {
  /** Must stay [] until client hydrate runs — SSR/hydration cannot read localStorage in useState initializer. */
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [storageHydrated, setStorageHydrated] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [statusLabel, setStatusLabel] = useState<string | null>(null);
  const [useProfileContext, setUseProfileContext] = useState(true);
  const [currentCrs, setCurrentCrs] = useState<CrsScoreDocument | null>(null);
  const [aiCrs, setAiCrs] = useState<CrsScoreDocument | null>(null);
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setHeaderSlot(document.getElementById("chatbot-header-slot"));
  }, []);

  const { primaryOccupation } = usePrimaryOccupation();
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const initialSentRef = useRef(false);

  const form = useForm<Inputs>({ defaultValues: { message: "" } });
  const messageRegistration = form.register("message");

  const savedCrsScore =
    currentCrs?.result?.total_crs ?? aiCrs?.result?.total_crs ?? null;
  const hasSavedProfile =
    savedCrsScore !== null || Boolean(primaryOccupation?.nocCode);

  const resetTextareaHeight = useCallback(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, []);

  const resizeTextarea = useCallback((el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT_PX)}px`;
  }, []);

  useEffect(() => {
    if (!userId) {
      setMessages([]);
      setStorageHydrated(false);
      return;
    }
    setMessages(loadMessages(userId));
    setStorageHydrated(true);
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setCurrentCrs(null);
      setAiCrs(null);
      return;
    }
    const unsubCurrent = subscribeCrsScore(userId, (doc) => setCurrentCrs(doc));
    const unsubAi = subscribeCrsAiScore(userId, (doc) => setAiCrs(doc));
    return () => {
      unsubCurrent();
      unsubAi();
    };
  }, [userId]);

  // Persist only after loading from storage for this user — avoids overwriting with [].
  useEffect(() => {
    if (!storageHydrated || !userId) return;
    saveMessages(messages, userId);
  }, [messages, storageHydrated, userId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, statusLabel, isLoading]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const clearMessages = () => {
    abortControllerRef.current?.abort();
    setMessages([]);
    setStatusLabel(null);
    setIsLoading(false);
    resetTextareaHeight();
    if (userId && typeof window !== "undefined") {
      localStorage.removeItem(storageKey(userId));
    }
  };

  const stopStreaming = () => {
    abortControllerRef.current?.abort();
  };

  const sendMessage = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || isLoading) return;

      const userMessage: ChatMessage = { role: "user", content: trimmed };
      const requestMessages = [...messages, userMessage]
        .filter((m) => m.content.trim().length > 0)
        .slice(-20)
        .map((m) => ({ role: m.role, content: m.content }));

      setIsLoading(true);
      setStatusLabel("Thinking...");
      setMessages((prev) =>
        [...prev, userMessage, { role: "assistant" as const, content: "" }].slice(
          -MAX_MESSAGES
        )
      );
      form.reset({ message: "" });
      resetTextareaHeight();

      const controller = new AbortController();
      abortControllerRef.current = controller;

      let assistantText = "";
      let assistantSources: ChatSource[] | undefined;

      const updateLastAssistant = (content: string, sources?: ChatSource[]) => {
        setMessages((prev) => {
          if (prev.length === 0) return prev;
          const next = [...prev];
          const lastIdx = next.length - 1;
          if (next[lastIdx]?.role !== "assistant") return prev;
          next[lastIdx] = {
            role: "assistant",
            content,
            ...(sources && sources.length > 0 ? { sources } : {}),
          };
          return next;
        });
      };

      try {
        const res = await fetch("/api/chatbot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: requestMessages,
            useProfileContext: hasSavedProfile ? useProfileContext : false,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          const message =
            res.status === 403
              ? "A premium subscription is required to use the AI assistant."
              : res.status === 401
                ? "Please sign in to use the AI assistant."
                : errData.error || "Sorry, something went wrong. Please try again.";
          updateLastAssistant(message);
          return;
        }

        if (!res.body) {
          updateLastAssistant("Sorry, I received an empty response. Please try again.");
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const handleEventBlock = (block: string) => {
          const lines = block.split(/\r?\n/);
          let dataLine = "";
          for (const line of lines) {
            if (line.startsWith("data:")) {
              dataLine += line.slice(5).trim();
            }
          }
          if (!dataLine) return;

          let payload: StreamEventPayload;
          try {
            payload = JSON.parse(dataLine) as StreamEventPayload;
          } catch {
            return;
          }

          if (payload.type === "status") {
            setStatusLabel(payload.label);
          } else if (payload.type === "delta") {
            setStatusLabel(null);
            assistantText += payload.text;
            updateLastAssistant(assistantText, assistantSources);
          } else if (payload.type === "sources") {
            assistantSources = payload.sources;
            updateLastAssistant(assistantText, assistantSources);
          } else if (payload.type === "error") {
            setStatusLabel(null);
            assistantText = assistantText
              ? `${assistantText}\n\n${payload.message}`
              : payload.message;
            updateLastAssistant(assistantText, assistantSources);
          } else if (payload.type === "done") {
            setStatusLabel(null);
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const parts = buffer.split(/\r?\n\r?\n/);
          buffer = parts.pop() ?? "";
          for (const part of parts) {
            if (part.trim()) handleEventBlock(part);
          }
        }
        if (buffer.trim()) {
          handleEventBlock(buffer);
        }

        if (!assistantText.trim()) {
          updateLastAssistant(
            "I couldn't generate an answer for that question. Please try rephrasing it."
          );
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          if (!assistantText.trim()) {
            setMessages((prev) => {
              const last = prev[prev.length - 1];
              if (last?.role === "assistant" && !last.content.trim()) {
                return prev.slice(0, -1);
              }
              return prev;
            });
          }
          return;
        }
        updateLastAssistant(
          assistantText ||
            "Network error while reaching the AI assistant. Please try again."
        );
      } finally {
        abortControllerRef.current = null;
        setStatusLabel(null);
        setIsLoading(false);
      }
    },
    [form, hasSavedProfile, isLoading, messages, resetTextareaHeight, useProfileContext]
  );

  // Auto-submit the pre-filled query from the landing page hero search (after storage hydrate).
  useEffect(() => {
    if (!userId || !storageHydrated || !initialMessage || initialSentRef.current) return;
    initialSentRef.current = true;
    const timer = setTimeout(() => {
      void sendMessage(initialMessage);
    }, 300);
    return () => clearTimeout(timer);
  }, [initialMessage, sendMessage, storageHydrated, userId]);

  const onSubmit: SubmitHandler<Inputs> = async (data) => {
    await sendMessage(data.message);
  };

  const lastAssistantContent =
    messages.filter((m) => m.role === "assistant").at(-1)?.content ?? "";

  const profileControl = hasSavedProfile ? (
    <div className="flex items-center gap-1.5 rounded-full border bg-muted/40 px-2 py-0.5">
      <Switch
        id="use-profile-context"
        checked={useProfileContext}
        onCheckedChange={setUseProfileContext}
        className="origin-left scale-75 -mr-2"
      />
      <label
        htmlFor="use-profile-context"
        className="cursor-pointer whitespace-nowrap text-[11px] font-medium leading-none text-foreground"
      >
        Use my profile
      </label>
      {savedCrsScore !== null && (
        <Badge
          variant={useProfileContext ? "default" : "outline"}
          className="hidden h-4 px-1.5 text-[10px] font-medium leading-none tabular-nums sm:inline-flex"
        >
          CRS {savedCrsScore}
        </Badge>
      )}
      {primaryOccupation?.nocCode && (
        <Badge
          variant={useProfileContext ? "default" : "outline"}
          className="hidden h-4 px-1.5 text-[10px] font-medium leading-none tabular-nums md:inline-flex"
        >
          NOC {primaryOccupation.nocCode}
        </Badge>
      )}
    </div>
  ) : (
    <Link
      href="/crs-calculator"
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
    >
      <Calculator className="h-3 w-3" />
      <span className="hidden sm:inline">Add CRS score to personalize</span>
      <span className="sm:hidden">Add CRS</span>
    </Link>
  );

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-background">
      {headerSlot && createPortal(profileControl, headerSlot)}
      {/* Screen-reader live region */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {lastAssistantContent}
      </div>

      {/* Full-length scrollable thread */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-6">
        <div
          className={cn(
            "mx-auto flex w-full max-w-3xl flex-col gap-6 py-6",
            messages.length === 0 && "min-h-full justify-center"
          )}
        >
          {messages.length === 0 && (
            <div className="mx-auto w-full max-w-2xl text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Sparkles className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-semibold tracking-tight">
                What can I help with?
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Grounded in live IRCC draws, 2026 category-based selection rules, and
                November 2026 CRS criteria.
              </p>

              <div className="mt-7 grid grid-cols-1 gap-2.5 text-left sm:grid-cols-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    disabled={isLoading}
                    className="rounded-xl border bg-card px-4 py-3 text-sm text-foreground transition-colors hover:border-primary/40 hover:bg-muted/60 disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs text-muted-foreground">
                <Link
                  href="/crs-calculator"
                  className="inline-flex items-center gap-1 hover:text-foreground hover:underline"
                >
                  <Calculator className="h-3.5 w-3.5" />
                  CRS Calculator
                </Link>
                <span>•</span>
                <Link
                  href="/draw-tracker"
                  className="inline-flex items-center gap-1 hover:text-foreground hover:underline"
                >
                  Draw Tracker
                </Link>
                <span>•</span>
                <Link
                  href="/program-finder"
                  className="inline-flex items-center gap-1 hover:text-foreground hover:underline"
                >
                  <Briefcase className="h-3.5 w-3.5" />
                  Program Finder
                </Link>
              </div>
            </div>
          )}

          {messages.map((message, index) => {
            const isLast = index === messages.length - 1;
            const isActiveAssistant =
              isLoading && isLast && message.role === "assistant";
            const html =
              message.role === "assistant"
                ? renderChatMarkdown(message.content)
                : "";

            if (message.role === "user") {
              return (
                <div key={index} className="flex items-start justify-end gap-3">
                  <div className="max-w-[82%] whitespace-pre-wrap rounded-2xl bg-accent px-4 py-2.5 text-sm leading-relaxed text-accent-foreground sm:max-w-xl">
                    {message.content}
                  </div>
                  <Avatar className="mt-0.5 h-8 w-8 shrink-0 border">
                    <AvatarFallback>
                      <User className="h-4 w-4" />
                    </AvatarFallback>
                  </Avatar>
                </div>
              );
            }

            return (
              <div key={index} className="flex items-start gap-3.5">
                <Avatar className="mt-0.5 h-8 w-8 shrink-0 border">
                  <AvatarFallback className="bg-secondary">
                    <Bot className="h-4 w-4 text-secondary-foreground" />
                  </AvatarFallback>
                </Avatar>

                <div className="min-w-0 flex-1 pt-0.5 text-sm leading-relaxed text-foreground">
                  {message.content.trim().length > 0 ? (
                    <div
                      className="prose prose-sm max-w-none dark:prose-invert prose-p:my-1.5 prose-ul:my-1.5 prose-ol:my-1.5 prose-li:my-0.5 prose-headings:my-2 prose-headings:font-semibold prose-table:my-2 prose-table:w-full prose-table:text-xs prose-th:border prose-th:border-border prose-th:bg-muted/60 prose-th:px-2 prose-th:py-1.5 prose-th:text-left prose-td:border prose-td:border-border prose-td:px-2 prose-td:py-1.5 prose-a:text-primary prose-a:underline"
                      dangerouslySetInnerHTML={{ __html: html }}
                    />
                  ) : null}

                  {isActiveAssistant && statusLabel && (
                    <div
                      className={cn(
                        "flex items-center gap-2 text-xs text-muted-foreground",
                        message.content.trim().length > 0 &&
                          "mt-2 border-t border-border/50 pt-2"
                      )}
                    >
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>{statusLabel}</span>
                    </div>
                  )}

                  {!isActiveAssistant &&
                    message.sources &&
                    message.sources.length > 0 && (
                      <div className="mt-3 border-t border-border/60 pt-2.5">
                        <p className="mb-1.5 text-[11px] font-medium text-muted-foreground">
                          Official Sources
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {message.sources.map((src) => (
                            <a
                              key={src.url}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-full border bg-muted/40 px-2.5 py-0.5 text-[11px] text-foreground transition-colors hover:border-primary/40 hover:bg-muted"
                            >
                              <span>{src.label}</span>
                              <ExternalLink className="h-3 w-3 opacity-70" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              </div>
            );
          })}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* ChatGPT-style bottom composer */}
      <div className="shrink-0 border-t border-border/40 bg-background/95 px-4 pb-3 pt-3 backdrop-blur sm:px-6">
        <div className="mx-auto w-full max-w-3xl">
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex items-end gap-2 rounded-2xl border bg-card px-3 py-2 shadow-sm transition-shadow focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15"
          >
            <Textarea
              {...messageRegistration}
              ref={(el) => {
                messageRegistration.ref(el);
                textareaRef.current = el;
              }}
              placeholder="Ask about Express Entry draws, CRS, CEC/FSWP/FSTP, or category eligibility..."
              className="min-h-[40px] max-h-[160px] flex-1 resize-none border-0 bg-transparent px-1 py-1.5 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
              rows={1}
              onInput={(e) => resizeTextarea(e.currentTarget)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void form.handleSubmit(onSubmit)();
                }
              }}
              disabled={isLoading}
            />
            <div className="flex shrink-0 items-center gap-1.5">
              {(messages.length > 0 || isLoading) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={clearMessages}
                  title="Clear conversation"
                  className="h-9 w-9 rounded-xl text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                  <span className="sr-only">Clear conversation</span>
                </Button>
              )}
              {isLoading ? (
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  onClick={stopStreaming}
                  title="Stop generating"
                  className="h-9 w-9 shrink-0 rounded-xl"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span className="sr-only">Stop generating</span>
                </Button>
              ) : (
                <Button
                  type="submit"
                  size="icon"
                  disabled={isLoading}
                  className="h-9 w-9 shrink-0 rounded-xl"
                >
                  <Send className="h-4 w-4" />
                  <span className="sr-only">Send</span>
                </Button>
              )}
            </div>
          </form>
          <p className="mt-2 text-center text-[11px] text-muted-foreground">
            General Express Entry information based on official IRCC rules — not legal
            advice.
          </p>
        </div>
      </div>
    </div>
  );
}
