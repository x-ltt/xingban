<script setup lang="ts">
import { RouterLink } from 'vue-router';
import Icon from '../ui/Icon.vue';
import CaregiverCheckin from '../components/parent/CaregiverCheckin.vue';
import CaregiverRelaxationChoices from '../components/parent/CaregiverRelaxationChoices.vue';
</script>

<template>
  <div class="caregiver-page">
    <header class="caregiver-hero">
      <div class="caregiver-hero-copy">
        <h1>也给自己一点照顾</h1>
        <p>歇一会儿，记下今天的感受，或找一个能用在家里的陪伴方法。</p>
      </div>
      <div class="caregiver-illustration">
        <img src="/media/caregiver-quiet-nook.png" alt="" width="1536" height="1024" />
      </div>
    </header>

    <div class="caregiver-main">
      <section class="caregiver-practice" aria-labelledby="caregiver-home-relax-title">
        <h2 id="caregiver-home-relax-title">放松练习</h2>
        <div class="caregiver-home-relax">
          <CaregiverRelaxationChoices />
          <RouterLink
            :to="{ name: 'family-practice-history' }"
            class="caregiver-history-link"
            aria-labelledby="caregiver-history-title"
            aria-describedby="caregiver-history-description"
            data-pet-avoid
          >
            <span class="caregiver-history-icon"><Icon name="plan" :size="20" /></span>
            <span class="caregiver-history-copy">
              <strong id="caregiver-history-title">我的练习记录</strong>
              <small id="caregiver-history-description">回看每次练习的时长和感受</small>
            </span>
            <Icon name="arrow" :size="17" />
          </RouterLink>
        </div>
      </section>

      <section class="caregiver-family" aria-labelledby="caregiver-family-title">
        <h2 id="caregiver-family-title">陪伴与分担</h2>
        <RouterLink
          :to="{ name: 'family-guide' }"
          class="caregiver-family-link caregiver-guide-card"
          aria-labelledby="family-guide-title"
          data-pet-avoid
        >
          <div class="family-card-title">
            <span class="family-icon"><Icon name="knowledge" :size="21" /></span>
            <h3 id="family-guide-title">具体怎么陪</h3>
            <Icon name="arrow" :size="17" />
          </div>
          <p>看看遇到等待、换地方或想休息时，可以怎么做、怎么开口。</p>
          <div class="family-example">
            <strong>比如，排队时孩子等不住</strong>
            <p>「还不知道要等多久，我先问一下。」</p>
          </div>
        </RouterLink>
        <RouterLink
          :to="{ name: 'family-more' }"
          class="caregiver-family-link caregiver-support-card"
          aria-labelledby="family-more-title"
          data-pet-avoid
        >
          <div class="family-card-title">
            <span class="family-icon"><Icon name="collab" :size="21" /></span>
            <h3 id="family-more-title">需要更多支持</h3>
            <Icon name="arrow" :size="17" />
          </div>
          <p>写一件能请家人接手的事，或整理想和老师商量的做法。</p>
          <div class="family-example">
            <strong>比如，早上想请家人帮忙</strong>
            <p>「明早你能陪孩子按清单装书包吗？东西我会先放在桌上。」</p>
          </div>
        </RouterLink>
      </section>
    </div>

    <CaregiverCheckin />
  </div>
</template>

