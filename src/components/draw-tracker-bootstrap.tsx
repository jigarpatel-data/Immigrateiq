"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import type { Draw } from "@/lib/draw-types";
import {
  getSupabaseDraws,
  getSupabaseDistinctCategories,
  getSupabaseDistinctProgramNames,
} from "@/lib/supabase-draws";
import { DrawTracker2Client } from "@/components/draw-tracker-2-client";
import { DrawTrackerSkeleton } from "@/components/draw-tracker-skeleton";

const STASH_KEY = "immigrateiq:draw-tracker:v1";
const STASH_MAX_AGE_MS = 1000 * 60 * 60 * 24;

type StashPayload = {
  v: 1;
  savedAt: number;
  initialDraws: Draw[];
  initialOffset?: string;
  initialError?: string;
  programNameOptions: string[];
  categoryOptions: string[];
};

type TrackerBundle = {
  initialDraws: Draw[];
  initialOffset?: string;
  initialError?: string;
  programNameOptions: string[];
  categoryOptions: string[];
};

function readStash(): StashPayload | null {
  try {
    const raw = sessionStorage.getItem(STASH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StashPayload;
    if (parsed.v !== 1 || !Array.isArray(parsed.initialDraws)) return null;
    if (Date.now() - parsed.savedAt > STASH_MAX_AGE_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStash(bundle: TrackerBundle) {
  try {
    const full: StashPayload = {
      v: 1,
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
  const [dataKey, setDataKey] = useState(0);

  useLayoutEffect(() => {
    const s = readStash();
    if (s) {
      setBundle({
        initialDraws: s.initialDraws,
        initialOffset: s.initialOffset,
        initialError: s.initialError,
        programNameOptions: s.programNameOptions,
        categoryOptions: s.categoryOptions,
      });
    }
  }, []);

  const loadFresh = useCallback(async () => {
    const [initialDrawsResult, programNamesResult, categoriesResult] = await Promise.all([
      getSupabaseDraws(),
      getSupabaseDistinctProgramNames(),
      getSupabaseDistinctCategories(),
    ]);

    const initialDraws = initialDrawsResult.draws?.map((d) => ({ ...d.fields, id: d.id })) ?? [];
    const next: TrackerBundle = {
      initialDraws,
      initialOffset: initialDrawsResult.offset,
      initialError: initialDrawsResult.error,
      programNameOptions: programNamesResult.values ?? [],
      categoryOptions: categoriesResult.values ?? [],
    };
    setBundle(next);
    writeStash(next);
    setDataKey((k) => k + 1);
  }, []);

  useEffect(() => {
    void loadFresh();
  }, [loadFresh]);

  if (!bundle) {
    return <DrawTrackerSkeleton />;
  }

  return (
    <DrawTracker2Client
      key={dataKey}
      initialDraws={bundle.initialDraws}
      initialOffset={bundle.initialOffset}
      initialError={bundle.initialError}
      programNameOptions={bundle.programNameOptions}
      categoryOptions={bundle.categoryOptions}
    />
  );
}
