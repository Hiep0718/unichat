import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { installPageHeaderScenario } from './fixtures/page-headers';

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
