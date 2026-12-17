export const workbench = [
  { name: 'today', label: '今天', short: '今天', icon: 'home' },
  { name: 'profile', label: '孩子档案与评估', icon: 'profile' },
  { name: 'plans', label: '孩子的支持计划', icon: 'plan' },
  { name: 'courses', label: '课程与活动', icon: 'course' },
  { name: 'card', label: '情境沟通与变化支持', icon: 'knowledge' },
  { name: 'records', label: '生活记录与成长回顾', short: '记录', icon: 'record' },
  { name: 'methods', label: '我家的办法', short: '办法', icon: 'support' },
  { name: 'support', label: '家长支持', icon: 'support' },
  { name: 'knowledge', label: '科普与交流', icon: 'knowledge' },
  { name: 'handoff', label: '家校社协作', icon: 'collab' },
  { name: 'island', label: '童屿小岛', icon: 'star' },
  { name: 'privacy', label: '隐私与数据管理', icon: 'profile' },
  { name: 'more', label: '更多与设置', short: '更多', icon: 'gear' },
];
export const phoneTabs = ['today', 'methods', 'records', 'more'];
export const sections = [
  ...workbench.map((item) => item.name),
  'child',
  'quick',
  'review',
  'paper',
  'legacy',
  'studio',
];
export function currentNav(section: string, mobile = false) {
  if (section === 'quick' || section === 'review') return 'records';
  if (mobile && section === 'card') return 'today';
  return (mobile && !phoneTabs.includes(section)) || ['legacy', 'paper'].includes(section) ? 'more' : section;
}
