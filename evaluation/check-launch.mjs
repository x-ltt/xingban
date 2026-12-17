import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [mode, rawAddress] = process.argv.slice(2);
if (!['desktop', 'dev'].includes(mode) || !rawAddress) {
  throw new Error('Usage: node evaluation/check-launch.mjs desktop|dev http://127.0.0.1:PORT/');
}
const address = new URL(rawAddress);
if (address.protocol !== 'http:' || address.hostname !== '127.0.0.1')
  throw new Error('The launch probe uses loopback only.');

const output = 'docs/acceptance/evidence/launch';
mkdirSync(output, { recursive: true });
let localDev;
if (mode === 'dev') {
  const alreadyListening = await fetch(address, { signal: AbortSignal.timeout(1400) }).then(
    () => true,
    () => false,
  );
  if (alreadyListening) throw new Error('Choose an unused loopback port for the dev probe.');
  localDev = spawn(
    process.execPath,
    ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', address.port, '--strictPort'],
    { windowsHide: true, stdio: 'ignore' },
  );
}

let browser;
try {
  if (localDev) {
    let ready = false;
    for (let attempt = 0; attempt < 35; attempt++) {
      ready = await fetch(address, { signal: AbortSignal.timeout(1000) }).then(
        (response) => response.ok,
        () => false,
      );
      if (ready) break;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    if (!ready) throw new Error('Dev startup did not respond.');
  }
  browser = await chromium.launch();
  const page = await browser.newPage({ locale: 'zh-CN', timezoneId: 'Asia/Shanghai' });
  await page.goto(new URL('#/family', address).href);
  await page.getByRole('button', { name: '安排变了', exact: true }).waitFor();
  if (mode === 'desktop') await page.getByText('可断网使用', { exact: true }).first().waitFor();
  else await page.getByText('开发环境', { exact: true }).first().waitFor();
  const app = await page.evaluate(async () => ({
    title: document.title,
    controller: navigator.serviceWorker.controller?.scriptURL ?? null,
    address: location.href,
  }));
  const version = mode === 'desktop' ? await (await fetch(new URL('/version.json', address))).json() : null;
  const expected = mode === 'desktop' ? JSON.parse(readFileSync('dist/version.json', 'utf8')).version : null;
  if (mode === 'desktop' && (!app.controller || version.version !== expected))
    throw new Error('Desktop launcher is not serving the current build.');
  if (mode === 'dev' && app.controller) throw new Error('Production worker is controlling the dev origin.');
  const proof = {
    mode,
    ...app,
    version,
    expected,
    browser: browser.version(),
    verifiedAt: new Date().toISOString(),
  };
  writeFileSync(
    `${output}/${mode === 'dev' ? 'dev-origin' : 'desktop'}.json`,
    JSON.stringify(proof, null, 2),
  );
  await page.screenshot({ path: `${output}/${mode}-home.png`, fullPage: true });
  console.log(JSON.stringify(proof));
} finally {
  await browser?.close();
  localDev?.kill();
}
