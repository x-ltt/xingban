<script setup lang="ts">
/**
 * 孩子活动空间首页（R08）。
 * 入口保留 goalId 与 planVersion；两项活动都能从儿童空间进入各自真实玩法。
 */
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { useDemo } from '../stores/demo';
import { cardByCode } from '../data/courses';

const store = useDemo();
const child = computed(() => store.child);
const plan = computed(() => store.plan);
const goals = computed(() => plan.value.goals.filter((g) => g.state === 'active'));

/** 从目标拿第一张可用活动卡，并带上目标与版本 */
const entries = computed(() =>
  goals.value
    .map((g) => {
      const code = g.activityCodes[0] || 'C02-A01';
      return {
        goal: g,
        code,
        card: cardByCode(code),
        to: `/child-space/activity/${code}?goalId=${g.id}&planVersion=${plan.value.version}`,
      };
    })
    .filter((e) => e.card),
);

const choices = [
  { key: 'bottle', label: '水瓶', img: '/media/bottle.webp', alt: '蓝色水瓶' },
  { key: 'apple', label: '苹果', img: '/media/apple.webp', alt: '红苹果' },
  { key: 'tamb', label: '铃鼓', img: '/media/tambourine-painted.png', alt: '彩绘铃鼓' },
];
</script>

<template>
  <div class="child-page">
    <header class="child-head">
      <div>
        <span class="eyebrow">陪伴模式 · 每次一个小任务</span>
        <h1>你好，{{ child.nickname }}</h1>
      </div>
      <RouterLink to="/home" class="btn small" style="text-decoration: none">回家长页面</RouterLink>
    </header>

    <section class="child-hero">
      <div class="hero-art" aria-hidden="true">
        <img src="/media/diandian-star.webp" alt="" width="120" height="120" />
      </div>
      <div>
        <h2>一次一个小任务，慢慢来，就很好。</h2>
        <p class="child-lead">今天可以做下面的事情。想休息、想帮忙、想换一个，都可以随时告诉我。</p>
      </div>
    </section>

    <div class="child-cards">
      <!-- 每个进行中的目标一个入口，带 goalId 与 planVersion -->
      <RouterLink
        v-for="(e, i) in entries"
        :key="e.goal.id"
        :to="e.to"
        class="child-card"
        :class="{ primary: i === 0 }"
      >
        <span class="child-card-kicker"> {{ i === 0 ? '今天的活动' : '还可以做' }} · {{ e.goal.code }} </span>
        <strong>{{ e.card!.title }}</strong>
        <span class="child-card-sub">{{ e.card!.minutes }} · 可以随时停下</span>
      </RouterLink>

      <p v-if="!entries.length" class="child-card">
        <span class="child-card-kicker">现在没有安排的活动</span>
        <span class="child-card-sub">可以先休息，等活动安排好再来。</span>
      </p>

      <RouterLink to="/child-space/play" class="child-card play-card">
        <span class="child-card-kicker">和点点一起玩</span>
        <strong>你一下，我一下</strong>
        <span class="child-card-sub">我做一个动作，你回应我 · 想停就停</span>
      </RouterLink>

      <section class="child-card">
        <span class="child-card-kicker">我想选一选</span>
        <p class="child-card-sub">今天想带哪个？点一下就好。</p>
        <div class="choice-row">
          <button v-for="c in choices" :key="c.key" type="button" class="choice">
            <img :src="c.img" :alt="c.alt" loading="lazy" />
            <span>{{ c.label }}</span>
          </button>
        </div>
      </section>

      <section class="child-card">
        <span class="child-card-kicker">我的表达与安心办法</span>
        <p class="child-card-sub">不需要理由，也可以说出来。</p>
        <div class="express-row">
          <span class="express">帮我</span>
          <span class="express">停一下</span>
          <span class="express">换一个</span>
          <span class="express">今天不做了</span>
        </div>
      </section>
    </div>

    <p class="child-foot">这里只有今天要做的事，没有排名，也不比快慢。做不完也没关系。</p>
  </div>
</template>

<style scoped>
.child-page {
  max-width: 820px;
  margin: 0 auto;
  padding: var(--sp-6) var(--sp-4) var(--sp-7);
}
.child-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--sp-3);
  margin-bottom: var(--sp-5);
  flex-wrap: wrap;
}
.child-head h1 {
  font-size: 34px;
  margin-top: 2px;
}

.child-hero {
  display: flex;
  align-items: center;
  gap: var(--sp-5);
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  padding: var(--sp-5);
  margin-bottom: var(--sp-4);
}
.child-hero h2 {
  font-size: 24px;
  margin-bottom: 8px;
}
.child-lead {
  font-size: 17px;
  color: var(--fg-soft);
}
.hero-art {
  flex: none;
}
.hero-art img {
  width: 120px;
  height: 120px;
  object-fit: contain;
}

.child-cards {
  display: grid;
  gap: var(--sp-3);
}
.child-card {
  display: block;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  padding: var(--sp-4) var(--sp-5);
  text-decoration: none;
  color: inherit;
  margin: 0;
}
.child-card.primary {
  border: 2px solid var(--primary);
  background: var(--primary-tint);
}
.child-card.play-card {
  border-left: 4px solid var(--star, #f3c969);
}
.child-card-kicker {
  display: block;
  font-size: 13px;
  color: var(--primary-strong);
  font-weight: 700;
  margin-bottom: 4px;
}
.child-card strong {
  display: block;
  font-size: 22px;
  margin-bottom: 2px;
}
.child-card-sub {
  display: block;
  font-size: 15px;
  color: var(--muted);
}

.choice-row {
  display: flex;
  gap: var(--sp-3);
  margin-top: var(--sp-3);
  flex-wrap: wrap;
}
.choice {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 100px;
  padding: var(--sp-3);
  border: 2px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
  font-size: 15px;
}
.choice img {
  width: 64px;
  height: 64px;
  object-fit: contain;
}

.express-row {
  display: flex;
  gap: var(--sp-2);
  margin-top: var(--sp-3);
  flex-wrap: wrap;
}
.express {
  padding: 10px 18px;
  border-radius: 999px;
  background: var(--bg-sunk);
  border: 1px solid var(--border-strong);
  font-size: 15px;
}

.child-foot {
  margin-top: var(--sp-5);
  font-size: 14px;
  color: var(--muted);
  text-align: center;
}

@media (max-width: 640px) {
  .child-hero {
    flex-direction: column;
    align-items: flex-start;
    padding: var(--sp-4);
  }
  .child-head h1 {
    font-size: 28px;
  }
  .child-hero h2 {
    font-size: 20px;
  }
  .child-card {
    padding: var(--sp-4);
  }
}
</style>
