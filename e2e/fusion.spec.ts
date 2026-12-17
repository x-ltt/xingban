import { test, expect } from '@playwright/test';
import { fresh, home, prepareOffline, setupAdult, shot, unlock } from './helpers';

test('T01 T17 T23 T29 T30 T42 T43 家庭课程直接生成步骤、版本目标、交接和小岛练习', async ({
  page,
  context,
}, info) => {
  const failures: string[] = [];
  page.on('pageerror', (e) => failures.push(e.message));
  await fresh(page);
  await prepareOffline(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('navigation').getByRole('link')).toHaveCount(13);
  await page.getByRole('link', { name: '开始今天的活动' }).click();
  await expect(page.getByRole('heading', { name: '出门前的小准备' })).toBeVisible();
  await page.getByRole('button', { name: '下一步' }).click();
  await expect(page.getByRole('heading', { name: /一起示范/ })).toBeVisible();
  await shot(page, info, 'fusion-activity');
  await page.getByRole('button', { name: '用这项活动拟定目标' }).click();
  await expect(page.getByLabel('计划步骤 1', { exact: true })).toHaveValue('预看安排');
  await page.getByLabel('想观察的行为').fill('合成观察动作');
  await page.getByRole('button', { name: '确认计划版本' }).click();
  await setupAdult(page);
  await page.getByRole('button', { name: '按计划做清单' }).click();
  await expect(page.getByLabel('步骤 2', { exact: true })).toHaveValue('一起示范');
  await page.getByRole('button', { name: '确认这张卡' }).click();
  await page.getByRole('button', { name: '保存卡片版本' }).click();
  await expect(page.getByText('已保存卡片版本。')).toBeVisible();
  await page.getByRole('navigation').getByRole('link', { name: '家校社协作' }).click();
  await page.getByRole('button', { name: /出门前的小准备/ }).click();
  await expect(page.getByLabel('选择用途')).toHaveValue('handoff');
  await expect(page.getByText('还没有选择要交接的内容。')).toBeVisible();
  await expect(page.getByRole('article', { name: '接收者视角' })).not.toContainText('合成观察动作');
  await home(page);
  await expect(page.getByText('合成观察动作', { exact: true })).toHaveCount(2);
  await expect(page.getByRole('definition').filter({ hasText: '合成观察动作' })).toBeVisible();
  await expect(page.getByRole('link', { name: /出门前的小准备 合成观察动作/ })).toBeVisible();
  await page.getByRole('link', { name: '换个活动' }).click();
  await page.getByLabel('找活动').fill('小车站');
  await page.getByRole('link', { name: /一起搭个小车站/ }).click();
  await page.getByRole('button', { name: '设为首页活动' }).click();
  await expect(page.getByText('已更新首页活动。')).toBeVisible();
  await home(page);
  await expect(page.getByRole('heading', { name: '一起搭个小车站' })).toBeVisible();
  await page.getByRole('link', { name: '开始今天的活动' }).click();
  await page.getByRole('link', { name: '去小岛试一试' }).click();
  await expect(page.getByText('我的轨道板')).toBeVisible();
  await expect(page.getByRole('navigation', { name: '家庭主导航' })).toHaveCount(0);
  await page.getByRole('button', { name: '暂停', exact: true }).click();
  await expect(page.getByText('我的轨道板')).toBeHidden();
  await page.getByRole('button', { name: '继续', exact: true }).click();
  await expect(page.getByText('我的轨道板')).toBeVisible();
  await page.getByRole('link', { name: '回小岛' }).click();
  await page.getByRole('link', { name: /体育课换地方了/ }).click();
  await page.getByRole('button', { name: '看走廊的通知' }).click();
  await page.getByRole('button', { name: '收进我的卡片' }).click();
  await expect(page.getByRole('button', { name: '我想先看一下怎么走。' })).toBeVisible();
  await page.getByRole('button', { name: '结束，回家庭' }).click();
  await expect(page.getByText('合成观察动作')).toHaveCount(0);
  await page.getByRole('link', { name: '记录', exact: true }).click();
  await unlock(page);
  await expect(page.getByText(/还没有生活记录/)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('xingban.candidate.v1'))).toBeNull();
  expect(failures).toEqual([]);
});

