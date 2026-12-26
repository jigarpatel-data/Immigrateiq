"use server";

/**
 * CRS interview agent via Anthropic (ANTHROPIC_API_KEY + ANTHROPIC_NOC_MODEL).
 * Never invents CRS points — only maps answers to the catalog.
 */

import { callAnthropic, parseJsonObject } from "@/lib/anthropic-client";
import {
  formatCatalogForPrompt,
  type CrsInterviewCollected,
  type CrsInterviewQuestionId,
  QUESTION_CATALOG,
} from "@/lib/crs-interview-schema";
import type { CrsOutput } from "@/lib/crs";
import {
  buildCrsImprovementHints,
  CIC_CRS_CRITERIA_URL,
  CIC_CRS_KNOWLEDGE_BASE,
} from "@/lib/crs-cic-knowledge";

export type CrsInterviewAgentInput = {
  message: string;
  chatHistory?: { role: "user" | "assistant"; content: string }[];
  collectedAnswers: CrsInterviewCollected;
  currentQuestionId: CrsInterviewQuestionId;
};

export type CrsInterviewAgentOutput = {
  assistantMessage: string;
  answerUpdate?: Partial<CrsInterviewCollected>;
  needsClarification: boolean;
};

type ModelJson = {
  assistantMessage?: string;
  answerUpdate?: Partial<CrsInterviewCollected>;
  needsClarification?: boolean;
};

export async function runCrsInterviewAgent(
  input: CrsInterviewAgentInput
): Promise<CrsInterviewAgentOutput> {
  const qid = input.currentQuestionId;
  if (!QUESTION_CATALOG[qid]) {
    return {
      assistantMessage: "Interview state is invalid. Please restart the CRS AI interview.",
      needsClarification: true,
    };
  }

  const system = `You are the Next Stop CRS interview agent for Canadian Express Entry.
Your ONLY job is to help with the official question catalog. You NEVER calculate or invent CRS point numbers.

Current question catalog:
${formatCatalogForPrompt(qid, input.collectedAnswers)}

Collected answers so far (JSON):
${JSON.stringify(input.collectedAnswers)}

Rules:
1. Map the user's answer ONLY to allowed option values. Use exact value types (booleans, numbers, enum strings).
2. If confused, explain options briefly in plain language. Set needsClarification=true and omit answerUpdate.
3. Language questions may ask for CLB/NCLC levels (first_lang_*_clb, second_lang_*_clb, spouse_lang_*_clb) OR raw language test scores (first_lang_raw_*, second_lang_raw_*). Map ONLY the current module field using exact numeric values from the allowed options; raw test scores are converted to CLB/NCLC automatically.
4. Never discuss off-topic subjects; redirect to the CRS interview.
5. Never output CRS scores or point tables.
6. Keep assistantMessage concise. Do NOT list or enumerate the multiple-choice options in assistantMessage — the UI already shows selectable buttons. Only ask the question text (and short clarification if needed).
7. High-wage questions (canadian_work_high_wage, job_offer_high_wage): tiers depend on the occupation's national median wage on IRCC's high-wage NOC list, NOT the user's personal salary. Never guess a tier from a job title. If the user describes their job, ask them to type the 5-digit NOC code (the app looks it up from IRCC's official list) or pick an option. Only set the tier when the user clearly picks a level. One occupation is used for both Canadian work and job offer. No LMIA is needed for job offers as of November 3, 2026.

Respond with ONLY valid JSON (no markdown):
{"assistantMessage":"...","needsClarification":false,"answerUpdate":{...}}
Omit answerUpdate or use {} when clarifying.`;

  const history = (input.chatHistory ?? []).slice(-12).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const messages = [
    ...history,
    { role: "user" as const, content: input.message },
  ];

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
    console.error("[runCrsInterviewAgent]", err);
    return {
      assistantMessage:
        "I had trouble reaching the AI service. Please select an option below or try again.",
      needsClarification: true,
    };
  }
}

