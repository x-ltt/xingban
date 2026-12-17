<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { computed, nextTick, onBeforeUnmount, reactive, ref } from 'vue';
import { RouterLink } from 'vue-router';
import {
  TOWN_ACTIVITIES,
  townActivity,
  townSupportPhrases,
  type TownCard,
  type TownObservation,
} from '../data/town';
import { useDemo } from '../stores/demo';
import Panel from '../ui/Panel.vue';
import RoutineSequence from '../components/town/RoutineSequence.vue';
import TownCardPrint from '../components/town/TownCardPrint.vue';

const store = useDemo();
const supportDraft = reactive({ ...store.town.support });
const recommendation = ref(store.town.recommended);
const feedback = reactive({ support: '', recommendation: '', invitation: '', observation: '' });
const failed = reactive({ support: false, recommendation: false, invitation: false, observation: false });
type FeedbackKind = keyof typeof feedback;

const savedSupport = computed(() => store.town.support);
const savedPhrase = computed(() => {
  const choices = townSupportPhrases(savedSupport.value);
  return choices[store.town.supportPhrase] ?? choices.directions;
});
const savedRecommendation = computed(() => townActivity(store.town.recommended));
const sharedCards = computed(() =>
  store.town.cards
    .filter((card) => card.shared)
    .slice()
    .reverse(),
);
const activeCardId = ref('');
const activeCard = computed(
  () => sharedCards.value.find((card) => card.id === activeCardId.value) ?? sharedCards.value[0],
);
const activeActivity = computed(() =>
  activeCard.value ? townActivity(activeCard.value.activityId) : undefined,
);

function showResult(area: FeedbackKind, saved: boolean, message: string) {
  failed[area] = !saved;
  feedback[area] = saved ? message : store.saveState.error || '这次没有保存成功，可以再试一次。';
}

function saveSupport() {
  const contact = supportDraft.contact.trim();
  if (!contact) {
    failed.support = true;
    feedback.support = '填写孩子在现场可以找谁。';
    return;
  }
  const saved = store.saveTown({
    support: {
      destination: supportDraft.destination.trim(),
      contact,
      timing: supportDraft.timing.trim(),
      visible: supportDraft.visible,
    },
  });
  showResult(
    'support',
    saved,
    supportDraft.visible ? '孩子现在可以在首页看到这条提示。' : '现场提示已保存。',
  );
}

function saveRecommendation() {
  if (recommendation.value && !townActivity(recommendation.value)) {
    failed.recommendation = true;
    feedback.recommendation = '请重新选一项活动。';
    return;
  }
  const saved = store.saveTown({ recommended: recommendation.value });
  showResult('recommendation', saved, recommendation.value ? '推荐已放到孩子首页。' : '已取消推荐。');
}

function invite(card: TownCard) {
  const saved = store.saveTown({
    cards: store.town.cards.map((item) => (item.id === card.id ? { ...item, invited: true } : item)),
  });
  showResult('invitation', saved, '孩子可以在「我的卡片」里看到邀请。');
}

function stopPrint() {
  document.body.classList.remove('town-printing');
  window.removeEventListener('afterprint', stopPrint);
}

function printSupport() {
  if (!savedSupport.value.contact.trim()) return;
  document.body.classList.add('town-printing');
  window.addEventListener('afterprint', stopPrint, { once: true });
  window.print();
}

onBeforeUnmount(stopPrint);

function today() {
  const date = new Date();
  const values = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  return values.map((value) => String(value).padStart(2, '0')).join('-');
}

const usedOptions = [
  '孩子自己找到了信息',
  '孩子自己出示了卡',
  '提醒后用上了',
  '我们一起用的',
  '孩子用了别的办法',
  '这次没有用上',
];
const observation = reactive({ source: '', observedAt: today(), support: '', note: '' });
const sourceSelect = ref<HTMLSelectElement | null>(null);
const observationCard = computed(() => sharedCards.value.find((card) => card.id === observation.source));
const observationPlaceholder = computed(() => {
  if (observationCard.value)
    return (
      townActivity(observationCard.value.activityId)?.placeInLife || '事发时孩子做了什么，身边的人怎么帮的？'
    );
  return '孩子怎么找到新地点？现场是谁、用什么方式帮的？';
});

