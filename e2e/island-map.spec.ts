import { expect, test, type Page } from '@playwright/test';
import { fresh, prepareOffline, shot } from './helpers';

const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('离线小岛地图与清单都能找到全部活动，键盘进出故事', async ({ page, context }, info) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await fresh(page);
  await prepareOffline(page);
  await context.setOffline(true);
  await page.reload();
  await page.locator('.ty-welcome img').evaluate((img: HTMLImageElement) => img.decode());
  await link(page, '去小岛玩').click();
  await button(page, '探索设置').click();
  await button(page, '经典地图').click();
  const map = page.getByRole('navigation', { name: '生活小岛' });
  await expect(map.getByRole('link')).toHaveCount(4);
  const current = page.locator('.island a:is([aria-current="true"],[aria-current="page"])');
  await expect(current).toHaveText(['地图']);
  const atlas = await map
    .locator('.scenery')
    .first()
    .evaluate(async (el) => {
      const img = new Image();
      img.src = getComputedStyle(el).backgroundImage.slice(5, -2);
      await img.decode();
      return img.naturalWidth;
    });
  expect(atlas).toBeGreaterThan(0);
  const controls = await button(page, '暂停').boundingBox();
  for (const name of ['在家里', '安排变了', '歇一歇', '一起玩']) {
    const box = await link(page, name).boundingBox();
    expect(box!.y + box!.height).toBeLessThan(controls!.y);
  }
  await shot(page, info, 'islands-offline');
  const entries = () =>
    page.locator('.collection a').evaluateAll((nodes) =>
      nodes.map((node) => {
        const url = new URL((node as HTMLAnchorElement).href);
        return url.hash.replace(/[&?](view=list|place=\w+)/g, '');
      }),
    );
  const all = await entries();
  expect(all.length).toBeGreaterThanOrEqual(25);
  const byIsland: string[] = [];
  for (const name of ['在家里', '一起玩', '歇一歇', '安排变了']) {
    await link(page, name).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    byIsland.push(...(await entries()));
    if (name !== '安排变了') await link(page, '回地图').click();
  }
  expect(byIsland.sort()).toEqual(all.sort());
  await page.getByRole('link', { name: /体育课换地方了/ }).click();
  await button(page, '看走廊的通知').click();
  await button(page, '暂停').click();
  await expect(button(page, '收进我的卡片')).toBeHidden();
  await button(page, '继续').click();
  await expect(button(page, '收进我的卡片')).toBeVisible();
  await link(page, '回小岛').click();
  await link(page, '回地图').click();
  await link(page, '清单').click();
  await expect(map).toHaveCount(0);
  await expect(current).toHaveText(['清单']);
  expect((await entries()).sort()).toEqual(all);
  await expect(page.getByRole('navigation', { name: '家庭主导航' })).toHaveCount(0);
});

test('继续时保留本次点选，拒绝或清除后不再恢复，分享只带最后主动出示的选择', async ({ page }) => {
  await fresh(page);
  await button(page, '给孩子选').click();
  const words = page.locator('.ty-child-words');
  await button(page, '一起玩').click();
  await button(page, '暂停').click();
  await expect(words).toHaveText('我想停一下。');
  await button(page, '继续').click();
  await expect(words).toHaveText('一起玩');
  await button(page, '暂停').click();
  await button(page, '我不想').click();
  await button(page, '继续').click();
  await expect(words).not.toHaveText('一起玩');
  await button(page, '一起玩').click();
  await button(page, '暂停').click();
  await button(page, '清除选择').click();
  await button(page, '继续').click();
  await expect(words).not.toHaveText('一起玩');
  await button(page, '休息一下').click();
  await button(page, '出示给家人').click();
  await expect(page.locator('.ty-return-words')).toHaveText('休息一下');
});

test('横屏小岛一行浏览，减少动效后无入场动画，求助立即可见', async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await fresh(page);
  await link(page, '去小岛玩').click();
  await button(page, '探索设置').click();
  await button(page, '经典地图').click();
  const map = page.getByRole('navigation', { name: '生活小岛' });
  await expect(map).toBeVisible();
  await expect(page.locator('.shelf')).toHaveCSS('animation-name', 'none');
  const row = await map.getByRole('link').evaluateAll((nodes) =>
    nodes.map((node) => {
      const { top, bottom } = node.getBoundingClientRect();
      return { top, bottom };
    }),
  );
  expect(row).toHaveLength(4);
  expect(Math.max(...row.map((box) => box.top))).toBeLessThan(Math.min(...row.map((box) => box.bottom)));
  expect(Math.max(...row.map((box) => box.bottom))).toBeLessThan(
    (await button(page, '求助').boundingBox())!.y,
  );
  await button(page, '求助').click();
  await expect(page.locator('.ty-child-words')).toHaveText('可以帮帮我吗？');
  await expect(page.locator('.ty-child-words')).toBeInViewport({ ratio: 1 });
});

test('经典地图靠岸时旋转屏幕，保留孩子刚选的目的地', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await fresh(page);
  await link(page, '去小岛玩').click();
  await button(page, '探索设置').click();
  await button(page, '经典地图').click();
  await expect(page.locator('.sea.tall')).toBeVisible();
  await link(page, '安排变了').press('Enter');
  await expect(page.locator('.sea.sailing')).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.getByRole('heading', { name: '安排变了', exact: true })).toBeVisible();
});
