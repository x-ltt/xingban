<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { CHILD_COURSE_CARDS, cardByCode } from '../data/courses';
import { OUTCOME_LABEL } from '../data/demo';
import { useDemo } from '../stores/demo';
import Icon from '../ui/Icon.vue';
import RecentStatusCard from '../components/RecentStatusCard.vue';

const store = useDemo();
const localDate = ref(new Date());
let midnightTimer: number | undefined;
const welcomeDate = computed(() => ({
  datetime: new Intl.DateTimeFormat('sv-SE').format(localDate.value),
  label: new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })
    .format(localDate.value).replace('星期', ' · 周'),
}));
function updateWelcomeDate() {
  const now = new Date();
  localDate.value = now;
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  midnightTimer = window.setTimeout(updateWelcomeDate, midnight.getTime() - now.getTime());
}
onMounted(updateWelcomeDate);
onBeforeUnmount(() => window.clearTimeout(midnightTimer));

function openDiandian() {
  window.dispatchEvent(new Event('xingban:open-diandian'));
}
const activeGoals = computed(() => store.plan.goals.filter((goal) => goal.state === 'active'));
const recentGoals = computed(() => activeGoals.value.slice(0, 3));

const activityArtwork: Record<string, string> = {
  'C02-A01': '/town/bag.webp',
  'C01-A01': '/town/train.webp',
  'C03-A02': '/media/tambourine-painted.png',
  'C04-A01': '/town/quiet.webp',
};

const todayActivity = computed(() => {
  const goals = [...activeGoals.value].sort((a, b) => Number(b.code === 'G01') - Number(a.code === 'G01'));
  for (const goal of goals) {
    const card = (goal.activityCodes ?? []).map((code) => CHILD_COURSE_CARDS.find((item) => item.code === code)).find(Boolean);
    if (card) return { card, goalId: goal.id };
  }
  return { card: cardByCode('C02-A01'), goalId: '' };
});
const todayGoal = computed(() => activeGoals.value.find((goal) => goal.id === todayActivity.value.goalId));

const todayTo = computed(() => {
  const { card, goalId } = todayActivity.value;
  if (!card) return '/courses';
  return {
    name: 'course-run',
    params: { code: card.code },
    query: { ...(goalId ? { goalId } : {}), planVersion: store.plan.version },
  };
});

const todayArt = computed(() => {
  const code = todayActivity.value.card?.code;
  return (code && activityArtwork[code]) || '/town/city.webp';
});

const latestObservation = computed(() => [...store.observations]
  .sort((a, b) => b.observedAt.localeCompare(a.observedAt) || (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))[0]);
const latestRecordedStep = computed(() => latestObservation.value?.steps.find((step) =>
  step.opportunity === 'happened' && step.outcome !== 'unknown'));
const reviewGoal = computed(() => todayGoal.value ?? recentGoals.value[0]);

const latestObservationTitle = computed(() => {
  const entry = latestObservation.value;
  if (!entry) return '';
  return cardByCode(entry.activityCode)?.title
    || store.goalById(entry.goalId, entry.planVersion)?.title
    || entry.scene
    || '生活观察';
});

const latestReview = computed(() => [...store.reportsOfKind('R3')]
  .reverse().find((report) => report.status !== 'draft'));

const exploreLinks = [
  { to: '/child-space', title: '星伴小城', items: ['情境故事', '游戏工坊', '我的卡片'], icon: 'star', art: '/town/city.webp' },
  { to: '/family-support', title: '家长支持', items: ['正念入门', '音乐放松', '记录此刻'], icon: 'support', art: '/media/caregiver-quiet-nook.png' },
];
</script>

