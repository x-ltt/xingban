import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router';
import { useDemo } from './stores/demo';
import { allowDemo, isDemoAllowed, legacyFamilySection, openLegacyInDemo, takeLegacyPath } from './family/modes';

/**
 * 路由表。
 *
 * 家庭栏目同时用于桌面侧栏与手机菜单。
 */
export const FAMILY_ROUTES: { path: string; label: string; icon: string; short: string }[] = [
  { path: '/home', label: '首页', icon: 'home', short: '首页' },
  { path: '/child-profile', label: '孩子档案与评估', icon: 'profile', short: '档案' },
  { path: '/plan', label: '孩子的支持计划', icon: 'plan', short: '计划' },
  { path: '/courses', label: '课程与活动', icon: 'course', short: '课程' },
  { path: '/records', label: '生活记录与成长回顾', icon: 'record', short: '记录' },
  { path: '/family-support', label: '家长支持', icon: 'support', short: '支持' },
  { path: '/knowledge', label: '科普与交流', icon: 'knowledge', short: '科普' },
  { path: '/collaboration', label: '家校社协作', icon: 'collab', short: '协作' },
];

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/family' },
  { path: '/family/:section?', name: 'family', meta: { family: true }, component: () => import('./family/FamilyApp.vue') },
  { path: '/demo', redirect: () => { allowDemo(true); return takeLegacyPath(); } },
  { path: '/home', name: 'home', component: () => import('./views/HomeView.vue') },

  { path: '/child-profile', name: 'child-profile', component: () => import('./views/ProfileView.vue') },
  { path: '/child-profile/tools', name: 'tools', component: () => import('./views/ToolsView.vue') },
  { path: '/child-profile/tools/:id', name: 'tool-detail', component: () => import('./views/ToolDetail.vue') },
  { path: '/child-profile/tools/:id/fill', name: 'tool-fill', component: () => import('./views/AssessmentForm.vue') },
  { path: '/child-profile/tools/:id/result', name: 'tool-result', component: () => import('./views/AssessmentResultForm.vue') },
  { path: '/child-profile/observations/:id', name: 'family-observation', component: () => import('./views/FamilyObservationForm.vue') },
  {
    path: '/child-profile/report-r1',
    name: 'r1',
    component: () => import('./views/ReportR1.vue'),
    beforeEnter: () => useDemo().canViewAssessmentReport
      ? true
      : { name: 'child-profile', hash: '#assessment-tools', replace: true },
  },

  { path: '/plan', name: 'plan', component: () => import('./views/PlanView.vue') },
  { path: '/plan/build', name: 'plan-builder', component: () => import('./views/PlanBuilder.vue') },
  { path: '/plan/family', name: 'family-plan', component: () => import('./views/FamilyPlanView.vue') },
  { path: '/plan/child-support', name: 'town-family', component: () => import('./views/TownFamilyView.vue') },
  { path: '/plan/goal/:goalId', name: 'goal', component: () => import('./views/GoalView.vue') },
  { path: '/plan/report-r2', name: 'r2', component: () => import('./views/ReportR2.vue') },
  { path: '/plan/versions', name: 'plan-versions', component: () => import('./views/PlanVersions.vue') },

  { path: '/courses', name: 'courses', component: () => import('./views/CoursesView.vue') },
  { path: '/courses/guides', name: 'course-guides', component: () => import('./views/CourseGuidesView.vue') },
  { path: '/courses/library', name: 'course-video-library', component: () => import('./views/CourseVideoLibrary.vue') },
  { path: '/courses/video/:id', name: 'course-video', component: () => import('./views/CourseVideoView.vue') },
  {
    path: '/courses/:code(C05-A0[1-4])',
    alias: '/courses/:code(C05-A0[1-4])/run',
    redirect: (to) => to.params.code === 'C05-A01'
      ? { name: 'family-practice', params: { id: 'act' } }
      : '/family-support',
  },
  { path: '/courses/:code', name: 'course-card', component: () => import('./views/CardView.vue') },
  { path: '/courses/:code/run', name: 'course-run', component: () => import('./views/ActivityRun.vue') },

  { path: '/records', name: 'records', component: () => import('./views/RecordsView.vue') },
  { path: '/records/new', name: 'record-new', component: () => import('./views/ObservationEditor.vue') },
  { path: '/records/:id', name: 'record-detail', component: () => import('./views/ObservationEditor.vue') },
  { path: '/records/report-r3', name: 'r3', component: () => import('./views/ReportR3.vue') },
  { path: '/records/adjust', name: 'adjust', component: () => import('./views/AdjustPreview.vue') },

  { path: '/family-support', name: 'family-support', component: () => import('./views/FamilySupportView.vue') },
  { path: '/family-support/relax', redirect: { name: 'family-support' } },
  { path: '/family-support/relax/:method', name: 'family-relaxation', component: () => import('./views/FamilySupportModuleView.vue'), props: { section: 'relaxation' } },
  { path: '/family-support/history', name: 'family-practice-history', component: () => import('./views/FamilySupportModuleView.vue'), props: { section: 'history' } },
  { path: '/family-support/check-in', redirect: (to) => ({ name: 'family-support', query: to.query, hash: '#caregiving-rhythm' }) },
  { path: '/family-support/guide', name: 'family-guide', component: () => import('./views/FamilySupportModuleView.vue'), props: { section: 'guide' } },
  { path: '/family-support/more', name: 'family-more', component: () => import('./views/FamilySupportModuleView.vue'), props: { section: 'more' } },
  { path: '/parent', redirect: { name: 'family-support' } },
  { path: '/family-support/practice/:id', name: 'family-practice', component: () => import('./views/ParentPracticeView.vue') },
  { path: '/knowledge', name: 'knowledge-index', component: () => import('./views/KnowledgeView.vue') },
  { path: '/knowledge/write', name: 'knowledge-compose', component: () => import('./views/KnowledgeComposeView.vue') },
  { path: '/knowledge/share/:id', name: 'knowledge-post', component: () => import('./views/KnowledgeArticleView.vue') },
  { path: '/knowledge/:id', name: 'knowledge-article', component: () => import('./views/KnowledgeArticleView.vue') },
  { path: '/collaboration', name: 'collaboration', component: () => import('./views/CollaborationView.vue') },

  // 儿童活动空间（与家庭栏目视觉与信息量分离）
  { path: '/child-space', name: 'child-space', component: () => import('./views/TownChildView.vue') },
  { path: '/child-space/now', name: 'town-now', component: () => import('./views/TownChildView.vue') },
  { path: '/child-space/library', name: 'town-library', component: () => import('./views/TownChildView.vue') },
  { path: '/child-space/videos', name: 'town-video-library', component: () => import('./views/CourseVideoLibrary.vue') },
  { path: '/child-space/video/:id', name: 'town-video', component: () => import('./views/CourseVideoView.vue') },
  { path: '/child-space/story/:id', name: 'town-story', component: () => import('./views/TownChildView.vue') },
  { path: '/child-space/builder/:id', name: 'town-builder', component: () => import('./views/TownChildView.vue') },
  { path: '/child-space/tools', name: 'town-tools', component: () => import('./views/TownChildView.vue') },
  { path: '/child-space/workshop', name: 'town-workshop', component: () => import('./views/TownChildView.vue') },
  { path: '/child-space/rail', name: 'town-rail', component: () => import('./views/TownGameView.vue') },
  { path: '/child-space/bag', name: 'town-bag', component: () => import('./views/TownGameView.vue') },
  { path: '/child-space/routine', name: 'town-routine', component: () => import('./views/TownGameView.vue') },
  { path: '/child-space/trail', name: 'town-trail', component: () => import('./views/TownGameView.vue') },
  { path: '/child-space/draw', name: 'town-draw', component: () => import('./views/TownGameView.vue') },
  { path: '/child-space/activity/:code(C05-A0[1-4])', redirect: '/child-space/library' },
  { path: '/child-space/activity/:code', name: 'child-activity', component: () => import('./views/ChildActivity.vue') },
  { path: '/child-space/play', name: 'child-play', component: () => import('./views/PlayView.vue') },

  // 账户设置
  { path: '/settings', name: 'settings', component: () => import('./views/SettingsView.vue') },

  // 演示说明
  { path: '/about-demo', name: 'about-demo', component: () => import('./views/AboutDemo.vue') },

  { path: '/:pathMatch(.*)*', redirect: '/family' },
];

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior(to, from, saved) {
    if (saved) return saved;
    if ((to.name === 'child-profile' && to.hash === '#assessment-tools')
      || (to.name === 'tools' && to.hash === '#library-observations')) {
      return { el: to.hash, top: 122 };
    }
    if (to.name === 'town-family' && ['#town-field-note', '#town-recommend', '#town-shared-cards'].includes(to.hash)) {
      return { el: to.hash, top: 76 };
    }
    if (to.name === 'town-tools' && to.hash === '#town-saved-title') {
      return { el: to.hash, top: 14 };
    }
    if (to.name === 'family-support' && ['#caregiver-home-relax-title', '#caregiving-rhythm', '#care-week-title'].includes(to.hash)) {
      return { el: to.hash, top: 76 };
    }
    if ((to.name === 'courses' || to.name === 'town-library') && to.hash === '#video-courses') {
      return { el: to.hash, top: 82 };
    }
    if (to.name === 'courses' && to.hash === '#classified-activities-title') {
      return { el: to.hash, top: 120 };
    }
    return { top: 0 };
  },
});

router.beforeEach(to => {
  if (to.meta.family) {
    allowDemo(false);
    return true;
  }
  if (isDemoAllowed()) return true;
  const section = legacyFamilySection(to.path);
  if (section === 'legacy') openLegacyInDemo(to.fullPath);
  return { name: 'family', params: { section }, replace: true };
});
