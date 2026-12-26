/**
 * Official Ontario Workforce Priority Stream EOI scoring knowledge for the post-score AI assistant.
 * Source of truth for explanations (not for calculating points).
 *
 * Official page:
 * https://www.ontario.ca/page/ontario-workforce-priority-stream
 */

import type { OwpsInterviewCollected } from "@/lib/owps-interview-schema";
import type { OntarioWorkforcePriorityOutput } from "@/lib/ontario-workforce-priority";

export const OWPS_CRITERIA_URL =
  "https://www.ontario.ca/page/ontario-workforce-priority-stream";

export const OWPS_KNOWLEDGE_BASE = `
Official source (Government of Ontario / OINP):
${OWPS_CRITERIA_URL}

Overview:
- Ontario Workforce Priority stream EOI scoring ranks candidates with a qualifying job offer (or eligible self-employed physicians).
- Scoring factors are NOT the same as stream eligibility criteria. Applicants must meet all stream requirements when invited.
- Two applicant paths: (1) job offer with an Ontario employer, (2) self-employed physician without a job offer.

Employment / labour market factors:
NOC TEER category:
- TEER 0 or 1: 9 points
- TEER 2 or 3: 6 points
- TEER 4 or 5: 0 points

NOC broad occupational category (first digit):
- Category 3: 10
- Category 7: 8
- Category 2: 6
- Categories 0, 1, 4, 8, 9: 4
- Categories 5, 6: 2

Hourly wage (job offer path only; N/A for self-employed physicians):
- $40+/hr: 15
- $35–39.99: 12
- $30–34.99: 10
- $25–29.99: 8
- $20–24.99: 5
- Under $20: 0

Ontario work experience — job offer applicants:
- Over 24 months in job offer position: 18
- 13–24 months in job offer position: 15
- 6–12 months in job offer position: 12
- Less than 6 months in job offer position OR not currently in position → use general Ontario work instead:
  - Over 24 months in Ontario: 12
  - 13–24 months: 9
  - 6–12 months: 6
  - Less than 6 months / not working in Ontario: 0

Ontario work experience — self-employed physicians (cumulative medical practice in Ontario):
- Over 24 months: 18
- 13–24 months: 15
- 6–12 months: 12
- Less than 6 months: 0

Canadian work experience — earnings history (best year in last 5 from CRA Notice of Assessment):
- $80k or more: 10
- $70k–$79,999: 8
- $50k–$69,999: 6
- $30k–$49,999: 4
- Under $30k: 0

Legal status in Canada:
- Valid work permit: 10
- Valid study permit: 5
- Neither: 0

Education — highest level (Canadian credential or ECA):
- Doctorate or degree in medicine, dentistry, veterinary medicine, or optometry: 10
- Master's: 8
- University certificate/diploma above bachelor OR bachelor's or equivalent: 6
- Ontario College Graduate Certificate, university below bachelor, college/CEGEP, apprenticeship/trades: 5
- Less than college or trade: 0

Number of Canadian education credentials (eligible post-secondary ≥1 year full-time):
- More than one: 10
- One: 5
- None: 0

Language — official language ability (lowest CLB across R/W/L/S; if both English and French tested, use the higher test for each ability, then take the lowest ability):
Users may enter CLB/NCLC for each module, or enter approved test scores (CELPIP, IELTS GT, PTE Core, TEF Canada post–Dec 10 2023, TCF Canada). Raw scores are converted with Next Stop master tables (docs/clb-conversion-tables.md / src/lib/clb-conversion.ts), then the lowest of the four abilities is used. Points:
- CLB 9+: 15
- CLB 8: 12
- CLB 7: 8
- CLB 6: 4
- CLB 5 or lower: 0

Knowledge of official languages:
- 2 official languages (both tests ≥CLB 6 all four): 10
- 1 official language: 5

Regionalization (job offer work location, or physician OHIP practice address):
- Northern Ontario: 15
- Eastern Ontario: 10
- Central Ontario outside GTA: 10
- Southwestern Ontario: 10
- Inside GTA except Toronto: 5
- Toronto: 0

Region census divisions (summary):
- Northern: Muskoka, Haliburton, Nipissing, Parry Sound, Manitoulin, Sudbury, Greater Sudbury, Timiskaming, Cochrane, Algoma, Thunder Bay, Rainy River, Kenora
- Eastern: Frontenac, Hastings, Kawartha Lakes, Lanark, Leeds and Grenville, Lennox and Addington, Northumberland, Ottawa, Peterborough, Prescott and Russell, Prince Edward, Renfrew, Stormont Dundas and Glengarry
- Central excl. GTA: Dufferin, Grey, Simcoe, Waterloo, Wellington
- Southwestern: Brant, Bruce, Chatham-Kent, Elgin, Essex, Haldimand-Norfolk, Hamilton, Huron, Lambton, Middlesex, Niagara, Oxford, Perth
- Inside GTA except Toronto: Durham, Halton, Peel, York
- Toronto: City of Toronto

Max EOI score: 132 (job offer path) / 117 (physician path, no wage factor).

Realistic improvement levers:
- Raise language toward CLB 9+ on all four abilities (often highest ROI).
- Add/second official language if both can reach CLB 6+ all four.
- Higher wage job offer (job-offer path) or stronger TEER/category occupation.
- More Ontario work in the job offer position (or medical practice for physicians).
- Higher CRA earnings year; work permit status if eligible.
- Additional Canadian post-secondary credential; higher education level with ECA if foreign.
- Job / practice location outside Toronto / GTA for regionalization points.
- Be honest: invitations depend on OINP draws and competitiveness, not only total points.
`.trim();

