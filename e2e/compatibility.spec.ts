import { chromium, expect, test, webkit } from '@playwright/test';
import {
  backupPassword,
  fresh,
  home,
  publicBase,
  saveEvidence,
  setupAdult,
  shot,
  wordsToCard,
} from './helpers';

test('T02 T13 T43 演示保存真实入口、深链接隔离、旧课程工具讨论与小岛游戏', async ({ page }, info) => {
  await fresh(page);
  const oldKeys = ['xingban.candidate.v1', 'xingban.candidate.v1.corrupt'];
  await page.evaluate((keys) => {
    localStorage.setItem(keys[1], 'SYNTHETIC_CORRUPT_LEGACY_SENTINEL');
  }, oldKeys);
  expect(await page.evaluate((key) => localStorage.getItem(key), oldKeys[0])).toBeNull();
  await page.getByRole('link', { name: '更多', exact: true }).click();
  await page.getByRole('link', { name: '合成演示与原有功能' }).click();
  await expect(page.getByText('演示资料', { exact: true })).toBeVisible();
  await fresh(page);
  await page.getByRole('link', { name: '打开合成演示', exact: true }).click();
  await expect(page.getByText('演示资料', { exact: true })).toBeVisible();
  await page.goto('/#/settings');
  await page.getByRole('button', { name: '减少动效', exact: true }).click();
  await expect(page.locator('#set-reduce-motion').getByRole('button', { name: /减少动效/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), oldKeys[0]))
    .toContain('"reduceMotion":true');

  const paths = [
    ['/child-profile', /的档案/],
    ['/child-profile/tools', /评估工具/],
    ['/plan', /的支持计划/],
    ['/plan/versions', /计划版本/],
    ['/plan/report-r2', /支持计划/],
    ['/courses', /课程与活动/],
    ['/courses/C02-A01', /出门前的小准备/],
    ['/family-support', /也给自己一点照顾/],
    ['/knowledge', /科普与交流/],
    ['/collaboration', /家校社协作/],
    ['/records/report-r3', /回顾/],
    ['/child-space', /童屿小岛/],
    ['/child-space/bag', /书包带什么/],
  ] as const;
  const visited = [];
  for (const [path, heading] of paths) {
    await page.goto('/#' + path);
    await expect(page.getByRole('heading', { name: heading }).first()).toBeVisible();
    visited.push({ path, title: await page.getByRole('heading', { name: heading }).first().innerText() });
  }
  const firstItem = page.locator('[data-bag-item]').first();
  await firstItem.click();
  await page.getByRole('button', { name: '把清单做成卡' }).click();
  await expect(page.getByRole('heading', { name: '做一张书包清单' })).toBeVisible();
  const afterGame = await page.evaluate((key) => {
    const value = JSON.parse(localStorage.getItem(key)!);
    return { events: value.observations.length, town: value.town.observations.length };
  }, oldKeys[0]);
  expect(afterGame).toEqual({ events: 0, town: 0 });
  await page.goto('/#/child-profile/tools/T10/fill');
  const answers = page.locator('form input[type=radio][value="3"]');
  await expect(answers).toHaveCount(24);
  for (const answer of await answers.all()) await answer.check();
  await page.getByRole('button', { name: '保存结果并查看报告' }).click();
  await expect(page.getByRole('heading', { name: /评估报告/ }).first()).toBeVisible();
  const beforeDiscussion = await page.evaluate((key) => {
    const value = JSON.parse(localStorage.getItem(key)!) as {
      assessment: { toolResults: { toolId: string; status: string; values: { value: string }[] }[] };
    };
    return value.assessment.toolResults
      .find((result) => result.toolId === 'T10' && result.status === 'valid')
      ?.values.map((score) => score.value);
  }, oldKeys[0]);
  expect(beforeDiscussion).toHaveLength(7);
  expect(beforeDiscussion?.every((value) => value === '50.0')).toBe(true);
  await page.goto('/#/knowledge/change-of-plan');
  await expect(page.getByRole('heading', { name: '家长讨论' })).toBeVisible();
  const reply = `合成的浏览器讨论夹具 ${info.project.name}`;
  await page.getByLabel('昵称', { exact: true }).fill('合成体验者');
  await page.getByLabel('留言内容').fill(reply);
  await page.getByRole('button', { name: '发布留言' }).click();
  await expect(page.getByText('留言已发布。')).toBeVisible();
  await page.reload();
  await expect(page.getByText(reply)).toBeVisible();
  await page.goto('/#/plan/child-support');
  await expect(page.getByRole('heading', { name: /孩子|小岛|支持|家人/ }).first()).toBeVisible();
  await page.goto('/#/family');
  await page.reload();
  await expect(page.getByRole('button', { name: '安排变了' })).toBeVisible();
  await page.goto('/#/records/report-r3?example=1');
  await expect(page.getByRole('heading', { name: '生活回顾', exact: true })).toBeVisible();
  await expect(page.getByText(/这段时间还没有生活记录/)).toBeVisible();
  await expect(page.getByText('小禾', { exact: true })).toHaveCount(0);
  await page.goto('/#/child-profile/tools');
  await expect(page.getByRole('heading', { name: '旧版功能入口' })).toBeVisible();
  await page.getByRole('link', { name: '查看这项演示' }).click();
  await expect(page.getByRole('heading', { name: '评估工具' })).toBeVisible();
  const checks = await page.evaluate(
    (keys) => ({
      state: JSON.parse(localStorage.getItem(keys[0])!).prefs.reduceMotion,
      marker: localStorage.getItem(keys[1]),
    }),
    oldKeys,
  );
  expect(checks).toEqual({ state: true, marker: 'SYNTHETIC_CORRUPT_LEGACY_SENTINEL' });
  saveEvidence(info, 'T43-compatibility-routes.json', {
    visited,
    afterGame,
    checks,
    kindlAnswers: 24,
    kindlScores: beforeDiscussion,
    discussionRoundTrip: true,
    serverDirectory: 'Playwright 独立临时目录',
  });
  await shot(page, info, 'T43-old-tools-in-demo');
});

