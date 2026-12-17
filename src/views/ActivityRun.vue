<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
/**
 * 活动进行页：两项已接通的真实活动。
 *
 * R08：两项活动各自真实玩法（装包 / 轮流，含安静版本），不共用一套装包界面。
 * R09：按 planVersion 取该版计划快照决定步骤；拆分调整真实改变操作；
 *      自主体验用通用步骤、不默默绑默认目标；route 变化时会话重新初始化。
 * R11：声音播放失败必须可见并可重试；安静选择立即停所有音频；暂停/结束/离开停止。
 * 屏幕进度 ≠ 现实完成，页面明确写出。
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { packingStepKind, shareActivityCue } from '../lib/activityCompanion';
import { useRoute, useRouter, RouterLink } from 'vue-router';
import { cardByCode } from '../data/courses';
import { useDemo } from '../stores/demo';
import Icon from '../ui/Icon.vue';

const route = useRoute();
const router = useRouter();
const store = useDemo();

// ---------- 上下文解析（R09） ----------
const code = computed(() => String(route.params.code || 'C02-A01'));
const card = computed(() => cardByCode(code.value));

const rawGoalId = computed(() => (route.query.goalId as string) || '');
const rawVersion = computed(() => {
  const v = route.query.planVersion;
  return v === undefined || v === '' ? null : Number(v);
});

/** 计划快照：按版本取，不总是当前版本 */
const planSnapshot = computed(() => {
  if (rawVersion.value === null) return null;
  return store.planForVersion(rawVersion.value);
});

/** 上下文错误：无效目标/版本要给明确提示，不默默绑默认目标 */
const contextError = computed(() => {
  if (rawGoalId.value && !planSnapshot.value) {
    return `计划版本 V${rawVersion.value} 不存在，无法确定这次活动属于哪一版计划。请从支持计划重新进入。`;
  }
  if (rawGoalId.value && planSnapshot.value) {
    const g = planSnapshot.value.goals.find((x) => x.id === rawGoalId.value);
    if (!g)
      return `目标 ${rawGoalId.value} 不在计划 V${planSnapshot.value.version} 里。请从支持计划重新选择目标。`;
  }
  if (rawVersion.value !== null && !planSnapshot.value) {
    return `计划版本 V${rawVersion.value} 不存在。请回支持计划重新进入。`;
  }
  return '';
});

/** 绑定的目标与版本 */
const goal = computed(() => {
  if (!rawGoalId.value || !planSnapshot.value) return null;
  return planSnapshot.value.goals.find((x) => x.id === rawGoalId.value) || null;
});
const boundVersion = computed(() => (goal.value ? planSnapshot.value!.version : null));

/** 该版本的实际步骤（R09：调整后步骤真的变化） */
const packingStepsForPlan = computed<string[]>(() => {
  if (planSnapshot.value) return [...planSnapshot.value.packingSteps];
  // 自主体验：通用步骤，不套某个儿童目标的版本
  return ['选好要带的物品', '放进包', '一起检查是否都在'];
});

const isPacking = computed(() => card.value?.media === 'packing');
const isTurn = computed(() => card.value?.media === 'turn');

// ---------- 会话状态 ----------
const sessionId = ref('');
const startedAt = ref('');
const step = ref(0);
const finished = ref(false);
const paused = ref(false);
const showHelp = ref(false);
const events = ref<{ at: string; kind: 'pause' | 'help' | 'end' | 'resume'; step: number }[]>([]);

// 装包活动的选择状态
const chosen = ref<string[]>([]);
const packed = ref<string[]>([]);
const checked = ref<string[]>([]);

// 轮流活动状态
const soundChoice = ref<'tamb' | 'quiet' | ''>('');
const turn = ref<'me' | 'you' | 'together' | ''>('');
const rounds = ref(0);

const ITEMS = [
  { key: 'bottle', label: '水瓶', img: '/media/bottle.webp', alt: '水瓶' },
  { key: 'apple', label: '苹果', img: '/media/apple.webp', alt: '红苹果实物照片' },
  { key: 'tamb', label: '铃鼓', img: '/media/tambourine-painted.png', alt: '彩绘铃鼓' },
];