<template>
  <div class="home-dashboard">
    <header class="page-head home-intro">
      <div class="home-intro-copy">
        <h1>今天，也一起慢慢来。</h1>
        <time :datetime="welcomeDate.datetime">{{ welcomeDate.label }}</time>
      </div>
      <img class="home-intro-art" src="/media/welcome-observation-notebook.png" alt="" width="384" height="164">
    </header>

    <div class="home-tasks">
      <section class="home-today" aria-labelledby="home-activity-title">
        <div class="home-today-copy">
          <h2 id="home-activity-title">{{ todayActivity.card?.title ?? '挑一个活动' }}</h2>
          <p v-if="todayActivity.card" class="home-duration">{{ todayActivity.card.minutes }} · 可以和孩子一起做</p>
          <div v-if="todayActivity.card?.steps.length" class="home-activity-peek">
            <h3>先看看前几步</h3>
            <ol class="home-step-list">
              <li v-for="step in todayActivity.card.steps.slice(0, 3)" :key="step.n">{{ step.title }}</li>
            </ol>
          </div>
          <div class="row home-actions">
            <RouterLink :to="todayTo" class="btn primary home-task-main" data-pet-avoid>
              {{ todayActivity.card ? '开始今天的活动' : '打开课程库' }} <Icon name="arrow" :size="17" />
            </RouterLink>
            <RouterLink v-if="todayActivity.card" to="/courses" class="home-secondary" data-pet-avoid>换个活动</RouterLink>
          </div>
        </div>
        <div class="home-today-art">
          <img :src="todayArt" alt="" width="1536" height="1024" fetchpriority="high">
        </div>
      </section>

      <section class="home-observation" aria-labelledby="home-observation-title">
        <div class="home-module-title">
          <span class="home-icon" aria-hidden="true"><Icon name="record" :size="23" /></span>
          <h2 id="home-observation-title">生活观察</h2>
        </div>
        <div class="home-observation-notes">
          <template v-if="latestObservation">
            <h3>最近一次</h3>
            <RouterLink :to="{ name: 'record-detail', params: { id: latestObservation.id } }" class="home-recent-link" data-pet-avoid>
              <div>
                <strong>{{ latestObservationTitle }}</strong>
                <time :datetime="latestObservation.observedAt">{{ latestObservation.observedAt }}</time>
              </div>
              <Icon name="arrow" :size="16" />
            </RouterLink>
            <p v-if="latestRecordedStep">{{ latestRecordedStep.stepLabel }} · {{ OUTCOME_LABEL[latestRecordedStep.outcome] }}</p>
          </template>
          <template v-else-if="todayGoal">
            <dl class="home-observation-peek" aria-label="这次可以记什么">
              <div v-if="todayGoal.observable"><dt>留意</dt><dd>{{ todayGoal.observable }}</dd></div>
              <div v-if="todayGoal.observeHow"><dt>怎么记</dt><dd>{{ todayGoal.observeHow }}</dd></div>
            </dl>
          </template>
          <template v-else>
            <h3>这次可以记什么</h3>
            <p>出门、玩耍或求助时，可以记下孩子做了什么，用了哪种帮助。</p>
          </template>
        </div>
        <div class="row home-actions">
          <RouterLink to="/records/new" class="btn primary" data-pet-avoid>记一次观察 <Icon name="arrow" :size="17" /></RouterLink>
          <RouterLink to="/records" class="home-secondary" data-pet-avoid>回看记录</RouterLink>
        </div>
      </section>
    </div>

    <div class="home-companions">
      <RecentStatusCard :status="store.recentChildStatus" home class="home-recent-status" />
      <section class="home-diandian" aria-labelledby="home-diandian-title">
        <h2 id="home-diandian-title"><Icon name="knowledge" :size="17" /> 认识点点</h2>
        <ul class="home-diandian-uses">
          <li>
            <Icon name="mic" :size="16" />
            <div><strong>随时提问</strong><span>想问什么，打字或说话都行</span></div>
          </li>
          <li>
            <Icon name="course" :size="16" />
            <div><strong>听活动步骤</strong><span>忘了下一步，请点点再念一遍</span></div>
          </li>
        </ul>
        <img class="home-diandian-art" src="/media/diandian-star.webp" alt="" width="116" height="116">
        <button
          v-if="store.prefs.petVisible" type="button" class="btn home-diandian-action"
          aria-haspopup="dialog" data-pet-avoid @click="openDiandian"
        >找点点聊聊 <Icon name="arrow" :size="16" /></button>
        <RouterLink v-else :to="{ name: 'settings' }" class="btn home-diandian-action" data-pet-avoid>
          去设置点点 <Icon name="arrow" :size="16" />
        </RouterLink>
      </section>
    </div>

    <div class="home-space">
      <section class="home-section home-plan" aria-labelledby="home-plan-title">
        <div class="home-section-head">
          <div class="home-module-title">
            <span class="home-icon" aria-hidden="true"><Icon name="plan" :size="22" /></span>
            <div>
              <h2 id="home-plan-title">孩子的支持计划</h2>
              <p class="home-plan-version">{{ activeGoals.length }} 项正在练习的支持目标</p>
            </div>
          </div>
          <RouterLink to="/plan" class="btn" data-pet-avoid>打开计划 <Icon name="arrow" :size="16" /></RouterLink>
        </div>
        <ul v-if="recentGoals.length" class="home-stack">
          <li v-for="goal in recentGoals" :key="goal.id">
            <RouterLink :to="{ name: 'goal', params: { goalId: goal.id } }" class="home-goal-link" data-pet-avoid>
              <div>
                <strong>{{ goal.title }}</strong>
                <p v-if="goal.observable">{{ goal.observable }}</p>
              </div>
              <Icon name="arrow" :size="17" />
            </RouterLink>
          </li>
        </ul>
        <p v-else class="muted home-empty">可以从支持计划里挑一个想先试的目标。</p>
      </section>

      <section class="home-section home-review" aria-labelledby="home-review-title">
        <div class="home-module-title">
          <span class="home-icon" aria-hidden="true"><Icon name="chart" :size="22" /></span>
          <h2 id="home-review-title">阶段回顾</h2>
        </div>
        <dl class="home-review-counts">
          <div><dt>生活观察</dt><dd>{{ store.observations.length }} 条</dd></div>
          <div><dt>小城现场记录</dt><dd>{{ store.town.observations.length }} 条</dd></div>
        </dl>
        <p v-if="latestReview" class="home-review-note">上次保存 V{{ latestReview.version }} · <time :datetime="latestReview.formedAt">{{ latestReview.formedAt }}</time></p>
        <div v-if="reviewGoal?.reviewPlan" class="home-review-focus">
          <h3>下次回顾先看什么</h3>
          <p>{{ reviewGoal.reviewPlan }}</p>
        </div>
        <div class="row home-actions">
          <RouterLink to="/records/report-r3" class="btn primary" data-pet-avoid>看回顾报告 <Icon name="arrow" :size="17" /></RouterLink>
          <RouterLink to="/records/adjust" class="home-secondary" data-pet-avoid>看调整预览</RouterLink>
        </div>
      </section>
    </div>

    <section class="home-explore" aria-label="孩子和家长各自的空间">
      <RouterLink v-for="link in exploreLinks" :key="link.to" :to="link.to" class="home-explore-link" data-pet-avoid>
        <div class="home-explore-art"><img :src="link.art" alt="" width="1536" height="1024" loading="lazy"></div>
        <div class="home-explore-copy">
          <div class="home-explore-heading">
            <Icon :name="link.icon" :size="20" />
            <h2>{{ link.title }}</h2>
            <Icon name="arrow" :size="17" />
          </div>
          <ul class="home-explore-items">
            <li v-for="item in link.items" :key="item">{{ item }}</li>
          </ul>
        </div>
      </RouterLink>
    </section>

    <section class="home-more" aria-label="更多常用入口">
      <RouterLink to="/child-profile" class="home-secondary"><Icon name="profile" :size="17" /> 孩子档案与评估</RouterLink>
      <RouterLink to="/plan/child-support" class="home-secondary"><Icon name="collab" :size="17" /> 安排儿童支持</RouterLink>
    </section>
  </div>
