/**
 * Converts Markdown and legacy escalated HTML wrapper tags into clean prose
 * without corrupting code generics such as {@code List<String>}.
 */

const LEGACY_SUMMARY = /<summary\b[^>]*>([\s\S]*?)<\/summary>/gi;
const ALLOWED_WRAPPER_TAGS = /<\/?(?:details|div|span|p|br)\b[^>]*>/gi;

/**
 * Converts legacy {@code <details><summary>...</summary>...</details>} blocks
 * from early community-escalation posts into safe Markdown while preserving
 * technical angle brackets like {@code List<String>}.
 */
export function normalizeLegacyPostMarkdown(body: string): string {
  if (!body.includes('<')) return body;
  return body
    .replace(LEGACY_SUMMARY, '\n\n**$1**\n\n')
    .replace(ALLOWED_WRAPPER_TAGS, '\n');
}

/** Strips Markdown syntax and legacy wrapper tags so card previews read cleanly. */
export function toPlainPreview(body: string): string {
  return body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(LEGACY_SUMMARY, ' $1 — ')
    .replace(ALLOWED_WRAPPER_TAGS, ' ')
    .replace(/(?:^|\s)#{1,6}\s+/gm, ' ')
    .replace(/^>\s?/gm, '')
    .replace(/[*_`]/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

