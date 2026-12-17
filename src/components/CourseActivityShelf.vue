<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { TOWN_ACTIVITIES, type TownActivity } from '../data/town';
import Icon from '../ui/Icon.vue';
import CourseVideoShelf from './CourseVideoShelf.vue';
import RoutineCover from './town/RoutineCover.vue';
import RoutinePicture from './town/RoutinePicture.vue';

const props = defineProps<{ place?: string; child?: boolean }>();
const emit = defineEmits<{ 'update:place': [place: string] }>();
const categories = [
  {
    id: 'games',
    name: '小游戏',
    childName: '玩游戏',
    moreName: '更多小游戏',
    types: ['rail', 'draw', 'trail'],
    featuredId: 'rail',
    action: '开始搭建',
  },
  {
    id: 'music',
    name: '音乐与节奏',
    childName: '跟着节奏',
    moreName: '更多节奏玩法',
    types: ['rhythm'],
    featuredId: 'echo',
    action: '开始跟拍',
  },
  {
    id: 'stories',
    name: '情境故事与图卡',
    childName: '看故事',
    moreName: '更多故事',
    types: ['story'],
    featuredId: 'sport',
    action: '进入故事',
  },
  {
    id: 'daily',
    name: '生活练习',
    childName: '生活小练习',
    moreName: '更多生活小练习',
    types: ['bag', 'routine'],
    featuredId: 'bag',
    action: '打开清单',
  },
] as const;
type ActivityCategory = (typeof categories)[number]['id'];
type ChildCategory = ActivityCategory | 'videos';
const childOrder = ['stories', 'games', 'music', 'daily'];
const childCategories = [...categories].sort((a, b) => childOrder.indexOf(a.id) - childOrder.indexOf(b.id));
const childChoices = [...childCategories, { id: 'videos', childName: '看视频' } as const];
const route = useRoute();
const router = useRouter();
const selectedCategory = ref<ChildCategory>('stories');
const showAll = ref(false);
const choicesList = ref<HTMLUListElement>();
const previewCount = 7;
type ShelfActivity = Pick<
  TownActivity,
  'id' | 'path' | 'title' | 'image' | 'routineScene' | 'place' | 'summary' | 'type'
>;
const childActivities: ShelfActivity[] = [
  {
    id: 'trail-rain',
    type: 'trail',
    path: '/child-space/trail?scene=rain',
    title: '带点点找躲雨处',
    image: '/town/rain.webp',
    place: '出门和路上',
    summary: '拖着点点去屋檐下，看看放学下雨时可以在哪里等。',
  },
  {
    id: 'trail-join',
    type: 'trail',
    path: '/child-space/trail?scene=join',
    title: '带点点去操场',
    image: '/town/join.webp',
    place: '学校里',
    summary: '走到同学画画的地方，选问问、看看或自己画。',
  },
  {
    id: 'trail-quiet',
    type: 'trail',
    path: '/child-space/trail?scene=quiet',
    title: '带点点找安静处',
    image: '/town/quiet.webp',
    place: '学校里',
    summary: '走廊有点吵，带点点看看哪儿可以停一停。',
  },
  {
    id: 'rhythm-turns',
    type: 'rhythm',
    path: '/child-space/activity/C03-A02',
    title: '你一下，我一下',
    image: '/media/course-taking-turns.png',
    place: '一起动手',
    summary: '选铃鼓或安静动作，再决定这回合谁先来。',
  },
  {
    id: 'routine-tidy',
    type: 'routine',
    path: '/child-space/routine?scene=tidy',
    title: '鞋子和外套放哪儿',
    image: '/town/routine-pictures.png',
    routineScene: 'tidy',
    place: '家里',
    summary: '用图卡排好鞋子、外套和书的归位顺序。',
  },
  {
    id: 'routine-leave',
    type: 'routine',
    path: '/child-space/routine?scene=before-leaving',
    title: '排一排出门顺序',
    image: '/town/routine-pictures.png',
    routineScene: 'before-leaving',
    place: '出门和路上',
    summary: '背书包、拿水杯、穿鞋，排成出门前的小图卡。',
  },
];
const shelfActivities = computed(() =>
  props.child ? [...TOWN_ACTIVITIES, ...childActivities] : TOWN_ACTIVITIES,
);
const categoryIcons: Record<ChildCategory, string> = {
  stories: 'course',
  games: 'star',
  music: 'sound',
  daily: 'plan',
  videos: 'play',
};
const routineThumbnails: Record<string, string> = {
  routine: '放好书包',
  groceries: '苹果',
  snack: '放盘子',
  bedtime: '刷牙',
  'routine-tidy': '鞋子放上鞋架',
  'routine-leave': '拿水杯',
};

