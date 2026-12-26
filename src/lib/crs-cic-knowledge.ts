/**
 * Official IRCC / CIC CRS criteria knowledge for the post-score AI assistant.
 * Source of truth for explanations (not for calculating points — calculateCrs does that).
 *
 * Official page:
 * https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/crs-criteria.html
 */

import type { CrsInterviewCollected } from "@/lib/crs-interview-schema";
import type { CrsInput, CrsOutput } from "@/lib/crs";

export const CIC_CRS_CRITERIA_URL =
  "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/crs-criteria.html";

/**
 * Compact knowledge base distilled from the IRCC CRS criteria page.
 * Keep concise for prompt tokens; cite the official URL when users need full tables.
 */
export const CIC_CRS_KNOWLEDGE_BASE = `
Official source (Immigration, Refugees and Citizenship Canada / Canada.ca):
${CIC_CRS_CRITERIA_URL}

Overview:
- The Comprehensive Ranking System (CRS) ranks Express Entry profiles out of a maximum of 1,270 points (updated November 3, 2026).
- Four parts: A Core/human capital (max 530 with spouse / 570 without), B Spouse factors (max 40), C Skill transferability (max 100), D Additional points (max 600).
- Spouse grid vs without-spouse grid: use WITHOUT-spouse points if the spouse/partner is not coming to Canada, OR is a Canadian citizen or permanent resident.

Important IRCC policy (as of November 3, 2026):
- IRCC introduced the Labour Market Integration factor inside Core / human capital (max 140 with spouse / 150 without).
- It awards the HIGHER of either (never both combined):
  1. Canadian work experience: base length points (up to 70 with spouse / 80 without) PLUS extra points if you have at least 12 months in a high-wage occupation (+20 for 1.3x–<1.5x national median wage, +40 for 1.5x–<2x, +70 for 2x+).
  2. Qualifying job offer in a high-wage occupation: 50 (1.3x–<1.5x), 70 (1.5x–<2x), or 100 (2x+); 0 if not on the high-wage occupation list.
- Labour Market Impact Assessment (LMIA) and LMIA-exemption requirements were removed for Express Entry job offers.

A. Core / human capital (max 530 with spouse in application; max 570 without):
- Age: peaks at 20–29 (100 with spouse / 110 without); declines after 29; 0 at 17 or less and at 45+.
- Education: from 0 (less than high school) up to PhD (140 / 150). Master's or eligible professional degrees (medicine, dentistry, law, pharmacy, etc.) score high but below PhD.
- First official language: points per ability (R/W/S/L). CLB 9–10+ matter a lot. Max per ability 32 (with spouse) / 34 (without); section max 128 / 136.
- Second official language: smaller bands; combined max 22 (with spouse) / 24 (without).
- Labour market integration (max 140 with spouse / 150 without): higher of Canadian skilled work experience (base 1–5+ years up to 70/80 + high-wage extra +20/+40/+70 for >=12 months) OR a qualifying high-wage job offer (50/70/100; no LMIA required).

B. Spouse or common-law partner factors (max 40; only if spouse is included in the application):
- Spouse education (max 10), spouse first official language (max 20; up to 5 per ability), spouse Canadian work (max 10).

C. Skill transferability (max 100 total):
- Education combinations (max 50): post-secondary + strong language (CLB 7+ / CLB 9+ all) and/or Canadian work.
- Foreign work combinations (max 50): foreign skilled work + language and/or Canadian work.
- Trade certificate of qualification + language (max 50) — but overall C is capped at 100.

D. Additional points (max 600):
- Sibling in Canada (citizen/PR, 18+): 15.
- French (NCLC 7+ all four) + weak English (CLB 4 or less / no English): 25; French + English CLB 5+ all four: 50.
- Canadian post-secondary: 15 (1–2 year credential) or 30 (3+ years).
- Provincial / territorial nomination: 600.

Other IRCC changes (November 2026):
- High-wage Canadian work: the 12 months (1,560 hours) can be non-continuous, part-time equivalent, and combined across several high-wage jobs (counted up to 30 hours/week). Tiers come from the occupation's NOC on IRCC's high-wage list, not the person's salary.
- Skill transferability still uses Canadian work length only (high-wage points do not affect it).
- Job offers (Nov 3, 2026): no LMIA needed for CRS points or program eligibility; an LMIA gives no extra points; the offer can be for an existing or new position/employer; an officer checks it is genuine. In the IRCC profile portal (not yet updated), users still answer that an LMIA was issued and use LMIA number 00000, issue date 2026-01-01, expiry 2029-01-01.
- A job offer NOT in a high-wage occupation gives 0 CRS points but can still meet FSWP / FSTP eligibility (any TEER 0–3 job meeting program rules).
- Researchers (Nov 17, 2026): university professors and lecturers (NOC 41200) can count work paid by stipends, grants, bursaries or scholarships from a Canadian entity. Post-secondary teaching and research assistants (NOC 41201) are no longer eligible for the "Researchers with Canadian work experience" category.

Realistic improvement levers (use only when they fit the user's answers):
- Language (often highest ROI): raise first official language toward CLB 9+ on all four abilities; weak abilities drag core points AND transferability.
- Second official language: only if they already have / can take the other official language test.
- Education: higher credential (e.g. additional 3+ year program, master's) — slow/expensive; mention only if below PhD/master's ceiling.
- Canadian skilled work & high-wage bonus: more years in Canada raise base points (up to 70/80), and 12+ months in a high-wage NOC adds +20/+40/+70 extra points (never combined with job offer points).
- Qualifying high-wage job offer: a genuine full-time 1-year job offer in an eligible high-wage NOC can award 50/70/100 points without an LMIA — applied only if it scores higher than Canadian work experience.
- Foreign skilled work: more years help transferability when paired with language and/or Canadian work.
- Trade certificate: only if they are in a trade and can get a provincial certificate of qualification.
- Spouse factors: spouse language/education/Canadian work — only if spouse is in the application.
- French bonus: learning French to NCLC 7+ on all four can add 25 or 50 additional points (with English rules above).
- Canadian study: eligible Canadian credential can add 15 or 30 additional points.
- Sibling: only if they truly have a sibling citizen/PR in Canada (15 points).
- PNP: provincial nomination adds 600 — powerful but competitive / not guaranteed; frame as a pathway, not a promise.
- Age: generally declines after 29 — do not suggest "improving age"; note time sensitivity if relevant.

How to answer "How can I improve my score?":
1. Start from THEIR current answers and result.details (what is already maxed vs weak).
2. Rank 3–5 realistic next steps: high impact + achievable first; skip levers that don't apply or are already maxed.
3. Be honest about difficulty/time (retesting language vs completing a degree vs PNP).
4. Do not invent exact new total scores unless derived carefully from known deltas in the knowledge base; prefer qualitative + which factors would move.
5. Cite the CIC URL at most once when pointing to official criteria (plain text Source line only).
6. Remind them this is an estimate; IRCC decides official scores.

How to answer education dropdown / credential questions:
- Map the user's described credentials to the Next Stop / IRCC education options in plain language.
- Typical Next Stop options: less than high school; high school; one-year post-secondary; two-year program; bachelor's OR 3+ year program; two or more certificates/diplomas/degrees (one must be 3+ years); master's or eligible professional degree; PhD.
- Example: a 3-year bachelor's (India) usually fits "Bachelor's degree OR a three or more year program…". If they ALSO have another completed post-secondary credential (e.g. Canadian diploma) AND at least one credential is from a program of three or more years, they may qualify for "Two or more certificates, diplomas, or degrees. One must be for a program of three or more years" — which scores higher than bachelor's alone.
- Canadian study credentials may also affect "Education in Canada" additional points (separate from highest education level).
- Remind them CRS education points usually require an Educational Credential Assessment (ECA) for foreign credentials when used in Express Entry; this tool is an estimate, not IRCC advice.
- Prefer one clear recommended dropdown choice, then briefly explain the runner-up if relevant.

How to explain a user's Next Stop result:
- Their calculated numbers live in result.total_crs, result.components, and result.details — use those exact numbers.
- Use this knowledge base to explain WHY a factor works that way (caps, spouse vs no-spouse, CLB bands, transferability stacking, job offer removal).
- For full official point tables, point users to the CIC URL above.
`.trim();

