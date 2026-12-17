import { expect, test } from '@playwright/test';
import { evidence, fresh, home, saveEvidence, setupAdult, shot, wordsToCard } from './helpers';

test('T05 T07 T17 T31 新素材、编辑版本、实际 A4 与接收者预览', async ({ page, browserName }, info) => {
  await fresh(page);
  await page.getByRole('button', { name: '安排变了' }).click();
  await wordsToCard(page, '本来去植物园，改去社区活动室，外婆陪我，时间是上午，可以折纸、看绘本');
  await page.getByRole('button', { name: '保存卡片版本' }).click();
  await setupAdult(page);
  await expect(page.getByText('已保存卡片版本。')).toBeVisible();
  await home(page);
  await page.getByRole('button', { name: '修改这次安排' }).click();
  await page.getByLabel('时间', { exact: false }).fill('下午');
  await page.getByLabel('陪同的人').fill('阿姨');
  await page.getByRole('button', { name: '移除 折纸', exact: true }).click();
  await page.getByRole('button', { name: '确认这张卡' }).click();
  await expect(page.getByText('阿姨陪你。', { exact: true })).toBeVisible();
  await expect(page.getByText('下午，去社区活动室。', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '保存卡片版本' }).click();
  await expect(page.getByText('已保存卡片版本。')).toBeVisible();
  await page.getByRole('button', { name: '纸卡与交接' }).click();
  const printed = page.getByLabel('纸卡预览');
  await expect(printed).not.toContainText(/上午|外婆|折纸/);
  await expect(printed).toContainText('看绘本');
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('navigation', { name: '家庭主导航' })).toBeHidden();
  await expect(printed.locator('article')).toHaveCount(2);
  if (browserName === 'chromium') {
    await page.pdf({
      path: evidence(info, 'T31-a4-short-duplex.pdf'),
      preferCSSPageSize: true,
      printBackground: true,
    });
  }
  await shot(page, info, 'T31-print-short');
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('link', { name: '记录', exact: true }).click();
  await page.getByText('历史卡片', { exact: true }).click();
  await page.getByRole('button', { name: /^v1 ·/ }).click();
  await expect(page.getByLabel('纸卡预览')).toContainText('折纸');
  await expect(page.getByLabel('纸卡预览')).toContainText('外婆');
  await shot(page, info, 'T07-previous-version');

  await home(page);
  await page.getByRole('button', { name: '做件日常小事' }).click();
  await page.getByLabel('卡片名称').fill('去菜市场前的生活清单');
  await page
    .getByLabel('步骤 1', { exact: true })
    .fill('折好可以重复使用的购物袋，放在玄关左侧的收纳盒里，出门时一起确认拿到了'.repeat(3));
  await page.getByLabel('步骤 2', { exact: true }).fill('带上要还回去的干净纸盒');
  await page.getByRole('button', { name: '移除 雨伞' }).click();
  await page.getByRole('button', { name: '确认这张卡' }).click();
  await page.getByRole('button', { name: '纸卡与交接' }).click();
  for (const [mode, filename] of [
    ['child', 'T31-a4-long-child'],
    ['adult', 'T31-a4-adult'],
    ['handoff', 'T31-a4-handoff'],
  ] as const) {
    await page.getByLabel('选择用途').selectOption(mode);
    if (mode === 'handoff') {
      await page.getByLabel('本次可选项或步骤').check();
      await page.getByLabel('卡片图示').check();
    }
    await page.emulateMedia({ media: 'print' });
    if (browserName === 'chromium')
      await page.pdf({
        path: evidence(info, filename + '.pdf'),
        preferCSSPageSize: true,
        printBackground: true,
      });
    await shot(page, info, filename);
    await page.emulateMedia({ media: 'screen' });
  }
});

