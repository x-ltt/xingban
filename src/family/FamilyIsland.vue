<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { TOWN_ACTIVITIES, TOWN_STORIES, type TownCard } from '../data/town';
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

const props = defineProps<{ paused:boolean }>();
const emit = defineEmits<{ choose:[string]; reset:[] }>();
const { town } = provideIsland();
const route = useRoute();
const router = useRouter();
const host = ref<HTMLElement>();
const game = computed(() => String(route.query.game || ''));
const story = computed(() => Object.hasOwn(TOWN_STORIES, String(route.query.story)) ? TOWN_STORIES[String(route.query.story)] : undefined);
const branch = ref('');
const result = computed(() => story.value?.branches[branch.value]);
const workshop = computed(() => TOWN_ACTIVITIES.filter(activity => activity.type !== 'story'));
const temporary = computed(() => route.query.cards === '1');
function showCards() { void router.push('/family/island?cards=1'); }
function keep(card: Omit<TownCard,'id'|'shared'>) {
  town.cards.push({ ...card, id:crypto.randomUUID(), shared:false });
  showCards();
}
watch(() => route.fullPath, () => { branch.value = ''; emit('reset'); });
watch([host,game], ([element, type],_,cleanup) => {
  if (!element) return;
  if (type === 'bag') {
    cleanup(mountBag(element,town.bag,{
      onChange(value) { town.bag = value; return true; },
      onFinish(draft) { keep({ activityId:'bag', ...draft }); },
    }));
  } else if (type === 'rail') {
    cleanup(mountStation(element,town.station,{ onChange(value) { town.station = value; return true; } }));
  }
}, {flush:'post'});
</script>
<template>
  <section class="island" v-show="!props.paused">
    <div class="ty-actions">
      <RouterLink v-if="game || story || temporary" class="btn" to="/family/island"><Icon name="back"/>回小岛</RouterLink>
      <button v-if="!temporary" class="ghost" @click="showCards">我的卡片</button>
    </div>
    <template v-if="temporary">
      <h2>我的卡片</h2><p>只在这次小岛里保留，离开后就收起来。</p>
      <p v-if="!town.cards.length">可以从故事里选一句话，或在游戏里做一张卡。</p>
      <div class="ty-actions" v-for="(card, index) in town.cards" :key="card.id">
        <button @click="emit('choose',card.phrase)">{{ card.phrase }}</button>
        <button class="ghost" @click="town.cards.splice(index,1)">移除</button>
        <ol v-if="card.items"><li v-for="item in card.items" :key="item">{{ item }}</li></ol>
      </div>
    </template>
    <article v-else-if="story" class="ty-sheet">
      <h2>{{ story.title }}</h2><p>{{ story.intro }}</p>
      <img class="ty-child-image" :src="story.image" :alt="story.alt">
      <div class="ty-actions">
        <button v-for="(option,key) in story.branches" :key="key" :aria-pressed="branch === key" @click="branch=String(key);emit('reset')">{{ option.label }}</button>
      </div>
      <div v-if="result" class="ty-inset" aria-live="polite">
        <h3>{{ result.title }}</h3><p>{{ result.text }}</p>
        <div class="ty-actions">
          <button class="primary" @click="emit('choose',result.phrase)">{{ result.phrase }}</button>
          <button @click="keep({activityId:String(route.query.story),theme:result.theme,phrase:result.phrase})">收进我的卡片</button>
        </div>
      </div>
    </article>
    <div v-else-if="(game==='bag'||game==='rail') && !paused" :key="game" ref="host"></div>
    <RoutineGame v-else-if="game==='routine'"/>
    <TrailGame v-else-if="game==='trail'"/>
    <DrawGame v-else-if="game==='draw'"/>
    <template v-else-if="game==='play'">
      <div v-if="!paused" class="rhythm">
        <SignalGame v-if="route.query.echo==='signal'"/>
        <EchoGame v-else-if="route.query.echo" :scene="String(route.query.echo)"/>
        <TurnGame v-else/>
      </div>
    </template>
    <template v-else>
      <h2>游戏工坊</h2>
      <div class="ty-gallery">
        <RouterLink v-for="item in workshop" :key="item.id" class="ty-tile" :to="islandLink(item.path)">
          <img :src="item.image" alt="" loading="lazy"><strong>{{ item.title }}</strong><small>{{ item.summary }}</small>
        </RouterLink>
      </div>
      <h2>情境故事</h2>
      <div class="ty-gallery">
        <RouterLink v-for="(item,key) in TOWN_STORIES" :key="key" class="ty-tile" :to="{path:'/family/island',query:{story:key}}">
          <img :src="item.image" alt="" loading="lazy"><strong>{{ item.title }}</strong><small>{{ item.summary }}</small>
        </RouterLink>
      </div>
    </template>
  </section>
</template>
<style scoped>
.island { display:grid; grid-template-columns:minmax(0,1fr); gap:15px; }
.island h2 { margin-top:10px }
.rhythm { max-width:680px; margin-inline:auto; width:100% }
</style>
