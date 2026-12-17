<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
/**
 * 生活观察编辑器。
 *
 * R04：机会、结果、帮助方式三件事分开记录；帮助方式不能代替完成结果。
 *
 * 关联返修（复核 05）：
 * 1) 所有响应式字段必须先声明，再统一 hydrate；不得在 ref 声明前就 immediate watch。
 *    重开已保存记录时 activityCode/sessionId/planVersion 以记录自身为最高优先来源。
 * 2) 无 query 的快速记录是正常情况：在表单头部选择目标与活动，不报"没有指定活动"。
 *    只有"给了但无效"的 query 才是错误。
 * 5) 保存失败：save() 返回是否成功；只有成功才允许离开；重试重新提交当前草稿；
 *    导出草稿导出的是当前表单内容，不是 store 的旧快照。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter, onBeforeRouteLeave } from 'vue-router';
import { useDemo } from '../stores/demo';
import { petObservationDraft } from '../lib/petObservationDraft';
import { cardByCode, CHILD_COURSE_CARDS } from '../data/courses';
import {
  SUPPORT_LABEL,
  OUTCOME_LABEL,
  EXPERIENCE_LABEL,
  isCompleted,
  isIndependentComplete,
  type ChildExperience,
  type ExperienceSource,
  type Observation,
  type ObservationStepRecord,
  type OpportunityState,
  type StepOutcome,
  type SupportLevel,
} from '../data/demo';
import { conditionsKeyOf, unknownFieldsOf } from '../lib/charts';
import { localDay } from '../family/dates';
import Panel from '../ui/Panel.vue';

const route = useRoute();
const router = useRouter();
const store = useDemo();

// ---------------------------------------------------------------------------
// 1. 先声明全部响应式字段（任何 immediate watcher 之前）
// ---------------------------------------------------------------------------

const editingId = computed(() => (route.params.id as string) || '');
const existing = computed(() => (editingId.value ? store.observationById(editingId.value) : null));

const goals = computed(() => store.plan.goals.filter((g) => g.state !== 'ended'));

/** query 原样值（仅作来源候选，不直接当最终值） */
const queryActivity = computed(() => (route.query.activity as string) || '');
const querySession = computed(() => (route.query.session as string) || '');
const queryGoalId = computed(() => (route.query.goalId as string) || '');
const queryVersion = computed(() => {
  const v = route.query.planVersion;
  return v === undefined || v === '' ? null : Number(v);
});

/** 表单字段：全部先声明，默认值在 hydrate / reset 里赋值 */
const selectedGoalId = ref('');
const selectedActivity = ref('');
const selectedVersion = ref<number | null>(null);
const selectedSession = ref('');

const observedAt = ref(localDay());
const observer = ref('家长（演示）');
const scene = ref('');
const materials = ref('');
const visualSupport = ref('');
const adultResponse = ref('');
const rushed = ref<boolean | null>(null);
const childExpression = ref('');
const experience = ref<ChildExperience>('unknown');
const experienceSource = ref<ExperienceSource>('observation');
const familyBurden = ref<'none' | 'light' | 'heavy' | 'unknown'>('unknown');
const burdenNote = ref('');
const note = ref('');
const moreDetails = ref<HTMLDetailsElement | null>(null);

const steps = ref<ObservationStepRecord[]>([]);

const dirty = ref(false);
const savedNotice = ref('');
const saveError = ref('');
const leaveConfirm = ref(false);
const saveErrorMessage = ref<HTMLElement | null>(null);
const leaveMessage = ref<HTMLElement | null>(null);
const allowLeave = ref(false);
const prefilled = ref(false);
/** 正在 hydrate 时不要标记 dirty */
const hydrating = ref(false);

/** 被拦下的导航目标路径（含 query/hash），见下方 onBeforeRouteLeave */

// ---------------------------------------------------------------------------
// 2. 来源解析：已有记录 > query > 用户选择
// ---------------------------------------------------------------------------

/** 记录自带的活动代码（重开时的最高优先来源） */
const recordActivity = computed(() => existing.value?.activityCode || '');

const activityCode = computed(() => recordActivity.value || selectedActivity.value);
const sessionId = computed(() => (existing.value?.sessionId ?? selectedSession.value) || '');

/** 该活动的卡片（存在性校验） */
const card = computed(() => (activityCode.value ? cardByCode(activityCode.value) : undefined));

/** 观察结构类型 */
type ObserveKind = 'packing' | 'turn' | 'generic';
const observeKind = computed<ObserveKind>(() => {
  if (!card.value) return 'generic';
  if (card.value.media === 'packing') return 'packing';
  if (card.value.media === 'turn') return 'turn';
  return 'generic';
});

/** 生效的计划版本：记录 > 用户选择 > query > 当前 */
const effectiveVersion = computed<number | null>(() => {
  if (existing.value) return existing.value.planVersion;
  if (selectedVersion.value !== null) return selectedVersion.value;
  if (queryVersion.value !== null) return queryVersion.value;
  return store.currentPlanVersion;
});

const planForSteps = computed(() => {
  const v = effectiveVersion.value;
  return v === null ? store.plan : store.planForVersion(v) || null;
});

