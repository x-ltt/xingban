<script setup lang="ts">
/**
 * 全局悬浮点点。
 *
 * 严格按任务书第七节与第5阶段稿第六节：
 * - 在应用根部只挂载一个实例，脱离各页面内容流；
 * - 用 position: fixed 相对视口定位，不受祖先 transform 影响（App 根节点不设 transform）；
 * - 鼠标/触摸拖动与点击展开必须区分（位移阈值 + 时间阈值）；
 * - 停靠位置保留，跨栏目不重置（存在 store 的 prefs.petPos）；
 * - 长报告滚动时仍可见（fixed 本身满足）；
 * - 尺寸变化 / 缩放后回到可见区域（resize 监听 + clamp）；
 * - 面板不越出窄屏；
 * - 靠近主要按钮、输入框、播放控件时就近避让（检测碰撞并沿最短方向推开，而不是统一赶到页面底部）；
 * - 待机安静，支持减少动作、收起/隐藏与可找到的恢复入口；
 * - 键盘可打开/关闭面板，提供不用拖动的停靠位置选择；
 * - 快捷动作留在本机，自由输入由本机对话接口处理。
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDemo } from '../stores/demo';
import { PET_CONTEXT } from '../lib/petContext';
import { cardByCode } from '../data/courses';
import { basicPetReply, localReply, repeatReply, type DialogContext, type Reply } from '../lib/petDialog';
import PetChat from './pet/PetChat.vue';
import type { ChatMsg, ChatSource, ModelUsage } from '../lib/chatTypes';
import { recordPetUsage } from '../lib/petUsage';
import { activityCue } from '../lib/activityCompanion';
import { placePetPanel } from '../lib/petPanel';
import { usePetVoice } from '../lib/petVoice';
import { petObservationDraft } from '../lib/petObservationDraft';

const store = useDemo();
const route = useRoute();
const router = useRouter();

/**
 * 点点尺寸三档（第二批 A）。
 *
 * 关键 1：所有位置计算（拖动 clamp、避让、停靠、面板定位）都必须用**实际渲染尺寸**。
 * 关键 2：视口宽度必须是响应式依赖——直接读 window.innerWidth 不会让 computed 重算，
 *         缩窗后仍按桌面尺寸计算，就会跑出边界（负责人复核 01 · 1）。
 */
const PET_SIZES = {
  small: { desktop: 86, mobile: 72 },
  medium: { desktop: 104, mobile: 82 },
  large: { desktop: 116, mobile: 94 },
} as const;

type PetSizeKey = keyof typeof PET_SIZES;

/** 响应式视口尺寸：resize 时更新，所有尺寸/位置计算都依赖它 */
const viewportWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 1440);
const viewportHeight = ref(typeof window !== 'undefined' ? window.innerHeight : 900);

function syncViewport() {
  viewportWidth.value = window.innerWidth;
  viewportHeight.value = window.innerHeight;
}

/** 当前档位（来自设置，持久化在 store.prefs.petSize） */
const sizeKey = computed<PetSizeKey>(() => (store.prefs.petSize || 'medium') as PetSizeKey);

/** 实际渲染尺寸：随视口宽度与档位响应式重算 */
const PET_SIZE = computed(() => {
  const isMobile = viewportWidth.value <= 1000;
  const preset = PET_SIZES[sizeKey.value] || PET_SIZES.medium;
  return isMobile ? preset.mobile : preset.desktop;
});

/** 供模板使用（样式里也读这个值，保证 CSS 与计算一致） */
const petPx = computed(() => PET_SIZE.value);
const EDGE = 12;
const MOBILE_BOTTOM_INSET = 72;
const DRAG_THRESHOLD = 6; // px，小于此位移视为点击
const DRAG_TIME = 260; // ms，短按视为点击

/**
 * R07：使用用户已认可的黄色软绒小星星素材（第2阶段_报告页面样稿\素材\星星点点），
 * 不另行重设计。页面压缩版用于悬浮本体，高清版预留给大尺寸场景。
 */
const STAR_SRC = '/media/diandian-star.webp';

