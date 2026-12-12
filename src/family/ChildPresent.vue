<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import SceneBoard from './SceneBoard.vue';
import FamilyIsland from './FamilyIsland.vue';
import Icon from '../ui/Icon.vue';
import { usePetVoice } from '../lib/petVoice';
import { expressionOptions, images, type Expression } from './model';
import type { CardDisplay } from './cards';

export interface ChildResult {
  words: string;
  expression: Expression | null;
  shared: boolean;
  stopped: boolean;
}

const props = defineProps<{ display: CardDisplay | null; reset?: number; minimal: boolean; island?: boolean }>();
const emit = defineEmits<{ close: [result: ChildResult]; share: [result: ChildResult] }>();
const selected = ref('');
const selectedKey = ref<Expression | null>(null);
const paused = ref(false);
const pictures = ref(props.display?.showPictures ?? true);
const preview = ref(false);
const brokenImage = ref(false);
const voice = usePetVoice(() => {}, () => 0.55, undefined, { localOnly: true });
const labels: Record<Expression, { name: string; icon: string }> = {
  help: { name: '求助', icon: 'help' }, pause: { name: '暂停', icon: 'pause' },
  change: { name: '换一个', icon: 'copy' }, quiet: { name: '安静一点', icon: 'mute' },
  no: { name: '我不想', icon: 'stop' }, continue: { name: '继续', icon: 'play' },
};
const expressionKeys = Object.keys(labels) as Expression[];
const practice = ref(false);
const clarifying = ref(false);
const options = ref(['','']);
const rehearsal = ref(false);
const stepIndex = ref(0);
const stepNow = computed(()=>props.display?.steps[stepIndex.value]);
const speechText = computed(() => selected.value || (rehearsal.value ? stepNow.value?.text : props.display?.speech) || '');
function clearSelection() {
  voice.stopSpeech();
  preview.value = practice.value = clarifying.value = false;
  selected.value = '';
  selectedKey.value = null;
  options.value = ['', ''];
}
function clarify() {
  clearSelection();
  clarifying.value = true;
  selected.value = '不是这个。';
}
function moveStep(by:number) {
  clearSelection();
  stepIndex.value += by;
}
function windowTop() { window.scrollTo(0,0); }
function express(key: Expression) {
  if (props.island) windowTop();
  clearSelection();
  selectedKey.value = key;
  selected.value = expressionOptions[key];
  if (key === 'pause' || key === 'no' || key === 'quiet') paused.value = true;
  else if (key === 'continue') paused.value = false;
}

function choose(label: string, practiceOnly=false) {
  clearSelection();
  practice.value=practiceOnly;
  selectedKey.value = null;
  selected.value = label;
}

function finish() {
  voice.stopSpeech();
  clearSelection();
  emit('close', { words: '', expression: null, shared: false, stopped: paused.value });
}

watch(() => props.reset, () => {
  clearSelection();
  rehearsal.value = false;
  stepIndex.value = 0;
});
onBeforeUnmount(() => voice.stopSpeech());
</script>

