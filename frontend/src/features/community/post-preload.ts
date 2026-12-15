/**
 * What is already known about a post before it opens.
 *
 * Every read from the server takes the best part of a second, which is long to
 * look at an empty dialog. The card a post opens from holds its text already,
 * so the dialog starts from that; and its comments are asked for while the
 * pointer is still on its way to the button.
 *
 * Only the latest post is kept, and only for the session that read it.
 */
import { getSessionSnapshot } from '../../lib/session-store';
import { fetchReplies } from './community-api';

import type { DiscussionResponse, ReplyResponse } from './community-api';

/** The parts of a post a card does not hold. */
type OnlyInFullPost = 'pinned' | 'status' | 'viewCount' | 'updatedAt' | 'editedAt' | 'hasAiAnswer';

/** A post as far as it is known: whole from the server, or as its card has it. */
export type KnownPost = Omit<DiscussionResponse, OnlyInFullPost> & Partial<Pick<DiscussionResponse, OnlyInFullPost>>;

interface RepliesAhead {
  readonly postId: string;
  readonly session: number;
  readonly askedAt: number;
  readonly replies: Promise<ReplyResponse[]>;
}

/** Comments asked for ahead are dropped after this, as others may have come. */
const REPLIES_FRESH_MS = 15_000;
/** A pointer passing over the button is not yet a reader about to press it. */
const INTENT_MS = 80;

let remembered: { readonly session: number; readonly post: KnownPost } | null = null;
let ahead: RepliesAhead | null = null;
let intent: ReturnType<typeof setTimeout> | undefined;

const session = (): number => getSessionSnapshot().generation;

/** Keeps the post of a card being pressed, for the dialog to start from. */
export function rememberPost(post: KnownPost): void {
  remembered = { session: session(), post };
}

/** The post as its card had it, or null when it was not opened from a card. */
export function recallPost(postId: string): KnownPost | null {
  return remembered?.post.id === postId && remembered.session === session() ? remembered.post : null;
}

function repliesAhead(postId: string): RepliesAhead | null {
  const usable = ahead?.postId === postId && ahead.session === session()
    && Date.now() - ahead.askedAt < REPLIES_FRESH_MS;
  return usable ? ahead : null;
}

function askForReplies(workspaceId: string, postId: string): RepliesAhead {
  const asked: RepliesAhead = {
    postId, session: session(), askedAt: Date.now(), replies: fetchReplies(workspaceId, postId),
  };
  ahead = asked;
  // Forgotten on failure, so opening the post asks again and reports it there.
  asked.replies.catch(() => forget(asked));
  return asked;
}

function forget(asked: RepliesAhead): void {
  if (ahead === asked) ahead = null;
}

/** Asks for the comments of a post that is about to be shown. */
export function preloadReplies(workspaceId: string, postId: string): void {
  if (!repliesAhead(postId)) askForReplies(workspaceId, postId);
}

/** Asks for the comments once the pointer has rested on the way to them. */
export function preloadRepliesSoon(workspaceId: string, postId: string): void {
  cancelPreload();
  intent = setTimeout(() => preloadReplies(workspaceId, postId), INTENT_MS);
}

/** The pointer left without pressing. */
export function cancelPreload(): void {
  clearTimeout(intent);
}

/**
 * The comments of a post, from the request made ahead if there is one.
 *
 * Forgotten once handed over, so opening the post again asks again. Until then
 * callers share one request: React's StrictMode mounts everything twice.
 */
export function takeReplies(workspaceId: string, postId: string): Promise<ReplyResponse[]> {
  cancelPreload();
  const asked = repliesAhead(postId) ?? askForReplies(workspaceId, postId);
  asked.replies.then(() => forget(asked), () => undefined);
  return asked.replies;
}
