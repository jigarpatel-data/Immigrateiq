/**
 * Shared language-test → CLB/NCLC conversion for all Next Stop calculators.
 *
 * Master tables (human-readable): docs/clb-conversion-tables.md
 * Keep this file in sync with that document when IRCC updates equivalency tables.
 *
 * TEF Canada ranges below are for tests taken after December 10, 2023.
 */

export type LanguageTestType =
  | "celpip_g"
  | "ielts"
  | "pte_core"
  | "tef_canada"
  | "tcf_canada";

export type LanguageModule = "reading" | "writing" | "listening" | "speaking";

export const LANGUAGE_TEST_OPTIONS: { value: LanguageTestType; label: string }[] = [
  { value: "celpip_g", label: "CELPIP (General)" },
  { value: "ielts", label: "IELTS (General Training)" },
  { value: "pte_core", label: "PTE Core" },
  { value: "tef_canada", label: "TEF Canada" },
  { value: "tcf_canada", label: "TCF Canada" },
];

/** [clb, minScore] descending — first match where score >= minScore wins. */
type ThresholdTable = [number, number][];

function fromThresholds(score: number, table: ThresholdTable, floor = 4): number {
  if (!Number.isFinite(score)) return floor;
  for (const [clb, min] of table) {
    if (score >= min) return clb;
  }
  return floor;
}

// ─── CELPIP (General): score == CLB for 4–10 ─────────────────────────────────

export function celpipToClb(score: number): number {
  if (!Number.isFinite(score) || score < 4) return 4;
  return Math.min(Math.floor(score), 10);
}

// ─── IELTS (General Training) ────────────────────────────────────────────────

const IELTS_TABLES: Record<LanguageModule, ThresholdTable> = {
  reading: [
    [10, 8.0],
    [9, 7.0],
    [8, 6.5],
    [7, 6.0],
    [6, 5.0],
    [5, 4.0],
    [4, 3.5],
  ],
  writing: [
    [10, 7.5],
    [9, 7.0],
    [8, 6.5],
    [7, 6.0],
    [6, 5.5],
    [5, 5.0],
    [4, 4.0],
  ],
  listening: [
    [10, 8.5],
    [9, 8.0],
    [8, 7.5],
    [7, 6.0],
    [6, 5.5],
    [5, 5.0],
    [4, 4.5],
  ],
  speaking: [
    [10, 7.5],
    [9, 7.0],
    [8, 6.5],
    [7, 6.0],
    [6, 5.5],
    [5, 5.0],
    [4, 4.0],
  ],
};

export function ieltsToClb(module: LanguageModule, band: number): number {
  return fromThresholds(band, IELTS_TABLES[module], 4);
}

// ─── PTE Core ────────────────────────────────────────────────────────────────

const PTE_TABLES: Record<LanguageModule, ThresholdTable> = {
  reading: [
    [10, 88],
    [9, 78],
    [8, 69],
    [7, 60],
    [6, 51],
    [5, 42],
    [4, 33],
    [3, 24],
  ],
  writing: [
    [10, 90],
    [9, 88],
    [8, 79],
    [7, 69],
    [6, 60],
    [5, 51],
    [4, 41],
    [3, 32],
  ],
  listening: [
    [10, 89],
    [9, 82],
    [8, 71],
    [7, 60],
    [6, 50],
    [5, 39],
    [4, 28],
    [3, 18],
  ],
  speaking: [
    [10, 89],
    [9, 84],
    [8, 76],
    [7, 68],
    [6, 59],
    [5, 51],
    [4, 42],
    [3, 34],
  ],
};

export function pteToClb(module: LanguageModule, score: number): number {
  return fromThresholds(score, PTE_TABLES[module], 3);
}

// ─── TEF Canada (after Dec 10, 2023) ────────────────────────────────────────

const TEF_TABLES: Record<LanguageModule, ThresholdTable> = {
  reading: [
    [10, 546],
    [9, 503],
    [8, 462],
    [7, 434],
    [6, 393],
    [5, 352],
    [4, 306],
  ],
  writing: [
    [10, 558],
    [9, 512],
    [8, 472],
    [7, 428],
    [6, 379],
    [5, 330],
    [4, 268],
  ],
  listening: [
    [10, 546],
    [9, 503],
    [8, 462],
    [7, 434],
    [6, 393],
    [5, 352],
    [4, 306],
  ],
  speaking: [
    [10, 556],
    [9, 518],
    [8, 494],
    [7, 456],
    [6, 422],
    [5, 387],
    [4, 328],
  ],
};

export function tefToNclc(module: LanguageModule, score: number): number {
  return fromThresholds(score, TEF_TABLES[module], 4);
}

// ─── TCF Canada ──────────────────────────────────────────────────────────────

