"use server";

import { FieldValue } from "firebase-admin/firestore";
import { AuthError, requirePremium } from "@/lib/auth-server";
import { getAdminFirestore } from "@/lib/firebase-admin";
import { calculateCrs, type CrsInput, type CrsOutput } from "@/lib/crs";
import { runCrsInterviewAgent, runCrsPostScoreAgent } from "@/ai/flows/crs-interview-agent";
import { runMasterRouter } from "@/ai/flows/score-calculator-master-router";
import { agentLaunchInfo, type ScoreAgentId } from "@/lib/score-agent-launch";
import {
  applyChoiceSelection,
  applyHighWageTierSelection,
  getCurrentQuestionId,
  getInterviewChoiceOptions,
  getInterviewProgress,
  getQuestionPrompt,
  HIGH_WAGE_PRIMARY_OPTION,
  HIGH_WAGE_SAME_OPTION,
  isCrsInterviewComplete,
  isHighWageQuestion,
  isHighWageTier,
  isStalePreNov2026Session,
  mergeAnswerUpdate,
  normalizeCrsCollected,
  toCrsInput,
  type CrsInterviewCollected,
  type CrsInterviewQuestionId,
  type InterviewChoiceOption,
} from "@/lib/crs-interview-schema";
import { crsInputToCollectedAnswers } from "@/lib/crs-cic-knowledge";
import type { HighWageTier } from "@/lib/crs";
import {
  getHighWagePointsForTier,
  getHighWageTierForNoc,
  getHighWageTierLabel,
  normalizeNocCode,
} from "@/lib/ircc-high-wage-nocs";

export type InterviewChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type CrsInterviewSession = {
  messages: InterviewChatMessage[];
  collectedAnswers: CrsInterviewCollected;
  currentQuestionId: CrsInterviewQuestionId | null;
  status: "in_progress" | "completed";
  result?: CrsOutput | null;
  updatedAt?: unknown;
};

function sessionRef(uid: string) {
  return getAdminFirestore().collection("customers").doc(uid).collection("scoreInterviews").doc("crs");
}

type PrimaryOccupationCtx = {
  nocCode: string;
  jobTitle: string;
  highWageTier: HighWageTier;
};

/** Dashboard primary occupation (customers/{uid}/dashboardPreferences/primaryOccupation). */
async function loadPrimaryOccupation(uid: string): Promise<PrimaryOccupationCtx | null> {
  try {
    const snap = await getAdminFirestore()
      .collection("customers")
      .doc(uid)
      .collection("dashboardPreferences")
      .doc("primaryOccupation")
      .get();
    if (!snap.exists) return null;
    const d = snap.data() as { nocCode?: unknown; jobTitle?: unknown };
    const nocCode = typeof d.nocCode === "string" ? d.nocCode.trim() : "";
    if (!nocCode) return null;
    return {
      nocCode,
      jobTitle: typeof d.jobTitle === "string" ? d.jobTitle.trim() : "",
      highWageTier: getHighWageTierForNoc(nocCode),
    };
  } catch (err) {
    console.warn("[crs-interview] could not load primary occupation:", err);
    return null;
  }
}

function tierPointsLabel(
  questionId: "canadian_work_high_wage" | "job_offer_high_wage",
  tier: HighWageTier
): string {
  const pts = getHighWagePointsForTier(tier);
  return questionId === "canadian_work_high_wage"
    ? `+${pts.workExtra} pts`
    : `${pts.jobOffer} pts`;
}

/** Tier already chosen on the other high-wage question (one occupation per calculation). */
function syncedTierFor(
  questionId: "canadian_work_high_wage" | "job_offer_high_wage",
  c: CrsInterviewCollected
): HighWageTier | null {
  if (questionId === "job_offer_high_wage") {
    return c.canadianWorkHighWageConfirmed && c.canadian_work_high_wage_tier
      ? c.canadian_work_high_wage_tier
      : null;
  }
  return c.jobOfferHighWageConfirmed && c.job_offer_high_wage_tier
    ? c.job_offer_high_wage_tier
    : null;
}

