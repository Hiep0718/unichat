/**
 * Loads the complete bounded document corpus of a workspace across pages.
 *
 * The document management table and chat composer must inspect the entire
 * workspace library (to detect duplicate filenames across pages and count all
 * RAG-ready sources), while respecting the Core API's max page size of 100.
 */

import { fetchWorkspaceDocuments } from './document-api';

import type { DocumentResponse } from './document-api';

const PAGE_BATCH_SIZE = 100;
const MAX_PAGES = 10;

/** Complete or safety-bounded document corpus snapshot for one workspace. */
export interface WorkspaceCorpusResult {
  readonly documents: DocumentResponse[];
  readonly totalElements: number;
  readonly truncated: boolean;
}

/**
 * Fetches every page of workspace documents up to {@code MAX_PAGES * PAGE_BATCH_SIZE}.
 */
export async function loadAllWorkspaceDocuments(
  workspaceId: string,
  batchSize = PAGE_BATCH_SIZE,
  maxPages = MAX_PAGES,
): Promise<WorkspaceCorpusResult> {
  const first = await fetchWorkspaceDocuments(workspaceId, 0, batchSize);
  const items: DocumentResponse[] = [...(first.content ?? [])];
  const totalPages = Math.max(1, first.totalPages ?? 1);
  const totalElements = typeof first.totalElements === 'number' ? first.totalElements : items.length;
  const limit = Math.min(totalPages, maxPages);

  for (let page = 1; page < limit; page += 1) {
    const next = await fetchWorkspaceDocuments(workspaceId, page, batchSize);
    if (next.content?.length) {
      items.push(...next.content);
    }
  }

  return {
    documents: items,
    totalElements: Math.max(totalElements, items.length),
    truncated: totalPages > maxPages,
  };
}

