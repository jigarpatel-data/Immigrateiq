
"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { CustomGoogleIcon } from "@/components/icons";
import { BrandMark } from "@/components/brand-mark";
import { Loader2, Eye, EyeOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  handleSignIn,
  handleSignUp,
  handleSignOut,
  handleGoogleSignIn,
  handlePasswordReset,
  sendEmailSignInLink,
  waitForFirebaseUser,
} from "@/lib/auth";
import { setSessionCookie } from "@/lib/session";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { getCheckoutUrl } from "@/lib/stripe";
import { app } from "@/lib/firebase";

const nameSchema = z.string().trim().min(1, { message: "Name is required." }).max(80, { message: "Name must be no more than 80 characters long." });
const emailSchema = z.string().email({ message: "Invalid email address." });

const signUpSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: z
    .string()
    .min(8, { message: "Password must be at least 8 characters long." })
    .max(20, { message: "Password must be no more than 20 characters long." })
    .regex(/[a-z]/, { message: "Password must contain at least one lowercase letter." })
    .regex(/[A-Z]/, { message: "Password must contain at least one uppercase letter." })
    .regex(/[0-9]/, { message: "Password must contain at least one number." })
    .regex(/[^a-zA-Z0-9]/, { message: "Password must contain at least one special character." }),
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { message: "Password is required." }),
});

const passwordResetSchema = z.object({
    email: z.string().email({ message: "Please enter a valid email address." }),
});

type AuthFormProps = {
  mode?: "signin" | "signup";
};

