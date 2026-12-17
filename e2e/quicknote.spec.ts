import { test, expect } from '@playwright/test';
import { fresh, prepareOffline, setupAdult, evidence, home } from './helpers';

test('快记离线核对，保留手改和清除决定，拒绝空值，确认后才写入', async ({ page, context }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fresh(page);
  await prepareOffline(page);
  await context.setOffline(true);
  await page.getByRole('button', { name: '记一句', exact: true }).click();
  const box = page.getByLabel('一句话原文');
  const input = '她问“可以晚点出发吗？”我说“好呀”。';
  await box.fill(input);
  const parse = page.getByRole('button', { name: '请点点整理' });
  await parse.click();
  const fields = page.getByLabel('修正这项');
  await expect(fields).toHaveCount(2);
  await expect(fields.first()).toHaveValue('可以晚点出发吗？');
  const save = page.getByRole('button', { name: '确认并保存记录' });
  await fields.first().fill('');
  await expect(save).toBeDisabled();
  await fields.first().fill('我想晚一点出发');
  await page.getByRole('button', { name: /清除 成人/ }).click();
  await box.fill(input + '我猜她还想留一会儿。');
  await expect(save).toBeDisabled();
  await parse.click();
  await expect(fields).toHaveCount(2);
  await expect(fields.first()).toHaveValue('我想晚一点出发');
  await expect(fields.last()).toHaveValue('她还想留一会儿');
  await expect(page.getByText('成人 · 大人的回应')).toHaveCount(0);
  await expect(page.getByText('后续结果仍未知。')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await fields.first().evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: evidence(info, 'quicknote-reviewed-mobile.png'), animations: 'disabled' });
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await save.click();
  await setupAdult(page);
  await expect(page.getByText('已保存生活记录。')).toBeVisible();
  await expect(page.getByText(/我想晚一点出发/).first()).toBeVisible();
  await page.getByRole('button', { name: '核对或编辑记录' }).click();
  await expect(fields.first()).toHaveValue('我想晚一点出发');
  await parse.click();
  await expect(fields.first()).toHaveValue('我想晚一点出发');
  await page.getByRole('button', { name: '取消这次记录' }).click();
  await context.setOffline(false);
});

test('T18 切换普通快记和不同临时清单，只用当前卡片的步骤', async ({ page }) => {
  await fresh(page);
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click();
  const text = '她自己把图夹固定好了';
  for (const label of [null, '固定图夹', '整理收纳袋', '固定图夹', null]) {
    if (label) {
      await click('做件日常小事');
      await page.getByLabel('步骤 1', { exact: true }).fill(label);
      await click('确认这张卡');
    }
    await click('记一句');
    await page.getByLabel('一句话原文').fill(text);
    await click('请点点整理');
    await expect(page.getByText('固定图夹 · 步骤结果')).toHaveCount(label === '固定图夹' ? 1 : 0);
    await expect(page.getByText('整理收纳袋 · 步骤结果')).toHaveCount(0);
    await click('取消这次记录');
    await home(page);
  }
});
