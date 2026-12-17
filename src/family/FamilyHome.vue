<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import ChoiceStarter from './ChoiceStarter.vue';
import type { QuickChoice } from './choicePrompt';
import { homeFocus } from './preferences';
import Icon from '../ui/Icon.vue';
import { cardByCode, PLAN_ACTIVITY_ART } from '../data/courses';
import { projectChild } from './cards';
import { images, type Card, kindLabels, lastVersions, type FamilyData, type LifeEvent } from './model';

const props = defineProps<{
  busy: boolean;
  interrupted: boolean;
  data: FamilyData | null;
  priority?: Card;
  latest?: LifeEvent;
  date: string;
  empty: boolean;
  pet: boolean;
}>();
const minimal = defineModel<boolean>('minimal', { required: true });
const showActivity = ref(false);
watch(
  () => props.priority?.id,
  () => {
    showActivity.value = false;
  },
);
const preview = computed(() => (props.priority ? projectChild(props.priority) : undefined));
defineEmits<{
  choose: [QuickChoice];
  present: [card: Card];
  edit: [card: Card];
  change: [];
  express: [];
  words: [];
  routine: [Card];
  daily: [];
  quick: [];
  assist: [];
  plans: [];
  record: [string];
}>();
const plans = computed(() =>
  lastVersions(
    props.data?.plans ?? [],
    (p) => p.planId,
    (p) => p.version,
  ).reverse(),
);
const activity = computed(() => {
  const selected = cardByCode(props.data?.favoriteCourse || '');
  return selected?.presentation ? selected : cardByCode('C02-A01')!;
});
const routine = computed(
  () =>
    lastVersions(
      props.data?.cards ?? [],
      (c) => c.seriesId,
      (c) => c.version,
    )
      .filter((c) => c.kind === 'daily' && c.day <= props.date)
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt))[0],
);
const recentScenes = computed(() => {
  const scenes = new Map<string, LifeEvent>();
  for (const event of props.data?.events ?? []) {
    if (event.scene) scenes.set(event.scene, event);
  }
  return [...scenes.values()].sort((a, b) => b.savedAt.localeCompare(a.savedAt)).slice(0, 6);
});
const first = computed(() => (homeFocus.value === 'express' ? 'express' : 'change'));
const courseFirst = computed(() => !minimal.value && (homeFocus.value === 'activity' || !!props.priority));
const opened = ref(false);
const starterByDefault = computed(() => !props.data && homeFocus.value === 'change' && !props.priority);
const showStarter = computed(
  () => !minimal.value && !props.interrupted && (opened.value || starterByDefault.value),
);
const dateLabel = computed(() => {
  const day = new Date(props.date + 'T12:00:00');
  const date = day.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' });
  return date + '　' + day.toLocaleDateString('zh-CN', { weekday: 'short' });
});
</script>

