/** 页面在前台并由用户开始时才计时；暂停、切页及刷新不补算时间。 */
export function practiceClock(limitSeconds: number, savedSeconds = 0) {
  let base = savedSeconds * 1000,
    since: number | null = null;
  const milliseconds = (at: number) =>
    Math.min(limitSeconds * 1000, base + (since === null ? 0 : Math.max(0, at - since)));
  return {
    start(at: number) {
      if (since === null) since = at;
    },
    pause(at: number) {
      base = milliseconds(at);
      since = null;
    },
    seconds(at: number) {
      return Math.floor(milliseconds(at) / 1000);
    },
    get running() {
      return since !== null;
    },
  };
}

export function breathCue(seconds: number, halfCycle: number) {
  if (!halfCycle) return { inhale: false, text: '按自己的节奏，自然呼吸', count: 0 };
  const position = seconds % (halfCycle * 2);
  return {
    inhale: position < halfCycle,
    text: position < halfCycle ? '轻轻吸气' : '缓缓呼气',
    count: Math.floor(position % halfCycle) + 1,
  };
}

/** 原创合成雨声。只响应显式开启，不接入远程播放器、不自动播放。 */
export class RainSound {
  private context: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  async play(volume: number) {
    this.stop();
    if (!window.AudioContext) throw new Error('这个浏览器暂不支持声音；可以继续静音练习。');
    const context = new AudioContext();
    this.context = context;
    try {
      await context.resume();
      if (this.context !== context) return false;
      if (context.state !== 'running') throw new Error('声音未能开启，请再次点按；静音练习仍可使用。');
      const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
      const samples = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < samples.length; i++) {
        last = (last + (Math.random() * 2 - 1) * 0.025) / 1.025;
        samples[i] = last * 3.5;
      }
      const source = context.createBufferSource(),
        filter = context.createBiquadFilter(),
        gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      filter.type = 'lowpass';
      filter.frequency.value = 1500;
      gain.gain.value = Math.max(0, Math.min(0.15, volume));
      source.connect(filter);
      filter.connect(gain);
      gain.connect(context.destination);
      this.source = source;
      this.gain = gain;
      source.start();
      return true;
    } catch (error) {
      if (this.context !== context) return false;
      this.stop();
      throw error;
    }
  }
  setVolume(volume: number) {
    if (this.gain && this.context)
      this.gain.gain.setTargetAtTime(Math.max(0, Math.min(0.15, volume)), this.context.currentTime, 0.08);
  }
  stop() {
    if (this.gain) this.gain.gain.value = 0;
    if (this.source) {
      this.source.stop();
      this.source.disconnect();
    }
    if (this.context && this.context.state !== 'closed') void this.context.close();
    this.context = null;
    this.source = null;
    this.gain = null;
  }
}
