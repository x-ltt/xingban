<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useDemo } from '../../stores/demo';
import Icon from '../../ui/Icon.vue';

const route = useRoute();
const store = useDemo();
const feelings = ['疲惫', '平静', '需要支持', '开心', '有些忙', '想休息'];
const sampleScores = [6, 5, 7, 5, 4, 6, 4];

function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
}

const now = new Date();
const today = dateKey(now);
const recordDate = ref(today);
const burden = ref(5);
const selectedFeelings = ref<string[]>([]);
const note = ref('');
const message = ref('');
const error = ref(false);
const dateInput = ref<HTMLInputElement | null>(null);
const saved = computed(() => store.caregiver.checkins[recordDate.value]);
const trend = computed(() =>
  Array.from({ length: 7 }, (_, index) => {
    const date = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + index));
    return { date, checkin: store.caregiver.checkins[date] };
  }),
);
const useExample = computed(() => !trend.value.some((day) => day.checkin));
const chart = computed(() =>
  trend.value.map((day, index) => ({
    ...day,
    score: useExample.value ? sampleScores[index] : day.checkin?.burden,
  })),
);
const latest = computed(() => [...trend.value].reverse().find((day) => day.checkin));

watch(
  () => route.query.date,
  (date) => {
    recordDate.value =
      typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today ? date : today;
  },
  { immediate: true },
);

watch(
  recordDate,
  () => {
    burden.value = saved.value?.burden ?? 5;
    selectedFeelings.value = [...(saved.value?.feelings ?? [])];
    note.value = saved.value?.note ?? '';
    message.value = '';
  },
  { immediate: true },
);

async function openRecord(date: string) {
  recordDate.value = date;
  await nextTick();
  dateInput.value?.focus();
}

function toggleFeeling(feeling: string) {
  if (selectedFeelings.value.includes(feeling)) {
    selectedFeelings.value = selectedFeelings.value.filter((item) => item !== feeling);
  } else if (selectedFeelings.value.length < 3) {
    selectedFeelings.value = [...selectedFeelings.value, feeling];
  }
}

function saveCheckin() {
  if (!recordDate.value || recordDate.value > today) return;
  const date = recordDate.value;
  const ok = store.saveCaregiver({
    checkins: {
      ...store.caregiver.checkins,
      [date]: {
        date,
        burden: burden.value,
        feelings: [...selectedFeelings.value],
        note: note.value.trim(),
      },
    },
  });
  error.value = !ok;
  message.value = ok ? '已保存这一天的记录。' : '这次没有存上，你写的内容还在，可以再试一次。';
}
</script>

