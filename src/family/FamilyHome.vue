<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import Icon from '../ui/Icon.vue';
import { cardByCode, PLAN_ACTIVITY_ART } from '../data/courses';
import { projectChild } from './cards';
import { images, type Card, kindLabels, lastVersions, type FamilyData, type LifeEvent } from './model';

const props = defineProps<{ data: FamilyData | null; priority?: Card; latest?: LifeEvent; date: string; empty: boolean; pet: boolean }>();
const minimal = defineModel<boolean>('minimal', { required: true });
const showActivity = ref(false);
watch(() => props.priority?.id, () => { showActivity.value = false; });
const preview = computed(() => props.priority ? projectChild(props.priority) : undefined);
defineEmits<{ present:[card:Card]; edit:[card:Card]; change: []; express: []; daily: []; quick: []; assist: []; plans: []; record: [string] }>();
const plans = computed(() => lastVersions(props.data?.plans ?? [], p => p.planId, p => p.version).reverse());
const activity = computed(() => {
  const selected = cardByCode(props.data?.favoriteCourse || '');
  return selected?.presentation ? selected : cardByCode('C02-A01')!;
});
const recentScenes = computed(() => {
  const scenes = new Map<string, LifeEvent>();
  for (const event of props.data?.events ?? []) {
    if (event.scene) scenes.set(event.scene, event);
  }
  return [...scenes.values()].sort((a,b) => b.savedAt.localeCompare(a.savedAt)).slice(0,6);
});
const dateLabel = computed(() => new Date(props.date + 'T12:00:00').toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' }));
</script>

<template>
  <div class="home-dashboard ty-home" :class="{ simple: minimal }">
    <header class="home-intro ty-welcome">
      <div><h1 tabindex="-1">今天，也一起慢慢来。</h1><time :datetime="date">{{ dateLabel }}</time></div>
      <img class="home-intro-art" src="/media/welcome-observation-notebook.png" alt="" width="384" height="164">
    </header>
    <slot />
    <div class="front">
      <section v-if="!minimal" class="home-today">
        <template v-if="priority && preview && !showActivity">
          <div class="home-today-copy" :class="{'full-change': !preview.showPictures || !images[preview.image].url}">
            <h2>今天还可以用</h2>
            <p v-if="priority.title!=='安排变了'" class="home-duration">{{ priority.title }}</p>
            <div class="change-lines">
              <p v-for="(line,index) in preview.lines" :key="index">{{ line }}</p>
            </div>
            <div class="home-actions">
              <button class="btn primary" @click="$emit('present', priority)">再次出示</button>
              <button class="home-secondary" @click="$emit('edit',priority)">修改这次安排</button>
              <button class="home-secondary ghost" @click="showActivity=true">看今天的活动</button>
            </div>
          </div>
          <div v-if="preview.showPictures && images[preview.image].url" class="home-today-art"><img :src="images[preview.image].url" alt=""></div>
        </template>
        <template v-else>
        <div class="home-today-copy">
          <h2>{{ activity.title }}</h2>
          <p class="home-duration">{{ activity.minutes }}<span class="duration-extra"> · {{empty?'可以试试':'可以和孩子一起做'}}</span></p>
          <div class="home-activity-peek">
            <h3>先看看前几步</h3>
            <ol class="home-step-list"><li v-for="step in activity.steps.slice(0, 3)" :key="step.n">{{ step.title }}</li></ol>
          </div>
          <div class="home-actions">
            <RouterLink class="btn primary" :to="{path:'/family/courses',query:{code:activity.code}}">开始今天的活动 <Icon name="arrow" :size="16" /></RouterLink>
            <RouterLink class="home-secondary" to="/family/courses">换个活动</RouterLink>
            <button v-if="priority" class="home-secondary" @click="showActivity=false">回到变化卡</button>
          </div>
        </div>
        <div class="home-today-art"><img :src="activity.presentation?.cover || PLAN_ACTIVITY_ART[activity.code]" alt=""></div>
        </template>
      </section>
      <section v-if="!minimal" class="home-observation">
        <div class="home-module-title"><span class="home-icon"><Icon name="record" /></span><h2>生活观察</h2></div>
        <div class="home-observation-notes">
          <template v-if="latest">
            <h3>最近一次 · {{ latest.day }}</h3>
            <a class="home-recent-link" href="#/family/records" @click.prevent="$emit('record',latest.id)">{{ latest.scene || kindLabels[latest.kind] }} <Icon name="arrow"/></a>
          </template>
          <dl v-else class="home-observation-peek">
            <div><dt>留意</dt><dd>{{ plans.find(p => p.activity === activity.title)?.observable || (activity.code === 'C02-A01' ? '出门前，孩子选了什么？哪一步想自己做，哪一步需要帮忙？' : activity.observeItems[0]?.how || activity.goal) }}</dd></div>
            <div><dt>怎么记</dt><dd>写下孩子怎么表达、你怎么回应。记得多少就写多少。</dd></div>
          </dl>
        </div>
        <div class="home-actions">
          <button class="btn primary desktop-note" @click="$emit('quick')">记一句 <Icon name="arrow" :size="16" /></button>
          <RouterLink class="home-secondary" to="/family/records">回看记录</RouterLink>
        </div>
      </section>
      <section class="home-section tools">
        <div class="home-section-head">
          <div class="home-module-title"><Icon name="knowledge"/><h2>情境沟通</h2></div>
          <label class="ty-check"><input v-model="minimal" type="checkbox">今天只用卡片</label>
        </div>
        <div class="shortcuts">
          <button @click="$emit('change')"><Icon name="edit"/>安排变了</button>
          <button @click="$emit('express')"><Icon name="support"/>我想说</button>
          <button @click="$emit('daily')"><Icon name="plan"/>做件日常小事</button>
          <button v-if="!minimal" class="mobile-note" @click="$emit('quick')"><Icon name="record"/>记一句</button>
        </div>
        <p v-if="empty" class="home-duration">先用一张临时卡。需要留下资料时，再设置成人口令。</p>
        <p v-else-if="!minimal" class="home-duration">把接下来的安排做成图卡，也可以让孩子自己选、求助或暂停。</p>
      </section>
      <section v-if="!minimal && pet" class="home-diandian">
        <h2><Icon name="knowledge"/>认识点点</h2>
        <ul class="home-diandian-uses">
          <li><Icon name="record"/><div><strong>帮你记一句</strong><span>整理孩子的表达和大人的回应</span></div></li>
          <li><Icon name="course"/><div><strong>找家里的办法</strong><span>看看相似情况下用过什么</span></div></li>
        </ul>
        <img class="home-diandian-art" src="/media/diandian-star.webp" alt="" width="116" height="116">
        <button class="home-diandian-action" @click="$emit('assist')">找点点帮忙 <Icon name="arrow"/></button>
      </section>
    </div>
    <template v-if="!minimal">
      <section v-if="recentScenes.length" class="scenes">
        <h2>最近记录的情境</h2>
        <a v-for="event in recentScenes" :key="event.id" href="#/family/records" @click.prevent="$emit('record',event.id)">{{ event.scene }}</a>
      </section>
      <section class="home-space" aria-label="家庭支持">
        <div class="home-section home-plan">
          <div class="home-section-head">
            <div class="home-module-title"><span class="home-icon"><Icon name="plan"/></span><h2>孩子的支持计划</h2></div>
            <RouterLink class="btn" aria-label="家庭支持计划" to="/family/plans" @click="$emit('plans')">打开计划 <Icon name="arrow" :size="16"/></RouterLink>
          </div>
          <ul v-if="plans.length" class="home-stack">
            <li v-for="p in plans.slice(0,3)" :key="p.id"><RouterLink class="home-goal-link" to="/family/plans" @click="$emit('plans')">
              <div><strong>{{ p.title }}</strong><p>{{ p.observable }}</p></div><Icon name="arrow"/>
            </RouterLink></li>
          </ul>
          <p v-else class="home-review-note">从一件常做的小事开始，选出想观察的步骤，再商量大人怎么帮忙。</p>
          <div class="home-actions"><RouterLink class="home-secondary" to="/family/profile"><Icon name="profile"/>孩子档案与评估</RouterLink>
            <RouterLink class="home-secondary" to="/family/privacy"><Icon name="gear"/>家庭资料与备份</RouterLink></div>
        </div>
        <div class="home-section home-review">
          <div class="home-module-title"><span class="home-icon"><Icon name="chart"/></span><h2>阶段回顾</h2></div>
          <dl v-if="data?.events.length" class="home-review-counts">
            <div><dt>生活记录</dt><dd>{{ data.events.length }} 条</dd></div>
            <div><dt>其中正式观察</dt><dd>{{ data.observations.length }} 条</dd></div>
          </dl>
          <p v-else class="home-review-note">记录后，可以对照不同场景下的帮助，也可以整理一页家庭摘要。</p>
          <div class="home-actions"><RouterLink class="btn primary" to="/family/review">生活回顾 <Icon name="arrow" :size="16"/></RouterLink>
            <RouterLink class="home-secondary" to="/family/handoff">准备交接卡</RouterLink></div>
        </div>
      </section>
      <section class="home-explore">
        <RouterLink v-for="space in [
          { path:'island', name:'童屿小岛', icon:'star', art:'/town/city.webp', items:['情境故事','游戏工坊','随时表达'] },
          { path:'support', name:'家长支持', icon:'support', art:'/media/caregiver-quiet-nook.png', items:['关注当下','音乐放松','记录此刻'] }
        ]" :key="space.path" :to="'/family/'+space.path" class="home-explore-link">
          <div class="home-explore-art"><img :src="space.art" alt=""></div>
          <div class="home-explore-copy">
            <div class="home-explore-heading"><Icon :name="space.icon"/><h2>{{ space.name }}</h2><Icon name="arrow"/></div>
            <ul class="home-explore-items"><li v-for="item in space.items" :key="item">{{ item }}</li></ul>
          </div>
        </RouterLink>
      </section>
      <div class="home-more">
        <RouterLink class="home-secondary" to="/family/knowledge"><Icon name="knowledge"/>科普与交流</RouterLink>
        <RouterLink class="home-secondary" to="/demo">打开合成演示 <Icon name="arrow" :size="16"/></RouterLink>
      </div>
    </template>
  </div>
