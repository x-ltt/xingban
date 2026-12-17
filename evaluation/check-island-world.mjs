// Run after npm run build and npm start. Each run uses an empty browser profile.
import { chromium } from 'playwright';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { strict as assert } from 'node:assert';

const base = 'http://127.0.0.1:5178/';
const { version } = JSON.parse(await readFile('dist/version.json', 'utf8'));
assert.equal(
  (await (await fetch(base + 'version.json')).json()).version,
  version,
  '启动与 dist 一致的预览服务',
);
const folder = 'logs/island-world/' + version;
await mkdir(folder, { recursive: true });
const browser = await chromium.launch();
const results = { version, measurements: [], errors: [] };
const screens = [
  [320, 568],
  [390, 844],
  [568, 256],
  [568, 320],
  [667, 280],
  [667, 375],
  [812, 306],
  [844, 390],
  [915, 322],
  [915, 412],
  [1024, 768],
  [1280, 800],
];
const routes = ['map', 'home', 'desk', 'change', 'shop', 'rest', 'play'];
const p = await browser.newPage({ locale: 'zh-CN', hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
p.on('pageerror', (error) => results.errors.push(error.message));
p.setDefaultTimeout(10_000);
const shot = (name) => p.screenshot({ path: folder + '/' + name + '.png', animations: 'disabled' });
const button = (name) => p.getByRole('button', { name, exact: true });
async function measure(scene, width, height) {
  const measured = await p.evaluate(() => {
    const dock = document.querySelector('.island-bar').getBoundingClientRect();
    const stage = document.querySelector('.world-view').getBoundingClientRect();
    const controls = document.querySelectorAll(
      '.world-head a,.world-head button,.shore,.visitor,.hotspot,.beach-ball,.thing,.invite,.island-bar button,.island-bar a',
    );
    const misses = [];
    for (const node of controls) {
      const r = node.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      const caption = node.querySelector('strong,.hotspot span')?.getBoundingClientRect();
      const clipped =
        caption &&
        (caption.left < 0 || caption.right > innerWidth + 0.5 || caption.bottom > stage.bottom + 1);
      const hidden =
        r.top < -0.5 || r.left < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5;
      if (!node.contains(hit) || r.height < 43.9 || r.width < 43.9 || hidden || clipped) {
        misses.push({
          text: node.ariaLabel || node.innerText,
          hidden,
          clipped,
          hit: node.contains(hit),
          rect: r.toJSON(),
        });
      }
    }
    return {
      width: innerWidth,
      overflow: document.body.scrollWidth - innerWidth,
      controls: controls.length,
      overlap: Math.max(0, stage.bottom - dock.top),
      misses,
    };
  });
  const row = { scene, width, height, ...measured };
  results.measurements.push(row);
  if (row.misses.length || row.overlap > 1 || row.overflow > 0 || measured.width !== width)
    results.errors.push(row);
}
try {
  for (const scene of routes) {
    await p.goto(base + '#/family/island' + (scene === 'map' ? '' : '?place=' + scene));
    await p.locator('[data-scene="' + scene + '"]').waitFor();
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(340);
    for (const [width, height] of screens) {
      await p.setViewportSize({ width, height });
      await p.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      await measure(scene, width, height);
      if (width === 844 || width === 390 || width === 1280 || width === 568) await shot(scene + '-' + width);
    }
  }
  await p.setViewportSize({ width: 844, height: 390 });
  await button('一起玩').tap();
  await shot('invite');
  await button('我先看看').tap();
  await button('我想说').tap();
  await shot('voice');
  await button('回到游戏').tap();
  await p.goto(base + '#/family/island?place=desk');
  await button('装入水杯').tap();
  await button('装入图书').tap();
  await button('装入笔袋').tap();
  await button('装入苹果').tap();
  await p.waitForTimeout(550);
  assert.equal(
    await p.evaluate(() => document.querySelector('.world-view').getBoundingClientRect().top),
    0,
    '取放物品后场景不应滚动',
  );
  await shot('packed');
  await button('拉好拉链').tap();
  await button('看出门卡').tap();
  await shot('review');
  await button('出示给家人').tap();
  await p.locator('.departure').waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  await shot('parent');
  await p.pdf({ path: folder + '/four-items.pdf', preferCSSPageSize: true, printBackground: true });
} finally {
  await writeFile(folder + '/checks.json', JSON.stringify(results, null, 2) + '\n');
  await browser.close();
}
console.log(
  folder,
  results.measurements.length,
  'screens',
  results.measurements.reduce((sum, row) => sum + row.controls, 0),
  'controls',
  results.errors.length,
  'errors',
);
assert.deepEqual(results.errors, []);
