<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useDemo } from '../stores/demo';
import { homeStatusWords, isProfileWord, type RecentStatus, type StatusWord } from '../lib/recentStatus';
import Icon from '../ui/Icon.vue';

const props = defineProps<{ status: RecentStatus; archived?: boolean; home?: boolean }>();
const store = useDemo();
const paused = ref(false);
const systemReduced = ref(false);
let motion: MediaQueryList | undefined;
function syncMotion() {
  systemReduced.value = !!motion?.matches;
}
onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  syncMotion();
  motion.addEventListener('change', syncMotion);
});
onBeforeUnmount(() => motion?.removeEventListener('change', syncMotion));

const words = computed(() => (props.home ? homeStatusWords(props.status, store.child) : props.status.words));
const canMove = computed(() => words.value.length > 1 && !store.prefs.reduceMotion && !systemReduced.value);
const moving = computed(() => canMove.value && !paused.value);
const focus = computed(() =>
  props.home
    ? words.value[0]
    : words.value.find((word) => word.kind === 'change') ||
      words.value.find((word) => word.kind === 'feeling' && word.observationIds.length) ||
      words.value.find((word) => !isProfileWord(word)) ||
      words.value.find((word) => word.source === '家庭关注') ||
      words.value[0],
);

function wordLabel(word: StatusWord) {
  if (props.home) return word.text;
  if (word.source === '家庭关注') return word.text.split(/经常|有时|总是/)[0].trim() || word.text;
  if (word.source === '档案优势') return word.text.replace(/^喜欢|^能(?=自己)/, '');
  return word.text;
}

const rows = computed(() => {
  const lead = focus.value;
  if (!lead) return [];
  const others = words.value.filter((word) => word.id !== lead.id);
  const shortest = [...others].sort((a, b) => wordLabel(a).length - wordLabel(b).length).slice(0, 2);
  const remaining = others.filter((word) => !shortest.includes(word));
  const center = [shortest[0], lead, shortest[1]].filter((word): word is StatusWord => !!word);
  const upperCount = props.home ? Math.floor(remaining.length / 2) : 2;
  return [
    { lane: 'upper', words: remaining.slice(0, upperCount) },
    { lane: 'center', words: center },
    { lane: 'lower', words: remaining.slice(upperCount) },
  ].filter((row) => row.words.length);
});
const includesProfile = computed(() => words.value.some(isProfileWord));
const includesRecent = computed(
  () =>
    props.status.origin === 'observations' &&
    (!props.home || words.value.some((word) => !isProfileWord(word))),
);
const sourceId = computed(() => focus.value?.observationIds[0]);
const summary = computed(() => {
  if (!focus.value) return '';
  if (props.home && isProfileWord(focus.value)) return '';
  return props.status.origin === 'profile' ? focus.value.detail.split('；')[0] : focus.value.detail;
});
</script>

<template>
  <section class="recent-status" :class="{ 'recent-status-home': home }" aria-label="孩子近况热词">
    <div class="status-header">
      <div>
        <h2><Icon name="star" :size="20" /> 孩子近况热词</h2>
        <p v-if="includesRecent" class="status-period">
          {{ archived ? '报告记录' : '近 7 天记录' }} · {{ status.start.slice(5) }} 至 {{ status.end.slice(5)
          }}<template v-if="includesProfile"> · 含档案线索</template>
        </p>
        <p v-else-if="words.length" class="status-period">
          {{
            home && words.some((word) => word.source === '档案优势' || word.source === '档案兴趣')
              ? '档案里的优势和兴趣'
              : '来自孩子档案里的优势、兴趣和家庭关注'
          }}
        </p>
      </div>
      <button
        v-if="canMove"
        class="status-toggle no-print"
        type="button"
        :aria-pressed="paused"
        data-pet-avoid
        @click="paused = !paused"
      >
        <Icon :name="paused ? 'play' : 'pause'" :size="15" /> {{ paused ? '继续飘动' : '暂停' }}
      </button>
    </div>

    <div v-if="rows.length" :class="['status-cloud', { 'cloud-moving': moving }]" aria-label="近况词云">
      <ul v-for="row in rows" :key="row.lane" :class="['cloud-row', 'cloud-' + row.lane]">
        <li
          v-for="word in row.words"
          :key="word.id"
          :class="[
            'cloud-word',
            'word-' + word.kind,
            { 'word-featured': word.id === focus?.id, 'word-interest': word.source === '档案兴趣' },
          ]"
          :title="word.source + ' · ' + word.detail"
        >
          <strong>{{ wordLabel(word) }}</strong>
          <span class="word-source"
            >{{ word.source }}<template v-if="word.detail !== word.text"> · {{ word.detail }}</template></span
          >
        </li>
      </ul>
    </div>
    <p v-else class="status-empty">记下一次生活观察，近况热词就会出现在这里。</p>

    <div v-if="summary" class="status-note">
      <p>
        <strong v-if="focus">{{ focus.source }}</strong
        >{{ summary }}
      </p>
      <RouterLink
        v-if="sourceId && !archived"
        :to="{ name: 'record-detail', params: { id: sourceId } }"
        class="no-print status-source"
        data-pet-avoid
        >看这条生活记录 <Icon name="arrow" :size="15"
      /></RouterLink>
    </div>
  </section>
