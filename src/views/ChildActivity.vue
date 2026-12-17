<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
/**
 * 儿童活动页（R08）。
 *
 * - 两项已接通活动各自真实玩法：装包活动 = 选物品→放进包→检查；
 *   轮流活动 = 选声音/安静→谁先来→换玩法或结束。
 * - 保留计划目标与版本（来自 query），不复制一套与家长活动不一致的业务。
 * - 暂停必须停止音频；支持求助、暂停、换方式、结束。
 * - 界面操作不写成现实完成。
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { cardByCode } from '../data/courses';
import { useDemo } from '../stores/demo';
import { packingStepKind, shareActivityCue } from '../lib/activityCompanion';

const route = useRoute();
const router = useRouter();
const store = useDemo();

const code = computed(() => String(route.params.code || 'C02-A01'));
const card = computed(() => cardByCode(code.value));

const rawGoalId = computed(() => (route.query.goalId as string) || '');
const rawVersion = computed(() => {
  const v = route.query.planVersion;
  return v === undefined || v === '' ? null : Number(v);
});
const planSnapshot = computed(() =>
  rawVersion.value === null ? null : store.planForVersion(rawVersion.value),
);
const goal = computed(() => {
  if (!rawGoalId.value || !planSnapshot.value) return null;
  return planSnapshot.value.goals.find((g) => g.id === rawGoalId.value) || null;
});

const isPacking = computed(() => card.value?.media === 'packing');
const isTurn = computed(() => card.value?.media === 'turn');

const step = ref(0);
const done = ref(false);
const paused = ref(false);
const needHelp = ref(false);

// 装包
const ITEMS = [
  { key: 'bottle', label: '水瓶', img: '/media/bottle.webp', alt: '蓝色水瓶' },
  { key: 'apple', label: '苹果', img: '/media/apple.webp', alt: '红苹果' },
  { key: 'tamb', label: '铃鼓', img: '/media/tambourine-painted.png', alt: '彩绘铃鼓' },
];
const chosen = ref<string[]>([]);
const packed = ref<string[]>([]);

// 轮流
const soundChoice = ref<'tamb' | 'quiet' | ''>('');
const turn = ref<'me' | 'you' | ''>('');
const rounds = ref(0);

// 音频
const audioEl = ref<HTMLAudioElement | null>(null);
const hitEl = ref<HTMLAudioElement | null>(null);
const soundOn = ref(false);
const audioState = ref<'idle' | 'playing' | 'blocked' | 'failed'>('idle');
const audioError = ref('');

function stopAll() {
  for (const el of [audioEl.value, hitEl.value]) {
    if (!el) continue;
    try {
      el.pause();
      el.currentTime = 0;
    } catch {
      /* ignore */
    }
  }
  audioState.value = 'idle';
}

function describeAudio(e: unknown) {
  const n = (e as Error)?.name || '';
  if (n === 'NotAllowedError') return '要先点一下才能播放声音。点「再试一次」就好。';
  if (n === 'NotSupportedError') return '这个设备放不出这种声音。';
  return '声音没有播放成功：' + ((e as Error)?.message || '未知原因');
}

async function playMusic() {
  const a = audioEl.value;
  if (!a || !soundOn.value) return;
  a.volume = 0.45;
  a.loop = true;
  audioError.value = '';
  try {
    await a.play();
    audioState.value = 'playing';
  } catch (e) {
    audioState.value = (e as Error)?.name === 'NotAllowedError' ? 'blocked' : 'failed';
    audioError.value = describeAudio(e);
  }
}

async function playHit() {
  const h = hitEl.value;
  if (!h) return;
  if (!soundOn.value || soundChoice.value === 'quiet') return;
  h.volume = 0.5;
  h.currentTime = 0;
  try {
    await h.play();
  } catch (e) {
    audioState.value = (e as Error)?.name === 'NotAllowedError' ? 'blocked' : 'failed';
    audioError.value = describeAudio(e);
  }
}

function chooseTamb() {
  soundChoice.value = 'tamb';
  soundOn.value = true;
  void playMusic();
}
function chooseQuiet() {
  soundChoice.value = 'quiet';
  soundOn.value = false;
  stopAll();
}
function toggleSound() {
  if (soundOn.value) {
    soundOn.value = false;
    stopAll();
  } else {
    soundOn.value = true;
    void playMusic();
  }
}

