import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** Skeleton matching Draw Tracker layout (filters card + list area). */
export function DrawTrackerSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="lg:col-span-3 space-y-6">
          <Card className="shadow-lg">
            <CardHeader>
              <div className="space-y-4 pt-2">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-3">
                  <Skeleton className="h-10 w-10 shrink-0 rounded-md" />
                  <Skeleton className="h-10 flex-1 max-w-md rounded-md" />
                  <Skeleton className="h-10 w-28 rounded-md" />
                  <Skeleton className="h-10 w-24 rounded-md" />
                </div>
                <Skeleton className="h-4 w-full max-w-xl" />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-24 w-full rounded-lg" />
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
