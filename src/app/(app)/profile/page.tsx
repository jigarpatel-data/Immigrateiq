
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useState, useEffect } from "react";
import { Loader2, User, ExternalLink, ShieldCheck, Check } from "lucide-react";
import { withAuth, useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { handleProfileUpdate } from "@/lib/auth";
import { getCheckoutUrl, getPortalUrl } from "@/lib/stripe";
import { db, app } from "@/lib/firebase";
import { notifyFirestoreListenerError } from "@/lib/firestore-listener-errors";
import { collection, query, where, onSnapshot, Timestamp } from "firebase/firestore";
const profileSchema = z.object({
  name: z.string().min(1, "Name is required."),
  email: z.string().email("Invalid email address.").optional(),
});

type Subscription = {
  status: 'active' | 'trialing' | 'past_due' | 'canceled';
  current_period_end?: Timestamp | { seconds: number; nanoseconds: number } | number;
  price?: { id?: string; unit_amount?: number; nickname?: string; product?: string };
  prices?: Array<{ id?: string; unit_amount?: number; nickname?: string; product?: string }>;
  items?: Array<{ price?: { id?: string; unit_amount?: number; nickname?: string; product?: string } }>;
  product?: { name?: string } | string;
  role?: string;
  [key: string]: unknown;
};

type Payment = {
  id: string;
  created: Timestamp | { seconds: number; nanoseconds: number } | number;
  amount: number;
  status: string;
};

function inferPlanTier(subscription: Subscription | null): "basic" | "premium" | null {
  if (!subscription) return null;

  const basicPriceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_BASIC?.trim();
  const premiumPriceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_ID?.trim();

  const candidateStrings: string[] = [];
  const candidateAmounts: number[] = [];
  const pushPrice = (p: { id?: string; unit_amount?: number; nickname?: string; product?: string } | undefined) => {
    if (!p) return;
    if (p.id) candidateStrings.push(p.id);
    if (p.nickname) candidateStrings.push(p.nickname);
    if (p.product) candidateStrings.push(p.product);
    if (typeof p.unit_amount === "number") candidateAmounts.push(p.unit_amount);
  };

  if (typeof subscription.role === "string") candidateStrings.push(subscription.role);
  if (typeof subscription.product === "string") candidateStrings.push(subscription.product);
  if (subscription.product && typeof subscription.product === "object" && "name" in subscription.product) {
    const name = (subscription.product as { name?: unknown }).name;
    if (typeof name === "string") candidateStrings.push(name);
  }
  pushPrice(subscription.price);
  subscription.prices?.forEach(pushPrice);
  subscription.items?.forEach((item) => pushPrice(item?.price));

  const normalized = candidateStrings.join(" ").toLowerCase();

  if (premiumPriceId && normalized.includes(premiumPriceId.toLowerCase())) return "premium";
  if (basicPriceId && normalized.includes(basicPriceId.toLowerCase())) return "basic";
  if (normalized.includes("premium")) return "premium";
  if (normalized.includes("basic")) return "basic";
  if (candidateAmounts.includes(500)) return "premium";
  if (candidateAmounts.includes(100)) return "basic";

  return null;
}

function inferPlanTierFromCheckoutData(
  planTier: string | null,
  priceId: string | null
): "basic" | "premium" | null {
  const normalizedTier = planTier?.trim().toLowerCase();
  if (normalizedTier === "basic" || normalizedTier === "premium") {
    return normalizedTier;
  }
  if (!priceId) return null;
  const basicPriceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_BASIC?.trim();
  const premiumPriceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_ID?.trim();
  const normalized = priceId.toLowerCase();
  if (premiumPriceId && normalized === premiumPriceId.toLowerCase()) return "premium";
  if (basicPriceId && normalized === basicPriceId.toLowerCase()) return "basic";
  return null;
}


function ProfilePage() {
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const [loading, setLoading] = useState(false);
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);
  const [checkoutTier, setCheckoutTier] = useState<"basic" | "premium" | null>(null);
  const [isPortalLoading, setIsPortalLoading] = useState(false);
  const { user } = useAuth();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [lastCheckoutPlanTier, setLastCheckoutPlanTier] = useState<string | null>(null);
  const [lastCheckoutPriceId, setLastCheckoutPriceId] = useState<string | null>(null);
  const [lastCheckoutCreatedMs, setLastCheckoutCreatedMs] = useState<number | null>(null);
  const [lastCheckoutSessionId, setLastCheckoutSessionId] = useState<string | null>(null);
  const [lastCheckoutError, setLastCheckoutError] = useState<string | null>(null);
  const [isSubscriptionLoading, setIsSubscriptionLoading] = useState(true);

  const profileForm = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: "",
      email: "",
    },
  });

  useEffect(() => {
    if (user) {
      profileForm.reset({
        name: user.displayName ?? '',
        email: user.email ?? '',
      });

      const subscriptionsRef = collection(db, 'customers', user.uid, 'subscriptions');
      const q = query(subscriptionsRef, where("status", "in", ["trialing", "active"]));
      const checkoutSessionsRef = collection(db, "customers", user.uid, "checkout_sessions");

      const unsubscribeSub = onSnapshot(q, (snapshot) => {
        if (!snapshot.empty) {
          const subData = snapshot.docs[0].data() as Subscription;
          setSubscription(subData);
        } else {
          setSubscription(null);
        }
        setIsSubscriptionLoading(false);
      }, (error) => {
        console.error("Error fetching subscription:", error);
        notifyFirestoreListenerError("profile:subscriptions", error);
        setIsSubscriptionLoading(false);
      });

      const unsubscribeCheckoutSessions = onSnapshot(
        checkoutSessionsRef,
        (snapshot) => {
          const toMillis = (value: unknown): number => {
            if (typeof value === "number") return value * 1000;
            if (value && typeof value === "object" && "seconds" in value) {
              const seconds = (value as { seconds?: unknown }).seconds;
              if (typeof seconds === "number") return seconds * 1000;
            }
            return 0;
          };

          let latestPlanTier: string | null = null;
          let latestPriceId: string | null = null;
          let latestSessionId: string | null = null;
          let latestError: string | null = null;
          let latestCreatedMs = -1;
          snapshot.forEach((d) => {
            const data = d.data() as {
              plan_tier?: unknown;
              price?: unknown;
              sessionId?: unknown;
              error?: unknown;
              created?: unknown;
              createdAt?: unknown;
              timestamp?: unknown;
            };
            const planTier = typeof data.plan_tier === "string" ? data.plan_tier : null;
            const price = typeof data.price === "string" ? data.price : null;
            const sessionId = typeof data.sessionId === "string" ? data.sessionId : null;
            const error =
              typeof data.error === "string"
                ? data.error
                : data.error && typeof data.error === "object" && "message" in (data.error as object)
                  ? String((data.error as { message?: unknown }).message ?? "")
                  : null;
            const createdMs = Math.max(
              toMillis(data.created),
              toMillis(data.createdAt),
              toMillis(data.timestamp)
            );
            if (createdMs >= latestCreatedMs) {
              latestCreatedMs = createdMs;
              latestPlanTier = planTier;
              latestPriceId = price;
              latestSessionId = sessionId;
              latestError = error;
            }
          });
          setLastCheckoutPlanTier(latestPlanTier);
          setLastCheckoutPriceId(latestPriceId);
          setLastCheckoutCreatedMs(latestCreatedMs > 0 ? latestCreatedMs : null);
          setLastCheckoutSessionId(latestSessionId);
          setLastCheckoutError(latestError && latestError.trim().length ? latestError : null);
        },
        (error) => {
          console.error("Error fetching checkout sessions:", error);
          notifyFirestoreListenerError("profile:checkout_sessions", error);
        }
      );

      return () => {
        unsubscribeSub();
        unsubscribeCheckoutSessions();
      };
    }
  }, [user, profileForm]);

  const onProfileSubmit = async (values: z.infer<typeof profileSchema>) => {
    setLoading(true);
    const { error } = await handleProfileUpdate({ displayName: values.name });

    if (error) {
      toast({
        variant: "destructive",
        title: "Error updating profile",
        description: error,
      });
    } else {
      toast({
        title: "Profile Updated",
        description: "Your personal information has been saved.",
      });
    }
    setLoading(false);
  };

  const startCheckout = async (tier: "basic" | "premium") => {
    if (!app) {
      toast({
        variant: "destructive",
        title: "Firebase not configured",
        description: "Check your NEXT_PUBLIC_FIREBASE_* environment variables.",
      });
      return;
    }
    const priceId =
      tier === "basic"
        ? process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_BASIC
        : process.env.NEXT_PUBLIC_STRIPE_PRICE_ID;
    if (!priceId) {
      toast({
        variant: "destructive",
        title: "Stripe price not configured",
        description:
          tier === "basic"
            ? "Add NEXT_PUBLIC_STRIPE_PRICE_ID_BASIC to .env.local (Stripe Price id)."
            : "Add NEXT_PUBLIC_STRIPE_PRICE_ID to .env.local (Stripe Price id).",
      });
      return;
    }
    setCheckoutTier(tier);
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
      setCheckoutTier(null);
    }
  };

  const onManageBilling = async () => {
    if (!app) {
      toast({
        variant: "destructive",
        title: "Firebase not configured",
        description: "Check your NEXT_PUBLIC_FIREBASE_* environment variables.",
      });
      return;
    }
    setIsPortalLoading(true);
    try {
      const url = await getPortalUrl(app);
      window.location.assign(url);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Could not open billing portal.";
      toast({
        variant: "destructive",
        title: "Billing portal failed",
        description: message,
      });
    } finally {
      setIsPortalLoading(false);
    }
  };

  if (!user) {
    return null;
  }

  const currentTier =
    inferPlanTier(subscription) ??
    inferPlanTierFromCheckoutData(lastCheckoutPlanTier, lastCheckoutPriceId);

  const isRecentCheckoutAttempt =
    lastCheckoutCreatedMs != null && Date.now() - lastCheckoutCreatedMs < 10 * 60 * 1000;
  const isCheckoutProcessing =
    !subscription &&
    isRecentCheckoutAttempt &&
    !!lastCheckoutSessionId &&
    !lastCheckoutError &&
    currentTier != null;

  const currentPlanText = subscription
    ? currentTier === "basic"
      ? "Basic ($1/mo)"
      : currentTier === "premium"
        ? "Premium ($5/mo)"
        : "Active subscription"
    : isCheckoutProcessing
      ? currentTier === "basic"
        ? "Basic ($1/mo) — processing payment…"
        : "Premium ($5/mo) — processing payment…"
      : "No active subscription";
  const nextBillingDate = (() => {
    const v = subscription?.current_period_end;
    if (!v) return null;
    if (typeof v === "number") return new Date(v * 1000).toLocaleDateString();
    if ("seconds" in v && typeof v.seconds === "number") {
      return new Date(v.seconds * 1000).toLocaleDateString();
    }
    return null;
  })();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <Form {...profileForm}>
              <form onSubmit={profileForm.handleSubmit(onProfileSubmit)}>
                <CardHeader>
                  <CardTitle>Personal Information</CardTitle>
                  <CardDescription>Update your name and view your email.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={profileForm.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Your Name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={profileForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex items-center gap-2">
                          <FormLabel>Email</FormLabel>
                          {user.emailVerified && (
                            <div className="flex items-center gap-1 text-sm text-green-600">
                              <ShieldCheck className="h-4 w-4" />
                              <span>Verified</span>
                            </div>
                          )}
                        </div>
                        <FormControl>
                          <Input type="email" placeholder="your@email.com" {...field} disabled />
                        </FormControl>
                        <FormDescription>You cannot change your email address.</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
                <CardFooter className="border-t px-6 py-4">
                  <Button type="submit" disabled={loading}>
                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save Changes
                  </Button>
                </CardFooter>
              </form>
            </Form>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Subscription</CardTitle>
              <CardDescription>Manage your plan and billing details.</CardDescription>
            </CardHeader>
            <CardContent>
              {isSubscriptionLoading ? (
                <div className="flex items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold">Current Plan</p>
                      <p className="text-muted-foreground">{currentPlanText}</p>
                    </div>
                    {!subscription && (
                      <div className="flex flex-col items-stretch gap-2 sm:items-end">
                        <Button
                          disabled={isCheckoutLoading}
                          onClick={() => void startCheckout("premium")}
                        >
                          {isCheckoutLoading && checkoutTier === "premium" ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : null}
                          Subscribe to Premium ($5/mo)
                        </Button>
                      </div>
                    )}
                    {subscription && currentTier === "basic" && (
                      <div className="flex flex-col items-stretch gap-2 sm:items-end">
                        <Button
                          disabled={isPortalLoading}
                          onClick={() => void onManageBilling()}
                        >
                          {isPortalLoading ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          ) : null}
                          Upgrade to Premium
                        </Button>
                      </div>
                    )}
                  </div>
                  {nextBillingDate && (
                    <div className="flex items-center justify-between pt-4 border-t">
                      <div>
                        <p className="font-semibold">Next Billing Date</p>
                        <p className="text-muted-foreground">{nextBillingDate}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
            {subscription && !isSubscriptionLoading && (
              <CardFooter className="border-t px-6 py-4">
                <Button onClick={onManageBilling} disabled={isPortalLoading} variant="outline">
                  {isPortalLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ExternalLink className="mr-2 h-4 w-4" />}
                  Manage Billing in Stripe
                </Button>
              </CardFooter>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          <Card className="text-center">
            <CardHeader>
              <Avatar className="mx-auto h-24 w-24 mb-4">
                <AvatarFallback className="bg-muted">
                  <User className="h-12 w-12 text-muted-foreground" />
                </AvatarFallback>
              </Avatar>
              <CardTitle>{user.displayName ?? "User"}</CardTitle>
              <CardDescription>{user.email}</CardDescription>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>
                Switch anytime between Pistachio &amp; Deep Forest, Warm Stone + Crimson, and Classic Dark.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <button
                type="button"
                onClick={() => setTheme("editorial")}
                className={cn(
                  "w-full rounded-xl border p-3.5 text-left transition-colors",
                  theme === "editorial"
                    ? "border-accent bg-accent/5 ring-1 ring-accent/30"
                    : "border-border hover:bg-muted/60"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 overflow-hidden rounded-full border border-border">
                      <span className="h-full w-1/2 bg-[#F5F7F2]" />
                      <span className="h-full w-1/2 bg-[#1A261E]" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        Pistachio &amp; Deep Forest
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Pale pistachio, serif headings &amp; deep forest
                      </p>
                    </div>
                  </div>
                  {theme === "editorial" && (
                    <Check className="h-4 w-4 shrink-0 text-accent" />
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTheme("maple")}
                className={cn(
                  "w-full rounded-xl border p-3.5 text-left transition-colors",
                  theme === "maple"
                    ? "border-accent bg-accent/5 ring-1 ring-accent/30"
                    : "border-border hover:bg-muted/60"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 overflow-hidden rounded-full border border-border">
                      <span className="h-full w-1/2 bg-[#FAF9F6]" />
                      <span className="h-full w-1/2 bg-[#C8102E]" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        Warm Stone + Crimson
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Warm stone canvas, navy anchor &amp; maple crimson logo
                      </p>
                    </div>
                  </div>
                  {theme === "maple" && (
                    <Check className="h-4 w-4 shrink-0 text-accent" />
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTheme("dark")}
                className={cn(
                  "w-full rounded-xl border p-3.5 text-left transition-colors",
                  theme === "dark"
                    ? "border-accent bg-accent/10 ring-1 ring-accent/30"
                    : "border-border hover:bg-muted/60"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 overflow-hidden rounded-full border border-border">
                      <span className="h-full w-1/2 bg-[#0D0C0E]" />
                      <span className="h-full w-1/2 bg-[#DDAEC6]" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        Classic Dark
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Original near-black &amp; lavender theme
                      </p>
                    </div>
                  </div>
                  {theme === "dark" && (
                    <Check className="h-4 w-4 shrink-0 text-accent" />
                  )}
                </div>
              </button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default withAuth(ProfilePage);