const TCF_TABLES: Record<LanguageModule, ThresholdTable> = {
  reading: [
    [10, 549],
    [9, 524],
    [8, 499],
    [7, 453],
    [6, 406],
    [5, 375],
    [4, 342],
  ],
  writing: [
    [10, 16],
    [9, 14],
    [8, 12],
    [7, 10],
    [6, 7],
    [5, 6],
    [4, 4],
  ],
  listening: [
    [10, 549],
    [9, 523],
    [8, 503],
    [7, 458],
    [6, 398],
    [5, 369],
    [4, 331],
  ],
  speaking: [
    [10, 16],
    [9, 14],
    [8, 12],
    [7, 10],
    [6, 7],
    [5, 6],
    [4, 4],
  ],
};

export function tcfToNclc(module: LanguageModule, score: number): number {
  return fromThresholds(score, TCF_TABLES[module], 4);
}

// ─── Unified API ─────────────────────────────────────────────────────────────

export function scoreToClb(
  test: LanguageTestType,
  module: LanguageModule,
  score: number
): number {
  switch (test) {
    case "celpip_g":
      return celpipToClb(score);
    case "ielts":
      return ieltsToClb(module, score);
    case "pte_core":
      return pteToClb(module, score);
    case "tef_canada":
      return tefToNclc(module, score);
    case "tcf_canada":
      return tcfToNclc(module, score);
    default:
      return 4;
  }
}

export function convertModuleScoresToClb(
  test: LanguageTestType,
  scores: {
    reading: number;
    writing: number;
    listening: number;
    speaking: number;
  }
): {
  reading: number;
  writing: number;
  listening: number;
  speaking: number;
  lowest: number;
} {
  const reading = scoreToClb(test, "reading", scores.reading);
  const writing = scoreToClb(test, "writing", scores.writing);
  const listening = scoreToClb(test, "listening", scores.listening);
  const speaking = scoreToClb(test, "speaking", scores.speaking);
  return {
    reading,
    writing,
    listening,
    speaking,
    lowest: Math.min(reading, writing, listening, speaking),
  };
}

function minScoreForClb(table: ThresholdTable, clb: number): number {
  const clamped = Math.min(Math.max(Math.round(clb), 4), 10);
  const exact = table.find(([level]) => level === clamped);
  if (exact) return exact[1];
  // Fallback to closest lower threshold
  for (const [level, min] of table) {
    if (level <= clamped) return min;
  }
  return table[table.length - 1][1];
}

/** Return the minimum raw score per module that achieves the requested CLB/NCLC level (clamped to 4–10). */
export function getRepresentativeScoresForClb(
  test: LanguageTestType,
  clb: number
): { reading: number; writing: number; listening: number; speaking: number } {
  const clamped = Math.min(Math.max(Math.round(clb), 4), 10);
  if (test === "celpip_g") {
    return {
      reading: clamped,
      writing: clamped,
      listening: clamped,
      speaking: clamped,
    };
  }
  const tables =
    test === "ielts"
      ? IELTS_TABLES
      : test === "pte_core"
        ? PTE_TABLES
        : test === "tef_canada"
          ? TEF_TABLES
          : TCF_TABLES;
  return {
    reading: minScoreForClb(tables.reading, clamped),
    writing: minScoreForClb(tables.writing, clamped),
    listening: minScoreForClb(tables.listening, clamped),
    speaking: minScoreForClb(tables.speaking, clamped),
  };
}

