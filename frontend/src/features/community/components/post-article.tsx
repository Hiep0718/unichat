/**
 * The post itself, at the top of its dialog: who wrote it and where, the whole
 * text, the files, and everything that can be done to it.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Icon } from '../../../components/icon';
import { formatFullDateTime, formatRelativeTime } from '../../../lib/format-time';
import { useAuth } from '../../auth/auth-context';
import { GroupMark } from '../../workspaces/components/group-mark';
import { useWorkspace } from '../../workspaces/workspace-hooks';
import { markPostRead } from '../community-api';
import { usePostActions } from '../use-post-actions';
import { AnswerStatusBadge } from './answer-status';
import { MentionText } from './mention-text';
import { PostAttachments } from './post-attachments';
import { PostBackgroundPanel } from './post-background-panel';
import { PostEditForm } from './post-edit-form';
import { PostOwnerMenu } from './post-owner-menu';
import { PostReaders } from './post-readers';
import { ReactionBar } from './reaction-bar';

import type { DiscussionResponse } from '../community-api';
import type { PostPatch } from '../post-changes';

interface PostArticleProps {
  readonly post: DiscussionResponse;
  readonly onChange: (patch: PostPatch) => void;
  readonly onDeleted: () => void;
}

type PostActions = ReturnType<typeof usePostActions>;

interface PostPartProps {
  readonly post: DiscussionResponse;
  readonly actions: PostActions;
}

const LABEL_TEXT: Readonly<Record<string, string>> = {
  QUESTION: 'Câu hỏi',
  DISCUSSION: 'Thảo luận',
  ANNOUNCEMENT: 'Thông báo',
};

/**
 * Opening an announcement counts as reading it. Recorded once it is on screen,
 * so a failed load never registers a false read, and only for announcements:
 * on a question the author wants answers, not a list of who looked.
 */
function useReadReceipt(post: DiscussionResponse): number {
  const [recorded, setRecorded] = useState(0);
  const { id, workspaceId, label } = post;
  useEffect(() => {
    if (label !== 'ANNOUNCEMENT') return;
    markPostRead(workspaceId, id)
      .then(() => setRecorded((count) => count + 1))
      .catch(() => {
        // Read receipts are supplementary; the post still works without them.
      });
  }, [id, workspaceId, label]);
  return recorded;
}

function PostByline({ post, actions }: PostPartProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAuthor = user?.id === post.authorId;
  const workspaceName = post.workspaceName ?? 'Workspace';
  return (
    <div className="post-article__meta">
      <button type="button" className="post-article__link" onClick={() => void navigate(`/workspaces/${post.workspaceId}`)}>
        <GroupMark workspaceId={post.workspaceId} name={workspaceName} size={24} />
        {workspaceName}
      </button>
      <span aria-hidden="true">·</span>
      <button type="button" className="post-article__link" onClick={() => void navigate(`/users/${post.authorId}`)}>
        {post.authorName}
      </button>
      <span aria-hidden="true">·</span>
      <time dateTime={post.createdAt} title={formatFullDateTime(post.createdAt)}>{formatRelativeTime(post.createdAt)}</time>
      {post.label && LABEL_TEXT[post.label] && <span>· {LABEL_TEXT[post.label]}</span>}
      {post.editedAt && <em>đã chỉnh sửa</em>}
      <AnswerStatusBadge label={post.label} replyCount={post.replyCount} hasAcceptedAnswer={Boolean(post.acceptedReplyId)} />
      <PostOwnerMenu canEdit={isAuthor} canDelete={isAuthor} onEdit={actions.startEditing} onDelete={() => void actions.remove()} />
    </div>
  );
}

function PostContent({ post }: { readonly post: DiscussionResponse }) {
  return (
    <>
      <h3 className="post-article__title">{post.title}</h3>
      {post.backgroundKey
        ? <PostBackgroundPanel backgroundKey={post.backgroundKey} body={post.body} />
        : <div className="post-article__body"><MentionText>{post.body}</MentionText></div>}
      <PostAttachments workspaceId={post.workspaceId} discussionId={post.id} attachments={post.attachments ?? []} />
    </>
  );
}

function PostActionRow({ post, actions, onChange }: PostPartProps & Pick<PostArticleProps, 'onChange'>) {
  // The dialog sits outside the Workspace shell, so the reader's role comes
  // from the Workspace query rather than from a context.
  const role = useWorkspace(post.workspaceId).data?.userRole;
  const canPin = role === 'OWNER' || role === 'EDITOR';
  return (
    <div className="post-article__actions">
      <ReactionBar targetType="DISCUSSION" targetId={post.id} summary={post.reactions} onChange={(reactions) => onChange({ reactions })} />
      <span className="post-article__stat"><Icon name="visibility" size={17} /> {post.viewCount} lượt xem</span>
      <button type="button" className="post-article__action" aria-pressed={post.isBookmarked} disabled={actions.busy} onClick={() => void actions.toggleSave()}>
        <Icon name={post.isBookmarked ? 'bookmark' : 'bookmark_border'} size={17} />
        {post.isBookmarked ? 'Đã lưu' : 'Lưu'}
      </button>
      {canPin && (
        <button type="button" className="post-article__action" aria-pressed={post.pinned} disabled={actions.busy} onClick={() => void actions.togglePin()}>
          <Icon name={post.pinned ? 'push_pin' : 'keep'} size={17} />
          {post.pinned ? 'Bỏ ghim' : 'Ghim'}
        </button>
      )}
    </div>
  );
}

/** Renders the post with its actions, or the form that edits it in place. */
export function PostArticle({ post, onChange, onDeleted }: PostArticleProps) {
  const actions = usePostActions(post, onChange, onDeleted);
  const readsRecorded = useReadReceipt(post);
  return (
    <article className="post-article">
      <PostByline post={post} actions={actions} />
      {actions.editing
        ? <PostEditForm initialTitle={post.title} initialBody={post.body} saving={actions.busy} error={actions.error}
            onCancel={actions.stopEditing} onSave={(values) => void actions.save(values)} />
        : <PostContent post={post} />}
      {actions.error && !actions.editing && <p className="post-article__error" role="alert">{actions.error}</p>}
      <PostActionRow post={post} actions={actions} onChange={onChange} />
      {post.label === 'ANNOUNCEMENT' && (
        <PostReaders workspaceId={post.workspaceId} discussionId={post.id} reloadToken={readsRecorded} />
      )}
    </article>
  );
}
