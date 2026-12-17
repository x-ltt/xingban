import { expect, test } from '@playwright/test';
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
} from './helpers';
import { readFileSync } from 'node:fs';

test('T30 T36 T37 T40 T41 仓库密文、跨标签锁、回退防泄露、事务失败与删除', async ({
  page,
  context,
}, info) => {
  const marker = 'FIXTURE_PRIVATE_手工记录';
  const prohibitedRequests: string[] = [];
  page.on('request', (request) => {
    if (
      request.url().includes(encodeURIComponent(marker)) ||
      request.postData()?.includes(marker) ||
      request.url().includes('/api/') ||
      !request.url().startsWith(publicBase)
    )
      prohibitedRequests.push(request.url());
  });
  await fresh(page);
  await prepareOffline(page);
  await page.evaluate(() => localStorage.setItem('xingban.candidate.v1.corrupt', 'SYNTHETIC_LEGACY_BACKUP'));
  await page.getByRole('button', { name: '记一句', exact: true }).click();
  await page.getByLabel('一句话原文').fill(marker);
  await page.getByRole('button', { name: '只保留原话' }).click();
  await page.getByRole('button', { name: '确认并保存记录' }).click();
  await setupAdult(page);
  await expect(page.getByText(marker, { exact: true })).toBeVisible();
  const inspectStore = () =>
    page.evaluate(async () => {
      const result = await new Promise<Record<string, string> | null>((resolve, reject) => {
        const req = indexedDB.open('tongyu.family.private', 1);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const read = db.transaction('encrypted').objectStore('encrypted').get('family');
          read.onsuccess = () => {
            resolve(read.result ?? null);
            db.close();
          };
          read.onerror = () => reject(read.error);
        };
      });
      return {
        encrypted: result,
        url: location.href,
        local: { ...localStorage },
        session: { ...sessionStorage },
        cachePaths: (
          await Promise.all(
            (await caches.keys()).map(async (name) =>
              (await (await caches.open(name)).keys()).map((req) => req.url),
            ),
          )
        ).flat(),
      };
    });
  const storage = await inspectStore();
  expect(storage.encrypted?.format).toBe('tongyu-encrypted');
  expect(storage.encrypted?.encrypted).toBeTruthy();
  expect(JSON.stringify(storage)).not.toContain(marker);
  expect(storage.cachePaths.some((url) => url.includes('/api/'))).toBe(false);
  expect(storage.local['xingban.candidate.v1.corrupt']).toBe('SYNTHETIC_LEGACY_BACKUP');
  saveEvidence(info, 'T36-vault-metadata.json', {
    url: storage.url,
    keys: Object.keys(storage.encrypted ?? {}),
    cipherLength: storage.encrypted?.encrypted?.length,
    localKeys: Object.keys(storage.local),
    sessionKeys: Object.keys(storage.session),
    cachePaths: storage.cachePaths,
    exposedMarker: JSON.stringify(storage).includes(marker),
    prohibitedRequests,
  });

  await home(page);
  await page.getByLabel('今天只用卡片').check();
  await page.getByLabel('今天只用卡片').uncheck();
  expect((await inspectStore()).encrypted?.revision).toBe(storage.encrypted?.revision);
  await page.getByRole('button', { name: /我想说/ }).click();
  await expect(page.getByRole('heading', { name: '我想说' })).toBeVisible();
  await expect(page.getByText(marker, { exact: true })).toHaveCount(0);
  const second = await context.newPage();
  await second.goto('/#/family/records');
  await expect(second.getByRole('button', { name: '成人解锁' })).toBeVisible();
  await expect(second.getByText(marker, { exact: true })).toHaveCount(0);
  await unlock(second);
  await second.getByRole('button', { name: /随时表达/ }).click();
  await expect(second.getByText(marker, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: '求助', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '结束，回家庭' }).click();
  await expect(second.getByText(marker, { exact: true })).toHaveCount(0);
  await expect(second.getByRole('button', { name: '成人解锁' })).toBeVisible();
  await shot(second, info, 'T37-locked-other-tab');
  await second.close();
  await page.goto('/#/family/records');
  await page.getByRole('button', { name: '成人解锁' }).click();
  const dialog = page.getByRole('dialog', { name: '成人解锁' });
  await dialog.getByLabel('成人口令').fill('incorrect-test-password');
  await dialog.getByRole('button', { name: '解锁', exact: true }).click();
  await expect(dialog.getByRole('alert')).toContainText('完整性校验');
  await expect(page.getByText(marker, { exact: true })).toHaveCount(0);
  await dialog.getByLabel('成人口令').fill(adultPassword);
  await dialog.getByRole('button', { name: '解锁', exact: true }).click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole('button', { name: '记一句', exact: true }).click();
  await page.getByLabel('一句话原文').fill('用于验证失败后还能继续的合成草稿');
  await page.getByRole('button', { name: '只保留原话' }).click();
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'encrypted') {
        IDBObjectStore.prototype.put = original;
        throw new DOMException('synthetic-quota', 'QuotaExceededError');
      }
      return original.apply(this, args);
    };
  });
  await page.getByRole('button', { name: '确认并保存记录' }).click();
  await expect(page.getByRole('alert')).toContainText('未保存。草稿仍在');
  await expect(page.getByLabel('一句话原文')).toHaveValue('用于验证失败后还能继续的合成草稿');
  expect((await inspectStore()).encrypted?.revision).toBe(storage.encrypted?.revision);
  await shot(page, info, 'T40-storage-fail-draft-retained');
  await page.getByRole('button', { name: '确认并保存记录' }).dblclick();
  await expect(page.getByText('已保存生活记录。')).toBeVisible();
  await expect(page.getByRole('button', { name: /随时表达/ })).toHaveCount(2);
  const selected = page.getByRole('button', { name: '删除生活记录' });
  await selected.click();
  await page.getByRole('button', { name: '确认删除' }).click();
  await expect(page.getByRole('button', { name: /随时表达/ })).toHaveCount(1);
  await page.getByRole('link', { name: '更多', exact: true }).click();
  await page.getByRole('link', { name: '家庭资料与备份' }).click();
  await page.getByRole('button', { name: '清空这台设备的家庭资料' }).click();
  const clear = page.getByRole('dialog', { name: '清空本机家庭资料' });
  await clear.getByLabel('成人口令').fill(adultPassword);
  await clear.getByRole('button', { name: '确认清空' }).click();
  await expect(page.getByText('本机家庭资料已清空。')).toBeVisible();
  expect((await inspectStore()).encrypted).toBeNull();
  expect((await inspectStore()).local['xingban.candidate.v1.corrupt']).toBe('SYNTHETIC_LEGACY_BACKUP');
  await page.getByRole('link', { name: '记录', exact: true }).click();
  await expect(page.getByText(/还没有生活记录/)).toBeVisible();
  expect(prohibitedRequests).toEqual([]);
});