/**
 * 按键化步骤（R09）。
 * 把版本的步骤文字映射成可执行的操作键：
 * - 含「选」→ choose
 * - 含「扶稳」→ steady（拆小后的第 1 小步）
 * - 含「放进一件」/「放下一件」/「放进包」→ pack
 * - 含「检查」→ check
 */
type StepKind = 'choose' | 'steady' | 'pack' | 'check';
interface RunStep {
  label: string;
  kind: StepKind;
}

const packingRunSteps = computed<RunStep[]>(() =>
  packingStepsForPlan.value.map((label) => ({ label, kind: packingStepKind(label) })),
);

const turnSteps = computed<RunStep[]>(() => [
  { label: '先选一种喜欢的玩法', kind: 'choose' },
  { label: '这一次，谁先来', kind: 'pack' },
  { label: '换玩法或结束', kind: 'check' },
]);

const runSteps = computed<RunStep[]>(() => {
  if (isPacking.value) return packingRunSteps.value;
  if (isTurn.value) return turnSteps.value;
  return (card.value?.steps || []).map((s) => ({ label: s.title, kind: 'pack' as StepKind }));
});

const totalSteps = computed(() => runSteps.value.length);
const currentStep = computed(() => runSteps.value[step.value] || runSteps.value[0]);

shareActivityCue('course-run', () =>
  card.value && !finished.value
    ? {
        labels: runSteps.value.map((item) => item.label),
        stepIndex: step.value,
        pause: paused.value ? undefined : pause,
        resume: paused.value ? resume : undefined,
      }
    : null,
);

/** 拆分后是否包含"扶稳包口"这一步 */
const hasSteadyStep = computed(() => packingRunSteps.value.some((s) => s.kind === 'steady'));

// ---------- 音频（R11） ----------
const audioEl = ref<HTMLAudioElement | null>(null);
const hitEl = ref<HTMLAudioElement | null>(null);
const soundOn = ref(store.prefs.sound);
const volume = ref(store.prefs.volume);
/** idle | playing | blocked | failed */
const audioState = ref<'idle' | 'playing' | 'blocked' | 'failed'>('idle');
const audioError = ref('');

function describeAudioError(e: unknown): string {
  const name = (e as Error)?.name || '';
  if (name === 'NotAllowedError') return '浏览器要求先有一次点击才能播放声音。点一下"重试播放"即可。';
  if (name === 'NotSupportedError') return '当前浏览器不支持这个音频格式。';
  if (name === 'AbortError') return '播放被中断（可能因为切换了页面）。';
  return '音频没有成功播放：' + ((e as Error)?.message || '未知原因');
}

function stopAll() {
  for (const el of [audioEl.value, hitEl.value]) {
    if (!el) continue;
    try {
      el.pause();
      el.currentTime = 0;
    } catch {
      /* 停止失败不影响界面 */
    }
  }
  audioState.value = 'idle';
}

async function playMusic() {
  const a = audioEl.value;
  if (!a || !soundOn.value) return;
  a.volume = volume.value;
  a.loop = true;
  audioError.value = '';
  try {
    await a.play();
    audioState.value = 'playing';
  } catch (e) {
    // R11：不吞异常，界面必须能看到失败
    audioState.value = (e as Error)?.name === 'NotAllowedError' ? 'blocked' : 'failed';
    audioError.value = describeAudioError(e);
  }
}

async function playHit() {
  const h = hitEl.value;
  if (!h) return;
  if (!soundOn.value || soundChoice.value === 'quiet') return; // 静音与安静模式对打击乐同样生效
  h.volume = volume.value;
  h.currentTime = 0;
  try {
    await h.play();
  } catch (e) {
    audioState.value = (e as Error)?.name === 'NotAllowedError' ? 'blocked' : 'failed';
    audioError.value = describeAudioError(e);
  }
}

function enableSound() {
  soundOn.value = true;
  store.setPref('sound', true);
  void playMusic();
}

function muteAll() {
  soundOn.value = false;
  store.setPref('sound', false);
  stopAll();
}

function toggleSound() {
  if (soundOn.value) muteAll();
  else enableSound();
}

