import type { Page, Route } from '@playwright/test';
import type { WorkspaceDto } from '../../src/features/workspaces/workspace-schema';
import type { DiscoverableTopic } from '../../src/features/workspaces/workspace-topics';

type TopicRow = readonly [name: string, label: string, icon: string, count: number];
type Band = readonly [group: string, groupLabel: string, topics: readonly TopicRow[]];

const BANDS: readonly Band[] = [
  ['TECHNICAL', 'Kỹ thuật và công nghệ', [
    ['PROGRAMMING', 'Lập trình', 'code', 4],
    ['DATABASE', 'Cơ sở dữ liệu', 'database', 1],
    ['NETWORK_SYSTEMS', 'Mạng và hệ thống', 'lan', 2],
    ['INFORMATION_SECURITY', 'An toàn thông tin', 'security', 1],
    ['DATA_SCIENCE', 'Khoa học dữ liệu', 'analytics', 2],
    ['ARTIFICIAL_INTELLIGENCE', 'Trí tuệ nhân tạo', 'smart_toy', 1],
    ['DESIGN', 'Thiết kế và sáng tạo', 'design_services', 1],
  ]],
  ['WORK', 'Công việc và tổ chức', [
    ['BUSINESS', 'Kinh tế và quản trị', 'business_center', 1],
    ['ENTREPRENEURSHIP', 'Khởi nghiệp', 'rocket_launch', 1],
    ['PROJECT_MANAGEMENT', 'Quản lý dự án', 'checklist', 2],
    ['LEADERSHIP', 'Lãnh đạo và nhân sự', 'groups', 1],
    ['REGULATIONS', 'Quy chế và hành chính', 'gavel', 1],
  ]],
  ['LIFE', 'Đời sống và nhân văn', [
    ['HEALTH', 'Sức khỏe và y học', 'medical_services', 1],
    ['PSYCHOLOGY', 'Tâm lý và phát triển bản thân', 'psychology', 1],
    ['LANGUAGES', 'Ngoại ngữ', 'translate', 1],
    ['ARTS_CULTURE', 'Nghệ thuật và văn hóa', 'palette', 1],
    ['HISTORY_SOCIETY', 'Lịch sử và xã hội', 'history_edu', 1],
  ]],
  ['GENERAL', 'Chung', [['RESEARCH', 'Đồ án và nghiên cứu', 'science', 1]]],
];

/** Every topic the simulated Core offers as a filter, in vocabulary order. */
export const EXPLORE_TOPICS: readonly DiscoverableTopic[] = BANDS.flatMap(
  ([group, groupLabel, topics]) =>
    topics.map(([name, label, icon, count]) => ({ name, label, icon, count, group, groupLabel })),
);

/** Topics the page asked the group list to be filtered by, oldest first. */
export interface ExploreScenario {
  readonly requestedTopics: (string | null)[];
}

const GROUPS: readonly WorkspaceDto[] = Array.from({ length: 6 }, (_, index) => ({
  id: `44444444-4444-4444-8444-44444444444${index}`, ownerId: 'owner-1',
  name: `Workspace ${index + 1}`, description: 'Tài liệu và thảo luận', visibility: 'PUBLIC',
  cloudAllowed: false, version: 1, userRole: null, documentCount: 3, memberCount: 5,
  recentPostCount: 1, postCount: 2, faces: [], hasCover: false, topics: [],
  createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z',
}));

const VIEWER = {
  id: 'viewer-1', email: 'viewer@example.test', displayName: 'Lê Quốc Bảo',
  systemRole: 'USER', status: 'ACTIVE',
};

function pageOf(content: readonly unknown[]): unknown {
  return { content, number: 0, size: 20, totalElements: content.length, totalPages: 1 };
}

const ANSWERS: Readonly<Record<string, unknown>> = {
  '/auth/refresh': { accessToken: 'offline-token', tokenType: 'Bearer', expiresIn: 900 },
  '/users/me': VIEWER,
  '/workspaces/topics': EXPLORE_TOPICS,
  '/workspaces/explore/topics': EXPLORE_TOPICS,
  '/workspaces/explore': pageOf(GROUPS),
  '/notifications': [],
};

async function apiRequest(route: Route, scenario: ExploreScenario): Promise<void> {
  const url = new URL(route.request().url());
  const path = url.pathname.replace('/api/v1', '');
  if (path === '/workspaces/explore') scenario.requestedTopics.push(url.searchParams.get('topic'));
  await route.fulfill({ json: ANSWERS[path] ?? pageOf([]) });
}

/** Mocks every API and blocks remote resources and sockets. */
export async function installExploreScenario(page: Page): Promise<ExploreScenario> {
  const scenario: ExploreScenario = { requestedTopics: [] };
  // Without it the app takes the visitor for signed out and never asks to refresh.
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
