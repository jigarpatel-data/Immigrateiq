"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  CheckCircle,
  BarChart,
  Search,
  Bot,
  Calculator,
  Menu,
  ArrowUpRight,
} from "lucide-react";
import { Footer } from "@/components/footer";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";
import { TypedText } from "@/components/typed-text";
import { useAuth } from "@/hooks/use-auth";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

const sectionShell = "mx-auto max-w-7xl px-[5%] py-24 md:py-32";
const chapterHeading =
  "text-3xl font-semibold tracking-tight text-white md:text-4xl";
const chapterBody =
  "mt-4 max-w-[42ch] text-base leading-relaxed text-landing-muted";

const navLinks = [
  { href: "/#features", label: "Features" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#faq", label: "FAQ" },
] as const;

const testimonials = [
  {
    quote: "This app was a game-changer for my Express Entry application.",
    name: "Priya S.",
    role: "Express Entry applicant",
  },
  {
    quote: "The draw tracker is incredibly useful. Finally, all the info in one place!",
    name: "Omar A.",
    role: "PR pathway planner",
  },
  {
    quote: "I used the AI chatbot to clarify so many doubts. Highly recommended!",
    name: "Chen L.",
    role: "International graduate",
  },
];

const chapters = [
  {
    id: "score",
    title: "Know your score",
    description:
      "Run CRS and Ontario Workforce Priority scoring with clear breakdowns—so you know where you stand before you apply.",
    bullets: [
      "Eligibility checker with instant results",
      "CRS and OWPS calculators",
      "Save scores to your dashboard",
    ],
    mock: "score" as const,
  },
  {
    id: "track",
    title: "Track what matters",
    description:
      "Stay current on invitation rounds and program openings without digging through government sites.",
    bullets: [
      "Real-time draw tracker and cutoffs",
      "Immigration program tracker",
      "Historical draw context when you need it",
    ],
    mock: "draws" as const,
  },
  {
    id: "ask",
    title: "Ask anything",
    description:
      "Match your job to the right NOC, explore PGWP and SOWP options, and get plain-language answers from the AI assistant.",
    bullets: [
      "NOC finder for your occupation",
      "PGWP and SOWP program guidance",
      "AI chatbot for PR questions",
    ],
    mock: "chat" as const,
  },
];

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
];

const searchQueries = [
  "Find me NOC for retail sales associate...",
  "Find me PR draws for Dental Hygienist",
  "Find me PR pathway for Registered Nurse",
  "Search for programs, PR draws, NOCs...",
];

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
      className="landing-fade-in-delay-3 mt-10 w-full max-w-2xl mx-auto"
    >
      <div
        className={cn(
          "relative flex h-14 items-center rounded-full border bg-card/60 px-5 transition-colors duration-300",
          focused
            ? "border-accent/50"
            : "border-white/15 hover:border-white/25"
        )}
      >
        {showTypedPlaceholder && (
          <div className="pointer-events-none absolute left-5 right-16 overflow-hidden text-sm">
            <TypedText
              strings={searchQueries}
              typeSpeed={55}
              deleteSpeed={30}
              delayAfterTyping={2200}
              className="text-landing-muted whitespace-nowrap"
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
          className="relative z-10 flex-1 min-w-0 bg-transparent text-base text-foreground outline-none placeholder:text-landing-muted"
          aria-label="Ask an immigration question"
        />
        <Button
          type="submit"
          className="ml-2 shrink-0 rounded-md h-9 w-9"
          size="icon"
          variant="hexHighlight"
          aria-label="Search"
        >
          <ArrowUpRight className="h-4 w-4" />
        </Button>
      </div>
    </form>
  );
}

