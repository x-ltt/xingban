<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { cardByCode, PLAN_ACTIVITY_ART } from '../data/courses';
import { TOWN_ACTIVITIES, TOWN_STORIES, townActivity, townSupportPhrases, type TownCard } from '../data/town';
import { ROUTINE_ORDER_LABELS, TOWN_ROUTINES } from '../data/townRoutines';
import { useDemo } from '../stores/demo';
import Icon from '../ui/Icon.vue';
import CourseActivityShelf from '../components/CourseActivityShelf.vue';
import RoutineCover from '../components/town/RoutineCover.vue';
import RoutinePicture from '../components/town/RoutinePicture.vue';
import TownCardFace from '../components/town/TownCardFace.vue';
import TownCardPrint from '../components/town/TownCardPrint.vue';

type Face = Pick<TownCard, 'phrase' | 'theme' | 'activityId' | 'items'>;
type CardDraft = Omit<TownCard, 'id' | 'shared' | 'invited'>;

const store = useDemo();
const route = useRoute();
const router = useRouter();
const town = computed(() => store.town);
const view = computed(() => route.name);
const id = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''));
const activity = computed(() => townActivity(id.value));
const story = computed(() => (Object.hasOwn(TOWN_STORIES, id.value) ? TOWN_STORIES[id.value] : undefined));
const pick = computed(() => (story.value ? town.value.branches[id.value] : ''));
const branch = computed(() => story.value?.branches[pick.value || '']);
const recommendation = computed(() =>
  TOWN_ACTIVITIES.find((candidate) => candidate.id === town.value.recommended),
);
const visibleCards = computed(() =>
  [...town.value.cards].reverse().sort((a, b) => Number(b.invited) - Number(a.invited)),
);
const hasInvitation = computed(() => town.value.cards.some((card) => card.invited));
const filter = ref('');
const workshopGroups = [
  { id: 'build', title: '搭建和找路', types: ['rail', 'trail'] },
  { id: 'draw', title: '一起画画', types: ['draw'] },
  { id: 'rhythm', title: '拍拍节奏', types: ['rhythm'] },
  { id: 'routine', title: '生活小练习', types: ['bag', 'routine'] },
].map((group) => ({ ...group, items: TOWN_ACTIVITIES.filter((item) => group.types.includes(item.type)) }));
const homeChoices = [
  { category: 'stories', title: '看故事', example: '体育课换地方了', image: '/town/school.webp' },
  { category: 'games', title: '玩游戏', example: '搭小车站、和点点画画', image: '/town/train.webp' },
  { category: 'music', title: '跟着节奏', example: '和点点轮流拍', image: '/media/tambourine-painted.png' },
  { category: 'daily', title: '生活小练习', example: '整理书包、给点心摆桌', image: '/town/bag.webp' },
  { category: 'videos', title: '看小视频', example: '请你帮个忙', image: '/town/borrow-pencils.png' },
] as const;
const homeQuickActivities = computed(() =>
  ['rain', 'draw', 'groceries', 'echo', 'bedtime']
    .flatMap((activityId) => {
      const entry = townActivity(activityId);
      return entry && entry.id !== recommendation.value?.id ? [entry] : [];
    })
    .slice(0, 4),
);
const themeOptions: { id: TownCard['theme']; label: string; icon: string }[] = [
  { id: 'speak', label: '对话', icon: 'support' },
  { id: 'route', label: '下一步', icon: 'record' },
  { id: 'wait', label: '休息', icon: 'pause' },
];
const cardExamples = [
  { label: '想请人帮忙', phrase: '可以帮我一下吗？', theme: 'speak', icon: 'support' },
  { label: '想休息一会儿', phrase: '我想停一下。', theme: 'wait', icon: 'pause' },
  { label: '想知道往哪走', phrase: '可以指给我看怎么走吗？', theme: 'route', icon: 'record' },
  { label: '刚才没听清', phrase: '可以慢一点，再说一遍吗？', theme: 'speak', icon: 'sound' },
  { label: '想一起玩', phrase: '我可以和你一起玩吗？', theme: 'speak', icon: 'collab' },
  { label: '想换个玩法', phrase: '我想换一个玩法。', theme: 'wait', icon: 'star' },
] as const;
const routineCardChoices = TOWN_ROUTINES.filter((routine) =>
  ['after-school', 'before-leaving', 'bedtime', 'snack'].includes(routine.id),
);

const planEntries = computed(() =>
  store.plan.goals
    .filter((goal) => goal.state === 'active')
    .flatMap((goal) =>
      goal.activityCodes.flatMap((code) => {
        const planCard = cardByCode(code);
        return planCard
          ? [
              {
                key: goal.id + '/' + code,
                code,
                title: planCard.title,
                minutes: planCard.minutes,
                image: PLAN_ACTIVITY_ART[code] ?? planCard.presentation?.cover,
                to: {
                  name: 'child-activity',
                  params: { code },
                  query: { goalId: goal.id, planVersion: store.plan.version },
                },
              },
            ]
          : [];
      }),
    ),
);
const planPreview = computed(() =>
  planEntries.value
    .filter(
      (entry, index, entries) => entries.findIndex((candidate) => candidate.code === entry.code) === index,
    )
    .slice(0, recommendation.value ? 2 : 3),
);
const otherPlanEntries = computed(() =>
  planEntries.value.filter((entry) => !planPreview.value.includes(entry)),
);

