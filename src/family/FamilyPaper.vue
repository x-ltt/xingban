<script setup lang="ts">
import { computed, ref } from 'vue';
import Icon from '../ui/Icon.vue';
import {
  handoffFields,
  handoffLabels,
  projectAdult,
  projectChild,
  projectHandoff,
  type HandoffField,
} from './cards';
import { images, type Card, type Report } from './model';
import { downloadJson } from './download';

const props = defineProps<{
  handoffFirst?: boolean;
  card?: Card;
  report?: Report;
  method?: { title: string; cue: string; date: string };
}>();
const layout = ref<'both' | 'child' | 'adult' | 'handoff'>(props.handoffFirst ? 'handoff' : 'both');
const selections = ref<HandoffField[]>([]);
const child = computed(() => (props.card ? projectChild(props.card) : null));
const adult = computed(() => (props.card ? projectAdult(props.card) : null));
const handoff = computed(() => (props.card ? projectHandoff(props.card, selections.value) : null));
const shareAllowed = computed(() =>
  Boolean(
    handoff.value &&
      (handoff.value.message.length ||
        handoff.value.choices.length ||
        handoff.value.response ||
        handoff.value.image !== 'none'),
  ),
);

function exportHandoff() {
  if (!shareAllowed.value || !handoff.value) return;
  downloadJson(`童屿同行-交接卡-${handoff.value.day}.json`, handoff.value);
}

function print() {
  window.print();
}
</script>

<template>
  <div class="ty-flow ty-print-area">
    <header class="ty-pagehead no-print">
      <h1>{{ report ? '家庭摘要打印' : method ? '打印家里的办法' : '纸卡与交接' }}</h1>
      <p class="ty-muted">
        安排有变时请替换旧纸卡。纸张和已转发的副本无法远程收回。交给别人之前，请先核对文字、图示和身份信息。
      </p>
    </header>
    <section v-if="card" class="ty-sheet no-print">
      <label
        >选择用途
        <select v-model="layout">
          <option value="both">儿童面与成人面</option>
          <option value="child">只印儿童面</option>
          <option value="adult">只印成人面</option>
          <option value="handoff">给家人或老师的交接</option>
        </select>
      </label>
      <fieldset v-if="layout === 'handoff'" class="ty-fieldset">
        <legend>确认对方能看到的内容</legend>
        <label v-for="field in handoffFields" :key="field" class="ty-check">
          <input v-model="selections" type="checkbox" :value="field" /> {{ handoffLabels[field] }}
        </label>
      </fieldset>
      <div class="ty-actions">
        <button
          type="button"
          class="primary"
          :disabled="layout === 'handoff' && !shareAllowed"
          @click="print"
        >
          <Icon name="print" /> 打印或存成 PDF
        </button>
        <button v-if="layout === 'handoff'" type="button" :disabled="!shareAllowed" @click="exportHandoff">
          下载接收者内容
        </button>
      </div>
    </section>
    <div v-else-if="report || method" class="ty-actions no-print">
      <button type="button" class="primary" @click="print">打印或存成 PDF</button>
    </div>
    <div v-if="child && adult && layout !== 'handoff'" class="ty-paper-grid" aria-label="纸卡预览">
      <article v-if="layout !== 'adult'" class="ty-paper">
        <header>
          童屿同行 · 给孩子看 <time>{{ child.day }} · v{{ card?.version }}</time>
        </header>
        <h2>{{ child.title }}</h2>
        <img
          v-if="child.image !== 'none' && child.showPictures"
          class="ty-paper-image"
          :src="images[child.image].url"
          :alt="images[child.image].label"
        />
        <p v-for="line in child.lines" :key="line">{{ line }}</p>
        <ol v-if="child.steps.length">
          <li v-for="(step, index) in child.steps" :key="index">{{ step.text }}</li>
        </ol>
        <ul v-if="child.choices.length">
          <li v-for="(choice, index) in child.choices" :key="index">{{ choice.text }}</li>
        </ul>
        <p class="ty-paper-phrases">
          可以帮我吗？　我想停一下。　换一个。<br />安静一点。　我不想。　继续。<br />不是这个。　都不是。
        </p>
        <div class="ty-paper-write">下一步 <span></span></div>
      </article>
      <article v-if="layout !== 'child'" class="ty-paper">
        <header>
          童屿同行 · 给大人看 <time>{{ adult.day }} · v{{ card?.version }}</time>
        </header>
        <h2>怎样回应</h2>
        <p>{{ adult.response }}</p>
        <p v-for="line in adult.lines" :key="line">{{ line }}</p>
        <p v-if="adult.reason">{{ adult.reason }}</p>
        <p>如果孩子想暂停，先回应，再等他准备好。</p>
        <div class="ty-paper-write">接着怎么做 <span></span></div>
      </article>
    </div>
    <article v-if="layout === 'handoff' && handoff" class="ty-paper" aria-label="接收者视角">
      <header>
        童屿同行 · 交接卡 <time>{{ handoff.day }} · v{{ card?.version }}</time>
      </header>
      <p v-if="!shareAllowed" class="ty-muted">还没有选择要交接的内容。</p>
      <img
        v-if="handoff.image !== 'none'"
        class="ty-paper-image"
        :src="images[handoff.image].url"
        :alt="images[handoff.image].label"
      />
      <p v-for="line in handoff.message" :key="line">{{ line }}</p>
      <ul v-if="handoff.choices.length">
        <li v-for="(choice, index) in handoff.choices" :key="index">{{ choice }}</li>
      </ul>
      <p v-if="handoff.response">{{ handoff.response }}</p>
      <div v-if="shareAllowed" class="ty-paper-write">接手人备注 <span></span></div>
    </article>
    <article v-if="report" class="ty-paper ty-paper-summary" aria-label="家庭摘要">
      <header>
        童屿同行 · 本机家庭资料 <time>{{ report.day }}</time>
      </header>
      <h2>{{ report.title }}</h2>
      <ul>
        <li v-for="(line, index) in report.summary" :key="index">{{ line }}</li>
      </ul>
    </article>
    <article v-if="method" class="ty-paper">
      <header>
        童屿同行 · 家里的办法 <time>{{ method.date }}</time>
      </header>
      <h2>{{ method.title }}</h2>
      <p v-if="method.cue !== method.title">{{ method.cue }}</p>
      <p>用之前核对今天的安排，给孩子留出选择和停下的机会。</p>
      <div class="ty-paper-write">今天要记住的事 <span></span></div>
    </article>
  </div>
</template>
