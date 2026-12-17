import { test, expect, chromium, webkit, type Page, type TestInfo } from '@playwright/test';
import { backupPassword, evidence, fresh, prepareOffline, setupAdult, unlock } from './helpers';
import { readFileSync } from 'node:fs';
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const click = (p: Page, name: string) => btn(p, name).click();
const library = (p: Page) => p.getByRole('link', { name: '生活预演与作品夹' }).click();
async function hub(p: Page) {
  await p.setViewportSize({ width: 844, height: 390 });
  await p.goto('/#/family/island');
  await click(p, '我的岛');
}
async function snap(p: Page, info: TestInfo, name: string) {
  await p.screenshot({ path: evidence(info, 'isle-' + name + '.png') });
}

test('我的岛 · 离线冷启动、可见图层、建造撤销、兴趣跨玩法和安静暂停', async ({ page: p, context }, info) => {
  await fresh(p);
  await prepareOffline(p);
  await context.setOffline(true);
  await hub(p);
  await p.reload();
  await click(p, '我的岛');
  await expect(p.locator('.garden-board')).toBeInViewport();
  const dimensions = await p.evaluate(async () =>
    Promise.all(
      ['meadow', 'props', 'village'].map(async (name) => {
        const image = new Image();
        image.src = '/town/' + name + '.webp';
        await image.decode();
        return image.width;
      }),
    ),
  );
  expect(Math.min(...dimensions)).toBeGreaterThan(800);
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [667, 375],
    [844, 390],
    [1180, 820],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    await expect(btn(p, '布置')).toBeInViewport({ ratio: 0.95 });
    await expect(btn(p, '去旅行')).toBeInViewport({ ratio: 0.95 });
    const actual = await p
      .locator('.furniture i')
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
    expect(actual.length).toBe(6);
    expect(Math.min(...actual)).toBeGreaterThan(36);
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2)).toBeTruthy();
    if (width === 375 || width === 844) await snap(p, info, 'hub-' + width);
  }
  await click(p, '我的偏好');
  await click(p, '小恐龙');
  await click(p, '下雪');
  await click(p, '夜晚');
  await click(p, '选好了');
  await expect(p.locator('.air')).toHaveAttribute('data-weather', '下雪');
  await click(p, '布置');
  await expect(p.locator('.tray button').first()).toHaveText('小恐龙');
  await click(p, '放上小恐龙');
  const item = btn(p, '小恐龙 7');
  const x = await item.evaluate((e) => e.style.left);
  await item.press('ArrowRight');
  expect(await item.evaluate((e) => e.style.left)).not.toBe(x);
  await click(p, '转身');
  await click(p, '收起');
  await expect(item).toHaveCount(0);
  await click(p, '撤销');
  await expect(item).toBeVisible();
  await click(p, '暂停');
  await expect(item).toBeHidden();
  await click(p, '继续');
  await expect(item).toBeVisible();
  await click(p, '安静一点');
  await click(p, '切到安静探索');
  await click(p, '继续');
  await expect(p.locator('.play-studio')).toHaveClass(/still/);
  await click(p, '返回');
  await click(p, '编故事');
  await expect(p.getByRole('heading', { name: /找不到小恐龙/ })).toBeVisible();
  await click(p, '先问点点');
  await click(p, '请画个样子');
  await click(p, '退回一步');
  await expect(btn(p, '说说在哪里见过')).toBeVisible();
  await click(p, '返回');
  await click(p, '回海图');
  await expect(p.locator('.sea a')).toHaveCount(5);
});

