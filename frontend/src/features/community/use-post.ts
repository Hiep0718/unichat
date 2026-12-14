import { useCallback, useEffect, useRef, useState } from 'react';

import { ApiError } from '../../lib/api-error';
import { getDiscussion } from './community-api';
import { publishPostChange } from './post-changes';
import { preloadReplies, recallPost } from './post-preload';

import type { PostPatch } from './post-changes';
import type { KnownPost } from './post-preload';

const LOAD_ERROR = 'Không thể tải bài viết. Bài có thể đã bị xóa hoặc bạn không còn quyền xem.';
const REFRESH_ERROR = 'Chưa cập nhật được bài viết. Nội dung bên dưới có thể không phải bản mới nhất.';

/** Whether the server said the post is gone or closed to this reader. */
const isRefused = (cause: unknown): boolean => cause instanceof ApiError && [403, 404].includes(cause.status);

/**
 * Gives the post shown in the dialog and keeps it in step with its card.
 *
 * Opened from a card, the post is there at once, as the card has it, and the
 * server's copy replaces it when it arrives.
 *
 * @param workspaceId Workspace the post belongs to; null when the link names none
 * @param postId      post
 */
export function usePost(workspaceId: string | null, postId: string) {
  const [post, setPost] = useState<KnownPost | null>(() => (workspaceId ? recallPost(postId) : null));
  const [error, setError] = useState<string | null>(workspaceId ? null : LOAD_ERROR);
  // Made while the server's copy was still on its way, which may predate them.
  const changed = useRef<PostPatch>({});
  const opensEmpty = useRef(post === null);

  useEffect(() => {
    if (!workspaceId) return;
    let current = true;
    // With nothing to show yet the comments are not asking for themselves.
    if (opensEmpty.current) preloadReplies(workspaceId, postId);
    getDiscussion(workspaceId, postId)
      .then((loaded) => { if (current) setPost({ ...loaded, ...changed.current }); })
      .catch((cause: unknown) => {
        if (!current) return;
        const keep = !opensEmpty.current && !isRefused(cause);
        setError(keep ? REFRESH_ERROR : LOAD_ERROR);
        if (!keep) setPost(null);
      });
    return () => { current = false; };
  }, [postId, workspaceId]);

  /** Applies a change the server accepted, here and in the list behind. */
  const change = useCallback((patch: PostPatch) => {
    changed.current = { ...changed.current, ...patch };
    setPost((shown) => (shown ? { ...shown, ...patch } : shown));
    publishPostChange({ postId, patch });
  }, [postId]);

  return { post, error, change };
}
