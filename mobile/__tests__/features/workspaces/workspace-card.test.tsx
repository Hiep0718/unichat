import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { WorkspaceCard } from '../../../src/features/workspaces/components/workspace-card';
import { WorkspaceItem } from '../../../src/features/workspaces/workspace-types';
import { WithTopics } from '../../support/topics';

describe('WorkspaceCard', () => {
  const mockWorkspace: WorkspaceItem = {
    id: 'ws-123',
    name: 'Giải tích 1',
    description: 'Tài liệu và đề thi Giải tích 1',
    visibility: 'PUBLIC',
    documentCount: 8,
    memberCount: 25,
  };

  it('renders workspace details properly in "mine" mode', async () => {
    const onPressMock = jest.fn();
    const { getByText, queryByText, getByTestId } = await render(
      <WorkspaceCard
        workspace={mockWorkspace}
        mode="mine"
        onPress={onPressMock}
      />,
      { wrapper: WithTopics },
    );

    expect(getByText('Giải tích 1')).toBeTruthy();
    // Như thẻ của web: mô tả làm thẻ cao quá khổ ảnh nên chỉ nằm ở trang nhóm.
    expect(queryByText('Tài liệu và đề thi Giải tích 1')).toBeNull();
    expect(getByText('8 tài liệu')).toBeTruthy();
    expect(getByText('25 thành viên')).toBeTruthy();
    expect(getByText('Công khai')).toBeTruthy();
    expect(getByText('Truy cập')).toBeTruthy();

    await fireEvent.press(getByTestId('workspace-card-ws-123'));
    expect(onPressMock).toHaveBeenCalledWith('ws-123');
  });

  it.each([['PRIVATE', 'Riêng tư'], ['SHARED', 'Được chia sẻ'], ['PUBLIC', 'Công khai']] as const)(
    'names a %s Workspace "%s"', async (visibility, label) => {
      const { getByText } = await render(<WorkspaceCard workspace={{ ...mockWorkspace, visibility }} mode="mine" />, { wrapper: WithTopics });

      expect(getByText(label)).toBeTruthy();
    },
  );

  it('renders "Tham gia" button in "explore" mode and triggers onJoin', async () => {
    const onJoinMock = jest.fn();
    const { getByText, getByTestId } = await render(
      <WorkspaceCard
        workspace={mockWorkspace}
        mode="explore"
        onJoin={onJoinMock}
      />,
      { wrapper: WithTopics },
    );

    expect(getByText('Tham gia')).toBeTruthy();

    await fireEvent.press(getByTestId('join-btn-ws-123'));
    expect(onJoinMock).toHaveBeenCalledWith('ws-123');
  });

  it.each(['mine', 'explore'] as const)('names the topics in Vietnamese on a %s card, two at most', async (mode) => {
    const topics = ['NETWORK_SYSTEMS', 'DATABASE', 'PROGRAMMING'];
    const { getByText, queryByText } = await render(
      <WorkspaceCard workspace={{ ...mockWorkspace, topics }} mode={mode} />, { wrapper: WithTopics });

    // Theo thứ tự của bộ chủ đề, không theo mảng nhận được.
    expect(getByText('Lập trình')).toBeTruthy();
    expect(getByText('Cơ sở dữ liệu')).toBeTruthy();
    expect(queryByText('Mạng và hệ thống')).toBeNull();
  });

  it('leaves out a topic it has no name for rather than print its code', async () => {
    const { queryByText } = await render(
      <WorkspaceCard workspace={{ ...mockWorkspace, topics: ['QUANTUM'] }} mode="mine" />, { wrapper: WithTopics });

    expect(queryByText('QUANTUM')).toBeNull();
  });
});
