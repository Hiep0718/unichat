/**
 * Tells the lists behind an open post what was changed in it.
 *
 * The list stays on screen while the post is open over it, so a comment, a
 * reaction or an edit has to reach its card. Refetching would do that at the
 * cost of the reader's place in the list.
 */
import { useEffect, useRef } from 'react';

import type { DiscussionResponse } from './community-api';

/** The parts of a post that its card also shows. */
export type PostPatch = Partial<Pick<DiscussionResponse,
  'title' | 'body' | 'editedAt' | 'replyCount' | 'reactions' | 'acceptedReplyId' | 'isBookmarked' | 'pinned'>>;

/** A change to one post; a null patch means the post was deleted. */
export interface PostChange {
  readonly postId: string;
  readonly patch: PostPatch | null;
}

type Listener = (change: PostChange) => void;

const listeners = new Set<Listener>();

/** Announces a change that the server has accepted. */
export function publishPostChange(change: PostChange): void {
  listeners.forEach((listener) => listener(change));
}

/** Calls the handler for every change while the component is mounted. */
export function usePostChanges(handler: Listener): void {
  const latest = useRef(handler);
  useEffect(() => { latest.current = handler; }, [handler]);
  useEffect(() => {
    const listener: Listener = (change) => latest.current(change);
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, []);
}

/** The list with the change made to it. */
export function applyPostChange<Post extends { readonly id: string }>(
  posts: readonly Post[], { postId, patch }: PostChange,
): Post[] {
  if (!patch) return posts.filter((post) => post.id !== postId);
  return posts.map((post) => (post.id === postId ? { ...post, ...patch } : post));
}
