/**
 * How a notification reads and where it leads. Pure functions shared by the
 * desktop panel and the phone sheet.
 */
import type { NotificationResponse } from './community-api';

/** A notification's sentence, in the parts the panel styles apart. */
export interface NotificationSentence {
  /** Who did it; null when the sentence names nobody. */
  readonly actor: string | null;
  readonly action: string;
  /** The post's title, shown in quotes; null when there is none to show. */
  readonly title: string | null;
}

export interface NotificationIcon {
  readonly name: string;
  readonly tone: 'reply' | 'ai' | 'approval' | 'mention';
}

const ICONS: Readonly<Record<string, NotificationIcon>> = {
  DISCUSSION_REPLY: { name: 'reply', tone: 'reply' },
  AI_MENTION_REPLY: { name: 'smart_toy', tone: 'ai' },
  DOCUMENT_APPROVED: { name: 'check_circle', tone: 'approval' },
  DOCUMENT_REJECTED: { name: 'cancel', tone: 'approval' },
  COMMUNITY_MENTION: { name: 'alternate_email', tone: 'mention' },
  MENTION: { name: 'alternate_email', tone: 'mention' },
};

/** What is said when the server could not, or may not, name the post. */
const GENERIC_TEXT: Readonly<Record<string, string>> = {
  DISCUSSION_REPLY: 'Có người bình luận bài viết của bạn',
  AI_MENTION_REPLY: 'AI đã trả lời câu hỏi của bạn',
  DOCUMENT_APPROVED: 'Tài liệu của bạn đã được duyệt',
  DOCUMENT_REJECTED: 'Tài liệu của bạn đã bị từ chối',
  JOIN_APPROVED: 'Yêu cầu tham gia đã được chấp nhận',
  COMMUNITY_MENTION: 'Bạn được nhắc đến trong chat',
  MENTION: 'Bạn được nhắc tên trong một bài viết',
};

/** Types that are always about a post. */
const ABOUT_A_POST: ReadonlySet<string> = new Set(['DISCUSSION_REPLY', 'MENTION']);

/** The icon for a notification type, with a fallback for unknown ones. */
export function notificationIcon(type: string): NotificationIcon {
  return ICONS[type] ?? { name: 'notifications', tone: 'reply' };
}

function actionOf(notification: NotificationResponse): string | null {
  if (notification.type === 'DISCUSSION_REPLY') return 'đã bình luận bài viết của bạn:';
  if (notification.type !== 'MENTION') return null;
  return notification.replyId
    ? 'đã nhắc bạn trong bình luận ở bài viết:'
    : 'đã nhắc bạn trong bài viết:';
}

/** The sentence for a notification: named when possible, generic otherwise. */
export function notificationSentence(notification: NotificationResponse): NotificationSentence {
  const action = actionOf(notification);
  const title = notification.discussionTitle;
  if (action && title) return { actor: notification.actorName ?? 'Có người', action, title };
  return { actor: null, action: GENERIC_TEXT[notification.type] ?? 'Bạn có thông báo mới', title: null };
}

/** The post a notification opens, or null when it opens nothing. */
export function notificationPath(notification: NotificationResponse): string | null {
  const { discussionId, workspaceId } = notification;
  if (!discussionId || !workspaceId) return null;
  return `/feed/posts/${encodeURIComponent(discussionId)}?workspaceId=${encodeURIComponent(workspaceId)}`;
}

/**
 * Whether the post is gone or closed to the reader. Null is the server saying
 * so; an absent field is an older server saying nothing.
 */
export function isPostUnavailable(notification: NotificationResponse): boolean {
  return ABOUT_A_POST.has(notification.type) && notification.discussionId === null;
}

interface CurrentLocation {
  readonly pathname: string;
  readonly search: string;
  readonly state: unknown;
}

/**
 * Router state that lets the post page return to the feed as it was filtered:
 * from the feed itself, or through a post opened from it.
 */
export function backToFeedState(location: CurrentLocation): { fromFeed: string } | undefined {
  if (location.pathname === '/feed') return { fromFeed: `${location.pathname}${location.search}` };
  if (!location.pathname.startsWith('/feed/posts/')) return undefined;
  const fromFeed = (location.state as { fromFeed?: unknown } | null)?.fromFeed;
  return typeof fromFeed === 'string' ? { fromFeed } : undefined;
}