function ProductHeroMock() {
  return (
    <div className="landing-fade-in-delay-3 mx-auto mt-16 w-full max-w-4xl overflow-hidden rounded-2xl border border-white/10 bg-card text-left shadow-[0_24px_80px_-40px_hsl(0_0%_0%/0.8)]">
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-accent/40" />
        <span className="h-2.5 w-2.5 rounded-full bg-accent/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-accent" />
        <span className="ml-3 text-xs font-medium text-landing-muted">
          Next Stop · AI Assistant
        </span>
      </div>
      <div className="grid gap-0 md:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-4 p-5 md:p-6">
          <div className="rounded-xl bg-white/[0.04] px-4 py-3 text-sm text-landing-muted">
            What CRS score do I need for a healthcare draw?
          </div>
          <div className="rounded-xl border border-white/10 bg-background px-4 py-3 text-sm leading-relaxed text-white/90">
            Recent healthcare category draws have ranged around the mid-400s.
            Your saved CRS is{" "}
            <span className="font-semibold text-white">472</span>—you&apos;re
            competitively positioned. I can also check your NOC against the
            latest invitation rounds.
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <span className="rounded-full border border-white/15 px-3 py-1 text-xs text-landing-muted">
              Check my NOC
            </span>
            <span className="rounded-full border border-white/15 px-3 py-1 text-xs text-landing-muted">
              Open draw tracker
            </span>
          </div>
        </div>
        <div className="border-t border-white/10 bg-white/[0.03] p-5 md:border-l md:border-t-0 md:p-6">
          <p className="text-xs font-medium uppercase tracking-wider text-landing-muted">
            Saved score
          </p>
          <p className="mt-2 text-4xl font-semibold tracking-tight text-white">
            472
          </p>
          <p className="mt-1 text-sm text-landing-muted">CRS · Express Entry</p>
          <ul className="mt-6 space-y-2.5 text-sm text-landing-muted">
            <li className="flex items-center justify-between gap-3">
              <span>Core / human capital</span>
              <span className="font-medium text-white">460</span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span>Skill transferability</span>
              <span className="font-medium text-white">12</span>
            </li>
            <li className="flex items-center justify-between gap-3">
              <span>Additional points</span>
              <span className="font-medium text-white">0</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function ChapterMock({ kind }: { kind: "score" | "draws" | "chat" }) {
  if (kind === "score") {
    return (
      <div className="rounded-2xl border border-white/10 bg-card p-6 text-left">
        <div className="flex items-center gap-2 text-landing-muted">
          <Calculator className="h-5 w-5" />
          <span className="text-sm font-medium">Score preview</span>
        </div>
        <p className="mt-6 text-5xl font-semibold tracking-tight text-white">472</p>
        <p className="mt-1 text-sm text-landing-muted">CRS total</p>
        <div className="mt-6 space-y-2">
          <div className="h-2 rounded-full bg-white/10">
            <div className="h-2 w-[78%] rounded-full bg-landing-check" />
          </div>
          <p className="text-xs text-landing-muted">
            Competitive for recent category draws
          </p>
        </div>
      </div>
    );
  }

  if (kind === "draws") {
    return (
      <div className="rounded-2xl border border-white/10 bg-card p-6 text-left">
        <div className="flex items-center gap-2 text-landing-muted">
          <BarChart className="h-5 w-5" />
          <span className="text-sm font-medium">Latest draws</span>
        </div>
        <ul className="mt-6 space-y-4">
          {[
            { name: "Healthcare", score: "422", date: "Mar 12" },
            { name: "French proficiency", score: "410", date: "Mar 5" },
            { name: "CEC", score: "521", date: "Feb 26" },
          ].map((row) => (
            <li
              key={row.name}
              className="flex items-center justify-between border-b border-white/10 pb-3 last:border-0 last:pb-0"
            >
              <div>
                <p className="text-sm font-medium text-white">{row.name}</p>
                <p className="text-xs text-landing-muted">{row.date}</p>
              </div>
              <span className="text-sm font-semibold tabular-nums text-white">
                {row.score}
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-card p-6 text-left">
      <div className="flex items-center gap-2 text-landing-muted">
        <Bot className="h-5 w-5" />
        <span className="text-sm font-medium">AI + NOC</span>
      </div>
      <div className="mt-5 space-y-3">
        <div className="rounded-lg bg-white/[0.04] px-3 py-2 text-sm text-landing-muted">
          NOC for registered nurse?
        </div>
        <div className="rounded-lg border border-white/10 bg-background px-3 py-2 text-sm leading-relaxed text-white/90">
          <span className="font-medium text-white">31301</span> — Registered
          nurses and registered psychiatric nurses. Matches Express Entry and
          several PNP streams.
        </div>
        <div className="flex items-center gap-2 pt-1 text-xs text-landing-muted">
          <Search className="h-3.5 w-3.5" />
          Program eligibility linked
        </div>
      </div>
    </div>
  );
}

export function ClassicDarkLanding() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { user } = useAuth();

  const premiumCheckoutPath =
    "/signup/auth?redirect_to=checkout&plan=premium";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="fixed top-0 z-40 w-full header-glass text-foreground print:hidden landing-fade-in">
        <div className="mx-auto flex h-14 items-center justify-between px-[5%] max-w-7xl">
          <Link href="/" className="text-base text-foreground">
            <BrandMark />
          </Link>

          <nav className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-landing-muted transition-colors hover:text-white"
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
              className="text-landing-muted hover:text-white hover:bg-white/5"
            >
              <Link href="/signin/auth">Sign In</Link>
            </Button>
            <Button
              variant="hexHighlight"
              size="sm"
              asChild
              className="rounded-md px-5"
            >
              <Link href="/#pricing">Get Started</Link>
            </Button>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle compact showLabel={false} />
            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:bg-white/5"
                >
                  <Menu className="h-5 w-5" />
                  <span className="sr-only">Open menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent
                side="right"
                className="bg-background text-foreground border-border/40"
              >
                <nav className="mt-10 flex flex-col gap-6 text-base">
                  {navLinks.map((link) => (
                    <SheetClose asChild key={link.href}>
                      <Link
                        href={link.href}
                        className="font-medium text-landing-muted transition-colors hover:text-white"
                      >
                        {link.label}
                      </Link>
                    </SheetClose>
                  ))}
                  <SheetClose asChild>
                    <Link
                      href="/signin/auth"
                      className="font-medium text-landing-muted transition-colors hover:text-white"
                    >
                      Sign In
                    </Link>
                  </SheetClose>
                  <SheetClose asChild>
                    <Link
                      href="/#pricing"
                      className="font-medium text-white transition-colors hover:text-white/80"
                    >
                      Get Started
                    </Link>
                  </SheetClose>
                  <div className="pt-4 border-t border-white/10">
                    <ThemeToggle />
                  </div>
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main className="relative">
        {/* Hero */}
        <section className="relative overflow-hidden landing-hero-atmosphere pt-36 pb-20 md:pt-48 md:pb-28 text-center">
          <div className="relative z-10 mx-auto w-full max-w-7xl px-[5%]">
            <h1 className="landing-fade-in mx-auto max-w-4xl text-[clamp(2rem,5vw,3.5rem)] font-semibold tracking-tightest leading-[1.08] text-white">
              Next Stop: Canada
            </h1>
            <p className="landing-fade-in-delay-1 mt-4 text-lg font-medium tracking-tight text-landing-muted md:text-xl">
              Track draws. Check eligibility. Find your path.
            </p>
            <p className="landing-fade-in-delay-1 mt-5 mx-auto max-w-xl text-base text-landing-muted leading-relaxed">
              Your AI-powered PR planner—built to make immigration clearer,
              faster, and more transparent.
            </p>
            <div className="landing-fade-in-delay-2 mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" variant="hexHighlight" asChild className="rounded-md">
                <Link href="/#pricing">Get Started</Link>
              </Button>
              <Button
                size="lg"
                variant="hexOutline"
                asChild
                className="rounded-md"
              >
                <Link href="/#features">See how it works</Link>
              </Button>
            </div>
            <HeroSearch user={user} />
            <ProductHeroMock />
          </div>
        </section>

        {/* Trust strip */}
        <section
          id="social-proof"
          className="scroll-mt-20 border-t border-white/10"
        >
          <div className={`${sectionShell} py-16 md:py-20`}>
            <p className="text-center text-sm font-medium text-landing-muted">
              Trusted by people planning their path to Canada
            </p>
            <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-6">
              {testimonials.map((item) => (
                <blockquote
                  key={item.name}
                  className="border-t border-white/10 pt-5 text-left"
                >
                  <p className="text-base leading-relaxed text-white/90 tracking-tight">
                    “{item.quote}”
                  </p>
                  <footer className="mt-4 text-sm text-landing-muted">
                    <span className="font-medium text-white/80">
                      {item.name}
                    </span>
                    <span className="mx-1.5">·</span>
                    {item.role}
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>

        {/* Feature chapters */}
        <section id="features" className="scroll-mt-20 border-t border-white/10">
          <div className={sectionShell}>
            <div className="max-w-2xl text-left">
              <h2 className={chapterHeading}>A different way to plan PR</h2>
              <p className={`${chapterBody} max-w-xl`}>
                Score, track, and ask—in one workspace designed for clarity, not
                paperwork chaos.
              </p>
            </div>

            <div className="mt-16 space-y-20 md:mt-20 md:space-y-28">
              {chapters.map((chapter, index) => (
                <div
                  key={chapter.id}
                  id={chapter.id}
                  className={cn(
                    "grid items-center gap-10 md:grid-cols-2 md:gap-14",
                    index % 2 === 1 && "md:[&>*:first-child]:order-2"
                  )}
                >
                  <div className="text-left">
                    <h3 className="text-2xl font-semibold tracking-tight text-white md:text-3xl">
                      {chapter.title}
                    </h3>
                    <p className={chapterBody}>{chapter.description}</p>
                    <ul className="mt-6 space-y-3">
                      {chapter.bullets.map((bullet) => (
                        <li
                          key={bullet}
                          className="flex items-start gap-2.5 text-sm text-landing-muted"
                        >
                          <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-landing-check" />
                          {bullet}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <ChapterMock kind={chapter.mock} />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="scroll-mt-20 border-t border-white/10">
          <div className={sectionShell}>
            <div className="mx-auto max-w-2xl text-center">
              <h2 className={`${chapterHeading} text-center`}>
                Simple & transparent pricing
              </h2>
              <p className="mt-4 text-base leading-relaxed text-landing-muted">
                No hidden fees. Cancel any time.
              </p>
            </div>

            <div className="mt-14 mx-auto grid max-w-5xl grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
              <div className="flex flex-col rounded-2xl border border-white/10 bg-transparent p-8 text-left">
                <h3 className="text-xl font-semibold tracking-tight text-white">
                  Basic
                </h3>
                <p className="mt-1 text-sm text-landing-muted">
                  Get started with the essentials.
                </p>
                <p className="mt-8 text-3xl font-semibold tracking-tighter text-white md:text-4xl">
                  $1{" "}
                  <span className="text-base font-normal text-landing-muted">
                    / month
                  </span>
                </p>
                <ul className="mt-8 flex-1 space-y-3 text-landing-muted">
                  <li className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-landing-check shrink-0" />{" "}
                    Basic Score eligibility check
                  </li>
                  <li className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-landing-check shrink-0" />{" "}
                    Chatbot trial (3 days)
                  </li>
                  <li className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-landing-check shrink-0" />{" "}
                    Score calculator
                  </li>
                </ul>
                <Link
                  href="/signup/auth?redirect_to=checkout&plan=basic"
                  className="mt-8 block w-full"
                >
                  <Button className="w-full rounded-md" variant="hexOutline">
                    Get Basic
                  </Button>
                </Link>
              </div>

              <div className="relative flex flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-left">
                <h3 className="text-xl font-semibold tracking-tight text-white">
                  Premium
                </h3>
                <p className="mt-1 text-sm text-landing-muted">
                  Unlock the full suite of immigration tools.
                </p>
                <p className="mt-8 text-3xl font-semibold tracking-tighter text-white md:text-4xl">
                  $5{" "}
                  <span className="text-base font-normal text-landing-muted">
                    / month
                  </span>
                </p>
                <ul className="mt-8 flex-1 space-y-3 text-landing-muted">
                  <li className="text-sm font-medium text-white">
                    Everything from Basic plan +
                  </li>
                  <li className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-landing-check shrink-0" /> Draw
                    tracker
                  </li>
                  <li className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-landing-check shrink-0" />{" "}
                    Historical data
                  </li>
                  <li className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-landing-check shrink-0" />{" "}
                    Unlimited chatbot access
                  </li>
                  <li className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-landing-check shrink-0" /> Expert
                    booking discounts
                  </li>
                  <li className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-landing-check shrink-0" /> Credits
                    for AI chatbot
                  </li>
                </ul>
                <Link href={premiumCheckoutPath} className="mt-8 block w-full">
                  <Button variant="hexHighlight" className="w-full rounded-md">
                    Go Premium
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* About */}
        <section id="about" className="scroll-mt-20 border-t border-white/10">
          <div className={sectionShell}>
            <div className="mx-auto max-w-2xl text-left md:text-center">
              <h2 className={`${chapterHeading} md:text-center`}>About us</h2>
              <p className="mt-4 text-base leading-relaxed text-landing-muted md:mx-auto md:max-w-xl">
                We&apos;re immigrants ourselves. We built this app because the
                process was confusing, costly, and overwhelming. Our mission is
                simple:{" "}
                <span className="font-medium text-white">
                  make immigration easier, faster, and more transparent for
                  everyone.
                </span>
              </p>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="scroll-mt-20 border-t border-white/10">
          <div className={sectionShell}>
            <div className="mx-auto max-w-2xl">
              <h2 className={`${chapterHeading} text-center`}>
                Frequently asked questions
              </h2>
              <p className="mt-4 text-center text-base leading-relaxed text-landing-muted">
                Straight answers about how Next Stop works.
              </p>
              <Accordion type="single" collapsible className="mt-12 w-full">
                {faqData.map((faq, index) => (
                  <AccordionItem
                    key={index}
                    value={`item-${index}`}
                    className="border-white/10"
                  >
                    <AccordionTrigger className="text-left text-base font-medium text-white py-5 hover:no-underline">
                      {faq.question}
                    </AccordionTrigger>
                    <AccordionContent className="text-left text-landing-muted text-base leading-relaxed pb-5">
                      {faq.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section id="final-cta" className="border-t border-white/10">
          <div className={sectionShell}>
            <div className="mx-auto max-w-3xl text-center">
              <h2 className={`${chapterHeading} text-center`}>
                Start your PR journey today from $1/month
              </h2>
              <p className="mt-4 mx-auto max-w-xl text-base leading-relaxed text-landing-muted">
                Everything you need, in one place, at a price that makes sense.
              </p>
              <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
                <Button
                  size="lg"
                  variant="hexHighlight"
                  asChild
                  className="rounded-md"
                >
                  <Link href="/#pricing">Get Started</Link>
                </Button>
                <Button
                  size="lg"
                  variant="hexOutline"
                  asChild
                  className="rounded-md"
                >
                  <Link href="/#pricing">See pricing</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
