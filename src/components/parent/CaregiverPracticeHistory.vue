<script setup lang="ts">
import { computed, ref } from 'vue';
import type { ParentPracticeRecord } from '../../data/caregiver';

const props = defineProps<{ history: ParentPracticeRecord[] }>();
const limit = ref(5);
const formatter = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' });

function exampleDate(daysAgo: number) {
  const day = new Date();
  day.setDate(day.getDate() - daysAgo);
  day.setHours(19, 30, 0, 0);
  return day.toISOString();
}

const examples: ParentPracticeRecord[] = [
  {
    id: 'example-breath',
    practiceId: 'breathing',
    title: '温和呼吸',
    recordedAt: exampleDate(1),
    outcome: 'completed',
    seconds: 60,
    feedback: '此刻轻松一点',
  },
  {
    id: 'example-music',
    practiceId: 'music',
    title: '音乐放松',
    recordedAt: exampleDate(3),
    outcome: 'completed',
    seconds: 180,
    feedback: '差不多',
  },
];
const recent = computed(() =>
  [...(props.history.length ? props.history : examples)]
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
    .slice(0, limit.value),
);

function formattedDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : formatter.format(date);
}

function durationText(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
</script>

<template>
  <section class="practice-history" aria-label="我的练习记录">
    <p v-if="!history.length" class="practice-example">示例记录</p>
    <ul>
      <li v-for="entry in recent" :key="entry.id">
        <div>
          <strong>{{ entry.title }}</strong>
          <p v-if="entry.musicTrack">{{ entry.musicTrack }}</p>
          <p>{{ entry.feedback || (entry.outcome === 'stopped' ? '提前结束' : '已结束') }}</p>
          <p v-if="entry.takeaway">{{ entry.takeaway }}</p>
        </div>
        <div>
          <time :datetime="entry.recordedAt">{{ formattedDate(entry.recordedAt) }}</time>
          <span>{{ durationText(entry.seconds) }}</span>
        </div>
      </li>
    </ul>
    <button v-if="history.length > limit" type="button" class="small" @click="limit += 10">
      再看一些记录
    </button>
  </section>
</template>

<style scoped>
.practice-history {
  min-width: 0;
  padding: 16px clamp(13px, 2.5vw, 23px);
  border: 1px solid #eadbc1;
  border-radius: var(--r-md);
  background: #fdf3e2;
}
.practice-example {
  width: fit-content;
  margin: 0 0 7px;
  padding: 3px 7px;
  border-radius: 6px;
  background: #f4e4c3;
  color: #6a5032;
  font-size: var(--fs-sm);
}
.practice-history ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.practice-history li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, auto);
  gap: 10px;
  padding: 11px 0;
  overflow-wrap: anywhere;
}
.practice-history li + li {
  border-top: 1px solid #ecdec5;
}
.practice-history li > div:last-child {
  display: grid;
  align-content: start;
  justify-items: end;
  text-align: end;
}
.practice-history p:not(.practice-example),
.practice-history time,
.practice-history li span {
  margin: 2px 0 0;
  color: #6b5949;
  font-size: var(--fs-sm);
}
.practice-history button {
  margin-top: 8px;
}
</style>
