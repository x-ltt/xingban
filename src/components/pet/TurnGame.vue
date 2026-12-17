<script setup lang="ts">
/**
 * "你一下，我一下"轮流小游戏（第二批三·D + 负责人复核 01 · 4）。
 *
 * 真实阶段：点点示范（孩子不能连点跳过）→ 孩子回应 → 点点再回应。
 * - 拍两下就真的呈现两次动作与两次声音；
 * - 安静模式用可见的圆点节奏代替声音；
 * - 暂停 / 关闭 / 离开页面会取消动作计时器并停音；
 * - 音频失败显示一句可继续的提示，不假装已播。
 *
 * 边界：只记录游戏内回合，不写生活观察、不进 GAS/R3。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useGameSession } from '../../town/gameSession';
import { shareActivityCue } from '../../lib/activityCompanion';
import {
  initialState,
  start,
  petTurnDone,
  childResponds,
  pause,
  resume,
  restart,
  end,
  setMode,
  shouldPlaySound,
  beatsOf,
  intervalOf,
  promptFor,
  type GameState,
} from '../../lib/turnGame';

const { store } = useGameSession();
const route = useRoute();

const game = ref<GameState>(initialState(store.prefs.sound ? 'sound' : 'quiet'));
const hitEl = ref<HTMLAudioElement | null>(null);

/** 点点这一次已经做了几拍（用于可见动作） */
const beatsShown = ref(0);
/** 当前正在做动作 */
const acting = ref(false);
const audioNote = ref('');

let timers: number[] = [];

function clearTimers() {
  for (const t of timers) window.clearTimeout(t);
  timers = [];
  acting.value = false;
  beatsShown.value = 0;
}

function stopHit() {
  const h = hitEl.value;
  if (!h) return;
  try {
    h.pause();
    h.currentTime = 0;
  } catch {
    /* ignore */
  }
}

async function playOneHit() {
  if (!store.prefs.sound || !shouldPlaySound(game.value)) return;
  const h = hitEl.value;
  if (!h) return;
  h.volume = store.prefs.volume;
  h.currentTime = 0;
  try {
    await h.play();
  } catch {
    if (store.prefs.sound && shouldPlaySound(game.value)) {
      audioNote.value = '声音没响，跟着点点的动作也能玩。';
    }
  }
}

/**
 * 执行点点的动作：按 beats 分拍展示与发声。
 * 全部分拍结束后才把孩子交回给孩子（petTurnDone）。
 */
function runPetMove() {
  clearTimers();
  const g = game.value;
  if (g.phase !== 'pet-turn' || !g.petMove) return;

  const beats = beatsOf(g);
  const gap = intervalOf(g);
  // 静音或不许播放时，只走可见节奏
  acting.value = true;
  audioNote.value = '';

  for (let i = 0; i < beats; i++) {
    const t = window.setTimeout(
      () => {
        beatsShown.value = i + 1;
        void playOneHit();
      },
      i * Math.max(gap, 260),
    );
    timers.push(t);
  }

  // 最后一拍之后稍等一下，再交给孩子
  const finishAt = (beats - 1) * Math.max(gap, 260) + 520;
  const finish = window.setTimeout(() => {
    acting.value = false;
    // 只有仍处于 pet-turn 才推进（避免暂停后继续偷走阶段）
    if (game.value.phase === 'pet-turn') {
      game.value = petTurnDone(game.value);
      beatsShown.value = 0;
    }
    timers = [];
  }, finishAt);
  timers.push(finish);
}

function onStart() {
  game.value = start(game.value);
  runPetMove();
}

function onChildRespond(move: string) {
  if (game.value.phase !== 'child-turn') return;
  game.value = childResponds(game.value, move);
  // 点点回应
  runPetMove();
}

function tapDrum() {
  if (game.value.phase === 'idle') onStart();
  else onChildRespond('拍一下');
}

function onPause() {
  clearTimers();
  stopHit();
  game.value = pause(game.value);
}

function onResume() {
  game.value = resume(game.value);
  // 若恢复到点点示范，重新播放这一次动作
  if (game.value.phase === 'pet-turn') runPetMove();
}

function onRestart() {
  clearTimers();
  stopHit();
  game.value = restart(game.value);
}

function onEnd() {
  clearTimers();
  stopHit();
  game.value = end(game.value);
}

function onMode(m: 'sound' | 'quiet') {
  clearTimers();
  stopHit();
  if (m === 'sound' && !store.prefs.sound) store.setPref('sound', true);
  game.value = setMode(game.value, m);
  if (game.value.phase === 'pet-turn') runPetMove();
}

