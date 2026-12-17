<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { RELAXATION_METHODS, RELAXATION_PRESENTATION } from '../components/parent/relaxation-methods';
import ParentRelaxationStudio from '../components/parent/ParentRelaxationStudio.vue';
import { CAREGIVER_TEXT_PRACTICES, type ParentPracticeRecord } from '../data/caregiver';
import { GUIDE_SCENES } from '../data/parentGuide';
import { KNOWLEDGE_ARTICLES } from '../data/knowledge';
import { familyLink } from './activity';
import { localDay } from './dates';
import { uid, type FamilyData, type JournalItem } from './model';
import PrivateJournal from './PrivateJournal.vue';
import Icon from '../ui/Icon.vue';

const props = defineProps<{ parent: boolean; data: FamilyData | null; busy: boolean; locked: boolean }>();
const emit = defineEmits<{ save: [JournalItem]; remove: [JournalItem]; authorize: []; change: [] }>();
const topic = computed(() => (props.parent ? 'parent' : 'reading'));
const entries = computed(() => props.data?.journal.filter((item) => item.topic === topic.value) ?? []);
const search = ref('');
const articles = computed(() =>
  KNOWLEDGE_ARTICLES.filter((a) => [a.title, a.summary, a.category].join(' ').includes(search.value.trim())),
);
const route = useRoute();
const article = ref<(typeof KNOWLEDGE_ARTICLES)[number]>();
watch(
  () => route.query.article,
  (id) => {
    if (!props.parent) article.value = KNOWLEDGE_ARTICLES.find((item) => item.id === id);
  },
  { immediate: true },
);
const practice = ref<(typeof RELAXATION_METHODS)[number]>();
const note = ref('');
const pending = ref('');
const feeling = ref('');
function save(title: string, source: string, lines: string[]) {
  if (props.busy) return;
  pending.value = uid();
  emit('save', {
    id: pending.value,
    day: localDay(),
    title,
    source,
    topic: topic.value,
    lines: lines.filter(Boolean),
  });
}
function practiceDone(record: ParentPracticeRecord) {
  save(record.title, record.practiceId, [
    [record.outcome === 'completed' ? '完成' : '提前结束', record.seconds + ' 秒', record.musicTrack]
      .filter(Boolean)
      .join(' · '),
    record.feedback || '',
    record.takeaway || '',
  ]);
}
watch(entries, (items) => {
  if (items.some((item) => item.id === pending.value)) {
    pending.value = note.value = feeling.value = '';
    practice.value = undefined;
  }
});
function scrollTop() {
  window.scrollTo(0, 0);
}
watch([article, practice], scrollTop);
</script>
<template>
  <div class="ty-flow">
    <template v-if="parent">
      <template v-if="practice">
        <button class="ghost back" @click="practice = undefined"><Icon name="back" />退出练习，不保存</button>
        <ParentRelaxationStudio
          :key="practice.key"
          :method="practice"
          family
          :returning="busy"
          save-error=""
          @save="practiceDone"
        />
      </template>
      <template v-else>
        <header class="ty-sheet ty-feature">
          <div>
            <h1>也给自己一点照顾</h1>
            <p>歇一会儿，记下今天的感受，或找一个能用在家里的陪伴方法。</p>
          </div>
          <img src="/media/caregiver-quiet-nook.png" alt="" />
        </header>
        <section class="ty-sheet">
          <h2>放松练习</h2>
          <div class="ty-actions">
            <button v-for="method in RELAXATION_METHODS" :key="method.key" @click="practice = method">
              <Icon :name="RELAXATION_PRESENTATION[method.key]?.icon || 'support'" />{{ method.subtitle }}
            </button>
          </div>
          <details class="ty-disclosure">
            <summary>只想做一件小事</summary>
            <details class="ty-disclosure" v-for="item in CAREGIVER_TEXT_PRACTICES" :key="item.id">
              <summary>{{ item.title }}</summary>
              <ol>
                <li v-for="step in item.steps" :key="step">{{ step }}</li>
              </ol>
              <a target="_blank" rel="noreferrer" :href="item.source">{{ item.sourceLabel }}</a>
            </details>
          </details>
        </section>
        <section class="ty-sheet">
          <h2>具体怎么陪</h2>
          <details class="ty-disclosure" v-for="scene in GUIDE_SCENES" :key="scene.key">
            <summary>{{ scene.title }}</summary>
            <p>{{ scene.situation }}</p>
            <ol>
              <li v-for="step in scene.canTry" :key="step">{{ step }}</li>
            </ol>
            <p v-for="example in scene.words" :key="example">“{{ example }}”</p>
            <p>{{ scene.recordHint }}</p>
            <div class="ty-actions">
              <button @click="$emit('change')">做张变化卡</button
              ><RouterLink to="/family/methods">打开我家的办法</RouterLink>
            </div>
          </details>
        </section>
      </template>
    </template>
    <template v-else-if="!article">
      <header class="ty-pagehead">
        <h1>科普与交流</h1>
        <p>读一篇生活里的小故事，把想和家人讨论的话写下来。笔记仅保存在本机。</p>
      </header>
      <label>查找文章<input type="search" v-model="search" placeholder="试试「变化」「出门」" /></label>
      <div class="ty-gallery">
        <button
          v-for="a in articles"
          :key="a.id"
          class="ty-tile"
          @click="
            article = a;
            note = '';
          "
        >
          <img :src="a.art" :alt="a.artAlt || ''" loading="lazy" /><strong>{{ a.title }}</strong
          ><small>{{ a.category }} · {{ a.minutes }} 分钟</small>
        </button>
      </div>
      <p v-if="!articles.length">没有匹配的文章。<button @click="search = ''">查看全部</button></p>
    </template>
    <template v-else>
      <button
        class="ghost back"
        @click="
          article = undefined;
          note = '';
        "
      >
        <Icon name="back" />全部文章
      </button>
      <header class="ty-sheet ty-feature">
        <div>
          <h1>{{ article.title }}</h1>
          <p>{{ article.summary }}</p>
        </div>
        <img :src="article.art" :alt="article.artAlt || ''" />
      </header>
      <article class="ty-sheet">
        <section v-for="part in article.sections" :key="part.title">
          <h2>{{ part.title }}</h2>
          <p v-for="p in part.paragraphs" :key="p">{{ p }}</p>
        </section>
        <details class="ty-disclosure">
          <summary>阅读来源（联网）</summary>
          <a
            v-for="s in article.sources"
            :key="s.url"
            class="ty-link"
            :href="s.url"
            target="_blank"
            rel="noreferrer"
            >{{ s.title }}</a
          >
        </details>
        <RouterLink class="btn primary" :to="familyLink(article.action.to)">{{
          article.action.label.replaceAll('星伴小城', '童屿小岛')
        }}</RouterLink>
      </article>
    </template>
    <form
      v-if="!practice && (parent || article)"
      class="ty-sheet"
      @submit.prevent="save(article?.title || '记录此刻', article?.id || 'reflection', [feeling, note])"
    >
      <h2>{{ parent ? '记录此刻' : '想和家人聊一聊' }}</h2>
      <p v-if="parent">这些感受只留给你，不计入孩子的观察和报告。</p>
      <div class="ty-actions" v-if="parent">
        <button
          type="button"
          v-for="m in ['还不错', '有点累', '想歇一会儿', '需要人帮忙']"
          :key="m"
          :aria-pressed="feeling === m"
          @click="feeling = feeling === m ? '' : m"
        >
          {{ m }}
        </button>
      </div>
      <label
        >{{ article?.prompt || '我现在需要什么帮助？'
        }}<textarea v-model.trim="note" maxlength="2000"></textarea>
      </label>
      <button class="primary" :disabled="busy || (!note && !feeling)">保存私密笔记</button>
    </form>
    <button v-if="locked && !practice" @click="$emit('authorize')">解锁查看私密记录</button>
    <PrivateJournal v-if="!practice" :items="entries" @remove="$emit('remove', $event)" />
  </div>
</template>
<style scoped>
.back {
  justify-self: start;
}
article section {
  max-width: 42em;
  margin: 0 auto 1.5em;
  line-height: 1.85;
}
</style>
