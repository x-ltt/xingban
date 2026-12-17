<script setup lang="ts">
import { computed, nextTick, ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter, RouterLink, RouterView } from 'vue-router';
import { FAMILY_ROUTES } from './routing/navigation';
import { useDemo } from './stores/demo';
import { applyDocumentSettings, normalizeSettings } from './lib/settings';
import { isEntryLocation, readLastPath, writeLastPath } from './lib/lastVisit';
import Icon from './ui/Icon.vue';
import BackButton from './ui/BackButton.vue';
import Pet from './components/Pet.vue';
import TimeUseReminder from './components/TimeUseReminder.vue';

const store = useDemo();
const route = useRoute();
const router = useRouter();

const child = computed(() => store.child);
const isChildSpace = computed(() => String(route.path).startsWith('/child-space'));
const isReport = computed(() => /^r[123]$/.test(String(route.name || '')));
const showPlanReturn = computed(
  () =>
    route.path.startsWith('/plan/') ||
    (route.name === 'course-card' &&
      typeof route.query.goalId === 'string' &&
      typeof route.query.planVersion === 'string'),
);
const townLinks = [
  { label: '首页', to: '/child-space', icon: 'home', views: ['child-space'] },
  {
    label: '去探索',
    to: '/child-space/library',
    icon: 'star',
    views: [
      'town-library',
      'town-video-library',
      'town-video',
      'town-story',
      'child-activity',
      'town-workshop',
      'town-rail',
      'town-bag',
      'town-routine',
      'town-trail',
      'town-draw',
      'child-play',
    ],
  },
  { label: '现在用', to: '/child-space/now', icon: 'knowledge', views: ['town-now'] },
  { label: '我的卡片', to: '/child-space/tools', icon: 'plan', views: ['town-tools', 'town-builder'] },
];

/** 手机底栏只放 5 项常用；其余通过"更多"菜单进入 */
const MOBILE = ['/home', '/child-profile', '/plan', '/courses', '/records'];

/** 手机菜单的「孩子与设置」分组。 */
const MENU_EXTRA = [
  { path: '/child-space', label: '童屿小岛', icon: 'star' },
  { path: '/settings', label: '账户与设置', icon: 'gear' },
  { path: '/about-demo', label: '关于本演示', icon: 'help' },
];

const menuOpen = ref(false);
const menuBtn = ref<HTMLElement | null>(null);
const menuPanel = ref<HTMLElement | null>(null);

function openMenu() {
  menuOpen.value = true;
  nextTick(() => menuPanel.value?.querySelector<HTMLElement>('a')?.focus());
}
function closeMenu(returnFocus = false) {
  menuOpen.value = false;
  if (returnFocus) nextTick(() => menuBtn.value?.focus());
}
function toggleMenu() {
  if (menuOpen.value) closeMenu();
  else openMenu();
}

/** Esc 关闭并把焦点还给按钮；Tab 在面板内循环 */
function onMenuKeydown(e: KeyboardEvent) {
  if (!menuOpen.value) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    closeMenu(true);
    return;
  }
  if (e.key !== 'Tab') return;
  const items = Array.from(menuPanel.value?.querySelectorAll<HTMLElement>('a, button') || []);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

/** 点面板外部关闭 */
function onDocPointerDown(e: PointerEvent) {
  if (!menuOpen.value) return;
  const t = e.target as Node;
  if (menuPanel.value?.contains(t) || menuBtn.value?.contains(t)) return;
  closeMenu();
}

function isActive(path: string) {
  return route.path === path || route.path.startsWith(path + '/');
}

// 减少动作偏好写到 html 上，全局 CSS 与点点都读它
watch(
  () => store.prefs.reduceMotion,
  (v) => {
    document.documentElement.classList.toggle('reduce-motion', v);
  },
  { immediate: true },
);

// 外观与无障碍：配色、对比度、疏密、键盘焦点、点击区域、正文字号。
// 全部走同一个 applyDocumentSettings，避免「这里设了、那里还是旧值」。
watch(
  () => normalizeSettings(store.prefs),
  (prefs) => {
    applyDocumentSettings(prefs, document.documentElement);
  },
  { immediate: true, deep: true },
);

// 记住上次停留的页面（只记路径），供设置里「打开后先去」使用。
watch(
  () => route.fullPath,
  (path) => {
    writeLastPath(typeof localStorage === 'undefined' ? null : localStorage, path);
  },
  { immediate: true },
);

