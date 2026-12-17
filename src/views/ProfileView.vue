<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useDemo } from '../stores/demo';
import { KINDL_TOOL_ID, TOOLS } from '../data/tools';
import { cardOf, TOOL_CARDS } from '../data/toolCatalog';
import { FAMILY_FINDING_PREFIX } from '../data/familyObservations';
import { hasNewStatus } from '../lib/recentStatus';
import RecentStatusCard from '../components/RecentStatusCard.vue';
import Icon from '../ui/Icon.vue';

const store = useDemo();
const featuredTools = [
  { id: 'T01', purpose: '了解社交沟通特点' },
  { id: 'T02', purpose: '了解自理、沟通等日常适应能力' },
  { id: KINDL_TOOL_ID, purpose: '了解孩子近一周的生活体验' },
].flatMap(({ id, purpose }) => {
  const card = cardOf(id);
  return card ? [{ card, purpose }] : [];
});
const child = computed(() => store.child);
const assessment = computed(() => store.assessment);
const report = computed(() => store.latestReport('R1'));
const reportStatus = computed(() => {
  const version = report.value?.refs.find((ref) => ref.kind === 'assessment')?.version;
  if (
    (version !== undefined && version < assessment.value.version) ||
    (report.value && hasNewStatus(store.recentChildStatus, report.value.payload.recentStatus))
  )
    return '有新记录';
  return report.value ? '已保存第 ' + report.value.version + ' 版' : '';
});
const validResults = computed(() =>
  assessment.value.toolResults
    .filter((item) => item.status === 'valid' && item.values.length)
    .slice(-3)
    .reverse(),
);
const readableFindings = computed(() => {
  const known = assessment.value.findings.filter((item) => item.status === 'known' && item.statement.trim());
  return [
    ...known.filter((item) => item.id.startsWith(FAMILY_FINDING_PREFIX)).reverse(),
    ...known.filter((item) => !item.id.startsWith(FAMILY_FINDING_PREFIX)),
  ];
});
const previewAreas = [
  { domain: '生活适应与自主', name: '自己能做到哪一步', sentences: 2 },
  { domain: '沟通与社会互动', name: '怎么表达需要', sentences: 1 },
];
const reportPreview = computed(() =>
  previewAreas.flatMap((area) => {
    const finding = readableFindings.value.find((item) => item.domain === area.domain);
    if (!finding) return [];
    const firstLine = finding.statement.split('\n')[0];
    const sentences = firstLine.match(/[^。！？]+[。！？]*/g) ?? [];
    const length = finding.id.startsWith(FAMILY_FINDING_PREFIX) ? 2 : area.sentences;
    return [
      { id: finding.id, name: area.name, text: sentences.slice(0, length).join('').trim() || firstLine },
    ];
  }),
);
const deskFinding = computed(() =>
  readableFindings.value.find((finding) => !reportPreview.value.some((preview) => preview.id === finding.id)),
);
const sensoryNotes = computed(() =>
  child.value.sensory
    .split('；')
    .map((note) => note.trim())
    .filter(Boolean),
);
</script>

