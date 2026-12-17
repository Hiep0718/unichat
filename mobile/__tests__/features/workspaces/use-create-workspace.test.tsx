import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { useCreateWorkspace } from '../../../src/features/workspaces/use-create-workspace';
import { workspaceApi } from '../../../src/features/workspaces/workspace-api';
import { toggleTopic } from '../../../src/features/workspaces/workspace-topics';

import type { WorkspaceItem } from '../../../src/features/workspaces/workspace-types';

jest.mock('../../../src/features/workspaces/workspace-api', () => ({ workspaceApi: { createWorkspace: jest.fn() } }));

describe('useCreateWorkspace', () => {
  it('creates one Workspace when asked twice before the screen redraws', async () => {
    jest.mocked(workspaceApi.createWorkspace).mockResolvedValue({ id: 'ws-1' } as WorkspaceItem);
    const client = new QueryClient();
    const wrapper = ({ children }: { readonly children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = await renderHook(() => useCreateWorkspace(), { wrapper });
    await act(async () => result.current.setName('Nhập môn AI'));

    await act(async () => {
      await Promise.all([result.current.submit(), result.current.submit()]);
    });

    expect(workspaceApi.createWorkspace).toHaveBeenCalledTimes(1);
  });
});

describe('toggleTopic', () => {
  it('ignores a fourth topic', () => {
    expect(toggleTopic(['A', 'B', 'C'], 'D')).toEqual(['A', 'B', 'C']);
  });

  it('still lets a picked topic go when three are picked', () => {
    expect(toggleTopic(['A', 'B', 'C'], 'B')).toEqual(['A', 'C']);
  });
});