// 只有「刚打开」时才按设置跳转；页面内点链接不会被拽回去。
function goStartupPage() {
  const prefs = normalizeSettings(store.prefs);
  if (prefs.startupPage !== 'last') return;
  if (!isEntryLocation(window.location.hash)) return;
  const saved = readLastPath(localStorage);
  if (!saved || saved === route.path) return;
  void router.replace(saved);
}

// 路由变化时收起菜单
watch(
  () => route.fullPath,
  () => {
    if (menuOpen.value) closeMenu();
  },
);

onMounted(() => {
  document.documentElement.classList.toggle('reduce-motion', store.prefs.reduceMotion);
  applyDocumentSettings(normalizeSettings(store.prefs), document.documentElement);
  goStartupPage();
  document.addEventListener('pointerdown', onDocPointerDown);
  document.addEventListener('keydown', onMenuKeydown);
});

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocPointerDown);
  document.removeEventListener('keydown', onMenuKeydown);
  applyDocumentSettings(normalizeSettings({}), document.documentElement);
});
</script>

<template>
  <a class="skip-link" href="#main">跳到主要内容</a>

  <div class="shell" :class="{ 'child-mode': isChildSpace }">
    <!-- 桌面侧栏 -->
    <aside v-if="!isChildSpace" class="sidebar no-print" aria-label="主导航">
      <div class="brand">
        <img class="brand-mark" src="/brand/xingban-milky-yellow.png" alt="" width="44" height="44" />
        <div class="brand-text">
          <strong>童屿同行</strong>
          <span>合成演示</span>
        </div>
      </div>

      <div>
        <div class="nav-group-label">家庭工作台</div>
        <nav>
          <RouterLink
            v-for="r in FAMILY_ROUTES"
            :key="r.path"
            :to="r.path"
            :class="{ active: isActive(r.path) }"
          >
            <Icon :name="r.icon" />
            <span>{{ r.label }}</span>
          </RouterLink>
        </nav>
      </div>

      <div>
        <div class="nav-group-label">孩子与设置</div>
        <nav>
          <RouterLink to="/child-space" :class="{ active: isActive('/child-space') }">
            <Icon name="star" />
            <span>童屿小岛</span>
          </RouterLink>
          <RouterLink to="/settings" :class="{ active: isActive('/settings') }">
            <Icon name="gear" />
            <span>账户与设置</span>
          </RouterLink>
          <RouterLink to="/about-demo" :class="{ active: isActive('/about-demo') }">
            <Icon name="help" />
            <span>关于本演示</span>
          </RouterLink>
          <RouterLink to="/family"><Icon name="back" /><span>回我的家庭</span></RouterLink>
        </nav>
      </div>
    </aside>

    <div class="main">
      <header v-if="isChildSpace" class="town-navigation no-print" data-pet-navigation>
        <div class="town-navigation-inner">
          <RouterLink to="/child-space" class="town-brand" aria-label="童屿小岛演示首页">
            <img src="/brand/xingban-milky-yellow.png" alt="" width="38" height="38" />
            <span>童屿小岛</span>
            <span class="small muted">演示</span>
          </RouterLink>
          <nav aria-label="小城导航" class="town-links">
            <RouterLink
              v-for="link in townLinks"
              :key="link.to"
              :to="link.to"
              :class="{ 'current-town-link': link.views.includes(String(route.name)) }"
              :aria-current="
                link.views.includes(String(route.name))
                  ? route.path === link.to
                    ? 'page'
                    : 'location'
                  : undefined
              "
            >
              <Icon :name="link.icon" :size="19" />
              <span>{{ link.label }}</span>
            </RouterLink>
          </nav>
          <RouterLink to="/home" class="town-family-link"
            >家长端 <Icon name="external" :size="14"
          /></RouterLink>
        </div>
      </header>
      <!-- 手机顶栏：品牌 + 当前儿童 + "更多"菜单 -->
      <div v-if="!isChildSpace" class="mobile-top no-print" data-pet-navigation>
        <img class="brand-mark" src="/brand/xingban-milky-yellow.png" alt="" width="36" height="36" />
        <div class="brand-text"><strong>童屿同行</strong></div>
        <div class="spacer" data-pet-dock style="flex: 1"></div>
        <BackButton v-if="showPlanReturn" to="/plan" class="plan-return" aria-label="返回孩子的支持计划"
          >回计划</BackButton
        >
        <span v-else class="child-avatar">{{ child.nickname.slice(0, 1) }}</span>
        <button
          ref="menuBtn"
          type="button"
          class="mobile-menu-btn"
          :aria-expanded="menuOpen"
          aria-controls="mobile-menu"
          aria-haspopup="true"
          @click="toggleMenu"
        >
          {{ menuOpen ? '关闭' : '菜单' }}
        </button>
      </div>

      <!-- 手机菜单面板：家庭栏目 + 孩子空间 + 设置 -->
      <div
        v-if="!isChildSpace && menuOpen"
        id="mobile-menu"
        ref="menuPanel"
        class="mobile-menu no-print"
        role="dialog"
        aria-modal="true"
        aria-label="全部栏目"
      >
        <div class="mobile-menu-head">
          <strong>全部栏目</strong>
          <button type="button" class="small" @click="closeMenu(true)">关闭</button>
        </div>

        <div class="mobile-menu-group">
          <div class="nav-group-label">家庭工作台</div>
          <nav>
            <RouterLink
              v-for="r in FAMILY_ROUTES"
              :key="r.path"
              :to="r.path"
              :class="{ active: isActive(r.path) }"
              :aria-current="isActive(r.path) ? 'page' : undefined"
              @click="closeMenu()"
            >
              <Icon :name="r.icon" />
              <span>{{ r.label }}</span>
            </RouterLink>
          </nav>
        </div>

        <div class="mobile-menu-group">
          <div class="nav-group-label">孩子与设置</div>
          <nav>
            <RouterLink to="/family">回我的家庭</RouterLink>
            <RouterLink
              v-for="m in MENU_EXTRA"
              :key="m.path"
              :to="m.path"
              :class="{ active: isActive(m.path) }"
              :aria-current="isActive(m.path) ? 'page' : undefined"
              @click="closeMenu()"
            >
              <Icon :name="m.icon" />
              <span>{{ m.label }}</span>
            </RouterLink>
          </nav>
        </div>
      </div>

      <!-- 桌面顶栏 -->
      <div
        v-if="!isChildSpace"
        class="topbar no-print"
        data-pet-navigation
        :class="{ 'home-context-bar': route.name === 'home' }"
      >
        <BackButton v-if="showPlanReturn" to="/plan" class="plan-return" aria-label="返回孩子的支持计划"
          >回计划</BackButton
        >
        <span class="demo-flag">演示资料</span>
        <div class="spacer"></div>
        <div class="child-pill">
          <span class="child-avatar">{{ child.nickname.slice(0, 1) }}</span>
          <span class="child-pill-name"
            >当前儿童 · <strong>{{ child.nickname }}</strong></span
          >
          <span class="small muted">{{ child.age }} 岁</span>
        </div>
        <RouterLink to="/settings" class="btn small" style="text-decoration: none">设置</RouterLink>
      </div>

      <main id="main" class="content" :class="{ narrow: isReport }">
        <RouterView />
      </main>
    </div>
  </div>

  <!-- 手机底栏：5 项常用 + 侧栏没有的栏目通过顶栏"菜单"进入 -->
  <div v-if="!isChildSpace" class="mobile-bottom no-print" aria-label="主要栏目">
    <RouterLink
      v-for="p in MOBILE"
      :key="p"
      :to="p"
      :class="{ active: isActive(p) }"
      :aria-current="isActive(p) ? 'page' : undefined"
    >
      <Icon :name="(FAMILY_ROUTES.find((r) => r.path === p) || { icon: 'home' }).icon" :size="22" />
      <span>{{ (FAMILY_ROUTES.find((r) => r.path === p) || { short: '' }).short }}</span>
    </RouterLink>
    <button
      type="button"
      class="mobile-more"
      :class="{ active: menuOpen }"
      :aria-expanded="menuOpen"
      aria-controls="mobile-menu"
      @click="toggleMenu"
    >
      <Icon name="plan" :size="22" />
      <span>更多</span>
    </button>
  </div>

  <!-- 全局唯一一个点点，挂在根部，脱离页面内容流 -->
  <Pet />

  <!-- 屏幕用时提醒：默认关闭，只有设置了分钟数才会出现。挂在根部才能跨栏目持续计时。 -->
  <TimeUseReminder />
