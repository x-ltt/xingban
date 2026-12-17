import { onMounted, onBeforeUnmount, ref, type ShallowRef } from 'vue';
import { localDay } from './dates';

export const idleLimit = 15 * 60_000;

interface Session<T> {
  draft: ShallowRef<T | undefined>;
  displayedDay: () => string | undefined;
  active: () => boolean;
  clear: () => void;
}

export function nextCheck(now: number, idleAt: number, draftExpires?: number) {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  // 最长一分钟重新核对一次系统时间，临近换日或过期时提前唤醒。
  return Math.min(
    60_000,
    midnight.getTime() - now,
    idleAt > now ? idleAt - now : Infinity,
    draftExpires && draftExpires > now ? draftExpires - now : Infinity,
  );
}

export function useFamilySession<T extends { expires: number }>(session: Session<T>) {
  const date = ref(localDay());
  const sessionReset = ref(0);
  let lastUse = Date.now();
  let timer: number;

  function check() {
    const now = Date.now();
    const day = session.displayedDay();
    if (session.draft.value && now >= session.draft.value.expires) session.draft.value = undefined;
    date.value = localDay(new Date(now));
    if (session.active() && (now - lastUse >= idleLimit || (day !== undefined && day !== date.value))) {
      session.clear();
      sessionReset.value++;
      lastUse = now;
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(check, nextCheck(now, lastUse + idleLimit, session.draft.value?.expires));
  }

  function recordUse() {
    check();
    lastUse = Date.now();
  }

  onMounted(() => {
    check();
    window.addEventListener('pointerdown', recordUse, true);
    window.addEventListener('keydown', recordUse, true);
    window.addEventListener('pageshow', check);
    document.addEventListener('visibilitychange', check);
  });
  onBeforeUnmount(() => {
    window.clearTimeout(timer);
    window.removeEventListener('pointerdown', recordUse, true);
    window.removeEventListener('keydown', recordUse, true);
    window.removeEventListener('pageshow', check);
    document.removeEventListener('visibilitychange', check);
  });
  return { date, sessionReset };
}
