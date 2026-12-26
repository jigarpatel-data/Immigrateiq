import { Suspense } from "react";
import { ProgramFinderBootstrap } from "@/components/program-finder-bootstrap";
import { DrawTrackerSkeleton } from "@/components/draw-tracker-skeleton";

export default function ProgramFinderPage() {
  return (
    <Suspense fallback={<DrawTrackerSkeleton />}>
      <ProgramFinderBootstrap />
    </Suspense>
  );
}
