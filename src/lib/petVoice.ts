import { ref } from 'vue';
import { hostedExperience } from './runtime';

interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}

interface Recognition {
  lang: string;
  processLocally?: boolean;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<RecognitionResult> }) => void) | null;
  onspeechend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface VoiceWindow {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
  SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance;
  speechSynthesis?: SpeechSynthesis;
}

type RecognitionState = 'idle' | 'listening' | 'processing';

const recognitionHelp: Record<string, string> = {
  'not-allowed': '可以在浏览器里允许使用麦克风，也可以打字和点点聊。',
  'service-not-allowed': '浏览器暂时无法听写，可以打字和点点聊。',
  'audio-capture': '请检查麦克风是否已连接，也可以打字和点点聊。',
  'no-speech': '点点没听清，想说的话可以再说一遍。',
  'network': '语音识别暂时连不上，可以打字和点点聊。',
  'language-not-supported': '这个浏览器暂时不能听写中文，可以打字和点点聊。',
};
const noSpeech = recognitionHelp['no-speech'];
const noPlayback = '声音暂时播不出来，回复还在这里。';

export function usePetVoice(
  onTranscript: (text: string) => void,
  getVolume: () => number,
  browser: VoiceWindow | undefined = typeof window === 'undefined' ? undefined : window as unknown as VoiceWindow,
) {
  const RecognitionConstructor = browser?.SpeechRecognition ?? browser?.webkitSpeechRecognition;
  const canListen = Boolean(RecognitionConstructor &&
    (!hostedExperience || 'processLocally' in RecognitionConstructor.prototype));
  const synth = browser?.speechSynthesis;
  const Utterance = browser?.SpeechSynthesisUtterance;
  const state = ref<RecognitionState>('idle');
  const speaking = ref(false);
  const notice = ref('');
  let recognition: Recognition | undefined;
  let utterance: SpeechSynthesisUtterance | undefined;

  function stopSpeech() {
    if (!utterance) return;
    utterance = undefined;
    speaking.value = false;
    synth?.cancel();
  }

  function play(text: string) {
    if (!synth || !Utterance || state.value !== 'idle' || !text.trim()) return;
    stopSpeech();
    notice.value = '';
    const next = new Utterance(text);
    next.lang = 'zh-CN';
    next.rate = 0.9;
    next.volume = getVolume();
    const voices = synth.getVoices().filter(voice => !hostedExperience || voice.localService);
    next.voice = voices.find((voice) => /^zh[-_]cn$/i.test(voice.lang))
      ?? voices.find((voice) => /^zh(?:[-_]|$)/i.test(voice.lang)) ?? null;
    if (hostedExperience && !next.voice) {
      notice.value = noPlayback;
      return;
    }
    function finish() {
      if (utterance !== next) return;
      utterance = undefined;
      speaking.value = false;
    }
    next.onend = finish;
    next.onerror = () => {
      if (utterance !== next) return;
      finish();
      notice.value = noPlayback;
    };
    utterance = next;
    speaking.value = true;
    try {
      synth.speak(next);
    } catch {
      finish();
      notice.value = noPlayback;
    }
  }

  function cancelListening() {
    const current = recognition;
    recognition = undefined;
    state.value = 'idle';
    current?.abort();
  }

  function toggleListening() {
    if (recognition) {
      if (state.value === 'listening') {
        state.value = 'processing';
        recognition.stop();
      }
      return;
    }
    if (!RecognitionConstructor || !canListen) return;
    stopSpeech();
    notice.value = '';
    const current = new RecognitionConstructor();
    recognition = current;
    state.value = 'listening';
    current.lang = 'zh-CN';
    if (hostedExperience) current.processLocally = true;
    current.continuous = false;
    current.interimResults = false;
    let transcript = '';
    current.onresult = ({ results }) => {
      if (recognition !== current) return;
      transcript = Array.from(results, (result) => result.isFinal ? result[0].transcript : '').join('').trim();
    };
    current.onspeechend = () => {
      if (recognition === current && state.value === 'listening') toggleListening();
    };
    current.onerror = ({ error }) => {
      if (recognition !== current) return;
      recognition = undefined;
      state.value = 'idle';
      if (error !== 'aborted') notice.value = recognitionHelp[error] ?? noSpeech;
    };
    current.onend = () => {
      if (recognition !== current) return;
      recognition = undefined;
      state.value = 'idle';
      if (transcript) onTranscript(transcript.slice(0, 2000));
      else notice.value = noSpeech;
    };
    try {
      current.start();
    } catch {
      recognition = undefined;
      state.value = 'idle';
      notice.value = recognitionHelp['service-not-allowed'];
    }
  }

  return {
    canListen,
    canSpeak: Boolean(synth && Utterance),
    state,
    speaking,
    notice,
    toggleListening,
    cancelListening,
    play,
    stopSpeech,
  };
}
