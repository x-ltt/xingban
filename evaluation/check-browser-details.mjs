import { chromium, expect } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

const address = new URL(process.argv[2] ?? 'http://127.0.0.1:5182/');
if (address.protocol !== 'http:' || address.hostname !== '127.0.0.1')
  throw new Error('This check uses only loopback.');
const version = JSON.parse(readFileSync('dist/version.json', 'utf8')).version;
const output = 'docs/acceptance/evidence/launch';
const browser = await chromium.launch();
const context = await browser.newContext({
  locale: 'zh-CN',
  timezoneId: 'Asia/Shanghai',
  serviceWorkers: 'block',
});
const page = await context.newPage();
try {
  await page.addInitScript(() => {
    window.print = () => {};
  });
  let resume;
  const preparation = new Promise((resolve) => {
    resume = resolve;
  });
  await page.route(/\/assets\/FamilyApp-[\w-]+\.js$/, async (route) => {
    await preparation;
    await route.continue();
  });
  await page.goto(new URL('#/family', address).href, { waitUntil: 'commit' });
  await expect(page.getByText('正在打开童屿同行…', { exact: true })).toBeVisible();
  await page.screenshot({ path: output + '/T42-loading-state.png' });
  resume();
  await expect(page.getByRole('button', { name: '安排变了', exact: true })).toBeVisible();
  await page.unroute(/\/assets\/FamilyApp-[\w-]+\.js$/);

  const mainAction = page.getByRole('button', { name: '安排变了', exact: true });
  await page.getByRole('heading', { level: 1 }).focus();
  const firstChoice = page.getByRole('button', { name: '给孩子选', exact: true });
  const homeOrder = [
    firstChoice,
    page.getByRole('button', { name: '改问题和选项', exact: true }),
    mainAction,
    page.getByRole('button', { name: '我想说', exact: true }),
    page.getByRole('button', { name: '做件日常小事', exact: true }),
    page.getByRole('button', { name: '记一句', exact: true }),
    page.getByRole('checkbox', { name: '今天只用卡片' }),
    page.getByRole('button', { name: '编辑常用表达' }),
    page.getByRole('link', { name: '开始今天的活动' }),
    page.getByRole('link', { name: '换个活动' }),
    page.getByRole('link', { name: '回看记录' }),
  ];
  for (const target of homeOrder) {
    await page.keyboard.press('Tab');
    await expect(target).toBeFocused();
    await expect(target).toHaveCSS('outline-style', 'solid');
  }
  await page.getByRole('heading', { level: 1 }).focus();
  await page.keyboard.press('Tab');
  await expect(firstChoice).toBeFocused();
  await expect(firstChoice).toHaveCSS('outline-style', 'solid');

  await page.setViewportSize({ width: 390, height: 844 });
  const emptyPages = [
    ['methods', '我家的办法', '还没有家庭办法'],
    ['records', '生活记录', '还没有生活记录'],
    ['plans', '家庭支持计划', '还没有计划'],
    ['review', '生活回顾', '还没有生活记录'],
  ];
  for (const [route, title, empty] of emptyPages) {
    await page.goto(new URL(`#/family/${route}`, address).href);
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
    await expect(page.getByText(empty, { exact: false })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.screenshot({ path: `${output}/T42-empty-${route}-390.png`, animations: 'disabled' });
  }

  await page.goto(new URL('#/family', address).href);
  await page.getByRole('button', { name: '记一句', exact: true }).click();
  await page.getByLabel('一句话原文').fill('SYNTHETIC_HISTORY_ONLY');
  await page.getByRole('button', { name: '只保留原话' }).click();
  await page.getByRole('button', { name: '确认并保存记录' }).click();
  const gate = page.getByRole('dialog', { name: '设置成人口令' });
  await gate.getByLabel('新的成人口令').fill('history-fixture-phrase');
  await gate.getByLabel('重复成人口令').fill('history-fixture-phrase');
  await gate.getByRole('button', { name: '设定口令并继续' }).click();
  await expect(page.getByText('SYNTHETIC_HISTORY_ONLY', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: '今天', exact: true }).click();
  await page.getByRole('button', { name: /我想说/ }).click();
  await expect(page.getByRole('button', { name: '暂停', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: '安排变了', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: '成人解锁' })).toBeVisible();
  await expect(page.getByText('SYNTHETIC_HISTORY_ONLY', { exact: true })).toHaveCount(0);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('link', { name: '今天', exact: true }).click();
  await page.getByRole('button', { name: /做件日常小事/ }).click();
  await page.getByLabel('卡片名称').fill('多页打印验收清单');
  const paragraph = '准备出门前把需要带的东西放到门边，再和家人一起看看有没有遗漏。';
  for (let step = 1; step <= 24; step++) {
    if (step > 3) await page.getByRole('button', { name: '添加一步' }).click();
    await page.getByLabel(`步骤 ${step}`, { exact: true }).fill(`第${step}步验证。${paragraph.repeat(4)}`);
  }
  await page.getByRole('button', { name: '确认这张卡' }).click();
  await page.getByRole('button', { name: '纸卡与交接' }).click();
  await page.getByLabel('选择用途').selectOption('child');
  await expect(page.getByLabel('纸卡预览').getByRole('listitem')).toHaveCount(24);
  await page.pdf({
    path: output + '/T31-multipage-child.pdf',
    printBackground: true,
    preferCSSPageSize: true,
  });

  await page.goto(new URL('#/demo', address).href);
  await expect(page.locator('.home-intro h1')).toBeVisible();
  await page.screenshot({ path: output + '/T42-legacy-home-reference.png', animations: 'disabled' });
  await page.goto(new URL('#/plan/child-support', address).href);
  await page.getByLabel('去哪里', { exact: true }).fill('合成室内活动区');
  await page.getByLabel('找谁问', { exact: true }).fill('合成值班老师');
  await page.getByRole('button', { name: '保存现场提示' }).click();
  await page.getByRole('button', { name: '打印已保存的纸卡' }).click();
  await expect(page.locator('body')).toHaveClass(/town-printing/);
  await page.emulateMedia({ media: 'print' });
  await page.pdf({
    path: output + '/T43-legacy-support.pdf',
    printBackground: true,
    preferCSSPageSize: true,
  });
  writeFileSync(
    output + '/browser-details.json',
    JSON.stringify(
      {
        version,
        loadingState: true,
        historyGuard: true,
        legacyPrint: true,
        keyboardFocus: true,
        familyEmptyPagesAt390: emptyPages.map(([route]) => route),
        longPrintSteps: 24,
        syntheticFixture: true,
        chromium: browser.version(),
      },
      null,
      2,
    ),
  );
  console.log(
    'Loading, keyboard focus, mobile empty states, navigation history lock and legacy print were verified.',
  );
} finally {
  await browser.close();
}