test('T14 T16 T38 T39 独立保存家庭办法、重启、备份错误不覆盖库', async ({ page }, info) => {
  await fresh(page);
  await page.getByRole('link', { name: '办法', exact: true }).click();
  await page.getByRole('button', { name: '留一个办法' }).click();
  await page.getByLabel('做法名称').fill('先看一张图');
  await page.getByLabel('一句提醒').fill('先说变化，再说没变的。');
  await page.getByRole('button', { name: '确认保留做法' }).click();
  await setupAdult(page);
  await expect(page.getByText('已保存家庭做法。')).toBeVisible();
  await page.reload();
  await unlock(page);
  await expect(page.getByText('你在相似情境保留过这个做法。', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: '仅这次不用' }).click();
  await expect(page.getByText(/还没有适合这次的家庭做法/)).toBeVisible();
  await page.getByRole('button', { name: '撤回本次排除' }).click();
  await expect(page.getByRole('button', { name: '沿用说法' })).toBeVisible();
  await page.getByRole('link', { name: '记录', exact: true }).click();
  await expect(page.getByText(/还没有生活记录/)).toBeVisible();
  await page.getByRole('link', { name: '更多', exact: true }).click();
  await page.getByRole('link', { name: '家庭资料与备份' }).click();
  await page.getByLabel('备份口令', { exact: true }).fill(backupPassword);
  await page.getByLabel('重复备份口令').fill(backupPassword);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '生成加密备份' }).click();
  const original = readFileSync((await (await download).path())!, 'utf8');
  const parsed = JSON.parse(original);
  const corrupt = {
    ...parsed,
    encrypted: (parsed.encrypted.startsWith('A') ? 'B' : 'A') + parsed.encrypted.slice(1),
  };
  const errors = [];
  for (const [bytes, password, message] of [
    [original, 'wrong-backup-password', '完整性校验'],
    [JSON.stringify(corrupt), backupPassword, '完整性校验'],
    [JSON.stringify({ ...parsed, version: 45 }), backupPassword, '版本暂不支持'],
    [original.slice(0, 100), backupPassword, '不完整'],
  ]) {
    await page
      .getByLabel('选择备份文件')
      .setInputFiles({ name: 'synthetic.json', mimeType: 'application/json', buffer: Buffer.from(bytes) });
    await page.getByLabel('备份文件的口令').fill(password);
    await page.getByRole('button', { name: '查看恢复预览' }).click();
    await expect(page.getByRole('alert')).toContainText(message);
    await expect(page.getByRole('button', { name: '确认恢复到本机' })).toHaveCount(0);
    errors.push(await page.getByRole('alert').innerText());
  }
  await shot(page, info, 'T39-tamper-rejected');
  await page.getByRole('link', { name: '办法', exact: true }).click();
  await expect(page.getByRole('button', { name: '沿用说法' })).toBeVisible();
  saveEvidence(info, 'T39-backup-rejection.json', {
    errors,
    scopedMethodStillVisible: true,
    resultPath: evidence(info, 'T39-tamper-rejected.png'),
  });
  await page.getByRole('button', { name: '下次不用' }).click();
  await expect(page.getByRole('button', { name: '沿用说法' })).toHaveCount(0);
  await page.getByRole('button', { name: '还想用' }).click();
  await expect(page.getByRole('button', { name: '沿用说法' })).toBeVisible();
  await page.getByRole('button', { name: '编辑', exact: true }).click();
  await page.getByLabel('做法名称').fill('先留一点选择时间');
  await page.getByRole('button', { name: '确认保留做法' }).click();
  await expect(page.getByText('先留一点选择时间', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: '删除办法' }).click();
  await page.getByRole('button', { name: '确认删除' }).click();
  await expect(page.getByText(/还没有家庭办法/)).toBeVisible();
});

