"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Bot, Loader2, Send, User } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  sendMasterRouterMessage,
  type InterviewChatMessage,
} from "@/lib/crs-interview-actions";

type Inputs = { message: string };

const WELCOME =
  "I can help you choose which score calculator to start with. Are you aiming for Express Entry (CRS), the Ontario Workforce Priority Stream (job offer or self-employed physician), or something else?";

export function ScoreCalculatorMasterRouter() {
  const [messages, setMessages] = useState<InterviewChatMessage[]>([
    { role: "assistant", content: WELCOME },
  ]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [launch, setLaunch] = useState<{
    href: string;
    label: string;
    status: string;
  } | null>(null);
  const form = useForm<Inputs>();

  const onSubmit = form.handleSubmit(async ({ message }) => {
    if (!message.trim() || sending) return;
    setSending(true);
    setError(null);
    const userMsg = message.trim();
    form.reset();
    const history = [...messages, { role: "user" as const, content: userMsg }];
    setMessages(history);

    const res = await sendMasterRouterMessage(userMsg, messages);
    if (!res.success) {
      setError(res.error ?? "Failed");
      setSending(false);
      return;
    }

    setMessages([
      ...history,
      { role: "assistant", content: res.assistantMessage ?? "" },
    ]);
    if (res.readyToRoute && res.launch) {
      setLaunch(res.launch);
    }
    setSending(false);
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-[15px] sm:text-base font-medium text-foreground">Which calculator should I use?</CardTitle>
        <CardDescription className="text-xs sm:text-[13px]">
          Master agent — recommends CRS AI interview or Ontario Workforce Priority.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="max-h-64 space-y-3 overflow-y-auto rounded-md border p-3">
          {messages.map((m, i) => (
            <div
              key={i}
              className={cn("flex gap-2 text-sm", m.role === "user" ? "justify-end" : "justify-start")}
            >
              {m.role === "assistant" && (
                <Avatar className="h-7 w-7">
                  <AvatarFallback>
                    <Bot className="h-3.5 w-3.5" />
                  </AvatarFallback>
                </Avatar>
              )}
              <p
                className={cn(
                  "max-w-[85%] rounded-lg px-3 py-2",
                  m.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"
                )}
              >
                {m.content}
              </p>
              {m.role === "user" && (
                <Avatar className="h-7 w-7">
                  <AvatarFallback>
                    <User className="h-3.5 w-3.5" />
                  </AvatarFallback>
                </Avatar>
              )}
            </div>
          ))}
          {sending && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Thinking…
            </div>
          )}
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        {launch && (
          <div className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
            <p className="mb-2 font-medium">{launch.label}</p>
            {launch.status === "coming_soon" ? (
              <p className="text-muted-foreground">That AI agent is coming soon.</p>
            ) : (
              <Button asChild size="sm">
                <Link href={launch.href}>{launch.label}</Link>
              </Button>
            )}
            {launch.status === "classic_only" && (
              <p className="mt-2 text-xs text-muted-foreground">
                AI interview for this stream is not ready yet — opening the classic calculator.
              </p>
            )}
          </div>
        )}

        <form onSubmit={onSubmit} className="flex gap-2">
          <Textarea
            {...form.register("message", { required: true })}
            placeholder="e.g. I want my Express Entry CRS score"
            rows={2}
            className="min-h-[44px] resize-none"
            disabled={sending}
          />
          <Button type="submit" size="icon" disabled={sending} className="shrink-0">
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
