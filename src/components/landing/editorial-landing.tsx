"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart,
  Bot,
  Calculator,
  Check,
  Menu,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Footer } from "@/components/footer";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { TypedText } from "@/components/typed-text";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

const navLinks = [
  { href: "/#features", label: "Capabilities" },
  { href: "/#methodology", label: "Methodology" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
] as const;

const proofStats = [
  {
    figure: "8+",
    label: "Federal & provincial scoring calculators unified in one workspace.",
    source: "EXPRESS ENTRY · OINP · BC · MB · SK · AB",
  },
  {
    figure: "516",
    label: "2021 NOC unit groups indexed with TEER levels and eligibility mapping.",
    source: "STATISTICS CANADA · 2021 NOC & TEER",
  },
  {
    figure: "Live",
    label: "Tracked invitation rounds, minimum cutoffs, and historical draw context.",
    source: "IRCC & PROVINCIAL DRAW FEEDS",
  },
] as const;

const methodologySteps = [
  {
    step: "STEP 01",
    title: "Baseline your occupation",
    description:
      "Identify your exact 2021 NOC code, TEER classification, and wage tier in seconds.",
  },
  {
    step: "STEP 02",
    title: "Score every eligible pathway",
    description:
      "Calculate CRS alongside Ontario, BC, Manitoba, Saskatchewan, and Alberta PNP streams.",
  },
  {
    step: "STEP 03",
    title: "Model hypothetical gains",
    description:
      "Test language upgrades, French proficiency, or Canadian work experience before committing.",
  },
  {
    step: "STEP 04",
    title: "Monitor active draw rounds",
    description:
      "Filter live and historical draws by program, category, and occupation without government-site sprawl.",
  },
  {
    step: "STEP 05",
    title: "Interrogate requirements with AI",
    description:
      "Get plain-language answers grounded in your saved score, NOC duties, and current stream criteria.",
  },
  {
    step: "STEP 06",
    title: "Track milestones in one record",
    description:
      "Keep every score snapshot, target cutoff, and eligibility check organized on your personal dashboard.",
  },
] as const;

const timelineStages = [
  {
    label: "STAGE 01",
    title: "Profile & NOC Baseline",
    description:
      "Establish your verified 2021 NOC code, TEER tier, and primary pathway eligibility.",
  },
  {
    label: "STAGE 02",
    title: "Score & Scenario Modeling",
    description:
      "Save current CRS and provincial EOI totals alongside hypothetical improvement scenarios.",
  },
  {
    label: "STAGE 03",
    title: "Live Draw Alignment",
    description:
      "Compare your standing against recent general and category-based invitation cutoffs.",
  },
  {
    label: "STAGE 04",
    title: "Submission Confidence",
    description:
      "Move forward with clarity—independently or paired with a licensed immigration consultant.",
  },
] as const;

const testimonials = [
  {
    quote: "This app was a game-changer for my Express Entry application.",
    name: "Priya S.",
    role: "EXPRESS ENTRY APPLICANT",
  },
  {
    quote:
      "The draw tracker is incredibly useful. Finally, all the info in one place!",
    name: "Omar A.",
    role: "PR PATHWAY PLANNER",
  },
  {
    quote:
      "I used the AI chatbot to clarify so many doubts. Highly recommended!",
    name: "Chen L.",
    role: "INTERNATIONAL GRADUATE",
  },
] as const;

const faqData = [
  {
    question: "Is this legal advice?",
    answer:
      "No, this is an information tool to guide your journey. We are not lawyers or licensed immigration consultants. Always consult with a professional for legal advice.",
  },
  {
    question: "Do I need a consultant?",
    answer:
      "Our app shows you pathways and provides powerful tools. You can choose to handle the process yourself or book expert help when you need it.",
  },
  {
    question: "What makes this different?",
    answer:
      "We combine real-time immigration data, AI guidance, and personalized tools — all in one place, designed to be simple, transparent, and affordable.",
  },
] as const;

const searchQueries = [
  "Find me NOC for retail sales associate...",
  "Find me PR draws for Dental Hygienist",
  "Find me PR pathway for Registered Nurse",
  "Search for programs, PR draws, NOCs...",
];

const inquiryTopics = [
  "Express Entry & CRS",
  "NOC & TEER Lookup",
  "Provincial Nominee Programs",
  "Recent Draw Cutoffs",
] as const;

function SectionEyebrow({
  label,
  inverted = false,
}: {
  label: string;
  inverted?: boolean;
}) {
  return (
    <div className="inline-flex items-center justify-center gap-3.5">
      <span
        className={cn(
          "h-px w-8 sm:w-10",
          inverted ? "bg-anchor-accent/60" : "bg-accent/55"
        )}
        aria-hidden="true"
      />
      <span
        className={cn(
          "font-mono text-[11px] font-medium uppercase tracking-[0.2em]",
          inverted ? "text-anchor-muted" : "text-muted-foreground"
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          "h-px w-8 sm:w-10",
          inverted ? "bg-anchor-accent/60" : "bg-accent/55"
        )}
        aria-hidden="true"
      />
    </div>
  );
}

function HeroSearch({ user }: { user: import("firebase/auth").User | null }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    if (user) {
      router.push(`/chatbot?q=${encodeURIComponent(q)}`);
    } else {
      router.push(`/signin/auth?redirect_to=chatbot&q=${encodeURIComponent(q)}`);
    }
  };

  const showTypedPlaceholder = !query && !focused;

  return (
    <form
      onSubmit={handleSubmit}
      className="landing-fade-in-delay-3 mx-auto mt-10 w-full max-w-2xl"
    >
      <div
        className={cn(
          "relative flex h-14 items-center rounded-full border bg-card px-5 shadow-editorial transition-colors duration-200",
          focused ? "border-accent" : "border-border hover:border-foreground/25"
        )}
      >
        {showTypedPlaceholder && (
          <div className="pointer-events-none absolute left-5 right-24 overflow-hidden text-left text-sm">
            <TypedText
              strings={searchQueries}
              typeSpeed={55}
              deleteSpeed={30}
              delayAfterTyping={2200}
              className="whitespace-nowrap text-muted-foreground"
            />
          </div>
        )}
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={focused ? "Ask about NOCs, draws, or pathways…" : ""}
          className="relative z-10 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
          aria-label="Ask an immigration question"
        />
        <Button
          type="submit"
          size="sm"
          variant="editorialPrimary"
          className="ml-2 h-9 shrink-0 px-4"
        >
          <span>Ask</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}

function ProductHeroPreview() {
  return (
    <div className="landing-fade-in-delay-3 mx-auto mt-16 w-full max-w-4xl overflow-hidden rounded-2xl border border-border bg-card text-left shadow-editorial">
      <div className="flex items-center justify-between border-b border-border bg-surface-tint/60 px-5 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-border" />
          <span className="h-2 w-2 rounded-full bg-border" />
          <span className="h-2 w-2 rounded-full bg-accent/70" />
          <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Next Stop · AI Advisory Brief
          </span>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground tabular-nums">
          CRS · 472
        </span>
      </div>

      <div className="grid gap-0 md:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-4 p-6 md:p-8">
          <div className="rounded-xl bg-surface-tint/80 px-4 py-3 text-sm text-foreground/85">
            What CRS score do I need for a healthcare draw?
          </div>
          <div className="rounded-xl border border-border bg-background/60 px-4 py-4 text-sm leading-relaxed text-foreground/90">
            Recent healthcare category draws have ranged around the mid-400s.
            Your saved CRS is{" "}
            <span className="font-medium text-foreground tabular-nums">472</span>
            —you&apos;re competitively positioned. I can also check your NOC
            against the latest invitation rounds.
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <span className="rounded-full border border-border bg-card px-3 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
              Check my NOC
            </span>
            <span className="rounded-full border border-border bg-card px-3 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
              Open draw tracker
            </span>
          </div>
        </div>

        <div className="border-t border-border bg-surface-tint/55 p-6 md:border-l md:border-t-0 md:p-8">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Express Entry · CRS Profile
          </p>
          <p className="mt-3 font-serif text-6xl font-normal leading-none tracking-[-0.03em] text-foreground tabular-nums">
            472
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Saved comprehensive ranking score
          </p>
          <ul className="mt-7 space-y-3 border-t border-border pt-5 text-sm">
            <li className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Core / human capital</span>
              <span className="font-mono text-xs font-medium text-foreground tabular-nums">
                460
              </span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Skill transferability</span>
              <span className="font-mono text-xs font-medium text-foreground tabular-nums">
                12
              </span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Additional points</span>
              <span className="font-mono text-xs font-medium text-foreground tabular-nums">
                0
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function QuickStartForm({
  user,
}: {
  user: import("firebase/auth").User | null;
}) {
  const router = useRouter();
  const [topic, setTopic] = useState<string>(inquiryTopics[0]);
  const [question, setQuestion] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = question.trim() || `Help me understand ${topic} for Canada PR.`;
    if (user) {
      router.push(`/chatbot?q=${encodeURIComponent(prompt)}`);
    } else {
      router.push(
        `/signin/auth?redirect_to=chatbot&q=${encodeURIComponent(prompt)}`
      );
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-anchor-border bg-anchor-foreground/[0.04] p-6 md:p-8"
    >
      <p className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-anchor-muted">
        Direct Question · AI Assistant
      </p>
      <div className="mt-5 space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="cta-topic"
            className="block font-mono text-[10px] uppercase tracking-[0.14em] text-anchor-muted"
          >
            Focus area
          </label>
          <select
            id="cta-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="flex h-11 w-full rounded-xl border border-anchor-border bg-anchor px-3.5 text-sm text-anchor-foreground outline-none transition-colors focus:border-anchor-accent"
          >
            {inquiryTopics.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="cta-question"
            className="block font-mono text-[10px] uppercase tracking-[0.14em] text-anchor-muted"
          >
            Your question
          </label>
          <textarea
            id="cta-question"
            rows={3}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Am I competitive for healthcare category draws with CRS 472?"
            className="flex w-full resize-none rounded-xl border border-anchor-border bg-anchor px-3.5 py-2.5 text-sm text-anchor-foreground placeholder:text-anchor-muted/60 outline-none transition-colors focus:border-anchor-accent"
          />
        </div>

        <Button
          type="submit"
          variant="editorialInverted"
          size="lg"
          className="w-full"
        >
          <span>Continue to Assistant</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>

        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-anchor-muted">
          Free account or sign-in required to save threads
        </p>
      </div>
    </form>
  );
}

export function EditorialLanding() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { user } = useAuth();

  const premiumCheckoutPath = "/signup/auth?redirect_to=checkout&plan=premium";

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Slim Dark Utility Bar */}
      <div className="border-b border-anchor-border bg-anchor text-anchor-foreground print:hidden">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-4 px-[5%] font-mono text-[10px] uppercase tracking-[0.16em]">
          <span className="truncate text-anchor-muted">
            Canada · Express Entry &amp; PNP Intelligence
          </span>
          <div className="hidden items-center gap-5 text-anchor-muted sm:flex">
            <Link
              href="/draw-tracker"
              className="transition-colors hover:text-anchor-foreground"
            >
              Draw Tracker
            </Link>
            <Link
              href="/score-calculator"
              className="transition-colors hover:text-anchor-foreground"
            >
              Score Calculator
            </Link>
            <Link
              href="/signin/auth"
              className="transition-colors hover:text-anchor-foreground"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>

      {/* Sticky Translucent Header */}
      <header className="sticky top-0 z-40 w-full header-glass print:hidden">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-[5%]">
          <Link href="/" className="inline-flex items-center">
            <BrandMark showTagline />
          </Link>

          <nav className="hidden items-center gap-8 md:flex">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <ThemeToggle compact />
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Link href="/signin/auth">Sign In</Link>
            </Button>
            <Button variant="editorialPrimary" size="sm" asChild className="px-5">
              <Link href="/#pricing">
                <span>Get Started</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle compact showLabel={false} />
            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full text-foreground hover:bg-muted"
                >
                  <Menu className="h-5 w-5" />
                  <span className="sr-only">Open menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent
                side="right"
                className="border-border bg-background text-foreground"
              >
                <div className="mt-4">
                  <BrandMark showTagline />
                </div>
                <nav className="mt-10 flex flex-col gap-5 text-base">
                  {navLinks.map((link) => (
                    <SheetClose asChild key={link.href}>
                      <Link
                        href={link.href}
                        className="font-serif text-xl font-normal text-foreground transition-colors hover:text-accent"
                      >
                        {link.label}
                      </Link>
                    </SheetClose>
                  ))}
                  <SheetClose asChild>
                    <Link
                      href="/signin/auth"
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Sign In
                    </Link>
                  </SheetClose>
                  <div className="pt-4 border-t border-border flex flex-col gap-3">
                    <SheetClose asChild>
                      <Button variant="editorialPrimary" asChild className="w-full">
                        <Link href="/#pricing">
                          <span>Get Started</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </Button>
                    </SheetClose>
                    <ThemeToggle className="w-fit" />
                  </div>
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main className="relative">
        {/* Band 1 — Hero Chapter */}
        <section className="relative border-b border-border bg-background editorial-grid-bg py-20 md:py-28">
          <div className="mx-auto max-w-7xl px-[5%] text-center">
            <div className="landing-fade-in">
              <SectionEyebrow label="Canadian Permanent Residence Intelligence" />
            </div>

            <h1 className="landing-fade-in-delay-1 mx-auto mt-8 max-w-4xl font-serif text-[clamp(2.5rem,5.4vw,4.35rem)] font-normal leading-[1.06] tracking-[-0.025em] text-foreground [text-wrap:balance]">
              A clearer path to{" "}
              <span className="italic text-accent">Canadian</span> permanent
              residence.
            </h1>

            <p className="landing-fade-in-delay-1 mx-auto mt-6 max-w-[54ch] text-base leading-relaxed text-muted-foreground md:text-[17px]">
              Track federal and provincial draws, calculate exact CRS and PNP
              scores, and navigate 2021 NOC eligibility in one calm, transparent
              workspace.
            </p>

            <div className="landing-fade-in-delay-2 mt-9 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" variant="editorialPrimary" asChild>
                <Link href="/#pricing">
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button size="lg" variant="editorialOutline" asChild>
                <Link href="/#features">Explore Capabilities</Link>
              </Button>
            </div>

            <HeroSearch user={user} />
            <ProductHeroPreview />
          </div>
        </section>

        {/* Band 2 — Dark Anchor Proof & Benchmark Strip */}
        <section className="border-b border-anchor-border bg-anchor text-anchor-foreground editorial-grid-bg-dark">
          <div className="mx-auto max-w-7xl px-[5%] py-16 md:py-20">
            <div className="grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-8">
              {proofStats.map((stat) => (
                <div
                  key={stat.source}
                  className="flex flex-col justify-between border-t border-anchor-border pt-6 md:border-l md:border-t-0 md:pl-8 md:pt-0 md:first:border-l-0 md:first:pl-0"
                >
                  <div>
                    <p className="font-serif text-5xl font-normal leading-none tracking-[-0.025em] text-anchor-foreground tabular-nums md:text-6xl">
                      {stat.figure}
                    </p>
                    <p className="mt-4 max-w-[30ch] text-sm leading-relaxed text-anchor-muted">
                      {stat.label}
                    </p>
                  </div>
                  <p className="mt-6 border-t border-anchor-border/80 pt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-anchor-accent">
                    {stat.source}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Band 3 — Capabilities Chapter with Pill Segmented Tabs */}
        <section id="features" className="scroll-mt-20 border-b border-border bg-card">
          <div className="mx-auto max-w-7xl px-[5%] py-24 md:py-32">
            <div className="mx-auto max-w-2xl text-center">
              <SectionEyebrow label="Capabilities" />
              <h2 className="mt-6 font-serif text-3xl font-normal leading-[1.12] tracking-[-0.02em] text-foreground md:text-5xl [text-wrap:balance]">
                Three disciplines, one calm{" "}
                <span className="italic text-accent">workspace.</span>
              </h2>
              <p className="mx-auto mt-4 max-w-[52ch] text-base leading-relaxed text-muted-foreground">
                Score, track, and ask without juggling spreadsheets, outdated
                forums, or fragmented government portals.
              </p>
            </div>

            <Tabs defaultValue="score" className="mt-14">
              <div className="flex justify-center">
                <TabsList className="h-auto flex-wrap justify-center gap-1 rounded-full border border-border bg-surface-tint p-1">
                  <TabsTrigger
                    value="score"
                    className="rounded-full px-5 py-2 text-xs sm:text-sm"
                  >
                    Score Intelligence
                  </TabsTrigger>
                  <TabsTrigger
                    value="draws"
                    className="rounded-full px-5 py-2 text-xs sm:text-sm"
                  >
                    Draw &amp; Program Tracking
                  </TabsTrigger>
                  <TabsTrigger
                    value="ai"
                    className="rounded-full px-5 py-2 text-xs sm:text-sm"
                  >
                    AI &amp; NOC Guidance
                  </TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="score" className="mt-12">
                <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-2 md:gap-14">
                  <div className="text-left">
                    <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
                      MODULE 01 · SCORING
                    </p>
                    <h3 className="mt-3 font-serif text-3xl font-normal tracking-[-0.02em] text-foreground">
                      Know your score with full transparency
                    </h3>
                    <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-muted-foreground">
                      Run Express Entry CRS, Ontario Workforce Priority, BC,
                      Manitoba, Saskatchewan, and Alberta scoring with clear
                      factor-by-factor breakdowns.
                    </p>
                    <ul className="mt-6 space-y-3">
                      {[
                        "Eligibility checker with instant point breakdowns",
                        "Federal CRS, OWPS, BC, MB, SK, and AB calculators",
                        "Save current and hypothetical scores to your dashboard",
                      ].map((bullet) => (
                        <li
                          key={bullet}
                          className="flex items-start gap-2.5 text-sm text-foreground/85"
                        >
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      variant="editorialOutline"
                      size="sm"
                      asChild
                      className="mt-8"
                    >
                      <Link href="/score-calculator">
                        <span>Open Calculators</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>

                  <div className="rounded-2xl border border-border bg-background p-7 shadow-editorial">
                    <div className="flex items-center justify-between border-b border-border pb-4">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calculator className="h-4 w-4 text-accent" />
                        <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                          CRS Score Preview
                        </span>
                      </div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        EE · 2026
                      </span>
                    </div>
                    <p className="mt-7 font-serif text-6xl font-normal leading-none tracking-[-0.03em] text-foreground tabular-nums">
                      472
                    </p>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Comprehensive Ranking System total
                    </p>
                    <div className="mt-7 space-y-2.5">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-tint">
                        <div className="h-full w-[78%] rounded-full bg-accent" />
                      </div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        Competitive for recent category draws
                      </p>
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="draws" className="mt-12">
                <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-2 md:gap-14">
                  <div className="text-left">
                    <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
                      MODULE 02 · TRACKING
                    </p>
                    <h3 className="mt-3 font-serif text-3xl font-normal tracking-[-0.02em] text-foreground">
                      Track what actually moves the needle
                    </h3>
                    <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-muted-foreground">
                      Stay current on invitation rounds, cutoffs, and program
                      eligibility lists without digging across scattered
                      provincial bulletins.
                    </p>
                    <ul className="mt-6 space-y-3">
                      {[
                        "Live draw tracker with category & NOC filters",
                        "Curated immigration program tracker",
                        "Historical round cutoffs for clear trend context",
                      ].map((bullet) => (
                        <li
                          key={bullet}
                          className="flex items-start gap-2.5 text-sm text-foreground/85"
                        >
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      variant="editorialOutline"
                      size="sm"
                      asChild
                      className="mt-8"
                    >
                      <Link href="/draw-tracker">
                        <span>View Draw Tracker</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>

                  <div className="rounded-2xl border border-border bg-background p-7 shadow-editorial">
                    <div className="flex items-center justify-between border-b border-border pb-4">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <BarChart className="h-4 w-4 text-accent" />
                        <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                          Recent Invitation Rounds
                        </span>
                      </div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        MIN. CRS
                      </span>
                    </div>
                    <ul className="mt-4 divide-y divide-border">
                      {[
                        { name: "Healthcare occupations", score: "422", date: "MAR 12" },
                        { name: "French-language proficiency", score: "410", date: "MAR 05" },
                        { name: "Canadian Experience Class", score: "521", date: "FEB 26" },
                      ].map((row) => (
                        <li
                          key={row.name}
                          className="flex items-center justify-between py-4"
                        >
                          <div>
                            <p className="text-sm font-medium text-foreground">
                              {row.name}
                            </p>
                            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground tabular-nums">
                              {row.date}
                            </p>
                          </div>
                          <span className="font-serif text-2xl font-normal text-foreground tabular-nums">
                            {row.score}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="ai" className="mt-12">
                <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-2 md:gap-14">
                  <div className="text-left">
                    <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
                      MODULE 03 · ADVISORY AI
                    </p>
                    <h3 className="mt-3 font-serif text-3xl font-normal tracking-[-0.02em] text-foreground">
                      Ask anything in plain language
                    </h3>
                    <p className="mt-4 max-w-[46ch] text-base leading-relaxed text-muted-foreground">
                      Match your real-world job duties to the right 2021 NOC,
                      compare PR streams, and resolve eligibility questions with
                      context-aware AI.
                    </p>
                    <ul className="mt-6 space-y-3">
                      {[
                        "NOC 2021 finder mapped to your actual duties",
                        "Express Entry and PNP pathway comparisons",
                        "AI assistant for PR & eligibility questions",
                      ].map((bullet) => (
                        <li
                          key={bullet}
                          className="flex items-start gap-2.5 text-sm text-foreground/85"
                        >
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                    <Button
                      variant="editorialOutline"
                      size="sm"
                      asChild
                      className="mt-8"
                    >
                      <Link href="/chatbot">
                        <span>Open AI Assistant</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>

                  <div className="rounded-2xl border border-border bg-background p-7 shadow-editorial">
                    <div className="flex items-center justify-between border-b border-border pb-4">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Bot className="h-4 w-4 text-accent" />
                        <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                          AI + NOC Lookup
                        </span>
                      </div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        TEER 1
                      </span>
                    </div>
                    <div className="mt-5 space-y-3">
                      <div className="rounded-xl bg-surface-tint px-3.5 py-2.5 text-sm text-foreground/80">
                        NOC for registered nurse?
                      </div>
                      <div className="rounded-xl border border-border bg-card px-4 py-3.5 text-sm leading-relaxed text-foreground/90">
                        <span className="font-mono text-xs font-medium text-accent tabular-nums">
                          31301
                        </span>{" "}
                        — Registered nurses and registered psychiatric nurses.
                        Qualifies for Express Entry healthcare category rounds
                        and multiple provincial streams.
                      </div>
                      <div className="flex items-center gap-2 pt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        <Search className="h-3 w-3 text-accent" />
                        <span>Program eligibility linked</span>
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </section>

        {/* Band 4 — Numbered Methodology Grid (STEP 01–06) */}
        <section
          id="methodology"
          className="scroll-mt-20 border-b border-border bg-surface-tint"
        >
          <div className="mx-auto max-w-7xl px-[5%] py-24 md:py-32">
            <div className="mx-auto max-w-2xl text-center">
              <SectionEyebrow label="Methodology" />
              <h2 className="mt-6 font-serif text-3xl font-normal leading-[1.12] tracking-[-0.02em] text-foreground md:text-5xl [text-wrap:balance]">
                From initial assessment to{" "}
                <span className="italic text-accent">invitation.</span>
              </h2>
              <p className="mx-auto mt-4 max-w-[52ch] text-base leading-relaxed text-muted-foreground">
                A disciplined six-step workflow designed to replace guesswork
                with verifiable checkpoints.
              </p>
            </div>

            <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {methodologySteps.map((item) => (
                <div
                  key={item.step}
                  className="flex flex-col rounded-2xl border border-border bg-card p-7 shadow-editorial editorial-card-lift"
                >
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-accent tabular-nums">
                    {item.step}
                  </span>
                  <h3 className="mt-4 font-serif text-2xl font-normal leading-snug tracking-[-0.015em] text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Band 5 — Minimal Vertical Timeline + Editorial Pull-Quotes */}
        <section
          id="social-proof"
          className="scroll-mt-20 border-b border-border bg-background"
        >
          <div className="mx-auto max-w-7xl px-[5%] py-24 md:py-32">
            <div className="mx-auto max-w-3xl">
              <div className="text-center">
                <SectionEyebrow label="Applicant Cadence" />
                <h2 className="mt-6 font-serif text-3xl font-normal leading-[1.12] tracking-[-0.02em] text-foreground md:text-5xl [text-wrap:balance]">
                  Built for every stage of your{" "}
                  <span className="italic text-accent">application.</span>
                </h2>
              </div>

              <ol className="relative mt-14 ml-2 border-l border-border pl-8 space-y-10">
                {timelineStages.map((stage) => (
                  <li key={stage.label} className="relative">
                    <span
                      className="absolute -left-[37px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-accent"
                      aria-hidden="true"
                    />
                    <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-muted-foreground tabular-nums">
                      {stage.label}
                    </p>
                    <h3 className="mt-1.5 font-serif text-2xl font-normal tracking-[-0.015em] text-foreground">
                      {stage.title}
                    </h3>
                    <p className="mt-2 max-w-[54ch] text-sm leading-relaxed text-muted-foreground">
                      {stage.description}
                    </p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-24 border-t border-border pt-20">
              <div className="text-center">
                <SectionEyebrow label="Reader Notes" />
              </div>
              <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-10">
                {testimonials.map((item) => (
                  <blockquote
                    key={item.name}
                    className="flex flex-col justify-between border-t border-border pt-6 text-left"
                  >
                    <p className="font-serif text-xl italic font-normal leading-relaxed text-foreground">
                      “{item.quote}”
                    </p>
                    <footer className="mt-6 flex items-center justify-between gap-3 border-t border-border/70 pt-3">
                      <span className="text-sm font-medium text-foreground">
                        {item.name}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        {item.role}
                      </span>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Band 6 — Pricing Chapter */}
        <section id="pricing" className="scroll-mt-20 border-b border-border bg-card">
          <div className="mx-auto max-w-7xl px-[5%] py-24 md:py-32">
            <div className="mx-auto max-w-2xl text-center">
              <SectionEyebrow label="Membership" />
              <h2 className="mt-6 font-serif text-3xl font-normal leading-[1.12] tracking-[-0.02em] text-foreground md:text-5xl [text-wrap:balance]">
                Simple, transparent{" "}
                <span className="italic text-accent">access.</span>
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                No hidden fees. Cancel any time.
              </p>
            </div>

            <div className="mx-auto mt-14 grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
              {/* Basic Card */}
              <div className="flex flex-col rounded-2xl border border-border bg-background/60 p-8 text-left shadow-editorial editorial-card-lift">
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
                  Tier 01 · Essential
                </span>
                <h3 className="mt-3 font-serif text-3xl font-normal tracking-[-0.02em] text-foreground">
                  Basic
                </h3>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  Get started with the essentials.
                </p>
                <div className="mt-8 flex items-baseline gap-1.5 border-y border-border py-5">
                  <span className="font-serif text-5xl font-normal tracking-[-0.03em] text-foreground tabular-nums">
                    $1
                  </span>
                  <span className="font-mono text-xs uppercase tracking-[0.12em] text-muted-foreground">
                    / month
                  </span>
                </div>
                <ul className="mt-7 flex-1 space-y-3.5 text-sm text-muted-foreground">
                  {[
                    "Basic Score eligibility check",
                    "Chatbot trial (3 days)",
                    "Score calculator",
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/signup/auth?redirect_to=checkout&plan=basic"
                  className="mt-9 block w-full"
                >
                  <Button variant="editorialOutline" size="lg" className="w-full">
                    <span>Get Basic</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
              </div>

              {/* Premium Card — Flagship Inverted Dark Anchor */}
              <div className="flex flex-col rounded-2xl border border-anchor-border bg-anchor p-8 text-left text-anchor-foreground shadow-editorial editorial-grid-bg-dark editorial-card-lift">
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-anchor-accent">
                  Recommended · Tier 02
                </span>
                <h3 className="mt-3 font-serif text-3xl font-normal tracking-[-0.02em] text-anchor-foreground">
                  Premium
                </h3>
                <p className="mt-1.5 text-sm text-anchor-muted">
                  Unlock the full suite of immigration tools.
                </p>
                <div className="mt-8 flex items-baseline gap-1.5 border-y border-anchor-border py-5">
                  <span className="font-serif text-5xl font-normal tracking-[-0.03em] text-anchor-foreground tabular-nums">
                    $5
                  </span>
                  <span className="font-mono text-xs uppercase tracking-[0.12em] text-anchor-muted">
                    / month
                  </span>
                </div>
                <ul className="mt-7 flex-1 space-y-3.5 text-sm text-anchor-muted">
                  <li className="font-medium text-anchor-foreground">
                    Everything from Basic plan +
                  </li>
                  {[
                    "Draw tracker",
                    "Historical data",
                    "Unlimited chatbot access",
                    "Expert booking discounts",
                    "Credits for AI chatbot",
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-anchor-accent" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
                <Link href={premiumCheckoutPath} className="mt-9 block w-full">
                  <Button variant="editorialInverted" size="lg" className="w-full">
                    <span>Go Premium</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Band 7 — Mission Pull-Quote */}
        <section
          id="about"
          className="scroll-mt-20 border-b border-border bg-surface-tint"
        >
          <div className="mx-auto max-w-4xl px-[5%] py-24 text-center md:py-32">
            <SectionEyebrow label="Our Mission" />
            <blockquote className="mt-8 font-serif text-2xl italic font-normal leading-[1.4] tracking-[-0.015em] text-foreground md:text-[2.15rem] [text-wrap:balance]">
              “We&apos;re immigrants ourselves. We built Next Stop because the
              process was confusing, costly, and overwhelming—our mission is to
              make Canadian immigration clearer, faster, and more transparent
              for everyone.”
            </blockquote>
            <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
              Next Stop · Founded for Applicants
            </p>
          </div>
        </section>

        {/* Band 8 — FAQ Chapter */}
        <section id="faq" className="scroll-mt-20 bg-background">
          <div className="mx-auto max-w-7xl px-[5%] py-24 md:py-32">
            <div className="mx-auto max-w-2xl">
              <div className="text-center">
                <SectionEyebrow label="Questions" />
                <h2 className="mt-6 font-serif text-3xl font-normal leading-[1.12] tracking-[-0.02em] text-foreground md:text-5xl [text-wrap:balance]">
                  Frequently asked{" "}
                  <span className="italic text-accent">questions.</span>
                </h2>
                <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                  Straight answers about how Next Stop works.
                </p>
              </div>
              <Accordion type="single" collapsible className="mt-12 w-full">
                {faqData.map((faq, index) => (
                  <AccordionItem
                    key={index}
                    value={`item-${index}`}
                    className="border-border"
                  >
                    <AccordionTrigger className="py-5 text-left font-serif text-xl font-normal text-foreground hover:no-underline">
                      {faq.question}
                    </AccordionTrigger>
                    <AccordionContent className="pb-6 text-left text-base leading-relaxed text-muted-foreground">
                      {faq.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </div>
        </section>

        {/* Band 9 — Rounded Dark Anchor Final CTA Container */}
        <section id="final-cta" className="bg-background pb-24">
          <div className="mx-auto max-w-7xl px-[5%]">
            <div className="overflow-hidden rounded-3xl border border-anchor-border bg-anchor p-8 text-anchor-foreground shadow-editorial editorial-grid-bg-dark md:p-14">
              <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
                <div className="text-left">
                  <SectionEyebrow label="Begin Today" inverted />
                  <h2 className="mt-6 font-serif text-3xl font-normal leading-[1.08] tracking-[-0.025em] text-anchor-foreground md:text-5xl [text-wrap:balance]">
                    Start your Canadian PR plan{" "}
                    <span className="italic text-anchor-accent">today.</span>
                  </h2>
                  <p className="mt-5 max-w-[46ch] text-base leading-relaxed text-anchor-muted">
                    Everything you need to evaluate your eligibility, track
                    official invitation rounds, and ask questions with
                    confidence—at a price that respects your journey.
                  </p>
                  <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 border-t border-anchor-border pt-5 font-mono text-[10px] uppercase tracking-[0.16em] text-anchor-muted tabular-nums">
                    <span>Plans from $1/month</span>
                    <span>Cancel anytime</span>
                    <span>Federal &amp; PNP coverage</span>
                  </div>
                  <div className="mt-8 flex flex-wrap items-center gap-3">
                    <Button variant="editorialInverted" size="lg" asChild>
                      <Link href="/#pricing">
                        <span>Get Started</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="lg"
                      asChild
                      className="rounded-full border border-anchor-border text-anchor-foreground hover:bg-anchor-foreground/10"
                    >
                      <Link href="/signin/auth">Sign In</Link>
                    </Button>
                  </div>
                </div>

                <QuickStartForm user={user} />
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
