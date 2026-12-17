import { test, expect } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

for (const [width, height] of [
  [667, 320],
  [844, 390],
]) {
  test('横屏首帧可画、求助不移位、全屏可退出 ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const positions = () =>
      page.locator('.island-bar button').evaluateAll((nodes) =>
        nodes.slice(0, 5).map((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return [el.textContent?.trim(), Math.round(x + width / 2), Math.round(y + height / 2)];
        }),
      );
    await page.goto('/#/family/island');
    await expect(button('求助')).toBeVisible();
    const map = await positions();
    expect(map).toHaveLength(5);
    await page.goto('/#/family/island?game=draw');
    const paper = page.locator('.draw-input');
    await expect(paper).toBeVisible();
    await expect.poll(positions).toEqual(map);
    const visibleHeight = () =>
      paper.evaluate((el) => {
        const r = el.getBoundingClientRect();
        let usable = 0;
        for (let y = Math.ceil(r.top); y < r.bottom; y++) {
          if (el.contains(document.elementFromPoint(r.x + r.width / 2, y))) usable++;
        }
        return usable;
      });
    await expect.poll(visibleHeight).toBeGreaterThanOrEqual(height * 0.48);
    await button('全屏探索').tap();
    if (await page.evaluate(() => document.fullscreenEnabled)) {
      await expect(button('退出全屏')).toBeVisible();
      await expect.poll(visibleHeight).toBeGreaterThanOrEqual(height * 0.48);
      await button('退出全屏').tap();
    }
    await paper.tap();
    await expect(paper.locator('svg circle,svg polyline').first()).toBeVisible();
    await button('暂停').tap();
    await button('继续').tap();
    await expect.poll(visibleHeight).toBeGreaterThanOrEqual(height * 0.48);
    const rotated = width === 667 ? { width: 844, height: 390 } : { width: 667, height: 320 };
    await page.setViewportSize(rotated);
    await expect.poll(visibleHeight).toBeGreaterThanOrEqual(rotated.height * 0.48);
    await expect(paper.locator('svg circle,svg polyline').first()).toBeVisible();
  });
}

test('空白家庭可以直接留下办法', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/family/methods');
  const add = page.getByRole('button', { name: '留一个办法', exact: true });
  await expect(add).toBeInViewport({ ratio: 1 });
  await add.tap({ trial: true });
});

test('小店可以关掉文字、点物品再放回', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/#/family/island?place=shop');
  const tap = (name: string) => page.getByRole('button', { name, exact: true }).tap();
  await tap('探索设置');
  await page.getByLabel('在物品旁显示文字').uncheck();
  await tap('关闭');
  await expect(page.locator('.hotspot.marker')).toHaveCount(3);
  await tap('挑水果');
  await tap('橙子');
  await tap('就要这个');
  await tap('放回橙子');
  await expect(page.locator('.basket')).toHaveCount(0);
});
