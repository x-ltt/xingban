<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import {
  chooseVoice,
  localVoices,
  readPreferences,
  roleList,
  roles,
  storeVoice,
  useFamilyVoice,
  type VoiceRole,
} from './familyVoice';
import { archive, makeWork, type Work } from './play/works';
import { getPromptLines } from './voiceLines';
import type { FamilyData } from './model';
import Record from './play/Record.vue';
const props = defineProps<{ data: FamilyData | null; locked: boolean; busy: boolean }>();
const emit = defineEmits<{ unlock: []; save: [Work]; remove: [Work] }>();
const prefs = ref(readPreferences());
const voices = ref(localVoices());
const status = ref('');
const active = ref<VoiceRole>('guide');
const samples = { guide: '先选一个主角吧。', child: '我想喝水。', schedule: '周六上午，和爸爸一起去公园。' };
const speech = useFamilyVoice('guide', prefs.value);
const refresh = () => {
  voices.value = localVoices();
};
window.speechSynthesis?.addEventListener?.('voiceschanged', refresh);
onBeforeUnmount(() => window.speechSynthesis?.removeEventListener?.('voiceschanged', refresh));
const promptLines = getPromptLines();
const phrase = ref(promptLines[0]);
const recording = ref(false);
const draft = ref({ voice: '' });
const saved = computed(() =>
  archive(props.data)
    .filter((w) => w.prompt === phrase.value)
    .at(-1),
);
const player = ref<HTMLAudioElement>();
const expanded = ref(false);
function pause() {
  speech.stopSpeech();
  player.value?.pause();
}
watch([phrase, saved], () => {
  pause();
  recording.value = false;
  draft.value = { voice: '' };
});
watch(
  [active, prefs],
  () => {
    pause();
    status.value = '';
  },
  { deep: true },
);
function save() {
  try {
    storeVoice(prefs.value);
    status.value = '已在这台设备保存音色和语速。';
  } catch {
    status.value = '浏览器没有保存设置，可以继续试听。';
  }
}
function apply() {
  pause();
  emit('save', makeWork('家庭声音 · ' + phrase.value, { prompt: phrase.value, voice: draft.value.voice }));
}
</script>
<template>
  <section class="ty-sheet voices">
    <h2>选一个听着舒服的声音</h2>
    <p>按一下才会读。孩子的话、点点的提示和生活安排，可以分别选。</p>
    <div class="ty-actions">
      <button v-for="id in roleList" :key="id" :aria-pressed="active === id" @click="active = id">
        {{ roles[id] }}
      </button>
    </div>
    <div class="ty-form-grid">
      <label
        >本机中文音色
        <select v-model="prefs[active].name" @focus="refresh">
          <option value="">自动选择{{ voices.length ? ' · ' + chooseVoice(voices, active, '') : '' }}</option>
          <option v-for="v in voices" :key="v.voiceURI" :value="v.name">{{ v.name }}</option>
        </select>
      </label>
      <label
        >语速 · {{ Math.round(prefs[active].rate * 100) }}%
        <input type="range" v-model.number="prefs[active].rate" min="0.65" max="1.25" step=".01" />
      </label>
    </div>
    <small v-if="!voices.length">还没有可用的本机中文声音。可以只看图文，或录下熟悉的声音。</small>
    <small v-else-if="prefs[active].name && !voices.some((v) => v.name === prefs[active].name)"
      >原来的音色暂不可用，会改用本机其他中文声音。</small
    >
    <div class="ty-actions">
      <button
        :disabled="!voices.length || recording"
        @click="speech.speaking.value ? pause() : speech.play(samples[active], active)"
      >
        {{ speech.speaking.value ? '停止试听' : '试听这句话' }}
      </button>
      <button class="primary" @click="save">保存声音设置</button>
    </div>
    <p class="ty-muted" role="status">{{ speech.notice.value || status || samples[active] }}</p>
    <details
      @toggle="
        expanded = ($event.target as HTMLDetailsElement).open;
        recording = false;
        pause();
      "
    >
      <summary>用家里熟悉的声音</summary>
      <p>
        给常用句录一段原声。大人解锁后再进入儿童端，点到这句话才会播放。录音加密保存在本机，随家庭备份一起导出。
      </p>
      <button v-if="locked" @click="emit('unlock')">解锁后管理录音</button>
      <div v-else-if="expanded" class="recording">
        <label
          >想录哪句话？<select v-model="phrase" :disabled="recording || busy">
            <option v-for="line in promptLines" :key="line">{{ line }}</option>
          </select></label
        >
        <div v-if="saved" class="ty-actions">
          <audio
            ref="player"
            preload="none"
            controls
            :src="saved.voice"
            aria-label="已保存的声音"
            @play="speech.stopSpeech"
          />
          <button
            @click="
              pause();
              emit('remove', saved);
            "
          >
            删除已保存的声音
          </button>
        </div>
        <p>请照着原句说，先听一遍再保存。切换句子会清空没保存的录音。</p>
        <Record
          :key="phrase + (saved?.id || '')"
          :clip="draft"
          @recording="
            recording = $event;
            pause();
          "
        />
        <button v-if="draft.voice && !recording" :disabled="busy" @click="apply">
          {{ saved ? '确认替换原录音' : '确认并加密保存声音' }}
        </button>
      </div>
    </details>
  </section>
</template>
<style scoped>
.voices [aria-pressed='true'] {
  background: var(--primary);
  color: white;
}
.voices summary {
  cursor: pointer;
  font-weight: 650;
  padding-block: 12px;
}
.recording {
  display: grid;
  gap: 12px;
  min-width: 0;
}
.voices :deep(audio),
.voices select {
  max-width: 100%;
  min-width: 0;
}
.recording :deep(.play-actions) {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}
.voices input[type='range'] {
  padding-inline: 0;
  accent-color: var(--primary);
}
</style>