/** Post-completion chat: explain the saved score using official result + CIC CRS criteria. */
export async function runCrsPostScoreAgent(input: {
  message: string;
  chatHistory?: { role: "user" | "assistant"; content: string }[];
  collectedAnswers: CrsInterviewCollected;
  result: CrsOutput;
  /** Where the score came from — affects edit instructions. */
  source?: "ai_interview" | "classic_form";
}): Promise<{ assistantMessage: string }> {
  const improvementHints = buildCrsImprovementHints(
    input.collectedAnswers,
    input.result
  );
  const source = input.source ?? "ai_interview";
  const editRule =
    source === "classic_form"
      ? "If they ask to change answers, tell them to edit the form fields above and recalculate."
      : "If they ask to change answers in this tool, tell them to use Restart to run the interview again.";

  const system = `You are the Next Stop CRS score assistant. The user already has a CRS score from the ${
    source === "classic_form" ? "classic CRS calculator form" : "CRS AI interview"
  }.

Your job:
- Explain their Next Stop CRS result clearly.
- When they ask how to improve / raise / increase their CRS score, give personalized, realistic advice based on THEIR collected answers + result, using the IRCC knowledge base and the improvement hints below.
- Use the official IRCC CRS criteria knowledge for definitions, caps, spouse rules, transferability, and policy (e.g. the Labour Market Integration factor and high-wage occupations, effective November 3, 2026).
- Never invent or recalculate their current personal points. For THIS user's current numbers, copy only from the official result JSON.

Official IRCC source (cite when helpful, especially for full tables or policy):
${CIC_CRS_CRITERIA_URL}

=== CIC / IRCC CRS knowledge base ===
${CIC_CRS_KNOWLEDGE_BASE}
=== end knowledge base ===

Official Next Stop result for this user (JSON) — authoritative for their CURRENT points:
${JSON.stringify(input.result)}

Collected answers (JSON) — what they selected:
${JSON.stringify(input.collectedAnswers)}

Personalized improvement hints (derived from their answers/score; prioritize these when they ask how to improve):
${improvementHints.map((h: string, i: number) => `${i + 1}. ${h}`).join("\n")}

Rules:
1. When citing THIS user's CURRENT points, use result.total_crs, result.components, or result.details only. Do not invent current numbers.
2. Explain factors in plain language using the knowledge base (spouse vs no-spouse grid, CLB abilities, transferability caps, additional points, Labour Market Integration = the higher of Canadian work points or high-wage job offer points, never both).
3. When referring to official CRS tables or IRCC policy, cite the source AT MOST ONCE at the end of the reply in plain text only, exactly like:
   Source: IRCC CRS criteria — ${CIC_CRS_CRITERIA_URL}
   Do NOT use markdown links. Do NOT paste the URL more than once. Do NOT repeat the Source line.
4. ${editRule}
5. Keep replies concise. Stay on CRS / Express Entry scoring. This is an estimate tool, not legal advice; IRCC makes the official determination.
6. If a question needs the full point table, summarize the relevant row(s) from the knowledge base and cite the CIC page once at the end (same Source format as rule 3).
7. Improvement advice ("how can I improve my score?"):
   - Base suggestions on THEIR selected criteria and the personalized hints above (skip levers already maxed or not applicable).
   - Rank the most realistic / highest-ROI options first (often language retest, then transferability levers, then longer-term education/PNP).
   - Be honest about difficulty, time, and that PNP/French/study are not guaranteed outcomes.
   - Job offers: only suggest one if it is in an eligible high-wage occupation (50 / 70 / 100 pts, no LMIA needed) AND it would beat their current Canadian work points — IRCC counts the higher of the two, never both.
   - Do NOT invent a precise new total CRS unless you clearly label any hypothetical as illustrative and grounded in IRCC factor logic; prefer describing which factors would move and why.
8. Education dropdown / "what should I select" questions: map their described credentials to the form options using the knowledge base. For a 3-year bachelor plus additional diplomas, explain when "bachelor's / 3+ year" vs "two or more credentials (one 3+ years)" applies. Mention ECA for foreign credentials and that this is guidance for the estimate form, not official IRCC assessment.

Respond with ONLY valid JSON (no markdown fences). assistantMessage must be plain text (no markdown links):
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
        assistantMessage: `I can explain your CRS breakdown and suggest realistic ways to improve based on your answers, using IRCC’s Comprehensive Ranking System criteria.\n\nSource: IRCC CRS criteria — ${CIC_CRS_CRITERIA_URL}`,
      };
    }
    return { assistantMessage: dedupeCicSourceCitation(parsed.assistantMessage) };
  } catch (err) {
    console.error("[runCrsPostScoreAgent]", err);
    return {
      assistantMessage:
        "I had trouble reaching the AI service. Please try again, or review the component breakdown above.",
    };
  }
}

/** Collapse duplicate IRCC CRS URL / markdown-link citations to a single plain Source line. */
function dedupeCicSourceCitation(text: string): string {
  const url = CIC_CRS_CRITERIA_URL;
  let out = text
    .replace(/\[([^\]]*)\]\((https?:\/\/[^)]+)\)/g, "$2")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .trim();

  const escaped = url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const urlRe = new RegExp(escaped, "gi");
  const matches = out.match(urlRe);
  if (!matches || matches.length <= 1) {
    // Still normalize a trailing markdown-y source line if present once
    out = out.replace(
      /\n*Source:\s*IRCC CRS criteria\s*[–—\-:]+\s*/i,
      `\n\nSource: IRCC CRS criteria — `
    );
    return out.trim();
  }

  out = out.replace(urlRe, "").trim();
  out = out
    .replace(/\n*Source:\s*IRCC CRS criteria\s*[–—\-:]+\s*/gi, "\n")
    .replace(/\(https?:\/\/\s*\)/g, "")
    .replace(/\[\s*\]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return `${out}\n\nSource: IRCC CRS criteria — ${url}`;
}