test('轮流玩、交换角色、两种结果、共同布置、下船和反向教学', async ({ page: p }, info) => {
  await hub(p);
  await click(p, '一起玩');
  await click(p, '小店');
  await click(p, '小火车');
  await click(p, '小恐龙');
  await expect(p.getByText(/拿到的是小恐龙/)).toBeVisible();
  await click(p, '请换一个');
  await click(p, '小火车');
  await expect(p.getByText('是我想要的小火车')).toBeVisible();
  await click(p, '交换角色');
  await expect(p.getByText(/家人 · 顾客/)).toBeVisible();
  await click(p, '换个游戏');
  await click(p, '一起种花园');
  await click(p, '苹果树');
  await click(p, '长椅');
  await click(p, '放到我的岛');
  await click(p, '返回');
  await expect(p.locator('.furniture')).toHaveCount(8);
  await click(p, '一起玩');
  await click(p, '开船');
  await click(p, '车站');
  await click(p, '花园');
  await snap(p, info, 'boat');
  await click(p, '再开一次');
  await click(p, '车站');
  await click(p, '在这里下船');
  await click(p, '去坐火车');
  await click(p, '看下一步');
  await expect(p.getByText('看看车票')).toBeVisible();
  await click(p, '看到这里');
  await click(p, '教点点');
  await click(p, '太吵了');
  await click(p, '去树下');
  await expect(p.getByText('点点坐到了树下。')).toBeVisible();
  await click(p, '我想说');
  await click(p, '我自己来。');
  await click(p, '自己玩');
  await click(p, '返回');
  await expect(p.locator('.garden-board .buddy')).toHaveCount(0);
  await click(p, '安心港');
  await click(p, '小鱼 1');
  await click(p, '火车');
  await click(p, '开往下一站');
  await expect(p.locator('.arrivals span').nth(1)).toHaveText('到站了');
  await click(p, '我不想');
  await click(p, '离开这个活动');
  await expect(btn(p, '布置')).toBeVisible();
});

test('一句话预演 · 纠错、物件图、纸卡打印、公开场景与现场分离', async ({ page: p, browserName }, info) => {
  await fresh(p);
  await library(p);
  await p
    .getByLabel('这次打算怎么安排？')
    .fill('明天下午三点和爸爸坐地铁去儿童医院，带上水杯，可以在门外休息');
  await click(p, '整理成步骤');
  await expect(p.getByLabel('去哪里', { exact: true })).toHaveValue('儿童医院');
  await p.getByLabel('去哪里', { exact: true }).fill('星桥车站');
  await expect(p.locator('.trip-print')).not.toContainText('儿童医院');
  await p.getByText('加一张物件照片').click();
  await click(p, '用书包图试试');
  await p.getByLabel('点这里想说什么').fill('请帮忙打开');
  await click(p, '添加标记');
  await click(p, '取出图 1 · 请帮忙打开');
  await expect(p.getByAltText('局部预览')).toBeVisible();
  await expect(p.locator('.trip-print img')).toHaveCount(1);
  await p.getByLabel('纸卡也印照片和局部图').check();
  await expect(p.locator('.trip-print img')).toHaveCount(3);
  await p.emulateMedia({ media: 'print' });
  await expect(p.getByLabel('这次打算怎么安排？')).toBeHidden();
  await expect(p.locator('.trip-print')).toContainText('星桥车站');
  if (browserName === 'chromium')
    await p.pdf({ path: evidence(info, 'isle-card.pdf'), format: 'A4', printBackground: true });
  await p.emulateMedia({ media: 'screen' });
  await click(p, '确认，交给孩子预演');
  await expect(p.getByText('时间 · 明天下午三点')).toBeVisible();
  await click(p, '看下一步');
  await click(p, '看下一步');
  await click(p, '放入水杯');
  await expect(btn(p, '拿出水杯')).toBeVisible();
  await click(p, '暂停');
  await click(p, '继续');
  await expect(btn(p, '拿出水杯')).toBeVisible();
  await click(p, '看照片');
  await click(p, '图中第1处，请帮忙打开');
  await expect(p.locator('.ty-child-words')).toHaveText('请帮忙打开');
  await click(p, '回到游戏');
  await click(p, '看纸卡');
  await click(p, '去星桥车站');
  await click(p, '到现场');
  await expect(p.getByRole('heading', { name: '去星桥车站' })).toBeVisible();
  await click(p, '玩一遍');
  await snap(p, info, 'visit');
  await click(p, '结束，回家庭');
  await expect(p.locator('.receipt')).toHaveCount(0);
  await p.goto('/#/family/island?start=visit1');
  await expect(p.getByText('找站台')).toBeVisible();
  await expect(p.locator('body')).not.toContainText('星桥车站');
});

