<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { cardByCode, CHILD_COURSE_CARDS, PARENT_COURSE_LINE_ID, PLAN_ACTIVITY_ART } from '../data/courses';
import { useDemo } from '../stores/demo';
import Icon from '../ui/Icon.vue';
import CourseVideoShelf from '../components/CourseVideoShelf.vue';

const store = useDemo();
const plannedPractices = computed(() =>
  (store.plan?.goals ?? [])
    .filter((goal) => goal.state === 'active')
    .flatMap((goal) => {
      const activity = (goal.activityCodes ?? [])
        .map(cardByCode)
        .find((card) => card && card.lineId !== PARENT_COURSE_LINE_ID);
      return activity ? [{ goal, activity }] : [];
    }),
);

const supportGroups = [
  {
    id: 'C01',
    title: '游戏互动与沟通',
    description: '搭轨道、借彩笔、邀请同伴，用图卡、手势或说话练习表达选择和求助。',
    image: '/town/train.webp',
  },
  {
    id: 'C02',
    title: '生活练习与顺序图卡',
    description: '把出门、回家、睡前的事排成图卡，照着图知道下一步，也能带到家里接着做。',
    image: '/town/bag.webp',
  },
  {
    id: 'C03',
    title: '音乐与节奏互动',
    description: '孩子先拍，点点或家人接一段。也可以关掉声音，用亮点或画画来轮流。',
    image: '/media/tambourine-painted.png',
  },
  {
    id: 'C04',
    title: '情绪与感官支持',
    description: '遇到太吵、等得累或安排变了，练习提出暂停、换位置，或请熟悉的人陪一下。',
    image: '/town/quiet.webp',
  },
].map((group) => ({
  ...group,
  cards: CHILD_COURSE_CARDS.filter((card) => card.lineId === group.id).sort((first, second) =>
    first.code.localeCompare(second.code),
  ),
}));
</script>

