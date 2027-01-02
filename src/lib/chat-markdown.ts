import { marked } from "marked";
import DOMPurify from "isomorphic-dompurify";

/**
 * Render assistant Markdown (tables, lists, headings, links) into sanitized HTML.
 * Ensures external http(s) links open safely in a new tab.
 */
export function renderChatMarkdown(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const parsed = marked.parse(trimmed, {
    gfm: true,
    breaks: true,
  }) as string;

  const clean = DOMPurify.sanitize(parsed, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ["target", "rel"],
  });

  // Add safe external link attributes to http(s) anchors after DOMPurify sanitization.
  return clean.replace(
    /<a\b([^>]*\bhref="https?:\/\/[^"]*"[^>]*)>/gi,
    (_full, attrs: string) => {
      const stripped = attrs
        .replace(/\s+target="[^"]*"/gi, "")
        .replace(/\s+rel="[^"]*"/gi, "");
      return `<a${stripped} target="_blank" rel="noopener noreferrer">`;
    }
  );
}