watch(paused, (p) => {
  if (p) stopAll();
});
watch(done, (d) => {
  if (d) stopAll();
});
onBeforeUnmount(() => {
  stopAll();
});

/** route 变化时重置会话（不沿用上一个活动的状态） */
watch(
  [code, rawGoalId, rawVersion],
  () => {
    step.value = 0;
    done.value = false;
    paused.value = false;
    needHelp.value = false;
    chosen.value = [];
    packed.value = [];
    soundChoice.value = '';
    turn.value = '';
    rounds.value = 0;
    soundOn.value = false;
    stopAll();
  },
  { immediate: true },
);

function toggle(k: string) {
  chosen.value = chosen.value.includes(k) ? chosen.value.filter((x) => x !== k) : [...chosen.value, k];
}
function pack(k: string) {
  packed.value = packed.value.includes(k) ? packed.value.filter((x) => x !== k) : [...packed.value, k];
}
function doRound(who: 'me' | 'you') {
  turn.value = who;
  rounds.value += 1;
  if (who === 'me') void playHit();
}

const packingSteps = computed(() =>
  planSnapshot.value ? planSnapshot.value.packingSteps : ['选一样想带的', '放进包', '检查一下'],
);
const steps = computed(() => {
  if (isPacking.value) return packingSteps.value;
  if (isTurn.value) return ['选一个玩法', '谁先来', '换玩法或结束'];
  return ['看一步', '做一步', '做好了'];
});
const packingKind = computed(() => packingStepKind(steps.value[step.value] || ''));
const packingItems = computed(() =>
  steps.value.some((label) => packingStepKind(label) === 'choose')
    ? chosen.value
    : ITEMS.map((item) => item.key),
);

shareActivityCue('child-activity', () =>
  card.value && !done.value
    ? {
        labels: steps.value,
        stepIndex: step.value,
        pause: paused.value
          ? undefined
          : () => {
              paused.value = true;
            },
        resume: paused.value
          ? () => {
              paused.value = false;
            }
          : undefined,
        advancePacking: isPacking.value && packingKind.value === 'pack' && !paused.value ? next : undefined,
      }
    : null,
);

function next() {
  if (step.value < steps.value.length - 1) step.value += 1;
  else done.value = true;
}
function back() {
  if (step.value > 0) step.value -= 1;
}

const quietMode = computed(() => soundChoice.value === 'quiet');
</script>

