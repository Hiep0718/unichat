/**
 * The feed's posts, or what stands in for them while loading, on failure and
 * when there are none.
 */
import { Icon } from '../../../components/icon';
import { FeedCard } from './feed-card';
import type { FeedPostResponse, FeedSort } from '../feed-api';

interface FeedListProps {
  readonly posts: readonly FeedPostResponse[];
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly view: FeedSort;
  readonly onOpen: (workspaceId: string, postId: string, commenting: boolean) => void;
  readonly onNavigate: (path: string) => void;
  readonly onBookmark: (id: string) => void;
  readonly onAsk: () => void;
}

const EMPTY_TEXT: Record<FeedSort, { title: string; hint: string }> = {
  UNANSWERED: {
    title: 'Mọi câu hỏi đều đã được giải đáp',
    hint: 'Không còn câu nào đang chờ. Quay lại sau nhé.',
  },
  NEW: {
    title: 'Chưa có câu hỏi nào',
    hint: 'Khi tài liệu chưa đủ căn cứ, hãy đặt câu hỏi cho cả Workspace.',
  },
  MINE: {
    title: 'Bạn chưa đặt câu hỏi nào',
    hint: 'Câu hỏi bạn đăng sẽ xuất hiện ở đây.',
  },
};

/** Renders the list, or the state that stands in for it. */
export function FeedList({
  posts,
  isLoading,
  error,
  view,
  onOpen,
  onNavigate,
  onBookmark,
  onAsk,
}: FeedListProps) {
  if (isLoading && posts.length === 0) {
    return (
      <div className="feed-page__list">
        {[0, 1, 2].map((i) => (
          <div key={i} className="feed-skeleton" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="feed-page__state feed-page__state--error">
        <Icon name="error_outline" size={36} />
        <p>{error}</p>
      </div>
    );
  }

  if (posts.length === 0) {
    const text = EMPTY_TEXT[view];
    return (
      <div className="feed-page__state">
        <Icon name="forum" size={40} />
        <h3>{text.title}</h3>
        <p>{text.hint}</p>
        <button type="button" className="feed-page__ask" onClick={onAsk}>
          <Icon name="edit_square" size={18} />
          Tạo bài viết
        </button>
      </div>
    );
  }

  return (
    <div className="feed-page__list">
      {posts.map((post) => (
        <FeedCard
          key={post.id}
          post={post}
          onOpen={(commenting) => onOpen(post.workspaceId, post.id, commenting)}
          onNavigate={onNavigate}
          onBookmark={onBookmark}
        />
      ))}
    </div>
  );
}
