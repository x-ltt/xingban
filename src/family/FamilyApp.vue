<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import Icon from '../ui/Icon.vue';
import type { QuickChoice } from './choicePrompt';
import FamilyDialog from './FamilyDialog.vue';
import CardWorkspace, { type EditingCard } from './CardWorkspace.vue';
import ChildPresent, { type ChildResult } from './ChildPresent.vue';
import FamilyPlans from './FamilyPlans.vue';
import FamilyReview from './FamilyReview.vue';
import FamilyPrivacy from './FamilyPrivacy.vue';
import FamilyPaper from './FamilyPaper.vue';
import MethodsWorkspace from './MethodsWorkspace.vue';
import QuickNoteForm from './QuickNoteForm.vue';
import { cloneData, putCard, putEvent, sameData, type ImportPreview } from './data';
import {
  copyForNewOccasion,
  editCard,
  isCurrentCard,
  newCard,
  projectChild,
  changesFromText,
  type CardDisplay,
} from './cards';
import { localDay } from './dates';
import {
  kindLabels,
  lastVersions,
  type Card,
  type FamilyData,
  type FormalObservation,
  type LifeEvent,
  type Method,
  type Plan,
  type Profile,
  type Report,
  type SceneKind,
} from './model';
import { buildVersion, useOffline } from './offline';
import { confirmedEvent, eventSummary, newEvent, saveFormal, upsertPlan } from './review';
import { persistenceMessage, useVault } from './vault';
import './family.css';
import { useRemoval } from './useRemoval';
import FamilyCompanion from './FamilyCompanion.vue';
import FamilyHome from './FamilyHome.vue';
import FamilyStudio from './play/FamilyStudio.vue';
import WorkReceipt from './play/WorkReceipt.vue';
import { provideClips } from './familyVoice';
import VoiceSettings from './VoiceSettings.vue';
import { keep, forget, archive, type Work } from './play/works';
import FamilyProfile from './FamilyProfile.vue';
import FamilyCourses from './FamilyCourses.vue';
import FamilyResources from './FamilyResources.vue';
import FamilySettings from './FamilySettings.vue';
import { useFamilySettings } from './preferences';
import { workbench, sections, phoneTabs, currentNav } from './navigation';
import type { FullCard } from '../data/courses';
import type { JournalItem } from './model';
import { cardItem } from './cards';
import DepartureCard from './DepartureCard.vue';
import { nameOf } from './world';
const settings = useFamilySettings();

const route = useRoute();
const router = useRouter();
const vault = useVault();
const offline = useOffline();
const section = computed(() =>
  sections.includes(String(route.params.section)) ? String(route.params.section) : 'today',
);
const childSpace = computed(() => ['child', 'island'].includes(section.value));
const gateSections = ['records', 'methods', 'plans', 'review', 'quick', 'profile', 'handoff', 'studio'];
const privateBlocked = computed(
  () => gateSections.includes(section.value) && !['open', 'empty'].includes(vault.status.value),
);
const mobile = ref(window.matchMedia('(max-width: 1000px)').matches);
const nav = computed(() =>
  mobile.value || cardsOnly.value
    ? phoneTabs.map((name) => workbench.find((item) => item.name === name)!)
    : workbench,
);
function resize() {
  mobile.value = window.matchMedia('(max-width: 1000px)').matches;
}
onMounted(() => window.addEventListener('resize', resize));
onBeforeUnmount(() => window.removeEventListener('resize', resize));
const date = ref(localDay());
let dateTimer = 0;
const cardsOnly = ref(false);
const stopped = ref(false);
const chosenMethod = shallowRef<Method>();
const workspace = ref<Card | null>(null);
const resumed = shallowRef<EditingCard>();
let returnAfterUnlock = false;
type TemporaryDraft = { expires: number } & (
  | { plain: EditingCard }
  | { sealed: Awaited<ReturnType<typeof vault.wrapDraft>> }
);
const pausedDraft = shallowRef<TemporaryDraft>();
const changingMode = ref(false);
async function expressWhileEditing(draft: EditingCard) {
  if (vault.busy.value || changingMode.value) return;
  changingMode.value = true;
  const expires = Date.now() + 15 * 60_000;
  try {
    const snapshot: TemporaryDraft = vault.isOpen.value
      ? { expires, sealed: await vault.wrapDraft(draft) }
      : { expires, plain: draft };
    if (section.value !== 'card' || workspace.value?.id !== draft.card.id) return;
    pausedDraft.value = snapshot;
    present();
  } catch (failure) {
    error.value = persistenceMessage(failure);
  } finally {
    changingMode.value = false;
  }
}
async function resumeDraft() {
  const snapshot = pausedDraft.value;
  if (!snapshot || Date.now() >= snapshot.expires) {
    pausedDraft.value = undefined;
    return;
  }
  if ('sealed' in snapshot && !vault.isOpen.value) {
    returnAfterUnlock = true;
    askAuthorization('unlock');
    return;
  }
  try {
    const draft =
      'sealed' in snapshot ? await vault.unwrapDraft<EditingCard>(snapshot.sealed) : snapshot.plain;
    if (pausedDraft.value !== snapshot || section.value !== 'today') return;
    workspace.value = draft.card;
    resumed.value = draft;
    pausedDraft.value = undefined;
    void go('card');
  } catch {
    error.value = '暂时不能打开这份草稿，请核对家庭资料。';
  }
}
const printCard = shallowRef<Card>();
const printReport = shallowRef<Report>();
const printMethod = shallowRef<{ title: string; cue: string; date: string }>();
const familyWords = shallowRef<CardDisplay['choices']>([]);
const display = shallowRef<(CardDisplay & { quickChoice?: true }) | null>(null);
const eventDraft = ref<LifeEvent | null>(null);
const pickedEvent = ref('');
const methodEvent = ref('');
const methodKind = ref<SceneKind>('change');
const methodScene = ref('');
const afterChild = shallowRef<ChildResult>();
const selectedWork = shallowRef<Work>();
function openWork(item: Work) {
  selectedWork.value = cloneData(item);
  void go('island');
}
function saveWork(item: Work) {
  const copy = cloneData(item);
  void write(
    (family) => keep(family, copy),
    () => {
      afterChild.value = undefined;
      message.value = '已加密收藏。可以在「生活预演与作品夹」里查看或回信。';
    },
  );
}
const petShown = ref(false);
const message = ref('');
const error = ref('');
const authorization = ref<'unlock' | 'create' | null>(null);
const pass = ref('');
const repeat = ref('');
const authError = ref('');
const { removeChoice, removeWork, deleteEntry, deleteEvent, deleteMethod, deleteCard } = useRemoval();
let carriedCard: Card | null = null;
// In a blank family there may be no saved cards to invalidate eventLabels.
const noteCard = shallowRef<Card | null>(null);
let planned: { change: (data: FamilyData) => void; done: () => void } | null = null;
let restoredData: FamilyData | undefined;
let childExit = false;

