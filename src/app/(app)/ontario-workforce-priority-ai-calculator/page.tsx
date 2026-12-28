"use client";

import Link from "next/link";
import { withAuth } from "@/hooks/use-auth";
import { PremiumContent } from "@/components/premium-content";
import { OwpsAiInterviewChat } from "@/components/owps-ai-interview-chat";
import { CalculatorEstimateDisclaimer } from "@/components/calculator-estimate-disclaimer";
import { Button } from "@/components/ui/button";

function OwpsAiCalculatorPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Ontario Workforce Priority AI Interview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Premium conversational EOI calculator — same scoring factors as the classic form,
            with help when you get stuck. Starts by asking how you are applying.
          </p>
          <CalculatorEstimateDisclaimer className="mt-2" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/ontario-workforce-priority-calculator">Classic form</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/score-calculator">Back to hub</Link>
          </Button>
        </div>
      </div>

      <PremiumContent>
        <OwpsAiInterviewChat />
      </PremiumContent>
    </div>
  );
}

export default withAuth(OwpsAiCalculatorPage);
