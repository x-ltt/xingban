<script setup lang="ts">
import { useSession } from './session';
import { sceneStyles } from './journey';
import Sketch from './Sketch.vue';
import Record from './Record.vue';
import Toy from './Toy.vue';
const { state: s } = useSession();
defineEmits<{ recording: [boolean] }>();
</script>
<template>
  <section class="play-stage" :style="sceneStyles[3]">
    <article class="studio-paper postcard">
      <div class="writing">
        <div class="play-actions">
          <Toy :id="6" />
          <h2>想给家人看什么？</h2>
        </div>
        <textarea
          v-model="s.note"
          rows="2"
          maxlength="240"
          aria-label="给家人的话"
          placeholder="可以只画一张画"
        ></textarea>
        <div class="play-actions">
          <button
            v-for="line in ['一起玩吧', '今天我喜欢', '想抱一下']"
            :key="line"
            @click="s.note = (s.note + line).slice(0, 240)"
          >
            {{ line }}
          </button>
        </div>
        <Record @recording="$emit('recording', $event)" />
      </div>
      <Sketch />
      <p>寄信前可以再看一遍。画和录音只留在这封信里。</p>
    </article>
  </section>
</template>
<style scoped>
.play-stage .postcard {
  width: min(100%, 730px);
}
.postcard textarea {
  width: 100%;
  resize: vertical;
}
.writing {
  display: grid;
  gap: 0.56em;
  min-width: 0;
  width: 100%;
}
@media (orientation: landscape) and (max-height: 540px) {
  .play-stage .postcard {
    width: min(100%, 1000px);
    display: grid;
    grid-template-columns: 1fr 1fr;
    font-size: 15px;
  }
  .postcard .writing {
    gap: 6px;
  }
  .postcard .play-actions {
    gap: 4px;
  }
  .postcard .play-actions button {
    padding: 0.28em 0.5em;
  }
  .postcard p {
    grid-column: 1/-1;
    font-size: 13px;
  }
  .postcard :deep(canvas) {
    width: min(100%, 68dvh);
  }
  .postcard :deep(.sketch button) {
    padding: 2px;
  }
  .postcard :deep(.sketch) {
    align-self: start;
    gap: 4px;
  }
}
</style>