test('T04 T08 上海零点、G04 与 G01 并存时的正常入口', async ({ page }, info) => {
  await page.clock.setFixedTime(new Date('2026-12-11T15:59:59Z'));
  await fresh(page);
  await page.getByRole('button', { name: '安排变了' }).click();
  await wordsToCard(page, '本来去教学楼，改去展厅，老师陪我');
  await page.getByRole('button', { name: '保存卡片版本' }).click();
  await setupAdult(page);
  await home(page);
  await expect(page.getByRole('heading', { name: '今天还可以用' })).toBeVisible();
  await page.clock.setFixedTime(new Date('2026-12-11T16:00:01Z'));
  await expect(page.getByRole('heading', { name: '今天还可以用' })).toHaveCount(0);
  await page.getByRole('link', { name: '记录', exact: true }).click();
  await expect(page.getByText('2026-12-11 · 仅历史或预约日期')).toBeVisible();
  await expect(page.getByRole('button', { name: '修改这次安排' })).toHaveCount(0);
  await shot(page, info, 'T08-shanghai-midnight-history');
  await page.getByRole('link', { name: '更多', exact: true }).click();
  await page.getByRole('link', { name: '家庭支持计划' }).click();
  for (const [name, action] of [
    ['G04 安排变化', '用图卡说清楚去哪里'],
    ['G01 出门准备', '选择并带上水壶'],
  ]) {
    await page.getByRole('button', { name: '新建目标' }).click();
    await page.getByLabel('目标名称').fill(name);
    await page.getByLabel('想观察的行为').fill(action);
    await page.getByLabel('所属活动').fill(name);
    await page.getByRole('textbox', { name: '计划步骤 1', exact: true }).fill('出示提示');
    await page.getByRole('button', { name: '确认计划版本' }).click();
    await expect(page.getByRole('listitem').getByText(name + ' · v1', { exact: true })).toBeVisible();
    await home(page);
    await expect(page.getByRole('button', { name: '安排变了' })).toBeVisible();
    await expect(page.getByRole('button', { name: /我想说/ })).toBeVisible();
    await page.getByRole('link', { name: '更多', exact: true }).click();
    await page.getByRole('link', { name: '家庭支持计划' }).click();
  }
  await shot(page, info, 'T04-two-goals');
});

