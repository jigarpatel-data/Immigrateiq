"use server";

import { FieldValue } from "firebase-admin/firestore";
import { AuthError, requirePremium } from "@/lib/auth-server";
import { getAdminFirestore } from "@/lib/firebase-admin";
import {
  calculateOntarioWorkforcePriority,
  type OntarioWorkforcePriorityOutput,
} from "@/lib/ontario-workforce-priority";
import { runOwpsInterviewAgent, runOwpsPostScoreAgent } from "@/ai/flows/owps-interview-agent";
import {
  applyChoiceSelection,
  getCurrentQuestionId,
  getInterviewChoiceOptions,
  getInterviewProgress,
  isOwpsInterviewComplete,
  mergeAnswerUpdate,
  normalizeOwpsCollected,
  owpsInputToCollected,
  QUESTION_CATALOG,
  toOwpsInput,
  type InterviewChoiceOption,
  type OwpsInterviewCollected,
  type OwpsInterviewQuestionId,
  LANGUAGE_TEST_TYPE_OPTIONS,
} from "@/lib/owps-interview-schema";

export type InterviewChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export type OwpsInterviewSession = {
  messages: InterviewChatMessage[];
  collectedAnswers: OwpsInterviewCollected;
  currentQuestionId: OwpsInterviewQuestionId | null;
  status: "in_progress" | "completed";
  result?: OntarioWorkforcePriorityOutput | null;
  updatedAt?: unknown;
};

function sessionRef(uid: string) {
  return getAdminFirestore()
    .collection("customers")
    .doc(uid)
    .collection("scoreInterviews")
    .doc("owps");
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out = { ...obj };
  for (const key of Object.keys(out)) {
    if (out[key] === undefined) delete out[key];
  }
  return out;
}

async function reconcileCompletedSession(
  uid: string,
  session: OwpsInterviewSession
): Promise<OwpsInterviewSession> {
  if (session.status !== "completed") return session;
  const input = toOwpsInput(session.collectedAnswers);
  if (!input) return session;
  const freshResult = calculateOntarioWorkforcePriority(input);
  const stale =
    !session.result ||
    session.result.maxScore !== freshResult.maxScore ||
    session.result.totalScore !== freshResult.totalScore ||
    JSON.stringify(session.result.breakdown) !== JSON.stringify(freshResult.breakdown);
  if (!stale) return session;

  const updatedMessages = session.messages.map((msg) =>
    msg.role === "assistant"
      ? {
          ...msg,
          content: msg.content.replace(
            /Your estimated Ontario Workforce Priority EOI score is \*\*\d+\*\* \/ \d+\./,
            `Your estimated Ontario Workforce Priority EOI score is **${freshResult.totalScore}** / ${freshResult.maxScore}.`
          ),
        }
      : msg
  );

  const updated: OwpsInterviewSession = {
    ...session,
    messages: updatedMessages,
    result: freshResult,
  };
  await saveSession(uid, updated);
  return updated;
}

async function loadSession(uid: string): Promise<OwpsInterviewSession> {
  const snap = await sessionRef(uid).get();
  if (!snap.exists) {
    return {
      messages: [],
      collectedAnswers: {},
      currentQuestionId: "applicant_type",
      status: "in_progress",
      result: null,
    };
  }
  const data = snap.data() as OwpsInterviewSession;
  const collectedAnswers = normalizeOwpsCollected(data.collectedAnswers ?? {});
  const loaded: OwpsInterviewSession = {
    messages: Array.isArray(data.messages) ? data.messages : [],
    collectedAnswers,
    currentQuestionId: data.currentQuestionId ?? getCurrentQuestionId(collectedAnswers),
    status: data.status === "completed" ? "completed" : "in_progress",
    result: data.result ?? null,
  };
  return reconcileCompletedSession(uid, loaded);
}

