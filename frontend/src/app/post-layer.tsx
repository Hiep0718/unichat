/**
 * Draws the page, and over it the post named by the address, if any.
 *
 * The page behind keeps its place in the tree while a post opens and closes,
 * so a list does not reload or lose its scroll position. It is inert
 * meanwhile: the dimmed page can be seen but not pressed or tabbed into.
 */
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { AuthGuard } from '../features/auth/route-guard';
import { hasPageBehind, isCommenting, openPostAt, pageBehind } from '../features/community/post-link';
import { WorkspaceCovers } from './workspace-covers';

import type { ReactNode } from 'react';
import type { Location } from 'react-router-dom';
import type { OpenPostAddress } from '../features/community/post-link';

const PostDialog = lazy(() => import('../features/community/post-dialog'));

interface PostLayerProps {
  /** Draws the page at the given location. */
  readonly renderPage: (page: Location) => ReactNode;
}

/** Gives the keyboard back to the control that opened the post. */
function useFocusReturn(): void {
  const [opener] = useState(() => document.activeElement);
  useEffect(() => () => {
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
  }, [opener]);
}

function OpenPost({ postId, workspaceId }: OpenPostAddress) {
  const navigate = useNavigate();
  const location = useLocation();
  const closing = useRef(false);
  const opened = hasPageBehind(location);
  useFocusReturn();

  const close = useCallback(() => {
    // Going back takes a moment; a second press must not go back twice.
    if (closing.current) return;
    closing.current = true;
    if (opened) void navigate(-1);
    else void navigate('/feed', { replace: true });
  }, [navigate, opened]);

  return (
    <Suspense fallback={null}>
      <PostDialog postId={postId} workspaceId={workspaceId} commenting={isCommenting(location)} onClose={close} />
    </Suspense>
  );
}

/** Renders the page and the open post over it. */
export function PostLayer({ renderPage }: PostLayerProps) {
  const location = useLocation();
  const post = openPostAt(location);
  return (
    <>
      <div className="page-layer" inert={post !== null}>{renderPage(pageBehind(location))}</div>
      {post && <AuthGuard><WorkspaceCovers><OpenPost key={post.postId} {...post} /></WorkspaceCovers></AuthGuard>}
    </>
  );
}
