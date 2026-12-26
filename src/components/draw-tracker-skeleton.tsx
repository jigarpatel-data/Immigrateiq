import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Skeleton matching Draw Tracker single-column layout (toolbar card + table card + pagination). */
export function DrawTrackerSkeleton() {
  return (
    <div className="space-y-5">
      <Card className="border shadow-sm">
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Skeleton className="h-10 w-full rounded-md sm:w-28 sm:shrink-0" />
            <div className="flex flex-1 items-center gap-2">
              <Skeleton className="h-10 flex-1 rounded-md" />
              <Skeleton className="h-10 w-20 shrink-0 rounded-md" />
            </div>
            <Skeleton className="hidden h-9 w-36 shrink-0 rounded-lg sm:block" />
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border shadow-sm">
        <div className="flex items-center gap-4 border-b bg-muted/40 px-4 py-3">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-4 w-36" />
          <Skeleton className="hidden h-4 w-28 sm:block" />
          <Skeleton className="ml-auto h-4 w-14" />
          <Skeleton className="hidden h-4 w-20 md:block" />
        </div>
        <div className="divide-y">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3.5">
              <Skeleton className="h-4 w-20 shrink-0" />
              <Skeleton className="h-4 flex-1 max-w-[14rem]" />
              <Skeleton className="hidden h-5 w-24 rounded-full sm:block" />
              <Skeleton className="ml-auto h-4 w-12 shrink-0" />
              <Skeleton className="hidden h-4 w-14 shrink-0 md:block" />
              <Skeleton className="hidden h-8 w-8 shrink-0 rounded-md lg:block" />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3 border-t bg-muted/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-4 w-44" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-24 rounded-md" />
            <Skeleton className="h-8 w-44 rounded-md" />
          </div>
        </div>
      </Card>
    </div>
  );
}
