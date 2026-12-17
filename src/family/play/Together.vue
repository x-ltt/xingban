<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSession } from './session';
import { sceneStyles } from './journey';
import { favorites, toys } from './story';
import { cloneData } from '../data';
import { freePlace } from './placement';
import Toy from './Toy.vue';
import Buddy from './Buddy.vue';
defineProps<{ pet: boolean }>();
const { state: s, go, blocked } = useSession();
const teaching = computed(() => (s.page === 'prefs' ? s.last : s.page) === 'teach');
const lessons = [
  {
    title: '收书包',
    toy: 2,
    ask: '我找不到要带的东西了。',
    choices: ['先看看清单', '一起找找', '先放一放'],
    answers: ['点点打开清单，一样一样看。', '点点请家人一起来找。', '点点把书包放下了。'],
    items: [10, 5, 3],
  },
  {
    title: '太吵了',
    toy: 9,
    ask: '这里有点吵，我想安静。',
    choices: ['去树下', '请小声一点', '先离开'],
    answers: ['点点坐到了树下。', '音乐停了一会儿。', '点点回到小屋。'],
    items: [1, 9, 0],
  },
  {
    title: '都想玩',
    toy: 8,
    ask: '小兔和我都想玩这辆车。',
    choices: ['问问小兔', '轮流玩', '玩别的'],
    answers: ['小兔想一起推车。', '小兔先开，再换点点。', '点点选了小火车。'],
    items: [11, 8, 2],
  },
];
const games = ['小店', '一起种花园', '开船'];
const game = ref(-1);
const lesson = computed(() => lessons[game.value]);
const first = ref(-1),
  second = ref(-1);
const exchanged = ref(false);
const turn = computed(() => (exchanged.value !== first.value >= 0 ? '家人' : '我'));
const goods = computed(() => favorites(s.island.likes).slice(0, 4));
const plants = [1, 7, 3, 0];
const piers = ['小屋', '花园', '车站'];
const piersArt = [0, 7, 2];
const dock = [16, 50, 84];
const applied = ref(false);
const matched = computed(() => first.value === second.value);
const scene = computed(() => (teaching.value ? [4, 5, 6][game.value] : [6, 7, 7][game.value]));
function reset(n = game.value) {
  game.value = n;
  first.value = second.value = -1;
  applied.value = false;
}

