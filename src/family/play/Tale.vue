<script setup lang="ts">
import { computed, ref } from 'vue';
import { useSession, newStory } from './session';
import { favorites, toys, describe, choices } from './story';
import { sceneStyles, scenes } from './journey';
import Toy from './Toy.vue';
import Weather from './Weather.vue';
import Buddy from './Buddy.vue';
import Sketch from './Sketch.vue';
import Record from './Record.vue';
defineProps<{ pet: boolean }>();
const emit = defineEmits<{ recording: [boolean]; share: [] }>();
const confirmNew = ref(false);
const { state: s } = useSession();
const tale = computed(() => s.story);
const fields = ['主角', '地点', '带什么', '天气', '发生什么', '加画和声音'];
const editor = ref(-1);
const lines = computed(() => describe(tale.value));
const options = computed(() => choices(tale.value));
const skies = ['晴天', '下雨', '下雪'] as const;
const events = ['找不到了', '想一起玩', '想歇一会'] as const;
function changed() {
  editor.value = -1;
  s.story.path = [];
}
function chooseBranch(i: number) {
  const action = options.value[i];
  tale.value.path.push(i);
  if (action === '画下来') editor.value = 5;
  if (action === '告诉家人') emit('share');
}
function restart() {
  s.story = newStory(s.island);
  s.illustration = { art: '', voice: '' };
  confirmNew.value = false;
}
</script>
<template>
  <section class="play-stage tale" :style="sceneStyles[tale.place]">
    <Weather :sky="tale.sky" />
    <div class="play-actions story-tabs">
      <button
        v-for="(f, i) in fields"
        :key="f"
        :aria-pressed="editor === i"
        @click="editor = editor === i ? -1 : i"
      >
        {{ f }}
      </button>
    </div>
    <article v-if="editor >= 0" class="studio-paper" :class="{ illustrate: editor === 5 }">
      <div v-if="editor === 0" class="play-actions">
        <button
          v-for="i in [11, 4, 2, 8]"
          :key="i"
          @click="
            tale.lead = i;
            changed();
          "
        >
          <Toy :id="i" />{{ toys[i] }}
        </button>
      </div>
      <div v-if="editor === 1" class="play-actions">
        <button
          v-for="(name, i) in scenes"
          :key="i"
          @click="
            tale.place = i;
            changed();
          "
        >
          {{ name }}
        </button>
      </div>
      <div v-if="editor === 2" class="play-actions">
        <button
          v-for="i in favorites(s.island.likes)"
          :key="i"
          @click="
            tale.thing = i;
            changed();
          "
        >
          <Toy :id="i" />{{ toys[i] }}
        </button>
      </div>
      <div v-if="editor === 3" class="play-actions">
        <button
          v-for="sky in skies"
          :key="sky"
          @click="
            tale.sky = sky;
            changed();
          "
        >
          {{ sky }}
        </button>
      </div>
      <div v-if="editor === 4" class="play-actions">
        <button
          v-for="e in events"
          :key="e"
          @click="
            tale.event = e;
            changed();
          "
        >
          {{ e }}
        </button>
      </div>
      <template v-if="editor === 5"
        ><Sketch /><Record @recording="$emit('recording', $event)" />
        <div
          v-if="(s.post.art && !s.illustration.art) || (s.post.voice && !s.illustration.voice)"
          class="play-actions"
        >
          <button v-if="s.post.art && !s.illustration.art" @click="s.illustration.art = s.post.art">
            用明信片的画
          </button>
          <button v-if="s.post.voice && !s.illustration.voice" @click="s.illustration.voice = s.post.voice">
            用明信片的录音
          </button>
        </div>
        <small>这份插图和录音只属于当前故事。</small></template
      >
      <button @click="editor = -1">回故事</button>
    </article>
    <template v-else>
      <div class="cast" :class="{ near: tale.path[0] === 1 }">
        <Toy :id="tale.lead" /><Toy
          v-if="tale.event !== '找不到了' || tale.path.length > 1"
          :id="tale.thing"
        />
        <Buddy v-if="pet && !s.solo && (tale.event === '想一起玩' || tale.path.length)" />
      </div>
      <article class="studio-paper">
        <h2 aria-live="polite">{{ lines.at(-1) }}</h2>
        <div class="play-actions">
          <button v-for="(option, i) in options" :key="option" class="main" @click="chooseBranch(i)">
            {{ option }}
          </button>
          <button
            v-if="tale.path.length"
            @click="
              confirmNew = false;
              tale.path.pop();
            "
          >
            退回一步
          </button>
          <button v-if="!options.length && !confirmNew" @click="confirmNew = true">新故事</button>
          <template v-if="confirmNew"
            ><p>新故事会替换现在的故事、画和录音。</p>
            <button @click="confirmNew = false">保留这份</button
            ><button @click="restart">换成新故事</button></template
          >
        </div>
        <details v-if="tale.path.length || s.illustration.art || s.illustration.voice">
          <summary>翻看故事</summary>
          <p v-for="line in lines" :key="line">{{ line }}。</p>
          <img v-if="s.illustration.art" :src="s.illustration.art" width="210" alt="我画的插图" /><audio
            v-if="s.illustration.voice"
            controls
            :src="s.illustration.voice"
          ></audio>
        </details>
      </article>
    </template>
  </section>
