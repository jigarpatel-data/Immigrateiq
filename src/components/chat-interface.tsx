
"use client";

import { useState, useRef, useEffect } from "react";
import { useForm, type SubmitHandler } from "react-hook-form";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bot, Loader2, Send, Trash2, User } from "lucide-react";
import { handleChat } from "@/lib/actions";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

const MAX_MESSAGES = 50;

/** Legacy single key (pre–per-user storage); migrated on first read. */
const LEGACY_STORAGE_KEY = "chatbot-messages";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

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
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const initialSentRef = useRef(false);

  const form = useForm<Inputs>();

  useEffect(() => {
    if (!userId) {
      setMessages([]);
      setStorageHydrated(false);
      return;
    }
    setMessages(loadMessages(userId));
    setStorageHydrated(true);
  }, [userId]);

  // Persist only after loading from storage for this user — avoids overwriting with [].
  useEffect(() => {
    if (!storageHydrated || !userId) return;
    saveMessages(messages, userId);
  }, [messages, storageHydrated, userId]);

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTo({
        top: scrollAreaRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages]);

  const clearMessages = () => {
    setMessages([]);
    if (userId && typeof window !== "undefined") {
      localStorage.removeItem(storageKey(userId));
    }
  };

  // Auto-submit the pre-filled query from the landing page hero search (after storage hydrate).
  useEffect(() => {
    if (!userId || !storageHydrated || !initialMessage || initialSentRef.current) return;
    initialSentRef.current = true;
    form.setValue("message", initialMessage);
    const timer = setTimeout(() => {
      form.handleSubmit(onSubmit)();
    }, 300);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMessage, storageHydrated, userId]);

  const onSubmit: SubmitHandler<Inputs> = async (data) => {
    const userMessage: ChatMessage = { role: "user", content: data.message };
    if (!data.message.trim()) return;

    setIsLoading(true);
    setMessages((prev) => [...prev, userMessage].slice(-MAX_MESSAGES));
    form.reset();

    const chatHistory: { role: "user" | "assistant"; content: string }[] = messages.map(
      (msg) => ({
        role: msg.role === "assistant" ? "assistant" : "user",
        content: msg.content,
      })
    );

    const result = await handleChat({
      message: data.message,
      chatHistory: chatHistory,
    });

    if (result.success && result.response) {
      const assistantMessage: ChatMessage = {
        role: "assistant",
        content: result.response,
      };
      setMessages((prev) => [...prev, assistantMessage].slice(-MAX_MESSAGES));
    } else {
        const errorMessage: ChatMessage = {
            role: "assistant",
            content: result.response || "Sorry, something went wrong.",
        };
        setMessages((prev) => [...prev, errorMessage].slice(-MAX_MESSAGES));
    }

    setIsLoading(false);
  };
  
  return (
    <Card className="h-[calc(100vh-16rem)] flex flex-col shadow-lg">
      <CardHeader className="flex flex-row items-center justify-between py-3 px-6 border-b space-y-0">
        <span className="text-sm font-medium">AI Assistant</span>
        <Button
          variant="ghost"
          size="icon"
          onClick={clearMessages}
          title="Clear conversation"
          className="h-8 w-8 text-muted-foreground hover:text-destructive"
          disabled={messages.length === 0}
        >
          <Trash2 className="h-4 w-4" />
          <span className="sr-only">Clear conversation</span>
        </Button>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col p-0">
        <div aria-live="polite" aria-atomic="true" className="sr-only">
          {messages.filter((m) => m.role === "assistant").at(-1)?.content ?? ""}
        </div>
        <ScrollArea className="flex-1 p-6" ref={scrollAreaRef}>
          <div className="space-y-6">
            {messages.length === 0 && (
                <div className="text-center text-muted-foreground pt-16">
                    <Bot className="mx-auto h-12 w-12 mb-4" />
                    <h2 className="text-xl font-semibold">Welcome to the AI Assistant!</h2>
                    <p>Ask me anything about Canadian immigration.</p>
                </div>
            )}
            {messages.map((message, index) => (
              <div
                key={index}
                className={cn(
                  "flex items-start gap-4",
                  message.role === "user" ? "justify-end" : "justify-start"
                )}
              >
                {message.role === "assistant" && (
                  <Avatar className="h-8 w-8 border">
                    <AvatarFallback className="bg-secondary">
                      <Bot className="h-5 w-5 text-secondary-foreground" />
                    </AvatarFallback>
                  </Avatar>
                )}
                <div
                  className={cn(
                    "max-w-md rounded-xl px-4 py-3 text-sm leading-relaxed",
                    message.role === "user"
                      ? "bg-accent text-accent-foreground"
                      : "bg-secondary text-foreground"
                  )}
                >
                  {message.content.split('\n').map((line, i) => <p key={i}>{line}</p>)}
                </div>
                {message.role === "user" && (
                  <Avatar className="h-8 w-8 border">
                    <AvatarFallback>
                      <User className="h-5 w-5" />
                    </AvatarFallback>
                  </Avatar>
                )}
              </div>
            ))}
             {isLoading && (
              <div className="flex items-start gap-4 justify-start">
                <Avatar className="h-8 w-8 border">
                   <AvatarFallback className="bg-secondary">
                      <Bot className="h-5 w-5 text-secondary-foreground" />
                    </AvatarFallback>
                </Avatar>
                <div className="max-w-md rounded-xl px-4 py-3 text-sm bg-secondary text-foreground flex items-center">
                  <Loader2 className="h-5 w-5 animate-spin" />
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
        <div className="border-t p-4 bg-background/50 mt-auto">
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="relative"
          >
            <Textarea
              {...form.register("message")}
              placeholder="Ask a question about immigration..."
              className="flex-1 resize-none pr-12"
              rows={1}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  form.handleSubmit(onSubmit)();
                }
              }}
              disabled={isLoading}
            />
            <Button 
              type="submit" 
              size="icon" 
              disabled={isLoading}
              className="absolute right-2 top-1/2 -translate-y-1/2 h-8 w-8"
            >
              <Send className="h-4 w-4" />
              <span className="sr-only">Send</span>
            </Button>
          </form>
        </div>
      </CardContent>
    </Card>
  );
}
