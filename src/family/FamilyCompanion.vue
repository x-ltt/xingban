<script setup lang="ts">
import { computed, ref } from 'vue';
import { CHILD_COURSE_CARDS } from '../data/courses';
import { KNOWLEDGE_ARTICLES } from '../data/knowledge';
import type { Method } from './model';
import FamilyDialog from './FamilyDialog.vue';

const props = defineProps<{
  section: string;
  stopped: boolean;
  methods?: readonly Method[];
  hasTodayCard?: boolean;
}>();
const emit = defineEmits<{
  close: [];
  note: [string];
  find: [string];
  review: [];
  change: [string];
  handoff: [];
}>();
const text = ref('');
const catalog = [
  ...CHILD_COURSE_CARDS.map((c) => ({
    title: c.title,
    description: c.presentation?.summary || c.goal,
    path: '/family/courses',
    query: { code: c.code },
  })),
  ...KNOWLEDGE_ARTICLES.map((a) => ({
    title: a.title,
    description: a.summary,
    path: '/family/knowledge',
    query: { article: a.id },
  })),
];

const intent = computed(() => {
  const s = text.value.trim();
  if (!s || props.stopped) return null;
  if (/(?:改成|换成|改去|换去|来接|接送|安排|几点|不变|照旧|取消|不去|推迟|本来|原来)/.test(s)) {
    return { kind: 'change' as const, label: '这听起来像是安排变化，可直接整理成给孩子看的提示卡。' };
  }
  if (/(?:刚才|自己|指了|递了|不想|愿意|没做完|暂停|开心|哭了|闹了)/.test(s)) {
    return { kind: 'note' as const, label: '这像是刚发生的事，可以直接放进「记一句」整理事实。' };
  }
  return null;
});

const matchedMethods = computed(() => {
  const s = text.value.trim();
  if (!s || props.stopped || !props.methods?.length) return [];
  return props.methods
    .filter(
      (m) =>
        m.status === 'active' &&
        [m.title, m.scene, m.cue, ...(m.aliases ?? [])].some((v) => v && (s.includes(v) || v.includes(s))),
    )
    .slice(0, 2);
});

const matches = computed(() => {
  const phrase = text.value.trim().replace(/[，。！？、\s]/g, '');
  if (!phrase) return [];
  const terms = new Set(
    phrase.length === 1
      ? [phrase]
      : Array.from({ length: phrase.length - 1 }, (_, i) => phrase.slice(i, i + 2)),
  );
  return catalog
    .map((item) => {
      let score = 0;
      for (const term of terms) {
        if (item.title.includes(term)) score += 3;
        else if (item.description.includes(term)) score++;
      }
      return { item, score };
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
});
</script>
<template>
  <FamilyDialog title="点点能帮你什么？" @close="$emit('close')">
    <div class="hello">
      <img src="/media/diandian-star.webp" width="72" height="72" alt="" />
      <p v-if="stopped">刚才已经停下了。先收起任务，等孩子自己决定是否继续。</p>
      <p v-else-if="section === 'card'">
        只改一处可以直接点字段。想保留其他安排，用「补充一句」。不确定的地方留空就好。
      </p>
      <p v-else-if="section === 'quick'">
        写下看到的动作或听到的原话。猜测可以用“我猜”开头，结果不确定时留空。
      </p>
      <p v-else-if="section === 'review'">换了材料、提示或步骤时，先分别看看当时发生了什么。</p>
      <p v-else>写下新安排或刚才发生的事，我能帮你转成提示卡、记一句，或找回家里用过的办法。</p>
    </div>
    <label
      >想记下、通知孩子或查找什么？<textarea
        v-model="text"
        maxlength="160"
        placeholder="例如：今天外婆来接，还是在东门等；或刚才孩子自己装好水壶"
      ></textarea>
    </label>
    <p v-if="intent" class="ty-muted" role="status">{{ intent.label }}</p>
    <div class="ty-actions">
      <button v-if="!stopped" :class="{ primary: intent?.kind === 'change' }" @click="emit('change', text)">
        做成变化卡
      </button>
      <button :class="{ primary: intent?.kind !== 'change' }" @click="$emit('note', text)">打开记一句</button>
      <button v-if="!stopped" @click="$emit('find', text)">找家里的办法</button>
      <button v-if="!stopped && hasTodayCard" @click="emit('handoff')">准备交接卡</button>
      <button @click="$emit('review')">看支持条件差异</button>
    </div>
    <div v-if="matchedMethods.length" class="ty-inset" aria-live="polite">
      <p>家里留过的相似办法</p>
      <ul class="ty-list">
        <li v-for="m in matchedMethods" :key="m.id">
          <strong>{{ m.title }}</strong>
          <p>{{ m.cue }}</p>
        </li>
      </ul>
    </div>
    <div v-if="text.trim() && !stopped" aria-live="polite" class="ty-link-list">
      <p>
        {{
          matches.length
            ? '按关键词找到的活动与文章'
            : '暂时没找到相关活动或文章，也可以直接做成变化卡或记一句。'
        }}
      </p>
      <RouterLink
        v-for="{ item } in matches"
        :key="item.title"
        :to="{ path: item.path, query: item.query }"
        @click="$emit('close')"
        >{{ item.title }}</RouterLink
      >
    </div>
  </FamilyDialog>
</template>
<style scoped>
.hello {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-block: 10px 16px;
}
</style>