<template>
  <div v-if="!card" class="kid-page">
    <p class="kid-big">找不到这个活动。</p>
    <BackButton to="/child-space">回小城</BackButton>
  </div>

  <div v-else class="kid-page">
    <header class="kid-head">
      <BackButton to="/child-space" aria-label="回小城，返回儿童首页">回小城</BackButton>
      <div class="kid-progress" :aria-label="`第 ${step + 1} 步，共 ${steps.length} 步`">
        <span v-for="(_, i) in steps" :key="i" class="dot" :class="{ on: i === step, done: i < step }" />
      </div>
      <button
        v-if="isTurn"
        type="button"
        class="kid-icon"
        @click="toggleSound"
        :aria-label="soundOn ? '关掉声音' : '打开声音'"
        :disabled="isTurn && quietMode"
      >
        {{ soundOn ? '有声音' : '没声音' }}
      </button>
      <span v-else class="kid-icon spacer" aria-hidden="true"></span>
    </header>

    <p class="kid-title">
      {{ card.title }}
      <span v-if="goal" class="kid-goal">· {{ goal.code }}</span>
    </p>

    <!-- 音频失败可见 -->
    <div v-if="audioState === 'blocked' || audioState === 'failed'" class="kid-audio-warn">
      <p>{{ audioError }}</p>
      <div class="kid-row">
        <button
          type="button"
          class="kid-btn"
          @click="
            soundOn = true;
            playMusic();
          "
        >
          再试一次
        </button>
        <button type="button" class="kid-btn" @click="chooseQuiet()">安静地做</button>
      </div>
    </div>

    <div v-if="paused" class="kid-overlay">
      <div class="kid-overlay-card">
        <p class="kid-big">好，先休息一下。</p>
        <p class="kid-sub">想继续的时候再回来。不继续也可以。</p>
        <div class="kid-row">
          <button type="button" class="kid-btn primary" @click="paused = false">继续</button>
          <button type="button" class="kid-btn" @click="router.push('/child-space')">今天到这里</button>
        </div>
      </div>
    </div>

    <div v-if="needHelp" class="kid-overlay">
      <div class="kid-overlay-card">
        <p class="kid-big">需要帮忙，这很正常。</p>
        <p class="kid-sub">可以指一下、点点头，或者说一个字。也可以请身边的大人一起做。</p>
        <div class="kid-row">
          <button type="button" class="kid-btn primary" @click="needHelp = false">好</button>
          <button
            type="button"
            class="kid-btn"
            @click="
              needHelp = false;
              paused = true;
            "
          >
            先休息
          </button>
        </div>
      </div>
    </div>

    <div v-if="done" class="kid-body">
      <p class="kid-big">这次到这里。</p>
      <p class="kid-sub">你做了 {{ steps.length }} 步。做不完也没关系，下次还可以再来。</p>
      <div class="kid-row" style="margin-top: 20px">
        <BackButton to="/child-space">回小城</BackButton>
      </div>
    </div>

    <!-- ===== 装包活动 ===== -->
    <div v-else-if="isPacking" class="kid-body">
      <template v-if="packingKind === 'steady'">
        <p class="kid-big">{{ steps[step] }}</p>
        <p class="kid-sub">用两只手扶住包口，让它张开。</p>
        <img src="/media/bag.webp" alt="小背包" class="kid-bag" />
      </template>
      <template v-else-if="packingKind === 'choose'">
        <p class="kid-big">今天想带哪个？</p>
        <div class="kid-items">
          <button
            v-for="it in ITEMS"
            :key="it.key"
            type="button"
            class="kid-item"
            :aria-pressed="chosen.includes(it.key)"
            @click="toggle(it.key)"
          >
            <img :src="it.img" :alt="it.alt" />
            <span>{{ it.label }}</span>
          </button>
        </div>
      </template>

      <template v-else-if="packingKind === 'pack'">
        <p class="kid-big">{{ steps[step] }}</p>
        <div class="kid-pack">
          <img src="/media/bag.webp" alt="小背包" class="kid-bag" />
          <div class="kid-pack-items">
            <button
              v-for="k in packingItems"
              :key="k"
              type="button"
              class="kid-item small"
              :aria-pressed="packed.includes(k)"
              @click="pack(k)"
            >
              <img :src="ITEMS.find((i) => i.key === k)?.img" :alt="ITEMS.find((i) => i.key === k)?.alt" />
              <span>{{ packed.includes(k) ? '放好了' : '放进去' }}</span>
            </button>
            <p v-if="!packingItems.length" class="kid-sub">可以回上一步挑一样想带的东西。</p>
          </div>
        </div>
      </template>

      <template v-else>
        <p class="kid-big">检查一下。</p>
        <ul class="kid-check">
          <li v-for="k in packingItems" :key="k">
            <img :src="ITEMS.find((i) => i.key === k)?.img" :alt="ITEMS.find((i) => i.key === k)?.alt" />
            <span>{{ ITEMS.find((i) => i.key === k)?.label }}</span>
            <span class="kid-mark">{{ packed.includes(k) ? '✓' : '—' }}</span>
          </li>
        </ul>
        <p v-if="!packingItems.length" class="kid-sub">可以一起看看有没有东西想带。</p>
      </template>

      <div class="kid-nav">
        <BackButton :disabled="step === 0" @click="back">上一步</BackButton>
        <button type="button" class="kid-btn primary" @click="next">
          {{ step === steps.length - 1 ? '做完了' : '下一步' }}
        </button>
      </div>
    </div>

    <!-- ===== 轮流活动（含安静版本） ===== -->
    <div v-else-if="isTurn" class="kid-body">
      <template v-if="step === 0">
        <p class="kid-big">选一个玩法。</p>
        <p class="kid-sub">要声音，还是安静地做？</p>
        <div class="kid-items">
          <button type="button" class="kid-item" :aria-pressed="soundChoice === 'tamb'" @click="chooseTamb">
            <img src="/media/tambourine-painted.png" alt="彩绘铃鼓" loading="lazy" />
            <span>听铃鼓</span>
          </button>
          <button type="button" class="kid-item" :aria-pressed="soundChoice === 'quiet'" @click="chooseQuiet">
            <span class="kid-quiet" aria-hidden="true">安静</span>
            <span>安静地做</span>
          </button>
        </div>
        <p v-if="quietMode" class="kid-sub" style="margin-top: 12px">现在是安静的，不会发出声音。</p>
      </template>

      <template v-else-if="step === 1">
        <p class="kid-big">谁先来？</p>
        <p class="kid-sub">你一下，我一下。想停就停。</p>
        <div class="kid-items two">
          <button type="button" class="kid-item" :aria-pressed="turn === 'me'" @click="doRound('me')">
            <span class="kid-emoji" aria-hidden="true">我先</span>
            <span>我先来</span>
          </button>
          <button type="button" class="kid-item" :aria-pressed="turn === 'you'" @click="doRound('you')">
            <span class="kid-emoji" aria-hidden="true">你来</span>
            <span>你来</span>
          </button>
        </div>
        <p class="kid-sub" style="margin-top: 12px">已经 {{ rounds }} 次了。</p>
      </template>

      <template v-else>
        <p class="kid-big">想换个玩法，还是到这里？</p>
        <div class="kid-items two">
          <button type="button" class="kid-item" @click="step = 0"><span>重新选玩法</span></button>
          <button
            v-if="!quietMode"
            type="button"
            class="kid-item"
            @click="
              chooseQuiet();
              back();
            "
          >
            <span>换成安静动作</span>
          </button>
        </div>
      </template>

      <div class="kid-nav">
        <BackButton :disabled="step === 0" @click="back">上一步</BackButton>
        <button type="button" class="kid-btn primary" @click="next">
          {{ step === steps.length - 1 ? '做完了' : '下一步' }}
        </button>
      </div>
    </div>

    <!-- ===== 其他卡 ===== -->
    <div v-else class="kid-body">
      <p class="kid-big">{{ card.steps[step]?.title }}</p>
      <p class="kid-sub">{{ card.steps[step]?.child }}</p>
      <div class="kid-nav">
        <BackButton :disabled="step === 0" @click="back">上一步</BackButton>
        <button type="button" class="kid-btn primary" @click="next">
          {{ step === steps.length - 1 ? '做完了' : '下一步' }}
        </button>
      </div>
    </div>

    <footer class="kid-foot">
      <button type="button" class="kid-foot-btn" @click="needHelp = true">帮帮我</button>
      <button type="button" class="kid-foot-btn" @click="paused = true">停一下</button>
      <button type="button" class="kid-foot-btn" @click="router.push('/child-space')">不做了</button>
    </footer>

    <audio ref="audioEl" src="/media/carefree-12s.mp3" preload="none" loop></audio>
    <audio ref="hitEl" src="/media/tambourine-hit.wav" preload="none"></audio>
  </div>
