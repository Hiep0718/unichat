/**
 * Work Chat: one-to-one messaging between people who share a group.
 *
 * Scope comes from the caller's memberships on the server, so none of these
 * calls takes a workspace a client could substitute.
 */
import { fetchBlob, fetchJson } from '../../lib/api-client';
import { uploadWithProgress } from '../../lib/upload-with-progress';

import type { CallHistoryEntryDto } from '../calls/call-api';

/** Someone the caller may start a conversation with. */
export interface Contact {
  userId: string;
  name: string;
  /** A group both people belong to, which is what permits messaging at all. */
  sharedGroup: string;
}

/** Whether a conversation is between two people or among several. */
export type ConversationKind = 'DIRECT' | 'GROUP';

/** Only an owner renames a group or changes who is in it. */
export type ParticipantRole = 'OWNER' | 'MEMBER';

export interface ChatParticipant {
  userId: string;
  name: string;
  role: ParticipantRole;
  /** Whether this is the caller, so the UI need not compare ids. */
  me: boolean;
}

export interface Conversation {
  id: string;
  kind: ConversationKind;
  /** The group's name, or the other person's — filled for both kinds. */
  title: string;
  /** Null in a group, where there is no single other person. */
  otherUserId: string | null;
  participants: ChatParticipant[];
  /** Null in a conversation nobody has written in yet. */
  lastMessage: string | null;
  lastMessageAt: string | null;
  /**
   * The newest finished call, when nothing has been written since; null
   * otherwise. Absent from older servers.
   */
  lastCall?: CallHistoryEntryDto | null;
  unreadCount: number;
  /**
   * Whether the group has an uploaded picture to fetch. Always false for a
   * one-to-one conversation, which is drawn from the other person's own.
   */
  hasAvatar: boolean;
}

/** Matches the server ceiling, so the picker can stop before a refusal. */
export const MAX_GROUP_PARTICIPANTS = 50;

/** Images the server renders inline; anything else is a download. */
export const CHAT_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

/** Mirrors the server allowlist. No SVG and no HTML: both can run script. */
export const CHAT_FILE_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];

export const MAX_CHAT_FILES = 5;

/** Per message, not per file, because the server caps the whole request. */
export const MAX_CHAT_TOTAL_BYTES = 20 * 1024 * 1024;

/** A file sent inside a conversation. Never a retrieval source for the AI. */
export interface ChatAttachment {
  id: string;
  kind: 'IMAGE' | 'FILE';
  originalName: string;
  mediaType: string;
  byteSize: number;
}

export interface DirectMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  /** Null in a message that carries only files. */
  body: string | null;
  /** Whether the caller sent it, so the UI need not compare ids. */
  mine: boolean;
  createdAt: string;
  attachments: ChatAttachment[];
}

/**
 * Why this batch of files cannot be sent, or null when it can.
 *
 * The one home for the client-side mirror of the server's rules, so the
 * composer and its tests cannot drift apart from each other. The server still
 * checks everything: this only spares the user a 20 MiB round trip to be told
 * no.
 */
export function describeFileRejection(files: readonly File[]): string | null {
  if (files.length > MAX_CHAT_FILES) {
    return `Mỗi tin nhắn chỉ gửi được tối đa ${MAX_CHAT_FILES} tệp`;
  }
  const unsupported = files.find(
    (file) => !CHAT_IMAGE_TYPES.includes(file.type) && !CHAT_FILE_TYPES.includes(file.type),
  );
  if (unsupported) {
    return `Không hỗ trợ định dạng của "${unsupported.name}". `
      + 'Chỉ gửi được ảnh (PNG, JPEG, WebP, GIF) và tệp PDF, DOCX, TXT.';
  }
  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total > MAX_CHAT_TOTAL_BYTES) {
    return 'Tổng dung lượng tệp trong một tin nhắn vượt quá 20 MiB';
  }
  return null;
}

export async function fetchContacts(): Promise<Contact[]> {
  return fetchJson<Contact[]>('/work-chat/contacts');
}

/** The server's ceiling, so that nearly everyone is one request. */
export const CONVERSATION_PAGE_SIZE = 100;

