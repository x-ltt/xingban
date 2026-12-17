<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import Icon from '../ui/Icon.vue';
import IslandMap from './IslandMap.vue';
import IslandScene from './IslandScene.vue';
import PackingDesk from './PackingDesk.vue';
import WorldSheet from './WorldSheet.vue';
import KitPicture from './KitPicture.vue';
import { useSession } from './play/session';
const PlayStudio = defineAsyncComponent(() => import('./play/PlayStudio.vue'));
const { state, go } = useSession();
import { scenes } from './scenes';
import {
  destinations,
  supplies,
  routeExample,
  placeItem,
  type PlayMode,
  type Voyage,
  type SceneId,
  type Supply,
  type BagState,
} from './world';

const props = defineProps<{
  scene: SceneId;
  bag: BagState;
  origin?: string;
  voyage: Voyage;
  pet: boolean;
  inactive: boolean;
  expanded: boolean;
  notice: string;
}>();
const emit = defineEmits<{
  practice: [string];
  share: [Supply[]];
  classic: [];
  cards: [];
  pause: [];
  finish: [];
  fullscreen: [];
  activities: [];
  busy: [boolean];
}>();
const mode = defineModel<PlayMode>('mode', { required: true });
const router = useRouter();
const message = ref('');
const settings = ref(false);
const showLabels = ref(true);
const settingsButton = ref<HTMLButtonElement>();
const overlay = ref(false);
const modal = computed(() => settings.value || overlay.value);
watch(
  () => modal.value || state.page !== 'map',
  (value) => emit('busy', value),
  { immediate: true },
);
const visiblePet = computed(() => props.pet && mode.value !== 'quiet');
const title = computed(() => destinations.find((p) => p.id === props.scene)?.name);
const example = computed(() => routeExample(props.scene, props.voyage));
const current = computed(() =>
  props.scene === 'map' || props.scene === 'desk' ? undefined : scenes[props.scene],
);
const modes = [
  { id: 'guided', name: '陪伴探索', description: '给我一点提示' },
  { id: 'free', name: '自由探索', description: '让我自己看看' },
  { id: 'quiet', name: '安静探索', description: '柔和画面，减少动效' },
] as const;
const to = (id: SceneId) => ({
  path: '/family/island',
  query: { place: id === 'map' ? undefined : id, voyage: props.voyage?.id },
});
function chooseMode(id: PlayMode) {
  mode.value = id;
  settings.value = false;
}
function more() {
  settings.value = false;
  emit('activities');
}
function toggleItem(id: Supply) {
  if (!props.bag.closed) placeItem(props.bag, id, !props.bag.items.includes(id));
}
watch(
  () => props.scene,
  () => {
    overlay.value = settings.value = false;
    message.value = '';
    go('map');
  },
);
</script>
<template>
  <div class="life-world" :class="['scene-' + scene, 'mode-' + mode]" :data-scene="scene">
    <PlayStudio
      v-if="state.page !== 'map'"
      :expanded="expanded"
      :notice="notice"
      :pet="pet"
      @fullscreen="emit('fullscreen')"
      @finish="emit('finish')"
    />
    <template v-else>
      <div class="world-stage">
        <header class="world-head" :inert="modal">
          <button v-if="scene === 'map'" class="world-brand my-isle" @click="go('hub')">
            <img v-if="visiblePet" src="/media/diandian-star.webp" alt="" draggable="false" />
            <Icon v-else name="map" />我的岛
          </button>
          <RouterLink
            v-else
            :to="to(scene === 'desk' ? 'home' : 'map')"
            class="world-back"
            :aria-label="scene === 'desk' ? '回家门口' : '回地图'"
          >
            <Icon name="back" />{{ title }}
          </RouterLink>
          <div class="world-tools">
            <RouterLink
              v-if="scene === 'map'"
              :to="{ path: '/family/island', query: { view: 'routes', topic: voyage?.id } }"
              aria-label="航线"
              ><Icon name="voyage" /><span>航线</span></RouterLink
            >
            <RouterLink v-else :to="to('map')" aria-label="海图"><Icon name="map" /></RouterLink>
            <button ref="settingsButton" aria-label="探索设置" @click="settings = true">
              <Icon name="gear" />
            </button>
            <button :aria-label="expanded ? '退出全屏' : '全屏探索'" @click="emit('fullscreen')">
              <Icon :name="expanded ? 'shrink' : 'expand'" />
            </button>
            <button aria-label="结束，回家庭" @click="emit('finish')">
              <Icon name="home" /><span>回家庭</span>
            </button>
          </div>
        </header>
        <div v-if="notice" class="screen-note" role="status">{{ notice }}</div>
        <div :key="scene" class="world-view" :inert="settings">
          <IslandMap
            v-if="scene === 'map'"
            :mode="mode"
            :pet="visiblePet"
            :origin="origin"
            :inactive="inactive || modal"
            interrupted=""
            :voyage="voyage"
          />
          <PackingDesk
            v-else-if="scene === 'desk'"
            :mode="mode"
            :bag="bag"
            :inactive="inactive || settings"
            @overlay="overlay = $event"
            @hint="message = $event"
            @share="emit('share', $event)"
          />
          <IslandScene
            :show-labels="showLabels"
            v-else
            :key="scene"
            :scene="scene"
            :mode="mode"
            :pet="visiblePet"
            :inactive="inactive || settings"
            @overlay="overlay = $event"
            @hint="message = $event"
            @desk="router.push(to('desk'))"
            @practice="emit('practice', $event)"
            @pause="emit('pause')"
          />
        </div>
        <div class="world-bubble" v-if="scene !== 'map' && !modal" aria-live="polite">
          <span
            v-if="message && (mode !== 'free' || scene === 'desk' || message !== current?.intro)"
            :key="message"
          >
            <img v-if="visiblePet && mode === 'guided'" src="/media/diandian-star.webp" alt="" />{{ message }}
          </span>
          <button
            v-if="example"
            :aria-description="example.option.phrase"
            @click="emit('practice', example.option.phrase)"
          >
            {{ voyage?.title }} · 试一试
          </button>
        </div>
        <WorldSheet
          v-if="settings"
          title="怎样玩更舒服？"
          :return-focus="settingsButton"
          @close="settings = false"
        >
          <label class="ty-check"><input type="checkbox" v-model="showLabels" />在物品旁显示文字</label>
          <div class="world-options">
            <button v-for="m in modes" :key="m.id" :aria-pressed="mode === m.id" @click="chooseMode(m.id)">
              <span
                >{{ m.name }}<small>{{ m.description }}</small></span
              >
            </button>
          </div>
          <div class="world-options">
            <button @click="more"><Icon name="list" />岛上活动</button>
            <button @click="emit('cards')"><Icon name="copy" />我的卡片</button>
            <button @click="emit('classic')"><Icon name="map" />经典地图</button>
            <button
              @click="
                settings = false;
                go('hub');
              "
            >
              我的岛
            </button>
          </div>
        </WorldSheet>
      </div>
      <section class="quick-land" :inert="modal">
        <template v-if="scene === 'map'">
          <h2>直接去这里</h2>
          <div class="shortcuts">
            <RouterLink v-for="place in destinations" :key="place.id" :to="to(place.id)">
              <Icon :name="place.icon" /><span
                >{{ place.name }}<small>{{ place.hint }}</small></span
              >
            </RouterLink>
          </div>
        </template>
        <template v-else-if="current">
          <h2>也可以这样说</h2>
          <button v-for="words in current.phrases" :key="words" @click="emit('practice', words)">
            <Icon name="knowledge" />{{ words }}
          </button>
        </template>
        <template v-else>
          <h2>{{ bag.closed ? '今天带上这些' : '想带什么？' }}</h2>
          <div class="shortcuts">
            <template v-for="item in supplies" :key="item.id">
              <button
                v-if="!bag.closed"
                :aria-pressed="bag.items.includes(item.id)"
                @click="toggleItem(item.id)"
              >
                <KitPicture :item="item.id" /><span
                  >{{ item.name
                  }}<small>{{ bag.items.includes(item.id) ? '点一下拿出' : '点一下装入' }}</small></span
                >
              </button>
              <span v-else-if="bag.items.includes(item.id)"
                ><KitPicture :item="item.id" />{{ item.name }}</span
              >
            </template>
          </div>
        </template>
      </section>
    </template>
  </div>
</template>