test('T30 T33 T37 T42 T43 档案、原问卷、家长放松、科普与笔记分离', async ({ page, context }, info) => {
  await fresh(page);
  await prepareOffline(page);
  await context.setOffline(true);
  const nav = page.getByRole('navigation', { name: '家庭主导航' });
  await page.getByRole('button', { name: '找点点帮忙' }).click();
  await page.getByLabel('想记下、通知孩子或查找什么？').fill('出门前的小准备');
  await expect(page.getByRole('dialog').getByRole('link', { name: '出门前的小准备' })).toBeVisible();
  await page.getByRole('button', { name: '打开记一句' }).click();
  await expect(page.getByLabel('一句话原文')).toHaveValue('出门前的小准备');
  await page.getByRole('button', { name: '取消这次记录' }).click();
  await nav.getByRole('link', { name: '孩子档案与评估' }).click();
  await page.getByLabel('家里常用称呼').fill('测试家庭甲');
  await page.getByRole('button', { name: '保存家庭资料' }).click();
  await setupAdult(page);
  await page.getByRole('button', { name: '出门和日常准备' }).click();
  await page.getByLabel(/那次出门准备/).selectOption({ index: 1 });
  await page.getByRole('button', { name: '保存选中的观察' }).click();
  await expect(page.locator('.ty-disclosure summary')).toHaveCount(1);
  await page.getByLabel('选择工具').selectOption('T10');
  await page.getByLabel('孩子的周岁').selectOption('7');
  const questions = page.locator('form select[required]');
  await expect(questions).toHaveCount(24);
  for (let i = 0; i < 23; i++) await questions.nth(i).selectOption('3');
  await expect(page.getByRole('button', { name: '确认保存问卷与结果' })).toHaveCount(0);
  await questions.nth(23).selectOption('3');
  await expect(page.getByText(/生活质量总分.*50.0/)).toBeVisible();
  await page.getByRole('button', { name: '确认保存问卷与结果' }).click();
  await expect(page.locator('.ty-disclosure summary')).toHaveCount(2);
  await nav.getByRole('link', { name: '家长支持' }).click();
  await page.getByRole('button', { name: '正念入门' }).click();
  await page.getByRole('button', { name: '开始练习' }).click();
  await page.getByRole('button', { name: '提前结束' }).click();
  await page.getByRole('button', { name: '保存练习并返回' }).click();
  await expect(page.getByRole('heading', { name: '我的私密记录' })).toBeVisible();
  await page.getByRole('button', { name: '有点累' }).click();
  await page.getByRole('button', { name: '保存私密笔记' }).click();
  await expect(page.locator('summary').filter({ hasText: '记录此刻' })).toBeVisible();
  await nav.getByRole('link', { name: '科普与交流' }).click();
  await page.getByRole('button', { name: /体育课临时换地方/ }).click();
  await page.locator('textarea').fill('PRIVATE_READING');
  await page.getByRole('button', { name: '保存私密笔记' }).click();
  await expect(page.getByRole('heading', { name: '我的私密记录' })).toBeVisible();
  await nav.getByRole('link', { name: '记录', exact: true }).click();
  await expect(page.getByText(/还没有生活记录/)).toBeVisible();
  await home(page);
  await page.getByRole('link', { name: '生活回顾', exact: true }).click();
  await page.getByRole('button', { name: '保存 R1 家庭资料' }).click();
  await page.getByRole('button', { name: 'R1 · v1', exact: true }).click();
  await expect(page.getByLabel('历史报告内容')).not.toContainText(/PRIVATE_READING|有点累|生活质量总分/);
  await nav.getByRole('link', { name: '童屿小岛' }).click();
  await expect(page.getByRole('heading', { name: '游戏工坊' })).toBeVisible();
  await expect(page.locator('body')).not.toContainText(/测试家庭甲|PRIVATE_READING|有点累|生活质量总分/);
  await page.getByRole('button', { name: '结束，回家庭' }).click();
  await page.reload();
  await nav.getByRole('link', { name: '孩子档案与评估' }).click();
  await unlock(page);
  await expect(page.locator('.ty-disclosure summary')).toHaveCount(2);
  await shot(page, info, 'fusion-profile');
  expect(await page.evaluate(() => localStorage.getItem('xingban.candidate.v1'))).toBeNull();
});

test('T33 T42 T44 家庭各入口断网窄屏布局与插画', async ({ page, context }, info) => {
  await fresh(page);
  await prepareOffline(page);
  await context.setOffline(true);
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    for (const route of [
      '',
      'profile',
      'courses',
      'support',
      'knowledge',
      'handoff',
      'island',
      'island?game=routine',
      'island?game=draw',
      'island?game=bag',
      'island?game=rail',
      'island?game=play',
      'island?game=trail',
      'more',
    ]) {
      await page.goto('/#/family' + (route ? '/' + route : ''));
      await expect(page.locator('main h1').first()).toBeVisible();
      await page.evaluate(async () => {
        await Promise.all(
          [...document.images].map((img) => {
            img.loading = 'eager';
            return img.decode();
          }),
        );
      });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBeLessThanOrEqual(
        width,
      );
      if (width === 390 && !route.includes('?'))
        await page.screenshot({
          path:
            'docs/acceptance/evidence/e2e/' + info.project.name + '/fusion-' + (route || 'home') + '-390.png',
          animations: 'disabled',
        });
    }
  }
});
