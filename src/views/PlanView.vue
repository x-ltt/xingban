<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useDemo } from '../stores/demo';
import { cardByCode, PLAN_ACTIVITY_ART } from '../data/courses';
import { townActivity } from '../data/town';
import Icon from '../ui/Icon.vue';

const store = useDemo();
const plan = computed(() => store.plan);
const child = computed(() => store.child);
const goals = computed(() => plan.value.goals);
const activeGoals = computed(() => goals.value.filter((goal) => goal.state === 'active'));
const previewGoal = computed(() => activeGoals.value[0] ?? goals.value[0]);
const currentReport = computed(() => {
  const report = store.latestReport('R2');
  const reference = report?.refs.find((ref) => ref.kind === 'planVersion');
  return reference?.id === plan.value.id && report?.status === 'formed' ? report : null;
});
const reportTo = computed(() => ({
  name: 'r2',
  query: currentReport.value ? {} : { view: 'latest' },
}));
const familyPlanArt = '/media/welcome-observation-notebook.png';

const town = computed(() => store.town);
const recommendation = computed(() => townActivity(town.value.recommended));
const sharedCard = computed(() => town.value.cards.filter((card) => card.shared).at(-1));
const townActions = computed(() => {
  const support = town.value.support;
  const postedTip = [
    support.destination && '去' + support.destination,
    support.contact && '找' + support.contact,
    support.timing,
  ]
    .filter(Boolean)
    .join(' · ');
  return [
    {
      anchor: '#town-field-note',
      name: '准备现场提示牌',
      icon: 'plan',
      context:
        support.visible && postedTip
          ? '孩子首页：' + postedTip
          : '体育课换地方时，先告诉孩子去哪里、找谁问。',
    },
    {
      anchor: '#town-recommend',
      name: '挑一项活动推荐给孩子',
      icon: 'star',
      context: recommendation.value
        ? '孩子首页已推荐《' + recommendation.value.title + '》'
        : '选情境故事、装书包或搭小车站，放到孩子首页。',
    },
    {
      anchor: '#town-shared-cards',
      name: '看孩子分享的卡片',
      icon: 'knowledge',
      context: sharedCard.value?.phrase
        ? '孩子最近分享「' + sharedCard.value.phrase + '」'
        : '孩子分享做好的路线卡或表达卡后，在这里一起看。',
    },
  ];
});

function parentActionPreview(action?: string, preparation?: string) {
  return (action?.trim() || preparation?.trim() || '').split(/[。；]/, 1)[0];
}

const previewAction = computed(() =>
  parentActionPreview(previewGoal.value?.adultResponse, previewGoal.value?.supports),
);
const goalCards = computed(() =>
  goals.value.map((goal) => {
    const activities = (goal.activityCodes ?? []).flatMap((code) => {
      const activity = cardByCode(code);
      return activity ? [activity] : [];
    });
    return {
      goal,
      activities,
      image: PLAN_ACTIVITY_ART[activities[0]?.code ?? ''] || '/town/city.webp',
      parentAction: parentActionPreview(goal.adultResponse, goal.supports),
    };
  }),
);
</script>

