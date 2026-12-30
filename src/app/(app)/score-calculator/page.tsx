"use client";

import Link from "next/link";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const calculators: Array<{
  title: string;
  description: string;
  href: string;
  premium?: boolean;
}> = [
  {
    title: "CRS Calculator",
    description: "Calculate your Comprehensive Ranking System score for Express Entry.",
    href: "/crs-calculator",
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
  {
    title: "Saskatchewan PNP (SINP) Calculator",
    description:
      "Calculate your SINP International Skilled Worker score (out of 110 points; 60+ to qualify) for Express Entry, Occupations In-Demand, and Employment Offer.",
    href: "/saskatchewan-sinp-calculator",
  },
  {
    title: "Alberta PNP (AAIP) Calculator",
    description:
      "Calculate your AAIP Worker Expression of Interest (EOI) score out of 100 points across Human Capital (69) and Economic (31) factors.",
    href: "/alberta-eoi-calculator",
  },
  // Note: /crs-ai-calculator and /ontario-workforce-priority-ai-calculator are kept intact but intentionally hidden from the hub.
];

export default function ScoreCalculatorPage() {
  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Choose a calculator to estimate your immigration score.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {calculators.map((calc) => (
          <Card
            key={calc.title}
            className="editorial-card-lift hover:border-accent/50 transition-all cursor-pointer flex flex-col"
          >
            <Link href={calc.href} className="flex flex-1 flex-col">
              <CardHeader className="p-5 sm:p-6 space-y-2 flex-1">
                {calc.premium ? (
                  <div className="flex items-center justify-end gap-2">
                    <span className="text-[11px] font-mono uppercase tracking-[0.08em] rounded-full border border-accent/40 bg-accent/10 text-accent px-2 py-0.5 dark:font-body dark:normal-case dark:tracking-normal dark:rounded-md dark:border-transparent dark:bg-primary/15 dark:text-primary">
                      Premium
                    </span>
                  </div>
                ) : null}
                <CardTitle className="text-[15px] font-medium leading-snug tracking-[-0.01em] text-foreground dark:font-body">
                  {calc.title}
                </CardTitle>
                <CardDescription className="text-xs sm:text-[13px] leading-relaxed text-muted-foreground">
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
