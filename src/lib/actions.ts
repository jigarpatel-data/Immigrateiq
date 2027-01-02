"use server";

import type { ImmigrationChatbotInput } from "@/ai/flows/immigration-chatbot";
import { AuthError, requirePremium } from "@/lib/auth-server";
import {
  runExpressEntryAssistant,
  type ChatbotMessage,
} from "@/lib/express-entry-assistant";
import { loadUserExpressEntryContext } from "@/lib/express-entry-user-context";

export async function handleChat(input: ImmigrationChatbotInput) {
  try {
    const user = await requirePremium();
    const userContext = await loadUserExpressEntryContext(user.uid);
    const messages: ChatbotMessage[] = [
      ...(input.chatHistory ?? []).map((m) => ({
        role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
        content: m.content,
      })),
      { role: "user" as const, content: input.message },
    ].slice(-20);

    const result = await runExpressEntryAssistant({
      messages,
      userContext,
    });
    return {
      success: true,
      response: result.response,
      sources: result.sources,
    };
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        success: false,
        response:
          error.status === 403
            ? "A premium subscription is required to use the AI assistant."
            : "Please sign in to use the AI assistant.",
      };
    }
    console.error("Chatbot action error:", error);
    return {
      success: false,
      response: "An error occurred while processing your request. Please try again later.",
    };
  }
}
