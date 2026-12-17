<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import Icon from '../../ui/Icon.vue';
import { usePetVoice } from '../../lib/petVoice';
import { breathCue, practiceClock, RainSound } from './relaxation-audio';
import { RELAXATION_PRESENTATION, RELAXATION_TRACKS, type RelaxationMethod } from './relaxation-methods';
import type { ParentPracticeRecord } from '../../data/caregiver';

const props = defineProps<{
  method: RelaxationMethod;
  saveError: string;
  returning: boolean;
  family?: boolean;
}>();
const emit = defineEmits<{ save: [record: ParentPracticeRecord, returnToList: boolean] }>();
const method = props.method;
const feelings = ['轻松一点', '和刚才差不多', '更不舒服'];
const isBreathing = method.mode === 'breathing';
const isMusic = method.mode === 'music';
const isGrounding = method.mode === 'grounding';

const state = ref<'ready' | 'running' | 'paused' | 'finished'>('ready');
const completed = ref<ParentPracticeRecord>();
const feedback = ref('');
const takeaway = ref('');
const duration = ref(method.default_duration);
const seconds = ref(0);
const guideOffset = ref(0);
const rhythm = ref(0);
const motion = ref(true);
const readPrompts = ref(false);
const volume = ref(35);
const track = ref<(typeof RELAXATION_TRACKS)[number]>(RELAXATION_TRACKS[0]);
const audio = ref<HTMLAudioElement>();
const audioOn = ref(false);
const audioStarting = ref(false);
const audioError = ref('');
const phaseHeading = ref<HTMLElement>();
const rain = new RainSound();
const narrator = usePetVoice(
  () => undefined,
  () => volume.value / 100,
  undefined,
  { localOnly: !!props.family },
);
const voiceNotice = narrator.notice;

let tick: number | undefined;
let previewTimer: number | undefined;
let clock = practiceClock(duration.value);
let audioRun = 0;
let resumeRain = false;

const active = computed(() => state.value === 'running' || state.value === 'paused');
const timeLeft = computed(() => Math.max(0, duration.value - seconds.value));
const phaseEnds = computed(() =>
  isBreathing
    ? [0.08, 0.3, 0.93, 1].map((fraction) => duration.value * fraction)
    : method.stages.map((_, index) => (duration.value * (index + 1)) / method.stages.length),
);
const guideTime = computed(() => seconds.value + guideOffset.value);
const stageIndex = computed(() => {
  const next = phaseEnds.value.findIndex((end) => guideTime.value < end);
  return next < 0 ? method.stages.length - 1 : next;
});
const stage = computed(() => method.stages[stageIndex.value]);
const stageTime = computed(() => guideTime.value - (phaseEnds.value[stageIndex.value - 1] ?? 0));
const breath = computed(() => breathCue(Math.floor(stageTime.value), rhythm.value));
const showBreath = computed(() => isBreathing && stage.value.visual === 'breath');
const action = computed(() =>
  stage.value.tighten && stageTime.value < 5 ? stage.value.tighten : stage.value,
);
const cover = isGrounding
  ? { src: '/media/caregiver-relax-grounding.png', alt: '窗边桌上的杯子、布和叶子' }
  : isMusic || isBreathing
    ? { src: '/media/caregiver-quiet-nook.png', alt: '' }
    : undefined;

function timeText(value: number) {
  return Math.floor(value / 60) + ':' + String(value % 60).padStart(2, '0');
}

function stopSound(reset = false) {
  audioRun++;
  window.clearTimeout(previewTimer);
  rain.stop();
  if (audio.value) {
    audio.value.pause();
    if (reset) audio.value.currentTime = 0;
  }
  audioOn.value = false;
  audioStarting.value = false;
}

function readCurrentPrompt() {
  if (state.value === 'running' && readPrompts.value) narrator.play(action.value.prompt);
}

watch(action, readCurrentPrompt);
watch(readPrompts, (enabled) => {
  if (enabled) readCurrentPrompt();
  else narrator.stopSpeech();
});
watch(state, async (value, previous) => {
  if (value !== 'finished' && !(value === 'running' && previous === 'ready')) return;
  await nextTick();
  phaseHeading.value?.focus();
});

function selectTrack(next: (typeof RELAXATION_TRACKS)[number]) {
  if (track.value.id === next.id) return;
  stopSound(true);
  audioError.value = '';
  track.value = next;
}

function pickTrack() {
  const options = RELAXATION_TRACKS.filter((item) => item.id !== track.value.id);
  selectTrack(options[Math.floor(Math.random() * options.length)]);
}

