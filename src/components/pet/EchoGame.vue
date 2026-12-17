<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useGameSession } from '../../town/gameSession';
import { shareActivityCue } from '../../lib/activityCompanion';
import Icon from '../../ui/Icon.vue';

const props = defineProps<{ scene: string }>();
const { store } = useGameSession();
const stories = [
  {
    id: 'rain',
    name: '小雨来了',
    image: '/town/rain.webp',
    hint: '用鼓点画出一阵雨，想疏一点或密一点都可以。',
  },
  { id: 'train', name: '火车开了', image: '/town/train.webp', hint: '给火车拍一小段出发的节奏。' },
];
const selected = ref(stories[0]);
const sound = ref(false);
const audio = ref<HTMLAudioElement>();
const soundMessage = ref('');
const phase = ref<'ready' | 'collecting' | 'echoing'>('ready');
const taps = ref<number[]>([]);
const echoed = ref(0);
const title = computed(() => {
  if (props.scene === 'quiet') return '我来选声音或安静';
  if (props.scene === 'story') return '一起做声音故事';
  return '点点跟我拍';
});
const status = computed(() => {
  if (phase.value === 'collecting')
    return taps.value.length < 5 ? '你还可以接着拍。停一下，点点就来接。' : '点点要接上啦。';
  if (phase.value === 'echoing') return '轮到点点。';
  if (echoed.value) return '接上啦，轮到你了。';
  return '你先拍。';
});

let replyTimer: number | undefined;
let echoTimers: number[] = [];

function clearTimers() {
  window.clearTimeout(replyTimer);
  for (const timer of echoTimers) window.clearTimeout(timer);
  echoTimers = [];
}

function stopSound() {
  audio.value?.pause();
}

function stop() {
  clearTimers();
  stopSound();
  phase.value = 'ready';
  taps.value = [];
  echoed.value = 0;
}

function chooseStory(story: (typeof stories)[number]) {
  if (selected.value.id === story.id) return;
  stop();
  selected.value = story;
}

function toggleSound() {
  sound.value = !sound.value;
  soundMessage.value = '';
  if (!sound.value) stopSound();
}

async function playHit() {
  const el = audio.value;
  if (!sound.value || !el) return;
  el.volume = store.prefs.volume;
  el.currentTime = 0;
  try {
    await el.play();
  } catch {
    if (sound.value) soundMessage.value = '这次没出声，可以继续看亮点玩。';
  }
}

function answer() {
  if (!taps.value.length) return;
  phase.value = 'echoing';
  let time = 0;
  taps.value.forEach((hit, index) => {
    if (index > 0) time += Math.max(120, hit - taps.value[index - 1]);
    echoTimers.push(
      window.setTimeout(() => {
        echoed.value = index + 1;
        void playHit();
      }, time),
    );
  });
  echoTimers.push(
    window.setTimeout(() => {
      phase.value = 'ready';
      echoTimers = [];
    }, time + 380),
  );
}

function tap() {
  if (phase.value === 'echoing' || (phase.value === 'collecting' && taps.value.length >= 5)) return;
  if (phase.value === 'ready') {
    taps.value = [];
    echoed.value = 0;
  }
  phase.value = 'collecting';
  taps.value = [...taps.value, performance.now()];
  void playHit();
  window.clearTimeout(replyTimer);
  replyTimer = window.setTimeout(answer, 760);
}

watch(
  () => props.scene,
  () => {
    stop();
    sound.value = false;
    soundMessage.value = '';
  },
);
watch(
  () => store.prefs.sound,
  (allowed) => {
    if (!allowed) {
      sound.value = false;
      stopSound();
    }
  },
);
onBeforeUnmount(stop);
shareActivityCue('child-play', () =>
  phase.value === 'ready' ? null : { labels: [], stepIndex: null, pause: stop },
);
</script>

