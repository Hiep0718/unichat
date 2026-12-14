/**
 * Một thông báo đọc ra sao và dẫn tới đâu. Câu chữ theo
 * `frontend/src/features/community/notification-presentation.ts`;
 * `notification-sync.test.ts` đọc tệp đó để hai bên không lệch nhau.
 */
import { postPath } from '../feed/post-route';

import type { IconName } from '../../components/uc-icon';
import type { NotificationItem } from './notification-api';

/** Câu của một thông báo, tách phần để màn hình tô đậm riêng. */
export interface NotificationSentence {
  readonly actor: string | null;
  readonly action: string;
  readonly title: string | null;
}

const ICONS: Readonly<Record<string, IconName>> = {
  DISCUSSION_REPLY: 'reply',
  AI_MENTION_REPLY: 'smart-toy',
  DOCUMENT_APPROVED: 'check-circle',
  DOCUMENT_REJECTED: 'cancel',
  COMMUNITY_MENTION: 'alternate-email',
  MENTION: 'alternate-email',
};

/** Câu chung, khi máy chủ không thể hoặc không được nêu tên bài. */
const GENERIC_TEXT: Readonly<Record<string, string>> = {
  DISCUSSION_REPLY: 'Có người bình luận bài viết của bạn',
  AI_MENTION_REPLY: 'AI đã trả lời câu hỏi của bạn',
  DOCUMENT_APPROVED: 'Tài liệu của bạn đã được duyệt',
  DOCUMENT_REJECTED: 'Tài liệu của bạn đã bị từ chối',
  JOIN_APPROVED: 'Yêu cầu tham gia đã được chấp nhận',
  COMMUNITY_MENTION: 'Bạn được nhắc đến trong chat',
  MENTION: 'Bạn được nhắc tên trong một bài viết',
};

/** Những loại luôn nói về một bài viết. */
const ABOUT_A_POST: ReadonlySet<string> = new Set(['DISCUSSION_REPLY', 'MENTION']);

/** Dòng giải thích vì sao bấm vào không mở bài. */
export const POST_UNAVAILABLE_TEXT = 'Bài viết đã bị xóa hoặc bạn không còn quyền xem.';

/** Biểu tượng theo loại thông báo. */
export function notificationIcon(type: string): IconName {
  return ICONS[type] ?? 'notifications';
}

function actionOf(notification: NotificationItem): string | null {
  if (notification.type === 'DISCUSSION_REPLY') return 'đã bình luận bài viết của bạn:';
  if (notification.type !== 'MENTION') return null;
  return notification.replyId
    ? 'đã nhắc bạn trong bình luận ở bài viết:'
    : 'đã nhắc bạn trong bài viết:';
}

/** Câu của thông báo: nêu tên khi được, không thì nói chung. */
export function notificationSentence(notification: NotificationItem): NotificationSentence {
  const action = actionOf(notification);
  const title = notification.discussionTitle;
  if (action && title) return { actor: notification.actorName ?? 'Có người', action, title };
  return { actor: null, action: GENERIC_TEXT[notification.type] ?? 'Bạn có thông báo mới', title: null };
}

/** Đường dẫn tới bài mà thông báo mở, hoặc null khi không mở gì. */
export function notificationPath(notification: NotificationItem): string | null {
  const { discussionId, workspaceId } = notification;
  if (!discussionId || !workspaceId) return null;
  return postPath({ id: discussionId, workspaceId });
}

/**
 * Bài đã mất hoặc không còn xem được. Null là máy chủ nói vậy; thiếu trường là
 * máy chủ cũ chưa nói gì.
 */
export function isPostUnavailable(notification: NotificationItem): boolean {
  return ABOUT_A_POST.has(notification.type) && notification.discussionId === null;
}
