import { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import { palette, spacing } from '../../src/design/tokens';
import { fonts, typography } from '../../src/design/typography';
import { UCIcon } from '../../src/components/uc-icon';
import { UCSkeletonList } from '../../src/components/uc-skeleton';
import { useAuth } from '../../src/features/auth/auth-context';
import { useToast } from '../../src/lib/toast-context';
import { useRefocus } from '../../src/lib/use-refocus';
import { useUnreadCount } from '../../src/features/notifications/use-notifications';
import { workspaceApi } from '../../src/features/workspaces/workspace-api';
import { WorkspaceItem } from '../../src/features/workspaces/workspace-types';
import { useDiscoverableTopics } from '../../src/features/workspaces/workspace-topics';
import { useExploreWorkspaces } from '../../src/features/workspaces/use-explore-workspaces';
import { TopicFilter } from '../../src/features/workspaces/components/topic-filter';
import { WorkspaceHero } from '../../src/features/workspaces/components/workspace-hero';
import { WorkspaceCard } from '../../src/features/workspaces/components/workspace-card';
import { WorkspaceQuickAsk } from '../../src/features/workspaces/components/workspace-quick-ask';
import { WorkspaceQuickCard } from '../../src/features/workspaces/components/workspace-quick-card';
import {
  WorkspaceListEmpty,
  WorkspaceListError,
  WorkspaceListHead,
  WorkspaceSearch,
  WorkspaceSegment,
} from '../../src/features/workspaces/components/workspace-list-states';
import { ApiError } from '../../src/lib/api-client';

import type { WorkspaceTab } from '../../src/features/workspaces/components/workspace-list-states';

/** Một mảng cố định, để danh sách chưa tải không đổi mỗi lần vẽ. */
const NO_WORKSPACES: WorkspaceItem[] = [];

/** Names the failure so the reader can act on it instead of guessing. */
function describeLoadFailure(reason: unknown): string {
  if (reason instanceof ApiError) {
    if (reason.status === 401 || reason.status === 403) {
      return 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.';
    }
    return `Không tải được danh sách Workspace (lỗi ${reason.status}).`;
  }
  if (reason instanceof Error && reason.message) return reason.message;
  return 'Không tải được danh sách Workspace.';
}

export default function WorkspaceTabScreen() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const unreadCount = useUnreadCount();
  const [tab, setTab] = useState<WorkspaceTab>('mine');
  const [myWorkspaces, setMyWorkspaces] = useState<WorkspaceItem[]>([]);
  const [topic, setTopic] = useState<string | null>(null);
  const explore = useExploreWorkspaces(topic);
  const discoverable = useDiscoverableTopics();
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const mine = await workspaceApi.getWorkspaces({ page: 0, size: 20 });
      setMyWorkspaces(mine.content || []);
      setLoadError(null);
    } catch (reason: unknown) {
      // A failed request used to render exactly like an empty account: both
      // showed "Chưa có Không gian nào", so a dead session or a 500 read as
      // "you have no workspaces" and there was nothing on screen to tell them
      // apart.
      const message = describeLoadFailure(reason);
      setLoadError(message);
      showToast({ message, type: 'error' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Chữ sáng trên thanh trạng thái do dải đầu dùng chung (UCTabHero) lo.

  const { refetch: refetchExplore } = explore;
  const { refetch: refetchTopics } = discoverable;
  const reloadAll = useCallback(
    () => Promise.all([loadData(), refetchExplore(), refetchTopics()]),
    [loadData, refetchExplore, refetchTopics],
  );

  // Quay về từ màn tạo hay từ trang Workspace: danh sách phải có cái vừa tạo.
  useRefocus(reloadAll);

  const openCreate = () => router.push('/workspace/new' as never);

  const onRefresh = () => {
    setRefreshing(true);
    void reloadAll();
  };

  const handleJoin = async (workspaceId: string) => {
    try {
      await workspaceApi.joinWorkspace(workspaceId);
      showToast({ message: 'Đã tham gia Workspace.', type: 'success' });
      await reloadAll();
      setTab('mine');
    } catch (err: any) {
      showToast({ message: err.message || 'Không tham gia được Workspace', type: 'error' });
    }
  };

  const handleWorkspacePress = (workspaceId: string) => {
    router.push(`/workspace/${workspaceId}` as any);
  };

  const totalDocuments = useMemo(() => {
    return myWorkspaces.reduce((acc, ws) => acc + (ws.documentCount || 0), 0);
  }, [myWorkspaces]);

  const rawList = tab === 'mine' ? myWorkspaces : explore.data ?? NO_WORKSPACES;
  const listLoading = tab === 'mine' ? loading : explore.isPending;
  const exploreError = explore.isError && !explore.data ? describeLoadFailure(explore.error) : null;
  const listError = tab === 'mine' ? loadError : exploreError;

  const currentList = useMemo(() => {
    if (!searchQuery.trim()) return rawList;
    const q = searchQuery.toLowerCase().trim();
    return rawList.filter(
      (ws) =>
        ws.name.toLowerCase().includes(q) ||
        (ws.description && ws.description.toLowerCase().includes(q))
    );
  }, [rawList, searchQuery]);

  // Tổng thành viên của các nhóm mình ở trong, cho ô đếm thứ ba ở dải chào.
  const totalMembers = useMemo(
    () => myWorkspaces.reduce((sum, ws) => sum + (ws.memberCount || 0), 0),
    [myWorkspaces],
  );

  // Nhóm vừa đổi gần đây nhất đứng đầu hàng truy cập nhanh và mang nhãn
  // "Mới nhất". Thứ tự mảng không nói lên điều gì; thời điểm mới nói.
  const recent = useMemo(
    () =>
      [...myWorkspaces]
        .sort((a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || ''))
        .slice(0, 6),
    [myWorkspaces],
  );

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <WorkspaceHero
          email={user?.email}
          displayName={user?.displayName}
          workspaceCount={myWorkspaces.length}
          documentCount={totalDocuments}
          memberCount={totalMembers}
          unreadCount={unreadCount}
          onNotifications={() => router.push('/notifications' as never)}
          onAccount={() => router.push('/(tabs)/account' as any)}
        />

        <View style={styles.body}>
          <WorkspaceQuickAsk onPress={() => router.push('/(tabs)/chat' as any)} />
          <WorkspaceSegment value={tab} onChange={setTab} />

          {/* Truy cập nhanh — chỉ có ở tab "Của tôi": khám phá là danh mục của
              người khác, không phải thứ bạn vừa mở. */}
          {tab === 'mine' && recent.length > 0 ? (
            <View style={styles.quick}>
              <View style={styles.sectionHead}>
                <UCIcon name="bolt" size={18} color={palette.nhan} />
                <Text style={styles.sectionTitle}>Truy cập nhanh</Text>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.quickRow}
              >
                {recent.map((ws, index) => (
                  <WorkspaceQuickCard
                    key={ws.id}
                    workspace={ws}
                    latest={index === 0}
                    onPress={handleWorkspacePress}
                  />
                ))}
              </ScrollView>
            </View>
          ) : null}

          <WorkspaceListHead tab={tab} count={currentList.length} onCreate={openCreate} />
          <WorkspaceSearch value={searchQuery} onChange={setSearchQuery} />

          {tab === 'explore' ? (
            <TopicFilter topics={discoverable.data ?? []} value={topic} onChange={setTopic} />
          ) : null}

          {listLoading ? (
            <UCSkeletonList count={3} />
          ) : listError ? (
            <WorkspaceListError message={listError} onRetry={onRefresh} />
          ) : currentList.length > 0 ? (
            <View style={[styles.list, tab === 'explore' && explore.isPlaceholderData && styles.listStale]}>
              {currentList.map((ws, index) => (
                <WorkspaceCard
                  key={ws.id}
                  workspace={ws}
                  mode={tab}
                  index={index}
                  onPress={handleWorkspacePress}
                  onJoin={handleJoin}
                />
              ))}
            </View>
          ) : (
            <WorkspaceListEmpty
              tab={tab}
              searching={searchQuery.trim().length > 0}
              onCreate={openCreate}
              onClearTopic={topic ? () => setTopic(null) : undefined}
            />
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.beMat },
  scrollView: { flex: 1 },
  /* Chừa chỗ cho thanh tab dưới đáy, vốn nổi trên nội dung. */
  scrollContent: { paddingBottom: 120 },

  body: { paddingHorizontal: spacing.md, paddingTop: spacing.md, gap: spacing.md },

  /* ---------- Truy cập nhanh ---------- */
  quick: { gap: spacing.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sectionTitle: { ...typography.headlineMd, fontFamily: fonts.bold, color: palette.muc },
  /* Tràn ra mép màn hình rồi đệm lại bên trong, để thẻ cuối cùng không
     bị cắt cụt ở mép phải. */
  quickRow: { gap: 12, paddingRight: spacing.md },

  list: { gap: 10 },
  /* Danh sách của chủ đề trước, trong lúc chủ đề vừa chọn đang tải. */
  listStale: { opacity: 0.5 },
});