async function playSound() {
  const turn = ++audioRun;
  audioError.value = '';
  audioStarting.value = true;
  try {
    if (isMusic) {
      const player = audio.value;
      if (!player) throw new Error('Audio element unavailable');
      player.volume = volume.value / 100;
      await player.play();
    } else if (!(await rain.play((volume.value / 100) * 0.1))) {
      return false;
    }
    if (audioRun !== turn) return false;
    audioOn.value = true;
    return true;
  } catch {
    if (audioRun === turn)
      audioError.value = isMusic
        ? '这首暂时没有播出来，可以再试一次，或换一首。'
        : '雨声暂时没播出来，可以再试一次。';
    return false;
  } finally {
    if (audioRun === turn) audioStarting.value = false;
  }
}

async function togglePreview() {
  if (state.value !== 'ready' || audioStarting.value) return;
  if (audioOn.value) {
    stopSound(true);
    return;
  }
  if (await playSound()) previewTimer = window.setTimeout(() => stopSound(true), 12000);
}

function changeVolume() {
  if (audio.value) audio.value.volume = volume.value / 100;
  rain.setVolume((volume.value / 100) * 0.1);
}

async function start() {
  if (state.value !== 'ready' || audioStarting.value) return;
  stopSound(true);
  if (isMusic && !(await playSound())) return;
  clock = practiceClock(duration.value);
  seconds.value = 0;
  guideOffset.value = 0;
  clock.start(performance.now());
  state.value = 'running';
  readCurrentPrompt();
}

function freezePractice() {
  const now = performance.now();
  clock.pause(now);
  seconds.value = clock.seconds(now);
  stopSound();
  narrator.stopSpeech();
}

function pause() {
  resumeRain = !isMusic && (audioOn.value || audioStarting.value);
  freezePractice();
  state.value = 'paused';
  if (!timeLeft.value) finish('completed');
}

async function resume() {
  if (state.value !== 'paused' || audioStarting.value || !timeLeft.value) return;
  if (isMusic && !(await playSound())) return;
  clock.start(performance.now());
  state.value = 'running';
  if (resumeRain) void playSound();
  readCurrentPrompt();
}

function toggleRain() {
  if (state.value !== 'running' || audioStarting.value) return;
  if (audioOn.value) stopSound();
  else void playSound();
}

function nextStage() {
  if (state.value !== 'running' || stageIndex.value >= method.stages.length - 1) return;
  guideOffset.value = phaseEnds.value[stageIndex.value] - seconds.value;
}

function finish(outcome: ParentPracticeRecord['outcome']) {
  if (!active.value) return;
  freezePractice();
  state.value = 'finished';
  completed.value = {
    id: crypto.randomUUID(),
    practiceId: method.key,
    title: method.subtitle,
    recordedAt: new Date().toISOString(),
    outcome: timeLeft.value ? outcome : 'completed',
    seconds: seconds.value,
    ...(isMusic ? { musicTrack: track.value.title } : {}),
  };
  if (!props.family) emit('save', completed.value, false);
  if (completed.value.outcome === 'completed' && readPrompts.value)
    narrator.play('这次练习结束了。慢慢看看周围。');
}

function finishAndReturn() {
  if (!completed.value || props.returning) return;
  emit(
    'save',
    {
      ...completed.value,
      feedback: feedback.value || undefined,
      takeaway: takeaway.value.trim() || undefined,
    },
    true,
  );
}

function handleVisibility() {
  if (!document.hidden) return;
  if (state.value === 'running') pause();
  else if (audioOn.value || audioStarting.value) stopSound(state.value === 'ready');
}

function handleMusicError() {
  if (state.value === 'running') pause();
  audioError.value = '这首暂时没有播出来，可以再试一次，或换一首。';
}

onMounted(() => {
  document.addEventListener('visibilitychange', handleVisibility);
  tick = window.setInterval(() => {
    if (state.value !== 'running') return;
    seconds.value = clock.seconds(performance.now());
    if (!timeLeft.value) finish('completed');
  }, 200);
});

onBeforeUnmount(() => {
  window.clearInterval(tick);
  document.removeEventListener('visibilitychange', handleVisibility);
  stopSound();
  narrator.stopSpeech();
});
</script>