// 暂停/结束/静音/离开：停音并取消计时器
watch(
  () => game.value.phase,
  (p) => {
    if (p === 'paused' || p === 'ended' || p === 'idle') {
      clearTimers();
      stopHit();
    }
  },
);
watch(
  () => store.prefs.sound,
  (v) => {
    if (!v) stopHit();
  },
);
watch(
  () => store.prefs.volume,
  (v) => {
    if (hitEl.value) hitEl.value.volume = v;
  },
);
watch(
  () => route.fullPath,
  () => {
    clearTimers();
    stopHit();
  },
);

onBeforeUnmount(() => {
  clearTimers();
  stopHit();
});
onMounted(() => {
  /* 首次挂载不自动播放 */
});

const prompt = computed(() => promptFor(game.value));
const soundOn = computed(() => store.prefs.sound && game.value.mode === 'sound');
const reduceMotion = computed(() => store.prefs.reduceMotion);
const totalBeats = computed(() => (game.value.petMove ? game.value.petMove.beats : 1));
const isPetTurn = computed(() => game.value.phase === 'pet-turn');
const isChildTurn = computed(() => game.value.phase === 'child-turn');
const played = computed(() => game.value.rounds > 0);

const CHILD_MOVES = ['拍一下', '拍两下', '轻轻拍'];

shareActivityCue('child-play', () =>
  isPetTurn.value || isChildTurn.value ? { labels: [], stepIndex: null, pause: onPause } : null,
);
</script>

<template>
  <div class="game">
    <header class="game-head">
      <div>
        <h1>你一下，我一下</h1>
        <p class="game-intro" data-pet-avoid>轻点铃鼓，和点点轮流拍。</p>
      </div>
      <button
        type="button"
        class="chip small"
        :aria-pressed="soundOn"
        @click="onMode(soundOn ? 'quiet' : 'sound')"
      >
        {{ soundOn ? '关闭声音' : '打开声音' }}
      </button>
    </header>

    <div class="stage" :class="{ 'is-pet': isPetTurn, 'is-child': isChildTurn }">
      <div class="game-art" data-pet-avoid-group>
        <img
          class="game-star"
          :class="{ 'is-tapping': isPetTurn && beatsShown && !reduceMotion }"
          src="/media/diandian-star.webp"
          alt=""
          width="140"
          height="140"
        />
        <button
          type="button"
          class="game-drum"
          :aria-label="game.phase === 'idle' ? '点铃鼓开始' : '拍一下铃鼓'"
          :aria-disabled="game.phase !== 'idle' && !isChildTurn"
          @click="tapDrum"
        >
          <img
            class="game-tambourine"
            src="/media/tambourine-painted.png"
            alt=""
            width="148"
            height="148"
            draggable="false"
          />
        </button>
      </div>
      <!-- 谁在回合：点点有明确高亮 -->
      <div class="turn-row">
        <span class="turn-badge" :class="{ on: isChildTurn }">你</span>
        <span class="vs" aria-hidden="true">·</span>
        <span class="turn-badge pet" :class="{ on: isPetTurn }">
          <img src="/media/diandian-star.webp" alt="" width="22" height="22" />
          点点
        </span>
      </div>

      <!-- 点点动作：可见的拍击节奏 -->
      <div v-if="game.petMove" class="pet-actions">
        <div class="beat-track" :aria-label="`点点这次做 ${totalBeats} 拍`">
          <span
            v-for="i in totalBeats"
            :key="i"
            class="beat"
            :class="{ done: beatsShown >= i, acting: acting && beatsShown + 1 === i }"
          />
        </div>
        <p class="move-label">{{ game.petMove.label }}</p>
      </div>

      <p class="prompt" role="status">{{ prompt }}</p>

      <p v-if="audioNote" class="audio-note">{{ audioNote }}</p>

      <!-- 点点示范中：孩子的按钮不可用，不能连点跳过 -->
      <p v-if="isPetTurn && acting" class="waiting">等点点做完这一次…</p>

      <div v-if="isChildTurn" class="child-actions">
        <button v-for="m in CHILD_MOVES" :key="m" type="button" class="big-btn" @click="onChildRespond(m)">
          {{ m }}
        </button>
      </div>
    </div>

    <div class="controls">
      <button v-if="game.phase === 'idle'" type="button" class="primary" @click="onStart">开始</button>
      <template v-else-if="game.phase === 'paused'">
        <button type="button" class="primary" @click="onResume">继续</button>
        <button type="button" @click="onEnd">结束</button>
      </template>
      <template v-else-if="game.phase === 'ended'">
        <button type="button" class="primary" @click="onRestart">再玩一次</button>
      </template>
      <template v-else>
        <button type="button" @click="onPause">暂停</button>
        <button type="button" @click="onRestart">重新开始</button>
        <button type="button" @click="onEnd">结束</button>
      </template>
    </div>

    <p v-if="played && game.phase !== 'ended'" class="hint">已经 {{ game.rounds }} 个回合。想停就停。</p>

    <audio ref="hitEl" src="/media/tambourine-hit.wav" preload="none"></audio>
  </div>