/**
 * 上下文错误：只有"给了值但无效"才算错误。
 * 没有给值（从首页快速记录进入）不是错误，交给表单头部选择。
 */
const contextError = computed(() => {
  // 编辑已有记录：来源以记录自身为准，只校验它是否还存在于当前资料里
  if (existing.value) {
    const rec = existing.value;
    if (!rec.activityCode) return '这条已保存记录没有活动来源，无法重建观察结构。';
    if (!cardByCode(rec.activityCode)) return `这条记录引用的活动 ${rec.activityCode} 已不存在。`;
    if (!store.planForVersion(rec.planVersion)) {
      return `这条记录引用的计划版本 V${rec.planVersion} 已不存在。`;
    }
    return '';
  }

  // 新记录：activity 给了但不存在
  if (queryActivity.value && !cardByCode(queryActivity.value)) {
    return `活动代码 ${queryActivity.value} 不存在。请从课程库或目标页重新进入。`;
  }
  // 新记录：版本给了但不存在
  if (queryVersion.value !== null && !store.planForVersion(queryVersion.value)) {
    return `计划版本 V${queryVersion.value} 不存在。请从支持计划重新进入。`;
  }
  // 新记录：目标给了但不在该版本的计划里
  if (queryGoalId.value) {
    const ver = queryVersion.value ?? store.currentPlanVersion;
    const plan = store.planForVersion(ver);
    if (!plan || !plan.goals.some((g) => g.id === queryGoalId.value)) {
      return `目标 ${queryGoalId.value} 不在计划 V${ver} 里。请从支持计划重新选择目标。`;
    }
  }
  return '';
});

/** 当前目标可用的活动（用于选择器） */
const activityOptions = computed(() => {
  const g = selectedGoalId.value ? store.goalById(selectedGoalId.value) : null;
  const codes = g?.activityCodes?.length ? [...g.activityCodes] : [];
  return codes
    .map((c) => {
      const cardDef = cardByCode(c);
      return cardDef ? { code: c, title: cardDef.title } : null;
    })
    .filter((x): x is { code: string; title: string } => !!x);
});

/** 其他可观察的完整活动（当目标没有绑定活动时用） */
const otherActivities = computed(() =>
  CHILD_COURSE_CARDS.filter((card) => !activityOptions.value.some((option) => option.code === card.code)),
);

/** 该版本计划的步骤（装包活动用） */
function packingStepsOf(version: number | null): string[] {
  if (version === null) return [...(store.plan?.packingSteps || [])];
  const p = store.planForVersion(version);
  return p?.packingSteps?.length ? [...p.packingSteps] : [];
}

/** 观察结构：装包取计划步骤；轮流/其他取固定结构 */
const OBSERVE_STRUCTURE: Record<ObserveKind, string[]> = {
  packing: [],
  turn: ['选择玩法（声音或安静）', '本轮谁先来', '完成的可辨认回合', '结束与体验'],
  generic: ['准备与环境', '孩子实际参与', '成人回应', '结束与体验'],
};

function buildSteps(): ObservationStepRecord[] {
  let labels: string[];
  if (observeKind.value === 'packing') {
    labels = packingStepsOf(effectiveVersion.value);
    if (!labels.length) labels = [];
  } else {
    labels = OBSERVE_STRUCTURE[observeKind.value];
  }
  return labels.map((label, i) => ({
    stepIndex: i,
    stepLabel: label,
    opportunity: 'unknown' as OpportunityState,
    outcome: 'unknown' as StepOutcome,
    support: null,
    supportNote: '',
  }));
}

// ---------------------------------------------------------------------------
// 3. hydrate / reset
// ---------------------------------------------------------------------------

/** 从已保存记录填充表单（不算未保存修改） */
function hydrateFromRecord(): void {
  const v = existing.value;
  if (!v) return;
  hydrating.value = true;
  selectedGoalId.value = v.goalId;
  selectedActivity.value = v.activityCode;
  selectedVersion.value = v.planVersion;
  selectedSession.value = v.sessionId || '';
  observedAt.value = v.observedAt;
  observer.value = v.observer;
  scene.value = v.scene;
  materials.value = v.materials;
  visualSupport.value = v.visualSupport;
  adultResponse.value = v.adultResponse;
  rushed.value = v.rushed === false && !v.conditionsKey.startsWith('v2:') ? null : v.rushed;
  childExpression.value = v.childExpression;
  experience.value = v.childExperience;
  experienceSource.value = v.experienceSource;
  familyBurden.value = v.familyBurden;
  burdenNote.value = v.burdenNote;
  note.value = v.note;
  // 兼容旧记录：缺 outcome 的补 unknown，不猜成完成
  steps.value = v.steps.map((s) => ({ ...s, outcome: s.outcome || 'unknown' }));
  prefilled.value = false;
  void nextTick(() => {
    dirty.value = false;
    hydrating.value = false;
    saveError.value = '';
  });
}

