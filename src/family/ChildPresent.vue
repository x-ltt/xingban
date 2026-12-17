<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usePlayScreen } from './usePlayScreen';
import { sceneFor, type PlayMode, type Supply } from './world';
import { scenes } from './scenes';
import KitPicture from './KitPicture.vue';
import { choicePicture } from './choicePrompt';
import SceneBoard from './SceneBoard.vue';
import FamilyIsland from './FamilyIsland.vue';
import Icon from '../ui/Icon.vue';
import { useFamilyVoice } from './familyVoice';
import { expressionOptions, images, type Expression } from './model';
import type { CardDisplay } from './cards';
import { begin, hasDraft, provideSession } from './play/session';
import type { Work } from './play/works';

export interface ChildResult {
  work?: Work;
  bag?: Supply[];
  words: string;
  expression: Expression | null;
  shared: boolean;
  stopped: boolean;
}

const props = defineProps<{
  work?: Work;
  familyWords?: CardDisplay['choices'];
  display: (CardDisplay & { quickChoice?: true }) | null;
  reset?: number;
  minimal: boolean;
  island?: boolean;
  pet?: boolean;
}>();
const emit = defineEmits<{ close: [result: ChildResult]; share: [result: ChildResult] }>();
const route = useRoute();
const router = useRouter();
const { root, expanded, toggle, notice } = usePlayScreen();
const classic = ref(false);
const speaking = ref(false);
const showing = ref(false);
const confirmExit = ref(false);
const selected = ref('');
const selectedKey = ref<Expression | null>(null);
const paused = ref(false);
const mode = ref<PlayMode>('guided');
const instantKeys = computed<Expression[]>(() => [
  'help',
  paused.value ? 'continue' : 'pause',
  'quiet',
  'no',
]);
const wordsPanel = ref<HTMLElement>();
const sceneWords = computed(() => {
  if (session.page !== 'map')
    return [
      '陪我一起。',
      '我自己来。',
      ...(session.page === 'visit' && session.stage === 0 ? ['再来一次。'] : []),
    ];
  const id = sceneFor(route.query.place);
  if (id === 'map') return ['陪我一起。', '我想上岛。', '我想自己选。'];
  if (id === 'desk') return scenes.home.phrases;
  return scenes[id].phrases;
});
const world = computed(
  () =>
    !!props.island &&
    !classic.value &&
    !route.query.game &&
    !route.query.story &&
    !route.query.view &&
    !route.query.cards,
);
const inWorld = computed(
  () => world.value && !selected.value && !paused.value && !speaking.value && !confirmExit.value,
);
const session = provideSession(
  props.work,
  route.query.start,
  mode,
  computed(() => !inWorld.value),
  (words, practiceOnly = true) => choose(words, practiceOnly),
  (work) => {
    if (inWorld.value) emit('share', { work, words: '', expression: null, shared: true, stopped: false });
  },
);
function respond(action: 'solo' | 'guide' | 'again' | 'leave') {
  clearSelection();
  if (action === 'leave') {
    session.page = 'hub';
    return;
  }
  if (action === 'again') {
    session.signal++;
    return;
  }
  session.solo = action === 'solo';
  if (mode.value !== 'quiet') mode.value = session.solo ? 'free' : 'guided';
  session.guide = session.solo ? '' : '我陪着你。';
}
function changeClassic(value: boolean) {
  classic.value = value;
  void router.replace('/family/island');
  windowTop();
}
function shareBag(items: Supply[]) {
  if (inWorld.value && items.length)
    emit('share', { bag: items.slice(), words: '', expression: null, shared: true, stopped: false });
}
watch(
  () => route.fullPath,
  () => {
    if (props.island) windowTop();
  },
  { flush: 'post' },
);
watch(
  inWorld,
  (active) => {
    if (!world.value) return;
    windowTop();
    if (active)
      (
        root.value?.querySelector<HTMLElement>('.world-sheet button') ??
        root.value?.querySelector<HTMLElement>('.speak')
      )?.focus({ preventScroll: true });
    else wordsPanel.value?.focus({ preventScroll: true });
  },
  { flush: 'post' },
);
function openWords() {
  clearSelection();
  speaking.value = true;
  windowTop();
}
const inActivity = computed(() => {
  const { game, story, cards, place } = route.query;
  return !!(game || story || cards || place);
});
const onMap = computed(
  () =>
    props.island &&
    classic.value &&
    !inActivity.value &&
    !route.query.view &&
    !selected.value &&
    !paused.value,
);
const heading = computed(() => {
  if (props.island && route.query.view === 'list') return '生活清单';
  if (!props.island) return props.display?.title || '我想说';
  if (paused.value) return '已暂停';
  if (route.query.view === 'routes' && !inActivity.value) return '点点的航线';
  return inActivity.value ? '童屿小岛' : '想玩什么？';
});
const pictures = ref(props.display?.showPictures ?? true);
const controls = ref<HTMLElement>();
const barHeight = ref(0);
watch(controls, (bar, _, cleanup) => {
  if (!bar) return;
  const observer = new ResizeObserver(() => (barHeight.value = bar.offsetHeight));
  observer.observe(bar);
  cleanup(() => observer.disconnect());
});
const preview = ref(false);
const brokenImage = ref(false);
const voice = useFamilyVoice('child');
const labels: Record<Expression, { name: string; icon: string }> = {
  help: { name: '求助', icon: 'help' },
  pause: { name: '暂停', icon: 'pause' },
  change: { name: '换一个', icon: 'copy' },
  quiet: { name: '安静一点', icon: 'mute' },
  no: { name: '我不想', icon: 'stop' },
  continue: { name: '继续', icon: 'play' },
};
const expressionKeys = computed<Expression[]>(() => [
  'help',
  paused.value ? 'continue' : 'pause',
  'change',
  'quiet',
  'no',
]);
const practice = ref(false);
const clarifying = ref(false);
const options = ref(['', '']);
const rehearsal = ref(false);
const stepIndex = ref(0);
const stepNow = computed(() => props.display?.steps[stepIndex.value]);
const pieces = ref<string[]>([]);