</template>

<style scoped>
.game {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}
.game-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--sp-2);
}
.game-head h1 {
  font-size: clamp(22px, 5vw, 34px);
  margin: 0;
}
.game-intro {
  margin: 4px 0 0;
  color: var(--fg-soft);
}
.game-art {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--sp-4);
  margin-bottom: var(--sp-3);
}
.game-art img {
  object-fit: contain;
  display: block;
}
.game-star {
  width: min(42%, 140px);
  height: auto;
  transition: transform 160ms ease;
}
.game-drum {
  width: min(48%, 150px);
  padding: 0;
  overflow: hidden;
  border-color: transparent;
  background: transparent;
  touch-action: manipulation;
}
.game-drum[aria-disabled='true'] {
  cursor: default;
}
.game-tambourine {
  display: block;
  width: 100%;
  height: auto;
}
.game-star.is-tapping {
  transform: translateY(-5px) rotate(-4deg);
}
@media (prefers-reduced-motion: reduce) {
  .game-star {
    transition: none;
  }
  .game-star.is-tapping {
    transform: none;
  }
}

.stage {
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
  padding: var(--sp-4);
  text-align: center;
  transition:
    border-color 0.2s ease,
    background 0.2s ease;
}
.stage.is-pet {
  border-color: var(--primary-line);
  background: var(--card);
}
.stage.is-child {
  border-color: var(--primary-line);
  background: var(--primary-tint);
}

.turn-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-bottom: 10px;
}
.turn-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--bg-sunk);
  border: 1px solid var(--border);
  font-size: var(--fs-xs);
  color: var(--muted);
}
.turn-badge img {
  border-radius: 50%;
}
.turn-badge.on {
  background: var(--primary-fill);
  color: var(--fg);
  border-color: var(--primary);
  font-weight: 600;
}
.turn-badge.pet.on {
  background: var(--accent);
  color: var(--fg);
  border-color: var(--primary-line);
}
.vs {
  color: var(--border-strong);
}

.pet-actions {
  margin-bottom: 8px;
}
.beat-track {
  display: flex;
  justify-content: center;
  gap: 10px;
  margin-bottom: 6px;
  min-height: 22px;
}
.beat {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--card);
  border: 2px solid #d9a832;
  transition:
    transform 0.18s ease,
    background 0.18s ease;
}
.beat.done {
  background: #f3c969;
}
.beat.acting {
  transform: scale(1.35);
  background: #f3c969;
}
.move-label {
  font-size: var(--fs-sm);
  color: var(--primary-strong);
  margin: 0;
  font-weight: 600;
}

.prompt {
  font-size: var(--fs-body);
  margin: 8px 0 12px;
}
.waiting {
  font-size: var(--fs-xs);
  color: var(--muted);
  margin: 0 0 8px;
}
.audio-note {
  font-size: var(--fs-xs);
  color: var(--warn);
  margin: 0 0 8px;
}

.child-actions {
  display: flex;
  gap: var(--sp-2);
  justify-content: center;
  flex-wrap: wrap;
}
.big-btn {
  min-height: 56px;
  min-width: 110px;
  font-size: 17px;
  font-weight: 600;
  border-radius: var(--r-md);
  border: 1px solid var(--primary-line);
  background: var(--primary-fill);
  color: var(--fg);
}
.big-btn:hover:not(:disabled) {
  background: var(--primary-hover);
}

.controls {
  display: flex;
  gap: var(--sp-2);
  flex-wrap: wrap;
}
.controls button {
  min-height: 44px;
}

@media (max-width: 420px) {
  .child-actions .big-btn {
    flex: 1 1 40%;
    min-width: 0;
  }
  .controls button {
    flex: 1 1 40%;
  }
}
</style>
