import { computed, onScopeDispose, ref } from 'vue';
export function useWaiting() {
  const waitActivities = ['看绘本', '慢慢深呼吸', '看窗外', '听轻音乐'] as const;
  const waitActivity = ref('');
  const waitKnownMinutes = ref<number | null>(null);
  const waitSecondsLeft = ref(0);
  let waitTimer: ReturnType<typeof setInterval> | null = null;
  function stopWaitTimer() {
    if (waitTimer !== null) {
      clearInterval(waitTimer);
      waitTimer = null;
    }
  }
  function startKnownWait(minutes: number | null) {
    stopWaitTimer();
    waitKnownMinutes.value = minutes;
    if (!minutes) {
      waitSecondsLeft.value = 0;
      return;
    }
    const deadline = Date.now() + minutes * 60_000;
    waitSecondsLeft.value = minutes * 60;
    waitTimer = setInterval(() => {
      waitSecondsLeft.value = Math.max(0, Math.min(minutes * 60, Math.ceil((deadline - Date.now()) / 1000)));
      if (!waitSecondsLeft.value) stopWaitTimer();
    }, 1000);
  }
  function pickWaitActivity(item: string) {
    waitActivity.value = waitActivity.value === item ? '' : item;
  }
  const waitClockText = computed(() => {
    const m = Math.floor(waitSecondsLeft.value / 60);
    const s = waitSecondsLeft.value % 60;
    return `${m} 分 ${String(s).padStart(2, '0')} 秒`;
  });
  const waitProgressPct = computed(() => {
    if (!waitKnownMinutes.value) return 0;
    const total = waitKnownMinutes.value * 60;
    return Math.max(0, Math.min(100, Math.round(((total - waitSecondsLeft.value) / total) * 100)));
  });

  onScopeDispose(stopWaitTimer);
  return {
    waitActivities,
    waitActivity,
    waitKnownMinutes,
    waitSecondsLeft,
    waitClockText,
    waitProgressPct,
    startKnownWait,
    stopWaitTimer,
    pickWaitActivity,
  };
}
