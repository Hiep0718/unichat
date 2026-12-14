import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '../../lib/api-error';
import * as communityApi from './community-api';
import { applyPostChange, usePostChanges } from './post-changes';
import { rememberPost } from './post-preload';
import { usePost } from './use-post';

import type { DiscussionResponse } from './community-api';

vi.mock('./community-api', () => ({ getDiscussion: vi.fn(), fetchReplies: vi.fn() }));

const api = vi.mocked(communityApi);
const post = (id: string) => ({ id, title: id, replyCount: 1 }) as DiscussionResponse;

describe('usePost', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.getDiscussion.mockImplementation(async (_workspace, id) => post(id));
    api.fetchReplies.mockResolvedValue([]);
    rememberPost(post('another'));
  });

  it('loads the post', async () => {
    const { result } = renderHook(() => usePost('ws-1', 'post-1'));

    expect(result.current.post).toBeNull();
    await waitFor(() => expect(result.current.post?.id).toBe('post-1'));
    expect(result.current.error).toBeNull();
  });

  it('says so when the post cannot be loaded', async () => {
    api.getDiscussion.mockRejectedValue(new Error('offline'));

    const { result } = renderHook(() => usePost('ws-1', 'post-1'));

    await waitFor(() => expect(result.current.error).toMatch(/Không thể tải bài viết/));
  });

  it('says so instead of waiting forever when the link names no Workspace', () => {
    const { result } = renderHook(() => usePost(null, 'post-1'));

    expect(result.current.error).toMatch(/Không thể tải bài viết/);
    expect(api.getDiscussion).not.toHaveBeenCalled();
  });

  it('asks for the comments without waiting for the post', () => {
    api.getDiscussion.mockReturnValue(new Promise(() => undefined));

    renderHook(() => usePost('ws-1', 'post-9'));

    expect(api.fetchReplies).toHaveBeenCalledExactlyOnceWith('ws-1', 'post-9');
  });

  it('shows the post of the pressed card at once, then what the server has', async () => {
    rememberPost(post('post-1'));
    api.getDiscussion.mockResolvedValue({ ...post('post-1'), title: 'Đã sửa', viewCount: 9 });

    const { result } = renderHook(() => usePost('ws-1', 'post-1'));

    expect(result.current.post?.title).toBe('post-1');
    await waitFor(() => expect(result.current.post).toMatchObject({ title: 'Đã sửa', viewCount: 9 }));
  });

  it('keeps what the reader did before the server answered', async () => {
    rememberPost(post('post-1'));
    api.getDiscussion.mockResolvedValue({ ...post('post-1'), isBookmarked: false, viewCount: 9 });
    const { result } = renderHook(() => usePost('ws-1', 'post-1'));

    act(() => result.current.change({ isBookmarked: true }));
    await waitFor(() => expect(result.current.post?.viewCount).toBe(9));

    expect(result.current.post?.isBookmarked).toBe(true);
  });

  it('takes the post away when the server refuses it, but not when it is out of reach', async () => {
    rememberPost(post('post-1'));
    api.getDiscussion.mockRejectedValueOnce(new Error('offline'));
    const offline = renderHook(() => usePost('ws-1', 'post-1')).result;
    await waitFor(() => expect(offline.current.error).toMatch(/Chưa cập nhật được bài viết/));
    expect(offline.current.post).not.toBeNull();

    api.getDiscussion.mockRejectedValueOnce(new ApiError(403, 'forbidden'));
    const refused = renderHook(() => usePost('ws-1', 'post-1')).result;
    await waitFor(() => expect(refused.current.error).toMatch(/Không thể tải bài viết/));
    expect(refused.current.post).toBeNull();
  });

  it('tells the list behind what changed', async () => {
    const onChange = vi.fn();
    renderHook(() => usePostChanges(onChange));
    const { result } = renderHook(() => usePost('ws-1', 'post-1'));
    await waitFor(() => expect(result.current.post).not.toBeNull());

    act(() => result.current.change({ replyCount: 2 }));

    expect(result.current.post?.replyCount).toBe(2);
    expect(onChange).toHaveBeenCalledExactlyOnceWith({ postId: 'post-1', patch: { replyCount: 2 } });
  });
});

describe('applyPostChange', () => {
  const list = [post('a'), post('b')];

  it('changes only the post it names', () => {
    expect(applyPostChange(list, { postId: 'b', patch: { title: 'mới' } }).map((item) => item.title)).toEqual(['a', 'mới']);
  });

  it('takes out a post that was deleted', () => {
    expect(applyPostChange(list, { postId: 'a', patch: null }).map((item) => item.id)).toEqual(['b']);
  });
});
