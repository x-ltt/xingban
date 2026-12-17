import { test, expect, type Page } from '@playwright/test';
import { fresh, setupAdult, prepareOffline } from './helpers';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const click = (page: Page, name: string) => button(page, name).click();
async function hub(p: Page) {
  await p.setViewportSize({ width: 844, height: 390 });
  await p.goto('/#/family/island');
  await click(p, '我的岛');
}
async function hit(p: Page, name: string) {
  const target = button(p, name);
  await expect(target).toBeVisible();
  await expect
    .poll(() =>
      target.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      }),
    )
    .toBe(true);
}
function wave() {
  const n = 16000 * 3,
    pcm = Buffer.alloc(44 + n * 2);
  pcm.write('RIFF');
  pcm.writeUInt32LE(pcm.length - 8, 4);
  pcm.write('WAVEfmt ', 8);
  pcm.writeUInt32LE(16, 16);
  pcm.writeUInt16LE(1, 20);
  pcm.writeUInt16LE(1, 22);
  pcm.writeUInt32LE(16000, 24);
  pcm.writeUInt32LE(32000, 28);
  pcm.writeUInt16LE(2, 32);
  pcm.writeUInt16LE(16, 34);
  pcm.write('data', 36);
  pcm.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) pcm.writeInt16LE(Math.round(Math.sin(i * 0.08) * 500), 44 + i * 2);
  return pcm;
}
async function canUseVoice(p: Page) {
  const support = await p.evaluate(
    async (sample) => {
      if (navigator.mediaDevices && window.MediaRecorder && window.AudioContext) return 'recorder';
      const a = new Audio();
      a.muted = true;
      try {
        a.src = sample;
        await Promise.race([a.play(), new Promise((_, reject) => setTimeout(reject, 3000))]);
        return 'import';
      } catch {
        return 'no local audio';
      } finally {
        a.pause();
      }
    },
    'data:audio/wav;base64,' + wave().toString('base64'),
  );
  test.info().annotations.push({ type: '录音能力实测', description: support });
  if (test.info().project.name === 'chromium') expect(support).toBe('recorder');
  return support !== 'no local audio';
}
async function importWave(p: Page) {
  await p.getByText('选已有录音', { exact: true }).click();
  await p
    .getByLabel('本机录音文件')
    .setInputFiles({ name: 'test.wav', mimeType: 'audio/wav', buffer: wave() });
}
async function recorder(p: Page) {
  const native = await p.evaluate(
    () => !!(navigator.mediaDevices && window.MediaRecorder && window.AudioContext),
  );
  if (!native) {
    // Windows WebKit fallback if the engine supports file playback.
    await importWave(p);
    await expect(p.getByLabel('试听录音')).toHaveAttribute('src', /^data:audio\/wav/);
    return;
  }
  await p.evaluate(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      configurable: true,
      value: async () => {
        const audio = new AudioContext();
        const osc = audio.createOscillator(),
          output = audio.createMediaStreamDestination();
        osc.connect(output);
        osc.start();
        await audio.resume();
        return output.stream;
      },
    });
  });
  await click(p, '录一段声音');
  await expect(button(p, '停止录音')).toBeVisible();
  await p.waitForTimeout(1800);
  await click(p, '停止录音');
  await expect(p.getByLabel('试听录音')).toBeVisible({ timeout: 12500 });
}

test('01 寄信试听可中断，缺少本地音频支持时仍能寄出画作', async ({ page: p }) => {
  await hub(p);
  await click(p, '邮局');
  if (!(await canUseVoice(p))) {
    await click(p, '印星星');
    await importWave(p);
    await expect(p.getByText(/继续用图和文字/)).toBeVisible({ timeout: 12000 });
    await expect(p.getByLabel('试听录音')).toHaveCount(0);
    await click(p, '寄信');
    await expect(p.locator('.offer img')).toBeVisible();
    await click(p, '暂停');
    await expect(p.locator('.offer')).toBeHidden();
    await click(p, '继续');
    await click(p, '确认给家人');
    await expect(p.locator('.receipt img')).toBeVisible();
    return;
  }
  await recorder(p);
  await click(p, '寄信');
  const media = p.locator('.offer audio');
  await media.evaluate(async (a: HTMLAudioElement) => {
    a.muted = true;
    await a.play();
  });
  const time = () => media.evaluate((a: HTMLAudioElement) => a.currentTime);
  await expect.poll(time).toBeGreaterThan(0);
  await click(p, '暂停');
  await expect(media).toHaveJSProperty('paused', true);
  const stopped = await time();
  await click(p, '安静一点');
  await p.waitForTimeout(550);
  expect(await time()).toBeCloseTo(stopped, 2);
  await click(p, '继续');
  await expect(media).toHaveJSProperty('paused', true);
  await click(p, '先不发');
  await expect(p.getByLabel('试听录音')).toHaveJSProperty('paused', true);
});