</template>

<style scoped>
.home-dashboard {
  max-inline-size: 1024px;
  margin-inline: auto;
  --home-butter: #fcf0d5;
  --home-apricot: #f9e8df;
  --home-lilac: #f1ebf5;
  --home-sky: #ebf2f4;
  --home-rose-line: #e7cdbc;
  --home-lilac-line: #dfd4e9;
  --home-sky-line: #d6e4e5;
}
.home-intro {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--sp-2);
  min-height: 72px;
  margin-bottom: var(--sp-4);
  padding: 11px clamp(12px, 1.4vw, 18px);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: color-mix(in srgb, var(--home-butter) 70%, var(--card));
}
.home-intro h1 { margin-bottom: 0; font-size: clamp(18px, 5.4vw, 27px); line-height: 1.2; }
.home-intro time {
  display: block;
  margin-top: var(--sp-1);
  color: var(--fg-soft);
  font-size: var(--fs-body);
  line-height: 1.35;
  letter-spacing: 0.02em;
}
.home-intro-art {
  display: block;
  width: clamp(56px, 19vw, 128px);
  height: auto;
  transform: scale(1.1);
  transform-origin: right center;
}
.home-tasks, .home-companions, .home-space, .home-explore { display: grid; gap: var(--sp-4); margin-bottom: var(--sp-4); }
.home-tasks, .home-companions, .home-space { grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr); }
.home-diandian {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(68px, 8.5vw, 116px);
  grid-template-rows: auto 1fr auto;
  align-items: center;
  gap: var(--sp-2) var(--sp-3);
  min-width: 0;
  padding: 14px var(--sp-4);
  border: 1px solid #eadbc2;
  border-radius: var(--r-md);
  background: #fcf2e4;
}
.home-diandian h2 {
  display: flex;
  grid-column: 1 / -1;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-h3);
  line-height: 1.32;
}
.home-diandian h2 svg { width: 17px; height: 17px; flex: none; color: #865d38; }
.home-diandian-uses {
  display: grid;
  gap: var(--sp-2);
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}
.home-diandian-uses li {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr);
  gap: 6px;
  align-items: start;
}
.home-diandian-uses svg { width: 16px; height: 16px; margin-top: 2px; color: var(--primary); }
.home-diandian-uses strong, .home-diandian-uses span { display: block; line-height: 1.4; }
.home-diandian-uses strong { color: var(--primary-strong); font-size: var(--fs-sm); }
.home-diandian-uses span { margin-top: 2px; color: var(--fg-soft); font-size: var(--fs-xs); }
.home-diandian-action {
  display: flex;
  grid-column: 1 / -1;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
  padding-inline: var(--sp-3);
  background: var(--primary-tint);
  color: var(--primary-strong);
  font-weight: 650;
}
.home-diandian-action:hover { background: var(--primary-fill); text-decoration: none; }
.home-diandian-action svg { flex: none; }
.home-diandian-art { display: block; width: 100%; height: auto; max-height: 102px; object-fit: contain; }
.home-today, .home-observation, .home-section, .home-explore-link { min-width: 0; border: 1px solid var(--border); border-radius: var(--r-md); }
.home-today {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(112px, 39%);
  min-height: 204px;
  background: var(--home-butter);
}
.home-today-copy { align-self: center; padding: clamp(12px, 1.6vw, 18px); }
.home-today h2 { font-size: clamp(20px, 2.1vw, 28px); letter-spacing: -0.015em; }
.home-duration, .home-plan-version { margin: 4px 0 0; color: var(--fg-soft); font-size: var(--fs-sm); }
.home-activity-peek { margin-block: 8px; }
.home-activity-peek h3, .home-observation-notes h3 { font-size: var(--fs-sm); }
.home-step-list { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 0; padding: 0; list-style: none; counter-reset: home-steps; }
.home-step-list li {
  counter-increment: home-steps;
  display: inline-flex; align-items: center; gap: 4px;
  padding: 4px 7px; border: 1px solid var(--border); border-radius: 7px;
  background: var(--card); color: var(--fg); font-size: var(--fs-xs);
}
.home-step-list li::before { content: counter(home-steps); color: var(--primary-strong); font-weight: 700; }
.home-today-art, .home-explore-art { position: relative; min-width: 0; overflow: hidden; border-radius: var(--r-sm); }
.home-today-art { margin: 8px 8px 8px 0; }
.home-today-art img, .home-explore-art img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.home-today-art img { object-position: 54% 50%; }
.home-observation, .home-review { display: flex; flex-direction: column; }
.home-observation { padding: clamp(12px, 1.6vw, 16px); background: var(--home-apricot); border-color: var(--home-rose-line); }
.home-module-title { display: flex; align-items: center; gap: 9px; }
.home-module-title h2, .home-explore-heading h2 { font-size: clamp(18px, 2vw, 23px); }
.home-icon {
  width: 41px; height: 41px; flex: none; display: grid; place-items: center;
  border-radius: 10px; background: var(--card); color: var(--primary-strong);
}
.home-observation .home-icon { width: 34px; height: 34px; }
.home-observation-notes { margin: 8px 0 10px; padding: 8px 10px; background: var(--card); border: 1px solid var(--home-rose-line); border-radius: var(--r-sm); }
.home-observation-notes p { margin: 4px 0 0; color: var(--fg-soft); font-size: var(--fs-sm); }
.home-observation-peek { display: grid; gap: 5px; margin: 0; font-size: var(--fs-sm); line-height: 1.5; }
.home-observation-peek > div { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 6px; }
.home-observation-peek dt { color: var(--primary-strong); font-weight: 650; }
.home-observation-peek dd { margin: 0; color: var(--fg-soft); }
.home-recent-link { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 48px; color: var(--fg); }
.home-recent-link time { display: block; font-size: var(--fs-xs); color: var(--muted); }
.home-actions { gap: 6px 12px; }
.home-actions .btn, .home-section-head .btn {
  display: inline-flex; align-items: center; gap: 6px; padding-inline: 10px;
}
.home-observation .home-actions, .home-review .home-actions { margin-top: auto; }
.home-secondary {
  display: inline-flex; gap: 5px; align-items: center; min-height: 44px;
  border-radius: var(--r-sm); color: var(--primary-strong); font-size: var(--fs-sm);
}
.home-section { padding: clamp(13px, 2vw, 20px); background: var(--card); }
.home-plan .home-icon { background: var(--home-butter); }
.home-section-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 9px; }
.home-stack { list-style: none; margin: 0; padding: 0; }
.home-stack li { border-top: 1px solid var(--border); }
.home-goal-link {
  display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: center;
  color: var(--fg); min-height: 55px; padding: 9px 6px; border-radius: var(--r-sm);
  overflow-wrap: anywhere;
}
.home-goal-link:hover, .home-goal-link:focus-visible { background: var(--bg-sunk); text-decoration: none; }
.home-goal-link p { margin: 2px 0 0; color: var(--fg-soft); font-size: var(--fs-xs); }
.home-goal-link svg { color: var(--primary-strong); }
.home-review { background: var(--home-lilac); border-color: var(--home-lilac-line); }
.home-review-counts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; margin: 14px 0 8px; }
.home-review-counts > div { padding: 7px 9px; border: 1px solid var(--home-lilac-line); border-radius: var(--r-sm); background: var(--card); }
.home-review-counts dt { color: var(--fg-soft); font-size: var(--fs-xs); }
.home-review-counts dd { margin: 3px 0 0; color: var(--fg); font-size: var(--fs-h3); font-weight: 650; }
.home-review-note { margin: 3px 0 10px; color: var(--fg-soft); font-size: var(--fs-sm); }
.home-review-focus { margin: 0 0 10px; padding-top: 5px; }
.home-review-focus h3 { margin: 0; font-size: var(--fs-sm); }
.home-review-focus p { margin: 3px 0 0; color: var(--fg-soft); font-size: var(--fs-sm); line-height: 1.55; }
.home-empty { margin: 12px 0 0; }
.home-explore { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.home-explore-link {
  display: grid; grid-template-columns: minmax(76px, 35%) minmax(0, 1fr); color: var(--fg);
  background: var(--home-sky); border-color: var(--home-sky-line); min-height: 112px;
}
.home-explore-link + .home-explore-link { background: var(--home-butter); border-color: var(--border); }
.home-explore-link:hover, .home-explore-link:focus-visible { border-color: var(--primary-line); text-decoration: none; }
.home-explore-art { margin: 6px 0 6px 6px; }
.home-explore-art img { object-position: 50% 62%; }
.home-explore-copy { align-self: center; min-width: 0; padding: 9px 12px; }
.home-explore-heading { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 6px; align-items: center; }
.home-explore-items { display: flex; flex-wrap: wrap; gap: 3px 8px; list-style: none; margin: 6px 0 0; padding: 0; color: var(--fg-soft); font-size: var(--fs-xs); }
.home-more { display: flex; gap: 6px 18px; flex-wrap: wrap; }
@media (max-width: 760px) {
  .home-tasks, .home-companions, .home-space, .home-explore { grid-template-columns: minmax(0, 1fr); gap: 10px; margin-bottom: 10px; }
}
@media (max-width: 500px) {
  .home-intro { margin-bottom: 12px; }
  .home-today { grid-template-columns: minmax(0, 1fr) minmax(82px, 29%); min-height: 0; }
  .home-today-art { align-self: center; aspect-ratio: 1; margin: 0 8px 0 0; }
  .home-module-title { gap: 7px; }
  .home-icon { width: 34px; height: 34px; }
}
</style>
