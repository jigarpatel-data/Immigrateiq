import type { Draw } from "@/lib/draw-types";

export type GroupedDraw = Draw & {
  matchedNocs: string[];
};

export type ParsedNocItem = {
  nocCode?: string;
  title?: string;
  teer?: string;
};

const UNSPECIFIED_NOC = "Not specified";

export function parseNocItem(raw: string): ParsedNocItem {
  const trimmed = raw.trim();
  const parts = trimmed
    .split("|")
    .map((part) => part.trim())
    .filter(Boolean);

  let nocCode: string | undefined;
  let teer: string | undefined;
  const titleParts: string[] = [];

  for (const part of parts) {
    if (!nocCode && /^\d{4,5}$/.test(part)) {
      nocCode = part;
      continue;
    }
    const teerMatch = part.match(/^(?:TEER\s*)?([0-5])$/i);
    if (!teer && teerMatch) {
      teer = teerMatch[1];
      continue;
    }
    titleParts.push(part);
  }

  const title = titleParts.join(" · ") || (!nocCode && !teer ? trimmed : undefined);
  return { nocCode, title, teer };
}

export function formatOccupationScope(matchedNocs: string[]): string | null {
  if (matchedNocs.length === 0) return null;
  if (matchedNocs.length === 1) return "1 occupation";
  return `${matchedNocs.length} occupations`;
}

export function getDrawGroupKey(draw: Pick<Draw, "id" | "Draw Date" | "Province" | "Category" | "Score" | "Total Draw Invitations">): string {
  const id = draw.id?.trim();
  if (id) return id;
  return `${draw["Draw Date"]}|${draw.Province}|${draw.Category}|${draw.Score ?? ""}|${draw["Total Draw Invitations"] ?? ""}`;
}

export function groupDrawsById(draws: Draw[]): GroupedDraw[] {
  const order: string[] = [];
  const map = new Map<string, { draw: Draw; nocs: string[]; nocSet: Set<string> }>();

  for (const draw of draws) {
    const key = getDrawGroupKey(draw);
    let entry = map.get(key);
    if (!entry) {
      entry = { draw, nocs: [], nocSet: new Set() };
      map.set(key, entry);
      order.push(key);
    }

    const candidates = Array.isArray(draw.matchedNocs)
      ? draw.matchedNocs
      : [draw["NOC/Other"] ?? ""];
    for (const candidate of candidates) {
      const rawNoc = candidate.trim();
      const isSpecific = rawNoc.length > 0 && rawNoc !== UNSPECIFIED_NOC;
      if (isSpecific && !entry.nocSet.has(rawNoc)) {
        entry.nocSet.add(rawNoc);
        entry.nocs.push(rawNoc);
      }
    }
  }

  return order.map((key) => {
    const entry = map.get(key)!;
    const matchedNocs = entry.nocs;
    let displayNoc = UNSPECIFIED_NOC;
    if (matchedNocs.length === 1) {
      displayNoc = matchedNocs[0];
    } else if (matchedNocs.length === 2) {
      displayNoc = matchedNocs.join(" • ");
    } else if (matchedNocs.length >= 3) {
      displayNoc = `${matchedNocs.slice(0, 2).join(" • ")} (+${matchedNocs.length - 2} more)`;
    }

    return {
      ...entry.draw,
      "NOC/Other": displayNoc,
      matchedNocs,
    };
  });
}