function minLang(...vals: Array<number | undefined>): number {
  const nums = vals.filter((v): v is number => typeof v === "number");
  if (!nums.length) return 0;
  return Math.min(...nums);
}

/**
 * Deterministic improvement hints from the user's answers + score details.
 * Injected into the post-score agent so suggestions stay grounded.
 */
export function buildCrsImprovementHints(
  c: CrsInterviewCollected,
  result: CrsOutput
): string[] {
  const d = result.details;
  const hints: string[] = [];
  const firstMin = minLang(
    c.first_lang_reading_clb,
    c.first_lang_writing_clb,
    c.first_lang_speaking_clb,
    c.first_lang_listening_clb
  );

  if (c.firstLangTestRecent !== "yes" || firstMin < 9) {
    hints.push(
      "Language is often the best near-term lever: retake IELTS/CELPIP/PTE/TEF/TCF aiming for CLB 9+ on all four abilities (helps core language points and skill transferability)."
    );
  } else if (firstMin < 10) {
    hints.push(
      "First language is already strong (CLB 9+). A push to CLB 10+ on each ability can still add some core language points."
    );
  }

  if (c.firstLangTestRecent === "yes" && c.secondLangApplicable !== true) {
    hints.push(
      "If realistic, a second official language test (English or French, whichever is not first) can add a smaller CRS boost (max 22–24)."
    );
  }

  if ((d.transfer_education ?? 0) < 50 || (d.transfer_foreign_work ?? 0) < 50) {
    if (result.components.skill_transferability < 100) {
      hints.push(
        "Skill transferability is not maxed (cap 100). Stronger language (CLB 9+ all), more Canadian work, and/or more foreign skilled work can unlock education/foreign-work combination points."
      );
    }
  }

  const edu = c.education_level;
  if (edu && edu !== "phd" && edu !== "masters_or_professional") {
    hints.push(
      "A higher education credential (e.g. another 3+ year program, master's, or eligible professional degree) can raise core education and transferability — usually slow and costly."
    );
  }

  if ((c.canadian_work_experience_years ?? 0) < 5) {
    hints.push(
      "Additional years of skilled Canadian work experience can raise core Canadian-work points and help education/foreign-work transferability combinations."
    );
  }

  if ((c.foreign_work_experience_years ?? 0) < 3) {
    hints.push(
      "More skilled foreign work experience can help foreign-work transferability when paired with strong language and/or Canadian work."
    );
  }

  if (!c.has_trade_certificate_of_qualification) {
    hints.push(
      "If they work in a trade, a provincial/territorial certificate of qualification (with CLB 5+/7+) can add transferability points — only if applicable."
    );
  }

  if (c.educationInCanadaAnswer !== "yes") {
    hints.push(
      "Eligible Canadian post-secondary study can add 15 (1–2 year) or 30 (3+ year) additional points."
    );
  } else if (c.educationInCanadaLevel !== "three_plus_year") {
    hints.push(
      "A longer eligible Canadian credential (3+ years) can raise the Canadian-education additional points from 15 toward 30."
    );
  }

  if (!c.has_sibling_in_canada) {
    hints.push(
      "A sibling who is a Canadian citizen/PR living in Canada (18+) can add 15 additional points — only if true."
    );
  }

  if (!c.has_provincial_nomination) {
    hints.push(
      "A provincial/territorial nomination (PNP) adds 600 CRS points — high impact but competitive and not guaranteed; treat as a pathway to research, not a promise."
    );
  }

  hints.push(
    "Labour market integration (Nov 3, 2026): high-wage Canadian work experience (12+ months) can add +20/+40/+70 extra points (1.3x/1.5x/2x national median wage), OR a qualifying high-wage job offer (no LMIA required) can award 50/70/100 points. Only the higher of the two is counted."
  );

  if (typeof c.age === "number" && c.age >= 30) {
    hints.push(
      "Age points decline after 29. Time-sensitive levers (language retest, PNP) may matter more than long education paths."
    );
  }

  const spouseInApp =
    !!c.spouse_education_level ||
    typeof c.spouse_lang_reading_clb === "number" ||
    typeof c.spouse_canadian_work_experience_years === "number";
  if (spouseInApp) {
    const spouseMin = minLang(
      c.spouse_lang_reading_clb,
      c.spouse_lang_writing_clb,
      c.spouse_lang_speaking_clb,
      c.spouse_lang_listening_clb
    );
    if (spouseMin < 9) {
      hints.push(
        "Spouse is in the application: improving spouse official language (toward CLB 9+) and/or spouse education/Canadian work can raise spouse-factor points (max 40)."
      );
    }
  }

  hints.push(
    "French skills: NCLC 7+ on all four French abilities can add 25 or 50 additional points depending on English CLB (see IRCC additional points)."
  );

  return hints;
}