async function saveSession(uid: string, session: OwpsInterviewSession): Promise<void> {
  await sessionRef(uid).set(
    {
      ...session,
      collectedAnswers: stripUndefined(session.collectedAnswers as Record<string, unknown>),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
}

async function replaceInterviewSession(
  uid: string,
  session: OwpsInterviewSession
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

async function saveOwpsAiScoreAdmin(
  uid: string,
  input: NonNullable<ReturnType<typeof toOwpsInput>>,
  result: OntarioWorkforcePriorityOutput
) {
  await getAdminFirestore()
    .collection("customers")
    .doc(uid)
    .collection("owpsScore")
    .doc("ai")
    .set(
      {
        input,
        result,
        updatedAt: FieldValue.serverTimestamp(),
        source: "owps_ai_interview",
      },
      { merge: true }
    );
}

function openingMessage(questionId: OwpsInterviewQuestionId): string {
  const q = QUESTION_CATALOG[questionId];
  return `I'll help you estimate your Ontario Workforce Priority Stream EOI score. Choose an answer below, or type if you need clarification.\n\n${q.prompt}`;
}

function nextQuestionPrompt(
  questionId: OwpsInterviewQuestionId,
  collected?: OwpsInterviewCollected
): string {
  const base = QUESTION_CATALOG[questionId].prompt;
  if (
    collected?.languageTestType &&
    (questionId === "lang_raw_reading" ||
      questionId === "lang_raw_writing" ||
      questionId === "lang_raw_listening" ||
      questionId === "lang_raw_speaking")
  ) {
    const testLabel =
      LANGUAGE_TEST_TYPE_OPTIONS.find((t) => t.value === collected.languageTestType)
        ?.label ?? collected.languageTestType;
    return `${base} (${testLabel})`;
  }
  return base;
}

function stripOptionListsFromMessage(text: string): string {
  return text
    .replace(/\n*Options include:[\s\S]*$/i, "")
    .replace(/\n*Allowed options:[\s\S]*$/i, "")
    .replace(/\n*Here are the options:[\s\S]*$/i, "")
    .trim();
}

export type OwpsInterviewTurnResult = {
  success: boolean;
  error?: string;
  messages: InterviewChatMessage[];
  collectedAnswers: OwpsInterviewCollected;
  currentQuestionId: OwpsInterviewQuestionId | null;
  status: "in_progress" | "completed";
  progress: { answered: number; total: number; currentLabel: string };
  choiceOptions: InterviewChoiceOption[];
  result?: OntarioWorkforcePriorityOutput | null;
};

function toTurnResult(
  session: OwpsInterviewSession,
  extras?: Partial<OwpsInterviewTurnResult>
): OwpsInterviewTurnResult {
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
    choiceOptions: getInterviewChoiceOptions(qid, session.collectedAnswers),
    result: session.result,
    ...extras,
  };
}

function emptyFail(error: string): OwpsInterviewTurnResult {
  return {
    success: false,
    error,
    messages: [],
    collectedAnswers: {},
    currentQuestionId: null,
    status: "in_progress",
    progress: { answered: 0, total: 0, currentLabel: "" },
    choiceOptions: [],
  };
}

async function finalizeTurn(
  uid: string,
  session: OwpsInterviewSession,
  collected: OwpsInterviewCollected,
  messages: InterviewChatMessage[],
  previousQuestionId: OwpsInterviewQuestionId
): Promise<OwpsInterviewTurnResult> {
  let nextId = getCurrentQuestionId(collected);
  let status: "in_progress" | "completed" = "in_progress";
  let result: OntarioWorkforcePriorityOutput | null = null;
  const msgs = [...messages];

  if (isOwpsInterviewComplete(collected)) {
    const input = toOwpsInput(collected);
    if (input) {
      result = calculateOntarioWorkforcePriority(input);
      status = "completed";
      nextId = null;
      msgs.push({
        role: "assistant",
        content: `Your estimated Ontario Workforce Priority EOI score is **${result.totalScore}** / ${result.maxScore}. See the full factor breakdown below. This estimate is not on your Dashboard until you click Save to Dashboard. Restarting later will not remove a previously saved Dashboard score.`,
      });
    }
  } else if (nextId && nextId !== previousQuestionId) {
    const prompt = nextQuestionPrompt(nextId, collected);
    const last = msgs[msgs.length - 1];
    if (!(last?.role === "assistant" && last.content.trim() === prompt)) {
      msgs.push({ role: "assistant", content: prompt });
    }
  }

  const nextSession: OwpsInterviewSession = {
    messages: msgs.slice(-50),
    collectedAnswers: collected,
    currentQuestionId: nextId,
    status,
    result,
  };
  await saveSession(uid, nextSession);
  return toTurnResult(nextSession);
}

export async function getOwpsInterviewSession(): Promise<OwpsInterviewTurnResult> {
  try {
    const user = await requirePremium();
    let session = await loadSession(user.uid);

    if (session.messages.length === 0 && session.status !== "completed") {
      const qid = (getCurrentQuestionId(session.collectedAnswers) ??
        "applicant_type") as OwpsInterviewQuestionId;
      session = {
        ...session,
        currentQuestionId: qid,
        messages: [{ role: "assistant", content: openingMessage(qid) }],
      };
      await saveSession(user.uid, session);
    }

    return toTurnResult(session);
  } catch (e) {
    if (e instanceof AuthError) return emptyFail(e.message);
    throw e;
  }
}

export async function selectOwpsInterviewOption(
  questionId: OwpsInterviewQuestionId,
  optionValue: string,
  optionLabel: string
): Promise<OwpsInterviewTurnResult> {
  try {
    const user = await requirePremium();
    const session = await loadSession(user.uid);

    if (session.status === "completed") {
      return toTurnResult(session);
    }

    const currentId =
      (session.currentQuestionId as OwpsInterviewQuestionId | null) ??
      getCurrentQuestionId(session.collectedAnswers) ??
      "applicant_type";

    if (questionId !== currentId) {
      return toTurnResult(session, {
        success: false,
        error: "That option is for a previous question. Please use the choices below.",
      });
    }

    const patch = applyChoiceSelection(
      questionId,
      optionValue,
      session.collectedAnswers
    );
    if (!patch) {
      return toTurnResult(session, { success: false, error: "Invalid option." });
    }

    const collected = mergeAnswerUpdate(session.collectedAnswers, patch);
    const messages: InterviewChatMessage[] = [
      ...session.messages,
      { role: "user", content: optionLabel },
    ];

    return finalizeTurn(user.uid, session, collected, messages, currentId);
  } catch (e) {
    if (e instanceof AuthError) return emptyFail(e.message);
    console.error("[selectOwpsInterviewOption]", e);
    return emptyFail("Something went wrong. Please try again.");
  }
}

/**
 * Apply a NOC lookup selection: fills TEER + broad category and advances the interview.
 * Allowed when the current question is noc_teer or noc_category.
 */
export async function applyOwpsNocLookup(input: {
  nocCode: string;
  jobTitle: string;
  nocTeer: string;
  nocCategory: string;
  nocTeerLabel: string;
  nocCategoryLabel: string;
}): Promise<OwpsInterviewTurnResult> {
  try {
    const user = await requirePremium();
    const session = await loadSession(user.uid);

    if (session.status === "completed") {
      return toTurnResult(session);
    }

    const currentId =
      (session.currentQuestionId as OwpsInterviewQuestionId | null) ??
      getCurrentQuestionId(session.collectedAnswers) ??
      "applicant_type";

    if (currentId !== "noc_teer" && currentId !== "noc_category") {
      return toTurnResult(session, {
        success: false,
        error: "NOC lookup is only available on the TEER or occupational category questions.",
      });
    }

    const teerPatch = applyChoiceSelection("noc_teer", input.nocTeer);
    const catPatch = applyChoiceSelection("noc_category", input.nocCategory);
    if (!teerPatch || !catPatch) {
      return toTurnResult(session, { success: false, error: "Invalid NOC mapping." });
    }

    const collected = mergeAnswerUpdate(
      mergeAnswerUpdate(session.collectedAnswers, teerPatch),
      catPatch
    );

    const label = `Selected NOC ${input.nocCode} — ${input.jobTitle} (${input.nocTeerLabel}; ${input.nocCategoryLabel})`;
    const messages: InterviewChatMessage[] = [
      ...session.messages,
      { role: "user", content: label },
    ];

    return finalizeTurn(user.uid, session, collected, messages, currentId);
  } catch (e) {
    if (e instanceof AuthError) return emptyFail(e.message);
    console.error("[applyOwpsNocLookup]", e);
    return emptyFail("Something went wrong. Please try again.");
  }
}

export async function sendOwpsInterviewMessage(
  message: string
): Promise<OwpsInterviewTurnResult> {
  try {
    const user = await requirePremium();
    const trimmed = message.trim();
    if (!trimmed) {
      return {
        ...(await getOwpsInterviewSession()),
        success: false,
        error: "Please enter a message.",
      };
    }

    const session = await loadSession(user.uid);

    if (session.status === "completed" && session.result) {
      const history = session.messages.slice(-20);
      const agentOut = await runOwpsPostScoreAgent({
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
      const nextSession: OwpsInterviewSession = {
        ...session,
        messages,
      };
      await saveSession(user.uid, nextSession);
      return toTurnResult(nextSession);
    }

    const currentId =
      (session.currentQuestionId as OwpsInterviewQuestionId | null) ??
      getCurrentQuestionId(session.collectedAnswers) ??
      "applicant_type";

    const history = session.messages.slice(-20);
    const agentOut = await runOwpsInterviewAgent({
      message: trimmed,
      chatHistory: history,
      collectedAnswers: session.collectedAnswers,
      currentQuestionId: currentId,
    });

    const collected = mergeAnswerUpdate(
      session.collectedAnswers,
      agentOut.answerUpdate as Partial<OwpsInterviewCollected> | undefined
    );

    const assistantText = stripOptionListsFromMessage(agentOut.assistantMessage);

    const messages: InterviewChatMessage[] = [
      ...session.messages,
      { role: "user", content: trimmed },
      { role: "assistant", content: assistantText },
    ];

    return finalizeTurn(user.uid, session, collected, messages, currentId);
  } catch (e) {
    if (e instanceof AuthError) return emptyFail(e.message);
    console.error("[sendOwpsInterviewMessage]", e);
    return emptyFail("Something went wrong. Please try again.");
  }
}

export async function resetOwpsInterviewSession(): Promise<OwpsInterviewTurnResult> {
  try {
    const user = await requirePremium();
    const session: OwpsInterviewSession = {
      messages: [],
      collectedAnswers: {},
      currentQuestionId: "applicant_type",
      status: "in_progress",
      result: null,
    };
    await replaceInterviewSession(user.uid, session);
    return getOwpsInterviewSession();
  } catch (e) {
    if (e instanceof AuthError) return emptyFail(e.message);
    throw e;
  }
}

export async function saveOwpsAiInterviewToDashboard(): Promise<{
  success: boolean;
  error?: string;
  totalScore?: number;
}> {
  try {
    const user = await requirePremium();
    const session = await loadSession(user.uid);
    if (session.status !== "completed") {
      return { success: false, error: "Finish the interview before saving." };
    }
    const input = toOwpsInput(session.collectedAnswers);
    if (!input) {
      return { success: false, error: "Interview answers are incomplete." };
    }
    const result = calculateOntarioWorkforcePriority(input);
    await saveOwpsAiScoreAdmin(user.uid, input, result);
    return { success: true, totalScore: result.totalScore };
  } catch (e) {
    if (e instanceof AuthError) return { success: false, error: e.message };
    console.error("[saveOwpsAiInterviewToDashboard]", e);
    return { success: false, error: "Could not save to Dashboard. Please try again." };
  }
}

/** Pre-calculation or post-score OWPS Q&A for classic form (and reusable). Premium only. */
export async function sendOwpsScoreAssistantMessage(input: {
  message: string;
  chatHistory?: InterviewChatMessage[];
  owpsInput: NonNullable<ReturnType<typeof toOwpsInput>>;
  result?: OntarioWorkforcePriorityOutput | null;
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

    const collected = owpsInputToCollected(input.owpsInput);
    const out = await runOwpsPostScoreAgent({
      message: trimmed,
      chatHistory: (input.chatHistory ?? []).slice(-12),
      collectedAnswers: collected,
      result:
        input.result && typeof input.result.totalScore === "number"
          ? input.result
          : null,
      source: input.source ?? "classic_form",
    });

    return {
      success: true,
      assistantMessage: stripOptionListsFromMessage(out.assistantMessage),
    };
  } catch (e) {
    if (e instanceof AuthError) return { success: false, error: e.message };
    console.error("[sendOwpsScoreAssistantMessage]", e);
    return { success: false, error: "Something went wrong. Please try again." };
  }
}
