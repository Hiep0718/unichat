import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NotificationBell } from './notification-bell';
import * as communityApi from './community-api';

import type { NotificationResponse } from './community-api';
import type { PostLinkState } from './post-link';

afterEach(cleanup);

vi.mock('./community-api', () => ({
  fetchNotifications: vi.fn(),
  fetchUnreadCount: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}));

const api = vi.mocked(communityApi);

const REPLY: NotificationResponse = {
  id: 'notif-1',
  type: 'DISCUSSION_REPLY',
  workspaceId: 'ws-1',
  payload: '{}',
  isRead: false,
  createdAt: new Date().toISOString(),
  actorName: 'Minh Anh',
  discussionId: 'post-1',
  replyId: 'reply-1',
  replyExcerpt: 'Cảm ơn bạn, mình hiểu rồi',
  discussionTitle: 'Hỏi về B-Tree',
  workspaceName: 'Cơ sở dữ liệu',
};

const GONE: NotificationResponse = {
  ...REPLY, id: 'notif-2', actorName: null, discussionId: null, replyId: null, replyExcerpt: null,
  discussionTitle: null, workspaceName: null,
};

/** A server that remembers what was marked read. */
function serve(initial: readonly NotificationResponse[]): void {
  let stored = [...initial];
  api.fetchNotifications.mockImplementation(async () => stored);
  api.fetchUnreadCount.mockImplementation(async () => ({ unreadCount: stored.filter((n) => !n.isRead).length }));
  api.markNotificationRead.mockImplementation(async (id) => {
    stored = stored.map((n) => (n.id === id ? { ...n, isRead: true } : n));
  });
  api.markAllNotificationsRead.mockImplementation(async () => {
    stored = stored.map((n) => ({ ...n, isRead: true }));
  });
}

function Address() {
  const { pathname, search, state } = useLocation();
  return <output data-testid="address" data-state={JSON.stringify(state)}>{`${pathname}${search}`}</output>;
}

function renderBell(props: { onOpenChange?: (open: boolean) => void; at?: string } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const handler = props.onOpenChange ? { onOpenChange: props.onOpenChange } : {};
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[props.at ?? '/workspaces']}>
        <NotificationBell {...handler} />
        <Address />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const bell = () => screen.getByRole('button', { name: /^Thông báo/ });
const panel = () => screen.getByRole('region', { name: 'Danh sách thông báo' });

