import { ref } from 'vue';

interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}

interface Recognition {
  lang: string;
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
  network: '语音识别暂时连不上，可以打字和点点聊。',
  'language-not-supported': '这个浏览器暂时不能听写中文，可以打字和点点聊。',
};
const noSpeech = recognitionHelp['no-speech'];
const noPlayback = '这次没能读出来。可以先看图和文字。';

export function usePetVoice(
  onTranscript: (text: string) => void,
  getVolume: () => number,
  browser: VoiceWindow | undefined = typeof window === 'undefined'
    ? undefined
    : (window as unknown as VoiceWindow),
  options: { localOnly?: boolean; preferences?: () => { name: string; rate: number } } = {},
) {
  const RecognitionConstructor = options.localOnly
    ? undefined
    : (browser?.SpeechRecognition ?? browser?.webkitSpeechRecognition);
  const synth = browser?.speechSynthesis;
  const Utterance = browser?.SpeechSynthesisUtterance;
  const state = ref<RecognitionState>('idle');
  const speaking = ref(false);
  const notice = ref('');
  let recognition: Recognition | undefined;
  let utterance: SpeechSynthesisUtterance | undefined;

  function stopSpeech() {
    notice.value = '';
    if (!utterance) return;
    utterance = undefined;
    speaking.value = false;
    synth?.cancel();
  }

  function play(text: string) {
    if (state.value !== 'idle' || !text.trim()) return;
    if (!synth || !Utterance) {
      notice.value = noPlayback;
      return;
    }
    stopSpeech();
    notice.value = '';
    const next = new Utterance(text);
    next.lang = 'zh-CN';
    const preference = options.preferences?.();
    next.rate = preference?.rate ?? 0.9;
    next.volume = getVolume();
    const voices = synth.getVoices().filter((voice) => !options.localOnly || voice.localService);
    next.voice =
      voices.find(
        (voice) => preference?.name && voice.name === preference.name && /^zh(?:[-_]|$)/i.test(voice.lang),
      ) ??
      voices.find((voice) => /^zh[-_]cn$/i.test(voice.lang)) ??
      voices.find((voice) => /^zh(?:[-_]|$)/i.test(voice.lang)) ??
      null;
    if (options.localOnly && !next.voice) {
      notice.value = '暂时没有本机中文声音。可以先看图和文字。';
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
    if (!RecognitionConstructor) return;
    stopSpeech();
    notice.value = '';
    const current = new RecognitionConstructor();
    recognition = current;
    state.value = 'listening';
    current.lang = 'zh-CN';
    current.continuous = false;
    current.interimResults = false;
    let transcript = '';
    current.onresult = ({ results }) => {
      if (recognition !== current) return;
      transcript = Array.from(results, (result) => (result.isFinal ? result[0].transcript : ''))
        .join('')
        .trim();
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
    canListen: Boolean(RecognitionConstructor),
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
