import { test, expect, type Page } from '@playwright/test';
import { evidence, fresh, prepareOffline } from './helpers';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const click = (page: Page, name: string) => button(page, name).click();
const sea = (page: Page) => page.getByRole('navigation', { name: '生活小岛' });
const land = (page: Page, name: string) => sea(page).getByRole('link', { name, exact: true }).click();
async function visit(page: Page, place = '') {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/#/family/island' + (place ? '?place=' + place : ''));
  await expect(page.locator('.life-world')).toHaveAttribute('data-scene', place || 'map');
}

test('五岛断网冷启动，横屏开船中断与旧活动入口', async ({ page, context }, info) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await fresh(page);
  await prepareOffline(page);
  await context.setOffline(true);
  await link(page, '去小岛玩').click();
  await page.reload();
  await expect(sea(page).getByRole('link')).toHaveCount(5);
  const widths = await page.evaluate(() =>
    Promise.all(
      ['map', 'desk', 'park', 'city', 'kit', 'house'].map(async (name) => {
        const image = new Image();
        image.src = '/town/world-' + name + '.webp';
        await image.decode();
        return image.naturalWidth;
      }),
    ),
  );
  expect(Math.min(...widths)).toBeGreaterThan(500);
  await page.screenshot({ path: evidence(info, 'world-offline.png') });
  await land(page, '温暖家园');
  await click(page, '暂停');
  await page.waitForTimeout(650);
  expect(page.url()).not.toContain('place=');
  await click(page, '继续');
  await expect(sea(page)).toBeVisible();
  await click(page, '我想说');
  await click(page, '喝水');
  await expect(page.locator('.ty-child-words')).toHaveText('喝水');
  await click(page, '回到游戏');
  await link(page, '清单').click();
  await expect(page.locator('.collection a')).toHaveCount(25);
  await link(page, '我的书桌').click();
  await expect(button(page, '装入图书')).toBeInViewport();
  await click(page, '结束，回家庭');
  await expect(page.locator('.departure,.ty-return-words')).toHaveCount(0);
});

test('小手指可直接点，旋转、打断和跨岛往返保留书包，退出不默认分享', async ({ page }) => {
  await visit(page);
  await land(page, '温暖家园');
  await click(page, '进屋收书包');
  await click(page, '装入图书');
  await click(page, '暂停');
  await expect(button(page, '看看书包')).toHaveCount(0);
  await click(page, '继续');
  await click(page, '看看书包');
  await click(page, '拿出图书');
  await click(page, '装入水杯');
  await page.setViewportSize({ width: 390, height: 844 });
  await click(page, '求助');
  await expect(page.locator('.ty-child-words')).toHaveText('可以帮帮我吗？');
  await click(page, '回到游戏');
  await link(page, '海图').click();
  await link(page, '我的书桌 直接收书包').click();
  await expect(button(page, '拿出水杯')).toBeVisible();
  await click(page, '拉好拉链');
  await click(page, '看出门卡');
  await click(page, '再选一选');
  await click(page, '结束，回家庭');
  await expect(page.locator('.departure,.ty-return-words')).toHaveCount(0);
  await link(page, '去小岛玩').click();
  await link(page, '我的书桌 直接收书包').click();
  await expect(button(page, '装入水杯')).toBeVisible();
  await expect(button(page, '拉好拉链')).toHaveCount(0);
});

