import { CHILD_COURSE_CARDS } from '../data/courses';
import { TOWN_STORIES } from '../data/town';
import { islandLink } from './activity';
import { islandPlaces } from './islandPlaces';

// Curated intent → story.branch edges. An expression may serve more than one
// purpose. Nothing here describes a child's ability or uses their private data.
const intents = [
  {
    id: 'break',
    title: '想歇一歇',
    icon: 'pause',
    titleForAdult: '暂停、等待或先看看',
    edges: ['queue.seat', 'quiet.pause', 'zipper.rest', 'join.watch', 'sport.wait', 'choose.watch'],
  },
  {
    id: 'help',
    title: '请人帮忙',
    icon: 'help',
    titleForAdult: '向身边的人请求帮助或陪伴',
    edges: [
      'zipper.open',
      'rain.umbrella',
      'quiet.move',
      'borrow.ask',
      'queue.rejoin',
      'new-room.walk',
      'rain.call',
      'zipper.hold',
      'instructions.show',
    ],
  },
  {
    id: 'ask',
    title: '想问清楚',
    icon: 'knowledge',
    titleForAdult: '确认接下来去哪儿、怎么做',
    edges: [
      'sport.teacher',
      'queue.ask',
      'borrow.shelf',
      'instructions.repeat',
      'quiet.point',
      'sport.notice',
      'rain.where',
      'instructions.point',
      'new-room.seat',
      'new-room.bag',
    ],
  },
  {
    id: 'choose',
    title: '自己选',
    icon: 'star',
    titleForAdult: '说出自己的偏好，改变或拒绝提议',
    edges: [
      'choose.change',
      'wrap-up.last',
      'zipper.hold',
      'join.own',
      'different-ideas.separate',
      'borrow.color',
      'choose.train',
      'wrap-up.later',
    ],
  },
  {
    id: 'together',
    title: '一起做',
    icon: 'collab',
    titleForAdult: '邀请、分工或协商轮流做事',
    edges: ['join.ask', 'different-ideas.takes', 'wrap-up.put', 'different-ideas.together'],
  },
];

function courseStory(path: string) {
  const { story, game, scene } = islandLink(path).query;
  return story ?? (game === 'trail' ? scene : undefined);
}

// Materialize only public, source-backed paths:
// intent → expression ← story → island, story ← course → home practice.
const stories = Object.entries(TOWN_STORIES).map(([id, story]) => ({
  id,
  story,
  island: islandPlaces.find((place) => place.activities.some((item) => item.id === id)),
  courses: CHILD_COURSE_CARDS.filter((course) => courseStory(course.presentation?.childPath ?? '') === id),
}));

export const voyages = intents.map(({ edges, ...intent }) => ({
  ...intent,
  stops: edges.flatMap((edge) => {
    const [storyId, branch] = edge.split('.');
    const node = stories.find((item) => item.id === storyId);
    const option = node?.story.branches[branch];
    return node && option ? [{ ...node, edge, branch, option }] : [];
  }),
}));

export function voyageFor(storyId: string, branch: string) {
  return voyages.find((topic) => topic.stops.some((stop) => stop.edge === storyId + '.' + branch));
}

export function voyageById(id: unknown) {
  return voyages.find((topic) => topic.id === id) ?? voyages[0];
}

export function highlightedVoyage(id: unknown) {
  const topic = voyages.find((candidate) => candidate.id === id);
  if (!topic) return;
  return {
    ...topic,
    islands: new Set(topic.stops.map((stop) => stop.island?.id)),
    activities: new Set(topic.stops.map((stop) => stop.id)),
  };
}
