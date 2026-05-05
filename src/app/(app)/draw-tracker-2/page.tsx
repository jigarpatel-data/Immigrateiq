import {
  getSupabaseDraws,
  getSupabaseDistinctCategories,
  getSupabaseDistinctProgramNames,
} from "@/lib/supabase-draws";
import { DrawTracker2Client } from "@/components/draw-tracker-2-client";

async function DrawTracker2Page() {
  const [initialDrawsResult, programNamesResult, categoriesResult] = await Promise.all([
    getSupabaseDraws(),
    getSupabaseDistinctProgramNames(),
    getSupabaseDistinctCategories(),
  ]);

  const initialDraws = initialDrawsResult.draws?.map((d) => ({ ...d.fields, id: d.id })) ?? [];
  const initialOffset = initialDrawsResult.offset;
  const initialError = initialDrawsResult.error;

  return (
    <DrawTracker2Client
      initialDraws={initialDraws}
      initialOffset={initialOffset}
      initialError={initialError}
      programNameOptions={programNamesResult.values ?? []}
      categoryOptions={categoriesResult.values ?? []}
    />
  );
}

export default DrawTracker2Page;