/** Select options for UI: value is the raw score (or range min) used in conversion. */
export function getModuleScoreOptions(
  test: LanguageTestType,
  module: LanguageModule
): { value: number; label: string }[] {
  switch (test) {
    case "celpip_g":
      return [4, 5, 6, 7, 8, 9, 10, 11, 12].map((v) => ({
        value: v,
        label: v >= 10 ? `${v} (CLB ${Math.min(v, 10)})` : String(v),
      }));
    case "ielts":
      return Array.from({ length: 12 }, (_, i) => {
        const band = 3.5 + i * 0.5;
        return { value: band, label: band.toFixed(1) };
      });
    case "pte_core": {
      // Range mins (same as IRCC bands) — compact for dropdowns / interview choices
      const ranges: Record<LanguageModule, { value: number; label: string }[]> = {
        reading: [
          { value: 88, label: "88–90 (CLB 10)" },
          { value: 78, label: "78–87 (CLB 9)" },
          { value: 69, label: "69–77 (CLB 8)" },
          { value: 60, label: "60–68 (CLB 7)" },
          { value: 51, label: "51–59 (CLB 6)" },
          { value: 42, label: "42–50 (CLB 5)" },
          { value: 33, label: "33–41 (CLB 4)" },
          { value: 24, label: "24–32 (CLB 3)" },
        ],
        writing: [
          { value: 90, label: "90 (CLB 10)" },
          { value: 88, label: "88–89 (CLB 9)" },
          { value: 79, label: "79–87 (CLB 8)" },
          { value: 69, label: "69–78 (CLB 7)" },
          { value: 60, label: "60–68 (CLB 6)" },
          { value: 51, label: "51–59 (CLB 5)" },
          { value: 41, label: "41–50 (CLB 4)" },
          { value: 32, label: "32–40 (CLB 3)" },
        ],
        listening: [
          { value: 89, label: "89–90 (CLB 10)" },
          { value: 82, label: "82–88 (CLB 9)" },
          { value: 71, label: "71–81 (CLB 8)" },
          { value: 60, label: "60–70 (CLB 7)" },
          { value: 50, label: "50–59 (CLB 6)" },
          { value: 39, label: "39–49 (CLB 5)" },
          { value: 28, label: "28–38 (CLB 4)" },
          { value: 18, label: "18–27 (CLB 3)" },
        ],
        speaking: [
          { value: 89, label: "89–90 (CLB 10)" },
          { value: 84, label: "84–88 (CLB 9)" },
          { value: 76, label: "76–83 (CLB 8)" },
          { value: 68, label: "68–75 (CLB 7)" },
          { value: 59, label: "59–67 (CLB 6)" },
          { value: 51, label: "51–58 (CLB 5)" },
          { value: 42, label: "42–50 (CLB 4)" },
          { value: 34, label: "34–41 (CLB 3)" },
        ],
      };
      return ranges[module];
    }
    case "tef_canada": {
      const ranges: Record<LanguageModule, { value: number; label: string }[]> = {
        reading: [
          { value: 546, label: "546–699 (NCLC 10)" },
          { value: 503, label: "503–545 (NCLC 9)" },
          { value: 462, label: "462–502 (NCLC 8)" },
          { value: 434, label: "434–461 (NCLC 7)" },
          { value: 393, label: "393–433 (NCLC 6)" },
          { value: 352, label: "352–392 (NCLC 5)" },
          { value: 306, label: "306–351 (NCLC 4)" },
        ],
        writing: [
          { value: 558, label: "558–699 (NCLC 10)" },
          { value: 512, label: "512–557 (NCLC 9)" },
          { value: 472, label: "472–511 (NCLC 8)" },
          { value: 428, label: "428–471 (NCLC 7)" },
          { value: 379, label: "379–427 (NCLC 6)" },
          { value: 330, label: "330–378 (NCLC 5)" },
          { value: 268, label: "268–329 (NCLC 4)" },
        ],
        listening: [
          { value: 546, label: "546–699 (NCLC 10)" },
          { value: 503, label: "503–545 (NCLC 9)" },
          { value: 462, label: "462–502 (NCLC 8)" },
          { value: 434, label: "434–461 (NCLC 7)" },
          { value: 393, label: "393–433 (NCLC 6)" },
          { value: 352, label: "352–392 (NCLC 5)" },
          { value: 306, label: "306–351 (NCLC 4)" },
        ],
        speaking: [
          { value: 556, label: "556–699 (NCLC 10)" },
          { value: 518, label: "518–555 (NCLC 9)" },
          { value: 494, label: "494–517 (NCLC 8)" },
          { value: 456, label: "456–493 (NCLC 7)" },
          { value: 422, label: "422–455 (NCLC 6)" },
          { value: 387, label: "387–421 (NCLC 5)" },
          { value: 328, label: "328–386 (NCLC 4)" },
        ],
      };
      return ranges[module];
    }
    case "tcf_canada": {
      if (module === "writing" || module === "speaking") {
        return [
          { value: 16, label: "16–20 (NCLC 10)" },
          { value: 14, label: "14–15 (NCLC 9)" },
          { value: 12, label: "12–13 (NCLC 8)" },
          { value: 10, label: "10–11 (NCLC 7)" },
          { value: 7, label: "7–9 (NCLC 6)" },
          { value: 6, label: "6 (NCLC 5)" },
          { value: 4, label: "4–5 (NCLC 4)" },
        ];
      }
      if (module === "listening") {
        return [
          { value: 549, label: "549–699 (NCLC 10)" },
          { value: 523, label: "523–548 (NCLC 9)" },
          { value: 503, label: "503–522 (NCLC 8)" },
          { value: 458, label: "458–502 (NCLC 7)" },
          { value: 398, label: "398–457 (NCLC 6)" },
          { value: 369, label: "369–397 (NCLC 5)" },
          { value: 331, label: "331–368 (NCLC 4)" },
        ];
      }
      return [
        { value: 549, label: "549–699 (NCLC 10)" },
        { value: 524, label: "524–548 (NCLC 9)" },
        { value: 499, label: "499–523 (NCLC 8)" },
        { value: 453, label: "453–498 (NCLC 7)" },
        { value: 406, label: "406–452 (NCLC 6)" },
        { value: 375, label: "375–405 (NCLC 5)" },
        { value: 342, label: "342–374 (NCLC 4)" },
      ];
    }
    default:
      return [];
  }
}
