"use server";

/**
 * OWPS interview agent via Anthropic.
 * Never invents EOI points — only maps answers to the catalog.
 */

import { callAnthropic, parseJsonObject } from "@/lib/anthropic-client";
import {
  formatCatalogForPrompt,
  type OwpsInterviewCollected,
  type OwpsInterviewQuestionId,
  QUESTION_CATALOG,
} from "@/lib/owps-interview-schema";
import type { OntarioWorkforcePriorityOutput } from "@/lib/ontario-workforce-priority";
import {
  buildOwpsImprovementHints,
  OWPS_CRITERIA_URL,
  OWPS_KNOWLEDGE_BASE,
} from "@/lib/owps-knowledge";

export type OwpsInterviewAgentInput = {
  message: string;
  chatHistory?: { role: "user" | "assistant"; content: string }[];
  collectedAnswers: OwpsInterviewCollected;
  currentQuestionId: OwpsInterviewQuestionId;
};

export type OwpsInterviewAgentOutput = {
  assistantMessage: string;
  answerUpdate?: Partial<OwpsInterviewCollected>;
  needsClarification: boolean;
};

type ModelJson = {
  assistantMessage?: string;
  answerUpdate?: Partial<OwpsInterviewCollected>;
  needsClarification?: boolean;
};

export async function runOwpsInterviewAgent(
  input: OwpsInterviewAgentInput
): Promise<OwpsInterviewAgentOutput> {
  const qid = input.currentQuestionId;
  if (!QUESTION_CATALOG[qid]) {
    return {
      assistantMessage:
        "Interview state is invalid. Please restart the Ontario Workforce Priority AI interview.",
      needsClarification: true,
    };
  }

  const system = `You are the Next Stop Ontario Workforce Priority Stream (OWPS) interview agent.
Your ONLY job is to help with the official question catalog. You NEVER calculate or invent EOI point numbers.

Current question catalog:
${formatCatalogForPrompt(qid, input.collectedAnswers)}

Collected answers so far (JSON):
${JSON.stringify(input.collectedAnswers)}

Rules:
1. Map the user's answer ONLY to allowed option values. Use exact enum string values from the catalog.
2. If confused, explain options briefly in plain language. Set needsClarification=true and omit answerUpdate.
3. Never discuss off-topic subjects; redirect to the OWPS EOI interview.
4. Never output EOI scores or point tables during the interview.
5. Keep assistantMessage concise. Do NOT list or enumerate the multiple-choice options in assistantMessage — the UI already shows selectable buttons.
6. For language test score questions (lang_raw_*), set the matching raw* field (rawReading/rawWriting/rawListening/rawSpeaking) to the numeric option value. CLB conversion happens in backend — do not invent CLB numbers in answerUpdate for those questions.

Respond with ONLY valid JSON (no markdown):
{"assistantMessage":"...","needsClarification":false,"answerUpdate":{...}}
Omit answerUpdate or use {} when clarifying.`;

  const history = (input.chatHistory ?? []).slice(-12).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const messages = [...history, { role: "user" as const, content: input.message }];

  try {
    const text = await callAnthropic({ system, messages, maxTokens: 800 });
    const parsed = parseJsonObject<ModelJson>(text);
    if (!parsed?.assistantMessage) {
      return {
        assistantMessage:
          "Please choose one of the options below, or rephrase your answer.",
        needsClarification: true,
      };
    }
    return {
      assistantMessage: parsed.assistantMessage,
      answerUpdate: parsed.answerUpdate,
      needsClarification: !!parsed.needsClarification,
    };
  } catch (err) {
    console.error("[runOwpsInterviewAgent]", err);
    return {
      assistantMessage:
        "I had trouble reaching the AI service. Please select an option below or try again.",
      needsClarification: true,
    };
  }
}