test('T30 手工撤销私密字段后，接收者辅助文本、打印和实际文件只留选中信息', async ({
  page,
  browserName,
}, info) => {
  await fresh(page);
  const markers = [
    'PRIVATE_NOTE_FIXTURE',
    'PRIVATE_ASSESSMENT_FIXTURE',
    'PRIVATE_CARE_FIXTURE',
    'PRIVATE_CHAT_FIXTURE',
    'PRIVATE_MEDICAL_FIXTURE',
  ];
  await page.evaluate(([note, assessment, care, chat]) => {
    // Historical demo storage is deliberately separate from the family vault.
    localStorage.setItem(
      'xingban.candidate.v1',
      JSON.stringify({
        version: 1,
        observations: [{ note }],
        assessment: { toolResults: [{ note: assessment }] },
        caregiver: { privateNote: care },
        chat: [{ text: chat }],
      }),
    );
  }, markers);
  await page.getByRole('button', { name: '记一句', exact: true }).click();
  await page.getByLabel('一句话原文').fill(markers[0]);
  await page.getByRole('button', { name: '只保留原话' }).click();
  await page.getByRole('button', { name: '确认并保存记录' }).click();
  await setupAdult(page);
  await home(page);
  await page.getByRole('button', { name: '安排变了' }).click();
  await page.getByRole('button', { name: '手动填写', exact: true }).click();
  await page.getByLabel('接下来的安排').fill('去东侧活动室');
  await page.getByLabel('原因', { exact: true }).fill(markers[4]);
  await page.getByText('给大人的回应提示', { exact: true }).click();
  await page.getByLabel('自定义提示').fill('PRIVATE_RESPONSE_FIXTURE');
  await page.getByRole('button', { name: '确认这张卡' }).click();
  await page.getByRole('button', { name: '纸卡与交接' }).click();
  await page.getByLabel('选择用途').selectOption('handoff');
  await expect(page.getByRole('button', { name: '下载接收者内容' })).toBeDisabled();
  await page.getByLabel('给接手人的回应提示').check();
  await page.getByLabel('给接手人的回应提示').uncheck();
  await page.getByLabel('这次允许转达的安排').check();
  const recipient = page.getByRole('article', { name: '接收者视角' });
  await expect(recipient).toContainText('去东侧活动室。');
  const snapshot = await recipient.ariaSnapshot();
  expect(snapshot).not.toContain('PRIVATE');
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载接收者内容' }).click();
  const file = await downloaded;
  await file.saveAs(evidence(info, 'T30-allowlisted-output.json'));
  const json = readFileSync(evidence(info, 'T30-allowlisted-output.json'), 'utf8');
  expect(json).not.toContain('PRIVATE');
  expect(json).not.toMatch(/revision|eventId|childId|original/);
  await page.emulateMedia({ media: 'print' });
  await expect(recipient).not.toContainText('PRIVATE');
  if (browserName === 'chromium')
    await page.pdf({
      path: evidence(info, 'T30-allowlisted-recipient.pdf'),
      printBackground: true,
      preferCSSPageSize: true,
    });
  saveEvidence(info, 'T30-accessible-receiver.json', { snapshot, forbiddenMarkers: markers.length + 1 });
});
