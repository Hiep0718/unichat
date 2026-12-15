import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as authContext from '../auth/auth-context';
import * as workspaceHooks from '../workspaces/workspace-hooks';
import * as communityApi from './community-api';
import { usePostChanges } from './post-changes';
import { PostDialog } from './post-dialog';

import type { DiscussionResponse } from './community-api';
import type { PostChange } from './post-changes';

vi.mock('../../components/my-avatar', () => ({ MyAvatar: () => null }));

const POST: DiscussionResponse = {
  id: 'p1', workspaceId: 'w1', workspaceName: 'Cơ sở dữ liệu', authorId: 'author', authorName: 'Minh Anh',
  authorAvatar: null, title: 'Lịch ôn tập', body: 'Ôn chương 3.', label: 'ANNOUNCEMENT', pinned: false,
  status: 'OPEN', viewCount: 4, replyCount: 0, voteScore: 0, createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z', editedAt: null, reactions: { counts: {}, total: 0, myReaction: null },
  backgroundKey: 'ocean', acceptedReplyId: null, hasAiAnswer: false, isBookmarked: false, attachments: [],
};

/** Stands for the list behind the dialog. */
function ListBehind({ onChange }: { readonly onChange: (change: PostChange) => void }) {
  usePostChanges(onChange);
  return null;
}

function openPost(userId: string, role: 'OWNER' | 'VIEWER' = 'VIEWER') {
  vi.spyOn(authContext, 'useAuth').mockReturnValue({ user: { id: userId } } as ReturnType<typeof authContext.useAuth>);
  vi.spyOn(workspaceHooks, 'useWorkspace').mockReturnValue(
    { data: { userRole: role } } as ReturnType<typeof workspaceHooks.useWorkspace>);
  const onClose = vi.fn();
  const onChange = vi.fn();
  render(
    <MemoryRouter>
      <ListBehind onChange={onChange} />
      <PostDialog postId="p1" workspaceId="w1" commenting={false} onClose={onClose} />
    </MemoryRouter>,
  );
  return { user: userEvent.setup(), onClose, onChange };
}

afterEach(cleanup);
afterEach(() => vi.restoreAllMocks());

beforeEach(() => {
  vi.spyOn(communityApi, 'getDiscussion').mockResolvedValue(POST);
  vi.spyOn(communityApi, 'fetchReplies').mockResolvedValue([]);
  vi.spyOn(communityApi, 'fetchPostReaders').mockRejectedValue(new Error('not needed here'));
  vi.spyOn(communityApi, 'markPostRead').mockResolvedValue(undefined);
});

describe('PostDialog', () => {
  it('should count an announcement as read once it is shown', async () => {
    openPost('reader');

    expect(await screen.findByRole('dialog', { name: 'Bài viết của Minh Anh' })).toBeInTheDocument();
    await waitFor(() => expect(communityApi.markPostRead).toHaveBeenCalledExactlyOnceWith('w1', 'p1'));
  });

  it('should let the author edit in place, keeping the colour of the post', async () => {
    const update = vi.spyOn(communityApi, 'updateDiscussion').mockResolvedValue(
      { ...POST, title: 'Lịch ôn mới', editedAt: '2026-12-02T00:00:00Z' });
    const { user, onChange } = openPost('author');
    await user.click(await screen.findByRole('button', { name: 'Tuỳ chọn bài viết' }));
    await user.click(screen.getByRole('menuitem', { name: /Chỉnh sửa/ }));

    await user.clear(screen.getByLabelText('Tiêu đề'));
    await user.type(screen.getByLabelText('Tiêu đề'), 'Lịch ôn mới');
    await user.click(screen.getByRole('button', { name: /Lưu thay đổi/ }));

    expect(await screen.findByRole('heading', { name: 'Lịch ôn mới' })).toBeInTheDocument();
    expect(update).toHaveBeenCalledWith('w1', 'p1', { title: 'Lịch ôn mới', body: 'Ôn chương 3.', backgroundKey: 'ocean' });
    expect(onChange).toHaveBeenCalledWith({ postId: 'p1', patch: expect.objectContaining({ title: 'Lịch ôn mới' }) });
  });

  it('should take a deleted post out of the list and close', async () => {
    vi.spyOn(communityApi, 'deleteDiscussion').mockResolvedValue(undefined);
    const { user, onClose, onChange } = openPost('author');
    await user.click(await screen.findByRole('button', { name: 'Tuỳ chọn bài viết' }));
    await user.click(screen.getByRole('menuitem', { name: /Xoá bài viết/ }));

    await user.click(screen.getByRole('button', { name: 'Xoá' }));

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(onChange).toHaveBeenCalledWith({ postId: 'p1', patch: null });
  });

  it('should say so when pinning is refused', async () => {
    vi.spyOn(communityApi, 'setPostPinned').mockRejectedValue(new Error('Bạn không có quyền ghim'));
    const { user } = openPost('owner', 'OWNER');

    await user.click(await screen.findByRole('button', { name: /Ghim/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Bạn không có quyền ghim');
    expect(screen.getByRole('button', { name: /Ghim/ })).toHaveAttribute('aria-pressed', 'false');
  });

  it('should offer a reader neither the menu nor the pin', async () => {
    openPost('reader');

    await screen.findByRole('heading', { name: 'Lịch ôn tập' });
    expect(screen.queryByRole('button', { name: 'Tuỳ chọn bài viết' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ghim/ })).not.toBeInTheDocument();
  });
});
