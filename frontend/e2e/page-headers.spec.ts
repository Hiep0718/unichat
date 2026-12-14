import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { WORKSPACE, installPageHeaderScenario } from './fixtures/page-headers';

import type { Locator, Page } from '@playwright/test';

const SCREENSHOTS = process.env.HEADER_SCREENSHOTS;

async function shoot(page: Page, name: string): Promise<void> {
  if (SCREENSHOTS) await page.screenshot({ path: `${SCREENSHOTS}/${name}.png` });
}

async function open(page: Page, path: string, width: number): Promise<void> {
  await installPageHeaderScenario(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width, height: 800 });
  await page.goto(path);
}

async function scrollTo(page: Page, top: number): Promise<void> {
  await page.locator('main').evaluate((main, to) => { main.scrollTop = to; }, top);
}

const scrolled = (page: Page): Promise<number> => page.locator('main').evaluate((main) => main.scrollTop);

async function expectAccessible(page: Page, selector: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).include(selector).analyze();
  expect(violations.map((violation) => `${violation.id}: ${violation.nodes[0]?.html}`)).toEqual([]);
}

async function box(target: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const found = await target.boundingBox();
  if (!found) throw new Error('Expected the element to be drawn');
  return found;
}

for (const width of [360, 820, 1100, 1440]) {
  test(`should keep search and "Tạo bài viết" in reach while the feed scrolls at ${width}px`, async ({ page }) => {
    await open(page, '/feed', width);
    const compose = page.getByRole('button', { name: 'Tạo bài viết' });
    const search = page.getByRole('searchbox', { name: 'Tìm kiếm bài viết' });
    await expect(page.getByText('Câu hỏi số 12')).toBeAttached({ timeout: 15_000 });
    await shoot(page, `feed-top-${width}`);

    await scrollTo(page, 700);
    await expect.poll(() => scrolled(page)).toBeGreaterThan(400);
    await shoot(page, `feed-scrolled-${width}`);

    await expect(search).toBeInViewport({ ratio: 1 });
    await expect(compose).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    // A real click, so anything drawn over the button fails the test.
    await compose.click();
    await expect(page.getByRole('heading', { name: 'Tạo bài viết mới' })).toBeVisible();
  });
}

