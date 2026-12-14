import React, { useCallback } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';

import { UCIcon } from '../src/components/uc-icon';
import { UCScreenHeader, headerActionStyle } from '../src/components/uc-screen-header';
import { button, workplace } from '../src/design/tokens';
import { fonts } from '../src/design/typography';
import { NotificationRow } from '../src/features/notifications/components/notification-row';
import { notificationPath } from '../src/features/notifications/notification-presentation';
import { useMarkAllRead, useMarkRead, useNotificationList, useUnreadCount } from '../src/features/notifications/use-notifications';
import { useToast } from '../src/lib/toast-context';
import { useRefocus } from '../src/lib/use-refocus';

import type { NotificationItem } from '../src/features/notifications/notification-api';

const MARK_FAILED = 'Chưa đánh dấu được đã đọc. Vui lòng thử lại.';

function goBack(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)' as never);
}

/** Màn thông báo: danh sách mới nhất, bấm vào là mở bài viết. */
export default function NotificationsScreen() {
  const list = useNotificationList();
  const unreadCount = useUnreadCount();
  const { mutate: markRead } = useMarkRead();
  const markAllRead = useMarkAllRead();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const items = list.data ?? [];
  const hasUnread = unreadCount > 0 || items.some((item) => !item.isRead);
  const failed = useCallback(() => showToast({ message: MARK_FAILED, type: 'error' }), [showToast]);
  useRefocus(() => void list.refetch());

  const handlePress = useCallback((notification: NotificationItem) => {
    if (!notification.isRead) markRead(notification.id, { onError: failed });
    const path = notificationPath(notification);
    if (!path) return;
    // Bài vừa xem xong còn trong cache; người đọc tới đây vì bình luận chưa có trong đó.
    void queryClient.invalidateQueries({ queryKey: ['post', notification.workspaceId, notification.discussionId] });
    router.push(path as never);
  }, [markRead, failed, queryClient]);

  const markAll = hasUnread ? (
    <Pressable
      style={headerActionStyle}
      onPress={() => markAllRead.mutate(undefined, { onError: failed })}
      disabled={markAllRead.isPending}
      accessibilityRole="button"
      accessibilityLabel="Đánh dấu tất cả đã đọc"
    >
      <UCIcon name="done-all" size={22} color={workplace.accent} />
    </Pressable>
  ) : null;

  return (
    <View style={styles.screen}>
      <UCScreenHeader title="Thông báo" onBack={goBack} actions={markAll} />
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <NotificationRow notification={item} onPress={handlePress} />}
        ListHeaderComponent={list.isError && items.length > 0 ? <StaleNotice /> : undefined}
        ListEmptyComponent={<ListState loading={list.isPending} failed={list.isError} onRetry={() => void list.refetch()} />}
        refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} />}
        testID="notification-list"
      />
    </View>
  );
}

function StaleNotice() {
  return <Text style={styles.stale}>Không tải được thông báo mới. Kéo xuống để thử lại.</Text>;
}

interface ListStateProps {
  readonly loading: boolean;
  readonly failed: boolean;
  readonly onRetry: () => void;
}

function ListState({ loading, failed, onRetry }: ListStateProps) {
  if (loading) return <ActivityIndicator style={styles.state} size="large" color={workplace.accent} />;
  if (!failed) {
    return (
      <View style={styles.state}>
        <UCIcon name="notifications-none" size={36} color={workplace.inkMuted} />
        <Text style={styles.stateText}>Chưa có thông báo nào</Text>
      </View>
    );
  }
  return (
    <View style={styles.state}>
      <UCIcon name="error-outline" size={34} color={workplace.alert} />
      <Text style={styles.stateText}>Không tải được thông báo.</Text>
      <Pressable style={styles.retry} onPress={onRetry} accessibilityRole="button">
        <Text style={styles.retryText}>Thử lại</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: workplace.canvas },
  state: { alignItems: 'center', gap: 10, paddingHorizontal: 24, paddingVertical: 56 },
  stateText: { color: workplace.inkSoft, fontSize: 14, lineHeight: 20, fontFamily: fonts.regular, textAlign: 'center' },
  stale: { padding: 12, color: workplace.warnInk, backgroundColor: workplace.warnBg, fontSize: 13, fontFamily: fonts.regular, textAlign: 'center' },
  retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 22, borderRadius: button.radius, backgroundColor: button.primaryBg },
  retryText: { color: button.primaryInk, fontSize: 14, fontFamily: fonts.semibold },
});
