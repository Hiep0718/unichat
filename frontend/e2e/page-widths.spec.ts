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

test('should keep the quick-access cards no taller than the cards of the full list', async ({ page }) => {
  await installPageHeaderScenario(page);
  await open(page, 'workspaces', 1700);

  const heights = await page.evaluate(() => ['.recent-section__grid', '.workspace-grid'].map((grid) => (
    document.querySelector(`${grid} .workspace-card`)?.getBoundingClientRect().height ?? 0)));

  expect(heights[0]).toBeGreaterThan(0);
  expect(heights[0]).toBeLessThanOrEqual(heights[1] ?? 0);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`should write a card's weekly activity in light green over its picture in the ${colorScheme} theme`, async ({ page }) => {
    await installPageHeaderScenario(page);
    await page.emulateMedia({ colorScheme });
    await open(page, 'workspaces', 1440);

    // Dark green here could not be read: the picture is dark in both themes.
    await expect(page.locator('.workspace-card__live').first()).toHaveCSS('color', 'rgb(134, 239, 172)');
  });
}