<template>
  <section class="relaxation-player" :data-method="method.key" aria-labelledby="relaxation-title">
    <header class="relaxation-heading">
      <h1 id="relaxation-title">{{ method.subtitle }}</h1>
      <p v-if="state === 'ready'">{{ method.overview }}</p>
    </header>

    <div v-if="state === 'ready'" class="relaxation-ready">
      <img
        v-if="cover"
        class="relaxation-cover"
        :class="{ 'grounding-cover': isGrounding }"
        :src="cover.src"
        :alt="cover.alt"
        width="1536"
        height="1024"
        loading="lazy"
      />
      <div v-else class="relaxation-symbol" aria-hidden="true">
        <Icon :name="RELAXATION_PRESENTATION[method.key].icon" :size="25" />
      </div>
      <p v-for="line in method.preparation" :key="line" class="relaxation-preparation">{{ line }}</p>

      <fieldset v-if="isMusic" class="relaxation-choice relaxation-track-picker">
        <legend>想听哪一种？</legend>
        <div class="relaxation-tracks">
          <label v-for="item in RELAXATION_TRACKS" :key="item.id" class="relaxation-track">
            <input
              type="radio"
              name="relaxation-track"
              :value="item.id"
              :checked="track.id === item.id"
              @change="selectTrack(item)"
            />
            <span
              ><strong>{{ item.style }}</strong
              ><small>{{ item.description }}</small></span
            >
          </label>
        </div>
        <div class="relaxation-actions track-actions">
          <button type="button" @click="pickTrack">帮我选一首</button>
          <button type="button" :disabled="audioStarting" @click="togglePreview">
            <Icon :name="audioOn ? 'pause' : 'play'" :size="16" />{{ audioOn ? '结束试听' : '试听这首' }}
          </button>
          <label class="relaxation-volume">
            <span>音量</span>
            <input
              v-model.number="volume"
              type="range"
              min="0"
              max="100"
              :style="{ '--volume-fill': volume + '%' }"
              @input="changeVolume"
            />
          </label>
        </div>
      </fieldset>

      <fieldset class="relaxation-choice">
        <legend>留几分钟给自己</legend>
        <div class="relaxation-durations">
          <label v-for="value in method.durations" :key="value">
            <input v-model.number="duration" type="radio" name="relaxation-duration" :value="value" />
            <span>{{ value / 60 }} 分钟</span>
          </label>
        </div>
      </fieldset>

      <div v-if="!isMusic" class="relaxation-actions relaxation-options">
        <label v-if="isBreathing" class="relaxation-pace"
          >呼吸节奏
          <select v-model.number="rhythm">
            <option :value="0">自然呼吸</option>
            <option :value="3">吸 3 秒 · 呼 3 秒</option>
            <option :value="4">吸 4 秒 · 呼 4 秒</option>
            <option :value="5">吸 5 秒 · 呼 5 秒</option>
          </select>
        </label>
        <label v-if="narrator.canSpeak" class="relaxation-checkbox"
          ><input v-model="readPrompts" type="checkbox" />朗读提示</label
        >
      </div>

      <div class="relaxation-actions relaxation-start">
        <button type="button" class="primary" :disabled="audioStarting" @click="start" data-pet-avoid>
          <Icon name="play" :size="17" />{{
            audioStarting && !audioOn ? '准备声音中…' : isMusic ? '开始听音乐' : '开始练习'
          }}
        </button>
      </div>
    </div>

    <div v-if="active" class="relaxation-active">
      <div class="relaxation-countdown">
        <strong role="timer" aria-label="练习剩余时间">{{ timeText(timeLeft) }}</strong>
        <progress aria-label="练习进度" :value="seconds" :max="duration"></progress>
      </div>

      <div class="relaxation-stage">
        <div
          v-if="isBreathing"
          class="relaxation-breath"
          :class="{
            'with-motion': showBreath && rhythm && motion && state === 'running',
            'is-inhaling': breath.inhale,
          }"
          :style="{ '--breath-time': rhythm + 's' }"
          aria-hidden="true"
        >
          <Icon name="support" :size="29" />
        </div>
        <img
          v-else-if="isGrounding && stage.visual === 'see' && cover"
          class="relaxation-observation"
          :src="cover.src"
          :alt="cover.alt"
          width="1536"
          height="1024"
        />
        <div v-else class="relaxation-symbol" aria-hidden="true">
          <Icon :name="RELAXATION_PRESENTATION[method.key].icon" :size="25" />
        </div>

        <div class="relaxation-instruction" aria-live="polite">
          <p v-if="isMusic" class="relaxation-track-name">{{ track.style }} · {{ track.title }}</p>
          <p v-else-if="method.stages.length > 1" class="relaxation-step">
            第 {{ stageIndex + 1 }} / {{ method.stages.length }} 段
          </p>
          <h2 ref="phaseHeading" tabindex="-1">{{ state === 'paused' ? '先歇一会儿' : action.title }}</h2>
          <p>{{ state === 'paused' ? '按舒服的姿势坐着，想继续时再开始。' : action.prompt }}</p>
        </div>
        <p v-if="showBreath && state === 'running'" class="relaxation-breath-cue">{{ breath.text }}</p>
      </div>

      <div class="relaxation-actions relaxation-timer-actions">
        <button
          type="button"
          class="primary"
          :disabled="audioStarting && state === 'paused'"
          @click="state === 'running' ? pause() : resume()"
          data-pet-avoid
        >
          <Icon :name="state === 'running' ? 'pause' : 'play'" :size="17" />{{
            state === 'running' ? '暂停' : '继续练习'
          }}
        </button>
        <button type="button" @click="finish('stopped')" data-pet-avoid>提前结束</button>
        <button
          v-if="!isMusic && state === 'running' && stageIndex < method.stages.length - 1"
          type="button"
          class="ghost"
          @click="nextStage"
        >
          换下一段
        </button>
      </div>

      <div class="relaxation-actions relaxation-options">
        <label v-if="isBreathing" class="relaxation-checkbox"
          ><input v-model="motion" type="checkbox" />显示呼吸动效</label
        >
        <label v-if="!isMusic && narrator.canSpeak" class="relaxation-checkbox"
          ><input v-model="readPrompts" type="checkbox" />朗读提示</label
        >
        <button
          v-if="!isMusic"
          type="button"
          class="ghost"
          :aria-pressed="audioOn"
          :disabled="state !== 'running' || audioStarting"
          @click="toggleRain"
        >
          <Icon :name="audioOn ? 'mute' : 'sound'" :size="17" />{{ audioOn ? '关掉雨声' : '加一点雨声' }}
        </button>
        <label v-if="isMusic || audioOn || readPrompts" class="relaxation-volume">
          <span>音量</span>
          <input
            v-model.number="volume"
            type="range"
            min="0"
            max="100"
            :style="{ '--volume-fill': volume + '%' }"
            @input="changeVolume"
          />
        </label>
      </div>
      <p v-if="method.stop_instructions" class="relaxation-quiet">{{ method.stop_instructions }}</p>
      <p v-if="readPrompts && voiceNotice" class="relaxation-quiet" role="status">
        这台设备暂时没能朗读，可以跟着屏幕提示继续。
      </p>
    </div>

    <form v-if="completed" class="relaxation-end" @submit.prevent="finishAndReturn">
      <div class="relaxation-symbol" aria-hidden="true"><Icon name="check" :size="25" /></div>
      <h2 ref="phaseHeading" tabindex="-1">现在感觉怎样？</h2>
      <p class="relaxation-quiet">
        这次留给自己 {{ timeText(completed.seconds) }}，可以记一下感受再回到练习区。
      </p>
      <div class="relaxation-actions relaxation-feelings" aria-label="选填此刻的感受">
        <button
          v-for="feeling in feelings"
          :key="feeling"
          type="button"
          :aria-pressed="feedback === feeling"
          @click="feedback = feedback === feeling ? '' : feeling"
        >
          {{ feeling }}
        </button>
      </div>
      <label class="relaxation-note" for="relaxation-takeaway">
        留一句感受（选填）
        <textarea id="relaxation-takeaway" v-model="takeaway" maxlength="200" rows="2"></textarea>
      </label>
      <p v-if="saveError" class="relaxation-alert" role="alert">{{ saveError }}</p>
      <div class="relaxation-actions">
        <button type="submit" class="primary" :disabled="returning" data-pet-avoid>
          {{ family ? '保存练习并返回' : '完成并返回' }} <Icon name="arrow" :size="16" />
        </button>
      </div>
    </form>

    <audio v-if="isMusic" ref="audio" :src="track.path" preload="none" loop @error="handleMusicError" />
    <p v-if="audioError && !completed" class="relaxation-alert" role="alert">{{ audioError }}</p>
    <p v-if="isMusic && !completed" class="relaxation-credits">
      <a :href="track.source" target="_blank" rel="noopener noreferrer">{{ track.title }} · Kevin MacLeod</a>
      ·
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer"
        >CC BY 4.0</a
      >
    </p>

    <details v-if="state === 'ready' && method.sources.length" class="relaxation-sources">
      <summary>练习依据</summary>
      <p>{{ method.practice_note }}</p>
      <ul>
        <li v-for="source in method.sources" :key="source.url">
          <a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.label }}</a>
        </li>
      </ul>
    </details>
  </section>
</template>

<style scoped src="./parent-relaxation.css"></style>
