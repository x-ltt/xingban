<script setup lang="ts">
import { computed, ref, watch, nextTick } from 'vue';
import type { FamilyData } from '../model';
import { cloneData } from '../data';
import SceneEditor from '../SceneEditor.vue';
import WorkReceipt from './WorkReceipt.vue';
import { archive, makeWork, type Work, type Photo, type Trip } from './works';
import {
  backdropFor,
  inspectJourney,
  fields,
  stepLine,
  stepOrder,
  backgrounds,
  neutral,
  sceneStyles,
  suggestions,
  type Field,
} from './journey';
import { cut } from './cut';

const props = defineProps<{ data: FamilyData | null; day: string }>();
const emit = defineEmits<{ open: [Work]; save: [Work]; remove: [Work] }>();
const library = computed(() =>
  archive(props.data)
    .filter((w) => !w.prompt)
    .reverse(),
);
const tab = ref<'new' | 'library'>('new');
const query = ref('');
const trip = ref<Trip>();
const photo = ref<Photo>();
const match = computed(() =>
  trip.value ? suggestions(props.data?.methods || [], trip.value, props.day) : [],
);
const tolerance = ref(68);
const detail = ref('');
const qr = ref('');
const printPhoto = ref(false);
const error = ref('');
const preview = ref<HTMLElement>();
const hasScene = computed(() => !!trip.value && trip.value.backdrop !== neutral);
const url = computed(() =>
  hasScene.value
    ? location.origin + import.meta.env.BASE_URL + '#/family/island?start=visit' + trip.value!.backdrop
    : '',
);
let request = 0;
watch(
  url,
  async (value) => {
    const generation = ++request;
    qr.value = '';
    if (!value) return;
    try {
      const { toDataURL } = await import('qrcode');
      const code = await toDataURL(value, { width: 260, margin: 4 });
      if (generation === request) qr.value = code;
    } catch {
      if (generation === request) qr.value = '';
    }
  },
  { immediate: true },
);
// Only generated rows follow the form. Moving a row moves its binding too.
const analysis = computed(() => inspectJourney(query.value));
const sourceText = ref('');
const stale = computed(() => sourceText.value !== query.value);
const linked = ref<(Field | null)[]>([]);
const manual = new Set<Field>();
const manualScene = ref(false);
const custom = ref(false);
const review = ref(false);
const previous = ref<ReturnType<typeof snapshot>>();
function snapshot() {
  return {
    trip: cloneData(trip.value!),
    photo: photo.value,
    print: printPhoto.value,
    source: sourceText.value,
    keys: linked.value.slice(),
    manual: [...manual],
    scene: manualScene.value,
    custom: custom.value,
  };
}
function restore() {
  const old = previous.value;
  if (!old) return;
  trip.value = old.trip;
  photo.value = old.photo;
  printPhoto.value = old.print;
  sourceText.value = query.value = old.source;
  linked.value = old.keys;
  manual.clear();
  old.manual.forEach((k) => manual.add(k));
  custom.value = old.custom;
  manualScene.value = old.scene;
  previous.value = undefined;
  review.value = false;
}
function prepare(blank = false) {
  if (trip.value) previous.value = snapshot();
  if (blank) query.value = '';
  sourceText.value = query.value;
  const facts = analysis.value.facts;
  const keys = stepOrder.filter((key) => facts[key]);
  linked.value = keys;
  manual.clear();
  manualScene.value = custom.value = review.value = false;
  trip.value = {
    ...facts,
    steps: keys.map((k) => stepLine(k, facts[k])),
    backdrop: backdropFor(facts.where),
  };
  photo.value = undefined;
  printPhoto.value = false;
  detail.value = error.value = '';
}
function edit(w: Work) {
  if (!w.trip) return;
  if (trip.value) previous.value = snapshot();
  sourceText.value = query.value = '';
  tab.value = 'new';
  trip.value = cloneData(w.trip);
  manual.clear();
  linked.value = trip.value.steps.map(
    (text) => stepOrder.find((k) => stepLine(k, w.trip![k]) === text) ?? null,
  );
  stepOrder.filter((k) => w.trip![k] && !linked.value.includes(k)).forEach((k) => manual.add(k));
  manualScene.value = custom.value = true;
  review.value = false;
  photo.value = w.photo ? cloneData(w.photo) : undefined;
  printPhoto.value = false;
  error.value = detail.value = '';
  void nextTick(() => preview.value?.scrollIntoView({ block: 'start' }));
}
function detach(i: number) {
  const key = linked.value[i];
  if (key) manual.add(key);
  linked.value[i] = null;
  custom.value = true;
}
function remove(i: number) {
  detach(i);
  linked.value.splice(i, 1);
  trip.value!.steps.splice(i, 1);
}
function update(key: Field, value: string) {
  const t = trip.value!;
  t[key] = value.trim();
  if (key === 'where' && !manualScene.value) t.backdrop = backdropFor(t.where);
  if (manual.has(key)) {
    review.value = true;
    return;
  }
  const i = linked.value.indexOf(key);
  const line = stepLine(key, t[key]);
  if (i >= 0) {
    if (line) t.steps[i] = line;
    else {
      t.steps.splice(i, 1);
      linked.value.splice(i, 1);
    }
  } else if (line) {
    if (t.steps.length >= 10) {
      review.value = true;
      return;
    }
    const next = linked.value.findIndex((k) => k && stepOrder.indexOf(k) > stepOrder.indexOf(key));
    const at = next < 0 ? t.steps.length : next;
    linked.value.splice(at, 0, key);
    t.steps.splice(at, 0, line);
  }
}
function move(i: number, by: number) {
  const s = trip.value!.steps;
  s.splice(i + by, 0, ...s.splice(i, 1));
  linked.value.splice(i + by, 0, ...linked.value.splice(i, 1));
  custom.value = true;
}
async function crop(i: number) {
  const image = photo.value,
    spot = image?.spots[i];
  if (!spot || !image) return;
  try {
    const result = await cut(image.src, spot.x, spot.y, tolerance.value);
    spot.cut = result.cut;
    detail.value = result.segmented ? '已按相近颜色取出，请检查边缘。' : '已截取局部，请检查画面。';
  } catch {
    detail.value = '无法提取，仍可以使用原图标记。';
  }
}
const valid = computed(
  () =>
    !review.value &&
    !stale.value &&
    trip.value?.steps.length &&
    trip.value.steps.every((x) => x.trim()) &&
    (!photo.value || photo.value.spots.length),
);
function confirm(action: 'save' | 'open') {
  if (!valid.value || !trip.value) return;
  const tripCopy = cloneData(trip.value);
  const item = makeWork(('预演 · ' + (tripCopy.where || tripCopy.steps[0])).slice(0, 120), {
    trip: tripCopy,
    photo: photo.value,
  });
  if (action === 'save') emit('save', item);
  else emit('open', item);
}
async function print() {
  try {
    await Promise.all(
      Array.from(document.querySelectorAll<HTMLImageElement>('.trip-print img')).map((img) => img.decode()),
    );
    window.print();
  } catch {
    error.value = '图片未能载入，请重试。';
  }
}
const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
</script>
<template>
  <div class="family-studio">
    <div class="ty-heading-row">
      <h1 tabindex="-1">生活预演与作品夹</h1>
      <RouterLink to="/family">回今天</RouterLink>
    </div>
    <div class="ty-actions">
      <button :aria-pressed="tab === 'new'" @click="tab = 'new'">准备预演</button>
      <button :aria-pressed="tab === 'library'" @click="tab = 'library'">
        家庭作品夹 · {{ library.length }}
      </button>
    </div>
    <template v-if="tab === 'new'">
      <section class="ty-sheet">
        <h2>下次出门，先一起看看</h2>
        <label
          >这次打算怎么安排？<textarea
            v-model="query"
            maxlength="240"
            placeholder="明天下午三点和爸爸坐地铁去儿童医院，带上水杯，可以在门外休息"
          ></textarea>
        </label>
        <div class="ty-actions">
          <button class="primary" :disabled="!query.trim()" @click="prepare()">整理成步骤</button>
          <button @click="prepare(true)">自己写步骤</button
          ><button v-if="previous" @click="restore">撤销上次替换</button>
        </div>
        <p v-if="stale && trip" role="status">
          原话改过了。请重新整理，或<button @click="query = sourceText">保留原来的草稿</button>。
        </p>
        <small>在本机提取线索。请逐一核对，尤其是改口、否定和多个地点。重新整理会替换未保存的草稿。</small>
      </section>
      <template v-if="trip">
        <section ref="preview" class="ty-sheet">
          <h2>核对安排</h2>
          <p>不确定的留空。亲手写的步骤和选过的配图会保留。</p>
          <p v-for="warn in analysis.warnings" :key="warn" role="status">{{ warn }}</p>
          <div class="ty-form-grid">
            <label v-for="(name, key) in fields" :key="key"
              >{{ name }}
              <input
                :value="trip[key]"
                :aria-label="name"
                maxlength="110"
                placeholder="未说明"
                @change="update(key, ($event.target as HTMLInputElement).value)"
                @input="
                  !($event as InputEvent).isComposing &&
                  update(key, ($event.target as HTMLInputElement).value)
                "
              />
              <small v-if="!stale && analysis.sources[key] && trip[key] === analysis.facts[key]"
                >原话里有“{{ analysis.sources[key] }}”</small
              ></label
            >
          </div>
          <aside v-for="{ match: word, m } in match" :key="m.id">
            <p>我家的办法 · 与「{{ word }}」相符 · {{ m.title }}</p>
            <p>{{ m.cue }}</p>
            <button @click="update('support', m.cue.slice(0, 110))">用作支持提示</button>
          </aside>
          <details>
            <summary>家人怎么陪</summary>
            <p v-if="trip.how">出发前先看一眼「{{ trip.how }}」，问要不要一起找座位，或只看图片。</p>
            <p v-if="trip.bring">让孩子选要先看哪一样实物。可以只指一指，不需要复述。</p>
            <p v-if="trip.support">孩子提出需要时，可以先复述，再确认「{{ trip.support }}」现在是否合适。</p>
            <p>等孩子回应。说不时，先停下来。现场如果变了，告诉孩子具体哪里变了，再决定要不要继续。</p>
            <RouterLink to="/family/methods">查看我家的办法</RouterLink>
          </details>
          <label
            >选择示意背景<select v-model="trip.backdrop" @change="manualScene = true">
              <option v-for="(s, i) in backgrounds" :key="s" :value="i">{{ s }}</option>
            </select></label
          >
          <SceneEditor v-model="photo" collecting />
          <template v-if="photo?.spots.length">
            <label
              >取图范围 · 0 只截局部<input v-model.number="tolerance" type="range" min="0" max="180"
            /></label>
            <div v-for="(s, i) in photo.spots" :key="i" class="ty-actions">
              <button @click="crop(i)">取出图 {{ i + 1 }} · {{ s.label }}</button>
              <img v-if="s.cut" :src="s.cut" alt="局部预览" width="76" /><button
                v-if="s.cut"
                @click="delete s.cut"
              >
                去掉局部
              </button>
            </div>
            <small role="status">{{ detail }}</small>
            <label class="ty-check"><input v-model="printPhoto" type="checkbox" />纸卡也印照片和局部图</label>
          </template>
        </section>
        <section class="ty-sheet">
          <h2>孩子会看到这些步骤</h2>
          <div v-for="(_, i) in trip.steps" :key="i" class="edit-step">
            <input
              v-model="trip.steps[i]"
              @input="detach(i)"
              maxlength="120"
              :aria-label="'第' + (i + 1) + '步'"
            />
            <button :aria-label="'上移第' + (i + 1) + '步'" :disabled="!i" @click="move(i, -1)">↑</button>
            <button
              :aria-label="'下移第' + (i + 1) + '步'"
              :disabled="i === trip.steps.length - 1"
              @click="move(i, 1)"
            >
              ↓
            </button>
            <button :aria-label="'删除第' + (i + 1) + '步'" @click="remove(i)">删除</button>
          </div>
          <button
            :disabled="trip.steps.length >= 10"
            @click="
              trip.steps.push('');
              linked.push(null);
              custom = true;
            "
          >
            加一步
          </button>
          <p v-if="review" role="status">
            你改过的步骤已保留。请看看新安排是否写进去了。<button @click="review = false">已核对步骤</button>
          </p>
          <p v-else-if="custom">已保留手动编辑。重新整理整份安排后，可以撤销替换。</p>
          <p v-if="!valid && !stale && !review">
            写好每一步，选照片时请至少加一个标记。没有提取到的信息可以自己写。
          </p>
          <div class="ty-actions">
            <button class="primary" :disabled="!valid" @click="confirm('open')">确认，交给孩子预演</button>
            <button :disabled="!valid" @click="confirm('save')">加密收藏这份预演</button>
            <button :disabled="!valid || (hasScene && !qr)" @click="print">打印探索卡</button>
          </div>
          <small
            >出示会锁定家庭资料，未收藏的内容在离开或闲置 15
            分钟后清除。有配图时二维码只打开通用场景，纸面文字请自行保管。</small
          >
          <p v-if="loopback && hasScene" class="ty-muted">
            当前是本机地址，二维码仅供运行服务的设备使用。跨设备请从可访问的部署地址打印。
          </p>
          <p v-if="error" role="alert">{{ error }}</p>
        </section>
        <section v-if="!stale" class="trip-print">
          <div v-if="hasScene" class="banner" :style="sceneStyles[trip.backdrop]"></div>
          <h2>我们一起看看</h2>
          <ol>
            <li v-for="(s, i) in trip.steps" :key="i">{{ s }}</li>
          </ol>
          <div v-if="photo && printPhoto">
            <img :src="photo.src" alt="熟悉的物品" /><template v-for="s in photo.spots" :key="s.label"
              ><img v-if="s.cut" :src="s.cut" :alt="s.label" />{{ s.label }}</template
            >
          </div>
          <footer>
            <b>我想休息　 请帮帮我　 我不想去</b
            ><span v-if="hasScene">扫码玩 · {{ backgrounds[trip.backdrop] }}</span
            ><img v-if="hasScene && qr" :src="qr" alt="通用场景二维码" />
          </footer>
        </section>
      </template>
    </template>
    <template v-else>
      <section v-if="!library.length" class="ty-sheet">
        还没有收藏。可以先准备一次预演，也可以等孩子从小岛带回作品。
      </section>
      <details v-for="w in library" :key="w.id" class="ty-sheet ty-disclosure" name="saved-work">
        <summary>{{ w.title }} · {{ w.day }}</summary>
        <WorkReceipt
          :item="w"
          stored
          @confirm="emit('save', $event)"
          @remove="emit('remove', $event)"
          @open="emit('open', $event)"
          @edit="edit"
        />
      </details>
    </template>
  </div>