/**
 * Every conversation the caller takes part in, most recently active first.
 *
 * All of them rather than the first page, because the list is also where
 * someone looks for an old conversation by name. One that moves up while the
 * pages are being read could arrive twice, so rows are kept by id.
 */
export async function fetchConversations(): Promise<Conversation[]> {
  const byId = new Map<string, Conversation>();
  for (let page = 0; ; page += 1) {
    const batch = await fetchJson<Conversation[]>(
      `/work-chat/conversations?page=${page}&size=${CONVERSATION_PAGE_SIZE}`);
    batch.forEach((conversation) => byId.set(conversation.id, conversation));
    if (batch.length < CONVERSATION_PAGE_SIZE) return [...byId.values()];
  }
}

/** Opens the conversation with someone, creating it on first contact. */
export async function openConversation(userId: string): Promise<Conversation> {
  return fetchJson<Conversation>(`/work-chat/conversations/with/${userId}`, {
    method: 'POST',
  });
}

/**
 * Messages per page. Sent explicitly rather than left to the server's
 * default, because a page shorter than this is how the client knows it has
 * reached the start of the conversation.
 */
export const MESSAGE_PAGE_SIZE = 20;

/** Messages newest first, as the server returns them. */
export async function fetchMessages(
  conversationId: string,
  page = 0,
): Promise<DirectMessage[]> {
  return fetchJson<DirectMessage[]>(
    `/work-chat/conversations/${conversationId}/messages?page=${page}&size=${MESSAGE_PAGE_SIZE}`,
  );
}

/**
 * Sends a message, with files when there are any.
 *
 * Text and files go in one request: the server pushes the message to the
 * other person the moment it commits, so a two-step upload would show them a
 * bubble whose file had not arrived.
 *
 * @param onProgress upload percentage, worth showing for a 20 MiB message
 */
export async function sendMessage(
  conversationId: string,
  body: string,
  files: readonly File[] = [],
  onProgress?: (percent: number) => void,
): Promise<DirectMessage> {
  if (files.length === 0) {
    return fetchJson<DirectMessage>(
      `/work-chat/conversations/${conversationId}/messages`,
      { method: 'POST', body: JSON.stringify({ body }) },
    );
  }
  return uploadMessage(conversationId, body, files, onProgress);
}

/**
 * Multipart send with upload progress, so the composer can report progress
 * on a large attachment instead of looking frozen.
 */
function uploadMessage(
  conversationId: string,
  body: string,
  files: readonly File[],
  onProgress?: (percent: number) => void,
): Promise<DirectMessage> {
  const form = new FormData();
  // Left out entirely when blank, so the server stores null rather than an
  // empty string.
  if (body.trim()) form.append('body', body.trim());
  files.forEach((file) => form.append('files', file));

  // The shared helper refreshes an expired access token and sends again. Its
  // ApiError carries the server's reason, which the composer shows verbatim:
  // "the file is too large" is worth reading.
  return uploadWithProgress<DirectMessage>(
    `/work-chat/conversations/${conversationId}/messages`,
    form,
    {
      onProgress,
      fallbackMessage: 'Không gửi được tin nhắn',
      networkMessage: 'Không gửi được tệp. Kiểm tra kết nối rồi thử lại.',
    },
  );
}

/**
 * Fetches one attachment as a blob URL.
 *
 * `<img src>` cannot send a bearer token, and the endpoint checks
 * participation on every read, so the bytes have to come through here.
 *
 * The caller owns the returned URL and must revoke it.
 */
export async function fetchChatAttachmentObjectUrl(
  conversationId: string,
  messageId: string,
  attachmentId: string,
): Promise<string> {
  const blob = await fetchBlob(
    `/work-chat/conversations/${conversationId}/messages/${messageId}`
    + `/attachments/${attachmentId}/content`,
  );
  return URL.createObjectURL(blob);
}

export async function markConversationRead(conversationId: string): Promise<void> {
  await fetchJson<void>(`/work-chat/conversations/${conversationId}/read`, {
    method: 'POST',
  });
}

/** Which of the caller's contacts are connected right now. */
export async function fetchPresence(): Promise<string[]> {
  return fetchJson<string[]>('/work-chat/presence');
}
