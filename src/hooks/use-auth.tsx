
"use client";

import { useState, useEffect, createContext, useContext, ReactNode } from "react";
import type { User } from "firebase/auth";
import { usePathname, useRouter } from "next/navigation";
import { initAuthListener } from "@/lib/auth";
import { clearSessionCookie } from "@/lib/session";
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
    "/program-finder",
    "/score-calculator",
    "/crs-calculator",
    "/crs-ai-calculator",
    "/ontario-workforce-priority-calculator",
    "/ontario-workforce-priority-ai-calculator",
    "/bc-skills-immigration-calculator",
    "/bc-entrepreneur-base-calculator",
    "/manitoba-swo-calculator",
    "/manitoba-eoi-calculator",
    "/saskatchewan-sinp-calculator",
    "/alberta-eoi-calculator",
    "/chatbot",
    "/faq",
    "/profile",
];

function isAuthPath(pathname: string): boolean {
  return pathname.startsWith("/auth") || pathname.startsWith("/signin/auth") || pathname.startsWith("/signup/auth");
}

function isEmailLinkAuthPath(pathname: string): boolean {
  return pathname.startsWith("/auth/email-link");
}

const AUTH_HINT_GRACE_MS = 2500;

/** Reads the non-httpOnly hint set alongside the real httpOnly session cookie. */
function hasAuthSessionHint(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((c) => c.trim().startsWith("__auth_hint="));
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
  const [authHintTimedOut, setAuthHintTimedOut] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const unsubscribe = initAuthListener((authUser) => {
      setUser(authUser);
      if (authUser) {
        setAuthHintTimedOut(false);
      } else {
        setSubscription(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (loading || user || !hasAuthSessionHint()) return;
    const timer = window.setTimeout(() => {
      document.cookie = "__auth_hint=; path=/; max-age=0";
      void clearSessionCookie().catch(() => {});
      setAuthHintTimedOut(true);
    }, AUTH_HINT_GRACE_MS);
    return () => window.clearTimeout(timer);
  }, [loading, user]);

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
        } else {
          setSubscription(null);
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

    if (!user && pathIsProtected && !(hasAuthSessionHint() && !authHintTimedOut)) {
      router.replace("/signin/auth");
    }
    
    if (user && hasAuthSessionHint() && isAuthPath(pathname) && !isEmailLinkAuthPath(pathname)) {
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

  }, [user, loading, authHintTimedOut, router, pathname]);

  const pathIsProtected = protectedPaths.some((path) => pathname.startsWith(path));
  const onAuthPage = isAuthPath(pathname);
  const waitingForAuthHint = hasAuthSessionHint() && !authHintTimedOut;
  const awaitingFirebase = pathIsProtected && !user && waitingForAuthHint;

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
