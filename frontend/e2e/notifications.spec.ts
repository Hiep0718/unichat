import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { POSTS, installNotificationScenario } from './fixtures/notifications';

import type { Locator, Page } from '@playwright/test';

const SCREENSHOTS = process.env.NOTIFICATION_SCREENSHOTS;

async function shoot(page: Page, name: string): Promise<void> {
  if (SCREENSHOTS) await page.screenshot({ path: `${SCREENSHOTS}/${name}.png` });
}

async function openOnDesktop(page: Page, path = '/workspaces', width = 1280): Promise<Locator> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(path);
  await page.getByRole('button', { name: /^Thông báo/ }).click({ timeout: 15_000 });
  return page.getByRole('region', { name: 'Danh sách thông báo' });
}

async function openOnPhone(page: Page, width: number): Promise<Locator> {
  await page.setViewportSize({ width, height: 780 });
  await page.goto('/workspaces');
  await page.getByRole('button', { name: /^Mở menu/ }).click({ timeout: 15_000 });
  await page.getByRole('button', { name: /^Thông báo/ }).click();
  return page.getByRole('dialog', { name: 'Danh sách thông báo' });
}

async function expectAccessible(page: Page, selector: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).include(selector).analyze();
  expect(violations.map((violation) => `${violation.id}: ${violation.nodes[0]?.html}`)).toEqual([]);
}

test('should lead from a notification to its post and count it read', async ({ page }) => {
  await installNotificationScenario(page);
  const panel = await openOnDesktop(page);
  await expect(panel).toContainText('Minh Anh đã bình luận bài viết của bạn: “Khi nào nên dùng B-Tree thay vì Hash index?”');
  await expect(panel).toContainText('Cảm ơn bạn, mình hiểu rồi.');
  await shoot(page, 'desktop-panel');

  await panel.getByRole('link', { name: /Minh Anh/ }).click();

  await expect(page).toHaveURL(new RegExp(`/feed/posts/${POSTS.first}\\?workspaceId=`));
  await expect(page.getByRole('heading', { name: 'Bài thứ nhất' })).toBeVisible();
  await expect(panel).toBeHidden();
  // Over the page the reader was on, which comes back once the post is closed.
  await expect(page.locator('.workspace-dashboard')).toBeVisible();
  await page.getByRole('button', { name: 'Đóng bài viết' }).click();
  await expect(page).toHaveURL(/\/workspaces$/);
  await expect(page.getByRole('button', { name: 'Thông báo (2 chưa đọc)' })).toBeVisible();
});