</template>
<style scoped>
.cast {
  display: flex;
  align-items: end;
  justify-content: center;
  gap: 6vw;
  --toy: clamp(50px, 18dvh, 155px);
  transition: gap 0.4s;
  padding-inline: 1.5em;
}
.cast:before {
  content: '';
  position: absolute;
  bottom: -0.34em;
  left: 0;
  width: 100%;
  height: 1.4em;
  border-radius: 50%;
  background: #edc58f;
  box-shadow:
    0 5px #9d6744,
    0 9px 5px #31281544;
  z-index: -1;
}
.cast i {
  filter: drop-shadow(2px 4px 3px #42311a38);
}
.cast.near {
  gap: 5px;
}
.story-tabs {
  gap: 4px;
}
.play-studio .story-tabs button {
  padding: 0.45em;
}
@media (orientation: landscape) and (max-height: 540px) {
  .play-studio .play-stage.tale:has(.cast) {
    display: grid;
    grid-template-columns: minmax(0, 28%) minmax(0, 1fr);
    grid-template-rows: auto 1fr;
    align-content: start;
    justify-items: center;
    gap: 5px;
    padding-block: 4px;
  }
  .story-tabs {
    grid-column: 1/-1;
  }
  .play-studio .story-tabs button {
    padding: 0.18em 0.36em;
    font-size: 14px;
  }
  .play-stage .cast {
    padding: 0;
    gap: 2px;
    --toy: min(6.8vw, 15dvh);
  }
  .cast:before {
    left: -5%;
    width: 110%;
  }
  .play-studio .tale .studio-paper {
    padding: 0.4em 0.55em;
    gap: 0.3em;
  }
  .play-studio .tale h2 {
    font-size: 1.04em;
  }
  .play-studio .tale .studio-paper button {
    padding: 0.25em 0.36em;
  }
  .play-studio .tale .play-actions {
    gap: 4px;
  }
}
@media (orientation: portrait) and (max-height: 780px) {
  .play-studio .play-stage.tale:has(.cast) {
    gap: 6px;
    padding-block: 6px;
  }
  .tale .cast {
    --toy: clamp(46px, 10dvh, 80px);
    margin-bottom: 8px;
    gap: 4px;
  }
  .play-studio .tale .studio-paper {
    padding: 9px;
    gap: 6px;
  }
  .play-studio .tale .studio-paper h2 {
    font-size: 1.05em;
  }
  .play-studio .tale .story-tabs {
    order: 2;
    justify-content: center;
  }
  .play-studio .tale:has(.cast) .story-tabs button {
    padding: 4px;
  }
}
@media (orientation: landscape) and (max-height: 540px) {
  .tale:has(.illustrate) .story-tabs {
    display: none;
  }
  .play-studio .tale .illustrate {
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
    width: min(100%, 900px);
    gap: 5px 14px;
  }
  .tale .illustrate :deep(.sketch) {
    grid-column: 1;
    grid-row: 1/6;
    gap: 5px;
  }
  .tale .illustrate :deep(canvas) {
    width: min(100%, 65dvh);
  }
  .tale .illustrate :deep(.play-actions) {
    gap: 3px;
  }
  .tale .illustrate :deep(.sketch button) {
    padding: 3px;
  }
  .tale .illustrate :deep(.sketch button[aria-label]) {
    min-width: 40px;
  }
  .tale .illustrate :deep(.sketch i) {
    width: 18px;
    height: 18px;
  }
  .tale .illustrate > button {
    grid-column: 2;
    grid-row: 1;
  }
}
</style>
