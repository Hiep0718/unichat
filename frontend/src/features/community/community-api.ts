/**
 * REST API client for discussions, reactions, and notifications.
 */
import { fetchAuthorized, fetchJson } from '../../lib/api-client';
import { uploadWithProgress } from '../../lib/upload-with-progress';

import type { AvatarColorKey } from '../../components/entity-avatar';

/* ---------- Types ---------- */

/** The reactions a member can leave. All of them are positive. */
export type ReactionType =
  | 'LIKE'
  | 'LOVE'
  | 'CARE'
  | 'HAHA'
  | 'WOW'
  | 'SAD'
  | 'ANGRY';

export interface ReactionSummary {
  /** Counts keyed by type, omitting types nobody used. */
  counts: Partial<Record<ReactionType, number>>;
  total: number;
  /** The current user's reaction, null when they left none. */
  myReaction: ReactionType | null;
}

/** Someone who has, or has not, opened a post. */
export interface PostReader {
  userId: string;
  handle: string;
  /** Null for a member who has not opened it yet. */
  readAt: string | null;
}

/**
 * Who has opened a post. Names are present only for owners and editors; other
 * members see the counts alone.
 */
export interface PostReadSummary {
  readCount: number;
  memberCount: number;
  hasRead: boolean;
  readers: PostReader[];
  notYetRead: PostReader[];
}

/** A member the composer can suggest when someone types `@`. */
export interface MentionableMember {
  userId: string;
  handle: string;
}

/** What an attachment is for. Only DOCUMENT files reach the AI assistant. */
export type AttachmentKind = 'IMAGE' | 'DOCUMENT';

/** How far the assistant's summary of a document attachment has got. */
export type SummaryState = 'NOT_APPLICABLE' | 'PENDING' | 'READY' | 'UNAVAILABLE';

export interface PostAttachment {
  id: string;
  kind: AttachmentKind;
  originalName: string;
  mediaType: string;
  byteSize: number;
  /** Set once the file entered the group library, so the assistant can cite it. */
  documentId: string | null;
  /** The assistant's summary; null unless `summaryState` is READY. */
  aiSummary: string | null;
  summaryState: SummaryState;
}

export interface DiscussionResponse {
  id: string;
  workspaceId: string;
  workspaceName: string | null;
  authorId: string;
  title: string;
  body: string;
  label: string | null;
  pinned: boolean;
  status: string;
  viewCount: number;
  replyCount: number;
  createdAt: string;
  updatedAt: string;
  /** Set once the author edited the post. */
  editedAt: string | null;
  voteScore: number;
  reactions: ReactionSummary;
  authorName: string;
  authorAvatar: string | null;
  /** Colour preset behind the post, null for an ordinary one. */
  backgroundKey: string | null;
  acceptedReplyId: string | null;
  /**
   * Whether the group's assistant has replied to this post.
   *
   * <p>Drawn as a marker on the card, so a reader can tell an answered
   * question from an open one without opening it.
   */
  hasAiAnswer: boolean;
  /** Whether the caller bookmarked this post. */
  isBookmarked: boolean;
  attachments: PostAttachment[];
}

export interface DiscussionPage {
  content: DiscussionResponse[];
  totalElements: number;
  totalPages: number;
  number: number;
}

/** A source the assistant drew on, stored alongside its reply. */
export interface ReplyCitation {
  citationId: string;
  documentId: string | null;
  fileName: string;
  locator: string | null;
  excerpt: string;
}

export interface ReplyResponse {
  id: string;
  discussionId: string;
  authorId: string;
  body: string;
  parentReplyId: string | null;
  isAiAnswer: boolean;
  createdAt: string;
  voteScore: number;
  reactions: ReactionSummary;
  authorName: string;
  /** Always null from the server; kept for older payloads. */
  authorAvatar: string | null;
  /** Whether the author uploaded a picture. Optional for older servers. */
  authorHasAvatar?: boolean;
  /** The colour the author chose for their initial, or null to derive one. */
  authorAvatarColor?: AvatarColorKey | null;
  /** Empty for a human reply. */
  citations: ReplyCitation[];
  /** When the writer last changed the text; null or absent while never edited. */
  editedAt?: string | null;
  /** Whether the reader may change the text: they wrote it, and it is not the assistant's. */
  canEdit?: boolean;
  /**
   * Whether the reader may delete this comment: they wrote it, or they own or
   * edit the group. Absent from older servers, which read as "no".
   */
  canDelete?: boolean;
}

