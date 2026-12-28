import type { Draw } from "@/lib/draw-types";

export type GroupedDraw = Draw & {
  matchedNocs: string[];
};

const UNSPECIFIED_NOC = "Not specified";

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
    const rawNoc = (draw["NOC/Other"] ?? "").trim();
    const isSpecific = rawNoc.length > 0 && rawNoc !== UNSPECIFIED_NOC;

    let entry = map.get(key);
    if (!entry) {
      entry = { draw, nocs: [], nocSet: new Set() };
      map.set(key, entry);
      order.push(key);
    }

    if (isSpecific && !entry.nocSet.has(rawNoc)) {
      entry.nocSet.add(rawNoc);
      entry.nocs.push(rawNoc);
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
