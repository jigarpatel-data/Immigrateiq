
"use client";

import { useState, useEffect, createContext, useContext, ReactNode } from "react";
import type { User } from "firebase/auth";
import { usePathname, useRouter } from "next/navigation";
import { initAuthListener } from "@/lib/auth";
import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
  type Timestamp,
} from "firebase/firestore";

type Subscription = {
    status: 'active' | 'trialing' | 'past_due' | 'canceled';
    plan?: string;
    price?: { id?: string; unit_amount?: number; nickname?: string; product?: string };
    prices?: Array<{ id?: string; unit_amount?: number; nickname?: string; product?: string }>;
    items?: Array<{ price?: { id?: string; unit_amount?: number; nickname?: string; product?: string } }>;
    product?: { name?: string } | string;
    role?: string;
    current_period_end: Timestamp;
};

function inferPlanTierFromSubscription(subscription: Subscription): "basic" | "premium" | null {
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

  if (typeof subscription.plan === "string") candidateStrings.push(subscription.plan);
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

type AuthContextType = {
  user: User | null;
  loading: boolean;
  subscription: Subscription | null;
};

const AuthContext = createContext<AuthContextType>({ user: null, loading: true, subscription: null });

const protectedPaths = [
    "/dashboard",
    "/draw-tracker",
    "/program-tracker",
    "/score-calculator",
    "/crs-calculator",
    "/ontario-indemand-calculator",
    "/ontario-international-student-calculator",
    "/ontario-foreign-worker-calculator",
    "/chatbot",
    "/faq",
    "/profile",
];

const publicPaths = ["/", "/auth", "/signin/auth", "/signup/auth"];

function isAuthPath(pathname: string): boolean {
  return pathname.startsWith("/auth") || pathname.startsWith("/signin/auth") || pathname.startsWith("/signup/auth");
}

function isEmailLinkAuthPath(pathname: string): boolean {
  return pathname.startsWith("/auth/email-link");
}

function hasAuthSessionCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((c) => c.trim().startsWith("__auth_session="));
}

function AuthLoadingScreen() {
  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-background">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <p className="text-sm text-muted-foreground">Loading…</p>
    </div>
  );
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const unsubscribe = initAuthListener((authUser) => {
      setUser(authUser);
      if (!authUser) {
        setSubscription(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  /** Firestore only shows `customers` after a document exists; mirror Auth user for Stripe + app data. */
  useEffect(() => {
    if (!db || !user) return;
    void (async () => {
      try {
        await setDoc(
          doc(db, "customers", user.uid),
          {
            email: user.email ?? null,
            emailVerified: user.emailVerified,
          },
          { merge: true }
        );
      } catch (err) {
        console.warn("[useAuth] customers/{uid} write failed — deploy firestore.rules?", err);
      }
    })();
  }, [user]);

  useEffect(() => {
    if (!db || !user || loading) return;

    const firestore = db;
    let cancelled = false;

    const loadSubscriptions = async () => {
      try {
        const subscriptionsRef = collection(firestore, "customers", user.uid, "subscriptions");
        const q = query(subscriptionsRef, where("status", "in", ["trialing", "active"]));
        const snapshot = await getDocs(q);
        if (cancelled) return;
        if (!snapshot.empty) {
          const subData = snapshot.docs[0].data() as Subscription;
          setSubscription(subData);
          const planTier = inferPlanTierFromSubscription(subData);
          if (planTier) {
            try {
              await setDoc(
                doc(firestore, "customers", user.uid),
                { plan_tier: planTier },
                { merge: true }
              );
            } catch (err) {
              console.warn("[useAuth] customers/{uid} plan_tier write failed:", err);
            }
          }
        } else {
          setSubscription(null);
          try {
            await setDoc(
              doc(firestore, "customers", user.uid),
              { plan_tier: null },
              { merge: true }
            );
          } catch (err) {
            console.warn("[useAuth] customers/{uid} plan_tier clear failed:", err);
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.warn("[useAuth] subscriptions fetch failed:", err);
          setSubscription(null);
        }
      }
    };

    void loadSubscriptions();

    return () => {
      cancelled = true;
    };
  }, [user, loading]);

  useEffect(() => {
    if (loading) return;

    const pathIsProtected = protectedPaths.some((path) => pathname.startsWith(path));

    if (!user && pathIsProtected && !hasAuthSessionCookie()) {
      router.replace("/signin/auth");
    }
    
    if (user && isAuthPath(pathname) && !isEmailLinkAuthPath(pathname)) {
      const params = new URLSearchParams(window.location.search);
      const redirectTo = params.get("redirect_to");

      if (redirectTo === "checkout") return;

      if (redirectTo === "chatbot") {
        const q = params.get("q")?.trim();
        router.replace(q ? `/chatbot?q=${encodeURIComponent(q)}` : "/chatbot");
        return;
      }

      router.replace("/dashboard");
    }

  }, [user, loading, router, pathname]);

  const pathIsProtected = protectedPaths.some((path) => pathname.startsWith(path));
  const onAuthPage = isAuthPath(pathname);
  const awaitingFirebase = hasAuthSessionCookie() && !user && !onAuthPage;

  if (loading || awaitingFirebase) {
    return <AuthLoadingScreen />;
  }

  if (!user && pathIsProtected) {
    return <AuthLoadingScreen />;
  }

  return (
    <AuthContext.Provider value={{ user, loading, subscription }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export function withAuth<P extends object>(Component: React.ComponentType<P>) {
  return function WithAuth(props: P) {
    const { loading } = useAuth();
    
    if (loading) {
      return <AuthLoadingScreen />;
    }

    return <Component {...props} />;
  };
}