const data = vault.data;
const loadClips = provideClips();
function savePrompt(item: Work) {
  if (!item.prompt) return;
  void write(
    (family) => {
      for (const old of archive(family)) if (old.prompt === item.prompt) forget(family, old.id);
      keep(family, item);
    },
    () => {
      message.value = '已加密保存。下次从解锁的家庭进入，就能用这段声音。';
    },
  );
}
const cards = computed(() =>
  lastVersions(
    data.value?.cards ?? [],
    (card) => card.seriesId,
    (card) => card.version,
  ).sort((a, b) => b.savedAt.localeCompare(a.savedAt)),
);
const recent = computed(() => cards.value.find((card) => card.kind !== 'express' && card.day === date.value));
const vocabulary = computed(() =>
  cards.value.find((card) => card.kind === 'express' && card.day <= date.value),
);
function editWords() {
  const prior = vocabulary.value;
  startCard('express');
  if (prior) {
    workspace.value = editCard(prior);
    workspace.value.day = date.value;
  } else {
    workspace.value!.options = [cardItem()];
  }
}
function repeatRoutine(card: Card) {
  startCard('daily');
  workspace.value = copyForNewOccasion(card);
}
const priorityCard = computed(() => {
  const card = recent.value;
  if (!vault.isOpen.value || stopped.value || cardsOnly.value || card?.kind !== 'change') return;
  return card;
});
function resumeCard(card: Card) {
  workspace.value = editCard(card);
  void go('card');
}
const events = computed(() =>
  [...(data.value?.events ?? [])].sort(
    (a, b) => b.day.localeCompare(a.day) || b.savedAt.localeCompare(a.savedAt),
  ),
);
const currentEvent = computed(() => events.value.find((event) => event.id === pickedEvent.value));
const eventLabels = computed(
  () =>
    (noteCard.value ?? data.value?.cards.find((card) => card.id === eventDraft.value?.cardId))?.steps.map(
      (step) => step.label,
    ) ?? [],
);
const offlineLabel = computed(() =>
  offline.status.value === 'ready'
    ? offline.online.value
      ? '可断网使用'
      : '正在离线使用'
    : offline.status.value === 'development'
      ? '开发环境'
      : offline.status.value === 'checking'
        ? '正在准备离线资源'
        : '离线资源待准备',
);
const handoffFirst = ref(false);
const coursePlan = shallowRef<FullCard>();
const showPet = computed(
  () =>
    !cardsOnly.value &&
    !['paper', 'legacy'].includes(section.value) &&
    !privateBlocked.value &&
    settings.value.petVisible,
);
function openCourseCard(course: FullCard | Plan) {
  startCard('daily');
  const card = workspace.value!;
  if ('code' in course) {
    card.title = course.title;
    card.image = course.media === 'packing' ? 'bag' : 'none';
    card.steps = course.steps.map((s) => cardItem(s.title));
  } else {
    card.title = course.activity;
    card.steps = cloneData(course.steps);
    card.image = 'none';
  }
}
function planFromCourse(course: FullCard) {
  pickedEvent.value = '';
  coursePlan.value = course;
  void go('plans');
}
function recordActivity(course: FullCard) {
  openQuick();
  eventDraft.value!.scene = course.title;
  eventDraft.value!.kind = 'daily';
}
function saveEntry(entry: JournalItem) {
  const copy = cloneData(entry);
  void write(
    (value) => {
      if (!value.journal.some((item) => item.id === copy.id)) value.journal.push(copy);
    },
    () => {
      message.value = '已保存在本机私密资料中。';
    },
  );
}
function href(name: string) {
  return name === 'today' ? '/family' : `/family/${name}`;
}
function go(name: string, replace = false) {
  return replace ? router.replace(href(name)) : router.push(href(name));
}

function silenceNotices() {
  message.value = error.value = '';
}
function clearPrint() {
  printCard.value = printReport.value = printMethod.value = undefined;
}

function editTrip() {
  const items = afterChild.value?.bag;
  if (!items?.length) return;
  startCard('daily');
  if (workspace.value) {
    workspace.value.title = '出门前收书包';
    workspace.value.steps = [...items.map((id) => cardItem('放入' + nameOf(id))), cardItem('拉上书包拉链')];
  }
}

