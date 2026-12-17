import type { Page } from '@playwright/test';
import type { WorkspaceDto } from '../../src/features/workspaces/workspace-schema';

export const WORKSPACE = '44444444-4444-4444-8444-444444444440';
const VIEWER = {
  id: 'viewer-1', email: 'viewer@example.test', displayName: 'Lê Quốc Bảo', systemRole: 'USER', status: 'ACTIVE',
};

const WORKSPACE_DETAILS: WorkspaceDto = {
  id: WORKSPACE, ownerId: 'owner-1', name: 'Cơ sở dữ liệu', description: '', visibility: 'SHARED',
  cloudAllowed: false, version: 1, userRole: 'VIEWER', documentCount: 0, memberCount: 3, recentPostCount: 12,
  faces: [], hasCover: false, topics: [], createdAt: '', updatedAt: '',
};

/** Enough cards to fill two rows of the widest grid. */
const WORKSPACES = {
  content: ['Cơ sở dữ liệu', 'Nhập môn công nghệ phần mềm và quản lý dự án', 'Mạng máy tính', 'Hệ điều hành',
    'Trí tuệ nhân tạo', 'Giải tích 1', 'Xác suất thống kê', 'Triết học'].map((name, index) => ({
    ...WORKSPACE_DETAILS, name, id: `44444444-4444-4444-8444-44444444444${index}`,
    description: 'Tài liệu và câu hỏi ôn tập của lớp.', documentCount: index,
    createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z',
  })),
  number: 0, size: 100, totalElements: 8, totalPages: 1,
};

/** The third post has the long names that crowd a narrow card; the first is pinned. */
function feedPost(index: number): Record<string, unknown> {
  return {
    id: `55555555-5555-4555-8555-${String(index).padStart(12, '0')}`, workspaceId: WORKSPACE,
    authorId: 'u2', authorAvatar: null,
    workspaceName: index === 3 ? 'Nhập môn công nghệ phần mềm và quản lý dự án' : 'Cơ sở dữ liệu',
    authorName: index === 3 ? 'Nguyễn Hoàng Phương Thảo' : 'Minh Anh', pinned: index === 1,
    title: `Câu hỏi số ${index}`, body: 'Khi nào nên dùng B-Tree thay vì Hash index?', label: 'QUESTION',
    voteScore: 0, replyCount: 2, reactions: { counts: {}, total: 0, myReaction: null }, backgroundKey: null,
    acceptedReplyId: null, isBookmarked: false, createdAt: '2026-12-01T00:00:00Z', attachments: [],
    viewCount: 8, status: 'OPEN', updatedAt: '2026-12-01T00:00:00Z', editedAt: null, hasAiAnswer: false,
  };
}

function replyTo(discussionId: string, index: number, body: string): unknown {
  return {
    id: `r${index}`, discussionId, parentReplyId: null, authorId: 'u3', authorName: 'Trần Đức', authorAvatar: null,
    body, isAiAnswer: false, voteScore: 0, citations: [], createdAt: '2026-12-02T00:00:00Z',
    reactions: { counts: {}, total: 0, myReaction: null },
  };
}

/** Core's answer about one post, its comments, or the comment just sent; undefined for other paths. */
function postAnswer(path: string, sent: { body?: string } | null): unknown {
  const [, id, replies] = /\/discussions\/([0-9a-f-]{36})(\/replies)?$/.exec(path) ?? [];
  if (!id) return undefined;
  if (!replies) return POSTS.content.find((post) => post.id === id);
  // Enough comments to scroll through.
  return sent ? replyTo(id, 99, sent.body ?? '') : Array.from({ length: 12 }, (_, index) => replyTo(id, index, `Bình luận số ${index + 1}`));
}

function conversation(index: number, name: string): unknown {
  return {
    id: `c${index}`, kind: 'DIRECT', title: name, otherUserId: `u${index}`, hasAvatar: false,
    participants: [
      { userId: 'viewer-1', name: VIEWER.displayName, role: 'MEMBER', me: true },
      { userId: `u${index}`, name, role: 'MEMBER', me: false },
    ],
    lastMessage: 'Mai mình họp nhóm lúc 9 giờ nhé', lastMessageAt: '2026-12-13T08:00:00Z', lastCall: null,
    unreadCount: index === 1 ? 2 : 0,
  };
}

const NAMES = ['Trần Đức', 'Lê Thảo', 'Nguyễn Minh Anh', 'Phạm Quang Huy', 'Vũ Hà My'];

const POSTS = {
  content: Array.from({ length: 12 }, (_, index) => feedPost(index + 1)), number: 0, totalElements: 12, totalPages: 1,
};

const ANSWERS: Readonly<Record<string, unknown>> = {
  '/auth/refresh': { accessToken: 'offline-token', tokenType: 'Bearer', expiresIn: 900 },
  '/users/me': VIEWER,
  '/notifications': [],
  '/notifications/unread-count': { unreadCount: 0 },
  '/feed': POSTS,
  '/workspaces': WORKSPACES,
  '/workspaces/explore': WORKSPACES,
  [`/workspaces/${WORKSPACE}`]: WORKSPACE_DETAILS,
  [`/workspaces/${WORKSPACE}/discussions`]: POSTS,
  '/workspaces/topics': [],
  '/feed/stats': { totalPosts: 12, unansweredCount: 12 },
  '/work-chat/conversations': NAMES.map((name, index) => conversation(index, name)),
  '/search': {
    posts: Array.from({ length: 12 }, (_, index) => ({
      id: `hit-${index}`, workspaceId: WORKSPACE, workspaceName: 'Cơ sở dữ liệu', title: `Kết quả số ${index + 1}`,
      snippet: 'Khi nào nên dùng B-Tree thay vì Hash index?', resolved: false, createdAt: '2026-12-01T00:00:00Z',
      replyCount: 2,
    })),
    documents: [],
  },
};

/** Mocks every API and blocks remote resources and sockets. */
export async function installPageHeaderScenario(page: Page): Promise<void> {
  await page.addInitScript(() => localStorage.setItem('unichat.has-session', '1'));
  await page.routeWebSocket('**/*', (socket) => socket.close());
  await page.route('**/*', async (route) => {
    const address = new URL(route.request().url());
    if (address.pathname.startsWith('/api/')) {
      const path = address.pathname.replace('/api/v1', '');
      await route.fulfill({ json: ANSWERS[path] ?? postAnswer(path, route.request().postDataJSON() as { body?: string } | null) ?? (path.startsWith('/work-chat/') ? [] : { content: [], number: 0, size: 20, totalElements: 0, totalPages: 0 }) });
      return;
    }
    if (['127.0.0.1', 'localhost'].includes(address.hostname) && address.port === '5173') { await route.continue(); return; }
    await route.abort();
  });
}
