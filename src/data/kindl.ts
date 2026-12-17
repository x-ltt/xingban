/**
 * KINDL® 24-item generic core, © Ravens-Sieberer & Bullinger.
 * Simplified Chinese translation: Xuan Gu and Biyu Huang.
 * The authors permit digital administration with unchanged wording, order and options.
 * https://www.kindl.org/english/faq/settings/
 * https://www.kindl.org/english/terms-of-usage/
 * The core excludes the separately scored Kiddy Parents and Disease scales (manual §1.1).
 */

export interface KindlForm {
  id: string;
  version: string;
  ageForm: string;
  instructions: string;
  items: readonly { id: string; label: string; group: string; stem: string }[];
  options: readonly { value: number; label: string }[];
  sourceUrl: string;
  scoringUrl: string;
}

export const KINDL_CREDIT = '© Ravens-Sieberer & Bullinger（KINDL®）；简体中文译者：Xuan Gu、Biyu Huang';

const scoringUrl = 'https://www.kindl.org/english/analysis/evaluation-by-hand/';

const options = [
  { value: 1, label: '从不' },
  { value: 2, label: '较少' },
  { value: 3, label: '有时' },
  { value: 4, label: '经常' },
  { value: 5, label: '总是' },
] as const;

const standardStem = '在过去的一个星期里 ...';
const groups = ['身体健康', '情绪健康', '自尊', '家庭', '社会接触', '学校'] as const;

const sharedFirstFourGroups = [
  '我的孩子感到生病了',
  '我的孩子头痛或肚子痛',
  '我的孩子觉得厌倦和疲惫不堪',
  '我的孩子感到强壮，充满活力',
  '我的孩子玩得很开心，经常笑',
  '我的孩子不想做任何事',
  '我的孩子感到孤单',
  '我的孩子感到害怕或对他（她）自己没有信心',
  '我的孩子为他（她）自己感到自豪',
  '我的孩子感到站在世界之巅',
  '我的孩子对他（她）自己感到满意',
  '我的孩子有很多好的主意',
  '作为父母，我的孩子和我们相处得很好',
  '我的孩子在家里觉得很好',
  '我们在家里吵架',
  '我的孩子感到我在对他（她）发号施令',
];

function makeItems(
  friendItem: string,
  schoolItems: readonly string[],
  schoolStem = standardStem,
): KindlForm['items'] {
  const labels = [
    ...sharedFirstFourGroups,
    friendItem,
    '我的孩子受到其他孩子的喜爱',
    '我的孩子和他（她）的朋友相处得很好',
    '我的孩子觉得和其他孩子不同',
    ...schoolItems,
  ];
  return labels.map((label, index) => ({
    id: `q${index + 1}`,
    label,
    group: groups[Math.floor(index / 4)],
    stem: index >= 20 ? schoolStem : standardStem,
  }));
}

const instructions = '由于这是你自己对孩子幸福感的评估，所以请根据指导语填写问卷，即不要询问你的孩子。';
const kiddy: KindlForm = {
  id: 'kindl-kiddy-parent-zh-hans-core',
  version: 'Kiddy-KINDL® 简体中文版家长问卷（24题核心版）',
  ageForm: '3—6 岁家长版',
  instructions: instructions + '仔细阅读每一个问题。想想你的孩子在过去的一个星期的感受。',
  items: makeItems('我的孩子和朋友们一起玩', [
    '我的孩子能很好地应对托儿所/幼儿园布置的作业',
    '我的孩子喜欢上托儿所/幼儿园',
    '我的孩子盼望上托儿所/幼儿园',
    '我的孩子在完成小任务或家庭作业时犯了很多错误',
  ]),
  options,
  sourceUrl:
    'https://web.archive.org/web/20230927020853id_/https://sdf30b698a61edc55.jimcontent.com/download/version/1679561705/module/11955829312/name/KiddyKINDL_parents_3-6y_simplifiedChinese.pdf',
  scoringUrl,
};

const kid: KindlForm = {
  id: 'kindl-kid-kiddo-parent-zh-hans-core',
  version: 'Kid- & Kiddo-KINDL® 简体中文版家长问卷（24题核心版）',
  ageForm: '7—17 岁家长版',
  instructions: instructions + '仔细阅读每一个问题。想想你的孩子在过去的一个星期的感受。',
  items: makeItems(
    '我的孩子和朋友们一起做事情',
    [
      '我的孩子很容易应付学校作业',
      '我的孩子喜欢学校的课',
      '我的孩子担心他（她）的未来',
      '我的孩子害怕不好的分数或名次',
    ],
    '在过去的一个星期，我的孩子在学校 ...',
  ),
  options,
  sourceUrl:
    'https://sdf30b698a61edc55.jimcontent.com/download/version/1679561705/module/11955830612/name/Kid_KiddoKINDL_parents_7-17y_simplifiedChinese.pdf',
  scoringUrl,
};

/** The platform supports families of 6–9-year-olds. The original forms span wider ranges. */
export function kindlFormForAge(age: number): KindlForm | undefined {
  if (!Number.isFinite(age) || age < 6 || age >= 10) return undefined;
  return age < 7 ? kiddy : kid;
}

// Manual §2.5.1 and the Kiddy-specific exception for the positively worded item 23.
const reverseKiddy = new Set([1, 2, 3, 6, 7, 8, 15, 16, 20, 24]);
const reverseKid = new Set([...reverseKiddy, 23]);

function scaledScore(label: string, values: readonly number[]) {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return { label, value: ((mean - 1) * 25).toFixed(1), unit: '分（0–100）' };
}

/** The authors' complete-response scoring method. No missing response is imputed. */
export function scoreKindl(
  form: KindlForm,
  answers: Readonly<Record<string, number>>,
): { label: string; value: string; unit: string }[] | null {
  const officialForm = form.id === kiddy.id ? kiddy : form.id === kid.id ? kid : undefined;
  if (!officialForm) return null;
  const reverse = officialForm === kiddy ? reverseKiddy : reverseKid;
  const values: number[] = [];
  for (const [index, { id }] of officialForm.items.entries()) {
    const answer = answers[id];
    if (!Number.isInteger(answer) || answer < 1 || answer > 5) return null;
    values.push(reverse.has(index + 1) ? 6 - answer : answer);
  }
  return [
    scaledScore('生活质量总分', values),
    ...groups.map((group, index) => scaledScore(group, values.slice(index * 4, (index + 1) * 4))),
  ];
}