// 等待支持（不编造未知倒计时）与情绪/强度表达
const waitActivities = ['看绘本', '慢慢深呼吸', '看窗外', '听轻音乐'] as const;
const waitActivity = ref('');
const waitKnownMinutes = ref<number | null>(null);
const waitSecondsLeft = ref(0);
let waitTimer: number | null = null;
const feelings = ['开心', '还好', '有点烦', '太吵太累'] as const;
const intensities = ['一点点', '有点多', '受不了了'] as const;
const pickedFeeling = ref('');
const pickedIntensity = ref('');
// A pause can interrupt an unshared choice. Keep it in this screen's memory only.
let heldChoice:
  | { text: string; pieces: string[]; feeling: string; intensity: string; practice: boolean }
  | undefined;

function stopWaitTimer() {
  if (waitTimer !== null) {
    clearInterval(waitTimer);
    waitTimer = null;
  }
}
function startKnownWait(minutes: number | null) {
  stopWaitTimer();
  waitKnownMinutes.value = minutes;
  if (!minutes) {
    waitSecondsLeft.value = 0;
    return;
  }
  waitSecondsLeft.value = minutes * 60;
  waitTimer = window.setInterval(() => {
    if (paused.value || waitSecondsLeft.value <= 1) {
      waitSecondsLeft.value = 0;
      stopWaitTimer();
      return;
    }
    waitSecondsLeft.value -= 1;
  }, 1000);
}
function pickWaitActivity(item: string) {
  waitActivity.value = waitActivity.value === item ? '' : item;
}
function pickFeeling(feeling: string) {
  pickedFeeling.value = feeling;
  const label = pickedIntensity.value ? `${feeling}（${pickedIntensity.value}）` : feeling;
  choose(label, false, true);
}
function pickIntensity(level: string) {
  pickedIntensity.value = pickedIntensity.value === level ? '' : level;
  if (pickedFeeling.value) {
    const label = pickedIntensity.value
      ? `${pickedFeeling.value}（${pickedIntensity.value}）`
      : pickedFeeling.value;
    choose(label, false, true);
  }
}
const waitClockText = computed(() => {
  const m = Math.floor(waitSecondsLeft.value / 60);
  const s = waitSecondsLeft.value % 60;
  return `${m} 分 ${String(s).padStart(2, '0')} 秒`;
});
const waitProgressPct = computed(() => {
  if (!waitKnownMinutes.value) return 0;
  const total = waitKnownMinutes.value * 60;
  return Math.max(0, Math.min(100, Math.round(((total - waitSecondsLeft.value) / total) * 100)));
});
const vocabulary = [
  { word: '我', icon: 'profile' },
  { word: '我想', icon: 'star' },
  { word: '我喜欢', icon: 'support' },
  { word: '喝水', image: '/media/bottle.webp' },
  { word: '吃苹果', image: '/media/apple.webp' },
  { word: '回家', icon: 'home' },
  { word: '去厕所', icon: 'toilet' },
  { word: '一起玩', icon: 'collab' },
  { word: '等一会儿', icon: 'clock' },
  { word: '你看', icon: 'look' },
  { word: '不舒服', icon: 'help' },
  { word: '找家人', icon: 'profile' },
];
function compose(word?: string) {
  const next = word ? [...pieces.value, word] : pieces.value.slice(0, -1);
  clearSelection();
  pieces.value = next;
  selected.value = next.join('');
}
const canTogglePictures = computed(() => {
  if (props.display?.quickChoice)
    return !paused.value && props.display.choices.some((item) => choicePicture(item.text));
  return !!props.display || (!props.minimal && !props.island && !paused.value);
});
const speechText = computed(
  () => selected.value || (rehearsal.value ? stepNow.value?.text : props.display?.speech) || '',
);
function resetSelectionState(preserveFeel: boolean) {
  speaking.value = false;
  showing.value = confirmExit.value = false;
  pieces.value = [];
  voice.stopSpeech();
  if (!preserveFeel) {
    stopWaitTimer();
    waitKnownMinutes.value = null;
    waitSecondsLeft.value = 0;
    pickedFeeling.value = '';
    pickedIntensity.value = '';
  }
  preview.value = practice.value = clarifying.value = false;
  selected.value = '';
  selectedKey.value = null;
  options.value = ['', ''];
}
function clearSelection() {
  heldChoice = undefined;
  resetSelectionState(false);
}
function clarify() {
  clearSelection();
  clarifying.value = true;
  selected.value = '不是这个。';
}
function moveStep(by: number) {
  clearSelection();
  stepIndex.value += by;
}
function windowTop() {
  root.value?.scrollTo(0, 0);
  window.scrollTo(0, 0);
}
function express(key: Expression) {
  windowTop();
  if (key === 'pause' && !paused.value && selected.value && !selectedKey.value && !clarifying.value) {
    heldChoice = {
      text: selected.value,
      pieces: pieces.value,
      feeling: pickedFeeling.value,
      intensity: pickedIntensity.value,
      practice: practice.value,
    };
  }
  const resume = key === 'continue' && paused.value ? heldChoice : undefined;
  if (key !== 'pause') heldChoice = undefined;
  resetSelectionState(false);
  if (resume) {
    paused.value = false;
    selected.value = resume.text;
    pieces.value = resume.pieces;
    practice.value = resume.practice;
    pickedFeeling.value = resume.feeling;
    pickedIntensity.value = resume.intensity;
    return;
  }
  // A game resumes in place. Do not insert a new spoken choice above its canvas.
  if (props.island && key === 'continue') {
    paused.value = false;
    void nextTick(windowTop);
    return;
  }
  selectedKey.value = key;
  selected.value = expressionOptions[key];
  if (key === 'pause' || key === 'no' || key === 'quiet') {
    paused.value = true;
    stopWaitTimer();
  } else if (key === 'continue') paused.value = false;
}

