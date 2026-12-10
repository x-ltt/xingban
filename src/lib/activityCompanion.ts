import { shallowRef, watchEffect } from 'vue';
import { useRoute } from 'vue-router';

interface ActivityCue {
  path: string;
  labels: string[];
  stepIndex: number | null;
  pause?: () => void;
  resume?: () => void;
  advancePacking?: () => void;
}

export const activityCue = shallowRef<ActivityCue | null>(null);

/** The active activity owns the step and can let the companion pause it. */
export function shareActivityCue(routeName: string, read: () => Omit<ActivityCue, 'path'> | null) {
  const route = useRoute();
  watchEffect((onCleanup) => {
    if (route.name !== routeName) return;
    const cue = read();
    if (!cue) return;
    const entry = { path: route.fullPath, ...cue };
    activityCue.value = entry;
    onCleanup(() => {
      if (activityCue.value === entry) activityCue.value = null;
    });
  });
}

export function packingStepKind(label: string): 'choose' | 'steady' | 'pack' | 'check' {
  if (label.includes('选')) return 'choose';
  if (label.includes('扶稳')) return 'steady';
  if (label.includes('检查')) return 'check';
  return 'pack';
}
