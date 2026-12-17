import type { RouterScrollBehavior } from 'vue-router';

const offsets: Record<string, Record<string, number>> = {
  'child-profile': { '#assessment-tools': 122 },
  tools: { '#library-observations': 122 },
  'town-family': { '#town-field-note': 76, '#town-recommend': 76, '#town-shared-cards': 76 },
  'town-tools': { '#town-saved-title': 14 },
  'family-support': { '#caregiver-home-relax-title': 76, '#caregiving-rhythm': 76, '#care-week-title': 76 },
  courses: { '#video-courses': 82, '#classified-activities-title': 120 },
  'town-library': { '#video-courses': 82 },
};

export const scrollBehavior: RouterScrollBehavior = (to, _from, saved) => {
  if (saved) return saved;
  const offset = offsets[String(to.name)]?.[to.hash];
  return offset === undefined ? { top: 0 } : { el: to.hash, top: offset };
};
