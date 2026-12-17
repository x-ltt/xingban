<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useDemo } from '../stores/demo';
import { KINDL_TOOL_ID, canRecordToolResult } from '../data/tools';
import { kindlFormForAge } from '../data/kindl';
import { FAMILY_OBSERVATIONS, FAMILY_FINDING_PREFIX } from '../data/familyObservations';
import {
  PARENT_TOOL_LINKS,
  PURPOSES,
  searchTools,
  type PurposeKey,
  type ToolCard,
} from '../data/toolCatalog';
import Icon from '../ui/Icon.vue';

const store = useDemo();
const query = ref('');
const onlySaved = ref(false);
const search = computed(() => query.value.trim().toLowerCase());
const cards = computed(() =>
  searchTools(search.value).filter((card) => !onlySaved.value || store.selectedTools.includes(card.tool.id)),
);
const kindlCard = computed(() => cards.value.find((card) => card.tool.id === KINDL_TOOL_ID));
const kindl = computed(() => kindlFormForAge(store.child.age));
const kindlDraft = computed(() => kindl.value && store.assessmentDrafts[kindl.value.id]);
const kindlAnswered = computed(
  () => kindl.value?.items.filter((item) => kindlDraft.value?.[item.id] !== undefined).length ?? 0,
);
const observations = computed(() =>
  onlySaved.value
    ? []
    : FAMILY_OBSERVATIONS.filter((item) =>
        [
          item.title,
          item.domain,
          item.summary,
          item.instructions,
          ...item.questions.map((question) => question.label),
        ]
          .join(' ')
          .includes(search.value),
      ),
);
const committedObservations = computed(() => new Set(store.assessment.findings.map((item) => item.id)));

const groupIcons: Record<PurposeKey, string> = {
  development: 'profile',
  communication: 'knowledge',
  emotion: 'support',
  goal: 'plan',
};
const localActions: Partial<Record<string, { route: string; label: string }>> = {
  T09: { route: 'plan', label: '去支持计划看目标' },
  X01: { route: 'record-new', label: '记一次日常观察' },
};

function referenceAction(card: ToolCard) {
  const official = PARENT_TOOL_LINKS[card.tool.id];
  if (official) return official;
  if (!card.tool.sourceUrl) return undefined;
  return {
    href: card.tool.sourceUrl,
    label: card.tool.id === 'T07' ? '查看计分手册' : '查看中文版研究',
  };
}

const groups = computed(() =>
  PURPOSES.map((purpose) => ({
    ...purpose,
    cards: cards.value
      .filter((card) => card.tool.id !== KINDL_TOOL_ID && purpose.tools.includes(card.tool.id))
      .map((card) => ({ ...card, local: localActions[card.tool.id], external: referenceAction(card) })),
  })).filter((group) => group.cards.length),
);

function observationAction(id: string) {
  if (store.assessmentDrafts[id]) return '继续填写';
  return committedObservations.value.has(FAMILY_FINDING_PREFIX + id) ? '记一次新的' : '开始记录';
}
</script>

