<script setup lang="ts">
import { computed, watch, onBeforeUnmount, ref } from 'vue';
import { useSession, visit } from './session';
import { scenes, sceneStyles, samples, spokenStep } from './journey';
import { useFamilyVoice } from '../familyVoice';
import Rehearse from './Rehearse.vue';
import SceneBoard from '../SceneBoard.vue';
import type { Work } from './works';
defineProps<{ pet: boolean }>();
const { state: s, blocked, go, speak, mode } = useSession();
const trip = computed(() => s.trip?.trip);
const photo = computed(() => s.trip?.photo);
const text = computed(() => trip.value?.steps[s.step] ?? '');
const voice = useFamilyVoice('schedule');
const outcome = ref('');
const order = computed(() => {
  const likes = s.island.likes;
  const first = likes
    .map((i) => ({ 2: 1, 4: 5, 5: 2, 8: 1, 9: 4, 10: 3, 11: 5, 7: 5 })[i])
    .filter((i): i is number => typeof i === 'number');
  return [...new Set([...first, ...scenes.map((_, i) => i)])];
});
function load(w: Work) {
  s.trip = w;
  s.stage = 0;
  s.step = 0;
  go('visit');
}
function repeat() {
  s.step = 0;
  outcome.value = '';
}

watch([blocked, text, mode, () => s.stage, () => s.page], () => {
  voice.stopSpeech();
  outcome.value = '';
});
onBeforeUnmount(voice.stopSpeech);
const stages = ['玩一遍', '看照片', '看纸卡', '到现场'];
</script>
<template>
  <article v-if="s.page === 'travel'" class="studio-paper">
    <h2>想去哪里看看？</h2>
    <button class="main" v-if="s.initial?.trip" @click="load(s.initial)">家人准备的预演</button>
    <div class="places">
      <button v-for="i in order" :key="i" @click="load(visit(i))">
        <i :style="sceneStyles[i]"></i>{{ samples[i][0] }}
      </button>
    </div>
  </article>
  <section
    v-else-if="trip"
    class="play-stage visit"
    :class="{ game: s.stage === 0 }"
    :style="s.stage === 0 ? sceneStyles[trip.backdrop] : {}"
  >
    <div class="play-actions stages">
      <template v-for="(label, i) in stages" :key="label">
        <button v-if="i !== 1 || photo" :aria-pressed="s.stage === i" @click="s.stage = i">
          {{ label }}
        </button>
      </template>
    </div>
    <Rehearse :pet="pet" v-if="s.stage === 0" :trip="trip" :text="text" />
    <article class="studio-paper">
      <SceneBoard v-if="s.stage === 1 && photo" :scene="photo" pictures @choose="speak($event, false)" />
      <div v-if="photo && s.stage < 3" class="play-actions cutouts">
        <template v-for="spot in photo.spots" :key="spot.label">
          <button v-if="spot.cut" @click="speak(spot.label, false)">
            <img :src="spot.cut" alt="" width="40" />{{ spot.label }}
          </button>
        </template>
      </div>
      <ol v-if="s.stage === 2" class="sequence">
        <li v-for="(step, i) in trip.steps" :key="i">
          <button :aria-pressed="s.step === i" @click="s.step = i">{{ step }}</button>
        </li>
      </ol>
      <small v-if="s.stage === 3">看看身边。可以把手机放下，或请家人帮忙。</small>
      <small v-else
        >{{ s.stage === 2 ? '也可以用打印的卡片' : '只是预演' }} · {{ s.step + 1 }} /
        {{ trip.steps.length }}</small
      >
      <h2 aria-live="polite">{{ text }}</h2>
      <div class="play-actions">
        <button v-if="s.step > 0" @click="s.step--">上一步</button>
        <button
          :disabled="voice.unavailable.value"
          @click="voice.speaking.value ? voice.stopSpeech() : voice.play(spokenStep(text))"
        >
          {{ voice.speaking.value ? '停止朗读' : '听这一步' }}
        </button>
        <button v-if="s.step < trip.steps.length - 1" class="main" @click="s.step++">看下一步</button>
        <button v-else @click="repeat">从头再看</button>
        <button @click="go('hub')">看到这里</button>
      </div>
      <p v-if="voice.notice.value" role="status">{{ voice.notice.value }}</p>
      <div class="play-actions" v-if="s.stage === 0 || s.stage === 3">
        <button @click="speak('请陪我一起。', s.stage !== 3)">陪我一起</button>
        <button @click="speak('和刚才说的不一样。', s.stage !== 3)">不一样了</button>
        <button
          v-if="s.stage === 0"
          @click="
            voice.stopSpeech();
            outcome = '好，就留在这一步。';
          "
        >
          等一下
        </button>
      </div>
      <p v-if="outcome" role="status">{{ outcome }}</p>
    </article>
  </section>
</template>
<style scoped>
.places {
  display: grid;
  width: 100%;
  grid-template-columns: repeat(auto-fit, minmax(min(130px, 44%), 1fr));
  gap: 0.6em;
}
.play-studio .places button {
  flex-direction: column;
  padding: 0.4em;
}
.places i {
  display: block;
  aspect-ratio: 1.6;
  width: 100%;
  border-radius: 0.7em;
}
.stages {
  gap: 4px;
}
.play-studio .stages button {
  padding: 0.45em 0.62em;
}
.sequence {
  display: grid;
  text-align: left;
  gap: 6px;
  margin: 0;
  padding-left: 1.5em;
}
@media (orientation: landscape) and (max-height: 500px) {
  .places {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .places i {
    height: clamp(36px, 15dvh, 82px);
  }
  .play-studio .places button {
    padding: 4px;
    gap: 1px;
  }
}
@media (orientation: landscape) and (max-height: 480px) {
  .play-stage.visit.game {
    flex-direction: row;
    flex-wrap: wrap;
    align-content: center;
    gap: 6px;
  }
  .stages {
    width: 100%;
  }
  .visit.game .studio-paper {
    max-width: 64%;
  }
  .visit.game .play-actions {
    gap: 4px;
  }
  .visit.game .play-actions button {
    padding: 0.38em 0.52em;
  }
  .visit.game .cutouts img {
    width: 30px;
  }
  .visit.game .studio-paper {
    gap: 4px;
    padding: 0.45em 0.75em;
  }
  .visit.game .studio-paper h2 {
    font-size: 1.12em;
  }
  .visit.game .studio-paper button {
    padding: 0.22em 0.42em;
  }
}
</style>
