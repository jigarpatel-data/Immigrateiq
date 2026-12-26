export type ScoreAgentId =
  | "crs"
  | "ontario_workforce_priority"
  | "ontario_pnp"
  | "bc_pnp"
  | "unclear";

/** Which agents have an AI interview vs classic-only in Phase 1. */
export function agentLaunchInfo(agent: ScoreAgentId): {
  status: "ai_ready" | "classic_only" | "coming_soon";
  href: string;
  label: string;
} {
  switch (agent) {
    case "crs":
      return {
        status: "ai_ready",
        href: "/crs-ai-calculator?mode=interview",
        label: "Start CRS AI Interview",
      };
    case "ontario_workforce_priority":
      return {
        status: "classic_only",
        href: "/ontario-workforce-priority-calculator",
        label: "Open OWPS Calculator",
      };
    case "bc_pnp":
      return {
        status: "classic_only",
        href: "/bc-skills-immigration-calculator",
        label: "Open BC Skills Immigration Calculator",
      };
    case "ontario_pnp":
      return {
        status: "coming_soon",
        href: "/score-calculator",
        label: "Back to Score Calculator hub",
      };
    default:
      return {
        status: "coming_soon",
        href: "/score-calculator",
        label: "Back to Score Calculator hub",
      };
  }
}
