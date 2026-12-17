<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue';
import type { TownCard } from '../../data/town';
import { ROUTINE_ORDER_LABELS } from '../../data/townRoutines';
import Icon from '../../ui/Icon.vue';

const props = defineProps<{
  card: Pick<TownCard, 'phrase' | 'theme' | 'activityId' | 'items'>;
  label?: string;
}>();

const paper = ref<HTMLElement>();
const preparing = ref(false);
const feedback = ref('');
const category = computed(() => {
  if (props.card.items?.length) return props.card.activityId === 'routine' ? '我的顺序卡' : '我的清单';
  return { speak: '想说的话', route: '下一步', wait: '想停一下' }[props.card.theme];
});
const medium = computed(() => props.card.phrase.trim().length > 14);
const compact = computed(() => props.card.phrase.trim().length > 30 || !!props.card.items?.length);
const mascot = new URL('/media/diandian-star.webp', window.location.href).href;
let frame: HTMLIFrameElement | undefined;

const paperStyles = `
  @page { size: A4 portrait; margin: 14mm; }
  *, *::before, *::after { box-sizing: border-box; }
  body {
    margin: 0;
    background: #fff;
    color: #30271f;
    font: 11pt/1.5 "Microsoft YaHei UI", "PingFang SC", sans-serif;
  }
  .paper-heading { margin: 0; font-size: 16pt; }
  .paper-guide { margin: 2mm 0 8mm; max-width: 115mm; }
  .paper-outline {
    position: relative;
    width: 85.6mm;
    height: 54mm;
    margin: 0 4mm;
    break-inside: avoid;
  }
  .paper-pocket-card {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 1.7mm;
    height: 100%;
    border: 0.35mm solid #695341;
    border-radius: 3.5mm;
    padding: 3mm 4mm;
    background: #fff9ee;
    print-color-adjust: exact;
  }
  .paper-pocket-card[data-theme="route"] { background: #f0f5eb; }
  .paper-pocket-card[data-theme="wait"] { background: #f9eef0; }
  .paper-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4mm;
    border-bottom: 0.25mm solid #796452;
    font-size: 10pt;
    font-weight: 700;
  }
  .paper-card-top img { display: block; width: 9mm; height: 9mm; object-fit: contain; }
  .paper-phrase { margin: 0; font-size: 20pt; font-weight: 750; line-height: 1.22; overflow-wrap: anywhere; text-wrap: balance; }
  .paper-card-medium .paper-phrase { font-size: 17.5pt; }
  .paper-card-compact .paper-phrase { font-size: 13pt; }
  .paper-card-with-items .paper-phrase { font-size: 11.5pt; }
  .paper-items {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.9mm 2mm;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 9pt;
    line-height: 1.22;
  }
  .paper-items-ordered { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .paper-items li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 1mm;
    align-items: start;
    overflow-wrap: anywhere;
  }
  .paper-items li::before { content: ''; width: 2.3mm; height: 2.3mm; margin-top: 0.65mm; border: 0.25mm solid currentColor; }
  .paper-items-ordered li { display: block; }
  .paper-items-ordered li::before { content: none; }
  .paper-items-ordered li strong { display: block; }
  .paper-cut-mark {
    position: absolute;
    color: #30271f;
  }
  .paper-cut-mark::before, .paper-cut-mark::after { content: ''; position: absolute; }
  .paper-cut-mark::before { top: 0; right: .65mm; width: 2.85mm; border-top: .22mm solid; }
  .paper-cut-mark::after { bottom: .65mm; left: 0; height: 2.85mm; border-left: .22mm solid; }
  .paper-cut-mark:nth-of-type(1) { top: 0; left: 0; }
  .paper-cut-mark:nth-of-type(2) { top: 0; right: 0; transform: scaleX(-1); }
  .paper-cut-mark:nth-of-type(3) { bottom: 0; left: 0; transform: scaleY(-1); }
  .paper-cut-mark:nth-of-type(4) { bottom: 0; right: 0; transform: scale(-1); }
  .paper-use { margin: 6mm 0 0; max-width: 110mm; }
`;