describe('NotificationBell', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    serve([REPLY]);
  });

  it('shows the label and the unread number', async () => {
    renderBell();

    expect(screen.getByText('Thông báo')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Thông báo (1 chưa đọc)' })).toHaveTextContent('1');
  });

  it('says who did what, on which post and in which Workspace', async () => {
    const user = renderBell();

    await user.click(bell());

    const item = await screen.findByRole('link', { name: /Minh Anh/ });
    expect(item).toHaveTextContent('Minh Anh đã bình luận bài viết của bạn: “Hỏi về B-Tree”');
    expect(item).toHaveTextContent('Cơ sở dữ liệu · Vừa xong');
  });

  it('quotes the comment, so two on one post can be told apart', async () => {
    serve([REPLY, { ...REPLY, id: 'notif-3', replyExcerpt: '<b>Index</b> là gì?' }]);
    const user = renderBell();

    await user.click(bell());

    expect(await screen.findByRole('link', { name: /Cảm ơn bạn, mình hiểu rồi/ })).toBeInTheDocument();
    // Shown as written: what a member typed is never markup here.
    expect(screen.getByText('<b>Index</b> là gì?')).toBeInTheDocument();
  });

  it('leaves the quote out when there is no comment to show', async () => {
    serve([{ ...REPLY, replyExcerpt: null }]);
    const user = renderBell();

    await user.click(bell());

    const item = await screen.findByRole('link', { name: /Minh Anh/ });
    expect(item.querySelector('.notification-item__excerpt')).toBeNull();
  });

  it('opens the post, marks the notification read and gets out of the way', async () => {
    const onOpenChange = vi.fn();
    const user = renderBell({ onOpenChange });
    await user.click(bell());

    await user.click(await screen.findByRole('link', { name: /Minh Anh/ }));

    expect(screen.getByTestId('address')).toHaveTextContent('/feed/posts/post-1?workspaceId=ws-1');
    expect(api.markNotificationRead).toHaveBeenCalledWith('notif-1');
    expect(screen.queryByRole('region', { name: 'Danh sách thông báo' })).not.toBeInTheDocument();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    await waitFor(() => expect(bell()).toHaveAccessibleName('Thông báo'));
  });

  it('opens the post over the page the reader is on', async () => {
    const user = renderBell({ at: '/feed?sort=UNANSWERED' });
    await user.click(bell());

    await user.click(await screen.findByRole('link', { name: /Minh Anh/ }));

    const state = JSON.parse(screen.getByTestId('address').getAttribute('data-state') ?? 'null') as PostLinkState;
    expect(state.background).toMatchObject({ pathname: '/feed', search: '?sort=UNANSWERED' });
    expect(state.commenting).toBe(false);
  });

  it('does not mark a read notification again when it is reopened', async () => {
    serve([{ ...REPLY, isRead: true }]);
    const user = renderBell();
    await user.click(bell());

    await user.click(await screen.findByRole('link', { name: /Minh Anh/ }));

    expect(api.markNotificationRead).not.toHaveBeenCalled();
  });

  it('only marks read when the post can no longer be opened, and says why', async () => {
    serve([GONE]);
    const user = renderBell();
    await user.click(bell());

    await user.click(await screen.findByRole('button', { name: /bạn không còn quyền xem/ }));

    expect(api.markNotificationRead).toHaveBeenCalledWith('notif-2');
    expect(screen.getByTestId('address')).toHaveTextContent('/workspaces');
    expect(panel()).toBeInTheDocument();
  });

  it('says the list failed instead of claiming it is empty, and retries', async () => {
    api.fetchNotifications.mockRejectedValueOnce(new Error('offline'));
    const user = renderBell();
    await user.click(bell());

    expect(await screen.findByRole('alert')).toHaveTextContent('Không tải được thông báo.');
    expect(screen.queryByText('Chưa có thông báo nào')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(await screen.findByRole('link', { name: /Minh Anh/ })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('does not claim the list is empty while it is loading', async () => {
    api.fetchNotifications.mockReturnValue(new Promise(() => undefined));
    const user = renderBell();

    await user.click(bell());

    expect(within(panel()).getByRole('status')).toHaveTextContent('Đang tải thông báo…');
    expect(screen.queryByText('Chưa có thông báo nào')).not.toBeInTheDocument();
  });

  it('says so when there is nothing', async () => {
    serve([]);
    const user = renderBell();

    await user.click(bell());

    expect(await screen.findByText('Chưa có thông báo nào')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đánh dấu tất cả đã đọc' })).not.toBeInTheDocument();
  });

  it('marks everything read', async () => {
    serve([REPLY, GONE]);
    const user = renderBell();
    await user.click(bell());
    await screen.findByRole('link', { name: /Minh Anh/ });

    await user.click(screen.getByRole('button', { name: 'Đánh dấu tất cả đã đọc' }));

    await waitFor(() => expect(bell()).toHaveAccessibleName('Thông báo'));
    expect(within(panel()).queryByText('Chưa đọc')).not.toBeInTheDocument();
  });

  it('puts the unread state back and says so when marking fails', async () => {
    serve([GONE]);
    api.markNotificationRead.mockRejectedValue(new Error('offline'));
    const user = renderBell();
    await user.click(bell());

    await user.click(await screen.findByRole('button', { name: /bạn không còn quyền xem/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa đánh dấu được đã đọc.');
    expect(bell()).toHaveAccessibleName('Thông báo (1 chưa đọc)');
    expect(within(panel()).getByText('Chưa đọc')).toBeInTheDocument();
  });

  it('closes on a second press, on Escape and on a press outside', async () => {
    const onOpenChange = vi.fn();
    const user = renderBell({ onOpenChange });

    for (const dismiss of [
      () => user.click(bell()),
      () => user.keyboard('{Escape}'),
      () => user.click(screen.getByTestId('address')),
    ]) {
      await user.click(bell());
      expect(panel()).toBeInTheDocument();
      expect(onOpenChange).toHaveBeenLastCalledWith(true);
      await dismiss();
      expect(screen.queryByRole('region', { name: 'Danh sách thông báo' })).not.toBeInTheDocument();
      expect(onOpenChange).toHaveBeenLastCalledWith(false);
    }
  });
});
