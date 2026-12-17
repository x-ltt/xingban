import { expect, test, type Page } from '@playwright/test';
import { fresh, prepareOffline } from './helpers';

const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('离线开船、发现朋友，暂停立即取消靠岸，继续后由孩子重新选择', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fresh(page);
  await prepareOffline(page);
  await context.setOffline(true);
  await link(page, '去小岛玩').click();
  await button(page, '探索设置').click();
  await button(page, '经典地图').click();
  await expect(page.locator('.sea.tall')).toBeVisible();
  const vessel = page.locator('.vessel');
  const initial = await vessel.getAttribute('style');
  await button(page, '点海面开船').focus();
  await page.keyboard.press('Enter');
  await expect(vessel).not.toHaveAttribute('style', initial!);
  await button(page, '和小海龟打招呼').click();
  await expect(button(page, '和小丑鱼打招呼')).toBeVisible();
  await link(page, '在家里').click();
  await button(page, '暂停').click();
  await expect(page.getByText('好，先停在这里。')).toBeVisible();
  await page.waitForTimeout(600);
  expect(page.url()).not.toContain('place=');
  await button(page, '继续').click();
  await link(page, '歇一歇').click();
  await expect(page.getByRole('heading', { name: '歇一歇', exact: true })).toBeVisible();
});

test('窄横屏和海豚打招呼不会滚走邀请，回地图时船停在刚离开的码头', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await fresh(page);
  await link(page, '去小岛玩').click();
  await button(page, '探索设置').click();
  await button(page, '经典地图').click();
  const boat = page.locator('.vessel');
  await expect(page.locator('.sea.strip')).toBeVisible();
  const start = await boat.getAttribute('style');
  await button(page, '和小海豚打招呼').click();
  await expect(page.locator('.invitation')).toBeInViewport({ ratio: 1 });
  await link(page, '一起玩').click();
  await link(page, '回地图').click();
  await expect(page.locator('.sea.strip')).toBeVisible();
  await expect(boat).not.toHaveAttribute('style', start!);
  const dock = await boat.boundingBox();
  expect(dock!.x).toBeGreaterThan(400);
});

test('海龟的邀请打开对应航线，不替孩子说话，减少动效时也可用', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fresh(page);
  await link(page, '去小岛玩').click();
  await button(page, '探索设置').click();
  await button(page, '经典地图').click();
  await button(page, '和小海龟打招呼').click();
  await button(page, '小海龟想歇一歇 · 去看看 →').click();
  await expect(button(page, '想歇一歇')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ty-child-words')).toHaveCount(0);
  await link(page, '地图上看').click();
  await expect(page.locator('.shore.marked')).toHaveCount(4);
});

test('从表达航线进入地图和故事，再回到同主题；试说不带回家长端', async ({ page }) => {
  await fresh(page);
  await link(page, '去小岛玩').click();
  await button(page, '探索设置').click();
  await button(page, '经典地图').click();
  await link(page, '航线').click();
  await button(page, '一起做').click();
  await link(page, '地图上看').click();
  await expect(page.locator('.shore.marked')).toHaveCount(2);
  await expect(page.locator('.shore')).toHaveCount(4);
  await link(page, '一起玩').click();
  await expect(page.locator('.related-words').first()).toBeVisible();
  await link(page, '回地图').click();
  await button(page, '收起航线').click();
  await expect(page.locator('.shore.marked')).toHaveCount(0);
  await link(page, '航线').click();
  await link(page, '看故事').first().click();
  await button(page, '去长椅').click();
  await link(page, '还有哪里能用？').click();
  await expect(button(page, '想歇一歇')).toHaveAttribute('aria-pressed', 'true');
  await button(page, '试一试').first().click();
  await expect(page.locator('.ty-child-words')).toContainText('站得有点累');
  await expect(page.getByText(/刚才是在示范或练习/)).toBeVisible();
  await button(page, '结束，回家庭').click();
  await expect(page.locator('body')).not.toContainText('站得有点累');
});

test('家长关联图从情境说明回到真实课程', async ({ page }) => {
  await page.goto('/#/family/courses');
  await page.getByRole('link', { name: /生活关联图/ }).click();
  await button(page, '请人帮忙').click();
  await expect(page.locator('.paths article').first()).toContainText('拉链卡住');
  await link(page, '换个人也能表达').click();
  await expect(page.getByRole('heading', { name: '换个人也能表达' })).toBeVisible();
  await expect(button(page, '做成步骤卡')).toBeVisible();
});
