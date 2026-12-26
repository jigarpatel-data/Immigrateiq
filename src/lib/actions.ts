"use server";

import {
  immigrationChatbot,
  type ImmigrationChatbotInput,
} from "@/ai/flows/immigration-chatbot";
import { AuthError, requirePremium } from "@/lib/auth-server";

export async function handleChat(input: ImmigrationChatbotInput) {
  try {
    await requirePremium();
    const result = await immigrationChatbot(input);
    return { success: true, ...result };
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
