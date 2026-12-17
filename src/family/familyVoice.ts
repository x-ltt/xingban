import {
  computed,
  inject,
  onBeforeUnmount,
  provide,
  ref,
  shallowRef,
  type InjectionKey,
  type Ref,
} from 'vue';
import { usePetVoice } from '../lib/petVoice';
import { archive } from './play/works';
import type { FamilyData } from './model';

export type VoiceRole = 'child' | 'guide' | 'schedule';
export const roles: Record<VoiceRole, string> = {
  child: '帮我说',
  guide: '点点的提示',
  schedule: '安排和预演',
};
export const roleList = Object.keys(roles) as VoiceRole[];
const storageKey = 'tongyu.voice.v1';
export function readPreferences() {
  const prefs = {
    child: { name: '', rate: 1 },
    guide: { name: '', rate: 0.92 },
    schedule: { name: '', rate: 0.96 },
  };
  try {
    const source = JSON.parse(localStorage.getItem(storageKey) || '{}');
    for (const role of roleList) {
      const next = source[role];
      if (
        typeof next?.name === 'string' &&
        typeof next.rate === 'number' &&
        next.rate >= 0.65 &&
        next.rate <= 1.25
      )
        prefs[role] = { name: next.name, rate: next.rate };
    }
  } catch {
    /* A device preference must never block expression. */
  }
  return prefs;
}
export function storeVoice(prefs: ReturnType<typeof readPreferences>) {
  localStorage.setItem(storageKey, JSON.stringify(prefs));
}
function isOfflineChinese(voice: SpeechSynthesisVoice) {
  return voice.localService && /^zh(?:[-_]|$)/i.test(voice.lang);
}

export function localVoices() {
  return (window.speechSynthesis?.getVoices() ?? []).filter(isOfflineChinese);
}
// Keep a family's explicit choice. Different roles may share the same voice
// when the device supplies only one enhanced offline Mandarin voice.
export function chooseVoice(voices: readonly SpeechSynthesisVoice[], role: VoiceRole, preferred: string) {
  const local = voices.filter(isOfflineChinese);
  const chosen = local.find((v) => v.name === preferred);
  if (chosen) return chosen.name;
  const mandarin = local.filter((v) => /^zh(?:[-_]Hans)?[-_]CN$/i.test(v.lang));
  const candidates = mandarin.length ? mandarin : local;
  const enhanced = candidates.filter((v) => /Enhanced|Premium|Neural|Natural|优质|增强|自然/i.test(v.name));
  const pool = enhanced.length ? enhanced : candidates;
  return pool.length ? pool[roleList.indexOf(role) % pool.length].name : '';
}

const clipKey: InjectionKey<Ref<Map<string, string>>> = Symbol('available voice clips');
export function provideClips() {
  const clips = shallowRef(new Map<string, string>());
  provide(clipKey, clips);
  return (data?: FamilyData | null) => {
    const next = new Map<string, string>();
    for (const item of archive(data)) {
      if (item.prompt && item.voice) next.set(item.prompt, item.voice);
    }
    clips.value = next;
  };
}
let lastSpeaker: (() => void) | undefined;
export function useFamilyVoice(defaultRole: VoiceRole, preview?: ReturnType<typeof readPreferences>) {
  const clips = inject(clipKey, null);
  const playing = ref(false);
  const role = ref(defaultRole);
  const unavailable = ref(false);
  const synth = usePetVoice(
    () => {},
    () => 0.55,
    undefined,
    {
      localOnly: true,
      preferences: () => {
        const choice = (preview ?? readPreferences())[role.value];
        return { ...choice, name: chooseVoice(localVoices(), role.value, choice.name) };
      },
    },
  );
  let audio: HTMLAudioElement | undefined;
  function stopSpeech() {
    if (lastSpeaker === stopSpeech) lastSpeaker = undefined;
    unavailable.value = false;
    synth.stopSpeech();
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audio = undefined;
    }
    playing.value = false;
  }
  function play(text: string, as: VoiceRole = defaultRole) {
    stopSpeech();
    lastSpeaker?.();
    lastSpeaker = stopSpeech;
    role.value = as;
    const clip = !preview && clips?.value.get(text);
    if (!clip) {
      synth.play(text);
      unavailable.value = !synth.canSpeak || !localVoices().length;
      return;
    }
    const player = (audio = new Audio(clip));
    player.volume = 0.75;
    playing.value = true;
    player.onended = () => {
      if (player === audio) stopSpeech();
    };
    const fail = () => {
      if (player !== audio) return;
      stopSpeech();
      synth.notice.value = '这段录音没能播放。可以把文字给家人看。';
    };
    player.onerror = fail;
    void player.play().catch(fail);
  }
  const hide = () => {
    if (document.hidden) stopSpeech();
  };
  const ready = () => {
    if (unavailable.value && localVoices().length) stopSpeech();
  };
  window.speechSynthesis?.addEventListener?.('voiceschanged', ready);
  document.addEventListener('visibilitychange', hide);
  onBeforeUnmount(() => {
    window.speechSynthesis?.removeEventListener?.('voiceschanged', ready);
    document.removeEventListener('visibilitychange', hide);
    stopSpeech();
  });
  return {
    play,
    stopSpeech,
    unavailable,
    speaking: computed(() => playing.value || synth.speaking.value),
    notice: synth.notice,
  };
}
