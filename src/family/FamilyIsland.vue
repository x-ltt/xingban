<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { TOWN_STORIES, type TownActivity, type TownCard } from '../data/town';
import { provideIsland } from '../town/gameSession';
import { islandLink } from './activity';
import { mountBag } from '../town/game/bag.mjs';
import { mountStation } from '../town/game/station.mjs';
import '../town/game/bag.css';
import '../town/game/station.css';
import DrawGame from '../components/town/DrawGame.vue';
import RoutineGame from '../components/town/RoutineGame.vue';
import TrailGame from '../components/town/TrailGame.vue';
import EchoGame from '../components/pet/EchoGame.vue';
import SignalGame from '../components/pet/SignalGame.vue';
import TurnGame from '../components/pet/TurnGame.vue';
import Icon from '../ui/Icon.vue';
import IslandMap from './IslandMap.vue';
import IslandWorld from './IslandWorld.vue';
import { destinations, emptyBag, sceneFor, shopStories, type PlayMode, type Supply } from './world';
import VoyageChart from './VoyageChart.vue';
import { highlightedVoyage, voyageById, voyageFor } from './voyageGraph';
import { islandCatalogue, islandPlaces } from './islandPlaces';

const props = defineProps<{
  paused: boolean;
  pet: boolean;
  interrupted: string;
  world: boolean;
  classic: boolean;
  expanded: boolean;
  notice: string;
}>();
const emit = defineEmits<{
  choose: [string];
  reset: [];
  classic: [boolean];
  share: [Supply[]];
  pause: [];
  finish: [];
  fullscreen: [];
}>();
const mode = defineModel<PlayMode>('mode', { required: true });
const bag = ref(emptyBag());
const shelf = ref<HTMLElement>();
const busy = ref(false);
watch(
  () => props.world,
  () => (busy.value = false),
);
function showShelf() {
  void nextTick(() => shelf.value?.scrollIntoView({ block: 'start' }));
}
const { town } = provideIsland();
const route = useRoute();
const router = useRouter();
const host = ref<HTMLElement>();
const game = computed(() => String(route.query.game || ''));
const story = computed(() =>
  Object.hasOwn(TOWN_STORIES, String(route.query.story))
    ? TOWN_STORIES[String(route.query.story)]
    : undefined,
);
const branch = ref('');
const result = computed(() => story.value?.branches[branch.value]);
const place = computed(() => islandPlaces.find((entry) => entry.id === route.query.place));
// Only remember a departure pier for this visit. Leaving the island clears it.
const lastPier = ref<string>();
const scene = computed(() => sceneFor(route.query.place));
watch(
  scene,
  (current) => {
    if (current !== 'map') lastPier.value = current === 'desk' ? 'home' : current;
  },
  { immediate: true },
);
const list = computed(() => route.query.view === 'list');
const chart = computed(() => route.query.view === 'routes');
const related = computed(() => voyageFor(String(route.query.story), branch.value));
const voyage = computed(() => highlightedVoyage(route.query.voyage));
const onRoute = computed(() => place.value && voyage.value?.islands.has(place.value.id));
const groups = computed(() => {
  if (!props.classic && scene.value === 'desk') return [islandPlaces[0]];
  if (!props.classic && scene.value === 'shop')
    return [
      {
        name: '小店里的故事',
        activities: islandCatalogue
          .flatMap((group) => group.activities)
          .filter((a) => shopStories.includes(a.id)),
      },
    ];
  if (!place.value) return islandCatalogue;
  if (!onRoute.value) return [place.value];
  const items = place.value.activities;
  return [
    {
      ...place.value,
      activities: [
        ...items.filter((item) => voyage.value?.activities.has(item.id)),
        ...items.filter((item) => !voyage.value?.activities.has(item.id)),
      ],
    },
  ];
});
const back = computed(() => ({
  path: '/family/island',
  query: {
    place: scene.value === 'map' ? undefined : scene.value,
    view: list.value ? 'list' : chart.value ? 'routes' : undefined,
    topic: chart.value ? voyageById(route.query.topic).id : undefined,
    voyage: voyage.value?.id,
  },
}));
function destination(activity: TownActivity) {
  const link =
    activity.type === 'story'
      ? { path: '/family/island', query: { story: activity.id } }
      : islandLink(activity.path);
  return { path: link.path, query: { ...link.query, ...back.value.query } };
}
const temporary = computed(() => route.query.cards === '1');
const browsing = computed(() => !game.value && !story.value && !temporary.value);
function showCards() {
  void router.push({ path: '/family/island', query: { ...back.value.query, cards: '1' } });
}
function keep(card: Omit<TownCard, 'id' | 'shared'>) {
  town.cards.push({ ...card, id: crypto.randomUUID(), shared: false });
  showCards();
}
watch(
  () => route.fullPath,
  () => {
    branch.value = '';
    emit('reset');
    document.getElementById('island-heading')?.focus({ preventScroll: true });
  },
);
watch(
  [host, game],
  ([element, type], _, cleanup) => {
    if (!element) return;
    if (type === 'bag') {
      cleanup(
        mountBag(element, town.bag, {
          onChange(value) {
            town.bag = value;
            return true;
          },
          onFinish(draft) {
            keep({ activityId: 'bag', ...draft });
          },
        }),
      );
    } else if (type === 'rail') {
      cleanup(
        mountStation(element, town.station, {
          onChange(value) {
            town.station = value;
            return true;
          },
        }),
      );
    }
  },
  { flush: 'post' },
);
</script>
<template>
  <section
    class="island"
    v-show="!props.paused"
    :inert="world && (paused || !!interrupted)"
    :aria-hidden="world && (paused || !!interrupted) ? true : undefined"
    :class="{ 'on-sea': classic && browsing && !place && !list && !chart && !interrupted }"
  >
    <IslandWorld
      v-if="world"
      v-model:mode="mode"
      :bag="bag"
      :scene="scene"
      :pet="pet"
      :origin="lastPier"
      :voyage="voyage"
      :inactive="paused || !!interrupted"
      :expanded="expanded"
      :notice="notice"
      @pause="emit('pause')"
      @classic="emit('classic', true)"
      @finish="emit('finish')"
      @fullscreen="emit('fullscreen')"
      @practice="emit('choose', $event)"
      @cards="showCards"
      @share="emit('share', $event)"
      @busy="busy = $event"
      @activities="showShelf"
    />
    <div v-else class="island-tools">
      <RouterLink v-if="!browsing" class="btn" :to="back" aria-current-value="false"
        ><Icon name="back" />回小岛</RouterLink
      >
      <RouterLink
        v-else-if="place"
        class="btn"
        :to="{ path: '/family/island', query: { voyage: voyage?.id } }"
        aria-current-value="false"
        ><Icon name="back" />回地图</RouterLink
      >
      <div v-else class="view-choices" role="group" aria-label="浏览方式">
        <RouterLink to="/family/island" :aria-current="!list && !chart ? 'true' : undefined">地图</RouterLink>
        <RouterLink
          :to="{
            path: '/family/island',
            query: {
              view: 'routes',
              topic: voyage?.id ?? (chart ? voyageById(route.query.topic).id : undefined),
            },
          }"
          :aria-current="chart ? 'true' : undefined"
          >航线</RouterLink
        >
        <RouterLink to="/family/island?view=list" :aria-current="list ? 'true' : undefined">清单</RouterLink>
      </div>
      <button v-if="!temporary" class="ghost" @click="showCards">
        <Icon name="copy" :size="17" />我的卡片
      </button>
    </div>
    <template v-if="temporary">
      <h2>我的卡片</h2>
      <p>只在这次小岛里保留，离开后就收起来。</p>
      <p v-if="!town.cards.length">可以从故事里选一句话，或在游戏里做一张卡。</p>
      <div class="ty-actions" v-for="(card, index) in town.cards" :key="card.id">
        <button @click="emit('choose', card.phrase)">{{ card.phrase }}</button>
        <button class="ghost" @click="town.cards.splice(index, 1)">移除</button>
        <ol v-if="card.items">
          <li v-for="item in card.items" :key="item">{{ item }}</li>
        </ol>
      </div>
    </template>
    <article v-else-if="story" class="ty-sheet">
      <h2>{{ story.title }}</h2>
      <p>{{ story.intro }}</p>
      <img class="ty-child-image" :src="story.image" :alt="story.alt" />
      <div class="ty-actions">
        <button
          v-for="(option, key) in story.branches"
          :key="key"
          :aria-pressed="branch === key"
          @click="
            branch = String(key);
            emit('reset');
          "
        >
          {{ option.label }}
        </button>
      </div>
      <div v-if="result" class="ty-inset" aria-live="polite">
        <h3>{{ result.title }}</h3>
        <p>{{ result.text }}</p>
        <div class="ty-actions">
          <button class="primary" @click="emit('choose', result.phrase)">{{ result.phrase }}</button>
          <button
            @click="
              keep({ activityId: String(route.query.story), theme: result.theme, phrase: result.phrase })
            "
          >
            收进我的卡片
          </button>
          <RouterLink
            v-if="related"
            class="ty-link"
            aria-current-value="false"
            :to="{ path: '/family/island', query: { view: 'routes', topic: related.id } }"
            >还有哪里能用？ <Icon name="arrow"
          /></RouterLink>
        </div>
      </div>
    </article>
    <div v-else-if="(game === 'bag' || game === 'rail') && !paused" :key="game" ref="host"></div>
    <RoutineGame v-else-if="game === 'routine'" />
    <TrailGame v-else-if="game === 'trail'" />
    <DrawGame v-else-if="game === 'draw'" />
    <template v-else-if="game === 'play'">
      <div v-if="!paused" class="rhythm">
        <SignalGame v-if="route.query.echo === 'signal'" />
        <EchoGame v-else-if="route.query.echo" :scene="String(route.query.echo)" />
        <TurnGame v-else />
      </div>
    </template>
    <VoyageChart v-else-if="chart" @practice="emit('choose', $event)" />
    <template v-else>
      <div
        ref="shelf"
        :inert="busy"
        :key="scene + (list ? 'list' : 'map')"
        class="shelf"
        :class="{ 'compact-list': list }"
      >
        <IslandMap
          v-if="!world && !place && !list"
          :pet="pet"
          :inactive="paused"
          :interrupted="interrupted"
          :origin="lastPier"
          :voyage="voyage"
        />
        <div v-if="world" class="ty-actions">
          <button class="ghost" @click="showCards"><Icon name="copy" />我的卡片</button>
          <RouterLink class="ty-link" to="/family/island?view=routes"
            ><Icon name="voyage" />去看航线</RouterLink
          >
        </div>
        <button v-if="classic" class="ghost" @click="emit('classic', false)">生活群岛</button>
        <div v-if="list && !classic" class="life-list" aria-label="直接去这里">
          <RouterLink
            v-for="entry in destinations"
            :key="entry.id"
            :aria-label="entry.name"
            :to="{ path: '/family/island', query: { place: entry.id } }"
          >
            <img
              :class="entry.id"
              :src="
                entry.id === 'desk'
                  ? '/town/bag.webp'
                  : entry.id === 'home'
                    ? '/town/world-house.webp'
                    : entry.id === 'rest'
                      ? '/town/world-park.webp'
                      : entry.id === 'play'
                        ? '/town/world-park.webp'
                        : entry.id === 'shop'
                          ? '/town/world-city.webp'
                          : '/town/school.webp'
              "
              alt=""
            />
            <span
              ><strong>{{ entry.name }}</strong
              ><small>{{ entry.hint }}</small></span
            ><Icon name="arrow" />
          </RouterLink>
        </div>
        <section v-for="group in groups" :key="group.name" class="collection">
          <header v-if="place && !world" :class="['arrival', place.id]">
            <span class="shore-picture" aria-hidden="true"></span>
            <div>
              <h2>{{ group.name }}</h2>
              <p class="ty-muted">{{ place.hint }}</p>
            </div>
          </header>
          <h2 v-else>{{ group.name }}</h2>
          <div class="ty-gallery">
            <RouterLink
              v-for="item in group.activities"
              :key="item.id"
              class="ty-tile"
              :to="destination(item)"
              aria-current-value="false"
            >
              <img :src="item.image" alt="" loading="lazy" />
              <strong>{{ item.title }}</strong>
              <small v-if="onRoute && voyage?.activities.has(item.id)" class="related-words">
                <Icon name="star" :size="15" />
                {{ voyage.stops.find((stop) => stop.id === item.id)?.option.phrase }}
              </small>
              <small v-else>{{ item.summary }}</small>
            </RouterLink>
          </div>
        </section>
      </div>
    </template>
  </section>