function buildChoiceOptions(
  qid: CrsInterviewQuestionId | null,
  c: CrsInterviewCollected,
  primary: PrimaryOccupationCtx | null
): InterviewChoiceOption[] {
  const base = getInterviewChoiceOptions(qid, c);
  if (!isHighWageQuestion(qid)) return base;

  const synced = syncedTierFor(qid, c);
  if (synced) {
    const nocPart = c.selectedHighWageNocCode
      ? `NOC ${c.selectedHighWageNocCode}${
          c.selectedHighWageJobTitle ? ` (${c.selectedHighWageJobTitle})` : ""
        } — `
      : "";
    return [
      {
        value: HIGH_WAGE_SAME_OPTION,
        label: `Same occupation as my earlier answer — ${nocPart}${getHighWageTierLabel(synced)} (${tierPointsLabel(qid, synced)})`,
      },
      ...base,
    ];
  }
  if (primary) {
    return [
      {
        value: HIGH_WAGE_PRIMARY_OPTION,
        label: `Use my primary occupation: NOC ${primary.nocCode}${
          primary.jobTitle ? ` — ${primary.jobTitle}` : ""
        } (${getHighWageTierLabel(primary.highWageTier)}, ${tierPointsLabel(qid, primary.highWageTier)})`,
      },
      ...base,
    ];
  }
  return base;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out = { ...obj };
  for (const key of Object.keys(out)) {
    if (out[key] === undefined) delete out[key];
  }
  return out;
}

async function loadSession(uid: string): Promise<CrsInterviewSession> {
  const snap = await sessionRef(uid).get();
  if (!snap.exists) {
    return {
      messages: [],
      collectedAnswers: {},
      currentQuestionId: "marital",
      status: "in_progress",
      result: null,
    };
  }
  const data = snap.data() as CrsInterviewSession;
  const collectedAnswers = normalizeCrsCollected(data.collectedAnswers ?? {});
  return {
    messages: Array.isArray(data.messages) ? data.messages : [],
    collectedAnswers,
    currentQuestionId: data.currentQuestionId ?? getCurrentQuestionId(collectedAnswers),
    status: data.status === "completed" ? "completed" : "in_progress",
    result: data.result ?? null,
  };
}

