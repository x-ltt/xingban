<script setup lang="ts">
/**
 * 点点对话框（第二批三·C）。
 *
 * - 可输入任意文字；空输入有提示，不发送；
 * - Enter 发送，Shift+Enter 换行；输入法组合期间回车不误发；
 * - 消息与草稿由**稳定父级**持有（props.messages / v-model:draft），
 *   关闭面板再打开不会丢（负责人复核 01 · 3）；
 * - 由父级发起问答，收起面板时仍能收下正在等的回复。
 */
import { computed, nextTick, ref, watch } from 'vue';
import type { ChatMsg } from '../../lib/chatTypes';
import type { PetGuide } from '../../lib/petContext';
import Icon from '../../ui/Icon.vue';

const props = defineProps<{
  guide: PetGuide;
  messages: ChatMsg[];
  draft: string;
  pending: boolean;
  notice: string;
  takingObservation: boolean;
  canListen: boolean;
  canSpeak: boolean;
  voiceState: 'idle' | 'listening' | 'processing';
  voiceNotice: string;
  speaking: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:draft', v: string): void;
  (e: 'send', text: string, shortcut: boolean): void;
  (e: 'navigate', to: string): void;
  (e: 'begin-observation'): void;
  (e: 'cancel-observation'): void;
  (e: 'find-content'): void;
  (e: 'open-observation', note: string): void;
  (e: 'packing-choice', id: number, choice: 'done' | 'rest'): void;
  (e: 'toggle-listen'): void;
  (e: 'play', text: string): void;
  (e: 'stop-speaking'): void;
}>();

const composing = ref(false);
const emptyHint = ref(false);
const listEl = ref<HTMLElement | null>(null);
const latestReply = computed(() => props.messages.filter((message) => message.who === 'pet').at(-1));
const micLabel = computed(() => {
  if (props.voiceState === 'processing') return '听写中';
  return props.voiceState === 'listening' ? '说完了，发给点点' : '用麦克风说话';
});
const status = computed(() => {
  if (props.voiceState === 'listening') return '点点在听。说完可以点小方块。';
  if (props.voiceState === 'processing') return '点点在听写…';
  if (props.pending) return '点点正在回复…';
  return props.voiceNotice || props.notice;
});

const placeholder = computed(() =>
  props.takingObservation
    ? '说说刚才发生了什么'
    : props.guide.audience === 'child'
      ? '跟点点说一句'
      : '问活动或记一件事',
);

function scrollToBottom() {
  nextTick(() => {
    if (listEl.value) listEl.value.scrollTop = listEl.value.scrollHeight;
  });
}

function send(text?: string) {
  const shortcut = text !== undefined;
  if (!shortcut && props.pending) return;
  const raw = (text ?? props.draft).trim();
  if (!raw) {
    emptyHint.value = true;
    return;
  }
  emptyHint.value = false;
  if (!shortcut) emit('update:draft', '');
  emit('send', raw, shortcut);
}

function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Enter') return;
  if (composing.value || (e as KeyboardEvent & { isComposing?: boolean }).isComposing) return;
  if (e.shiftKey) return;
  e.preventDefault();
  send();
}

function onInput(e: Event) {
  emit('update:draft', (e.target as HTMLTextAreaElement).value);
}

watch(
  () => props.draft,
  (v) => {
    if (v.trim()) emptyHint.value = false;
  },
);
watch(
  [() => props.messages.length, status, emptyHint],
  ([count, hint, empty]) => {
    if (count || hint || empty) scrollToBottom();
  },
  { immediate: true },
);
</script>

