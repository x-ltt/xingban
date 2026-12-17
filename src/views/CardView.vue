<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
/** 活动卡详情：准备材料、孩子/成人/点点分工、替代参与、生活观察、文献来源。 */
import { computed } from 'vue';
import { useRoute, RouterLink } from 'vue-router';
import { cardByCode, COURSE_LINES, refById } from '../data/courses';
import { useDemo } from '../stores/demo';
import Icon from '../ui/Icon.vue';
import RoutineCover from '../components/town/RoutineCover.vue';

const route = useRoute();
const store = useDemo();
const code = computed(() => String(route.params.code || ''));
const card = computed(() => cardByCode(code.value));
const line = computed(() => COURSE_LINES.find((l) => l.id === card.value?.lineId));
const fromGuides = computed(() => route.query.from === 'guides');
const guidesLine = computed(() =>
  fromGuides.value && route.query.line === line.value?.id ? line.value?.id : undefined,
);

/** 引用编号提取 */
const refIds = computed(() => {
  if (!card.value) return [];
  const text = [card.value.basis, card.value.fromAssessment, card.value.reviewHow, card.value.adjust].join(
    ' ',
  );
  const ids = new Set<string>();
  for (const m of text.matchAll(/\[([KM]\d{2})(?:[、–—-]([KM]?\d{2}))?\]/g)) {
    ids.add(m[1]);
    if (m[2]) ids.add(m[2].startsWith('K') || m[2].startsWith('M') ? m[2] : 'K' + m[2]);
  }
  // 简化：把 "K01–K04" 这类区间展开
  for (const m of text.matchAll(/\[?([KM])(\d{2})[–-]([KM]?)(\d{2})\]?/g)) {
    const prefix = m[1];
    const from = Number(m[2]);
    const to = Number(m[4]);
    for (let i = from; i <= to; i++) ids.add(prefix + String(i).padStart(2, '0'));
  }
  return Array.from(ids).sort();
});

const runLink = computed(() => ({
  name: 'course-run',
  params: { code: code.value },
  query: {
    from: fromGuides.value ? 'guides' : undefined,
    line: guidesLine.value,
    goalId: typeof route.query.goalId === 'string' && route.query.goalId ? route.query.goalId : undefined,
    planVersion:
      typeof route.query.planVersion === 'string' && route.query.planVersion
        ? route.query.planVersion
        : undefined,
  },
}));

const boundGoal = computed(() => {
  const { goalId, planVersion } = runLink.value.query;
  if (!goalId || !planVersion) return null;
  return store.planForVersion(Number(planVersion))?.goals.find((goal) => goal.id === goalId);
});

const observationLink = computed(() => ({
  name: 'record-new',
  query: {
    activity: code.value,
    goalId: boundGoal.value?.id,
    planVersion: boundGoal.value ? runLink.value.query.planVersion : undefined,
  },
}));
</script>

