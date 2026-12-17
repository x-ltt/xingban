<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import { CHILD_COURSE_CARDS, CHILD_COURSE_LINES, PLAN_ACTIVITY_ART, type FullCard } from '../data/courses';
import { useFamilyVoice } from './familyVoice';
import { islandLink } from './activity';
import Icon from '../ui/Icon.vue';
import VoyageChart from './VoyageChart.vue';

defineProps<{ favorite?: string }>();
defineEmits<{ card: [FullCard]; plan: [FullCard]; note: [FullCard]; pin: [string] }>();
const route = useRoute();
const course = computed(() => CHILD_COURSE_CARDS.find((c) => c.code === route.query.code));
const search = ref('');
const category = ref('');
const step = ref(0);
const active = computed(() => course.value?.steps[step.value]);
const visible = computed(() =>
  CHILD_COURSE_CARDS.filter(
    (c) =>
      (!category.value || c.lineId === category.value) &&
      [c.title, c.goal, ...Object.values(c.tags)].join(' ').includes(search.value.trim()),
  ),
);
const voice = useFamilyVoice('guide');
watch(course, () => {
  step.value = 0;
  voice.stopSpeech();
});
watch(step, () => voice.stopSpeech());
onBeforeUnmount(() => voice.stopSpeech());
</script>

<template>
  <div v-if="route.query.view === 'connections'" class="ty-flow">
    <header class="ty-pagehead">
      <h1>生活关联图</h1>
      <RouterLink class="ty-link" to="/family/courses" aria-current-value="false"
        ><Icon name="back" />全部活动</RouterLink
      >
    </header>
    <VoyageChart adult />
  </div>
  <div v-else-if="!course" class="ty-flow">
    <header class="ty-pagehead">
      <h1>课程与活动</h1>
      <p>先选一件孩子愿意尝试的小事。准备好后，可以把步骤做成图卡。</p>
      <RouterLink class="ty-link" to="/family/courses?view=connections" aria-current-value="false"
        ><Icon name="collab" />生活关联图 · 从孩子想说的话找活动 <Icon name="arrow"
      /></RouterLink>
    </header>
    <div class="ty-form-grid">
      <label>找活动<input type="search" v-model="search" placeholder="输入活动、需要或场景" /></label>
      <label
        >课程方向<select v-model="category">
          <option value="">全部方向</option>
          <option v-for="line in CHILD_COURSE_LINES" :key="line.id" :value="line.id">{{ line.name }}</option>
        </select></label
      >
    </div>
    <div class="ty-gallery">
      <RouterLink
        v-for="c in visible"
        :key="c.code"
        class="ty-tile"
        :to="{ path: '/family/courses', query: { code: c.code } }"
      >
        <img
          :src="c.presentation?.cover || PLAN_ACTIVITY_ART[c.code] || '/town/city.webp'"
          alt=""
          loading="lazy"
        />
        <strong>{{ c.title }}</strong
        ><small>{{ c.minutes }} · {{ c.tags.need }}</small>
      </RouterLink>
    </div>
    <p v-if="!visible.length">
      没有匹配的活动。<button
        @click="
          search = '';
          category = '';
        "
      >
        查看全部活动
      </button>
    </p>
  </div>
  <div v-else class="ty-flow">
    <RouterLink class="ty-link" to="/family/courses"><Icon name="back" />全部活动</RouterLink>
    <header class="ty-sheet ty-feature">
      <div>
        <h1>{{ course.title }}</h1>
        <p>{{ course.minutes }} · {{ course.presentation?.summary || course.goal }}</p>
        <div class="ty-actions">
          <button class="primary" @click="$emit('card', course)">做成步骤卡</button>
          <RouterLink v-if="course.presentation" class="btn" :to="islandLink(course.presentation.childPath)"
            >去小岛试一试</RouterLink
          >
          <button class="ghost" @click="$emit('pin', favorite === course.code ? '' : course.code)">
            {{ favorite === course.code ? '恢复默认活动' : '设为首页活动' }}
          </button>
        </div>
      </div>
      <img :src="course.presentation?.cover || PLAN_ACTIVITY_ART[course.code] || '/town/city.webp'" alt="" />
    </header>
    <section v-if="active" class="ty-sheet">
      <h2>一起做一做</h2>
      <p>{{ course.prepare }}</p>
      <div class="ty-actions">
        <button
          v-for="(item, index) in course.steps"
          :key="item.n"
          :aria-pressed="step === index"
          @click="step = index"
        >
          {{ item.n }} · {{ item.title }}
        </button>
      </div>
      <div class="ty-inset" aria-live="polite">
        <h3>{{ active.title }} · {{ active.minutes }}</h3>
        <p>{{ active.child }}</p>
        <p><strong>大人可以这样做　</strong>{{ active.adult }}</p>
      </div>
      <div class="ty-actions">
        <button
          :disabled="voice.unavailable.value"
          @click="voice.speaking.value ? voice.stopSpeech() : voice.play(active.child)"
        >
          <Icon name="sound" />{{ voice.speaking.value ? '停止朗读' : '听这一步' }}
        </button>
        <button v-if="step + 1 < course.steps.length" @click="step++">下一步 <Icon name="arrow" /></button>
        <button @click="$emit('note', course)">记一次生活观察</button>
      </div>
      <p role="status" v-if="voice.notice.value">{{ voice.notice.value }}</p>
    </section>
    <section class="ty-sheet">
      <h2>观察与计划</h2>
      <p v-for="item in course.observeItems" :key="item.label">
        <strong>{{ item.label }}　</strong>{{ item.how }}
      </p>
      <button class="primary" @click="$emit('plan', course)">用这项活动拟定目标</button>
      <details class="ty-disclosure">
        <summary>活动依据与调整建议</summary>
        <p>{{ course.fit }}</p>
        <p>{{ course.adjust }}</p>
        <p>{{ course.basis }}</p>
      </details>
    </section>
  </div>
</template>
