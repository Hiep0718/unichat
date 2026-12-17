import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { invalidateSession } from '../../../lib/session-store';
import { PostComments } from './post-comments';
import * as communityApi from '../community-api';
import * as authContext from '../../auth/auth-context';
import * as feedApi from '../feed-api';

import type { ComponentProps } from 'react';
import type { ReactionSummary, ReplyResponse } from '../community-api';

// The comment box's own face reads /users/me through TanStack Query; these
// tests are about the thread, so it is drawn as nothing.
vi.mock('../../../components/my-avatar', () => ({ MyAvatar: () => null }));

/** Nobody has reacted yet — the shape the API returns for a fresh post. */
const noReactions: ReactionSummary = { counts: {}, total: 0, myReaction: null };

// Vitest `globals` is disabled project-wide, so RTL auto-cleanup is not installed.
afterEach(cleanup);
afterEach(() => vi.restoreAllMocks());

/** Signed in as someone who is not the post's author, unless a test says so. */
function signedInAs(userId: string) {
  vi.spyOn(authContext, 'useAuth').mockReturnValue({
    user: { id: userId },
  } as ReturnType<typeof authContext.useAuth>);
}

beforeEach(() => signedInAs('someone-else'));
// Comments asked for in one test are not handed to the next.
beforeEach(() => invalidateSession());

const reply: ReplyResponse = {
  id: 'r1',
  discussionId: 'p1',
  parentReplyId: null,
  authorId: 'u2',
  authorName: 'An',
  authorAvatar: null,
  body: 'Thử EXPLAIN ANALYZE xem',
  isAiAnswer: false,
  voteScore: 0,
  reactions: noReactions,
  citations: [],
  createdAt: new Date().toISOString(),
};

function renderThread(props: Partial<ComponentProps<typeof PostComments>> = {}) {
  return render(
    <PostComments workspaceId="w1" discussionId="p1" postAuthorId="u1" isQuestion acceptedReplyId={null} {...props} />,
  );
}

function serve(...replies: ReplyResponse[]) {
  return vi.spyOn(communityApi, 'fetchReplies').mockResolvedValue(replies);
}