const rootEl = ref<HTMLElement | null>(null);
const el = ref<HTMLElement | null>(null);
const panelEl = ref<HTMLElement | null>(null);
const dragging = ref(false);
const open = ref(false);
const pressed = ref(false);
const nudged = ref(false); // 是否因为避让而移动过

/** 位置：优先用存储的坐标；否则用停靠位置换算 */
const pos = ref<{ x: number; y: number }>({ x: 0, y: 0 });

const reduceMotion = computed(() => store.prefs.reduceMotion);
const visible = computed(() => store.prefs.petVisible);

/** 当前页面的预设上下文动作 */
const guide = computed(() => PET_CONTEXT(dialogContext.value));

function viewport() {
  // 读响应式值，保证尺寸/位置计算随缩窗更新
  return { w: viewportWidth.value, h: viewportHeight.value };
}

function clampPos(x: number, y: number) {
  const { w, h } = viewport();
  const maxX = Math.max(EDGE, w - PET_SIZE.value - EDGE);
  const maxY = Math.max(EDGE, h - PET_SIZE.value - (w <= 1000 ? MOBILE_BOTTOM_INSET : EDGE));
  return {
    x: Math.min(Math.max(EDGE, x), maxX),
    y: Math.min(Math.max(EDGE, y), maxY),
  };
}

function applyDock(dock: 'left' | 'right' | 'bottom-right') {
  const { w, h } = viewport();
  const bottomBar = w <= 1000 ? MOBILE_BOTTOM_INSET : 24; // 手机上给底栏让位
  if (dock === 'left') pos.value = clampPos(EDGE, h * 0.55);
  else if (dock === 'right') pos.value = clampPos(w - PET_SIZE.value - EDGE, h * 0.55);
  else pos.value = clampPos(w - PET_SIZE.value - EDGE, h - PET_SIZE.value - bottomBar);
}

/**
 * 避让：检测点点当前位置是否压在"主要控件"上。
 * 只推开最短距离，不统一赶到页面底部。
 */
function avoidControls() {
  const node = el.value;
  const { w, h } = viewport();
  if (!node || pressed.value || open.value || (store.prefs.petPos && w > 800)) return;
  const bottomBar = w <= 1000 ? MOBILE_BOTTOM_INSET : 24;
  const pad = 8;
  const r = {
    left: pos.value.x - pad,
    top: pos.value.y - pad,
    right: pos.value.x + PET_SIZE.value + pad,
    bottom: pos.value.y + PET_SIZE.value + pad,
  };

  const navigation = '[data-pet-navigation]';
  const controlGroup = '[data-pet-avoid-group]';
  // 窄屏保留拖拽坐标，只临时让开占满一整行的小城导航。
  const selectors = store.prefs.petPos
    ? navigation
    : [
        'button.primary',
        'input:not([type="hidden"])',
        'textarea',
        'select',
        'audio',
        '[data-pet-avoid]',
        controlGroup,
        navigation,
      ].join(',');

  const targets = Array.from(document.querySelectorAll<HTMLElement>(selectors)).filter((t) => {
    if (t.closest('[data-pet-own]')) return false;
    const group = t.closest(controlGroup);
    if (group && group !== t) return false;
    const rect = t.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return false;
    if (rect.bottom < 0 || rect.top > h) return false;
    const st = getComputedStyle(t);
    if (st.visibility === 'hidden' || st.display === 'none') return false;
    return true;
  });

  let hit: DOMRect | null = null;
  let bestArea = Infinity;
  for (const t of targets) {
    const rect = t.getBoundingClientRect();
    const overlapX = Math.min(r.right, rect.right) - Math.max(r.left, rect.left);
    const overlapY = Math.min(r.bottom, rect.bottom) - Math.max(r.top, rect.top);
    if (overlapX > 0 && overlapY > 0) {
      const area = overlapX * overlapY;
      if (area < bestArea) {
        bestArea = area;
        hit = rect;
      }
    }
  }
  if (!hit) return;

  // 四个方向各自需要移动的距离，选最短且仍在视口内的一侧
  const candidates = [
    { axis: 'x' as const, to: hit.left - PET_SIZE.value - pad - 4 },
    { axis: 'x' as const, to: hit.right + pad + 4 },
    { axis: 'y' as const, to: hit.top - PET_SIZE.value - pad - 4 },
    { axis: 'y' as const, to: hit.bottom + pad + 4 },
  ]
    .map((c) => {
      const dist = c.axis === 'x' ? Math.abs(c.to - pos.value.x) : Math.abs(c.to - pos.value.y);
      return { ...c, dist };
    })
    .sort((a, b) => a.dist - b.dist);

  for (const c of candidates) {
    const next = c.axis === 'x' ? clampPos(c.to, pos.value.y) : clampPos(pos.value.x, c.to);
    // 确认移动后确实不再重叠
    const nr = {
      left: next.x - pad,
      top: next.y - pad,
      right: next.x + PET_SIZE.value + pad,
      bottom: next.y + PET_SIZE.value + pad,
    };
    const stillHit = !(
      nr.right <= hit.left ||
      nr.left >= hit.right ||
      nr.bottom <= hit.top ||
      nr.top >= hit.bottom
    );
    if (!stillHit) {
      if (Math.abs(next.x - pos.value.x) > 1 || Math.abs(next.y - pos.value.y) > 1) {
        pos.value = next;
        nudged.value = true;
      }
      return;
    }
  }
  // 四向都放不下（极窄屏）：贴到最下方可见处，至少不压住控件
  pos.value = clampPos(pos.value.x, h - PET_SIZE.value - bottomBar);
}

