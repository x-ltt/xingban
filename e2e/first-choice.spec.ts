import { test, expect, type Page } from '@playwright/test';
import { fresh, prepareOffline, shot } from './helpers';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test('T01 T10 T34 T44 空白家庭断网，一次点按直接交给孩子，未出示的选择不带回', async ({
  page,
  context,
}, info) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await fresh(page);
  await prepareOffline(page);
  await context.setOffline(true);
  await page.reload();
  const start = button(page, '给孩子选');
  await expect(start).toBeInViewport({ ratio: 1 });
  await shot(page, info, 'first-choice-home');
  await start.click();
  await expect(page.getByRole('heading', { name: '现在想做什么？' })).toBeVisible();
  const options = page.locator('.direct-choice');
  await expect(options.locator('img')).toHaveCount(2);
  await expect
    .poll(() =>
      options
        .locator('img')
        .evaluateAll((images) =>
          images.every((image) => image instanceof HTMLImageElement && image.naturalWidth > 0),
        ),
    )
    .toBe(true);
  for (const name of ['一起玩', '休息一下', '都不选', '暂停', '求助']) {
    await expect(button(page, name)).toBeInViewport({ ratio: 1 });
  }
  await shot(page, info, 'first-choice-child');
  await button(page, '一起玩').click();
  await expect(page.locator('.ty-child-words')).toHaveText('一起玩');
  await button(page, '结束，回家庭').click();
  await expect(page.getByText('这次先到这里')).toBeVisible();
  await expect(page.getByText('给家人看的选择')).toHaveCount(0);
  await page.getByRole('link', { name: '记录', exact: true }).click();
  await expect(page.getByText(/还没有生活记录/)).toBeVisible();
});

test('T10 T12 T21 修改问题、纠正选择，主动出示后仍由成人决定是否记录', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fresh(page);
  await button(page, '改问题和选项').click();
  const question = page.getByLabel('想问孩子什么？');
  await expect(question).toBeFocused();
  await question.fill('想带哪件玩具？');
  await page.getByLabel('第一个选项').fill('小熊');
  await page.getByLabel('第二个选项').fill(' 小熊 ');
  await expect(button(page, '给孩子选')).toBeDisabled();
  await page.getByLabel('第二个选项').fill(' ');
  await expect(button(page, '给孩子选')).toBeDisabled();
  await page.getByLabel('第二个选项').fill('小火车');
  await shot(page, info, 'first-choice-edit');
  await button(page, '给孩子选').click();
  await expect(page.getByRole('heading', { name: '想带哪件玩具？' })).toBeVisible();
  await expect(page.locator('.direct-choice img')).toHaveCount(0);
  await button(page, '小熊').click();
  await button(page, '小火车').click();
  await expect(page.locator('.ty-child-words')).toHaveText('小火车');
  await button(page, '出示给家人').click();
  await expect(page.getByText('给家人看的选择')).toBeVisible();
  await expect(page.getByText('小火车', { exact: true })).toBeVisible();
  await expect(page.locator('body')).not.toContainText('小熊');
  await button(page, '不用记录').click();
  await page.reload();
  await expect(button(page, '给孩子选')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('小火车');
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage, location.href])),
  ).not.toMatch(/小熊|小火车|带哪件/);
});

test('T10 T45 键盘进入，两个都不选可停止，也可以直接离开', async ({ page }) => {
  await fresh(page);
  await page.getByRole('heading', { level: 1 }).focus();
  await page.keyboard.press('Tab');
  await expect(button(page, '给孩子选')).toBeFocused();
  await page.keyboard.press('Enter');
  await button(page, '只看文字').click();
  await expect(page.locator('.direct-choice img')).toHaveCount(0);
  await button(page, '都不选').focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('好，先停在这里。')).toBeVisible();
  await expect(page.locator('.direct-choice')).toHaveCount(0);
  await button(page, '出示给家人').click();
  await expect(page.getByText('都不选', { exact: true })).toBeVisible();
  await expect(page.getByText('先收起这次提议，等孩子自己决定是否继续。')).toBeVisible();
  await expect(button(page, '给孩子选')).toHaveCount(0);
});
