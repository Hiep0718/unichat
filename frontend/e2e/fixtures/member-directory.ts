import type { Page, Route } from '@playwright/test';
import type { WorkspaceDto } from '../../src/features/workspaces/workspace-schema';

/** Offline shared workspace opened by a member who is not its owner. */
export const DIRECTORY_WORKSPACE_ID = '33333333-3333-4333-8333-333333333333';

const VIEWER_ID = 'viewer-1';

/** Calls the page made, so a test can prove which list it asked for. */
export interface MemberDirectoryScenario {
  paths: string[];
  /** Set once the page asked to leave the group. */
  left: boolean;
}

const WORKSPACE: WorkspaceDto = {
  id: DIRECTORY_WORKSPACE_ID, ownerId: 'owner-1', name: 'Nhóm đồ án', description: '',
  visibility: 'SHARED', cloudAllowed: false, version: 1, userRole: 'VIEWER', documentCount: 0,
  memberCount: 3, recentPostCount: 0, faces: [], hasCover: false, topics: [], createdAt: '', updatedAt: '',
};

const DIRECTORY = [
  { userId: 'owner-1', displayName: 'Chủ nhóm', hasAvatar: false, avatarColor: 'navy', role: 'OWNER' },
  { userId: 'editor-1', displayName: 'Trần Thu Hà', hasAvatar: false, avatarColor: null, role: 'EDITOR' },
  { userId: VIEWER_ID, displayName: 'Lê Quốc Bảo', hasAvatar: false, avatarColor: null, role: 'VIEWER' },
];

async function json(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
}

async function apiRequest(route: Route, scenario: MemberDirectoryScenario): Promise<void> {
  const path = new URL(route.request().url()).pathname;
  const base = `/api/v1/workspaces/${DIRECTORY_WORKSPACE_ID}`;
  scenario.paths.push(path);
  if (path.endsWith('/auth/refresh')) {
    await json(route, { accessToken: 'offline-token', tokenType: 'Bearer', expiresIn: 900 }); return;
  }
  if (path.endsWith('/users/me')) {
    await json(route, { id: VIEWER_ID, email: 'viewer@example.test', displayName: 'Lê Quốc Bảo', systemRole: 'USER', status: 'ACTIVE' });
    return;
  }
  if (path === base) { await json(route, WORKSPACE); return; }
  if (path === `${base}/members/directory`) { await json(route, DIRECTORY); return; }
  if (path === `${base}/members/me` && route.request().method() === 'DELETE') {
    scenario.left = true;
    await route.fulfill({ status: 204 });
    return;
  }
  // The owner's list, refused exactly as the Core API refuses a non-owner.
  if (path === `${base}/members`) {
    await route.fulfill({ status: 403, contentType: 'application/problem+json',
      body: JSON.stringify({ title: 'Forbidden', status: 403, detail: 'Chỉ chủ sở hữu mới có quyền quản lý thành viên' }) });
    return;
  }
  if (path.endsWith('/workspaces/topics')) { await json(route, []); return; }
  await json(route, { content: [], number: 0, size: 20, totalElements: 0, totalPages: 0 });
}

/** Mocks every API and blocks remote resources and sockets. */
export async function installMemberDirectoryScenario(page: Page): Promise<MemberDirectoryScenario> {
  const scenario: MemberDirectoryScenario = { paths: [], left: false };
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