function declineBoth() {
  express('no');
  selected.value = '都不选';
}
function choose(label: string, practiceOnly = false, preserveFeel = false) {
  heldChoice = undefined;
  resetSelectionState(preserveFeel);
  practice.value = practiceOnly;
  selectedKey.value = null;
  selected.value = label;
}

function showChoice() {
  if (world.value && (session.page !== 'map' || hasDraft(session))) {
    voice.stopSpeech();
    showing.value = true;
    preview.value = false;
    wordsPanel.value?.scrollTo(0, 0);
  } else transferChoice();
}
function transferChoice() {
  emit('share', {
    words: selected.value,
    expression: selectedKey.value,
    shared: true,
    stopped: paused.value,
  });
}
function finish() {
  voice.stopSpeech();
  if (props.island && hasDraft(session)) {
    confirmExit.value = true;
    return;
  }
  leave();
}
function leave() {
  voice.stopSpeech();
  stopWaitTimer();
  clearSelection();
  emit('close', { words: '', expression: null, shared: false, stopped: paused.value });
}

watch(
  () => props.reset,
  () => {
    Object.assign(session, begin(undefined, undefined));
    clearSelection();
    mode.value = 'guided';
    rehearsal.value = false;
    stepIndex.value = 0;
  },
);
onBeforeUnmount(() => {
  stopWaitTimer();
  voice.stopSpeech();
});
</script>

