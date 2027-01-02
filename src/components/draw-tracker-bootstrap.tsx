"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import type { Draw } from "@/lib/draw-types";
import {
  getSupabaseDraws,
  getSupabaseDrawFilterOptions,
} from "@/lib/supabase-draws";
import { DrawTracker2Client } from "@/components/draw-tracker-2-client";
import { DrawTrackerSkeleton } from "@/components/draw-tracker-skeleton";

const STASH_KEY = "nextstop:draw-tracker:v6";
const STASH_MAX_AGE_MS = 1000 * 60 * 60 * 24;

type StashPayload = {
  v: 6;
  savedAt: number;
  initialDraws: Draw[];
  initialOffset?: string;
  initialError?: string;
  programNameOptions: string[];
  categoryOptions: string[];
  categoriesByProgram: Record<string, string[]>;
};

type TrackerBundle = {
  initialDraws: Draw[];
  initialOffset?: string;
  initialError?: string;
  programNameOptions: string[];
  categoryOptions: string[];
  categoriesByProgram: Record<string, string[]>;
};

function readStash(): StashPayload | null {
  try {
    const raw = sessionStorage.getItem(STASH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StashPayload;
    if (
      parsed.v !== 6 ||
      !Array.isArray(parsed.initialDraws) ||
      !Array.isArray(parsed.programNameOptions) ||
      !Array.isArray(parsed.categoryOptions) ||
      parsed.categoriesByProgram === null ||
      typeof parsed.categoriesByProgram !== "object" ||
      Array.isArray(parsed.categoriesByProgram)
    ) {
      return null;
    }
    if (Date.now() - parsed.savedAt > STASH_MAX_AGE_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStash(bundle: TrackerBundle) {
  try {
    const full: StashPayload = {
      v: 6,
      savedAt: Date.now(),
      ...bundle,
    };
    sessionStorage.setItem(STASH_KEY, JSON.stringify(full));
  } catch {
    // quota / private mode
  }
}

/**
 * Client bootstrap: optional instant paint from sessionStorage, then refresh via server actions
 * (Next.js cache + Supabase RPC makes that refresh cheap).
 */
export function DrawTrackerBootstrap() {
  const [bundle, setBundle] = useState<TrackerBundle | null>(null);

  useLayoutEffect(() => {
    const s = readStash();
    if (s) {
      setBundle({
        initialDraws: s.initialDraws,
        initialOffset: s.initialOffset,
        initialError: s.initialError,
        programNameOptions: s.programNameOptions,
        categoryOptions: s.categoryOptions,
        categoriesByProgram: s.categoriesByProgram,
      });
    }
  }, []);

  const loadFresh = useCallback(async () => {
    const [initialDrawsResult, filterOptionsResult] = await Promise.all([
      getSupabaseDraws(),
      getSupabaseDrawFilterOptions(),
    ]);

    const initialDraws = initialDrawsResult.draws?.map((d) => ({ ...d.fields, id: d.id })) ?? [];
    const next: TrackerBundle = {
      initialDraws,
      initialOffset: initialDrawsResult.offset,
      initialError: initialDrawsResult.error,
      programNameOptions: filterOptionsResult.programNames ?? [],
      categoryOptions: filterOptionsResult.categories ?? [],
      categoriesByProgram: filterOptionsResult.categoriesByProgram ?? {},
    };
    setBundle(next);
    writeStash(next);
  }, []);

  useEffect(() => {
    void loadFresh();
  }, [loadFresh]);

  if (!bundle) {
    return <DrawTrackerSkeleton />;
  }

  return (
    <DrawTracker2Client
      initialDraws={bundle.initialDraws}
      initialOffset={bundle.initialOffset}
      initialError={bundle.initialError}
      programNameOptions={bundle.programNameOptions}
      categoryOptions={bundle.categoryOptions}
      categoriesByProgram={bundle.categoriesByProgram}
    />
  );
}