</template>

<style scoped>
.recent-status {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: clamp(13px, 2vw, 19px);
  border: 1px solid #eadbc2;
  border-radius: var(--r-md);
  background: #fffaf0;
}
.status-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.status-header h2 {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: var(--fs-h2);
  line-height: 1.32;
}
.status-header h2 svg {
  flex: none;
  color: #865d38;
}
.status-period,
.status-empty {
  margin: 4px 0 0;
  color: #6d563f;
  font-size: var(--fs-sm);
}
.status-toggle {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  min-height: 44px;
  flex: none;
  padding: 4px 6px;
  border-color: transparent;
  background: transparent;
  color: #704d30;
  font-size: var(--fs-sm);
}
.status-toggle:hover {
  background: #f6ebd8;
}
.status-toggle svg {
  flex: none;
}
.status-cloud {
  container-type: inline-size;
  display: grid;
  align-content: center;
  flex: 1;
  gap: clamp(11px, 1vw, 14px);
  min-height: 124px;
  padding: 14px 7px 16px;
}
.cloud-row {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  column-gap: clamp(11px, 4cqi, 26px);
  row-gap: 11px;
  list-style: none;
  padding: 0;
  margin: 0;
}
.cloud-upper {
  padding-inline-end: 7%;
}
.cloud-lower {
  padding-inline-start: 9%;
}
.cloud-word {
  --float-x: 4px;
  --float-y: -5px;
  --float-time: 7.8s;
  --float-delay: -1.6s;
  position: relative;
  max-width: 100%;
  line-height: 1.28;
  font-size: clamp(0.86rem, 3.5cqi, 1.15rem);
  color: #75563d;
  text-align: center;
  overflow-wrap: anywhere;
}
.cloud-word strong {
  font-weight: 600;
}
.cloud-word:nth-child(2n) {
  --float-x: -4px;
  --float-y: 5px;
  --float-time: 8.5s;
  --float-delay: -4s;
}
.cloud-lower .cloud-word:nth-child(odd) {
  --float-x: -3px;
  --float-y: -4px;
  --float-time: 9.4s;
  --float-delay: -5.3s;
}
.cloud-center .cloud-word:not(.word-featured) {
  font-size: clamp(0.87rem, 3.2cqi, 1.15rem);
}
.word-interest {
  color: #835752;
}
.word-change {
  color: #4b6340;
}
.word-support {
  color: #875137;
}
.word-feeling {
  color: #875468;
}
.word-featured {
  --float-x: 2px;
  --float-y: -4px;
  --float-time: 9s;
  font-size: clamp(1.42rem, 6.6cqi, 2.36rem);
  color: #864c2a;
}
.word-featured.word-change {
  color: #456039;
}
.word-featured.word-feeling {
  color: #814e61;
}
.word-featured strong {
  font-weight: 780;
}
.cloud-moving .cloud-word {
  animation: cloud-float var(--float-time) ease-in-out var(--float-delay) infinite alternate;
}
.status-cloud:hover .cloud-word {
  animation-play-state: paused;
}
@keyframes cloud-float {
  from {
    transform: translate(0, 1px);
  }
  to {
    transform: translate(var(--float-x), var(--float-y));
  }
}
.word-source {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.status-note {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0 9px;
  border-top: 1px solid #ecdfca;
  padding-top: 8px;
}
.status-note p {
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
  color: #654f3b;
  font-size: var(--fs-sm);
  line-height: 1.55;
}
.status-note strong {
  margin-inline-end: 6px;
  font-weight: 700;
}
.status-source {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  gap: 4px;
  font-size: var(--fs-sm);
}
.status-source svg {
  flex: none;
}
.recent-status-home {
  padding: 14px 16px;
}
.recent-status-home .status-header h2 {
  font-size: var(--fs-h3);
}
.recent-status-home .status-header h2 svg {
  width: 17px;
  height: 17px;
}
.recent-status-home .status-period {
  margin-top: 2px;
}
.recent-status-home .status-cloud {
  min-height: 138px;
  gap: 12px;
  padding: 10px 6px 12px;
}
.recent-status-home .cloud-row {
  column-gap: clamp(12px, 4.5cqi, 28px);
}
.recent-status-home .cloud-word:not(.word-featured) {
  font-size: clamp(0.88rem, 3.5cqi, 1.07rem);
}
.recent-status-home .word-featured {
  font-size: clamp(1.25rem, 5.3cqi, 1.85rem);
}
@container (max-width: 350px) {
  .cloud-upper,
  .cloud-lower {
    padding-inline: 0;
  }
}
@media print {
  .recent-status {
    background: transparent;
    break-inside: avoid;
  }
  .status-cloud {
    min-height: auto;
    gap: 4px;
    padding-block: 6px;
  }
  .cloud-moving .cloud-word {
    animation: none;
  }
  .cloud-row {
    justify-content: flex-start;
    padding: 0;
  }
  .cloud-word,
  .word-featured {
    text-align: left;
    font-size: 11px;
  }
  .word-source {
    position: static;
    width: auto;
    height: auto;
    margin-left: 4px;
    overflow: visible;
    clip-path: none;
    white-space: normal;
    font-size: 9px;
  }
}
</style>
