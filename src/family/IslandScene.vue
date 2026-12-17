<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from 'vue';
import { scenes, talks, conversation, type Action, type Conversation, type Destination } from './scenes';
import { noMotion, type PlayMode } from './world';
import WorldSheet from './WorldSheet.vue';
import Icon from '../ui/Icon.vue';
const props = defineProps<{
  scene: Destination;
  showLabels: boolean;
  mode: PlayMode;
  inactive: boolean;
  pet: boolean;
}>();
const emit = defineEmits<{ practice: [string]; pause: []; desk: []; overlay: [boolean]; hint: [string] }>();
const current = computed(() => scenes[props.scene]);
const dialog = ref<Conversation>();
const selected = ref('');
const basket = ref('');
const goods = { apple: '苹果', orange: '橙子', plain: '原味牛奶' };
const far = ref(false);
const ball = ref<HTMLElement>();
const particle = ref<HTMLElement>();
let animation: Animation | undefined;
watch(dialog, (value) => emit('overlay', !!value));
watch(current, (value) => emit('hint', value.intro), { immediate: true });
watch(
  () => props.inactive,
  (blocked) => {
    if (blocked) {
      animation?.cancel();
      cancelThrow();
    }
  },
);
onBeforeUnmount(() => {
  animation?.cancel();
  cancelThrow();
  emit('overlay', false);
});

// A broad drop zone keeps passing possible even when the finger covers the ball.
let hand: { id: number; x: number; y: number; area: DOMRect } | undefined;
let dragged = false;
function touchBall(event: PointerEvent) {
  const node = ball.value;
  if (!event.isPrimary || event.button !== 0 || !node || !node.offsetParent) return;
  dragged = false;
  hand = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    area: node.offsetParent.getBoundingClientRect(),
  };
  node.setPointerCapture(event.pointerId);
}
function carry(event: PointerEvent) {
  if (!hand || hand.id !== event.pointerId || !ball.value) return;
  const dx = event.clientX - hand.x,
    dy = event.clientY - hand.y;
  if (!dragged && Math.hypot(dx, dy) < 8) return;
  dragged = true;
  animation?.cancel();
  ball.value.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
}
function cancelThrow() {
  if (ball.value) ball.value.style.transform = '';
  hand = undefined;
}
function drop(event: PointerEvent) {
  if (!hand || hand.id !== event.pointerId) return;
  const { left, top, width, height } = hand.area;
  const x = (event.clientX - left) / width,
    y = (event.clientY - top) / height;
  cancelThrow();
  if (!dragged || props.inactive) return;
  if (y < 0 || y > 1 || x < 0 || x > 1) return;
  if (far.value ? x < 0.58 : x > 0.58) {
    far.value = !far.value;
    emit('hint', far.value ? '接住啦！点球传回来。' : '球回到你这边啦。');
  }
}
function tapBall(event: MouseEvent) {
  if (!dragged || event.detail === 0) playBall(false);
}