function startCard(kind: SceneKind, method?: Method) {
  silenceNotices();
  stopped.value = false;
  afterChild.value = undefined;
  carriedCard = null;
  chosenMethod.value = method;
  workspace.value = newCard(kind, new Date(), method);
  void go('card');
}

function startMethods(scene = '', kind: SceneKind = 'change', eventId = '') {
  methodScene.value = scene;
  methodKind.value = kind;
  methodEvent.value = eventId;
  return go('methods');
}

function present(card?: Card, scene?: CardDisplay['scene'], prompt?: QuickChoice) {
  if (card) card = correctedVersion(card);
  if (vault.busy.value) return;
  if (card && !isCurrentCard(card)) {
    error.value = '这张卡不适用今天。可以看历史或重新确认。';
    return;
  }
  silenceNotices();
  loadClips(data.value);
  familyWords.value = card || prompt || !vocabulary.value ? [] : projectChild(vocabulary.value).choices;
  vault.lock(true);
  carriedCard = card ? cloneData(card) : null;
  // Temporary questions are only shown on this device. They never become a
  // saved card or a prefilled adult observation.
  display.value = prompt
    ? {
        quickChoice: true,
        title: prompt.question,
        day: localDay(),
        lines: [],
        choices: prompt.answers.map((text) => ({ text, image: 'none' })),
        steps: [],
        image: 'none',
        showPictures: true,
        speech: [prompt.question, prompt.answers.join('，还是') + '？', '也可以都不选。'].join(' '),
      }
    : card
      ? { ...projectChild(card), scene }
      : null;
  afterChild.value = undefined;
  void go('child');
}

function endChild(result: ChildResult) {
  familyWords.value = [];
  childExit = true;
  vault.lock(true);
  display.value = null;
  afterChild.value = result.shared ? result : { ...result, words: '', expression: null };
  stopped.value = result.stopped;
  void go('today', true);
}

function openQuick(card?: Card, result?: ChildResult, old?: LifeEvent) {
  if (card) card = correctedVersion(card);
  silenceNotices();
  noteCard.value = card ? cloneData(card) : null;
  eventDraft.value = old ? cloneData(old) : newEvent(card?.kind);
  if (card && !old) {
    eventDraft.value.cardId = card.id;
    eventDraft.value.scene = card.title;
    if (card.kind === 'daily') eventDraft.value.noteSource = 'island';
  }
  if (result?.shared && result.words) {
    eventDraft.value.noteSource = 'island';
    eventDraft.value.facts.push({
      subject: '孩子',
      field: 'expression',
      value: result.words,
      source: '儿童屏幕表达',
      evidence: result.words,
    });
  }
  void go('quick');
}

function noteFromPet(text: string) {
  petShown.value = false;
  if (section.value === 'quick' && eventDraft.value) {
    if (text.trim()) {
      const combined = [eventDraft.value.note, text].filter(Boolean).join('，');
      if (combined.length > 2000) {
        error.value = '原文较长，保留了原来的草稿。';
        return;
      }
      eventDraft.value.note = combined;
    }
    return;
  }
  openQuick();
  eventDraft.value!.note = text;
}

function changeFromPet(text: string) {
  petShown.value = false;
  startCard('change');
  const trimmed = text.trim();
  if (trimmed && workspace.value) {
    changesFromText(workspace.value, trimmed, 'rewrite');
    resumed.value = { card: workspace.value, sentence: trimmed, operation: 'rewrite' };
  }
}

function handoffFromPet() {
  petShown.value = false;
  if (recent.value) openPaper(recent.value, undefined, undefined, true);
  else void go('handoff');
}

function openPaper(card?: Card, report?: Report, method?: Method, handoff = false) {
  handoffFirst.value = handoff;
  if (card) card = correctedVersion(card);
  clearPrint();
  printCard.value = card ? cloneData(card) : undefined;
  printReport.value = report ? cloneData(report) : undefined;
  printMethod.value = method ? { title: method.title, cue: method.cue, date: localDay() } : undefined;
  void go('paper');
}

function askAuthorization(kind: 'unlock' | 'create') {
  pass.value = repeat.value = authError.value = '';
  authorization.value = kind;
}

function closeAuthorization() {
  returnAfterUnlock = false;
  authorization.value = null;
  pass.value = repeat.value = authError.value = '';
  planned = null;
  restoredData = undefined;
}

async function openAuthorization() {
  authError.value = '';
  const operation = planned;
  try {
    if (authorization.value === 'create') {
      if (pass.value !== repeat.value) throw new Error('两次成人口令不一致。');
      await vault.create(pass.value, operation?.change, restoredData);
    } else {
      await vault.unlock(pass.value);
      if (operation) await vault.save(operation.change);
    }
    operation?.done();
    const resume = returnAfterUnlock;
    closeAuthorization();
    if (resume) await resumeDraft();
  } catch (failure) {
    authError.value = persistenceMessage(failure);
  }
}

async function write(change: (value: FamilyData) => void, done: () => void) {
  silenceNotices();
  if (vault.busy.value) return;
  if (vault.status.value === 'empty' || vault.status.value === 'locked') {
    planned = { change, done };
    askAuthorization(vault.status.value === 'empty' ? 'create' : 'unlock');
    return;
  }
  try {
    await vault.save(change);
    done();
  } catch (failure) {
    error.value = persistenceMessage(failure);
  }
}

function correctedVersion(card: Card) {
  const snapshot = data.value?.cards.find((entry) => entry.id === card.id);
  if (!snapshot) return card;
  const normalized = { ...card, savedAt: snapshot.savedAt };
  return sameData(snapshot, normalized) ? snapshot : editCard(card);
}

