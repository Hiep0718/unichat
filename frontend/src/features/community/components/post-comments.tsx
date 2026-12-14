/**
 * The comment thread under an open post.
 *
 * Laid out for reading first: the comments come before the box to write one,
 * and the accepted answer comes first among them. The box stays at the foot of
 * the dialog, so a long thread never has to be scrolled through to answer.
 */
import { useEffect, useMemo, useRef, useState } from 'react';

import { Icon } from '../../../components/icon';
import { groupByParent, orderRoots } from '../comment-thread';
import { MyAvatar } from './my-avatar';
import { ReplyForm } from './reply-form';
import { ReplyThread } from './reply-thread';
import { addReply, fetchReplies } from '../community-api';
import { acceptReply, clearAcceptedReply } from '../feed-api';
import { useAuth } from '../../auth/auth-context';
import { useAiReplyWatch } from '../use-ai-reply-watch';
import { mentionsAi } from '../await-ai-reply';

import type { ReplyResponse } from '../community-api';
import './post-comments.css';

interface PostCommentsProps {
  readonly workspaceId: string;
  readonly discussionId: string;
  /** Only the asker may settle their own question. */
  readonly postAuthorId: string;
  /** The reply already accepted, null while the question is open. */
  readonly acceptedReplyId: string | null;
  /** Puts the caret in the comment box as soon as it is drawn. */
  readonly autoFocus?: boolean;
  /** Reported once loaded and after every new comment, so the count is true. */
  readonly onReplyCountChange?: (count: number) => void;
  /** Reported after accepting or taking back, so the card's chip follows. */
  readonly onAcceptedReplyChange?: (replyId: string | null) => void;
}

/** Renders the thread, and under it the box for writing a comment. */
export function PostComments({
  workspaceId,
  discussionId,
  postAuthorId,
  acceptedReplyId,
  autoFocus = false,
  onReplyCountChange,
  onAcceptedReplyChange,
}: PostCommentsProps) {
  const { user } = useAuth();
  const [replies, setReplies] = useState<ReplyResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const aiReply = useAiReplyWatch(workspaceId, discussionId, (answer) =>
    setReplies((prev) => (prev.some((r) => r.id === answer.id) ? prev : [...prev, answer])), replies);

  useEffect(() => {
    let cancelled = false;
    fetchReplies(workspaceId, discussionId)
      .then((data) => {
        if (cancelled) return;
        setReplies(data);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setError('Không tải được bình luận');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [workspaceId, discussionId]);

  // Not before the thread has loaded: a failure would read as "no comments".
  useEffect(() => {
    if (loaded) onReplyCountChange?.(replies.length);
  }, [loaded, replies.length, onReplyCountChange]);

  /** Groups replies by parent so the thread renders without re-scanning. */
  const repliesByParent = useMemo(() => groupByParent(replies), [replies]);

  const rootReplies = useMemo(
    () => orderRoots(repliesByParent.get(null) ?? [], acceptedReplyId),
    [repliesByParent, acceptedReplyId],
  );

  const handleAddReply = async (body: string, parentId?: string) => {
    setPosting(true);
    setError(null);
    try {
      const created = await addReply(workspaceId, discussionId, {
        body,
        ...(parentId ? { parentReplyId: parentId } : {}),
      });
      setReplies((prev) => [...prev, created]);
      // A new comment lands at the end of the list, possibly out of sight.
      if (!parentId) {
        requestAnimationFrame(() => listRef.current?.lastElementChild?.scrollIntoView({ block: 'nearest' }));
      }
      // The assistant answers out of band, so the wait starts only when the
      // comment actually asked it something.
      if (mentionsAi(body)) {
        aiReply.watch(created.id);
      }
    } catch {
      setError('Không gửi được bình luận');
    } finally {
      setPosting(false);
    }
  };

  /**
   * Settles the question, or takes that back when the accepted reply is
   * chosen again — so the control that sets it is also the one that clears it.
   */
  const handleAcceptReply = async (replyId: string) => {
    const clearing = acceptedReplyId === replyId;
    setError(null);
    try {
      if (clearing) {
        await clearAcceptedReply(workspaceId, discussionId);
      } else {
        await acceptReply(workspaceId, discussionId, replyId);
      }
      onAcceptedReplyChange?.(clearing ? null : replyId);
    } catch {
      setError(clearing ? 'Không gỡ được lời giải' : 'Không chấp nhận được lời giải');
    }
  };

  const isPostAuthor = user?.id === postAuthorId;

  return (
    <section className="post-comments" aria-label="Bình luận">
      {loading ? (
        <p className="post-comments__state">Đang tải bình luận...</p>
      ) : rootReplies.length === 0 ? (
        <p className="post-comments__state">Chưa có bình luận nào. Hãy là người đầu tiên!</p>
      ) : (
        <div ref={listRef} className="post-comments__list">
          {rootReplies.map((reply) => (
            <ReplyThread
              key={reply.id}
              reply={reply}
              repliesByParent={repliesByParent}
              onAddReply={handleAddReply}
              replyLoading={posting}
              onAcceptReply={isPostAuthor ? (id) => void handleAcceptReply(id) : undefined}
              acceptedReplyId={acceptedReplyId}
              isPostAuthor={isPostAuthor}
              workspaceId={workspaceId}
            />
          ))}
        </div>
      )}

      {aiReply.pending && (
        <p className="post-comments__waiting" role="status">
          <Icon name="smart_toy" size={15} /> Trợ lý đang trả lời...
        </p>
      )}

      {aiReply.error && (
        <p className="post-comments__waiting" role="status">
          <Icon name="error_outline" size={15} /> {aiReply.error}
        </p>
      )}

      {error && (
        <p className="post-comments__error" role="alert">
          <Icon name="error_outline" size={15} /> {error}
        </p>
      )}

      <div className="post-comments__composer">
        <ReplyForm
          variant="inline"
          loading={posting}
          onSubmit={(body) => void handleAddReply(body)}
          workspaceId={workspaceId}
          avatar={<MyAvatar />}
          autoFocus={autoFocus}
        />
      </div>
    </section>
  );
}