test('作品需双重确认 · 画作、跨引擎加密恢复、回信、单件交接与删除', async ({
  page: p,
  browserName,
  baseURL,
}, info) => {
  await hub(p);
  await click(p, '邮局');
  await click(p, '印星星');
  await click(p, '撤销');
  await expect(btn(p, '寄信')).toBeDisabled();
  await click(p, '重做');
  await p.getByLabel('给家人的话').fill('我想去看绿火车');
  await click(p, '寄信');
  await click(p, '先不发');
  await expect(btn(p, '寄信')).toBeVisible();
  await click(p, '寄信');
  await click(p, '确认给家人');
  await expect(p.locator('.receipt')).toContainText('我想去看绿火车');
  await click(p, '同意并加密收藏');
  await setupAdult(p);
  await library(p);
  await click(p, '家庭作品夹 · 1');
  await p.locator('summary').filter({ hasText: '小岛明信片' }).first().click();
  await p.getByText('给孩子回信', { exact: true }).click();
  await p.getByLabel('想对孩子说什么').fill('我也喜欢火车');
  await click(p, '连同原作另存回信');
  await expect(btn(p, '家庭作品夹 · 2')).toBeVisible();
  await p.goto('/#/family/privacy');
  await p.getByLabel('备份口令', { exact: true }).fill(backupPassword);
  await p.getByLabel('重复备份口令').fill(backupPassword);
  const waiting = p.waitForEvent('download');
  await click(p, '生成加密备份');
  const path = await (await waiting).path();
  const raw = readFileSync(path, 'utf8');
  expect(raw).not.toContain('绿火车');
  expect(raw).not.toContain('data:image');
  const other = await (browserName === 'chromium' ? webkit : chromium).launch();
  const clean = await other.newContext({ baseURL });
  try {
    const q = await clean.newPage();
    await q.goto('/#/family/privacy');
    await q.getByLabel('选择备份文件').setInputFiles(path);
    await q.getByLabel('备份文件的口令', { exact: true }).fill(backupPassword);
    await click(q, '查看恢复预览');
    await expect(q.getByText(/包括 2 件家庭作品/)).toBeVisible();
    await click(q, '确认恢复到本机');
    await setupAdult(q);
    await q.goto('/#/family/studio');
    await click(q, '家庭作品夹 · 2');
    await q.locator('summary').filter({ hasText: '回信 ·' }).first().click();
    await click(q, '只给孩子看这一件');
    await expect(q.getByText('家人说 · 我也喜欢火车')).toBeVisible();
    await expect(q.locator('.letter img')).toHaveJSProperty('naturalWidth', 720);
    await snap(q, info, 'reply');
    await click(q, '结束，回家庭');
    await library(q);
    await unlock(q);
    await click(q, '家庭作品夹 · 2');
    await q.locator('summary').filter({ hasText: '回信 ·' }).first().click();
    await click(q, '删除作品');
    await click(q, '确认删除');
    await expect(btn(q, '家庭作品夹 · 1')).toBeVisible();
  } finally {
    await clean.close();
    await other.close();
  }
});