<template>
  <div class="profile-page">
    <header class="profile-banner">
      <div class="profile-banner-copy">
        <h1>{{ child.nickname }}的档案</h1>
        <p>
          {{ child.age }} 岁 <span aria-hidden="true">·</span>
          {{ child.status === 'diagnosed' ? '已确诊' : '关注发展' }}
        </p>
      </div>
      <div class="profile-banner-visual">
        <img src="/media/profile-getting-ready.png" alt="" width="1774" height="887" />
      </div>
    </header>

    <section id="assessment-tools" class="assessment-preview" aria-labelledby="assessment-tools-title">
      <div class="profile-section-head assessment-preview-head">
        <div>
          <h2 id="assessment-tools-title">筛查与评估工具</h2>
          <p>共 {{ TOOL_CARDS.length }} 种工具，可按用途挑选。</p>
        </div>
        <RouterLink :to="{ name: 'tools' }" class="btn primary" data-pet-avoid>
          查看全部工具 <Icon name="arrow" :size="17" />
        </RouterLink>
      </div>
      <ul class="tool-preview-grid">
        <li v-for="{ card, purpose } in featuredTools" :key="card.tool.id">
          <RouterLink
            :to="{ name: 'tool-detail', params: { id: card.tool.id } }"
            class="tool-preview"
            data-pet-avoid
          >
            <div>
              <h3>
                {{ card.title }} <span v-if="card.tool.name !== card.title">{{ card.tool.name }}</span>
              </h3>
              <p>{{ purpose }}</p>
            </div>
            <Icon name="arrow" :size="16" />
          </RouterLink>
        </li>
      </ul>
    </section>

    <div class="profile-overview">
      <RecentStatusCard :status="store.recentChildStatus" class="profile-heat" />
      <section class="report-entry" aria-labelledby="report-entry-title">
        <div class="report-entry-head">
          <span class="report-entry-icon"><Icon name="chart" :size="22" /></span>
          <div>
            <h2 id="report-entry-title">儿童综合评估报告</h2>
            <p v-if="store.canViewAssessmentReport">
              看孩子的优势、生活里的做法和需要的支持，已填问卷也汇在这里。
            </p>
            <p v-else>保存一份问卷、日常观察或已有评估，就能在这里查看报告。</p>
          </div>
        </div>
        <dl v-if="store.canViewAssessmentReport && reportPreview.length" class="report-preview">
          <div v-for="item in reportPreview" :key="item.id">
            <dt>{{ item.name }}</dt>
            <dd>{{ item.text }}</dd>
          </div>
        </dl>
        <dl v-else-if="store.canViewAssessmentReport && child.strengths.length" class="report-preview">
          <div>
            <dt>擅长的事</dt>
            <dd>{{ child.strengths[0] }}</dd>
          </div>
        </dl>
        <dl v-else-if="!store.canViewAssessmentReport" class="report-preview">
          <div>
            <dt>问卷结果</dt>
            <dd>汇总已填写的问卷结果，看孩子不同方面的表现。</dd>
          </div>
          <div>
            <dt>日常观察</dt>
            <dd>看孩子在生活里怎么做，以及哪些帮助派得上用场。</dd>
          </div>
          <div>
            <dt>已有评估</dt>
            <dd>把手头的评估结果和孩子的日常表现放在一起看。</dd>
          </div>
        </dl>
        <div class="report-entry-actions">
          <RouterLink
            v-if="store.canViewAssessmentReport"
            :to="{ name: 'r1' }"
            class="btn primary"
            data-pet-avoid
          >
            查看评估报告 <Icon name="arrow" :size="17" />
          </RouterLink>
          <RouterLink v-else :to="{ name: 'tools' }" class="btn" data-pet-avoid
            >选一项评估 <Icon name="arrow" :size="17"
          /></RouterLink>
          <span v-if="store.canViewAssessmentReport && reportStatus" class="report-entry-status">{{
            reportStatus
          }}</span>
        </div>
      </section>
    </div>

    <section class="profile-basics" aria-labelledby="child-basics-heading">
      <h2 id="child-basics-heading">认识{{ child.nickname }}</h2>

      <div v-if="child.familyConcern" class="family-focus">
        <Icon name="support" :size="19" />
        <div>
          <h3>家里现在最关心</h3>
          <p>{{ child.familyConcern }}</p>
        </div>
      </div>

      <dl class="child-facts">
        <div v-if="child.strengths.length" class="child-fact">
          <dt><Icon name="star" :size="19" /> 擅长的事</dt>
          <dd>
            <ul>
              <li v-for="item in child.strengths" :key="item">{{ item }}</li>
            </ul>
          </dd>
        </div>
        <div v-if="child.interests.length" class="child-fact">
          <dt><Icon name="course" :size="19" /> 喜欢的事</dt>
          <dd>
            <ul>
              <li v-for="item in child.interests" :key="item">{{ item }}</li>
            </ul>
          </dd>
        </div>
        <div v-if="child.communication" class="child-fact">
          <dt><Icon name="knowledge" :size="19" /> 沟通方式</dt>
          <dd>{{ child.communication }}</dd>
        </div>
        <div v-if="sensoryNotes.length" class="child-fact sensory-fact">
          <dt><Icon name="sound" :size="19" /> 感官偏好</dt>
          <dd>
            <ul>
              <li v-for="note in sensoryNotes" :key="note">{{ note }}</li>
            </ul>
          </dd>
        </div>
        <div v-if="child.background" class="child-fact wide">
          <dt><Icon name="profile" :size="19" /> 健康与背景</dt>
          <dd>{{ child.background }}</dd>
        </div>
      </dl>
    </section>

    <section class="assessment-desk" aria-labelledby="assessment-desk-heading">
      <div class="profile-section-head">
        <h2 id="assessment-desk-heading">评估记录</h2>
        <RouterLink
          :to="{ name: 'tools', hash: '#library-observations' }"
          class="section-link"
          data-pet-avoid
        >
          记家长观察 <Icon name="edit" :size="16" />
        </RouterLink>
      </div>

      <div class="assessment-records" :class="{ 'assessment-records-paired': validResults.length }">
        <section class="desk-evidence" aria-labelledby="desk-evidence-heading">
          <h3 id="desk-evidence-heading"><Icon name="record" :size="17" /> 档案里的观察</h3>
          <div v-if="deskFinding" class="desk-finding">
            <strong>{{ deskFinding.domain }}</strong>
            <p>{{ deskFinding.statement }}</p>
          </div>
          <p v-else class="profile-empty">可以从一次出门、求助或计划变化开始记录。</p>
        </section>

        <section v-if="validResults.length" class="desk-evidence" aria-labelledby="results-heading">
          <div class="profile-section-head">
            <h3 id="results-heading"><Icon name="chart" :size="17" /> 已保存的问卷</h3>
            <RouterLink :to="{ name: 'r1' }" class="section-link"
              >查看结果 <Icon name="arrow" :size="16"
            /></RouterLink>
          </div>
          <ul class="profile-results">
            <li v-for="item in validResults" :key="item.id">
              <strong>{{ TOOLS.find((tool) => tool.id === item.toolId)?.name || item.version }}</strong>
              <time :datetime="item.filledAt">{{ item.filledAt }}</time>
            </li>
          </ul>
        </section>
      </div>
    </section>
  </div>