<template>
  <div v-if="!card" class="page-head">
    <h1>找不到这张活动卡</h1>
    <BackButton to="/courses">回课程与活动</BackButton>
  </div>

  <div v-else class="activity-page">
    <BackButton v-if="boundGoal" :to="{ name: 'goal', params: { goalId: boundGoal.id } }"
      >回支持目标</BackButton
    >
    <BackButton v-else-if="fromGuides" :to="{ name: 'course-guides', query: { line: guidesLine } }"
      >回家长陪伴步骤</BackButton
    >
    <BackButton v-else to="/courses">回课程与活动</BackButton>

    <header class="activity-hero" :class="{ 'with-cover': card.presentation }">
      <div class="activity-header-copy">
        <h1>{{ card.title }}</h1>
        <p class="activity-meta">
          {{ line?.name }} · {{ card.presentation?.duration ?? card.minutes }} · {{ card.tags.scene }}
        </p>
        <p class="activity-lead">{{ card.presentation?.summary ?? card.goal }}</p>
        <div class="activity-actions">
          <RouterLink :to="runLink" class="btn primary activity-button" data-pet-avoid>
            <Icon name="play" :size="17" /> {{ card.media ? '开始活动' : '按步骤预看' }}
          </RouterLink>
          <RouterLink
            v-if="card.presentation"
            :to="card.presentation.childPath"
            class="activity-link"
            data-pet-avoid
          >
            {{ card.presentation.childLabel }} <Icon name="arrow" :size="16" />
          </RouterLink>
        </div>
      </div>
      <div v-if="card.presentation" class="activity-cover">
        <RoutineCover v-if="card.presentation.routineScene" :scene="card.presentation.routineScene" />
        <img
          v-else
          :class="{ 'activity-cover-object': card.presentation.containCover }"
          :src="card.presentation.cover"
          alt=""
          width="1536"
          height="1024"
        />
      </div>
    </header>

    <p v-if="boundGoal" class="activity-context">
      计划 V{{ runLink.query.planVersion }} · {{ boundGoal.title }}
    </p>

    <div class="activity-prep">
      <section class="activity-materials" aria-labelledby="activity-materials-title">
        <h2 id="activity-materials-title">先准备这些</h2>
        <ul v-if="card.presentation">
          <li v-for="item in card.presentation.materials" :key="item">{{ item }}</li>
        </ul>
        <p v-else>{{ card.prepare }}</p>
        <h3>什么时候用</h3>
        <p>{{ card.presentation?.when ?? card.fit }}</p>
      </section>
      <section
        v-if="card.lines.length"
        class="activity-conversation"
        aria-labelledby="activity-conversation-title"
      >
        <h2 id="activity-conversation-title">可以这样说</h2>
        <blockquote v-for="speech in card.lines" :key="speech.speaker + speech.text" data-pet-avoid>
          <strong>{{ speech.speaker }}</strong>
          <p>「{{ speech.text }}」</p>
        </blockquote>
      </section>
    </div>

    <section aria-labelledby="activity-steps-title">
      <h2 id="activity-steps-title" class="activity-section-title">怎么一起做</h2>
      <ol class="activity-steps">
        <li v-for="step in card.steps" :key="step.n">
          <div class="activity-step-title">
            <h3>{{ step.n }}. {{ step.title }}</h3>
            <span>{{ step.minutes }}</span>
          </div>
          <dl class="step-roles">
            <div>
              <dt>家长怎么陪</dt>
              <dd>{{ step.adult }}</dd>
            </div>
            <div>
              <dt>孩子可以做</dt>
              <dd>{{ step.child }}</dd>
            </div>
            <div>
              <dt>点点提示</dt>
              <dd>{{ step.pet }}</dd>
            </div>
          </dl>
        </li>
      </ol>
    </section>

    <section class="activity-options" aria-labelledby="activity-options-title">
      <h2 id="activity-options-title">按孩子舒服的方式参与</h2>
      <ul>
        <li><strong>实物和动作</strong> 从熟悉的东西开始，可以指、递或用平时的沟通方式。</li>
        <li><strong>图卡和短句</strong> 一次说明一个步骤，孩子可以求助、换玩法或暂停。</li>
        <li><strong>一起商量</strong> 有兴趣时一起定顺序和角色，孩子也可以改变主意或选择今天到这里。</li>
      </ul>
    </section>

    <section class="activity-observation" aria-labelledby="activity-observation-title">
      <div class="activity-observation-heading">
        <div>
          <h2 id="activity-observation-title">生活里试过后，可以记什么</h2>
          <p>记下当时的情境、孩子的表达和用过的支持，回头就能对照哪些办法帮得上。</p>
        </div>
        <RouterLink :to="observationLink" class="btn primary activity-button" data-pet-avoid>
          <Icon name="record" :size="17" /> 记一次生活观察
        </RouterLink>
      </div>
      <dl class="observation-list">
        <div v-for="item in card.observeItems" :key="item.label">
          <dt>{{ item.label }}</dt>
          <dd>{{ item.how }}</dd>
        </div>
      </dl>
      <details class="activity-reference">
        <summary>看一份随卡记录示例</summary>
        <pre class="quick-note">{{ card.quickNote }}</pre>
      </details>
    </section>

    <div class="activity-references">
      <details class="activity-reference">
        <summary>衔接评估、支持计划和回顾</summary>
        <dl class="reference-list">
          <div>
            <dt>活动目标</dt>
            <dd>{{ card.goal }}</dd>
          </div>
          <div>
            <dt>来自评估</dt>
            <dd>{{ card.fromAssessment }}</dd>
          </div>
          <div>
            <dt>写进支持计划</dt>
            <dd>{{ card.goalSentence }}</dd>
          </div>
          <div>
            <dt>成长回顾怎么用</dt>
            <dd>{{ card.reviewHow }}</dd>
          </div>
          <div>
            <dt>怎样调整</dt>
            <dd>{{ card.adjust }}</dd>
          </div>
        </dl>
      </details>
      <details class="activity-reference">
        <summary>查看方法依据和来源</summary>
        <dl v-if="card.presentation" class="reference-list">
          <div>
            <dt>材料与做法</dt>
            <dd>{{ card.prepare }}</dd>
          </div>
          <div>
            <dt>适用情况</dt>
            <dd>{{ card.fit }}</dd>
          </div>
        </dl>
        <p>{{ card.basis }}</p>
        <ul v-if="refIds.length" class="activity-sources">
          <li v-for="id in refIds" :key="id">
            <template v-if="refById(id)">
              <strong>[{{ id }}]</strong> {{ refById(id)!.text }}
              <p>{{ refById(id)!.note }}</p>
              <a v-if="refById(id)!.url" :href="refById(id)!.url" target="_blank" rel="noopener noreferrer"
                >查看原文 <Icon name="external" :size="15"
              /></a>
            </template>
          </li>
        </ul>
      </details>
    </div>
  </div>
