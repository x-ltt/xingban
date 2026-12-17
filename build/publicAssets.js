// This script is included by tongyuPwa.ts. Only build-time allowlisted paths
// enter this database. The private family database is never opened here.
let database;
function publicAssets() {
  if (!database) {
    database = new Promise((resolve, reject) => {
      const req = indexedDB.open('tongyu.public.assets', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('files');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          database = undefined;
        };
        db.onclose = () => {
          database = undefined;
        };
        resolve(db);
      };
    }).catch((err) => {
      database = undefined;
      throw err;
    });
  }
  return database;
}
async function useStore(mode, run) {
  const db = await publicAssets();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', mode);
    tx.onabort = () => reject(tx.error || Error('offline transaction aborted'));
    const req = run(tx.objectStore('files'));
    tx.oncomplete = () => resolve(req?.result);
  });
}
const buildRange = (name) => IDBKeyRange.bound([name, ''], [name, '\uffff']);
function discard(name) {
  return useStore('readwrite', (store) => store.delete(buildRange(name)));
}
async function prepareAssets() {
  // Use bounded batches to avoid holding the complete media library in RAM.
  for (let i = 0; i < files.length; i += 16) {
    const group = await Promise.all(
      files.slice(i, i + 16).map(async (path) => {
        // Some hosts redirect /index.html to /. Use this worker's own build
        // instead of fetching a redirected or newer copy of the entry page.
        if (path === '/index.html') {
          return { path, body: new TextEncoder().encode(shell).buffer, type: 'text/html; charset=utf-8' };
        }
        const response = await fetch(path, { cache: 'reload', credentials: 'omit', redirect: 'error' });
        if (!response.ok) throw Error('Cannot prepare ' + path);
        const body = await response.arrayBuffer();
        if (!body.byteLength) throw Error('Empty asset ' + path);
        return { path, body, type: response.headers.get('content-type') || 'application/octet-stream' };
      }),
    );
    await useStore('readwrite', (store) => {
      for (const { path, body, type } of group) store.put({ body, type }, [cacheName, path]);
    });
  }
  await useStore('readwrite', (store) => store.put(version, [cacheName, marker]));
}
async function readAsset(path) {
  const asset = await useStore('readonly', (store) => store.get([cacheName, path]));
  if (asset)
    return new Response(asset.body, {
      headers: {
        'Content-Type': asset.type,
        'Content-Length': String(asset.body.byteLength),
      },
    });
}
async function ready() {
  const keys = await useStore('readonly', (store) => store.getAllKeys(buildRange(cacheName)));
  const paths = new Set(keys.map((key) => key[1]));
  return paths.has(marker) && files.every((file) => paths.has(file));
}
