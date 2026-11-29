/**
 * Deduplicates RAG citations and remaps non-contiguous LLM bracket markers
 * (e.g. [1][2][3][5] after post-verification filtering) to contiguous 1..N
 * indices matching {@link CitationPanel}.
 */

import type { CitationItem } from '../chat-api';

function citationKey(item: CitationItem): string {
  const docName = item.fileName || item.documentId || 'doc';
  const loc = item.locator || item.excerpt.slice(0, 20);
  return `${docName}_${loc}`;
}

/** Deduplicates citations from the same document & locator while preserving order. */
export function deduplicateCitations(
  citations?: readonly CitationItem[],
): CitationItem[] {
  if (!citations || citations.length === 0) return [];
  const seen = new Set<string>();
  return citations.filter((item) => {
    const key = citationKey(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Builds a lookup from raw marker number ("5") to 1-based unique citation index (4). */
function buildDisplayNumberMap(citations: readonly CitationItem[]): Map<string, number> {
  const unique = deduplicateCitations(citations);
  const keyToDisplay = new Map<string, number>();
  unique.forEach((item, index) => keyToDisplay.set(citationKey(item), index + 1));

  const rawToDisplay = new Map<string, number>();
  citations.forEach((item, originalIdx) => {
    const display = keyToDisplay.get(citationKey(item));
    if (!display) return;
    rawToDisplay.set(String(originalIdx + 1), display);
    if (item.citationId) {
      const digits = item.citationId.replace(/\D+/g, '');
      if (digits) rawToDisplay.set(digits, display);
    }
  });
  return rawToDisplay;
}

/** Converts `[N]` markers into `[[display]](#citation-display)` links aligned with unique citations. */
export function prepareCitedMarkdown(
  content: string,
  citations?: readonly CitationItem[],
  provisional = false,
): { markdown: string; uniqueCitations: CitationItem[] } {
  const uniqueCitations = deduplicateCitations(citations);
  if (provisional || !citations || uniqueCitations.length === 0) {
    return {
      markdown: content.replace(/(?<!\[)\[(\d+)\](?!\()/g, '[[$1]](#citation-$1)'),
      uniqueCitations,
    };
  }
  const map = buildDisplayNumberMap(citations);
  const remapped = content.replace(/(?<!\[)\[(\d+)\](?!\()/g, (_full, raw: string) => {
    const display = map.get(raw);
    return display ? `[[${display}]](#citation-${display})` : `[[${raw}]](#citation-${raw})`;
  });
  const collapsed = remapped.replace(/(\[\[\d+\]\]\(#citation-\d+\))(?:\s*\1)+/g, '$1');
  return { markdown: collapsed, uniqueCitations };
}