export interface NotificationResponse {
  id: string;
  type: string;
  workspaceId: string | null;
  payload: string;
  isRead: boolean;
  createdAt: string;
  /** Who caused it; null when unknown. Absent from older servers, as are those below. */
  actorName?: string | null;
  /** The post to open; null when it is gone or the reader may no longer open it. */
  discussionId?: string | null;
  /** The comment it is about, or null when it is about the post itself. */
  replyId?: string | null;
  /** That comment's opening words as plain text; null when there are none to show. */
  replyExcerpt?: string | null;
  discussionTitle?: string | null;
  workspaceName?: string | null;
}

/* ---------- Discussions ---------- */

/**
 * Lists posts in one group.
 *
 * @param query optional full-text search across title and body
 */
export async function fetchDiscussions(
  workspaceId: string,
  page = 0,
  size = 20,
  label?: string,
  sort = 'NEW',
  query?: string,
): Promise<DiscussionPage> {
  const params = new URLSearchParams({ page: String(page), size: String(size), sort });
  if (label) params.set('label', label);
  if (query) params.set('q', query);
  return fetchJson<DiscussionPage>(
    `/workspaces/${workspaceId}/discussions?${params.toString()}`,
  );
}

export async function getDiscussion(
  workspaceId: string,
  discussionId: string,
): Promise<DiscussionResponse> {
  return fetchJson<DiscussionResponse>(`/workspaces/${workspaceId}/discussions/${discussionId}`);
}

