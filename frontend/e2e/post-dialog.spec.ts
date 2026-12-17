import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { WORKSPACE, installPageHeaderScenario } from './fixtures/page-headers';

import type { Locator, Page } from '@playwright/test';

const SCREENSHOTS = process.env.DIALOG_SCREENSHOTS;
const FIRST_POST = `/feed/posts/55555555-5555-4555-8555-000000000001?workspaceId=${WORKSPACE}`;

async function shoot(page: Page, name: string): Promise<void> {
  if (SCREENSHOTS) await page.screenshot({ path: `${SCREENSHOTS}/${name}.png` });
}

async function open(page: Page, path: string, width = 1440): Promise<void> {
  await installPageHeaderScenario(page);
  if (SCREENSHOTS) await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.continue());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width, height: 800 });
  await page.goto(path);
}

const post = (page: Page): Locator => page.getByRole('dialog', { name: 'Bài viết của Minh Anh' });
const card = (page: Page, title: string): Locator => page.locator('.feed-card').filter({ hasText: title });
const scrolled = (page: Page): Promise<number> => page.locator('main').evaluate((main) => main.scrollTop);

for (const [list, path] of [['Bảng tin', '/feed?sort=MINE'], ['a Workspace', `/workspaces/${WORKSPACE}/discussions`]] as const) {
  test(`should raise a post over ${list} and give the reader back their place`, async ({ page }) => {
    // Arrange: halfway down the list.
    await open(page, path);
    const comments = card(page, 'Câu hỏi số 6').getByRole('button', { name: '2 bình luận' });
    await comments.scrollIntoViewIfNeeded({ timeout: 15_000 });
    const place = await scrolled(page);
    expect(place).toBeGreaterThan(0);

    // Act
    await comments.click();

    // Assert: the post is up, ready to be commented on, with the list behind it.
    await expect(post(page).getByRole('heading', { name: 'Câu hỏi số 6' })).toBeVisible();
    await expect(post(page).getByPlaceholder('Viết bình luận…')).toBeFocused();
    await expect(post(page).getByText('Bình luận số 1', { exact: true })).toBeVisible();
    await expect(card(page, 'Câu hỏi số 6')).toBeVisible();
    await shoot(page, list === 'Bảng tin' ? 'feed' : 'workspace');

    // Act
    await post(page).getByRole('button', { name: 'Đóng bài viết' }).click();

    // Assert
    await expect(post(page)).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`${path.replace('?', '\\?')}$`));
    expect(await scrolled(page)).toBe(place);
    await expect(comments).toBeFocused();
  });
}

test('should show the post at once and fetch its comments without waiting for it', async ({ page }) => {
  // Arrange: a server that does not answer for the post.
  await open(page, '/feed');
  const asked: string[] = [];
  await page.route(/\/discussions\/[0-9a-f-]{36}$/, () => { asked.push('post'); });
  await page.route(/\/discussions\/[0-9a-f-]{36}\/replies$/, (route) => { asked.push('replies'); return route.fallback(); });
  const comments = card(page, 'Câu hỏi số 2').getByRole('button', { name: /bình luận/ });

  // Act, Assert: resting on the button is enough to ask for the comments.
  await comments.hover();
  await expect.poll(() => asked).toEqual(['replies']);

  // Act
  await comments.click();

  // Assert: everything is there, with the comments asked for once.
  await expect(post(page).getByRole('heading', { name: 'Câu hỏi số 2' })).toBeVisible();
  await expect(post(page).getByText('Bình luận số 1', { exact: true })).toBeVisible();
  await expect(post(page).getByPlaceholder('Viết bình luận…')).toBeFocused();
  expect(asked.filter((what) => what === 'replies')).toHaveLength(1);
  expect(asked).toContain('post');
});

test('should not move the post when its comments arrive', async ({ page }) => {
  await open(page, '/feed');
  let answer: () => void = () => undefined;
  const held = new Promise<void>((resolve) => { answer = resolve; });
  await page.route(/\/replies$/, async (route) => { await held; await route.fallback(); });
  await card(page, 'Câu hỏi số 2').getByRole('button', { name: /bình luận/ }).click();
  await expect(post(page).getByRole('status', { name: 'Đang tải bình luận' })).toBeVisible();
  await shoot(page, 'waiting');
  const before = (await post(page).boundingBox())!;

  answer();
  await expect(post(page).getByText('Bình luận số 1', { exact: true })).toBeVisible();

  const after = (await post(page).boundingBox())!;
  expect([after.x, after.y, after.width]).toEqual([before.x, before.y, before.width]);
});

