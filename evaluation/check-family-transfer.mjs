import { chromium, webkit, expect } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
const address = 'http://127.0.0.1:5182/#/family/';
const version = JSON.parse(readFileSync('dist/version.json', 'utf8')).version;
const a = await chromium.launch();
const b = await webkit.launch();
const label = 'PRIVATE_FUSION_FIXTURE';
async function create(page) {
  const dialog = page.getByRole('dialog', { name: '设置成人口令' });
  await dialog.getByLabel('新的成人口令').fill('only-a-fixture');
  await dialog.getByLabel('重复成人口令').fill('only-a-fixture');
  await dialog.getByRole('button', { name: '设定口令并继续' }).click();
  await expect(dialog).toHaveCount(0);
}
try {
  const page = await a.newPage();
  const receiver = await b.newPage();
  await page.goto(address + 'courses');
  await expect(page.locator('.ty-status')).toHaveText('可断网使用', { timeout: 20000 });
  await page.context().setOffline(true);
  const courses = await page.locator('.ty-tile').count();
  await page.goto(address + 'knowledge');
  const articles = await page.locator('.ty-tile').count();
  await page.goto(address + 'island');
  const games = await page.locator('[href*="game="]').count();
  const stories = await page.locator('[href*="story="]').count();
  await page.goto(address + 'support');
  const media = await page.evaluate(async () => {
    const response = await fetch('/media/caregiver-soft-piano.mp3', { headers: { Range: 'bytes=0-15' } });
    return [response.status, (await response.arrayBuffer()).byteLength];
  });
  expect(media).toEqual([206, 16]);
  await page.locator('textarea').fill(label);
  await page.getByText('保存私密笔记').click();
  await create(page);
  await page.goto(address + 'privacy');
  await page.getByLabel('备份口令', { exact: true }).fill('backup-test-only');
  await page.getByLabel('重复备份口令').fill('backup-test-only');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: '生成加密备份' }).click();
  const file = await (await download).path();
  expect(readFileSync(file, 'utf8')).not.toContain(label);
  await receiver.goto(address + 'privacy');
  await receiver.getByLabel('选择备份文件').setInputFiles(file);
  await receiver.getByLabel('备份文件的口令').fill('backup-test-only');
  await receiver.getByRole('button', { name: '查看恢复预览' }).click();
  await expect(receiver.getByText(/另有 1 条私密资料/)).toBeVisible();
  await receiver.getByRole('button', { name: '确认恢复到本机' }).click();
  await create(receiver);
  await receiver.goto(address + 'support');
  await receiver.locator('summary').filter({ hasText: '记录此刻' }).click();
  await expect(receiver.getByText(label)).toBeVisible();
  await receiver.getByText('删除这条资料').click();
  await receiver.getByRole('button', { name: '确认删除' }).click();
  await expect(receiver.getByText(label)).toHaveCount(0);
  const result = {
    version,
    courses,
    articles,
    games,
    stories,
    media,
    encryptedParentNoteTransfer: 'chromium to webkit',
    deleted: true,
  };
  console.log(result);
  writeFileSync('docs/acceptance/evidence/launch/fusion-transfer.json', JSON.stringify(result, null, 2));
} finally {
  await a.close();
  await b.close();
}