function saveCard(draft: Card) {
  const card = correctedVersion(draft);
  if (data.value?.cards.some((entry) => entry.id === card.id)) {
    message.value = '这张卡已保存。';
    return;
  }
  void write(
    (value) => putCard(value, card),
    () => {
      workspace.value = cloneData(card);
      message.value = '已保存卡片版本。';
    },
  );
}

function openHistorical(id: string) {
  const card = data.value?.cards.find((entry) => entry.id === id);
  if (card) openPaper(card);
}

function saveEvent() {
  try {
    const event = confirmedEvent(eventDraft.value!);
    const linked = noteCard.value;
    void write(
      (value) => {
        if (linked && !value.cards.some((card) => card.id === linked.id)) putCard(value, linked);
        putEvent(value, event);
      },
      () => {
        eventDraft.value = null;
        noteCard.value = null;
        pickedEvent.value = event.id;
        message.value = '已保存生活记录。';
        void go('records', true);
      },
    );
  } catch (failure) {
    error.value = persistenceMessage(failure);
  }
}

function saveMethod(method: Method) {
  const copy = cloneData(method);
  void write(
    (value) => {
      const index = value.methods.findIndex((item) => item.id === copy.id);
      const owned = { ...copy, familyId: value.familyId, childId: value.childId };
      if (index === -1) value.methods.push(owned);
      else value.methods[index] = owned;
    },
    () => {
      message.value = '已保存家庭做法。';
    },
  );
}

function savePlan(plan: Plan) {
  const copy = cloneData(plan);
  void write(
    (value) => upsertPlan(value, { ...copy, childId: value.childId }),
    () => {
      message.value = '已保存支持计划版本。';
    },
  );
}

function saveObservation(observation: FormalObservation) {
  const copy = cloneData(observation);
  void write(
    (value) => saveFormal(value, copy),
    () => {
      message.value = '已保存正式观察。';
      void go('records');
    },
  );
}

function saveReport(report: Report) {
  void write(
    (value) => {
      if (!value.reports.some((entry) => entry.id === report.id)) value.reports.push(cloneData(report));
    },
    () => {
      message.value = `已保存 ${report.type} · v${report.version}。`;
    },
  );
}

function saveProfile(profile: Profile) {
  void write(
    (value) => {
      value.profile = cloneData(profile);
    },
    () => {
      message.value = '已保存家庭资料。';
    },
  );
}

function restore(preview: ImportPreview) {
  if (preview.conflicts) return;
  if (vault.status.value === 'empty' || vault.damaged.value) {
    restoredData = preview.data;
    planned = {
      change: () => {},
      done: () => {
        message.value = '已从加密备份恢复。';
      },
    };
    askAuthorization('create');
  } else {
    void write(
      (value) => Object.assign(value, cloneData(preview.data)),
      () => {
        message.value = '已核对并恢复备份。';
      },
    );
  }
}

function confirmDelete() {
  const choice = removeChoice.value;
  if (choice)
    void write(choice.change, () => {
      removeChoice.value = undefined;
      message.value = '已删除指定的本机资料。';
    });
}

function selectEvent(id: string) {
  pickedEvent.value = id;
  return go('records');
}

watch(
  vault.generation,
  () => {
    workspace.value = null;
    resumed.value = undefined;
    chosenMethod.value = undefined;
    petShown.value = false;
    closeAuthorization();
    eventDraft.value = null;
    noteCard.value = null;
    pickedEvent.value = methodEvent.value = methodScene.value = '';
    removeChoice.value = undefined;
    clearPrint();
    if (section.value !== 'child') {
      carriedCard = null;
      afterChild.value = undefined;
    }
  },
  { flush: 'sync' },
);

watch(
  section,
  (value, previous) => {
    if (value !== 'island') selectedWork.value = undefined;
    if (value === 'island') loadClips(data.value);
    if (!childSpace.value) loadClips();
    petShown.value = false;
    if (previous && (value === 'island' || (value === 'child' && !display.value && vault.isOpen.value))) {
      vault.lock(true);
      if (vault.status.value === 'loading') void vault.refresh();
    }
    if (previous === 'today' && value !== 'today') {
      afterChild.value = undefined;
      carriedCard = null;
    }
    if (value !== 'records') silenceNotices();
    if (value !== 'plans') coursePlan.value = undefined;
    if (value !== 'card') {
      chosenMethod.value = undefined;
      resumed.value = undefined;
    }
    if (value !== 'today' && value !== 'child') pausedDraft.value = undefined;
    if (childSpace.value) {
      silenceNotices();
      closeAuthorization();
      removeChoice.value = undefined;
      if (value === 'island') {
        display.value = null;
        carriedCard = null;
        afterChild.value = undefined;
      }
    }
    if (value === 'quick' && !eventDraft.value) eventDraft.value = newEvent();
    if (previous === 'plans' && value !== 'records') pickedEvent.value = '';
    if (previous === 'child' && value !== 'child' && !childExit) {
      display.value = null;
      carriedCard = null;
    }
    if (value !== 'child') {
      childExit = false;
      familyWords.value = [];
    }
    if (value !== 'paper') clearPrint();
    document.title = childSpace.value ? '童屿小岛 · 童屿同行' : '童屿同行 · 家庭沟通与生活支持';
    void nextTick(() =>
      document.querySelector<HTMLElement>('#tongyu-main h1')?.focus({ preventScroll: true }),
    );
  },
  { immediate: true },
);