<template>
  <div class="chat">
    <div ref="listEl" class="msg-list" role="log" aria-live="polite" aria-label="和点点的对话">
      <section
        v-if="!messages.length && guide.audience === 'child'"
        class="welcome-child"
        aria-label="儿童端点点"
      >
        <img class="welcome-star" src="/media/diandian-star.webp" alt="" draggable="false" />
        <p class="welcome-greeting">{{ guide.lead }}</p>
        <div class="child-choices">
          <button type="button" class="child-choice" @click="send('一起玩')">
            <span class="choice-illustration blocks" aria-hidden="true"></span>一起玩
          </button>
          <button type="button" class="child-choice" @click="send('歇一会儿')">
            <span class="choice-illustration cushion" aria-hidden="true"></span>歇一会儿
          </button>
        </div>
      </section>
      <section v-else-if="!messages.length" class="welcome-parent" aria-label="家长端点点">
        <p class="parent-intro"><strong>你好呀，我是点点</strong>，你的日常小帮手。</p>
        <div class="parent-greeting">
          <img src="/media/diandian-star.webp" alt="" draggable="false" />
          <p>{{ guide.lead }}</p>
        </div>
        <div v-if="guide.activity" class="current-activity">
          <strong>{{ guide.activity.title }}</strong>
          <p v-if="guide.activity.step">做到「{{ guide.activity.step }}」</p>
          <button
            type="button"
            class="primary current-action"
            @click="emit('navigate', guide.activity.action.to)"
          >
            {{ guide.activity.action.label }}
          </button>
        </div>
        <button type="button" class="parent-action" @click="emit('begin-observation')">
          <Icon name="record" :size="16" />记下刚才发生的事<span class="chevron" aria-hidden="true"></span>
        </button>
        <button type="button" class="parent-action" @click="emit('find-content')">
          <Icon name="course" :size="16" />找活动或支持计划<span class="chevron" aria-hidden="true"></span>
        </button>
      </section>
      <div v-for="m in messages" :key="m.id" class="msg" :class="[m.who, { illustrated: m.packingCard }]">
        <template v-if="m.packingCard">
          <div class="packing-lead">
            <span class="packing-star" aria-hidden="true"></span>
            <p class="bubble">{{ m.text }}</p>
          </div>
          <div class="packing-card">
            <div class="packing-bag" role="img" aria-label="绿色书包"></div>
            <p class="packing-title">{{ m.packingCard.title }}</p>
            <div class="packing-actions">
              <button
                type="button"
                class="primary"
                :disabled="m.packingCard.completed"
                @click="emit('packing-choice', m.id, 'done')"
              >
                {{ m.packingCard.completed ? '已放好' : '我放好了' }}
              </button>
              <button
                type="button"
                :disabled="m.packingCard.completed"
                @click="emit('packing-choice', m.id, 'rest')"
              >
                我想歇一会儿
              </button>
            </div>
          </div>
        </template>
        <div v-else-if="m.observationDraft" class="observation-card">
          <strong>观察记录草稿</strong>
          <p>{{ m.text }}</p>
          <button type="button" class="mini" @click="emit('open-observation', m.text)">打开草稿核对</button>
        </div>
        <div v-else class="bubble">{{ m.text }}</div>
        <div v-if="m.actions && m.actions.length" class="msg-actions">
          <button
            v-for="(a, i) in m.actions"
            :key="i"
            type="button"
            class="mini"
            @click="emit('navigate', a.to)"
          >
            {{ a.label }}
          </button>
        </div>
        <div v-if="m.sources?.length" class="msg-sources">
          <span>来源</span>
          <ul>
            <li v-for="source in m.sources" :key="source.url">
              <a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.title }}</a>
            </li>
          </ul>
        </div>
        <button
          v-if="canSpeak && !m.packingCard && m.id === latestReply?.id"
          type="button"
          class="mini"
          :disabled="voiceState !== 'idle'"
          @click="speaking ? emit('stop-speaking') : emit('play', m.text)"
        >
          {{ speaking ? '停止朗读' : '听回复' }}
        </button>
      </div>
      <p v-if="emptyHint" class="empty-hint" role="status">先输入一句话，再发送。</p>
      <p v-if="status" class="chat-status small muted" role="status">{{ status }}</p>
    </div>

    <div class="composer">
      <div v-if="takingObservation" class="observation-mode">
        <span>正在写观察草稿</span>
        <button type="button" class="ghost" @click="emit('cancel-observation')">取消</button>
      </div>
      <div class="input-row">
        <label class="visually-hidden" for="pet-chat-input">{{ placeholder }}</label>
        <textarea
          id="pet-chat-input"
          :value="draft"
          rows="1"
          maxlength="2000"
          :placeholder="placeholder"
          @input="onInput"
          @keydown="onKeydown"
          @compositionstart="composing = true"
          @compositionend="composing = false"
        ></textarea>
        <span v-if="canListen" id="pet-voice-help" class="visually-hidden">点一下说话，说完会自动发送。</span>
        <button
          v-if="canListen"
          type="button"
          class="mic"
          :class="{ listening: voiceState === 'listening' }"
          :disabled="pending || voiceState === 'processing'"
          :aria-label="micLabel"
          :title="micLabel"
          aria-describedby="pet-voice-help"
          @click="emit('toggle-listen')"
        >
          <Icon :name="voiceState === 'listening' ? 'stop' : 'mic'" :size="18" />
        </button>
        <button type="button" class="primary send" :disabled="pending || !draft.trim()" @click="send()">
          发送
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chat {
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  flex: 1;
  gap: 5px;
  min-height: 0;
  min-width: 0;
}