export async function createDiscussion(
  workspaceId: string,
  data: { title: string; body: string; label?: string; backgroundKey?: string | null },
): Promise<DiscussionResponse> {
  return fetchJson<DiscussionResponse>(`/workspaces/${workspaceId}/discussions`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateDiscussion(
  workspaceId: string,
  discussionId: string,
  data: { title: string; body: string; backgroundKey?: string | null },
): Promise<DiscussionResponse> {
  return fetchJson<DiscussionResponse>(`/workspaces/${workspaceId}/discussions/${discussionId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteDiscussion(workspaceId: string, discussionId: string): Promise<void> {
  await fetchJson<void>(`/workspaces/${workspaceId}/discussions/${discussionId}`, {
    method: 'DELETE',
  });
}

/** Pins or unpins a post. Owners and editors only. */
export async function setPostPinned(
  workspaceId: string,
  discussionId: string,
  pinned: boolean,
): Promise<DiscussionResponse> {
  return fetchJson<DiscussionResponse>(
    `/workspaces/${workspaceId}/discussions/${discussionId}/pinned?pinned=${pinned}`,
    { method: 'PUT' },
  );
}

/* ---------- Read receipts ---------- */

/** Records that the current user opened a post. Safe to call repeatedly. */
export async function markPostRead(workspaceId: string, discussionId: string): Promise<void> {
  await fetchJson<void>(`/workspaces/${workspaceId}/discussions/${discussionId}/read`, {
    method: 'POST',
  });
}

export async function fetchPostReaders(
  workspaceId: string,
  discussionId: string,
): Promise<PostReadSummary> {
  return fetchJson<PostReadSummary>(
    `/workspaces/${workspaceId}/discussions/${discussionId}/readers`,
  );
}

/* ---------- Attachments ---------- */

/**
 * Uploads one attachment to a post, reporting progress.
 *
 * Goes through the shared upload helper so an expired access token is
 * refreshed: after fifteen quiet minutes the first upload used to fail.
 */
export function uploadPostAttachment(
  workspaceId: string,
  discussionId: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<PostAttachment> {
  const formData = new FormData();
  formData.append('file', file);
  return uploadWithProgress<PostAttachment>(
    `/workspaces/${workspaceId}/discussions/${discussionId}/attachments`,
    formData,
    {
      onProgress,
      fallbackMessage: 'Tải tệp đính kèm thất bại',
      networkMessage: 'Lỗi kết nối khi tải tệp đính kèm',
    },
  );
}

export async function deletePostAttachment(
  workspaceId: string,
  discussionId: string,
  attachmentId: string,
): Promise<void> {
  await fetchJson<void>(
    `/workspaces/${workspaceId}/discussions/${discussionId}/attachments/${attachmentId}`,
    { method: 'DELETE' },
  );
}

/**
 * Fetches attachment bytes as an object URL.
 *
 * The endpoint requires a bearer token, which an `<img src>` cannot send, so
 * the bytes are fetched here and handed over as a blob URL. Callers must revoke
 * the URL when done.
 */
export async function fetchAttachmentObjectUrl(
  workspaceId: string,
  discussionId: string,
  attachmentId: string,
): Promise<string> {
  // fetchAuthorized refreshes an expired token and honours the API base URL,
  // which the hand-written fetch here did not.
  const response = await fetchAuthorized(
    `/workspaces/${workspaceId}/discussions/${discussionId}/attachments/${attachmentId}/content`,
  );

  if (!response.ok) {
    throw new Error(`Không tải được tệp đính kèm (HTTP ${response.status})`);
  }
  return URL.createObjectURL(await response.blob());
}

export async function fetchReplies(workspaceId: string, discussionId: string): Promise<ReplyResponse[]> {
  return fetchJson<ReplyResponse[]>(`/workspaces/${workspaceId}/discussions/${discussionId}/replies`);
}

export async function addReply(
  workspaceId: string,
  discussionId: string,
  data: { body: string; parentReplyId?: string },
): Promise<ReplyResponse> {
  return fetchJson<ReplyResponse>(`/workspaces/${workspaceId}/discussions/${discussionId}/replies`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/** Changes a comment's text. Its writer only; the answer is the comment as it now stands. */
export async function editReply(
  workspaceId: string,
  discussionId: string,
  replyId: string,
  body: string,
): Promise<ReplyResponse> {
  return fetchJson<ReplyResponse>(`/workspaces/${workspaceId}/discussions/${discussionId}/replies/${replyId}`, {
    method: 'PUT',
    body: JSON.stringify({ body }),
  });
}

/** Deletes a comment and every reply under it. Its author, or an owner or editor. */
export async function deleteReply(workspaceId: string, discussionId: string, replyId: string): Promise<void> {
  await fetchJson<void>(`/workspaces/${workspaceId}/discussions/${discussionId}/replies/${replyId}`, {
    method: 'DELETE',
  });
}

/* ---------- Unified search ---------- */

/** A post matching a search, from any group the caller belongs to. */
export interface PostHit {
  id: string;
  workspaceId: string;
  workspaceName: string;
  title: string;
  snippet: string;
  replyCount: number;
  resolved: boolean;
  createdAt: string;
}

/** A library document matching a search. */
export interface DocumentHit {
  id: string;
  workspaceId: string;
  workspaceName: string;
  originalName: string;
  mediaType: string;
  byteSize: number;
  /** Whether the assistant can cite it, which the file name does not say. */
  readableByAi: boolean;
  createdAt: string;
}

export interface SearchResults {
  posts: PostHit[];
  documents: DocumentHit[];
}

/**
 * Searches posts and documents at once.
 *
 * Scope comes from the caller's memberships on the server, so there is no
 * workspace parameter a client could widen.
 */
export async function fetchSearchResults(
  query: string,
  limit = 10,
): Promise<SearchResults> {
  return fetchJson<SearchResults>(
    `/search?q=${encodeURIComponent(query)}&limit=${limit}`,
  );
}

/* ---------- Compose suggestions ---------- */

/** An existing post offered while a draft is being typed. */
export interface SimilarPost {
  id: string;
  title: string;
  replyCount: number;
  /** An accepted answer, which is what makes it worth following. */
  resolved: boolean;
  createdAt: string;
}

export interface ComposeSuggestion {
  similarPosts: SimilarPost[];
  /** Documents the assistant is allowed to read in this group. */
  documentCount: number;
}

/**
 * Posts matching a draft, plus how much the assistant has to read here.
 *
 * Backed by one indexed query, so it is safe to call as the composer types.
 */
export async function fetchComposeSuggestions(
  workspaceId: string,
  draft: string,
): Promise<ComposeSuggestion> {
  const query = encodeURIComponent(draft);
  return fetchJson<ComposeSuggestion>(
    `/workspaces/${workspaceId}/discussions/suggestions?q=${query}`,
  );
}

/* ---------- Reactions ---------- */

/**
 * Applies a reaction and returns the target's new summary, so the caller
 * renders the stored counts instead of guessing them.
 */
export async function toggleReaction(data: {
  targetType: 'DISCUSSION' | 'DISCUSSION_REPLY';
  targetId: string;
  reactionType: ReactionType;
}): Promise<ReactionSummary> {
  return fetchJson<ReactionSummary>('/reactions', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/** Members the composer may suggest when someone types `@`. */
export async function fetchMentionableMembers(
  workspaceId: string,
): Promise<MentionableMember[]> {
  return fetchJson<MentionableMember[]>(
    `/workspaces/${workspaceId}/discussions/mentionable-members`,
  );
}

/* ---------- Notifications ---------- */

export async function fetchNotifications(limit = 20): Promise<NotificationResponse[]> {
  return fetchJson<NotificationResponse[]>(`/notifications?limit=${limit}`);
}

export async function fetchUnreadCount(): Promise<{ unreadCount: number }> {
  return fetchJson<{ unreadCount: number }>('/notifications/unread-count');
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  await fetchJson<void>(`/notifications/${notificationId}/read`, { method: 'POST' });
}

export async function markAllNotificationsRead(): Promise<void> {
  await fetchJson<void>('/notifications/read-all', { method: 'POST' });
}
