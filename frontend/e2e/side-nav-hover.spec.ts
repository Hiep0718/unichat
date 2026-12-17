import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

import { installWorkspacePolicyScenario, POLICY_WORKSPACE_ID } from './fixtures/workspace-ai-policy';

const RESTING = 68;
const OPEN = 260;
const SCREENSHOTS = process.env.SIDE_NAV_SCREENSHOTS;

interface Shell {
  readonly nav: Locator;
  readonly main: Locator;
}

async function openShell(page: Page, width = 1440, extraRoutes?: () => Promise<void>): Promise<Shell> {
  await installWorkspacePolicyScenario(page);
  // The shared scenario answers every unknown path with a page; this one is a list.
  await page.route(/\/api\/v1\/notifications\?/, (route) => route.fulfill({ json: [] }));
  // Routes added after the scenario win over it.
  await extraRoutes?.();
  await page.setViewportSize({ width, height: 900 });
  await page.goto(`/workspaces/${POLICY_WORKSPACE_ID}/settings`);
  const nav = page.getByRole('navigation', { name: 'Thanh điều hướng chính' });
  await expect(nav).toBeVisible();
  await page.mouse.move(width - 100, 450);
  return { nav, main: page.locator('.app-shell__main') };
}

/** The rail is this wide and the content starts exactly where it ends. */
async function expectSideBySide({ nav, main }: Shell, width: number): Promise<void> {
  await expect.poll(async () => (await nav.boundingBox())?.width).toBe(width);
  await expect.poll(async () => (await main.boundingBox())?.x).toBe(width);
}

test('should rest as an icon rail and push the content aside when it opens on hover', async ({ page }) => {
  // Arrange
  const shell = await openShell(page);
  const { nav } = shell;
  const themeIcon = nav.locator('.side-nav__item').filter({ hasText: /Nền/ }).locator('.side-nav__icon-wrap');

  // Assert: resting, only icons, and the content reserves just that width.
  await expectSideBySide(shell, RESTING);
  await expect(nav.getByText('Bảng tin')).toBeHidden();
  const restingIcon = await themeIcon.boundingBox();
  if (SCREENSHOTS) await page.screenshot({ path: `${SCREENSHOTS}/rail-resting.png` });

  // Act
  await nav.hover({ position: { x: 34, y: 300 } });

  // Assert: open with labels, icons in place, and the content moved aside so
  // the rail covers none of it.
  await expectSideBySide(shell, OPEN);
  await expect(nav.getByText('Bảng tin')).toBeVisible();
  expect((await themeIcon.boundingBox())?.x).toBe(restingIcon?.x);
  await expect(nav.getByRole('button', { name: /Thu gọn|Mở rộng thanh bên/ })).toHaveCount(0);
  if (SCREENSHOTS) await page.screenshot({ path: `${SCREENSHOTS}/rail-open.png` });

  // Act: leaving closes it again.
  await page.mouse.move(900, 450);

  // Assert: the content returns to the resting margin.
  await expectSideBySide(shell, RESTING);
});

test('should move the content aside on the narrowest desktop too', async ({ page }) => {
  const shell = await openShell(page, 768);

  await shell.nav.hover({ position: { x: 34, y: 300 } });

  await expectSideBySide(shell, OPEN);
});

test('should move the content aside when the rail opens from the keyboard', async ({ page }) => {
  const shell = await openShell(page);

  await page.keyboard.press('Tab');
  await shell.nav.getByRole('link', { name: 'Tin nhắn' }).focus();

  await expectSideBySide(shell, OPEN);
});

test('should keep the content aside while the notifications panel holds the rail open', async ({ page }) => {
  const shell = await openShell(page);
  await shell.nav.hover({ position: { x: 34, y: 300 } });
  await expectSideBySide(shell, OPEN);

  await shell.nav.getByRole('button', { name: /Thông báo/ }).click();
  await page.mouse.move(1300, 450);

  await expect(page.getByRole('region', { name: 'Danh sách thông báo' })).toBeVisible();
  await expectSideBySide(shell, OPEN);
});

test('should close both together after a destination is chosen, pointer still on the rail', async ({ page }) => {
  // Two pages of the same shell: between shells the rail is rebuilt and forgets.
  const shell = await openShell(page);
  await page.goto('/account');
  await shell.nav.hover({ position: { x: 34, y: 300 } });
  await expectSideBySide(shell, OPEN);

  await shell.nav.getByRole('link', { name: 'Workspace', exact: true }).click();
  await expect(page).toHaveURL(/\/workspaces$/);
  await page.mouse.move(30, 160);
  await page.mouse.move(34, 166);

  await expectSideBySide(shell, RESTING);
});

test('should keep the rows of the open Workspace inside its rounded frame, icons in place', async ({ page }) => {
  // Arrange
  const shell = await openShell(page);
  const { nav } = shell;
  const frame = nav.locator('.side-nav__ws-section');
  const chosen = frame.getByRole('link', { name: 'Cài đặt Workspace' });
  const icon = chosen.locator('.side-nav__icon-wrap');
  const primaryIcon = nav.locator('.side-nav__primary .side-nav__icon-wrap').first();
  await expectSideBySide(shell, RESTING);
  const restingIcon = await icon.boundingBox();

  // Act
  await nav.hover({ position: { x: 34, y: 300 } });
  await expectSideBySide(shell, OPEN);

  // Assert: the same gap on both sides and below, on the axis of the other icons.
  const outer = (await frame.boundingBox())!;
  const row = (await chosen.boundingBox())!;
  expect(row.x - outer.x).toBe(4);
  expect(outer.x + outer.width - (row.x + row.width)).toBe(4);
  expect(outer.y + outer.height - (row.y + row.height)).toBe(4);
  expect((await icon.boundingBox())?.x).toBe(restingIcon?.x);
  expect((await icon.boundingBox())?.x).toBe((await primaryIcon.boundingBox())?.x);
});

/** An 8×8 red PNG: enough for the browser to decode a real picture. */
const RED_PIXELS = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC',
  'base64',
);

test('should show the account picture in the resting rail, not an empty circle', async ({ page }) => {
  // Arrange: the signed-in person has uploaded a picture.
  const withPicture = async (): Promise<void> => {
    await page.route('**/api/v1/users/me', (route) => route.fulfill({ json: {
      id: 'owner-1', email: 'owner@example.test', displayName: 'Chủ workspace',
      systemRole: 'USER', status: 'ACTIVE', hasAvatar: true,
    } }));
    await page.route('**/api/v1/users/owner-1/avatar', (route) =>
      route.fulfill({ body: RED_PIXELS, contentType: 'image/png' }));
  };

  // Act
  const { nav } = await openShell(page, 1440, withPicture);
  await expect(nav).toHaveJSProperty('offsetWidth', RESTING);

  // Assert: the picture keeps its 32 px although the card around it is squeezed.
  const picture = nav.locator('.side-nav__user-link img.entity-avatar');
  await expect.poll(async () => (await picture.boundingBox())?.width).toBe(32);
  await expect(picture).toHaveJSProperty('naturalWidth', 8);
});