<template>
  <div class="home-dashboard ty-home" :class="{ simple: minimal }">
    <header class="ty-welcome" :class="{ 'start-here': showStarter }">
      <img class="coast" src="/town/coast.webp" alt="" width="1983" height="793" fetchpriority="high" />
      <ChoiceStarter v-if="showStarter" :busy="busy" @show="$emit('choose', $event)">
        <time :datetime="date"><Icon name="clock" :size="16" />{{ dateLabel }}</time>
      </ChoiceStarter>
      <div v-else class="welcome-copy">
        <time :datetime="date"><Icon name="clock" :size="16" />{{ dateLabel }}</time>
        <h1 tabindex="-1">今天想做什么？</h1>
      </div>
    </header>
    <slot />
    <div class="front" :class="{ 'course-first': courseFirst }">
      <section class="tools" aria-label="情境沟通">
        <div class="tool-heading">
          <h2 v-if="showStarter">常用工具</h2>
          <h2 v-else>{{ first === 'express' ? '想说什么，指给我看' : '把今天的变化讲给孩子听' }}</h2>
          <RouterLink v-if="!minimal" to="/family/island" class="visit change">
            <span class="scenery" aria-hidden="true"></span>去小岛玩
          </RouterLink>
        </div>
        <p v-if="!showStarter" class="home-duration">
          {{
            first === 'express'
              ? '用图和短句表达需要，也可以说不。'
              : '写一句新安排，做成孩子能看、能回应的提示卡。'
          }}
        </p>
        <div class="shortcuts">
          <button v-if="first === 'express'" class="speak primary" @click="$emit('express')">
            <Icon name="knowledge" />我想说
          </button>
          <button
            class="change"
            :class="{ primary: first === 'change' && !showStarter }"
            @click="$emit('change')"
          >
            <Icon name="plan" />安排变了
          </button>
          <button v-if="first !== 'express'" class="speak" @click="$emit('express')">
            <Icon name="knowledge" />我想说
          </button>
          <button class="routine" @click="$emit('daily')"><Icon name="home" />做件日常小事</button>
          <button v-if="!minimal" class="note" @click="$emit('quick')"><Icon name="edit" />记一句</button>
        </div>

        <!-- Keep the same space while the local family store is opening. -->
        <p v-if="!data && !minimal" class="home-duration intro-hint">
          {{
            empty
              ? '先用一张临时卡。需要留下资料时，再设置成人口令。'
              : '先用一张临时卡。卡片内容不会自动存入家庭资料中。'
          }}
        </p>
      </section>
      <section v-if="!minimal" class="home-today">
        <template v-if="priority && preview && !showActivity">
          <div
            class="home-today-copy"
            :class="{ 'full-change': !preview.showPictures || !images[preview.image].url }"
          >
            <h2>今天还可以用</h2>
            <p v-if="priority.title !== '安排变了'" class="home-duration">{{ priority.title }}</p>
            <div class="change-lines">
              <p v-for="(line, index) in preview.lines" :key="index">{{ line }}</p>
            </div>
            <div class="home-actions">
              <button class="btn primary" @click="$emit('present', priority)">再次出示</button>
              <button class="home-secondary" @click="$emit('edit', priority)">修改这次安排</button>
              <button class="home-secondary ghost" @click="showActivity = true">看今天的活动</button>
            </div>
          </div>
          <div v-if="preview.showPictures && images[preview.image].url" class="home-today-art">
            <img :src="images[preview.image].url" alt="" />
          </div>
        </template>
        <template v-else>
          <div class="home-today-copy">
            <h2>{{ activity.title }}</h2>
            <p class="home-duration">{{ activity.minutes }}</p>
            <div class="home-activity-peek">
              <h3>先看看前几步</h3>
              <ol class="home-step-list">
                <li v-for="step in activity.steps.slice(0, 3)" :key="step.n">{{ step.title }}</li>
              </ol>
            </div>
            <div class="home-actions">
              <RouterLink
                class="btn"
                :class="{ primary: courseFirst }"
                :to="{ path: '/family/courses', query: { code: activity.code } }"
                >开始今天的活动</RouterLink
              >
              <RouterLink class="home-secondary" to="/family/courses">换个活动</RouterLink>
              <button v-if="priority" class="home-secondary" @click="showActivity = false">回到变化卡</button>
            </div>
          </div>
          <div class="home-today-art">
            <img :src="activity.presentation?.cover || PLAN_ACTIVITY_ART[activity.code]" alt="" />
          </div>
        </template>
      </section>
      <section v-if="!minimal" class="home-observation">
        <div class="home-module-title">
          <span class="home-icon"><Icon name="record" /></span>
          <h2>生活观察</h2>
        </div>
        <div class="home-observation-notes">
          <template v-if="latest">
            <h3>最近一次 · {{ latest.day }}</h3>
            <a class="home-recent-link" href="#/family/records" @click.prevent="$emit('record', latest.id)"
              >{{ latest.scene || kindLabels[latest.kind] }} <Icon name="arrow"
            /></a>
          </template>
          <dl v-else class="home-observation-peek">
            <div>
              <dt>留意</dt>
              <dd>
                {{
                  plans.find((p) => p.activity === activity.title)?.observable ||
                  (activity.code === 'C02-A01'
                    ? '出门前，孩子选了什么？哪一步想自己做，哪一步需要帮忙？'
                    : activity.observeItems[0]?.how || activity.goal)
                }}
              </dd>
            </div>
            <div>
              <dt>怎么记</dt>
              <dd>记下孩子说了什么或做了什么，你是怎么回应的。</dd>
            </div>
          </dl>
        </div>
        <div class="home-actions">
          <RouterLink class="home-secondary" to="/family/records">回看记录</RouterLink>
        </div>
      </section>
      <section class="extras" aria-label="常用设置和清单">
        <div class="quick-links">
          <label class="ty-check"><input v-model="minimal" type="checkbox" />今天只用卡片</label>
          <button
            v-if="!minimal && !interrupted && !starterByDefault"
            class="ghost"
            :aria-expanded="opened"
            @click="opened = !opened"
          >
            {{ opened ? '收起选择题' : '让孩子选一选' }}
          </button>
          <button v-if="!minimal" class="ghost" @click="$emit('words')">编辑常用表达</button>
          <RouterLink v-if="!minimal" to="/family/island?view=list" class="home-secondary"
            >生活清单</RouterLink
          >
          <RouterLink v-if="!minimal" to="/family/studio" class="home-secondary">生活预演与作品夹</RouterLink>
          <button v-if="!minimal && routine" class="ghost" @click="$emit('routine', routine)">
            再用清单 · {{ routine.title }}
          </button>
        </div>
        <button v-if="!minimal && pet" class="ghost companion" @click="$emit('assist')">
          <img src="/media/diandian-star.webp" alt="" width="32" height="32" />
          找点点帮忙
        </button>
      </section>
    </div>
    <template v-if="!minimal">
      <section v-if="recentScenes.length" class="scenes">
        <h2>最近记录的情境</h2>
        <a
          v-for="event in recentScenes"
          :key="event.id"
          href="#/family/records"
          @click.prevent="$emit('record', event.id)"
          >{{ event.scene }}</a
        >
      </section>
      <section class="home-space" aria-label="家庭支持">
        <div class="home-section home-plan">
          <div class="home-section-head">
            <div class="home-module-title">
              <span class="home-icon"><Icon name="plan" /></span>
              <h2>孩子的支持计划</h2>
            </div>
            <RouterLink class="btn" aria-label="家庭支持计划" to="/family/plans" @click="$emit('plans')"
              >打开计划</RouterLink
            >
          </div>
          <ul v-if="plans.length" class="home-stack">
            <li v-for="p in plans.slice(0, 3)" :key="p.id">
              <RouterLink class="home-goal-link" to="/family/plans" @click="$emit('plans')">
                <div>
                  <strong>{{ p.title }}</strong>
                  <p>{{ p.observable }}</p>
                </div>
                <Icon name="arrow" />
              </RouterLink>
            </li>
          </ul>
          <p v-else class="home-review-note">选一件日常小事，约定在哪一步帮忙。</p>
          <div class="home-actions">
            <RouterLink class="home-secondary" to="/family/profile"
              ><Icon name="profile" />孩子档案与评估</RouterLink
            >
            <RouterLink class="home-secondary" to="/family/privacy"
              ><Icon name="gear" />家庭资料与备份</RouterLink
            >
          </div>
        </div>
        <div class="home-section home-review">
          <div class="home-module-title">
            <span class="home-icon"><Icon name="chart" /></span>
            <h2>阶段回顾</h2>
          </div>
          <dl v-if="data?.events.length" class="home-review-counts">
            <div>
              <dt>生活记录</dt>
              <dd>{{ data.events.length }} 条</dd>
            </div>
            <div>
              <dt>其中正式观察</dt>
              <dd>{{ data.observations.length }} 条</dd>
            </div>
          </dl>
          <p v-else class="home-review-note">这里可以对照过去的记录，整理一页家庭摘要。</p>
          <div class="home-actions">
            <RouterLink class="btn primary" to="/family/review">生活回顾</RouterLink>
            <RouterLink class="home-secondary" to="/family/handoff">准备交接卡</RouterLink>
          </div>
        </div>
      </section>
      <section class="home-explore">
        <RouterLink
          v-for="space in [
            {
              path: 'island',
              name: '童屿小岛',
              icon: 'star',
              art: '/town/city.webp',
              items: ['情境故事', '游戏工坊', '随时表达'],
            },
            {
              path: 'support',
              name: '家长支持',
              icon: 'support',
              art: '/media/caregiver-quiet-nook.png',
              items: ['关注当下', '音乐放松', '记录此刻'],
            },
          ]"
          :key="space.path"
          :to="'/family/' + space.path"
          class="home-explore-link"
        >
          <div class="home-explore-art"><img :src="space.art" alt="" /></div>
          <div class="home-explore-copy">
            <div class="home-explore-heading">
              <Icon :name="space.icon" />
              <h2>{{ space.name }}</h2>
              <Icon name="arrow" />
            </div>
            <ul class="home-explore-items">
              <li v-for="item in space.items" :key="item">{{ item }}</li>
            </ul>
          </div>
        </RouterLink>
      </section>
      <div class="home-more">
        <RouterLink class="home-secondary" to="/family/knowledge"
          ><Icon name="knowledge" />科普与交流</RouterLink
        >
        <RouterLink class="home-secondary" to="/demo">打开合成演示</RouterLink>
      </div>
    </template>
  </div>
