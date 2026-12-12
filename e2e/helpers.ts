import { expect, type Page, type TestInfo } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

export const adultPassword = 'Only-for-tests-2026';
export const backupPassword = 'Backup-for-tests-2026';
export const publicBase = 'http://127.0.0.1:5191';

export function evidence(test: TestInfo, name: string): string {
  const dir = `docs/acceptance/evidence/e2e/${test.project.name}`;
  mkdirSync(dir, { recursive: true });
  return `${dir}/${name}`;
}

export async function shot(page: Page, test: TestInfo, name: string) {
  await page.screenshot({ path: evidence(test, `${name}.png`), fullPage: true, animations: 'disabled' });
}

export function saveEvidence(test: TestInfo, name: string, value: unknown) {
  writeFileSync(evidence(test, name), JSON.stringify(value, null, 2) + '\n');
}

export async function home(page: Page) {
  await page.getByRole('link', { name: '今天', exact: true }).click();
  await expect(page.getByRole('button', { name: '安排变了' })).toBeVisible();
}

export async function setupAdult(page: Page) {
  const dialog = page.getByRole('dialog', { name: '设置成人口令' });
  await dialog.getByLabel('新的成人口令').fill(adultPassword);
  await dialog.getByLabel('重复成人口令').fill(adultPassword);
  await dialog.getByRole('button', { name: '设定口令并继续' }).click();
  await expect(dialog).toHaveCount(0);
}

export async function unlock(page: Page) {
  await page.getByRole('button', { name: '成人解锁' }).click();
  const dialog = page.getByRole('dialog', { name: '成人解锁' });
  await dialog.getByLabel('成人口令').fill(adultPassword);
  await dialog.getByRole('button', { name: '解锁', exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

export async function wordsToCard(page: Page, text: string) {
  await page.getByLabel('一句话说说新安排').fill(text);
  await page.getByRole('button', { name: '整理成卡片' }).click();
  await page.getByRole('button', { name: '确认这张卡' }).click();
}

export async function fresh(page: Page): Promise<void> {
  await page.goto('/#/family');
  await expect(page.getByRole('button', { name: '安排变了' })).toBeVisible();
}

export async function prepareOffline(page: Page) {
  await expect(page.getByRole('link', { name: '查看离线和版本状态' })).toHaveText(/可断网使用/);
}
