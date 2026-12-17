import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { feedApi } from '../../../src/features/feed/feed-api';
import { usePostComposer } from '../../../src/features/feed/use-post-composer';
import { workspaceApi } from '../../../src/features/workspaces/workspace-api';

jest.mock('../../../src/features/feed/feed-api', () => ({ feedApi: { createPost: jest.fn() } }));
jest.mock('../../../src/features/feed/post-attachment-api', () => ({ uploadPostAttachment: jest.fn() }));
jest.mock('../../../src/features/workspaces/workspace-api', () => ({ workspaceApi: { getWorkspaces: jest.fn() } }));
jest.mock('../../../src/features/auth/auth-context', () => ({ useAuth: () => ({ isAuthenticated: true }) }));

const WS = '123e4567-e89b-12d3-a456-426614174000';

async function renderComposer() {
  jest.mocked(workspaceApi.getWorkspaces).mockResolvedValue({ content: [{ id: WS, userRole: 'VIEWER' }] } as never);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const view = await renderHook(() => usePostComposer(WS), { wrapper });
  await waitFor(() => expect(view.result.current.group).toBeDefined());
  return view.result;
}

describe('usePostComposer', () => {
  beforeEach(() => jest.clearAllMocks());

  it('posts once when submitted twice before the button had time to redraw', async () => {
    jest.mocked(feedApi.createPost).mockResolvedValue({ id: 'p1', workspaceId: WS });
    const composer = await renderComposer();
    await act(async () => {
      composer.current.setTitle('a');
      composer.current.setBody('b');
    });

    let results: unknown[] = [];
    await act(async () => {
      const { submit } = composer.current;
      results = await Promise.all([submit(), submit()]);
    });

    expect(feedApi.createPost).toHaveBeenCalledTimes(1);
    expect(results).toEqual([{ id: 'p1', workspaceId: WS }, null]);
  });

  it('sends nothing for an unfinished draft', async () => {
    const composer = await renderComposer();

    await act(async () => {
      await composer.current.submit();
    });

    expect(feedApi.createPost).not.toHaveBeenCalled();
  });
});