const draft = ref<CardDraft | null>(null);
const personalDraft = ref<CardDraft | null>(null);
const personalCardText = ref<HTMLTextAreaElement>();
const notice = ref('');
const dialog = ref<HTMLDialogElement>();
const displayed = ref<(Face & { destination?: string; contact?: string }) | null>(null);
const readingFeedback = ref('');
let speech: SpeechSynthesisUtterance | null = null;
let previousFocus: HTMLElement | null = null;

const everydayPhrases: Record<string, string> = {
  help: '可以帮我一下吗？',
  rest: '我想停一下。',
  change: '我想换一个。',
  finish: '我今天想先到这里。',
  repeat: '能再说一遍吗？',
  show: '可以指给我看怎么做吗？',
  quieter: '我想去安静一点的地方。',
  waitForMe: '可以等我一会儿吗？',
  joinPlay: '我可以和你一起玩吗？',
  myTurn: '轮到我时，可以叫我吗？',
};
const commonPhraseKeys = ['help', 'rest', 'change', 'finish'];
const morePhraseGroups = [
  { title: '没听懂的时候', tone: 'blue', icon: 'sound', keys: ['repeat', 'show'] },
  { title: '想缓一下的时候', tone: 'sage', icon: 'pause', keys: ['quieter', 'waitForMe'] },
  { title: '和伙伴一起玩', tone: 'peach', icon: 'collab', keys: ['joinPlay', 'myTurn'] },
];
const locationPhrases = computed(() => townSupportPhrases(town.value.support));
const supportPhrases = computed(() =>
  town.value.support.visible ? { ...locationPhrases.value, ...everydayPhrases } : everydayPhrases,
);
const selectedSupport = computed(() =>
  Object.hasOwn(supportPhrases.value, town.value.supportPhrase)
    ? town.value.supportPhrase
    : town.value.support.visible
      ? 'directions'
      : 'help',
);
const quickPhraseLook: Record<
  string,
  { icon: string; image: string; tone: string; theme?: TownCard['theme'] }
> = {
  help: { icon: 'support', image: '/town/borrow-pencils.png', tone: 'peach' },
  rest: { icon: 'pause', image: '/town/quiet.webp', tone: 'sage', theme: 'wait' },
  change: { icon: 'star', image: '/town/join.webp', tone: 'blue' },
  finish: { icon: 'check', image: '/town/rain.webp', tone: 'lilac' },
  repeat: { icon: 'sound', image: '/town/school.webp', tone: 'blue' },
  show: { icon: 'record', image: '/town/school.webp', tone: 'blue', theme: 'route' },
  quieter: { icon: 'pause', image: '/town/quiet.webp', tone: 'sage', theme: 'wait' },
  waitForMe: { icon: 'clock', image: '/town/quiet.webp', tone: 'sage', theme: 'wait' },
  joinPlay: { icon: 'collab', image: '/town/join.webp', tone: 'peach' },
  myTurn: { icon: 'collab', image: '/town/join.webp', tone: 'peach' },
  directions: { icon: 'record', image: '/town/school.webp', tone: 'blue', theme: 'route' },
  accompany: { icon: 'collab', image: '/town/school.webp', tone: 'peach' },
  pause: { icon: 'clock', image: '/town/quiet.webp', tone: 'sage', theme: 'wait' },
};
const nowPhrase = computed(() => supportPhrases.value[selectedSupport.value]);
const nowPhraseLook = computed(() => quickPhraseLook[selectedSupport.value]);
const nowPhraseSaved = computed(() =>
  town.value.cards.some((card) => card.phrase === nowPhrase.value && !card.items?.length),
);

function stopReading() {
  if (!speech) return;
  window.speechSynthesis?.cancel();
  speech = null;
}

