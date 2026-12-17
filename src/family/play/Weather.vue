<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import { useSession } from './session';
const props = defineProps<{ sky?: string }>();
const { state } = useSession();
const now = ref(new Date().getHours());
const tick = setInterval(() => (now.value = new Date().getHours()), 60000);
onBeforeUnmount(() => clearInterval(tick));
const hour = computed(() =>
  state.island.hour === '随时间'
    ? now.value < 6 || now.value > 18
      ? '夜晚'
      : now.value >= 16
        ? '傍晚'
        : '白天'
    : state.island.hour,
);
const weather = computed(() => props.sky ?? state.island.sky);
</script>
<template>
  <div
    class="air"
    aria-hidden="true"
    :data-hour="hour"
    :data-season="state.island.season"
    :data-weather="weather"
  >
    <i
      v-for="i in 32"
      :key="i"
      :style="{ left: ((i * 43) % 99) + '%', top: ((i * 29) % 96) + '%', animationDelay: -i * 0.73 + 's' }"
    ></i>
  </div>
</template>
<style scoped>
.air {
  position: absolute;
  inset: 0;
  z-index: 120;
  overflow: hidden;
  pointer-events: none;
}
.air[data-hour='傍晚'] {
  background: linear-gradient(20deg, #f3803520, #ff924c63);
}
.air[data-hour='夜晚'] {
  background: #1f29635c;
}
.air[data-hour='夜晚'] i {
  position: absolute;
  width: 3px;
  aspect-ratio: 1;
  border-radius: 50%;
  background: #fff8cc;
  box-shadow: 0 0 5px 2px #fff1b6;
}
.air:is(
    [data-weather='下雨'],
    [data-weather='下雪'],
    [data-season='冬'],
    [data-season='春'],
    [data-season='秋']
  )
  i {
  position: absolute;
  width: 7px;
  height: 5px;
  background: #ffdfed;
  border-radius: 70% 5% 60% 20%;
  animation: drift 11s linear infinite;
}
.air[data-season='秋'] i {
  background: #cf691b;
}
.air[data-season='冬'] i,
.air[data-weather='下雪'] i {
  background: #fff;
  border-radius: 50%;
}
.air[data-weather='下雨'] i {
  width: 2px;
  height: 15px;
  animation-duration: 2.7s;
  background: #e0faff;
}
@keyframes drift {
  0% {
    top: -10%;
    transform: translateX(25px) rotate(13deg);
  }
  100% {
    top: 110%;
    transform: translateX(-26px) rotate(22deg);
  }
}
</style>
