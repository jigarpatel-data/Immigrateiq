"use server";

/**
 * Master router via Anthropic — recommends which score-calculator agent to use.
 */

import { callAnthropic, parseJsonObject } from "@/lib/anthropic-client";
import type { ScoreAgentId } from "@/lib/score-agent-launch";

export type MasterRouterOutput = {
  assistantMessage: string;
  recommendedAgent: ScoreAgentId;
  reason: string;
  readyToRoute: boolean;
};

type ModelJson = {
  assistantMessage?: string;
  recommendedAgent?: ScoreAgentId;
  reason?: string;
  readyToRoute?: boolean;
};

const AGENTS =
  "crs | ontario_workforce_priority | ontario_pnp | bc_pnp | unclear";

export async function runMasterRouter(input: {
  message: string;
  chatHistory?: { role: "user" | "assistant"; content: string }[];
}): Promise<MasterRouterOutput> {
  const system = `You help Next Stop users choose which immigration score calculator to use.

Available agents:
- crs: Express Entry CRS (Comprehensive Ranking System)
- ontario_workforce_priority: Ontario Workforce Priority Stream EOI (job offer or self-employed physician). This replaced the discontinued Ontario In-Demand Skills, International Student, and Foreign Worker Employer Job Offer streams.
- bc_pnp: BC PNP Skills Immigration registration score calculator (200-point grid: work experience, education, language, hourly wage, B.C. area of employment)
- ontario_pnp: coming soon
- unclear: need more information

If the user mentions Ontario In-Demand, International Student stream, or Foreign Worker stream, recommend ontario_workforce_priority and briefly note those older employer job offer streams were discontinued in favour of Workforce Priority.

Ask short clarifying questions if needed. Do not calculate scores.

Respond with ONLY valid JSON:
{"assistantMessage":"...","recommendedAgent":"<one of ${AGENTS}>","reason":"...","readyToRoute":true|false}`;

  const history = (input.chatHistory ?? []).slice(-12);
  const messages = [
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user" as const, content: input.message },
  ];

  try {
    const text = await callAnthropic({ system, messages, maxTokens: 600 });
    const parsed = parseJsonObject<ModelJson>(text);
    if (!parsed?.assistantMessage) {
      return {
        assistantMessage:
          "Tell me whether you want Express Entry (CRS) or the Ontario Workforce Priority Stream.",
        recommendedAgent: "unclear",
        reason: "Unparseable model output",
        readyToRoute: false,
      };
    }
    return {
      assistantMessage: parsed.assistantMessage,
      recommendedAgent: parsed.recommendedAgent ?? "unclear",
      reason: parsed.reason ?? "",
      readyToRoute: !!parsed.readyToRoute,
    };
  } catch (err) {
    console.error("[runMasterRouter]", err);
    return {
      assistantMessage:
        "I could not reach the AI service. You can open the CRS AI Interview or Ontario Workforce Priority calculator from the Score Calculator hub.",
      recommendedAgent: "crs",
      reason: "Anthropic error",
      readyToRoute: true,
    };
  }
}
