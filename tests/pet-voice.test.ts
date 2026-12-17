import { describe, expect, it, vi } from 'vitest';
import { usePetVoice } from '../src/lib/petVoice';

function setup() {
  class Recognition {
    lang = '';
    continuous = true;
    interimResults = true;
    onresult:
      | ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void)
      | null = null;
    onspeechend: (() => void) | null = null;
    onerror: ((event: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    start = vi.fn();
    stop = vi.fn();
    abort = vi.fn();
    constructor() {
      active = this;
    }
  }

  let active: Recognition | undefined;
  const transcript = vi.fn();
  const cancel = vi.fn();
  const speak = vi.fn();
  const mandarin = { lang: 'zh-CN' };
  class Utterance {
    constructor(readonly text: string) {}
  }
  const voice = usePetVoice(transcript, () => 0.4, {
    webkitSpeechRecognition: Recognition,
    SpeechSynthesisUtterance: Utterance as unknown as typeof SpeechSynthesisUtterance,
    speechSynthesis: {
      getVoices: () => [{ lang: 'en-US' }, mandarin],
      cancel,
      speak,
    } as unknown as SpeechSynthesis,
  });
  return {
    voice,
    transcript,
    cancel,
    speak,
    mandarin,
    get active() {
      return active!;
    },
  };
}

describe('点点语音', () => {
  it('只在主动开启麦克风后听写，结束后只发送一次识别完成的文字', () => {
    const session = setup();
    expect(session.active).toBeUndefined();
    session.voice.toggleListening();
    const { active, voice, transcript } = session;
    expect(active.lang).toBe('zh-CN');
    expect(active.start).toHaveBeenCalledOnce();
    active.onresult?.({
      results: [
        { isFinal: true, 0: { transcript: ' 你好点点 ' } },
        { isFinal: false, 0: { transcript: '忽略' } },
      ],
    });
    active.onspeechend?.();
    expect(active.stop).toHaveBeenCalledOnce();
    expect(voice.state.value).toBe('processing');
    expect(transcript).not.toHaveBeenCalled();
    active.onend?.();
    active.onend?.();
    expect(transcript).toHaveBeenCalledExactlyOnceWith('你好点点');
    expect(voice.state.value).toBe('idle');
  });

  it('收起面板时丢弃尚未发出的听写，拒绝麦克风权限后仍可继续使用文字', () => {
    const session = setup();
    session.voice.toggleListening();
    const previous = session.active;
    session.voice.cancelListening();
    expect(previous.abort).toHaveBeenCalledOnce();
    previous.onresult?.({ results: [{ isFinal: true, 0: { transcript: '不应发送' } }] });
    previous.onend?.();
    expect(session.transcript).not.toHaveBeenCalled();

    session.voice.toggleListening();
    session.active.onerror?.({ error: 'not-allowed' });
    session.active.onend?.();
    expect(session.voice.notice.value).toContain('可以打字');
    expect(session.voice.state.value).toBe('idle');
  });

  it('使用中文音色及当前音量，开启新听写后停止正在播放的答复', () => {
    const { voice, speak, cancel, mandarin } = setup();
    voice.play('你好，我们来聊天。');
    expect(speak).toHaveBeenCalledWith(
      expect.objectContaining({ text: '你好，我们来聊天。', lang: 'zh-CN', voice: mandarin, volume: 0.4 }),
    );
    expect(voice.speaking.value).toBe(true);
    voice.toggleListening();
    expect(cancel).toHaveBeenCalledOnce();
    expect(voice.speaking.value).toBe(false);
    expect(voice.state.value).toBe('listening');
  });
});
