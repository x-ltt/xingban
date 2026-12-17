import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import {
  adultPassword,
  backupPassword,
  evidence,
  fresh,
  home,
  prepareOffline,
  publicBase,
  saveEvidence,
  setupAdult,
  shot,
  unlock,
  wordsToCard,
} from './helpers';

test('T01 T03 T09 T10 T12 T17 T18 T21 T23 T24 T29 T30 T32 T33 T34 T36 T38 T47 生产包主链离线复用与独立恢复', async ({
  page: first,
  context,
  browser,
}, info) => {
  let page = first;
  const pageErrors: string[] = [];
  const external: string[] = [];
  const requestErrors: string[] = [];
  function monitor() {
    page.on('pageerror', (failure) => pageErrors.push(failure.message));
    page.on('request', (req) => {
      if (!req.url().startsWith(publicBase + '/') || req.url().includes('/api/')) external.push(req.url());
    });
    page.on('response', (res) => {
      if (res.status() >= 400 && res.url().startsWith(publicBase))
        requestErrors.push(`${res.status()} ${new URL(res.url()).pathname}`);
    });
  }
  async function reopenOffline() {
    await page.close();
    await context.setOffline(true);
    page = await context.newPage();
    monitor();
    await fresh(page);
    await expect(page.getByRole('link', { name: '查看离线和版本状态' })).toHaveText(/正在离线使用/);
    const images = page.locator('.ty-welcome img');
    await expect(images.first()).toBeVisible();
    await expect
      .poll(() =>
        images.evaluateAll((nodes) =>
          Math.min(...nodes.map((img) => (img as HTMLImageElement).naturalWidth)),
        ),
      )
      .toBeGreaterThan(0);
  }
  monitor();
  await fresh(page);
  await prepareOffline(page);
  await expect(page.getByText('先用一张临时卡。需要留下资料时，再设置成人口令。')).toBeVisible();
  await expect(page.getByText('小禾', { exact: true })).toHaveCount(0);
  await shot(page, info, 'T01-empty-home');

  await reopenOffline();
  await page.getByRole('button', { name: '安排变了' }).click();
  await wordsToCard(page, '本来和爸爸去公园，今天下雨，改在家，爸爸还陪我，可以搭积木');
  await page.getByRole('button', { name: '给孩子看' }).click();
  await expect(page.getByText('爸爸陪你。', { exact: true })).toBeVisible();
  await expect(page.getByText('今天不去公园了。', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '暂停', exact: true }).click();
  await expect(page.getByText('我想停一下。', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '搭积木' })).toHaveCount(0);
  await shot(page, info, 'T10-child-paused');
  await page.getByRole('button', { name: '结束，回家庭' }).click();
  await page.getByRole('button', { name: '记一次成人回应' }).click();
  await page.getByLabel('一句话原文').fill('他指了休息，我把积木收起来了');
  await page.getByRole('button', { name: '请点点整理' }).click();
  await expect(page.getByText('后续结果仍未知。')).toBeVisible();
  await page.getByRole('button', { name: '确认并保存记录' }).click();
  await setupAdult(page);
  await expect(page.getByText('已保存生活记录。')).toBeVisible();
  await expect(page.getByText('成人 · 大人的回应：我把积木收起来了（成人自述）')).toBeVisible();
  await page.getByRole('button', { name: '保留相关做法' }).click();
  await page.getByRole('button', { name: '留一个办法' }).click();
  await page.getByLabel('做法名称').fill('先说变化');
  await page.getByLabel('一句提醒').fill('先说哪里变了，再说没变的事，留时间选择');
  await page.getByRole('button', { name: '确认保留做法' }).click();
  await expect(page.getByText('已保存家庭做法。')).toBeVisible();

  const sessionVersion = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration('/');
    const keys = await caches.keys();
    const manifest = (await (await fetch('/manifest.webmanifest')).json()) as {
      icons: { src: string; sizes: string }[];
      name: string;
    };
    const resources = await Promise.all(
      manifest.icons.map(async (icon) => ({ size: icon.sizes, status: (await fetch(icon.src)).status })),
    );
    return {
      controlled: Boolean(navigator.serviceWorker.controller),
      active: registration?.active?.scriptURL,
      cacheNames: keys,
      manifest: document.querySelector<HTMLLinkElement>('link[rel=manifest]')?.href,
      name: manifest.name,
      resources,
    };
  });
  expect(sessionVersion.controlled).toBe(true);
  expect(sessionVersion.cacheNames.some((name) => name.startsWith('tongyu-shell-1.0.0+'))).toBe(true);
  expect(sessionVersion.resources).toEqual([
    { size: '192x192', status: 200 },
    { size: '512x512', status: 200 },
  ]);
  expect(sessionVersion.name).toBe('童屿同行');
  saveEvidence(info, 'T33-pwa.json', sessionVersion);

  await reopenOffline();
  await page.getByRole('link', { name: '办法', exact: true }).click();
  await unlock(page);
  await page.getByRole('button', { name: '沿用说法' }).click();
  await wordsToCard(page, '图书馆闭馆，下一步还没定');
  await expect(page.getByText('图书馆今天不开。', { exact: true })).toBeVisible();
  await expect(page.getByText('下一步还没定。', { exact: true })).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText(/爸爸|公园|搭积木/);
  await page.getByRole('button', { name: '保存卡片版本' }).click();
  await expect(page.getByText('已保存卡片版本。')).toBeVisible();
  await page.getByRole('button', { name: '纸卡与交接' }).click();
  await page.getByLabel('选择用途').selectOption('handoff');
  const recipient = page.getByRole('article', { name: '接收者视角' });
  await expect(recipient.getByText('还没有选择要交接的内容。')).toBeVisible();
  await page.getByLabel('这次允许转达的安排').check();
  await page.getByLabel('给接手人的回应提示').check();
  const firstCopy = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载接收者内容' }).click();
  const originalCopy = await firstCopy;
  await originalCopy.saveAs(evidence(info, 'T32-offline-copy-before-withdraw.json'));
  await page.getByLabel('给接手人的回应提示').uncheck();
  await expect(recipient).toContainText('图书馆今天不开。');
  await expect(recipient).not.toContainText(/爸爸|公园|积木|留时间|先说哪里变了|我把积木/);
  const shared = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载接收者内容' }).click();
  const sharedFile = await shared;
  await sharedFile.saveAs(evidence(info, 'T30-offline-recipient.json'));
  const handoff = JSON.parse(readFileSync(evidence(info, 'T30-offline-recipient.json'), 'utf8')) as {
    message: string[];
    response: string;
  };
  expect(handoff.message).toEqual(['图书馆今天不开。', '下一步还没定。']);
  expect(handoff.response).toBe('');
  expect(
    JSON.parse(readFileSync(evidence(info, 'T32-offline-copy-before-withdraw.json'), 'utf8')).response,
  ).not.toBe('');
  await shot(page, info, 'T34-cold-offline-handoff');

  await home(page);
  await page.getByRole('button', { name: '做件日常小事' }).click();
  await page.getByRole('button', { name: '添加一步' }).click();
  await page.getByLabel('步骤 4', { exact: true }).fill('饭盒');
  await page.getByRole('button', { name: '上移第 4 步' }).click();
  await page.getByRole('button', { name: '移除 饭盒' }).click();
  await page.getByRole('button', { name: '确认这张卡' }).click();
  await page.getByRole('button', { name: '记一句' }).click();
  await page.getByLabel('一句话原文').fill('水壶自己装了，我指了雨伞，后来赶车了');
  await page.getByRole('button', { name: '请点点整理' }).click();
  await expect(page.getByText('水壶 · 步骤结果')).toBeVisible();
  await expect(page.getByText('雨伞 · 帮助方式')).toBeVisible();
  await expect(page.getByText('雨伞 · 步骤结果')).toHaveCount(0);
  await shot(page, info, 'T18-quick-confirm');
  await page.getByRole('button', { name: '确认并保存记录' }).click();
  await expect(page.getByText('已保存生活记录。')).toBeVisible();
  await page.getByRole('button', { name: '补成正式观察' }).click();
  await page.getByRole('button', { name: '新建目标' }).click();
  await page.getByLabel('目标名称').fill('准备我的书包');
  await page.getByLabel('想观察的行为').fill('出门前把自己选的物品放进包');
  await page.getByRole('button', { name: '确认计划版本' }).click();
  await expect(page.getByText('已保存支持计划版本。')).toBeVisible();
  await page.getByLabel('关联哪一个计划版本').selectOption({ label: '准备我的书包 · v1' });
  await page.getByRole('button', { name: '核对正式观察' }).click();
  await expect(page.getByLabel('水壶的结果')).toHaveValue('completed');
  await expect(page.getByLabel('雨伞的帮助')).toHaveValue('gesture');
  await expect(page.getByLabel('雨伞的结果')).toHaveValue('unknown');
  await page.getByRole('button', { name: '确认正式观察' }).dblclick();
  await expect(page.getByText('已保存正式观察。')).toBeVisible();
  await page.getByRole('link', { name: '打开生活回顾' }).click();
  await page.getByRole('button', { name: '选择这段时间的全部记录' }).click();
  await expect(page.getByRole('heading', { name: '家庭摘要预览' })).toBeVisible();
  await page.getByRole('button', { name: '保存 R3 回顾快照' }).click();
  await expect(page.getByText('已保存 R3 · v1。')).toBeVisible();
  await shot(page, info, 'T23-r3-current');
  await page.getByRole('button', { name: '打印家庭摘要' }).click();
  await expect(page.getByRole('article', { name: '家庭摘要' })).toContainText('后续结果：未知');
  if (info.project.name === 'chromium') {
    await page.pdf({
      path: evidence(info, 'T29-family-summary.pdf'),
      preferCSSPageSize: true,
      printBackground: true,
    });
  }
  await page.getByRole('link', { name: '更多', exact: true }).click();
  await page.getByRole('link', { name: '家庭资料与备份' }).click();
  await page.getByLabel('备份口令', { exact: true }).fill(backupPassword);
  await page.getByLabel('重复备份口令', { exact: true }).fill(backupPassword);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '生成加密备份' }).click();
  const backup = await download;
  const backupPath = (await backup.path())!;
  const exported = readFileSync(backupPath, 'utf8');
  expect(exported).not.toContain('准备我的书包');
  expect(JSON.parse(exported)).toMatchObject({ format: 'tongyu-encrypted', use: 'backup', version: 1 });

  await context.setOffline(false);
  const clean = await browser.newContext({
    baseURL: publicBase,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
  });
  try {
    const restore = await clean.newPage();
    await restore.goto('/#/family/privacy');
    await restore.getByLabel('选择备份文件').setInputFiles(backupPath);
    await restore.getByLabel('备份文件的口令', { exact: true }).fill(backupPassword);
    await restore.getByRole('button', { name: '查看恢复预览' }).click();
    await expect(restore.getByText(/2 条生活记录、1 条做法、1 份报告/)).toBeVisible();
    await restore.getByRole('button', { name: '确认恢复到本机' }).click();
    await setupAdult(restore);
    await expect(restore.getByText('已从加密备份恢复。')).toBeVisible();
    await restore.getByLabel('备份文件的口令', { exact: true }).fill(backupPassword);
    await restore.getByRole('button', { name: '查看恢复预览' }).click();
    await expect(restore.getByText(/新增 0 项，重复 9 项/)).toBeVisible();
    await shot(restore, info, 'T38-clean-restore-dedupe');
  } finally {
    await clean.close();
  }
  saveEvidence(info, 'T36-journey-network.json', {
    external,
    pageErrors,
    requestErrors,
    engine: browser.version(),
    adultPasswordLength: adultPassword.length,
  });
  expect(pageErrors).toEqual([]);
  expect(external).toEqual([]);
  expect(requestErrors).toEqual([]);
});
