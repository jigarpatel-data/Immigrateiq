"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

export type SiteTheme = "editorial" | "maple" | "dark";

export const THEME_ORDER: readonly SiteTheme[] = [
  "editorial",
  "maple",
  "dark",
] as const;

export const THEME_STORAGE_KEY = "nextstop-theme";

function isSiteTheme(value: unknown): value is SiteTheme {
  return value === "editorial" || value === "maple" || value === "dark";
}

/** Runs synchronously in <head> before paint to prevent theme flash. */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var theme=(t==="dark"||t==="maple"||t==="editorial")?t:"editorial";var d=document.documentElement;d.dataset.theme=theme;if(theme==="dark"){d.classList.add("dark");}else{d.classList.remove("dark");}}catch(e){}})();`;

type ThemeContextValue = {
  theme: SiteTheme;
  mounted: boolean;
  setTheme: (theme: SiteTheme) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyThemeToDocument(next: SiteTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = next;
  if (next === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<SiteTheme>("editorial");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    let initial: SiteTheme = "editorial";
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (isSiteTheme(stored)) {
        initial = stored;
      } else if (isSiteTheme(document.documentElement.dataset.theme)) {
        initial = document.documentElement.dataset.theme;
      }
    } catch {
      if (isSiteTheme(document.documentElement.dataset.theme)) {
        initial = document.documentElement.dataset.theme;
      }
    }
    setThemeState(initial);
    applyThemeToDocument(initial);
    setMounted(true);
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY) return;
      const next: SiteTheme = isSiteTheme(event.newValue)
        ? event.newValue
        : "editorial";
      setThemeState(next);
      applyThemeToDocument(next);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setTheme = useCallback((next: SiteTheme) => {
    setThemeState(next);
    applyThemeToDocument(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors (private mode, quota, etc.)
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const idx = THEME_ORDER.indexOf(prev);
      const next: SiteTheme = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
      applyThemeToDocument(next);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ theme, mounted, setTheme, toggleTheme }),
    [theme, mounted, setTheme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return ctx;
}
