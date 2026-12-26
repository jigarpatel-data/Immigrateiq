import type { Metadata } from "next";
import { Inter, Outfit } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/hooks/use-auth";
import { FirestoreListenerErrorToast } from "@/components/firestore-listener-error-toast";
import "@/lib/env";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-brand",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Next Stop",
  description: "Simplifying Immigration for Canada",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      translate="no"
      className={`dark ${inter.variable} ${outfit.variable}`}
    >
      <body className="font-body antialiased">
        <AuthProvider>
          {children}
          <FirestoreListenerErrorToast />
        </AuthProvider>
        <Toaster />
      </body>
    </html>
  );
}