test('02 13 20 预演处理否定、换人和未知地点，手动步骤、配图和删除均保留', async ({ page: p }) => {
  await p.goto('/#/family/studio');
  const prepare = async (input: string) => {
    await p.getByLabel('这次打算怎么安排？').fill(input);
    await click(p, '整理成步骤');
  };
  await prepare('明天我和妈妈不去医院了，在家拼积木。');
  await expect(p.locator('.trip-print')).not.toContainText('医院');
  await expect(p.locator('.trip-print')).toContainText('在家拼积木');
  await prepare('今天放学是奶奶来接，妈妈有事不来。');
  await expect(p.getByLabel('和谁', { exact: true })).toHaveValue('奶奶');
  await prepare('周五外公带我去图书馆。');
  await expect(p.locator('.trip-print img')).toHaveCount(0);
  await expect(p.getByLabel('选择示意背景')).toHaveValue('8');
  await expect(button(p, '打印探索卡')).toBeEnabled();
  await p.getByLabel('第1步', { exact: true }).fill('先戴上耳罩，再穿鞋');
  await click(p, '加一步');
  await p.locator('.edit-step input').last().fill('累了就在长椅上坐一会儿');
  await p.getByLabel('选择示意背景').selectOption('4');
  await click(p, '删除第2步');
  await p.getByLabel('带什么', { exact: true }).fill('水杯');
  await expect(p.getByLabel('选择示意背景')).toHaveValue('4');
  const steps = p.locator('.trip-print li');
  await expect(steps).toHaveText(['先戴上耳罩，再穿鞋', '带上 · 水杯', '去图书馆', '累了就在长椅上坐一会儿']);
  await prepare('今天去公园');
  await click(p, '撤销上次替换');
  await expect(steps.first()).toHaveText('先戴上耳罩，再穿鞋');
  await click(p, '确认，交给孩子预演');
  await expect(p.getByRole('heading', { name: '先戴上耳罩，再穿鞋' })).toBeVisible();
});

test('03 04 05 06 07 安静中主动求助，不代替选择，现场可出示，重复只重演当前一步', async ({ page: p }) => {
  await hub(p);
  await click(p, '我的偏好');
  await click(p, '轻提示音 · 关');
  await click(p, '选好了');
  await click(p, '安静一点');
  await expect(p.locator('.ty-child-words')).toHaveText('请安静一点。');
  await click(p, '切到安静探索');
  await click(p, '求助');
  await expect(button(p, '帮我说')).toBeVisible();
  await click(p, '继续');
  await click(p, '求助');
  await click(p, '点点陪我');
  await expect(p.locator('.play-studio')).toHaveClass(/still/);
  await click(p, '我的偏好');
  await expect(button(p, '轻提示音 · 关')).toBeDisabled();
  await click(p, '选好了');
  await click(p, '布置');
  await click(p, '放上小恐龙');
  await click(p, '我想说');
  await expect(button(p, '再来一次。')).toHaveCount(0);
  await click(p, '回到游戏');
  await expect(p.locator('.furniture')).toHaveCount(7);
  await click(p, '返回');
  await click(p, '去旅行');
  await click(p, '去坐火车');
  await click(p, '看下一步');
  await click(p, '看下一步');
  await click(p, '我想说');
  await click(p, '再来一次。');
  await click(p, '重新玩这一步');
  await expect(p.getByRole('heading', { name: '想找个座位' })).toBeVisible();
  await click(p, '到现场');
  await click(p, '不一样了');
  await expect(p.getByText(/刚才是在示范或练习/)).toHaveCount(0);
  await click(p, '给家人看我的选择');
  await click(p, '出示给家人');
  await expect(p.locator('.show-choice .ty-child-words')).toHaveText('和刚才说的不一样。');
  await click(p, '回到游戏');
  await click(p, '我不想');
  await expect(button(p, '帮我说')).toBeVisible();
  await expect(p.getByText(/想继续的时候/)).toHaveCount(0);
});

