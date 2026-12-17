import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { SCREEN_HEADER_HEIGHT, UCScreenHeader, headerActionStyle } from '../../src/components/uc-screen-header';
import { ChatHeader } from '../../src/features/chat/components/chat-header';
import { ConversationListHeader } from '../../src/features/chat/conversation-list-header';
import { ThreadHeader } from '../../src/features/messages/components/thread-header';

const noop = () => undefined;

describe('UCScreenHeader', () => {
  it('names the screen and goes back', async () => {
    const onBack = jest.fn();
    const screen = await render(<UCScreenHeader title="Bài viết" subtitle="Khoa CNTT" onBack={onBack} />);

    await fireEvent.press(screen.getByLabelText('Quay lại'));

    expect(screen.getByText('Bài viết')).toBeTruthy();
    expect(screen.getByText('Khoa CNTT')).toBeTruthy();
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('closes instead of going back on a composer', async () => {
    const screen = await render(<UCScreenHeader title="a" onBack={noop} backIcon="close" backLabel="Đóng" />);

    expect(screen.getByLabelText('Đóng')).toBeTruthy();
    expect(screen.getByTestId('mock-icon-close')).toBeTruthy();
  });

  it('lets a screen replace the title with something pressable', async () => {
    const screen = await render(<UCScreenHeader title="a" onBack={noop} center={<Text>nhóm</Text>} />);

    expect(screen.getByText('nhóm')).toBeTruthy();
    expect(screen.queryByText('a')).toBeNull();
  });

  it('offers actions that fit its row', () => {
    expect(headerActionStyle.height).toBeLessThan(SCREEN_HEADER_HEIGHT);
  });

  it.each([
    ['chat', <ChatHeader key="c" workspaceName="a" title="b" onBack={noop} onNewChat={noop} onOpenHistory={noop} />],
    ['thread', <ThreadHeader key="t" conversation={null} onBack={noop} onCall={noop} />],
    ['history', <ConversationListHeader key="h" query="" onQuery={noop} onBack={noop} onNew={noop} />],
  ])('is the header of the %s screen, below the safe area', async (_name, header) => {
    const screen = await render(header);
    const root = screen.getByTestId('uc-screen-header');
    const row = root.children[0] as unknown as { props: { style: never } };

    // 44 là vùng an toàn phía trên mà jest.setup giả lập.
    expect(StyleSheet.flatten(root.props.style).paddingTop).toBe(44);
    expect(StyleSheet.flatten(row.props.style)).toMatchObject({ minHeight: SCREEN_HEADER_HEIGHT });
  });
});

describe('ConversationListHeader', () => {
  it('keeps the filter out of the header, and clears it', async () => {
    const onQuery = jest.fn();
    const screen = await render(<ConversationListHeader query="sql" onQuery={onQuery} onBack={noop} onNew={noop} />);

    await fireEvent.changeText(screen.getByTestId('conversations-search-input'), 'nosql');
    await fireEvent.press(screen.getByLabelText('Xóa tìm kiếm'));

    expect(onQuery.mock.calls).toEqual([['nosql'], ['']]);
  });
});