async function saveSession(uid: string, session: CrsInterviewSession): Promise<void> {
  await sessionRef(uid).set(
    {
      ...session,
      collectedAnswers: stripUndefined(session.collectedAnswers as Record<string, unknown>),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
}

/** Full replace of the interview session only — never touches crsScore/* (Dashboard). */
async function replaceInterviewSession(
  uid: string,
  session: CrsInterviewSession
): Promise<void> {
  await sessionRef(uid).set({
    messages: session.messages,
    collectedAnswers: stripUndefined(session.collectedAnswers as Record<string, unknown>),
    currentQuestionId: session.currentQuestionId,
    status: session.status,
    result: session.result ?? null,
    updatedAt: FieldValue.serverTimestamp(),
  });
}

async function saveCrsAiScoreAdmin(uid: string, input: ReturnType<typeof toCrsInput>, result: CrsOutput) {
  if (!input) return;
  await getAdminFirestore()
    .collection("customers")
    .doc(uid)
    .collection("crsScore")
    .doc("ai")
    .set(
      {
        input,
        result,
        updatedAt: FieldValue.serverTimestamp(),
        source: "crs_ai_interview",
      },
      { merge: true }
    );
}

function openingMessage(questionId: CrsInterviewQuestionId): string {
  return `I'll help you calculate your Express Entry CRS score using the same questions as our classic calculator. Choose an answer below, or type if you need clarification.\n\n${getQuestionPrompt(questionId)}`;
}

function nextQuestionPrompt(
  questionId: CrsInterviewQuestionId,
  collected?: CrsInterviewCollected
): string {
  return getQuestionPrompt(questionId, collected);
}

/** Strip option lists from model text — choices are shown as UI buttons. */
function stripOptionListsFromMessage(text: string): string {
  return text
    .replace(/\n*Options include:[\s\S]*$/i, "")
    .replace(/\n*Allowed options:[\s\S]*$/i, "")
    .replace(/\n*Here are the options:[\s\S]*$/i, "")
    .trim();
}

function normalizeAfterMerge(collected: CrsInterviewCollected): CrsInterviewCollected {
  const norm = normalizeCrsCollected(collected);
  if (norm.firstLangTestRecent === "no") {
    return {
      ...norm,
      first_lang_reading_clb: 0,
      first_lang_writing_clb: 0,
      first_lang_speaking_clb: 0,
      first_lang_listening_clb: 0,
      secondLangTestType: "not_applicable",
      secondLangApplicable: false,
    };
  }
  return norm;
}

function toTurnResult(
  session: CrsInterviewSession,
  extras?: Partial<CrsInterviewTurnResult>,
  primary: PrimaryOccupationCtx | null = null
): CrsInterviewTurnResult {
  const progress = getInterviewProgress(session.collectedAnswers);
  const qid =
    session.status === "completed"
      ? null
      : session.currentQuestionId ?? getCurrentQuestionId(session.collectedAnswers);
  return {
    success: true,
    messages: session.messages,
    collectedAnswers: session.collectedAnswers,
    currentQuestionId: qid,
    status: session.status,
    progress: {
      answered: progress.answered,
      total: progress.total,
      currentLabel: progress.currentLabel,
    },
    choiceOptions: buildChoiceOptions(qid, session.collectedAnswers, primary),
    result: session.result,
    isStalePreNov2026: isStalePreNov2026Session(
      session.collectedAnswers,
      session.result,
      session.status
    ),
    ...extras,
  };
}

/** Loads the primary occupation only when the current question needs it. */
async function buildTurnResult(
  uid: string,
  session: CrsInterviewSession,
  extras?: Partial<CrsInterviewTurnResult>
): Promise<CrsInterviewTurnResult> {
  const qid =
    session.status === "completed"
      ? null
      : session.currentQuestionId ?? getCurrentQuestionId(session.collectedAnswers);
  const primary = isHighWageQuestion(qid) ? await loadPrimaryOccupation(uid) : null;
  return toTurnResult(session, extras, primary);
}

function emptyFail(error: string): CrsInterviewTurnResult {
  return {
    success: false,
    error,
    messages: [],
    collectedAnswers: {},
    currentQuestionId: null,
    status: "in_progress",
    progress: { answered: 0, total: 0, currentLabel: "" },
    choiceOptions: [],
    isStalePreNov2026: false,
  };
}

export type CrsInterviewTurnResult = {
  success: boolean;
  error?: string;
  messages: InterviewChatMessage[];
  collectedAnswers: CrsInterviewCollected;
  currentQuestionId: CrsInterviewQuestionId | null;
  status: "in_progress" | "completed";
  progress: { answered: number; total: number; currentLabel: string };
  /** Clickable options for the current question (empty when complete / no choices). */
  choiceOptions: InterviewChoiceOption[];
  result?: CrsOutput | null;
  isStalePreNov2026: boolean;
};

async function finalizeTurn(
  uid: string,
  session: CrsInterviewSession,
  collected: CrsInterviewCollected,
  messages: InterviewChatMessage[],
  previousQuestionId: CrsInterviewQuestionId
): Promise<CrsInterviewTurnResult> {
  collected = normalizeAfterMerge(collected);
  let nextId = getCurrentQuestionId(collected);
  let status: "in_progress" | "completed" = "in_progress";
  let result: CrsOutput | null = null;
  const msgs = [...messages];

  if (isCrsInterviewComplete(collected)) {
    const input = toCrsInput(collected);
    if (input) {
      result = calculateCrs(input);
      status = "completed";
      nextId = null;
      msgs.push({
        role: "assistant",
        content: `Your estimated CRS score is **${result.total_crs}**. See the full component breakdown below. This estimate is not on your Dashboard until you click Save to Dashboard. Restarting later will not remove a previously saved Dashboard score.`,
      });
    }
  } else if (nextId && nextId !== previousQuestionId) {
    // Separate bubble for the next question (do not merge into the ack).
    const prompt = nextQuestionPrompt(nextId, collected);
    const last = msgs[msgs.length - 1];
    if (!(last?.role === "assistant" && last.content.trim() === prompt)) {
      msgs.push({ role: "assistant", content: prompt });
    }
  }

  const nextSession: CrsInterviewSession = {
    messages: msgs.slice(-50),
    collectedAnswers: collected,
    currentQuestionId: nextId,
    status,
    result,
  };
  await saveSession(uid, nextSession);
  return buildTurnResult(uid, nextSession);
}

export async function getCrsInterviewSession(): Promise<CrsInterviewTurnResult> {
  try {
    const user = await requirePremium();
    let session = await loadSession(user.uid);

    if (session.messages.length === 0 && session.status !== "completed") {
      const qid = (getCurrentQuestionId(session.collectedAnswers) ?? "marital") as CrsInterviewQuestionId;
      session = {
        ...session,
        currentQuestionId: qid,
        messages: [{ role: "assistant", content: openingMessage(qid) }],
      };
      await saveSession(user.uid, session);
    }

    return buildTurnResult(user.uid, session);
  } catch (e) {
    if (e instanceof AuthError) return emptyFail(e.message);
    throw e;
  }
}

/** Deterministic answer from a clicked choice (no LLM). */
export async function selectCrsInterviewOption(
  questionId: CrsInterviewQuestionId,
  optionValue: string,
  optionLabel: string
): Promise<CrsInterviewTurnResult> {
  try {
    const user = await requirePremium();
    let session = await loadSession(user.uid);

    if (session.status === "completed") {
      return buildTurnResult(user.uid, session);
    }

    const currentId =
      (session.currentQuestionId as CrsInterviewQuestionId | null) ??
      getCurrentQuestionId(session.collectedAnswers) ??
      "marital";

    if (questionId !== currentId) {
      return buildTurnResult(user.uid, session, {
        success: false,
        error: "That option is for a previous question. Please use the choices below.",
      });
    }

    let patch: Partial<CrsInterviewCollected> | null = null;
    if (
      isHighWageQuestion(questionId) &&
      (optionValue === HIGH_WAGE_PRIMARY_OPTION || optionValue === HIGH_WAGE_SAME_OPTION)
    ) {
      if (optionValue === HIGH_WAGE_SAME_OPTION) {
        const tier = syncedTierFor(questionId, session.collectedAnswers);
        patch = tier ? applyHighWageTierSelection(questionId, tier) : null;
      } else {
        const primary = await loadPrimaryOccupation(user.uid);
        patch = primary
          ? applyHighWageTierSelection(questionId, primary.highWageTier, {
              nocCode: primary.nocCode,
              jobTitle: primary.jobTitle,
            })
          : null;
      }
    } else if (isHighWageQuestion(questionId)) {
      patch = applyHighWageTierSelection(questionId, optionValue, null);
    } else {
      patch = applyChoiceSelection(questionId, optionValue, session.collectedAnswers);
    }
    if (!patch) {
      return buildTurnResult(user.uid, session, { success: false, error: "Invalid option." });
    }

    const collected = mergeAnswerUpdate(session.collectedAnswers, patch);
    const messages: InterviewChatMessage[] = [
      ...session.messages,
      { role: "user", content: optionLabel },
    ];

    return finalizeTurn(user.uid, session, collected, messages, currentId);
  } catch (e) {
    if (e instanceof AuthError) return emptyFail(e.message);
    console.error("[selectCrsInterviewOption]", e);
    return emptyFail("Something went wrong. Please try again.");
  }
}

/**
 * Apply an occupation selected from the interactive NOC picker on a high-wage question.
 * Looks up the IRCC high-wage tier strictly server-side from the normalized 5-digit NOC.
 */
export async function applyCrsHighWageNocLookup(input: {
  nocCode: string;
  jobTitle: string;
}): Promise<CrsInterviewTurnResult> {
  try {
    const user = await requirePremium();
    const session = await loadSession(user.uid);

    if (session.status === "completed") {
      return buildTurnResult(user.uid, session);
    }

    const currentId =
      (session.currentQuestionId as CrsInterviewQuestionId | null) ??
      getCurrentQuestionId(session.collectedAnswers) ??
      "marital";

    if (!isHighWageQuestion(currentId)) {
      return buildTurnResult(user.uid, session, {
        success: false,
        error: "NOC lookup is only available on the high-wage occupation questions.",
      });
    }

    const noc = normalizeNocCode(input.nocCode);
    if (!noc) {
      return buildTurnResult(user.uid, session, {
        success: false,
        error: "Invalid NOC code.",
      });
    }

    const jobTitle = input.jobTitle.trim();
    const tier = getHighWageTierForNoc(noc);
    const patch = applyHighWageTierSelection(currentId, tier, {
      nocCode: noc,
      jobTitle,
    });
    if (!patch) {
      return buildTurnResult(user.uid, session, {
        success: false,
        error: "Could not apply high-wage tier.",
      });
    }

    const reply =
      tier === "none"
        ? `NOC ${noc} is not on IRCC's high-wage occupation list, so it adds 0 high-wage points.`
        : `NOC ${noc} is on IRCC's high-wage list at ${getHighWageTierLabel(tier)} (${tierPointsLabel(currentId, tier)}).`;

    const userLabel = jobTitle
      ? `Selected NOC ${noc} — ${jobTitle}`
      : `Selected NOC ${noc}`;

    const messages: InterviewChatMessage[] = [
      ...session.messages,
      { role: "user", content: userLabel },
      {
        role: "assistant",
        content: `${reply} I'll use this occupation for both your Canadian work experience and job offer.`,
      },
    ];

    return finalizeTurn(
      user.uid,
      session,
      mergeAnswerUpdate(session.collectedAnswers, patch),
      messages,
      currentId
    );
  } catch (e) {
    if (e instanceof AuthError) return emptyFail(e.message);
    console.error("[applyCrsHighWageNocLookup]", e);
    return emptyFail("Something went wrong. Please try again.");
  }
}

export async function sendCrsInterviewMessage(message: string): Promise<CrsInterviewTurnResult> {
  try {
    const user = await requirePremium();
    const trimmed = message.trim();
    if (!trimmed) {
      return {
        ...(await getCrsInterviewSession()),
        success: false,
        error: "Please enter a message.",
      };
    }

    let session = await loadSession(user.uid);

    // After score is calculated, keep chat open for explaining the result.
    if (session.status === "completed" && session.result) {
      const history = session.messages.slice(-20);
      const agentOut = await runCrsPostScoreAgent({
        message: trimmed,
        chatHistory: history,
        collectedAnswers: session.collectedAnswers,
        result: session.result,
        source: "ai_interview",
      });
      const assistantText = stripOptionListsFromMessage(agentOut.assistantMessage);
      const nextMessages: InterviewChatMessage[] = [
        ...session.messages,
        { role: "user", content: trimmed },
        { role: "assistant", content: assistantText },
      ];
      const messages = nextMessages.slice(-50);
      const nextSession: CrsInterviewSession = {
        ...session,
        messages,
      };
      await saveSession(user.uid, nextSession);
      return buildTurnResult(user.uid, nextSession);
    }

    const currentId =
      (session.currentQuestionId as CrsInterviewQuestionId | null) ??
      getCurrentQuestionId(session.collectedAnswers) ??
      "marital";

    // High-wage questions: a typed 5-digit NOC is looked up from IRCC's official list (no AI guessing).
    if (isHighWageQuestion(currentId)) {
      const nocMatch = trimmed.match(/\b(\d{5})\b/);
      if (nocMatch) {
        const noc = nocMatch[1];
        const tier = getHighWageTierForNoc(noc);
        const patch = applyHighWageTierSelection(currentId, tier, {
          nocCode: noc,
          jobTitle: "",
        });
        if (patch) {
          const reply =
            tier === "none"
              ? `NOC ${noc} is not on IRCC's high-wage occupation list, so it adds 0 high-wage points.`
              : `NOC ${noc} is on IRCC's high-wage list at ${getHighWageTierLabel(tier)} (${tierPointsLabel(currentId, tier)}).`;
          const messages: InterviewChatMessage[] = [
            ...session.messages,
            { role: "user", content: trimmed },
            {
              role: "assistant",
              content: `${reply} I'll use this occupation for both your Canadian work experience and job offer.`,
            },
          ];
          return finalizeTurn(
            user.uid,
            session,
            mergeAnswerUpdate(session.collectedAnswers, patch),
            messages,
            currentId
          );
        }
      }
    }

    const history = session.messages.slice(-20);
    const agentOut = await runCrsInterviewAgent({
      message: trimmed,
      chatHistory: history,
      collectedAnswers: session.collectedAnswers,
      currentQuestionId: currentId,
    });

    let collected = normalizeCrsCollected(
      mergeAnswerUpdate(
        session.collectedAnswers,
        agentOut.answerUpdate as Partial<CrsInterviewCollected> | undefined
      )
    );

    // If the model mapped a high-wage tier, apply it through the synced helper.
    if (isHighWageQuestion(currentId) && agentOut.answerUpdate) {
      const upd = agentOut.answerUpdate as Partial<CrsInterviewCollected>;
      const tier =
        currentId === "canadian_work_high_wage"
          ? upd.canadian_work_high_wage_tier
          : upd.job_offer_high_wage_tier;
      if (isHighWageTier(tier)) {
        const patch = applyHighWageTierSelection(currentId, tier, null);
        if (patch) collected = mergeAnswerUpdate(collected, patch);
      }
    }

    let assistantText = stripOptionListsFromMessage(agentOut.assistantMessage);
    // Question stays in the answer panel — don't re-append it into the help reply.

    const messages: InterviewChatMessage[] = [
      ...session.messages,
      { role: "user", content: trimmed },
      { role: "assistant", content: assistantText },
    ];

    return finalizeTurn(user.uid, session, collected, messages, currentId);
  } catch (e) {
    if (e instanceof AuthError) return emptyFail(e.message);
    console.error("[sendCrsInterviewMessage]", e);
    return emptyFail("Something went wrong. Please try again.");
  }
}

export async function resetCrsInterviewSession(): Promise<CrsInterviewTurnResult> {
  try {
    const user = await requirePremium();
    // Clear only the in-progress interview. Do NOT delete or update
    // customers/{uid}/crsScore/ai — that Dashboard KPI changes only via Save.
    const session: CrsInterviewSession = {
      messages: [],
      collectedAnswers: {},
      currentQuestionId: "marital",
      status: "in_progress",
      result: null,
    };
    await replaceInterviewSession(user.uid, session);
    return getCrsInterviewSession();
  } catch (e) {
    if (e instanceof AuthError) return emptyFail(e.message);
    throw e;
  }
}

/** Persist completed AI interview score to Dashboard KPI (crsScore/ai). Does not overwrite classic Current CRS. */
export async function saveCrsAiInterviewToDashboard(): Promise<{
  success: boolean;
  error?: string;
  totalCrs?: number;
}> {
  try {
    const user = await requirePremium();
    const session = await loadSession(user.uid);
    if (session.status !== "completed") {
      return { success: false, error: "Finish the interview before saving." };
    }
    const input = toCrsInput(session.collectedAnswers);
    if (!input) {
      return { success: false, error: "Interview answers are incomplete." };
    }
    const result = session.result ?? calculateCrs(input);
    // Only this action writes to Dashboard CRS Score (AI).
    await saveCrsAiScoreAdmin(user.uid, input, result);
    return { success: true, totalCrs: result.total_crs };
  } catch (e) {
    if (e instanceof AuthError) return { success: false, error: e.message };
    console.error("[saveCrsAiInterviewToDashboard]", e);
    return { success: false, error: "Could not save to Dashboard. Please try again." };
  }
}

export type MasterRouterTurnResult = {
  success: boolean;
  error?: string;
  assistantMessage?: string;
  recommendedAgent?: ScoreAgentId;
  reason?: string;
  readyToRoute?: boolean;
  launch?: ReturnType<typeof agentLaunchInfo>;
};

export async function sendMasterRouterMessage(
  message: string,
  chatHistory: InterviewChatMessage[] = []
): Promise<MasterRouterTurnResult> {
  try {
    await requirePremium();
    const trimmed = message.trim();
    if (!trimmed) return { success: false, error: "Please enter a message." };

    const out = await runMasterRouter({
      message: trimmed,
      chatHistory: chatHistory.slice(-12),
    });

    const agent = out.recommendedAgent as ScoreAgentId;
    return {
      success: true,
      assistantMessage: out.assistantMessage,
      recommendedAgent: agent,
      reason: out.reason,
      readyToRoute: out.readyToRoute,
      launch: out.readyToRoute && agent !== "unclear" ? agentLaunchInfo(agent) : undefined,
    };
  } catch (e) {
    if (e instanceof AuthError) {
      return { success: false, error: e.message };
    }
    console.error("[sendMasterRouterMessage]", e);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}

/** Post-score CRS Q&A for classic form (and reusable). Premium only. */
export async function sendCrsScoreAssistantMessage(input: {
  message: string;
  chatHistory?: InterviewChatMessage[];
  crsInput: CrsInput;
  result: CrsOutput;
  source?: "classic_form" | "ai_interview";
}): Promise<{
  success: boolean;
  error?: string;
  assistantMessage?: string;
}> {
  try {
    await requirePremium();
    const trimmed = input.message.trim();
    if (!trimmed) return { success: false, error: "Please enter a message." };
    if (!input.result || typeof input.result.total_crs !== "number") {
      return { success: false, error: "Calculate your CRS score first." };
    }

    const collected = crsInputToCollectedAnswers(input.crsInput);
    const out = await runCrsPostScoreAgent({
      message: trimmed,
      chatHistory: (input.chatHistory ?? []).slice(-12),
      collectedAnswers: collected,
      result: input.result,
      source: input.source ?? "classic_form",
    });

    return {
      success: true,
      assistantMessage: stripOptionListsFromMessage(out.assistantMessage),
    };
  } catch (e) {
    if (e instanceof AuthError) return { success: false, error: e.message };
    console.error("[sendCrsScoreAssistantMessage]", e);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}
