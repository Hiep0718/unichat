import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConversationSidebar } from './conversation-sidebar';
import type { Conversation } from '../work-chat-api';

// Vitest `globals` is disabled project-wide, so RTL auto-cleanup is not installed.
afterEach(cleanup);

const ME = { userId: 'me', name: 'Phi Hùng', role: 'MEMBER', me: true } as const;

function conversation(id: string, title: string, others: readonly string[]): Conversation {
  return {
    id,
    kind: others.length > 1 ? 'GROUP' : 'DIRECT',
    title,
    otherUserId: others.length > 1 ? null : `${id}-0`,
    participants: [ME, ...others.map((name, index) => (
      { userId: `${id}-${index}`, name, role: 'MEMBER' as const, me: false }))],
    lastMessage: 'Chào bạn',
    lastMessageAt: '2026-12-14T08:00:00Z',
    unreadCount: 0,
    hasAvatar: false,
  };
}

const CONVERSATIONS = [
  conversation('c1', 'Trần Đức', ['Trần Đức']),
  conversation('c2', 'Đồ án tốt nghiệp', ['Lê Thảo', 'Minh Anh']),
];

function renderSidebar(overrides: Partial<Parameters<typeof ConversationSidebar>[0]> = {}) {
  const handlers = { onSelect: vi.fn(), onNewGroup: vi.fn(), onNewConversation: vi.fn() };
  render(
    <ConversationSidebar
      conversations={CONVERSATIONS} activeId={null} connected {...handlers} {...overrides}
    />,
  );
  return { ...handlers, search: screen.getByRole('searchbox', { name: 'Tìm cuộc trò chuyện' }) };
}

describe('ConversationSidebar', () => {
  it('should carry the page title and both ways to start a conversation', async () => {
    const { onNewGroup, onNewConversation } = renderSidebar();

    await userEvent.click(screen.getByRole('button', { name: 'Tạo nhóm chat' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cuộc trò chuyện mới' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Tin nhắn' })).toBeInTheDocument();
    expect(onNewGroup).toHaveBeenCalledOnce();
    expect(onNewConversation).toHaveBeenCalledOnce();
  });

  it('should find a conversation by name typed without accents', async () => {
    const { search } = renderSidebar();

    await userEvent.type(search, 'do an');

    expect(screen.getByText('Đồ án tốt nghiệp')).toBeInTheDocument();
    expect(screen.queryByText('Trần Đức')).not.toBeInTheDocument();
  });

  it('should find a group by someone in it', async () => {
    const { search } = renderSidebar();

    await userEvent.type(search, 'thảo');

    expect(screen.getByText('Đồ án tốt nghiệp')).toBeInTheDocument();
  });

  it("should not match every conversation on the caller's own name", async () => {
    const { search } = renderSidebar();

    await userEvent.type(search, 'Phi Hùng');

    expect(screen.getByRole('status')).toHaveTextContent('Không có cuộc trò chuyện nào khớp với “Phi Hùng”.');
  });

  it('should bring the whole list back when the search is cleared', async () => {
    const { search } = renderSidebar();
    await userEvent.type(search, 'thảo');

    await userEvent.clear(search);

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('should invite a first conversation rather than report a failed search', () => {
    renderSidebar({ conversations: [] });

    expect(screen.getByText(/Chưa có cuộc trò chuyện nào/)).toBeInTheDocument();
  });

  it('should say so while live delivery is down', () => {
    renderSidebar({ connected: false });

    expect(screen.getByRole('status')).toHaveTextContent('Đang kết nối lại');
  });
});