/** 新建时按 query 初始化（无 query 时留空，由家长选择） */
function initFromQuery(): void {
  hydrating.value = true;
  selectedGoalId.value = queryGoalId.value || '';
  selectedActivity.value = queryActivity.value || '';
  selectedVersion.value = queryVersion.value;
  selectedSession.value = querySession.value || '';
  // 目标已定但活动未定时，若该目标只有一个活动，明确呈现它（不静默保存成默认值）
  if (selectedGoalId.value && !selectedActivity.value) {
    const g = store.goalById(selectedGoalId.value);
    if (g?.activityCodes?.length === 1) selectedActivity.value = g.activityCodes[0];
  }
  observedAt.value = localDay();
  observer.value = '家长（演示）';
  scene.value = '';
  materials.value = '';
  visualSupport.value = '';
  adultResponse.value = '';
  rushed.value = null;
  childExpression.value = '';
  experience.value = 'unknown';
  experienceSource.value = 'observation';
  familyBurden.value = 'unknown';
  burdenNote.value = '';
  note.value = '';
  prefilled.value = false;
  steps.value = buildSteps();
  void nextTick(() => {
    dirty.value = false;
    hydrating.value = false;
  });
}

// 初次挂载：有记录则 hydrate，否则按 query 初始化
if (existing.value) hydrateFromRecord();
else initFromQuery();

// ---------------------------------------------------------------------------
// 4. 监听
// ---------------------------------------------------------------------------

// 记录变化（例如从列表切换到另一条）时重新 hydrate
watch(existing, (v) => {
  if (v) hydrateFromRecord();
});

// 路由参数变化：编辑页之间切换，或新建页换了 query
watch(
  () => [
    route.params.id,
    route.query.goalId,
    route.query.activity,
    route.query.planVersion,
    route.query.session,
  ],
  () => {
    dirty.value = false;
    leaveConfirm.value = false;
    allowLeave.value = false;
    if (existing.value) hydrateFromRecord();
    else initFromQuery();
  },
);

// 用户改目标：重算可用活动与步骤，不把旧目标结果带过来
watch(selectedGoalId, (now, before) => {
  if (hydrating.value) return;
  if (!before || now === before) return;
  // 目标换了：若当前活动不属于新目标，则需要重新选活动
  const g = now ? store.goalById(now) : null;
  const allowed = g?.activityCodes || [];
  if (selectedActivity.value && !allowed.includes(selectedActivity.value)) {
    selectedActivity.value = allowed.length === 1 ? allowed[0] : '';
  }
  steps.value = buildSteps();
  dirty.value = true;
});

// 用户改活动：重建步骤结构
watch(selectedActivity, (now, before) => {
  if (hydrating.value) return;
  if (now === before) return;
  steps.value = buildSteps();
  dirty.value = true;
});

// 表单改动 → dirty（hydrate 期间不标）
watch(
  [
    observedAt,
    observer,
    scene,
    materials,
    visualSupport,
    adultResponse,
    rushed,
    childExpression,
    experience,
    experienceSource,
    familyBurden,
    burdenNote,
    note,
    steps,
  ],
  () => {
    if (!hydrating.value) dirty.value = true;
  },
  { deep: true, flush: 'post' },
);

watch(
  petObservationDraft,
  (draft) => {
    if (!draft || route.name !== 'record-new') return;
    petObservationDraft.value = null;
    void nextTick(() => {
      if (route.name !== 'record-new') return;
      const existingNote = note.value.trim();
      if (existingNote !== draft.note && !existingNote.endsWith('\n\n' + draft.note)) {
        note.value = existingNote ? existingNote + '\n\n' + draft.note : draft.note;
      }
      dirty.value = true;
      if (moreDetails.value) moreDetails.value.open = true;
      document.getElementById('note')?.focus();
    });
  },
  { immediate: true, flush: 'post' },
);

watch(
  saveError,
  (error) => {
    if (error) saveErrorMessage.value?.focus();
  },
  { flush: 'post' },
);
watch(
  leaveConfirm,
  (confirm) => {
    if (confirm) leaveMessage.value?.focus();
  },
  { flush: 'post' },
);

// ---------------------------------------------------------------------------
// 5. 离开保护
// ---------------------------------------------------------------------------

function onBeforeUnload(e: BeforeUnloadEvent) {
  if (!dirty.value) return;
  e.preventDefault();
  e.returnValue = '';
}
onMounted(() => window.addEventListener('beforeunload', onBeforeUnload));
onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload));

/**
 * 记录被拦下的那次导航目标（复核 06 · 1）。
 * 必须记完整路径（含 query/hash），否则"保存后再离开 / 放弃修改并离开"
 * 都会退到 /records，而不是用户原本点的位置。
 */
const pendingTarget = ref<string | null>(null);
/** 取消按钮的目标：记录列表（与用户点击的栏目不同） */
const CANCEL_TARGET = '/records';

onBeforeRouteLeave((to) => {
  if (allowLeave.value || !dirty.value) return true;
  // 记住实际请求的路由
  pendingTarget.value = to.fullPath;
  leaveConfirm.value = true;
  return false;
});

