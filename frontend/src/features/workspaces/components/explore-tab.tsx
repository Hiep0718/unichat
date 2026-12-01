/**
 * Explore tab displaying public workspaces that the user can join.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Icon } from '../../../components/icon';
import { ExploreCard } from './explore-card';
import { ExploreToolbar } from './explore-toolbar';
import { CoverAssignmentProvider } from '../cover-assignment';
import { SkeletonCard } from './skeleton-card';
import { TopicFilter } from './topic-filter';
import { usePublicWorkspaces, useJoinWorkspace } from '../workspace-hooks';
import { useDiscoverableTopics } from '../workspace-topics';

import type { ExploreViewMode } from './explore-toolbar';

import './explore-tab.css';

const SKELETON_COUNT = 3;

export function ExploreTab() {
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [topic, setTopic] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ExploreViewMode>('GRID');

  // Typing fired one request per keystroke before this; 300 ms is the figure
  // the feed page already uses and the engineering standards require.
  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(searchInput), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data: topics } = useDiscoverableTopics();
  const { data, isLoading, error, refetch } = usePublicWorkspaces(
    searchQuery,
    0,
    topic ?? undefined,
  );
  const joinMutation = useJoinWorkspace();

  const handleJoin = useCallback(
    (workspaceId: string) => {
      joinMutation.mutate(workspaceId, {
        onSuccess: (joinedWorkspace) => {
          navigate(`/workspaces/${joinedWorkspace.id}`);
        },
      });
    },
    [joinMutation, navigate],
  );

  const workspaces = useMemo(() => data?.content ?? [], [data?.content]);
  const gridClass = viewMode === 'LIST' ? 'explore-grid explore-grid--list' : 'explore-grid';

  const coverIds = useMemo(() => workspaces.map((ws) => ws.id), [workspaces]);

  return (
    <section className="explore-tab" aria-label="Khám phá">
      <CoverAssignmentProvider workspaceIds={coverIds}>
      {/* The "Khám phá" tab right above already says where the reader is, so
          the heading is kept for screen readers only. */}
      <h3 className="sr-only">Khám phá Workspace</h3>

      <div className="explore-tab__filters">
        <ExploreToolbar
          search={searchInput}
          onSearchChange={setSearchInput}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        />
        {topics && topics.length > 0 && (
          <TopicFilter topics={topics} value={topic} onChange={setTopic} />
        )}
      </div>

      <div className="workspace-content">
        {isLoading && (
          <div className="explore-grid">
            {Array.from({ length: SKELETON_COUNT }, (_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        )}

        {error && (
          <div className="workspace-empty">
            <Icon name="error" size={48} />
            <h3 className="workspace-empty__title">Không thể tải dữ liệu</h3>
            <p className="workspace-empty__desc">
              Đã xảy ra lỗi khi tải danh sách khám phá.
            </p>
            <button className="workspace-empty__action" type="button" onClick={() => refetch()}>
              Thử lại
            </button>
          </div>
        )}

        {!isLoading && !error && workspaces.length === 0 && (
          <div className="workspace-empty">
            <Icon name="travel_explore" size={48} />
            <h3 className="workspace-empty__title">Không có kết quả</h3>
            <p className="workspace-empty__desc">
              {topic
                ? 'Chưa có Workspace công khai nào thuộc chủ đề này.'
                : 'Không tìm thấy Workspace công khai nào phù hợp.'}
            </p>
            {topic && (
              <button
                className="workspace-empty__action"
                type="button"
                onClick={() => setTopic(null)}
              >
                Xem tất cả chủ đề
              </button>
            )}
          </div>
        )}

        {!isLoading && !error && workspaces.length > 0 && (
          <div className={gridClass}>
            {workspaces.map((ws, i) => (
              <ExploreCard
                key={ws.id}
                workspace={ws}
                animationIndex={i}
                onJoin={handleJoin}
                isJoining={joinMutation.isPending && joinMutation.variables === ws.id}
              />
            ))}
          </div>
        )}
      </div>
    </CoverAssignmentProvider>
    </section>
  );
}
