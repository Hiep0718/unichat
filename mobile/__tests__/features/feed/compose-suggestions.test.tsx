import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { ComposeSuggestions } from '../../../src/features/feed/components/compose-suggestions';
import { composeApi } from '../../../src/features/feed/compose-api';
import { fetchJson } from '../../../src/lib/api-client';

jest.mock('../../../src/lib/api-client', () => ({ fetchJson: jest.fn() }));

const A = '123e4567-e89b-12d3-a456-426614174000';
const B = '223e4567-e89b-12d3-a456-426614174000';
const post = (id: string, resolved = false) => ({ id, title: `Bài ${id}`, replyCount: 2, resolved });

const request = jest.mocked(fetchJson);

async function renderFor(workspaceId: string | undefined, draft: string, onOpenPost = jest.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const tree = (ws: string | undefined, text: string) => (
    <QueryClientProvider client={client}><ComposeSuggestions workspaceId={ws} draft={text} onOpenPost={onOpenPost} /></QueryClientProvider>
  );
  const screen = await render(tree(workspaceId, draft));
  return { ...screen, update: (ws: string | undefined, text: string) => screen.rerender(tree(ws, text)) };
}

describe('composeApi', () => {
  it('encodes what was typed and refuses a malformed id', async () => {
    request.mockResolvedValue([]);

    await composeApi.fetchSuggestions(A, 'a&b=c');
    await composeApi.fetchMentionable(A);

    expect(request).toHaveBeenNthCalledWith(1, `/workspaces/${A}/discussions/suggestions?q=a%26b%3Dc`);
    expect(request).toHaveBeenNthCalledWith(2, `/workspaces/${A}/discussions/mentionable-members`);
    await expect(composeApi.fetchSuggestions('../x', 'a')).rejects.toThrow('không hợp lệ');
  });
});

describe('ComposeSuggestions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    request.mockResolvedValue({ similarPosts: [post('1'), post('2', true)], documentCount: 3 });
  });

  it('says how much the assistant has to read and lists matching posts', async () => {
    const onOpenPost = jest.fn();
    const screen = await renderFor(A, 'index', onOpenPost);

    expect(await screen.findByText('Workspace có 3 tài liệu — có thể nhắc @AI trong bình luận để hỏi.')).toBeTruthy();
    expect(screen.getByText('Đã có 2 bài tương tự trong Workspace')).toBeTruthy();
    expect(screen.getByText('2 bình luận')).toBeTruthy();
    expect(screen.getByText('Đã có lời giải')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('similar-1'));
    expect(onOpenPost).toHaveBeenCalledWith('1');
  });

  it('states an empty library, and shows no frame when nothing matches', async () => {
    request.mockResolvedValue({ similarPosts: [], documentCount: 0 });
    const screen = await renderFor(A, '');

    expect(await screen.findByText(/chưa có tài liệu nào được duyệt/)).toBeTruthy();
    expect(screen.queryByText(/bài tương tự/)).toBeNull();
  });

  it('asks nothing before a Workspace is chosen', async () => {
    const screen = await renderFor(undefined, 'index');

    expect(request).not.toHaveBeenCalled();
    expect(screen.toJSON()).toBeNull();
  });

  it('stays out of the way when the lookup fails', async () => {
    request.mockRejectedValue(new Error('down'));
    const screen = await renderFor(A, 'index');

    await act(async () => undefined);
    expect(screen.toJSON()).toBeNull();
  });

  it('waits for a pause in typing instead of asking on every letter', async () => {
    jest.useFakeTimers();
    const screen = await renderFor(A, 'i');
    request.mockClear();
    for (const text of ['in', 'ind', 'inde', 'index']) await screen.update(A, text);
    expect(request).not.toHaveBeenCalled();

    await act(async () => { jest.advanceTimersByTime(300); });

    expect(request.mock.calls.map(([url]) => url)).toEqual([`/workspaces/${A}/discussions/suggestions?q=index`]);
    jest.useRealTimers();
  });

  it('never carries one Workspace’s matches over to another', async () => {
    const screen = await renderFor(A, 'index');
    await screen.findByText(/bài tương tự/);
    request.mockReturnValue(new Promise(() => undefined));

    await screen.update(B, 'index');

    expect(screen.queryByText(/bài tương tự/)).toBeNull();
  });
});