</template>

<style scoped>
.kid-page {
  min-height: 100vh;
  background: var(--bg);
  display: flex;
  flex-direction: column;
  padding: var(--sp-4);
  max-width: 720px;
  margin: 0 auto;
}
.kid-head {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  margin-bottom: var(--sp-4);
}
.kid-progress {
  flex: 1;
  display: flex;
  gap: 6px;
  justify-content: center;
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--border-strong);
}
.dot.on {
  background: var(--primary);
  transform: scale(1.3);
}
.dot.done {
  background: var(--ok);
}
.kid-icon {
  min-width: 44px;
  height: 44px;
  padding: 0 10px;
  border-radius: 22px;
  border: 1px solid var(--border-strong);
  background: var(--card);
  font-size: 13px;
}
.kid-icon.spacer {
  border: none;
  background: transparent;
}

.kid-title {
  font-size: 15px;
  color: var(--muted);
  text-align: center;
  margin-bottom: var(--sp-3);
}
.kid-goal {
  color: var(--primary);
  font-weight: 600;
}

.kid-audio-warn {
  background: var(--warn-tint);
  border: 1px solid var(--border-strong);
  color: var(--warn);
  border-radius: var(--r-sm);
  padding: var(--sp-3);
  margin-bottom: var(--sp-3);
  font-size: 14px;
}

