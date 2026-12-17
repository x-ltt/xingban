<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useDemo } from '../stores/demo';
import Icon from '../ui/Icon.vue';

const store = useDemo();
const plan = computed(() => store.plan);
const goals = computed(() => plan.value.goals);
const selectedId = ref('');
const selectedGoal = computed(
  () =>
    goals.value.find((goal) => goal.id === selectedId.value) ??
    goals.value.find((goal) => goal.state === 'active') ??
    goals.value[0],
);
const latestObservation = computed(() => {
  const goal = selectedGoal.value;
  if (!goal) return;

  return store
    .observationsForGoal(goal.id)
    .filter(
      (observation) =>
        observation.childId === store.child.id &&
        observation.planId === plan.value.planId &&
        observation.planVersion === plan.value.version,
    )
    .sort(
      (a, b) => b.observedAt.localeCompare(a.observedAt) || (b.savedAt ?? '').localeCompare(a.savedAt ?? ''),
    )[0];
});
</script>

<template>
  <div class="collab-page">
    <header class="collab-intro">
      <div>
        <h1>家校社协作</h1>
        <p>从一个支持目标开始，商量在不同地方怎么帮孩子。</p>
      </div>
      <img src="/knowledge/scene-teacher.webp" alt="" width="1448" height="1086" />
    </header>

    <div class="collab-board">
      <section class="collab-section" aria-labelledby="collab-goals-title">
        <div class="collab-section-head">
          <h2 id="collab-goals-title">共同目标</h2>
          <RouterLink to="/plan" class="collab-link" data-pet-avoid>
            看支持计划 <Icon name="arrow" :size="16" />
          </RouterLink>
        </div>
        <div v-if="goals.length" class="collab-goals" role="radiogroup" aria-labelledby="collab-goals-title">
          <label v-for="goal in goals" :key="goal.id" class="collab-goal" data-pet-avoid>
            <input
              type="radio"
              name="collab-goal"
              :value="goal.id"
              :checked="selectedGoal?.id === goal.id"
              @change="selectedId = goal.id"
            />
            <span>
              <span class="collab-goal-title">
                <strong>{{ goal.title }}</strong>
                <span v-if="goal.state !== 'active'" class="collab-goal-state">{{
                  goal.state === 'paused' ? '暂停中' : '已结束'
                }}</span>
              </span>
              <span v-if="goal.observable" class="collab-goal-detail">{{ goal.observable }}</span>
            </span>
          </label>
        </div>
        <p v-else class="collab-help">可以先到支持计划里选一件想和孩子一起练的事。</p>
      </section>

      <section class="collab-section" aria-labelledby="collab-scenes-title">
        <div class="collab-section-head">
          <h2 id="collab-scenes-title">三个场景怎么帮</h2>
          <RouterLink to="/records" class="collab-link" data-pet-avoid>
            看生活记录 <Icon name="arrow" :size="16" />
          </RouterLink>
        </div>
        <ul class="collab-scenes">
          <li class="collab-scene scene-family">
            <span class="collab-scene-icon"><Icon name="home" :size="19" /></span>
            <div>
              <h3>家庭 · 计划里的做法</h3>
              <p aria-live="polite">
                {{
                  selectedGoal?.adultResponse ||
                  selectedGoal?.supports ||
                  '从孩子熟悉的小事开始，记下当时哪种帮助用得上。'
                }}
              </p>
            </div>
          </li>
          <li class="collab-scene scene-school">
            <span class="collab-scene-icon"><Icon name="course" :size="19" /></span>
            <div>
              <h3>学校 · 和老师商量</h3>
              <p>在课堂或课间找一个合适的环节，问问家里的提示方式在班里用起来方不方便。</p>
            </div>
          </li>
          <li class="collab-scene scene-community">
            <span class="collab-scene-icon"><Icon name="collab" :size="19" /></span>
            <div>
              <h3>社区 · 和活动伙伴商量</h3>
              <p>选一次孩子熟悉的活动，约好谁来提示或回应，结束后交流一下孩子做了什么。</p>
            </div>
          </li>
        </ul>
        <p v-if="selectedGoal?.observeHow" class="collab-observe-note">
          <Icon name="record" :size="16" />
          <span><strong>这次可以记</strong>{{ selectedGoal.observeHow }}</span>
        </p>
      </section>

      <section class="collab-section collab-invite" aria-labelledby="collab-invite-title">
        <div class="collab-section-head">
          <h2 id="collab-invite-title">准备一次沟通</h2>
          <span class="collab-status">当前协作者 · 暂未添加</span>
        </div>
        <div v-if="selectedGoal" class="collab-example">
          <h3>开口示例</h3>
          <blockquote>
            您好，想跟您聊聊孩子的「{{ selectedGoal.title }}」这个目标。能一起选个合适的场合试一次吗？
          </blockquote>
        </div>
        <p v-else class="collab-help">选好目标后，可以带着家里做过的一次尝试，和老师或活动伙伴约个时间聊。</p>
        <details v-if="store.collabMembers.length" class="collab-examples">
          <summary data-pet-avoid>看三方分工示例</summary>
          <ul>
            <li v-for="member in store.collabMembers" :key="member.id">
              <strong>{{ member.role }} · {{ member.scene }}</strong>
              <span>{{ member.focus.replace(/；目前无资料。?$/, '。') }}</span>
            </li>
          </ul>
        </details>
      </section>

      <section class="collab-section collab-share" aria-labelledby="collab-share-title">
        <div class="collab-section-head">
          <h2 id="collab-share-title">阶段回顾与共享</h2>
          <span v-if="selectedGoal" class="collab-status">支持计划第 {{ plan.version }} 版</span>
        </div>
        <dl class="collab-scope">
          <div>
            <dt>可以一起看</dt>
            <dd>孩子的目标、支持做法和阶段回顾摘要，带上版本、记录日期和来源。</dd>
          </div>
          <div>
            <dt>留在家长端</dt>
            <dd>问卷原始作答、家长的私人感受和诊断附件。</dd>
          </div>
          <div v-if="latestObservation">
            <dt>最近一次观察</dt>
            <dd>
              <RouterLink
                :to="{ name: 'record-detail', params: { id: latestObservation.id } }"
                data-pet-avoid
              >
                <time :datetime="latestObservation.observedAt">{{ latestObservation.observedAt }}</time>
                <span v-if="latestObservation.scene"> · {{ latestObservation.scene }}</span>
              </RouterLink>
            </dd>
          </div>
        </dl>
        <RouterLink :to="{ name: 'r3' }" class="btn primary collab-report" data-pet-avoid>
          查看阶段回顾 <Icon name="arrow" :size="16" />
        </RouterLink>
      </section>
    </div>
  </div>