<template>
  <section
    ref="root"
    class="ty-child"
    :class="{
      'ty-explore': island && !world,
      'ty-sailing': onMap,
      'ty-voyager': world,
      'ty-playing': island && route.query.game && !paused && !speaking && !selected,
    }"
    aria-labelledby="island-heading"
  >
    <header v-if="!world" class="ty-child-head no-print">
      <div class="ty-brand">
        <img src="/media/diandian-star.webp" alt="" width="42" height="42" /><strong>童屿小岛</strong>
      </div>
      <button v-if="island" class="ghost" :aria-label="expanded ? '退出全屏' : '全屏探索'" @click="toggle">
        <Icon :name="expanded ? 'shrink' : 'expand'" />
      </button>
      <span v-if="notice" role="status" class="screen-tip">{{ notice }}</span>
      <button type="button" class="ghost" @click="finish"><Icon name="back" /> 结束，回家庭</button>
    </header>
    <main id="tongyu-main" class="ty-child-main">
      <h1
        id="island-heading"
        tabindex="-1"
        :class="{ 'visually-hidden': island && (paused || inActivity || onMap || world) }"
      >
        {{ heading }}
      </h1>
      <div
        v-if="display?.quickChoice && !paused && !clarifying"
        class="direct-choice"
        role="group"
        aria-labelledby="island-heading"
      >
        <button
          v-for="item in display.choices"
          :key="item.text"
          :aria-pressed="selected === item.text"
          @click="choose(item.text)"
        >
          <img v-if="pictures && choicePicture(item.text)" :src="choicePicture(item.text)" alt="" />
          {{ item.text }}
        </button>
        <button class="decline" @click="declineBoth">都不选</button>
      </div>
      <div class="island-bar" ref="controls">
        <div class="ty-expression-grid" role="group" aria-label="我想说的话">
          <button v-if="island" class="speak" @click="openWords"><Icon name="knowledge" />我想说</button>
          <button
            v-for="key in island ? instantKeys : expressionKeys"
            :key="key"
            :data-word="key"
            type="button"
            :aria-pressed="selectedKey === key"
            @click="express(key)"
          >
            <Icon :name="labels[key].icon" :size="island ? 20 : 25" /> {{ labels[key].name }}
          </button>
          <RouterLink v-if="inWorld" to="/family/island?view=list" aria-current-value="false"
            ><Icon name="list" />清单</RouterLink
          >
          <button v-else-if="world" aria-label="结束，回家庭" @click="finish">
            <Icon name="home" />回家庭
          </button>
          <button v-else-if="island" @click="express('change')"><Icon name="copy" />换一个</button>
        </div>
      </div>
      <div :class="world && !inWorld ? ['voice-shade', { resting: paused }] : 'voice-flow'">
        <div
          ref="wordsPanel"
          :class="world && !inWorld ? 'voice-panel' : 'voice-flow'"
          :tabindex="world && !inWorld ? -1 : undefined"
          :role="world && !inWorld ? 'dialog' : undefined"
          :aria-label="world && !inWorld ? (paused ? '已暂停' : '我想说') : undefined"
          @keydown.esc="world && !paused && clearSelection()"
        >
          <section v-if="confirmExit" class="ty-island-rest">
            <h2>要离开小岛吗？</h2>
            <p>离开后，没保存的作品就找不回来了。</p>
            <div class="ty-actions">
              <button @click="confirmExit = false">留在这里</button
              ><button @click="leave">放弃草稿并离开</button>
            </div>
          </section>
          <section v-else-if="showing" class="show-choice">
            <p class="ty-child-words" aria-live="polite">{{ selected }}</p>
            <p role="status" v-if="voice.notice.value">{{ voice.notice.value }}</p>
            <div class="ty-actions">
              <button class="primary" @click="clearSelection">{{ paused ? '收起' : '回到游戏' }}</button>
              <button
                :disabled="voice.unavailable.value"
                @click="voice.speaking.value ? voice.stopSpeech() : voice.play(selected)"
              >
                {{ voice.speaking.value ? '停止朗读' : '帮我说' }}
              </button>
              <button
                @click="
                  showing = false;
                  clarify();
                "
              >
                换个说法
              </button>
              <button v-if="!hasDraft(session)" @click="transferChoice">结束游戏，交给家人回应</button>
              <details v-else>
                <summary>结束游戏，交给家人回应</summary>
                <small>只带上这句话，未保存的作品会丢失。</small
                ><button @click="transferChoice">放弃草稿并交给家人</button>
              </details>
            </div>
          </section>
          <template v-else>
            <section v-if="speaking" class="speak-now" aria-label="我想说">
              <header>
                <h2>我想说</h2>
                <button class="ghost" @click="clearSelection">
                  <Icon name="back" />{{ paused ? '收起' : '回到游戏' }}
                </button>
              </header>
              <div class="speak-options">
                <button v-for="words in sceneWords" :key="words" @click="choose(words)">{{ words }}</button>
              </div>
              <div class="speak-options">
                <button v-if="world" @click="express('change')"><Icon name="copy" />换一个</button>
                <button v-for="item in vocabulary.slice(3)" :key="item.word" @click="choose(item.word)">
                  <KitPicture v-if="item.image" :item="item.word === '喝水' ? 2 : 5" /><Icon
                    v-else
                    :name="item.icon || 'support'"
                  />{{ item.word }}
                </button>
              </div>
            </section>
            <div
              v-if="selected || (!display && !minimal && !island)"
              class="say-line"
              :style="{ top: barHeight + 'px' }"
              :class="{ 'word-strip': !display && !island }"
            >
              <p :class="selected ? 'ty-child-words' : 'empty-words'" aria-live="polite">
                {{ selected }}<small v-if="!selected" class="ty-muted">可以点一下，也可以指给家人看。</small>
              </p>
              <button
                v-if="selected && !clarifying"
                type="button"
                class="say-it"
                :disabled="voice.unavailable.value"
                @click="
                  voice.speaking.value
                    ? voice.stopSpeech()
                    : voice.play(selected, practice ? 'guide' : 'child')
                "
              >
                <Icon :name="voice.speaking.value ? 'stop' : 'sound'" />
                {{
                  voice.speaking.value
                    ? '停止朗读'
                    : paused || (!practice && selectedKey !== 'continue')
                      ? '帮我说'
                      : '听一遍'
                }}
              </button>
            </div>
            <p v-if="selected && voice.notice.value" role="status">
              {{ voice.notice.value }} 可以把这句话给家人看。
            </p>
            <div v-if="selectedKey === 'quiet'" class="ty-actions">
              <button @click="choose('请小声一点。')">请小声一点</button>
              <button @click="choose('我想换个地方。')">我想换个地方</button>
            </div>
            <div class="ty-actions" v-if="world && session.page !== 'map' && selected && !paused">
              <button v-if="selectedKey === 'help' || selected === '陪我一起。'" @click="respond('guide')">
                点点陪我
              </button>
              <button v-if="selected === '我自己来。'" @click="respond('solo')">自己玩</button>
              <button
                v-if="selected === '再来一次。' && session.page === 'visit' && session.stage === 0"
                @click="respond('again')"
              >
                重新玩这一步
              </button>
              <button v-if="selectedKey === 'change'" @click="respond('leave')">另外选个玩法</button>
            </div>
            <section v-if="clarifying" class="ty-island-rest" aria-label="换个说法">
              <p>你可以指给我看，也可以不选。</p>
              <details>
                <summary>家人可以写两个猜想</summary>
                <label v-for="(_, i) in options" :key="i"
                  >猜想 {{ i + 1 }}<input v-model.trim="options[i]" maxlength="32" autocomplete="off"
                /></label>
                <small>只在此处临时显示。孩子自己选过，才是孩子的表达。</small>
              </details>
              <div class="ty-actions">
                <button v-for="opt in [...new Set(options.filter(Boolean))]" :key="opt" @click="choose(opt)">
                  {{ opt }}
                </button>
                <button @click="choose('都不是。')">都不是</button>
                <button @click="express('pause')">先停一下</button>
                <button class="ghost" @click="clearSelection">收起</button>
              </div>
            </section>
            <div v-if="paused && !speaking" class="ty-island-rest" role="status">
              <strong>好，先停在这里。</strong>
              <button
                v-if="world && selectedKey === 'no' && session.page !== 'map'"
                @click="
                  paused = false;
                  respond('leave');
                "
              >
                离开这个活动
              </button>
              <p v-if="selectedKey === 'no'">这个先不做了。</p>
              <p v-if="selectedKey === 'pause'">想继续的时候，自己点「继续」。</p>
              <button v-if="world && selectedKey === 'quiet' && mode !== 'quiet'" @click="mode = 'quiet'">
                切到安静探索
              </button>
              <small v-if="world && mode === 'quiet'">已调低颜色和动效。</small>
            </div>
            <section
              v-else-if="display && !display.quickChoice && !clarifying"
              class="ty-child-card"
              aria-label="这次的安排"
            >
              <SceneBoard v-if="display.scene" :scene="display.scene" :pictures="pictures" @choose="choose" />
              <img
                v-else-if="pictures && display.image !== 'none' && !brokenImage"
                :src="images[display.image].url"
                :alt="images[display.image].label"
                class="ty-child-image"
                @error="brokenImage = true"
              />
              <div>
                <p v-for="line in display.lines" :key="line" class="ty-display-line">{{ line }}</p>
                <template v-if="display.steps.length">
                  <button
                    class="ghost"
                    @click="
                      rehearsal = !rehearsal;
                      stepIndex = 0;
                      clearSelection();
                    "
                  >
                    {{ rehearsal ? '看全部步骤' : '一步一步看' }}
                  </button>
                  <section v-if="rehearsal && stepNow" aria-live="polite">
                    <p>第 {{ stepIndex + 1 }} 步，共 {{ display.steps.length }} 步 · 先看看</p>
                    <img
                      v-if="pictures && stepNow.image !== 'none'"
                      :src="images[stepNow.image].url"
                      alt=""
                      class="ty-child-image"
                    />
                    <h2>现在 · {{ stepNow.text }}</h2>
                    <p v-if="display.steps[stepIndex + 1]">
                      接下来 · {{ display.steps[stepIndex + 1].text }}
                    </p>
                    <div class="ty-actions">
                      <button :disabled="stepIndex === 0" @click="moveStep(-1)">上一步</button>
                      <button v-if="stepIndex + 1 < display.steps.length" @click="moveStep(1)">下一步</button>
                      <button
                        v-else
                        @click="
                          rehearsal = false;
                          clearSelection();
                        "
                      >
                        看完了
                      </button>
                      <button v-if="stepIndex + 1 < display.steps.length" class="ghost" @click="moveStep(1)">
                        先跳过
                      </button>
                    </div>
                  </section>
                </template>
                <ol v-if="display.steps.length && !rehearsal" class="ty-child-steps">
                  <li v-for="(step, index) in display.steps" :key="index">
                    <img v-if="pictures && step.image !== 'none'" :src="images[step.image].url" alt="" />
                    <span>{{ step.text }}</span>
                  </li>
                </ol>
                <div v-if="display.choices.length" class="ty-actions">
                  <button
                    v-for="(choice, index) in display.choices"
                    :key="index"
                    type="button"
                    :aria-pressed="selected === choice.text"
                    @click="choose(choice.text)"
                  >
                    <img
                      v-if="pictures && choice.image !== 'none'"
                      :src="images[choice.image].url"
                      alt=""
                      width="45"
                      height="32"
                    />
                    {{ choice.text }}
                  </button>
                </div>
              </div>
            </section>
            <section
              v-if="!paused && !clarifying && !island && !minimal && (familyWords?.length || !display)"
              class="word-area"
            >
              <h2 v-if="familyWords?.length">我常说的</h2>
              <div v-if="familyWords?.length" class="word-grid" aria-label="家里的常用表达">
                <button v-for="(item, i) in familyWords" :key="i" @click="choose(item.text)">
                  <img v-if="pictures && item.image !== 'none'" :src="images[item.image].url" alt="" />{{
                    item.text
                  }}
                </button>
              </div>
              <template v-if="!display">
                <div class="ty-heading-row">
                  <h2>拼一句话</h2>
                  <button
                    class="ghost"
                    :style="{ visibility: pieces.length ? 'visible' : 'hidden' }"
                    :disabled="!pieces.length"
                    @click="compose()"
                  >
                    撤回一个词
                  </button>
                </div>
                <div class="word-grid">
                  <button
                    v-for="item in vocabulary"
                    :key="item.word"
                    :disabled="pieces.length >= 10"
                    @click="compose(item.word)"
                  >
                    <img v-if="pictures && item.image" :src="item.image" alt="" />
                    <Icon v-else-if="pictures" :name="item.icon || 'support'" :size="22" />
                    {{ item.word }}
                  </button>
                </div>
              </template>
            </section>
            <div v-if="!island || selected" class="ty-actions no-print">
              <button
                v-if="speechText && !paused && !selected"
                :disabled="voice.unavailable.value"
                type="button"
                @click="voice.speaking.value ? voice.stopSpeech() : voice.play(speechText, 'schedule')"
              >
                <Icon :name="voice.speaking.value ? 'stop' : 'sound'" />
                {{ voice.speaking.value ? '停止朗读' : '听一遍' }}
              </button>
              <button v-if="canTogglePictures" type="button" @click="pictures = !pictures">
                {{ pictures ? '只看文字' : '看图和字' }}
              </button>
              <button v-if="selected && !practice && !clarifying" @click="clarify">不是这个</button>
              <button v-if="selected" class="ghost" @click="clearSelection">
                {{ world && !paused ? '回到游戏' : '清除选择' }}
              </button>
              <button
                v-if="display?.quickChoice && selected && !practice && !clarifying"
                type="button"
                class="primary"
                @click="showChoice"
              >
                出示给家人
              </button>
              <button
                v-else-if="!display?.quickChoice && selected && !practice"
                type="button"
                @click="preview = true"
              >
                给家人看我的选择
              </button>
            </div>
            <p v-if="practice" role="status">刚才是在示范或练习，不会带进生活记录。</p>
            <details v-if="!paused && !clarifying && !minimal && !island" class="ty-disclosure">
              <summary>更多想说的</summary>
              <div class="ty-actions">
                <button
                  v-for="word in display
                    ? ['你看', '一起玩', '我还想要', '我想等一会儿']
                    : ['我还想要', '我想等一会儿', '我想告诉你']"
                  :key="word"
                  @click="choose(word)"
                >
                  {{ word }}
                </button>
              </div>
              <button class="ghost" @click="choose('可以帮帮我吗？', true)">我来示范求助</button>
            </details>
            <details v-if="!paused && !clarifying && !minimal && !island" class="ty-disclosure">
              <summary>等一会儿 / 现在感觉</summary>
              <section class="ty-wait-panel" aria-label="等待支持与感受表达">
                <p class="ty-muted">等的时候，想做点什么？</p>
                <p v-if="!waitKnownMinutes" class="ty-wait-note">
                  还要等多久还不确定，先选一件舒服的事等一等。
                </p>
                <div class="ty-actions">
                  <button
                    v-for="act in waitActivities"
                    :key="act"
                    type="button"
                    :aria-pressed="waitActivity === act"
                    @click="pickWaitActivity(act)"
                  >
                    {{ act }}
                  </button>
                </div>
                <p v-if="waitActivity" role="status">等待时可以先：{{ waitActivity }}</p>
                <div class="ty-wait-times">
                  <span class="ty-muted">已知时间（仅大人确认时选）：</span>
                  <button
                    v-for="m in [1, 3, 5]"
                    :key="m"
                    type="button"
                    class="ghost"
                    :aria-pressed="waitKnownMinutes === m"
                    @click="startKnownWait(m)"
                  >
                    等 {{ m }} 分钟
                  </button>
                  <button v-if="waitKnownMinutes" type="button" class="ghost" @click="startKnownWait(null)">
                    取消计时
                  </button>
                </div>
                <div v-if="waitKnownMinutes" class="ty-wait-bar" role="status" aria-live="polite">
                  <div class="ty-wait-track">
                    <div class="ty-wait-fill" :style="{ width: waitProgressPct + '%' }"></div>
                  </div>
                  <p>
                    {{
                      waitSecondsLeft > 0 ? '大约还剩 ' + waitClockText : '这段等待时间到了，可以看看下一步。'
                    }}
                  </p>
                </div>
                <hr class="ty-soft-rule" />
                <p class="ty-muted">现在感觉怎么样</p>
                <div class="ty-actions">
                  <button
                    v-for="f in feelings"
                    :key="f"
                    type="button"
                    :aria-pressed="pickedFeeling === f"
                    @click="pickFeeling(f)"
                  >
                    {{ f }}
                  </button>
                </div>
                <div class="ty-actions">
                  <button
                    v-for="lv in intensities"
                    :key="lv"
                    type="button"
                    class="ghost"
                    :aria-pressed="pickedIntensity === lv"
                    @click="pickIntensity(lv)"
                  >
                    {{ lv }}
                  </button>
                </div>
                <p v-if="pickedFeeling === '太吵太累' || pickedIntensity === '受不了了'" class="ty-wait-note">
                  觉得难受时，随时可以点上面的「暂停」或「安静一点」。
                </p>
              </section>
            </details>
            <p v-if="!selected && voice.notice.value" role="status">{{ voice.notice.value }}</p>
            <div v-if="preview && selected && !practice" class="ty-island-rest" aria-label="给家人看的预览">
              <p>{{ selected }}</p>
              <button type="button" @click="preview = false">收起</button>
              <button type="button" @click="showChoice">出示给家人</button>
            </div>
          </template>
        </div>
      </div>
      <FamilyIsland
        v-if="island"
        :key="reset"
        v-model:mode="mode"
        :paused="paused"
        :pet="!!pet"
        :interrupted="speaking ? '我想说' : selected"
        :world="world"
        :classic="classic"
        :expanded="expanded"
        :notice="notice"
        @classic="changeClassic"
        @share="shareBag"
        @pause="express('pause')"
        @finish="finish"
        @fullscreen="toggle"
        @choose="
          (words) => {
            choose(words, true);
            windowTop();
          }
        "
        @reset="clearSelection"
      />
    </main>
  </section>
