<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { COURSE_VIDEOS } from '../data/courseVideos';
import { townActivity } from '../data/town';
import { useDemo } from '../stores/demo';
import BackButton from '../ui/BackButton.vue';
import Icon from '../ui/Icon.vue';

const route = useRoute();
const store = useDemo();
const smallScreen = window.matchMedia('(max-width: 600px)');
const openInSource = ref(smallScreen.matches);
function updatePlayer(event: MediaQueryListEvent) {
  openInSource.value = event.matches;
}
onMounted(() => smallScreen.addEventListener('change', updatePlayer));
onBeforeUnmount(() => smallScreen.removeEventListener('change', updatePlayer));

const child = computed(() => route.name === 'town-video');
const video = computed(() => COURSE_VIDEOS.find((item) => item.id === route.params.id));
const activity = computed(() => (video.value ? townActivity(video.value.activityId) : undefined));
const fromLibrary = computed(() => route.query.from === 'library');
const back = computed(() =>
  fromLibrary.value
    ? {
        name: child.value ? 'town-video-library' : 'course-video-library',
        query: { topic: route.query.topic },
      }
    : { name: child.value ? 'town-library' : 'courses', hash: '#video-courses' },
);
const playerUrl = computed(() => {
  if (!video.value) return '';
  const params = new URLSearchParams({ bvid: video.value.bvid, autoplay: 'false', danmaku: 'false' });
  return 'https://player.bilibili.com/player.html?' + params.toString();
});
const sourceUrl = computed(() =>
  video.value ? 'https://www.bilibili.com/video/' + video.value.bvid + '/' : '',
);
const observationGoal = computed(() => {
  if (!video.value || child.value) return undefined;
  const code = video.value.courseCode;
  const goals = store.plan.goals.filter(
    (goal) => goal.state === 'active' && goal.activityCodes.includes(code),
  );
  return goals.length === 1 ? goals[0] : undefined;
});
const recordLink = computed(() => ({
  name: 'record-new',
  query: {
    activity: video.value?.courseCode,
    goalId: observationGoal.value?.id,
    planVersion: observationGoal.value ? store.plan.version : undefined,
  },
}));
</script>

<template>
  <div class="watch-page">
    <BackButton :to="back">{{ fromLibrary ? '回视频课程库' : '回课程与活动' }}</BackButton>
    <template v-if="video">
      <header class="watch-heading">
        <h1>{{ video.title }}</h1>
        <p>{{ video.summary }}</p>
      </header>
      <div class="watch-layout">
        <div class="watch-media">
          <div class="watch-frame" data-pet-avoid>
            <a
              v-if="openInSource"
              :href="sourceUrl"
              class="watch-cover"
              target="_blank"
              rel="noopener noreferrer"
            >
              <img :src="video.cover" alt="" width="1536" height="1024" />
              <span><Icon name="play" :size="17" /> 去原站播放</span>
            </a>
            <iframe
              v-else
              :key="video.bvid"
              :src="playerUrl"
              :title="video.title + ' · 视频播放'"
              allow="fullscreen; picture-in-picture"
              allowfullscreen
            ></iframe>
          </div>
          <div class="watch-source">
            <p>{{ video.source }}</p>
            <a v-if="!openInSource" :href="sourceUrl" target="_blank" rel="noopener noreferrer" data-pet-avoid
              >去原站看 <Icon name="external" :size="16"
            /></a>
          </div>
        </div>

        <aside v-if="activity" class="watch-practice" aria-labelledby="watch-practice-title">
          <h2 id="watch-practice-title">看完可以试试</h2>
          <img :src="activity.image" alt="" width="310" height="140" />
          <h3>{{ video.activityTitle }}</h3>
          <p>{{ video.activitySummary }}</p>
          <RouterLink
            :to="video.activityPath ?? activity.path"
            class="btn primary watch-action"
            data-pet-avoid
          >
            {{ video.activityAction }} <Icon name="arrow" :size="17" />
          </RouterLink>
          <div v-if="!child" class="watch-family">
            <h3>家长可以这样陪</h3>
            <p>{{ video.parentTip }}</p>
            <p v-if="observationGoal" class="watch-goal">关联目标 · {{ observationGoal.title }}</p>
            <div class="watch-family-actions">
              <RouterLink :to="recordLink" data-pet-avoid
                >记一次生活观察 <Icon name="edit" :size="16"
              /></RouterLink>
              <RouterLink :to="{ name: 'course-card', params: { code: video.courseCode } }" data-pet-avoid>
                看陪伴步骤 <Icon name="arrow" :size="16" />
              </RouterLink>
            </div>
          </div>
        </aside>
      </div>
    </template>
    <h1 v-else>这节视频找不到了</h1>
  </div>
</template>

<style scoped>
.watch-page {
  display: grid;
  gap: 14px;
  width: min(100%, 1140px);
  margin-inline: auto;
}
.watch-heading h1,
.watch-heading p {
  margin: 0;
}
.watch-heading p {
  margin-top: 4px;
  color: var(--fg-soft);
}
.watch-layout {
  display: grid;
  grid-template-columns: minmax(0, 2.15fr) minmax(245px, 1fr);
  align-items: start;
  gap: 16px;
}
.watch-media,
.watch-practice {
  min-width: 0;
}
.watch-frame {
  overflow: hidden;
  aspect-ratio: 16 / 9;
  border-radius: var(--r-md);
  background: #221d19;
}
.watch-frame iframe {
  display: block;
  width: 100%;
  height: 100%;
  border: 0;
}
.watch-cover {
  position: relative;
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
}
.watch-cover img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.watch-cover span {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border-radius: 8px;
  min-height: 44px;
  background: #fff6e5;
  color: #5f3c23;
  font-weight: 700;
}
.watch-cover:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: -3px;
}
.watch-source {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 1px 10px;
  padding: 5px 1px 0;
}
.watch-source p {
  margin: 0;
  font-size: var(--fs-sm);
  color: var(--fg-soft);
}
.watch-source a,
.watch-family-actions a {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 44px;
  color: var(--primary-strong);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.watch-practice {
  display: grid;
  align-content: start;
  gap: 8px;
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: #faf0dc;
}
.watch-practice h2,
.watch-practice h3,
.watch-practice p {
  margin: 0;
}
.watch-practice h2 {
  font-size: var(--fs-h3);
}
.watch-practice img {
  display: block;
  width: 100%;
  height: 112px;
  object-fit: cover;
  border-radius: 8px;
}
.watch-practice p {
  color: var(--fg-soft);
}
.watch-action {
  display: inline-flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  width: fit-content;
  min-height: 44px;
}
.watch-family {
  display: grid;
  gap: 5px;
  margin-top: 3px;
  padding-top: 10px;
  border-top: 1px solid var(--border);
}
.watch-family h3 {
  font-size: var(--fs-sm);
}
.watch-goal {
  font-size: var(--fs-sm);
}
.watch-family-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0 12px;
}
@media (max-width: 980px) {
  .watch-layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 11px;
  }
}
@media (max-width: 600px) {
  .watch-practice {
    grid-template-columns: minmax(0, 1fr) 86px;
    align-items: start;
    column-gap: 10px;
  }
  .watch-practice > h2,
  .watch-action,
  .watch-family {
    grid-column: 1 / -1;
  }
  .watch-practice > h3,
  .watch-practice > p {
    grid-column: 1;
  }
  .watch-practice img {
    grid-column: 2;
    grid-row: 2 / span 2;
    height: 58px;
  }
}
</style>