<template>
  <div class="support-plan">
    <header class="support-heading">
      <div>
        <h1>{{ child.nickname }}的支持计划</h1>
        <p>{{ activeGoals.length }} 项正在练习的目标</p>
      </div>
      <span class="support-edition">第 {{ plan.version }} 版 · {{ plan.formedAt }}</span>
    </header>

    <div class="support-feature-grid">
      <div class="support-feature-primary">
        <section class="support-report" aria-labelledby="plan-report-title">
          <div class="support-report-heading">
            <span class="support-icon"><Icon name="chart" :size="23" /></span>
            <div>
              <h2 id="plan-report-title">个别化支持计划报告</h2>
              <p>按目标看准备什么、当场怎么帮，以及做完记什么。</p>
            </div>
          </div>
          <div v-if="previewGoal" class="support-report-preview">
            <h3>报告预览</h3>
            <dl>
              <div>
                <dt>一个练习目标</dt>
                <dd>{{ previewGoal.title }}</dd>
              </div>
              <div v-if="previewAction">
                <dt>家长先做一步</dt>
                <dd>{{ previewAction }}</dd>
              </div>
            </dl>
          </div>
          <div class="support-report-foot">
            <RouterLink :to="reportTo" class="btn primary support-report-button" data-pet-avoid>
              查看计划报告 <Icon name="arrow" :size="18" />
            </RouterLink>
            <span v-if="currentReport" class="support-report-date"
              >已保存 · {{ currentReport.formedAt }}</span
            >
            <span v-else class="support-report-date">查看当前第 {{ plan.version }} 版计划</span>
          </div>
        </section>

        <RouterLink :to="{ name: 'family-plan' }" class="family-plan-entry" data-pet-avoid>
          <span class="family-plan-entry-copy">
            <strong>家庭计划与回顾</strong>
            <span>用家庭观察定计划，按目标回看最近的尝试。</span>
          </span>
          <img :src="familyPlanArt" alt="" width="380" height="195" />
          <Icon name="arrow" :size="19" />
        </RouterLink>
      </div>

      <section class="support-town" aria-labelledby="plan-town-title">
        <header class="support-town-heading">
          <div>
            <h2 id="plan-town-title">给孩子准备小城活动</h2>
            <p>带着家长准备的线索，孩子可以在童屿小岛里看故事、做卡片。</p>
          </div>
          <img :src="recommendation?.image || '/town/school.webp'" alt="" width="1536" height="1024" />
        </header>
        <ul class="support-town-actions">
          <li v-for="item in townActions" :key="item.anchor">
            <RouterLink
              :to="{ name: 'town-family', hash: item.anchor }"
              class="support-town-link"
              data-pet-avoid
            >
              <span class="town-action-icon"><Icon :name="item.icon" :size="18" /></span>
              <span class="town-action-detail">
                <strong>{{ item.name }} <Icon name="arrow" :size="15" /></strong>
                <span>{{ item.context }}</span>
              </span>
            </RouterLink>
          </li>
        </ul>
        <RouterLink to="/child-space" class="support-text-link support-child-link" data-pet-avoid>
          打开童屿小岛儿童端 <Icon name="arrow" :size="16" />
        </RouterLink>
      </section>
    </div>

    <section class="support-targets" aria-labelledby="plan-goals-title">
      <h2 id="plan-goals-title">家里怎么一起练</h2>
      <div v-if="goalCards.length" class="support-goal-grid">
        <article
          v-for="{ goal, activities, image, parentAction } in goalCards"
          :key="goal.id"
          class="support-goal"
        >
          <img :src="image" alt="" width="1536" height="1024" loading="lazy" />
          <div class="support-goal-body">
            <header>
              <h3>{{ goal.title }}</h3>
              <span v-if="goal.state !== 'active'" class="support-goal-state">{{
                goal.state === 'paused' ? '已暂停' : '已结束'
              }}</span>
            </header>
            <dl>
              <div v-if="goal.observable">
                <dt><Icon name="star" :size="16" /> 孩子练什么</dt>
                <dd>{{ goal.observable }}</dd>
              </div>
              <div v-if="parentAction">
                <dt><Icon name="support" :size="16" /> 当场怎么帮</dt>
                <dd>{{ parentAction }}</dd>
              </div>
            </dl>
            <div class="support-goal-links">
              <div v-if="goal.state === 'active' && activities.length" class="support-activities">
                <RouterLink
                  v-for="activity in activities"
                  :key="activity.code"
                  :to="{
                    name: 'course-card',
                    params: { code: activity.code },
                    query: { goalId: goal.id, planVersion: String(plan.version) },
                  }"
                  class="support-activity-link"
                  data-pet-avoid
                >
                  <Icon name="course" :size="17" /> <span>{{ activity.title }}</span>
                </RouterLink>
              </div>
              <RouterLink
                :to="{ name: 'goal', params: { goalId: goal.id } }"
                class="support-text-link"
                :aria-label="'查看目标 ' + goal.title"
                data-pet-avoid
              >
                看目标细节 <Icon name="arrow" :size="15" />
              </RouterLink>
            </div>
          </div>
        </article>
      </div>
      <p v-else class="support-goal-empty">这一版还没有支持目标。</p>
    </section>

    <section class="support-history" aria-labelledby="plan-history-title">
      <span class="support-icon"><Icon name="record" :size="20" /></span>
      <div class="support-history-copy">
        <h2 id="plan-history-title">计划更新记录</h2>
        <p>第 {{ plan.version }} 版 · {{ plan.formedAt }}</p>
        <p v-if="plan.reason">{{ plan.reason }}</p>
      </div>
      <RouterLink :to="{ name: 'plan-versions' }" class="support-text-link" data-pet-avoid>
        查看各版计划 <Icon name="arrow" :size="16" />
      </RouterLink>
    </section>
  </div>
