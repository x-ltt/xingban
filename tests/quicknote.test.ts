import { expect, it } from 'vitest';
import { analyzeNote, draftNote } from '../src/family/quickNote';
import { actionFeatures, segments } from '../src/family/noteLanguage';
import { actionWeights } from '../src/family/actionWeights';

it('结构特征与模型权重维数相同，不记录物件名', () => {
  const a = actionFeatures('她拎了拎绸布', false, false);
  expect(a).toHaveLength(actionWeights.length);
  expect(a).toEqual(actionFeatures('她抖了抖羽绒', false, false));
});
it('引号内的疑问和标点不切碎，换人时即使没逗号也应切开', () => {
  const t = '她问：“咦，哪一边？”我说「先看左边。」她又说“好！”';
  expect(segments(t).map((s) => s.text)).toEqual(['她问：“咦，哪一边？”', '我说「先看左边。」', '她又说“好！”']);
  expect(draftNote(t).map((f) => f.value)).toEqual(['咦，哪一边？', '我说「先看左边。」', '好！']);
});
it.each(['示范台', '练习板', '几何框', '三角支架', '灯罩', '图案戳', '绕线轮'])(
  '更换开放物件名，证据和角色保持 %s',
  (object) => {
    const label = '固定' + object;
    const text = '我提醒她固定' + object + '，她把' + object + '固定好了。';
    const facts = draftNote(text, [label]);
    expect(facts.map((f) => f.value)).toEqual(['verbal', 'happened', 'completed']);
    expect(facts.every((f) => f.subject === label && text.includes(f.evidence))).toBe(true);
    const own = '她自己把' + object + '固定好了';
    expect(draftNote(own, [label]).map((f) => f.value)).toEqual(['happened', 'completed', 'none']);
    expect(
      draftNote(own.replace('她', '我'), [label]).some((f) => f.field === 'outcome' || f.value === 'none'),
    ).toBe(false);
  },
);
it.each([
  '她说“已经固定好了灯罩”',
  '我刚才自己把灯罩固定好了',
  '灯罩是外公固定好的',
  '听说她自己把灯罩固定好了',
  '明早如果她把灯罩固定好了，我就让她先走',
  '我猜她把灯罩固定好了',
  '他把灯罩固定好了没？',
  '我没有看到她把灯罩固定好了',
  '她差一点就把灯罩固定好了',
  '还没机会固定灯罩',
  '她固定灯罩时停下了',
  '固定灯罩只做了一半',
  '我想让她自己把灯罩固定好了再走',
  '灯罩固定好了，不对，是我固定的',
  '固定灯罩我口头提醒过，后来她自己穿好外套了',
  '我说“她已经把灯罩固定好了”',
  '她帮我固定灯罩，我自己弄好了',
  '她在电视上看到小朋友把灯罩固定好了',
  '灯罩是隔壁阿姨固定好的',
  '孩子还不会自己固定灯罩',
  '固定灯罩是我做完的',
  '她想把灯罩固定好了再去玩',
  '她把灯罩固定好了才算完成',
])('禁止把缺证据或角色有误的内容补成完成 %s', (t) => {
  expect(draftNote(t, ['固定灯罩']).filter((f) => f.value === 'completed' || f.value === 'none')).toEqual([]);
});
it.each([
  '如果她说“别这样”',
  '录音里她说“别这样”',
  '我没听他说“别这样”',
  '孩子没说“别这样”',
  '我对他说“别这样”',
  '她说“别这样',
  '他本来想说“别这样”',
  '他假装说“别这样”',
  '妹妹说“别这样”',
  '她没有说过“别这样”',
  '她说“别这样”了吗？',
  '我说“别这样”，他没回答',
  '他听爸爸说“别这样”',
])('孩子原话归属不可靠时留白 %s', (t) => {
  expect(draftNote(t).filter((f) => f.source === '孩子原话')).toEqual([]);
});
it('更正只撤回关联的事实，其他步骤仍然保留', () => {
  const text = '他自己做好了面团，揉花泥他也完成了，不对，是爷爷完成的。';
  const facts = draftNote(text, ['面团', '揉花泥']);
  expect(facts.filter((f) => f.field === 'outcome').map((f) => f.subject)).toEqual(['面团']);
});
it('跨分句关联时依据应覆盖目标与结论', () => {
  const t = '调节镜筒，我给他示范了一次，他自己完成了。';
  const result = draftNote(t, ['调节镜筒']);
  expect(result.find((f) => f.field === 'outcome')?.evidence).toBe(t.slice(0, -1));
  expect(result.find((f) => f.field === 'support')?.value).toBe('model');
});
it('多个候选、话题切换与重复物件不允许猜选', () => {
  expect(draftNote('她把隔板和暗盒都放好了', ['隔板', '暗盒'])).toEqual([]);
  expect(
    draftNote('拆暗盒我给她示范了。后来她自己装好了镜框。', ['拆暗盒']).some((f) => f.field === 'outcome'),
  ).toBe(false);
  expect(draftNote('暗盒她自己装好了', ['拆暗盒', '装暗盒']).map((f) => f.subject)).toEqual([
    '装暗盒',
    '装暗盒',
    '装暗盒',
  ]);
});
it('分类器只允许增加逐字行为或回应', () => {
  for (const t of ['她拍了拍我的袖口，我挪了挪椅子', '孩子说“我想去”，我猜他有点想家', '她自己把暗盒装好了']) {
    const full = analyzeNote(t, ['装暗盒'], true),
      control = analyzeNote(t, ['装暗盒'], false);
    const protectedFacts = (a: typeof full) => a.filter((f) => !['behavior', 'response'].includes(f.field));
    expect(protectedFacts(full)).toEqual(protectedFacts(control));
    expect(full.every((f) => t.includes(f.evidence))).toBe(true);
  }
});