</template>
<style scoped>
.family-studio,
.family-studio .ty-sheet,
.trip-print {
  display: grid;
  gap: 16px;
  min-width: 0;
  overflow-wrap: anywhere;
}
.family-studio {
  max-width: 880px;
  margin: auto;
}
.family-studio [aria-pressed='true'] {
  background: var(--primary);
  color: white;
}
.edit-step {
  display: grid;
  gap: 4px;
  grid-template-columns: minmax(0, 1fr) auto auto auto;
}
.trip-print {
  background: #fff;
  border: 1px dashed #688575;
  padding: 5mm;
  border-radius: 12px;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
}
.trip-print .banner {
  height: 45mm;
  border-radius: 10px;
}
.trip-print img {
  max-width: 27%;
  max-height: 34mm;
  vertical-align: middle;
}
.trip-print li {
  break-inside: avoid;
  margin: 0.45em 0;
}
.trip-print li::marker {
  font-weight: 700;
}
.trip-print li:before {
  content: '□';
  display: inline-block;
  margin-right: 0.7em;
  color: var(--primary);
}
.trip-print h2 {
  margin-top: 1em;
  font-size: 1.15em;
}
.trip-print footer {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px;
  break-inside: avoid;
}
.trip-print footer img {
  width: 30mm;
}
@media print {
  :global(body:has(.trip-print) *:not(:has(.trip-print), .trip-print, .trip-print *)) {
    display: none !important;
  }
  :global(body:has(.trip-print) *:has(.trip-print)) {
    display: block !important;
    margin: 0 !important;
    padding: 0 !important;
    height: auto !important;
    min-height: 0 !important;
    overflow: visible !important;
  }
  .trip-print {
    font-size: 15pt;
    display: block;
  }
}
</style>
