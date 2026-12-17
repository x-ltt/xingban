import type { RouteRecordRaw } from 'vue-router';

export const activities: RouteRecordRaw[] = [
  // 儿童活动空间（与家庭栏目视觉与信息量分离）
  { path: '/child-space', name: 'child-space', component: () => import('../views/TownChildView.vue') },
  { path: '/child-space/now', name: 'town-now', component: () => import('../views/TownChildView.vue') },
  {
    path: '/child-space/library',
    name: 'town-library',
    component: () => import('../views/TownChildView.vue'),
  },
  {
    path: '/child-space/videos',
    name: 'town-video-library',
    component: () => import('../views/CourseVideoLibrary.vue'),
  },
  {
    path: '/child-space/video/:id',
    name: 'town-video',
    component: () => import('../views/CourseVideoView.vue'),
  },
  {
    path: '/child-space/story/:id',
    name: 'town-story',
    component: () => import('../views/TownChildView.vue'),
  },
  {
    path: '/child-space/builder/:id',
    name: 'town-builder',
    component: () => import('../views/TownChildView.vue'),
  },
  { path: '/child-space/tools', name: 'town-tools', component: () => import('../views/TownChildView.vue') },
  {
    path: '/child-space/workshop',
    name: 'town-workshop',
    component: () => import('../views/TownChildView.vue'),
  },
  { path: '/child-space/rail', name: 'town-rail', component: () => import('../views/TownGameView.vue') },
  { path: '/child-space/bag', name: 'town-bag', component: () => import('../views/TownGameView.vue') },
  {
    path: '/child-space/routine',
    name: 'town-routine',
    component: () => import('../views/TownGameView.vue'),
  },
  { path: '/child-space/trail', name: 'town-trail', component: () => import('../views/TownGameView.vue') },
  { path: '/child-space/draw', name: 'town-draw', component: () => import('../views/TownGameView.vue') },
  { path: '/child-space/activity/:code(C05-A0[1-4])', redirect: '/child-space/library' },
  {
    path: '/child-space/activity/:code',
    name: 'child-activity',
    component: () => import('../views/ChildActivity.vue'),
  },
  { path: '/child-space/play', name: 'child-play', component: () => import('../views/PlayView.vue') },
];