<template>
  <section class="echo-game" aria-labelledby="echo-title">
    <header class="echo-header">
      <div>
        <h1 id="echo-title">{{ title }}</h1>
        <p data-pet-avoid>拍几下铃鼓，停一停，点点就照着拍。</p>
      </div>
      <button type="button" :aria-pressed="sound" @click="toggleSound" data-pet-avoid>
        <Icon name="sound" :size="18" />
        {{ sound ? '关闭声音' : '打开声音' }}
      </button>
    </header>

    <template v-if="scene === 'story'">
      <div class="echo-stories" role="group" aria-label="选择故事">
        <button
          v-for="story in stories"
          :key="story.id"
          type="button"
          :aria-pressed="story.id === selected.id"
          @click="chooseStory(story)"
        >
          <img :src="story.image" alt="" /> <span>{{ story.name }}</span>
        </button>
      </div>
      <p class="echo-story-hint" data-pet-avoid>{{ selected.hint }}</p>
    </template>

    <div class="echo-stage" :class="{ 'is-echoing': phase === 'echoing' }" data-pet-avoid-group>
      <div class="echo-side">
        <strong>我来拍</strong>
        <button
          class="echo-drum"
          type="button"
          aria-label="拍一下彩绘铃鼓"
          :aria-disabled="phase === 'echoing'"
          @click="tap"
        >
          <img src="/media/tambourine-painted.png" alt="" width="180" height="180" draggable="false" />
        </button>
        <div class="echo-beats" aria-label="你拍的节奏">
          <i v-for="index in taps.length" :key="index" aria-hidden="true"></i>
        </div>
      </div>
      <div class="echo-side echo-pet">
        <strong>点点接</strong>
        <img class="echo-friend" src="/media/diandian-star.webp" alt="" width="140" height="140" />
        <div class="echo-beats" aria-label="点点拍的节奏">
          <i v-for="index in echoed" :key="index" aria-hidden="true"></i>
        </div>
      </div>
    </div>
    <div class="echo-actions">
      <p class="echo-status" role="status">{{ status }}</p>
      <button v-if="phase !== 'ready'" type="button" @click="stop">停一下</button>
    </div>
    <p v-if="soundMessage" class="small" role="status">{{ soundMessage }}</p>
    <p class="echo-at-home" data-pet-avoid>和家人玩时，可以拿两块软垫轮着拍。</p>
    <audio ref="audio" src="/media/tambourine-hit.wav" preload="auto"></audio>
  </section>
</template>

<style scoped>
.echo-game {
  display: grid;
  gap: var(--sp-3);
}
.echo-header,
.echo-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--sp-2);
}
.echo-header h1 {
  font-size: clamp(1.6em, 5vw, 2.4rem);
}
.echo-header p,
.echo-story-hint,
.echo-at-home {
  margin: 4px 0 0;
  color: var(--fg-soft);
}
.echo-header button {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-2);
  min-height: 44px;
}
.echo-header button[aria-pressed='true'] {
  background: var(--primary-tint);
  border-color: var(--primary-line);
}
.echo-stories {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-2);
}
.echo-stories button {
  display: grid;
  justify-items: start;
  min-width: 0;
  overflow: hidden;
  padding: 0;
}
.echo-stories button[aria-pressed='true'] {
  border-color: var(--primary);
  background: var(--primary-tint);
}
.echo-stories img {
  display: block;
  width: 100%;
  height: clamp(60px, 14vw, 104px);
  object-fit: cover;
}
.echo-stories span {
  padding: var(--sp-2) var(--sp-3);
  font-weight: 650;
}
.echo-stage {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-2);
}
.echo-side {
  display: grid;
  grid-template-rows: auto 1fr auto;
  justify-items: center;
  align-items: center;
  padding: clamp(8px, 2vw, 18px);
  min-width: 0;
  min-height: 190px;
  border: 1px solid var(--primary-line);
  border-radius: var(--r-lg);
  background: #fff5df;
}
.echo-pet {
  background: #f5f2fa;
  border-color: #dcd2e4;
}
.echo-stage.is-echoing .echo-pet {
  border-color: #9874a2;
}
.echo-side strong {
  font-size: var(--fs-h3);
}
.echo-drum {
  display: grid;
  place-items: center;
  padding: 0;
  width: min(100%, 186px);
  border-color: transparent;
  background: transparent;
  touch-action: manipulation;
}
.echo-drum[aria-disabled='true'] {
  cursor: default;
}
.echo-drum img,
.echo-friend {
  display: block;
  max-width: 100%;
  height: auto;
  object-fit: contain;
}
.echo-drum:active:not([aria-disabled='true']) img {
  transform: scale(0.96);
}
.echo-beats {
  display: flex;
  align-items: center;
  gap: 5px;
  min-height: 22px;
}
.echo-beats i {
  display: block;
  width: clamp(10px, 2.9vw, 17px);
  aspect-ratio: 1;
  border-radius: 50%;
  background: #bd7939;
}
.echo-pet .echo-beats i {
  background: #8b629f;
}
.echo-status {
  margin: 0;
  font-weight: 650;
}
.echo-actions {
  min-height: 44px;
}
@media (prefers-reduced-motion: reduce) {
  .echo-drum:active img {
    transform: none;
  }
}
</style>