/** 安静玩法：立即停掉所有活动音频 */
function chooseQuiet() {
  soundChoice.value = 'quiet';
  soundOn.value = false;
  store.setPref('sound', false);
  stopAll();
}

function chooseTamb() {
  soundChoice.value = 'tamb';
  soundOn.value = true;
  store.setPref('sound', true);
  void playMusic();
}

watch(volume, (v) => {
  store.setPref('volume', v);
  if (audioEl.value) audioEl.value.volume = v;
  if (hitEl.value) hitEl.value.volume = v;
});

// 暂停 / 结束 / 离开 / 切页：停止声音
onBeforeUnmount(() => {
  stopAll();
});
watch(
  () => route.fullPath,
  () => {
    stopAll();
  },
);
watch(paused, (p) => {
  if (p) stopAll();
});
watch(finished, (f) => {
  if (f) stopAll();
});

watch(soundOn, (on) => {
  if (!on) stopAll();
});

// ---------- 会话初始化（R09：route 变化时重置） ----------
function resetSession() {
  sessionId.value = 'sess-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
  startedAt.value = new Date().toISOString();
  step.value = 0;
  finished.value = false;
  paused.value = false;
  showHelp.value = false;
  events.value = [];
  chosen.value = [];
  packed.value = [];
  checked.value = [];
  soundChoice.value = '';
  turn.value = '';
  rounds.value = 0;
  audioState.value = 'idle';
  audioError.value = '';
  stopAll();
}

watch(
  [code, rawGoalId, rawVersion],
  () => {
    resetSession();
    // 切换活动后恢复默认静音，声音必须由当次主动操作触发
    soundOn.value = false;
  },
  { immediate: true },
);

// ---------- 装包交互 ----------
function toggleChoose(k: string) {
  chosen.value = chosen.value.includes(k) ? chosen.value.filter((x) => x !== k) : [...chosen.value, k];
}
function packItem(k: string) {
  if (!chosen.value.includes(k)) return;
  packed.value = packed.value.includes(k) ? packed.value.filter((x) => x !== k) : [...packed.value, k];
}
function toggleCheck(k: string) {
  checked.value = checked.value.includes(k) ? checked.value.filter((x) => x !== k) : [...checked.value, k];
}

/** 当前步骤是否允许前进（保持宽松：不阻止孩子跳过） */
const canAdvance = computed(() => {
  if (!isPacking.value) return true;
  const kind = currentStep.value?.kind;
  if (kind === 'choose') return chosen.value.length > 0;
  if (kind === 'pack') return packed.value.length > 0;
  return true;
});

// ---------- 轮流交互 ----------
function doRound(who: 'me' | 'you' | 'together') {
  turn.value = who;
  rounds.value += 1;
  if (who !== 'you') void playHit();
}

// ---------- 流程 ----------
function next() {
  if (step.value < totalSteps.value - 1) {
    step.value += 1;
    return;
  }
  finishScreen();
}

function back() {
  if (step.value > 0) step.value -= 1;
}

function finishScreen() {
  finished.value = true;
  store.startSession({
    id: sessionId.value,
    activityCode: code.value,
    childId: store.child.id,
    goalId: goal.value?.id || null,
    planId: goal.value ? planSnapshot.value!.planId : null,
    planVersion: boundVersion.value,
    startedAt: startedAt.value,
    screenStep: step.value,
    screenDone: true,
    soundOn: soundOn.value,
    events: events.value,
  });
}

function pause() {
  showHelp.value = false;
  paused.value = true;
  events.value.push({ at: new Date().toISOString(), kind: 'pause', step: step.value });
  stopAll();
}
function resume() {
  paused.value = false;
  events.value.push({ at: new Date().toISOString(), kind: 'resume', step: step.value });
}
function help() {
  showHelp.value = true;
  events.value.push({ at: new Date().toISOString(), kind: 'help', step: step.value });
}
function endNow() {
  events.value.push({ at: new Date().toISOString(), kind: 'end', step: step.value });
  stopAll();
  paused.value = false;
  showHelp.value = false;
  finished.value = true;
}

