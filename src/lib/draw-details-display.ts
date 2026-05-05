import { marked } from "marked";
import type { Draw } from "@/lib/draw-types";

const PLACEHOLDER_PHRASE = "no additional details available";

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, " ");
}

/** Markdown / plain text from a draw row → HTML, or null if empty. */
export function parseDrawDetailsMarkdown(raw: string | undefined): string | null {
  const t = raw?.trim();
  if (!t) return null;
  return marked.parse(t, { breaks: true }) as string;
}

function fetchedIsPlaceholderOrEmpty(fetched: string | undefined): boolean {
  if (fetched === undefined || fetched.trim() === "") return true;
  return stripTags(fetched).toLowerCase().includes(PLACEHOLDER_PHRASE);
}

/**
 * Panel body HTML: prefer successful fetch, else row `Details`, else default empty message.
 */
export function resolveDrawPanelDetailsHtml(
  draw: Draw | null,
  fetchedById: Record<string, string>,
  emptyFallbackHtml: string
): string {
  if (!draw) return emptyFallbackHtml;

  const rowHtml = parseDrawDetailsMarkdown(draw.Details);
  const fetched = fetchedById[draw.id];

  if (fetched !== undefined && !fetchedIsPlaceholderOrEmpty(fetched)) {
    return fetched;
  }
  if (rowHtml) return rowHtml;
  if (fetched !== undefined) return fetched;
  return emptyFallbackHtml;
}

/** Spinner only when loading remote details and there is no row `Details` yet and no cached fetch. */
export function drawPanelDetailsShowLoader(
  draw: Draw | null,
  loading: boolean,
  fetchedById: Record<string, string>
): boolean {
  if (!loading || !draw) return false;
  if (parseDrawDetailsMarkdown(draw.Details)) return false;
  return fetchedById[draw.id] === undefined;
}
