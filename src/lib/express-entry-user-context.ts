/**
 * Server-side loader for a user's saved CRS score and Primary Occupation.
 * Reads directly from Firestore via Firebase Admin using the verified session UID.
 */

import { getAdminFirestore } from "@/lib/firebase-admin";

export type SavedExpressEntryContext = {
  summaryText: string;
  hasCrs: boolean;
  crsScore?: number;
  crsSource?: "current" | "ai";
  hasOccupation: boolean;
  nocCode?: string;
  jobTitle?: string;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t.length > 0 ? t : null;
}

function formatLanguageBlock(value: unknown): string | null {
  const lang = asRecord(value);
  if (!lang) return null;
  const r = asNumber(lang.reading_clb);
  const w = asNumber(lang.writing_clb);
  const s = asNumber(lang.speaking_clb);
  const l = asNumber(lang.listening_clb);
  if (r === null && w === null && s === null && l === null) return null;
  return `R:${r ?? "?"} W:${w ?? "?"} S:${s ?? "?"} L:${l ?? "?"}`;
}

function formatFrenchBlock(value: unknown): string | null {
  const fr = asRecord(value);
  if (!fr) return null;
  const r = asNumber(fr.nclc_reading) ?? 0;
  const w = asNumber(fr.nclc_writing) ?? 0;
  const s = asNumber(fr.nclc_speaking) ?? 0;
  const l = asNumber(fr.nclc_listening) ?? 0;
  if (r === 0 && w === 0 && s === 0 && l === 0) return null;
  return `R:${r} W:${w} S:${s} L:${l}`;
}

export async function loadUserExpressEntryContext(
  uid: string
): Promise<SavedExpressEntryContext | null> {
  if (!uid) return null;

  try {
    const db = getAdminFirestore();
    const customerRef = db.collection("customers").doc(uid);

    const [currentCrsSnap, aiCrsSnap, occSnap] = await Promise.allSettled([
      customerRef.collection("crsScore").doc("current").get(),
      customerRef.collection("crsScore").doc("ai").get(),
      customerRef.collection("dashboardPreferences").doc("primaryOccupation").get(),
    ]);

    const currentCrsData =
      currentCrsSnap.status === "fulfilled" && currentCrsSnap.value.exists
        ? asRecord(currentCrsSnap.value.data())
        : null;
    const aiCrsData =
      aiCrsSnap.status === "fulfilled" && aiCrsSnap.value.exists
        ? asRecord(aiCrsSnap.value.data())
        : null;
    const occData =
      occSnap.status === "fulfilled" && occSnap.value.exists
        ? asRecord(occSnap.value.data())
        : null;

    const chosenCrsDoc = currentCrsData ?? aiCrsData;
    const crsSource: "current" | "ai" | undefined = currentCrsData
      ? "current"
      : aiCrsData
        ? "ai"
        : undefined;

    const lines: string[] = [];
    let hasCrs = false;
    let crsScore: number | undefined;

    if (chosenCrsDoc) {
      const result = asRecord(chosenCrsDoc.result);
      const input = asRecord(chosenCrsDoc.input);
      const totalCrs = asNumber(result?.total_crs);
      if (totalCrs !== null) {
        hasCrs = true;
        crsScore = totalCrs;
        lines.push(
          `Saved CRS Estimate (${crsSource === "ai" ? "AI interview" : "calculator"}): ${totalCrs} / 1,270`
        );

        const components = asRecord(result?.components);
        if (components) {
          lines.push(
            `CRS Breakdown: Core/Human Capital ${asNumber(components.core_human_capital) ?? "?"}, Spouse ${asNumber(components.spouse_factors) ?? 0}, Skill Transferability ${asNumber(components.skill_transferability) ?? "?"}, Additional Points ${asNumber(components.additional_points) ?? "?"}`
          );
        }
      }

      if (input) {
        const age = asNumber(input.age);
        const edu = asString(input.education_level);
        const hasSpouse = typeof input.has_spouse === "boolean" ? input.has_spouse : null;
        const firstLang = formatLanguageBlock(input.first_official_language);
        const firstLangType = asString(input.first_language_test_type);
        const french = formatFrenchBlock(input.french);
        const canYears = asNumber(input.canadian_work_experience_years);
        const canHwTier = asString(input.canadian_work_high_wage_tier);
        const foreignYears = asNumber(input.foreign_work_experience_years);
        const hasJobOffer = Boolean(input.has_valid_job_offer);
        const jobOfferHwTier = asString(input.job_offer_high_wage_tier);
        const hasPnp = Boolean(input.has_provincial_nomination);
        const hasSibling = Boolean(input.has_sibling_in_canada);
        const hasTradeCert = Boolean(input.has_trade_certificate_of_qualification);
        const eduCanada = asRecord(input.education_in_canada);

        const profileFacts: string[] = [];
        if (age !== null) profileFacts.push(`Age: ${age}`);
        if (hasSpouse !== null) profileFacts.push(`Accompanying spouse/partner: ${hasSpouse ? "Yes" : "No"}`);
        if (edu) profileFacts.push(`Education: ${edu}`);
        if (eduCanada?.has_credential) {
          profileFacts.push(`Canadian credential: ${asNumber(eduCanada.years_of_study) ?? "?"} yr(s)`);
        }
        if (firstLang) {
          profileFacts.push(
            `First official language${firstLangType ? ` (${firstLangType})` : ""} CLB: ${firstLang}`
          );
        }
        if (french) profileFacts.push(`French NCLC: ${french}`);
        if (canYears !== null) {
          profileFacts.push(
            `Canadian skilled work: ${canYears} yr(s)${canHwTier && canHwTier !== "none" ? ` (high-wage tier: ${canHwTier})` : ""}`
          );
        }
        if (foreignYears !== null) profileFacts.push(`Foreign skilled work: ${foreignYears} yr(s)`);
        if (hasJobOffer) {
          profileFacts.push(
            `Valid job offer: Yes${jobOfferHwTier && jobOfferHwTier !== "none" ? ` (high-wage tier: ${jobOfferHwTier})` : " (not high-wage / unspecified)"}`
          );
        }
        if (hasTradeCert) profileFacts.push("Trade certificate of qualification: Yes");
        if (hasSibling) profileFacts.push("Sibling in Canada (citizen/PR): Yes");
        if (hasPnp) profileFacts.push("Provincial nomination: Yes (+600 CRS)");

        if (profileFacts.length > 0) {
          lines.push(...profileFacts);
        }
      }
    }

    let hasOccupation = false;
    let nocCode: string | undefined;
    let jobTitle: string | undefined;

    if (occData) {
      const code = asString(occData.nocCode);
      const title = asString(occData.jobTitle);
      if (code) {
        hasOccupation = true;
        nocCode = code;
        jobTitle = title ?? undefined;
        const teer = asNumber(occData.teer);
        const hwTier = asString(occData.highWageTier);
        lines.push(
          `Saved Primary Occupation: NOC ${code}${title ? ` — ${title}` : ""}${teer !== null ? ` (TEER ${teer})` : ""}${hwTier && hwTier !== "none" ? `, high-wage tier: ${hwTier}` : ""}`
        );
      }
    }

    if (lines.length === 0) return null;

    return {
      summaryText: lines.join("\n"),
      hasCrs,
      crsScore,
      crsSource,
      hasOccupation,
      nocCode,
      jobTitle,
    };
  } catch (err) {
    console.warn(
      "[loadUserExpressEntryContext] Failed to load profile context:",
      err instanceof Error ? err.message : String(err)
    );
    return null;
  }
}
