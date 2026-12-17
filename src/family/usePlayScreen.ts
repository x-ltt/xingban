import { onMounted, onBeforeUnmount, ref } from 'vue';

// Keep the child screen (including the expression bar) in the fullscreen tree.
// Safari and installed apps may already occupy the largest usable viewport.
type WebDocument = Document & {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => void;
};
type WebElement = HTMLElement & { webkitRequestFullscreen?: () => void };
export function usePlayScreen() {
  const doc = document as WebDocument;
  const orientation = screen.orientation as
    | (ScreenOrientation & { lock?: (way: 'landscape') => Promise<void> })
    | undefined;
  const root = ref<WebElement>();
  const expanded = ref(false);
  const notice = ref('');
  let locked = false;
  let disposed = false;
  let timer = 0;
  const owner = () => doc.fullscreenElement || doc.webkitFullscreenElement;
  function unlock() {
    if (locked) {
      try {
        orientation?.unlock();
      } catch {
        /* OS has already released it. */
      }
      locked = false;
    }
  }
  function sync() {
    expanded.value = !!root.value && owner() === root.value;
    if (!expanded.value) unlock();
  }
  function hint(message: string) {
    clearTimeout(timer);
    notice.value = message;
    timer = window.setTimeout(() => (notice.value = ''), 4000);
  }
  function leave() {
    unlock();
    if (!root.value || owner() !== root.value) return;
    if (doc.exitFullscreen) void doc.exitFullscreen().catch(sync);
    else doc.webkitExitFullscreen?.();
  }
  async function toggle() {
    if (expanded.value) {
      leave();
      return;
    }
    const node = root.value;
    if (!node) return;
    try {
      if (doc.fullscreenEnabled && node.requestFullscreen) await node.requestFullscreen();
      else if (doc.webkitFullscreenEnabled && node.webkitRequestFullscreen) node.webkitRequestFullscreen();
      else throw Error('No native fullscreen');
      if (disposed) return;
      sync();
    } catch {
      hint('浏览器不支持全屏，横过手机也能玩。');
      return;
    }
    if (!matchMedia('(pointer: coarse)').matches) return;
    if (orientation?.lock && expanded.value) {
      try {
        await orientation.lock('landscape');
        locked = true;
        if (disposed || owner() !== node) unlock();
        return;
      } catch {
        /* Rotation may be locked in device settings. */
      }
    }
    if (innerWidth < innerHeight) hint('横过手机，能看到更宽的画面。');
  }
  onMounted(() => {
    doc.addEventListener('fullscreenchange', sync);
    doc.addEventListener('webkitfullscreenchange', sync);
  });
  onBeforeUnmount(() => {
    disposed = true;
    clearTimeout(timer);
    doc.removeEventListener('fullscreenchange', sync);
    doc.removeEventListener('webkitfullscreenchange', sync);
    leave();
  });
  return { root, expanded, toggle, notice };
}
