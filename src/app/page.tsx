
"use client";

import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { CheckCircle, BarChart, Search, Bot, BookUser, Star, Menu, ArrowUpRight, Loader2 } from "lucide-react";
import placeholderImages from "@/lib/placeholder-images.json";
import { Footer } from "@/components/footer";
import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetClose
} from "@/components/ui/sheet";
import { TypedText } from "@/components/typed-text";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useRouter } from "next/navigation";
import { app } from "@/lib/firebase";
import { getCheckoutUrl } from "@/lib/stripe";

const features = [
    { icon: <CheckCircle className="h-5 w-5 text-accent shrink-0" />, text: "Personalized PR eligibility checker" },
    { icon: <BarChart className="h-5 w-5 text-accent shrink-0" />, text: "Real-time immigration draw tracker" },
    { icon: <BarChart className="h-5 w-5 text-accent shrink-0" />, text: "Real-time immigration Program tracker" },
    { icon: <Search className="h-5 w-5 text-accent shrink-0" />, text: "Find NOC for your occupation" },
    { icon: <BookUser className="h-5 w-5 text-accent shrink-0" />, text: "Find programs eligible for PGWP" },
    { icon: <BookUser className="h-5 w-5 text-accent shrink-0" />, text: "Find eligible occupation for SOWP" },
    { icon: <Bot className="h-5 w-5 text-accent shrink-0" />, text: "AI chatbot for PR questions" },
    { icon: <CheckCircle className="h-5 w-5 text-accent shrink-0" />, text: "Score calculator" },
    { icon: <Star className="h-5 w-5 text-accent shrink-0" />, text: "Expert consultation booking" },
]

const featureCards = [
    { 
        title: "Eligibility Checker", 
        description: "Enter your details, instantly see your score & options.",
        icon: <CheckCircle className="h-9 w-9 text-accent mb-4" />
    },
    { 
        title: "Draw Tracker", 
        description: "Stay updated on the latest cutoffs and invitations.",
        icon: <BarChart className="h-9 w-9 text-accent mb-4" />
    },
    { 
        title: "NOC Finder", 
        description: "Match your job code to the right PR programs.",
        icon: <Search className="h-9 w-9 text-accent mb-4" />
    },
    { 
        title: "AI Assistant",
        description: "Get instant, reliable answers to your immigration questions.",
        icon: <Bot className="h-9 w-9 text-accent mb-4" />
    },
]

const faqData = [
  {
    question: "Is this legal advice?",
    answer: "No, this is an information tool to guide your journey. We are not lawyers or licensed immigration consultants. Always consult with a professional for legal advice.",
  },
  {
    question: "Do I need a consultant?",
    answer: "Our app shows you pathways and provides powerful tools. You can choose to handle the process yourself or book expert help when you need it.",
  },
  {
    question: "What makes this different?",
    answer: "We combine real-time immigration data, AI guidance, and personalized tools — all in one place, designed to be simple, transparent, and affordable.",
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

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-10 animate-fade-in-up animation-delay-3000 h-16 w-full sm:w-5/6 lg:w-4/5 mx-auto"
    >
      <div className="relative rounded-2xl border border-[rgba(0,123,255,0.50)] bg-card/80 px-4 h-full flex items-center">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={searchQueries[0]}
          className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none min-w-0"
          aria-label="Ask an immigration question"
        />
        <Button
          type="submit"
          className="ml-2 shrink-0 rounded-xl h-9 w-9"
          size="icon"
          variant="accent"
          aria-label="Search"
        >
          <ArrowUpRight className="h-4 w-4" />
        </Button>
      </div>
    </form>
  );
}