.kid-body {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.kid-big {
  font-size: 28px;
  font-weight: 700;
  line-height: 1.3;
  margin-bottom: 10px;
}
.kid-sub {
  font-size: 17px;
  color: var(--fg-soft);
  margin-bottom: var(--sp-4);
}

.kid-items {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: var(--sp-3);
  margin-top: var(--sp-3);
}
.kid-items.two {
  grid-template-columns: repeat(2, 1fr);
}
.kid-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: var(--sp-4) var(--sp-3);
  border: 2px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--card);
  font-size: 17px;
  min-height: 150px;
  justify-content: center;
}
.kid-item img {
  width: 76px;
  height: 76px;
  object-fit: contain;
}
.kid-item[aria-pressed='true'] {
  border-color: var(--primary);
  background: var(--primary-tint);
}
.kid-item.small {
  min-height: 110px;
}
.kid-item.small img {
  width: 52px;
  height: 52px;
}
.kid-emoji {
  font-size: 20px;
  font-weight: 700;
  color: var(--primary-strong);
}
.kid-quiet {
  width: 76px;
  height: 76px;
  border-radius: 50%;
  background: var(--bg-sunk);
  display: grid;
  place-items: center;
  color: var(--muted);
  font-size: 14px;
}

.kid-pack {
  display: flex;
  gap: var(--sp-4);
  align-items: flex-start;
  flex-wrap: wrap;
  margin-top: var(--sp-3);
}
.kid-bag {
  width: 140px;
}
.kid-pack-items {
  display: flex;
  gap: var(--sp-2);
  flex-wrap: wrap;
  flex: 1;
}

.kid-check {
  list-style: none;
  margin: var(--sp-3) 0 0;
  padding: 0;
  display: grid;
  gap: var(--sp-2);
}
.kid-check li {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  padding: var(--sp-3);
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  font-size: 17px;
}
.kid-check img {
  width: 40px;
  height: 40px;
  object-fit: contain;
}
.kid-mark {
  margin-left: auto;
  font-size: 20px;
  color: var(--primary);
}

.kid-nav {
  display: flex;
  gap: var(--sp-3);
  margin-top: auto;
  padding-top: var(--sp-5);
}
.kid-btn {
  flex: 1;
  min-height: 60px;
  font-size: 19px;
  font-weight: 600;
  border-radius: var(--r-md);
  border: 2px solid var(--border-strong);
  background: var(--card);
}
.kid-btn.primary {
  background: var(--primary-fill);
  border-color: var(--primary-line);
  color: var(--fg);
}
.kid-btn.primary:hover:not(:disabled) {
  background: var(--primary-hover);
}

.kid-foot {
  display: flex;
  gap: var(--sp-2);
  padding-top: var(--sp-4);
  border-top: 1px solid var(--border);
  margin-top: var(--sp-4);
}
.kid-foot-btn {
  flex: 1;
  min-height: 52px;
  font-size: 16px;
  border-radius: var(--r-md);
  background: var(--card);
  border: 1px solid var(--border-strong);
}

.kid-overlay {
  position: fixed;
  inset: 0;
  background: rgba(71, 58, 49, 0.4);
  display: grid;
  place-items: center;
  z-index: 150;
  padding: var(--sp-4);
}
.kid-overlay-card {
  background: var(--card);
  border-radius: var(--r-lg);
  padding: var(--sp-5);
  max-width: 420px;
  width: 100%;
}
.kid-row {
  display: flex;
  gap: var(--sp-3);
  flex-wrap: wrap;
}
.kid-row .kid-btn {
  flex: 1 1 140px;
}

@media (max-width: 420px) {
  .kid-big {
    font-size: 24px;
  }
  .kid-item {
    min-height: 130px;
  }
  .kid-item img {
    width: 60px;
    height: 60px;
  }
}
</style>