let resizeTimer: number | null = null;
function onResize() {
  // 先同步响应式视口值（会让 PET_SIZE 重算），再在下一帧按新尺寸 clamp
  syncViewport();
  if (resizeTimer !== null) window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => {
    const saved = store.prefs.petPos;
    if (pressed.value) pos.value = clampPos(pos.value.x, pos.value.y);
    else if (saved) pos.value = clampPos(saved.x, saved.y);
    else applyDock(store.prefs.petDock);
    avoidControls();
    resizeTimer = null;
  }, 140);
}

// ---------- 拖动 ----------
let startX = 0,
  startY = 0,
  originX = 0,
  originY = 0,
  startAt = 0,
  moved = 0;
let pointerId: number | null = null;
let pressedLauncher = false;

function onPointerDown(e: PointerEvent, fromLauncher = true) {
  if (pointerId !== null || (e.button !== undefined && e.button !== 0)) return;
  pointerId = e.pointerId;
  pressedLauncher = fromLauncher;
  suppressNextClick = false;
  pressed.value = true;
  startX = e.clientX;
  startY = e.clientY;
  originX = pos.value.x;
  originY = pos.value.y;
  startAt = Date.now();
  moved = 0;
  (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
}

function onPointerMove(e: PointerEvent) {
  if (!pressed.value || pointerId !== e.pointerId) return;
  const dx = e.clientX - startX;
  const dy = e.clientY - startY;
  moved = Math.max(moved, Math.hypot(dx, dy));
  if (moved > DRAG_THRESHOLD) {
    dragging.value = true;
    pos.value = clampPos(originX + dx, originY + dy);
  }
}

let suppressNextClick = false;

function onPointerUp(e: PointerEvent) {
  if (!pressed.value || pointerId !== e.pointerId) return;
  pressed.value = false;
  pointerId = null;
  const elapsed = Date.now() - startAt;
  const wasDrag = dragging.value || moved > DRAG_THRESHOLD;
  dragging.value = false;

  if (wasDrag) {
    // 松手时立即保存，马上刷新也会回到刚放下的位置。
    pos.value = clampPos(pos.value.x, pos.value.y);
    store.prefs.petPos = { ...pos.value };
    store.flush();
    // R18：显式消费拖动后浏览器补发的 click
    suppressNextClick = pressedLauncher;
    return;
  }
  if (pressedLauncher && (elapsed <= DRAG_TIME || moved <= DRAG_THRESHOLD)) {
    // 短按：在这里完成一次切换。
    // 浏览器随后还会补发一次 click，必须消费掉，
    // 否则一次点击会切换两次（复核 06 追加项）。
    togglePanel();
    suppressNextClick = true;
  }
}

function onPointerCancel(e: PointerEvent) {
  if (pointerId !== e.pointerId) return;
  if (dragging.value) pos.value = clampPos(originX, originY);
  pressed.value = false;
  dragging.value = false;
  pointerId = null;
  suppressNextClick = false;
}

/**
 * 一次指针序列只激活一次（复核 06 追加项）。
 *
 * 短按路径：pointerup 已经 togglePanel()，随后浏览器补发的 click 必须被消费，
 *           否则一开一关。
 * 拖动路径：pointerup 只移动位置、不切换，同样要消费补发的 click。
 * 无指针序列（键盘 Enter/Space、辅助技术、程序化 click）：
 *           suppressNextClick 为 false，正常 togglePanel()。
 *
 * 不用延时判断；suppressNextClick 在每次指针序列里显式设置与复位。
 */
function onClick(e: MouseEvent) {
  if (suppressNextClick) {
    suppressNextClick = false;
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  if (dragging.value || pressed.value) return;
  e.preventDefault();
  togglePanel();
}

let homeActivator: HTMLElement | null = null;

function togglePanel() {
  if (pressed.value) return;
  if (open.value) {
    closePanel();
    return;
  }
  open.value = true;
  nextTick(() => {
    const panel = panelEl.value;
    const canFocusInput = viewportWidth.value > 1000 && window.matchMedia('(pointer: fine)').matches;
    const target = canFocusInput ? panel?.querySelector('textarea') : panel;
    target?.focus({ preventScroll: true });
  });
}

function openFromHome() {
  if (!visible.value || pressed.value || open.value) return;
  const active = document.activeElement;
  homeActivator = active instanceof HTMLElement ? active : null;
  togglePanel();
}

function closePanel() {
  open.value = false;
  homeActivator = null;
}

function onOutsideClick(e: MouseEvent) {
  const root = rootEl.value;
  if (open.value && root && !e.composedPath().includes(root)) {
    closePanel();
  }
}

function dismissPanel() {
  const target = homeActivator?.isConnected ? homeActivator : el.value;
  closePanel();
  nextTick(() => target?.focus());
}

// ---------- 键盘 ----------
function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && open.value && !e.defaultPrevented) {
    dismissPanel();
    return;
  }
  // 方向键移动（聚焦在点子上时）
  if (document.activeElement !== el.value) return;
  const step = e.shiftKey ? 32 : 12;
  let handled = true;
  if (e.key === 'ArrowLeft') pos.value = clampPos(pos.value.x - step, pos.value.y);
  else if (e.key === 'ArrowRight') pos.value = clampPos(pos.value.x + step, pos.value.y);
  else if (e.key === 'ArrowUp') pos.value = clampPos(pos.value.x, pos.value.y - step);
  else if (e.key === 'ArrowDown') pos.value = clampPos(pos.value.x, pos.value.y + step);
  else if (e.key === 'Home') {
    e.preventDefault();
    setDock('bottom-right');
    return;
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    togglePanel();
    return;
  } else handled = false;
  if (handled) {
    e.preventDefault();
    store.prefs.petPos = { ...pos.value };
    store.persist();
  }
}

