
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
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useRouter } from "next/navigation";
import { app } from "@/lib/firebase";
import { getCheckoutUrl } from "@/lib/stripe";

const features = [
    { icon: <CheckCircle className="h-6 w-6 text-primary" />, text: "Personalized PR eligibility checker" },
    { icon: <BarChart className="h-6 w-6 text-primary" />, text: "Real-time immigration draw tracker" },
    { icon: <BarChart className="h-6 w-6 text-primary" />, text: "Real-time immigration Program tracker" },
    { icon: <Search className="h-6 w-6 text-primary" />, text: "Find NOC for your occupation" },
    { icon: <BookUser className="h-6 w-6 text-primary" />, text: "Find programs eligible for PGWP" },
    { icon: <BookUser className="h-6 w-6 text-primary" />, text: "Find eligible occupation for SOWP" },
    { icon: <Bot className="h-6 w-6 text-primary" />, text: "AI chatbot for PR questions" },
    { icon: <CheckCircle className="h-6 w-6 text-primary" />, text: "Score calculator" },
    { icon: <Star className="h-6 w-6 text-primary" />, text: "Expert consultation booking" },
]

const featureCards = [
    { 
        title: "Eligibility Checker", 
        description: "Enter your details, instantly see your score & options.",
        icon: <CheckCircle className="h-10 w-10 text-primary mb-4" />
    },
    { 
        title: "Draw Tracker", 
        description: "Stay updated on the latest cutoffs and invitations.",
        icon: <BarChart className="h-10 w-10 text-primary mb-4" />
    },
    { 
        title: "NOC Finder", 
        description: "Match your job code to the right PR programs.",
        icon: <Search className="h-10 w-10 text-primary mb-4" />
    },
    { 
        title: "AI Assistant",
        description: "Get instant, reliable answers to your immigration questions.",
        icon: <Bot className="h-10 w-10 text-primary mb-4" />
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

export default function HomePage() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();
  const router = useRouter();

  const premiumCheckoutPath =
    "/auth?tab=signup&redirect_to=checkout&plan=premium";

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
      <div className="fixed top-16 bottom-[88px] left-[5%] w-px bg-border hidden md:block z-20" />
      <div className="fixed top-16 bottom-[88px] right-[5%] w-px bg-border hidden md:block z-20" />
      <header className="fixed top-0 z-40 w-full border-b bg-sidebar text-sidebar-foreground print:hidden">
          <div className="container mx-auto flex h-16 items-center justify-between px-[5%]">
            <Link href="/" className="flex items-center gap-2">
                <span className="font-bold text-lg">Immigrateiq</span>
            </Link>
            <div className="hidden items-center gap-2 md:flex">
                <Button variant="ghost" size="sm" asChild className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
                    <Link href="/auth">Sign In</Link>
                </Button>
                <Button size="sm" asChild className="bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/80">
                    <Link href="/#pricing">Get Started</Link>
                </Button>
            </div>
            <div className="md:hidden">
                <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
                    <SheetTrigger asChild>
                        <Button variant="ghost" size="icon" className="text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
                            <Menu className="h-6 w-6" />
                            <span className="sr-only">Open menu</span>
                        </Button>
                    </SheetTrigger>
                    <SheetContent side="right" className="bg-sidebar text-sidebar-foreground">
                        <nav className="flex flex-col gap-6 text-lg font-medium mt-10">
                            <SheetClose asChild>
                                <Link href="/auth" className="text-muted-foreground transition-colors hover:text-foreground">
                                    Sign In
                                </Link>
                            </SheetClose>
                             <SheetClose asChild>
                                <Link href="/#pricing" className="text-foreground transition-colors hover:text-foreground">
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
        <section className="pt-32 pb-20 text-center bg-background text-foreground relative overflow-hidden">
            <div className="w-full max-w-7xl mx-auto px-[5%] relative z-10 pt-10 pb-10">
                <div className="max-w-5xl mx-auto mt-10">
                    <h1 className="text-2xl font-extrabold tracking-tight md:text-4xl lg:text-5xl animate-fade-in-up">
                        Find the best path to Canada PR
                    </h1>
                     <p className="mt-6 text-sm sm:text-base text-muted-foreground max-w-4xl mx-auto">
                     Check your eligibility, track the latest draws, and find the right PR path for your job — all in one place.
                     </p>
                     <div className="mt-10 animate-fade-in-up animation-delay-3000 h-28 w-full sm:w-5/6 lg:w-4/5 mx-auto">
                      <div data-name="search-container" className="relative rounded-md border border-border bg-card/50 p-4 shadow-inner h-full">
                        <div data-name="search-box" className="flex items-center h-full">
                          <div data-name="search-text-container" className="w-full sm:w-auto flex-1 text-left">
                            <TypedText strings={searchQueries} />
                          </div>
                          <Button data-name="search-action-button" asChild className="mr-1 rounded-md ml-auto h-8 w-8" size="icon" variant="secondary">
                            <Link href="/auth">
                                <ArrowUpRight className="h-4 w-4" />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    </div>
                </div>
            </div>
            <div className="absolute bottom-0 left-[5%] right-[5%] h-px bg-border hidden md:block z-20" />
        </section>

        {/* Core Value Proposition */}
        <section id="why-us">
          <div className="w-full px-[5%]">
            <div className="w-full bg-muted">
              <div className="max-w-7xl mx-auto text-center py-20">
                <h2 className="text-2xl font-bold">Why choose our app?</h2>
                <p className="mt-4 max-w-2xl mx-auto text-muted-foreground text-sm">
                    Simplify your immigration journey with tools built to save you time and stress.
                </p>
                <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                  {features.map((feature, index) => (
                    <div key={index} className="flex items-start text-left gap-4 p-4 rounded-lg hover:bg-background/50 transition-colors">
                        {feature.icon}
                        <span className="font-medium">{feature.text}</span>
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
              <div className="max-w-7xl mx-auto text-center py-20 mt-5 mb-5 px-2.5">
                <h2 className="text-2xl font-bold">How It Works</h2>
                <p className="mt-4 max-w-2xl mx-auto text-muted-foreground text-sm">
                    Everything you need for a smarter immigration strategy.
                </p>
                <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {featureCards.map((card, index) => (
                        <Card key={index} className={cn("text-center shadow-lg opacity-0", `animate-fade-in-up animation-delay-${3000 + index * 500}`)}>
                            <CardHeader>
                                {card.icon}
                                <CardTitle>{card.title}</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <p className="text-muted-foreground text-sm">{card.description}</p>
                            </CardContent>
                        </Card>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Social Proof Placeholder */}
        <section id="social-proof">
          <div className="w-full px-[5%]">
            <div className="w-full bg-muted">
              <div className="max-w-7xl mx-auto text-center py-20">
                <h2 className="text-2xl font-bold">What Our Users Are Saying</h2>
                <p className="mt-4 max-w-2xl mx-auto text-muted-foreground text-sm">
                    Join thousands of users who are simplifying their journey to Canada.
                </p>
                <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Placeholder for testimonials */}
                    <Card><CardContent className="p-6"><p className="italic">"This app was a game-changer for my Express Entry application." - Priya S.</p></CardContent></Card>
                    <Card><CardContent className="p-6"><p className="italic">"The draw tracker is incredibly useful. Finally, all the info in one place!" - Omar A.</p></CardContent></Card>
                    <Card><CardContent className="p-6"><p className="italic">"I used the AI chatbot to clarify so many doubts. Highly recommended!" - Chen L.</p></CardContent></Card>
                </div>
              </div>
            </div>
          </div>
        </section>
        
        {/* Call-to-Action */}
        <section id="cta">
            <div className="w-full max-w-7xl mx-auto px-[5%] py-20 text-center bg-background">
                <h2 className="text-2xl font-bold">Ready to take the next step?</h2>
                <div className="mt-6">
                    <Link href="/#pricing">
                        <Button size="lg">Get Started</Button>
                    </Link>
                </div>
            </div>
        </section>

        {/* Pricing Section */}
        <section id="pricing" className="scroll-mt-24">
            <div className="w-full px-[5%]">
              <div className="w-full bg-muted">
                <div className="max-w-7xl mx-auto text-center py-20">
                    <h2 className="text-2xl font-bold">Simple & Transparent Pricing</h2>
                    <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
                        <Card className="text-left shadow-lg">
                            <CardHeader>
                                <CardTitle>Basic</CardTitle>
                                <CardDescription>Get started with the essentials.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <p className="text-3xl font-bold">$1 <span className="text-base font-normal text-muted-foreground">/ month</span></p>
                                <ul className="space-y-2 text-muted-foreground">
                                    <li className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-green-500" /> Basic Score eligibility check</li>
                                    <li className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-green-500" /> Chatbot trial (3 days)</li>
                                    <li className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-green-500" /> Score calculator</li>
                                </ul>
                            </CardContent>
                            <CardFooter>
                                <Link href="/auth?tab=signup&redirect_to=checkout&plan=basic" className="w-full">
                                    <Button className="w-full" variant="secondary">Get Basic</Button>
                                </Link>
                            </CardFooter>
                        </Card>
                        <Card className="text-left border-primary ring-2 ring-primary shadow-lg">
                            <CardHeader>
                                <CardTitle>Premium</CardTitle>
                                <CardDescription>Unlock the full suite of immigration tools.</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <p className="text-3xl font-bold">$5 <span className="text-base font-normal text-muted-foreground">/ month</span></p>
                                <ul className="space-y-2">
                                    <li className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-primary" /> Draw tracker</li>
                                    <li className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-primary" /> Historical data</li>
                                    <li className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-primary" /> Unlimited chatbot access</li>
                                    <li className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-primary" /> Expert booking discounts</li>
                                    <li className="flex items-center gap-2"><CheckCircle className="h-5 w-5 text-primary" /> Credits for AI chatbot</li>
                                </ul>
                            </CardContent>
                            <CardFooter>
                              <Button onClick={onCheckout} disabled={isCheckoutLoading} className="w-full">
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
                <div className="max-w-7xl mx-auto text-center max-w-3xl py-20">
                    <h2 className="text-2xl font-bold">About Us</h2>
                    <p className="mt-6 text-base text-muted-foreground">
                        We’re immigrants ourselves. We built this app because the process was confusing, costly, and overwhelming. Our mission is simple: <strong>make immigration easier, faster, and more transparent for everyone.</strong>
                    </p>
                </div>
              </div>
            </div>
        </section>

        {/* FAQ Section */}
        <section id="faq">
          <div className="w-full px-[5%] py-20">
            <div className="w-full">
              <div className="max-w-3xl mx-auto px-0 w-full">
                  <h2 className="text-2xl font-bold text-center">Frequently Asked Questions</h2>
                  <Accordion type="single" collapsible className="w-full mt-8">
                      {faqData.map((faq, index) => (
                          <AccordionItem key={index} value={`item-${index}`}>
                              <AccordionTrigger className="text-left text-base">{faq.question}</AccordionTrigger>
                              <AccordionContent className="text-muted-foreground text-sm">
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
        <section id="final-cta" className="py-20 border-t bg-background">
          <div className="w-full max-w-7xl mx-auto px-[5%] text-center">
            <h2 className="text-2xl font-bold">Start your PR journey today from $1/month.</h2>
            <div className="mt-6">
                <Link href="/#pricing">
                    <Button size="lg">Get Started</Button>
                </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