.msg-list {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-color: var(--border-strong) transparent;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 3px 1px;
}

.welcome-child,
.welcome-parent {
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  gap: 7px;
}
.welcome-child {
  justify-content: center;
  align-items: center;
  text-align: center;
  gap: 9px;
  padding-block: 4px;
}
.welcome-star {
  width: 120px;
  height: 120px;
  object-fit: contain;
  filter: drop-shadow(0 7px 5px #a7772c22);
}
.welcome-greeting {
  color: var(--fg);
  font-size: 15px;
  font-weight: 700;
  margin: 0;
}
.child-choices {
  display: flex;
  justify-content: center;
  gap: 13px;
  width: 100%;
}
.child-choice {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 3px;
  min-height: 72px;
  min-width: 90px;
  padding: 3px 6px;
  border: 0;
  border-radius: 26px;
  background: transparent;
  color: var(--fg);
  font-weight: 700;
  font-size: var(--fs-sm);
}
.child-choice:hover {
  background: var(--bg-sunk);
}
.choice-illustration {
  display: block;
  position: relative;
  width: 68px;
  height: 43px;
  border-radius: 50%;
  background: radial-gradient(ellipse at 50% 63%, #f2ddac77 5%, #f5e7c877 43%, #fff8e000 70%);
}
.choice-illustration::before,
.choice-illustration::after {
  position: absolute;
  content: '';
}
.blocks::before {
  left: 13px;
  top: 15px;
  width: 24px;
  height: 23px;
  border-radius: 7px;
  background: linear-gradient(135deg, #eac27b, #ddaa62);
  box-shadow:
    inset 1px 2px 4px #fff4cc,
    0 2px 3px #7c67374d;
  transform: rotate(-13deg);
}
.blocks::after {
  right: 12px;
  top: 5px;
  width: 25px;
  height: 25px;
  border-radius: 8px;
  background: linear-gradient(138deg, #b4d1b6, #81ac95);
  box-shadow:
    inset 1px 2px 4px #eaf7d7,
    0 2px 4px #546f4c4d;
  transform: rotate(14deg);
}
.cushion::before {
  left: 10px;
  top: 9px;
  width: 48px;
  height: 26px;
  border-radius: 36% 35% 37% 40%;
  background: radial-gradient(ellipse at 50% 17%, #ffedbc 18%, #e6bf87 70%, #d5aa78);
  box-shadow:
    inset 0 2px 5px #fff7db,
    0 4px 6px #977b4a57;
  transform: rotate(-9deg);
}
.cushion::after {
  left: 19px;
  top: 13px;
  width: 29px;
  height: 18px;
  border-radius: 42%;
  border-bottom: 1px dashed #b794605b;
  transform: rotate(-8deg);
}
.parent-intro {
  margin: 0;
  padding: 3px var(--sp-1);
  font-size: var(--fs-sm);
  line-height: 1.45;
  color: var(--fg-soft);
}
.parent-intro strong {
  color: var(--fg);
  font-weight: 600;
}
.parent-greeting {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: var(--fs-sm);
}
.parent-greeting img {
  width: 60px;
  height: 60px;
  object-fit: contain;
  flex: none;
}
.parent-greeting p {
  margin: 0;
}
.current-activity,
.observation-card {
  padding: 9px 11px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--primary-tint);
}
.current-activity strong {
  display: block;
}
.current-activity p,
.observation-card p {
  margin: 3px 0;
  color: var(--muted);
  font-size: var(--fs-sm);
}
.current-action {
  margin-top: 4px;
  padding: 4px 9px;
  min-height: 35px;
  font-size: var(--fs-xs);
}
.parent-action {
  display: flex;
  align-items: center;
  gap: 7px;
  border: 0;
  border-top: 1px solid var(--border);
  border-radius: 0;
  padding: 5px 7px;
  text-align: left;
  background: transparent;
  color: var(--fg);
  font-size: var(--fs-sm);
  min-height: 40px;
}
.parent-action:hover {
  background: var(--bg-sunk);
}
.chevron {
  margin-left: auto;
  width: 6px;
  height: 6px;
  border-right: 1px solid;
  border-top: 1px solid;
  transform: rotate(45deg);
}

.msg {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 4px;
  max-width: 94%;
  min-width: 0;
}
.msg.me {
  align-self: flex-end;
  align-items: flex-end;
}
.msg.pet {
  align-self: flex-start;
  align-items: flex-start;
}

.bubble {
  margin: 0;
  padding: 6px 9px;
  border-radius: 12px;
  font-size: var(--fs-sm);
  line-height: 1.55;
  background: var(--card);
  color: var(--fg);
  border: 1px solid var(--border);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  max-width: 100%;
}
.msg.me .bubble {
  background: var(--accent);
  border-color: var(--accent);
}
.msg.illustrated {
  width: 100%;
  max-width: 100%;
  margin-top: 3px;
  gap: 2px;
}
.packing-lead {
  width: 100%;
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  min-height: 44px;
  padding-left: 90px;
}
.packing-star,
.packing-bag {
  background-image: url('/media/diandian-packing-card.png');
  background-size: 200% 100%;
  background-repeat: no-repeat;
}
.packing-star {
  position: absolute;
  width: 100px;
  height: 100px;
  bottom: -21px;
  left: -4px;
  background-position: left center;
  pointer-events: none;
}
.packing-card {
  width: 100%;
  padding: 4px 9px 8px;
  border-radius: 16px;
  border: 1px solid var(--border);
  background: var(--bg);
  text-align: center;
}
.packing-bag {
  width: 108px;
  height: 108px;
  margin: 0 auto;
  background-position: right center;
}
.packing-title {
  margin: 1px 0 6px;
  font-size: 16px;
  font-weight: 750;
}
.packing-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.packing-actions button {
  flex: 1 1 auto;
  min-height: 36px;
  padding: 4px 7px;
  font-size: var(--fs-xs);
}
.observation-card p {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.msg-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 6px;
}
.mini {
  min-height: 44px;
  padding: 4px 10px;
  font-size: var(--fs-xs);
  border-radius: 999px;
  border-color: transparent;
  background: var(--primary-tint);
  color: var(--primary-strong);
}

.msg-sources {
  font-size: var(--fs-xs);
  color: var(--fg-soft);
  max-width: 100%;
  overflow-wrap: anywhere;
}
.msg-sources ul {
  margin: 2px 0 0;
  padding-left: 18px;
}
.msg-sources a {
  display: inline-block;
  padding-block: 5px;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.msg-sources a:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}

.composer {
  min-width: 0;
}
.observation-mode {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--fs-xs);
  color: var(--muted);
}
.observation-mode button {
  padding: 2px 6px;
  min-height: 34px;
}
.input-row {
  display: flex;
  gap: 5px;
  align-items: flex-end;
  min-width: 0;
}
.input-row textarea {
  flex: 1;
  min-width: 0;
  min-height: 40px;
  max-height: 88px;
  padding: 7px 8px;
  font-size: var(--fs-sm);
  line-height: 1.4;
  resize: none;
  background: var(--card);
}
.chat:has(.welcome-parent) .input-row textarea:focus-visible {
  border-color: var(--primary);
  box-shadow: 0 0 0 1px var(--primary);
}
.input-row textarea::placeholder {
  color: var(--muted);
  opacity: 1;
}
.mic {
  display: grid;
  place-items: center;
  width: 36px;
  min-height: 40px;
  padding: 0;
  flex: none;
  color: var(--primary-strong);
  border-radius: var(--r-sm);
}
.mic.listening {
  background: var(--primary-tint);
  border-color: var(--primary-line);
}
.send {
  min-height: 40px;
  padding: 6px 8px;
  flex: none;
}

.empty-hint {
  font-size: var(--fs-xs);
  color: var(--danger);
  margin: 0;
}
.empty-hint,
.chat-status {
  flex: none;
}
.chat-status {
  margin: 0;
  color: var(--muted);
  overflow-wrap: anywhere;
}
@media (pointer: coarse) {
  .input-row textarea,
  .mic,
  .send,
  .packing-actions button,
  .parent-action,
  .current-action,
  .observation-mode button {
    min-height: 44px;
  }
  .mic {
    width: 44px;
  }
}
</style>
