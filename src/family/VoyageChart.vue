<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import Icon from '../ui/Icon.vue';
import { voyages, voyageById } from './voyageGraph';

const props = defineProps<{ adult?: boolean }>();
const emit = defineEmits<{ practice: [words: string] }>();
const route = useRoute();
const router = useRouter();
const topic = computed(() => voyageById(route.query.topic));
const first = ref(0);
const chunk = 3;
const visible = computed(() => topic.value.stops.slice(first.value, first.value + chunk));
watch(topic, () => {
  first.value = 0;
});

function selectTopic(id: string) {
  const view = props.adult ? 'connections' : 'routes';
  void router.replace({ path: route.path, query: { view, topic: id } });
}
</script>

<template>
  <section class="chart" aria-label="情境与表达航线">
    <header>
      <h2 v-if="!adult">想说什么呢？</h2>
      <p v-else>选一种表达，看看它在哪些情境里用得上。点开课程，还可以一起做成步骤卡。</p>
      <div class="topics" role="group" aria-label="选择表达主题">
        <button
          v-for="item in voyages"
          :key="item.id"
          :aria-pressed="topic.id === item.id"
          @click="selectTopic(item.id)"
        >
          <Icon :name="item.icon" :size="17" />{{ item.title }}
        </button>
      </div>
    </header>
    <div class="route-title" aria-live="polite">
      <strong>{{ adult ? topic.titleForAdult : topic.title + '，可以这样说' }}</strong>
      <RouterLink
        v-if="!adult"
        class="ty-link locate"
        :to="{ path: '/family/island', query: { voyage: topic.id } }"
        aria-current-value="false"
      >
        <Icon name="star" :size="17" />地图上看
      </RouterLink>
      <span v-if="topic.stops.length > chunk" class="pages">
        <button :disabled="!first" aria-label="上一组" @click="first -= chunk"><Icon name="back" /></button>
        {{ first / chunk + 1 }} / {{ Math.ceil(topic.stops.length / chunk) }}
        <button :disabled="first + chunk >= topic.stops.length" aria-label="下一组" @click="first += chunk">
          <Icon name="arrow" />
        </button>
      </span>
    </div>
    <div class="paths" :key="topic.id + first">
      <article v-for="stop in visible" :key="stop.edge">
        <div class="picture">
          <img :src="stop.story.image" :alt="stop.story.alt" />
          <small>{{ stop.island?.name }}</small>
        </div>
        <div class="connection">
          <h3>{{ stop.story.title }}</h3>
          <p>「{{ stop.option.phrase }}」</p>
          <template v-if="adult">
            <p class="ty-muted"><b>故事提示</b>　{{ stop.story.cue }}</p>
            <RouterLink
              v-for="course in stop.courses"
              :key="course.code"
              class="ty-link"
              :to="{ path: '/family/courses', query: { code: course.code } }"
              aria-current-value="false"
            >
              <Icon name="course" />{{ course.title }}
            </RouterLink>
          </template>
          <div v-else class="actions">
            <RouterLink
              class="ty-link"
              aria-current-value="false"
              :to="{ path: '/family/island', query: { view: 'routes', topic: topic.id, story: stop.id } }"
            >
              看故事 <Icon name="arrow" :size="15" />
            </RouterLink>
            <button class="ghost" @click="emit('practice', stop.option.phrase)">试一试</button>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.chart {
  padding-bottom: 12px;
}
.topics,
.pages,
.actions,
.route-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.topics button {
  font-weight: 600;
  padding-inline: 12px;
  border-radius: 16px;
}
.topics button[aria-pressed='true'] {
  color: white;
  background: #216555;
  border-color: #216555;
}
.route-title {
  justify-content: space-between;
  margin: 22px 0 0;
  padding: 10px 16px;
  background: var(--primary-tint);
  border-radius: 17px;
}
.pages button {
  justify-content: center;
  min-width: 44px;
  padding: 5px;
}
.route-title .locate {
  padding-inline: 6px;
  margin-left: auto;
}
.paths {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}
.paths article {
  position: relative;
  margin-top: 32px;
  border-radius: 18px;
  background: var(--card);
  border: 1px solid var(--border);
}
.paths article::before {
  content: '';
  position: absolute;
  top: -33px;
  left: 50%;
  height: 32px;
  border-left: 2px dashed #78a596;
}
.paths article::after {
  content: '';
  position: absolute;
  top: -21px;
  left: calc(50% - 4px);
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #347460;
}
.picture {
  position: relative;
}
.picture img {
  display: block;
  width: 100%;
  aspect-ratio: 1.65;
  object-fit: cover;
  border-radius: 17px 17px 0 0;
}
.picture small {
  position: absolute;
  bottom: 6px;
  left: 6px;
  background: var(--card);
  border-radius: 10px;
  padding: 2px 8px;
}
.connection {
  padding: 14px;
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.connection .actions {
  margin-top: auto;
  padding-top: 8px;
}
.paths article {
  display: flex;
  flex-direction: column;
}
.connection p {
  line-height: 1.6;
  margin: 8px 0 0;
}
.connection .ty-muted {
  font-size: var(--fs-sm);
}
.actions {
  justify-content: space-between;
  gap: 3px;
}
.actions button {
  padding-inline: 5px;
}
@media (max-width: 720px) {
  .topics {
    gap: 5px;
  }
  .topics button {
    padding: 5px 8px;
    font-size: 14px;
  }
  .route-title {
    margin-top: 12px;
    padding: 6px 10px;
    gap: 4px;
  }
  .route-title strong {
    flex: 1;
    font-size: 15px;
  }
  .route-title:has(.locate) strong {
    flex-basis: 100%;
  }
  .route-title .locate {
    margin: 0;
    padding: 0;
  }
  .pages {
    gap: 4px;
    font-size: 14px;
  }
  .paths {
    grid-template-columns: 1fr;
    gap: 0;
    padding-left: 16px;
    margin-left: 12px;
    border-left: 2px dashed #78a596;
  }
  .paths article {
    display: grid;
    grid-template-columns: min(26%, 102px) minmax(0, 1fr);
    margin-top: 12px;
  }
  .paths article::before {
    left: -18px;
    top: 50%;
    height: 0;
    width: 16px;
    border: 0;
    border-top: 2px dashed #78a596;
  }
  .paths article::after {
    left: -23px;
    top: calc(50% - 4px);
  }
  .picture img {
    height: 100%;
    position: absolute;
    inset: 0;
    border-radius: 17px 0 0 17px;
  }
  .picture small {
    font-size: 12px;
    left: 3px;
    padding: 2px 4px;
  }
  .connection {
    padding: 10px 8px 4px;
  }
  .connection h3 {
    font-size: 1rem;
  }
  .connection p {
    margin-top: 3px;
    font-size: var(--fs-sm);
  }
  .connection .actions {
    padding-top: 0;
  }
}
@media (max-height: 680px) and (max-width: 540px) {
  .chart header h2,
  .route-title:has(.locate) strong {
    display: none;
  }
  .chart .topics {
    margin-top: 0;
  }
  .chart .route-title {
    margin-top: 8px;
    padding-block: 0;
  }
  .chart .paths article {
    margin-top: 8px;
  }
}
</style>