</template>

<style scoped>
.activity-page {
  width: min(100%, 1060px);
  margin-inline: auto;
  display: grid;
  gap: var(--sp-5);
}
.activity-hero,
.activity-prep,
.activity-steps,
.activity-observation {
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
}
.activity-hero {
  display: grid;
  overflow: hidden;
}
.activity-hero.with-cover {
  grid-template-columns: minmax(0, 1.45fr) minmax(230px, 1fr);
}
.activity-header-copy {
  display: grid;
  align-content: center;
  justify-items: start;
  padding: clamp(16px, 2.5vw, 30px);
}
.activity-header-copy h1 {
  font-size: clamp(1.625em, 2.65vw, 2.25rem);
}
.activity-meta {
  margin: var(--sp-1) 0 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.activity-lead {
  margin: var(--sp-3) 0 var(--sp-4);
  max-width: 54ch;
  font-size: 1.075em;
}
.activity-cover {
  position: relative;
  min-height: 180px;
  background: var(--primary-tint);
}
.activity-cover img {
  display: block;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.activity-cover img.activity-cover-object {
  object-fit: contain;
}
.activity-context {
  justify-self: start;
  margin: 0;
  padding: 6px 12px;
  border-radius: var(--r-sm);
  background: var(--primary-tint);
  color: var(--primary-strong);
  font-size: var(--fs-sm);
}
.activity-actions,
.activity-observation-heading {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--sp-2) var(--sp-4);
}
.activity-button,
.activity-link,
.activity-sources a {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
}
.activity-button,
.activity-link {
  font-weight: 600;
}
.activity-button svg,
.activity-link svg,
.activity-sources svg {
  flex: none;
}
.activity-prep {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: var(--sp-5);
  padding: clamp(16px, 2.2vw, 26px);
}
.activity-page h2 {
  font-size: clamp(1.25em, 2vw, var(--fs-h2));
}
.activity-prep h2 {
  margin-bottom: var(--sp-2);
}
.activity-materials h3 {
  margin: var(--sp-3) 0 var(--sp-1);
  font-size: var(--fs-body);
}
.activity-materials p,
.activity-conversation p {
  margin: 0;
}
.activity-materials ul {
  margin: 0;
  padding-inline-start: 1.25em;
}
.activity-materials li + li {
  margin-top: var(--sp-1);
}
.activity-conversation {
  align-self: start;
  padding-inline-start: var(--sp-5);
  border-inline-start: 1px solid var(--border);
}
.activity-conversation blockquote {
  margin: 0;
  padding: var(--sp-3) var(--sp-4);
  background: #fff7e4;
  border-radius: var(--r-sm);
}
.activity-conversation blockquote + blockquote {
  margin-top: var(--sp-2);
}
.activity-conversation strong {
  display: block;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
}
.activity-section-title {
  margin: 0 0 var(--sp-3);
}
.activity-steps {
  margin: 0;
  padding: 0 clamp(16px, 2.2vw, 26px);
  list-style: none;
}
.activity-steps li {
  padding-block: var(--sp-4);
}
.activity-steps li + li {
  border-top: 1px solid var(--border);
}
.activity-step-title {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: var(--sp-2);
}
.activity-step-title span {
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.step-roles,
.observation-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-3) var(--sp-4);
  margin: var(--sp-3) 0 0;
}
.step-roles dt,
.observation-list dt {
  font-weight: 600;
  color: var(--primary-strong);
}
.step-roles dd,
.observation-list dd {
  margin: var(--sp-1) 0 0;
}
.activity-options h2 {
  margin: 0 0 var(--sp-2);
}
.activity-options ul {
  margin: 0;
  padding-inline-start: 1.3em;
}
.activity-options li + li {
  margin-top: var(--sp-2);
}
.activity-options strong {
  margin-inline-end: var(--sp-2);
}
.activity-observation {
  padding: clamp(16px, 2.2vw, 26px);
}
.activity-observation-heading {
  justify-content: space-between;
  align-items: start;
}
.activity-observation-heading p {
  margin: var(--sp-1) 0 0;
  color: var(--fg-soft);
}
.activity-observation .activity-reference {
  margin-top: var(--sp-3);
}
.activity-references {
  margin-top: calc(-1 * var(--sp-3));
}
.activity-reference {
  border-top: 1px solid var(--border);
}
.activity-reference summary {
  min-height: 44px;
  padding-block: var(--sp-2);
  font-weight: 600;
  cursor: pointer;
}
.activity-reference summary:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}
.activity-reference > p {
  margin: 0 0 var(--sp-3);
  max-width: 74ch;
}
.quick-note {
  margin: 0;
  padding: var(--sp-3);
  border-radius: var(--r-sm);
  background: var(--bg-sunk);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: inherit;
}
.reference-list {
  display: grid;
  gap: var(--sp-3);
  margin: 0 0 var(--sp-4);
}
.reference-list > div {
  display: grid;
  grid-template-columns: minmax(100px, 1fr) minmax(0, 5fr);
  gap: var(--sp-2) var(--sp-4);
}
.reference-list dt {
  color: var(--primary-strong);
  font-weight: 600;
}
.reference-list dd {
  margin: 0;
}
.activity-sources {
  margin: 0;
  padding-inline-start: 1.3em;
}
.activity-sources li {
  margin-block: var(--sp-3);
}
.activity-sources p {
  margin: var(--sp-1) 0 0;
}
@media (max-width: 740px) {
  .activity-page {
    gap: var(--sp-4);
  }
  .activity-hero.with-cover,
  .activity-prep,
  .step-roles,
  .observation-list,
  .reference-list > div {
    grid-template-columns: minmax(0, 1fr);
  }
  .activity-cover {
    min-height: 116px;
    height: min(32vw, 180px);
  }
  .activity-prep {
    gap: var(--sp-4);
  }
  .activity-conversation {
    padding: var(--sp-3) 0 0;
    border-inline-start: none;
    border-top: 1px solid var(--border);
  }
}
</style>
