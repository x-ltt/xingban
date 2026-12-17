<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { COURSE_VIDEOS, COURSE_VIDEO_TOPICS, type CourseVideoTopic } from '../data/courseVideos';
import Icon from '../ui/Icon.vue';

const props = defineProps<{ child?: boolean; library?: boolean; topic?: CourseVideoTopic }>();
const videos = computed(() =>
  props.library || props.child
    ? COURSE_VIDEOS.filter((video) => !props.topic || video.topic === props.topic)
    : COURSE_VIDEO_TOPICS.flatMap(({ id }) =>
        COURSE_VIDEOS.filter((video) => video.topic === id).slice(0, 1),
      ),
);
const topicLabels = Object.fromEntries(COURSE_VIDEO_TOPICS.map(({ id, label }) => [id, label]));
</script>

<template>
  <section
    id="video-courses"
    class="video-shelf"
    :aria-labelledby="library ? 'video-library-title' : 'video-courses-title'"
  >
    <header v-if="!library" class="video-shelf-heading">
      <h2 id="video-courses-title">{{ child ? '看个小视频' : '视频课程库' }}</h2>
      <RouterLink
        :to="{ name: child ? 'town-video-library' : 'course-video-library' }"
        class="video-library-link"
        data-pet-avoid
      >
        <Icon :name="child ? 'play' : 'course'" :size="17" /> {{ child ? '按主题找视频' : '浏览全部课程' }}
      </RouterLink>
    </header>
    <div class="video-shelf-grid">
      <RouterLink
        v-for="video in videos"
        :key="video.id"
        :to="{
          name: child ? 'town-video' : 'course-video',
          params: { id: video.id },
          query: library ? { from: 'library', topic } : undefined,
        }"
        class="video-cover-link"
        :aria-labelledby="'video-title-' + video.id"
        data-pet-avoid
      >
        <div class="video-cover-image">
          <img
            :src="video.cover"
            alt=""
            width="1536"
            height="1024"
            :loading="library || child ? 'lazy' : undefined"
          />
          <span class="video-play-icon" aria-hidden="true"><Icon name="play" :size="19" /></span>
        </div>
        <div class="video-cover-copy">
          <div class="video-meta">
            <span>{{ topicLabels[video.topic] }}</span
            ><span>{{ video.duration }}</span>
          </div>
          <h3 :id="'video-title-' + video.id">{{ video.title }}</h3>
          <p v-if="library || child">{{ video.summary }}</p>
        </div>
      </RouterLink>
    </div>
  </section>
</template>

<style scoped>
.video-shelf {
  display: grid;
  gap: 12px;
}
.video-shelf h2,
.video-cover-copy h3,
.video-cover-copy p {
  margin: 0;
}
.video-shelf-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.video-library-link {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 44px;
  padding: 4px 12px;
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  background: var(--primary-tint);
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 650;
}
.video-library-link:hover {
  background: var(--primary-fill);
  border-color: var(--primary-line);
  text-decoration: none;
}
.video-shelf-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}
.video-cover-link {
  display: grid;
  grid-template-rows: auto 1fr;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--card);
  color: var(--fg);
  transition:
    background var(--t-fast),
    border-color var(--t-fast);
}
.video-cover-link:hover {
  border-color: var(--primary-line);
  background: #fffaf0;
  text-decoration: none;
}
.video-cover-link:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 3px;
}
.video-cover-image {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: var(--primary-tint);
}
.video-cover-image img {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 54%;
}
.video-play-icon {
  position: absolute;
  left: 9px;
  bottom: 9px;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #fff6e5;
  color: #5f3c23;
}
.video-play-icon svg {
  margin-left: 2px;
}
.video-cover-copy {
  display: grid;
  align-content: start;
  gap: 4px;
  padding: 9px 12px 12px;
}
.video-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0 6px;
  color: var(--muted);
  font-size: var(--fs-xs);
  font-variant-numeric: tabular-nums;
}
.video-cover-copy h3 {
  font-size: var(--fs-h3);
}
.video-cover-copy p {
  color: var(--fg-soft);
}
@media (max-width: 760px) {
  .video-shelf-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .video-cover-copy {
    padding-inline: 9px;
  }
  .video-cover-copy h3 {
    font-size: 1rem;
  }
  .video-cover-copy p {
    font-size: var(--fs-sm);
  }
  .video-play-icon {
    width: 32px;
    height: 32px;
    left: 7px;
    bottom: 7px;
  }
}
</style>
