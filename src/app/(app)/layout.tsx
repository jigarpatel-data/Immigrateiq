
"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarInset,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  ArrowLeft,
  Bot,
  Calculator,
  ClipboardList,
  GanttChart,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  PanelLeft,
  Menu,
  Route,
  User,
  MailWarning,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { handleSignOut, resendVerificationEmail } from "@/lib/auth";
import { clearSessionCookie } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/brand-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { doc, setDoc } from "firebase/firestore";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const navItems = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/draw-tracker", icon: GanttChart, label: "Draw Tracker" },
  { href: "/program-tracker", icon: ClipboardList, label: "Program Tracker" },
  { href: "/program-finder", icon: Route, label: "Program Finder" },
  { href: "/score-calculator", icon: Calculator, label: "Score Calculator" },
  { href: "/chatbot", icon: Bot, label: "AI Assistant" },
  { href: "/faq", icon: HelpCircle, label: "FAQ" },
  { href: "/profile", icon: User, label: "Profile" },
];

function isRouteActive(pathname: string, href: string): boolean {
  if (href.startsWith("/#")) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function AppLayoutComponent({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const router = useRouter();

  const onSignOut = async () => {
    await clearSessionCookie();
    await handleSignOut();
    router.push('/signin/auth');
  }

  const visibleNavItems = user ? navItems : [];

  const SidebarLayout = ({ children: mainContent }: { children: React.ReactNode }) => {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { setOpenMobile } = useSidebar();
    const { toast } = useToast();
    const [isEmailVerified, setIsEmailVerified] = React.useState(user?.emailVerified ?? false);
    const [isCheckingVerification, setIsCheckingVerification] = React.useState(false);

    React.useEffect(() => {
      setIsEmailVerified(user?.emailVerified ?? false);
    }, [user]);

    const handleLinkClick = () => {
      setOpenMobile(false);
    };

    const handleResendVerification = async () => {
        const { error } = await resendVerificationEmail();
        if (error) {
            toast({
                variant: "destructive",
                title: "Error",
                description: error,
            });
        } else {
            toast({
                title: "Verification Email Sent",
                description: "A new verification link has been sent to your inbox.",
            });
        }
    };

    const handleCheckVerification = async () => {
      if (!user) return;

      setIsCheckingVerification(true);
      try {
        await user.reload();
        setIsEmailVerified(user.emailVerified);
        if (db) {
          await setDoc(
            doc(db, "customers", user.uid),
            { emailVerified: user.emailVerified },
            { merge: true }
          );
        }

        if (user.emailVerified) {
          toast({
            title: "Email verified",
            description: "Thanks for verifying your email.",
          });
        } else {
          toast({
            title: "Email not verified yet",
            description: "Open the verification link in your inbox, then try again.",
          });
        }
      } catch {
        toast({
          variant: "destructive",
          title: "Could not check email",
          description: "Please try again in a moment.",
        });
      } finally {
        setIsCheckingVerification(false);
      }
    };

    const currentPage = navItems.find(item => isRouteActive(pathname, item.href));
    const isChatbotRoute = pathname === "/chatbot" || pathname.startsWith("/chatbot/");
    const isCalculatorRoute =
      pathname.startsWith("/crs-calculator") ||
      pathname.startsWith("/crs-ai-calculator") ||
      pathname.startsWith("/ontario-workforce-priority-calculator") ||
      pathname.startsWith("/ontario-workforce-priority-ai-calculator") ||
      pathname.startsWith("/bc-skills-immigration-calculator") ||
      pathname.startsWith("/bc-entrepreneur-base-calculator") ||
      pathname.startsWith("/manitoba-swo-calculator") ||
      pathname.startsWith("/manitoba-eoi-calculator") ||
      pathname.startsWith("/saskatchewan-sinp-calculator") ||
      pathname.startsWith("/alberta-eoi-calculator");
    const pageTitle = currentPage
      ? currentPage.label
      : pathname.startsWith("/crs-ai-calculator")
        ? "CRS AI Interview"
        : pathname.startsWith("/crs-calculator")
          ? "CRS Calculator"
          : pathname.startsWith("/ontario-workforce-priority-ai-calculator")
            ? "Ontario Workforce Priority AI"
            : pathname.startsWith("/ontario-workforce-priority-calculator")
              ? "Ontario Workforce Priority"
              : pathname.startsWith("/bc-skills-immigration-calculator")
                ? "BC Skills Immigration"
                : pathname.startsWith("/bc-entrepreneur-base-calculator")
                  ? "BC Entrepreneur – Base"
                  : pathname.startsWith("/manitoba-eoi-calculator") ||
                      pathname.startsWith("/manitoba-swo-calculator")
                    ? "Manitoba PNP Calculator"
                    : pathname.startsWith("/saskatchewan-sinp-calculator")
                      ? "Saskatchewan PNP (SINP)"
                      : pathname.startsWith("/alberta-eoi-calculator")
                        ? "Alberta PNP (AAIP)"
                        : "";
    const HeaderIcon = isCalculatorRoute ? Calculator : (currentPage?.icon ?? null);
    const calculatorBackHref = searchParams.get("from") === "dashboard" ? "/dashboard" : "/score-calculator";
    const calculatorBackLabel = calculatorBackHref === "/dashboard" ? "Back to Dashboard" : "Back to Score Calculator";

    return (
      <>
        <Sidebar collapsible="icon">
          <SidebarHeader className="h-14 flex items-center p-0 border-b border-sidebar-border group-data-[collapsible=icon]:justify-center">
             <div className="flex items-center justify-between w-full h-full px-4 group-data-[collapsible=icon]:justify-center">
                <Link href="/dashboard" className="flex items-center gap-2 group-data-[collapsible=icon]:hidden">
                   <BrandMark className="text-lg" />
                </Link>
                <SidebarTrigger>
                  <PanelLeft />
                </SidebarTrigger>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarMenu>
              {visibleNavItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <Link href={item.href} onClick={handleLinkClick}>
                    <SidebarMenuButton
                      isActive={isRouteActive(pathname, item.href)}
                      tooltip={{ children: item.label }}
                      className="h-10 text-sm font-medium"
                    >
                      <item.icon className="h-4 w-4" />
                      <span className="group-data-[collapsible=icon]:hidden">{item.label}</span>
                    </SidebarMenuButton>
                  </Link>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter>
              <div className="w-full px-2 pt-2 flex justify-start group-data-[collapsible=icon]:justify-center">
                <ThemeToggle
                  compact
                  className="w-full justify-start group-data-[collapsible=icon]:w-9 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:justify-center [&>span]:group-data-[collapsible=icon]:hidden"
                />
              </div>
              {user ? (
                <div className="w-full flex flex-col gap-2 p-2">
                   <Link href="/profile" onClick={handleLinkClick} className="w-full">
                      <div className="flex min-w-0 items-center justify-start group-data-[collapsible=icon]:justify-center gap-2 w-full p-2 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground rounded-xl transition-colors">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback>
                                <User className="h-5 w-5" />
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1 text-left group-data-[collapsible=icon]:hidden">
                            <p className="font-medium text-sm truncate">{user.displayName ?? user.email}</p>
                          </div>
                      </div>
                    </Link>
                    <Button variant="ghost" onClick={onSignOut} className="w-full justify-start group-data-[collapsible=icon]:justify-center text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground rounded-xl">
                      <LogOut className="h-4 w-4 mr-2 group-data-[collapsible=icon]:mr-0"/>
                      <span className="group-data-[collapsible=icon]:hidden">Logout</span>
                    </Button>
                </div>
              ) : (
                 <div className="w-full flex flex-col gap-2 p-2">
                  <Link href="/signin/auth">
                    <Button variant="accent" className="w-full rounded-full">Sign In</Button>
                  </Link>
                </div>
              )}
            </SidebarFooter>
        </Sidebar>
        <SidebarInset
          className={cn(
            "flex flex-col",
            isChatbotRoute ? "h-dvh overflow-hidden" : "min-h-screen"
          )}
        >
          {/* Frosted-glass sticky header */}
          <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-4 header-glass px-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                  <SidebarTrigger className="lg:hidden">
                    <Menu />
                  </SidebarTrigger>
                  {isCalculatorRoute && (
                    <Link
                      href={calculatorBackHref}
                      className="flex items-center justify-center rounded-xl p-1.5 hover:bg-accent/10 hover:text-accent transition-colors"
                      aria-label={calculatorBackLabel}
                    >
                      <ArrowLeft className="h-5 w-5" />
                    </Link>
                  )}
                  <h1
                    className={cn(
                      "flex shrink-0 items-center gap-2 text-title",
                      isCalculatorRoute
                        ? "text-[15px] font-medium tracking-[-0.01em] font-serif dark:font-body"
                        : "font-serif text-[22px] font-normal tracking-[-0.02em] dark:font-body dark:text-xl dark:font-semibold dark:tracking-[-0.02em]"
                    )}
                  >
                    {HeaderIcon && <HeaderIcon className="h-4 w-4 text-accent" />}
                    {pageTitle}
                  </h1>
                  {isChatbotRoute && (
                    <div id="chatbot-header-slot" className="flex min-w-0 items-center" />
                  )}
              </div>
               <div className="flex shrink-0 items-center gap-3">
                 <ThemeToggle compact />
                 {user && (
                   <Link href="/profile">
                       <Avatar className="h-8 w-8 ring-2 ring-border/60 hover:ring-accent/50 transition-all">
                           <AvatarFallback>
                             <User className="h-4 w-4" />
                           </AvatarFallback>
                       </Avatar>
                    </Link>
                 )}
               </div>
          </header>
          <div className={cn("flex-1", isChatbotRoute && "flex min-h-0 flex-col overflow-hidden")}>
            <main
              className={cn(
                isChatbotRoute
                  ? "flex min-h-0 flex-1 flex-col overflow-hidden p-0"
                  : "p-4 sm:p-6"
              )}
            >
              {mainContent}
            </main>
          </div>
        </SidebarInset>
        <AlertDialog open={Boolean(user && !isEmailVerified)}>
          <AlertDialogContent className="max-w-md text-center sm:text-center">
            <AlertDialogHeader className="items-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-yellow-100 text-yellow-700 dark:bg-yellow-900/50 dark:text-yellow-300">
                <MailWarning className="h-7 w-7" />
              </div>
              <AlertDialogTitle className="text-2xl">Verify your email</AlertDialogTitle>
              <AlertDialogDescription className="text-base leading-relaxed">
                We sent a verification link to {user?.email ?? "your email"}. Please verify your email before continuing.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2 sm:flex-col sm:space-x-0">
              <Button onClick={handleCheckVerification} disabled={isCheckingVerification} className="w-full">
                {isCheckingVerification ? "Checking..." : "I verified my email"}
              </Button>
              <Button variant="outline" onClick={handleResendVerification} className="w-full">
                Resend verification email
              </Button>
              <Button variant="ghost" onClick={onSignOut} className="w-full text-muted-foreground">
                Sign out
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </>
    );
  };

  return (
    <SidebarProvider>
      <SidebarLayout>{children}</SidebarLayout>
    </SidebarProvider>
  );
}

export default AppLayoutComponent;
