interface RecordExample {
  id: string;
  goalId: string;
  title: string;
  goal: string;
  timeLabel: string;
  happened: string;
  support: string;
  expression: string;
}

export const RECORD_EXAMPLES: readonly RecordExample[] = [
  {
    id: 'example-pack-water-bottle',
    goalId: 'goal-g01',
    title: '自己把水杯放进书包',
    goal: '出门准备',
    timeLabel: '上学前',
    happened: '孩子拿起选好的水杯，把它放进书包的侧袋。',
    support: '家长把水杯和照片清单放在桌上，等孩子自己开始。',
    expression: '孩子指着侧袋说「放这里」。',
  },
  {
    id: 'example-take-turns-at-the-station',
    goalId: 'goal-g02',
    title: '搭小车站时轮流接轨道',
    goal: '一起轮流',
    timeLabel: '周末在家',
    happened: '孩子接上一段轨道，等爸爸放好下一段，再接着摆了一段。',
    support: '爸爸把「你来」「我来」卡摆在桌边，换人时指了一下卡片。',
    expression: '孩子把一段轨道推给爸爸，说「到你了」。',
  },
  {
    id: 'example-pause-before-pe',
    goalId: 'goal-g03',
    title: '听到哨声时想暂停',
    goal: '求助或暂停',
    timeLabel: '体育课热身前',
    happened: '哨声响起后，孩子捂住耳朵，走到老师身边。',
    support: '老师看到暂停卡后带孩子到操场边，等他表示想回去再加入。',
    expression: '孩子指了指「停一下」卡，又指向操场边。',
  },
];