for (const width of [768, 1280]) {
  test(`should stand clear of the open sidebar at ${width}px`, async ({ page }) => {
    await installNotificationScenario(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const panel = await openOnDesktop(page, '/workspaces', width);
    const sidebar = page.locator('.side-nav');
    await expect(sidebar).toHaveCSS('width', '260px');

    const edge = await sidebar.boundingBox();
    const box = await panel.boundingBox();

    expect((box?.x ?? 0) - ((edge?.x ?? 0) + (edge?.width ?? 0))).toBeGreaterThanOrEqual(12);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
    await shoot(page, `desktop-gap-${width}`);
  });
}

test('should lead from one post to another', async ({ page }) => {
  await installNotificationScenario(page);
  const panel = await openOnDesktop(page);
  await panel.getByRole('link', { name: /Minh Anh/ }).click();
  await expect(page.getByRole('heading', { name: 'Bài thứ nhất' })).toBeVisible();
  await page.getByRole('button', { name: 'Đóng bài viết' }).click();

  await page.getByRole('button', { name: /^Thông báo/ }).click();
  await panel.getByRole('link', { name: /Trần Quốc Bảo/ }).click();

  await expect(page.getByRole('heading', { name: 'Bài thứ hai' })).toBeVisible();
});

test('should show the new comment when the post is opened again', async ({ page }) => {
  const scenario = await installNotificationScenario(page);
  const panel = await openOnDesktop(page);
  await panel.getByRole('link', { name: /Minh Anh/ }).click();
  await expect(page.getByText('Bình luận đầu tiên')).toBeVisible();
  await page.getByRole('button', { name: 'Đóng bài viết' }).click();
  scenario.replies.push('Bình luận vừa tới');

  await page.getByRole('button', { name: /^Thông báo/ }).click();
  await panel.getByRole('link', { name: /Minh Anh/ }).click();

  await expect(page.getByText('Bình luận vừa tới')).toBeVisible();
});

test('should keep a notification whose post is gone from leading anywhere', async ({ page }) => {
  await installNotificationScenario(page);
  const panel = await openOnDesktop(page);

  await panel.getByRole('button', { name: /bạn không còn quyền xem/ }).click();

  await expect(page).toHaveURL(/\/workspaces$/);
  await expect(page.getByRole('button', { name: 'Thông báo (2 chưa đọc)' })).toBeVisible();
});

test('should offer to retry when the list does not load', async ({ page }) => {
  const scenario = await installNotificationScenario(page);
  scenario.listFails = true;
  const panel = await openOnDesktop(page);
  await expect(panel.getByRole('alert')).toContainText('Không tải được thông báo.', { timeout: 10_000 });
  await expect(panel).not.toContainText('Chưa có thông báo nào');
  await shoot(page, 'desktop-failed');

  scenario.listFails = false;
  await panel.getByRole('button', { name: 'Thử lại' }).click();

  await expect(panel.getByRole('link', { name: /Minh Anh/ })).toBeVisible();
});

test('should mark everything read', async ({ page }) => {
  await installNotificationScenario(page);
  const panel = await openOnDesktop(page);

  await panel.getByRole('button', { name: 'Đánh dấu tất cả đã đọc' }).click();

  await expect(page.getByRole('button', { name: 'Thông báo', exact: true })).toBeVisible();
});

for (const width of [320, 390, 767]) {
  test(`should open notifications from the phone menu at ${width}px`, async ({ page }) => {
    await installNotificationScenario(page);
    const sheet = await openOnPhone(page, width);

    await expect(sheet.getByRole('link', { name: /Minh Anh/ })).toBeVisible();
    const box = await sheet.boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
    // Clear of the bottom bar, whose items must not sit under the list.
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(780 - 58);
    const markAll = await sheet.getByRole('button', { name: 'Đánh dấu tất cả đã đọc' }).boundingBox();
    const close = await sheet.getByRole('button', { name: 'Đóng thông báo' }).boundingBox();
    expect((markAll?.x ?? 0) + (markAll?.width ?? 0)).toBeLessThanOrEqual(close?.x ?? 0);
    await shoot(page, `phone-${width}`);

    await sheet.getByRole('link', { name: /Minh Anh/ }).click();

    await expect(page.getByRole('heading', { name: 'Bài thứ nhất' })).toBeVisible();
    await expect(sheet).toBeHidden();
  });
}

/** Sides of the badge, its 2px ring included, that an ancestor cuts off. */
function clippedSides(badge: Element): string[] {
  const ring = 2;
  const box = badge.getBoundingClientRect();
  const clipped: string[] = [];
  for (let parent = badge.parentElement; parent; parent = parent.parentElement) {
    if (getComputedStyle(parent).overflow === 'visible') continue;
    const edge = parent.getBoundingClientRect();
    if (box.top - ring < edge.top) clipped.push(`top by ${parent.className}`);
    if (box.right + ring > edge.right) clipped.push(`right by ${parent.className}`);
  }
  return clipped;
}

test('should show the whole unread badge in the sidebar, closed and open', async ({ page }) => {
  const scenario = await installNotificationScenario(page);
  const first = scenario.stored[0]!;
  scenario.stored = Array.from({ length: 12 }, (_, index) => ({ ...first, id: `many-${index}` }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/workspaces');
  const badge = page.locator('.side-nav .notification-bell__badge');
  await expect(badge).toHaveText('9+', { timeout: 15_000 });

  expect(await badge.evaluate(clippedSides)).toEqual([]);
  await shoot(page, 'badge-closed');

  await page.locator('.side-nav').hover();
  await expect(page.locator('.side-nav')).toHaveCSS('width', '260px');
  expect(await badge.evaluate(clippedSides)).toEqual([]);
  await shoot(page, 'badge-open');
});

test('should show the unread number on the phone menu button', async ({ page }) => {
  await installNotificationScenario(page);
  await page.setViewportSize({ width: 390, height: 780 });
  await page.goto('/workspaces');

  const menu = page.getByRole('button', { name: 'Mở menu Workspace và cài đặt (3 thông báo chưa đọc)' });
  await expect(menu).toBeVisible({ timeout: 15_000 });
  await expect(menu.locator('.notification-bell__badge')).toHaveText('3');
  await shoot(page, 'phone-menu-badge');
});

for (const theme of ['light', 'dark'] as const) {
  test(`should be accessible on the ${theme} theme`, async ({ page }) => {
    await installNotificationScenario(page);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    const panel = await openOnDesktop(page);
    await expect(panel.getByRole('link', { name: /Minh Anh/ })).toBeVisible();
    await shoot(page, `desktop-${theme}`);

    await expectAccessible(page, '.notification-dropdown');
  });
}
