import { expect, test } from '@playwright/test';

import { WORKSPACE, installPageHeaderScenario } from './fixtures/page-headers';

import type { Page } from '@playwright/test';

const POSTS = 20;
/** One grey pixel: square, so at the card's width it is far taller than the preview. */
const PICTURE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNsaGj4DwAFhAKAjM1mJgAAAABJRU5ErkJggg==', 'base64');

/** Every third post carries a picture. */
function post(index: number): unknown {
  return {
    id: `p${index}`, workspaceId: WORKSPACE, workspaceName: 'Cơ sở dữ liệu', authorId: 'u2', authorName: 'Minh Anh',
    authorAvatar: null, title: `Câu hỏi số ${index}`, body: 'Khi nào nên dùng B-Tree?', label: 'QUESTION', voteScore: 0,
    replyCount: 2, reactions: { counts: {}, total: 0, myReaction: null }, backgroundKey: null, acceptedReplyId: null,
    isBookmarked: false, createdAt: '2026-12-01T00:00:00Z',
    attachments: index % 3 === 0 ? [{
      id: `a${index}`, kind: 'IMAGE', originalName: 'anh.png', mediaType: 'image/png', byteSize: 70, documentId: null,
      aiSummary: null, summaryState: 'NONE',
    }] : [],
  };
}

async function openFeed(page: Page): Promise<void> {
  await installPageHeaderScenario(page);
  await page.route(/\/api\/v1\/feed\?/, (route) => route.fulfill({ json: {
    content: Array.from({ length: POSTS }, (_, index) => post(index + 1)), number: 0, totalElements: POSTS, totalPages: 1,
  } }));
  await page.route(/\/attachments\/a\d+/, (route) => route.fulfill({ contentType: 'image/png', body: PICTURE }));
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto('/feed');
  await expect(page.locator('.feed-card')).toHaveCount(POSTS, { timeout: 15_000 });
}

test('should keep the page the same height while posts with pictures are scrolled to', async ({ page }) => {
  await openFeed(page);
  await expect(page.locator('img.post-attachments__image')).toHaveCount(6);
  const height = (): Promise<number> => page.locator('main').evaluate((main) => main.scrollHeight);
  const resting = await height();

  for (const share of [0.25, 0.5, 0.75, 1]) {
    await page.locator('main').evaluate((main, part) => { main.scrollTop = main.scrollHeight * part; }, share);
    await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
    expect(await height()).toBe(resting);
  }
  for (const picture of await page.locator('img.post-attachments__image').all()) {
    expect((await picture.boundingBox())?.height).toBe(220);
  }
});

test('should not animate a card the pointer passes over, which repaints the column while scrolling', async ({ page }) => {
  await openFeed(page);
  const card = page.locator('.feed-card').first();
  const resting = await card.evaluate((element) => getComputedStyle(element).boxShadow);

  await card.hover({ position: { x: 300, y: 60 } });

  // The ring is there at once, with nothing left running.
  expect(await card.evaluate((element) => getComputedStyle(element).boxShadow)).not.toBe(resting);
  expect(await card.evaluate((element) => element.getAnimations().length)).toBe(0);
});

for (const width of [900, 1280, 1700]) {
  test(`should hold the title band and the side columns still while the posts scroll at ${width}px`, async ({ page }) => {
    await openFeed(page);
    await page.setViewportSize({ width, height: 800 });
    const tops = (): Promise<number[]> => page
      .locator('.feed-header__row, .feed-header__search, .feed-header button, .feed-page__scopes, .feed-sidebar')
      .evaluateAll((parts) => parts.filter((part) => part.checkVisibility()).map((part) => part.getBoundingClientRect().top));
    const resting = await tops();
    expect(resting.length).toBeGreaterThanOrEqual(4);

    // The first few pixels are where a band that sticks late would move.
    for (const top of [3, 8, 16, 60, 900, 10, 0]) {
      await page.locator('main').evaluate((main, to) => { main.scrollTop = to; }, top);
      expect(await tops()).toEqual(resting);
    }
  });
}
