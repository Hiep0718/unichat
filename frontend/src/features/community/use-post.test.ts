import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as communityApi from './community-api';
import { applyPostChange, usePostChanges } from './post-changes';
import { usePost } from './use-post';

import type { DiscussionResponse } from './community-api';

vi.mock('./community-api', () => ({ getDiscussion: vi.fn() }));

const api = vi.mocked(communityApi);
const post = (id: string) => ({ id, title: id, replyCount: 1 }) as DiscussionResponse;

describe('usePost', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.getDiscussion.mockImplementation(async (_workspace, id) => post(id));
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