</template>
<style src="./world.css"></style>
<style src="./gameLandscape.css"></style>
<style scoped>
.screen-tip {
  position: fixed;
  inset: 12px 10% auto;
  z-index: 45;
  text-align: center;
  pointer-events: none;
  background: var(--card);
  padding: 10px;
  border-radius: 16px;
}
.ty-child-head {
  border-bottom: 1px solid var(--border);
}
.ty-child-main {
  padding-block-start: clamp(12px, 2.5vh, 26px);
}
.ty-child-main:has(.direct-choice) h1 {
  text-align: center;
  margin-block: 6px 20px;
}
.direct-choice {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 14px;
}
.direct-choice button:not(.decline) {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100px;
  font-size: clamp(1.1rem, 4.6vw, 1.5rem);
  font-weight: 650;
  padding: 7px 7px 14px;
  border-radius: 20px;
  overflow-wrap: anywhere;
}
.direct-choice img {
  width: 100%;
  height: clamp(85px, 30vw, 235px);
  object-fit: cover;
  border-radius: 14px;
  margin-bottom: 12px;
}
.ty-child .decline {
  grid-column: 1/-1;
  justify-content: center;
  min-height: 46px;
  border-radius: 16px;
  font-weight: 650;
  background: var(--card);
}
@media (max-height: 600px) {
  .ty-explore .ty-child-head {
    padding-block: 4px;
  }
  .direct-choice button:not(.decline) {
    min-height: 76px;
    padding: 6px;
  }
  .direct-choice img {
    height: clamp(68px, 17svh, 94px);
    margin-bottom: 6px;
  }
  .ty-child-main:has(.direct-choice) h1 {
    margin-block: 0 10px;
  }
}
/* Reserve one line before the first tap so the word board stays in place. */
.ty-child-words,
.empty-words {
  margin-block: var(--sp-4);
  min-height: clamp(2.025rem, 8.1vw, 3.4425rem);
  padding: 14px 10px;
  box-sizing: content-box;
  background: var(--primary-tint);
  border-radius: 18px;
  text-align: center;
  overflow-wrap: anywhere;
}
.empty-words {
  display: grid;
  align-items: center;
}
.empty-words small {
  font-size: 1rem;
}
.word-area {
  margin-block: 12px;
}
.word-area .ty-heading-row {
  min-height: 48px;
  align-items: center;
}