describe('PostComments', () => {
  it('should say so when there is nothing to read yet', async () => {
    serve();

    renderThread();

    expect(await screen.findByText(/Chưa có bình luận nào/)).toBeInTheDocument();
  });

  it('should report the count once loaded and after a comment is posted', async () => {
    // Arrange
    serve(reply);
    vi.spyOn(communityApi, 'addReply').mockResolvedValue({ ...reply, id: 'r2', body: 'Mình cũng gặp' });
    const onReplyCountChange = vi.fn();
    // jsdom lays nothing out, so it has no scrolling to call.
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    renderThread({ onReplyCountChange });
    await screen.findByText('Thử EXPLAIN ANALYZE xem');
    await waitFor(() => expect(onReplyCountChange).toHaveBeenLastCalledWith(1));

    // Act
    fireEvent.change(screen.getByPlaceholderText(/Viết bình luận/), { target: { value: 'Mình cũng gặp' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi bình luận' }));

    // Assert
    expect(await screen.findByText('Mình cũng gặp')).toBeInTheDocument();
    await waitFor(() => expect(onReplyCountChange).toHaveBeenLastCalledWith(2));
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
  });

  it('should hold the room of the comments on their way, and not claim there are none', async () => {
    vi.spyOn(communityApi, 'fetchReplies').mockReturnValue(new Promise(() => undefined));

    const { container } = renderThread({ expectedCount: 12 });

    expect(screen.getByRole('status', { name: 'Đang tải bình luận' })).toBeInTheDocument();
    expect(container.querySelectorAll('.post-comments__placeholder')).toHaveLength(3);
    expect(screen.queryByText(/Chưa có bình luận nào/)).not.toBeInTheDocument();
  });

  it('should say at once that a post without comments has none', () => {
    vi.spyOn(communityApi, 'fetchReplies').mockReturnValue(new Promise(() => undefined));

    renderThread({ expectedCount: 0 });

    expect(screen.getByText(/Chưa có bình luận nào/)).toBeInTheDocument();
    expect(screen.queryByRole('status', { name: 'Đang tải bình luận' })).not.toBeInTheDocument();
  });

  it('should keep a comment sent before the others had loaded', async () => {
    // Arrange
    let arrive: (replies: ReplyResponse[]) => void = () => undefined;
    vi.spyOn(communityApi, 'fetchReplies').mockReturnValue(new Promise((resolve) => { arrive = resolve; }));
    vi.spyOn(communityApi, 'addReply').mockResolvedValue({ ...reply, id: 'r2', body: 'Mình cũng gặp' });
    Element.prototype.scrollIntoView = vi.fn();
    renderThread();
    fireEvent.change(screen.getByPlaceholderText(/Viết bình luận/), { target: { value: 'Mình cũng gặp' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi bình luận' }));
    await screen.findByText('Mình cũng gặp');

    // Act
    arrive([reply]);

    // Assert
    expect(await screen.findByText(reply.body)).toBeInTheDocument();
    expect(screen.getByText('Mình cũng gặp')).toBeInTheDocument();
  });

  it('should report no count when the comments cannot be loaded', async () => {
    // Arrange: a failure reported as zero would blank the number on the card.
    vi.spyOn(communityApi, 'fetchReplies').mockRejectedValue(new Error('500'));
    const onReplyCountChange = vi.fn();

    // Act
    renderThread({ onReplyCountChange });

    // Assert
    expect(await screen.findByText(/Không tải được bình luận/)).toBeInTheDocument();
    expect(onReplyCountChange).not.toHaveBeenCalled();
  });

  it('should put the caret in the comment box when asked to', async () => {
    serve(reply);

    renderThread({ autoFocus: true });

    expect(screen.getByPlaceholderText('Viết bình luận…')).toHaveFocus();
    await screen.findByText('Thử EXPLAIN ANALYZE xem');
  });
});

describe('accepting an answer', () => {
  it('should offer the control to the asker', async () => {
    signedInAs('u1');
    serve(reply);

    renderThread();

    expect(await screen.findByText(/Chấp nhận/)).toBeInTheDocument();
  });

  it('should not offer it to anyone but the asker', async () => {
    // Arrange: only the person who asked knows whether it is settled.
    serve(reply);

    // Act
    renderThread();
    await screen.findByText('Thử EXPLAIN ANALYZE xem');

    // Assert
    expect(screen.queryByText(/Chấp nhận/)).not.toBeInTheDocument();
  });

  it('should not offer it on a post that is not a question', async () => {
    // Arrange: a discussion or an announcement asks nobody for a solution,
    // so there is nothing to settle, even for its author.
    signedInAs('u1');
    serve(reply);

    // Act
    renderThread({ isQuestion: false });
    await screen.findByText('Thử EXPLAIN ANALYZE xem');

    // Assert
    expect(screen.queryByText(/Chấp nhận/)).not.toBeInTheDocument();
  });

  it('should take the answer back when the accepted reply is chosen again', async () => {
    // Arrange: accepting used to be one-way, so a misclick was permanent.
    signedInAs('u1');
    serve(reply);
    const clear = vi.spyOn(feedApi, 'clearAcceptedReply').mockResolvedValue();
    const onAcceptedReplyChange = vi.fn();
    renderThread({ acceptedReplyId: reply.id, onAcceptedReplyChange });

    // Act
    fireEvent.click(await screen.findByText(/Bỏ chấp nhận/));

    // Assert
    await waitFor(() => expect(onAcceptedReplyChange).toHaveBeenCalledWith(null));
    expect(clear).toHaveBeenCalledWith('w1', 'p1');
  });
});

describe('PostComments layout', () => {
  /** A top-level reply with its own id and words. */
  const root = (id: string, body: string): ReplyResponse => ({ ...reply, id, body });

  it('should put the comments before the box for writing one', async () => {
    serve(reply);

    renderThread();
    const comment = await screen.findByText('Thử EXPLAIN ANALYZE xem');
    const box = screen.getByPlaceholderText('Viết bình luận…');

    expect(comment.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('should show the accepted answer first even when it came last', async () => {
    serve(root('a', 'Câu trả lời sớm'), root('b', 'Lời giải đúng'));

    renderThread({ acceptedReplyId: 'b' });
    const accepted = await screen.findByText('Lời giải đúng');
    const earlier = screen.getByText('Câu trả lời sớm');

    expect(accepted.compareDocumentPosition(earlier) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('Câu trả lời hay nhất')).toBeInTheDocument();
  });

  it('should show the assistant failing as a status line, not as its comment', async () => {
    // Arrange
    vi.spyOn(communityApi, 'fetchReplies').mockResolvedValue([
      reply,
      {
        ...reply,
        id: 'ai1',
        parentReplyId: reply.id,
        authorName: 'Trợ lý AI',
        isAiAnswer: true,
        body: 'Trợ lý chưa trả lời được: dịch vụ AI đang quá tải. Nhắc lại @AI sau ít phút để thử lại.',
      },
    ]);

    // Act
    renderThread();

    // Assert: a status that says why, with no author line and nothing to
    // like or reply to.
    await screen.findByText(reply.body);
    expect(screen.getByRole('status')).toHaveTextContent('dịch vụ AI đang quá tải');
    expect(screen.queryByText('Trợ lý AI')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Trả lời' })).toHaveLength(1);
  });

  it('should mark a real assistant answer as coming from the assistant', async () => {
    // Arrange
    vi.spyOn(communityApi, 'fetchReplies').mockResolvedValue([
      { ...reply, id: 'ai2', authorName: 'Trợ lý AI', isAiAnswer: true, body: 'Index tốn thêm bộ nhớ.' },
    ]);

    // Act
    renderThread();

    // Assert
    expect(await screen.findByText('Index tốn thêm bộ nhớ.')).toBeInTheDocument();
    expect(screen.getByText('AI')).toBeInTheDocument();
  });

  it('should draw an author in the colour they chose', async () => {
    // Arrange: the API now says which colour each author picked.
    vi.spyOn(communityApi, 'fetchReplies').mockResolvedValue([
      { ...reply, authorHasAvatar: false, authorAvatarColor: 'teal' },
    ]);

    // Act
    renderThread();
    await screen.findByText('Thử EXPLAIN ANALYZE xem');

    // Assert: the teal preset (#cceef2) rather than a colour derived from "An".
    const face = document.querySelector('.reply-node .entity-avatar') as HTMLElement;
    expect(face.style.background || face.style.backgroundColor).toMatch(/rgb\(204, 238, 242\)|#cceef2/i);
  });
});

describe('deleting a comment', () => {
  const mine: ReplyResponse = { ...reply, id: 'mine', body: 'Bình luận của mình', canDelete: true };
  const answer: ReplyResponse = { ...reply, id: 'answer', parentReplyId: 'mine', body: 'Trả lời bên dưới' };
  const theirs: ReplyResponse = { ...reply, id: 'theirs', body: 'Bình luận của người khác', canDelete: false };

  /** The action line of the comment holding this text. */
  function actionsOf(text: string): HTMLElement {
    return screen.getByText(text).closest('.reply-node') as HTMLElement;
  }

  it('should offer delete only on comments the server says the reader may delete', async () => {
    serve(mine, theirs);

    renderThread();
    await screen.findByText('Bình luận của người khác');

    expect(within(actionsOf('Bình luận của mình')).getByRole('button', { name: 'Xoá' })).toBeInTheDocument();
    expect(within(actionsOf('Bình luận của người khác')).queryByRole('button', { name: 'Xoá' })).not.toBeInTheDocument();
  });

  it('should ask first, and do nothing when the reader changes their mind', async () => {
    // Arrange
    serve(mine);
    const remove = vi.spyOn(communityApi, 'deleteReply').mockResolvedValue();
    renderThread();
    const node = await screen.findByText('Bình luận của mình').then(() => actionsOf('Bình luận của mình'));

    // Act
    fireEvent.click(within(node).getByRole('button', { name: 'Xoá' }));
    fireEvent.click(within(node).getByRole('button', { name: 'Huỷ' }));

    // Assert
    expect(remove).not.toHaveBeenCalled();
    expect(screen.getByText('Bình luận của mình')).toBeInTheDocument();
  });

  it('should remove the comment with the replies under it once confirmed', async () => {
    // Arrange
    serve(mine, answer, theirs);
    const remove = vi.spyOn(communityApi, 'deleteReply').mockResolvedValue();
    const onReplyCountChange = vi.fn();
    renderThread({ onReplyCountChange });
    const node = await screen.findByText('Bình luận của mình').then(() => actionsOf('Bình luận của mình'));

    // Act
    fireEvent.click(within(node).getByRole('button', { name: 'Xoá' }));
    expect(within(node).getByText('Xoá bình luận và 1 trả lời?')).toBeInTheDocument();
    fireEvent.click(within(within(node).getByRole('group')).getByRole('button', { name: 'Xoá' }));

    // Assert
    await waitFor(() => expect(screen.queryByText('Bình luận của mình')).not.toBeInTheDocument());
    expect(screen.queryByText('Trả lời bên dưới')).not.toBeInTheDocument();
    expect(screen.getByText('Bình luận của người khác')).toBeInTheDocument();
    expect(remove).toHaveBeenCalledWith('w1', 'p1', 'mine');
    await waitFor(() => expect(onReplyCountChange).toHaveBeenLastCalledWith(1));
  });

  it('should reopen the question when its accepted answer goes with the comment', async () => {
    serve(mine, answer);
    vi.spyOn(communityApi, 'deleteReply').mockResolvedValue();
    const onAcceptedReplyChange = vi.fn();
    renderThread({ acceptedReplyId: 'answer', onAcceptedReplyChange });
    const node = await screen.findByText('Bình luận của mình').then(() => actionsOf('Bình luận của mình'));

    fireEvent.click(within(node).getByRole('button', { name: 'Xoá' }));
    fireEvent.click(within(within(node).getByRole('group')).getByRole('button', { name: 'Xoá' }));

    await waitFor(() => expect(onAcceptedReplyChange).toHaveBeenCalledWith(null));
  });

  it('should keep the comment and say so when the server refuses', async () => {
    // Arrange
    serve(mine);
    vi.spyOn(communityApi, 'deleteReply').mockRejectedValue(new Error('403'));
    renderThread();
    const node = await screen.findByText('Bình luận của mình').then(() => actionsOf('Bình luận của mình'));

    // Act
    fireEvent.click(within(node).getByRole('button', { name: 'Xoá' }));
    fireEvent.click(within(within(node).getByRole('group')).getByRole('button', { name: 'Xoá' }));

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent('Không xoá được bình luận');
    expect(screen.getByText('Bình luận của mình')).toBeInTheDocument();
  });
});

describe('editing a comment', () => {
  const mine: ReplyResponse = { ...reply, id: 'mine', body: 'Bản cũ', canEdit: true, canDelete: true };
  const theirs: ReplyResponse = { ...reply, id: 'theirs', body: 'Của người khác', canEdit: false };

  function nodeOf(text: string): HTMLElement {
    return screen.getByText(text).closest('.reply-node') as HTMLElement;
  }

  async function openEditor(): Promise<HTMLTextAreaElement> {
    await screen.findByText('Bản cũ');
    fireEvent.click(within(nodeOf('Bản cũ')).getByRole('button', { name: 'Sửa' }));
    const form = screen.getByRole('form', { name: 'Sửa bình luận' });
    return within(form).getByRole('textbox') as HTMLTextAreaElement;
  }

  it('should offer edit only on comments the reader wrote', async () => {
    serve(mine, theirs);

    renderThread();
    await screen.findByText('Của người khác');

    expect(within(nodeOf('Bản cũ')).getByRole('button', { name: 'Sửa' })).toBeInTheDocument();
    expect(within(nodeOf('Của người khác')).queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
  });

  it('should open holding the current text, and not save it unchanged', async () => {
    serve(mine);
    renderThread();

    const field = await openEditor();

    expect(field).toHaveValue('Bản cũ');
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();
  });

  it('should save the new text and show it marked as edited', async () => {
    // Arrange
    serve(mine);
    const save = vi.spyOn(communityApi, 'editReply').mockResolvedValue({
      ...mine, body: 'Bản mới', editedAt: '2026-12-15T09:00:00Z',
    });
    renderThread();
    const field = await openEditor();

    // Act
    fireEvent.change(field, { target: { value: 'Bản mới' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    // Assert: the editor closes first, so the text found is the comment's own.
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Sửa bình luận' })).not.toBeInTheDocument());
    expect(screen.getByText('Bản mới')).toBeInTheDocument();
    expect(screen.getByText('đã chỉnh sửa')).toBeInTheDocument();
    expect(save).toHaveBeenCalledWith('w1', 'p1', 'mine', 'Bản mới');
  });

  it('should put the comment back as it was on Escape', async () => {
    serve(mine);
    const save = vi.spyOn(communityApi, 'editReply');
    renderThread();
    const field = await openEditor();

    fireEvent.change(field, { target: { value: 'Bỏ dở' } });
    fireEvent.keyDown(field, { key: 'Escape' });

    expect(screen.getByText('Bản cũ')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Sửa bình luận' })).not.toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });

  it('should keep what was typed and say so when saving fails', async () => {
    // Arrange
    serve(mine);
    vi.spyOn(communityApi, 'editReply').mockRejectedValue(new Error('500'));
    renderThread();
    const field = await openEditor();

    // Act
    fireEvent.change(field, { target: { value: 'Đừng mất chữ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    // Assert
    expect(await screen.findByRole('alert')).toHaveTextContent('Không sửa được bình luận');
    expect(within(screen.getByRole('form', { name: 'Sửa bình luận' })).getByRole('textbox')).toHaveValue('Đừng mất chữ');
  });
});
