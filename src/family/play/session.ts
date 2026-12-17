import { inject, provide, reactive, type InjectionKey, type Ref } from 'vue';
import type { PlayMode } from '../world';
import { cloneData } from '../data';
import { samples, scenes } from './journey';
import { makeWork, type Island, type Work, type Story } from './works';
import { favorites } from './story';

export const pages = {
  map: '海图',
  hub: '我的岛',
  build: '布置小岛',
  together: '一起玩',
  teach: '教教点点',
  story: '编故事',
  calm: '安心港',
  post: '邮局',
  travel: '去旅行',
  visit: '生活预演',
  prefs: '我的偏好',
  mail: '家人来信',
};
export type Page = keyof typeof pages;
export const menu = [
  ['build', '布置', 0],
  ['together', '一起玩', 2],
  ['teach', '教点点', 11],
  ['story', '编故事', 10],
  ['calm', '安心港', 7],
  ['post', '邮局', 6],
  ['travel', '去旅行', 5],
] as const;
export function visit(i: number): Work {
  const [title, ...steps] = samples[i];
  return makeWork(title, {
    trip: { where: scenes[i], when: '', who: '', bring: '', how: '', support: '', steps, backdrop: i },
  });
}
export function blankIsland(): Island {
  return {
    pieces: [
      [1, 18, 54],
      [0, 37, 47],
      [7, 27, 72],
      [3, 61, 49],
      [6, 81, 52],
      [11, 70, 73],
    ].map(([toy, x, y]) => ({ toy, x, y, facing: false })),
    likes: [],
    season: '夏',
    hour: '白天',
    sky: '晴天',
    soft: false,
    still: false,
    large: false,
  };
}
export function newStory(island: Island): Story {
  const [thing] = favorites(island.likes);
  return {
    lead: thing === 11 ? 4 : 11,
    thing,
    sky: island.sky,
    event: '找不到了',
    place: thing === 2 ? 1 : thing === 5 ? 2 : 5,
    path: [],
  };
}
export function destination(w: Work): Page {
  return w.reply ? 'mail' : w.island ? 'hub' : w.trip ? 'visit' : w.story ? 'story' : 'mail';
}
const media = (source?: Work) => ({ art: source?.art ?? '', voice: source?.voice ?? '' });
export function begin(w: Work | undefined, start: unknown) {
  const initial = w
    ? cloneData(w)
    : typeof start === 'string' && /^visit[0-7]$/.test(start)
      ? visit(Number(start.slice(-1)))
      : undefined;
  const island = initial?.island ?? blankIsland();
  return {
    island,
    initial,
    trip: initial?.trip ? initial : undefined,
    stage: 0,
    step: 0,
    story: initial?.story ?? newStory(island),
    page: initial ? destination(initial) : ('map' as Page),
    post: media(),
    illustration: media(initial?.story ? initial : undefined),
    calm: media(),
    note: '',
    sound: false,
    guide: '',
    signal: 0,
    storyStarted: !!initial?.story,
    solo: false,
    selected: -1,
    last: 'hub' as Page,
    history: [] as Island['pieces'][],
    redo: [] as Island['pieces'][],
  };
}
type State = ReturnType<typeof begin>;
export function hasDraft(s: State) {
  if (s.note.trim() || s.post.art || s.post.voice || s.calm.art || s.history.length) return true;
  if (!s.storyStarted) return false;
  const original = s.initial?.story ? s.initial : undefined;
  return (
    s.illustration.art !== (original?.art ?? '') ||
    s.illustration.voice !== (original?.voice ?? '') ||
    JSON.stringify(s.story) !== JSON.stringify(original?.story ?? newStory(s.island))
  );
}
export function useMedia() {
  const { state, blocked } = useSession();
  const draft = state.page === 'story' ? state.illustration : state.page === 'calm' ? state.calm : state.post;
  return { draft, blocked };
}
type Session = {
  state: State;
  mode: Ref<PlayMode>;
  blocked: Ref<boolean>;
  go: (p: Page) => void;
  speak: (s: string, practice?: boolean) => void;
  send: (item: Work) => void;
};
const key: InjectionKey<Session> = Symbol('private-island');
export function provideSession(
  initial: Work | undefined,
  start: unknown,
  mode: Ref<PlayMode>,
  blocked: Ref<boolean>,
  speak: (s: string, practice?: boolean) => void,
  send: (item: Work) => void,
) {
  const state = reactive(begin(initial, start));
  function go(p: Page) {
    if (p === 'prefs') state.last = state.page;
    state.page = p;
    state.guide = '';
    if (p === 'story' && !state.storyStarted) {
      state.story = newStory(state.island);
      state.storyStarted = true;
    }
  }
  provide(key, { state, mode, blocked, go, speak, send });
  return state;
}
export function useSession() {
  return inject(key)!;
}