/** 导航到某个目标；没有记录目标时才回记录列表 */
function navigateToPending() {
  const target = pendingTarget.value;
  pendingTarget.value = null;
  leaveConfirm.value = false;
  allowLeave.value = true;
  if (target)
    router.push(target).catch(() => {
      /* 重复导航忽略 */
    });
  else
    router.push(CANCEL_TARGET).catch(() => {
      /* ignore */
    });
}

/** 留下继续编辑：取消这次导航，目标作废 */
function stayHere() {
  leaveConfirm.value = false;
  pendingTarget.value = null;
  allowLeave.value = false;
}

/** 放弃修改并离开：继续原目标 */
function leaveDiscard() {
  dirty.value = false;
  navigateToPending();
}

/**
 * 保存后再离开（复核 05 · 5a + 复核 06 · 1/2）。
 * 只有保存真正成功才离开，且离开到用户原本点击的位置。
 * saveForSubmit 内部会做完整校验，失败时留在本页。
 */
function saveThenLeave() {
  const ok = submitObservation({ navigate: false });
  if (!ok) return; // 校验或存储失败：留在本页，错误已显示
  dirty.value = false;
  navigateToPending();
}

/** 取消：有未保存内容时走提示（目标固定为记录列表） */
function onCancel() {
  if (dirty.value) {
    pendingTarget.value = CANCEL_TARGET;
    leaveConfirm.value = true;
    return;
  }
  allowLeave.value = true;
  router.push(CANCEL_TARGET).catch(() => {
    /* ignore */
  });
}

// ---------------------------------------------------------------------------
// 6. 步骤交互与统计
// ---------------------------------------------------------------------------

function setOpportunity(i: number, v: OpportunityState) {
  steps.value[i].opportunity = v;
  if (v !== 'happened') {
    steps.value[i].support = null;
    steps.value[i].outcome = 'unknown';
    steps.value[i].supportNote = '';
  }
}
function setOutcome(i: number, v: StepOutcome) {
  steps.value[i].outcome = v;
}
function setSupport(i: number, v: SupportLevel) {
  steps.value[i].support = v;
  if (v === 'mixed' && !steps.value[i].supportNote) steps.value[i].supportNote = '';
}

const completedCount = computed(() => steps.value.filter((s) => isCompleted(s)).length);
const independentCount = computed(() => steps.value.filter((s) => isIndependentComplete(s)).length);
const notCompletedCount = computed(
  () => steps.value.filter((s) => s.opportunity === 'happened' && s.outcome === 'not-completed').length,
);
const pausedCount = computed(
  () => steps.value.filter((s) => s.opportunity === 'happened' && s.outcome === 'paused').length,
);
const happenedNoOutcome = computed(
  () => steps.value.filter((s) => s.opportunity === 'happened' && s.outcome === 'unknown').length,
);
const noOpportunityCount = computed(
  () => steps.value.filter((s) => s.opportunity === 'no-opportunity').length,
);
const unknownCount = computed(() => steps.value.filter((s) => s.opportunity === 'unknown').length);

const mixedMissing = computed(() => steps.value.some((s) => s.support === 'mixed' && !s.supportNote.trim()));

const outcomeMissing = computed(() =>
  steps.value.some((s) => s.opportunity === 'happened' && s.outcome === 'unknown'),
);

const saveVersion = computed(() => effectiveVersion.value ?? store.currentPlanVersion);

// canSave 与三个保存入口共用同一套校验（函数声明会提升，可在此引用）
const canSave = computed(() => canSaveValidation());

const conditionsKey = computed(() =>
  conditionsKeyOf({
    materials: materials.value,
    scene: scene.value,
    visualSupport: visualSupport.value,
    adultResponse: adultResponse.value,
    rushed: rushed.value,
    stepsVersion: (observeKind.value === 'packing'
      ? packingStepsOf(effectiveVersion.value)
      : steps.value.map((s) => s.stepLabel)
    ).join('>'),
  }),
);

const unknownConditions = computed(() => unknownFieldsOf(conditionsKey.value));

/** 预填（演示资料，明确标注且可清空） */
function fillDemoPrefill() {
  scene.value = '家里 / 早晨出门';
  materials.value = '轻便小包、水瓶、苹果、三张实物照片';
  visualSupport.value = '三张实物照片清单，贴在桌面固定位置';
  adultResponse.value = '一次只给一条短句；等待 5—10 秒再提示';
  prefilled.value = true;
}
function clearPrefill() {
  scene.value = '';
  materials.value = '';
  visualSupport.value = '';
  adultResponse.value = '';
  prefilled.value = false;
}

// ---------------------------------------------------------------------------
// 7. 保存 / 重试 / 草稿导出
// ---------------------------------------------------------------------------

