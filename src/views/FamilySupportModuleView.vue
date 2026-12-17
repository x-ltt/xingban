<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { useDemo } from '../stores/demo';
import type { ParentPracticeRecord } from '../data/caregiver';
import { relaxationMethod } from '../components/parent/relaxation-methods';
import Icon from '../ui/Icon.vue';
import CaregiverPracticeHistory from '../components/parent/CaregiverPracticeHistory.vue';
import CaregiverSupportOptions from '../components/parent/CaregiverSupportOptions.vue';
import ParentGuide from '../components/parent/ParentGuide.vue';
import ParentRelaxationStudio from '../components/parent/ParentRelaxationStudio.vue';

const props = defineProps<{ section: 'relaxation' | 'history' | 'guide' | 'more' }>();
const store = useDemo();
const route = useRoute();
const router = useRouter();
const methodKey = computed(() => String(route.params.method || ''));
const chosen = computed(() => relaxationMethod(methodKey.value));
const practiceList = { name: 'family-support', hash: '#caregiver-home-relax-title' };
const sections = {
  relaxation: { title: '放松练习', description: '选一个现在做得来的练习，时间和声音都可以自己调。' },
  history: { title: '我的练习记录', description: '回看练习时间、当时的感受和给自己留下的小行动。' },
  guide: { title: '具体怎么陪', description: '先说一句，再陪孩子做眼前的一步。' },
  more: { title: '需要更多支持', description: '复制想说的话，把时间和地点换成你们的情况。' },
};
const isSupportPage = computed(() => props.section === 'guide' || props.section === 'more');
const title = computed(() =>
  props.section === 'relaxation' && methodKey.value
    ? (chosen.value?.subtitle ?? '找不到这项练习')
    : sections[props.section].title,
);
const saveError = ref('');
const returning = ref(false);
watch(methodKey, () => {
  saveError.value = '';
});

async function savePractice(record: ParentPracticeRecord, returnToList = false) {
  if (returning.value) return;
  const history = store.caregiver.practiceHistory;
  const existing = history.find((item) => item.id === record.id);
  const unchanged =
    existing && existing.feedback === record.feedback && existing.takeaway === record.takeaway;
  const saved =
    unchanged ||
    store.saveCaregiver({
      practiceHistory: existing
        ? history.map((item) => (item.id === record.id ? record : item))
        : [record, ...history],
    });
  saveError.value = saved ? '' : '这次没有存上，写下的感受还在这里，可以再试一次。';
  if (saved && returnToList) {
    returning.value = true;
    try {
      const failure = await router.replace(practiceList);
      if (failure && route.name === 'family-relaxation') saveError.value = '这次已保存，可以再点一下返回。';
    } catch {
      saveError.value = '这次已保存，可以再点一下返回。';
    } finally {
      returning.value = false;
    }
  }
}
</script>

<template>
  <div
    class="caregiver-workspace"
    :class="{ 'is-relaxation': section === 'relaxation', 'is-support-page': isSupportPage }"
  >
    <div class="workspace-links">
      <BackButton :to="section === 'relaxation' ? practiceList : { name: 'family-support' }">
        {{ section === 'relaxation' ? '放松练习' : '家长支持' }}
      </BackButton>
      <RouterLink v-if="section === 'relaxation' && chosen" :to="{ name: 'family-practice-history' }"
        >我的练习记录 <Icon name="arrow" :size="16"
      /></RouterLink>
    </div>
    <header v-if="section !== 'relaxation' || !chosen" class="workspace-heading">
      <h1>{{ title }}</h1>
      <p>{{ sections[section].description }}</p>
    </header>
    <template v-if="section === 'relaxation'">
      <ParentRelaxationStudio
        v-if="chosen"
        :key="chosen.key"
        :method="chosen"
        :save-error="saveError"
        :returning="returning"
        @save="savePractice"
      />
    </template>
    <CaregiverPracticeHistory v-else-if="section === 'history'" :history="store.caregiver.practiceHistory" />
    <ParentGuide v-else-if="section === 'guide'" />
    <CaregiverSupportOptions v-else />
  </div>
</template>

<style scoped>
.caregiver-workspace {
  display: grid;
  gap: 14px;
}
.caregiver-workspace.is-relaxation {
  width: min(100%, 720px);
  margin-inline: auto;
}
.caregiver-workspace.is-support-page {
  width: min(100%, 1020px);
  margin-inline: auto;
  gap: var(--sp-4);
}
.workspace-links {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 16px;
}
.is-relaxation .workspace-links {
  justify-content: space-between;
  gap: 0 10px;
}
.workspace-links a:not(.back-button) {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 44px;
  font-size: var(--fs-sm);
}
.workspace-heading {
  padding: 13px clamp(13px, 2.4vw, 24px);
  border: 1px solid #ead9b9;
  border-radius: var(--r-md);
  background: #faeed4;
}
.workspace-heading h1 {
  margin: 0;
  font-size: clamp(1.4rem, 2.6vw, 2.05rem);
}
.workspace-heading p {
  margin: 4px 0 0;
  color: #69523d;
}
.is-support-page .workspace-heading {
  padding: 0 0 var(--sp-1);
  border: 0;
  background: transparent;
}
.is-support-page .workspace-heading h1 {
  font-size: clamp(1.625em, 2.6vw, 2.05rem);
}
.is-support-page .workspace-heading p {
  color: var(--fg-soft);
}
</style>
