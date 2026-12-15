/**
 * A question in the feed.
 *
 * The header names the group and the author and carries the resolution state
 * on the right, so a reader scanning the list learns "where is this, and does
 * it still need help?" before the title. The state used to sit in a 44px rail
 * down the left, which cost a column of width to show one number.
 */
import { useId } from 'react';

import { Icon } from '../../../components/icon';
import { formatRelativeTime } from '../../../lib/format-time';
import type { FeedPostResponse } from '../feed-api';
import { publishPostChange } from '../post-changes';
import { cancelPreload, preloadRepliesSoon, rememberPost } from '../post-preload';
import { hasResolutionState, resolveAnswerStatus } from './answer-status';
import { toPlainPreview } from './plain-preview';
import { ReactionBar } from './reaction-bar';
import { PostAttachments } from './post-attachments';
import { PostBackgroundPanel } from './post-background-panel';
import { GroupMark } from '../../workspaces/components/group-mark';
import './feed-card.css';

interface FeedCardProps {
  readonly post: FeedPostResponse;
  /** Opens the post; `commenting` puts the caret in its comment box. */
  readonly onOpen: (commenting: boolean) => void;
  readonly onNavigate: (path: string) => void;
  /** Omitted inside a group, where there is no bookmark list to add to. */
  readonly onBookmark?: ((id: string) => void) | undefined;
  /**
   * Hides the group's name and mark. Set on a group's own page, where every
   * card belongs to the group the reader is already looking at.
   */
  readonly hideGroup?: boolean;
  /** Shows the pinned marker; only a group's own list sorts by it. */
  readonly pinned?: boolean;
}

const LABEL_TEXT: Record<string, string> = {
  QUESTION: 'Câu hỏi',
  DISCUSSION: 'Thảo luận',
  ANNOUNCEMENT: 'Thông báo',
};

const STATUS_TEXT: Record<string, string> = {
  RESOLVED: 'Đã có lời giải',
  DISCUSSING: 'Đang thảo luận',
  UNANSWERED: 'Chưa có lời giải',
};

/**
 * Says the assistant has answered this post, and opens the post to read it:
 * the answer is one of its comments.
 */
function AssistantAnsweredStrip({ onView }: { readonly onView: () => void }) {
  return (
    <div className="feed-card__ai">
      <Icon name="auto_awesome" size={15} />
      <span className="feed-card__ai-text">
        Trợ lý AI đã trả lời dựa trên tài liệu hiện có
      </span>
      <button type="button" className="feed-card__ai-view" onClick={onView}>
        Xem
      </button>
    </div>
  );
}

export function FeedCard({
  post,
  onOpen,
  onNavigate,
  onBookmark,
  hideGroup = false,
  pinned = false,
}: FeedCardProps) {
  const titleId = useId();
  const preview = toPlainPreview(post.body);
  const isQuestion = hasResolutionState(post.label);
  const status = resolveAnswerStatus(post.replyCount, post.acceptedReplyId !== null);
  const open = (commenting: boolean) => {
    rememberPost(post);
    onOpen(commenting);
  };

  return (
    <article className={`feed-card ${pinned ? 'feed-card--pinned' : ''}`}>
      <header className="feed-card__head">
        {!hideGroup && (
          <button
            type="button"
            className="feed-card__ws"
            onClick={() => onNavigate(`/workspaces/${post.workspaceId}`)}
          >
            <GroupMark workspaceId={post.workspaceId} name={post.workspaceName} size={34} />
            <span className="feed-card__ws-text">
              <span className="feed-card__ws-name">{post.workspaceName}</span>
            </span>
          </button>
        )}

        {pinned && (
          <span className="feed-card__pin" title="Bài viết được ghim">
            <Icon name="push_pin" size={14} /> Đã ghim
          </span>
        )}

        <span className="feed-card__byline">
          <button
            type="button"
            className="feed-card__author"
            onClick={() => onNavigate(`/users/${post.authorId}`)}
          >
            {post.authorName}
          </button>
          <span aria-hidden="true"> · </span>
          <time dateTime={post.createdAt}>{formatRelativeTime(post.createdAt)}</time>
          {post.label && LABEL_TEXT[post.label] && (
            <>
              <span aria-hidden="true"> · </span>
              <span className="feed-card__kind">{LABEL_TEXT[post.label]}</span>
            </>
          )}
        </span>

        {isQuestion && (
          <span className={`feed-card__status feed-card__status--${status.toLowerCase()}`}>
            {status === 'RESOLVED' && <Icon name="check" size={14} />}
            {STATUS_TEXT[status]}
          </span>
        )}
        {!isQuestion && post.label && post.label !== 'DISCUSSION' && (
          <span className="feed-card__status feed-card__status--announcement">
            {LABEL_TEXT[post.label] ?? post.label}
          </span>
        )}
      </header>

      {/* The text under the title opens the post too: it is the larger target,
          and the one people press. Named by the title alone, so a screen reader
          does not read the preview out as the button's name. */}
      <button
        type="button"
        className="feed-card__title-btn"
        aria-labelledby={titleId}
        aria-haspopup="dialog"
        onClick={() => open(false)}
      >
        <h3 id={titleId} className="feed-card__title">{post.title}</h3>
        {!post.backgroundKey && preview && (
          <span className="feed-card__preview">{preview}</span>
        )}
      </button>

      {/* On a coloured post the body IS the panel, so the grey preview line
          above would just repeat it. */}
      {post.backgroundKey && (
        <PostBackgroundPanel backgroundKey={post.backgroundKey} body={post.body} compact />
      )}

      {post.hasAiAnswer && (
        <AssistantAnsweredStrip onView={() => open(false)} />
      )}

      {post.attachments?.length > 0 && (
        <PostAttachments
          workspaceId={post.workspaceId}
          discussionId={post.id}
          attachments={post.attachments}
          preview
        />
      )}

      <footer className="feed-card__foot">
        <ReactionBar
          targetType="DISCUSSION"
          targetId={post.id}
          summary={post.reactions}
          onChange={(reactions) => publishPostChange({ postId: post.id, patch: { reactions } })}
          compact
        />
        <button
          type="button"
          className="feed-card__replies"
          aria-haspopup="dialog"
          onPointerEnter={() => preloadRepliesSoon(post.workspaceId, post.id)}
          onPointerLeave={cancelPreload}
          onClick={() => open(true)}
        >
          <Icon name="chat_bubble_outline" size={16} />
          {post.replyCount} bình luận
        </button>
        {onBookmark && (
          <button
            type="button"
            className={`feed-card__save ${post.isBookmarked ? 'feed-card__save--on' : ''}`}
            onClick={() => onBookmark(post.id)}
            aria-pressed={post.isBookmarked}
            aria-label={post.isBookmarked ? 'Bỏ lưu bài viết' : 'Lưu bài viết'}
          >
            <Icon name={post.isBookmarked ? 'bookmark' : 'bookmark_border'} size={17} />
          </button>
        )}
      </footer>
    </article>
  );
}
