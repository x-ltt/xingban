// npm run build, npm start, then node evaluation/check-play-studio.mjs
import { chromium, webkit } from 'playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { strict as assert } from 'node:assert';
const base = 'http://127.0.0.1:5178/';
const { version } = JSON.parse(await readFile('dist/version.json', 'utf8'));
assert.equal((await (await fetch(base + 'version.json')).json()).version, version);
const folder = 'logs/studio-viewports/' + version;
await mkdir(folder, { recursive: true });
const output = { version, measurements: [], issues: [] };
const views = [
  [320, 568],
  [375, 667],
  [390, 844],
  [568, 320],
  [667, 375],
  [844, 390],
  [915, 412],
  [768, 1024],
  [1280, 720],
];
for (const engine of [chromium, webkit]) {
  const b = await engine.launch();
  try {
    const p = await b.newPage({
      locale: 'zh-CN',
      hasTouch: true,
      isMobile: true,
      viewport: { width: 844, height: 390 },
    });
    p.setDefaultTimeout(12000);
    p.on('pageerror', (error) => output.issues.push({ engine: engine.name(), error: error.message }));
    const tap = (name) => p.getByRole('button', { name, exact: true }).tap();
    await p.goto(base + '#/family/island');
    await tap('我的岛');
    const check = async (name) => {
      await p.locator('.game-pane').waitFor();
      for (const [width, height] of views) {
        await p.setViewportSize({ width, height });
        const measure = await p.evaluate(async () => {
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const pane = document.querySelector('.game-pane');
          const dock = document.querySelector('.island-bar');
          const frame = (element) => element.getBoundingClientRect();
          const issues = [];
          if (
            document.documentElement.scrollWidth > innerWidth + 1 ||
            pane.scrollWidth > pane.clientWidth + 1
          )
            issues.push('横向溢出');
          if (frame(pane).bottom > frame(dock).top + 1) issues.push('挡住操作栏');
          for (const el of document.querySelectorAll(
            '.game-bar button,.isle-menu button,.island-bar button,.island-bar a',
          )) {
            const { left, top, width: w, height: h, right, bottom } = frame(el);
            const target = document.elementFromPoint(left + w / 2, top + h / 2);
            if (
              left < -0.5 ||
              right > innerWidth + 0.5 ||
              top < -0.5 ||
              bottom > innerHeight + 0.5 ||
              !el.contains(target)
            )
              issues.push('触点不可达 ' + (el.getAttribute('aria-label') || el.textContent));
          }
          for (const el of document.querySelectorAll('.furniture i')) {
            if (Math.min(frame(el).height, frame(el).width) < 35) issues.push('物件过小');
          }
          return { issues, scroll: pane.scrollHeight - pane.clientHeight, screen: [innerWidth, innerHeight] };
        });
        const data = { name, engine: engine.name(), width, height, ...measure };
        output.measurements.push(data);
        if (measure.issues.length) output.issues.push(data);
        if (width === 844 || width === 375)
          await p.screenshot({ path: folder + '/' + engine.name() + '-' + name + '-' + width + '.png' });
      }
      await p.setViewportSize({ width: 844, height: 390 });
    };
    await check('hub');
    for (const [label, file] of [
      ['布置', 'build'],
      ['一起玩', 'together'],
      ['教点点', 'teach'],
      ['编故事', 'story'],
      ['安心港', 'calm'],
      ['邮局', 'mail'],
      ['我的偏好', 'prefs'],
      ['去旅行', 'travel'],
    ]) {
      await tap(label);
      await check(file);
      if (file === 'travel') {
        await tap('去坐火车');
        await check('visit');
        await tap('返回');
      }
      await tap('返回');
    }
    await tap('我的偏好');
    await p.getByRole('button', { name: /大按钮/ }).tap();
    await tap('选好了');
    await check('large');
  } finally {
    await b.close();
  }
}
await writeFile(folder + '/checks.json', JSON.stringify(output, null, 2));
console.log(folder, output.measurements.length, 'measurements', output.issues.length, 'issues');
console.log(output.issues.slice(0, 6));
if (output.issues.length) process.exitCode = 1;
