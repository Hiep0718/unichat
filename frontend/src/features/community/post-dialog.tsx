/**
 * A post with its comments, raised over the page the reader is on.
 *
 * The page behind stays where it was, dimmed, so closing the post gives the
 * reader back their place in the list.
 */
import { useCallback, useEffect, useId, useRef } from 'react';

import { Icon } from '../../components/icon';
import { hasResolutionState } from './components/answer-status';
import { PostArticle } from './components/post-article';
import { PostComments } from './components/post-comments';
import { usePost } from './use-post';
import { usePostColumn } from './use-post-column';

import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, RefObject } from 'react';
import type { OpenPostAddress } from './post-link';
import type { PostPlace } from './use-post-column';
import './post-dialog.css';

interface PostDialogProps extends OpenPostAddress {
  /** Puts the caret in the comment box as soon as the post is shown. */
  readonly commenting: boolean;
  readonly onClose: () => void;
}

const isTextField = (target: EventTarget | null): target is HTMLElement =>
  target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement;

/** Escape leaves the text being written first, and closes the post after. */
function useEscape(dialog: RefObject<HTMLElement | null>, onClose: () => void): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (isTextField(event.target)) dialog.current?.focus({ preventScroll: true });
      else onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog, onClose]);
}

/** Keeps Tab inside: past the last control it returns to the first. */
function keepTabInside(event: ReactKeyboardEvent<HTMLElement>): void {
  if (event.key !== 'Tab') return;
  const controls = [...event.currentTarget.querySelectorAll<HTMLElement>(
    'a[href], button:not(:disabled), textarea, input, [tabindex="0"]')];
  const [first, last] = [controls[0], controls.at(-1)];
  const leaving = event.shiftKey ? [first, event.currentTarget] : [last];
  if (!leaving.includes(document.activeElement as HTMLElement)) return;
  event.preventDefault();
  (event.shiftKey ? last : first)?.focus();
}

/** Hands the place over the column of posts to the stylesheet. */
const placed = (place: PostPlace): CSSProperties =>
  ({ '--post-left': `${place.left}px`, '--post-width': `${place.width}px` }) as CSSProperties;

function PostDialogContent({ postId, workspaceId, commenting, onClose, titleId }: PostDialogProps & { readonly titleId: string }) {
  const { post, error, change } = usePost(workspaceId, postId);
  const reportCount = useCallback((replyCount: number) => change({ replyCount }), [change]);
  const reportAccepted = useCallback((acceptedReplyId: string | null) => change({ acceptedReplyId }), [change]);
  return (
    <>
      <header className="post-dialog__header">
        <h2 id={titleId} className="post-dialog__title">{post ? `Bài viết của ${post.authorName}` : 'Bài viết'}</h2>
        <button type="button" className="post-dialog__close" aria-label="Đóng bài viết" onClick={onClose}>
          <Icon name="close" size={22} />
        </button>
      </header>
      <div className="post-dialog__scroll">
        {error && <p className={post ? 'post-dialog__stale' : 'post-dialog__state'} role="alert">{error}</p>}
        {!error && !post && <p className="post-dialog__state" role="status">Đang tải bài viết…</p>}
        {post && (
          <>
            <PostArticle post={post} onChange={change} onDeleted={onClose} />
            <PostComments workspaceId={post.workspaceId} discussionId={post.id} postAuthorId={post.authorId}
              isQuestion={hasResolutionState(post.label)}
              acceptedReplyId={post.acceptedReplyId} expectedCount={post.replyCount} autoFocus={commenting}
              onReplyCountChange={reportCount} onAcceptedReplyChange={reportAccepted} />
          </>
        )}
      </div>
    </>
  );
}

/** Renders the post in a dialog; Escape, the cross or the dimmed page close it. */
export function PostDialog(props: PostDialogProps) {
  const { onClose } = props;
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const place = usePostColumn();
  useEffect(() => {
    // The comment box may have the caret by now, and keeps it.
    if (!dialog.current?.contains(document.activeElement)) dialog.current?.focus({ preventScroll: true });
  }, []);
  useEscape(dialog, onClose);

  /** A press beside the post closes it, unless that would lose written text. */
  const pressBackdrop = (event: React.MouseEvent) => {
    if (event.target !== event.currentTarget) return;
    const written = [...(dialog.current?.querySelectorAll('textarea') ?? [])].some((field) => field.value.trim());
    if (!written) onClose();
  };

  return (
    <div className={`post-dialog-backdrop ${place ? 'post-dialog-backdrop--placed' : ''}`}
      style={place ? placed(place) : undefined} role="presentation" onMouseDown={pressBackdrop}>
      <div ref={dialog} className="post-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId}
        tabIndex={-1} onKeyDown={keepTabInside}>
        <PostDialogContent {...props} titleId={titleId} />
      </div>
    </div>
  );
}

export default PostDialog;