function playBall(slide: boolean) {
  const el = ball.value;
  if (!el) return;
  animation?.cancel();
  far.value = slide ? false : !far.value;
  emit(
    'hint',
    slide ? '球滚下来啦！想再试一次吗？' : far.value ? '小伙伴接住啦，点球传回来。' : '球回到你这边啦。',
  );
  if (noMotion(props.mode)) return;
  // Normalised control points, keeping the contact patch on the slide and sand.
  const roll = [
    [9, 30, 0],
    [12, 35, 0.16],
    [18, 44, 0.29],
    [23, 47, 0.39],
    [27, 48, 0.46],
    [30, 56, 0.54],
    [33, 52, 0.63],
    [37, 64, 0.78],
    [39, 62, 0.85],
    [41, 70, 1],
  ];
  const pass = Array.from({ length: 21 }, (_, i) => {
    const t = i / 20,
      u = far.value ? t : 1 - t;
    return [41 + 36 * u, 70 - 18 * u - 88 * u * (1 - u), t];
  });
  animation = el.animate(
    (slide ? roll : pass).map(([x, y, t]) => ({
      left: x + '%',
      top: y + '%',
      rotate: (slide ? 400 : far.value ? 180 : -180) * t + 'deg',
      offset: t,
    })),
    { duration: slide ? 1400 : 670 },
  );
}
function playEffect(water: boolean) {
  animation?.cancel();
  if (!particle.value || noMotion(props.mode)) return;
  animation = particle.value.animate(
    water
      ? [
          { opacity: 0.2, transform: 'translateY(-100%)' },
          { opacity: 1, offset: 0.3 },
          { opacity: 0, transform: 'translateY(180%)' },
        ]
      : [
          { opacity: 1, transform: 'scale(.18)' },
          { opacity: 0, transform: 'scale(1.4)' },
        ],
    { duration: water ? 620 : 1100, iterations: 2 },
  );
}
function act(action: Action) {
  dialog.value = undefined;
  if (Object.hasOwn(talks, action)) {
    dialog.value = conversation(action as keyof typeof talks);
    if (action === 'mail' && !props.pet) dialog.value.title = '家里的来信';
    return;
  }
  switch (action) {
    case 'desk':
      emit('desk');
      break;
    case 'pause':
      emit('pause');
      break;
    case 'water':
      playEffect(true);
      emit('hint', '向日葵喝到水啦。');
      break;
    case 'fish':
      playEffect(false);
      emit('hint', '小鱼在荷叶边。想邀请家人一起看吗？');
      break;
    case 'invite':
      emit('practice', '想和我一起看鱼吗？');
      break;
    case 'slide':
      playBall(true);
      break;
    case 'pass':
    case 'joinNow':
      playBall(false);
      break;
    case 'watch':
      emit('hint', '好，我们先在这里看看。');
      break;
    case 'refuse':
      emit('hint', '好，想玩的时候再来。');
      break;
    case 'direction':
      dialog.value = {
        title: '老师指向走廊',
        line: '沿着走廊向前走，尽头左转。',
        choices: [
          ['知道了', 'close'],
          ['一起去好吗？', 'accompany'],
        ],
      };
      break;
    case 'accompany':
      emit('hint', '老师说「好，我和你一起走。」');
      break;
    case 'apple':
    case 'orange':
    case 'plain':
      selected.value = goods[action];
      dialog.value = {
        title: '店员说',
        line: '你选的是' + selected.value + '，要这个吗？',
        choices: [
          ['就要这个', 'buy'],
          ['换一个', 'clerk'],
          ['不买了', 'leave'],
        ],
      };
      break;
    case 'buy':
      basket.value = selected.value;
      emit('hint', '选好了，今天带走' + selected.value + '。');
      break;
    case 'later':
      dialog.value = conversation('sold');
      break;
    case 'leave':
      emit('hint', '好，想离开也可以。');
      break;
  }
}
</script>
<template>
  <div class="scene-spots" :inert="!!dialog">
    <button
      v-for="spot in current.spots"
      :key="spot.action"
      class="hotspot"
      :aria-label="spot.label"
      :data-action="spot.action"
      :class="{ marker: !showLabels }"
      :style="{ left: spot.x + '%', top: spot.y + '%' }"
      @click="act(spot.action)"
    >
      <span><Icon :name="spot.icon" :size="17" />{{ spot.label }}</span>
    </button>
    <button
      v-if="basket"
      class="basket"
      :aria-label="'放回' + basket"
      @click="
        basket = '';
        emit('hint', '放回去了。');
      "
    >
      <Icon name="bag" /> {{ basket }} · 放回
    </button>
    <i
      v-if="scene === 'rest' || scene === 'home'"
      ref="particle"
      :class="scene === 'home' ? 'watering' : 'pond'"
      aria-hidden="true"
    ></i>
    <button v-if="scene === 'rest'" class="invite" @click="act('ask')">邀请家人</button>
    <button
      v-if="scene === 'play'"
      ref="ball"
      aria-label="传球"
      class="beach-ball"
      :class="{ far }"
      @pointerdown="touchBall"
      @pointermove="carry"
      @pointerup="drop"
      @lostpointercapture="cancelThrow"
      @pointercancel="cancelThrow"
      @click="tapBall"
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="48" fill="#fffbde" />
        <path d="M3 41Q25 0 68 6L50 46Q27 29 3 41M88 21Q110 56 83 83L51 51Q62 31 88 21" fill="#ed684c" />
        <path d="M8 73Q17 57 50 47Q51 60 60 97Q23 104 8 73" fill="#12a9b2" />
        <circle cx="50" cy="46" r="12" fill="#faba4c" />
      </svg>
    </button>
  </div>
  <WorldSheet v-if="dialog" :title="dialog.title" @close="dialog = undefined">
    <p class="scene-line" aria-live="polite">{{ dialog.line }}</p>
    <div class="world-options">
      <button v-for="[label, action] in dialog.choices" :key="action" @click="act(action)">
        {{ label }}
      </button>
    </div>
  </WorldSheet>
