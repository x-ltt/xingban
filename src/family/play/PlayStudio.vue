<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount, nextTick } from 'vue';
import { hints } from '../voiceLines';
import { useFamilyVoice } from '../familyVoice';
import Icon from '../../ui/Icon.vue';
import { cloneData } from '../data';
import { useSession, menu, pages, destination } from './session';
import { interests, toys, describe } from './story';
import { makeWork, type Work } from './works';
import Garden from './Garden.vue';
import Toy from './Toy.vue';
import Together from './Together.vue';
import Tale from './Tale.vue';
import Rest from './Rest.vue';
import Visit from './Visit.vue';
import Post from './Post.vue';
import './studio.css';
defineProps<{ expanded: boolean; notice: string; pet: boolean }>();
defineEmits<{ fullscreen: []; finish: [] }>();
const { state: s, mode, blocked, go, send } = useSession();
const pane = ref<HTMLElement>();
const studio = ref<HTMLElement>();
const offer = ref<Work>();
const prompt = ref<HTMLButtonElement>();
const prefs = computed(() => s.island);
const muted = computed(() => mode.value === 'quiet');
const labels = { soft: '柔和颜色', still: '静止画面', large: '大按钮' } as const;
const sky = ['晴天', '下雨', '下雪'] as const;
const seasons = ['春', '夏', '秋', '冬'] as const;
const times = ['白天', '傍晚', '夜晚', '随时间'] as const;
const canKeep = computed(() => ['hub', 'build', 'story', 'post', 'prefs'].includes(s.page));
const tips: Partial<Record<typeof s.page, string>> = hints;
const guide = useFamilyVoice('guide');
watch(() => s.guide, guide.stopSpeech);
const star = computed(() => s.island.likes[0]);
function like(i: number) {
  const list = s.island.likes;
  if (list.includes(i)) list.splice(list.indexOf(i), 1);
  else list.unshift(i);
}
function back() {
  if (offer.value) {
    silence();
    offer.value = undefined;
    return;
  }
  if (s.page === 'hub') go('map');
  else if (s.page === 'visit') go('travel');
  else go(s.page === 'prefs' ? s.last : 'hub');
}
function share() {
  let item: Work;
  if (s.page === 'post')
    item = makeWork('小岛明信片', {
      art: s.post.art || undefined,
      voice: s.post.voice || undefined,
      note: s.note.trim() || undefined,
    });
  else if (s.page === 'story')
    item = makeWork('我的小故事', {
      story: s.story,
      art: s.illustration.art || undefined,
      voice: s.illustration.voice || undefined,
    });
  else item = makeWork('我的岛', { island: s.island });
  silence();
  offer.value = cloneData(item);
  void nextTick(() => prompt.value?.focus({ preventScroll: true }));
}
const emptyPost = computed(() => s.page === 'post' && !s.post.art && !s.post.voice && !s.note.trim());
const recording = ref(false);
let context: AudioContext | undefined;
function tone(e: Event) {
  if (
    !s.sound ||
    muted.value ||
    blocked.value ||
    !(e.target as Element)?.closest('button') ||
    recording.value
  )
    return;
  try {
    context ??= new AudioContext();
    const audio = context,
      osc = audio.createOscillator(),
      gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.value = 392;
    const t = audio.currentTime;
    gain.gain.setValueAtTime(0.03, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(t + 0.14);
  } catch {
    s.sound = false;
  }
}
function silence() {
  guide.stopSpeech();
  void context?.close();
  context = undefined;
  studio.value?.querySelectorAll('audio').forEach((player) => player.pause());
}
function hide() {
  if (document.hidden) silence();
}
document.addEventListener('visibilitychange', hide);
watch(
  [blocked, muted],
  () => {
    if (blocked.value || muted.value) silence();
  },
  { flush: 'sync' },
);
onBeforeUnmount(() => {
  silence();
  document.removeEventListener('visibilitychange', hide);
});
watch(
  () => s.page,
  async () => {
    silence();
    offer.value = undefined;
    recording.value = false;
    await nextTick();
    pane.value?.scrollTo(0, 0);
    pane.value?.focus({ preventScroll: true });
  },
);
</script>
<template>
  <section
    ref="studio"
    class="play-studio"
    :class="{ still: prefs.still || muted, soft: prefs.soft || muted, large: prefs.large, halt: blocked }"
    @click.capture="tone"
    @keydown.esc.stop="back"
  >
    <header class="game-bar" :inert="!!offer">
      <button @click="back"><Icon name="back" />{{ s.page === 'hub' ? '回海图' : '返回' }}</button>
      <strong>{{ pages[s.page] }}</strong>
      <button
        v-if="s.page === 'hub' && s.initial && destination(s.initial) !== 'hub'"
        @click="go(destination(s.initial))"
      >
        {{ s.initial.reply ? '来信' : s.initial.trip ? '预演' : '作品' }}
      </button>
      <button v-if="canKeep" :disabled="emptyPost || recording" @click="share">
        <Icon name="collab" />{{ s.page === 'post' ? '寄信' : '给家人' }}
      </button>
      <button v-if="s.page !== 'prefs'" aria-label="我的偏好" @click="go('prefs')">
        <Icon name="gear" />
      </button>
      <button :aria-label="expanded ? '退出全屏' : '全屏探索'" @click="$emit('fullscreen')">
        <Icon :name="expanded ? 'shrink' : 'expand'" />
      </button>
      <button aria-label="结束，回家庭" @click="$emit('finish')"><Icon name="home" /></button>
    </header>
    <div class="game-pane" ref="pane" tabindex="-1" :inert="!!offer" :aria-label="pages[s.page]">
      <div v-if="notice" role="status">{{ notice }}</div>
      <div v-if="s.guide && tips[s.page]" class="game-hint">
        <span>{{ tips[s.page] }}</span>
        <button
          :disabled="guide.unavailable.value"
          @click="guide.speaking.value ? guide.stopSpeech() : guide.play(tips[s.page] || '')"
        >
          {{ guide.speaking.value ? '停止朗读' : '听提示' }}
        </button>
        <button @click="s.guide = ''">知道了</button
        ><small v-if="guide.notice.value">{{ guide.notice.value }}</small>
      </div>
      <Garden v-if="s.page === 'hub' || s.page === 'build'" :pet="pet">
        <nav class="isle-menu" aria-label="岛上玩法">
          <button v-for="[key, label, id] in menu" :key="key" @click="go(key)">
            <Toy :id="key === 'together' ? (star ?? id) : id" />{{ label }}
          </button>
        </nav>
      </Garden>
      <div v-else-if="s.page === 'prefs'" class="studio-paper">
        <h2>我喜欢</h2>
        <div class="play-actions">
          <button v-for="i in interests" :key="i" :aria-pressed="prefs.likes.includes(i)" @click="like(i)">
            <Toy :id="i" />{{ toys[i] }}
          </button>
        </div>
        <p>会用在新故事、商店和物件架上。可以多选，也可以取消。</p>
        <h2>小岛的天空</h2>
        <div class="play-actions">
          <button v-for="t in times" :key="t" :aria-pressed="prefs.hour === t" @click="prefs.hour = t">
            {{ t }}
          </button>
        </div>
        <div class="play-actions">
          <button v-for="t in seasons" :key="t" :aria-pressed="prefs.season === t" @click="prefs.season = t">
            {{ t }}天
          </button>
        </div>
        <div class="play-actions">
          <button v-for="t in sky" :key="t" :aria-pressed="prefs.sky === t" @click="prefs.sky = t">
            {{ t }}
          </button>
        </div>
        <h2>怎样更舒服</h2>
        <div class="play-actions">
          <button
            v-for="(label, k) in labels"
            :key="k"
            :aria-pressed="prefs[k]"
            @click="prefs[k] = !prefs[k]"
          >
            {{ label }} · {{ prefs[k] ? '开' : '关' }}
          </button>
          <button :aria-pressed="s.sound && !muted" :disabled="muted" @click="s.sound = !s.sound">
            轻提示音 · {{ s.sound && !muted ? '开' : '关' }}
          </button>
          <button
            :aria-pressed="s.solo"
            @click="
              s.solo = !s.solo;
              if (!muted) mode = s.solo ? 'free' : 'guided';
            "
          >
            自己玩 · {{ s.solo ? '开' : '关' }}
          </button>
          <button :aria-pressed="muted" @click="mode = muted ? (s.solo ? 'free' : 'guided') : 'quiet'">
            安静探索 · {{ muted ? '开' : '关' }}
          </button>
        </div>
        <p>安静探索会关闭提示音和动画。「给家人」可收藏小岛布置、天空、画面偏好和兴趣。声音每次默认关闭。</p>
        <button class="main" @click="back">选好了</button>
      </div>
      <Together
        v-if="
          s.page === 'together' ||
          s.page === 'teach' ||
          (s.page === 'prefs' && (s.last === 'together' || s.last === 'teach'))
        "
        v-show="s.page !== 'prefs'"
        :key="s.page === 'prefs' ? s.last : s.page"
        :pet="pet"
      />
      <Tale :pet="pet" @share="share" v-else-if="s.page === 'story'" @recording="recording = $event" />
      <Rest v-else-if="s.page === 'calm'" />
      <Post v-else-if="s.page === 'post'" @recording="recording = $event" />
      <Visit :pet="pet" v-else-if="s.page === 'travel' || s.page === 'visit'" />
      <article v-else-if="s.page === 'mail' && s.initial" class="studio-paper letter">
        <Toy :id="6" />
        <h2>{{ s.initial.title }}</h2>
        <p v-if="s.initial.note">{{ s.initial.note }}</p>
        <img v-if="s.initial.art" :src="s.initial.art" alt="画作" /><audio
          v-if="s.initial.voice"
          controls
          :src="s.initial.voice"
        ></audio>
        <p v-if="s.initial.reply">家人说 · {{ s.initial.reply }}</p>
        <button
          v-if="s.initial.story || s.initial.trip || s.initial.island"
          @click="go(destination({ ...s.initial, reply: undefined }))"
        >
          打开原作
        </button>
        <button @click="go('post')">我也写一封</button>
      </article>
    </div>
    <div v-if="offer" role="dialog" aria-modal="true" aria-label="确认给家人" class="offer">
      <div class="studio-paper letter" :class="{ illustrated: offer.art }">
        <h2>给家人看吗？</h2>
        <p v-if="offer.island">小岛的布置、天气和我选的偏好</p>
        <p v-if="offer.story">{{ describe(offer.story).join('。') }}</p>
        <img v-if="offer.art" :src="offer.art" alt="这张画" /><audio
          v-if="offer.voice"
          :src="offer.voice"
          controls
        ></audio>
        <div class="play-actions" v-if="offer.voice || offer.art">
          <button v-if="offer.art && (offer.story || offer.note || offer.voice)" @click="delete offer.art">
            这次不带画
          </button>
          <button
            v-if="offer.voice && (offer.story || offer.note || offer.art)"
            @click="
              silence();
              delete offer.voice;
            "
          >
            这次不带录音
          </button>
        </div>
        <p v-if="offer.note">{{ offer.note }}</p>
        <p>只给家人看这一份。游戏会结束，其他草稿会清除。</p>
        <div class="play-actions">
          <button ref="prompt" @click="back">先不发</button
          ><button class="main" @click="send(offer)">确认给家人</button>
        </div>
      </div>
    </div>
  </section>
</template>
