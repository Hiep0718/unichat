import { expect, test } from '@playwright/test';

import { WORKSPACE, installPageHeaderScenario } from './fixtures/page-headers';

import type { Locator, Page } from '@playwright/test';

const SCREENSHOTS = process.env.HEADER_SCREENSHOTS;
const PAGE_SIZE = 20;
const START = Date.UTC(2026, 10, 1, 8);
const DAY = 86_400_000;

/** A page of one-a-day messages, newest first; page 1 is the one before page 0. */
function messages(page: number): unknown[] {
  return Array.from({ length: PAGE_SIZE }, (_, index) => {
    const number = (2 - page) * PAGE_SIZE - index;
    return {
      id: `m${number}`, conversationId: 'c0', senderId: 'u1', senderName: 'Trần Đức', body: `Tin nhắn số ${number}`,
      mine: number % 2 === 0, createdAt: new Date(START + number * DAY).toISOString(), attachments: [],
    };
  });
}

/** The newest thing in the conversation, answered after its messages. */
const CALL = {
  id: 'call-1', outgoing: false, media: 'AUDIO', status: 'MISSED', talkSeconds: 0,
  startedAt: new Date(START + 50 * DAY).toISOString(),
};

async function installThread(page: Page): Promise<void> {
  await installPageHeaderScenario(page);
  await page.route(/\/work-chat\/conversations\/c\d\/messages/, async (route) => {
    const address = new URL(route.request().url());
    await route.fulfill({ json: address.pathname.includes('/c0/') ? messages(Number(address.searchParams.get('page'))) : [] });
  });
  await page.route(/\/conversations\/c0\/calls/, async (route) => {
    await new Promise((done) => { setTimeout(done, 400); });
    await route.fulfill({ json: { content: [CALL] } });
  });
}

const fromEnd = (scroller: Locator): Promise<number> => scroller.evaluate(
  (box) => Math.round(box.scrollHeight - box.scrollTop - box.clientHeight));

test('should open a conversation on its latest call and keep the place when older messages load', async ({ page }) => {
  await installThread(page);
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.goto('/work-chat');
  await page.getByText('Trần Đức').first().click();

  const scroller = page.locator('.message-thread__messages');
  await expect(page.getByText('Cuộc gọi nhỡ')).toBeInViewport({ ratio: 1 });
  expect(await fromEnd(scroller)).toBeLessThanOrEqual(1);
  if (SCREENSHOTS) await page.screenshot({ path: `${SCREENSHOTS}/thread-open.png` });

  await scroller.evaluate((box) => { box.scrollTop = 0; });
  await expect(page.getByText('Tin nhắn số 21', { exact: true })).toBeInViewport();
  await page.getByRole('button', { name: 'Xem tin cũ hơn' }).click();

  await expect(page.getByText('Tin nhắn số 1', { exact: true })).toBeAttached();
  await expect(page.getByText('Tin nhắn số 21', { exact: true })).toBeInViewport();
});

test('should keep the message box as wide as the thread after a visit to the AI assistant', async ({ page }) => {
  await installThread(page);
  await page.setViewportSize({ width: 1700, height: 900 });
  // Styles stay loaded after their page is left, so the order of visits matters.
  await page.goto(`/workspaces/${WORKSPACE}/chat`);
  await expect(page.locator('.chat-composer')).toBeAttached({ timeout: 15_000 });
  await page.locator('.side-nav a[href="/work-chat"]').click();
  await page.mouse.move(1400, 450);
  await page.getByText('Trần Đức').first().click();

  const form = page.locator('form', { has: page.getByRole('button', { name: 'Gửi', exact: true }) });
  await expect(form).toBeVisible();
  if (SCREENSHOTS) await page.screenshot({ path: `${SCREENSHOTS}/thread-after-ai.png` });

  const [formWidth, threadWidth] = await Promise.all(
    [form, page.locator('.message-thread')].map((box) => box.evaluate((element) => element.clientWidth)));
  expect(formWidth).toBe(threadWidth);
});