<style scoped>
.caregiver-page {
  --care-paper: #fffdf8;
  --care-border: #eae0ce;
  --care-rule: #efe7da;
  --care-ink-muted: #62594f;
  --care-accent-surface: #fffaee;
  --care-accent-wash: #fbf0d2;
  --care-accent-line: #efe3c9;
  --care-accent-ink: #6f562f;
  --care-columns: minmax(0, 2.12fr) minmax(316px, 1fr);
  --care-column-gap: clamp(14px, 2vw, 23px);
  --care-panel-inset: clamp(14px, 1.8vw, 20px);
  display: grid;
  gap: clamp(16px, 2vw, 23px);
}
.caregiver-hero {
  position: relative;
  isolation: isolate;
  display: grid;
  align-items: center;
  min-height: clamp(146px, 12vw, 165px);
  overflow: hidden;
  border: 1px solid var(--care-border);
  border-radius: var(--r-md);
  background:
    radial-gradient(ellipse 56% 140% at 74% 20%, #fff0c9, #fff8e8 40%, transparent 72%), var(--care-paper);
}
.caregiver-hero-copy {
  z-index: 1;
  width: min(58%, 475px);
  padding: clamp(12px, 2vw, 24px) clamp(16px, 2.8vw, 33px);
}
.caregiver-hero h1 {
  margin: 0;
  font-size: clamp(1.38rem, 2.65vw, 2.2rem);
  line-height: 1.22;
}
.caregiver-hero p {
  margin: 7px 0 0;
  color: var(--care-ink-muted);
  font-size: var(--fs-body);
  line-height: 1.58;
  text-wrap: pretty;
}
.caregiver-illustration {
  position: absolute;
  inset: 0 0 0 auto;
  width: min(43%, 440px);
  mask-image: linear-gradient(to right, transparent, #000 36%);
}
.caregiver-hero img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 65%;
  filter: brightness(1.1) contrast(0.93) saturate(0.9);
}
.caregiver-main {
  --care-section-gap: 9px;
  --care-heading-ink: #574937;
  --care-section-ink: #71624e;
  display: grid;
  grid-template-columns: var(--care-columns);
  align-items: start;
  gap: var(--care-column-gap);
}
.caregiver-home-relax {
  min-width: 0;
  padding: 4px var(--care-panel-inset) 16px;
  border: 1px solid var(--care-border);
  border-radius: var(--r-md);
  background: var(--care-paper);
}
.caregiver-practice,
.caregiver-family {
  display: grid;
  min-width: 0;
  align-content: start;
  gap: var(--care-section-gap);
}
.caregiver-main > section > h2 {
  display: flex;
  align-items: center;
  min-height: 38px;
  margin: 0;
  color: var(--care-heading-ink);
  font-size: var(--fs-h2);
  line-height: 1.3;
}
.caregiver-history-link {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  min-height: 71px;
  margin-top: 14px;
  padding: 10px 5px 0;
  border-top: 1px solid var(--care-rule);
  color: var(--care-accent-ink);
  text-decoration: none;
}
.caregiver-history-icon {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 9px;
  background: #fff6e2;
}
.caregiver-history-copy {
  display: grid;
  gap: 2px;
}
.caregiver-history-copy strong {
  color: var(--care-heading-ink);
  font-size: var(--fs-body);
  line-height: 1.35;
}
.caregiver-history-copy small {
  color: var(--care-section-ink);
  font-size: var(--fs-sm);
  line-height: 1.45;
}
.caregiver-history-link:hover {
  text-decoration: none;
}
.caregiver-history-link:hover strong {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.caregiver-family-link {
  --family-rule: var(--care-border);
  --family-icon: #fff1d0;
  --family-ink: #81653e;
  display: grid;
  align-content: start;
  gap: 7px;
  min-width: 0;
  padding: var(--care-panel-inset);
  border: 1px solid var(--family-rule);
  border-radius: var(--r-md);
  background: #fffdf6;
  color: var(--care-heading-ink);
  text-decoration: none;
}
.caregiver-support-card {
  --family-rule: var(--care-accent-line);
  --family-icon: var(--care-accent-wash);
  --family-ink: var(--care-accent-ink);
  background: var(--care-accent-surface);
}
.caregiver-family-link:hover,
.caregiver-family-link:focus-visible {
  border-color: var(--family-ink);
  text-decoration: none;
}
.caregiver-family-link:hover h3 {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.family-card-title {
  display: flex;
  align-items: center;
  gap: 9px;
}
.family-card-title h3 {
  flex: 1;
  margin: 0;
  color: inherit;
  font-size: var(--fs-h3);
  line-height: 1.35;
}
.family-card-title svg {
  flex: none;
  color: var(--family-ink);
}
.family-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 35px;
  height: 35px;
  border-radius: 8px;
  background: var(--family-icon);
}
.caregiver-family-link p {
  margin: 0;
  color: var(--care-section-ink);
  font-size: var(--fs-sm);
  line-height: 1.58;
}
.family-example {
  margin-top: 2px;
  padding-top: 7px;
  border-top: 1px solid var(--family-rule);
}
.family-example strong {
  display: block;
  margin-bottom: 3px;
  color: var(--family-ink);
  font-size: var(--fs-sm);
  line-height: 1.4;
}
@media (max-width: 805px) {
  .caregiver-main {
    grid-template-columns: minmax(0, 1fr);
    gap: 13px;
  }
  .caregiver-family {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .caregiver-family h2 {
    grid-column: 1 / -1;
  }
}
@media (max-width: 530px) {
  .caregiver-family {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 450px) {
  .caregiver-hero {
    min-height: 118px;
  }
  .caregiver-hero-copy {
    width: 74%;
  }
  .caregiver-hero p {
    font-size: var(--fs-sm);
  }
  .caregiver-illustration {
    width: 52%;
    mask-image: linear-gradient(to right, transparent, #000 62%);
  }
}
</style>
