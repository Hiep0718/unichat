import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { invalidateSession } from '../../lib/session-store';
import * as communityApi from './community-api';
import { cancelPreload, preloadReplies, preloadRepliesSoon, recallPost, rememberPost, takeReplies } from './post-preload';

import type { ReplyResponse } from './community-api';
import type { KnownPost } from './post-preload';

vi.mock('./community-api', () => ({ fetchReplies: vi.fn() }));

const fetchReplies = vi.mocked(communityApi.fetchReplies);
const reply = (id: string) => ({ id }) as ReplyResponse;

beforeEach(() => {
  vi.useFakeTimers();
  fetchReplies.mockReset().mockResolvedValue([reply('r1')]);
});

afterEach(async () => {
  // Hands over what a test left behind.
  await takeReplies('ws', 'none');
  vi.useRealTimers();
});

describe('comments asked for ahead', () => {
  it('answers the opened post from the request already made', async () => {
    preloadReplies('ws', 'p1');

    await expect(takeReplies('ws', 'p1')).resolves.toEqual([reply('r1')]);
    expect(fetchReplies).toHaveBeenCalledExactlyOnceWith('ws', 'p1');
  });

  it('asks once for a component that mounts twice, as in StrictMode', async () => {
    await Promise.all([takeReplies('ws', 'p1'), takeReplies('ws', 'p1')]);

    expect(fetchReplies).toHaveBeenCalledOnce();
  });

  it('asks again the next time, as a comment may have been added', async () => {
    preloadReplies('ws', 'p1');
    await takeReplies('ws', 'p1');

    await takeReplies('ws', 'p1');

    expect(fetchReplies).toHaveBeenCalledTimes(2);
  });

  it('never shows the comments of another post, or old ones', async () => {
    preloadReplies('ws', 'p1');
    await takeReplies('ws', 'p2');
    expect(fetchReplies).toHaveBeenLastCalledWith('ws', 'p2');

    preloadReplies('ws', 'p1');
    vi.advanceTimersByTime(15_000);
    await takeReplies('ws', 'p1');
    expect(fetchReplies).toHaveBeenCalledTimes(4);
  });

  it('asks again when the early request failed', async () => {
    fetchReplies.mockRejectedValueOnce(new Error('offline'));
    preloadReplies('ws', 'p1');
    await vi.advanceTimersByTimeAsync(0);

    await expect(takeReplies('ws', 'p1')).resolves.toEqual([reply('r1')]);
  });

  it('asks for nothing when the pointer only passes over the button', () => {
    preloadRepliesSoon('ws', 'p1');
    vi.advanceTimersByTime(50);
    cancelPreload();
    vi.advanceTimersByTime(500);
    expect(fetchReplies).not.toHaveBeenCalled();

    preloadRepliesSoon('ws', 'p1');
    vi.advanceTimersByTime(100);
    expect(fetchReplies).toHaveBeenCalledOnce();
  });
});

describe('the post as its card had it', () => {
  const post = { id: 'p1', title: 'Lịch ôn tập' } as KnownPost;

  it('is given back for that post only', () => {
    rememberPost(post);

    expect(recallPost('p1')).toBe(post);
    expect(recallPost('p2')).toBeNull();
  });

  it('is not shown to whoever signs in next', () => {
    rememberPost(post);

    invalidateSession();

    expect(recallPost('p1')).toBeNull();
  });
});