test('T04 T09 T11 T13 T21 T42 T44 T45 家庭重点流程、键盘、长文本、多视口', async ({
  page,
  browserName,
}, info) => {
  await fresh(page);
  const familyTools = page.getByRole('region', { name: '家庭支持', exact: true });
  for (const title of ['家庭支持计划', '生活回顾', '家庭资料与备份']) {
    await familyTools.getByRole('link', { name: title, exact: true }).click();
    await expect(page.getByRole('heading', { name: title, level: 1, exact: true })).toBeVisible();
    await home(page);
  }
  await page.getByLabel('今天只用卡片').check();
  await expect(page.getByRole('button', { name: '记一句', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '叫点点帮忙' })).toHaveCount(0);
  await expect(familyTools).toHaveCount(0);
  await expect(page.getByRole('link', { name: '打开合成演示', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: /我想说/ }).click();
  const help = page.getByRole('button', { name: '求助', exact: true });
  const pause = page.getByRole('button', { name: '暂停', exact: true });
  expect((await help.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect((await pause.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  await help.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('可以帮帮我吗？', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '我不想', exact: true }).click();
  await expect(page.getByText('好，先停在这里。')).toBeVisible();
  await page.getByRole('button', { name: '继续', exact: true }).click();
  await expect(page.getByText('好，先停在这里。')).toHaveCount(0);
  await page.getByRole('button', { name: '结束，回家庭' }).click();
  await page.getByLabel('今天只用卡片').uncheck();
  await page.getByRole('link', { name: '记录', exact: true }).click();
  await expect(page.getByText(/还没有生活记录/)).toBeVisible();
  await page.getByRole('button', { name: '记一句', exact: true }).click();
  await page.getByLabel('一句话原文').fill('这里的内容准备取消');
  await page.getByRole('button', { name: '取消这次记录' }).click();
  await expect(page.getByText(/还没有生活记录/)).toBeVisible();
  await home(page);
  const pet = page.getByRole('button', { name: '叫点点帮忙' });
  await pet.focus();
  await page.keyboard.press('Enter');
  const modal = page.getByRole('dialog', { name: '点点能帮你什么？' });
  await expect(modal).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0);
  await expect(pet).toBeFocused();
  await pet.click();
  await modal.getByRole('button', { name: '打开记一句' }).click();
  await expect(page.getByRole('heading', { name: '记一句' })).toBeVisible();
  await page.getByLabel('一句话原文').fill('孩子说等一下，我先停了');
  await page.getByRole('button', { name: '请点点整理' }).click();
  await page.getByRole('button', { name: '清除 成人 的大人的回应' }).click();
  await page.getByRole('button', { name: '跳过这个问题' }).click();
  await page.getByRole('button', { name: '确认并保存记录' }).click();
  await setupAdult(page);
  await expect(page.getByText('已保存生活记录。')).toBeVisible();
  await expect(page.getByText('后续结果：未知')).toBeVisible();

  if (browserName !== 'chromium') return;
  const geometry = [];
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.reload();
    await home(page);
    const measure = () =>
      page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: innerWidth }));
    expect((await measure()).scroll).toBeLessThanOrEqual(width);
    const nav = await page.getByRole('navigation', { name: '家庭主导航' }).boundingBox();
    const actionLimit = width <= 1000 ? nav!.y : height;
    const homeActions = await Promise.all([
      page.getByRole('button', { name: '安排变了', exact: true }).boundingBox(),
      page.getByRole('button', { name: /我想说/ }).boundingBox(),
      page.getByRole('button', { name: /做件日常小事/ }).boundingBox(),
      page.getByRole('button', { name: '记一句', exact: true }).boundingBox(),
    ]);
    for (const action of homeActions) {
      expect(action!.height).toBeGreaterThanOrEqual(44);
      expect(action!.y + action!.height).toBeLessThanOrEqual(actionLimit);
    }
    await page.screenshot({ path: evidence(info, `T44-home-${width}.png`), animations: 'disabled' });
    await page.getByRole('button', { name: '安排变了' }).click();
    await wordsToCard(page, '本来去城北图书馆，改去画画小组，奶奶陪我，可以在入口等一会再进去');
    await page.getByRole('button', { name: '给孩子看' }).click();
    expect((await measure()).scroll).toBeLessThanOrEqual(width);
    await shot(page, info, `T44-child-${width}`);
    const action = (await page.getByRole('button', { name: '求助', exact: true }).boundingBox())!;
    geometry.push({
      width,
      height,
      css: await measure(),
      homeActions,
      actionLimit,
      actionWidth: action.width,
      actionHeight: action.height,
    });
    expect(action.width).toBeGreaterThanOrEqual(44);
    await page.getByRole('button', { name: '结束，回家庭' }).click();
  }
  await page.setViewportSize({ width: 960, height: 700 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => {
    document.documentElement.style.zoom = '2';
  });
  await expect(page.getByRole('button', { name: /我想说/ })).toBeVisible();
  await page.getByRole('button', { name: /我想说/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: '暂停', exact: true })).toBeVisible();
  await shot(page, info, 'T45-zoom-200-reduced-motion');
  await page.evaluate(() => {
    document.documentElement.style.zoom = '1';
  });
  await page.getByRole('button', { name: '结束，回家庭' }).click();
  await page.setViewportSize({ width: 390, height: 490 });
  await page.getByRole('button', { name: '安排变了' }).click();
  const sentence = page.getByLabel('一句话说说新安排');
  await sentence.focus();
  await sentence.fill('画画课今天不开，下一步还没定');
  const organize = page.getByRole('button', { name: '整理成卡片' });
  await organize.scrollIntoViewIfNeeded();
  await expect(organize).toBeInViewport();
  await organize.click();
  await page.screenshot({
    path: evidence(info, 'T44-keyboard-height-emulation.png'),
    animations: 'disabled',
  });
  saveEvidence(info, 'T44-layout.json', geometry);
});

