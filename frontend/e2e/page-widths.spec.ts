import { expect, test } from '@playwright/test';

import { WORKSPACE, installPageHeaderScenario } from './fixtures/page-headers';

import type { Page } from '@playwright/test';

const SCREENSHOTS = process.env.HEADER_SCREENSHOTS;
const GROUP_PATH = `/workspaces/${WORKSPACE}/discussions`;

/** Each page's outermost piece of content, and something that shows it has loaded. */
const PAGES = {
  feed: { path: '/feed', frame: '.feed-page__layout', loaded: '.feed-card' },
  chat: { path: '/work-chat', frame: '.work-chat', loaded: '.conversation-sidebar li' },
  workspaces: { path: '/workspaces', frame: '.all-workspaces-section', loaded: '.workspace-grid > *' },
  group: { path: GROUP_PATH, frame: '.disc-list', loaded: '.feed-card' },
} as const;

interface Edges { readonly left: number; readonly right: number; readonly width: number }

async function open(page: Page, name: keyof typeof PAGES, width: number): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width, height: 900 });
  await page.goto(PAGES[name].path);
  await expect(page.locator(PAGES[name].loaded).first()).toBeVisible({ timeout: 15_000 });
  if (SCREENSHOTS) await page.screenshot({ path: `${SCREENSHOTS}/width-${name}-${width}.png` });
}

function edges(page: Page, selector: string): Promise<Edges> {
  return page.locator(selector).first().evaluate((element) => {
    const { left, right, width } = element.getBoundingClientRect();
    return { left: Math.round(left), right: Math.round(right), width: Math.round(width) };
  });
}

/** Cards on a grid's first row, and how far the last one stops short of the grid's end. */
function firstRow(page: Page, selector: string): Promise<{ count: number; gap: number }> {
  return page.locator(selector).first().evaluate((grid) => {
    const cards = [...grid.children].map((card) => card.getBoundingClientRect());
    const row = cards.filter((card) => Math.abs(card.top - (cards[0]?.top ?? 0)) < 2);
    return { count: row.length, gap: Math.round(grid.getBoundingClientRect().right - (row.at(-1)?.right ?? 0)) };
  });
}

for (const width of [1280, 1440, 1700, 1920]) {
  test(`should start and end the four pages at the same edges at ${width}px`, async ({ page }) => {
    await installPageHeaderScenario(page);
    const found: Edges[] = [];
    for (const name of ['feed', 'chat', 'workspaces', 'group'] as const) {
      await open(page, name, width);
      found.push(await edges(page, PAGES[name].frame));
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }

    const [feed, chat, workspaces, group] = found;
    expect(chat).toEqual(feed);
    expect(workspaces).toEqual(feed);
    expect(group).toEqual(feed);
    // All the room there is beside the 68px rail, up to the shared limit.
    expect(Math.abs((feed?.width ?? 0) - Math.min(1520, width - 68 - 48))).toBeLessThanOrEqual(16);
  });

  test(`should fill each row of Workspace cards at ${width}px`, async ({ page }) => {
    await installPageHeaderScenario(page);
    await open(page, 'workspaces', width);

    expect(await firstRow(page, '.recent-section__grid')).toEqual({ count: 3, gap: 0 });
    expect(await firstRow(page, '.workspace-grid')).toEqual({ count: 4, gap: 0 });

    await page.getByRole('button', { name: 'Khám phá' }).click();
    await expect(page.locator('.explore-grid > *').first()).toBeVisible();
    if (SCREENSHOTS) await page.screenshot({ path: `${SCREENSHOTS}/width-explore-${width}.png` });
    expect((await firstRow(page, '.explore-grid')).gap).toBe(0);
  });

  test(`should keep posts short enough to read at ${width}px`, async ({ page }) => {
    await installPageHeaderScenario(page);
    for (const name of ['feed', 'group'] as const) {
      await open(page, name, width);
      expect((await edges(page, '.feed-card')).width).toBeGreaterThanOrEqual(600);
      expect((await edges(page, '.feed-card__preview')).width).toBeLessThanOrEqual(860);
    }
  });
}

test('should keep the quick-access cards near 16:9 on a wide screen', async ({ page }) => {
  await installPageHeaderScenario(page);
  await open(page, 'workspaces', 1700);

  const card = await page.locator('.recent-section__grid .workspace-card').first().boundingBox();

  expect((card?.width ?? 0) / (card?.height ?? 1)).toBeCloseTo(16 / 9, 1);
  expect(card?.height).toBeLessThanOrEqual(280);
});

for (const width of [390, 1280, 1920]) {
  test(`should end the list view with a row to create a Workspace, as tall as the others, at ${width}px`, async ({ page }) => {
    await installPageHeaderScenario(page);
    await open(page, 'workspaces', width);
    const tile = page.getByRole('button', { name: 'Tạo Workspace mới' }).last();
    const card = page.locator('.workspace-grid .workspace-card').last();
    const grid = [await card.boundingBox(), await tile.boundingBox()];
    expect(grid[1]?.height).toBeCloseTo(grid[0]?.height ?? 0, 0);

    await page.getByRole('button', { name: 'Xem dạng danh sách' }).click();

    const list = [await card.boundingBox(), await tile.boundingBox()];
    expect(list[1]?.height).toBe(list[0]?.height);
    expect(list[1]?.width).toBe(list[0]?.width);
    await tile.scrollIntoViewIfNeeded();
    if (SCREENSHOTS) await page.screenshot({ path: `${SCREENSHOTS}/list-${width}.png` });
  });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`should write a card's weekly activity in light green over its picture in the ${colorScheme} theme`, async ({ page }) => {
    await installPageHeaderScenario(page);
    await page.emulateMedia({ colorScheme });
    await open(page, 'workspaces', 1440);

    // Dark green here could not be read: the picture is dark in both themes.
    await expect(page.locator('.workspace-card__live').first()).toHaveCSS('color', 'rgb(134, 239, 172)');
  });
}

/** How tall each piece is. Post cards are left out: the icon font is blocked here, and an icon drawn as a word wraps their last row. */
function heights(page: Page): Promise<number[]> {
  return page.locator('.welcome-banner, .workspace-card, .explore-card, .cover-banner, .work-chat')
    .evaluateAll((parts) => parts.map((part) => Math.round(part.getBoundingClientRect().height)));
}

for (const width of [1280, 1440, 1700, 1920]) {
  test(`should narrow each page beside the open sidebar without moving it up or down at ${width}px`, async ({ page }) => {
    await installPageHeaderScenario(page);
    for (const name of ['feed', 'chat', 'workspaces', 'explore', 'group'] as const) {
      const target = name === 'explore' ? 'workspaces' : name;
      await page.mouse.move(width - 300, 450);
      await open(page, target, width);
      if (name === 'explore') {
        await page.getByRole('button', { name: 'Khám phá' }).click();
        await expect(page.locator('.explore-card').first()).toBeVisible();
      }
      const frame = name === 'explore' ? '.explore-grid' : PAGES[target].frame;
      const resting = await heights(page);

      await page.mouse.move(34, 600);
      await expect.poll(async () => (await page.locator('.app-shell__main').boundingBox())?.x).toBe(260);
      if (SCREENSHOTS) await page.screenshot({ path: `${SCREENSHOTS}/rail-${name}-${width}.png` });

      const { left, right } = await edges(page, frame);
      expect(left).toBeGreaterThanOrEqual(260);
      expect(right).toBeLessThanOrEqual(width);
      expect(await heights(page)).toEqual(resting);
    }
  });
}
