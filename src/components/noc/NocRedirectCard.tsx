"use client";

import { HelpCircle } from "lucide-react";
import type { NocRedirectResult } from "@/components/noc/types";

type Props = {
  data: NocRedirectResult;
};

export function NocRedirectCard({ data }: Props) {
  const { message, suggestions } = data;

  return (
    <div className="w-full overflow-hidden rounded-2xl border border-accent/30 bg-accent/5 text-foreground">
      <div className="flex items-start gap-3 p-5">
        <HelpCircle
          className="mt-0.5 h-5 w-5 shrink-0 text-accent"
          aria-hidden
        />
        <div className="min-w-0">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {message}
          </p>

          {suggestions.length > 0 ? (
            <div className="mt-3">
              <p className="mb-2 text-xs font-medium uppercase tracking-widest text-accent">
                Try including:
              </p>
              <ul className="space-y-1.5">
                {suggestions.map((s, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-sm text-muted-foreground"
                  >
                    <span
                      className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent/60"
                      aria-hidden
                    />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
