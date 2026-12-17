// Replay only the already-scored batch in isolated offline browser profiles.
import { chromium, webkit } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
const address = process.argv[2] ?? 'http://127.0.0.1:5182/';
const url = new URL(address);
assert(url.hostname === '127.0.0.1' && url.protocol === 'http:');
const dir = 'docs/quicknote-blind/';
import { rows, batches } from './note-browser-fixtures.mjs';
const { version } = JSON.parse(readFileSync('dist/version.json', 'utf8'));
const labels = {
  expression: '孩子的表达',
  behavior: '看到的动作',
  response: '大人的回应',
  inference: '成人推测',
  result: '后来发生的事',
  opportunity: '发生机会',
  outcome: '步骤结果',
  support: '帮助方式',
  rushed: '时间压力',
};
async function runBatch(engine, browser, items) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN' });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (error) => console.error(engine.name(), 'page error', error.message));
  let current;
  const log = [];
  try {
    const response = await context.request.get(url.origin + '/version.json');
    assert.equal((await response.json()).version, version);
    await page.goto(url.origin + '/#/family');
    await page
      .getByRole('link', { name: '查看离线和版本状态' })
      .getByText(/可断网使用/)
      .or(page.getByText(/可断网使用/))
      .first()
      .waitFor();
    await context.setOffline(true);
    // Pace navigation for WebKit. Repeated history writes can be throttled
    // if the automation changes the route more than 100 times in 30s.
    const press = async (name) => page.getByRole('button', { name, exact: true }).click();
    for (const q of items) {
      current = q.id;
      // One note can involve three navigations. This is rate limiting only.
      if (engine.name() === 'webkit') await new Promise((resolve) => setTimeout(resolve, 1000));
      if (log.length) await page.getByRole('link', { name: '今天', exact: true }).click();
      if (q.steps.length) {
        await press('做件日常小事');
        const editor = page.locator('.ty-editor-row');
        await editor.first().waitFor();
        for (let j = await editor.count(); j > q.steps.length; j--)
          await editor.last().getByText('移除', { exact: true }).click();
        for (const [k, name] of q.steps.entries())
          await page.getByLabel('步骤 ' + (k + 1), { exact: true }).fill(name);
        await press('确认这张卡');
      }
      await press('记一句');
      await page.getByLabel('一句话原文').fill(q.text);
      await press('请点点整理');
      await page.getByRole('button', { name: '确认并保存记录' }).and(page.locator(':enabled')).waitFor();
      const actual = await page.locator('.ty-fact').evaluateAll((items) =>
        items.map((item) => {
          const controls = item.querySelectorAll('input,select');
          return {
            title: item.querySelector('strong').textContent,
            value: controls[0].value,
            source: controls[1].value,
            evidence: item.querySelector('.ty-evidence').textContent.replace(/^依据：/, ''),
          };
        }),
      );
      const expected = q.actual.map((f) => ({
        title: f.subject + ' · ' + labels[f.field],
        value: f.value,
        source: f.source,
        evidence: f.evidence,
      }));
      assert.deepEqual(actual, expected, q.id);
      log.push({ id: q.id, actual });
      if (log.length % 20 === 0) console.log(engine.name(), log.length);
    }
    return log;
  } catch (e) {
    console.log(engine.name(), current, (await page.locator('body').innerText()).slice(-200));
    throw e;
  } finally {
    await context.close();
  }
}
async function run(engine) {
  const browser = await engine.launch();
  try {
    // Optionally isolate each sealed batch in a separate offline profile.
    const profiles = process.argv.includes('--per-batch') ? batches.length : 1;
    const count = rows.length / profiles;
    assert(Number.isInteger(count));
    const groups = Array.from({ length: profiles }, (_, i) => rows.slice(i * count, (i + 1) * count));
    const log = (await Promise.all(groups.map((items) => runBatch(engine, browser, items)))).flat();
    assert.deepEqual(
      log.map((x) => x.id),
      rows.map((x) => x.id),
    );
    const fields = log.flatMap((x) => x.actual).length;
    writeFileSync(
      dir + engine.name() + '.json',
      JSON.stringify(
        {
          version,
          engine: engine.name(),
          browser: browser.version(),
          offline: true,
          profiles,
          notes: log.length,
          fields,
          rows: log,
        },
        null,
        2,
      ) + '\n',
    );
    console.log(engine.name(), log.length, 'notes', fields, 'fields');
  } finally {
    await browser.close();
  }
}
const results = await Promise.allSettled([run(chromium), run(webkit)]);
for (const r of results)
  if (r.status === 'rejected') {
    console.error(r.reason);
    process.exitCode = 1;
  }
