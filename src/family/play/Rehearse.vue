<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { supplies } from '../world';
import { useSession } from './session';
import type { Trip } from './works';
import KitPicture from '../KitPicture.vue';
import Buddy from './Buddy.vue';
import Toy from './Toy.vue';
const props = defineProps<{ trip: Trip; text: string; pet: boolean }>();
const { state: s, mode } = useSession();
const bag = computed(() =>
  props.text.startsWith('带上 · ')
    ? props.text
        .slice(5)
        .split(/[、和及，,]/)
        .map((x) => x.trim())
        .filter(Boolean)
    : [],
);
const kit = (noun: string) => supplies.find((x) => x.name === noun);
const packed = ref<number[]>([]);
const action = ref(false);
const prompt = computed(() => {
  const t = props.text;
  if (t.startsWith('一起 · ')) return ['牵手出发', '松开手', 11];
  if (t.startsWith('时间 · ')) return ['看看时间', '再看一眼', 0];
  if (props.trip.how && props.trip.how === t)
    return ['试着出发', '回到起点', /铁|火车/.test(t) ? 2 : /车/.test(t) ? 8 : 11];
  if (/休息|安静|歇/.test(t)) return ['坐一会', '站起来', 3];
  if (/望远镜|天空|星星/.test(t)) return ['看看星星', '收起望远镜', 5];
  if (/投进|邮票|寄信/.test(t)) return ['投一封信', '再来一次', 6];
  return ['走近看看', '退远一点', s.island.likes[0] ?? 11];
});
const toy = computed(() => Number(prompt.value[2]));
function toggle(i: number) {
  packed.value = packed.value.includes(i) ? packed.value.filter((n) => n !== i) : [...packed.value, i];
}
function reset() {
  packed.value = [];
  action.value = false;
}
watch([() => s.signal, () => s.step], reset);
</script>
<template>
  <div class="rehearse">
    <div v-if="bag.length" class="play-actions">
      <button v-for="(noun, i) in bag" :key="i" :aria-pressed="packed.includes(i)" @click="toggle(i)">
        <KitPicture v-if="kit(noun)" :item="kit(noun)!.id" />{{ packed.includes(i) ? '拿出' : '放入'
        }}{{ noun }}
      </button>
      <div v-if="packed.length" class="pack" aria-live="polite">
        <KitPicture :item="0" />{{ packed.map((i) => bag[i]).join('、') }}
      </div>
    </div>
    <button v-else class="mini" :class="{ acted: action }" @click="action = !action" :aria-pressed="action">
      <span class="playfield">
        <Toy :id="toy" />
        <Buddy v-if="pet && mode === 'guided' && !s.solo" />
        <span v-if="action && toy === 5">✦ ✧ ✦</span>
        <span v-if="action && text.startsWith('时间 · ')">{{ text.slice(5) }}</span>
      </span>
      <span>{{ prompt[action ? 1 : 0] }}</span>
    </button>
  </div>
</template>
<style scoped>
.rehearse {
  width: min(95%, 510px);
  --toy: clamp(48px, 14dvh, 100px);
}
.play-studio .mini {
  background: #fff9eced;
  color: var(--fir);
  border: 0;
  max-width: 100%;
  padding: 6px 14px;
  border-radius: 22px;
}
.play-studio .mini[aria-pressed='true'] {
  background: #205948;
  color: white;
}
.playfield {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 5px;
  min-width: 9em;
}
.playfield i {
  transition: transform 0.55s ease-out;
}
.playfield .buddy {
  width: var(--toy);
}
.acted .playfield i {
  transform: translateX(38%);
}
.pack {
  background: #fff9ea;
  color: var(--fir);
  display: flex;
  align-items: center;
  max-width: 100%;
  border-radius: 14px;
  padding: 4px 10px;
}
@media (orientation: landscape) and (max-height: 480px) {
  .rehearse {
    width: min(33%, 235px);
    --toy: clamp(42px, 13dvh, 70px);
  }
  .rehearse .play-actions {
    gap: 4px;
  }
  .rehearse .kit-pic {
    width: 2.2em;
  }
  .rehearse .play-actions button,
  .pack {
    padding: 4px 8px;
  }
  .play-studio .mini {
    flex-direction: column;
  }
  .playfield {
    min-width: 7em;
  }
}
</style>
