/**
 * Official IRCC Express Entry High-Wage Occupation List (5-digit NOC 2021 codes).
 * Source: https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/high-wage.html#list
 * Parsed directly from the official Canada.ca tables on 2026-12-22.
 */

import type { HighWageTier } from "@/lib/crs";

export const IRCC_HIGH_WAGE_SOURCE_URL =
  "https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/check-score/high-wage.html#list";

export const IRCC_HIGH_WAGE_TIER_BY_NOC: Record<string, Exclude<HighWageTier, "none">> = {
  // At least twice (2x) the average median wage (31 NOCs)
  "10010": "tier_2x",
  "10011": "tier_2x",
  "10012": "tier_2x",
  "10020": "tier_2x",
  "10021": "tier_2x",
  "20010": "tier_2x",
  "20011": "tier_2x",
  "20012": "tier_2x",
  "21330": "tier_2x",
  "21332": "tier_2x",
  "31100": "tier_2x",
  "31101": "tier_2x",
  "31102": "tier_2x",
  "31103": "tier_2x",
  "31302": "tier_2x",
  "31303": "tier_2x",
  "40010": "tier_2x",
  "40011": "tier_2x",
  "40012": "tier_2x",
  "40019": "tier_2x",
  "40040": "tier_2x",
  "40041": "tier_2x",
  "41100": "tier_2x",
  "41101": "tier_2x",
  "41200": "tier_2x",
  "60010": "tier_2x",
  "80010": "tier_2x",
  "90011": "tier_2x",
  "00011": "tier_2x",
  "00012": "tier_2x",
  "00013": "tier_2x",

  // At least 1.5x, but less than 2x, the average median wage (89 NOCs)
  "10019": "tier_1_5x",
  "10022": "tier_1_5x",
  "10029": "tier_1_5x",
  "10030": "tier_1_5x",
  "11103": "tier_1_5x",
  "11201": "tier_1_5x",
  "21100": "tier_1_5x",
  "21102": "tier_1_5x",
  "21103": "tier_1_5x",
  "21109": "tier_1_5x",
  "21111": "tier_1_5x",
  "21120": "tier_1_5x",
  "21202": "tier_1_5x",
  "21210": "tier_1_5x",
  "21211": "tier_1_5x",
  "21220": "tier_1_5x",
  "21221": "tier_1_5x",
  "21222": "tier_1_5x",
  "21223": "tier_1_5x",
  "21230": "tier_1_5x",
  "21231": "tier_1_5x",
  "21232": "tier_1_5x",
  "21300": "tier_1_5x",
  "21301": "tier_1_5x",
  "21310": "tier_1_5x",
  "21311": "tier_1_5x",
  "21320": "tier_1_5x",
  "21321": "tier_1_5x",
  "21322": "tier_1_5x",
  "21331": "tier_1_5x",
  "21390": "tier_1_5x",
  "21399": "tier_1_5x",
  "22231": "tier_1_5x",
  "22312": "tier_1_5x",
  "30010": "tier_1_5x",
  "31110": "tier_1_5x",
  "31112": "tier_1_5x",
  "31120": "tier_1_5x",
  "31200": "tier_1_5x",
  "31202": "tier_1_5x",
  "31203": "tier_1_5x",
  "31300": "tier_1_5x",
  "31301": "tier_1_5x",
  "32111": "tier_1_5x",
  "40020": "tier_1_5x",
  "40021": "tier_1_5x",
  "40030": "tier_1_5x",
  "40042": "tier_1_5x",
  "41210": "tier_1_5x",
  "41220": "tier_1_5x",
  "41221": "tier_1_5x",
  "41310": "tier_1_5x",
  "41311": "tier_1_5x",
  "41320": "tier_1_5x",
  "41401": "tier_1_5x",
  "41402": "tier_1_5x",
  "41404": "tier_1_5x",
  "41407": "tier_1_5x",
  "42100": "tier_1_5x",
  "42101": "tier_1_5x",
  "50010": "tier_1_5x",
  "50011": "tier_1_5x",
  "51100": "tier_1_5x",
  "70010": "tier_1_5x",
  "70012": "tier_1_5x",
  "70020": "tier_1_5x",
  "70021": "tier_1_5x",
  "72011": "tier_1_5x",
  "72012": "tier_1_5x",
  "72023": "tier_1_5x",
  "72103": "tier_1_5x",
  "72202": "tier_1_5x",
  "72203": "tier_1_5x",
  "72301": "tier_1_5x",
  "72406": "tier_1_5x",
  "72600": "tier_1_5x",
  "72601": "tier_1_5x",
  "72604": "tier_1_5x",
  "73310": "tier_1_5x",
  "82020": "tier_1_5x",
  "82021": "tier_1_5x",
  "83101": "tier_1_5x",
  "90010": "tier_1_5x",
  "92011": "tier_1_5x",
  "92100": "tier_1_5x",
  "93100": "tier_1_5x",
  "93101": "tier_1_5x",
  "00014": "tier_1_5x",
  "00015": "tier_1_5x",

  // At least 1.3x, but less than 1.5x, the average median wage (66 NOCs)
  "11100": "tier_1_3x",
  "11101": "tier_1_3x",
  "11102": "tier_1_3x",
  "11109": "tier_1_3x",
  "11200": "tier_1_3x",
  "12201": "tier_1_3x",
  "12203": "tier_1_3x",
  "21101": "tier_1_3x",
  "21110": "tier_1_3x",
  "21112": "tier_1_3x",
  "21200": "tier_1_3x",
  "21201": "tier_1_3x",
  "21203": "tier_1_3x",
  "21234": "tier_1_3x",
  "22214": "tier_1_3x",
  "22232": "tier_1_3x",
  "22233": "tier_1_3x",
  "22310": "tier_1_3x",
  "22313": "tier_1_3x",
  "31121": "tier_1_3x",
  "32102": "tier_1_3x",
  "32103": "tier_1_3x",
  "32120": "tier_1_3x",
  "32121": "tier_1_3x",
  "32122": "tier_1_3x",
  "41300": "tier_1_3x",
  "41400": "tier_1_3x",
  "41403": "tier_1_3x",
  "41405": "tier_1_3x",
  "41409": "tier_1_3x",
  "43201": "tier_1_3x",
  "43203": "tier_1_3x",
  "50012": "tier_1_3x",
  "51101": "tier_1_3x",
  "51102": "tier_1_3x",
  "51111": "tier_1_3x",
  "51112": "tier_1_3x",
  "51120": "tier_1_3x",
  "52112": "tier_1_3x",
  "60020": "tier_1_3x",
  "60031": "tier_1_3x",
  "60040": "tier_1_3x",
  "72010": "tier_1_3x",
  "72013": "tier_1_3x",
  "72014": "tier_1_3x",
  "72020": "tier_1_3x",
  "72021": "tier_1_3x",
  "72102": "tier_1_3x",
  "72105": "tier_1_3x",
  "72201": "tier_1_3x",
  "72302": "tier_1_3x",
  "72320": "tier_1_3x",
  "72321": "tier_1_3x",
  "72401": "tier_1_3x",
  "72403": "tier_1_3x",
  "72404": "tier_1_3x",
  "72500": "tier_1_3x",
  "72602": "tier_1_3x",
  "72603": "tier_1_3x",
  "73311": "tier_1_3x",
  "82010": "tier_1_3x",
  "83100": "tier_1_3x",
  "83120": "tier_1_3x",
  "92010": "tier_1_3x",
  "93102": "tier_1_3x",
  "00010": "tier_1_3x",
};

