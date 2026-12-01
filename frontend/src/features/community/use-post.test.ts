import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as communityApi from './community-api';
import { usePost } from './use-post';

import type { DiscussionResponse, ReplyResponse } from './community-api';

vi.mock('./community-api', () => ({ getDiscussion: vi.fn(), fetchReplies: vi.fn() }));

const api = vi.mocked(communityApi);
const post = (id: string) => ({ id, title: id }) as DiscussionResponse;
const reply = (id: string) => ({ id }) as ReplyResponse;

function open(postId = 'post-1') {
  return renderHook(({ id, visit }) => usePost('ws-1', id, visit), {
    initialProps: { id: postId, visit: 'first' },
  });
}

describe('usePost', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.getDiscussion.mockImplementation(async (_workspace, id) => post(id));
    api.fetchReplies.mockResolvedValue([reply('r1')]);
  });

  it('loads the post and its comments', async () => {
    const { result } = open();

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.discussion?.id).toBe('post-1');
    expect(result.current.replies).toHaveLength(1);
  });

  it('brings in new comments on another visit without going back to loading', async () => {
    const { result, rerender } = open();
    await waitFor(() => expect(result.current.loading).toBe(false));
    api.fetchReplies.mockResolvedValue([reply('r1'), reply('r2')]);

    rerender({ id: 'post-1', visit: 'second' });

    expect(result.current.loading).toBe(false);
    await waitFor(() => expect(result.current.replies).toHaveLength(2));
  });

  it('keeps what is on screen when a refresh fails, and says so', async () => {
    const { result, rerender } = open();
    await waitFor(() => expect(result.current.loading).toBe(false));
    api.fetchReplies.mockRejectedValue(new Error('offline'));

    rerender({ id: 'post-1', visit: 'second' });

    await waitFor(() => expect(result.current.refreshFailed).toBe(true));
    expect(result.current.error).toBeNull();
    expect(result.current.replies).toHaveLength(1);
  });

  it('reports a first load that fails', async () => {
    api.getDiscussion.mockRejectedValue(new Error('offline'));

    const { result } = open();

    await waitFor(() => expect(result.current.error).toBe('Không thể tải bài viết. Vui lòng thử lại.'));
    expect(result.current.refreshFailed).toBe(false);
  });

  it('ignores an answer for a post the reader has already left', async () => {
    let answerFirst: (value: DiscussionResponse) => void = () => undefined;
    api.getDiscussion.mockImplementationOnce(() => new Promise((resolve) => { answerFirst = resolve; }));
    const { result, rerender } = open('post-1');

    rerender({ id: 'post-2', visit: 'second' });
    await waitFor(() => expect(result.current.discussion?.id).toBe('post-2'));
    answerFirst(post('post-1'));
    await Promise.resolve();

    expect(result.current.discussion?.id).toBe('post-2');
  });
});
