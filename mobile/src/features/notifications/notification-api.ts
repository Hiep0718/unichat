/**
 * Lời gọi tới thông báo, cùng endpoint với chuông của web, nên đọc ở đâu thì
 * nơi kia cũng thấy đã đọc.
 */
import { z } from 'zod';

import { fetchJson } from '../../lib/api-client';

/** Một thông báo, như Core API trả về. */
export interface NotificationItem {
  readonly id: string;
  readonly type: string;
  readonly workspaceId: string | null;
  readonly isRead: boolean;
  readonly createdAt: string;
  /** Người gây ra; null khi không rõ. Máy chủ cũ không gửi trường này và các trường dưới. */
  readonly actorName?: string | null;
  /** Bài để mở; null khi bài không còn hoặc người đọc không còn quyền xem. */
  readonly discussionId?: string | null;
  /** Bình luận được nói tới; null khi nói tới chính bài viết. */
  readonly replyId?: string | null;
  /** Mấy chữ đầu của bình luận đó, văn bản thuần; null khi không có gì để hiện. */
  readonly replyExcerpt?: string | null;
  readonly discussionTitle?: string | null;
  readonly workspaceName?: string | null;
}

/** Số thông báo chưa đọc. */
export interface UnreadCount {
  readonly unreadCount: number;
}

export const NOTIFICATION_LIST_SIZE = 20;

const idSchema = z.string().uuid('Mã không hợp lệ');

/** Các lời gọi của thông báo. */
export const notificationApi = {
  /** Những thông báo mới nhất, mới trước. */
  fetchRecent(): Promise<NotificationItem[]> {
    return fetchJson<NotificationItem[]>(`/notifications?limit=${NOTIFICATION_LIST_SIZE}`);
  },

  /** Số thông báo chưa đọc của người gọi. */
  fetchUnreadCount(): Promise<UnreadCount> {
    return fetchJson<UnreadCount>('/notifications/unread-count');
  },

  /** Đánh dấu một thông báo đã đọc. */
  async markRead(id: string): Promise<void> {
    await fetchJson<void>(`/notifications/${idSchema.parse(id)}/read`, { method: 'POST' });
  },

  /** Đánh dấu mọi thông báo đã đọc. */
  async markAllRead(): Promise<void> {
    await fetchJson<void>('/notifications/read-all', { method: 'POST' });
  },
};