function toObservation() {
  const q = new URLSearchParams();
  if (goal.value) {
    q.set('goalId', goal.value.id);
    if (boundVersion.value) q.set('planVersion', String(boundVersion.value));
  }
  q.set('activity', code.value);
  if (store.sessions.some((session) => session.id === sessionId.value)) {
    q.set('session', sessionId.value);
  }
  router.push('/records/new?' + q.toString());
}

const quietMode = computed(() => soundChoice.value === 'quiet');
</script>

<template>
  <div v-if="!card" class="page-head">
    <h1>找不到这个活动</h1>
    <BackButton to="/courses">回课程与活动</BackButton>
  </div>

  <div v-else class="activity-run">
    <div class="run-top">
      <BackButton :to="{ name: 'course-card', params: { code }, query: route.query }">回活动介绍</BackButton>
      <div v-if="!finished" class="run-controls">
        <button
          type="button"
          class="run-button"
          :aria-pressed="soundOn"
          :disabled="isTurn && quietMode"
          data-pet-avoid
          @click="toggleSound"
        >
          <Icon :name="soundOn ? 'sound' : 'mute'" :size="16" />
          {{ soundOn ? '声音已开' : '声音已关' }}
        </button>
        <label v-if="soundOn" class="sr-volume">
          <span class="visually-hidden">音量</span>
          <input type="range" min="0" max="1" step="0.05" v-model.number="volume" />
        </label>
        <button type="button" data-pet-avoid @click="endNow">结束活动</button>
      </div>
    </div>
    <header class="run-head">
      <h1>{{ card.title }}</h1>
      <p v-if="goal">计划 V{{ boundVersion }} · {{ goal.title }}</p>
      <p v-else>{{ card.presentation?.duration ?? card.minutes }}</p>
    </header>

    <!-- R09：上下文错误明确提示 -->
    <div v-if="contextError" class="alert danger">
      <strong>无法确定这次活动的计划版本。</strong>
      <p class="small" style="margin: 4px 0 0">{{ contextError }}</p>
      <div class="row" style="margin-top: 8px">
        <RouterLink to="/plan" class="btn small" style="text-decoration: none">去支持计划</RouterLink>
        <RouterLink to="/courses" class="btn small" style="text-decoration: none">去课程库</RouterLink>
      </div>
    </div>

    <!-- R11：音频状态可见 -->
    <div v-if="audioState === 'blocked' || audioState === 'failed'" class="alert warn">
      <strong>声音没有播放成功。</strong>
      <p class="small" style="margin: 4px 0 0">{{ audioError }}</p>
      <div class="row" style="margin-top: 8px">
        <button type="button" class="small" @click="enableSound">重试播放</button>
        <button type="button" class="small" @click="muteAll">保持静音</button>
      </div>
    </div>

    <div class="run-workspace" data-pet-avoid-group>
      <div v-if="!finished" class="always-on no-print" aria-label="活动中的支持" role="group">
        <button type="button" class="run-button" data-pet-avoid @click="help">
          <Icon name="help" :size="16" /> 帮帮我
        </button>
        <button type="button" class="run-button" data-pet-avoid @click="pause">
          <Icon name="pause" :size="16" /> 停一下
        </button>
        <RouterLink to="/courses" class="btn run-button" data-pet-avoid
          >换一个活动 <Icon name="arrow" :size="16"
        /></RouterLink>
      </div>

      <div v-if="paused" class="overlay">
        <div class="overlay-card">
          <h2>好，我们停一下</h2>
          <p class="muted">休息一会儿，准备好了再回来。</p>
          <div class="row">
            <button type="button" class="primary" @click="resume">准备好了，继续</button>
            <button type="button" @click="endNow">今天先到这里</button>
          </div>
        </div>
      </div>

      <div v-else-if="showHelp" class="overlay">
        <div class="overlay-card">
          <h2>需要帮忙，这很正常</h2>
          <p class="muted">{{ card.steps[Math.min(step, card.steps.length - 1)]?.pet }}</p>
          <ul class="plain" style="margin: 10px 0">
            <li class="small">可以指一下照片，或者说一个字。</li>
            <li class="small">也可以请身边的大人帮忙，不需要先说明理由。</li>
            <li class="small">想停下来、换一个、今天不做，都可以。</li>
          </ul>
          <div class="row">
            <button type="button" class="primary" @click="showHelp = false">我知道了</button>
            <button type="button" @click="pause">先停一下</button>
          </div>
        </div>
      </div>

      <div v-if="finished" class="run-finish">
        <h2>这次到这里</h2>
        <p>下次在生活里用到这些办法时，可以记下孩子怎么做、哪一步帮得上。</p>
        <div class="run-finish-actions">
          <button type="button" class="primary" @click="toObservation">去记一次生活观察</button>
          <BackButton to="/courses">回课程与活动</BackButton>
          <BackButton v-if="goal" :to="`/plan/goal/${goal.id}`">回目标</BackButton>
        </div>
      </div>

      <!-- ===== 装包活动 ===== -->
      <template v-else-if="isPacking">
        <div class="stage">
          <div class="stage-progress">
            <span
              v-for="(s, i) in runSteps"
              :key="i"
              class="sp"
              :class="{ on: i === step, done: i < step }"
              :aria-current="i === step ? 'step' : undefined"
            >
              {{ i + 1 }}. {{ s.label }}
            </span>
          </div>

          <!-- 选物品 -->
          <section v-if="currentStep.kind === 'choose'" class="stage-body">
            <h2>今天，想带上什么？</h2>
            <p class="stage-instruction">选出这次想带的东西。</p>
            <div class="item-grid">
              <button
                v-for="it in ITEMS"
                :key="it.key"
                type="button"
                class="item-card"
                :aria-pressed="chosen.includes(it.key)"
                @click="toggleChoose(it.key)"
              >
                <img :src="it.img" :alt="it.alt" width="100" height="100" />
                <span class="item-label">{{ it.label }}</span>
                <span v-if="chosen.includes(it.key)" class="item-check">✓ 已选</span>
              </button>
            </div>
          </section>

          <!-- 扶稳包口（拆分后新增的小步） -->
          <section v-else-if="currentStep.kind === 'steady'" class="stage-body">
            <h2>先扶稳包口</h2>
            <p class="muted small">两只手扶住包口，让它张开。</p>
            <div class="steady-block">
              <img src="/media/bag.webp" alt="小背包实物照片" class="steady-bag" />
            </div>
          </section>

          <!-- 放进包 -->
          <section v-else-if="currentStep.kind === 'pack'" class="stage-body">
            <h2>{{ hasSteadyStep ? '放进一件物品' : '把选好的东西放进包' }}</h2>
            <div class="pack-row">
              <div class="pack-bag">
                <img src="/media/bag.webp" alt="小背包实物照片" loading="lazy" />
                <div class="pack-inside">
                  <img
                    v-for="k in packed"
                    :key="k"
                    :src="ITEMS.find((i) => i.key === k)?.img"
                    :alt="ITEMS.find((i) => i.key === k)?.alt"
                    class="packed-thumb"
                  />
                </div>
                <span class="small muted">已放入 {{ packed.length }} / {{ chosen.length }}</span>
              </div>
              <div class="pack-actions">
                <p class="small">点一下物品，就把它放进包里；再点一下可以拿出来。</p>
                <button
                  v-for="k in chosen"
                  :key="k"
                  type="button"
                  class="chip"
                  :aria-pressed="packed.includes(k)"
                  @click="packItem(k)"
                >
                  {{ packed.includes(k) ? '已放入 ' : '放入 ' }}{{ ITEMS.find((i) => i.key === k)?.label }}
                </button>
                <p v-if="!chosen.length" class="small muted">还没有选物品，回上一步选一下。</p>
              </div>
            </div>
          </section>

          <!-- 检查 -->
          <section v-else class="stage-body">
            <h2>一起检查，东西都在吗？</h2>
            <p class="muted small">可以逐个点一下确认；漏了也没关系，回上一步补上。</p>
            <ul class="check-list">
              <li v-for="k in chosen" :key="k">
                <button
                  type="button"
                  class="check-item"
                  :aria-pressed="checked.includes(k)"
                  @click="toggleCheck(k)"
                >
                  <span class="box">{{ checked.includes(k) ? '✓' : '' }}</span>
                  <img
                    :src="ITEMS.find((i) => i.key === k)?.img"
                    :alt="ITEMS.find((i) => i.key === k)?.alt"
                  />
                  <span>{{ ITEMS.find((i) => i.key === k)?.label }}</span>
                  <span class="small muted">{{ packed.includes(k) ? '已在包里' : '还没放进包' }}</span>
                </button>
              </li>
            </ul>
            <p v-if="!chosen.length" class="small muted">还没有选物品。</p>
          </section>

          <div class="stage-nav">
            <BackButton :disabled="step === 0" @click="back">上一步</BackButton>
            <button type="button" class="primary" :disabled="!canAdvance" @click="next">
              {{ step === totalSteps - 1 ? '这次到这里' : '选好了，下一步' }}
            </button>
          </div>
        </div>
      </template>

      <!-- ===== 轮流活动（R08） ===== -->
      <template v-else-if="isTurn">
        <div class="stage">
          <div class="stage-progress">
            <span
              v-for="(s, i) in runSteps"
              :key="i"
              class="sp"
              :class="{ on: i === step, done: i < step }"
              :aria-current="i === step ? 'step' : undefined"
            >
              {{ i + 1 }}. {{ s.label }}
            </span>
          </div>

          <section v-if="step === 0" class="stage-body">
            <h2>先选一种喜欢的玩法</h2>
            <p class="stage-instruction">想听一声铃鼓，还是安静地做动作？</p>
            <div class="sound-choice">
              <button
                type="button"
                class="sound-card"
                :aria-pressed="soundChoice === 'tamb'"
                @click="chooseTamb"
              >
                <img src="/media/tambourine-painted.png" alt="彩绘铃鼓" loading="lazy" />
                <strong>铃鼓的声音</strong>
                <span class="small muted">轻拍一下，会有声音</span>
              </button>
              <button
                type="button"
                class="sound-card"
                :aria-pressed="soundChoice === 'quiet'"
                @click="chooseQuiet"
              >
                <div class="quiet-art" aria-hidden="true">安静</div>
                <strong>安静地做动作</strong>
                <span class="small muted">不播放任何声音</span>
              </button>
            </div>
            <p v-if="quietMode" class="run-choice-note" role="status">
              已选安静动作，按下「下一步」就可以轮流玩。
            </p>
            <p v-else-if="soundChoice === 'tamb'" class="run-choice-note" role="status">
              已选铃鼓，音量可以随时调。
            </p>
          </section>

          <section v-else-if="step === 1" class="stage-body">
            <h2>这一次，谁先来？</h2>
            <p class="muted small">
              先由孩子选；成人先跟随，再回应一次。不追求固定拍数。
              <template v-if="quietMode"> 现在是安静版本，不会播放声音。</template>
            </p>
            <div class="turn-grid">
              <button type="button" class="turn-card" :aria-pressed="turn === 'me'" @click="doRound('me')">
                我先来
              </button>
              <button type="button" class="turn-card" :aria-pressed="turn === 'you'" @click="doRound('you')">
                你来
              </button>
              <button
                type="button"
                class="turn-card"
                :aria-pressed="turn === 'together'"
                @click="doRound('together')"
              >
                一起
              </button>
            </div>
            <p class="small muted" style="margin-top: 10px">一起玩了 {{ rounds }} 个回合。</p>
            <p v-if="rounds" class="alert ok" style="margin-top: 10px">
              刚才那次是：{{ turn === 'me' ? '我先来' : turn === 'you' ? '你来' : '一起' }}。
              想换一个、停下来都可以。
            </p>
          </section>

          <section v-else class="stage-body">
            <h2>想换个玩法，还是到这里？</h2>
            <div class="run-finish-actions">
              <button type="button" @click="step = 0">重新选玩法</button>
              <button
                v-if="!quietMode"
                type="button"
                @click="
                  chooseQuiet();
                  back();
                "
              >
                换成安静动作
              </button>
            </div>
          </section>

          <div class="stage-nav">
            <BackButton :disabled="step === 0" @click="back">上一步</BackButton>
            <button type="button" class="primary" @click="next">
              {{ step === totalSteps - 1 ? '这次到这里' : '下一步' }}
            </button>
          </div>
        </div>
      </template>

      <!-- ===== 其他卡：简化的屏幕预看 ===== -->
      <template v-else>
        <div class="stage">
          <div class="stage-progress">
            <span
              v-for="(s, i) in runSteps"
              :key="i"
              class="sp"
              :class="{ on: i === step, done: i < step }"
              :aria-current="i === step ? 'step' : undefined"
            >
              {{ i + 1 }}. {{ s.label }}
            </span>
          </div>
          <section class="stage-body">
            <h2>{{ card.steps[step]?.title }}</h2>
            <p class="muted small">{{ card.steps[step]?.minutes }}</p>
            <dl class="run-roles">
              <div>
                <dt>家长怎么陪</dt>
                <dd>{{ card.steps[step]?.adult }}</dd>
              </div>
              <div>
                <dt>孩子可以做</dt>
                <dd>{{ card.steps[step]?.child }}</dd>
              </div>
              <div>
                <dt>点点提示</dt>
                <dd>{{ card.steps[step]?.pet }}</dd>
              </div>
            </dl>
          </section>
          <div class="stage-nav">
            <BackButton :disabled="step === 0" @click="back">上一步</BackButton>
            <button type="button" class="primary" @click="next">
              {{ step === card.steps.length - 1 ? '这次到这里' : '下一步' }}
            </button>
          </div>
        </div>
      </template>
    </div>

    <audio ref="audioEl" src="/media/carefree-12s.mp3" preload="none" loop></audio>
    <audio ref="hitEl" src="/media/tambourine-hit.wav" preload="none"></audio>
  </div>