</template>

<style scoped>
.profile-page {
  --profile-gap: clamp(12px, 1.6vw, 18px);
  --profile-padding: clamp(13px, 1.65vw, 20px);
  display: grid;
  gap: var(--profile-gap);
  max-inline-size: 1060px;
  margin-inline: auto;
}
.profile-page h2,
.profile-page h3 {
  margin: 0;
  line-height: 1.42;
}
.profile-page h2 {
  font-size: clamp(1.13rem, 1.65vw, 1.35rem);
}
.profile-page h3 {
  font-size: var(--fs-body);
}
.profile-banner {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 36%);
  min-height: 116px;
  overflow: hidden;
  border: 1px solid #eadabb;
  border-radius: var(--r-md);
  background: #f9ecd5;
}
.profile-banner-copy {
  align-self: center;
  padding: 18px clamp(15px, 3vw, 31px);
}
.profile-banner h1 {
  margin: 0;
  font-size: clamp(1.47rem, 2.65vw, 2.26rem);
  line-height: 1.22;
  overflow-wrap: anywhere;
}
.profile-banner p {
  margin: 7px 0 0;
  color: #69523c;
  font-size: var(--fs-sm);
}
.profile-banner p span {
  margin-inline: 2px;
}
.profile-banner-visual {
  position: relative;
}
.profile-banner-visual img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 65% 49%;
  mask-image: linear-gradient(to right, transparent, #000 19%);
}
.profile-overview {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--profile-gap);
}
.profile-heat {
  padding: var(--profile-padding);
}
.profile-heat :deep(.status-header h2) {
  font-size: clamp(1.13rem, 1.65vw, 1.35rem);
  line-height: 1.42;
}
.report-entry {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding: var(--profile-padding);
  border: 1px solid #e8d7b5;
  border-radius: var(--r-md);
  background: #faedd3;
}
.report-entry-head {
  display: flex;
  align-items: flex-start;
  gap: 9px;
}
.report-entry-icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 9px;
  color: #755331;
  background: #f1dfba;
}
.report-entry h2 {
  line-height: 1.32;
}
.report-entry p,
.report-entry-status {
  margin: 3px 0 0;
  color: #68503b;
  font-size: var(--fs-sm);
}
.report-preview {
  margin: 0;
}
.report-preview > div {
  padding: 7px 0;
  border-top: 1px solid #ecdbba;
}
.report-preview dt {
  color: #654626;
  font-weight: 700;
  font-size: var(--fs-sm);
}
.report-preview dd {
  margin: 2px 0 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.report-entry-actions {
  display: flex;
  align-items: center;
  gap: 7px 10px;
  flex-wrap: wrap;
  margin-top: auto;
}
.report-entry-actions .btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
}
.profile-basics,
.assessment-desk,
.assessment-preview {
  min-inline-size: 0;
  padding: var(--profile-padding);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
}
.profile-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 10px;
}
.profile-section-head h2 {
  min-width: 0;
}
.assessment-preview {
  background: color-mix(in srgb, var(--primary-tint) 42%, var(--card));
}
.assessment-preview-head {
  gap: var(--sp-2) var(--sp-3);
}
.assessment-preview-head p {
  margin: 3px 0 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.assessment-preview-head .btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.assessment-preview-head svg {
  flex: none;
}
.tool-preview-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--sp-2);
  margin: var(--sp-3) 0 0;
  padding: 0;
  list-style: none;
}
.tool-preview-grid li {
  display: flex;
  min-width: 0;
}
.tool-preview {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 8px;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  background: var(--card);
  color: var(--fg);
  overflow-wrap: anywhere;
}
.tool-preview:hover {
  background: var(--primary-tint);
  border-color: var(--primary-line);
  text-decoration: none;
}
.tool-preview h3 span {
  margin-inline-start: 3px;
  color: var(--primary-strong);
  font-size: var(--fs-xs);
}
.tool-preview p {
  margin: 3px 0 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.5;
}
.tool-preview > svg {
  align-self: center;
  color: var(--primary-strong);
}
.section-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  width: fit-content;
  min-height: 44px;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 650;
}
.section-link svg {
  flex: none;
}
.family-focus {
  display: flex;
  gap: 9px;
  margin: 12px 0 0;
  padding: 11px 12px;
  border-radius: 10px;
  background: #faedde;
}
.family-focus > svg {
  flex: none;
  color: #8a5532;
  margin-top: 2px;
}
.family-focus p,
.child-fact dd {
  margin: 4px 0 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.62;
  overflow-wrap: anywhere;
}
.child-facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: var(--profile-gap);
  margin: 0;
}
.child-fact {
  min-width: 0;
  padding: 12px 0;
  border-bottom: 1px solid var(--border);
}
.child-fact.wide {
  grid-column: 1 / -1;
}
.child-fact:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}
.child-fact dt {
  display: flex;
  align-items: center;
  gap: 7px;
  font-weight: 700;
  line-height: 1.4;
}
.child-fact dt svg {
  flex: none;
  color: #815b3b;
}
.child-fact dd {
  margin-inline-start: 26px;
}
.child-fact ul {
  margin: 0;
  padding-inline-start: 1.05em;
}
.child-fact li + li {
  margin-top: 1px;
}
.child-fact li::marker {
  color: #997352;
}
.sensory-fact dt svg {
  color: #55715f;
}
.sensory-fact li::marker {
  color: #55715f;
}
.assessment-desk {
  background: #fffaf2;
}
.assessment-records {
  display: grid;
  gap: var(--profile-gap);
}
.assessment-records-paired {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.profile-results {
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
}
.profile-results li + li {
  border-top: 1px solid var(--border);
}
.desk-evidence {
  margin-top: 9px;
  padding-top: 4px;
  border-top: 1px solid var(--border);
}
.desk-evidence h3 {
  display: flex;
  align-items: center;
  gap: 6px;
}
.desk-evidence h3 svg {
  flex: none;
  color: #815b3b;
}
.desk-finding {
  margin-top: 8px;
  padding: 8px 11px;
  border-radius: 9px;
  background: #f5ede0;
  font-size: var(--fs-sm);
}
.desk-finding p {
  margin: 3px 0 0;
  color: var(--fg-soft);
  line-height: 1.55;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.profile-results li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 7px 12px;
}
.profile-results li {
  padding: 8px 0;
}
.profile-results time,
.profile-empty {
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
@media (max-width: 765px) {
  .profile-overview {
    grid-template-columns: minmax(0, 1fr);
  }
  .profile-banner {
    min-height: 106px;
    grid-template-columns: minmax(0, 1fr) minmax(0, 43%);
  }
}
@media (max-width: 640px) {
  .tool-preview-grid,
  .child-facts,
  .assessment-records-paired {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 480px) {
  .profile-banner {
    min-height: 103px;
    grid-template-columns: minmax(0, 1fr) minmax(0, 43%);
  }
  .profile-banner-visual img {
    object-position: 71% 48%;
  }
  .child-fact dd {
    margin-inline-start: 0;
  }
}
</style>
