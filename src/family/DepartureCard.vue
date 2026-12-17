<script setup lang="ts">
import { computed } from 'vue';
import KitPicture from './KitPicture.vue';
import { nameOf, type Supply } from './world';
import Icon from '../ui/Icon.vue';
const props = defineProps<{ items: Supply[] }>();
defineEmits<{ dismiss: []; edit: [] }>();
const pictures = computed(() => props.items.map((id) => ({ id, name: nameOf(id) })));
function print() {
  window.print();
}
</script>
<template>
  <section class="departure ty-sheet" aria-label="孩子出示的出门卡">
    <h2>一起准备出门</h2>
    <p class="no-print">这是孩子从游戏里出示的清单，只在当前页面展示。出门前一起确认一下。</p>
    <div class="items">
      <div v-for="item in pictures" :key="item.id">
        <KitPicture :item="item.id" /><strong>{{ item.name }}</strong>
      </div>
    </div>
    <div class="paper-steps">
      <b><Icon name="check" /> 找好物品</b><Icon name="arrow" /><b><KitPicture :item="0" /> 放进书包</b
      ><Icon name="arrow" /><b><KitPicture :item="1" /> 拉好拉链</b>
    </div>
    <div class="paper-words"><b>我自己来</b><b>请帮帮我</b><b>先停一下</b></div>
    <div class="ty-actions no-print">
      <button class="primary" @click="print"><Icon name="print" />打印出门卡</button>
      <button @click="$emit('edit')">编辑成步骤卡</button>
      <button class="ghost" @click="$emit('dismiss')">收起卡片</button>
    </div>
  </section>
</template>
<style scoped>
.departure {
  display: grid;
  gap: 14px;
}
.items,
.paper-steps,
.paper-words,
.paper-steps b {
  display: flex;
  align-items: center;
  justify-content: space-evenly;
  gap: 6px;
  text-align: center;
}
.items {
  background: var(--primary-tint);
  padding: 12px 0;
  border-radius: 16px;
  flex-wrap: wrap;
}
.items div {
  display: grid;
  justify-items: center;
}
.items .kit-pic {
  width: clamp(46px, 14vw, 90px);
}
.paper-steps b {
  flex-wrap: wrap;
}
.paper-steps .kit-pic {
  width: 2.6em;
}
.paper-words b {
  padding: 10px 4px;
  flex: 1;
  border-radius: 12px;
  border: 1px solid var(--border);
}
@media print {
  :global(body:has(.departure) *:not(:has(.departure), .departure, .departure *)) {
    display: none !important;
  }
  :global(body:has(.departure) *:has(.departure)) {
    display: block !important;
    padding: 0 !important;
    margin: 0 !important;
    min-height: 0 !important;
    height: auto !important;
    overflow: visible !important;
  }
  .departure {
    color: #173e34;
    background: white;
    display: grid;
    break-inside: avoid;
    border: 1px dashed #6d8172;
    padding: 6mm;
    font-size: 15pt;
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }
  .departure .no-print {
    display: none !important;
  }
  .items div::after {
    content: '';
    width: 4mm;
    height: 4mm;
    border: 1px solid #557569;
    margin-top: 2mm;
  }
}
</style>