export default function HomePage() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();
  const router = useRouter();

  const premiumCheckoutPath =
    "/signup/auth?redirect_to=checkout&plan=premium";

  const onCheckout = async () => {
    if (!app) {
      toast({
        variant: "destructive",
        title: "Checkout unavailable",
        description: "Firebase is not configured.",
      });
      return;
    }
    const priceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_ID;
    if (!priceId) {
      toast({
        variant: "destructive",
        title: "Checkout unavailable",
        description: "Add NEXT_PUBLIC_STRIPE_PRICE_ID in your environment.",
      });
      return;
    }
    if (!user) {
      router.push(premiumCheckoutPath);
      return;
    }
    setIsCheckoutLoading(true);
    try {
      const url = await getCheckoutUrl(app, priceId);
      window.location.assign(url);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Could not start checkout.";
      toast({
        variant: "destructive",
        title: "Checkout failed",
        description: message,
      });
    } finally {
      setIsCheckoutLoading(false);
    }
  };


  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="fixed top-16 bottom-[88px] left-[5%] w-px bg-border/40 hidden md:block z-20" />
      <div className="fixed top-16 bottom-[88px] right-[5%] w-px bg-border/40 hidden md:block z-20" />

      {/* Frosted-glass sticky header */}
      <header className="fixed top-0 z-40 w-full header-glass text-foreground print:hidden">
          <div className="container mx-auto flex h-16 items-center justify-between px-[5%]">
            <Link href="/" className="flex items-center gap-2">
                <span className="font-bold text-lg tracking-tight">Immigrateiq</span>
            </Link>
            <div className="hidden items-center gap-2 md:flex">
                <Button variant="ghost" size="sm" asChild className="text-foreground/70 hover:text-foreground hover:bg-white/5">
                    <Link href="/signin/auth">Sign In</Link>
                </Button>
                <Button variant="accent" size="sm" asChild className="rounded-full px-5">
                    <Link href="/#pricing">Get Started</Link>
                </Button>
            </div>
            <div className="md:hidden">
                <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
                    <SheetTrigger asChild>
                        <Button variant="ghost" size="icon" className="text-foreground/70 hover:bg-white/5">
                            <Menu className="h-6 w-6" />
                            <span className="sr-only">Open menu</span>
                        </Button>
                    </SheetTrigger>
                    <SheetContent side="right" className="bg-background text-foreground border-border/40">
                        <nav className="flex flex-col gap-6 text-lg font-medium mt-10">
                            <SheetClose asChild>
                                <Link href="/signin/auth" className="text-muted-foreground transition-colors hover:text-foreground">
                                    Sign In
                                </Link>
                            </SheetClose>
                             <SheetClose asChild>
                                <Link href="/#pricing" className="text-accent font-semibold transition-colors hover:text-accent/80">
                                    Get Started
                                </Link>
                            </SheetClose>
                        </nav>
                    </SheetContent>
                </Sheet>
            </div>
          </div>
      </header>

      <main className="relative">
        {/* Hero Section */}
        <section className="pt-32 pb-24 text-center bg-background text-foreground relative overflow-hidden">
            <div className="w-full max-w-7xl mx-auto px-[5%] relative z-10 pt-10 pb-10">
                <div className="max-w-5xl mx-auto mt-10">
                    <h1 className="text-4xl font-black tracking-tight md:text-6xl lg:text-7xl animate-fade-in-up">
                        Find the best path to Canada PR
                    </h1>
                    <p className="mt-6 text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
                        Check your eligibility, track the latest draws, and find the right PR path for your job — all in one place.
                    </p>
                    <HeroSearch user={user} />
                </div>
            </div>
            <div className="absolute bottom-0 left-[5%] right-[5%] h-px bg-border/40 hidden md:block z-20" />
        </section>

        {/* Core Value Proposition */}
        <section id="why-us">
          <div className="w-full px-[5%]">
            <div className="w-full bg-muted/60">
              <div className="max-w-7xl mx-auto text-center py-24 md:py-32">
                <h2 className="text-3xl font-bold tracking-tight">Why choose our app?</h2>
                <p className="mt-4 max-w-2xl mx-auto text-muted-foreground text-base leading-relaxed">
                    Simplify your immigration journey with tools built to save you time and stress.
                </p>
                <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {features.map((feature, index) => (
                    <div key={index} className="flex items-start text-left gap-4 p-5 rounded-2xl hover:bg-card transition-colors">
                        {feature.icon}
                        <span className="font-medium text-base">{feature.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works Section */}
        <section id="features">
          <div className="w-full px-[5%] bg-background">
            <div className="w-full">
              <div className="max-w-7xl mx-auto text-center py-24 md:py-32 px-2.5">
                <h2 className="text-3xl font-bold tracking-tight">How It Works</h2>
                <p className="mt-4 max-w-2xl mx-auto text-muted-foreground text-base leading-relaxed">
                    Everything you need for a smarter immigration strategy.
                </p>
                <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {featureCards.map((card, index) => (
                        <Card
                          key={card.title}
                          className="text-center p-2 opacity-0 animate-fade-in-up"
                          style={{ animationDelay: `${index * 100}ms` }}
                        >
                            <CardHeader className="items-center">
                                {card.icon}
                                <CardTitle>{card.title}</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <p className="text-muted-foreground text-sm leading-relaxed">{card.description}</p>
                            </CardContent>
                        </Card>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Social Proof */}
        <section id="social-proof">
          <div className="w-full px-[5%]">
            <div className="w-full bg-muted/60">
              <div className="max-w-7xl mx-auto text-center py-24 md:py-32">
                <h2 className="text-3xl font-bold tracking-tight">What Our Users Are Saying</h2>
                <p className="mt-4 max-w-2xl mx-auto text-muted-foreground text-base leading-relaxed">
                    Join thousands of users who are simplifying their journey to Canada.
                </p>
                <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
                    <Card><CardContent className="p-6 text-left"><p className="italic text-muted-foreground leading-relaxed">"This app was a game-changer for my Express Entry application."</p><p className="mt-4 text-sm font-semibold">— Priya S.</p></CardContent></Card>
                    <Card><CardContent className="p-6 text-left"><p className="italic text-muted-foreground leading-relaxed">"The draw tracker is incredibly useful. Finally, all the info in one place!"</p><p className="mt-4 text-sm font-semibold">— Omar A.</p></CardContent></Card>
                    <Card><CardContent className="p-6 text-left"><p className="italic text-muted-foreground leading-relaxed">"I used the AI chatbot to clarify so many doubts. Highly recommended!"</p><p className="mt-4 text-sm font-semibold">— Chen L.</p></CardContent></Card>
                </div>
              </div>
            </div>
          </div>
        </section>
        
        {/* Call-to-Action */}
        <section id="cta">
            <div className="w-full max-w-7xl mx-auto px-[5%] py-24 md:py-32 text-center bg-background">
                <h2 className="text-3xl font-bold tracking-tight">Ready to take the next step?</h2>
                <p className="mt-4 text-muted-foreground text-base max-w-xl mx-auto leading-relaxed">Start your Canada PR journey today with tools built for every stage of the process.</p>
                <div className="mt-8">
                    <Link href="/#pricing">
                        <Button size="lg" variant="accent">Get Started</Button>
                    </Link>
                </div>
            </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="scroll-mt-24">
            <div className="w-full px-[5%]">
              <div className="w-full bg-muted/60">
                <div className="max-w-7xl mx-auto text-center py-24 md:py-32">
                    <h2 className="text-3xl font-bold tracking-tight">Simple & Transparent Pricing</h2>
                    <p className="mt-4 text-muted-foreground text-base max-w-xl mx-auto leading-relaxed">No hidden fees. Cancel any time.</p>
                    <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
                        <Card className="text-left">
                            <CardHeader>
                                <CardTitle>Basic</CardTitle>
                                <CardDescription>Get started with the essentials.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <p className="text-4xl font-bold tracking-tight">$1 <span className="text-base font-normal text-muted-foreground">/ month</span></p>
                                <ul className="space-y-3 text-muted-foreground">
                                    <li className="flex items-center gap-2 text-sm"><CheckCircle className="h-4 w-4 text-green-500 shrink-0" /> Basic Score eligibility check</li>
                                    <li className="flex items-center gap-2 text-sm"><CheckCircle className="h-4 w-4 text-green-500 shrink-0" /> Chatbot trial (3 days)</li>
                                    <li className="flex items-center gap-2 text-sm"><CheckCircle className="h-4 w-4 text-green-500 shrink-0" /> Score calculator</li>
                                </ul>
                            </CardContent>
                            <CardFooter>
                                <Link href="/signup/auth?redirect_to=checkout&plan=basic" className="w-full">
                                    <Button className="w-full rounded-full" variant="secondary">Get Basic</Button>
                                </Link>
                            </CardFooter>
                        </Card>
                        <Card className="text-left border-accent/60 ring-2 ring-accent/40">
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <CardTitle>Premium</CardTitle>
                                    <span className="text-xs font-semibold uppercase tracking-wider text-accent bg-accent/10 px-3 py-1 rounded-full">Popular</span>
                                </div>
                                <CardDescription>Unlock the full suite of immigration tools.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <p className="text-4xl font-bold tracking-tight">$5 <span className="text-base font-normal text-muted-foreground">/ month</span></p>
                                <ul className="space-y-3">
                                    <li className="flex items-center gap-2 text-sm"><CheckCircle className="h-4 w-4 text-accent shrink-0" /> Draw tracker</li>
                                    <li className="flex items-center gap-2 text-sm"><CheckCircle className="h-4 w-4 text-accent shrink-0" /> Historical data</li>
                                    <li className="flex items-center gap-2 text-sm"><CheckCircle className="h-4 w-4 text-accent shrink-0" /> Unlimited chatbot access</li>
                                    <li className="flex items-center gap-2 text-sm"><CheckCircle className="h-4 w-4 text-accent shrink-0" /> Expert booking discounts</li>
                                    <li className="flex items-center gap-2 text-sm"><CheckCircle className="h-4 w-4 text-accent shrink-0" /> Credits for AI chatbot</li>
                                </ul>
                            </CardContent>
                            <CardFooter>
                              <Button onClick={onCheckout} disabled={isCheckoutLoading} variant="accent" className="w-full rounded-full">
                                {isCheckoutLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Go Premium
                              </Button>
                            </CardFooter>
                        </Card>
                    </div>
                </div>
              </div>
            </div>
        </section>

        {/* About Section */}
        <section id="about">
            <div className="w-full px-[5%] bg-background">
              <div className="w-full">
                <div className="max-w-3xl mx-auto text-center py-24 md:py-32">
                    <h2 className="text-3xl font-bold tracking-tight">About Us</h2>
                    <p className="mt-6 text-base text-muted-foreground leading-relaxed">
                        We&apos;re immigrants ourselves. We built this app because the process was confusing, costly, and overwhelming. Our mission is simple: <strong className="text-foreground">make immigration easier, faster, and more transparent for everyone.</strong>
                    </p>
                </div>
              </div>
            </div>
        </section>

        {/* FAQ Section */}
        <section id="faq">
          <div className="w-full px-[5%] py-24 md:py-32">
            <div className="w-full">
              <div className="max-w-3xl mx-auto px-0 w-full">
                  <h2 className="text-3xl font-bold tracking-tight text-center">Frequently Asked Questions</h2>
                  <Accordion type="single" collapsible className="w-full mt-10">
                      {faqData.map((faq, index) => (
                          <AccordionItem key={index} value={`item-${index}`}>
                              <AccordionTrigger className="text-left text-base font-medium">{faq.question}</AccordionTrigger>
                              <AccordionContent className="text-muted-foreground text-sm leading-relaxed">
                                  {faq.answer}
                              </AccordionContent>
                          </AccordionItem>
                      ))}
                  </Accordion>
              </div>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section id="final-cta" className="py-24 md:py-32 border-t border-border/40 bg-background">
          <div className="w-full max-w-7xl mx-auto px-[5%] text-center">
            <h2 className="text-3xl font-bold tracking-tight">Start your PR journey today from $1/month.</h2>
            <p className="mt-4 text-muted-foreground text-base max-w-xl mx-auto leading-relaxed">Everything you need, in one place, at a price that makes sense.</p>
            <div className="mt-8">
                <Link href="/#pricing">
                    <Button size="lg" variant="accent">Get Started</Button>
                </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