<template>
  <div class="courses-page">
    <header class="courses-heading">
      <h1>课程与活动</h1>
      <RouterLink :to="{ name: 'town-library' }" class="btn course-link town-entry" data-pet-avoid>
        <Icon name="star" :size="18" /> 打开小城活动库
      </RouterLink>
    </header>

    <CourseVideoShelf />

    <section class="support-overview" aria-labelledby="classified-activities-title">
      <header class="support-heading">
        <h2 id="classified-activities-title">星伴的支持练习</h2>
        <RouterLink :to="{ name: 'course-guides' }" class="support-link" data-pet-avoid>
          <Icon name="course" :size="17" /> 全部陪伴步骤
        </RouterLink>
      </header>

      <section class="plan-practice" aria-labelledby="plan-practice-title">
        <header class="plan-practice-heading">
          <div class="plan-practice-intro" data-pet-avoid>
            <h3 id="plan-practice-title">跟着孩子的计划练</h3>
            <p v-if="plannedPractices.length">
              选一个正在练的目标，做配套活动。练完可以把生活观察记回这个目标，回顾时一起看。
            </p>
            <p v-else>想跟着目标练时，可以在孩子的支持计划里选好活动。</p>
          </div>
          <RouterLink :to="{ name: 'plan' }" class="support-link plan-practice-link" data-pet-avoid>
            <Icon name="plan" :size="17" /> 看支持计划
          </RouterLink>
        </header>
        <ul v-if="plannedPractices.length" class="planned-goals">
          <li v-for="{ goal, activity } in plannedPractices" :key="goal.id" class="planned-goal">
            <img
              :src="PLAN_ACTIVITY_ART[activity.code] ?? activity.presentation?.cover ?? '/town/city.webp'"
              alt=""
              width="76"
              height="68"
              loading="lazy"
            />
            <div>
              <h4 :id="'planned-goal-' + goal.id" data-pet-avoid>{{ goal.title }}</h4>
              <RouterLink
                :to="{
                  name: 'course-run',
                  params: { code: activity.code },
                  query: { goalId: goal.id, planVersion: String(store.plan.version) },
                }"
                class="planned-activity"
                :aria-label="'开始练习「' + activity.title + '」'"
                :aria-describedby="'planned-goal-' + goal.id"
                data-pet-avoid
              >
                <Icon name="play" :size="15" /> {{ activity.title }}
              </RouterLink>
            </div>
          </li>
        </ul>
      </section>

      <div class="support-grid">
        <article
          v-for="group in supportGroups"
          :key="group.id"
          :data-line="group.id"
          class="support-group"
          :aria-labelledby="'support-' + group.id"
        >
          <header class="support-group-heading">
            <div data-pet-avoid>
              <h3 :id="'support-' + group.id">{{ group.title }}</h3>
              <p>{{ group.description }}</p>
            </div>
            <img :src="group.image" alt="" width="144" height="96" loading="lazy" />
          </header>
          <ul class="practice-list">
            <li v-for="(card, index) in group.cards" :key="card.code">
              <RouterLink
                :to="card.presentation?.childPath || { name: 'course-card', params: { code: card.code } }"
                class="practice-link"
                data-pet-avoid
              >
                <span>{{ card.title }}</span>
                <span v-if="index === 0" class="practice-start" aria-hidden="true"
                  ><Icon name="arrow" :size="16"
                /></span>
              </RouterLink>
            </li>
          </ul>
          <RouterLink
            :to="{ name: 'course-guides', query: { line: group.id } }"
            :aria-label="group.title + '的家长陪伴步骤'"
            class="support-link group-guide"
            data-pet-avoid
          >
            <Icon name="course" :size="16" /> 家长陪伴步骤
          </RouterLink>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.courses-page {
  display: grid;
  gap: var(--sp-5);
  width: min(100%, 1140px);
  margin-inline: auto;
}
.courses-heading,
.support-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px var(--sp-4);
}
.courses-heading h1 {
  margin: 0;
  font-size: clamp(1.65em, 2.65vw, 2.25rem);
}
.course-link,
.support-link {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 44px;
}
.course-link svg,
.support-link svg,
.practice-link svg {
  flex: none;
}
.town-entry {
  background: var(--primary-tint);
  border-color: var(--border);
  font-weight: 650;
}
.support-link {
  padding: 4px 10px;
  border-radius: var(--r-sm);
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 650;
}
.support-heading .support-link {
  border: 1px solid var(--border);
  background: var(--card);
}
.support-link:hover {
  background: var(--primary-tint);
  text-decoration: none;
}
.support-overview {
  display: grid;
  gap: var(--sp-3);
}
.plan-practice {
  display: grid;
  gap: var(--sp-3);
  padding: var(--sp-4);
  border: 1px solid #e8d7b9;
  border-radius: var(--r-md);
  background: #fbf1dc;
}
.plan-practice-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--sp-1) var(--sp-3);
}
.plan-practice-intro h3 {
  font-size: clamp(1.15rem, 1.65vw, 1.35rem);
}
.plan-practice-intro p,
.support-group-heading p {
  margin: var(--sp-1) 0 0;
  color: var(--fg-soft);
}
.plan-practice-intro p {
  font-size: var(--fs-sm);
}
.plan-practice-link {
  background: #fffaf0;
  border: 1px solid #e8d7b9;
}
.planned-goals {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 215px), 1fr));
  gap: var(--sp-3) var(--sp-5);
  margin: 0;
  padding: var(--sp-3) 0 0;
  border-top: 1px solid #a788563d;
  list-style: none;
}
.planned-goal {
  display: grid;
  grid-template-columns: clamp(55px, 24%, 76px) minmax(0, 1fr);
  align-items: center;
  gap: var(--sp-3);
  min-width: 0;
}
.planned-goal img {
  width: 100%;
  height: 68px;
  display: block;
  object-fit: cover;
  border-radius: var(--r-sm);
}
.planned-goal h4 {
  margin: 0 0 var(--sp-1);
  font-size: 1rem;
  overflow-wrap: anywhere;
}
.planned-activity {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 4px 9px;
  border: 1px solid #e4cfa7;
  border-radius: var(--r-sm);
  background: #f5e5c6;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 650;
}
.planned-activity svg {
  flex: none;
}
.planned-activity:hover {
  background: #efdbb5;
  border-color: var(--primary-line);
  text-decoration: none;
}
.support-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-4);
}
.support-group {
  --practice-accent: #f3e1c4;
  display: grid;
  grid-template-rows: auto 1fr auto;
  min-width: 0;
  padding: var(--sp-4) var(--sp-4) var(--sp-2);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: #fcf0de;
}
.support-group[data-line='C02'] {
  --practice-accent: #f1e1b9;
  background: #f9efd9;
}
.support-group[data-line='C03'] {
  --practice-accent: #f1ded2;
  background: #f9ede6;
}
.support-group[data-line='C04'] {
  --practice-accent: #dfe8d6;
  background: #eef0e6;
}
.support-group-heading {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(78px, 25%, 136px);
  align-items: start;
  gap: var(--sp-3);
  padding-bottom: var(--sp-3);
}
.support-group-heading h3 {
  font-size: clamp(1.125rem, 1.55vw, 1.3rem);
}
.support-group-heading img {
  width: 100%;
  height: 77px;
  object-fit: cover;
  border-radius: var(--r-sm);
}
.support-group[data-line='C03'] img {
  object-fit: contain;
  background: #f5e6d7;
}
.practice-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-content: start;
  gap: 6px;
  margin: 0;
  padding: 0 0 var(--sp-2);
  list-style: none;
}
.practice-list > li:first-child {
  grid-column: 1 / -1;
}
.practice-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-height: 44px;
  height: 100%;
  padding: 4px 10px;
  border: 1px solid #80552c21;
  border-radius: var(--r-sm);
  background: #fffdf8bc;
  color: var(--primary-strong);
  font-size: 0.9375em;
  line-height: 1.4;
}
.practice-list > li:first-child .practice-link {
  padding-right: 7px;
  background: var(--practice-accent);
  font-weight: 650;
}
.practice-start {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: #fffdf8c7;
  color: var(--primary-strong);
}
.practice-link:hover {
  border-color: var(--primary-line);
  background: var(--card);
  text-decoration: none;
}
.practice-list > li:first-child .practice-link:hover {
  border-color: var(--primary-line);
}
.group-guide {
  justify-self: start;
}
@media (max-width: 760px) {
  .support-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: var(--sp-3);
  }
  .plan-practice {
    padding: var(--sp-3);
  }
  .planned-goals {
    grid-template-columns: minmax(0, 1fr);
  }
  .support-group {
    padding: var(--sp-3) var(--sp-3) var(--sp-1);
  }
}
@media (max-width: 400px) {
  .courses-page {
    gap: var(--sp-4);
  }
  .practice-link {
    padding-inline: 8px;
    font-size: var(--fs-sm);
  }
}
</style>