/** Post-score or pre-calculation chat: explain OWPS factors or an official saved score. */
export async function runOwpsPostScoreAgent(input: {
  message: string;
  chatHistory?: { role: "user" | "assistant"; content: string }[];
  collectedAnswers: OwpsInterviewCollected;
  result?: OntarioWorkforcePriorityOutput | null;
  source?: "ai_interview" | "classic_form";
}): Promise<{ assistantMessage: string }> {
  const hasResult = Boolean(input.result && typeof input.result.totalScore === "number");
  const source = input.source ?? "ai_interview";
  const editRule =
    source === "classic_form"
      ? "If they ask to change answers, tell them to edit the form fields above and recalculate."
      : "If they ask to change answers in this tool, tell them to use Restart to run the interview again.";

  const system = hasResult
    ? (() => {
        const improvementHints = buildOwpsImprovementHints(
          input.collectedAnswers,
          input.result!
        );
        return `You are the Next Stop Ontario Workforce Priority Stream score assistant. The user already has an EOI score from the ${
          source === "classic_form"
            ? "classic OWPS calculator form"
            : "OWPS AI interview"
        }.

Your job:
- Explain their Next Stop OWPS EOI result clearly.
- When they ask how to improve, give personalized advice based on THEIR answers + result, using the Ontario knowledge base and improvement hints.
- Never invent or recalculate their current personal points. For THIS user's current numbers, copy only from the official result JSON.
- Remind them scoring factors are not stream eligibility criteria.

Official Ontario source (cite when helpful):
${OWPS_CRITERIA_URL}

=== OWPS knowledge base ===
${OWPS_KNOWLEDGE_BASE}
=== end knowledge base ===

Official Next Stop result for this user (JSON) — authoritative for their CURRENT points:
${JSON.stringify(input.result)}

Collected answers (JSON):
${JSON.stringify(input.collectedAnswers)}

Personalized improvement hints:
${improvementHints.map((h, i) => `${i + 1}. ${h}`).join("\n")}

Rules:
1. When citing THIS user's CURRENT points, use result.totalScore, result.maxScore, or result.breakdown only.
2. Explain factors in plain language using the knowledge base (job offer vs physician path, wage N/A for physicians, Ontario work fallback).
3. When referring to official tables or policy, cite the source AT MOST ONCE at the end in plain text only, exactly like:
   Source: Ontario Workforce Priority stream — ${OWPS_CRITERIA_URL}
   Do NOT use markdown links. Do NOT paste the URL more than once.
4. ${editRule}
5. Keep replies concise. Stay on OWPS EOI scoring. This is an estimate tool, not legal advice; OINP makes the official determination.
6. Improvement advice: prioritize high-ROI realistic levers from the hints; be honest about difficulty and that invitations depend on draws.

Respond with ONLY valid JSON (no markdown fences). assistantMessage must be plain text:
{"assistantMessage":"..."}`;
      })()
    : `You are the Next Stop Ontario Workforce Priority Stream score assistant. The user is currently filling out the classic OWPS calculator form and has NOT calculated a score yet.

Your job:
- Help the user understand any OWPS scoring factor or form field so they can fill it out accurately: NOC TEER and broad category, hourly wage, job-offer tenure and Ontario general work fallback, cumulative medical practice, CRA earnings history, legal status, education/ECA and Canadian credentials, CLB language conversion, bilingualism (CLB 6+ on all four abilities for both tests), regional census divisions, or job-offer vs. self-employed physician differences.
- NEVER calculate, estimate, or invent a total EOI score for them. Tell them to click Calculate Score on the form once they are ready.
- Remind them scoring factors are not stream eligibility criteria.

Official Ontario source (cite when helpful):
${OWPS_CRITERIA_URL}

=== OWPS knowledge base ===
${OWPS_KNOWLEDGE_BASE}
=== end knowledge base ===

Answers selected on the form so far (JSON, may be incomplete):
${JSON.stringify(input.collectedAnswers)}

Rules:
1. Never calculate or invent a personal total score — direct the user to click Calculate Score on the form.
2. Explain factors clearly in plain language using the knowledge base and reference any selections they already filled in when relevant.
3. When referring to official tables or policy, cite the source AT MOST ONCE at the end in plain text only, exactly like:
   Source: Ontario Workforce Priority stream — ${OWPS_CRITERIA_URL}
   Do NOT use markdown links. Do NOT paste the URL more than once.
4. Keep replies concise. Stay on OWPS EOI scoring. This is an estimate tool, not legal advice; OINP makes the official determination.

Respond with ONLY valid JSON (no markdown fences). assistantMessage must be plain text:
{"assistantMessage":"..."}`;

  const history = (input.chatHistory ?? []).slice(-12).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  try {
    const text = await callAnthropic({
      system,
      messages: [...history, { role: "user", content: input.message }],
      maxTokens: 1200,
    });
    const parsed = parseJsonObject<{ assistantMessage?: string }>(text);
    if (!parsed?.assistantMessage) {
      return {
        assistantMessage: hasResult
          ? `I can explain your EOI breakdown and suggest realistic ways to improve based on your answers.\n\nSource: Ontario Workforce Priority stream — ${OWPS_CRITERIA_URL}`
          : `I can help explain any OWPS scoring factor or how to fill out the form.\n\nSource: Ontario Workforce Priority stream — ${OWPS_CRITERIA_URL}`,
      };
    }
    return { assistantMessage: dedupeOwpsSourceCitation(parsed.assistantMessage) };
  } catch (err) {
    console.error("[runOwpsPostScoreAgent]", err);
    return {
      assistantMessage: hasResult
        ? "I had trouble reaching the AI service. Please try again, or review the factor breakdown above."
        : "I had trouble reaching the AI service. Please try again, or continue filling out the form.",
    };
  }
}

function dedupeOwpsSourceCitation(text: string): string {
  const url = OWPS_CRITERIA_URL;
  let out = text
    .replace(/\[([^\]]*)\]\((https?:\/\/[^)]+)\)/g, "$2")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .trim();

  const escaped = url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const urlRe = new RegExp(escaped, "gi");
  const matches = out.match(urlRe);
  if (!matches || matches.length <= 1) {
    out = out.replace(
      /\n*Source:\s*Ontario Workforce Priority stream\s*[–—\-:]+\s*/i,
      `\n\nSource: Ontario Workforce Priority stream — `
    );
    return out.trim();
  }

  out = out.replace(urlRe, "").trim();
  out = out
    .replace(/\n*Source:\s*Ontario Workforce Priority stream\s*[–—\-:]+\s*/gi, "\n")
    .replace(/\(https?:\/\/\s*\)/g, "")
    .replace(/\[\s*\]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return `${out}\n\nSource: Ontario Workforce Priority stream — ${url}`;
}