function read(text: string) {
  stopReading();
  readingFeedback.value = '';
  function showReadingFallback() {
    if (dialog.value?.open) readingFeedback.value = '可以直接看这段文字。';
    else notice.value = '可以直接看这段文字。';
  }
  if (!text || !window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== 'function') {
    showReadingFallback();
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'zh-CN';
  utterance.rate = 0.83;
  utterance.volume = store.prefs.volume;
  const voices = window.speechSynthesis.getVoices();
  utterance.voice =
    voices.find((item) => /^zh[-_]CN$/i.test(item.lang)) ||
    voices.find((item) => /^zh/i.test(item.lang)) ||
    null;
  utterance.addEventListener('end', () => {
    if (speech === utterance) speech = null;
  });
  utterance.addEventListener('error', (event) => {
    if (speech !== utterance) return;
    speech = null;
    if (!['canceled', 'interrupted'].includes(event.error)) showReadingFallback();
  });
  speech = utterance;
  window.speechSynthesis.speak(utterance);
}

function readCard(card: Face) {
  if (card.activityId === 'routine' && card.items?.length) {
    read(
      card.phrase +
        '。' +
        card.items.map((item, index) => (ROUTINE_ORDER_LABELS[index] ?? '') + item).join('，') +
        '。',
    );
    return;
  }
  read(card.phrase);
}

function readSupport() {
  const { destination, contact } = town.value.support;
  const where = destination ? '去' + destination + '。' : '先问体育课在哪里上。';
  read(where + (contact ? '可以找' + contact + '。' : ''));
}

async function present(card?: Face, showLocation = false) {
  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const { destination, contact } = town.value.support;
  const selected = selectedSupport.value;
  displayed.value = card
    ? { ...card }
    : {
        phrase:
          (showLocation ? locationPhrases.value[selected] : supportPhrases.value[selected]) ||
          locationPhrases.value.directions,
        theme: showLocation && selected !== 'pause' ? 'route' : (nowPhraseLook.value.theme ?? 'speak'),
        activityId: '',
        destination: showLocation ? destination : '',
        contact: showLocation ? contact : '',
      };
  await nextTick();
  if (displayed.value && dialog.value && !dialog.value.open) dialog.value.showModal();
}

function closePresentation() {
  stopReading();
  displayed.value = null;
  readingFeedback.value = '';
  previousFocus?.focus({ preventScroll: true });
  previousFocus = null;
}

function iconFor(name: string) {
  return themeOptions.find((theme) => theme.id === name)?.icon || 'support';
}

function cardCaption(card: Pick<TownCard, 'activityId'>) {
  const source = townActivity(card.activityId);
  if (!source) return card.activityId === 'bag' ? '随身清单' : '随身卡';
  return source.title + (card.activityId === 'bag' ? ' · 随身清单' : ' · 随身卡');
}

function selectSupport(key: string) {
  if (!store.saveTown({ supportPhrase: key })) notice.value = '这句话没能保存，可以再选一次。';
}

function presentQuickPhrase(key: string) {
  selectSupport(key);
  return present({
    phrase: everydayPhrases[key],
    theme: quickPhraseLook[key].theme ?? 'speak',
    activityId: '',
  });
}

function selectBranch(selected: string) {
  if (!story.value || !Object.hasOwn(story.value.branches, selected)) return;
  if (!store.saveTown({ branches: { ...town.value.branches, [id.value]: selected } }))
    notice.value = '这一步没能保存，可以再选一次。';
}

function chooseDraftBranch(selected: string) {
  const candidate = story.value?.branches[selected];
  if (!candidate || !draft.value) return;
  draft.value = { ...draft.value, branch: selected, phrase: candidate.phrase, theme: candidate.theme };
}

function storeCard(current: CardDraft | null) {
  const phrase = current?.phrase.trim();
  if (!current || !phrase) {
    notice.value = '写下一句你想说的话，或先选一句。';
    return null;
  }
  const newCard: TownCard = { ...current, id: 'town-' + crypto.randomUUID(), phrase, shared: false };
  const change = { cards: [...town.value.cards, newCard] };
  if (!store.saveTown(current.activityId === 'bag' ? { ...change, bagDraft: null } : change)) {
    notice.value = '卡片没能保存，请再试一次。';
    return null;
  }
  return newCard;
}

function saveNowPhrase() {
  if (nowPhraseSaved.value) return;
  const saved = storeCard({
    phrase: nowPhrase.value,
    theme: nowPhraseLook.value.theme ?? 'speak',
    activityId: '',
  });
  if (saved) notice.value = '已经存好，下次可以在「我的卡片」里打开。';
}

async function saveCard() {
  if (!storeCard(draft.value)) return;
  await router.push({ name: 'town-tools' });
  notice.value = '卡片放进「我的卡片」了。';
}

async function openPersonalDraft(card: CardDraft) {
  personalDraft.value = card;
  await nextTick();
  personalCardText.value?.focus();
}

function startPersonalCard(phrase = '', theme: TownCard['theme'] = 'speak') {
  return openPersonalDraft({ activityId: '', phrase, theme });
}

function startRoutineCard(routine: (typeof TOWN_ROUTINES)[number]) {
  return openPersonalDraft({
    activityId: 'routine',
    phrase: routine.name,
    theme: 'route',
    items: [...routine.cards],
  });
}

async function savePersonalCard() {
  const saved = storeCard(personalDraft.value);
  if (!saved) return;
  personalDraft.value = null;
  notice.value = '新卡片已经存好，可以出示或打印。';
  await nextTick();
  document.getElementById(saved.id)?.querySelector('button')?.focus();
}

function updateCard(card: TownCard, change: Partial<TownCard>) {
  const cards = town.value.cards.map((item) => (item.id === card.id ? { ...item, ...change } : item));
  if (store.saveTown({ cards })) return true;
  notice.value = '卡片没能更新，请再试一次。';
  return false;
}

function share(card: TownCard) {
  if (updateCard(card, { shared: true })) notice.value = '家长可以在童屿同行里看到了。';
}

function respond(card: TownCard, open: boolean) {
  if (!updateCard(card, { invited: false })) return;
  if (open) void present(card);
  else notice.value = '卡片还在这里，想试的时候再打开。';
}

watch(
  [view, id],
  () => {
    dialog.value?.close();
    stopReading();
    notice.value = '';
    if (view.value !== 'town-tools') personalDraft.value = null;
    if (view.value !== 'town-builder') {
      draft.value = null;
      return;
    }
    if (id.value === 'bag') {
      const bagDraft = town.value.bagDraft;
      draft.value = bagDraft ? { ...bagDraft, activityId: 'bag' } : null;
      return;
    }
    const currentStory = story.value;
    const firstKey = currentStory ? Object.keys(currentStory.branches)[0] : undefined;
    const selected = branch.value ? pick.value : firstKey;
    const selectedBranch = selected ? currentStory?.branches[selected] : undefined;
    draft.value = selectedBranch
      ? {
          activityId: id.value,
          branch: selected,
          phrase: selectedBranch.phrase,
          theme: selectedBranch.theme,
        }
      : null;
  },
  { immediate: true },
);

onBeforeUnmount(stopReading);
</script>

<template>
  <div
    class="town-child"
    :class="{ 'town-child-home': view === 'child-space', 'town-child-library': view === 'town-library' }"
  >
    <div class="town-inner">
      <section v-if="view === 'town-now'" class="town-now" aria-labelledby="town-now-title">
        <header class="town-now-heading">
          <div>
            <h1 id="town-now-title">现在用</h1>
            <p>选一句你想说的话，给身边的人看或听。</p>
          </div>
          <RouterLink
            :to="{ name: 'town-tools', hash: visibleCards.length ? '#town-saved-title' : '' }"
            class="town-button town-quiet"
            data-pet-avoid
          >
            <Icon name="plan" :size="18" /> 用我存的卡
          </RouterLink>
        </header>
        <section v-if="town.support.visible" class="town-ticket" aria-label="体育课现场提示牌">
          <div class="town-ticket-copy">
            <div class="town-ticket-heading">
              <h2>体育课换地方了</h2>
              <span v-if="town.support.timing">{{ town.support.timing }}</span>
            </div>
            <dl class="town-facts">
              <div>
                <dt><Icon name="record" :size="17" /> 去哪里</dt>
                <dd class="town-destination">{{ town.support.destination || '先问体育课在哪里上' }}</dd>
              </div>
              <div v-if="town.support.contact">
                <dt><Icon name="support" :size="17" /> 找谁问</dt>
                <dd>{{ town.support.contact }}</dd>
              </div>
            </dl>
          </div>
          <div class="town-actions" data-pet-avoid>
            <button type="button" class="town-button town-primary" @click="present(undefined, true)">
              <Icon name="plan" /> 给老师看
            </button>
            <button type="button" class="town-button town-quiet" @click="readSupport">
              <Icon name="sound" /> 听一遍
            </button>
          </div>
        </section>
        <div class="town-now-layout">
          <section class="town-panel town-phrases">
            <h2>我想说……</h2>
            <div v-if="town.support.visible" class="town-choices" role="group" aria-label="体育课要说的话">
              <button
                v-for="(text, key) in locationPhrases"
                :key="key"
                type="button"
                class="town-choice"
                :data-tone="quickPhraseLook[key].tone"
                :aria-pressed="selectedSupport === key"
                @click="selectSupport(key)"
                data-pet-avoid
              >
                <span class="town-now-choice-icon"><Icon :name="quickPhraseLook[key].icon" /></span>
                {{ text }}
              </button>
            </div>
            <p v-if="town.support.visible" class="town-field-heading">平时也能用</p>
            <div class="town-choices town-now-everyday" role="group" aria-label="平时想说的话">
              <button
                v-for="key in commonPhraseKeys"
                :key="key"
                type="button"
                class="town-choice"
                :data-tone="quickPhraseLook[key].tone"
                :aria-pressed="selectedSupport === key"
                @click="selectSupport(key)"
                data-pet-avoid
              >
                <span class="town-now-choice-icon"><Icon :name="quickPhraseLook[key].icon" /></span>
                {{ everydayPhrases[key] }}
              </button>
            </div>
          </section>
          <section
            class="town-now-preview"
            :data-tone="nowPhraseLook.tone"
            aria-labelledby="town-now-preview-title"
          >
            <img class="town-now-scene" :src="nowPhraseLook.image" alt="" />
            <div class="town-now-preview-copy">
              <h2 id="town-now-preview-title">我要说的话</h2>
              <p class="town-now-phrase" role="status" data-pet-avoid>{{ nowPhrase }}</p>
              <div class="town-actions" data-pet-avoid>
                <button type="button" class="town-button town-primary" @click="present()">
                  <Icon name="plan" :size="18" /> 出示我选的话
                </button>
                <button type="button" class="town-button town-quiet" @click="read(nowPhrase)">
                  <Icon name="sound" :size="18" /> 读给我听
                </button>
              </div>
            </div>
          </section>
        </div>
        <section class="town-now-more" aria-labelledby="town-now-more-title">
          <div class="town-now-more-heading">
            <h2 id="town-now-more-title">碰到这些事，也可以这样说</h2>
            <p>点一句，直接放大给身边的人看。</p>
          </div>
          <div class="town-now-more-grid">
            <section
              v-for="group in morePhraseGroups"
              :key="group.title"
              class="town-now-more-group"
              :data-tone="group.tone"
            >
              <h3><Icon :name="group.icon" :size="19" /> {{ group.title }}</h3>
              <button
                v-for="key in group.keys"
                :key="key"
                type="button"
                class="town-now-more-phrase"
                aria-haspopup="dialog"
                @click="presentQuickPhrase(key)"
                data-pet-avoid
              >
                <span>{{ everydayPhrases[key] }}</span>
                <Icon name="plan" :size="18" />
              </button>
            </section>
          </div>
        </section>
        <section class="town-now-save" aria-labelledby="town-now-save-title">
          <div>
            <h2 id="town-now-save-title">这句话，下次也能用</h2>
            <p>{{ nowPhrase }}</p>
          </div>
          <button
            v-if="!nowPhraseSaved"
            class="town-button town-quiet"
            type="button"
            @click="saveNowPhrase"
            data-pet-avoid
          >
            <Icon name="plan" :size="18" /> 存到我的卡片
          </button>
          <RouterLink
            v-else
            :to="{ name: 'town-tools', hash: '#town-saved-title' }"
            class="town-button town-quiet"
            data-pet-avoid
          >
            <Icon name="check" :size="18" /> 打开已存的卡
          </RouterLink>
        </section>
      </section>

      <template v-if="view === 'child-space'">
        <header class="town-hero">
          <div class="town-hero-copy">
            <h1>童屿小岛</h1>
            <p>{{ store.child.nickname }}，今天想做什么？</p>
          </div>
          <img class="town-hero-art" src="/town/city.webp" alt="" />
        </header>

        <RouterLink
          v-if="town.support.visible"
          :to="{ name: 'town-now' }"
          class="town-home-prompt"
          data-pet-avoid
        >
          <Icon name="record" :size="21" />
          <span
            ><strong>体育课换地方了</strong
            ><small v-if="town.support.destination">去{{ town.support.destination }}</small></span
          >
          <span class="town-home-prompt-action">看提示 <Icon name="arrow" :size="16" /></span>
        </RouterLink>

        <div class="town-home-paths">
          <section
            class="town-home-family"
            :class="{ 'town-home-family-with-recommendation': recommendation && planEntries.length }"
            aria-labelledby="town-plan-title"
          >
            <h2 id="town-plan-title">{{ recommendation ? '家里的推荐' : '家里准备的活动' }}</h2>
            <div class="town-home-family-content">
              <RouterLink
                v-if="recommendation"
                :to="recommendation.path"
                class="town-home-recommendation"
                data-pet-avoid
              >
                <div v-if="recommendation.type === 'routine'" class="town-recommendation-art">
                  <RoutineCover :scene="recommendation.routineScene" />
                </div>
                <img
                  v-else
                  class="town-recommendation-art"
                  :class="{ 'town-recommendation-object': recommendation.id === 'echo' }"
                  :src="recommendation.image"
                  alt=""
                />
                <div class="town-recommendation-copy">
                  <h3>{{ recommendation.title }}</h3>
                  <p>{{ recommendation.summary }}</p>
                  <span>打开活动 <Icon name="arrow" :size="17" /></span>
                </div>
              </RouterLink>
              <div v-if="planEntries.length" class="town-plan">
                <h3 v-if="recommendation">计划里的练习</h3>
                <div class="town-plan-preview">
                  <RouterLink
                    v-for="entry in planPreview"
                    :key="entry.key"
                    :to="entry.to"
                    class="town-plan-link"
                    data-pet-avoid
                  >
                    <img v-if="entry.image" class="town-plan-art" :src="entry.image" alt="" loading="lazy" />
                    <Icon v-else name="course" />
                    <span
                      >{{ entry.title }} <small v-if="entry.minutes">{{ entry.minutes }}</small></span
                    >
                    <Icon name="arrow" :size="17" />
                  </RouterLink>
                </div>
                <details v-if="otherPlanEntries.length" class="town-plan-more">
                  <summary>看其他练习</summary>
                  <RouterLink
                    v-for="entry in otherPlanEntries"
                    :key="entry.key"
                    :to="entry.to"
                    class="town-plan-link"
                    data-pet-avoid
                  >
                    <img v-if="entry.image" class="town-plan-art" :src="entry.image" alt="" loading="lazy" />
                    <Icon v-else name="course" />
                    <span
                      >{{ entry.title }} <small v-if="entry.minutes">{{ entry.minutes }}</small></span
                    >
                    <Icon name="arrow" :size="17" />
                  </RouterLink>
                </details>
              </div>
            </div>
            <RouterLink
              v-if="hasInvitation"
              :to="{ name: 'town-tools' }"
              class="town-plan-link"
              data-pet-avoid
            >
              <Icon name="collab" /><span>家长想陪我试一张卡</span><Icon name="arrow" :size="17" />
            </RouterLink>
            <p v-if="!recommendation && !planEntries.length && !hasInvitation" class="town-home-family-note">
              家里选好活动后，你可以在这里打开。
            </p>
          </section>
          <section class="town-home-explore" aria-labelledby="town-explore-title">
            <h2 id="town-explore-title">我想自己选</h2>
            <div class="town-explore-choices">
              <RouterLink
                v-for="choice in homeChoices"
                :key="choice.category"
                :to="{ name: 'town-library', query: { category: choice.category } }"
                :class="['town-explore-choice', 'town-explore-' + choice.category]"
                data-pet-avoid
              >
                <img :src="choice.image" alt="" decoding="async" />
                <div class="town-explore-copy">
                  <h3>{{ choice.title }}</h3>
                  <p>{{ choice.example }}</p>
                  <Icon name="arrow" :size="17" />
                </div>
              </RouterLink>
            </div>
          </section>
          <section class="town-home-quick" aria-labelledby="town-quick-title">
            <h2 id="town-quick-title">现在就能玩</h2>
            <div class="town-quick-activities">
              <RouterLink
                v-for="entry in homeQuickActivities"
                :key="entry.id"
                :to="entry.path"
                class="town-quick-activity"
                data-pet-avoid
              >
                <div v-if="entry.routineScene" class="town-quick-activity-art">
                  <RoutineCover :scene="entry.routineScene" />
                </div>
                <img
                  v-else
                  class="town-quick-activity-art"
                  :src="entry.image"
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
                <div class="town-quick-activity-copy">
                  <h3>{{ entry.title }}</h3>
                  <p>{{ entry.summary }}</p>
                </div>
                <Icon name="arrow" :size="17" />
              </RouterLink>
            </div>
          </section>
        </div>
      </template>

      <template v-if="view === 'town-library'">
        <header class="town-library-heading"><h1>去探索</h1></header>
        <CourseActivityShelf child v-model:place="filter">
          <template #filters="{ places }">
            <details class="town-library-location" open>
              <summary data-pet-avoid>{{ filter ? '按地点选 · ' + filter : '按地点选' }}</summary>
              <div
                class="town-actions town-library-filters"
                role="group"
                aria-label="按地点筛选"
                data-pet-avoid
              >
                <button
                  v-for="label in ['', ...places]"
                  :key="label"
                  type="button"
                  class="town-button"
                  :aria-pressed="filter === label"
                  @click="filter = label"
                >
                  {{ label || '所有地点' }}
                </button>
              </div>
            </details>
          </template>
        </CourseActivityShelf>
      </template>

      <template v-if="view === 'town-story'">
        <header class="town-heading">
          <BackButton :to="{ name: 'town-library' }" class="town-back">回探索</BackButton>
          <h1>{{ story?.title || '选一个故事' }}</h1>
        </header>
        <div v-if="story" class="town-story">
          <figure class="town-scene">
            <div class="town-scene-art">
              <img class="town-scene-image" :src="story.image" :alt="story.alt" />
              <button
                v-for="spot in story.hotspots"
                :key="spot.branch"
                type="button"
                class="town-hotspot"
                :style="{ left: spot.left + '%', top: spot.top + '%' }"
                :aria-label="'在画里' + spot.label"
                :aria-pressed="pick === spot.branch"
                @click="selectBranch(spot.branch)"
              >
                {{ spot.label }}
              </button>
            </div>
            <figcaption>
              {{ story.intro }}
              <div class="town-actions">
                <button type="button" class="town-button town-quiet" @click="read(story.intro)">
                  <Icon name="sound" /> 听故事
                </button>
              </div>
            </figcaption>
          </figure>
          <section class="town-panel">
            <h2>你想先做什么？</h2>
            <div class="town-choices">
              <button
                v-for="(item, key) in story.branches"
                :key="key"
                type="button"
                class="town-choice"
                :aria-pressed="pick === key"
                @click="selectBranch(key)"
              >
                <Icon :name="iconFor(item.icon)" /> {{ item.label }}
              </button>
            </div>
            <div v-if="branch" class="town-result" role="status">
              <h3>{{ branch.title }}</h3>
              <p>{{ branch.text }}</p>
            </div>
            <div v-if="branch" class="town-actions">
              <RouterLink :to="{ name: 'town-builder', params: { id } }" class="town-button town-primary"
                >把办法做成卡 <Icon name="arrow"
              /></RouterLink>
            </div>
          </section>
        </div>
      </template>

      <template v-if="view === 'town-builder'">
        <header class="town-heading">
          <BackButton :to="activity?.path || { name: 'town-library' }" class="town-back">回到活动</BackButton>
          <h1>{{ id === 'bag' ? '做一张书包清单' : '做一张我能用的卡' }}</h1>
          <p>
            {{ id === 'bag' ? '看看清单，也可以换成自己的说法。' : '选一句你想说的话，再给它配个图案。' }}
          </p>
        </header>
        <div v-if="draft" class="town-builder">
          <form class="town-panel" aria-label="做一张卡" @submit.prevent="saveCard">
            <h2>{{ id === 'bag' ? '我想带' : '我想说' }}</h2>
            <div v-if="story" class="town-picks" aria-label="选一句话">
              <button
                v-for="(item, key) in story.branches"
                :key="key"
                type="button"
                class="town-pick"
                :aria-pressed="draft.phrase === item.phrase"
                @click="chooseDraftBranch(key)"
              >
                {{ item.phrase }}
              </button>
            </div>
            <label for="town-card-text">也可以改成自己的话</label>
            <textarea id="town-card-text" v-model="draft.phrase" rows="3" maxlength="76" required></textarea>
            <p class="town-field-heading">配一个图案</p>
            <div class="town-picks" aria-label="配一个图案">
              <button
                v-for="theme in themeOptions"
                :key="theme.id"
                type="button"
                class="town-pick"
                :aria-pressed="draft.theme === theme.id"
                @click="draft.theme = theme.id"
              >
                <Icon :name="theme.icon" /> {{ theme.label }}
              </button>
            </div>
            <button type="submit" class="town-button town-primary">保存到我的卡片</button>
          </form>
          <section class="town-panel">
            <h2>卡片长这样</h2>
            <TownCardFace :card="draft" :caption="cardCaption(draft)" />
          </section>
        </div>
        <section v-else class="town-panel">
          <h2>先选一个办法</h2>
          <BackButton :to="activity?.path || { name: 'town-library' }">回到活动</BackButton>
        </section>
      </template>

      <template v-if="view === 'town-tools'">
        <div class="town-card-library">
          <header class="town-cards-heading">
            <div>
              <h1>我的卡片</h1>
              <p>记下想说的话和要做的事，需要时就拿出来。</p>
              <button
                type="button"
                class="town-button town-primary"
                data-pet-avoid
                @click="startPersonalCard()"
              >
                <Icon name="edit" :size="18" /> 自己做一张
              </button>
            </div>
            <img src="/town/borrow-pencils.png" alt="" />
          </header>

          <section class="town-card-workbench" aria-label="选择并制作卡片">
            <div class="town-card-templates">
              <section class="town-card-template-group" aria-labelledby="town-workbench-title">
                <h2 id="town-workbench-title">选一句，做成卡</h2>
                <div class="town-card-examples">
                  <button
                    v-for="example in cardExamples"
                    :key="example.label"
                    type="button"
                    class="town-card-example"
                    :data-theme="example.theme"
                    data-pet-avoid
                    @click="startPersonalCard(example.phrase, example.theme)"
                  >
                    <Icon :name="example.icon" :size="22" />
                    <span
                      ><strong>{{ example.label }}</strong
                      ><small>{{ example.phrase }}</small></span
                    >
                    <Icon name="arrow" :size="17" />
                  </button>
                </div>
              </section>
              <section class="town-card-template-group" aria-labelledby="town-steps-title">
                <h2 id="town-steps-title">做张顺序卡</h2>
                <div class="town-step-templates">
                  <button
                    v-for="routine in routineCardChoices"
                    :key="routine.id"
                    type="button"
                    class="town-card-example town-step-template"
                    data-pet-avoid
                    @click="startRoutineCard(routine)"
                  >
                    <RoutinePicture :label="routine.cards[0]" />
                    <span
                      ><strong>{{ routine.name }}</strong
                      ><small>{{ routine.cards.join(' → ') }}</small></span
                    >
                    <Icon name="arrow" :size="17" />
                  </button>
                </div>
              </section>
            </div>
            <div v-if="personalDraft" class="town-card-maker">
              <form id="town-personal-card-form" aria-label="自己做卡" @submit.prevent="savePersonalCard">
                <label for="town-personal-card-text">{{
                  personalDraft.activityId === 'routine' ? '给顺序卡起个名字' : '卡上写什么？'
                }}</label>
                <textarea
                  id="town-personal-card-text"
                  ref="personalCardText"
                  v-model="personalDraft.phrase"
                  rows="2"
                  maxlength="76"
                  required
                  placeholder="写一句你想说的话"
                  data-pet-avoid
                ></textarea>
                <div class="town-picks" role="group" aria-label="选卡片图案" data-pet-avoid>
                  <button
                    v-for="theme in themeOptions"
                    :key="theme.id"
                    type="button"
                    class="town-pick"
                    :aria-pressed="personalDraft.theme === theme.id"
                    @click="personalDraft.theme = theme.id"
                  >
                    <Icon :name="theme.icon" :size="17" /> {{ theme.label }}
                  </button>
                </div>
              </form>
              <div class="town-card-preview" data-pet-avoid>
                <h3>看看卡片</h3>
                <TownCardFace :card="personalDraft" />
              </div>
              <div class="town-actions" data-pet-avoid>
                <button type="submit" form="town-personal-card-form" class="town-button town-primary">
                  保存这张卡
                </button>
                <button type="button" class="town-button town-quiet" @click="personalDraft = null">
                  先不做了
                </button>
              </div>
            </div>
          </section>

          <section v-if="visibleCards.length" class="town-card-saved" aria-labelledby="town-saved-title">
            <h2 id="town-saved-title">我存的卡</h2>
            <div class="town-tools">
              <article v-for="card in visibleCards" :id="card.id" :key="card.id" class="town-tool">
                <TownCardFace :card="card" :caption="card.activityId ? cardCaption(card) : undefined" />
                <div class="town-actions" data-pet-avoid>
                  <button type="button" class="town-button town-primary" @click="present(card)">
                    出示卡片
                  </button>
                  <button type="button" class="town-button town-quiet" @click="readCard(card)">
                    <Icon name="sound" :size="18" /> 读出来
                  </button>
                  <TownCardPrint :card="card" />
                  <button
                    v-if="!card.shared"
                    type="button"
                    class="town-button town-card-share"
                    @click="share(card)"
                  >
                    分享给家长
                  </button>
                  <span v-else class="town-shared">已分享给家长</span>
                </div>
                <div v-if="card.invited" class="town-result">
                  <h3>家长想和你一起试</h3>
                  <p>
                    {{
                      card.items?.length
                        ? '你可以打开卡片，和家长照着上面做。'
                        : '这次可以把你选的话出示给家长。'
                    }}
                  </p>
                  <div class="town-actions">
                    <button type="button" class="town-button town-primary" @click="respond(card, true)">
                      一起试这张卡
                    </button>
                    <button type="button" class="town-button town-quiet" @click="respond(card, false)">
                      下次再试
                    </button>
                  </div>
                </div>
              </article>
            </div>
          </section>

          <aside class="town-carry-note" aria-labelledby="town-carry-title">
            <h2 id="town-carry-title">卡可以怎么用</h2>
            <div class="town-carry-ways">
              <div class="town-carry-show">
                <Icon name="support" :size="22" />
                <div>
                  <strong>当面给人看</strong>
                  <p>点「出示卡片」，用大字给别人看，也可以读出来。</p>
                </div>
              </div>
              <div class="town-carry-print">
                <Icon name="print" :size="22" />
                <div>
                  <strong>放进书包卡套</strong>
                  <p>请家人用 A4 按实际大小打印，沿角上的线剪下来。</p>
                </div>
              </div>
              <div class="town-carry-save">
                <Icon name="download" :size="22" />
                <div>
                  <strong>存在手机里</strong>
                  <p>打印时另存 PDF，出门没网也能打开。</p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </template>

      <template v-if="view === 'town-workshop'">
        <div class="town-workshop">
          <header class="town-workshop-heading">
            <img src="/town/city.webp" alt="" class="town-workshop-art" />
            <h1>游戏工坊</h1>
            <BackButton :to="{ name: 'town-library', query: { category: 'games' } }">回探索</BackButton>
          </header>
          <div class="town-workshop-groups">
            <section
              v-for="group in workshopGroups"
              :key="group.id"
              class="town-workshop-group"
              :data-kind="group.id"
              :aria-labelledby="'town-workshop-' + group.id"
            >
              <h2 :id="'town-workshop-' + group.id">{{ group.title }}</h2>
              <div class="town-tiles">
                <RouterLink
                  v-for="item in group.items"
                  :key="item.id"
                  :to="item.path"
                  class="town-tile town-linked-tile"
                  data-pet-avoid
                >
                  <div v-if="item.type === 'routine'" class="town-cover">
                    <RoutineCover :scene="item.routineScene" />
                  </div>
                  <img
                    v-else
                    class="town-cover"
                    :class="{ 'town-cover-object': item.id === 'echo' }"
                    :src="item.image"
                    alt=""
                    loading="lazy"
                  />
                  <div class="town-tile-body">
                    <h3>{{ item.title }}</h3>
                    <p>{{ item.summary }}</p>
                  </div>
                  <Icon class="town-workshop-arrow" name="arrow" :size="17" />
                </RouterLink>
              </div>
            </section>
          </div>
        </div>
      </template>

      <p v-if="notice" class="town-notice" role="status">{{ notice }}</p>

      <dialog
        ref="dialog"
        class="town-dialog"
        aria-labelledby="town-card-dialog-title"
        @close="closePresentation"
      >
        <template v-if="displayed">
          <TownCardFace :card="displayed" phrase-id="town-card-dialog-title" large>
            <div v-if="displayed.destination || displayed.contact" class="town-display-details">
              <p v-if="displayed.destination">去 {{ displayed.destination }}</p>
              <p v-if="displayed.contact">找 {{ displayed.contact }}</p>
            </div>
          </TownCardFace>
          <div class="town-actions">
            <button type="button" class="town-button town-primary" @click="readCard(displayed)">
              <Icon name="sound" /> 读出来
            </button>
            <button type="button" class="town-button town-quiet" autofocus @click="dialog?.close()">
              收起卡片
            </button>
          </div>
          <p v-if="readingFeedback" class="town-reading-feedback" role="status">{{ readingFeedback }}</p>
        </template>
      </dialog>
    </div>
  </div>
</template>

<style scoped src="../styles/town-child.css"></style>