test('08 09 17 18 19 草稿保护、按作品隔离、真实画板与回合恢复', async ({ page: p }) => {
  await hub(p);
  await click(p, '邮局');
  await click(p, '印星星');
  await p.getByLabel('给家人的话').fill('一封没有寄出的信');
  await click(p, '我想说');
  await click(p, '陪我一起。');
  await click(p, '给家人看我的选择');
  await click(p, '出示给家人');
  await click(p, '回到游戏');
  await expect(p.getByLabel('给家人的话')).toHaveValue('一封没有寄出的信');
  await click(p, '结束，回家庭');
  await click(p, '留在这里');
  await click(p, '返回');
  await click(p, '编故事');
  await click(p, '给家人');
  await expect(p.locator('.offer img')).toHaveCount(0);
  await click(p, '先不发');
  await click(p, '带什么');
  await click(p, '小兔');
  await expect(p.locator('.tale h2')).toContainText('另一只小兔');
  await click(p, '先问点点');
  await click(p, '说说在哪里见过');
  await click(p, '画下来');
  await expect(p.locator('.sketch canvas')).toBeVisible();
  await click(p, '用明信片的画');
  await click(p, '回故事');
  await click(p, '给家人');
  await expect(p.locator('.offer img')).toBeVisible();
  await click(p, '这次不带画');
  await expect(p.locator('.offer img')).toHaveCount(0);
  await click(p, '先不发');
  await click(p, '退回一步');
  await click(p, '退回一步');
  await click(p, '请画个样子');
  await click(p, '告诉家人');
  await expect(p.locator('.offer')).toBeVisible();
  await click(p, '先不发');
  await click(p, '返回');
  await click(p, '一起玩');
  await click(p, '小店');
  await click(p, '小火车');
  await click(p, '我的偏好');
  await click(p, '大按钮 · 关');
  await click(p, '选好了');
  await expect(p.locator('.play-stage h2')).toContainText('店员');
});

test('12 16 八种尺寸下无需滚动找朗读、求助或故事选项', async ({ page: p }) => {
  const sizes = [
    [320, 568],
    [375, 667],
    [390, 844],
    [568, 320],
    [667, 375],
    [844, 390],
    [1024, 768],
    [1280, 800],
  ];
  await fresh(p);
  await click(p, '给孩子选');
  await expect(button(p, '继续')).toHaveCount(0);
  await click(p, '都不选');
  await expect(button(p, '帮我说')).toBeVisible();
  await click(p, '结束，回家庭');
  await click(p, '我想说');
  await click(p, '我想');
  await click(p, '喝水');
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => window.scrollTo(0, 0));
    await hit(p, '帮我说');
    await hit(p, '求助');
  }
  await hub(p);
  await click(p, '我的偏好');
  await click(p, '大按钮 · 关');
  await click(p, '选好了');
  await click(p, '编故事');
  await click(p, '求助');
  await click(p, '点点陪我');
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height });
    await p.locator('.game-pane').evaluate((el) => el.scrollTo(0, 0));
    await hit(p, '一起找找');
  }
});

test('10 11 14 21 离线音色试听和分角色播放，等一下中止语音，保留用户设置', async ({ page: p, context }) => {
  await p.addInitScript(() => {
    const calls: { name: string; text: string; rate: number }[] = [];
    Object.assign(window, { voiceLog: calls });
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () =>
          ['云端', '柔和', '明亮', '平静'].map((name, i) => ({
            name,
            lang: 'zh-CN',
            localService: !!i,
            voiceURI: name,
          })),
        speak: (u: SpeechSynthesisUtterance) =>
          calls.push({ name: u.voice?.name ?? '', text: u.text, rate: u.rate }),
        cancel: () => calls.push({ name: 'stop', text: '', rate: 0 }),
      },
    });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: class {
        constructor(readonly text: string) {}
      },
    });
  });
  const last = () => p.evaluate(() => (window as Window & { voiceLog?: unknown[] }).voiceLog?.at(-1));
  await fresh(p);
  await prepareOffline(p);
  await context.setOffline(true);
  await p.goto('/#/family/more');
  const select = p.getByLabel('本机中文音色');
  await expect(select.locator('option')).toHaveCount(4);
  await select.selectOption('平静');
  await p.getByLabel(/语速/).fill('0.81');
  await click(p, '试听这句话');
  expect(await last()).toMatchObject({ name: '平静', rate: 0.81 });
  await click(p, '停止试听');
  await click(p, '保存声音设置');
  await p.reload();
  await expect(select).toHaveValue('平静');
  await p.goto('/#/family/courses?code=C02-A01');
  await click(p, '听这一步');
  expect(await last()).toMatchObject({ name: '平静', text: '先看看照片，还是看看手里的东西？' });
  await hub(p);
  await click(p, '去旅行');
  await click(p, '去坐火车');
  await click(p, '听这一步');
  await click(p, '等一下');
  expect(await last()).toMatchObject({ name: 'stop' });
  await click(p, '暂停');
  await click(p, '求助');
  await click(p, '帮我说');
  expect(await last()).toMatchObject({ name: '柔和', text: '可以帮帮我吗？' });
  await click(p, '停止朗读');
  await expect(button(p, '继续')).toBeVisible();
});

