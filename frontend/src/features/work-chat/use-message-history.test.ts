import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { mergeNewestFirst, useMessageHistory } from './use-message-history';
import * as api from './work-chat-api';

import type { DirectMessage } from './work-chat-api';

// Vitest `globals` is disabled project-wide, so RTL auto-cleanup is not installed.
afterEach(cleanup);
afterEach(() => vi.restoreAllMocks());

/** A message `minutesAgo` old, in conversation `conversationId`. */
function message(id: string, minutesAgo: number, conversationId = 'c1'): DirectMessage {
  return {
    id,
    conversationId,
    senderId: 'u2',
    senderName: 'Hà',
    body: id,
    createdAt: new Date(Date.UTC(2026, 10, 22, 12, 0) - minutesAgo * 60_000).toISOString(),
    attachments: [],
  } as unknown as DirectMessage;
}

/** A full page of `size` messages, newest first, starting `offset` minutes back. */
function page(offset: number, size = api.MESSAGE_PAGE_SIZE): DirectMessage[] {
  return Array.from({ length: size }, (_, i) => message(`m${offset + i}`, offset + i));
}

let fetchMessages: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  fetchMessages = vi.spyOn(api, 'fetchMessages');
});

describe('mergeNewestFirst', () => {
  it('should keep one copy of a message that two pages both returned', () => {
    // Arrange: offset paging repeats rows that new arrivals pushed down.
    const current = [message('a', 1), message('b', 2)];

    // Act
    const merged = mergeNewestFirst(current, [message('b', 2), message('c', 3)]);

    // Assert
    expect(merged.map((m) => m.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('useMessageHistory', () => {
  it('should offer older messages when the first page came back full', async () => {
    // Arrange
    fetchMessages.mockResolvedValue(page(0));

    // Act
    const { result } = renderHook(() => useMessageHistory('c1', vi.fn()));

    // Assert
    await waitFor(() => expect(result.current.messages).toHaveLength(api.MESSAGE_PAGE_SIZE));
    expect(result.current.hasOlder).toBe(true);
    expect(fetchMessages).toHaveBeenCalledWith('c1', 0);
  });

  it('should not offer older messages when the first page was short', async () => {
    // Arrange
    fetchMessages.mockResolvedValue(page(0, 3));

    // Act
    const { result } = renderHook(() => useMessageHistory('c1', vi.fn()));

    // Assert
    await waitFor(() => expect(result.current.messages).toHaveLength(3));
    expect(result.current.hasOlder).toBe(false);
  });

  it('should add the next page behind what is loaded and stop at the start', async () => {
    // Arrange
    fetchMessages.mockResolvedValueOnce(page(0)).mockResolvedValueOnce(page(20, 5));
    const { result } = renderHook(() => useMessageHistory('c1', vi.fn()));
    await waitFor(() => expect(result.current.messages).toHaveLength(20));

    // Act
    act(() => result.current.loadOlder());

    // Assert
    await waitFor(() => expect(result.current.messages).toHaveLength(25));
    expect(fetchMessages).toHaveBeenLastCalledWith('c1', 1);
    expect(result.current.messages.at(-1)?.id).toBe('m24');
    expect(result.current.hasOlder).toBe(false);
  });

  it('should keep older pages when the newest one is re-read after a reconnect', async () => {
    // Arrange
    fetchMessages.mockResolvedValueOnce(page(0)).mockResolvedValueOnce(page(20, 5));
    const { result } = renderHook(() => useMessageHistory('c1', vi.fn()));
    await waitFor(() => expect(result.current.messages).toHaveLength(20));
    act(() => result.current.loadOlder());
    await waitFor(() => expect(result.current.messages).toHaveLength(25));
    fetchMessages.mockResolvedValueOnce([message('new', -1), ...page(0, 19)]);

    // Act
    act(() => result.current.refreshNewest());

    // Assert
    await waitFor(() => expect(result.current.messages).toHaveLength(26));
    expect(result.current.messages[0]?.id).toBe('new');
  });

  it('should ignore a pushed message that belongs to another conversation', async () => {
    // Arrange
    fetchMessages.mockResolvedValue(page(0, 2));
    const { result } = renderHook(() => useMessageHistory('c1', vi.fn()));
    await waitFor(() => expect(result.current.messages).toHaveLength(2));

    // Act
    act(() => result.current.addNewest(message('elsewhere', -1, 'c2')));
    act(() => result.current.addNewest(message('here', -1, 'c1')));

    // Assert
    expect(result.current.messages.map((m) => m.id)).toEqual(['here', 'm0', 'm1']);
  });

  it('should drop a page that arrives after the reader switched conversations', async () => {
    // Arrange: the first conversation answers late.
    let answerFirst: (value: DirectMessage[]) => void = () => {};
    fetchMessages
      .mockImplementationOnce(() => new Promise((resolve) => { answerFirst = resolve; }))
      .mockResolvedValueOnce([message('second', 1, 'c2')]);
    const { result, rerender } = renderHook(
      ({ id }: { id: string }) => useMessageHistory(id, vi.fn()),
      { initialProps: { id: 'c1' } },
    );

    // Act
    rerender({ id: 'c2' });
    await waitFor(() => expect(result.current.messages).toHaveLength(1));
    await act(async () => answerFirst(page(0)));

    // Assert
    expect(result.current.messages.map((m) => m.id)).toEqual(['second']);
  });

  it('should load once even when given a new error callback on every render', async () => {
    // Arrange: an inline callback used to restart the load on each render.
    fetchMessages.mockResolvedValue(page(0, 2));

    // Act
    const { result, rerender } = renderHook(() => useMessageHistory('c1', () => {}));
    await waitFor(() => expect(result.current.messages).toHaveLength(2));
    rerender();
    rerender();

    // Assert
    expect(fetchMessages).toHaveBeenCalledTimes(1);
  });

  it('should report a page that could not be loaded', async () => {
    // Arrange
    fetchMessages.mockRejectedValue(new Error('offline'));
    const onError = vi.fn();

    // Act
    renderHook(() => useMessageHistory('c1', onError));

    // Assert
    await waitFor(() => expect(onError).toHaveBeenCalledWith('Không tải được tin nhắn.'));
  });
});
