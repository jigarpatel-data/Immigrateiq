"use client";

import Link from "next/link";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const calculators = [
  {
    title: "CRS Calculator",
    description: "Calculate your Comprehensive Ranking System score for Express Entry.",
    href: "/crs-calculator",
  },
  {
    title: "CRS AI Interview",
    description:
      "Premium conversational CRS interview — same questions as the form, with AI help when you get stuck.",
    href: "/crs-ai-calculator?mode=interview",
    premium: true,
  },
  {
    title: "Ontario Workforce Priority Stream",
    description:
      "Estimate your EOI points for the Ontario Workforce Priority stream (job offer or self-employed physician).",
    href: "/ontario-workforce-priority-calculator",
  },
  {
    title: "BC Skills Immigration",
    description:
      "Calculate your BC PNP Skills Immigration registration score (up to 200 points) across human capital and economic factors.",
    href: "/bc-skills-immigration-calculator",
  },
  {
    title: "BC Entrepreneur – Base",
    description:
      "Calculate your BC PNP Entrepreneur Immigration – Base stream registration score (up to 200 points) across self-declared and business concept factors.",
    href: "/bc-entrepreneur-base-calculator",
  },
  {
    title: "Manitoba PNP Calculator",
    description:
      "Choose Skilled Worker in Manitoba or Skilled Worker Overseas, check your entry eligibility, and calculate your 1,000-point MPNP EOI ranking score.",
    href: "/manitoba-eoi-calculator",
  },
  // Note: /ontario-workforce-priority-ai-calculator is kept intact but intentionally hidden from the hub.
];

export default function ScoreCalculatorPage() {
  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <p className="text-muted-foreground text-base leading-relaxed">
          Choose a calculator to estimate your immigration score.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {calculators.map((calc) => (
          <Card
            key={calc.title}
            className="hover:border-primary/50 hover:shadow-md transition-all cursor-pointer flex flex-col"
          >
            <Link href={calc.href}>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center gap-2 flex-wrap">
                  {calc.title}
                  {calc.premium ? (
                    <span className="text-xs font-normal rounded-md bg-primary/15 text-primary px-1.5 py-0.5">
                      Premium
                    </span>
                  ) : null}
                </CardTitle>
                <CardDescription className="text-sm leading-relaxed">
                  {calc.description}
                </CardDescription>
              </CardHeader>
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
