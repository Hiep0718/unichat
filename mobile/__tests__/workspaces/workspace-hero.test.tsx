import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

import { WorkspaceHero } from '../../src/features/workspaces/components/workspace-hero';
import { WorkspaceQuickAsk } from '../../src/features/workspaces/components/workspace-quick-ask';

function heroProps(overrides: Record<string, unknown> = {}) {
  return {
    email: 'lan.nguyen@iuh.edu.vn',
    displayName: 'Lan Nguyễn',
    workspaceCount: 7,
    documentCount: 40,
    memberCount: 14,
    ...overrides,
  };
}

describe('WorkspaceHero', () => {
  it('greets the member under the same title the tab carries', async () => {
    const { getAllByText, getByText } = await render(<WorkspaceHero {...heroProps()} />);

    // Tên tab và nhãn của ô số liệu đầu tiên.
    expect(getAllByText('Workspace')).toHaveLength(2);
    expect(getByText(/^Chào buổi (sáng|chiều|tối), Lan Nguyễn$/)).toBeTruthy();
  });

  it('opens notifications and the account', async () => {
    const onNotifications = jest.fn();
    const onAccount = jest.fn();
    const { getByLabelText } = await render(<WorkspaceHero {...heroProps({ onNotifications, onAccount })} />);

    await fireEvent.press(getByLabelText('Thông báo'));
    await fireEvent.press(getByLabelText('Tài khoản'));

    expect(onNotifications).toHaveBeenCalledTimes(1);
    expect(onAccount).toHaveBeenCalledTimes(1);
  });

  it('puts the unread number on the bell and in its label', async () => {
    const { getByLabelText, getByText, rerender, queryByText } = await render(
      <WorkspaceHero {...heroProps({ unreadCount: 3 })} />,
    );
    expect(getByLabelText('Thông báo, 3 chưa đọc')).toBeTruthy();
    expect(getByText('3')).toBeTruthy();

    await rerender(<WorkspaceHero {...heroProps({ unreadCount: 12 })} />);
    expect(getByText('9+')).toBeTruthy();

    await rerender(<WorkspaceHero {...heroProps({ unreadCount: 0 })} />);
    expect(getByLabelText('Thông báo')).toBeTruthy();
    expect(queryByText('0')).toBeNull();
  });

  it('shows the three counts it was given', async () => {
    const { getByText } = await render(<WorkspaceHero {...heroProps()} />);

    expect(getByText('7')).toBeTruthy();
    expect(getByText('40')).toBeTruthy();
    expect(getByText('14')).toBeTruthy();
  });

  it('keeps every counter labelled for an account with nothing in it', async () => {
    const { getAllByText, getByText } = await render(
      <WorkspaceHero {...heroProps({ workspaceCount: 0, documentCount: 0, memberCount: 0 })} />,
    );

    expect(getAllByText('Workspace')).toHaveLength(2);
    expect(getByText('tài liệu')).toBeTruthy();
    expect(getByText('thành viên')).toBeTruthy();
  });

  it('falls back to the email handle when no display name is set', async () => {
    const { getByText } = await render(
      <WorkspaceHero {...heroProps({ displayName: undefined })} />,
    );

    expect(getByText(/lan\.nguyen/)).toBeTruthy();
  });
});

describe('WorkspaceQuickAsk', () => {
  it('leads to the assistant', async () => {
    const onPress = jest.fn();
    const { getByLabelText } = await render(<WorkspaceQuickAsk onPress={onPress} />);

    await fireEvent.press(getByLabelText('Hỏi UniChat về tài liệu'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
