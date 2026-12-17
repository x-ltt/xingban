import { createServer } from 'node:http';
import { readdir, readFile } from 'node:fs/promises';
import { resolve, relative, extname } from 'node:path';
import { expect, test } from '@playwright/test';
import { backupPassword, fresh, prepareOffline, saveEvidence, setupAdult, shot, unlock } from './helpers';

const mime: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

test('T33 T34 首页预缓存带 Vary 头时仍可关页断网重开', async ({ page, context }, info) => {
  await fresh(page);
  await prepareOffline(page);
  const cached = await page.evaluate(async () => {
    const name = (await caches.keys()).find((key) => key.startsWith('tongyu-shell-'));
    if (!name) throw new Error('没有已准备的构建缓存。');
    const cache = await caches.open(name);
    const html = await cache.match('/index.html', { ignoreVary: true });
    if (!html) throw new Error('首页不在预缓存中。');

    const headers = new Headers(html.headers);
    const originalVary = headers.get('Vary');
    headers.set('Vary', 'X-Tongyu-Test-Variant');
    await cache.delete('/index.html', { ignoreVary: true });
    await cache.put(
      new Request('/index.html', { headers: { 'X-Tongyu-Test-Variant': 'precache' } }),
      new Response(await html.text(), { headers }),
    );

    return {
      name,
      originalVary,
      defaultMatch: Boolean(await cache.match('/index.html')),
      pathMatch: Boolean(await cache.match('/index.html', { ignoreVary: true })),
    };
  });
  expect(cached).toMatchObject({ defaultMatch: false, pathMatch: true });

  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();
  try {
    await fresh(offline);
    await expect(offline.getByRole('link', { name: '查看离线和版本状态' })).toHaveText('正在离线使用');
    expect(await offline.evaluate(() => navigator.onLine)).toBe(false);
    saveEvidence(info, 'T34-navigation-cache-variant.json', { ...cached, coldStart: true });
  } finally {
    await context.setOffline(false);
    await offline.close();
  }
});

