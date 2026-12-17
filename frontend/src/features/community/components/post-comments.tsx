/**
 * The comment thread under an open post.
 *
 * Laid out for reading first: the comments come before the box to write one,
 * and the accepted answer comes first among them. The box stays at the foot of
 * the dialog, so a long thread never has to be scrolled through to answer.
 */
import { useEffect, useMemo, useRef, useState } from 'react';

import { Icon } from '../../../components/icon';
import { MyAvatar } from '../../../components/my-avatar';
import { branchIds, groupByParent, orderRoots } from '../comment-thread';
import { ReplyForm } from './reply-form';
import { ReplyThread } from './reply-thread';
import { addReply, deleteReply, editReply } from '../community-api';
import { acceptReply, clearAcceptedReply } from '../feed-api';
import { useAuth } from '../../auth/auth-context';
import { useAiReplyWatch } from '../use-ai-reply-watch';
import { mentionsAi } from '../await-ai-reply';
import { takeReplies } from '../post-preload';

import type { ReplyResponse } from '../community-api';
import './post-comments.css';

interface PostCommentsProps {
  readonly workspaceId: string;
  readonly discussionId: string;
  /** Only the asker may settle their own question. */
  readonly postAuthorId: string;
  /** Only a question asks for a solution, so only one can have an answer accepted. */
  readonly isQuestion: boolean;
  /** The reply already accepted, null while the question is open. */
  readonly acceptedReplyId: string | null;
  /** How many comments the post is said to have, while they are loading. */
  readonly expectedCount?: number;
  /** Puts the caret in the comment box as soon as it is drawn. */
  readonly autoFocus?: boolean;
  /** Reported once loaded and after every new comment, so the count is true. */
  readonly onReplyCountChange?: (count: number) => void;
  /** Reported after accepting or taking back, so the card's chip follows. */
  readonly onAcceptedReplyChange?: (replyId: string | null) => void;
}

/** Comments stood in for while loading; more would mostly be out of sight. */
const MAX_PLACEHOLDERS = 3;

/** Holds the room of the comments on their way, so little moves when they come. */
function CommentPlaceholders({ count }: { readonly count: number }) {
  return (
    <div className="post-comments__placeholders" role="status" aria-label="Đang tải bình luận">
      {Array.from({ length: Math.min(count, MAX_PLACEHOLDERS) }, (_, index) => (
        <div key={index} className="post-comments__placeholder" aria-hidden="true"><span /><span /></div>
      ))}
    </div>
  );
}

/** Renders the thread, and under it the box for writing a comment. */
export function PostComments({
  workspaceId,
  discussionId,
  postAuthorId,
  isQuestion,
  acceptedReplyId,
  expectedCount = 1,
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
    takeReplies(workspaceId, discussionId)
      .then((data) => {
        if (cancelled) return;
        // A comment sent while these were loading may not be among them.
        setReplies((sent) => [...data, ...sent.filter((reply) => !data.some((known) => known.id === reply.id))]);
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

  /**
   * Saves a comment's new text and shows it in place. Rethrows on failure so
   * the editor stays open with what was typed.
   */
  const handleEditReply = async (replyId: string, body: string) => {
    setError(null);
    try {
      const saved = await editReply(workspaceId, discussionId, replyId, body);
      setReplies((prev) => prev.map((reply) => (reply.id === saved.id ? { ...reply, ...saved } : reply)));
    } catch (failure) {
      setError('Không sửa được bình luận');
      throw failure;
    }
  };

  /**
   * Deletes a comment, then drops it and its replies from the thread. Waits
   * for the server rather than removing first: a refused delete would
   * otherwise make the comment vanish and come back.
   */
  const handleDeleteReply = async (replyId: string) => {
    setError(null);
    try {
      await deleteReply(workspaceId, discussionId, replyId);
      // Walked again on the latest thread: an answer may have arrived under
      // the comment while the delete was on its way, and it went too.
      setReplies((prev) => {
        const removed = branchIds(prev, replyId);
        return prev.filter((reply) => !removed.has(reply.id));
      });
      if (acceptedReplyId && branchIds(replies, replyId).has(acceptedReplyId)) onAcceptedReplyChange?.(null);
    } catch {
      setError('Không xoá được bình luận');
    }
  };

  const isPostAuthor = user?.id === postAuthorId;
  const canSettle = isPostAuthor && isQuestion;

  return (
    <section className="post-comments" aria-label="Bình luận">
      {loading && expectedCount > 0 && <CommentPlaceholders count={expectedCount} />}
      {rootReplies.length === 0 ? (
        (loaded || (loading && expectedCount === 0))
          && <p className="post-comments__state">Chưa có bình luận nào. Hãy là người đầu tiên!</p>
      ) : (
        <div ref={listRef} className="post-comments__list">
          {rootReplies.map((reply) => (
            <ReplyThread
              key={reply.id}
              reply={reply}
              repliesByParent={repliesByParent}
              onAddReply={handleAddReply}
              replyLoading={posting}
              onAcceptReply={canSettle ? (id) => void handleAcceptReply(id) : undefined}
              onEditReply={handleEditReply}
              onDeleteReply={(id) => void handleDeleteReply(id)}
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
