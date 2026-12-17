<script setup lang="ts">
import { ref, onBeforeUnmount, watch } from 'vue';
import { useMedia } from './session';
const emit = defineEmits<{ recording: [boolean] }>();
const props = defineProps<{ clip?: { voice: string } }>();
const { draft: s, blocked } = props.clip ? { draft: props.clip, blocked: ref(false) } : useMedia();
const active = ref(false),
  waiting = ref(false),
  error = ref('');
const playback = ref<HTMLAudioElement>();
const checking = ref(false);
let token = 0,
  rec: MediaRecorder | undefined,
  timer: number | undefined;
let probe: HTMLAudioElement | undefined;
function complete(id: number, message: string, src?: string) {
  if (id !== token) return;
  token++;
  window.clearTimeout(timer);
  if (probe) {
    probe.onloadeddata = probe.onerror = null;
    probe.removeAttribute('src');
    probe.load();
    probe = undefined;
  }
  if (src) s.voice = src;
  error.value = message;
  waiting.value = active.value = checking.value = false;
  emit('recording', false);
}
function stop(discard = false) {
  window.clearTimeout(timer);
  const saving = !discard && rec?.state === 'recording';
  if (saving) {
    const id = token;
    active.value = false;
    checking.value = true;
    timer = window.setTimeout(() => complete(id, '录音没有准备好，可以再试一次。'), 8000);
  } else complete(token, '');
  if (rec?.state === 'recording') rec.stop();
  rec?.stream.getTracks().forEach((t) => t.stop());
  rec = undefined;
}
async function record() {
  if (blocked.value || waiting.value || active.value || checking.value) return;
  error.value = '';
  waiting.value = true;
  emit('recording', true);
  const id = ++token;
  let stream: MediaStream | undefined;
  try {
    playback.value?.pause();
    if (!window.MediaRecorder) throw Error();
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (token !== id) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported(t));
    if (!type) throw Error();
    rec = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 48000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    rec.onerror = () => {
      if (token === id) {
        stop(true);
        error.value = '没有录好，可以再试一次。';
      }
    };
    rec.onstop = () => {
      if (token !== id) return;
      if (!checking.value) {
        stop(true);
        error.value = '录音中断了，可以再试一次。';
        return;
      }
      const clip = new Blob(chunks, { type });
      if (!clip.size || clip.size > 1300000) {
        complete(id, '录音为空或太长，请试一小段。');
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => complete(id, '声音读取失败，请再试一次。');
      reader.onload = () => {
        if (id !== token) return;
        // Some recorders return a nonempty header before capturing any
        // samples. Keep the previous clip until this one actually decodes.
        const src = String(reader.result);
        probe = new Audio();
        probe.preload = 'auto';
        probe.onloadeddata = () => complete(id, '', src);
        probe.onerror = () => complete(id, '没有录到可播放的声音，请再试一次。');
        probe.src = src;
        probe.load();
      };
      reader.readAsDataURL(clip);
    };
    rec.start();
    active.value = true;
    waiting.value = false;
    timer = window.setTimeout(() => stop(), 20000);
  } catch {
    stream?.getTracks().forEach((t) => t.stop());
    if (id === token) {
      stop(true);
      error.value = '麦克风未授权或这里不支持录音。也可以画画或写字。';
    }
  }
}
// A native voice memo is useful on devices without browser recording.
async function importVoice(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file || blocked.value || active.value || checking.value || waiting.value) return;
  const mime = ({ wav: 'wav', mp3: 'mpeg', m4a: 'mp4', ogg: 'ogg', webm: 'webm' } as Record<string, string>)[
    file.name.split('.').pop()?.toLowerCase() || ''
  ];
  if (!mime || file.size > 1300000 || !file.size) {
    error.value = '请选择 1.3 MB 以内的短录音。';
    return;
  }
  const id = ++token;
  playback.value?.pause();
  checking.value = true;
  emit('recording', true);
  timer = window.setTimeout(() => complete(id, '没能读到这段声音。可以换个文件，或继续用图和文字。'), 8000);
  try {
    const bytes = await file.arrayBuffer();
    if (token !== id) return;
    const reader = new FileReader();
    reader.onerror = () => complete(id, '这段录音打不开，请换一个文件。');
    reader.onload = () => {
      if (token !== id) return;
      const src = String(reader.result);
      probe = new Audio();
      probe.preload = 'auto';
      probe.onerror = () => complete(id, '这台设备没能播放这段录音。可以换个文件，或继续用图和文字。');
      probe.onloadeddata = () => {
        if (!probe || token !== id) return;
        if (!(probe.duration > 0 && probe.duration <= 20.05)) {
          complete(id, '请选择能确定时长、20 秒以内的录音。');
          return;
        }
        complete(id, '', src);
      };
      probe.src = src;
      probe.load();
    };
    reader.readAsDataURL(new Blob([bytes], { type: 'audio/' + mime }));
  } catch {
    complete(id, '这段录音打不开，请换一个文件。');
  }
}
function hide() {
  if (document.hidden) {
    stop(true);
    playback.value?.pause();
  }
}
document.addEventListener('visibilitychange', hide);
watch(blocked, (b) => {
  if (b) {
    stop(true);
    playback.value?.pause();
  }
});
onBeforeUnmount(() => {
  stop(true);
  document.removeEventListener('visibilitychange', hide);
});
</script>
<template>
  <div class="play-actions">
    <button v-if="checking" @click="stop(true)">正在检查 · 取消</button>
    <button v-else-if="active || waiting" @click="stop(waiting)">
      {{ waiting ? '取消请求' : '停止录音' }}
    </button>
    <button v-else @click="record">{{ s.voice ? '重新录音' : '录一段声音' }}</button>
    <small>最多 20 秒 · 只在本机</small>
    <details v-if="!active && !waiting && !checking" class="import-voice">
      <summary>选已有录音</summary>
      <label
        >本机录音文件<input type="file" accept=".wav,.mp3,.m4a,.ogg,.webm" @change="importVoice"
      /></label>
      <small>只选获准使用的短录音，最多 1.3 MB。原文件的附加信息也会随录音保留。</small>
    </details>
    <template v-if="s.voice && !active && !checking && !waiting"
      ><audio ref="playback" controls :src="s.voice" aria-label="试听录音"></audio
      ><button
        @click="
          stop(true);
          s.voice = '';
        "
      >
        删除录音
      </button></template
    >
    <p v-if="error" role="status">{{ error }}</p>
  </div>
</template>
<style scoped>
.import-voice {
  max-width: 100%;
  font-size: 0.92em;
}
.import-voice summary {
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 0.25em;
  min-height: 44px;
  display: flex;
  align-items: center;
}
.import-voice input {
  width: 100%;
  max-width: 100%;
}
</style>
