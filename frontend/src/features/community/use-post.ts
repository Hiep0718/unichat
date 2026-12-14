import { useCallback, useEffect, useState } from 'react';

import { getDiscussion } from './community-api';
import { publishPostChange } from './post-changes';

import type { DiscussionResponse } from './community-api';
import type { PostPatch } from './post-changes';

const LOAD_ERROR = 'Không thể tải bài viết. Bài có thể đã bị xóa hoặc bạn không còn quyền xem.';

/**
 * Loads the post shown in the dialog and keeps it in step with its card.
 *
 * @param workspaceId Workspace the post belongs to; null when the link names none
 * @param postId      post
 */
export function usePost(workspaceId: string | null, postId: string) {
  const [post, setPost] = useState<DiscussionResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!workspaceId) return;
    let current = true;
    getDiscussion(workspaceId, postId)
      .then((loaded) => { if (current) setPost(loaded); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [postId, workspaceId]);

  /** Applies a change the server accepted, here and in the list behind. */
  const change = useCallback((patch: PostPatch) => {
    setPost((shown) => (shown ? { ...shown, ...patch } : shown));
    publishPostChange({ postId, patch });
  }, [postId]);

  return { post, error: failed || !workspaceId ? LOAD_ERROR : null, change };
}
