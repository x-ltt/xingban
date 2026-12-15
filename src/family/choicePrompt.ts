export interface QuickChoice {
  question: string;
  answers: [string, string];
}

// Only attach these pictures to the actions they actually illustrate.
export function choicePicture(answer: string) {
  if (answer === '一起玩') return '/town/join.webp';
  if (answer === '休息一下') return '/media/caregiver-quiet-nook.png';
  return '';
}

export function initialChoice(): QuickChoice {
  return { question: '现在想做什么？', answers: ['一起玩', '休息一下'] };
}