</template>

<style scoped src="../views/home.css"></style>
<style scoped>
.front { display:grid; grid-template-columns:minmax(0,1.55fr) minmax(0,1fr); gap:var(--sp-4); margin-block-end:var(--sp-4); }
.simple .front, .tools:last-child { grid-column:1/-1 }
.simple .front { grid-template-columns:1fr }
.home-dashboard .home-actions { display:flex; align-items:center; flex-wrap:wrap; margin-top:auto }
.home-dashboard .home-duration { margin:5px 0; }
.home-dashboard .full-change { grid-column:1/-1 }
.home-dashboard .change-lines { margin-block:8px 12px }
.home-dashboard .change-lines p { display:inline; line-height:1.7 }
.home-dashboard .home-review-note { margin-block:10px; line-height:1.7 }
.home-dashboard .home-diandian-uses { margin:0 }
.home-dashboard .home-activity-peek { margin-block:10px }
.home-dashboard .home-secondary { font-weight:550; }
@media(max-width:355px) { .duration-extra { display:none } }
.home-dashboard .home-step-list li { max-width:100% }
.tools { display:flex; flex-direction:column; justify-content:center; gap:8px; background:var(--home-sky); border-color:var(--home-sky-line) }
.tools .home-section-head { margin-bottom:0; }
.tools .ty-check { font-size:var(--fs-sm); min-height:34px; }
.shortcuts { display:flex; gap:8px; flex-wrap:wrap }
.shortcuts button { flex:auto; justify-content:center; padding-inline:8px; background:var(--card) }
.home-dashboard .mobile-note { display:none }
.scenes { display:flex; align-items:center; gap:8px 20px; flex-wrap:wrap; margin-block:0 16px; padding:8px }
.scenes h2 { font-size:1rem }
.scenes a { max-width:100%; text-decoration:underline; text-underline-offset:4px; }
@media (max-width:760px) {
  .front { grid-template-columns:minmax(0,1fr); gap:10px; margin-bottom:10px }
  .home-dashboard .desktop-note { display:none }
  .home-dashboard .mobile-note { display:inline-flex }
  .tools { grid-row:2; padding:10px 12px }
  .simple .tools { grid-row:1 }
  .shortcuts { display:grid; grid-template-columns:1fr 1fr; gap:6px }
  .simple .shortcuts button:last-child { grid-column:1/-1 }
  .shortcuts button { font-size:14px; padding-inline:3px; gap:4px; }
  .shortcuts svg { width:16px }
  .tools .home-module-title svg { display:none }
  .home-dashboard .home-today { min-height:0 }
}
@media (max-width:500px) {
  .home-dashboard .home-intro { min-height:60px; padding:8px 10px; }
  .home-dashboard .home-intro time { font-size:13px }
  .home-dashboard .home-activity-peek { display:none }
  .home-dashboard .home-today-copy { padding:11px }
  .home-dashboard .home-duration { font-size:13px }
  .home-dashboard .home-actions { gap:4px 8px }
  .home-dashboard .home-actions .btn { padding-inline:8px; font-size:14px }
  .home-today .home-secondary { font-size:13px }
  .home-today .btn svg { display:none }
  .home-dashboard .home-today h2 { font-size:20px }
  .home-today .home-duration { line-height:1.4 }
}
</style>