function selectSource(id: string) {
  observation.source = id;
  void nextTick(() => sourceSelect.value?.focus());
}

function recordObservation() {
  const isLive = observation.source === 'live';
  const card = observationCard.value;
  const note = observation.note.trim();
  if ((!isLive && !card) || !observation.observedAt || !observation.support || !note) {
    failed.observation = true;
    feedback.observation = '选好记录来源和当时的情况，再写一句观察。';
    return;
  }

  const activityId = card?.activityId ?? 'sport';
  const activity = townActivity(activityId);
  const entry: TownObservation = {
    id: 'town-obs-' + crypto.randomUUID(),
    cardId: card?.id ?? null,
    activityId,
    title: isLive ? '体育课现场提示' : (activity?.title ?? '孩子分享的卡片'),
    phrase: card?.phrase ?? savedPhrase.value,
    note,
    observedAt: observation.observedAt,
    support: observation.support,
    ...(isLive ? { destination: savedSupport.value.destination, contact: savedSupport.value.contact } : {}),
  };
  const saved = store.saveTown({ observations: [...store.town.observations, entry] });
  showResult('observation', saved, '已存入生活记录，回顾报告也可查看。');
  if (saved) {
    observation.support = '';
    observation.note = '';
  }
}
</script>

<template>
  <div class="page-head town-family-head">
    <div>
      <BackButton to="/plan">回孩子的支持计划</BackButton>
      <h1>小城家长辅助</h1>
      <p class="muted">给孩子准备需要的信息，看看他选了什么办法，再记下现场发生的事。</p>
    </div>
    <RouterLink class="btn" to="/child-space">打开儿童端</RouterLink>
  </div>

  <Panel id="town-field-note" title="现场提示牌" description="填上已经确认的信息，再把提示放到儿童首页。">
    <div class="town-support-grid">
      <form class="town-form" @submit.prevent="saveSupport">
        <div class="town-fields">
          <div>
            <label for="town-destination">去哪里</label>
            <input
              id="town-destination"
              v-model="supportDraft.destination"
              maxlength="30"
              placeholder="例如一楼活动室"
            />
          </div>
          <div>
            <label for="town-contact">找谁问</label>
            <input id="town-contact" v-model="supportDraft.contact" maxlength="30" required />
          </div>
          <div>
            <label for="town-timing">什么时候用</label>
            <input
              id="town-timing"
              v-model="supportDraft.timing"
              maxlength="30"
              placeholder="例如周五第 3 节课"
            />
          </div>
        </div>
        <label class="town-checkbox"
          ><input v-model="supportDraft.visible" type="checkbox" /> 在儿童端显示这条提示</label
        >
        <div class="row">
          <button type="submit" class="primary">保存现场提示</button>
          <button type="button" :disabled="!savedSupport.contact.trim()" @click="printSupport">
            打印已保存的纸卡
          </button>
        </div>
        <p v-if="feedback.support" :class="['small', failed.support ? 'town-error' : 'muted']" role="status">
          {{ feedback.support }}
        </p>
      </form>

      <div class="town-preview">
        <div class="row between">
          <strong>体育课换地方了</strong>
          <span class="small">{{ savedSupport.visible ? '已放到儿童首页' : '提示预览' }}</span>
        </div>
        <dl>
          <dt>去哪里</dt>
          <dd>{{ savedSupport.destination || '先问体育课在哪里上' }}</dd>
          <dt>找谁问</dt>
          <dd>{{ savedSupport.contact || '可以在这里填写' }}</dd>
          <template v-if="savedSupport.timing"
            ><dt>什么时候用</dt>
            <dd>{{ savedSupport.timing }}</dd></template
          >
        </dl>
        <p class="town-phrase">{{ savedPhrase }}</p>
        <div class="row town-preview-actions">
          <RouterLink class="btn small" to="/child-space/now">看儿童端</RouterLink>
          <button class="small" type="button" @click="selectSource('live')">记一次现场使用</button>
        </div>
      </div>
    </div>
  </Panel>

  <Panel id="town-recommend" title="推荐一项小城活动" description="选中的活动会出现在孩子首页。">
    <form class="town-form town-form-compact" @submit.prevent="saveRecommendation">
      <label for="town-recommendation">想推荐的活动</label>
      <div class="town-recommend">
        <select id="town-recommendation" v-model="recommendation">
          <option value="">暂时不推荐活动</option>
          <option v-for="activity in TOWN_ACTIVITIES" :key="activity.id" :value="activity.id">
            {{ activity.title }}
          </option>
        </select>
        <button class="primary" type="submit">保存推荐</button>
      </div>
      <p v-if="savedRecommendation" class="small">当前推荐 · {{ savedRecommendation.title }}</p>
      <p
        v-if="feedback.recommendation"
        :class="['small', failed.recommendation ? 'town-error' : 'muted']"
        role="status"
      >
        {{ feedback.recommendation }}
      </p>
    </form>
  </Panel>

  <Panel id="town-shared-cards" title="孩子分享的卡片">
    <template v-if="activeCard">
      <div v-if="sharedCards.length > 1" class="town-form town-form-compact">
        <label for="town-shares">选一张卡看看</label>
        <select
          id="town-shares"
          :value="activeCard.id"
          @change="
            activeCardId = ($event.target as HTMLSelectElement).value;
            feedback.invitation = '';
          "
        >
          <option v-for="card in sharedCards" :key="card.id" :value="card.id">{{ card.phrase }}</option>
        </select>
      </div>
      <div class="town-support-grid">
        <div class="town-preview town-shared">
          <strong>{{ activeActivity?.title ?? '孩子的卡片' }}</strong>
          <p class="town-phrase">{{ activeCard.phrase }}</p>
          <RoutineSequence
            v-if="activeCard.activityId === 'routine' && activeCard.items?.length"
            :items="activeCard.items"
          />
          <ul v-else-if="activeCard.items?.length" class="town-items">
            <li v-for="item in activeCard.items" :key="item">{{ item }}</li>
          </ul>
          <button type="button" @click="selectSource(activeCard.id)">记录这张卡怎么用的</button>
          <TownCardPrint :card="activeCard" />
        </div>
        <div class="town-coaching">
          <h3>和孩子一起试</h3>
          <p>{{ activeActivity?.coach || '照着孩子分享的卡试一次，等孩子决定怎么用。' }}</p>
          <p v-if="activeActivity?.cue" class="small">可以说「{{ activeActivity.cue }}」</p>
          <button type="button" :disabled="activeCard.invited" @click="invite(activeCard)">
            {{ activeCard.invited ? '陪练邀请已送到' : '给孩子留个陪练邀请' }}
          </button>
          <p
            v-if="feedback.invitation"
            :class="['small', failed.invitation ? 'town-error' : 'muted']"
            role="status"
          >
            {{ feedback.invitation }}
          </p>
        </div>
      </div>
    </template>
    <p v-else class="muted">孩子分享表达卡或书包清单后，这里会显示那张卡和对应的陪练办法。</p>
  </Panel>

  <Panel title="现场使用记录" description="记一件实际发生的事，之后可以回到生活记录和回顾报告查看。">
    <form class="town-form town-observation" @submit.prevent="recordObservation">
      <div class="town-fields">
        <div>
          <label for="town-observation-source">这次用了什么工具</label>
          <select id="town-observation-source" ref="sourceSelect" v-model="observation.source" required>
            <option value="" disabled>选择一张卡</option>
            <option value="live">体育课现场提示</option>
            <option v-for="card in sharedCards" :key="card.id" :value="card.id">{{ card.phrase }}</option>
          </select>
        </div>
        <div>
          <label for="town-observed-at">哪天发生的</label>
          <input id="town-observed-at" v-model="observation.observedAt" type="date" :max="today()" required />
        </div>
        <div>
          <label for="town-observation-status">当时的情况</label>
          <select id="town-observation-status" v-model="observation.support" required>
            <option value="" disabled>选一项</option>
            <option v-for="option in usedOptions" :key="option">{{ option }}</option>
          </select>
        </div>
      </div>
      <label for="town-observation-note">发生了什么</label>
      <textarea
        id="town-observation-note"
        v-model="observation.note"
        :placeholder="observationPlaceholder"
        rows="3"
        maxlength="280"
        required
      />
      <div class="row">
        <button class="primary" type="submit">保存到回顾</button>
        <RouterLink class="btn" to="/records">生活记录</RouterLink>
        <RouterLink class="btn" to="/records/report-r3?latest=1">回顾调整报告</RouterLink>
      </div>
      <p
        v-if="feedback.observation"
        :class="['small', failed.observation ? 'town-error' : 'muted']"
        role="status"
      >
        {{ feedback.observation }}
      </p>
    </form>
  </Panel>

  <Teleport to="body">
    <article class="town-paper" aria-hidden="true">
      <h1>体育课换地方了</h1>
      <p v-if="savedSupport.timing">{{ savedSupport.timing }}</p>
      <p>
        去哪里<br /><strong>{{ savedSupport.destination || '先问体育课在哪里上' }}</strong>
      </p>
      <p>
        找谁问<br /><strong>{{ savedSupport.contact }}</strong>
      </p>
      <p class="town-paper-phrase">{{ savedPhrase }}</p>
    </article>
  </Teleport>