</template>

<style scoped src="../views/home.css"></style>
<style scoped>
.ty-home {
  --home-butter: #fbf0da;
  --home-apricot: var(--card);
  --home-rose-line: var(--border);
  --home-lilac: var(--card);
  --home-lilac-line: var(--border);
}
.ty-welcome {
  background: #fdf1dd;
  position: relative;
  isolation: isolate;
  padding: 22px clamp(20px, 3vw, 36px);
  border-radius: 22px;
  margin-bottom: 18px;
  overflow: hidden;
}
.coast {
  position: absolute;
  inset: 0 0 0 auto;
  width: 64%;
  height: 100%;
  object-fit: cover;
  object-position: 66% center;
  mask-image: linear-gradient(to right, transparent, black 28%);
  z-index: -1;
}
.ty-welcome:has(.editing) .coast {
  display: none;
}
.ty-welcome time {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: var(--fs-sm);
  font-weight: 550;
  line-height: 1.5;
  color: var(--fg-soft);
  margin-bottom: 8px;
}
.welcome-copy {
  padding-block: 6px;
}
.welcome-copy h1 {
  font-size: clamp(1.25rem, 2.5vw, 1.7rem);
  text-wrap: balance;
}
.ty-welcome:not(.start-here) .coast {
  width: 52%;
  object-position: 60% 32%;
}
.home-dashboard .home-observation-notes {
  border: 0;
  padding: 0;
  margin: 10px 0 6px;
}
.home-dashboard .home-observation-peek {
  gap: 9px;
}
.home-dashboard .home-observation .home-icon {
  background: var(--primary-tint);
}
.home-dashboard .home-today-art {
  margin: 0;
  border-radius: 0 var(--r-md) var(--r-md) 0;
}
.home-dashboard .home-today h2 {
  font-size: clamp(1.2rem, 2vw, 1.5rem);
}
.home-dashboard .home-observation h2 {
  font-size: 1.22rem;
}
@media (max-width: 1000px) {
  .ty-welcome {
    padding: 19px 22px;
  }
  .coast {
    width: 62%;
  }
}
@media (max-width: 840px) {
  .coast {
    width: 56%;
    object-position: 68% center;
  }
}
@media (max-width: 680px) {
  .ty-welcome {
    padding: 16px;
    margin-bottom: 10px;
    border-radius: 18px;
  }
  .ty-welcome time {
    margin-bottom: 5px;
  }
  .ty-welcome .coast {
    width: 52%;
    height: clamp(117px, 34vw, 148px);
    object-position: 74% center;
    mask-image:
      linear-gradient(to right, transparent 6%, black 37%), linear-gradient(to top, transparent, black 31%);
    mask-composite: intersect;
  }
  .ty-welcome:not(.start-here) .coast {
    width: 40%;
    height: 100%;
    object-position: 72% center;
    mask-image: linear-gradient(to right, transparent, black 40%);
  }
  .welcome-copy h1 {
    max-width: 72%;
    font-size: clamp(1.04rem, 4.8vw, 1.37rem);
  }
}
@media (max-width: 360px) {
  .ty-welcome {
    padding: 12px;
  }
  .ty-welcome .coast {
    width: 51%;
    height: 112px;
  }
  .ty-welcome time {
    font-size: 14px;
  }
  .ty-welcome:not(.start-here) .coast {
    width: 37%;
  }
}
.front {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: var(--sp-4);
  margin-block-end: var(--sp-4);
}
.simple .front,
.tools:last-child {
  grid-column: 1/-1;
}
.simple .front {
  grid-template-columns: 1fr;
}
.home-dashboard .home-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  margin-top: auto;
}
.home-dashboard .home-duration {
  margin: 5px 0;
}
.home-dashboard .full-change {
  grid-column: 1/-1;
}
.home-dashboard .change-lines {
  margin-block: 8px 12px;
}
.home-dashboard .change-lines p {
  display: inline;
  line-height: 1.7;
}
.home-dashboard .home-review-note {
  margin-block: 10px;
  line-height: 1.7;
}
.home-dashboard .home-activity-peek {
  margin-block: 10px;
}
.home-dashboard .home-secondary {
  font-weight: 550;
}
.home-dashboard .home-step-list li {
  max-width: 100%;
}
.tools {
  grid-column: 1/-1;
  min-width: 0;
}
.tool-heading {
  display: flex;
  align-items: center;
  gap: 6px 12px;
  flex-wrap: wrap;
  justify-content: space-between;
}
.tool-heading h2 {
  font-size: 1.24rem;
  line-height: 1.4;
}
.visit {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 46px;
  font-weight: 650;
}
.visit span {
  width: 58px;
}
.quick-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 18px;
  margin-top: 0;
}
.quick-links button {
  font-size: var(--fs-sm);
  padding: 3px;
  overflow-wrap: anywhere;
}
.extras .ty-check {
  margin: 0;
  font-size: var(--fs-sm);
  min-height: 44px;
}
.tools .intro-hint {
  margin: 10px 0 4px;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  text-wrap: pretty;
}
.shortcuts {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin-top: 8px;
  gap: 1px;
  padding: 1px;
  border-radius: var(--r-md);
  background: var(--border);
}
.simple .shortcuts {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.shortcuts button {
  justify-content: center;
  padding: 10px 6px;
  min-height: 62px;
  font-size: var(--fs-body);
  font-weight: 600;
  border: 0;
  border-radius: 0;
  background: var(--card);
}
.shortcuts button:first-child {
  border-radius: var(--r-md) 0 0 var(--r-md);
}
.shortcuts button:last-child {
  border-radius: 0 var(--r-md) var(--r-md) 0;
}
.shortcuts button:hover {
  background: var(--primary-tint);
}
.shortcuts button:focus-visible {
  position: relative;
  z-index: 1;
}
.shortcuts button.primary {
  background: var(--primary);
  color: white;
}
.shortcuts button.primary:hover {
  background: var(--primary-strong);
}
.shortcuts button svg {
  width: 22px;
  height: 22px;
  color: var(--primary);
}
.shortcuts button.primary svg {
  color: inherit;
}
.extras {
  grid-column: 1/-1;
  display: flex;
  flex-wrap: wrap;
  gap: 0 24px;
  justify-content: space-between;
  align-items: center;
  padding: 4px 0;
}
.extras .companion {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 4px;
}
.extras .quick-links a {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
}
.course-first .home-today {
  grid-row: 1;
  grid-column: 1;
}
.course-first .home-observation {
  grid-row: 1;
  grid-column: 2;
}

.scenes {
  display: flex;
  align-items: center;
  gap: 8px 20px;
  flex-wrap: wrap;
  margin-block: 0 16px;
  padding: 8px;
}
.scenes h2 {
  font-size: 1rem;
}
.scenes a {
  max-width: 100%;
  text-decoration: underline;
  text-underline-offset: 4px;
}
@media (max-width: 760px) {
  .front {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
    margin-bottom: 10px;
  }
  .course-first .home-observation {
    grid-row: auto;
    grid-column: 1;
  }
  .tool-heading {
    gap: 4px;
  }
  .tool-heading h2 {
    font-size: 1.06rem;
  }
  .visit {
    font-size: 0.9rem;
    gap: 3px;
  }
  .visit span {
    width: 44px;
  }
  .quick-links {
    gap: 0 12px;
    justify-content: space-between;
  }
  .shortcuts,
  .simple .shortcuts {
    grid-template-columns: 1fr 1fr;
    margin-top: 5px;
  }
  .shortcuts button {
    font-size: max(0.94rem, var(--fs-sm));
    min-height: 56px;
    padding: 8px 4px;
  }
  .shortcuts button:first-child {
    border-radius: var(--r-md) 0 0;
  }
  .shortcuts button:nth-child(2) {
    border-radius: 0 var(--r-md) 0 0;
  }
  .shortcuts button:nth-child(3) {
    border-radius: 0 0 0 var(--r-md);
  }
  .shortcuts button:last-child {
    border-radius: 0 0 var(--r-md);
  }
  .simple .shortcuts button:last-child {
    grid-column: 1/-1;
    border-radius: 0 0 var(--r-md) var(--r-md);
  }
  .home-dashboard .home-today {
    min-height: 0;
  }
}
@media (max-width: 500px) {
  .home-dashboard .home-today-art {
    margin: 0;
  }
  .home-dashboard .home-observation-notes {
    margin: 6px 0 0;
  }
  .home-dashboard .home-activity-peek {
    display: none;
  }
  .home-dashboard .home-today-copy {
    padding: 11px;
  }
  .home-dashboard .home-duration {
    font-size: 13px;
  }
  .home-dashboard .home-actions {
    gap: 4px 8px;
  }
  .home-dashboard .home-actions .btn {
    padding-inline: 8px;
    font-size: 14px;
  }
  .home-today .home-secondary {
    font-size: 14px;
  }
  .home-today .btn svg {
    display: none;
  }
  .home-dashboard .home-today h2 {
    font-size: 20px;
  }
  .home-today .home-duration {
    line-height: 1.4;
  }
}
@media (max-width: 360px) {
  .tool-heading h2 {
    font-size: 1rem;
  }
  .visit span {
    width: 32px;
  }
  .visit {
    font-size: 0.86rem;
  }
}
@media (max-width: 420px) {
  :global(html[data-contrast='high'] .ty-welcome.start-here .coast) {
    mask-image: none;
    display: none;
  }
}
</style>
