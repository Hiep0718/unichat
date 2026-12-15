import { describe, expect, it } from 'vitest';

import { branchIds, countBelow, groupByParent, isAssistantFallback, orderRoots } from './comment-thread';

import type { ReplyResponse } from './community-api';

/** A reply with only the fields these rules look at filled in. */
function reply(id: string, parentReplyId: string | null = null, extra: Partial<ReplyResponse> = {}): ReplyResponse {
  return {
    id,
    discussionId: 'p1',
    parentReplyId,
    authorId: 'u1',
    authorName: 'An',
    authorAvatar: null,
    body: 'nội dung',
    isAiAnswer: false,
    voteScore: 0,
    reactions: { counts: {}, total: 0, myReaction: null },
    citations: [],
    createdAt: '2026-11-15T00:00:00Z',
    ...extra,
  };
}

describe('orderRoots', () => {
  it('should lift the accepted top-level reply to the front and keep the rest in order', () => {
    const roots = [reply('a'), reply('b'), reply('c')];

    expect(orderRoots(roots, 'c').map((r) => r.id)).toEqual(['c', 'a', 'b']);
  });

  it('should leave the order alone when nothing at the top level is accepted', () => {
    const roots = [reply('a'), reply('b')];

    expect(orderRoots(roots, 'nested-one')).toBe(roots);
    expect(orderRoots(roots, null)).toBe(roots);
  });
});

describe('isAssistantFallback', () => {
  it('should recognise the sentence the server posts when the assistant fails', () => {
    const failed = reply('x', null, {
      isAiAnswer: true,
      body: 'Trợ lý chưa trả lời được lúc này. Bạn thử nhắc lại sau ít phút nhé.',
    });

    expect(isAssistantFallback(failed)).toBe(true);
  });

  it('should not mistake a real answer, or a person quoting the sentence, for it', () => {
    expect(isAssistantFallback(reply('y', null, { isAiAnswer: true, body: 'Index tốn bộ nhớ.' }))).toBe(false);
    expect(isAssistantFallback(reply('z', null, { body: 'Trợ lý chưa trả lời được lúc này.' }))).toBe(false);
  });
});

describe('groupByParent', () => {
  it('gathers replies under the one they answer, in the order given', () => {
    const groups = groupByParent([reply('a'), { ...reply('a1'), parentReplyId: 'a' }, reply('b'), { ...reply('a2'), parentReplyId: 'a' }]);

    expect(groups.get(null)?.map((item) => item.id)).toEqual(['a', 'b']);
    expect(groups.get('a')?.map((item) => item.id)).toEqual(['a1', 'a2']);
  });
});

describe('branchIds', () => {
  const thread = [reply('a'), reply('a1', 'a'), reply('a1x', 'a1'), reply('b'), reply('b1', 'b')];

  it('should take a comment with its replies at every depth, and nothing beside it', () => {
    expect([...branchIds(thread, 'a')].sort()).toEqual(['a', 'a1', 'a1x']);
  });

  it('should take only the reply itself when nothing answers it', () => {
    expect([...branchIds(thread, 'a1x')]).toEqual(['a1x']);
  });
});

describe('countBelow', () => {
  it('should count replies at every depth beneath a comment', () => {
    const groups = groupByParent([reply('a'), reply('a1', 'a'), reply('a1x', 'a1'), reply('a2', 'a')]);

    expect(countBelow(groups, 'a')).toBe(3);
    expect(countBelow(groups, 'a1x')).toBe(0);
  });
});