</template>

<style scoped>
.plan-return {
  flex: none;
  white-space: nowrap;
}
.home-context-bar {
  padding-block: 4px;
}
.home-context-bar .child-pill {
  padding-block: 3px;
}
.home-context-bar .btn.small {
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding-block: 4px;
}
@media (max-width: 1000px) {
  .topbar .plan-return {
    display: none;
  }
  .mobile-top .plan-return {
    padding-inline: 8px;
  }
  .home-context-bar .btn.small {
    min-height: 44px;
  }
}
@media (max-width: 360px) {
  .mobile-top:has(.plan-return) {
    gap: 5px;
    padding-inline: 8px;
  }
  .mobile-top:has(.plan-return) .spacer {
    display: none;
  }
  .mobile-top:has(.plan-return) .brand-mark {
    width: 32px;
    height: 32px;
  }
  .mobile-top:has(.plan-return) .brand-text {
    min-width: 0;
  }
  .mobile-top:has(.plan-return) .brand-text strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .mobile-top .plan-return {
    margin-inline-start: auto;
  }
  .mobile-top:has(.plan-return) .mobile-menu-btn {
    min-width: 44px;
    padding-inline: 8px;
    white-space: nowrap;
  }
}
@media (max-width: 420px) {
  .home-context-bar {
    gap: 4px;
    padding-inline: 10px;
  }
  .home-context-bar .demo-flag,
  .home-context-bar .btn.small {
    flex: none;
    white-space: nowrap;
  }
  .home-context-bar .demo-flag {
    padding-inline: 7px;
  }
  .home-context-bar .child-pill {
    min-width: 0;
    gap: 5px;
    padding-inline: 6px;
    white-space: nowrap;
  }
  .home-context-bar .child-pill-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .home-context-bar .btn.small {
    padding-inline: 9px;
  }
}
.shell.child-mode {
  grid-template-columns: minmax(0, 1fr);
}
.child-mode .content {
  padding: 0;
  max-width: none;
}
.town-navigation {
  background: var(--card);
  border-bottom: 1px solid var(--border);
}
.town-navigation-inner {
  width: min(100%, 1250px);
  margin: 0 auto;
  padding: 9px clamp(12px, 3vw, 30px);
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 12px;
  align-items: center;
  color: var(--fg);
}
.town-navigation a {
  color: inherit;
  text-decoration: none;
}
.town-brand,
.town-family-link,
.town-links a {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 44px;
  font-weight: 700;
}
.town-brand {
  white-space: nowrap;
}
.town-brand img {
  border-radius: 12px;
}
.town-links {
  display: flex;
  justify-content: center;
  gap: 6px;
}
.town-links a,
.town-family-link {
  border-radius: 12px;
  padding: 4px 10px;
}
.town-links a {
  border: 1px solid transparent;
}
.town-links a:hover,
.town-family-link:hover {
  background: var(--bg-sunk);
}
.town-links .current-town-link {
  background: var(--primary-tint);
  border-color: var(--primary-line);
  color: var(--fg);
}
.town-navigation .town-family-link {
  color: var(--fg-soft);
  font-size: 0.9rem;
  white-space: nowrap;
}
@media (max-width: 800px) {
  .town-navigation-inner {
    grid-template-columns: 1fr auto;
    gap: 4px;
    padding-top: 4px;
  }
  .town-brand {
    justify-self: start;
  }
  .town-links {
    grid-row: 2;
    grid-column: 1 / -1;
  }
}
@media (max-width: 500px) {
  .town-links {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 4px;
  }
  .town-links a {
    flex-direction: column;
    gap: 3px;
    padding: 5px 1px;
    font-size: 0.875rem;
    line-height: 1.3;
    text-align: center;
  }
}