</template>

<style scoped>
.support-plan {
  display: grid;
  gap: clamp(18px, 2.3vw, 29px);
}
.support-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 6px 16px;
}
.support-heading h1 {
  margin: 0 0 5px;
  font-size: clamp(1.65rem, 3.2vw, 2.15rem);
  line-height: 1.26;
}
.support-heading p,
.support-edition {
  margin: 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.support-edition {
  padding-bottom: 2px;
}
.support-plan h2,
.support-plan h3 {
  margin: 0;
  line-height: 1.36;
}
.support-plan h2 {
  font-size: clamp(1.14rem, 2vw, 1.4rem);
}
.support-plan h3 {
  font-size: var(--fs-body);
}
.support-feature-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(292px, 39%);
  gap: 13px;
  align-items: stretch;
}
.support-feature-primary {
  display: grid;
  align-self: start;
  min-width: 0;
  gap: 10px;
}
.family-plan-entry {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 8px 11px;
  align-items: center;
  min-height: 78px;
  padding: 10px clamp(12px, 2vw, 21px);
  border: 1px solid #ebdbbd;
  border-radius: var(--r-md);
  background: #fff5e5;
  color: var(--fg);
}
.family-plan-entry:hover {
  background: #fbedd5;
  text-decoration: none;
}
.family-plan-entry:hover strong {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.family-plan-entry-copy {
  display: grid;
  gap: 2px;
}
.family-plan-entry-copy strong {
  font-size: var(--fs-h3);
  line-height: 1.35;
}
.family-plan-entry-copy > span {
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.5;
}
.family-plan-entry img {
  width: clamp(56px, 8vw, 105px);
  height: auto;
}
.family-plan-entry > svg {
  color: var(--primary-strong);
}
.support-report,
.support-town,
.support-goal,
.support-history {
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
}
.support-report {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: clamp(15px, 2vw, 24px);
  background: #faecd2;
  border-color: #ebdbbd;
}
.support-report-heading {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.support-icon,
.town-action-icon {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: #f4dfb6;
  color: #754e2e;
}
.support-report-heading p,
.support-town-heading p {
  margin: 5px 0 0;
  font-size: var(--fs-sm);
  line-height: 1.55;
  color: var(--fg-soft);
}
.support-report-preview {
  display: grid;
  align-content: center;
  gap: 8px;
  flex: 1;
  padding: clamp(12px, 1.5vw, 17px);
  border-radius: 10px;
  background: #fff7e9;
}
.support-report-preview h3 {
  color: #765137;
}
.support-report-preview dl,
.support-goal dl {
  margin: 0;
}
.support-report-preview dl > div + div {
  margin-top: 9px;
}
.support-report-preview dt,
.support-goal dt {
  font-weight: 700;
  font-size: var(--fs-sm);
  color: #795941;
}
.support-report-preview dd,
.support-goal dd {
  margin: 3px 0 0;
  font-size: var(--fs-sm);
  line-height: 1.57;
  overflow-wrap: anywhere;
}
.support-report-foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px 10px;
}
.support-report-button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
}
.support-report-date {
  color: #705034;
  font-size: var(--fs-sm);
}
.support-town {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #fffbf5;
}
.support-town-heading {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 37%);
  position: relative;
  background: #fbece2;
  min-height: clamp(121px, 10.8vw, 149px);
}
.support-town-heading > div {
  padding: 13px 14px;
  align-self: center;
}
.support-town-heading img {
  position: absolute;
  inset: 0 0 0 auto;
  width: 37%;
  height: 100%;
  object-fit: cover;
  object-position: 67% 54%;
}
.support-town-actions {
  display: grid;
  grid-auto-rows: 1fr;
  flex: 1;
  margin: 0 12px;
  padding: 0;
  list-style: none;
}
.support-town-actions li + li {
  border-top: 1px solid var(--border);
}
.support-town-link {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 100%;
  min-height: 52px;
  padding: 8px 1px;
  color: var(--fg);
}
.support-town-link:hover {
  text-decoration: none;
}
.support-town-link:hover strong {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.town-action-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: #f8e9cc;
}
.support-town-actions li:nth-child(2) .town-action-icon {
  background: #f8e9e0;
  color: #815547;
}
.support-town-actions li:nth-child(3) .town-action-icon {
  background: #edeedf;
  color: #53684d;
}
.town-action-detail {
  min-width: 0;
  display: grid;
  gap: 2px;
}
.town-action-detail strong {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  font-size: var(--fs-body);
  line-height: 1.38;
}
.town-action-detail strong svg {
  flex: none;
  color: var(--primary-strong);
}
.town-action-detail > span {
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.support-text-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  width: fit-content;
  min-height: 44px;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 650;
}
.support-text-link svg {
  flex: none;
}
.support-child-link {
  margin: 1px 13px;
}
.support-targets > h2 {
  margin-bottom: 10px;
}
.support-goal-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 246px), 1fr));
  align-items: stretch;
  gap: 12px;
}
.support-goal {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.support-goal > img {
  display: block;
  width: 100%;
  height: clamp(84px, 9.75vw, 129px);
  object-fit: cover;
  object-position: 50% 50%;
}
.support-goal-body {
  display: grid;
  flex: 1;
  grid-template-rows: auto 1fr auto;
  gap: 8px;
  min-width: 0;
  padding: 13px 14px 6px;
}
.support-goal-body h3 {
  font-size: var(--fs-h3);
  overflow-wrap: anywhere;
}
.support-goal-state {
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.support-goal dl > div + div {
  margin-top: 9px;
}
.support-goal dt {
  display: flex;
  align-items: center;
  gap: 5px;
}
.support-goal dd {
  color: var(--fg-soft);
}
.support-activities {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.support-activity-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  width: fit-content;
  max-width: 100%;
  min-height: 44px;
  padding: 5px 7px;
  border-radius: 8px;
  color: #64472e;
  background: #faedda;
  font-weight: 650;
  font-size: var(--fs-sm);
  overflow-wrap: anywhere;
}
.support-activity-link svg {
  flex: none;
}
.support-history {
  display: flex;
  align-items: flex-start;
  gap: 9px 12px;
  flex-wrap: wrap;
  padding: 13px 15px;
  background: #fff6e8;
}
.support-history-copy {
  flex: 1 1 230px;
  min-width: 0;
  overflow-wrap: anywhere;
}
.support-history p,
.support-goal-empty {
  margin: 4px 0 0;
  font-size: var(--fs-sm);
  color: var(--fg-soft);
}
@media (min-width: 751px) {
  .support-goal:only-child {
    display: grid;
    grid-template-columns: minmax(0, 28%) minmax(0, 1fr);
  }
  .support-goal:only-child > img {
    height: 100%;
    min-height: 156px;
  }
}
@media (max-width: 820px) {
  .support-feature-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 750px) {
  .support-report-preview {
    flex: none;
  }
}
@media (max-width: 445px) {
  .support-town-heading {
    grid-template-columns: minmax(0, 1fr) minmax(0, 35%);
  }
  .support-town-heading img {
    width: 35%;
  }
  .support-town-heading > div {
    padding: 11px;
  }
  .support-history-copy {
    flex-basis: 160px;
  }
}
</style>
