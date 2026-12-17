import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { palette } from '../../../src/design/tokens';
import { ConversationListBody } from '../../../src/features/chat/conversation-list-body';

function renderEmpty(query = '', onNew = jest.fn()) {
  return render(
    <ConversationListBody items={[]} query={query} deletingId={null} onOpen={jest.fn()} onDelete={jest.fn()} onNew={onNew} />,
  );
}

describe('ConversationListBody with nothing to show', () => {
  it('draws its white label on the accent colour, so the button can be seen', async () => {
    const screen = await renderEmpty();

    const button = StyleSheet.flatten(screen.getByTestId('conversations-empty-new').props.style);
    const label = StyleSheet.flatten(screen.getByText('Bắt đầu trò chuyện mới').props.style);
    expect(button.backgroundColor).toBe(palette.nhan);
    expect(label.color).toBe(palette.trenAnh);
  });

  it('starts a new conversation', async () => {
    const onNew = jest.fn();
    const screen = await renderEmpty('', onNew);

    await fireEvent.press(screen.getByTestId('conversations-empty-new'));

    expect(onNew).toHaveBeenCalledTimes(1);
  });

  it('does not offer a new conversation for a search without results', async () => {
    const screen = await renderEmpty('sql');

    expect(screen.getByText('Không tìm thấy cuộc trò chuyện trong các trang đã tải')).toBeTruthy();
    expect(screen.queryByTestId('conversations-empty-new')).toBeNull();
  });
});
