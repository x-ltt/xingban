import type { RouteRecordRaw } from 'vue-router';
import { useDemo } from '../stores/demo';
import { activities } from './activities';

export const demoRoutes: RouteRecordRaw[] = [
  { path: '/home', name: 'home', component: () => import('../views/HomeView.vue') },

  { path: '/child-profile', name: 'child-profile', component: () => import('../views/ProfileView.vue') },
  { path: '/child-profile/tools', name: 'tools', component: () => import('../views/ToolsView.vue') },
  {
    path: '/child-profile/tools/:id',
    name: 'tool-detail',
    component: () => import('../views/ToolDetail.vue'),
  },
  {
    path: '/child-profile/tools/:id/fill',
    name: 'tool-fill',
    component: () => import('../views/AssessmentForm.vue'),
  },
  {
    path: '/child-profile/tools/:id/result',
    name: 'tool-result',
    component: () => import('../views/AssessmentResultForm.vue'),
  },
  {
    path: '/child-profile/observations/:id',
    name: 'family-observation',
    component: () => import('../views/FamilyObservationForm.vue'),
  },
  {
    path: '/child-profile/report-r1',
    name: 'r1',
    component: () => import('../views/ReportR1.vue'),
    beforeEnter: () =>
      useDemo().canViewAssessmentReport
        ? true
        : { name: 'child-profile', hash: '#assessment-tools', replace: true },
  },

  { path: '/plan', name: 'plan', component: () => import('../views/PlanView.vue') },
  { path: '/plan/build', name: 'plan-builder', component: () => import('../views/PlanBuilder.vue') },
  { path: '/plan/family', name: 'family-plan', component: () => import('../views/FamilyPlanView.vue') },
  {
    path: '/plan/child-support',
    name: 'town-family',
    component: () => import('../views/TownFamilyView.vue'),
  },
  { path: '/plan/goal/:goalId', name: 'goal', component: () => import('../views/GoalView.vue') },
  { path: '/plan/report-r2', name: 'r2', component: () => import('../views/ReportR2.vue') },
  { path: '/plan/versions', name: 'plan-versions', component: () => import('../views/PlanVersions.vue') },

  { path: '/courses', name: 'courses', component: () => import('../views/CoursesView.vue') },
  {
    path: '/courses/guides',
    name: 'course-guides',
    component: () => import('../views/CourseGuidesView.vue'),
  },
  {
    path: '/courses/library',
    name: 'course-video-library',
    component: () => import('../views/CourseVideoLibrary.vue'),
  },
  {
    path: '/courses/video/:id',
    name: 'course-video',
    component: () => import('../views/CourseVideoView.vue'),
  },
  {
    path: '/courses/:code(C05-A0[1-4])',
    alias: '/courses/:code(C05-A0[1-4])/run',
    redirect: (to) =>
      to.params.code === 'C05-A01' ? { name: 'family-practice', params: { id: 'act' } } : '/family-support',
  },
  { path: '/courses/:code', name: 'course-card', component: () => import('../views/CardView.vue') },
  { path: '/courses/:code/run', name: 'course-run', component: () => import('../views/ActivityRun.vue') },

  { path: '/records', name: 'records', component: () => import('../views/RecordsView.vue') },
  { path: '/records/new', name: 'record-new', component: () => import('../views/ObservationEditor.vue') },
  { path: '/records/:id', name: 'record-detail', component: () => import('../views/ObservationEditor.vue') },
  { path: '/records/report-r3', name: 'r3', component: () => import('../views/ReportR3.vue') },
  { path: '/records/adjust', name: 'adjust', component: () => import('../views/AdjustPreview.vue') },

  {
    path: '/family-support',
    name: 'family-support',
    component: () => import('../views/FamilySupportView.vue'),
  },
  { path: '/family-support/relax', redirect: { name: 'family-support' } },
  {
    path: '/family-support/relax/:method',
    name: 'family-relaxation',
    component: () => import('../views/FamilySupportModuleView.vue'),
    props: { section: 'relaxation' },
  },
  {
    path: '/family-support/history',
    name: 'family-practice-history',
    component: () => import('../views/FamilySupportModuleView.vue'),
    props: { section: 'history' },
  },
  {
    path: '/family-support/check-in',
    redirect: (to) => ({ name: 'family-support', query: to.query, hash: '#caregiving-rhythm' }),
  },
  {
    path: '/family-support/guide',
    name: 'family-guide',
    component: () => import('../views/FamilySupportModuleView.vue'),
    props: { section: 'guide' },
  },
  {
    path: '/family-support/more',
    name: 'family-more',
    component: () => import('../views/FamilySupportModuleView.vue'),
    props: { section: 'more' },
  },
  { path: '/parent', redirect: { name: 'family-support' } },
  {
    path: '/family-support/practice/:id',
    name: 'family-practice',
    component: () => import('../views/ParentPracticeView.vue'),
  },
  { path: '/knowledge', name: 'knowledge-index', component: () => import('../views/KnowledgeView.vue') },
  {
    path: '/knowledge/write',
    name: 'knowledge-compose',
    component: () => import('../views/KnowledgeComposeView.vue'),
  },
  {
    path: '/knowledge/share/:id',
    name: 'knowledge-post',
    component: () => import('../views/KnowledgeArticleView.vue'),
  },
  {
    path: '/knowledge/:id',
    name: 'knowledge-article',
    component: () => import('../views/KnowledgeArticleView.vue'),
  },
  {
    path: '/collaboration',
    name: 'collaboration',
    component: () => import('../views/CollaborationView.vue'),
  },

  ...activities,
  // 账户设置
  { path: '/settings', name: 'settings', component: () => import('../views/SettingsView.vue') },

  // 演示说明
  { path: '/about-demo', name: 'about-demo', component: () => import('../views/AboutDemo.vue') },
];