</template>

<style scoped>
.activity-run {
  width: min(100%, 980px);
  margin-inline: auto;
}
.run-top,
.run-controls,
.run-finish-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--sp-2);
}
.run-top {
  justify-content: space-between;
  margin-bottom: var(--sp-4);
}
.run-head {
  margin-bottom: var(--sp-3);
}
.run-head h1 {
  font-size: clamp(1.625em, 2.65vw, 2.1rem);
}
.run-head p {
  margin: var(--sp-1) 0 0;
  font-size: var(--fs-sm);
  color: var(--fg-soft);
}
.run-button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
}
.run-button svg {
  flex: none;
}
.sr-volume {
  display: flex;
  align-items: center;
  margin: 0;
}
.sr-volume input {
  width: 100px;
}

.always-on {
  display: flex;
  gap: var(--sp-2);
  flex-wrap: wrap;
  align-items: center;
  padding-block: var(--sp-1);
  margin-bottom: var(--sp-4);
}

.stage,
.run-finish {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  padding: var(--sp-5);
}
.run-finish h2 {
  margin-bottom: var(--sp-2);
}
.run-finish p {
  color: var(--fg-soft);
  margin-bottom: var(--sp-3);
}
.stage-progress {
  display: flex;
  gap: var(--sp-2);
  flex-wrap: wrap;
  margin-bottom: var(--sp-5);
}
.sp {
  font-size: var(--fs-sm);
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--bg-sunk);
  color: var(--muted);
  border: 1px solid var(--border);
}
.sp.on {
  background: var(--primary-fill);
  color: var(--fg);
  border-color: var(--primary-line);
  font-weight: 600;
}
.sp.done {
  background: var(--ok-tint);
  color: var(--ok);
  border-color: var(--ok-line);
}