</template>
<style scoped>
.scene-spots button {
  position: absolute;
  translate: -50% -50%;
  align-items: center;
  justify-content: flex-end;
  display: flex;
  box-shadow: none;
  border: 0;
  flex-direction: column;
  padding: 0;
  background: none;
  min-height: 44px;
}
.hotspot {
  width: 24%;
  height: 35%;
  margin-top: -10cqh;
}
.hotspot span,
.scene-spots .invite {
  white-space: nowrap;
  position: relative;
  font-weight: 700;
  background: #fffdf4;
  color: #1e5649;
  box-shadow:
    0 2px #ba8e5c,
    0 4px 12px #57371654;
  padding: 0.46em 0.85em;
  display: flex;
  gap: 0.28em;
  align-items: center;
  justify-content: center;
  border-radius: 30px;
}
.hotspot span::before,
.hotspot span::after {
  content: '';
  position: absolute;
  left: 50%;
  translate: -50%;
  width: 0.82em;
  height: 0.82em;
}
.hotspot span::before {
  top: -0.38em;
  rotate: 45deg;
  background: #fffdf4;
  border-radius: 2px;
}
.hotspot span::after {
  top: -1.75em;
  background: #fff7a2;
  border: 2px solid #fffdf4;
  box-shadow: 0 0 0 4px #623c1655;
  border-radius: 50%;
}
.scene-spots .basket {
  left: 50%;
  top: 89%;
  flex-direction: row;
  gap: 6px;
  background: #fff8df;
  color: #214838;
  padding: 6px 13px;
  border-radius: 12px;
}
.scene-spots [data-action='clerk'] {
  height: 62%;
  margin-top: -23cqh;
}
.scene-spots [data-action='fruit'],
.scene-spots [data-action='milk'] {
  width: 30%;
  height: 43%;
  margin-top: -14cqh;
}
.hotspot.marker:not(:focus-visible) span {
  font-size: 0;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #fff5bc;
  border: 4px solid white;
  box-shadow: 0 0 0 4px #51421655;
}
.hotspot.marker:not(:focus-visible) :is(svg),
.hotspot.marker:not(:focus-visible) span::before,
.hotspot.marker:not(:focus-visible) span::after {
  display: none;
}
.hotspot:active span {
  background: #ffecab;
}
.hotspot:hover span,
.hotspot:focus-visible span {
  background: #ffecab;
}
.scene-spots .invite {
  position: absolute;
  left: 52%;
  top: 49%;
  min-height: 44px;
}
.scene-spots .beach-ball {
  left: 41%;
  top: 70%;
  width: max(8%, 44px);
  aspect-ratio: 1;
  filter: drop-shadow(0 5px 2px #64492f44);
  border-radius: 50%;
  touch-action: none;
  cursor: grab;
}
.scene-spots .beach-ball:active {
  cursor: grabbing;
}
.beach-ball svg {
  display: block;
  width: 100%;
  height: auto;
}
.scene-spots .far {
  left: 77%;
  top: 50%;
}
.scene-line {
  font-weight: 650;
  font-size: 1.18em;
  text-align: center;
}
.watering,
.pond {
  position: absolute;
  pointer-events: none;
  opacity: 0;
}
.watering {
  left: 82%;
  top: 71%;
  width: 7px;
  height: 13px;
  border-radius: 50%;
  background: #bdf7ff;
  box-shadow:
    8px -8px #bdf7ff,
    -10px 4px #cffaff;
}
.pond {
  left: 78%;
  top: 70%;
  width: 10%;
  height: 4%;
  border: 2px solid #fff;
  border-radius: 50%;
}
@container (max-width:559px) {
  .hotspot span,
  .scene-spots .invite {
    font-size: 13px;
    padding: 0.32em 0.62em;
  }
  .hotspot span::after {
    top: -1.36em;
  }
  .hotspot svg {
    display: none;
  }
  .hotspot {
    margin-top: -12cqh;
  }
}
</style>
