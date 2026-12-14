import type { Page, Route } from '@playwright/test';
import type { NotificationResponse } from '../../src/features/community/community-api';

const WORKSPACE = '44444444-4444-4444-8444-444444444440';

/** Posts the simulated Core holds, by the id their notifications carry. */
export const POSTS = {
  first: '55555555-5555-4555-8555-555555555551',
  second: '55555555-5555-4555-8555-555555555552',
} as const;

/** What a test reads from, and changes in, the simulated Core. */
export interface NotificationScenario {
  listFails: boolean;
  replies: string[];
  stored: NotificationResponse[];
}

function notification(id: string, overrides: Partial<NotificationResponse>): NotificationResponse {
  return {
    id, type: 'DISCUSSION_REPLY', workspaceId: WORKSPACE, payload: '{}', isRead: false,
    createdAt: new Date(Date.now() - 5 * 60_000).toISOString(),
    actorName: 'Minh Anh', discussionId: POSTS.first, replyId: 'reply-1',
    replyExcerpt: 'Cảm ơn bạn, mình hiểu rồi. B-Tree giữ khóa theo thứ tự nên truy vấn theo khoảng nhanh hơn, còn Hash chỉ hợp với so sánh bằng, đúng không…',
    discussionTitle: 'Khi nào nên dùng B-Tree thay vì Hash index?', workspaceName: 'Cơ sở dữ liệu', ...overrides,
  };
}

const UNAVAILABLE = { actorName: null, discussionId: null, replyId: null, replyExcerpt: null,
  discussionTitle: null, workspaceName: null };

function storedNotifications(): NotificationResponse[] {
  return [
    notification('n1', {}),
    notification('n2', { type: 'MENTION', replyId: null, replyExcerpt: null, discussionId: POSTS.second, actorName: 'Trần Quốc Bảo',
      discussionTitle: 'Lịch ôn tập cuối kỳ và phân công thuyết trình cho từng nhóm nhỏ trong lớp' }),
    notification('n3', UNAVAILABLE),
    notification('n4', { isRead: true, actorName: 'Lê Thu', replyExcerpt: '@AI Index là gì', createdAt: '2026-11-20T00:00:00Z' }),
  ];
}

function postOf(id: string): unknown {
  return {
    id, workspaceId: WORKSPACE, workspaceName: 'Cơ sở dữ liệu', authorId: 'viewer-1', authorName: 'Lê Quốc Bảo',
    title: id === POSTS.first ? 'Bài thứ nhất' : 'Bài thứ hai', body: 'Nội dung bài viết.', label: 'QUESTION',
    pinned: false, status: 'OPEN', viewCount: 1, replyCount: 1, voteScore: 0, acceptedReplyId: null,
    isBookmarked: false, backgroundKey: null, attachments: [], reactions: { counts: {}, total: 0, myReaction: null },
    createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z',
  };
}

function replyOf(body: string, index: number): unknown {
  return {
    id: `reply-${index}`, discussionId: POSTS.first, authorId: 'u2', authorName: 'Minh Anh', authorAvatar: null,
    body, parentReplyId: null, isAiAnswer: false, citations: [], createdAt: '2026-12-01T00:00:00Z',
    reactions: { counts: {}, total: 0, myReaction: null },
  };
}

const VIEWER = {
  id: 'viewer-1', email: 'viewer@example.test', displayName: 'Lê Quốc Bảo', systemRole: 'USER', status: 'ACTIVE',
};

const ANSWERS: Readonly<Record<string, unknown>> = {
  '/auth/refresh': { accessToken: 'offline-token', tokenType: 'Bearer', expiresIn: 900 },
  '/users/me': VIEWER,
  '/workspaces/topics': [],
  '/workspaces/explore/topics': [],
};

function markRead(scenario: NotificationScenario, id: string | undefined): void {
  scenario.stored = scenario.stored.map((item) => (
    id === undefined || item.id === id ? { ...item, isRead: true } : item));
}

async function notificationRequest(route: Route, path: string, scenario: NotificationScenario): Promise<void> {
  if (path.endsWith('/unread-count')) {
    await route.fulfill({ json: { unreadCount: scenario.stored.filter((item) => !item.isRead).length } });
    return;
  }
  if (route.request().method() === 'POST') {
    markRead(scenario, path === '/notifications/read-all' ? undefined : path.split('/')[2]);
    await route.fulfill({ status: 200, body: '' });
    return;
  }
  if (scenario.listFails) await route.fulfill({ status: 503, json: { title: 'Lỗi', status: 503 } });
  else await route.fulfill({ json: scenario.stored });
}

async function apiRequest(route: Route, scenario: NotificationScenario): Promise<void> {
  const path = new URL(route.request().url()).pathname.replace('/api/v1', '');
  if (path.startsWith('/notifications')) { await notificationRequest(route, path, scenario); return; }
  const post = /\/discussions\/([0-9a-f-]{36})(\/replies)?$/.exec(path);
  if (post?.[2]) { await route.fulfill({ json: scenario.replies.map(replyOf) }); return; }
  if (post?.[1]) { await route.fulfill({ json: postOf(post[1]) }); return; }
  if (path.endsWith('/mentions')) { await route.fulfill({ json: [] }); return; }
  await route.fulfill({
    json: ANSWERS[path] ?? { content: [], number: 0, size: 20, totalElements: 0, totalPages: 0 },
  });
}

/** Mocks every API and blocks remote resources and sockets. */
export async function installNotificationScenario(page: Page): Promise<NotificationScenario> {
  const scenario: NotificationScenario = {
    listFails: false, replies: ['Bình luận đầu tiên'], stored: storedNotifications(),
  };
  await page.addInitScript(() => localStorage.setItem('unichat.has-session', '1'));
  await page.routeWebSocket('**/*', (socket) => socket.close());
  await page.route('**/*', async (route) => {
    const address = new URL(route.request().url());
    if (address.pathname.startsWith('/api/')) { await apiRequest(route, scenario); return; }
    if (['127.0.0.1', 'localhost'].includes(address.hostname) && address.port === '5173') { await route.continue(); return; }
    await route.abort();
  });
  return scenario;
}
