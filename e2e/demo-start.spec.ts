import { expect, test } from '@playwright/test';

test('手机演示说明能找到收书包活动，返回家庭后仍能打开生活清单', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/demo');
  await page.waitForURL('**/#/home');
  await page.goto('/#/about-demo');
  await page.getByRole('link', { name: '去看课程与活动' }).click();
  await expect(page.getByRole('heading', { name: '一起练一练' })).toBeVisible();
  const activity = page.locator('a[href*="/child-space/bag"]').filter({ hasText: '出门前的小准备' });
  await expect(activity).toBeVisible();
  await activity.click();
  await expect(page).toHaveURL(/child-space\/bag/);
  await page.goto('/#/about-demo');
  await page.getByRole('link', { name: '回家庭模式', exact: true }).click();
  await page.getByRole('link', { name: '生活清单', exact: true }).click();
  await expect(page).toHaveURL(/island\?view=list/);
  await expect(page.locator('.life-list')).toBeVisible();
});
