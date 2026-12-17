import { onMounted, onUnmounted, ref } from 'vue';

export const buildVersion = __TONGYU_BUILD__;

interface ResourceStatus {
  version: string;
  ready: boolean;
  count: number;
}

function resourceStatus(worker: ServiceWorker): Promise<ResourceStatus> {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => {
      channel.port1.close();
      reject(new Error('离线资源核对没有完成。'));
    }, 3200);
    channel.port1.onmessage = (event) => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(event.data as ResourceStatus);
    };
    worker.postMessage('resource-status', [channel.port2]);
  });
}

export function useOffline() {
  const status = ref<'checking' | 'ready' | 'unavailable' | 'development'>('checking');
  const online = ref(navigator.onLine);
  const updateWaiting = ref(false);
  const assetCount = ref(0);
  let registration: ServiceWorkerRegistration | undefined;
  let switching: string | null = null;
  let disposed = false;

  async function check() {
    if (import.meta.env.DEV) {
      status.value = 'development';
      return;
    }
    if (!('serviceWorker' in navigator) || !window.isSecureContext) {
      status.value = 'unavailable';
      return;
    }
    status.value = 'checking';
    try {
      registration ??=
        (await navigator.serviceWorker.getRegistration('/')) ??
        (await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }));
      const active = navigator.serviceWorker.controller ?? registration.active;
      updateWaiting.value = Boolean(registration.waiting);
      if (!active) {
        // A first install may still be fetching the illustration library.
        // Only the active worker can confirm that every resource is present.
        const installing = registration.installing ?? registration.waiting;
        if (!installing) {
          status.value = 'unavailable';
          return;
        }
        const settled = () => {
          if (installing.state !== 'activated' && installing.state !== 'redundant') return;
          installing.removeEventListener('statechange', settled);
          if (disposed) return;
          if (installing.state === 'activated') void check();
          else if (!registration?.active) status.value = 'unavailable';
        };
        installing.addEventListener('statechange', settled);
        settled();
        return;
      }
      const result = await resourceStatus(active);
      if (disposed) return;
      updateWaiting.value = Boolean(registration.waiting);
      assetCount.value = result.count;
      status.value = result.ready && result.version === buildVersion ? 'ready' : 'unavailable';
    } catch {
      status.value = 'unavailable';
    }
  }

  function onController() {
    if (switching) reloadUpdate();
    else void check();
  }

  function onNetwork() {
    online.value = navigator.onLine;
    void check();
  }

  function reloadUpdate() {
    if (!switching || disposed) return;
    const destination = new URL(window.location.href);
    destination.searchParams.set('build', switching);
    switching = null;
    window.location.replace(destination);
  }

  async function installUpdate() {
    const worker = registration?.waiting;
    if (!worker) return;
    try {
      const candidate = await resourceStatus(worker);
      if (!candidate.ready) return;
      switching = candidate.version;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'activated') reloadUpdate();
      });
      worker.postMessage('activate-update');
    } catch {
      switching = null;
    }
  }

  async function checkForUpdate() {
    if (registration && online.value) {
      try {
        await registration.update();
      } catch {
        /* the installed version remains usable */
      }
    }
    await check();
  }

  const onUpdate = () => {
    updateWaiting.value = Boolean(registration?.waiting);
  };
  let poll = 0;
  onMounted(() => {
    void check();
    navigator.serviceWorker?.addEventListener('controllerchange', onController);
    window.addEventListener('online', onNetwork);
    window.addEventListener('offline', onNetwork);
    poll = window.setInterval(onUpdate, 1200);
  });
  onUnmounted(() => {
    disposed = true;
    clearInterval(poll);
    navigator.serviceWorker?.removeEventListener('controllerchange', onController);
    window.removeEventListener('online', onNetwork);
    window.removeEventListener('offline', onNetwork);
  });
  return { status, online, updateWaiting, assetCount, checkForUpdate, installUpdate };
}
