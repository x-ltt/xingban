import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';
import { fresh, home, prepareOffline, setupAdult, shot, wordsToCard, saveEvidence } from './helpers';

function actions(page: Page) {
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  return { button, click: (name: string) => button(name).click() };
}

test('U01 T10 T12 未出示退出与主动澄清分别处理，暂停后求助不重启', async ({ page, context }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fresh(page);
  await prepareOffline(page);
  await context.setOffline(true);
  const { click, button } = actions(page);
  await click('我想说');
  await click('暂停');
  await click('求助');
  await expect(page.getByText('好，先停在这里。')).toBeVisible();
  await expect(button('听一遍')).toHaveCount(0);
  await click('结束，回家庭');
  await expect(page.getByText('这次先到这里')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('可以帮帮我吗？');
  await click('记一次成人回应');
  await expect(page.getByLabel('一句话原文')).toHaveValue('');
  await expect(page.locator('.ty-fact')).toHaveCount(0);
  await click('取消这次记录');
  await expect(page.getByText(/还没有生活记录/)).toBeVisible();
  await home(page);
  await click('我想说');
  await click('求助');
  await click('不是这个');
  await page.getByText('家人可以写两个猜想').click();
  await page.getByLabel('猜想 1').fill('我想喝水');
  await page.getByLabel('猜想 2').fill('衣服湿了');
  await shot(page, info, 'U01-clarify');
  await click('衣服湿了');
  await click('给家人看我的选择');
  await click('出示给家人');
  await expect(page.getByText('给家人看的选择')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('我想喝水');
  await click('记一次成人回应');
  await expect(page.locator('.ty-fact')).toHaveCount(1);
  await expect(page.locator('.ty-fact')).toContainText('衣服湿了');
});

test('U02 T05 T07 重写与补充，旧地点不进入交接，撤销恢复草稿', async ({ page }, info) => {
  const { click } = actions(page);
  await fresh(page);
  await click('安排变了');
  await wordsToCard(page, '原定去公园，改去书店，爸爸陪，可以买书');
  await page.getByLabel('如何更新').selectOption('append');
  await page.getByLabel('一句话说说新安排').fill('书店也不去，下一步待通知');
  await click('整理成卡片');
  await click('确认这张卡');
  const preview = page.getByLabel('已核对的儿童预览');
  await expect(preview).toContainText('爸爸陪你');
  await expect(preview).not.toContainText(/书店|买书/);
  await click('撤销整理');
  await click('确认这张卡');
  await expect(preview).toContainText('去书店');
  await page.getByLabel('如何更新').selectOption('rewrite');
  await page.getByLabel('一句话说说新安排').fill('不对，不改去公园，地点待通知');
  await click('整理成卡片');
  await click('确认这张卡');
  await expect(preview).not.toContainText(/公园|书店|买书|爸爸/);
  await expect(preview).toContainText('下一步还没定');
  await click('纸卡与交接');
  await page.getByLabel('选择用途').selectOption('handoff');
  await page.getByLabel('这次允许转达的安排').check();
  const recipient = page.getByRole('article', { name: '接收者视角' });
  await expect(recipient).toContainText('下一步还没定');
  await expect(recipient).not.toContainText(/公园|书店|买书|爸爸/);
  await shot(page, info, 'U02-retracted');
});

test('U08 T33 T34 T36 公开资源逐项核对，在页面缓存丢失后断网启动', async ({ page, context }, info) => {
  await fresh(page);
  await prepareOffline(page);
  const { click } = actions(page);
  await click('记一句');
  await page.getByLabel('一句话原文').fill('SYNTHETIC_PRIVATE_只在家庭资料中');
  await click('只保留原话');
  await click('确认并保存记录');
  await setupAdult(page);
  const verification = await page.evaluate(async () => {
    const assets = await new Promise<{ path: string; sha256: string }[]>((resolve, reject) => {
      const req = indexedDB.open('tongyu.public.assets', 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const read = db.transaction('files').objectStore('files').openCursor();
        const pending: Promise<{ path: string; sha256: string }>[] = [];
        read.onerror = () => reject(read.error);
        read.onsuccess = () => {
          const cursor = read.result;
          if (!cursor) {
            db.close();
            Promise.all(pending).then(resolve, reject);
            return;
          }
          const [, path] = cursor.key as string[];
          if (path !== '/__tongyu_offline_ready__') {
            pending.push(
              crypto.subtle.digest('SHA-256', cursor.value.body).then((buf) => ({
                path,
                sha256: Array.from(new Uint8Array(buf), (v) => v.toString(16).padStart(2, '0')).join(''),
              })),
            );
          }
          cursor.continue();
        };
      };
    });
    const key = (await caches.keys()).find((k) => k.startsWith('tongyu-shell-'));
    return { assets, evicted: key && (await caches.delete(key)) };
  });
  expect(verification.evicted).toBe(true);
  expect(verification.assets.length).toBeGreaterThan(100);
  for (const asset of verification.assets) {
    expect(asset.path).toMatch(
      /^\/(?:assets\/|brand\/|town\/|knowledge\/|media\/|manifest\.webmanifest$|index\.html$)/,
    );
    expect(asset.path).not.toContain('..');
    expect(asset.sha256, asset.path).toBe(
      createHash('sha256')
        .update(readFileSync('dist' + asset.path))
        .digest('hex'),
    );
  }
  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  try {
    await fresh(offline);
    await expect(offline.locator('.ty-status')).toHaveText('正在离线使用');
    await offline.locator('.home-today-art img').evaluate((el: HTMLImageElement) => el.decode());
    await expect(offline.locator('body')).not.toContainText('SYNTHETIC_PRIVATE_');
    saveEvidence(info, 'U08-public-assets.json', verification);
  } finally {
    await context.setOffline(false);
    await offline.close();
  }
});

test('U07 T10 T30 无操作超过十五分钟清掉未出示内容，保留暂停', async ({ page }) => {
  await page.clock.install();
  await fresh(page);
  const { click, button } = actions(page);
  await click('我想说');
  await click('暂停');
  await click('求助');
  await expect(button('给家人看我的选择')).toBeVisible();
  await page.clock.fastForward(16 * 60 * 1000);
  await expect(button('给家人看我的选择')).toHaveCount(0);
  await expect(page.getByText('好，先停在这里。')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('可以帮帮我吗？');
  await click('继续');
  await expect(button('给家人看我的选择')).toBeVisible();
});

test('U06 T08 T42 变化卡占用活动位置时可以一键返回课程', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const { click } = actions(page);
  await fresh(page);
  await click('安排变了');
  await wordsToCard(page, '原来去公园，改去图书馆，奶奶陪');
  await click('保存卡片版本');
  await setupAdult(page);
  await home(page);
  await expect(page.locator('.home-today .change-lines')).toBeVisible();
  await expect(page.locator('.home-today')).toContainText('图书馆');
  await expect(page.locator('.home-today')).toContainText('奶奶');
  await expect(page.getByRole('link', { name: '开始今天的活动' })).toHaveCount(0);
  await shot(page, info, 'U06-change-home');
  await click('看今天的活动');
  await expect(page.getByRole('link', { name: '开始今天的活动' })).toBeVisible();
  await click('回到变化卡');
  await expect(page.locator('.home-today')).toContainText('图书馆');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('U03 T17 T44 物件图临时表达、键盘选项、预演暂停和示范隔离', async ({ page, context }, info) => {
  await page.setViewportSize({ width: 320, height: 710 });
  await fresh(page);
  await prepareOffline(page);
  await context.setOffline(true);
  const { click, button } = actions(page);
  await click('做件日常小事');
  await page.getByText(/在物件图上指一指/).click();
  const photo = page.getByLabel('选择本机物件照片');
  await photo.setInputFiles({ name: 'invalid.png', mimeType: 'image/png', buffer: Buffer.from('not png') });
  await expect(page.getByText(/照片无法读取/)).toBeVisible();
  await photo.setInputFiles('public/town/bag.webp');
  await expect(page.getByAltText('待标记物件')).toHaveAttribute('src', /^data:image\/jpeg/);
  await page.getByLabel('点这里想说什么').fill('请拉开拉链');
  await click('添加标记');
  await click('确认这张卡');
  await click('给孩子看');
  await expect(page.locator('body')).not.toContainText('选择本机物件照片');
  await expect(page.getByRole('button', { name: /图中第1处/ })).toBeVisible();
  await shot(page, info, 'U03-scene-320');
  await button('1 · 请拉开拉链').press('Enter');
  await expect(page.locator('.ty-child-words')).toHaveText('请拉开拉链');
  await click('一步一步看');
  await click('下一步');
  await click('暂停');
  await expect(button('下一步')).toHaveCount(0);
  await click('继续');
  await expect(page.getByText(/第 2 步，共 3 步/)).toBeVisible();
  await page.getByText('更多想说的').click();
  await click('我来示范求助');
  await expect(button('给家人看我的选择')).toHaveCount(0);
  await expect(page.getByText(/刚才是在示范/)).toBeVisible();
  await click('结束，回家庭');
  await click('记一次成人回应');
  await expect(page.locator('.ty-fact')).toHaveCount(0);
  await expect(page.locator('img[src^="data:image/jpeg"]')).toHaveCount(0);
});

test('U04 T15 T30 家庭别名匹配、卡片内复用，私密提醒不进入孩子和交接', async ({ page }, info) => {
  await fresh(page);
  const { click } = actions(page);
  await page.getByRole('link', { name: '办法', exact: true }).click();
  await click('留一个办法');
  await page.getByLabel('做法名称').fill('先讲没有变化的地方');
  await page.getByLabel('一句提醒').fill('私密备注甲，先说不变的事');
  await page.getByLabel('以往的情境名称').fill('场馆关闭');
  await page.getByLabel(/家里也这样叫/).fill('临时闭馆、场馆不开');
  await page.getByLabel('先说', { exact: false }).last().selectOption('unchanged');
  await click('确认保留做法');
  await setupAdult(page);
  await expect(page.getByText('已保存家庭做法。')).toBeVisible();
  await page.getByLabel('本次情境', { exact: true }).fill('临时闭馆');
  await expect(page.getByLabel('本次推荐')).toContainText('匹配家里指定的别名');
  await home(page);
  await click('安排变了');
  await wordsToCard(page, '图书馆闭馆，下一步还没定，爸爸陪我');
  await page.getByText('找我家的办法', { exact: true }).click();
  await page.getByLabel('搜情境或说法').fill('临时闭馆');
  await click('只用这个顺序和形式');
  await click('确认这张卡');
  const preview = page.getByLabel('已核对的儿童预览');
  await expect(preview.locator('p').first()).toHaveText('爸爸陪你。');
  await expect(preview).not.toContainText('私密备注甲');
  await shot(page, info, 'U04-reuse');
  await click('纸卡与交接');
  await expect(page.getByLabel('纸卡预览')).not.toContainText('私密备注甲');
  await page.getByLabel('选择用途').selectOption('handoff');
  await page.getByLabel('给接手人的回应提示').check();
  await expect(page.getByRole('article', { name: '接收者视角' })).not.toContainText('私密备注甲');
});

test('U05 T18 T28 连续原话与跨场景事实可以追回，疑问不作结果', async ({ page }, info) => {
  await fresh(page);
  const { click } = actions(page);
  for (const [index, place] of ['家中厨房', '客厅游戏'].entries()) {
    await click('记一句');
    await page.getByLabel('发生在哪个情境').fill(place);
    await page.getByLabel('一句话原文').fill('她说“先不去”，又说“请帮我”。水壶装好了？');
    await click('请点点整理');
    await expect(page.locator('.ty-fact')).toHaveCount(2);
    await expect(page.getByText('后续结果仍未知。')).toBeVisible();
    await click('确认并保存记录');
    if (!index) await setupAdult(page);
    await expect(page.getByText('已保存生活记录。')).toBeVisible();
    await home(page);
  }
  await page.goto('/#/family/review');
  await page.getByText('在别的地方也见过吗？').click();
  await page.getByLabel('查找原话或动作').fill('帮我');
  const results = page.locator('details article');
  await expect(results).toHaveCount(2);
  await expect(results.filter({ hasText: '家中厨房' })).toHaveCount(1);
  await expect(results.filter({ hasText: '客厅游戏' })).toHaveCount(1);
  await expect(results.first()).toContainText('后续事实 · 未知');
  await shot(page, info, 'U05-cross-scene');
});