function setDock(dock: 'left' | 'right' | 'bottom-right') {
  store.setPref('petDock', dock);
  store.prefs.petPos = null;
  applyDock(dock);
  store.flush();
}

function hide() {
  store.setPref('petVisible', false);
  closePanel();
}

onMounted(() => {
  if (store.prefs.petPos) {
    pos.value = clampPos(store.prefs.petPos.x, store.prefs.petPos.y);
  } else {
    applyDock(store.prefs.petDock);
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
  window.addEventListener('keydown', onKeydown);
  window.addEventListener('xingban:open-diandian', openFromHome);
  document.addEventListener('click', onOutsideClick, true);
  document.addEventListener('visibilitychange', onVisibilityChange);
  // 首屏稳定后再做一次避让
  window.setTimeout(avoidControls, 400);
});

onBeforeUnmount(() => {
  stopVoice();
  window.removeEventListener('resize', onResize);
  window.removeEventListener('orientationchange', onResize);
  window.removeEventListener('keydown', onKeydown);
  window.removeEventListener('xingban:open-diandian', openFromHome);
  document.removeEventListener('click', onOutsideClick, true);
  document.removeEventListener('visibilitychange', onVisibilityChange);
});

// 换页时更新页面提示，已打开的聊天框仍留在原处。
watch(
  () => route.fullPath,
  () => {
    stopVoice();
    nextTick(() => window.setTimeout(avoidControls, 260));
  },
);

// 页面内容变化（例如展开图表）后重新避让
watch(open, (v) => {
  if (!v) nextTick(avoidControls);
});
watch([() => store.prefs.petPos, () => store.prefs.petDock], ([position, dock]) => {
  if (!position) {
    applyDock(dock);
    nextTick(avoidControls);
  }
});
watch(visible, (isVisible) => {
  if (isVisible) nextTick(avoidControls);
});

/** 位置 + 尺寸：CSS 与 JS 计算共用同一个实际像素值 */
const stylePos = computed(() => ({
  left: pos.value.x + 'px',
  top: pos.value.y + 'px',
  width: petPx.value + 'px',
  height: petPx.value + 'px',
}));

/** 随点点移动，聊天内容变化时外框尺寸不变。 */
const panelStyle = computed(() => {
  const { w, h } = viewport();
  const panel = placePetPanel(
    { ...pos.value, size: petPx.value },
    w,
    h,
    w <= 1000 ? MOBILE_BOTTOM_INSET : undefined,
  );
  return {
    left: panel.x + 'px',
    top: panel.y + 'px',
    width: panel.width + 'px',
    height: panel.height + 'px',
  };
});

/**
 * 对话状态由这里（稳定父级）持有（负责人复核 01 · 3）：
 * 关闭面板只是 v-if 卸载子组件，消息与未发送草稿仍保留在父级。
 */
type ModelMessage = { role: 'user' | 'assistant'; content: string };
interface Conversation {
  messages: ChatMsg[];
  draft: string;
  pending: boolean;
  notice: string;
  modelHistory: ModelMessage[];
  takingObservation: boolean;
}

function newConversation(): Conversation {
  return { messages: [], draft: '', pending: false, notice: '', modelHistory: [], takingObservation: false };
}

const conversations = reactive({ child: newConversation(), parent: newConversation() });
const chat = computed(() => conversations[guide.value.audience]);
const currentCue = computed(() => (activityCue.value?.path === route.fullPath ? activityCue.value : null));

let voiceReplyVersion = 0;
const {
  canListen,
  canSpeak,
  state: voiceState,
  speaking,
  notice: voiceNotice,
  toggleListening,
  cancelListening,
  play,
  stopSpeech,
} = usePetVoice(
  (text) => {
    if (open.value && visible.value) void sendChat(text, false, true);
  },
  () => store.prefs.volume,
);

function stopVoice() {
  voiceReplyVersion += 1;
  cancelListening();
  stopSpeech();
  voiceNotice.value = '';
}

function onVisibilityChange() {
  if (document.hidden) stopVoice();
}

watch(
  [open, visible],
  ([isOpen, isVisible]) => {
    if (!isOpen || !isVisible) stopVoice();
  },
  { flush: 'sync' },
);

function addChatMessage(session: Conversation, message: Omit<ChatMsg, 'id'>) {
  const id = (session.messages.at(-1)?.id ?? 0) + 1;
  session.messages.push({ ...message, id });
}

function addLocalReply(session: Conversation, reply: Reply, path: string, repeated?: ChatMsg) {
  const cue = currentCue.value;
  const showsPacking =
    session === conversations.child &&
    cue?.path === path &&
    cue.stepIndex != null &&
    cue.advancePacking &&
    (reply.intent === 'next-step' ||
      reply.intent === 'help' ||
      (reply.intent === 'repeat' &&
        repeated?.packingCard?.path === path &&
        repeated.packingCard.stepIndex === cue.stepIndex));
  const packingCard = showsPacking
    ? {
        path,
        stepIndex: cue.stepIndex!,
        title: cue.labels[cue.stepIndex!]?.includes('一件') ? '放一件东西进书包' : '把选好的东西放进书包',
      }
    : undefined;
  const text = packingCard ? '我把下一步给你看看。' : reply.text;
  addChatMessage(session, {
    who: 'pet',
    text,
    actions: packingCard ? undefined : reply.actions,
    sources: repeated?.sources,
    understood: reply.understood,
    packingCard,
  });
  if (reply.intent === 'rest' && route.fullPath === path) cue?.pause?.();
  return text;
}

async function sendChat(text: string, shortcut: boolean, spokenRequest = false) {
  const session = chat.value;
  if (session.pending && !shortcut) return;
  if (!spokenRequest) stopVoice();
  const version = voiceReplyVersion;
  function speakReply(replyText: string) {
    if (
      spokenRequest &&
      version === voiceReplyVersion &&
      session === chat.value &&
      open.value &&
      visible.value &&
      !document.hidden
    ) {
      play(replyText);
    }
  }
  const path = route.fullPath;
  const context = dialogContext.value;
  const repeat = /^(再说一遍|再说一次|没听清|重复一下)[。！!？?]*$/.test(text);
  const lastReply = repeat ? session.messages.filter((item) => item.who === 'pet').at(-1) : undefined;
  addChatMessage(session, { who: 'me', text });
  session.notice = '';
  if (session.takingObservation && !shortcut) {
    session.takingObservation = false;
    addChatMessage(session, { who: 'pet', text, observationDraft: true });
    speakReply('草稿放在这里了，你可以打开看看再保存。');
    return;
  }
  if (
    session === conversations.parent &&
    /^(?:点点[，, ]*)?(?:帮我)?记下刚才发生的事[。！!？?]*$/.test(text)
  ) {
    beginObservation();
    return;
  }
  const reply = repeat
    ? repeatReply(lastReply ?? null)
    : shortcut
      ? localReply(text, context)
      : basicPetReply(text, context);
  if (reply) {
    speakReply(addLocalReply(session, reply, path, lastReply));
    return;
  }

  session.pending = true;
  // 只发送这一端与模型成功聊过的内容，不带站内活动、观察草稿和另一端的对话。
  const messages: ModelMessage[] = [...session.modelHistory, { role: 'user', content: text }];
  try {
    const response = await fetch('/api/diandian/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
    });
    const result: {
      text?: string;
      code?: string;
      error?: string;
      usage?: ModelUsage;
      sources?: ChatSource[];
    } = await response.json();
    recordPetUsage(result?.usage);

    if (response.status === 503 && result?.code === 'NOT_CONFIGURED') {
      session.notice = '还没有填写 DeepSeek 密钥，这次使用站内问答。';
      const fallback = localReply(text, context);
      speakReply(addLocalReply(session, fallback, path));
      return;
    }
    if (!response.ok || typeof result?.text !== 'string' || !result.text.trim()) {
      session.notice = typeof result?.error === 'string' ? result.error : '点点这次没有收到回复。';
      return;
    }

    addChatMessage(session, { who: 'pet', text: result.text, sources: result.sources, understood: true });
    speakReply(result.text);
    const answer: ModelMessage = { role: 'assistant', content: result.text };
    session.modelHistory = [...messages, answer].slice(-6);
  } catch {
    session.notice = '点点暂时连不上对话服务，请检查本机星伴是否正常运行。';
  } finally {
    session.pending = false;
  }
}

