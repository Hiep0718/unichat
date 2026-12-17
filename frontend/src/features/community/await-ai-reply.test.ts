import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AI_ANSWER_DEADLINE_MS, awaitAiReply, findUnansweredAiMention, mentionsAi } from './await-ai-reply';
import * as communityApi from './community-api';

import type { ReplyResponse } from './community-api';

vi.mock('./community-api', () => ({
  fetchReplies: vi.fn(),
}));

/** A reply with only the fields the wait looks at filled in meaningfully. */
function reply(overrides: Partial<ReplyResponse>): ReplyResponse {
  return {
    id: 'reply-1',
    parentReplyId: null,
    isAiAnswer: false,
    ...overrides,
  } as ReplyResponse;
}

describe('mentionsAi', () => {
  it.each(['@AI giải thích giúp', 'hỏi @ai nhé', '(@Ai) là gì?', 'cảm ơn @AI.'])(
    'calls the assistant for a standalone handle: %s',
    (body) => {
      expect(mentionsAi(body)).toBe(true);
    },
  );

  it.each(['gửi x@ai.edu.vn', '@aiden xem giúp', '@ai_team', '@ai.edu.vn', 'không nhắc ai'])(
    'ignores text that only contains the handle: %s',
    (body) => {
      expect(mentionsAi(body)).toBe(false);
    },
  );
});

describe('awaitAiReply', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns the assistant answer to the asking comment once it appears', async () => {
    // Arrange
    const answer = reply({ id: 'ai-1', isAiAnswer: true, parentReplyId: 'trigger' });
    vi.mocked(communityApi.fetchReplies)
      .mockResolvedValueOnce([reply({ id: 'trigger' })])
      .mockResolvedValueOnce([reply({ id: 'trigger' }), answer]);

    // Act
    const waiting = awaitAiReply('ws', 'post', 'trigger');
    await vi.advanceTimersByTimeAsync(4000);

    // Assert
    await expect(waiting).resolves.toEqual(answer);
  });

  it('keeps waiting past one minute because the server allows four', async () => {
    // Arrange: the answer only lands after ninety seconds.
    const answer = reply({ id: 'ai-1', isAiAnswer: true, parentReplyId: 'trigger' });
    const started = Date.now();
    vi.mocked(communityApi.fetchReplies).mockImplementation(async () =>
      Date.now() - started >= 90_000 ? [answer] : [],
    );

    // Act
    const waiting = awaitAiReply('ws', 'post', 'trigger');
    await vi.advanceTimersByTimeAsync(95_000);

    // Assert
    await expect(waiting).resolves.toEqual(answer);
  });

  it('gives up with null after the server deadline has passed', async () => {
    // Arrange
    vi.mocked(communityApi.fetchReplies).mockResolvedValue([]);

    // Act
    const waiting = awaitAiReply('ws', 'post', 'trigger');
    await vi.advanceTimersByTimeAsync(241_000);

    // Assert
    await expect(waiting).resolves.toBeNull();
  });

  it('stops without fetching once the reader has left', async () => {
    // Act
    const waiting = awaitAiReply('ws', 'post', 'trigger', () => true);
    await vi.advanceTimersByTimeAsync(2000);

    // Assert
    await expect(waiting).resolves.toBeNull();
    expect(communityApi.fetchReplies).not.toHaveBeenCalled();
  });
});

describe('findUnansweredAiMention', () => {
  const now = Date.parse('2026-11-23T09:00:00Z');
  const ago = (seconds: number) => new Date(now - seconds * 1000).toISOString();

  it('should find a question to the assistant that has no answer yet', () => {
    // Arrange
    const asked = reply({ id: 'q', body: '@AI tóm tắt giúp', createdAt: ago(20) });

    // Act and Assert
    expect(findUnansweredAiMention([asked], now)?.id).toBe('q');
  });

  it('should treat a question as settled once any assistant reply hangs off it', () => {
    // Arrange: the note explaining a failure counts too.
    const asked = reply({ id: 'q', body: '@AI tóm tắt giúp', createdAt: ago(20) });
    const note = reply({ id: 'n', parentReplyId: 'q', isAiAnswer: true, body: 'Trợ lý chưa trả lời được', createdAt: ago(5) });

    // Act and Assert
    expect(findUnansweredAiMention([asked, note], now)).toBeNull();
  });

  it('should give up on a question past the server deadline', () => {
    // Arrange
    const asked = reply({ id: 'q', body: '@AI tóm tắt', createdAt: ago(AI_ANSWER_DEADLINE_MS / 1000 + 1) });

    // Act and Assert
    expect(findUnansweredAiMention([asked], now)).toBeNull();
  });

  it('should ignore comments that do not call the assistant', () => {
    // Arrange
    const plain = reply({ id: 'p', body: 'gửi x@ai.edu.vn', createdAt: ago(5) });

    // Act and Assert
    expect(findUnansweredAiMention([plain], now)).toBeNull();
  });

  it('should pick the newest of several waiting questions', () => {
    // Arrange
    const older = reply({ id: 'old', body: '@AI một', createdAt: ago(60) });
    const newer = reply({ id: 'new', body: '@AI hai', createdAt: ago(10) });

    // Act and Assert
    expect(findUnansweredAiMention([newer, older], now)?.id).toBe('new');
  });
});
