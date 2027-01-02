import { z } from "zod";
import { authErrorResponse, requirePremium } from "@/lib/auth-server";
import {
  streamExpressEntryAssistant,
  type AssistantStreamEvent,
} from "@/lib/express-entry-assistant";
import { loadUserExpressEntryContext } from "@/lib/express-entry-user-context";

export const runtime = "nodejs";
export const maxDuration = 60;

const ChatbotRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(4000),
      })
    )
    .min(1)
    .max(30),
  useProfileContext: z.boolean().optional().default(true),
});

export async function POST(req: Request) {
  let user: { uid: string };
  try {
    user = await requirePremium();
  } catch (err) {
    const res = authErrorResponse(err);
    if (res) return res;
    console.error("[api/chatbot] Auth error:", err);
    return Response.json({ error: "Authentication failed." }, { status: 500 });
  }

  let bodyJson: unknown;
  try {
    bodyJson = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const parsed = ChatbotRequestSchema.safeParse(bodyJson);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid request payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const trimmedMessages = parsed.data.messages.slice(-20);
  const userContext = parsed.data.useProfileContext
    ? await loadUserExpressEntryContext(user.uid)
    : null;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (event: AssistantStreamEvent) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          closed = true;
        }
      };

      try {
        await streamExpressEntryAssistant({
          messages: trimmedMessages,
          userContext,
          onEvent: send,
          signal: req.signal,
        });
      } catch (err) {
        if (!req.signal.aborted) {
          console.error("[api/chatbot] Assistant error:", err);
          send({
            type: "error",
            message:
              err instanceof Error && err.message.includes("ANTHROPIC_API_KEY")
                ? "AI assistant is not configured yet. Please contact support."
                : "Sorry, something went wrong while answering your question. Please try again.",
          });
        }
      } finally {
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // Stream already closed by client abort.
          }
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