const groups = computed(() =>
  categories.flatMap((category) => {
    const items = shelfActivities.value.filter(
      (item) =>
        category.types.some((type) => type === item.type) && (!props.place || item.place === props.place),
    );
    const featured = items.find((item) => item.id === category.featuredId) ?? items[0];
    if (!featured) return [];
    return [
      {
        ...category,
        featured,
        title: featured.id === 'bag' ? '出门三步清单' : featured.title,
        action: featured.id === category.featuredId ? category.action : '打开活动',
        related: items.filter((item) => item.id !== featured.id),
      },
    ];
  }),
);

const categoryPlaces = computed(() => {
  const category = categories.find((item) => item.id === selectedCategory.value);
  return [
    ...new Set(
      shelfActivities.value
        .filter((item) => category?.types.some((type) => type === item.type))
        .map((item) => item.place),
    ),
  ];
});
const childGroup = computed(() => groups.value.find((group) => group.id === selectedCategory.value));
const activityChoices = computed(() =>
  childGroup.value ? [childGroup.value.featured, ...childGroup.value.related] : [],
);
const shownChoices = computed(() =>
  showAll.value ? activityChoices.value : activityChoices.value.slice(0, previewCount),
);

function selectCategory(category: ChildCategory) {
  selectedCategory.value = category;
  if (category !== 'videos' && props.place && !categoryPlaces.value.includes(props.place)) {
    emit('update:place', '');
  }
}

function chooseCategory(category: ChildCategory) {
  if (category === selectedCategory.value) return;
  showAll.value = false;
  selectCategory(category);
  void router.replace({ hash: '', query: { ...route.query, category } });
}

async function toggleMore() {
  showAll.value = !showAll.value;
  if (!showAll.value) return;
  await nextTick();
  choicesList.value?.querySelectorAll('a')[previewCount]?.focus();
}

watch([selectedCategory, () => props.place], () => {
  showAll.value = false;
});
watch(
  [() => route.hash, () => route.query.category],
  ([hash, category]) => {
    if (!props.child) return;
    const requested = childChoices.find((choice) => choice.id === category)?.id;
    if (hash === '#video-courses') selectCategory('videos');
    else selectCategory(requested ?? 'stories');
  },
  { immediate: true },
);
</script>

<template>
  <section
    class="activity-shelf"
    :class="{ 'activity-shelf-child': child }"
    :aria-label="child ? '互动故事与活动' : undefined"
    :aria-labelledby="child ? undefined : 'classified-activities-title'"
  >
    <header v-if="!child" class="activity-shelf-heading">
      <h2 id="classified-activities-title">分类活动</h2>
      <slot name="actions" />
    </header>
    <slot />
    <template v-if="child">
      <div class="classified-category-picker" role="group" aria-label="选一种想做的事">
        <button
          v-for="category in childChoices"
          :key="category.id"
          type="button"
          class="classified-category-button"
          :aria-pressed="selectedCategory === category.id"
          aria-controls="classified-selected-category"
          @click="chooseCategory(category.id)"
        >
          <Icon :name="categoryIcons[category.id]" :size="22" />
          <span>{{ category.childName }}</span>
        </button>
      </div>
      <div id="classified-selected-category">
        <CourseVideoShelf v-if="selectedCategory === 'videos'" child class="classified-video-section" />
        <template v-else>
          <slot v-if="categoryPlaces.length > 1" name="filters" :places="categoryPlaces" />
          <section
            v-if="childGroup"
            class="classified-directory-group"
            :class="'classified-' + childGroup.id"
          >
            <ul
              id="classified-activity-choices"
              ref="choicesList"
              class="classified-mini-grid"
              :class="{ 'classified-four-column': shownChoices.length === 5 }"
              :aria-label="childGroup.childName"
            >
              <li
                v-for="(item, index) in shownChoices"
                :key="item.id"
                :class="{ 'classified-lead-item': index === 0 }"
              >
                <RouterLink :to="item.path" class="classified-mini-card" data-pet-avoid>
                  <div
                    class="classified-mini-art"
                    :class="{ 'classified-object-art': item.id === 'echo' || routineThumbnails[item.id] }"
                    aria-hidden="true"
                  >
                    <RoutineCover v-if="index === 0 && item.type === 'routine'" :scene="item.routineScene" />
                    <RoutinePicture
                      v-else-if="routineThumbnails[item.id]"
                      :label="routineThumbnails[item.id]"
                    />
                    <img
                      v-else
                      :src="item.image"
                      alt=""
                      width="240"
                      height="144"
                      :loading="index === 0 ? 'eager' : 'lazy'"
                      decoding="async"
                    />
                  </div>
                  <div class="classified-mini-copy">
                    <h3>{{ item.id === childGroup.featured.id ? childGroup.title : item.title }}</h3>
                    <p>{{ item.summary }}</p>
                    <span v-if="index === 0" class="classified-lead-action">
                      {{ childGroup.action }} <Icon name="arrow" :size="18" />
                    </span>
                  </div>
                </RouterLink>
              </li>
            </ul>
            <button
              v-if="activityChoices.length > previewCount"
              type="button"
              class="classified-more-button"
              aria-controls="classified-activity-choices"
              :aria-expanded="showAll"
              @click="toggleMore"
            >
              {{ showAll ? '收起更多活动' : childGroup.moreName }}
            </button>
            <RouterLink
              v-if="childGroup.id === 'games'"
              :to="{ name: 'town-workshop' }"
              class="classified-workshop-link"
            >
              去游戏工坊 <Icon name="arrow" :size="16" />
            </RouterLink>
          </section>
          <p v-else class="classified-empty">这里暂时没有活动，可以换个地点看看。</p>
        </template>
      </div>
    </template>
    <div v-else class="classified-grid">
      <article v-for="group in groups" :key="group.id" :class="['classified-card', 'classified-' + group.id]">
        <h3 class="classified-label">{{ group.name }}</h3>
        <RouterLink :to="group.featured.path" class="classified-feature" data-pet-avoid>
          <div v-if="group.featured.routineScene" class="classified-routine-cover">
            <RoutineCover :scene="group.featured.routineScene" />
          </div>
          <img v-else :src="group.featured.image" alt="" width="156" height="104" loading="lazy" />
          <div class="classified-copy">
            <h4>{{ group.title }}</h4>
            <p>{{ group.featured.summary }}</p>
            <span class="classified-action">{{ group.action }} <Icon name="arrow" :size="16" /></span>
          </div>
        </RouterLink>
        <ul v-if="group.related.length" class="classified-related">
          <li v-for="item in group.related" :key="item.id">
            <RouterLink :to="item.path" data-pet-avoid>{{ item.title }}</RouterLink>
          </li>
        </ul>
      </article>
    </div>
  </section>