</template>

<style scoped>
.town-family-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}
.town-family-head h1 {
  margin: 5px 0;
}
.town-support-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 0.9fr);
  gap: var(--sp-4);
  align-items: start;
}
.town-form {
  display: grid;
  gap: var(--sp-3);
}
.town-form label {
  display: block;
  font-weight: 650;
  margin-bottom: 4px;
}
.town-form input:not([type='checkbox']),
.town-form select,
.town-form textarea {
  width: 100%;
  min-height: 44px;
}
.town-form textarea {
  resize: vertical;
}
.town-fields {
  display: grid;
  gap: var(--sp-3);
}
.town-observation .town-fields {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.town-checkbox {
  display: flex !important;
  align-items: center;
  gap: 8px;
  min-height: 44px;
}
.town-checkbox input {
  width: 19px;
  height: 19px;
  accent-color: var(--primary);
}
.town-recommend {
  display: grid;
  grid-template-columns: minmax(0, 1fr) max-content;
  gap: 8px;
}
.town-form-compact {
  max-width: 600px;
}
.town-preview {
  color: var(--fg);
  background: var(--primary-tint);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  padding: var(--sp-4);
  overflow-wrap: anywhere;
}
.town-preview dl {
  margin: 8px 0;
}
.town-preview dt {
  color: var(--muted);
  font-size: var(--fs-sm);
  font-weight: 600;
}
.town-preview dd {
  margin: 0 0 5px;
  font-weight: 700;
}
.town-phrase {
  margin: 8px 0 12px;
  font-size: var(--fs-h3);
  font-weight: 700;
}
.town-shared {
  margin-top: 8px;
}
.town-items {
  margin: 0 0 14px;
  padding-left: 20px;
}
.town-coaching {
  padding-top: 10px;
}
.town-coaching h3 {
  margin-bottom: 5px;
}
.town-coaching button + p {
  margin-top: 7px;
}
.town-error {
  color: var(--danger);
}
@media (max-width: 670px) {
  .town-support-grid,
  .town-observation .town-fields {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 400px) {
  .town-recommend {
    grid-template-columns: 1fr;
  }
}
</style>

<style>
.town-paper {
  display: none;
}
@media print {
  body.town-printing > :not(.town-paper) {
    display: none !important;
  }
  body.town-printing > .town-paper {
    display: block;
    width: 94mm;
    padding: 7mm;
    border: 1px solid #555;
    color: #121212;
    break-inside: avoid;
  }
  .town-paper h1 {
    font-size: 18pt;
    margin-bottom: 5mm;
  }
  .town-paper strong {
    font-size: 19pt;
  }
  .town-paper .town-paper-phrase {
    font-size: 15pt;
    margin-top: 4mm;
  }
}
</style>