/* 手机"更多"菜单 */
.mobile-menu-btn {
  min-height: 36px;
  padding: 4px 12px;
  font-size: 13px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: var(--card);
}

.mobile-menu {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: var(--bg);
  overflow-y: auto;
  padding: var(--sp-4) var(--sp-4) 96px;
}
.mobile-menu-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: var(--sp-3);
  border-bottom: 1px solid var(--border);
  margin-bottom: var(--sp-3);
}
.mobile-menu-group {
  margin-bottom: var(--sp-4);
}
.mobile-menu nav {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.mobile-menu nav a {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  min-height: 52px;
  padding: 10px var(--sp-3);
  border-radius: var(--r-sm);
  color: var(--fg-soft);
  text-decoration: none;
  font-size: 16px;
  border: 1px solid transparent;
}
.mobile-menu nav a:hover {
  background: var(--bg-sunk);
}
.mobile-menu nav a.active {
  background: var(--primary-tint);
  color: var(--primary-strong);
  font-weight: 600;
  border-color: var(--primary-line);
}

/* 底栏第 6 个按钮（更多） */
.mobile-bottom {
  grid-template-columns: repeat(6, 1fr);
}
.mobile-more {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 8px 2px;
  font-size: 11px;
  color: var(--muted);
  background: transparent;
  border: none;
  border-radius: 0;
  min-height: 56px;
}
.mobile-more.active {
  color: var(--fg);
  background: var(--primary-tint);
  font-weight: 600;
}
</style>