test('T10 暂停和拒绝终止正在播放的本地语音，主动继续前不恢复', async ({ page }, info) => {
  await page.addInitScript(() => {
    const calls = { speak: 0, cancel: 0 };
    Object.defineProperty(window, '__syntheticVoiceCalls', { value: calls });
    const voice = { lang: 'zh-CN', localService: true };
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [voice],
        speak: () => {
          calls.speak++;
        },
        cancel: () => {
          calls.cancel++;
        },
      },
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        constructor(readonly text: string) {}
      },
    });
  });
  await fresh(page);
  await page.getByRole('button', { name: '安排变了' }).click();
  await wordsToCard(page, '本来去花园，改去图书室，可以看绘本');
  await page.getByRole('button', { name: '给孩子看' }).click();
  await expect(page.locator('.ty-child-image')).toHaveCount(0);
  await expect(page.getByText('今天不去花园了。')).toBeVisible();
  const voice = () =>
    page.evaluate(
      () =>
        (window as unknown as { __syntheticVoiceCalls: { speak: number; cancel: number } })
          .__syntheticVoiceCalls,
    );
  await page.getByRole('button', { name: '听一遍' }).click();
  await expect(page.getByRole('button', { name: '停止朗读' })).toBeVisible();
  await page.getByRole('button', { name: '暂停', exact: true }).click();
  expect(await voice()).toEqual({ speak: 1, cancel: 1 });
  await expect(page.getByRole('button', { name: '看绘本' })).toHaveCount(0);
  await page.getByRole('button', { name: '换一个' }).click();
  await expect(page.getByRole('button', { name: '看绘本' })).toHaveCount(0);
  await page.getByRole('button', { name: '继续', exact: true }).click();
  expect(await voice()).toEqual({ speak: 1, cancel: 1 });
  await page.getByRole('button', { name: '听一遍' }).click();
  await page.getByRole('button', { name: '我不想', exact: true }).click();
  expect(await voice()).toEqual({ speak: 2, cancel: 2 });
  await page.getByRole('button', { name: '结束，回家庭' }).click();
  await page.getByRole('button', { name: '不用记录' }).click();
  await page.getByRole('link', { name: '记录', exact: true }).click();
  await expect(page.getByText(/还没有生活记录/)).toBeVisible();
  saveEvidence(info, 'T10-voice-events.json', {
    speechService: '本地语音 API 合成夹具',
    speak: 2,
    cancel: 2,
    recordCreated: 0,
  });
});