/** Map classic CRS form input into the interview collected shape for the post-score agent. */
export function crsInputToCollectedAnswers(input: CrsInput): CrsInterviewCollected {
  const fl = input.first_official_language;
  const sl = input.second_official_language;
  const years = input.education_in_canada?.years_of_study ?? 0;
  const spouse = input.spouse;

  return {
    age: input.age,
    education_level: input.education_level,
    firstLangTestRecent: input.first_language_test_less_than_two_years === false ? "no" : "yes",
    firstLangTestType: input.first_language_test_type,
    first_lang_reading_clb: fl.reading_clb,
    first_lang_writing_clb: fl.writing_clb,
    first_lang_speaking_clb: fl.speaking_clb,
    first_lang_listening_clb: fl.listening_clb,
    secondLangApplicable: !!sl,
    second_lang_reading_clb: sl?.reading_clb,
    second_lang_writing_clb: sl?.writing_clb,
    second_lang_speaking_clb: sl?.speaking_clb,
    second_lang_listening_clb: sl?.listening_clb,
    canadian_work_experience_years: input.canadian_work_experience_years,
    canadian_work_high_wage_tier: input.canadian_work_high_wage_tier ?? "none",
    canadianWorkHighWageConfirmed: input.canadian_work_experience_years >= 1,
    foreign_work_experience_years: input.foreign_work_experience_years,
    has_trade_certificate_of_qualification: input.has_trade_certificate_of_qualification,
    has_valid_job_offer: input.has_valid_job_offer,
    job_offer_high_wage_tier: input.job_offer_high_wage_tier ?? "none",
    jobOfferHighWageConfirmed: !!input.has_valid_job_offer,
    has_provincial_nomination: input.has_provincial_nomination,
    has_sibling_in_canada: input.has_sibling_in_canada,
    educationInCanadaAnswer: input.education_in_canada?.has_credential ? "yes" : "no",
    educationInCanadaLevel:
      !input.education_in_canada?.has_credential
        ? undefined
        : years >= 3
          ? "three_plus_year"
          : years >= 1
            ? "one_two_year"
            : "secondary",
    spouse_education_level: spouse?.education_level,
    spouse_lang_reading_clb: spouse?.first_official_language.reading_clb,
    spouse_lang_writing_clb: spouse?.first_official_language.writing_clb,
    spouse_lang_speaking_clb: spouse?.first_official_language.speaking_clb,
    spouse_lang_listening_clb: spouse?.first_official_language.listening_clb,
    spouse_canadian_work_experience_years: spouse?.canadian_work_experience_years,
    spouseCanadian: input.spouse_is_canadian_pr_or_citizen ?? null,
  };
}