function beginObservation() {
  const session = chat.value;
  if (session !== conversations.parent || session.pending || session.takingObservation) return;
  session.takingObservation = true;
  session.notice = '';
  addChatMessage(session, { who: 'pet', text: '刚才发生了什么？说一句就行，我先放进观察草稿。' });
}

function findContent() {
  addChatMessage(chat.value, {
    who: 'pet',
    text: '你可以找活动，也可以打开现在的支持计划。',
    actions: [
      { label: '找活动', to: '/courses' },
      { label: '看支持计划', to: '/plan' },
    ],
  });
}

async function goToContent(to: string) {
  if (to === route.fullPath) {
    currentCue.value?.resume?.();
    dismissPanel();
    return;
  }
  try {
    await router.push(to);
  } catch {
    chat.value.notice = '这个页面暂时打不开，可以稍后再试。';
  }
}

async function openObservationDraft(note: string) {
  if (chat.value !== conversations.parent) return;
  try {
    if (route.name !== 'record-new') await router.push({ name: 'record-new' });
    if (route.name === 'record-new') {
      petObservationDraft.value = { note };
      dismissPanel();
    }
  } catch {
    conversations.parent.notice = '观察表单暂时打不开，草稿还在对话里。';
  }
}

async function choosePackingAction(id: number, choice: 'done' | 'rest') {
  const session = conversations.child;
  const card = session.messages.find((message) => message.id === id)?.packingCard;
  if (!card || card.completed) return;
  if (choice === 'rest') {
    void sendChat('歇一会儿', true);
    return;
  }
  const cue = currentCue.value;
  if (cue?.path !== card.path || cue.stepIndex !== card.stepIndex || !cue.advancePacking) {
    addChatMessage(session, { who: 'pet', text: '先回到正在做的活动，我再陪你看这一步。' });
    return;
  }
  card.completed = true;
  addChatMessage(session, { who: 'me', text: '我放好了' });
  cue.advancePacking();
  await nextTick();
  const nextCue = currentCue.value;
  const nextLabel =
    nextCue?.path === card.path && nextCue.stepIndex != null ? nextCue.labels[nextCue.stepIndex] : undefined;
  addChatMessage(session, {
    who: 'pet',
    text: nextLabel ? `好，接下来一起「${nextLabel}」。` : '好，这次活动到这里。',
  });
}

