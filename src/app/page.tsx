"use client";

import { useTheme } from "@/components/theme-provider";
import { EditorialLanding } from "@/components/landing/editorial-landing";
import { ClassicDarkLanding } from "@/components/landing/classic-dark-landing";

export default function HomePage() {
  const { theme } = useTheme();
  return theme === "dark" ? <ClassicDarkLanding /> : <EditorialLanding />;
}