test('邮局 · 录音拒绝可退出，支持录音时以合成声源核对播放和中断', async ({ page: p, browserName }) => {
  await hub(p);
  await click(p, '邮局');
  const available = await p.evaluate(() => {
    if (!navigator.mediaDevices || !window.MediaRecorder) return false;
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: async () => {
        throw new Error('permission denied');
      },
    });
    return true;
  });
  await click(p, '录一段声音');
  await expect(p.locator('.postcard').getByRole('status')).toHaveText(
    '麦克风未授权或这里不支持录音。也可以画画或写字。',
  );
  await click(p, '印星星');
  await expect(btn(p, '寄信')).toBeEnabled();
  if (browserName === 'chromium') expect(available).toBe(true);
  if (available) {
    await p.evaluate(() => {
      Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
        configurable: true,
        value: async () => {
          const audio = new AudioContext(),
            osc = audio.createOscillator(),
            output = audio.createMediaStreamDestination();
          osc.connect(output);
          osc.start();
          await audio.resume();
          Object.assign(window, { testStream: output.stream, syntheticClock: audio });
          output.stream.getTracks()[0].onended = () => audio.close();
          return output.stream;
        },
      });
    });
    const ended = () =>
      p.evaluate(
        () => (window as Window & { testStream?: MediaStream }).testStream?.getTracks()[0].readyState,
      );
    await click(p, '录一段声音');
    await expect(btn(p, '停止录音')).toBeVisible();
    await expect(btn(p, '寄信')).toBeDisabled();
    const elapsed = () =>
      p.evaluate(
        () => (window as Window & { syntheticClock?: AudioContext }).syntheticClock?.currentTime ?? 0,
      );
    const start = await elapsed();
    await expect.poll(elapsed).toBeGreaterThan(start + 0.85);
    await click(p, '停止录音');
    await expect.poll(ended).toBe('ended');
    await expect(p.locator('audio')).toHaveAttribute('src', /^data:audio\//);
    await p.locator('audio').evaluate(async (a: HTMLAudioElement) => {
      a.muted = true;
      await a.play();
    });
    await expect
      .poll(() => p.locator('audio').evaluate((a: HTMLAudioElement) => a.readyState))
      .toBeGreaterThan(0);
    await expect
      .poll(() => p.locator('audio').evaluate((a: HTMLAudioElement) => a.currentTime))
      .toBeGreaterThan(0.05);
    await click(p, '删除录音');
    await click(p, '录一段声音');
    await expect(btn(p, '停止录音')).toBeVisible();
    await click(p, '暂停');
    await expect.poll(ended).toBe('ended');
    await click(p, '继续');
    await expect(p.locator('audio')).toHaveCount(0);
  }
});

test('独立收藏的小岛能再打开，文字和物件只属于被授权的作品', async ({ page: p }) => {
  await hub(p);
  await click(p, '我的偏好');
  await click(p, '望远镜');
  await click(p, '夜晚');
  await click(p, '选好了');
  await click(p, '布置');
  await click(p, '放上望远镜');
  const board = p.locator('.garden-board');
  const box = await board.boundingBox();
  const piece = btn(p, '望远镜 7');
  const origin = await piece.boundingBox();
  await p.mouse.move(origin!.x + origin!.width / 2, origin!.y + origin!.height / 2);
  await p.mouse.down();
  await p.mouse.move(box!.x + box!.width * 0.48, box!.y + box!.height * 0.35, { steps: 7 });
  await p.mouse.up();
  expect(await piece.evaluate((el) => el.style.left)).toBe('48%');
  await click(p, '给家人');
  await click(p, '确认给家人');
  await click(p, '同意并加密收藏');
  await setupAdult(p);
  await library(p);
  await click(p, '家庭作品夹 · 1');
  await p.locator('summary').filter({ hasText: '我的岛' }).first().click();
  await click(p, '只给孩子看这一件');
  await expect(piece).toBeVisible();
  await expect(p.locator('.air')).toHaveAttribute('data-hour', '夜晚');
  await click(p, '结束，回家庭');
  await p.getByRole('link', { name: '去小岛玩' }).click();
  await click(p, '我的岛');
  await expect(piece).toHaveCount(0);
  await expect(p.locator('.air')).toHaveAttribute('data-hour', '白天');
});
