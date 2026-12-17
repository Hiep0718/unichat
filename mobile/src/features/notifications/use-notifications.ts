/**
 * Thông báo trong cache React Query, dùng chung cho số trên chuông và màn
 * danh sách.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '../auth/auth-context';
import { notificationApi } from './notification-api';

import type { QueryClient } from '@tanstack/react-query';
import type { NotificationItem, UnreadCount } from './notification-api';

const ROOT_KEY = ['notifications'] as const;
const LIST_KEY = [...ROOT_KEY, 'list'] as const;
const UNREAD_KEY = [...ROOT_KEY, 'unread-count'] as const;

/** Nhịp làm mới số chưa đọc, bằng web. */
export const UNREAD_POLL_MS = 30_000;

interface Snapshot {
  readonly list: NotificationItem[] | undefined;
  readonly unread: UnreadCount | undefined;
}

/** Số thông báo chưa đọc; bằng 0 tới khi máy chủ trả lời. */
export function useUnreadCount(): number {
  const { isAuthenticated } = useAuth();
  const { data } = useQuery({
    queryKey: UNREAD_KEY,
    queryFn: () => notificationApi.fetchUnreadCount(),
    staleTime: UNREAD_POLL_MS,
    refetchInterval: UNREAD_POLL_MS,
    enabled: isAuthenticated,
  });
  return data?.unreadCount ?? 0;
}

/** Danh sách thông báo, tải lại mỗi lần mở màn. */
export function useNotificationList() {
  return useQuery({
    queryKey: LIST_KEY,
    queryFn: () => notificationApi.fetchRecent(),
    staleTime: 0,
  });
}

/** Đánh dấu đã đọc ngay trên màn, trả về trạng thái cũ để khôi phục khi lỗi. */
async function markInCache(
  client: QueryClient,
  matches: (notification: NotificationItem) => boolean,
  countAfter: (before: number, marked: number) => number,
): Promise<Snapshot> {
  // Một lượt tải đang chạy dở sẽ chép trạng thái cũ đè lên trạng thái này.
  await client.cancelQueries({ queryKey: ROOT_KEY });
  const list = client.getQueryData<NotificationItem[]>(LIST_KEY);
  const unread = client.getQueryData<UnreadCount>(UNREAD_KEY);
  const marked = (list ?? []).filter((item) => !item.isRead && matches(item)).length;
  if (list) {
    client.setQueryData(LIST_KEY, list.map((item) => (matches(item) ? { ...item, isRead: true } : item)));
  }
  if (unread) {
    client.setQueryData(UNREAD_KEY, { unreadCount: countAfter(unread.unreadCount, marked) });
  }
  return { list, unread };
}

function restore(client: QueryClient, snapshot: Snapshot | undefined): void {
  if (!snapshot) return;
  client.setQueryData(LIST_KEY, snapshot.list);
  client.setQueryData(UNREAD_KEY, snapshot.unread);
}

/** Đánh dấu một thông báo đã đọc. */
export function useMarkRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onMutate: (id) =>
      markInCache(client, (item) => item.id === id, (before, marked) => Math.max(0, before - marked)),
    onError: (_error, _id, snapshot) => restore(client, snapshot),
    onSettled: () => client.invalidateQueries({ queryKey: ROOT_KEY }),
  });
}

/** Đánh dấu mọi thông báo đã đọc. */
export function useMarkAllRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onMutate: () => markInCache(client, () => true, () => 0),
    onError: (_error, _variables, snapshot) => restore(client, snapshot),
    onSettled: () => client.invalidateQueries({ queryKey: ROOT_KEY }),
  });
}