test('T35 真实服务线程更新失败保留旧包与资料，随后切换更新夹具', async ({ page }, info) => {
  const directory = resolve('dist');
  const shipped = JSON.parse(await readFile(resolve(directory, 'version.json'), 'utf8')).version as string;
  const update = shipped + '.fixture2';
  const replacedAssets = new Map(
    (await readdir(resolve(directory, 'assets')))
      .filter((file) => /\.(js|css)$/.test(file))
      .map((file) => [file, file.replace(/\.(js|css)$/, '.fixture2.$1')]),
  );
  const decodeAsset = new Map([...replacedAssets].map(([old, next]) => [next, old]));
  let phase: 'shipped' | 'broken' | 'updated' = 'shipped';
  const requests: { phase: string; path: string; status: number }[] = [];
  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (url.pathname === '/index.html') {
      response.writeHead(307, { Location: '/' }).end();
      return;
    }
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    const original = path.startsWith('/assets/')
      ? '/assets/' + (decodeAsset.get(path.slice(8)) ?? path.slice(8))
      : path;
    const file = resolve(directory, '.' + original);
    if (relative(directory, file).startsWith('..')) {
      response.writeHead(404).end();
      return;
    }
    try {
      let body: Buffer | string = await readFile(file);
      if (phase !== 'shipped' && /\.(js|html|json)$/.test(path)) {
        body = body.toString().replaceAll(shipped, phase === 'broken' ? update + '.broken' : update);
        for (const [oldAsset, replacement] of replacedAssets) body = body.replaceAll(oldAsset, replacement);
        if (phase === 'broken' && path === '/sw.js')
          body = body.replace('/brand/tongyu-512.png', '/fixture-missing-icon.png');
      }
      requests.push({ phase, path, status: 200 });
      response.writeHead(200, {
        'Content-Type': mime[extname(path)] ?? 'application/octet-stream',
        'Cache-Control': 'no-cache',
        Vary: 'Origin',
      });
      response.end(body);
    } catch {
      requests.push({ phase, path, status: 404 });
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const port = (server.address() as { port: number }).port;
  const start = `http://127.0.0.1:${port}/#/family`;
  try {
    const entry = await page.request.get(new URL('/index.html', start).href, { maxRedirects: 0 });
    expect(entry.status()).toBe(307);
    expect(entry.headers().location).toBe('/');
    await page.goto(start);
    await expect(page.getByRole('link', { name: '查看离线和版本状态' })).toHaveText('可断网使用');
    await page.getByRole('button', { name: '记一句', exact: true }).click();
    await page.getByLabel('一句话原文').fill('更新前保留的合成记录');
    await page.getByRole('button', { name: '只保留原话' }).click();
    await page.getByRole('button', { name: '确认并保存记录' }).click();
    await setupAdult(page);
    await page.getByRole('link', { name: '更多', exact: true }).click();
    await expect(page.getByText('构建 ' + shipped, { exact: false })).toBeVisible();

    phase = 'broken';
    await page.evaluate(async () =>
      (await navigator.serviceWorker.getRegistration('/'))
        ?.update()
        .then(() => true)
        .catch(() => false),
    );
    await expect
      .poll(() => requests.some((req) => req.path === '/fixture-missing-icon.png' && req.status === 404))
      .toBe(true);
    await expect(page.getByRole('button', { name: '保存后切换到新版' })).toHaveCount(0);
    await page.reload();
    await expect(page.getByText('构建 ' + shipped, { exact: false })).toBeVisible();
    await page.getByRole('link', { name: '记录', exact: true }).click();
    await unlock(page);
    await page.getByRole('button', { name: /随时表达/ }).click();
    await expect(page.getByText('更新前保留的合成记录', { exact: true })).toBeVisible();
    await shot(page, info, 'T35-old-preserved-on-failed-update');

    phase = 'updated';
    await page.getByRole('link', { name: '更多', exact: true }).click();
    await page.evaluate(async () =>
      (await navigator.serviceWorker.getRegistration('/'))
        ?.update()
        .then(() => true)
        .catch(() => false),
    );
    await page.getByRole('button', { name: '保存后切换到新版' }).click();
    await expect(page.getByText('构建 ' + update, { exact: false })).toBeVisible();
    await page.getByRole('link', { name: '记录', exact: true }).click();
    await unlock(page);
    await page.getByRole('button', { name: /随时表达/ }).click();
    await expect(page.getByText('更新前保留的合成记录', { exact: true })).toBeVisible();
    saveEvidence(info, 'T35-update-fixture.json', {
      shipped,
      update,
      phases: requests.filter((item) => item.path === '/sw.js' || item.status !== 200),
      recordAfterUpdate: 1,
    });
  } finally {
    await page.close();
    server.closeAllConnections();
    await new Promise<void>((done) => server.close(() => done()));
  }
});

test('T35 T39 损坏的库拒绝覆盖旧内容，使用验证过的加密备份修复', async ({ page }, info) => {
  await page.goto('/#/family');
  await page.getByRole('button', { name: '记一句', exact: true }).click();
  await page.getByLabel('一句话原文').fill('损坏恢复演练记录');
  await page.getByRole('button', { name: '只保留原话' }).click();
  await page.getByRole('button', { name: '确认并保存记录' }).click();
  await setupAdult(page);
  await page.getByRole('link', { name: '更多', exact: true }).click();
  await page.getByRole('link', { name: '家庭资料与备份' }).click();
  await page.getByLabel('备份口令', { exact: true }).fill(backupPassword);
  await page.getByLabel('重复备份口令').fill(backupPassword);
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: '生成加密备份' }).click();
  const archive = (await (await downloaded).path())!;
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('tongyu.family.private', 1);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction('encrypted', 'readwrite');
          const store = tx.objectStore('encrypted');
          const read = store.get('family');
          read.onsuccess = () => {
            store.put({ ...read.result, version: 99 }, 'family');
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => reject(tx.error);
        };
      }),
  );
  await page.reload();
  await expect(page.getByText('这台设备的资料暂时无法读取')).toBeVisible();
  await page.getByLabel('选择备份文件').setInputFiles(archive);
  await page.getByLabel('备份文件的口令').fill(backupPassword);
  await page.getByRole('button', { name: '查看恢复预览' }).click();
  await expect(page.getByText(/恢复后共有.*1 条生活记录/)).toBeVisible();
  await page.getByRole('button', { name: '确认用备份修复本机' }).click();
  await setupAdult(page);
  await page.getByRole('link', { name: '记录', exact: true }).click();
  await page.getByRole('button', { name: /随时表达/ }).click();
  await expect(page.getByText('损坏恢复演练记录')).toBeVisible();
  await shot(page, info, 'T39-damaged-vault-restored');
});
