import { expect, test } from '@playwright/test';

import { installPageHeaderScenario } from './fixtures/page-headers';

import type { Locator, Page, Route } from '@playwright/test';

const REPLIES = /\/discussions\/[0-9a-f-]{36}\/replies$/;
const ONE_REPLY = /\/discussions\/[0-9a-f-]{36}\/replies\/([^/]+)$/;

function comment(id: string, body: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id, discussionId: 'p', parentReplyId: null, authorId: 'u3', authorName: 'Trần Đức', authorAvatar: null,
    body, isAiAnswer: false, voteScore: 0, citations: [], createdAt: '2026-12-02T00:00:00Z',
    reactions: { counts: {}, total: 0, myReaction: null }, canDelete: false, ...extra,
  };
}

/** The reader's own comment with a reply under it, and someone else's beside it. */
const THREAD = [
  comment('mine', 'Bình luận của tôi', { authorId: 'viewer-1', authorName: 'Lê Quốc Bảo', canEdit: true, canDelete: true }),
  comment('under', 'Trả lời bình luận của tôi', { parentReplyId: 'mine' }),
  comment('theirs', 'Bình luận của Trần Đức'),
];

/** Opens the second post with the thread above, recording each `METHOD id` the page sends for one comment. */
async function openThread(page: Page, answer: (route: Route) => Promise<void>): Promise<string[]> {
  const sent: string[] = [];
  await installPageHeaderScenario(page);
  await page.route(REPLIES, (route) => route.fulfill({ json: THREAD }));
  await page.route(ONE_REPLY, async (route) => {
    sent.push(`${route.request().method()} ${ONE_REPLY.exec(new URL(route.request().url()).pathname)?.[1] ?? ''}`);
    await answer(route);
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/feed');
  await page.locator('.feed-card').filter({ hasText: 'Câu hỏi số 2' })
    .getByRole('button', { name: /bình luận/ }).click();
  return sent;
}

const dialog = (page: Page): Locator => page.getByRole('dialog', { name: /Bài viết của/ });
const node = (page: Page, text: string): Locator => dialog(page).locator('.reply-node').filter({ hasText: text });

test('should let a reader delete their own comment with the reply under it', async ({ page }) => {
  // Arrange
  const deleted = await openThread(page, (route) => route.fulfill({ status: 204 }));
  const own = node(page, 'Bình luận của tôi').first();
  await expect(own).toBeVisible({ timeout: 15_000 });
  await expect(node(page, 'Bình luận của Trần Đức').getByRole('button', { name: 'Xoá' })).toHaveCount(0);

  // Act
  await own.getByRole('button', { name: 'Xoá' }).click();
  const confirm = own.getByRole('group', { name: 'Xác nhận xoá bình luận' });
  await expect(confirm).toContainText('Xoá bình luận và 1 trả lời?');
  await confirm.getByRole('button', { name: 'Xoá' }).click();

  // Assert
  await expect(dialog(page).getByText('Bình luận của tôi', { exact: true })).toHaveCount(0);
  await expect(dialog(page).getByText('Trả lời bình luận của tôi')).toHaveCount(0);
  await expect(dialog(page).getByText('Bình luận của Trần Đức')).toBeVisible();
  expect(deleted).toEqual(['DELETE mine']);
});

test('should keep the comment and say why when the server refuses', async ({ page }) => {
  // Arrange
  await openThread(page, (route) => route.fulfill({
    status: 403, contentType: 'application/problem+json',
    json: { status: 403, title: 'Không có quyền truy cập', detail: 'Bạn không có quyền xoá bình luận này' },
  }));
  const own = node(page, 'Bình luận của tôi').first();
  await expect(own).toBeVisible({ timeout: 15_000 });

  // Act
  await own.getByRole('button', { name: 'Xoá' }).click();
  await own.getByRole('group', { name: 'Xác nhận xoá bình luận' }).getByRole('button', { name: 'Xoá' }).click();

  // Assert
  await expect(dialog(page).getByRole('alert')).toContainText('Không xoá được bình luận');
  await expect(dialog(page).getByText('Bình luận của tôi', { exact: true })).toBeVisible();
});

test('should let a reader edit their own comment in place and mark it edited', async ({ page }) => {
  // Arrange
  const sent = await openThread(page, (route) => route.fulfill({
    json: { ...THREAD[0], body: 'Bình luận đã sửa', editedAt: '2026-12-15T09:00:00Z' },
  }));
  const own = node(page, 'Bình luận của tôi').first();
  await expect(own).toBeVisible({ timeout: 15_000 });
  await expect(node(page, 'Bình luận của Trần Đức').getByRole('button', { name: 'Sửa' })).toHaveCount(0);

  // Act
  await own.getByRole('button', { name: 'Sửa' }).click();
  const editor = dialog(page).getByRole('form', { name: 'Sửa bình luận' });
  await expect(editor.getByRole('textbox')).toHaveValue('Bình luận của tôi');
  await editor.getByRole('textbox').fill('Bình luận đã sửa');
  await editor.getByRole('button', { name: 'Lưu' }).click();

  // Assert
  await expect(editor).toHaveCount(0);
  const edited = node(page, 'Bình luận đã sửa').first();
  await expect(edited).toContainText('đã chỉnh sửa');
  expect(sent).toEqual(['PUT mine']);
});
