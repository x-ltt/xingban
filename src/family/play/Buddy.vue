<script setup lang="ts">
defineProps<{ quiet?: boolean }>();
</script>
<template>
  <svg class="buddy" role="img" aria-label="点点" viewBox="0 0 106 110">
    <ellipse cx="54" cy="99" rx="31" ry="6" fill="#273415" opacity=".24" />
    <g stroke="#b76621" fill="#ffbe54" stroke-width="2.3">
      <ellipse cx="40" cy="91" rx="10" ry="7" />
      <ellipse cx="68" cy="91" rx="10" ry="7" />
      <path
        d="M46 10 Q54 -2 61 12 L72 33 L95 37 Q107 41 98 52 L81 68 L85 89 Q87 101 74 96 L53 85 L32 96 Q19 101 21 86 L25 68 L7 50 Q-1 39 13 36 L34 33Z"
        fill="#ffda73"
      />
      <path d="M20 66 Q0 65 6 77 Q10 83 23 77" />
      <path :class="{ wave: !quiet }" d="M85 77 Q98 81 101 61 Q96 51 87 65" />
    </g>
    <path d="M32 40 L38 39 L50 16" stroke="#fff3bb" stroke-width="6" fill="none" stroke-linecap="round" />
    <g fill="#513a2b">
      <ellipse cx="39" cy="55" rx="3.4" ry="5" />
      <ellipse cx="68" cy="55" rx="3.4" ry="5" />
    </g>
    <path d="M48 63 Q54 70 60 63" fill="none" stroke="#714535" stroke-width="3" stroke-linecap="round" />
    <g fill="#ed9062">
      <ellipse cx="31" cy="63" rx="6" ry="3" />
      <ellipse cx="76" cy="63" rx="6" ry="3" />
    </g>
  </svg>
</template>
<style scoped>
.buddy {
  width: clamp(46px, 8vw, 110px);
}
.wave {
  transform-origin: 88px 74px;
  animation: hello 3.2s ease-in-out infinite;
}
@keyframes hello {
  12%,
  24% {
    transform: rotate(-26deg);
  }
  0%,
  18%,
  32%,
  100% {
    transform: none;
  }
}
</style>
