import { test, expect, type Page } from '@playwright/test';
import { adultPassword, fresh, home, prepareOffline, setupAdult, shot, wordsToCard } from './helpers';
const press = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).click();

test('新首页两种沟通主位、原活动入口与离线修改', async ({ page, context }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fresh(page);
  await prepareOffline(page);
  await context.setOffline(true);
  await expect(page.locator('.shortcuts button').first()).toHaveText('安排变了');
  await shot(page, info, 'change-home');
  await page.getByRole('link', { name: '更多', exact: true }).click();
  await page.getByLabel('首页优先显示').selectOption('express');
  await press(page, '保存显示偏好');
  await home(page);
  await page.reload();
  await expect(page.locator('.shortcuts button').first()).toHaveText('我想说');
  await expect(page.getByRole('link', { name: '开始今天的活动' })).toBeVisible();
  await shot(page, info, 'express-home');
  await press(page, '安排变了');
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(844);
  await shot(page, info, 'compact-editor');
  await wordsToCard(page, '原来去公园，改去图书馆，还是坐公交车。');
  const preview = page.getByLabel('已核对的儿童预览');
  await expect(preview).toContainText('去图书馆');
  await expect(preview).toContainText('坐公交车');
  await page.getByLabel('如何更新').selectOption('append');
  await wordsToCard(page, '后来决定留在家里。');
  await expect(preview).not.toContainText('图书馆');
  await press(page, '给孩子看');
  await expect(page.getByLabel('这次的安排')).toContainText('在家');
  await expect(page.getByLabel('这次的安排')).not.toContainText('图书馆');
});

test('一部手机临时表达，拼句撤销和未整理原文恢复', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await fresh(page);
  await press(page, '安排变了');
  const note = page.getByLabel('一句话说说新安排');
  await note.fill('还在编辑，私人草稿');
  await press(page, '我想说');
  await expect(page.locator('body')).not.toContainText('私人草稿');
  const wordTop = () =>
    page
      .getByRole('button', { name: '喝水', exact: true })
      .evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
  const top = await wordTop();
  await press(page, '我想');
  expect(Math.abs((await wordTop()) - top)).toBeLessThan(2);
  await press(page, '喝水');
  await expect(page.locator('.ty-child-words')).toHaveText('我想喝水');
  await shot(page, info, 'express-compose');
  await press(page, '撤回一个词');
  await press(page, '一起玩');
  await expect(page.locator('.ty-child-words')).toHaveText('我想一起玩');
  await press(page, '暂停');
  await expect(page.getByText('拼一句话')).toHaveCount(0);
  await press(page, '结束，回家庭');
  await press(page, '继续编辑草稿');
  await expect(note).toHaveValue('还在编辑，私人草稿');
  await expect(page.getByRole('button', { name: '给孩子看' })).toHaveCount(0);
});

test('常用表达随家庭加密，私密草稿恢复前必须解锁', async ({ page }, info) => {
  await fresh(page);
  await press(page, '编辑常用表达');
  await page.getByLabel('选项 1', { exact: true }).fill('一起看风车');
  await press(page, '确认这张卡');
  await press(page, '保存卡片版本');
  await setupAdult(page);
  await expect(page.getByText('已保存卡片版本。')).toBeVisible();
  await home(page);
  await press(page, '安排变了');
  const note = page.getByLabel('一句话说说新安排');
  await note.fill('受保护的临时信息');
  await press(page, '我想说');
  await press(page, '一起看风车');
  await expect(page.locator('.ty-child-words')).toHaveText('一起看风车');
  await press(page, '结束，回家庭');
  await expect(page.locator('body')).not.toContainText('受保护的临时信息');
  await press(page, '解锁后继续编辑');
  const dialog = page.getByRole('dialog', { name: '成人解锁' });
  await dialog.getByLabel('成人口令').fill(adultPassword);
  await press(page, '解锁');
  await expect(note).toHaveValue('受保护的临时信息');
  await home(page);
  await press(page, '锁定资料');
  await press(page, '我想说');
  await expect(page.getByText('一起看风车')).toHaveCount(0);
  await shot(page, info, 'locked-expression');
});

test('按最新家庭清单准备，跳过和暂停不等于生活完成', async ({ page }, info) => {
  await fresh(page);
  await press(page, '做件日常小事');
  await page.getByLabel('卡片名称').fill('去海边');
  await page.getByLabel('步骤 1', { exact: true }).fill('拿帽子');
  await page.getByLabel('步骤 2', { exact: true }).fill('带水');
  await press(page, '确认这张卡');
  await press(page, '保存卡片版本');
  await setupAdult(page);
  await expect(page.getByText('已保存卡片版本。')).toBeVisible();
  await home(page);
  await press(page, '再用清单 · 去海边');
  await press(page, '确认这张卡');
  await press(page, '给孩子看');
  await press(page, '一步一步看');
  await expect(page.getByText('现在 · 拿帽子')).toBeVisible();
  await expect(page.getByText('接下来 · 带水')).toBeVisible();
  await shot(page, info, 'daily-now-next');
  await press(page, '先跳过');
  await press(page, '暂停');
  await expect(page.getByText('现在 · 带水')).toHaveCount(0);
  await press(page, '继续');
  await expect(page.getByText('现在 · 带水')).toBeVisible();
  await press(page, '结束，回家庭');
  await expect(page.getByRole('button', { name: '不用记录' })).toBeVisible();
});

test('等待支持与情绪强度表达，及首页点点联动变化卡', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fresh(page);
  await prepareOffline(page);
  await context.setOffline(true);

  await press(page, '我想说');
  await page.getByText('等一会儿 / 现在感觉').click();
  await expect(page.getByText('还要等多久还不确定，先选一件舒服的事等一等。')).toBeVisible();
  await press(page, '看绘本');
  await expect(page.getByText('等待时可以先：看绘本')).toBeVisible();
  await press(page, '等 3 分钟');
  await expect(page.getByText(/大约还剩 (?:2|3) 分/)).toBeVisible();
  await press(page, '有点烦');
  await press(page, '有点多');
  await expect(page.locator('.ty-child-words')).toHaveText('有点烦（有点多）');
  await press(page, '暂停');
  await expect(page.getByText('好，先停在这里。')).toBeVisible();
  await press(page, '继续');
  await press(page, '结束，回家庭');
  await press(page, '不用记录');

  await page.getByRole('button', { name: '叫点点帮忙' }).click();
  await page.getByLabel('想记下、通知孩子或查找什么？').fill('今天外婆来接，还是在东门等');
  await expect(page.getByText('这听起来像是安排变化，可直接整理成给孩子看的提示卡。')).toBeVisible();
  await press(page, '做成变化卡');
  await press(page, '确认这张卡');
  const preview = page.getByLabel('已核对的儿童预览');
  await expect(preview).toContainText('外婆来接你');
  await expect(preview).toContainText('东门等');
});