.stage-body h2 {
  font-size: var(--fs-h2);
  margin-bottom: 6px;
}
.stage-instruction {
  color: var(--fg-soft);
}
.run-choice-note {
  margin: var(--sp-3) 0 0;
  color: var(--primary-strong);
}

.item-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-3);
  margin-top: var(--sp-4);
}
.item-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: var(--sp-3);
  border: 2px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
  min-height: 170px;
}
.item-card img {
  width: 100%;
  height: 100px;
  object-fit: contain;
}
.item-card[aria-pressed='true'] {
  border-color: var(--primary-line);
  background: var(--primary-tint);
}
.item-label {
  font-weight: 600;
  font-size: var(--fs-body);
}
.item-check {
  font-size: var(--fs-xs);
  color: var(--primary-strong);
}

.steady-block {
  display: flex;
  gap: var(--sp-4);
  align-items: center;
  margin-top: var(--sp-4);
  flex-wrap: wrap;
}
.steady-bag {
  width: 160px;
}

.pack-row {
  display: grid;
  grid-template-columns: 200px 1fr;
  gap: var(--sp-4);
  margin-top: var(--sp-4);
  align-items: start;
}
.pack-bag {
  text-align: center;
}
.pack-bag img {
  width: 100%;
  max-width: 180px;
}
.pack-inside {
  display: flex;
  gap: 4px;
  justify-content: center;
  min-height: 34px;
  margin: 6px 0;
}
.packed-thumb {
  width: 30px;
  height: 30px;
  object-fit: contain;
  background: var(--bg-sunk);
  border-radius: 4px;
  padding: 2px;
}
.pack-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.check-list {
  list-style: none;
  margin: var(--sp-4) 0 0;
  padding: 0;
  display: grid;
  gap: var(--sp-2);
}
.check-item {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  width: 100%;
  text-align: left;
  padding: var(--sp-2) var(--sp-3);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  background: var(--card);
}
.check-item img {
  width: 34px;
  height: 34px;
  object-fit: contain;
}
.check-item .box {
  width: 24px;
  height: 24px;
  border: 2px solid var(--border-strong);
  border-radius: 6px;
  display: grid;
  place-items: center;
  font-size: 14px;
  color: var(--primary);
  flex: none;
}
.check-item[aria-pressed='true'] .box {
  background: var(--primary-fill);
  border-color: var(--primary-line);
  color: var(--fg);
}