async function printCard() {
  if (!paper.value || preparing.value) return;
  preparing.value = true;
  feedback.value = '';
  try {
    frame?.remove();
    frame = document.createElement('iframe');
    frame.title = '随身卡打印';
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.dataset.townCardPrint = '';
    Object.assign(frame.style, {
      position: 'fixed',
      left: '0',
      top: '0',
      width: '210mm',
      height: '297mm',
      opacity: '0',
      pointerEvents: 'none',
      zIndex: '-1',
      border: '0',
    });
    document.body.append(frame);
    const page = frame.contentDocument;
    const printWindow = frame.contentWindow;
    if (!page || !printWindow) throw new Error('Missing print frame');

    page.title = '童屿小岛随身卡';
    page.documentElement.lang = 'zh-CN';
    const style = page.createElement('style');
    style.textContent = paperStyles;
    page.head.append(style);
    const content = page.importNode(paper.value, true);
    content.hidden = false;
    page.body.replaceChildren(content);

    await Promise.all(
      [...page.images].map(async (image) => {
        try {
          await image.decode();
        } catch {
          image.remove();
        }
      }),
    );
    if (!frame?.isConnected) return;
    printWindow.focus();
    printWindow.print();
  } catch {
    feedback.value = '暂时打不开打印窗口，再试一下。';
    frame?.remove();
  } finally {
    preparing.value = false;
  }
}

onBeforeUnmount(() => frame?.remove());
</script>

<template>
  <div class="town-card-print no-print" data-pet-avoid>
    <button
      type="button"
      class="town-card-print-button"
      :disabled="preparing || !card.phrase.trim()"
      @click="printCard"
    >
      <Icon name="print" :size="18" /> {{ label || '打印随身卡' }}
    </button>
    <p v-if="feedback" class="town-card-print-feedback" role="status">{{ feedback }}</p>

    <section ref="paper" hidden>
      <h1 class="paper-heading">童屿小岛 · 随身卡</h1>
      <p class="paper-guide">用 A4 纸按「实际大小」或 100% 打印，也可以在打印窗口另存为 PDF。</p>
      <div class="paper-outline">
        <span v-for="corner in 4" :key="corner" class="paper-cut-mark" aria-hidden="true"></span>
        <article
          class="paper-pocket-card"
          :data-theme="card.theme"
          :class="{
            'paper-card-medium': medium,
            'paper-card-compact': compact,
            'paper-card-with-items': card.items?.length,
          }"
        >
          <header class="paper-card-top">
            <span>{{ category }}</span>
            <img :src="mascot" alt="" />
          </header>
          <p class="paper-phrase">{{ card.phrase }}</p>
          <ol
            v-if="card.items?.length"
            class="paper-items"
            :class="{ 'paper-items-ordered': card.activityId === 'routine' }"
          >
            <li v-for="(item, index) in card.items" :key="index">
              <strong v-if="card.activityId === 'routine'">{{
                ROUTINE_ORDER_LABELS[index] || index + 1
              }}</strong>
              <span>{{ item }}</span>
            </li>
          </ol>
        </article>
      </div>
      <p class="paper-use">沿四角的短线剪下来，装进卡套或放进书包。需要时，可以把卡拿给身边的人看。</p>
    </section>
  </div>
</template>

<style scoped>
.town-card-print-button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  background: var(--card);
  color: var(--fg);
  font-size: 15px;
  font-weight: 650;
  line-height: 1.35;
}
.town-card-print-button:hover:not(:disabled) {
  background: var(--primary-tint);
}
.town-card-print-button:focus-visible {
  outline: 2px solid var(--primary-strong);
  outline-offset: 2px;
}
.town-card-print-feedback {
  margin: 4px 0 0;
  font-size: var(--fs-sm);
}
</style>
