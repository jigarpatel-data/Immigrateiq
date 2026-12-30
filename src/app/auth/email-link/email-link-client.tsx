"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { updateProfile } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { app, db } from "@/lib/firebase";
import {
  clearPendingEmailLinkAuth,
  completeEmailLinkSignIn,
  handleSignOut,
  isEmailSignInLink,
  readPendingEmailLinkAuth,
  waitForFirebaseUser,
  type EmailLinkPendingAuth,
} from "@/lib/auth";
import { setSessionCookie } from "@/lib/session";
import { getCheckoutUrl } from "@/lib/stripe";
import { ThemeToggle } from "@/components/theme-toggle";

type Status = "loading" | "needs-info" | "error" | "complete";

function getPlan(value: string | null): "basic" | "premium" {
  return value === "basic" ? "basic" : "premium";
}

export function EmailLinkClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasStarted = useRef(false);
  const [pending, setPending] = useState<EmailLinkPendingAuth | null>(null);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [status, setStatus] = useState<Status>("loading");
  const [message, setMessage] = useState("Completing sign-in...");

  const linkState = useMemo(() => {
    const mode = searchParams.get("auth_mode") === "signup" ? "signup" : "signin";
    const redirectTo = searchParams.get("redirect_to") === "checkout" || searchParams.get("redirect_to") === "chatbot"
      ? searchParams.get("redirect_to") as "checkout" | "chatbot"
      : undefined;

    return {
      mode,
      redirectTo,
      plan: getPlan(searchParams.get("plan")),
      q: searchParams.get("q")?.trim() || undefined,
    };
  }, [searchParams]);
  const activeMode = pending?.mode ?? linkState.mode;

  const completeLink = async (nextEmail: string, nextName?: string, nextPending?: EmailLinkPendingAuth | null) => {
    if (typeof window === "undefined") return;

    const savedPending = nextPending ?? readPendingEmailLinkAuth();
    const mode = savedPending?.mode ?? linkState.mode;
    const redirectTo = savedPending?.redirectTo ?? linkState.redirectTo;
    const plan = savedPending?.plan ?? linkState.plan;
    const q = savedPending?.q ?? linkState.q;
    const href = window.location.href;
    if (!isEmailSignInLink(href)) {
      setStatus("error");
      setMessage("This sign-in link is invalid. Please request a new link.");
      return;
    }

    setStatus("loading");
    setMessage("Completing sign-in...");

    const result = await completeEmailLinkSignIn(nextEmail, href);
    if (result.error || !result.user) {
      setStatus("error");
      setMessage(result.error ?? "Could not complete sign-in.");
      return;
    }

    const displayName = (nextName ?? savedPending?.displayName)?.trim();
    if (displayName) {
      await updateProfile(result.user, { displayName });
    }

    if (db) {
      await setDoc(
        doc(db, "customers", result.user.uid),
        {
          email: result.user.email ?? nextEmail,
          emailVerified: true,
          ...(mode === "signup" && displayName ? { displayName } : {}),
        },
        { merge: true }
      );
    }

    clearPendingEmailLinkAuth();
    try {
      const sessionResult = await setSessionCookie(await result.user.getIdToken());
      if (!sessionResult.ok) {
        await handleSignOut();
        setStatus("error");
        setMessage(sessionResult.error);
        return;
      }
    } catch (err) {
      await handleSignOut();
      setStatus("error");
      setMessage(
        err instanceof Error
          ? err.message
          : "Could not start your session on the server. Please try again."
      );
      return;
    }
    await waitForFirebaseUser();

    if (redirectTo === "checkout") {
      if (!app) {
        router.replace("/#pricing");
        return;
      }

      const priceId =
        plan === "basic"
          ? process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_BASIC
          : process.env.NEXT_PUBLIC_STRIPE_PRICE_ID;

      if (!priceId) {
        setStatus("error");
        setMessage("Checkout is unavailable. Missing Stripe price id.");
        return;
      }

      setStatus("complete");
      setMessage("Starting checkout...");
      const url = await getCheckoutUrl(app, priceId);
      window.location.assign(url);
      return;
    }

    if (redirectTo === "chatbot") {
      router.replace(q ? `/chatbot?q=${encodeURIComponent(q)}` : "/chatbot");
      return;
    }

    router.replace("/dashboard");
  };

  useEffect(() => {
    if (hasStarted.current || typeof window === "undefined") return;
    hasStarted.current = true;

    const savedPending = readPendingEmailLinkAuth();
    setPending(savedPending);

    const savedEmail = savedPending?.email ?? "";
    const savedName = savedPending?.displayName ?? "";
    const savedMode = savedPending?.mode ?? linkState.mode;
    setEmail(savedEmail);
    setName(savedName);

    const needsEmail = !savedEmail;
    const needsName = savedMode === "signup" && !savedName;
    if (needsEmail || needsName) {
      setStatus("needs-info");
      setMessage("Confirm your details to finish signing in.");
      return;
    }

    void completeLink(savedEmail, savedName, savedPending);
  }, [linkState.mode]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextEmail = email.trim();
    const nextName = name.trim();
    if (!nextEmail || (activeMode === "signup" && !nextName)) {
      setStatus("needs-info");
      setMessage("Enter the required details to continue.");
      return;
    }
    void completeLink(nextEmail, nextName || pending?.displayName);
  };

  return (
    <div className="relative flex items-center justify-center w-full min-h-screen bg-background editorial-grid-bg dark:bg-sidebar-background dark:bg-none text-foreground dark:text-sidebar-foreground p-6 sm:p-8">
      <div className="fixed right-4 top-4 z-20 sm:right-6 sm:top-6">
        <ThemeToggle compact />
      </div>
      <div className="w-full max-w-md rounded-2xl border bg-card text-card-foreground editorial-card-surface p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-2">
          <h1 className="font-serif text-3xl font-normal tracking-[-0.02em] dark:font-body dark:text-2xl dark:font-bold">Complete sign-in</h1>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>

        {status === "needs-info" && (
          <form onSubmit={onSubmit} className="space-y-4">
            {activeMode === "signup" && (
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="email-link-name">Name</label>
                <Input
                  id="email-link-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your name"
                  autoComplete="name"
                />
              </div>
            )}
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="email-link-email">Email</label>
              <Input
                id="email-link-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="m@example.com"
                autoComplete="email"
              />
            </div>
            <Button type="submit" className="w-full">Continue</Button>
          </form>
        )}

        {status === "error" && (
          <Button onClick={() => router.replace(activeMode === "signup" ? "/#pricing" : "/signin/auth")} className="w-full">
            Request a new link
          </Button>
        )}
      </div>
    </div>
  );
}