/** 用当前表单构造观察对象（保存与草稿导出共用） */
function buildObservation(): Observation {
  const planForSave = store.planForVersion(saveVersion.value) || store.plan;
  return {
    id: existing.value?.id || 'obs-' + Date.now(),
    childId: store.child.id,
    goalId: selectedGoalId.value,
    planId: planForSave.planId,
    planVersion: saveVersion.value,
    activityCode: activityCode.value,
    sessionId: sessionId.value || null,
    observedAt: observedAt.value,
    observer: observer.value,
    scene: scene.value,
    materials: materials.value,
    visualSupport: visualSupport.value,
    adultResponse: adultResponse.value,
    steps: steps.value.map((s) => ({ ...s })),
    childExperience: experience.value,
    experienceSource: experienceSource.value,
    childExpression: childExpression.value,
    familyBurden: familyBurden.value,
    burdenNote: burdenNote.value,
    note: note.value,
    rushed: rushed.value,
    conditionsKey: conditionsKey.value,
    savedAt: new Date().toISOString(),
  };
}

/**
 * 统一校验 + 提交（复核 06 · 2）。
 *
 * 普通保存、保存后离开、重试 三个入口都必须走这里：
 * 校验不通过就一律不能写入，重试不能绕过校验（也不能为了绕开存储失败就禁掉重试）。
 *
 * @param opts.navigate 是否在成功后跳到这条记录的地址（保存后离开时由调用方导航）
 * @param opts.notice   成功提示文案
 * @returns 是否真正写入成功
 */
function submitObservation(opts: { navigate?: boolean; notice?: string } = {}): boolean {
  const { navigate = true, notice } = opts;
  saveError.value = '';

  // ---- 校验（三个入口共用）----
  if (!canSaveValidation()) {
    saveError.value = validationMessage();
    return false;
  }

  const obs = buildObservation();
  const ok = store.saveObservation(obs);
  if (!ok) {
    saveError.value = store.saveState.error || '这次没有保存成功。';
    return false;
  }

  dirty.value = false;
  savedNotice.value = notice || '已保存这一条观察（' + obs.observedAt + '）。';
  setTimeout(() => {
    savedNotice.value = '';
  }, 3600);

  // 只有普通保存路径才就地跳到记录地址；
  // 保存后离开时不在这里导航，避免与调用方的 push 竞态（复核 06 · 1）。
  if (navigate && !existing.value) {
    const destination =
      route.query.returnTo === 'family-plan'
        ? { name: 'family-plan', query: { goalId: obs.goalId, planVersion: String(obs.planVersion) } }
        : '/records/' + obs.id;
    router.replace(destination).catch(() => {
      /* ignore */
    });
  }
  return true;
}

/** 校验逻辑集中在一处，供 canSave 与三个入口共用 */
function canSaveValidation(): boolean {
  if (!selectedGoalId.value) return false;
  if (!activityCode.value) return false;
  if (contextError.value) return false;
  if (steps.value.length === 0) return false;
  if (steps.value.some((s) => s.support === 'mixed' && !s.supportNote.trim())) return false;
  if (steps.value.some((s) => s.opportunity === 'happened' && s.outcome === 'unknown')) return false;
  return true;
}

function validationMessage(): string {
  if (!selectedGoalId.value) return '还没有选择这条观察属于哪个目标。';
  if (!activityCode.value) return '还没有选择这次观察对应的活动。';
  if (contextError.value) return contextError.value;
  if (steps.value.length === 0) return '这条观察还没有可用的步骤。';
  if (mixedMissing.value) return '有步骤选择了「多种支持」但没写具体方式，补上后才能保存。';
  if (outcomeMissing.value) return '有步骤记录了「发生了」但还没填结果，请补上结果再保存。';
  return '这条观察还不完整，无法保存。';
}

/**
 * 保存（表单上的"保存这条观察"）。
 * 成功后跳到这条记录自己的地址。
 */
function save(): boolean {
  return submitObservation({ navigate: true, notice: '已保存这一条观察（' + observedAt.value + '）。' });
}

/**
 * 重试保存（复核 05 · 5c + 复核 06 · 2）。
 * 重新提交当前这张表单，但必须走与普通保存相同的校验与提交函数。
 */
function retrySaveCurrentForm() {
  const ok = submitObservation({ navigate: true, notice: '重试成功，已保存这条观察。' });
  if (!ok && !saveError.value) {
    saveError.value = '重试仍未成功。';
  }
}

/**
 * 导出当前草稿（复核 05 · 5b）。
 * 导出的是表单实际内容，包含来源、版本、步骤与全部当前输入，
 * 并明确标注"未保存草稿"，不是 store 的旧快照。
 */