</template>

<style scoped>
.collab-page {
  max-inline-size: 1060px;
  margin-inline: auto;
  container: collaboration / inline-size;
}
.collab-intro {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(74px, 16vw, 188px);
  align-items: center;
  gap: var(--sp-3);
  margin-bottom: var(--sp-4);
  padding: 10px 12px 10px var(--sp-4);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--primary-tint);
}
.collab-intro h1 {
  font-size: clamp(23px, 2.3vw, 30px);
}
.collab-intro p {
  margin: 4px 0 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.5;
}
.collab-intro img {
  display: block;
  width: 100%;
  height: 82px;
  object-fit: cover;
  object-position: 50% 38%;
  border-radius: var(--r-sm);
}
.collab-board {
  display: grid;
  grid-template-columns: minmax(0, 0.93fr) minmax(0, 1.07fr);
  align-items: start;
  gap: var(--sp-4);
}
.collab-section {
  min-width: 0;
  padding: calc(var(--sp-4) * var(--density-space, 1));
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
  overflow-wrap: anywhere;
}
.collab-section-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 12px;
  margin-bottom: var(--sp-2);
}
.collab-section h2 {
  font-size: clamp(20px, 2.05vw, 24px);
}
.collab-link,
.collab-report {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.collab-link {
  min-height: 44px;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 650;
}
.collab-link svg,
.collab-report svg {
  flex: none;
}
.collab-goals,
.collab-scenes {
  display: grid;
  gap: var(--sp-2);
}
.collab-goal {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: 10px;
  padding: var(--density-row, 10px) var(--sp-3);
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  cursor: pointer;
}
.collab-goal:hover {
  background: var(--bg-sunk);
}
.collab-goal:has(input:checked) {
  border-color: var(--primary-line);
  background: var(--primary-tint);
}
.collab-goal:focus-within {
  outline: 2px solid var(--primary-line);
  outline-offset: 2px;
}
.collab-goal input {
  inline-size: 17px;
  block-size: 17px;
  margin: 4px 0 0;
  accent-color: var(--primary);
}
.collab-goal-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  line-height: 1.4;
}
.collab-goal-state,
.collab-status {
  color: var(--fg-soft);
  font-size: var(--fs-xs);
}
.collab-goal-detail,
.collab-help {
  display: block;
  margin-top: 4px;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  font-weight: 400;
  line-height: 1.55;
}
.collab-scenes {
  margin: 0;
  padding: 0;
  list-style: none;
}
.collab-scene {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: var(--sp-2);
  padding: var(--density-row, 10px) var(--sp-3);
  border-radius: var(--r-sm);
}
.scene-family {
  background: var(--primary-tint);
}
.scene-school {
  background: color-mix(in srgb, var(--accent) 58%, var(--card));
}
.scene-community {
  background: color-mix(in srgb, var(--info-tint) 70%, var(--card));
}
.collab-scene-icon {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: var(--r-sm);
  background: var(--card);
  color: var(--primary-strong);
}
.collab-scene h3,
.collab-example h3 {
  font-size: var(--fs-body);
}
.collab-scene p {
  margin: 3px 0 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.55;
}
.collab-observe-note {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: 6px;
  margin: var(--sp-2) 0 0;
  padding: var(--sp-2) 0 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.5;
}
.collab-observe-note svg {
  margin-top: 2px;
  color: var(--primary);
}
.collab-observe-note strong {
  margin-inline-end: 6px;
  color: var(--primary-strong);
}
.collab-invite {
  background: color-mix(in srgb, var(--accent) 32%, var(--card));
}
.collab-example {
  margin-top: var(--sp-3);
  padding: var(--sp-3);
  border-radius: var(--r-sm);
  background: var(--card);
}
.collab-example blockquote {
  margin: 4px 0 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  line-height: 1.6;
}
.collab-examples {
  margin-top: var(--sp-2);
}
.collab-examples summary {
  min-height: 44px;
  padding-block: 10px;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 650;
  cursor: pointer;
}
.collab-examples summary:focus-visible {
  outline: 2px solid var(--primary-line);
  outline-offset: 2px;
}
.collab-examples ul {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.collab-examples li {
  display: grid;
  gap: 2px;
  padding: 8px 0 0;
  border-top: 1px solid var(--border);
  font-size: var(--fs-sm);
}
.collab-examples li span {
  color: var(--fg-soft);
}
.collab-share {
  background: color-mix(in srgb, var(--primary-tint) 44%, var(--card));
}
.collab-scope {
  margin: var(--sp-2) 0 var(--sp-3);
}
.collab-scope > div {
  display: grid;
  grid-template-columns: minmax(5em, max-content) minmax(0, 1fr);
  gap: 3px var(--sp-3);
  padding: var(--density-row, 10px) 0;
  border-bottom: 1px solid var(--border);
  font-size: var(--fs-sm);
  line-height: 1.5;
}
.collab-scope dt {
  font-weight: 650;
  color: var(--primary-strong);
}
.collab-scope dd {
  margin: 0;
  color: var(--fg-soft);
}
.collab-scope dd a {
  text-decoration: underline;
  text-underline-offset: 3px;
}

@container collaboration (max-width: 760px) {
  .collab-board {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--sp-3);
  }
}
@container collaboration (max-width: 410px) {
  .collab-intro {
    margin-bottom: var(--sp-3);
    padding-inline: var(--sp-3);
  }
  .collab-intro img {
    height: 70px;
  }
  .collab-section-head {
    align-items: baseline;
  }
  .collab-scope > div {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
