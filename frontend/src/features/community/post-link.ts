/**
 * The address of a post, and what lies behind it while it is open.
 *
 * A post opens in a dialog over the page the reader is on. It still has an
 * address of its own, so a notification or a shared link leads to it, Back
 * closes it and a reload brings it back. The page behind travels in the router
 * state; without one, as from a shared link, the post opens over Bảng tin.
 */
import { useCallback } from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';

import type { Location } from 'react-router-dom';

const POST_PATH = '/feed/posts/:postId';

/** What the router remembers while a post is open. */
export interface PostLinkState {
  /** The page the post opened over. */
  readonly background: Location;
  /** Whether the reader pressed the comments, and so is about to write one. */
  readonly commenting: boolean;
}

/** A post named by the address. */
export interface OpenPostAddress {
  readonly postId: string;
  /** Null when the link does not say; the post cannot be loaded then. */
  readonly workspaceId: string | null;
}

const FEED: Location = { pathname: '/feed', search: '', hash: '', state: null, key: 'default' };

/** The address of a post. */
export function postPath(workspaceId: string, postId: string): string {
  return `/feed/posts/${encodeURIComponent(postId)}?workspaceId=${encodeURIComponent(workspaceId)}`;
}

/** The post an address names, or null when it names another page. */
export function openPostAt(location: Pick<Location, 'pathname' | 'search'>): OpenPostAddress | null {
  const postId = matchPath(POST_PATH, location.pathname)?.params.postId;
  if (!postId) return null;
  return { postId, workspaceId: new URLSearchParams(location.search).get('workspaceId') };
}

function rememberedPage(state: unknown): Location | null {
  const page = (state as Partial<PostLinkState> | null)?.background;
  if (typeof page?.pathname !== 'string' || typeof page.search !== 'string') return null;
  return openPostAt(page) ? null : page;
}

/** Whether the post was opened from a page of the app, which Back returns to. */
export function hasPageBehind(location: Location): boolean {
  return rememberedPage(location.state) !== null;
}

/** The page to draw: the one behind an open post, or the address itself. */
export function pageBehind(location: Location): Location {
  return openPostAt(location) ? rememberedPage(location.state) ?? FEED : location;
}

/** Whether the post was opened to comment on it. */
export function isCommenting(location: Location): boolean {
  return (location.state as Partial<PostLinkState> | null)?.commenting === true;
}

/** Router state for a link to a post from the given page. */
export function postLinkState(page: Location, commenting = false): PostLinkState {
  return { background: pageBehind(page), commenting };
}

/** Opens a post over the page the caller is drawn on. */
export function useOpenPost(): (workspaceId: string, postId: string, commenting?: boolean) => void {
  const navigate = useNavigate();
  const page = useLocation();
  return useCallback((workspaceId, postId, commenting = false) => {
    void navigate(postPath(workspaceId, postId), { state: postLinkState(page, commenting) });
  }, [navigate, page]);
}
