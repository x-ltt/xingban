<script setup lang="ts">
import { ref } from 'vue';
import { useSession } from './session';
import Sketch from './Sketch.vue';
import Toy from './Toy.vue';
const { state: s } = useSession();
const option = ref(s.island.likes.includes(2) ? 1 : 0);
const station = ref(0);
const pool = ref([25, 60, 42, 77]);
const direction = ref(1);
function ride() {
  if (station.value === 3) direction.value = -1;
  if (station.value === 0) direction.value = 1;
  station.value += direction.value;
}
</script>
<template>
  <section class="haven">
    <div class="play-actions">
      <button
        v-for="(name, i) in ['小鱼', '火车', '画画', '静静坐着']"
        :key="i"
        :aria-pressed="option === i"
        @click="option = i"
      >
        {{ name }}
      </button>
    </div>
    <div v-if="option === 0" class="pool">
      <button
        v-for="(x, i) in pool"
        :key="i"
        class="fish"
        :style="{ left: x + '%', top: 16 + 23 * i + '%' }"
        :aria-label="'小鱼 ' + (i + 1)"
        @click="pool[i] = 100 - x"
      >
        <svg viewBox="0 0 90 50" :style="{ transform: x < 50 ? 'scaleX(-1)' : '' }">
          <path
            d="M5 8 Q14 25 5 42 L28 32 Q57 56 85 25 Q57 -6 28 18Z"
            :fill="['#fac06b', '#fff0da', '#f9a895', '#b5dca0'][i]"
          />
          <circle cx="68" cy="22" r="3" fill="#234b40" />
        </svg>
      </button>
    </div>
    <button v-else-if="option === 1" class="train" aria-label="开往下一站" @click="ride">
      <span class="rail"></span>
      <span
        class="engine"
        :style="{ left: 14 + station * 24 + '%', transform: 'translateX(-50%) scaleX(' + -direction + ')' }"
        ><Toy :id="2"
      /></span>
      <span class="arrivals"
        ><span v-for="n in 4" :key="n">{{ n === station + 1 ? '到站了' : '○' }}</span></span
      >
    </button>
    <Sketch v-else-if="option === 2" />
    <div v-else class="silence"><p>慢慢来。</p></div>
  </section>
</template>
<style scoped>
.haven {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 100%;
  background: #cae7d9;
  padding: 10px var(--edge-r) 10px var(--edge-l);
  gap: 12px;
}
.pool,
.silence,
.play-studio .train {
  width: 100%;
  flex: 1;
  min-height: 150px;
  position: relative;
  background: #72b6b6;
  border-radius: 24px;
  overflow: hidden;
}
.play-studio .fish {
  position: absolute;
  transform: translate(-50%, -50%);
  background: none;
  border: 0;
  box-shadow: none;
  width: clamp(68px, 15vw, 152px);
  transition: left 1.8s ease-in-out;
  padding: 3px;
}
.fish svg {
  width: 100%;
}
.play-studio .train {
  background: #f7efd0;
  --toy: clamp(64px, min(25dvh, 20vw), 180px);
}
.engine {
  position: absolute;
  transition: left 1s ease-in-out;
  bottom: 32%;
}
.rail,
.arrivals {
  position: absolute;
  left: 2%;
  width: 96%;
}
.rail {
  bottom: 32%;
  height: 10px;
  border-block: 2px solid #736448;
  background: repeating-linear-gradient(90deg, transparent 0 12px, #736448 12px 16px);
}
.arrivals {
  bottom: 10%;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
}
.silence {
  display: grid;
  place-items: center;
  color: #275048;
  background: #dceddc;
}
</style>
