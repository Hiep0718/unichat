import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { router } from 'expo-router';

import NotificationsScreen from '../../../app/notifications';
import { fetchJson } from '../../../src/lib/api-client';

import type { NotificationItem } from '../../../src/features/notifications/notification-api';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = require('react');
    useEffect(effect, [effect]);
  },
}));
jest.mock('../../../src/lib/api-client', () => ({ fetchJson: jest.fn() }));
jest.mock('../../../src/features/auth/auth-context', () => ({ useAuth: () => ({ isAuthenticated: true }) }));
const mockShowToast = jest.fn();
jest.mock('../../../src/lib/toast-context', () => ({ useToast: () => ({ showToast: mockShowToast }) }));

const request = fetchJson as unknown as jest.Mock;
const ID = '123e4567-e89b-12d3-a456-426614174000';
const WS = '223e4567-e89b-12d3-a456-426614174000';
const POST = '323e4567-e89b-12d3-a456-426614174000';

const REPLY: NotificationItem = {
  id: ID, type: 'DISCUSSION_REPLY', workspaceId: WS, isRead: false, createdAt: new Date().toISOString(),
  actorName: 'Minh Anh', discussionId: POST, replyId: 'r1', replyExcerpt: 'Cảm ơn bạn',
  discussionTitle: 'Hỏi về B-Tree', workspaceName: 'Cơ sở dữ liệu',
};
const GONE: NotificationItem = {
  ...REPLY, actorName: null, discussionId: null, replyId: null, replyExcerpt: null,
  discussionTitle: null, workspaceName: null,
};

/** Máy chủ nhớ những gì đã đánh dấu; `fail` là đầu đường dẫn sẽ lỗi. */
function serve(initial: readonly NotificationItem[], fail: { path?: string } = {}) {
  let stored = [...initial];
  request.mockImplementation(async (path: string) => {
    if (fail.path && path.startsWith(fail.path)) throw new Error('offline');
    if (path === '/notifications/unread-count') return { unreadCount: stored.filter((item) => !item.isRead).length };
    if (path.startsWith('/notifications?')) return stored;
    const all = path === '/notifications/read-all';
    stored = stored.map((item) => (all || path.includes(item.id) ? { ...item, isRead: true } : item));
    return undefined;
  });
}

function renderScreen() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  const screen = render(
    <QueryClientProvider client={client}>
      <NotificationsScreen />
    </QueryClientProvider>,
  );
  return Promise.resolve(screen).then((view) => ({ view, invalidate, client }));
}

describe('NotificationsScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('says who did what, on which post and in which Workspace', async () => {
    serve([REPLY]);
    const { view } = await renderScreen();

    const row = await view.findByTestId(`notification-${ID}`);

    expect(row).toHaveTextContent(/Minh Anh đã bình luận bài viết của bạn: “Hỏi về B-Tree”/);
    expect(row).toHaveTextContent(/Cơ sở dữ liệu · Vừa xong/);
  });

  it('quotes the comment, and nothing when there is none', async () => {
    serve([REPLY, { ...REPLY, id: WS, replyExcerpt: null }]);
    const { view } = await renderScreen();

    expect(await view.findByTestId(`notification-${ID}`)).toHaveTextContent(/Cảm ơn bạn/);
    expect(view.getAllByText('Cảm ơn bạn')).toHaveLength(1);
  });

  it('opens the post with its comments fetched again, and marks the notification read', async () => {
    serve([REPLY]);
    const { view, invalidate } = await renderScreen();

    await fireEvent.press(await view.findByTestId(`notification-${ID}`));

    expect(router.push).toHaveBeenCalledWith(`/post/${WS}/${POST}`);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['post', WS, POST] });
    await waitFor(() => expect(request).toHaveBeenCalledWith(`/notifications/${ID}/read`, { method: 'POST' }));
    await waitFor(() => expect(view.queryByLabelText('Chưa đọc')).toBeNull());
  });

  it('does not mark a read notification again', async () => {
    serve([{ ...REPLY, isRead: true }]);
    const { view } = await renderScreen();

    await fireEvent.press(await view.findByTestId(`notification-${ID}`));

    expect(router.push).toHaveBeenCalled();
    expect(request).not.toHaveBeenCalledWith(expect.stringContaining('/read'), expect.anything());
  });

  it('leads nowhere when the post can no longer be opened, and says why', async () => {
    serve([GONE]);
    const { view } = await renderScreen();

    await fireEvent.press(await view.findByTestId(`notification-${ID}`));

    expect(view.getByText('Bài viết đã bị xóa hoặc bạn không còn quyền xem.')).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
    await waitFor(() => expect(view.queryByLabelText('Chưa đọc')).toBeNull());
  });

  it('says the list failed instead of claiming it is empty, and retries', async () => {
    serve([REPLY], { path: '/notifications?' });
    const { view } = await renderScreen();
    expect(await view.findByText('Không tải được thông báo.')).toBeTruthy();
    expect(view.queryByText('Chưa có thông báo nào')).toBeNull();

    serve([REPLY]);
    await fireEvent.press(view.getByText('Thử lại'));

    expect(await view.findByTestId(`notification-${ID}`)).toBeTruthy();
  });

  it('keeps the list and says so when only a refresh fails', async () => {
    serve([REPLY]);
    const { view, client } = await renderScreen();
    await view.findByTestId(`notification-${ID}`);

    serve([REPLY], { path: '/notifications?' });
    await client.refetchQueries({ queryKey: ['notifications', 'list'] });

    expect(await view.findByText('Không tải được thông báo mới. Kéo xuống để thử lại.')).toBeTruthy();
    expect(view.getByTestId(`notification-${ID}`)).toBeTruthy();
  });

  it('says so when there is nothing', async () => {
    serve([]);
    const { view } = await renderScreen();

    expect(await view.findByText('Chưa có thông báo nào')).toBeTruthy();
    expect(view.queryByLabelText('Đánh dấu tất cả đã đọc')).toBeNull();
  });

  it('marks everything read', async () => {
    serve([REPLY]);
    const { view } = await renderScreen();

    await fireEvent.press(await view.findByLabelText('Đánh dấu tất cả đã đọc'));

    await waitFor(() => expect(view.queryByLabelText('Chưa đọc')).toBeNull());
    expect(request).toHaveBeenCalledWith('/notifications/read-all', { method: 'POST' });
  });

  it('puts the unread state back and says so when marking fails', async () => {
    serve([GONE], { path: `/notifications/${ID}` });
    const { view } = await renderScreen();

    await fireEvent.press(await view.findByTestId(`notification-${ID}`));

    await waitFor(() => expect(mockShowToast).toHaveBeenCalledWith({
      message: 'Chưa đánh dấu được đã đọc. Vui lòng thử lại.', type: 'error',
    }));
    expect(view.getByLabelText('Chưa đọc')).toBeTruthy();
  });
});
