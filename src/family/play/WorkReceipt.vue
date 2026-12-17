<script setup lang="ts">
import { ref } from 'vue';
import Toy from './Toy.vue';
import { makeWork, type Work } from './works';
import { describe } from './story';
defineProps<{ item: Work; stored?: boolean }>();
defineEmits<{ confirm: [Work]; dismiss: []; open: [Work]; remove: [Work]; edit: [Work] }>();
const answer = ref('');
</script>
<template>
  <section class="ty-sheet receipt">
    <h2>{{ item.title }}</h2>
    <small>{{ item.day }} · {{ stored ? '本机加密收藏' : '孩子愿意给你看，尚未保存' }}</small>
    <p v-if="item.note">{{ item.note }}</p>
    <div v-if="item.island" class="garden">
      <Toy
        v-for="(p, i) in item.island.pieces"
        :key="i"
        :id="p.toy"
        :style="{
          left: p.x + '%',
          top: p.y + '%',
          transform: 'translate(-50%,-75%) scaleX(' + (p.facing ? -1 : 1) + ')',
        }"
      />
    </div>
    <p v-if="item.story">{{ describe(item.story).join('。') }}</p>
    <ol v-if="item.trip">
      <li v-for="(step, i) in item.trip.steps" :key="i">{{ step }}</li>
    </ol>
    <img v-if="item.photo" :src="item.photo.src" alt="随卡照片" />
    <img v-if="item.art" :src="item.art" alt="孩子画的画" />
    <audio v-if="item.voice" :src="item.voice" controls preload="none" aria-label="听听声音"></audio>
    <p v-if="item.reply">家人说 · {{ item.reply }}</p>
    <p v-if="!stored">可以先说「谢谢你给我看」。先问一问孩子是否愿意留下作品。</p>
    <div class="ty-actions">
      <button v-if="!stored" class="primary" @click="$emit('confirm', item)">同意并加密收藏</button>
      <button v-if="stored" class="primary" @click="$emit('open', item)">只给孩子看这一件</button>
      <button v-if="stored && item.trip" @click="$emit('edit', item)">修改或打印预演</button>
      <button v-if="stored" @click="$emit('remove', item)">删除作品</button>
      <button v-else @click="$emit('dismiss')">不保存，收起</button>
    </div>
    <details v-if="stored">
      <summary>给孩子回信</summary>
      <label>想对孩子说什么<textarea v-model.trim="answer" maxlength="240"></textarea></label>
      <button
        :disabled="!answer"
        @click="
          $emit('confirm', makeWork(('回信 · ' + item.title).slice(0, 120), { ...item, reply: answer }));
          answer = '';
        "
      >
        连同原作另存回信
      </button>
      <p>收藏后打开回信，亲手交给孩子看。</p>
    </details>
  </section>
</template>
<style scoped>
.receipt {
  display: grid;
  gap: 12px;
  overflow-wrap: anywhere;
}
.receipt img,
.receipt audio {
  max-width: min(100%, 420px);
  max-height: 300px;
}
.garden {
  position: relative;
  width: min(100%, 500px);
  aspect-ratio: 2;
  background: center/100% 100% url(/town/meadow.webp);
  border-radius: 16px;
  --toy: 14%;
}
.garden i {
  position: absolute;
}
</style>
