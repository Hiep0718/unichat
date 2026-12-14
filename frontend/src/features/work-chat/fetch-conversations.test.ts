import { beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchJson } from '../../lib/api-client';
import { CONVERSATION_PAGE_SIZE, fetchConversations } from './work-chat-api';

vi.mock('../../lib/api-client', () => ({ fetchJson: vi.fn(), fetchBlob: vi.fn() }));

const request = vi.mocked(fetchJson);

/** Rows numbered from `start`, as bare as this function reads them. */
function rows(start: number, count: number): { id: string }[] {
  return Array.from({ length: count }, (_, index) => ({ id: `c${start + index}` }));
}

describe('fetchConversations', () => {
  beforeEach(() => request.mockReset());

  it('should stop after one request when everything fits on a page', async () => {
    request.mockResolvedValueOnce(rows(0, 3));

    const conversations = await fetchConversations();

    expect(conversations).toHaveLength(3);
    expect(request).toHaveBeenCalledExactlyOnceWith('/work-chat/conversations?page=0&size=100');
  });

  it('should read on to the oldest conversation, keeping each one once', async () => {
    request
      .mockResolvedValueOnce(rows(0, CONVERSATION_PAGE_SIZE))
      .mockResolvedValueOnce(rows(CONVERSATION_PAGE_SIZE - 1, 5));

    const conversations = await fetchConversations();

    expect(conversations).toHaveLength(CONVERSATION_PAGE_SIZE + 4);
    expect(request).toHaveBeenLastCalledWith('/work-chat/conversations?page=1&size=100');
  });
});