<template>
  <section class="ty-child" :class="{ 'ty-explore':island }" aria-labelledby="island-heading">
    <header class="ty-child-head no-print">
      <div class="ty-brand"><img src="/brand/tongyu-192.png" alt="" width="42" height="42"><strong>童屿小岛</strong></div>
      <button type="button" class="ghost" @click="finish"><Icon name="back" /> 结束，回家庭</button>
    </header>
    <main id="tongyu-main" class="ty-child-main">
      <h1 id="island-heading" tabindex="-1">{{ island ? '想玩什么？' : display?.title || '我想说' }}</h1>
      <div class="island-bar"><div class="ty-expression-grid" aria-label="我想说的话">
        <button v-for="key in expressionKeys" :key="key" type="button" :aria-pressed="selectedKey === key"
          @click="express(key)">
          <Icon :name="labels[key].icon" :size="25" /> {{ labels[key].name }}
        </button>
      </div>
      </div>
      <p class="ty-child-words" v-if="selected" aria-live="polite">{{ selected }}</p>
      <section v-if="clarifying" class="ty-island-rest" aria-label="换个说法">
        <p>你可以指给我看，也可以不选。</p>
        <details>
          <summary>家人可以写两个猜想</summary>
          <label v-for="(_,i) in options" :key="i">猜想 {{i+1}}<input v-model.trim="options[i]" maxlength="32" autocomplete="off"></label>
          <small>只在此处临时显示。孩子自己选过，才是孩子的表达。</small>
        </details>
        <div class="ty-actions">
          <button v-for="opt in [...new Set(options.filter(Boolean))]" :key="opt" @click="choose(opt)">{{opt}}</button>
          <button @click="choose('都不是。')">都不是</button>
          <button @click="express('pause')">先停一下</button>
          <button class="ghost" @click="clearSelection">收起</button>
        </div>
      </section>
      <div v-if="paused" class="ty-island-rest" role="status">
        <strong>好，先停在这里。</strong>
        <p>想继续的时候，自己点「继续」。</p>
      </div>
      <section v-else-if="display && !clarifying" class="ty-child-card" aria-label="这次的安排">
        <SceneBoard v-if="display.scene" :scene="display.scene" :pictures="pictures" @choose="choose"/>
        <img v-else-if="pictures && display.image !== 'none' && !brokenImage" :src="images[display.image].url"
          :alt="images[display.image].label" class="ty-child-image" @error="brokenImage = true">
        <div>
          <p v-for="line in display.lines" :key="line" class="ty-display-line">{{ line }}</p>
          <template v-if="display.steps.length">
            <button class="ghost" @click="rehearsal=!rehearsal; stepIndex=0;clearSelection()">{{rehearsal?'看全部步骤':'一步一步看'}}</button>
            <section v-if="rehearsal && stepNow" aria-live="polite">
              <p>第 {{stepIndex+1}} 步，共 {{display.steps.length}} 步 · 先看看</p>
              <img v-if="pictures && stepNow.image!=='none'" :src="images[stepNow.image].url" alt="" class="ty-child-image">
              <h2>{{stepNow.text}}</h2>
              <div class="ty-actions"><button :disabled="stepIndex===0" @click="moveStep(-1)">上一步</button>
                <button v-if="stepIndex+1<display.steps.length" @click="moveStep(1)">下一步</button>
                <button v-else @click="rehearsal=false;clearSelection()">看完了</button></div>
            </section>
          </template>
          <ol v-if="display.steps.length && !rehearsal" class="ty-child-steps">
            <li v-for="(step, index) in display.steps" :key="index">
              <img v-if="pictures && step.image !== 'none'" :src="images[step.image].url" alt="">
              <span>{{ step.text }}</span>
            </li>
          </ol>
          <div v-if="display.choices.length" class="ty-actions">
            <button v-for="(choice, index) in display.choices" :key="index" type="button"
              :aria-pressed="selected === choice.text" @click="choose(choice.text)">
              <img v-if="pictures && choice.image !== 'none'" :src="images[choice.image].url" alt="" width="45" height="32">
              {{ choice.text }}
            </button>
          </div>
        </div>
      </section>
      <div class="ty-actions no-print">
        <button v-if="speechText && !paused" type="button" @click="voice.speaking.value ? voice.stopSpeech() : voice.play(speechText)">
          <Icon :name="voice.speaking.value ? 'stop' : 'sound'" /> {{ voice.speaking.value ? '停止朗读' : '听一遍' }}
        </button>
        <button v-if="display" type="button" @click="pictures = !pictures">{{ pictures ? '只看文字' : '看图和字' }}</button>
        <button v-if="selected && !practice && !clarifying" @click="clarify">不是这个</button>
        <button v-if="selected" class="ghost" @click="clearSelection">清除选择</button>
        <button v-if="selected && !practice" type="button" @click="preview = true">给家人看我的选择</button>
      </div>
      <p v-if="practice" role="status">刚才是在示范或练习，不会带进生活记录。</p>
      <details v-if="!paused && !clarifying && !minimal && !island" class="ty-disclosure">
        <summary>更多想说的</summary>
        <div class="ty-actions"><button v-for="word in ['你看','一起玩','我还想要','我想等一会儿']" :key="word" @click="choose(word)">{{word}}</button></div>
        <button class="ghost" @click="choose('可以帮帮我吗？',true)">我来示范求助</button>
      </details>
      <p v-if="voice.notice.value" role="status">{{ voice.notice.value }}</p>
      <div v-if="preview && selected && !practice" class="ty-island-rest" aria-label="给家人看的预览">
        <p>{{ selected }}</p>
        <button type="button" @click="preview = false">收起</button>
        <button type="button" @click="emit('share', { words: selected, expression: selectedKey, shared: true, stopped: paused })">出示给家人</button>
      </div>
      <FamilyIsland v-if="island" :paused="paused" @choose="words => { choose(words,true); windowTop(); }" @reset="choose(''); preview=false"/>
      <p v-if="!island && !minimal && !display && !selected" class="ty-muted">可以点一下，也可以指给家人看。</p>
    </main>
  </section>
</template>
<style scoped>
.island-bar { position:sticky; top:0; padding-block:6px; background:var(--bg); z-index:8 }
.ty-expression-grid { grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px }
.ty-explore .ty-expression-grid button { min-height:48px; justify-content:center; padding:4px; gap:4px; }
@media(max-width:700px) {
  .ty-explore .ty-expression-grid { grid-template-columns:repeat(3,1fr) }
  .ty-explore .ty-expression-grid button { flex-direction:row; font-size:14px; }
  .ty-explore .ty-expression-grid svg { width:16px }
}
</style>
