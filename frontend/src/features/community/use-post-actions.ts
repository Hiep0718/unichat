import { useState } from 'react';

import { deleteDiscussion, setPostPinned, updateDiscussion } from './community-api';
import { toggleBookmark } from './feed-api';
import { publishPostChange } from './post-changes';

import type { DiscussionResponse } from './community-api';
import type { PostPatch } from './post-changes';

/**
 * What a reader, the author or a moderator can do to an open post.
 *
 * @param change    applies an accepted change to the post and to its card
 * @param onDeleted called once the post is gone
 */
export function usePostActions(
  post: DiscussionResponse, change: (patch: PostPatch) => void, onDeleted: () => void,
) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** One action at a time; a refusal is said rather than swallowed. */
  const run = async (action: () => Promise<void>, failure: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (cause: unknown) {
      setError(cause instanceof Error && cause.message ? cause.message : failure);
    } finally {
      setBusy(false);
    }
  };

  return {
    editing,
    busy,
    error,
    startEditing: () => { setError(null); setEditing(true); },
    stopEditing: () => { setError(null); setEditing(false); },
    save: (values: { title: string; body: string }) => run(async () => {
      // Sent back as it is: an absent background means "none" to the server,
      // so leaving it out would strip the colour on every edit.
      const saved = await updateDiscussion(post.workspaceId, post.id, { ...values, backgroundKey: post.backgroundKey });
      change({ title: saved.title, body: saved.body, editedAt: saved.editedAt });
      setEditing(false);
    }, 'Không lưu được thay đổi'),
    remove: () => run(async () => {
      await deleteDiscussion(post.workspaceId, post.id);
      publishPostChange({ postId: post.id, patch: null });
      onDeleted();
    }, 'Không xoá được bài viết'),
    togglePin: () => run(async () => {
      change({ pinned: (await setPostPinned(post.workspaceId, post.id, !post.pinned)).pinned });
    }, 'Không đổi được trạng thái ghim'),
    toggleSave: () => run(async () => {
      change({ isBookmarked: (await toggleBookmark(post.id)).bookmarked });
    }, 'Không lưu được bài viết'),
  };
}
