import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { router, useFocusEffect } from 'expo-router';

import { GroupPostsTab } from '../../../src/features/workspaces/components/group-posts-tab';
import { workspaceApi } from '../../../src/features/workspaces/workspace-api';

jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useFocusEffect: jest.fn() }));
jest.mock('../../../src/features/workspaces/workspace-api', () => ({ workspaceApi: { getWorkspacePosts: jest.fn() } }));
const mockShowToast = jest.fn();
jest.mock('../../../src/lib/toast-context', () => ({ useToast: () => ({ showToast: mockShowToast }) }));

const ID = '123e4567-e89b-12d3-a456-426614174000';
const getPosts = jest.mocked(workspaceApi.getWorkspacePosts);

function renderTab(canPost: boolean) {
  return render(<GroupPostsTab workspaceId={ID} canPost={canPost} header={<Text>bìa</Text>} />);
}

describe('GroupPostsTab', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getPosts.mockResolvedValue({ content: [] } as never);
  });

  it('opens the composer with this group chosen', async () => {
    const screen = await renderTab(true);

    await fireEvent.press(screen.getByLabelText('Tạo bài viết'));

    expect(router.push).toHaveBeenCalledWith(`/post/new?workspaceId=${ID}`);
    expect(mockShowToast).not.toHaveBeenCalled();
  });

  it('does not offer posting to a visitor of a public group', async () => {
    const screen = await renderTab(false);
    await waitFor(() => expect(getPosts).toHaveBeenCalled());

    expect(screen.queryByLabelText('Tạo bài viết')).toBeNull();
  });

  it('reloads when coming back, so a new post is there', async () => {
    await renderTab(true);
    await waitFor(() => expect(getPosts).toHaveBeenCalledTimes(1));
    const focus = jest.mocked(useFocusEffect).mock.calls[0][0];

    focus();
    expect(getPosts).toHaveBeenCalledTimes(1);
    focus();

    await waitFor(() => expect(getPosts).toHaveBeenCalledTimes(2));
  });
});
