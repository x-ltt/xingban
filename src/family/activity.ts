// Map public catalogue links only. Never forward a legacy URL into the demo router.
export function islandLink(path: string) {
  const [pathname, search] = path.split('?');
  const parts = pathname.split('/');
  const activity = parts[2];
  const query: Record<string, string> = {};
  if (activity === 'story' || activity === 'builder') query.story = parts[3];
  else query.game = activity === 'activity' ? 'play' : activity;
  const options = new URLSearchParams(search);
  for (const key of ['scene', 'mode', 'echo']) {
    const value = options.get(key);
    if (value && /^[a-z-]+$/.test(value)) query[key] = value;
  }
  return { path: '/family/island', query };
}
export function familyLink(path: string) {
  if (path.startsWith('/courses/')) return { path: '/family/courses', query: { code: path.split('/')[2] } };
  if (path.startsWith('/child-space/')) return islandLink(path);
  return { path: '/family/courses' };
}