test('拖放和键盘收书包，只交接明确选择的物品，打印和编辑独立于生活记录', async ({
  page,
  browserName,
}, info) => {
  await visit(page, 'desk');
  await button(page, '装入水杯').dragTo(button(page, '看看书包'));
  await expect(button(page, '拿出水杯')).toBeVisible();
  await button(page, '装入笔袋').focus();
  await page.keyboard.press('Enter');
  await page.screenshot({ path: evidence(info, 'world-packed.png'), animations: 'disabled' });
  await click(page, '拉好拉链');
  await click(page, '看出门卡');
  await expect(page.getByRole('dialog')).toContainText('水杯笔袋');
  await click(page, '出示给家人');
  await expect(page.locator('.departure .items strong')).toHaveText(['水杯', '笔袋']);
  await expect(page.locator('.ty-return')).toHaveCount(0);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.departure')).toBeVisible();
  await expect(page.locator('.ty-welcome')).toBeHidden();
  await expect(page.locator('.departure .no-print').first()).toBeHidden();
  if (browserName === 'chromium')
    await page.pdf({ path: evidence(info, 'departure.pdf'), printBackground: true, preferCSSPageSize: true });
  await page.emulateMedia({ media: 'screen' });
  await click(page, '编辑成步骤卡');
  await expect(page.getByRole('textbox').first()).toHaveValue('出门前收书包');
  expect(
    await page
      .locator('input,textarea')
      .evaluateAll((nodes) => nodes.map((node) => (node as HTMLInputElement).value)),
  ).toEqual(expect.arrayContaining(['放入水杯', '放入笔袋', '拉上书包拉链']));
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('校园问路、商品售罄和拒绝，尝试说话不带回家庭', async ({ page }) => {
  await visit(page, 'change');
  await click(page, '问老师');
  await click(page, '怎么走？');
  await expect(page.getByRole('dialog')).toContainText('尽头左转');
  await click(page, '一起去好吗？');
  await expect(page.locator('.world-bubble')).toContainText('一起走');
  await link(page, '回地图').click();
  await land(page, '海边小店');
  await click(page, '买牛奶');
  await click(page, '问问明天有吗');
  await expect(page.getByRole('dialog')).toContainText('还不知道');
  await click(page, '下次再来');
  await click(page, '挑水果');
  await click(page, '橙子');
  await click(page, '不买了');
  await expect(page.locator('.world-bubble')).toContainText('离开');
  await expect(page.locator('.collection a')).toHaveCount(3);
  await link(page, '海图').click();
  await land(page, '安心花园');
  await click(page, '邀请家人');
  await click(page, '一起看鱼好吗？');
  await expect(page.getByText(/刚才是在示范或练习/)).toBeVisible();
  await expect(button(page, '给家人看我的选择')).toHaveCount(0);
  await click(page, '结束，回家庭');
  await expect(page.locator('body')).not.toContainText('想和我一起看鱼吗');
});

test('安静探索不播放动画，沙滩轮流传球，随时拒绝', async ({ page }) => {
  await visit(page);
  await click(page, '探索设置');
  await page.getByRole('button', { name: /安静探索/ }).click();
  await expect(page.locator('.visitor')).toHaveCount(0);
  await land(page, '伙伴沙滩');
  await click(page, '传球');
  await expect(page.locator('.beach-ball')).toHaveClass(/far/);
  expect(await page.locator('.beach-ball').evaluate((node) => node.getAnimations().length)).toBe(0);
  await click(page, '传球');
  await expect(page.locator('.beach-ball')).not.toHaveClass(/far/);
  await click(page, '一起玩');
  await click(page, '现在不想玩');
  await expect(page.locator('.world-bubble')).toContainText('想玩的时候再来');
  await click(page, '我不想');
  await expect(page.locator('.life-world')).toBeHidden();
  await click(page, '继续');
  await expect(page.locator('.mode-quiet')).toBeVisible();
});

test('全屏覆盖表达栏，退出时释放；没有浏览器全屏时保持可玩', async ({ page }) => {
  await visit(page);
  if (await page.evaluate(() => document.fullscreenEnabled)) {
    await click(page, '全屏探索');
    await expect(button(page, '退出全屏')).toBeVisible();
    expect(
      await page.evaluate(() => document.fullscreenElement?.contains(document.querySelector('.island-bar'))),
    ).toBe(true);
    await click(page, '暂停');
    await expect(button(page, '继续')).toBeInViewport({ ratio: 1 });
    await click(page, '继续');
    await click(page, '退出全屏');
    await expect(button(page, '全屏探索')).toBeVisible();
    await click(page, '全屏探索');
    await expect(button(page, '退出全屏')).toBeVisible();
    await click(page, '结束，回家庭');
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
    await visit(page);
  }
  await page.evaluate(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false });
    Object.defineProperty(document, 'webkitFullscreenEnabled', { value: false });
  });
  await click(page, '全屏探索');
  await expect(page.locator('.screen-note')).toContainText('横过手机');
  await click(page, '求助');
  await expect(page.locator('.ty-child-words')).toBeInViewport({ ratio: 1 });
});

