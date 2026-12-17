<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, RouterLink } from 'vue-router';
import { COURSE_VIDEO_TOPICS } from '../data/courseVideos';
import CourseVideoShelf from '../components/CourseVideoShelf.vue';
import BackButton from '../ui/BackButton.vue';

const route = useRoute();
const child = computed(() => route.name === 'town-video-library');
const topic = computed(() => COURSE_VIDEO_TOPICS.find(({ id }) => id === route.query.topic)?.id);
const topics = [{ id: undefined, label: '全部课程' }, ...COURSE_VIDEO_TOPICS];
const back = computed(() => ({ name: child.value ? 'town-library' : 'courses', hash: '#video-courses' }));
</script>

<template>
  <div class="video-library-page">
    <header class="library-heading">
      <BackButton :to="back">回课程与活动</BackButton>
      <h1 id="video-library-title">视频课程库</h1>
      <p>先选一个想学的主题，跟着看一看，再试试视频旁边的童屿同行活动。</p>
    </header>
    <nav class="library-topics" aria-label="课程主题">
      <RouterLink
        v-for="option in topics"
        :key="option.label"
        :to="{ name: child ? 'town-video-library' : 'course-video-library', query: { topic: option.id } }"
        :aria-current="topic === option.id ? 'true' : 'false'"
        class="topic-link"
        replace
        data-pet-avoid
      >
        {{ option.label }}
      </RouterLink>
    </nav>
    <CourseVideoShelf :child="child" :topic="topic" library />
  </div>
</template>

<style scoped>
.video-library-page {
  display: grid;
  gap: var(--sp-4);
  width: min(100%, 1140px);
  margin-inline: auto;
}
.library-heading h1 {
  margin: var(--sp-2) 0 0;
}
.library-heading p {
  margin: var(--sp-1) 0 0;
  color: var(--fg-soft);
}
.library-topics {
  display: flex;
  flex-wrap: wrap;
  gap: var(--sp-2);
}
.topic-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 4px 14px;
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  background: var(--card);
  color: var(--primary-strong);
}
.topic-link:hover {
  border-color: var(--primary-line);
  text-decoration: none;
}
.topic-link[aria-current='true'] {
  background: var(--primary-fill);
  border-color: var(--primary-line);
  font-weight: 650;
}
</style>