<template>
  <section class="assessment-library" aria-labelledby="assessment-tools-title">
    <div class="library-top">
      <header class="library-heading">
        <BackButton :to="{ name: 'child-profile', hash: '#assessment-tools' }">孩子档案</BackButton>
        <h1 id="assessment-tools-title">评估工具</h1>
        <p>选一项问卷、日常观察或已有评估，从你最关心的地方开始。</p>
      </header>
      <div class="library-search" role="search" aria-label="找评估工具">
        <label for="tool-search" class="visually-hidden">搜索评估工具</label>
        <input id="tool-search" v-model="query" type="search" placeholder="搜索沟通、情绪、自理、SDQ…" />
        <button v-if="query" type="button" @click="query = ''">清空</button>
        <button
          v-if="store.selectedTools.length || onlySaved"
          type="button"
          class="saved-filter"
          :aria-pressed="onlySaved"
          @click="onlySaved = !onlySaved"
        >
          <Icon name="star" :size="16" /> 只看收藏
        </button>
      </div>
    </div>

    <article v-if="kindlCard" class="kindl-card" :data-tool-id="KINDL_TOOL_ID" aria-labelledby="kindl-title">
      <div class="kindl-copy">
        <h2 id="kindl-title">孩子近一周过得怎么样</h2>
        <p class="kindl-meta">
          KINDL-R 生活质量家长问卷<span v-if="kindl"> · {{ kindl.items.length }} 题</span>
        </p>
        <p class="tool-use">{{ kindlCard.summary }}</p>
        <dl class="tool-facts">
          <div>
            <dt>适合</dt>
            <dd>
              {{ kindlCard.fit }}<span v-if="kindl">当前匹配 {{ kindl.ageForm }}。</span>
            </dd>
          </div>
          <div>
            <dt>谁填</dt>
            <dd>{{ kindlCard.filledBy }}</dd>
          </div>
        </dl>
        <p v-if="store.child.age === 6 && kindl" class="kindl-note">
          这份题本包含幼儿园情境，已入学的孩子也可以选下方的日常观察。
        </p>
        <div class="tool-actions">
          <RouterLink
            v-if="kindl"
            :to="{ name: 'tool-fill', params: { id: KINDL_TOOL_ID } }"
            class="btn primary"
            data-pet-avoid
          >
            {{ kindlAnswered ? '继续填写问卷' : '开始填写问卷' }} <Icon name="arrow" :size="17" />
          </RouterLink>
          <a v-else :href="kindlCard.tool.sourceUrl" target="_blank" rel="noopener noreferrer" class="btn"
            >看官方题本 <Icon name="external" :size="16"
          /></a>
          <button
            type="button"
            class="save-tool"
            :aria-pressed="store.selectedTools.includes(KINDL_TOOL_ID)"
            :aria-label="
              (store.selectedTools.includes(KINDL_TOOL_ID) ? '取消收藏' : '收藏') + ' KINDL-R 家长问卷'
            "
            @click="store.toggleTool(KINDL_TOOL_ID)"
          >
            <Icon name="star" :size="17" />
            {{ store.selectedTools.includes(KINDL_TOOL_ID) ? '已收藏' : '收藏' }}
          </button>
        </div>
      </div>
      <div v-if="kindl" class="kindl-example">
        <div>
          <h3>题目示例</h3>
          <p class="example-time">根据过去一周的情况选择</p>
          <p class="example-question">{{ kindl.items[0].label }}</p>
          <p class="example-options">{{ kindl.options.map((option) => option.label).join(' · ') }}</p>
        </div>
        <p v-if="kindlAnswered" class="kindl-progress">
          已答 {{ kindlAnswered }} / {{ kindl.items.length }} 题
        </p>
      </div>
    </article>

    <section
      v-if="observations.length"
      id="library-observations"
      class="library-observations"
      aria-labelledby="library-observations-title"
    >
      <header class="library-section-title">
        <h2 id="library-observations-title"><Icon name="record" :size="21" /> 家长日常观察</h2>
        <p>6—9 岁家庭可以选一次真实发生的小事，记一题也可以保存。</p>
      </header>
      <div class="observation-grid">
        <article v-for="item in observations" :key="item.id" class="observation-card">
          <img :src="item.art" alt="" loading="lazy" />
          <div class="observation-content">
            <h3>{{ item.title }}</h3>
            <p class="tool-use">{{ item.summary }}</p>
            <dl class="tool-facts">
              <div>
                <dt>适合</dt>
                <dd>{{ item.instructions.split('。')[0] }}。</dd>
              </div>
              <div>
                <dt>谁填</dt>
                <dd>家长 · {{ item.questions.length }} 道可选题</dd>
              </div>
            </dl>
            <div class="tool-actions">
              <RouterLink
                :to="{ name: 'family-observation', params: { id: item.id } }"
                class="btn"
                data-pet-avoid
              >
                {{ observationAction(item.id) }} <Icon name="arrow" :size="16" />
              </RouterLink>
            </div>
          </div>
        </article>
      </div>
    </section>

    <section
      v-for="group in groups"
      :key="group.key"
      :class="['purpose-group', 'tone-' + group.tone]"
      :aria-labelledby="'tools-' + group.key"
    >
      <header class="library-section-title">
        <h2 :id="'tools-' + group.key">
          <Icon :name="groupIcons[group.key]" :size="21" /> {{ group.title }}
        </h2>
      </header>
      <div class="tool-grid">
        <article
          v-for="card in group.cards"
          :key="card.tool.id"
          :data-tool-id="card.tool.id"
          class="catalog-card"
        >
          <header class="tool-name">
            <h3>{{ card.title }}</h3>
            <span v-if="card.tool.name !== card.title && card.tool.id !== 'X01'" class="tool-short-name">{{
              card.tool.name
            }}</span>
          </header>
          <p class="tool-use">{{ card.summary }}</p>
          <dl class="tool-facts">
            <div>
              <dt>适合</dt>
              <dd>{{ card.fit }}</dd>
            </div>
            <div>
              <dt>谁填</dt>
              <dd>{{ card.filledBy }}</dd>
            </div>
          </dl>
          <div class="tool-actions">
            <RouterLink
              v-if="canRecordToolResult(card.tool)"
              :to="{ name: 'tool-result', params: { id: card.tool.id } }"
              class="btn"
              data-pet-avoid
            >
              录入已有结果 <Icon name="arrow" :size="16" />
            </RouterLink>
            <RouterLink v-if="card.local" :to="{ name: card.local.route }" class="btn" data-pet-avoid>
              {{ card.local.label }} <Icon name="arrow" :size="16" />
            </RouterLink>
            <a
              v-else-if="card.external"
              :href="card.external.href"
              class="btn"
              target="_blank"
              rel="noopener noreferrer"
              data-pet-avoid
              >{{ card.external.label }} <Icon name="external" :size="16"
            /></a>
            <button
              type="button"
              class="save-tool"
              :aria-pressed="store.selectedTools.includes(card.tool.id)"
              :aria-label="
                (store.selectedTools.includes(card.tool.id) ? '取消收藏' : '收藏') + ' ' + card.title
              "
              @click="store.toggleTool(card.tool.id)"
            >
              <Icon name="star" :size="17" />
              {{ store.selectedTools.includes(card.tool.id) ? '已收藏' : '收藏' }}
            </button>
          </div>
        </article>
      </div>
    </section>

    <p v-if="!kindlCard && !observations.length && !groups.length" class="library-empty" role="status">
      {{
        onlySaved
          ? '收藏里没有匹配的工具，可以取消「只看收藏」。'
          : '没有找到相关工具，可以试试「沟通」或「生活质量」。'
      }}
    </p>
  </section>