test('should line the search box up with the posts below it', async ({ page }) => {
  await open(page, '/feed', 1440);
  await expect(page.getByText('Câu hỏi số 12')).toBeAttached({ timeout: 15_000 });

  const search = await box(page.locator('.feed-header__search'));
  const posts = await box(page.locator('.feed-page__main'));

  expect(Math.abs(search.x - posts.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(search.width - posts.width)).toBeLessThanOrEqual(1);
  await expectAccessible(page, '.feed-header');
});

test('should show the first result of a search started halfway down', async ({ page }) => {
  await open(page, '/feed', 1280);
  await expect(page.getByText('Câu hỏi số 12')).toBeAttached({ timeout: 15_000 });
  await scrollTo(page, 700);

  await page.getByRole('searchbox', { name: 'Tìm kiếm bài viết' }).fill('B-Tree');

  await expect(page.getByText('Kết quả số 1', { exact: true })).toBeInViewport();
  expect(await scrolled(page)).toBe(0);
});

for (const width of [360, 1100, 1440]) {
  test(`should find a conversation from the list column at ${width}px`, async ({ page }) => {
    await open(page, '/work-chat', width);
    const sidebar = page.getByRole('complementary', { name: 'Danh sách trò chuyện' });
    await expect(sidebar.getByText('Trần Đức')).toBeVisible({ timeout: 15_000 });
    await shoot(page, `chat-${width}`);

    await sidebar.getByRole('searchbox').fill('thao');

    await expect(sidebar.getByRole('listitem')).toHaveCount(1);
    await expect(sidebar.getByText('Lê Thảo')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expectAccessible(page, '.conversation-sidebar');
    await sidebar.getByText('Lê Thảo').click();
    await shoot(page, `chat-found-${width}`);
  });
}

/** The parts of each post card's first lines that leave the card or cover each other. */
function crowdedHeads(page: Page): Promise<string[]> {
  return page.locator('.feed-card').evaluateAll((cards) => cards.flatMap((card) => {
    const edge = card.getBoundingClientRect();
    const parts = [...card.querySelectorAll('.group-mark, .feed-card__ws-name, .feed-card__pin, .feed-card__byline, .feed-card__status')]
      .map((part) => ({ name: part.className, box: part.getBoundingClientRect() }));
    const outside = parts.filter(({ box: b }) => b.width < 20 || b.left < edge.left || b.right > edge.right);
    const covered = parts.filter(({ box: a }, index) => parts.slice(index + 1).some(({ box: b }) => (
      a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)));
    return [...outside, ...covered].map((part) => part.name);
  }));
}

for (const width of [320, 360, 430, 600, 1280]) {
  for (const [list, path] of [['feed', '/feed'], ['workspace', `/workspaces/${WORKSPACE}/discussions`]] as const) {
    test(`should keep each ${list} card's names and status apart at ${width}px`, async ({ page }) => {
      await open(page, path, width);
      await expect(page.locator('.feed-card')).toHaveCount(12, { timeout: 15_000 });
      await shoot(page, `cards-${list}-${width}`);

      expect(await crowdedHeads(page)).toEqual([]);
    });
  }
}

for (const width of [768, 1280]) {
  for (const [list, path] of [['feed', '/feed'], ['workspace', `/workspaces/${WORKSPACE}/discussions`]] as const) {
    test(`should keep each ${list} card's names and status apart beside the open sidebar at ${width}px`, async ({ page }) => {
      await open(page, path, width);
      await expect(page.locator('.feed-card')).toHaveCount(12, { timeout: 15_000 });

      await page.mouse.move(34, 600);
      await expect.poll(async () => (await page.locator('.app-shell__main').boundingBox())?.x).toBe(260);
      await shoot(page, `cards-${list}-rail-${width}`);

      expect(await crowdedHeads(page)).toEqual([]);
    });
  }
}

for (const width of [360, 1280]) {
  test(`should keep a Workspace's "Tạo bài viết" in reach while its posts scroll at ${width}px`, async ({ page }) => {
    await open(page, `/workspaces/${WORKSPACE}/discussions`, width);
    await expect(page.locator('.feed-card')).toHaveCount(12, { timeout: 15_000 });

    await scrollTo(page, 900);
    await expect.poll(() => scrolled(page)).toBeGreaterThan(600);
    await shoot(page, `workspace-scrolled-${width}`);

    await expect(page.getByRole('searchbox', { name: 'Tìm bài viết trong Workspace' })).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Tạo bài viết' }).click();
    await expect(page.getByRole('heading', { name: /bài/i, level: 2 })).toBeVisible();
  });
}

test('should open the Workspace menu above the pinned search row', async ({ page }) => {
  // One column at this width, so the row runs under the menu.
  await open(page, `/workspaces/${WORKSPACE}/discussions`, 1000);
  await expect(page.locator('.feed-card')).toHaveCount(12, { timeout: 15_000 });
  // Scrolled just far enough for the row to pin right under the menu button.
  await page.locator('.disc-list__top').evaluate((row) => {
    const main = row.closest('main');
    const menu = document.querySelector('.group-page__menu-btn');
    if (main && menu) main.scrollTop = menu.getBoundingClientRect().top - 4;
  });

  await page.getByRole('button', { name: 'Thêm tuỳ chọn' }).click();
  await shoot(page, 'workspace-menu');

  const topmost = await page.locator('.group-page__menu').evaluate((menu) => {
    const { left, right, top, bottom } = menu.getBoundingClientRect();
    return [0.1, 0.5, 0.9].every((part) => menu.contains(
      document.elementFromPoint((left + right) / 2, top + (bottom - top) * part)));
  });
  expect(topmost).toBe(true);
});