/** 从当前路由与计划组装对话上下文，不凭空猜"第几步" */
const dialogContext = computed<DialogContext>(() => {
  const path = route.path;
  const name = String(route.name || '');
  const requestedGoal = route.query.goalId || route.params.goalId;
  const requestedVersion = Number(route.query.planVersion);
  const plan =
    requestedVersion > 0 && Number.isInteger(requestedVersion)
      ? store.planForVersion(requestedVersion)
      : store.plan;
  let goal = plan?.goals.find((item) => item.id === requestedGoal);
  if (!goal && name === 'home') goal = store.plan.goals.find((item) => item.state === 'active');
  const requestedCode = route.params.code || route.query.activity || goal?.activityCodes[0];
  const card = typeof requestedCode === 'string' ? cardByCode(requestedCode) : undefined;
  const cue = currentCue.value;
  const bound = goal && card && goal.activityCodes.includes(card.code);
  let reportKind: DialogContext['reportKind'];
  if (name === 'r1') reportKind = 'R1';
  else if (name === 'r2') reportKind = 'R2';
  else if (name === 'r3') reportKind = 'R3';
  return {
    routeName: name,
    routePath: path,
    currentActivityPath: cue?.path,
    activityCode: card?.code,
    goalId: bound ? goal?.id : undefined,
    planVersion: bound ? plan?.version : null,
    stepLabels:
      cue?.labels ||
      (card?.media === 'packing' && bound ? plan?.packingSteps : card?.steps.map((item) => item.title)),
    stepIndex: cue?.stepIndex ?? null,
    reportKind,
    observationDates: store.observations.map((item) => item.observedAt),
  };
});