test('T22 本机文字路径和演示语音故障在不外发的条件下可恢复', async ({ browser }, info) => {
  const context = await browser.newContext({ baseURL: publicBase, serviceWorkers: 'block', locale: 'zh-CN' });
  const page = await context.newPage();
  const external: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith(publicBase)) external.push(request.url());
  });
  await page.addInitScript(() => {
    class DeniedRecognition {
      onerror?: (event: { error: string }) => void;
      start() {
        queueMicrotask(() => this.onerror?.({ error: 'not-allowed' }));
      }
      abort() {}
      stop() {}
    }
    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: DeniedRecognition });
  });
  await fresh(page);
  await page.getByRole('button', { name: '记一句', exact: true }).click();
  await expect(page.getByText(/原文不会发送给在线语音或外部模型/)).toBeVisible();
  await page.getByLabel('一句话原文').fill('我先收起了图片');
  await page.getByRole('button', { name: '请点点整理' }).click();
  await expect(page.getByText('成人 · 大人的回应')).toBeVisible();
  await page.getByRole('button', { name: '取消这次记录' }).click();
  let response = 0;
  await context.route('**/api/diandian/chat', async (route) => {
    response++;
    if (response === 1)
      await route.fulfill({ status: 503, json: { code: 'NOT_CONFIGURED', error: '无演示密钥' } });
    else if (response === 2)
      await route.fulfill({ status: 504, json: { error: '演示超时，仍可继续打字。' } });
    else await route.fulfill({ status: 200, json: { invalid: true } });
  });
  await page.goto('/#/demo');
  await page.getByRole('button', { name: '找点点聊聊' }).click();
  const dialog = page.getByRole('dialog', { name: '点点' });
  await dialog.locator('button.mic').click();
  await expect(dialog.getByText(/可以在浏览器里允许使用麦克风/)).toBeVisible();
  for (const [text, alert] of [
    ['讲一个云朵的虚构故事', /还没有填写 DeepSeek 密钥/],
    ['讲一个泡泡的虚构故事', /演示超时/],
    ['讲一个飞鱼的虚构故事', /没有收到回复/],
  ] as const) {
    await dialog.locator('textarea').fill(text);
    await dialog.getByRole('button', { name: '发送', exact: true }).click();
    await expect(dialog.getByText(alert)).toBeVisible();
    await expect(dialog.getByText(text, { exact: true })).toBeVisible();
  }
  expect(response).toBe(3);
  expect(external).toEqual([]);
  saveEvidence(info, 'T22-faults.json', {
    microphone: 'mocked denied',
    modelRequestsIntercepted: response,
    external,
  });
  await context.close();
  const unsupported = await browser.newContext({
    baseURL: publicBase,
    serviceWorkers: 'block',
    locale: 'zh-CN',
  });
  try {
    await unsupported.addInitScript(() => {
      Object.defineProperty(window, 'SpeechRecognition', { value: undefined, configurable: true });
      Object.defineProperty(window, 'webkitSpeechRecognition', { value: undefined, configurable: true });
    });
    await unsupported.route('**/api/diandian/chat', (route) =>
      route.fulfill({ status: 503, json: { code: 'NOT_CONFIGURED' } }),
    );
    const other = await unsupported.newPage();
    await other.goto('/#/demo');
    await other.getByRole('button', { name: '找点点聊聊' }).click();
    const chat = other.getByRole('dialog', { name: '点点' });
    await expect(chat.locator('button.mic')).toHaveCount(0);
    await chat.locator('textarea').fill('这里仍可用合成文字提问');
    await chat.getByRole('button', { name: '发送', exact: true }).click();
    await expect(chat.getByText(/还没有填写 DeepSeek 密钥/)).toBeVisible();
  } finally {
    await unsupported.close();
  }
});

test('T38 T47 两个浏览器引擎间传递实际加密备份', async ({ page, browserName }, info) => {
  await fresh(page);
  await page.getByRole('button', { name: '记一句', exact: true }).click();
  await page.getByLabel('一句话原文').fill('两种浏览器都能恢复的合成记录');
  await page.getByRole('button', { name: '只保留原话' }).click();
  await page.getByRole('button', { name: '确认并保存记录' }).click();
  await setupAdult(page);
  await page.getByRole('link', { name: '更多', exact: true }).click();
  await page.getByRole('link', { name: '家庭资料与备份' }).click();
  await page.getByLabel('备份口令', { exact: true }).fill(backupPassword);
  await page.getByLabel('重复备份口令').fill(backupPassword);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '生成加密备份' }).click();
  const file = (await (await download).path())!;

  const destination = await (browserName === 'chromium' ? webkit : chromium).launch();
  try {
    const receiving = await destination.newPage({
      baseURL: publicBase,
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
    });
    await receiving.goto('/#/family/privacy');
    await receiving.getByLabel('选择备份文件').setInputFiles(file);
    await receiving.getByLabel('备份文件的口令').fill(backupPassword);
    await receiving.getByRole('button', { name: '查看恢复预览' }).click();
    await expect(receiving.getByText(/1 条生活记录/)).toBeVisible();
    await receiving.getByRole('button', { name: '确认恢复到本机' }).click();
    await setupAdult(receiving);
    await receiving.getByRole('link', { name: '记录', exact: true }).click();
    await receiving.getByRole('button', { name: /随时表达/ }).click();
    await expect(receiving.getByText('两种浏览器都能恢复的合成记录')).toBeVisible();
    saveEvidence(info, 'T38-cross-engine.json', {
      previous: browserName,
      receiver: destination.browserType().name(),
      receiverVersion: destination.version(),
      restored: 1,
    });
  } finally {
    await destination.close();
  }
});
