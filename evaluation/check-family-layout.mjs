import { chromium, webkit, expect } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

const root = 'http://127.0.0.1:5182/';
const home = root + '#/family';
const output = 'docs/acceptance/evidence/launch/';
const version = JSON.parse(readFileSync('dist/version.json', 'utf8')).version;
expect((await (await fetch(root + 'version.json')).json()).version).toBe(version);
const save = (name, value) => writeFileSync(output + name, JSON.stringify(value, null, 2) + '\n');
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 390, height: 844 } });
  await page.goto(home);
  await expect(page.locator('.ty-status')).toHaveText('可断网使用');
  await page.screenshot({ path: output + 'T42-home-links-390.png', fullPage: true });
  await page.getByRole('button', { name: '记一句', exact: true }).click();
  await page.getByLabel('一句话原文').fill('他指了休息，我把积木收起来了');
  await page.getByRole('button', { name: '请点点整理' }).click();
  const fact = page.locator('.ty-fact').first();
  await expect(fact.locator('.ty-evidence')).toBeVisible();
  const border = await fact.evaluate((el) => [
    parseFloat(getComputedStyle(el).borderLeftWidth),
    parseFloat(getComputedStyle(el).borderTopWidth),
  ]);
  expect(border).toEqual([0, 1]);
  await page.screenshot({ path: output + 'T18-quick-evidence-390.png', fullPage: true });
  await page.goto(home);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole('button', { name: '我想说', exact: true }).click();
  const pause = page.getByRole('button', { name: '暂停', exact: true });
  await pause.click();
  await expect(pause).toHaveAttribute('aria-pressed', 'true');
  const words = page.locator('.ty-child-words');
  await expect(words).toHaveAttribute('aria-live', 'polite');
  await expect(words).toHaveCSS('border-left-width', '0px');
  await page.screenshot({ path: output + 'T10-pause-320.png', fullPage: true });
  save('side-tab-layout.json', {
    build: version,
    pause: { width: 320, live: true, pressed: true, leftBorder: 0 },
    quickNote: { width: 390, evidenceVisible: true, leftBorder: border[0], topBorder: border[1] },
  });
} finally {
  await browser.close();
}
const safari = await webkit.launch();
const runs = [];
try {
  for (let i = 1; i <= 10; i++) {
    const context = await safari.newContext();
    try {
      const first = await context.newPage();
      await first.goto(home);
      await expect(first.locator('.ty-status')).toHaveText('可断网使用', { timeout: 20000 });
      await first.close();
      await context.setOffline(true);
      const offline = await context.newPage();
      await offline.goto(home);
      await expect(offline.locator('.ty-status')).toHaveText('正在离线使用');
      await expect(offline.locator('.home-today-art img')).toBeVisible();
      await offline.locator('.home-today-art img').evaluate((el) => el.decode());
      await offline.getByRole('link', { name: '开始今天的活动' }).click();
      await expect(offline.getByRole('button', { name: '做成步骤卡' })).toBeVisible();
      await offline.close();
      runs.push({ index: i, result: 'passed' });
      console.log('WebKit', i, version);
    } finally {
      await context.setOffline(false);
      await context.close();
    }
  }
} finally {
  save('T34-webkit-cold-starts.json', { version, engine: safari.version(), runs });
  await safari.close();
}