export function AuthForm({ mode = "signin" }: AuthFormProps) {
  const [loading, setLoading] = useState(false);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);
  const [isEmailLinkSentDialogOpen, setIsEmailLinkSentDialogOpen] = useState(false);
  const [emailLinkSentMessage, setEmailLinkSentMessage] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const { toast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectToCheckout = searchParams.get("redirect_to") === "checkout";
  const showSignupTabs = mode === "signup";
  const checkoutPlan = searchParams.get("plan") === "basic" ? "basic" : "premium";

  const loginForm = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const signUpForm = useForm<z.infer<typeof signUpSchema>>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });
  
  const passwordResetForm = useForm<z.infer<typeof passwordResetSchema>>({
    resolver: zodResolver(passwordResetSchema),
    defaultValues: { email: "" },
  });

  useEffect(() => {
    if (searchParams.get("tab") === "signup" && !showSignupTabs) {
      router.replace("/#pricing");
    }
  }, [searchParams, showSignupTabs, router]);

  const checkoutBannerMessage = redirectToCheckout
    ? checkoutPlan === "basic"
      ? "You have selected the Basic plan ($1/mo)."
      : "You have selected the Premium plan ($5/mo)."
    : null;
  const queryString = searchParams.toString();
  const signUpHref = queryString ? `/signup/auth?${queryString}` : "/signup/auth";

  const navigateAfterAuth = async () => {
    const redirectTo = searchParams.get("redirect_to");

    if (redirectTo === "chatbot") {
      const q = searchParams.get("q")?.trim();
      router.replace(q ? `/chatbot?q=${encodeURIComponent(q)}` : "/chatbot");
      return;
    }

    if (redirectTo !== "checkout") {
      router.replace("/dashboard");
      return;
    }

    if (!app) {
      toast({
        title: "Configuration error",
        description: "Firebase is not configured.",
        variant: "destructive",
      });
      router.replace("/#pricing");
      return;
    }
    const priceId =
      checkoutPlan === "basic"
        ? process.env.NEXT_PUBLIC_STRIPE_PRICE_ID_BASIC
        : process.env.NEXT_PUBLIC_STRIPE_PRICE_ID;
    if (!priceId) {
      toast({
        variant: "destructive",
        title: "Checkout unavailable",
        description:
          checkoutPlan === "basic"
            ? "Add NEXT_PUBLIC_STRIPE_PRICE_ID_BASIC (Stripe Price id) for Basic."
            : "Add NEXT_PUBLIC_STRIPE_PRICE_ID (Stripe Price id) for Premium.",
      });
      router.replace("/#pricing");
      return;
    }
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
      window.location.replace(`${window.location.origin}/#pricing`);
    }
  };

  const onLoginSubmit = async (values: z.infer<typeof loginSchema>) => {
    setLoading(true);
    let signedIn = false;
    try {
      const { error, user } = await handleSignIn(values.email, values.password);
      if (error) {
        toast({
          title: "Login Failed",
          description: error,
          variant: "destructive",
        });
        return;
      }
      if (user) {
        signedIn = true;
        const sessionResult = await setSessionCookie(await user.getIdToken());
        if (!sessionResult.ok) {
          await handleSignOut();
          toast({
            title: "Login Failed",
            description: sessionResult.error,
            variant: "destructive",
          });
          return;
        }
        await waitForFirebaseUser();
        await navigateAfterAuth();
      }
    } catch (err) {
      if (signedIn) {
        await handleSignOut();
      }
      toast({
        title: "Login Failed",
        description: err instanceof Error ? err.message : "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const onSignUpSubmit = async (values: z.infer<typeof signUpSchema>) => {
    setLoading(true);
    let signedIn = false;
    try {
      const { error, user } = await handleSignUp(values.email, values.password, values.name);
      if (error) {
        toast({
          title: "Sign Up Failed",
          description: error,
          variant: "destructive",
        });
        return;
      }
      if (user) {
        signedIn = true;
        const sessionResult = await setSessionCookie(await user.getIdToken());
        if (!sessionResult.ok) {
          await handleSignOut();
          toast({
            title: "Sign Up Failed",
            description: sessionResult.error,
            variant: "destructive",
          });
          return;
        }
        await waitForFirebaseUser();
        await navigateAfterAuth();
      }
    } catch (err) {
      if (signedIn) {
        await handleSignOut();
      }
      toast({
        title: "Sign Up Failed",
        description: err instanceof Error ? err.message : "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const onSendSignInLink = async () => {
    const email = loginForm.getValues("email");
    const parsedEmail = emailSchema.safeParse(email);
    if (!parsedEmail.success) {
      loginForm.setError("email", { message: parsedEmail.error.issues[0]?.message ?? "Invalid email address." });
      return;
    }

    setLoading(true);
    try {
      const redirectTo = searchParams.get("redirect_to");
      const { error } = await sendEmailSignInLink({
        email: parsedEmail.data,
        mode: "signin",
        redirectTo: redirectTo === "checkout" || redirectTo === "chatbot" ? redirectTo : undefined,
        plan: redirectTo === "checkout" ? checkoutPlan : undefined,
        q: searchParams.get("q")?.trim() || undefined,
      });

      if (error) {
        toast({
          title: "Could not send sign-in link",
          description: error,
          variant: "destructive",
        });
        return;
      }

      setEmailLinkSentMessage("We sent you a secure sign-in link. Open it from your email to continue.");
      setIsEmailLinkSentDialogOpen(true);
    } finally {
      setLoading(false);
    }
  };

  const onSendSignUpLink = async () => {
    const name = signUpForm.getValues("name");
    const email = signUpForm.getValues("email");
    const parsedName = nameSchema.safeParse(name);
    const parsedEmail = emailSchema.safeParse(email);

    if (!parsedName.success) {
      signUpForm.setError("name", { message: parsedName.error.issues[0]?.message ?? "Name is required." });
    }
    if (!parsedEmail.success) {
      signUpForm.setError("email", { message: parsedEmail.error.issues[0]?.message ?? "Invalid email address." });
    }
    if (!parsedName.success || !parsedEmail.success) return;

    setLoading(true);
    try {
      const { error } = await sendEmailSignInLink({
        email: parsedEmail.data,
        mode: "signup",
        displayName: parsedName.data,
        redirectTo: redirectToCheckout ? "checkout" : undefined,
        plan: checkoutPlan,
      });

      if (error) {
        toast({
          title: "Could not send sign-up link",
          description: error,
          variant: "destructive",
        });
        return;
      }

      setEmailLinkSentMessage("We sent you a secure link to create your account. Open it from your email to continue.");
      setIsEmailLinkSentDialogOpen(true);
    } finally {
      setLoading(false);
    }
  };

  const onPasswordResetSubmit = async (values: z.infer<typeof passwordResetSchema>) => {
    setLoading(true);
    const { error } = await handlePasswordReset(values.email);
    if (error) {
        toast({
            title: "Error",
            description: error,
            variant: "destructive",
        });
    } else {
        toast({
            title: "Password Reset Email Sent",
            description: "Please check your inbox for instructions.",
        });
        setIsResetDialogOpen(false);
        passwordResetForm.reset();
    }
    setLoading(false);
  };


  const onGoogleSignIn = async () => {
    setLoading(true);
    let signedIn = false;
    try {
      const { error, user } = await handleGoogleSignIn();
      if (error) {
        toast({
          title: "Google Sign-In Failed",
          description: error,
          variant: "destructive",
        });
        return;
      }
      if (user) {
        signedIn = true;
        const sessionResult = await setSessionCookie(await user.getIdToken());
        if (!sessionResult.ok) {
          await handleSignOut();
          toast({
            title: "Google Sign-In Failed",
            description: sessionResult.error,
            variant: "destructive",
          });
          return;
        }
        await waitForFirebaseUser();
        await navigateAfterAuth();
      }
    } catch (err) {
      if (signedIn) {
        await handleSignOut();
      }
      toast({
        title: "Google Sign-In Failed",
        description: err instanceof Error ? err.message : "Something went wrong. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
    <AlertDialog open={isResetDialogOpen} onOpenChange={setIsResetDialogOpen}>
      {showSignupTabs ? (
        <div className="w-full">
          <div className="rounded-2xl border bg-card text-card-foreground editorial-card-surface p-6 sm:p-8">
            {checkoutBannerMessage && (
              <div className="mb-4 text-center text-sm p-3 bg-muted rounded-xl text-muted-foreground">
                <p>{checkoutBannerMessage}</p>
              </div>
            )}
            <Form {...signUpForm}>
              <form onSubmit={signUpForm.handleSubmit(onSignUpSubmit)} className="space-y-4">
                <FormField
                  control={signUpForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input type="text" placeholder="Your name" autoComplete="name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={signUpForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="m@example.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={signUpForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input type={showSignUpPassword ? "text" : "password"} {...field} />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="absolute inset-y-0 right-0 h-full px-3 text-muted-foreground"
                            onClick={() => setShowSignUpPassword((prev) => !prev)}
                          >
                            {showSignUpPassword ? <EyeOff className="h-5 w-5"/> : <Eye className="h-5 w-5"/>}
                          </Button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Sign Up
                </Button>
                <Button type="button" variant="outline" className="w-full" disabled={loading} onClick={onSendSignUpLink}>
                  Email me a sign-up link
                </Button>
              </form>
            </Form>
            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground font-mono tracking-[0.14em] dark:font-body dark:tracking-normal">Or sign up with</span>
              </div>
            </div>
            <Button variant="outline" className="w-full" onClick={onGoogleSignIn} disabled={loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CustomGoogleIcon className="mr-2 h-5 w-5" />}
              Google
            </Button>
            <p className="mt-4 text-center text-xs text-muted-foreground px-1 leading-relaxed">
              By creating an account, you agree to the Terms of Service and Privacy Policy.
            </p>
          </div>
        </div>
      ) : (
        <div className="w-full">
          <div className="rounded-2xl border bg-card text-card-foreground editorial-card-surface p-6 sm:p-8">
            <Form {...loginForm}>
              <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4">
                <FormField
                  control={loginForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="m@example.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={loginForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Password</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input type={showLoginPassword ? "text" : "password"} {...field} />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="absolute inset-y-0 right-0 h-full px-3 text-muted-foreground"
                            onClick={() => setShowLoginPassword((prev) => !prev)}
                          >
                            {showLoginPassword ? <EyeOff className="h-5 w-5"/> : <Eye className="h-5 w-5"/>}
                          </Button>
                        </div>
                      </FormControl>
                      <div className="flex justify-end">
                        <AlertDialogTrigger asChild>
                          <Button variant="link" type="button" className="text-xs h-auto p-0 text-muted-foreground">Forgot Password?</Button>
                        </AlertDialogTrigger>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Login
                </Button>
                <Button type="button" variant="outline" className="w-full" disabled={loading} onClick={onSendSignInLink}>
                  Email me a sign-in link
                </Button>
              </form>
            </Form>
            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-muted-foreground font-mono tracking-[0.14em] dark:font-body dark:tracking-normal">Or continue with</span>
              </div>
            </div>
            <Button variant="outline" className="w-full" onClick={onGoogleSignIn} disabled={loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CustomGoogleIcon className="mr-2 h-5 w-5" />}
              Google
            </Button>
            <p className="mt-4 text-center text-sm text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link href={redirectToCheckout ? signUpHref : "/#pricing"} className="font-medium text-foreground underline underline-offset-2">
                Sign up
              </Link>
            </p>
          </div>
        </div>
      )}
      <AlertDialogContent>
        <Form {...passwordResetForm}>
          <form onSubmit={passwordResetForm.handleSubmit(onPasswordResetSubmit)}>
            <AlertDialogHeader className="items-center text-center">
               <Link href="/" className="flex flex-col items-center gap-2 text-center">
                    
                    <h1 className="text-xl">
                      <BrandMark />
                    </h1>
              </Link>
              <AlertDialogTitle>Forgot Password?</AlertDialogTitle>
              <AlertDialogDescription>
                Enter your email address below, and we&apos;ll send you a link to reset your password.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <div className="py-4 space-y-4">
              <FormField
                control={passwordResetForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input type="email" placeholder="your@email.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="text-xs text-muted-foreground space-y-1 pt-4 border-t">
                  <p className="font-bold">Your new password must contain:</p>
                  <div>- At least 8 characters long</div>
                  <div>- A number (0-9) and a symbol</div>
                  <div>- Lowercase (a-z) & uppercase (A-Z)</div>
              </div>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel type="button" onClick={() => passwordResetForm.reset()}>Cancel</AlertDialogCancel>
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Send Reset Link
              </Button>
            </AlertDialogFooter>
          </form>
        </Form>
      </AlertDialogContent>
    </AlertDialog>
    <AlertDialog open={isEmailLinkSentDialogOpen} onOpenChange={setIsEmailLinkSentDialogOpen}>
      <AlertDialogContent className="max-w-md text-center sm:text-center">
        <AlertDialogHeader className="items-center text-center">
          <AlertDialogTitle className="text-2xl">Check your email</AlertDialogTitle>
          <AlertDialogDescription className="text-base leading-relaxed">
            {emailLinkSentMessage}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="sm:justify-center">
          <Button type="button" onClick={() => setIsEmailLinkSentDialogOpen(false)}>
            Got it
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  );
}
