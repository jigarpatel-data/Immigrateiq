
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
import Link from "next/link";
import { Loader2, User, ExternalLink, ShieldCheck } from "lucide-react";
import { withAuth, useAuth } from "@/hooks/use-auth";
import { handleProfileUpdate } from "@/lib/auth";
import { getCheckoutUrl, getPortalUrl } from "@/lib/stripe";
import { db, app } from "@/lib/firebase";
import { notifyFirestoreListenerError } from "@/lib/firestore-listener-errors";
import { collection, query, where, onSnapshot, orderBy, Timestamp } from "firebase/firestore";
const profileSchema = z.object({
  name: z.string().min(1, "Name is required."),
  email: z.string().email("Invalid email address.").optional(),
});

type Subscription = {
    status: 'active' | 'trialing' | 'past_due' | 'canceled';
    plan: string;
    current_period_end: Timestamp;
};

type Payment = {
    id: string;
    created: Timestamp | { seconds: number; nanoseconds: number } | number;
    amount: number;
    status: string;
};


function ProfilePage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [isCheckoutLoading, setIsCheckoutLoading] = useState(false);
  const [checkoutTier, setCheckoutTier] = useState<"basic" | "premium" | null>(null);
  const [isPortalLoading, setIsPortalLoading] = useState(false);
  const { user } = useAuth();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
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

      return () => {
        unsubscribeSub();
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

  const currentPlanText = subscription
    ? "Premium ($5)"
    : "No active subscription";
  const nextBillingDate = subscription?.current_period_end 
    ? new Date(subscription.current_period_end.seconds * 1000).toLocaleDateString()
    : null;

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
                                    {!subscription && (
                                      <p className="text-sm text-muted-foreground mt-1">
                                        Subscribe below or view all options on{" "}
                                        <Link href="/#pricing" className="underline text-foreground">
                                          Plans
                                        </Link>
                                        .
                                      </p>
                                    )}
                                </div>
                                {!subscription && (
                                    <div className="flex flex-col items-stretch gap-2 sm:items-end">
                                      <Button
                                        variant="secondary"
                                        disabled={isCheckoutLoading}
                                        onClick={() => void startCheckout("basic")}
                                      >
                                        {isCheckoutLoading && checkoutTier === "basic" ? (
                                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        ) : null}
                                        Subscribe to Basic ($1/mo)
                                      </Button>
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
        </div>
      </div>
    </div>
  );
}

export default withAuth(ProfilePage);