.word-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin-block: 10px;
}
.word-grid button {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 5px;
  min-height: 74px;
  padding: 8px 2px;
  font-size: 1.05rem;
  overflow-wrap: anywhere;
}
.word-grid img {
  width: 52px;
  height: 38px;
  object-fit: contain;
  border-radius: 7px;
}
.word-grid svg {
  color: var(--primary);
}
.word-area h2 {
  font-size: 1.1rem;
  width: auto;
}

.island-bar {
  position: sticky;
  top: 0;
  padding-block: 6px;
  background: var(--bg);
  z-index: 8;
}
.ty-expression-grid {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.ty-expression-grid button {
  justify-content: center;
  border-radius: 14px;
  font-weight: 550;
}
.ty-child:not(.ty-explore, .ty-voyager) .ty-expression-grid [data-word='help'][aria-pressed='false'] {
  background: var(--primary);
  color: #fff;
  border-color: var(--primary);
}
.ty-expression-grid [data-word='pause']:not([aria-pressed='true']) {
  background: var(--warn-tint);
  border-color: var(--warn-line);
  color: var(--warn);
}
.ty-explore .ty-child-main {
  padding-block: 14px calc(96px + env(safe-area-inset-bottom));
}
.ty-explore .ty-child-main h1 {
  font-size: clamp(1.3rem, 4.5vw, 1.6rem);
  margin-bottom: 6px;
}
.ty-child.ty-sailing .ty-child-main {
  width: 100%;
  max-width: none;
  padding: 0 0 calc(150px + env(safe-area-inset-bottom));
}
.ty-sailing .ty-child-head {
  background: var(--card);
  max-width: none;
  padding: 0 clamp(10px, 3vw, 44px);
  border-bottom: none;
  min-height: 54px;
}
.ty-sailing .ty-brand {
  color: var(--primary-strong);
  font-size: 1.14rem;
  letter-spacing: 0.03em;
}
.ty-sailing .ty-brand img {
  height: 41px;
  width: 41px;
}
.ty-sailing .island-bar {
  box-shadow: 0 -3px 14px #18436718;
}
@media (min-width: 850px) {
  .ty-sailing .ty-child-head {
    min-height: 64px;
  }
}
.ty-wait-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 6px;
}
.ty-wait-note {
  margin: 0;
  color: var(--fg-soft);
  font-size: 0.95rem;
}
.ty-wait-times {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.ty-wait-bar {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ty-wait-track {
  width: 100%;
  height: 10px;
  border-radius: 999px;
  background: var(--bg-sunk);
  border: 1px solid var(--border);
  overflow: hidden;
}
.ty-wait-fill {
  height: 100%;
  background: var(--ok);
  transition: width 0.4s linear;
}
.ty-soft-rule {
  border: 0;
  border-top: 1px solid var(--border);
  margin: 4px 0;
}
@media (max-width: 760px) {
  .ty-explore .ty-child-main {
    padding: 10px 12px calc(146px + env(safe-area-inset-bottom));
  }
}
@media (max-width: 360px) {
  .ty-child-head .ty-brand {
    gap: 3px;
  }
  .ty-child-head .ty-brand img {
    width: 34px;
    height: 34px;
  }
  .ty-child-head button {
    font-size: 14px;
  }
}
@media (max-height: 450px) and (orientation: landscape) {
  .ty-explore .ty-child-head {
    padding-block: 0;
  }
  .ty-explore .ty-child-main {
    padding-top: 4px;
  }
  .ty-explore .ty-child-main h1 {
    margin-bottom: 0;
    font-size: 1.1rem;
  }
}
.say-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.say-line p {
  flex: 1;
  min-width: 0;
}
.ty-child .say-it {
  flex: none;
  padding: 8px 12px;
  justify-content: center;
  font-size: 1rem;
  background: var(--primary);
  color: white;
  border-radius: 15px;
  min-height: 48px;
}
.show-choice {
  text-align: center;
  padding: 10px;
}
.ty-child .show-choice p {
  font-size: clamp(24px, 5vw, 46px);
}
.ty-child:not(.ty-voyager, .ty-explore) .ty-expression-grid {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}
.ty-child:not(.ty-voyager, .ty-explore) .ty-expression-grid button {
  padding-inline: 3px;
  gap: 4px;
  white-space: nowrap;
}
@media (max-width: 600px) {
  .ty-child:not(.ty-voyager, .ty-explore) .ty-expression-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 5px;
  }
  .ty-child:not(.ty-voyager, .ty-explore) .ty-expression-grid button {
    font-size: 14px;
  }
  .ty-child:not(.ty-voyager, .ty-explore) .ty-expression-grid button svg {
    width: 16px;
  }
  .ty-child .say-it {
    font-size: 14px;
    padding-inline: 8px;
  }
}
@media (max-height: 480px) and (orientation: landscape) {
  .ty-child:not(.ty-voyager, .ty-explore) .ty-expression-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
  .ty-child:not(.ty-voyager, .ty-explore) .ty-expression-grid button {
    font-size: 14px;
    min-height: 44px;
  }
  .ty-child:not(.ty-voyager) .ty-child-head {
    padding-block: 2px;
  }
  .ty-child-main:has(.word-strip) h1 {
    font-size: 1.1rem;
    margin: 0;
  }
  .word-strip p {
    margin: 3px 0;
    padding: 6px;
    min-height: 40px;
    line-height: 1.3;
    font-size: 1.3rem;
  }
}
@media (max-width: 350px) {
  .ty-child:not(.ty-voyager, .ty-explore) .ty-expression-grid button[data-word='quiet'] svg {
    display: none;
  }
}
.word-strip {
  position: sticky;
  z-index: 7;
  background: var(--bg);
  padding-block: 6px;
}
.word-strip > p {
  margin: 0;
  max-height: 17dvh;
  overflow-y: auto;
}
.ty-child:not(.ty-voyager, .ty-explore) .ty-expression-grid button {
  flex-direction: row;
}
@media (max-width: 600px) and (orientation: portrait) {
  .ty-child:not(.ty-voyager, .ty-explore) .ty-expression-grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
  .ty-child:not(.ty-voyager, .ty-explore) .ty-expression-grid button {
    grid-column: span 2;
  }
  .ty-child:not(.ty-voyager, .ty-explore) .ty-expression-grid button:nth-last-child(-n + 2) {
    grid-column: span 3;
  }
}
@media (max-width: 350px) {
  .ty-child:not(.ty-voyager, .ty-explore) .ty-expression-grid button[data-word='quiet'] svg {
    display: block;
  }
  .ty-child:not(.ty-voyager, .ty-explore) .ty-expression-grid button {
    min-height: 46px;
  }
}
@media (max-height: 490px) and (orientation: landscape) {
  .word-strip > p {
    max-height: 16dvh;
  }
}
</style>