// 尺寸档位变化后：重新 clamp，避免大档位跑出视口或被旧位置卡住
watch(sizeKey, () => {
  nextTick(() => {
    const saved = store.prefs.petPos;
    if (saved) pos.value = clampPos(saved.x, saved.y);
    else applyDock(store.prefs.petDock);
    avoidControls();
    store.flush();
  });
});
</script>

<template>
  <div v-if="visible" ref="rootEl" data-pet-own>
    <!-- 小星星本体 -->
    <button
      ref="el"
      type="button"
      class="pet"
      :class="{ dragging, open, reduced: reduceMotion }"
      :style="stylePos"
      :aria-label="open ? '收起点点面板' : '打开点点面板；可用方向键移动，Home 复位'"
      :aria-expanded="open"
      aria-haspopup="dialog"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerCancel"
      @lostpointercapture="onPointerCancel"
      @click="onClick"
    >
      <span class="pet-star" aria-hidden="true">
        <img :src="STAR_SRC" alt="" draggable="false" decoding="async" />
      </span>
    </button>

    <div
      v-if="open"
      ref="panelEl"
      class="pet-panel"
      role="dialog"
      aria-labelledby="pet-panel-title"
      tabindex="-1"
      data-pet-avoid
      :style="panelStyle"
    >
      <header
        class="pet-panel-head"
        @pointerdown="onPointerDown($event, false)"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerCancel"
        @lostpointercapture="onPointerCancel"
      >
        <h2 id="pet-panel-title">点点</h2>
        <button
          type="button"
          class="pet-close ghost"
          aria-label="收起面板"
          @pointerdown.stop
          @click="dismissPanel"
        >
          收起
        </button>
      </header>

      <PetChat
        :key="guide.audience"
        :guide="guide"
        :messages="chat.messages"
        :draft="chat.draft"
        :pending="chat.pending"
        :notice="chat.notice"
        :taking-observation="chat.takingObservation"
        :can-listen="canListen"
        :can-speak="canSpeak"
        :voice-state="voiceState"
        :voice-notice="voiceNotice"
        :speaking="speaking"
        @update:draft="chat.draft = $event"
        @send="sendChat"
        @toggle-listen="toggleListening"
        @play="play"
        @stop-speaking="stopSpeech"
        @navigate="goToContent"
        @begin-observation="beginObservation"
        @cancel-observation="chat.takingObservation = false"
        @find-content="findContent"
        @open-observation="openObservationDraft"
        @packing-choice="choosePackingAction"
      />

      <footer class="pet-foot">
        <button type="button" class="pet-hide ghost" @click="hide">隐藏点点</button>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.pet {
  position: fixed;
  z-index: 152;
  /* 宽高由 :style 绑定 petPx 提供，与 JS 的 clamp/避让共用同一数值 */
  min-height: 0;
  padding: 0;
  border-radius: 50%;
  border: none;
  background: transparent;
  display: grid;
  place-items: center;
  cursor: grab;
  touch-action: none;
  filter: drop-shadow(0 3px 8px rgba(71, 58, 49, 0.16));
  transition: transform var(--t-fast);
  user-select: none;
}
.pet:focus-visible {
  box-shadow: var(--focus);
  border-radius: 50%;
}
.pet.dragging {
  cursor: grabbing;
  transform: scale(1.06);
}
.pet.open {
  transform: scale(0.94);
}
.pet-star {
  display: grid;
  place-items: center;
  pointer-events: none;
  /* 撑满按钮，让图片随尺寸档位实际放大，而不只是按钮空白变大 */
  width: 100%;
  height: 100%;
}
.pet-star img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  user-select: none;
  -webkit-user-drag: none;
}