/**
 * Deterministic improvement hints from the user's answers + score breakdown.
 */
export function buildOwpsImprovementHints(
  c: OwpsInterviewCollected,
  result: OntarioWorkforcePriorityOutput
): string[] {
  const hints: string[] = [];
  const b = result.breakdown;

  if (b.officialLanguage < 15) {
    hints.push(
      "Language: raising your lowest CLB ability toward 9+ can add substantial points (up to 15 for CLB 9+)."
    );
  }
  if (b.knowledgeOfLanguages < 10) {
    hints.push(
      "Second official language: if you can reach CLB 6+ on all four abilities in both English and French, knowledge-of-languages points rise from 5 to 10."
    );
  }
  if (c.applicantType === "job_offer") {
    if (b.wage < 15) {
      hints.push(
        "Wage: a higher-paying qualifying job offer can increase hourly-wage points (up to 15 at $40+/hr)."
      );
    }
    if (b.ontarioWork < 18) {
      hints.push(
        "Ontario work in the job offer position: more months in the approved position can raise Ontario work points (up to 18 for over 24 months)."
      );
    }
  } else if (c.applicantType === "physician" && b.ontarioWork < 18) {
    hints.push(
      "Ontario medical practice: more cumulative practice months in Ontario can raise points (up to 18 for over 24 months)."
    );
  }
  if (b.nocTeer < 9) {
    hints.push(
      "NOC TEER: TEER 0 or 1 occupations score 9 points vs 6 for TEER 2–3 (0 for TEER 4–5)."
    );
  }
  if (b.nocCategory < 10) {
    hints.push(
      "Occupational category: Category 3 scores highest (10); Category 7 is 8; Category 2 is 6."
    );
  }
  if (b.earningsHistory < 10) {
    hints.push(
      "Earnings history: a higher CRA Notice of Assessment year (up to $80k+) can add up to 10 points."
    );
  }
  if (b.legalStatus < 10) {
    hints.push(
      "Legal status: a valid work permit scores 10 points; a study permit scores 5."
    );
  }
  if (b.education < 10) {
    hints.push(
      "Education: a higher credential (with Canadian proof or ECA) can raise education points (doctorate/medicine path is 10)."
    );
  }
  if (b.canadianCredentials < 10) {
    hints.push(
      "Canadian credentials: a second eligible Canadian post-secondary credential (≥1 year F/T) can raise this factor to 10."
    );
  }
  if (b.regionalization < 15) {
    hints.push(
      "Regionalization: Northern Ontario scores 15; Eastern / Central outside GTA / Southwestern score 10; inside GTA (except Toronto) 5; Toronto 0."
    );
  }
  if (!hints.length) {
    hints.push(
      "Your selected factors are near the top of several grids. Further gains may be limited; invitation chances still depend on OINP draw competitiveness."
    );
  }
  return hints.slice(0, 6);
}