function exportDraft() {
  const obs = buildObservation();
  const payload = {
    _说明: '童屿同行合成演示 · 观察草稿导出。这是当前表单的内容，不是已保存记录。',
    _状态: '未保存草稿（unsaved draft）',
    _是否已保存: false,
    _导出时间: new Date().toISOString(),
    _保存错误: store.saveState.error,
    _表单未保存: dirty.value,
    _来源: {
      goalId: selectedGoalId.value,
      goalCode: store.goalById(selectedGoalId.value)?.code || null,
      activityCode: activityCode.value,
      planVersion: saveVersion.value,
      sessionId: sessionId.value || null,
      fromExistingRecord: !!existing.value,
    },
    observation: obs,
    _步骤摘要: obs.steps.map((s) => ({
      step: s.stepLabel,
      opportunity: s.opportunity,
      outcome: s.outcome,
      support: s.support,
      supportNote: s.supportNote,
    })),
    _条件未填: unknownConditions.value,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download =
    '童屿同行-演示观察草稿-未保存-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '') + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
</script>

<template>
  <div class="page-head">
    <BackButton @click="onCancel">回生活记录</BackButton>
    <h1>{{ existing ? '编辑观察记录' : '记一次生活观察' }}</h1>
  </div>

  <div v-if="existing && dirty" class="alert warn">
    <strong>有未保存的修改。</strong>
  </div>
  <div v-else-if="existing" class="alert ok">
    上次保存于 {{ existing.savedAt.slice(0, 16).replace('T', ' ') }}。
  </div>
  <p v-if="savedNotice" class="alert ok" role="status">{{ savedNotice }}</p>

  <!-- 只有"给了但无效"才是错误；未指定由下方选择解决 -->
  <div v-if="contextError" class="alert danger">
    <strong>这条观察的来源无法确认。</strong>
    <p class="small" style="margin: 4px 0 0">{{ contextError }}</p>
    <div class="row" style="margin-top: 8px">
      <RouterLink to="/courses" class="btn small" style="text-decoration: none">去课程库</RouterLink>
      <RouterLink to="/plan" class="btn small" style="text-decoration: none">去支持计划</RouterLink>
    </div>
  </div>

  <!-- 离开确认：三条路径语义一致 -->
  <div v-if="leaveConfirm" ref="leaveMessage" class="alert warn observation-message" tabindex="-1">
    <strong>这条观察还有未保存的修改。</strong>
    <p class="small" style="margin: 4px 0 0">
      保存成功后会回到原来的位置；保存失败会留在本页并显示原因，不会丢掉你填的内容。
    </p>
    <div class="row" style="margin-top: 8px">
      <button type="button" class="primary small" @click="saveThenLeave">保存后再离开</button>
      <button type="button" class="small" @click="leaveDiscard">放弃修改并离开</button>
      <button type="button" class="small" @click="stayHere">留在这页</button>
    </div>
  </div>

  <div
    v-if="saveError"
    ref="saveErrorMessage"
    class="alert danger observation-message"
    tabindex="-1"
    role="alert"
  >
    <strong>这次没有保存成功，你的输入还在本页。</strong>
    <p class="small" style="margin: 4px 0 0">{{ saveError }}</p>
    <div class="row" style="margin-top: 8px">
      <button type="button" class="small" @click="retrySaveCurrentForm">重试保存</button>
      <button type="button" class="small" @click="exportDraft">导出当前草稿</button>
    </div>
    <p class="small" style="margin: 6px 0 0">保存成功后，这条观察才会进入回顾和调整。</p>
  </div>

  <Panel title="选择目标与活动">
    <div class="field-row">
      <div class="field">
        <label for="goal">关联目标</label>
        <select id="goal" v-model="selectedGoalId" :disabled="!!existing">
          <option value="" disabled>请选择这条观察属于哪个目标</option>
          <option v-for="g in goals" :key="g.id" :value="g.id">{{ g.code }} · {{ g.title }}</option>
        </select>
      </div>
      <div class="field">
        <label for="activity">这次观察的活动</label>
        <select id="activity" v-model="selectedActivity" :disabled="!!existing">
          <option value="" disabled>请选择活动</option>
          <option v-for="a in activityOptions" :key="a.code" :value="a.code">
            {{ a.title }}（{{ a.code }}）
          </option>
          <optgroup v-if="otherActivities.length" label="其他可观察活动">
            <option v-for="a in otherActivities" :key="'o-' + a.code" :value="a.code">
              {{ a.title }}（{{ a.code }}）
            </option>
          </optgroup>
        </select>
      </div>
      <div class="field">
        <label for="date">观察日期</label>
        <input id="date" type="date" v-model="observedAt" />
      </div>
      <div class="field">
        <label for="observer">记录人</label>
        <input id="observer" type="text" v-model="observer" />
      </div>
    </div>
    <p v-if="planForSteps || sessionId" class="hint">
      <span v-if="planForSteps">关联计划 V{{ planForSteps.version }}</span>
      <span v-if="sessionId"> · 来自活动会话，下面只记录实际观察。</span>
    </p>
  </Panel>

  <Panel title="当时的场景与支持" description="记得多少填多少，留空的条件会在回顾时标为未知。">
    <div v-if="prefilled" class="alert warn" style="margin-bottom: 12px">
      当前条件是<strong>演示预填</strong>，不是你实际记录的内容。请按真实情况修改。
      <div class="row" style="margin-top: 8px">
        <button type="button" class="small" @click="clearPrefill">清空为未知</button>
      </div>
    </div>
    <div class="field-row">
      <div class="field">
        <label for="scene">场景</label>
        <input id="scene" type="text" v-model="scene" placeholder="例如：家里 / 早晨出门" />
      </div>
      <div class="field">
        <label for="materials">材料</label>
        <input id="materials" type="text" v-model="materials" placeholder="这次实际用了什么" />
      </div>
      <div class="field">
        <label for="visual">视觉支持</label>
        <input id="visual" type="text" v-model="visualSupport" placeholder="这次实际提供了什么" />
      </div>
    </div>
    <div class="field-row">
      <div class="field">
        <label for="adult">成人当时怎样回应</label>
        <input id="adult" type="text" v-model="adultResponse" placeholder="例如：收到图卡后 5 秒内停止要求" />
      </div>
      <div class="field">
        <label>成人当时是否赶时间</label>
        <div class="chip-row">
          <button type="button" class="chip" :aria-pressed="rushed === null" @click="rushed = null">
            未知
          </button>
          <button type="button" class="chip" :aria-pressed="rushed === false" @click="rushed = false">
            不赶时间
          </button>
          <button type="button" class="chip" :aria-pressed="rushed === true" @click="rushed = true">
            赶时间
          </button>
        </div>
      </div>
    </div>
    <button
      v-if="!prefilled && unknownConditions.length"
      type="button"
      class="ghost small"
      @click="fillDemoPrefill"
    >
      填入演示示例
    </button>
  </Panel>

  <Panel title="每一步实际发生了什么" description="记下有没有机会尝试、做到哪里，以及用上了什么帮助。">
    <p v-if="!steps.length" class="alert info">选好目标和活动后，这里会显示对应的步骤。</p>
    <ul v-else class="step-list">
      <li v-for="(s, i) in steps" :key="s.stepIndex + '-' + s.stepLabel">
        <div class="step-head">
          <strong>第 {{ s.stepIndex + 1 }} 步 · {{ s.stepLabel }}</strong>
          <span v-if="s.opportunity === 'unknown'" class="badge">未观察</span>
          <span v-else-if="s.opportunity === 'no-opportunity'" class="badge warn">没发生机会</span>
          <span v-else-if="isIndependentComplete(s)" class="badge ok">完成 · 无额外提示</span>
          <span v-else-if="isCompleted(s)" class="badge info">完成 · 有支持</span>
          <span v-else-if="s.outcome === 'not-completed'" class="badge gap">没做完</span>
          <span v-else-if="s.outcome === 'paused'" class="badge warn">中途暂停</span>
          <span v-else class="badge warn">有机会 · 结果未记录</span>
        </div>

        <div class="sub-block">
          <span class="sub-label">① 这次机会发生了吗</span>
          <div class="chip-row">
            <button
              type="button"
              class="chip"
              :aria-pressed="s.opportunity === 'unknown'"
              @click="setOpportunity(i, 'unknown')"
            >
              未观察
            </button>
            <button
              type="button"
              class="chip"
              :aria-pressed="s.opportunity === 'no-opportunity'"
              @click="setOpportunity(i, 'no-opportunity')"
            >
              没发生这个机会
            </button>
            <button
              type="button"
              class="chip"
              :aria-pressed="s.opportunity === 'happened'"
              @click="setOpportunity(i, 'happened')"
            >
              发生了
            </button>
          </div>
        </div>

        <template v-if="s.opportunity === 'happened'">
          <div class="sub-block">
            <span class="sub-label">② 这一步的结果</span>
            <div class="chip-row">
              <button
                v-for="(label, key) in OUTCOME_LABEL"
                :key="key"
                type="button"
                class="chip"
                :aria-pressed="s.outcome === key"
                @click="setOutcome(i, key as StepOutcome)"
              >
                {{ label }}
              </button>
            </div>
          </div>

          <div class="sub-block">
            <span class="sub-label">③ 实际得到的帮助</span>
            <div class="chip-row">
              <button
                v-for="(label, key) in SUPPORT_LABEL"
                :key="key"
                type="button"
                class="chip small"
                :aria-pressed="s.support === key"
                @click="setSupport(i, key as SupportLevel)"
              >
                {{ label }}
              </button>
            </div>
            <div v-if="s.support === 'mixed'" class="field" style="margin-top: 8px">
              <label :for="'note-' + i">请补充具体是哪些支持组合（必填）</label>
              <input
                :id="'note-' + i"
                type="text"
                v-model="s.supportNote"
                placeholder="例如：口头提示 + 手势指照片"
              />
            </div>
          </div>
        </template>
      </li>
    </ul>

    <details v-if="steps.length" class="observation-summary">
      <summary>本次汇总 · 明确完成 {{ completedCount }} 步</summary>
      <div class="stat-strip">
        <div class="stat">
          <div class="k">明确完成</div>
          <div class="v">{{ completedCount }}</div>
        </div>
        <div class="stat">
          <div class="k">其中无额外提示</div>
          <div class="v">{{ independentCount }}</div>
        </div>
        <div class="stat">
          <div class="k">有机会但没做完</div>
          <div class="v">{{ notCompletedCount }}</div>
        </div>
        <div class="stat">
          <div class="k">中途暂停</div>
          <div class="v">{{ pausedCount }}</div>
        </div>
        <div class="stat">
          <div class="k">机会出现但未记录结果</div>
          <div class="v">{{ happenedNoOutcome }}</div>
        </div>
        <div class="stat">
          <div class="k">没发生机会</div>
          <div class="v">{{ noOpportunityCount }}</div>
        </div>
        <div class="stat">
          <div class="k">未观察</div>
          <div class="v">{{ unknownCount }}</div>
        </div>
      </div>
    </details>
  </Panel>

  <details ref="moreDetails" class="panel observation-extra">
    <summary data-pet-avoid>补充孩子体验、家庭负担或备注（选填）</summary>
    <section class="observation-extra-section">
      <h2>孩子表达与体验</h2>
      <div class="field">
        <label for="expr">孩子表达（原话或方式）</label>
        <textarea
          id="expr"
          v-model="childExpression"
          placeholder="例如：递了「停一下」卡；或说「不要了」；或没有表达"
        ></textarea>
      </div>
      <div class="field-row">
        <div class="field">
          <label>孩子体验</label>
          <div class="chip-row">
            <button
              v-for="(label, key) in EXPERIENCE_LABEL"
              :key="key"
              type="button"
              class="chip"
              :aria-pressed="experience === key"
              @click="experience = key as ChildExperience"
            >
              {{ label }}
            </button>
          </div>
        </div>
        <div class="field">
          <label>体验来源</label>
          <div class="chip-row">
            <button
              type="button"
              class="chip"
              :aria-pressed="experienceSource === 'child'"
              @click="experienceSource = 'child'"
            >
              孩子自己说
            </button>
            <button
              type="button"
              class="chip"
              :aria-pressed="experienceSource === 'adult'"
              @click="experienceSource = 'adult'"
            >
              成人转述
            </button>
            <button
              type="button"
              class="chip"
              :aria-pressed="experienceSource === 'observation'"
              @click="experienceSource = 'observation'"
            >
              观察推测
            </button>
          </div>
        </div>
      </div>
    </section>

    <section class="observation-extra-section">
      <h2>家庭负担与备注</h2>
      <div class="field-row">
        <div class="field">
          <label>这次的家庭负担</label>
          <div class="chip-row">
            <button
              type="button"
              class="chip"
              :aria-pressed="familyBurden === 'unknown'"
              @click="familyBurden = 'unknown'"
            >
              未评估
            </button>
            <button
              type="button"
              class="chip"
              :aria-pressed="familyBurden === 'none'"
              @click="familyBurden = 'none'"
            >
              没有额外负担
            </button>
            <button
              type="button"
              class="chip"
              :aria-pressed="familyBurden === 'light'"
              @click="familyBurden = 'light'"
            >
              有一点
            </button>
            <button
              type="button"
              class="chip"
              :aria-pressed="familyBurden === 'heavy'"
              @click="familyBurden = 'heavy'"
            >
              负担明显
            </button>
          </div>
        </div>
      </div>
      <div class="field">
        <label for="burden">负担说明</label>
        <input id="burden" type="text" v-model="burdenNote" placeholder="例如：准备和记录共花了约 15 分钟" />
      </div>
      <div class="field">
        <label for="note">其他备注</label>
        <textarea id="note" v-model="note"></textarea>
      </div>
    </section>
  </details>

  <footer class="observation-actions no-print">
    <div class="observation-action-buttons">
      <button type="button" class="primary" :disabled="!canSave" data-pet-avoid @click="save">
        保存这条观察
      </button>
      <button type="button" class="ghost" data-pet-avoid @click="onCancel">取消</button>
    </div>
    <p v-if="!canSave" class="observation-action-hint">{{ validationMessage() }}</p>
  </footer>
</template>

<style scoped>
.step-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: var(--sp-3);
}
.step-list > li {
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  padding: var(--sp-3);
}
.step-head {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  flex-wrap: wrap;
}
.sub-block {
  border-top: 1px dashed var(--border);
  padding-top: 8px;
  margin-top: 8px;
}
.sub-label {
  display: block;
  font-size: var(--fs-xs);
  color: var(--muted);
  font-weight: 600;
  margin-bottom: 6px;
}
.observation-summary {
  margin-top: var(--sp-3);
}
.observation-summary summary,
.observation-extra > summary {
  min-height: 44px;
  padding-block: var(--sp-2);
  color: var(--primary-strong);
  font-weight: 600;
  cursor: pointer;
}
.observation-extra-section {
  padding-top: var(--sp-4);
}
.observation-extra-section + .observation-extra-section {
  border-top: 1px solid var(--border);
}
.observation-extra-section h2 {
  margin-bottom: var(--sp-3);
}
.observation-message {
  scroll-margin-top: 112px;
}
.observation-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 12px;
  margin-top: 14px;
  padding-top: 10px;
  border-top: 1px solid var(--border);
}
.observation-action-buttons {
  display: flex;
  align-items: center;
  gap: 5px;
}
.observation-action-buttons button {
  min-height: 38px;
  padding: 6px 11px;
}
.observation-action-hint {
  flex: 1 1 180px;
  margin: 0;
  color: var(--muted);
  font-size: var(--fs-xs);
}
@media (max-width: 600px) {
  .observation-action-buttons button {
    min-height: 44px;
  }
  .observation-action-hint {
    flex-basis: 100%;
  }
}
</style>
