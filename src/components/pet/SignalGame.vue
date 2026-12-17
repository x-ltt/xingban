<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { useGameSession } from '../../town/gameSession';
import { shareActivityCue } from '../../lib/activityCompanion';
import Icon from '../../ui/Icon.vue';

const { store } = useGameSession();
const moving = ref(false);
let pointer: number | null = null;

function start(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0 || pointer !== null) return;
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  pointer = event.pointerId;
  moving.value = true;
}

function stop() {
  pointer = null;
  moving.value = false;
}

function release(event: PointerEvent) {
  if (pointer === event.pointerId) stop();
}

function toggle() {
  if (moving.value) stop();
  else moving.value = true;
}

onMounted(() => window.addEventListener('blur', stop));
onBeforeUnmount(() => window.removeEventListener('blur', stop));
shareActivityCue('child-play', () => (moving.value ? { labels: [], stepIndex: null, pause: stop } : null));
</script>

<template>
  <section
    class="signal-game"
    :class="{ 'is-moving': moving, 'reduce-motion': store.prefs.reduceMotion }"
    aria-labelledby="signal-title"
  >
    <header>
      <h1 id="signal-title">我来当小指挥</h1>
      <p data-pet-avoid>按住下面的圆牌，点点就走。松手，它就停在原地。</p>
    </header>
    <div data-pet-avoid-group>
      <div class="signal-picture">
        <img
          class="signal-background"
          src="/town/train.webp"
          alt="有小火车和车站的彩绘小城"
          width="1536"
          height="1024"
        />
        <img class="signal-star" src="/media/diandian-star.webp" alt="" width="86" height="86" />
      </div>
      <div class="signal-controls">
        <button
          type="button"
          class="signal-pad"
          aria-label="按住请点点走，松手请点点停"
          :aria-pressed="moving"
          @pointerdown="start"
          @pointerup="release"
          @pointercancel="release"
          @lostpointercapture="release"
          @keydown.space.prevent="moving = true"
          @keyup.space.prevent="stop"
          @blur="stop"
          @click="$event.detail === 0 && toggle()"
        >
          <Icon :name="moving ? 'pause' : 'play'" :size="26" />
          <span>{{ moving ? '松手就停' : '按住让它走' }}</span>
        </button>
        <div class="signal-copy">
          <p class="signal-status" role="status">{{ moving ? '点点在走。' : '点点停着，等你发信号。' }}</p>
          <button type="button" class="signal-toggle" @click="toggle">
            {{ moving ? '点一下停住' : '也可以点一下出发' }}
          </button>
        </div>
      </div>
    </div>
    <p class="signal-home" data-pet-avoid>也可以拿一辆小车，让家人照着你的手势走和停。</p>
  </section>
</template>

<style scoped>
.signal-game {
  display: grid;
  gap: var(--sp-4);
}
.signal-game h1 {
  font-size: clamp(1.6em, 5vw, 2.4rem);
}
.signal-game header p,
.signal-home {
  color: var(--fg-soft);
  margin: 6px 0 0;
}
.signal-picture {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--primary-tint);
}
.signal-background {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1.93;
  object-fit: cover;
}
.signal-star {
  position: absolute;
  width: clamp(48px, 12vw, 82px);
  height: auto;
  left: 10%;
  top: 64%;
  transform: translate(-50%, -50%);
  animation: signal-walk 4s linear infinite alternate paused;
}
.signal-game.is-moving .signal-star {
  animation-play-state: running;
}
.signal-game.reduce-motion .signal-star {
  animation: none;
}
.signal-controls {
  display: flex;
  align-items: center;
  gap: var(--sp-4);
  margin-top: var(--sp-3);
}
.signal-pad {
  flex: none;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 3px;
  width: 100px;
  min-height: 100px;
  border-radius: 50%;
  background: #feeed0;
  border: 1px solid #c99b61;
  color: var(--primary-strong);
  touch-action: none;
  user-select: none;
  cursor: pointer;
  font-weight: 650;
}
.signal-pad[aria-pressed='true'] {
  background: #f4e4c4;
}
.signal-copy {
  min-width: 0;
}
.signal-status {
  font-weight: 650;
  margin: 0 0 var(--sp-2);
}
.signal-toggle {
  min-height: 44px;
}
@keyframes signal-walk {
  0% {
    left: 10%;
    top: 64%;
  }
  50% {
    left: 51%;
    top: 73%;
  }
  100% {
    left: 88%;
    top: 51%;
  }
}
@media (prefers-reduced-motion: reduce) {
  .signal-star {
    animation: none;
  }
}
</style>
