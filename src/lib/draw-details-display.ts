import { marked } from "marked";
import DOMPurify from "isomorphic-dompurify";
import type { Draw } from "@/lib/draw-types";

const PLACEHOLDER_PHRASE = "no additional details available";

function stripTags(html: string): string {
  return html.replace(/<[^>]+>/g, " ");
}

function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
  });
}

/** Markdown / plain text from a draw row → sanitized HTML, or null if empty. */
export function parseDrawDetailsMarkdown(raw: string | undefined): string | null {
  const t = raw?.trim();
  if (!t) return null;
  const html = marked.parse(t, { breaks: true }) as string;
  return sanitizeHtml(html);
}

/** Sanitize already-rendered or fetched HTML before injecting into the DOM. */
export function sanitizeDrawDetailsHtml(html: string): string {
  return sanitizeHtml(html);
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
    return sanitizeHtml(fetched);
  }
  if (rowHtml) return rowHtml;
  if (fetched !== undefined) return sanitizeHtml(fetched);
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
