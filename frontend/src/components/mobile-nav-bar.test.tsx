import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as communityApi from '../features/community/community-api';
import { MobileNavBar } from './mobile-nav-bar';

vi.mock('../features/auth/api/auth-api', () => ({ authApi: { logout: vi.fn() } }));
vi.mock('../features/auth/auth-context', () => ({
  useAuth: () => ({ user: { id: 'u1', systemRole: 'USER' }, clearToken: vi.fn() }),
}));
vi.mock('../features/workspaces/workspace-hooks', () => ({ useWorkspaces: () => ({ data: undefined }) }));
vi.mock('../features/community/community-api', () => ({
  fetchNotifications: vi.fn(),
  fetchUnreadCount: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}));

const api = vi.mocked(communityApi);

afterEach(cleanup);

function Address() {
  const { pathname, search } = useLocation();
  return <output data-testid="address">{`${pathname}${search}`}</output>;
}

async function openSheet() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/workspaces']}><MobileNavBar /><Address /></MemoryRouter>
    </QueryClientProvider>,
  );
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Mở menu Workspace và cài đặt (2 thông báo chưa đọc)' }));
  await user.click(screen.getByRole('button', { name: 'Thông báo (2 thông báo chưa đọc)' }));
  return user;
}

const sheet = () => screen.queryByRole('dialog', { name: 'Danh sách thông báo' });

describe('MobileNavBar notifications', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    api.fetchUnreadCount.mockResolvedValue({ unreadCount: 2 });
    api.markNotificationRead.mockResolvedValue(undefined);
    api.fetchNotifications.mockResolvedValue([{
      id: 'n1', type: 'MENTION', workspaceId: 'ws-1', payload: '{}', isRead: false, createdAt: new Date().toISOString(),
      actorName: 'Minh Anh', discussionId: 'post-1', replyId: null, discussionTitle: 'Hỏi về B-Tree', workspaceName: 'CSDL',
    }]);
  });

  it('opens the sheet in place of the menu', async () => {
    await openSheet();

    expect(sheet()).toHaveFocus();
    expect(screen.queryByRole('complementary', { name: 'Menu điều hướng di động' })).not.toBeInTheDocument();
  });

  it('opens the post and closes the sheet', async () => {
    const user = await openSheet();

    await user.click(await screen.findByRole('link', { name: /Minh Anh/ }));

    expect(screen.getByTestId('address')).toHaveTextContent('/feed/posts/post-1?workspaceId=ws-1');
    expect(sheet()).not.toBeInTheDocument();
  });

  it('stays open while the list is being used', async () => {
    const user = await openSheet();

    await user.click(screen.getByRole('heading', { name: 'Thông báo' }));

    expect(sheet()).toBeInTheDocument();
  });

  it.each([
    ['its close button', async (user: ReturnType<typeof userEvent.setup>) =>
      user.click(screen.getByRole('button', { name: 'Đóng thông báo' }))],
    ['Escape', async (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}')],
    ['a tap outside', async (user: ReturnType<typeof userEvent.setup>) =>
      user.click(document.querySelector('.notification-sheet-backdrop') as Element)],
  ])('closes with %s', async (_name, dismiss) => {
    const user = await openSheet();

    await dismiss(user);

    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
  });
});
