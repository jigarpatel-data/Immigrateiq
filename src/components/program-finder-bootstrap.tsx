"use client";

import { useCallback, useLayoutEffect, useState } from "react";
import { getProgramFinderFilterOptions } from "@/lib/supabase-program-finder";
import type { ProgramFinderFilterOptions } from "@/lib/program-finder-types";
import { ProgramFinderClient } from "@/components/program-finder-client";
import { DrawTrackerSkeleton } from "@/components/draw-tracker-skeleton";

type BootstrapBundle = {
  filterOptions: ProgramFinderFilterOptions;
  filterError?: string;
};

export function ProgramFinderBootstrap() {
  const [bundle, setBundle] = useState<BootstrapBundle | null>(null);

  const load = useCallback(async () => {
    const { options, error } = await getProgramFinderFilterOptions();
    setBundle({
      filterOptions: options ?? { programs: [], streamNames: [], categoryNames: [] },
      filterError: error,
    });
  }, []);

  useLayoutEffect(() => {
    void load();
  }, [load]);

  if (!bundle) {
    return <DrawTrackerSkeleton />;
  }

  return (
    <ProgramFinderClient
      filterOptions={bundle.filterOptions}
      filterError={bundle.filterError}
    />
  );
}