onMounted(() => {
  dateTimer = window.setInterval(checkSession, 1000);
  window.addEventListener('pointerdown', recordUse, true);
  window.addEventListener('keydown', recordUse, true);
  window.addEventListener('pageshow', checkSession);
  if (childSpace.value) {
    vault.lock(true);
    void vault.refresh();
  }
});
// 只清理本轮出示内容，保留孩子已按下的暂停。跨日不能继续出示旧卡。
let lastUse = Date.now();
function recordUse() {
  checkSession();
  lastUse = Date.now();
}
function checkSession() {
  if (pausedDraft.value && Date.now() >= pausedDraft.value.expires) pausedDraft.value = undefined;
  date.value = localDay();
  if (Date.now() - lastUse < 15 * 60_000 && (!display.value || display.value.day === date.value)) return;
  if (display.value || afterChild.value || childSpace.value || section.value === 'studio') {
    display.value = null;
    afterChild.value = undefined;
    carriedCard = null;
    lastUse = Date.now();
    familyWords.value = [];
    loadClips();
    sessionReset.value++;
    selectedWork.value = undefined;
  }
}
const sessionReset = ref(0);
onBeforeUnmount(() => {
  clearInterval(dateTimer);
  window.removeEventListener('pointerdown', recordUse, true);
  window.removeEventListener('keydown', recordUse, true);
  window.removeEventListener('pageshow', checkSession);
});
</script>

