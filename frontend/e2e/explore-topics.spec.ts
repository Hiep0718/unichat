import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { EXPLORE_TOPICS, installExploreScenario } from './fixtures/explore-topics';

import type { Locator, Page } from '@playwright/test';
import type { ExploreScenario } from './fixtures/explore-topics';

const SCREENSHOTS = process.env.EXPLORE_SCREENSHOTS;

interface Explore {
  readonly scenario: ExploreScenario;
  readonly row: Locator;
  readonly more: Locator;
  readonly panel: Locator;
}

async function openExplore(page: Page, width: number): Promise<Explore> {
  const scenario = await installExploreScenario(page);
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/workspaces');
  await page.locator('.dashboard-tab', { hasText: 'Khám phá' }).click({ timeout: 15_000 });
  const row = page.getByRole('group', { name: 'Lọc theo chủ đề' });
  await expect(row).toBeVisible();
  return {
    scenario,
    row,
    more: row.getByRole('button', { name: /chủ đề khác/ }),
    panel: page.getByRole('group', { name: 'Chủ đề khác' }),
  };
}

async function shoot(page: Page, name: string): Promise<void> {
  if (SCREENSHOTS) await page.screenshot({ path: `${SCREENSHOTS}/${name}.png` });
}

/** Every button on the row sits on one line, inside the row. */
async function expectOneLine(row: Locator): Promise<void> {
  const fits = () => row.evaluate((element) => {
    const edge = element.getBoundingClientRect();
    const boxes = Array.from(element.children, (child) => child.getBoundingClientRect());
    return boxes.every((box) => box.top === boxes[0]?.top && box.right <= edge.right + 0.5);
  });
  await expect.poll(fits).toBe(true);
}

for (const width of [320, 390, 768, 1280, 1440]) {
  test(`should keep the topics on one line at ${width}px`, async ({ page }) => {
    const { row, more, panel } = await openExplore(page, width);

    await expectOneLine(row);
    const hidden = EXPLORE_TOPICS.length - (await row.locator('.topic-filter__count').count());
    await expect(more).toContainText(`${hidden} chủ đề khác`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await shoot(page, `explore-${width}`);

    await more.click();
    await expect(panel.getByRole('button')).toHaveCount(hidden);
    await shoot(page, `explore-${width}-open`);
  });

  test(`should keep the longest topic usable once chosen at ${width}px`, async ({ page }) => {
    const { row, more, panel, scenario } = await openExplore(page, width);

    await more.click();
    await panel.getByRole('button', { name: /Tâm lý và phát triển bản thân/ }).click();

    const chosen = row.getByRole('button', { pressed: true });
    await expect(chosen).toContainText('Tâm lý');
    const label = chosen.locator('.topic-filter__label');
    expect((await label.boundingBox())?.width).toBeGreaterThan(50);
    await expectOneLine(row);
    await expect.poll(() => scenario.requestedTopics.at(-1)).toBe('PSYCHOLOGY');
    await shoot(page, `explore-${width}-chosen`);

    await chosen.click();
    await expect(row.getByRole('button', { name: 'Tất cả' })).toHaveAttribute('aria-pressed', 'true');
  });
}

test('should open the panel clear of the bottom bar on a phone', async ({ page }) => {
  const { more, panel } = await openExplore(page, 390);

  await more.click();

  const bar = page.getByRole('navigation', { name: 'Điều hướng di động' });
  await expect(bar).toBeVisible();
  const bottomOf = async (target: Locator) => {
    const box = await target.boundingBox();
    return (box?.y ?? 0) + (box?.height ?? 0);
  };
  await expect.poll(async () => (await bottomOf(panel)) <= ((await bar.boundingBox())?.y ?? 0)).toBe(true);
});

test('should not move the cards when the panel opens', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { more, panel } = await openExplore(page, 1280);
  const grid = page.locator('.explore-grid');
  await expect(grid).toBeVisible();
  const before = await grid.boundingBox();

  await more.click();

  await expect(panel).toBeVisible();
  expect(await grid.boundingBox()).toEqual(before);
});

test('should refit the row when the window is resized', async ({ page }) => {
  const { row } = await openExplore(page, 1280);
  const counts = row.locator('.topic-filter__count');
  const wide = await counts.count();

  await page.setViewportSize({ width: 700, height: 900 });

  await expect.poll(() => counts.count()).toBeLessThan(wide);
  await expectOneLine(row);
});

for (const theme of ['light', 'dark'] as const) {
  test(`should have no accessibility violations with the panel open in ${theme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    const { more, panel } = await openExplore(page, 1280);
    await more.click();
    await expect(panel).toBeVisible();
    await shoot(page, `explore-${theme}`);

    const scan = await new AxeBuilder({ page }).include('.explore-tab__filters').analyze();

    expect(scan.violations).toEqual([]);
  });
}