/* 待机：每 6 秒一轮极轻微起伏；减少动作时完全静止 */
.pet:not(.dragging):not(.open) .pet-star {
  animation: petIdle 6s ease-in-out infinite;
}
.pet.reduced .pet-star {
  animation: none;
}
@media (prefers-reduced-motion: reduce) {
  .pet .pet-star {
    animation: none !important;
  }
}
@keyframes petIdle {
  0%,
  88%,
  100% {
    transform: translateY(0);
  }
  94% {
    transform: translateY(-2.5px);
  }
}

.pet-panel {
  position: fixed;
  z-index: 160;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  color: var(--fg);
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 24px;
  box-shadow: var(--shadow-2);
  padding: 7px 13px 4px;
}

/* R17：打印时彻底隐藏整只点点与面板，不依赖它恰好落在纸张外 */
@media print {
  .pet,
  .pet-panel {
    display: none !important;
    visibility: hidden !important;
    opacity: 0 !important;
  }
}
@media (max-width: 1000px) {
  /* 位于窄屏时为对话多留一点横向空间 */
  .pet-panel {
    padding-inline: var(--sp-3);
  }
}

.pet-panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--sp-3);
  margin-bottom: 2px;
  flex: none;
  cursor: grab;
  touch-action: none;
  user-select: none;
}
.pet-panel-head h2 {
  font-size: 18px;
  margin: 0;
}
.pet-close,
.pet-hide {
  min-height: 44px;
  padding: 0 8px;
  flex: none;
  font-size: var(--fs-xs);
  color: var(--muted);
}
.pet-foot {
  display: flex;
  justify-content: flex-end;
  flex: none;
  margin-top: 3px;
  border-top: 1px solid var(--border);
}
.pet-hide {
  min-height: 32px;
}
@media (pointer: coarse) {
  .pet-hide {
    min-height: 44px;
  }
}
</style>