<template>
  <div id="caregiving-rhythm" class="caregiving-rhythm">
    <section class="rhythm-current" aria-labelledby="care-current-title">
      <h2 id="care-current-title"><Icon name="edit" :size="19" /> 此刻，我的主观负担</h2>

      <form class="care-record-form" @submit.prevent="saveCheckin">
        <div class="care-date-burden">
          <div class="field">
            <label for="care-date">记录日期</label>
            <input id="care-date" ref="dateInput" v-model="recordDate" type="date" :max="today" required />
          </div>
          <div class="field">
            <label for="care-burden" class="burden-label"
              >主观负担 <strong>{{ burden }} / 10</strong></label
            >
            <input
              id="care-burden"
              v-model.number="burden"
              type="range"
              min="0"
              max="10"
              step="1"
              aria-describedby="care-burden-ends"
              :style="{ '--burden-fill': burden * 10 + '%' }"
            />
            <div id="care-burden-ends" class="burden-ends">
              <span>0 · 此刻轻松</span><span>10 · 此刻很费力</span>
            </div>
          </div>
        </div>
        <fieldset class="care-feelings">
          <legend>此刻的感受（选填，最多 3 个）</legend>
          <div class="chip-row">
            <button
              v-for="feeling in feelings"
              :key="feeling"
              type="button"
              class="chip"
              :aria-pressed="selectedFeelings.includes(feeling)"
              :disabled="selectedFeelings.length >= 3 && !selectedFeelings.includes(feeling)"
              @click="toggleFeeling(feeling)"
            >
              {{ feeling }}
            </button>
          </div>
        </fieldset>
        <div class="field">
          <label for="care-note">给自己留句话（选填）</label>
          <textarea
            id="care-note"
            v-model="note"
            maxlength="200"
            placeholder="今天哪件事特别耗力？"
          ></textarea>
        </div>
        <div class="care-record-actions">
          <button type="submit" class="primary" data-pet-avoid>
            {{ saved ? '更新当天记录' : '保存当天记录' }}
          </button>
          <p v-if="message" :class="error ? 'care-message-error' : 'care-message'" role="status">
            {{ message }}
          </p>
        </div>
      </form>
    </section>

    <section class="rhythm-week" aria-labelledby="care-week-title">
      <header>
        <div class="rhythm-week-head">
          <h2 id="care-week-title"><Icon name="chart" :size="19" /> 最近七天，自己的节奏</h2>
          <span v-if="useExample" class="rhythm-example">示例数据</span>
        </div>
        <p class="rhythm-description">每天一格，分数越高代表那天照护越费力。</p>
      </header>
      <div class="rhythm-plot">
        <div class="rhythm-scale" aria-hidden="true"><span>10</span><span>5</span><span>0</span></div>
        <ol class="rhythm-bars" aria-label="最近七天的主观负担">
          <li v-for="day in chart" :key="day.date" :class="{ 'rhythm-today': day.date === today }">
            <span v-if="day.score === undefined" class="rhythm-muted"
              ><span class="visually-hidden">当天无记录</span>—</span
            >
            <div class="rhythm-track">
              <div
                v-if="day.score !== undefined"
                class="rhythm-bar"
                :style="{ height: day.score * 10 + '%' }"
              >
                <strong class="rhythm-score">{{ day.score }}</strong>
              </div>
            </div>
            <time :datetime="day.date" :aria-current="day.date === today ? 'date' : undefined">{{
              day.date.slice(5).replace('-', '/')
            }}</time>
          </li>
        </ol>
      </div>
      <footer class="rhythm-foot">
        <p v-if="useExample" class="rhythm-muted">保存后，这里会显示你的记录。</p>
        <div v-else-if="latest?.checkin" class="rhythm-latest">
          <div>
            <p>
              最近记录 · <time :datetime="latest.date">{{ latest.date.slice(5).replace('-', '/') }}</time> ·
              <strong>{{ latest.checkin.burden }} / 10</strong>
            </p>
            <p v-if="latest.checkin.feelings.length" class="rhythm-muted">
              {{ latest.checkin.feelings.join(' · ') }}
            </p>
          </div>
          <button
            v-if="recordDate !== latest.date"
            type="button"
            class="small"
            @click="openRecord(latest.date)"
          >
            打开当天记录
          </button>
        </div>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.caregiving-rhythm {
  --rhythm-rule: var(--care-rule);
  --rhythm-muted-ink: var(--care-ink-muted);
  display: grid;
  grid-template-columns: var(--care-columns);
  column-gap: var(--care-column-gap);
  align-items: stretch;
  border-radius: var(--r-md);
  outline: 1px solid var(--care-border);
  outline-offset: -1px;
  background: linear-gradient(105deg, #fffaf0, var(--care-paper) 72%);
  overflow: hidden;
}
.rhythm-current,
.rhythm-week {
  min-width: 0;
  padding: var(--care-panel-inset);
}
.rhythm-current {
  display: flex;
  flex-direction: column;
}
.rhythm-week {
  position: relative;
  display: grid;
  grid-template-rows: auto 1fr auto;
  gap: 14px;
}
.rhythm-week::before {
  content: '';
  position: absolute;
  inset-block: var(--care-panel-inset);
  inset-inline-start: calc(var(--care-column-gap) / -2);
  border-inline-start: 1px solid var(--rhythm-rule);
  pointer-events: none;
}
.rhythm-current h2,
.rhythm-week h2 {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: var(--fs-h3);
  line-height: 1.38;
}
.rhythm-current h2 svg,
.rhythm-week h2 svg {
  flex: none;
  color: var(--care-accent-ink);
}
.rhythm-week-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 9px;
}
.rhythm-example {
  display: inline-block;
  width: fit-content;
  padding: 2px 6px;
  border-radius: 6px;
  color: var(--care-accent-ink);
  background: var(--care-accent-wash);
  font-size: var(--fs-xs);
}
.rhythm-muted {
  color: var(--rhythm-muted-ink);
  font-size: var(--fs-sm);
}
.rhythm-description {
  margin: 4px 0 0;
  color: var(--rhythm-muted-ink);
  font-size: var(--fs-sm);
}
.rhythm-plot {
  --rhythm-plot-height: clamp(132px, 16vw, 205px);
  --rhythm-score-height: 24px;
  display: grid;
  grid-template-columns: 1.5rem minmax(0, 1fr);
  align-self: center;
}
.rhythm-scale {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-sizing: content-box;
  height: calc(var(--rhythm-plot-height) + 1em);
  margin-top: calc(var(--rhythm-score-height) - 0.5em);
  color: var(--rhythm-muted-ink);
  font-size: var(--fs-xs);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
.rhythm-bars {
  position: relative;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}
.rhythm-bars::before {
  content: '';
  position: absolute;
  inset: var(--rhythm-score-height) 0 auto;
  height: var(--rhythm-plot-height);
  border-block: 1px solid var(--rhythm-rule);
  background: linear-gradient(var(--rhythm-rule), var(--rhythm-rule)) center / 100% 1px no-repeat;
  pointer-events: none;
}
.rhythm-bars li {
  position: relative;
  display: grid;
  grid-template-rows: var(--rhythm-score-height) var(--rhythm-plot-height) auto;
  justify-items: center;
  align-items: end;
  color: var(--care-accent-ink);
  font-size: var(--fs-sm);
  font-variant-numeric: tabular-nums;
}
.rhythm-bars li > .rhythm-muted {
  grid-row: 1;
  align-self: start;
}
.rhythm-bars time {
  grid-row: 3;
  font-size: var(--fs-xs);
  margin-top: 6px;
  color: var(--rhythm-muted-ink);
  white-space: nowrap;
}
.rhythm-track {
  grid-row: 2;
  display: flex;
  align-items: flex-end;
  height: 100%;
  width: min(61%, 33px);
}
.rhythm-bar {
  position: relative;
  width: 100%;
  min-height: 2px;
  border-radius: 6px 6px 2px 2px;
  background: #f2dca4;
}
.rhythm-score {
  position: absolute;
  bottom: calc(100% + 5px);
  left: 50%;
  transform: translateX(-50%);
  line-height: 1;
}
.rhythm-today .rhythm-bar {
  background: #edcf92;
}
.rhythm-today time {
  color: var(--care-accent-ink);
  font-weight: 750;
}
.rhythm-foot,
.care-record-actions {
  min-height: 55px;
  padding-top: 10px;
  border-top: 1px solid var(--rhythm-rule);
}
.rhythm-foot {
  display: grid;
  align-items: center;
}
.rhythm-foot p {
  margin: 0;
}
.rhythm-latest {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 3px 9px;
  color: var(--rhythm-muted-ink);
  font-size: var(--fs-sm);
}
.rhythm-latest button {
  min-height: 44px;
}
.care-record-form {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 13px;
  margin-top: 15px;
}
.care-date-burden {
  display: grid;
  grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
  gap: 13px;
  align-items: start;
}
.care-record-form .field {
  min-width: 0;
  margin: 0;
}
.care-record-form input:not([type='range']),
.care-record-form textarea {
  background: #fffdfb;
  min-width: 0;
}
.care-record-form textarea {
  min-height: 78px;
}
.burden-label,
.burden-ends {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 4px 8px;
}
.burden-label strong {
  color: var(--care-accent-ink);
  font-variant-numeric: tabular-nums;
}
.burden-ends {
  font-size: var(--fs-xs);
  color: var(--rhythm-muted-ink);
}
.care-record-form input[type='range'] {
  width: 100%;
  padding: 0;
  accent-color: #ac925e;
}
@media (forced-colors: none) {
  #care-burden {
    appearance: none;
    display: block;
    height: 32px;
    margin: 0;
    border: 0;
    background: transparent;
  }
  #care-burden::-webkit-slider-runnable-track {
    height: 6px;
    border-radius: 3px;
    background: linear-gradient(to right, #d8be8d var(--burden-fill), #f3ece0 var(--burden-fill));
  }
  #care-burden::-webkit-slider-thumb {
    appearance: none;
    width: 16px;
    height: 16px;
    margin-top: -5px;
    border: 1px solid #a78c56;
    border-radius: 50%;
    background: #e6cc96;
  }
  #care-burden::-moz-range-track {
    height: 6px;
    border-radius: 3px;
    background: #f3ece0;
  }
  #care-burden::-moz-range-progress {
    height: 6px;
    border-radius: 3px;
    background: #d8be8d;
  }
  #care-burden::-moz-range-thumb {
    width: 14px;
    height: 14px;
    border: 1px solid #a78c56;
    border-radius: 50%;
    background: #e6cc96;
  }
}
.care-feelings {
  min-inline-size: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
.care-feelings legend {
  margin-bottom: 5px;
  font-size: var(--fs-sm);
}
.care-feelings .chip {
  min-height: 44px;
}
.care-feelings .chip[aria-pressed='true'] {
  background: var(--care-accent-wash);
  border-color: var(--care-accent-line);
}
.care-record-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 9px;
  margin-top: auto;
}
.care-record-actions .primary {
  background: var(--care-accent-wash);
  border-color: var(--care-accent-line);
  color: var(--care-accent-ink);
}
.care-record-actions .primary:hover {
  background: #f6e8c2;
}
.care-record-actions p {
  margin: 0;
  font-size: var(--fs-sm);
}
.care-message-error {
  color: #8e392b;
}
.care-message {
  color: #5e5238;
}
@media (max-width: 805px) {
  .caregiving-rhythm {
    grid-template-columns: minmax(0, 1fr);
  }
  .rhythm-week {
    border-top: 1px solid var(--rhythm-rule);
  }
  .rhythm-week::before {
    display: none;
  }
}
@media (max-width: 470px) {
  .care-date-burden {
    grid-template-columns: minmax(0, 1fr);
  }
  .rhythm-plot {
    grid-template-columns: 1.25rem minmax(0, 1fr);
  }
}
@media (max-width: 360px) {
  .rhythm-bars time {
    font-size: 12px;
  }
}
</style>