.sound-choice {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: var(--sp-3);
  margin-top: var(--sp-4);
}
.sound-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: var(--sp-4);
  border: 2px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
}
.sound-card img {
  width: 90px;
  height: 90px;
  object-fit: contain;
}
.sound-card[aria-pressed='true'] {
  border-color: var(--primary-line);
  background: var(--primary-tint);
}
.quiet-art {
  width: 90px;
  height: 90px;
  border-radius: 50%;
  background: var(--bg-sunk);
  display: grid;
  place-items: center;
  color: var(--muted);
  font-size: var(--fs-sm);
}

.turn-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--sp-3);
  margin-top: var(--sp-4);
}
.turn-card {
  min-height: 88px;
  font-size: 17px;
  font-weight: 600;
  border: 2px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
}
.turn-card[aria-pressed='true'] {
  border-color: var(--primary-line);
  background: var(--primary-tint);
  color: var(--fg);
}

.stage-nav {
  display: flex;
  justify-content: space-between;
  gap: var(--sp-3);
  margin-top: var(--sp-5);
  padding-top: var(--sp-4);
  border-top: 1px solid var(--border);
}
.run-roles {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-4);
  margin: var(--sp-3) 0 0;
}
.run-roles dt {
  color: var(--primary-strong);
  font-weight: 600;
}
.run-roles dd {
  margin: var(--sp-1) 0 0;
}

.overlay {
  position: fixed;
  inset: 0;
  background: rgba(71, 58, 49, 0.37);
  display: grid;
  place-items: center;
  z-index: 150;
  padding: var(--sp-4);
}
.overlay-card {
  background: var(--card);
  border-radius: var(--r-md);
  padding: var(--sp-5);
  max-width: 420px;
  width: 100%;
  box-shadow: var(--shadow-2);
}

@media (max-width: 620px) {
  .stage,
  .run-finish {
    padding: var(--sp-4);
  }
  .run-head {
    margin-bottom: var(--sp-5);
  }
  .run-top .run-controls button,
  .always-on .run-button {
    padding-inline: 9px;
  }
  .item-grid {
    gap: var(--sp-2);
  }
  .item-card {
    min-height: 124px;
    padding: var(--sp-2);
  }
  .item-card img {
    height: clamp(56px, 18vw, 90px);
  }
  .pack-row,
  .run-roles {
    grid-template-columns: 1fr;
  }
  .turn-grid {
    grid-template-columns: 1fr;
  }
  .stage-nav {
    flex-direction: column-reverse;
  }
  .stage-nav button {
    width: 100%;
  }
}
</style>