</template>
<style scoped>
.island {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
.island-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.island-tools .ghost {
  padding: 4px;
}
.view-choices {
  display: flex;
  background: var(--bg-sunk);
  border-radius: 14px;
  padding: 3px;
}
.view-choices a {
  display: grid;
  place-items: center;
  min-height: 44px;
  min-width: 62px;
  border-radius: 12px;
  font-weight: 600;
}
.view-choices a[aria-current] {
  background: var(--primary);
  color: white;
}
.on-sea .island-tools {
  padding-inline: clamp(10px, 3vw, 44px);
  background: var(--card);
}
.on-sea {
  gap: 0;
}
.on-sea .collection {
  width: min(100% - 32px, 1050px);
  margin-inline: auto;
}
@media (max-width: 370px) {
  .view-choices a {
    min-width: 51px;
  }
  .island-tools .ghost {
    font-size: 14px;
  }
}
.shelf {
  display: grid;
  gap: 24px;
  min-width: 0;
}
.collection h2 {
  font-size: clamp(1.25rem, 3vw, 1.5rem);
  margin-block-end: 14px;
}
.arrival {
  display: flex;
  align-items: center;
  margin-bottom: 16px;
  background: #ffefd0;
  border-radius: 18px;
  overflow: hidden;
}
.arrival .shore-picture {
  align-self: stretch;
  width: 40%;
  min-height: clamp(104px, 22vw, 165px);
  flex: none;
  background: url('/town/bay-strip.webp') 0 10% / 400% auto no-repeat #1393bf;
  mask-image: linear-gradient(to left, transparent, black 23%);
}
.arrival.change .shore-picture {
  background-position: 33.33% 8%;
}
.arrival.rest .shore-picture {
  background-position: 66.66% 9%;
}
.arrival.play .shore-picture {
  background-position: 100% 12%;
}
.arrival div {
  padding: 12px 12px 12px 6px;
}
.arrival h2 {
  margin: 0;
}
.arrival .ty-muted {
  font-size: var(--fs-sm);
  margin: 3px 0 0;
}
.ty-gallery .related-words {
  color: var(--primary-strong);
  font-weight: 600;
}
.related-words svg {
  vertical-align: middle;
  color: #95631a;
}
.collection .ty-tile {
  border-radius: 16px;
}
.collection .ty-tile:hover {
  border-color: var(--primary);
}
.collection .ty-gallery {
  margin: 0;
}
.compact-list .ty-gallery {
  grid-template-columns: 1fr;
  gap: 0;
}
.compact-list .ty-gallery .ty-tile {
  display: grid;
  grid-template-columns: min(28%, 116px) minmax(0, 1fr);
  grid-template-rows: auto 1fr;
  border: 0;
  border-radius: 0;
  background: transparent;
  padding-block: 12px;
  border-bottom: 1px solid var(--border);
}
.compact-list .ty-gallery .ty-tile:hover {
  background: var(--primary-tint);
}
.compact-list .ty-tile img {
  grid-row: 1 / -1;
  height: 100%;
  max-height: 96px;
  border-radius: 10px;
  aspect-ratio: 1.25;
}
.compact-list .ty-tile strong {
  padding: 0 12px;
}
.compact-list .ty-tile small {
  padding: 4px 12px 0;
}
@media (prefers-reduced-motion: no-preference) {
  /* Keep the sea's touch targets stationary from the first frame. */
  :global(html:not(.reduce-motion) .ty-explore .island:not(.on-sea) .shelf) {
    animation: arrive 260ms ease-out;
  }
  @keyframes arrive {
    from {
      opacity: 0.55;
      transform: translateY(7px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
}
@media (max-width: 540px) {
  .island {
    gap: 8px;
  }
  .shelf {
    gap: 18px;
  }
  .collection .ty-tile strong {
    padding: 10px 12px 0;
  }
  .collection .ty-tile small {
    padding: 4px 12px 12px;
  }
}
@media (orientation: landscape) and (max-height: 450px) {
  .island {
    gap: 4px;
  }
}
.rhythm {
  max-width: 680px;
  margin-inline: auto;
  width: 100%;
}
@media (min-width: 850px) {
  .on-sea .island-tools {
    position: absolute;
    top: 6px;
    left: 50%;
    transform: translateX(-50%);
    padding: 0;
    z-index: 2;
    gap: 24px;
    flex-wrap: nowrap;
  }
}
.life-list {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
  gap: 10px;
  margin: 8px auto 22px;
}
.life-list a {
  display: flex;
  align-items: center;
  gap: 12px;
  border-radius: 15px;
  padding: 7px 14px 7px 7px;
  background: var(--card);
  border: 1px solid var(--border);
  text-decoration: none;
  color: inherit;
}
.life-list img {
  width: 72px;
  height: 60px;
  object-fit: cover;
  border-radius: 10px;
}
.life-list img {
  object-position: 50% 10%;
}
.life-list img.play {
  object-position: 50% 99%;
}
.life-list img.shop {
  object-position: 50% 85%;
}
.life-list span {
  flex: 1;
}
.life-list small {
  display: block;
  color: var(--fg-soft);
}
.life-list a:hover {
  background: var(--primary-tint);
}
</style>