test('手机横竖屏及平板，五岛和底栏按钮不越界、不遮挡且可点击', async ({ page }, info) => {
  await visit(page);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [667, 375],
    [844, 390],
    [915, 412],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    const dock = page.locator('.island-bar');
    await expect(dock).toBeInViewport({ ratio: 1 });
    await expect(sea(page).getByRole('link')).toHaveCount(5);
    const bad = await page
      .locator('.shore,.world-tools>* ,.island-bar button,.island-bar a')
      .evaluateAll((nodes) =>
        nodes.flatMap((node) => {
          const r = node.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return r.width >= 43.9 &&
            r.height >= 43.9 &&
            r.left >= 0 &&
            r.right <= innerWidth + 0.1 &&
            r.bottom <= innerHeight + 0.1 &&
            node.contains(hit)
            ? []
            : [node.outerHTML.slice(0, 90)];
        }),
      );
    expect(bad, width + 'px').toEqual([]);
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    if ([390, 568].includes(width))
      await page.screenshot({ path: evidence(info, 'world-' + width + '.png') });
  }
});

test('沙滩拖球，表达航线指向公开故事，场景试说与本人表达分开', async ({ page }) => {
  await visit(page, 'play');
  const ball = button(page, '传球');
  const box = (await ball.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(656, 178, { steps: 12 });
  await page.mouse.up();
  await expect(ball).toHaveClass(/far/);
  await link(page, '海图').click();
  await link(page, '航线').click();
  await click(page, '请人帮忙');
  await link(page, '地图上看').click();
  await expect(sea(page).locator('.home')).toHaveClass(/marked/);
  await land(page, '温暖家园');
  await click(page, '请人帮忙 · 试一试');
  await expect(page.getByText(/刚才是在示范或练习/)).toBeVisible();
  await expect(button(page, '给家人看我的选择')).toHaveCount(0);
  await click(page, '回到游戏');
  await click(page, '我想说');
  await click(page, '请帮我扶住书包。');
  await click(page, '给家人看我的选择');
  await click(page, '出示给家人');
  await expect(page.locator('.ty-return-words')).toHaveText('请帮我扶住书包。');
});

test.describe('触控操作', () => {
  test.use({ hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  test('横屏触摸、安静探索、竖屏返回和撤回选择', async ({ page }, info) => {
    await visit(page);
    await page.screenshot({ path: evidence(info, 'touch-landscape.png') });
    await sea(page).getByRole('link', { name: '温暖家园' }).tap();
    await button(page, '看看信').tap();
    await button(page, '进屋看看').tap();
    await button(page, '装入苹果').tap();
    await expect(button(page, '拿出苹果')).toBeInViewport({ ratio: 1 });
    await expect(button(page, '探索设置')).toBeInViewport({ ratio: 1 });
    await button(page, '安静一点').tap();
    await button(page, '切到安静探索').tap();
    await button(page, '继续').tap();
    await expect(page.locator('.mode-quiet')).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await button(page, '看看书包').tap();
    await button(page, '拿出苹果').tap();
    await expect(button(page, '装入苹果')).toBeVisible();
    await expect(button(page, '拉好拉链')).toHaveCount(0);
    await page.screenshot({ path: evidence(info, 'touch-portrait.png') });
  });
});

test('设置可从键盘收起，切换到经典地图后还能返回，打开原有活动', async ({ page }) => {
  await visit(page);
  await click(page, '探索设置');
  await expect(button(page, '关闭')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(button(page, '探索设置')).toBeFocused();
  await click(page, '探索设置');
  await click(page, '经典地图');
  await expect(sea(page).getByRole('link')).toHaveCount(4);
  await click(page, '生活群岛');
  await expect(sea(page).getByRole('link')).toHaveCount(5);
  await click(page, '探索设置');
  await click(page, '岛上活动');
  await expect(page.getByRole('heading', { name: '游戏工坊' })).toBeInViewport();
  await page.locator('.collection a').first().click();
  await expect(link(page, '回小岛')).toBeVisible();
});