for (const [list, path] of [['Bảng tin', '/feed'], ['a Workspace', `/workspaces/${WORKSPACE}/discussions`]] as const) {
  for (const width of [1280, 1536, 1920]) {
    test(`should rise over its card on ${list} at ${width}px`, async ({ page }) => {
      await open(page, path, width);
      const source = card(page, 'Câu hỏi số 2');
      await source.getByRole('button', { name: /bình luận/ }).click();
      await expect(post(page)).toBeVisible();
      await shoot(page, `place-${list === 'Bảng tin' ? 'feed' : 'workspace'}-${width}`);

      const [from, to] = [(await source.boundingBox())!, (await post(page).boundingBox())!];

      expect(Math.abs(from.x - to.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(from.width - to.width)).toBeLessThanOrEqual(1);

      // Follows the column when the window changes size.
      await page.setViewportSize({ width: width - 120, height: 800 });
      await expect.poll(async () => {
        const [card2, post2] = [(await source.boundingBox())!, (await post(page).boundingBox())!];
        return Math.abs(card2.x - post2.x) + Math.abs(card2.width - post2.width);
      }).toBeLessThanOrEqual(1);
    });
  }
}

test('should show a new comment in the thread and on the card', async ({ page }) => {
  await open(page, '/feed');
  await card(page, 'Câu hỏi số 2').getByRole('button', { name: /bình luận/ }).click();
  await expect(post(page).getByText('Bình luận số 1', { exact: true })).toBeVisible();

  await post(page).getByPlaceholder('Viết bình luận…').fill('Khi cần truy vấn theo khoảng.');
  await post(page).getByRole('button', { name: 'Gửi bình luận' }).click();

  await expect(post(page).getByText('Khi cần truy vấn theo khoảng.')).toBeInViewport({ ratio: 1 });
  await page.goBack();
  await expect(post(page)).toBeHidden();
  await expect(card(page, 'Câu hỏi số 2').getByRole('button', { name: '13 bình luận' })).toBeVisible();
});

test('should close on Escape or a press beside it, but not while a comment is written', async ({ page }) => {
  await open(page, '/feed');
  const title = card(page, 'Câu hỏi số 2').getByRole('button', { name: 'Câu hỏi số 2' });
  await title.click();
  const box = post(page).getByPlaceholder('Viết bình luận…');
  await box.fill('Đang viết dở');

  await page.mouse.click(100, 400);
  await expect(box).toHaveValue('Đang viết dở');
  await box.press('Escape');
  await expect(box).toHaveValue('Đang viết dở');
  await page.keyboard.press('Escape');
  await expect(post(page)).toBeHidden();

  await title.click();
  await expect(post(page)).toBeVisible();
  await page.mouse.click(100, 400);
  await expect(post(page)).toBeHidden();
  await expect(page).toHaveURL(/\/feed$/);
});

test('should keep the keyboard inside the post', async ({ page }) => {
  await open(page, '/feed');
  await card(page, 'Câu hỏi số 2').getByRole('button', { name: 'Câu hỏi số 2' }).click();
  await expect(post(page).getByText('Bình luận số 12')).toBeAttached();

  for (const key of ['Shift+Tab', 'Tab', 'Tab']) {
    await page.keyboard.press(key);
    expect(await post(page).evaluate((dialog) => dialog.contains(document.activeElement))).toBe(true);
  }
});

test('should open a shared link over Bảng tin, and close onto it', async ({ page }) => {
  await open(page, FIRST_POST);
  await expect(post(page).getByRole('heading', { name: 'Câu hỏi số 1' })).toBeVisible({ timeout: 15_000 });
  await expect(card(page, 'Câu hỏi số 2')).toBeVisible();

  await page.keyboard.press('Escape');

  await expect(page).toHaveURL(/\/feed$/);
});

test('should bring a visitor back to the post after signing in', async ({ page }) => {
  await installPageHeaderScenario(page);
  await page.addInitScript(() => localStorage.removeItem('unichat.has-session'));
  await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ status: 401, json: { status: 401 } }));

  await page.goto(FIRST_POST);

  await expect(page).toHaveURL(/\/login\?/, { timeout: 15_000 });
  expect(decodeURIComponent(new URL(page.url()).search)).toContain('/feed/posts/55555555');
});

for (const width of [320, 390, 768, 1440]) {
  test(`should fit the screen and keep the comment box in reach at ${width}px`, async ({ page }) => {
    await open(page, '/feed', width);
    await card(page, 'Câu hỏi số 2').getByRole('button', { name: /bình luận/ }).click();
    await expect(post(page).getByText('Bình luận số 1', { exact: true })).toBeVisible();

    const box = (await post(page).boundingBox())!;

    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y + box.height).toBeLessThanOrEqual(800);
    await expect(post(page).getByRole('button', { name: 'Gửi bình luận' })).toBeInViewport({ ratio: 1 });
    expect(await page.locator('.post-dialog__scroll').evaluate((area) => area.scrollWidth - area.clientWidth)).toBe(0);
    await shoot(page, `post-${width}`);
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`should be accessible on the ${theme} theme`, async ({ page }) => {
    await open(page, '/feed');
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await card(page, 'Câu hỏi số 2').getByRole('button', { name: 'Câu hỏi số 2' }).click();
    await expect(post(page).getByText('Bình luận số 1', { exact: true })).toBeVisible();
    await shoot(page, `theme-${theme}`);

    const { violations } = await new AxeBuilder({ page }).include('.post-dialog').analyze();

    expect(violations.map((violation) => `${violation.id}: ${violation.nodes[0]?.html}`)).toEqual([]);
  });
}