/** Extract digits and normalize 4- or 5-digit NOC codes to 5 digits. */
export function normalizeNocCode(raw: string | null | undefined): string {
  if (!raw) return "";
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length === 4 || digits.length === 5) {
    return digits.padStart(5, "0");
  }
  return "";
}

/** Look up the IRCC high-wage tier for a NOC 2021 code. Returns "none" if not listed. */
export function getHighWageTierForNoc(nocCode: string | null | undefined): HighWageTier {
  const normalized = normalizeNocCode(nocCode);
  if (!normalized) return "none";
  return IRCC_HIGH_WAGE_TIER_BY_NOC[normalized] ?? "none";
}

export function getHighWageTierLabel(tier: HighWageTier): string {
  if (tier === "tier_2x") return "2× national median wage";
  if (tier === "tier_1_5x") return "1.5× national median wage";
  if (tier === "tier_1_3x") return "1.3× national median wage";
  return "Standard wage";
}

export function getHighWagePointsForTier(tier: HighWageTier): {
  workExtra: number;
  jobOffer: number;
} {
  if (tier === "tier_2x") return { workExtra: 70, jobOffer: 100 };
  if (tier === "tier_1_5x") return { workExtra: 40, jobOffer: 70 };
  if (tier === "tier_1_3x") return { workExtra: 20, jobOffer: 50 };
  return { workExtra: 0, jobOffer: 0 };
}
