"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { withAuth } from "@/hooks/use-auth";
import { PremiumContent } from "@/components/premium-content";
import { CrsAiInterviewChat } from "@/components/crs-ai-interview-chat";
import { ScoreCalculatorMasterRouter } from "@/components/score-calculator-master-router";
import { CalculatorEstimateDisclaimer } from "@/components/calculator-estimate-disclaimer";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2 } from "lucide-react";

function CrsAiCalculatorInner() {
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode") === "interview" ? "interview" : "router";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">CRS AI Interview</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Premium conversational CRS calculator — same questions as the classic form, with help when you get stuck.
          </p>
          <CalculatorEstimateDisclaimer className="mt-2" />
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/score-calculator">Back to hub</Link>
        </Button>
      </div>

      <PremiumContent>
        <Tabs defaultValue={mode} key={mode}>
          <TabsList>
            <TabsTrigger value="router">Choose calculator</TabsTrigger>
            <TabsTrigger value="interview">CRS interview</TabsTrigger>
          </TabsList>
          <TabsContent value="router" className="mt-4">
            <ScoreCalculatorMasterRouter />
          </TabsContent>
          <TabsContent value="interview" className="mt-4">
            <CrsAiInterviewChat />
          </TabsContent>
        </Tabs>
      </PremiumContent>
    </div>
  );
}

function CrsAiCalculatorPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      }
    >
      <CrsAiCalculatorInner />
    </Suspense>
  );
}

export default withAuth(CrsAiCalculatorPage);
