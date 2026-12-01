import { expect, test } from '@playwright/test';

import { DIRECTORY_WORKSPACE_ID, installMemberDirectoryScenario } from './fixtures/member-directory';

test('should show a viewer who is in the group without an error or anyone’s email', async ({ page }) => {
  const scenario = await installMemberDirectoryScenario(page);
  await page.goto(`/workspaces/${DIRECTORY_WORKSPACE_ID}/members`);

  const section = page.locator('.member-section');
  await expect(section.getByText('Trần Thu Hà')).toBeVisible({ timeout: 15_000 });
  await expect(section.getByText('Chủ nhóm')).toBeVisible();
  await expect(section.getByText('(3)')).toBeVisible();
  await expect(section.getByText('Bạn', { exact: true })).toBeVisible();

  await expect(page.getByText(/Chỉ chủ sở hữu mới có quyền quản lý thành viên/)).toHaveCount(0);
  await expect(section.getByText(/@example\.test/)).toHaveCount(0);
  await expect(section.getByRole('button', { name: /Mời thành viên/ })).toHaveCount(0);
  expect(scenario.paths).not.toContain(`/api/v1/workspaces/${DIRECTORY_WORKSPACE_ID}/members`);
});

test('should let a viewer leave the group from the page menu after confirming', async ({ page }) => {
  const scenario = await installMemberDirectoryScenario(page);
  await page.goto(`/workspaces/${DIRECTORY_WORKSPACE_ID}/members`);
  await expect(page.locator('.member-section').getByText('Trần Thu Hà')).toBeVisible({ timeout: 15_000 });

  await page.getByRole('button', { name: 'Thêm tuỳ chọn' }).click();
  page.once('dialog', (confirm) => void confirm.accept());
  await page.getByRole('menuitem', { name: /Rời Workspace/ }).click();

  await expect(page).toHaveURL(/\/workspaces$/);
  expect(scenario.left).toBe(true);
});