<template>
  <div class="ty-app" :class="{ 'ty-family-layout': !childSpace, 'ty-printing': section === 'paper' }">
    <ChildPresent
      v-if="childSpace"
      :work="selectedWork"
      :family-words="familyWords"
      :reset="sessionReset"
      :key="section"
      :island="section === 'island'"
      :pet="showPet"
      :display="display"
      :minimal="cardsOnly"
      @close="endChild"
      @share="endChild"
    />
    <template v-else>
      <a
        class="ty-skip no-print"
        href="#tongyu-main"
        @click.prevent="
          ($event.currentTarget as HTMLElement)
            .closest('.ty-app')
            ?.querySelector<HTMLElement>('main')
            ?.focus()
        "
        >跳到主要内容</a
      >
      <header class="ty-top no-print">
        <RouterLink to="/family" class="ty-brand"
          ><img src="/media/diandian-star.webp" alt="" width="44" height="44" /><strong
            >童屿同行</strong
          ></RouterLink
        >
        <nav class="ty-nav" aria-label="家庭主导航">
          <template v-for="item in nav" :key="item.name">
            <strong
              v-if="!mobile && !cardsOnly && ['today', 'island'].includes(item.name)"
              class="ty-nav-title"
              >{{ item.name === 'today' ? '家庭日常' : '小岛与设置' }}</strong
            >
            <RouterLink
              :to="href(item.name)"
              :aria-label="item.short || item.label"
              :title="item.label"
              :aria-current="currentNav(section, mobile || cardsOnly) === item.name ? 'page' : undefined"
              @click="item.name === 'plans' && (pickedEvent = '')"
            >
              <Icon :name="item.icon" :size="17" /> {{ mobile || cardsOnly ? item.short : item.label }}
            </RouterLink>
          </template>
        </nav>
      </header>
      <div class="ty-utility no-print">
        <RouterLink
          to="/family/more"
          class="ty-status"
          aria-label="查看离线和版本状态"
          :data-ready="offline.status.value === 'ready'"
        >
          <span aria-hidden="true"></span>{{ offlineLabel }}
        </RouterLink>
        <template v-if="!mobile && !cardsOnly">
          <RouterLink v-if="data?.profile.alias" class="ty-account" to="/family/profile">{{
            data.profile.alias
          }}</RouterLink>
          <button
            v-if="vault.status.value === 'locked' && !privateBlocked && section !== 'privacy'"
            class="ghost"
            @click="askAuthorization('unlock')"
          >
            解锁资料
          </button>
          <button v-if="vault.isOpen.value" class="ghost" @click="vault.lock(true)">锁定资料</button>
        </template>
        <button
          v-if="showPet"
          type="button"
          class="ty-pet"
          aria-label="叫点点帮忙"
          aria-haspopup="dialog"
          @click="petShown = true"
        >
          <img src="/media/diandian-star.webp" alt="" width="27" height="27" /><span>点点</span>
        </button>
      </div>
      <main id="tongyu-main" class="ty-main" tabindex="-1">
        <p v-if="message" role="status" class="ty-success no-print">{{ message }}</p>
        <p v-if="error" role="alert" class="ty-error no-print">{{ error }}</p>
        <section v-if="privateBlocked" class="ty-sheet ty-gate">
          <h1>家庭资料</h1>
          <p v-if="vault.status.value === 'loading'">正在读取本机资料。</p>
          <template v-else-if="vault.status.value === 'unavailable'"
            ><p>{{ vault.problem.value }}</p>
            <button type="button" @click="vault.refresh">重试读取</button>
            <RouterLink to="/family/privacy">备份与恢复</RouterLink></template
          >
          <template v-else
            ><p>请由成人解锁后继续查看私密内容。</p>
            <div class="ty-actions">
              <button type="button" class="primary" @click="askAuthorization('unlock')">成人解锁</button
              ><button type="button" @click="present()">我想说</button>
            </div>
          </template>
        </section>
        <FamilyHome
          v-else-if="section === 'today'"
          :date="date"
          :data="data"
          :empty="vault.status.value === 'empty'"
          :latest="events[0]"
          :priority="priorityCard"
          @present="present"
          @edit="resumeCard"
          :busy="vault.busy.value"
          :interrupted="!!(pausedDraft || afterChild || stopped)"
          @choose="present(undefined, undefined, $event)"
          :pet="showPet"
          v-model:minimal="cardsOnly"
          @change="startCard('change')"
          @daily="startCard('daily')"
          @express="present()"
          @words="editWords"
          @routine="repeatRoutine"
          @quick="openQuick()"
          @assist="petShown = true"
          @record="selectEvent"
          @plans="pickedEvent = ''"
        >
          <section v-if="pausedDraft" class="ty-sheet">
            <strong>还有一张卡没写完</strong>
            <p class="ty-muted">原文和已填内容暂存 15 分钟。临时照片需重新选择。</p>
            <div class="ty-actions">
              <button @click="resumeDraft">
                {{ 'sealed' in pausedDraft && !vault.isOpen.value ? '解锁后继续编辑' : '继续编辑草稿' }}
              </button>
              <button class="ghost" @click="pausedDraft = undefined">放弃草稿</button>
            </div>
          </section>
          <WorkReceipt
            v-if="afterChild?.work"
            :item="afterChild.work"
            @confirm="saveWork"
            @dismiss="afterChild = undefined"
          />
          <DepartureCard
            v-else-if="afterChild?.bag"
            :items="afterChild.bag"
            @dismiss="afterChild = undefined"
            @edit="editTrip"
          />
          <section v-else-if="afterChild && !cardsOnly" class="ty-sheet ty-return">
            <h2>{{ afterChild.shared ? '给家人看的选择' : '这次先到这里' }}</h2>
            <p v-if="afterChild.shared" class="ty-return-words">{{ afterChild.words }}</p>
            <p v-if="stopped" class="ty-muted">先收起这次提议，等孩子自己决定是否继续。</p>
            <p v-else-if="afterChild.shared" class="ty-muted">可以先复述孩子的选择，给孩子时间确认或纠正。</p>
            <div class="ty-actions">
              <button type="button" @click="openQuick(carriedCard ?? undefined, afterChild)">
                记一次成人回应
              </button>
              <button type="button" @click="startMethods('', carriedCard?.kind)">
                留一个下次还想用的办法
              </button>
              <button
                type="button"
                class="ghost"
                @click="
                  afterChild = undefined;
                  carriedCard = null;
                "
              >
                不用记录
              </button>
            </div>
          </section>
          <section
            v-if="recent && vault.isOpen.value && !priorityCard && !stopped"
            class="ty-sheet ty-recent"
          >
            <div class="ty-heading-row">
              <div>
                <h2>今天还可以用</h2>
                <p>{{ recent.title }}</p>
              </div>
              <button type="button" @click="present(recent)">再次出示</button>
            </div>
            <button
              type="button"
              class="ghost"
              @click="
                workspace = editCard(recent);
                go('card');
              "
            >
              修改这次安排
            </button>
          </section>
        </FamilyHome>
        <FamilyStudio
          v-else-if="section === 'studio'"
          :key="sessionReset"
          :data="data"
          :day="date"
          @open="openWork"
          @save="saveWork"
          @remove="removeWork"
        />
        <FamilyCourses
          v-else-if="section === 'courses'"
          :favorite="data?.favoriteCourse"
          @card="openCourseCard"
          @plan="planFromCourse"
          @note="recordActivity"
          @pin="
            (code) =>
              write(
                (value) => {
                  value.favoriteCourse = code;
                },
                () => {
                  message = '已更新首页活动。';
                },
              )
          "
        />
        <FamilyProfile
          v-else-if="section === 'profile'"
          :data="data"
          :busy="vault.busy.value"
          @save="saveEntry"
          @remove="deleteEntry"
          @profile="saveProfile"
        />
        <FamilyResources
          v-else-if="section === 'support' || section === 'knowledge'"
          :key="section + vault.generation.value"
          :parent="section === 'support'"
          :data="data"
          :locked="vault.status.value === 'locked'"
          :busy="vault.busy.value"
          @authorize="askAuthorization('unlock')"
          @save="saveEntry"
          @remove="deleteEntry"
          @change="startCard('change')"
        />
        <section v-else-if="section === 'handoff'" class="ty-flow">
          <header class="ty-pagehead">
            <h1>家校社协作</h1>
            <p>给家人、老师或其他照护者准备一张交接卡。内容由你勾选并交给对方。</p>
          </header>
          <section class="ty-sheet">
            <h2>这一次，需要对方知道什么？</h2>
            <p>先做卡，再点「纸卡与交接」，选择给家人或老师的交接。所有项目默认不选。</p>
            <div class="ty-actions">
              <button class="primary" @click="startCard('change')">说明安排变化</button
              ><button @click="startCard('daily')">准备日常清单</button>
            </div>
          </section>
          <section v-if="cards.length" class="ty-sheet">
            <h2>从已保存的卡片准备</h2>
            <ul class="ty-list">
              <li v-for="card in cards" :key="card.id">
                <button @click="openPaper(card, undefined, undefined, true)">
                  {{ card.day }} · {{ card.title }} · v{{ card.version }}
                </button>
              </li>
            </ul>
          </section>
        </section>
        <CardWorkspace
          v-else-if="section === 'card' && workspace"
          :key="workspace.id"
          :resume="resumed"
          @express="expressWhileEditing"
          :card="workspace"
          :stopped="stopped"
          :initial-method="chosenMethod"
          :data="data"
          :today="date"
          :busy="vault.busy.value || changingMode"
          :minimal="cardsOnly"
          @present="present"
          @save="saveCard"
          @print="
            (card) => {
              if (data?.cards.some((item) => item.id === card.id) && !vault.isOpen.value) return;
              openPaper(card);
            }
          "
          @note="(card) => openQuick(card)"
        />
        <section v-else-if="section === 'card'" class="ty-sheet">
          <h1>情境沟通与变化支持</h1>
          <p>做一张变化卡，或让孩子直接表达。需要再次使用的卡片，可以保存到生活记录。</p>
          <div class="ty-actions">
            <button type="button" class="primary" @click="startCard('change')">安排变了</button
            ><button @click="present()">我想说</button
            ><button type="button" @click="startCard('daily')">做件日常小事</button>
          </div>
        </section>
        <QuickNoteForm
          v-else-if="section === 'quick' && eventDraft"
          :key="eventDraft.id"
          :event="eventDraft"
          :labels="eventLabels"
          :busy="vault.busy.value"
          @save="saveEvent"
          @cancel="
            eventDraft = null;
            noteCard = null;
            go('records', true);
          "
        />
        <MethodsWorkspace
          v-else-if="section === 'methods'"
          :data="data"
          :busy="vault.busy.value"
          :minimal="cardsOnly"
          :event-id="methodEvent || undefined"
          :scene="methodScene"
          :kind="methodKind"
          :stopped="stopped"
          @save="saveMethod"
          @remove="deleteMethod"
          @use="(method, kind) => startCard(kind, method)"
          @basis="selectEvent"
          @print="(method) => openPaper(undefined, undefined, method)"
        />
        <FamilyPlans
          v-else-if="section === 'plans'"
          :course="coursePlan"
          @activity="openCourseCard"
          :data="data"
          :event="currentEvent ?? null"
          :busy="vault.busy.value"
          @plan="savePlan"
          @formal="saveObservation"
          @back="go('records')"
        />
        <FamilyReview
          v-else-if="section === 'review'"
          :data="data"
          :busy="vault.busy.value"
          @save="saveReport"
          @print="(report) => openPaper(undefined, report)"
          @card="openHistorical"
        />
        <div v-else-if="section === 'records'" class="ty-flow">
          <header class="ty-pagehead">
            <h1>生活记录</h1>
            <p class="ty-muted">记得多少就记多少。可以先保留事实，以后再关联支持计划。</p>
          </header>
          <section class="ty-sheet">
            <div class="ty-heading-row">
              <h2>记下发生的事</h2>
              <button type="button" class="primary" @click="openQuick()">记一句</button>
            </div>
            <p v-if="!events.length" class="ty-muted">还没有生活记录。打开卡片和点按表达不会自动留下记录。</p>
            <ul v-else class="ty-list">
              <li v-for="event in events" :key="event.id" class="ty-divider">
                <button
                  type="button"
                  class="ghost ty-text-button"
                  @click="pickedEvent = pickedEvent === event.id ? '' : event.id"
                >
                  {{ event.day }} · {{ event.scene || kindLabels[event.kind] }}
                </button>
                <div v-if="pickedEvent === event.id" class="ty-inset">
                  <p v-if="event.note" class="ty-evidence">{{ event.note }}</p>
                  <ul>
                    <li v-for="line in eventSummary(event)" :key="line">{{ line }}</li>
                  </ul>
                  <div class="ty-actions">
                    <button type="button" @click="openQuick(undefined, undefined, event)">
                      核对或编辑记录
                    </button>
                    <button type="button" @click="go('plans')">补成正式观察</button>
                    <button
                      type="button"
                      @click="
                        stopped = false;
                        startMethods(event.scene, event.kind, event.id);
                      "
                    >
                      保留相关做法
                    </button>
                    <button v-if="event.cardId" type="button" @click="openHistorical(event.cardId)">
                      当时用的卡
                    </button>
                    <button type="button" class="danger" @click="deleteEvent(event)">删除生活记录</button>
                  </div>
                </div>
              </li>
            </ul>
            <RouterLink to="/family/review" class="ty-link">打开生活回顾 <Icon name="arrow" /></RouterLink>
          </section>
          <section class="ty-sheet">
            <h2>卡片版本</h2>
            <p v-if="!cards.length" class="ty-muted">还没有保存的卡片。</p>
            <ul v-else class="ty-list">
              <li v-for="card in cards" :key="card.id" class="ty-divider">
                <strong>{{ card.title }} · v{{ card.version }}</strong>
                <p class="ty-muted">{{ card.day }} {{ card.day !== date ? '· 仅历史或预约日期' : '' }}</p>
                <div class="ty-actions">
                  <button
                    v-if="card.day === date"
                    type="button"
                    @click="
                      workspace = editCard(card);
                      go('card');
                    "
                  >
                    修改这次安排
                  </button>
                  <button
                    type="button"
                    @click="
                      workspace = copyForNewOccasion(card);
                      go('card');
                    "
                  >
                    新的一次
                  </button>
                  <button type="button" @click="openPaper(card)">纸卡与交接</button>
                  <button type="button" class="danger" @click="deleteCard(card)">删除卡片</button>
                </div>
                <details
                  class="ty-disclosure"
                  v-if="(data?.cards.filter((value) => value.seriesId === card.seriesId).length ?? 0) > 1"
                >
                  <summary>历史卡片</summary>
                  <button
                    v-for="version in data?.cards.filter((value) => value.seriesId === card.seriesId)"
                    :key="version.id"
                    type="button"
                    @click="openHistorical(version.id)"
                  >
                    v{{ version.version }} · {{ version.day }}
                  </button>
                </details>
              </li>
            </ul>
          </section>
        </div>
        <FamilyPaper
          v-else-if="section === 'paper' && (printCard || printReport || printMethod)"
          :handoff-first="handoffFirst"
          :card="printCard"
          :report="printReport"
          :method="printMethod"
        />
        <section v-else-if="section === 'paper'" class="ty-sheet">
          <h1>纸卡与交接</h1>
          <p>从卡片或回顾打开打印预览。</p>
          <RouterLink to="/family/records">回生活记录</RouterLink>
        </section>
        <FamilyPrivacy
          v-else-if="section === 'privacy'"
          :vault="vault"
          @profile="saveProfile"
          @restored="restore"
          @cleared="
            pausedDraft = undefined;
            message = '本机家庭资料已清空。';
          "
          @authorize="askAuthorization('unlock')"
        />
        <section v-else-if="section === 'legacy'" class="ty-sheet">
          <h1>旧版功能入口</h1>
          <p>这个链接属于旧版演示。可以查看独立的合成演示，家庭资料留在家庭模式。</p>
          <div class="ty-actions">
            <RouterLink to="/demo" class="btn primary">查看这项演示</RouterLink
            ><RouterLink to="/family" class="btn">回我的家庭</RouterLink>
          </div>
        </section>
        <div v-else class="ty-flow">
          <header class="ty-pagehead">
            <h1>更多</h1>
            <p>这台设备的支持计划、资料和离线准备。</p>
          </header>
          <section class="ty-sheet ty-link-list">
            <RouterLink
              v-for="item in workbench.filter((i) => !i.short && !['privacy', 'plans'].includes(i.name))"
              :key="item.name"
              :to="href(item.name)"
              ><Icon :name="item.icon" /> {{ item.label }} <Icon name="arrow"
            /></RouterLink>
            <RouterLink to="/family/plans" @click="pickedEvent = ''"
              ><Icon name="plan" /> 家庭支持计划 <Icon name="arrow"
            /></RouterLink>
            <RouterLink to="/family/review"><Icon name="chart" /> 生活回顾 <Icon name="arrow" /></RouterLink>
            <RouterLink to="/family/privacy"
              ><Icon name="gear" /> 家庭资料与备份 <Icon name="arrow"
            /></RouterLink>
            <RouterLink to="/demo"><Icon name="star" /> 合成演示与原有功能 <Icon name="arrow" /></RouterLink>
          </section>
          <FamilySettings v-model="settings" />
          <VoiceSettings
            :key="vault.generation.value"
            :data="data"
            :locked="vault.status.value === 'locked'"
            :busy="vault.busy.value"
            @unlock="askAuthorization('unlock')"
            @save="savePrompt"
            @remove="removeWork"
          />
          <section class="ty-sheet">
            <h2>离线与版本</h2>
            <p role="status">{{ offlineLabel }}</p>
            <p class="ty-muted">
              构建 {{ buildVersion }}。正式构建准备完成后，可离线使用卡片、表达、记录、家庭办法和打印预览。
            </p>
            <p class="ty-muted">
              家庭模式使用本机文字和支持离线的中文朗读。在线听写和模型只在合成演示中可选，浏览器听写可能使用在线服务。
            </p>
            <div class="ty-actions">
              <button type="button" @click="offline.checkForUpdate">核对离线资源</button>
              <button
                v-if="offline.updateWaiting.value"
                type="button"
                class="primary"
                :disabled="vault.busy.value"
                @click="offline.installUpdate"
              >
                保存后切换到新版
              </button>
            </div>
          </section>
        </div>
      </main>
    </template>
    <FamilyCompanion
      v-if="petShown"
      :section="section"
      :stopped="stopped"
      :methods="data?.methods"
      :has-today-card="!!recent"
      @close="petShown = false"
      @note="noteFromPet"
      @change="changeFromPet"
      @handoff="handoffFromPet"
      @find="
        (text) => {
          petShown = false;
          startMethods(text);
        }
      "
      @review="
        petShown = false;
        go('review');
      "
    />
    <FamilyDialog
      v-if="removeChoice"
      :title="removeChoice.title"
      :busy="vault.busy.value"
      @close="removeChoice = undefined"
    >
      <p>{{ removeChoice.detail }}</p>
      <p v-if="error" class="ty-error" role="alert">{{ error }}</p>
      <button type="button" class="danger" :disabled="vault.busy.value" @click="confirmDelete">
        确认删除
      </button>
    </FamilyDialog>
    <FamilyDialog
      v-if="authorization"
      :title="authorization === 'create' ? '设置成人口令' : '成人解锁'"
      :busy="vault.busy.value"
      @close="closeAuthorization"
    >
      <p v-if="authorization === 'create'">
        保存时才创建加密家庭资料。口令至少 8
        个字符，忘记口令无法找回。浏览器清除本机数据后，要用加密备份恢复。
      </p>
      <form @submit.prevent="openAuthorization">
        <label
          >{{ authorization === 'create' ? '新的成人口令' : '成人口令' }}
          <input
            v-model="pass"
            type="password"
            :autocomplete="authorization === 'create' ? 'new-password' : 'current-password'"
            minlength="8"
            maxlength="256"
            required
            autofocus
          />
        </label>
        <label v-if="authorization === 'create'"
          >重复成人口令<input
            v-model="repeat"
            type="password"
            autocomplete="new-password"
            minlength="8"
            maxlength="256"
            required
        /></label>
        <p v-if="authError" class="ty-error" role="alert">{{ authError }}</p>
        <button type="submit" class="primary" :disabled="vault.busy.value">
          {{ authorization === 'create' ? '设定口令并继续' : '解锁' }}
        </button>
      </form>
    </FamilyDialog>
  </div>
</template>