</template>

<style scoped>
.assessment-library {
  display: grid;
  gap: clamp(20px, 3vw, 34px);
}
.library-top {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(280px, 1fr);
  align-items: end;
  gap: 12px;
}
.library-heading h1 {
  margin: 1px 0 5px;
}
.library-heading p,
.library-section-title p {
  margin: 0;
  color: var(--fg-soft);
}
.library-search {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.library-search input {
  flex: 1 1 185px;
  min-width: 0;
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid var(--border-strong);
  border-radius: 9px;
  background: var(--card);
  color: var(--fg);
  font: inherit;
  font-size: var(--fs-sm);
}
.saved-filter {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.saved-filter[aria-pressed='true'],
.save-tool[aria-pressed='true'] {
  background: #f6e6c5;
  color: #654826;
}
.kindl-card {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(215px, 1fr);
  gap: clamp(12px, 2vw, 22px);
  padding: clamp(14px, 2.3vw, 25px);
  border: 1px solid #ebdabb;
  border-radius: var(--r-md);
  background: #faedd3;
}
.kindl-card h2 {
  margin: 0;
  font-size: clamp(1.22rem, 2.15vw, 1.61rem);
  line-height: 1.36;
}
.kindl-meta,
.kindl-note {
  margin: 4px 0 0;
  color: #725337;
  font-size: var(--fs-sm);
}
.kindl-example {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 7px;
  padding: clamp(12px, 1.7vw, 18px);
  border-radius: 10px;
  background: #fff7e8;
  color: #59422d;
}
.kindl-example h3 {
  margin: 0;
  font-size: var(--fs-body);
}
.example-time,
.example-options,
.kindl-progress {
  margin: 3px 0 0;
  color: #6e5338;
  font-size: var(--fs-sm);
}
.example-question {
  margin: 9px 0 2px;
  font-weight: 650;
}
.kindl-progress {
  font-variant-numeric: tabular-nums;
  font-weight: 650;
}
.library-section-title {
  margin: 0 0 9px;
}
.library-section-title h2 {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0;
  font-size: var(--fs-h2);
  line-height: 1.4;
}
.library-section-title svg {
  flex: none;
  color: var(--group-ink, #865d3a);
}
.library-section-title p {
  margin-top: 3px;
  font-size: var(--fs-sm);
}
.observation-grid,
.tool-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 270px), 1fr));
  gap: 11px;
}
.observation-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid #edddbf;
  border-radius: var(--r-md);
  background: #fff6e6;
}
.observation-card:nth-child(2) {
  background: #fbefe7;
  border-color: #ebd9cd;
}
.observation-card:nth-child(3) {
  background: #f4f4e8;
  border-color: #e4e5d2;
}
.observation-card img {
  display: block;
  width: 100%;
  height: clamp(82px, 9.2vw, 126px);
  object-fit: cover;
}
.observation-content,
.catalog-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 12px 15px;
}
.observation-card h3,
.catalog-card h3 {
  margin: 0;
  font-size: var(--fs-h3);
  line-height: 1.37;
}
.tool-use {
  margin: 5px 0 0;
  color: var(--fg);
  font-size: var(--fs-body);
  line-height: 1.52;
  overflow-wrap: anywhere;
}
.kindl-copy .tool-use {
  margin-top: 7px;
}
.tool-facts {
  display: grid;
  gap: 4px;
  margin: 9px 0 0;
  font-size: var(--fs-sm);
}
.tool-facts > div {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 8px;
}
.tool-facts dt {
  color: var(--group-ink, #745333);
  font-weight: 700;
}
.tool-facts dd {
  min-width: 0;
  margin: 0;
  color: var(--fg-soft);
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.tool-facts dd > span {
  display: block;
}
.tool-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
  padding-top: 10px;
  margin-top: auto;
}
.tool-actions :is(.btn, .save-tool) {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 44px;
}
.tool-actions svg {
  flex: none;
}
.tool-actions .btn {
  text-align: left;
}
.tool-actions .save-tool {
  padding-inline: 8px;
  background: transparent;
  border-color: transparent;
  font-size: var(--fs-sm);
}
.tool-actions .save-tool:hover {
  background: var(--primary-tint);
}
.tool-actions .save-tool[aria-pressed='true'] {
  background: #f6e6c5;
}
.tool-actions .save-tool[aria-pressed='true'] svg {
  fill: #f4d187;
}
.observation-content {
  flex: 1;
}
.purpose-group {
  --group-ink: #795534;
  --group-line: #e9dabe;
  --group-paper: #fffaf1;
}
.purpose-group.tone-comm {
  --group-ink: #536647;
  --group-line: #dde2d1;
  --group-paper: #f9fbf4;
}
.purpose-group.tone-emo {
  --group-ink: #805748;
  --group-line: #ecdcd2;
  --group-paper: #fff9f6;
}
.purpose-group.tone-goal {
  --group-ink: #525e71;
  --group-line: #dde2e7;
  --group-paper: #f7f9fa;
}
.catalog-card {
  gap: 1px;
  border: 1px solid var(--group-line);
  border-radius: var(--r-md);
  background: var(--group-paper);
}
.tool-name {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 3px 9px;
}
.tool-name h3 {
  overflow-wrap: anywhere;
}
.tool-short-name {
  color: var(--group-ink);
  font-size: var(--fs-sm);
  font-weight: 650;
}
.library-empty {
  margin: 0;
  padding: 16px;
  color: var(--fg-soft);
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
}
@media (max-width: 680px) {
  .library-top,
  .kindl-card {
    grid-template-columns: minmax(0, 1fr);
  }
  .kindl-example {
    padding: 11px 13px;
  }
}
@media (max-width: 400px) {
  .observation-content,
  .catalog-card {
    padding-inline: 12px;
  }
  .library-search input {
    flex-basis: 140px;
  }
}
</style>
