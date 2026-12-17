import { expect, test } from 'vitest';
import { chooseVoice, roleList } from '../src/family/familyVoice';

function voice(name: string, lang = 'zh-CN', localService = true): SpeechSynthesisVoice {
  return { name, lang, localService, default: false, voiceURI: name };
}
const voices = [
  voice('云端自然', 'zh-CN', false),
  voice('普通'),
  voice('本机增强'),
  voice('English', 'en-US'),
];

test('automatic selection uses the enhanced offline voice for each role', () => {
  for (const role of roleList) expect(chooseVoice(voices, role, '')).toBe('本机增强');
});
test('a saved local choice wins and missing voices cannot enable the network', () => {
  expect(chooseVoice(voices, 'child', '普通')).toBe('普通');
  expect(chooseVoice(voices, 'child', '已移除')).toBe('本机增强');
  expect(chooseVoice([voices[0], voices[3]], 'guide', '云端自然')).toBe('');
});