function choose(i: number) {
  if (blocked.value) return;
  if (first.value === -1) first.value = i;
  else second.value = i;
}
function plant() {
  if (s.island.pieces.length > 30 || applied.value) return;
  s.history.push(cloneData(s.island.pieces));
  s.redo = [];
  [first.value, second.value].forEach((toy, i) =>
    s.island.pieces.push({ toy, ...freePlace(s.island.pieces, 2, i === 0 ? 'left' : 'right'), facing: !!i }),
  );
  applied.value = true;
}
const hint = computed(() => {
  if (game.value === 0) return first.value < 0 ? '顾客想要什么？' : '店员，拿给我看看';
  if (game.value === 1) return first.value < 0 ? '左边放什么？' : '右边放什么？';
  return first.value < 0 ? '领航员，想去哪儿？' : '船长，开到哪里？';
});
</script>
<template>
  <section class="play-stage" :style="sceneStyles[scene ?? 5]">
    <article v-if="game === -1" class="studio-paper">
      <h2>{{ teaching ? '点点有件事想问你' : '一部手机，两个人玩' }}</h2>
      <div class="play-actions">
        <button
          v-for="(name, i) in teaching ? lessons.map((t) => t.title) : games"
          :key="name"
          @click="reset(i)"
        >
          <Toy :id="teaching ? lessons[i].toy : [8, 7, 5][i]" />{{ name }}
        </button>
      </div>
      <p v-if="!teaching">轮到谁，就把手机递给谁。也可以一个人试试。</p>
    </article>
    <template v-else-if="teaching">
      <div class="classmate">
        <Buddy v-if="pet && !s.solo" :quiet="first >= 0" /><Toy
          :id="first < 0 ? lesson.toy : lesson.items[first]"
        />
      </div>
      <article class="studio-paper">
        <h2 aria-live="polite">{{ first < 0 ? lesson.ask : lesson.answers[first] }}</h2>
        <div class="play-actions">
          <template v-if="first < 0"
            ><button v-for="(a, i) in lesson.choices" :key="a" @click="choose(i)">{{ a }}</button></template
          >
          <template v-else
            ><button @click="reset()">换个办法</button
            ><button
              @click="
                go('story');
                s.story.thing = lesson.items[first];
                s.story.path = [];
              "
            >
              接着编故事
            </button></template
          >
          <button @click="reset(-1)">换个问题</button>
        </div>
      </article>
    </template>
    <template v-else>
      <div v-if="game === 2" class="ocean">
        <div v-for="(id, i) in piersArt" :key="id" :class="{ flag: first === i }">
          <Toy :id="id" />{{ piers[i] }}
        </div>
        <svg
          aria-label="小船"
          role="img"
          viewBox="0 0 100 70"
          :style="{ left: (second === -1 ? 49 : dock[second]) + '%', top: second < 0 ? '73%' : '57%' }"
        >
          <path d="M51 4V54" stroke="#663c21" stroke-width="4" />
          <path d="M45 6L7 46H45Z" fill="#fffae5" />
          <path d="M56 16L88 45H56Z" fill="#dc7145" />
          <path d="M4 50H96L79 66H22Z" fill="#995021" />
          <path d="M8 53H92" stroke="#ffc956" stroke-width="5" />
        </svg>
      </div>
      <div v-else-if="first !== -1" class="trade">
        <Toy :id="first" /><span>{{ game === 1 ? '和' : '拿到' }}</span>
        <Toy v-if="second !== -1" :id="second" /><span v-else>？</span>
      </div>
      <article class="studio-paper">
        <template v-if="second === -1">
          <h2 aria-live="polite">{{ turn }} · {{ hint }}</h2>
          <div class="play-actions">
            <button
              v-for="id in game === 0 ? goods : game === 1 ? plants : [0, 1, 2]"
              :key="id"
              @click="choose(id)"
            >
              <Toy v-if="game !== 2" :id="id" />{{ game === 2 ? piers[id] : toys[id] }}
            </button>
          </div>
        </template>
        <template v-else>
          <h2 v-if="game === 1">
            {{ applied ? '已经放到岛上了' : toys[first] + '和' + toys[second] + '在一起' }}
          </h2>
          <h2 v-else-if="game === 2">
            到了{{ piers[second] }}。{{ matched ? '一起下船吗？' : '还想去' + piers[first] + '吗？' }}
          </h2>
          <h2 v-else>
            {{ matched ? '是我想要的' + toys[first] : '我想要' + toys[first] + '，拿到的是' + toys[second] }}
          </h2>
          <div class="play-actions">
            <button v-if="game === 1 && !applied" :disabled="s.island.pieces.length > 30" @click="plant">
              {{ s.island.pieces.length > 30 ? '岛上放满了' : '放到我的岛' }}
            </button>
            <button v-if="game === 2" @click="go((['build', 'calm', 'travel'] as const)[second])">
              在这里下船
            </button>
            <button v-if="game !== 1 && !matched" @click="second = -1">
              {{ game === 2 ? '再开一次' : '请换一个' }}
            </button>
            <button v-if="game === 0" @click="reset()">这次不要了</button>
          </div>
        </template>
        <div class="play-actions">
          <button
            @click="
              exchanged = !exchanged;
              reset();
            "
          >
            交换角色
          </button>
          <button @click="reset(-1)">换个游戏</button>
          <button v-if="first !== -1" @click="reset()">再玩一次</button>
        </div>
      </article>
    </template>
  </section>
</template>
<style scoped>
.classmate,
.trade {
  display: flex;
  align-items: end;
  gap: 0.6em;
  --toy: clamp(58px, 20dvh, 180px);
}
.trade span {
  padding: 0.4em 0.7em;
  background: var(--linen);
  border-radius: 18px;
}
.ocean {
  width: min(98%, 780px);
  height: clamp(100px, 29dvh, 260px);
  display: flex;
  justify-content: space-around;
  position: relative;
  background: #91dcd5;
  border-radius: 34px;
}
.ocean div {
  display: flex;
  align-items: center;
  padding: 0.25em;
  background: #fff4cc;
  border-radius: 24px;
  align-self: start;
  --toy: 2em;
}
.ocean .flag {
  outline: 4px solid #bb5b36;
}
.ocean svg {
  width: clamp(46px, 13%, 100px);
  position: absolute;
  transform: translate(-50%, -10%);
  transition:
    left 1s ease-in-out,
    top 0.9s ease-in;
}
</style>
