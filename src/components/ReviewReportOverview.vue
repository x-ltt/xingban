<script setup lang="ts">
import type { Child } from '../data/demo';
import Icon from '../ui/Icon.vue';

defineProps<{
  profile?: Pick<Child, 'nickname' | 'age' | 'interests' | 'strengths' | 'communication' | 'sensory'>;
  childCode: string;
  observationCount: number;
  simulated?: boolean;
  townCount: number;
  goalCount: number;
}>();
</script>

<template>
  <div class="r3-overview">
    <section class="r3-profile" aria-labelledby="r3-profile-title">
      <header class="r3-overview-heading">
        <h2 id="r3-profile-title"><Icon name="profile" :size="19" /> 孩子资料</h2>
        <span v-if="profile?.age" class="r3-age">{{ profile.age }} 岁</span>
      </header>
      <div class="r3-overview-copy">
        <template
          v-if="
            profile &&
            (profile.interests.length || profile.strengths.length || profile.communication || profile.sensory)
          "
        >
          <div v-if="profile.interests.length" class="r3-interests">
            <span class="r3-field-label">喜欢</span>
            <ul aria-label="孩子的兴趣">
              <li v-for="interest in profile.interests" :key="interest">{{ interest }}</li>
            </ul>
          </div>
          <dl
            v-if="profile.strengths.length || profile.communication || profile.sensory"
            class="r3-profile-fields"
          >
            <div v-if="profile.strengths.length">
              <dt>优势</dt>
              <dd>{{ profile.strengths.join('、') }}</dd>
            </div>
            <div v-if="profile.communication">
              <dt>表达方式</dt>
              <dd>{{ profile.communication }}</dd>
            </div>
            <div v-if="profile.sensory">
              <dt>感官偏好</dt>
              <dd>{{ profile.sensory }}</dd>
            </div>
          </dl>
        </template>
        <p v-else class="r3-profile-code">档案代号 {{ childCode }}</p>
      </div>
    </section>

    <section class="r3-evidence" aria-labelledby="r3-evidence-title">
      <header class="r3-overview-heading">
        <h2 id="r3-evidence-title"><Icon name="chart" :size="19" /> 回顾依据</h2>
      </header>
      <div class="r3-overview-copy">
        <ul class="r3-evidence-list" aria-label="本期回顾的记录来源">
          <li>
            <strong>生活观察</strong
            ><span>{{ observationCount }} 条{{ simulated ? '模拟观察' : '已保存记录' }}</span>
          </li>
          <li>
            <strong>小城现场</strong><span>{{ townCount }} 条卡片使用与情境记录</span>
          </li>
        </ul>
        <dl class="r3-evidence-fields">
          <div>
            <dt>回顾方式</dt>
            <dd>对照发生的情境和实际用到的支持，结合孩子的表达。</dd>
          </div>
          <div v-if="goalCount > 0">
            <dt>计划目标</dt>
            <dd>{{ goalCount }} 个</dd>
          </div>
        </dl>
      </div>
    </section>
  </div>
</template>

<style scoped>
.r3-overview {
  margin-bottom: 24px;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  overflow: hidden;
}
.r3-overview > section {
  display: grid;
  grid-template-columns: minmax(114px, 19%) minmax(0, 1fr);
  align-items: start;
  gap: 9px 16px;
  padding: clamp(12px, 1.6vw, 18px);
}
.r3-overview > section + section {
  border-top: 1px solid var(--border);
}
.r3-profile {
  background: #fff7e7;
}
.r3-evidence {
  background: #fdf3eb;
}
.r3-overview-heading {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}
.r3-overview h2 {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 0;
  font-size: clamp(17px, 1.6vw, 19px);
  line-height: 1.35;
}
.r3-overview h2 svg {
  box-sizing: content-box;
  padding: 5px;
  border-radius: 8px;
  background: #f7ead4;
  color: var(--primary-strong);
  flex: none;
}
.r3-evidence h2 svg {
  background: #f4e2d5;
}
.r3-age {
  color: var(--fg-soft);
  font-size: var(--fs-sm);
  padding-inline-start: 36px;
}
.r3-overview-copy {
  min-width: 0;
  overflow-wrap: anywhere;
}
.r3-interests {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
}
.r3-interests ul,
.r3-evidence-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.r3-interests ul {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.r3-interests li {
  padding: 2px 7px;
  border-radius: 6px;
  background: #f8f0e2;
  font-size: var(--fs-sm);
}
.r3-field-label,
.r3-overview dt {
  font-size: var(--fs-sm);
  font-weight: 700;
}
.r3-profile-fields {
  display: grid;
  gap: 4px;
  margin: 0;
}
.r3-interests + .r3-profile-fields {
  margin-top: 7px;
}
.r3-profile-fields > div {
  display: grid;
  grid-template-columns: 4.4em minmax(0, 1fr);
  align-items: baseline;
  gap: 4px 8px;
}
.r3-evidence-fields {
  display: flex;
  flex-wrap: wrap;
  gap: 3px 15px;
  margin: 9px 0 0;
}
.r3-evidence-fields > div {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 6px;
}
.r3-overview dd {
  margin: 0;
  color: var(--fg);
  font-size: var(--fs-sm);
  line-height: 1.6;
}
.r3-profile-code {
  margin: 3px 0 0;
  color: var(--fg-soft);
  font-size: var(--fs-sm);
}
.r3-evidence-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
  gap: 4px 15px;
}
.r3-evidence-list li {
  display: grid;
  align-content: start;
  gap: 1px;
  padding: 2px 0;
  font-size: var(--fs-sm);
}
.r3-evidence-list span {
  color: var(--fg-soft);
}
@media (max-width: 680px) {
  .r3-overview {
    margin-bottom: 18px;
  }
  .r3-overview > section {
    grid-template-columns: minmax(0, 1fr);
  }
  .r3-overview-heading {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
  }
  .r3-age {
    padding-inline-start: 0;
  }
}
@media print {
  .r3-overview > section {
    break-inside: avoid;
  }
}
</style>
