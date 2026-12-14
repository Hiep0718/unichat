import { useEffect, useRef, useState } from 'react';

import { fetchReplies, getDiscussion } from './community-api';

import type { DiscussionResponse, ReplyResponse } from './community-api';

/**
 * Loads a post with its comments, and again on every later visit.
 *
 * Opening a notification about the post already on screen changes nothing in
 * the address, yet the reader came for the comment they do not have. That
 * visit refreshes the post in place: no skeleton, so a reply being written
 * survives it, and a failure leaves what is on screen alone.
 *
 * @param workspaceId group the post belongs to
 * @param postId      post
 * @param visit       changes on every navigation, such as `location.key`
 */
export function usePost(workspaceId: string | null, postId: string | undefined, visit: string) {
  const [discussion, setDiscussion] = useState<DiscussionResponse | null>(null);
  const [replies, setReplies] = useState<ReplyResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const loadedPost = useRef<string | null>(null);

  useEffect(() => {
    if (!postId || !workspaceId) return;
    const refreshing = loadedPost.current === postId;
    let current = true;
    setRefreshFailed(false);
    if (!refreshing) {
      setLoading(true);
      setError(null);
    }
    Promise.all([getDiscussion(workspaceId, postId), fetchReplies(workspaceId, postId)])
      .then(([post, comments]) => {
        if (!current) return;
        loadedPost.current = postId;
        setDiscussion(post);
        setReplies(comments);
      })
      .catch(() => {
        if (!current) return;
        if (refreshing) setRefreshFailed(true);
        else setError('Không thể tải bài viết. Vui lòng thử lại.');
      })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [postId, workspaceId, visit]);

  return { discussion, setDiscussion, replies, setReplies, loading, error, setError, refreshFailed };
}
