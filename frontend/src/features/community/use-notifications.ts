/**
 * Notification data, shared through the query cache.
 *
 * The sidebar bell and the phone menu are both mounted at every width and CSS
 * shows one of them. Reading through the cache keeps them on one request and
 * one answer.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from './community-api';

import type { QueryClient } from '@tanstack/react-query';
import type { NotificationResponse } from './community-api';

const ROOT_KEY = ['notifications'] as const;
const LIST_KEY = [...ROOT_KEY, 'list'] as const;
const UNREAD_KEY = [...ROOT_KEY, 'unread-count'] as const;

/** How often the unread count is refreshed while the page is visible. */
export const UNREAD_POLL_MS = 30_000;

const LIST_SIZE = 20;

interface UnreadCount {
  readonly unreadCount: number;
}

interface Snapshot {
  readonly list: NotificationResponse[] | undefined;
  readonly unread: UnreadCount | undefined;
}

/** How many notifications are unread; zero until the server has answered. */
export function useUnreadCount(): number {
  const { data } = useQuery({
    queryKey: UNREAD_KEY,
    queryFn: fetchUnreadCount,
    staleTime: UNREAD_POLL_MS,
    refetchInterval: UNREAD_POLL_MS,
  });
  return data?.unreadCount ?? 0;
}

/** The newest notifications, fetched again every time the panel opens. */
export function useNotificationList() {
  return useQuery({
    queryKey: LIST_KEY,
    queryFn: () => fetchNotifications(LIST_SIZE),
    staleTime: 0,
  });
}

/** Marks read on screen at once, and hands back what to restore on failure. */
async function markInCache(
  client: QueryClient,
  matches: (notification: NotificationResponse) => boolean,
  countAfter: (before: number, marked: number) => number,
): Promise<Snapshot> {
  // A poll already under way would put the old state back over this one.
  await client.cancelQueries({ queryKey: ROOT_KEY });
  const list = client.getQueryData<NotificationResponse[]>(LIST_KEY);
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

/** Marks one notification read. */
export function useMarkRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onMutate: (id) =>
      markInCache(client, (item) => item.id === id, (before, marked) => Math.max(0, before - marked)),
    onError: (_error, _id, snapshot) => restore(client, snapshot),
    onSettled: () => client.invalidateQueries({ queryKey: ROOT_KEY }),
  });
}

/** Marks every notification read. */
export function useMarkAllRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onMutate: () => markInCache(client, () => true, () => 0),
    onError: (_error, _variables, snapshot) => restore(client, snapshot),
    onSettled: () => client.invalidateQueries({ queryKey: ROOT_KEY }),
  });
}
