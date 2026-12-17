import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router';
import { demoRoutes } from './routing/demo';
import { scrollBehavior } from './routing/scroll';
import {
  allowDemo,
  isDemoAllowed,
  legacyFamilySection,
  openLegacyInDemo,
  takeLegacyPath,
} from './family/modes';

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/family' },
  {
    path: '/family/:section?',
    name: 'family',
    meta: { family: true },
    component: () => import('./family/FamilyApp.vue'),
  },
  {
    path: '/demo',
    redirect: () => {
      allowDemo(true);
      return takeLegacyPath();
    },
  },
  ...demoRoutes,
  { path: '/:pathMatch(.*)*', redirect: '/family' },
];

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior,
});

router.beforeEach((to) => {
  if (to.meta.family) {
    allowDemo(false);
    return true;
  }
  if (isDemoAllowed()) return true;
  const section = legacyFamilySection(to.path);
  if (section === 'legacy') openLegacyInDemo(to.fullPath);
  return { name: 'family', params: { section }, replace: true };
});