</template>

<style scoped>
.activity-shelf {
  display: grid;
  gap: 12px;
}
.activity-shelf-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 12px;
}
.activity-shelf h2 {
  margin: 0;
}
.classified-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.classified-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: #fcf0de;
}
.classified-music {
  background: #f9ede6;
}
.classified-stories {
  background: #edf1e5;
}
.classified-daily {
  background: #f9efd9;
}
.classified-label {
  margin: 0;
  color: var(--primary-strong);
  font-size: var(--fs-sm);
  font-weight: 700;
}
.classified-feature {
  display: grid;
  grid-template-columns: minmax(86px, 31%) minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  min-height: 104px;
  border-radius: 7px;
  color: var(--fg);
}
.classified-feature img {
  display: block;
  width: 100%;
  height: 104px;
  border-radius: 7px;
  object-fit: cover;
  background: #f7e7c9;
}
.classified-routine-cover {
  position: relative;
  height: 104px;
  overflow: hidden;
  border-radius: 7px;
}
.classified-music .classified-feature img {
  object-fit: contain;
}
.classified-copy h4 {
  margin: 0;
  font-size: var(--fs-h3);
}
.classified-copy p {
  margin: 3px 0 5px;
  color: var(--fg-soft);
}
.classified-action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--primary-strong);
  font-weight: 680;
}
.classified-feature:hover {
  text-decoration: none;
}
.classified-feature:hover .classified-action {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.classified-related {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin: auto 0 0;
  padding: 5px 0 0;
  border-top: 1px solid #58371d2b;
  list-style: none;
}
.classified-related a {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  color: var(--primary-strong);
  text-decoration: underline;
  text-decoration-color: #a27a54;
  text-underline-offset: 3px;
}
.activity-shelf-child {
  gap: 16px;
}
.classified-category-picker {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 9px;
}
.classified-category-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.classified-category-button svg {
  flex: none;
}
.classified-category-button,
.classified-more-button {
  appearance: none;
  min-height: 44px;
  padding: 8px 14px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--card);
  color: var(--fg);
  font-size: 15px;
  font-weight: 680;
  line-height: 1.4;
  text-align: center;
}
.classified-category-button:hover,
.classified-more-button:hover {
  background: var(--primary-tint);
}
.classified-category-button[aria-pressed='true'] {
  border-color: var(--primary-strong);
  background: var(--primary-fill);
  color: var(--primary-strong);
}
.classified-category-button:focus-visible,
.classified-more-button:focus-visible {
  outline: 2px solid var(--primary-strong);
  outline-offset: 2px;
}
.classified-category-button {
  min-height: 60px;
  padding: 10px 8px;
  font-size: 17px;
}
.activity-shelf-child .classified-directory-group {
  --activity-ink: #664326;
  --activity-surface: #fbefd5;
  --activity-line: #ead8b0;
  display: grid;
  gap: 12px;
  min-width: 0;
  background: none;
}
.activity-shelf-child .classified-stories {
  --activity-ink: #2d5269;
  --activity-surface: #e8f2f8;
  --activity-line: #cadce7;
}
.activity-shelf-child .classified-music {
  --activity-ink: #75422c;
  --activity-surface: #faeae0;
  --activity-line: #ead2c4;
}
.activity-shelf-child .classified-daily {
  --activity-ink: #465432;
  --activity-surface: #edf2e3;
  --activity-line: #d5dec7;
}
.classified-mini-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.classified-mini-grid li {
  min-width: 0;
}
.classified-four-column {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.classified-lead-item {
  grid-column: 1 / -1;
}
.classified-mini-card {
  display: grid;
  align-content: start;
  height: 100%;
  border: 1px solid var(--activity-line);
  border-radius: 14px;
  background: color-mix(in srgb, var(--activity-surface) 42%, var(--card));
  color: var(--fg);
  text-decoration: none;
}
.classified-lead-item .classified-mini-card {
  grid-template-columns: minmax(0, 0.96fr) minmax(0, 1fr);
  align-content: stretch;
  align-items: center;
  background: var(--activity-surface);
}
.classified-mini-card:hover {
  background: var(--activity-surface);
  border-color: var(--activity-ink);
  color: var(--fg);
  text-decoration: none;
}
.classified-mini-card:hover h3 {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.classified-mini-art {
  position: relative;
  display: grid;
  place-items: center;
  overflow: hidden;
  height: clamp(90px, 11vw, 138px);
  border-radius: 13px 13px 0 0;
  background: var(--activity-surface);
}
.classified-lead-item .classified-mini-art {
  align-self: stretch;
  height: auto;
  min-height: clamp(154px, 17vw, 190px);
  border-radius: 13px 0 0 13px;
}
.classified-mini-art img {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 47%;
}
.classified-object-art {
  background: #f9edd4;
}
.classified-object-art img {
  object-fit: contain;
}
.classified-object-art .routine-picture {
  width: min(100%, 100px);
}
.classified-mini-copy {
  padding: 10px 12px 12px;
}
.classified-mini-copy h3 {
  margin: 0;
  font-size: 17px;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.classified-mini-copy p {
  margin: 3px 0 0;
  font-size: 14px;
  line-height: 1.45;
  color: var(--fg-soft);
}
.classified-lead-item .classified-mini-copy {
  padding: 14px clamp(14px, 3vw, 28px);
}
.classified-lead-item h3 {
  font-size: clamp(20px, 3vw, 28px);
  line-height: 1.25;
}
.classified-lead-item p {
  margin-top: 6px;
  font-size: clamp(14px, 1.75vw, 16px);
}
.classified-lead-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  color: var(--activity-ink);
  font-weight: 700;
}
.classified-lead-action svg {
  flex: none;
}
.classified-mini-card:focus-visible {
  outline: 2px solid var(--activity-ink);
  outline-offset: 2px;
}
.classified-more-button {
  justify-self: start;
}
.classified-workshop-link {
  display: inline-flex;
  align-items: center;
  justify-self: start;
  gap: 6px;
  min-height: 44px;
  color: var(--primary-strong);
}
.classified-empty {
  margin-block: 8px 0;
}
.classified-video-section {
  margin: 0;
  padding: 0;
  border: 0;
}
@media (max-width: 700px) {
  .classified-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 11px;
  }
  .classified-four-column {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 620px) {
  .classified-mini-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 9px;
  }
  .classified-mini-art {
    height: clamp(78px, 22vw, 124px);
  }
  .classified-lead-item .classified-mini-card {
    grid-template-columns: minmax(0, 0.75fr) minmax(0, 1fr);
  }
  .classified-lead-item .classified-mini-art {
    min-height: 126px;
  }
  .classified-mini-copy {
    padding: 8px 9px 10px;
  }
  .classified-mini-copy h3 {
    font-size: 16px;
  }
  .classified-lead-item h3 {
    font-size: 20px;
  }
}
@media (max-width: 620px) {
  .classified-category-picker {
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 7px;
  }
  .classified-category-button {
    grid-column: span 2;
    flex-direction: column;
    gap: 4px;
    padding-inline: 4px;
    font-size: 15px;
  }
  .classified-category-button:nth-child(n + 4) {
    grid-column: span 3;
  }
  .classified-category-button svg {
    width: 19px;
    height: 19px;
  }
}
@media (max-width: 375px) {
  .classified-feature {
    gap: 8px;
  }
}
</style>
