/**
 * Document API client functions.
 * Integrates with Core API document endpoints via fetchJson.
 *
 * @see api-contracts.md §4 (Tài liệu)
 */

import { fetchJson } from '../../lib/api-client';
import { uploadWithProgress } from '../../lib/upload-with-progress';

export type DocumentStatus =
  | 'PENDING_APPROVAL'
  | 'REJECTED'
  | 'PENDING'
  | 'PROCESSING'
  | 'PROCESSED'
  | 'FAILED'
  | 'DELETING';

export interface DocumentResponse {
  id: string;
  workspaceId: string;
  storageKey: string;
  originalName: string;
  mediaType: string;
  byteSize: number;
  sha256: string;
  status: DocumentStatus;
  ingestionVersion: number;
  pageOrBlockCount: number;
  version: number;
  createdAt: string;
  updatedAt: string;
  /** Member who contributed the document. */
  uploadedBy: string | null;
  /** Contributor email, resolved on moderation screens. */
  uploadedByEmail: string | null;
  /** Owner or editor who decided on the contribution. */
  approvedBy: string | null;
  approvedAt: string | null;
  /** Reason shown to the contributor when declined. */
  rejectionReason: string | null;
  /** What the contributor said the document contains. */
  contributionSummary: string | null;
  /** Why the contributor says the workspace needs it. */
  contributionReason: string | null;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface IngestionJobResponse {
  documentId: string;
  jobId: string;
  status: DocumentStatus;
  message: string;
}

export async function fetchWorkspaceDocuments(
  workspaceId: string,
  page = 0,
  size = 20
): Promise<PageResponse<DocumentResponse>> {
  return fetchJson<PageResponse<DocumentResponse>>(`/workspaces/${workspaceId}/documents?page=${page}&size=${size}`);
}

/**
 * Explains a contributed document to whoever reviews it. Required when the
 * uploader cannot publish directly.
 */
export interface ContributionContext {
  /** What the document contains. */
  summary: string;
  /** Why the workspace needs it. */
  reason: string;
}

export async function uploadWorkspaceDocument(
  workspaceId: string,
  file: File,
  onProgress?: (percent: number) => void,
  contribution?: ContributionContext
): Promise<IngestionJobResponse> {
  const formData = new FormData();
  formData.append('file', file);
  if (contribution) {
    formData.append('contributionSummary', contribution.summary);
    formData.append('contributionReason', contribution.reason);
  }

  // The shared helper refreshes an expired access token and sends again; this
  // hand-written XHR used to fail the first upload after a quiet spell.
  const data = await uploadWithProgress<IngestionJobResponse | IngestionJobResponse[]>(
    `/workspaces/${workspaceId}/documents`,
    formData,
    {
      onProgress,
      fallbackMessage: 'Lỗi khi tải lên tài liệu',
      networkMessage: 'Lỗi kết nối mạng khi tải lên tài liệu',
    },
  );
  const job = Array.isArray(data) ? data[0] : data;
  if (!job) throw new Error('Phản hồi từ máy chủ không hợp lệ');
  return job;
}

export async function uploadWorkspaceDocuments(
  workspaceId: string,
  files: File[],
  onProgressPerFile?: (fileIndex: number, percent: number) => void,
  contribution?: ContributionContext
): Promise<IngestionJobResponse[]> {
  if (!files || files.length === 0) {
    throw new Error('Không có tệp nào được chọn');
  }

  const results: IngestionJobResponse[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (!file) continue;

    const res = await uploadWorkspaceDocument(
      workspaceId,
      file,
      (percent) => {
        if (onProgressPerFile) {
          onProgressPerFile(i, percent);
        }
      },
      contribution
    );

    results.push(res);
  }

  return results;
}


export async function fetchIngestionJobStatus(
  workspaceId: string,
  documentId: string
): Promise<IngestionJobResponse> {
  return fetchJson<IngestionJobResponse>(`/workspaces/${workspaceId}/documents/${documentId}/jobs`);
}

export async function deleteWorkspaceDocument(workspaceId: string, documentId: string): Promise<void> {
  return fetchJson<void>(`/workspaces/${workspaceId}/documents/${documentId}`, {
    method: 'DELETE',
  });
}

/* ---------- Contribution approval ---------- */

/**
 * Lists member contributions awaiting an owner/editor decision.
 * Requires OWNER or EDITOR role in the workspace.
 */
export async function fetchPendingApprovals(
  workspaceId: string,
  page = 0,
  size = 20
): Promise<PageResponse<DocumentResponse>> {
  return fetchJson<PageResponse<DocumentResponse>>(
    `/workspaces/${workspaceId}/documents/pending-approval?page=${page}&size=${size}`
  );
}

/**
 * Returns how many contributions are awaiting a decision, for the tab badge.
 */
export async function fetchPendingApprovalCount(
  workspaceId: string
): Promise<{ pendingCount: number }> {
  return fetchJson<{ pendingCount: number }>(
    `/workspaces/${workspaceId}/documents/pending-approval/count`
  );
}

/**
 * Approves a contribution, releasing it into the ingestion pipeline so it
 * becomes retrievable by the AI.
 */
export async function approveDocument(
  workspaceId: string,
  documentId: string
): Promise<DocumentResponse> {
  return fetchJson<DocumentResponse>(
    `/workspaces/${workspaceId}/documents/${documentId}/approve`,
    { method: 'POST' }
  );
}

/**
 * Declines a contribution. It stays out of retrieval and the contributor sees
 * the reason.
 */
export async function rejectDocument(
  workspaceId: string,
  documentId: string,
  reason: string
): Promise<DocumentResponse> {
  return fetchJson<DocumentResponse>(
    `/workspaces/${workspaceId}/documents/${documentId}/reject`,
    { method: 'POST', body: JSON.stringify({ reason }) }
  );
}

/** Number of processed documents whose trusted chunk manifest is absent. */
export async function fetchManifestStatus(workspaceId: string): Promise<{ missingManifests: number; failedDocuments: number }> {
  return fetchJson(`/workspaces/${workspaceId}/documents/manifest-status`);
}

/** Queues missing manifests through Core's authorized ingestion pipeline. */
export async function repairDocumentManifests(workspaceId: string): Promise<{ queuedDocuments: number }> {
  return fetchJson(`/workspaces/${workspaceId}/documents/repair-manifests`, { method: 'POST' });
}

export const getDocuments = (workspaceId: string, page = 0, size = 20): Promise<DocumentResponse[]> =>
  fetchWorkspaceDocuments(workspaceId, page, size).then((res) => res.content);

export const deleteDocument = deleteWorkspaceDocument;
