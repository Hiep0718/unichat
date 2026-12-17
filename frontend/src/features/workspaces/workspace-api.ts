/**
 * Workspace API client functions.
 * Communicates with Core API workspace endpoints via fetchJson.
 */
import { fetchJson, getAccessToken } from '../../lib/api-client';
import { randomUuid } from '../../lib/random-uuid';

import type {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
  PagedResponse,
  WorkspaceDto,
} from './workspace-schema';

/**
 * Fetches paginated workspaces visible to the authenticated user.
 *
 * @param page zero-based page number
 * @param size items per page (max 100)
 */
export function getWorkspaces(
  page = 0,
  size = 20,
): Promise<PagedResponse<WorkspaceDto>> {
  return fetchJson(`/workspaces?page=${page}&size=${size}`);
}

/**
 * Creates a new workspace with the given data.
 * Sends an Idempotency-Key header to prevent duplicate creation.
 */
export function createWorkspace(
  data: CreateWorkspaceInput,
): Promise<WorkspaceDto> {
  const idempotencyKey = randomUuid();

  return fetchJson('/workspaces', {
    method: 'POST',
    body: JSON.stringify(data),
    headers: { 'Idempotency-Key': idempotencyKey },
  });
}

/**
 * Fetches a single workspace by ID.
 * Public workspaces bypass ACL; private/shared require membership.
 *
 * @param workspaceId workspace identifier
 */
export function getWorkspace(workspaceId: string): Promise<WorkspaceDto> {
  return fetchJson(`/workspaces/${workspaceId}`);
}

/**
 * Updates workspace metadata.
 * Sends expectedVersion for optimistic locking.
 *
 * @param workspaceId workspace identifier
 * @param data partial update fields
 */
export function updateWorkspace(
  workspaceId: string,
  data: UpdateWorkspaceInput,
): Promise<WorkspaceDto> {
  return fetchJson(`/workspaces/${workspaceId}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export type CreateWorkspacePayload = CreateWorkspaceInput;
export const fetchWorkspace = getWorkspace;

/**
 * Deletes a workspace by ID. Only the owner can perform this action.
 */
export function deleteWorkspace(workspaceId: string): Promise<void> {
  return fetchJson(`/workspaces/${workspaceId}`, {
    method: 'DELETE',
  });
}

/**
 * Fetches public workspaces the user has not yet joined.
 *
 * @param page   zero-based page number
 * @param size   items per page (max 100)
 * @param search optional search term for name/description
 */
export function getPublicWorkspaces(
  page = 0,
  size = 20,
  search?: string,
  topic?: string,
): Promise<PagedResponse<WorkspaceDto>> {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (search?.trim()) {
    params.set('search', search.trim());
  }
  if (topic) {
    params.set('topic', topic);
  }
  return fetchJson(`/workspaces/explore?${params.toString()}`);
}

/**
 * Joins a public workspace as VIEWER.
 */
export function joinWorkspace(workspaceId: string): Promise<WorkspaceDto> {
  return fetchJson(`/workspaces/${workspaceId}/join`, {
    method: 'POST',
  });
}

/**
 * Leaves a workspace the caller belongs to. The owner is refused with 409:
 * a group with no owner is one nobody can administer.
 */
export function leaveWorkspace(workspaceId: string): Promise<void> {
  return fetchJson<void>(`/workspaces/${workspaceId}/members/me`, {
    method: 'DELETE',
  });
}


/**
 * Replaces a group's cover picture. Owners and editors only.
 *
 * Sent with `fetch` rather than `fetchJson`: a multipart body must set its own
 * boundary, which a hardcoded JSON content type would break.
 */
export async function uploadWorkspaceCover(
  workspaceId: string,
  file: File,
): Promise<void> {
  const body = new FormData();
  body.append('file', file);
  const token = getAccessToken();
  const response = await fetch(`/api/v1/workspaces/${workspaceId}/cover`, {
    method: 'PUT',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body,
  });
  if (!response.ok) {
    throw new Error(`Không tải được ảnh bìa (HTTP ${response.status})`);
  }
}

/** Removes the cover, leaving the gradient derived from the group id. */
export function removeWorkspaceCover(workspaceId: string): Promise<void> {
  return fetchJson(`/workspaces/${workspaceId}/cover`, { method: 'DELETE' });
}