test('14 15 关闭伙伴后不再出现形象，朗读能力缺失时错误只属于当前一句', async ({ page: p }) => {
  await p.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { value: undefined }));
  await p.goto('/#/family/more');
  await p.getByLabel('显示点点伙伴').uncheck();
  await click(p, '保存显示偏好');
  await hub(p);
  await expect(p.locator('.buddy')).toHaveCount(0);
  await click(p, '编故事');
  await click(p, '先问点点');
  await expect(p.locator('.buddy')).toHaveCount(0);
  await click(p, '返回');
  await click(p, '去旅行');
  await click(p, '去坐火车');
  await expect(p.locator('.buddy')).toHaveCount(0);
  await click(p, '听这一步');
  await expect(p.getByText(/没能读出来/)).toBeVisible();
  await click(p, '看下一步');
  await expect(p.getByText(/没能读出来/)).toHaveCount(0);
  await click(p, '求助');
  await click(p, '帮我说');
  await expect(p.getByText(/没能读出来/)).toBeVisible();
  await click(p, '安静一点');
  await expect(p.getByText(/没能读出来/)).toHaveCount(0);
});

test('10 支持录音时验证加密与退出清除，不支持时验证不接收不可播文件', async ({ page: p }) => {
  await p.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    Object.defineProperty(HTMLMediaElement.prototype, 'play', {
      configurable: true,
      value: function (this: HTMLMediaElement) {
        if (this.src.startsWith('data:audio/')) {
          this.muted = true;
          Object.assign(window, { localPlayback: true });
        }
        return play.call(this);
      },
    });
  });
  await p.goto('/#/family/more');
  await p.getByText('用家里熟悉的声音', { exact: true }).click();
  await p.getByLabel('想录哪句话？').selectOption({ label: '我想喝水' });
  if (!(await canUseVoice(p))) {
    await importWave(p);
    await expect(p.getByText(/继续用图和文字/)).toBeVisible({ timeout: 12000 });
    await expect(button(p, '确认并加密保存声音')).toHaveCount(0);
    await expect(p.locator('.voices audio')).toHaveCount(0);
    await p.goto('/#/family/child');
    await click(p, '我想');
    await click(p, '喝水');
    await expect(p.locator('.ty-child-words')).toHaveText('我想喝水');
    return;
  }
  await recorder(p);
  await click(p, '确认并加密保存声音');
  await setupAdult(p);
  await expect(p.getByText(/已加密保存。下次/)).toBeVisible();
  expect(await p.evaluate(() => JSON.stringify(localStorage))).not.toContain('data:audio');
  await p.goto('/#/family');
  await click(p, '我想说');
  await click(p, '我想');
  await click(p, '喝水');
  const played = () => p.evaluate(() => !!(window as Window & { localPlayback?: boolean }).localPlayback);
  expect(await played()).toBe(false);
  await click(p, '帮我说');
  await expect.poll(played).toBe(true);
  await click(p, '暂停');
  await expect(button(p, '帮我说')).toBeVisible();
  await click(p, '结束，回家庭');
  await p.goto('/#/family/more');
  await p.getByText('用家里熟悉的声音', { exact: true }).click();
  await expect(button(p, '解锁后管理录音')).toBeVisible();
  await expect(p.locator('.voices audio')).toHaveCount(0);
});

test('首次读取本机资料前后，原来瞄准的家庭支持计划仍点得中', async ({ page: p }) => {
  await p.addInitScript(() => {
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (...args: Parameters<IDBFactory['open']>) {
      const request = open.apply(this, args);
      if (args[0] === 'tongyu.family.private') {
        // Hold just the completion callback. IndexedDB itself stays native.
        request.addEventListener(
          'success',
          (event) => {
            event.stopImmediatePropagation();
            Object.assign(window, { resumeFamilyRead: () => request.onsuccess?.call(request, event) });
          },
          { once: true },
        );
      }
      return request;
    };
  });
  await fresh(p);
  await p.waitForFunction(() => 'resumeFamilyRead' in window);
  const plan = p.getByRole('link', { name: '家庭支持计划', exact: true });
  await plan.scrollIntoViewIfNeeded();
  const initial = (await plan.boundingBox())!;
  await p.evaluate(() => {
    if (!('resumeFamilyRead' in window) || typeof window.resumeFamilyRead !== 'function')
      throw Error('Missing read callback');
    window.resumeFamilyRead();
  });
  await expect(p.getByText('先用一张临时卡。需要留下资料时，再设置成人口令。')).toBeVisible();
  const ready = (await plan.boundingBox())!;
  expect(ready.y).toBeCloseTo(initial.y, 1);
  await p.mouse.click(initial.x + initial.width / 2, initial.y + initial.height / 2);
  await expect(p.getByRole('heading', { name: '家庭支持计划', level: 1, exact: true })).toBeVisible();
});
