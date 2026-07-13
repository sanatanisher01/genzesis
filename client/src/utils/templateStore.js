/**
 * templateStore — persists the full canvas state entirely in IndexedDB.
 * The background image (base64) is stored separately from the text layers
 * so each piece stays manageable in size.
 *
 * API:
 *   saveTemplate(canvasJSON)  → Promise<void>
 *   loadTemplate()            → Promise<{ canvasJSON: string } | null>
 *   clearTemplate()           → Promise<void>
 *   hasTemplateSync()         → boolean
 */

const DB_NAME = 'genzis_v2';   // new name — avoids any stale schema from old DB
const DB_VERSION = 1;
const STORE_NAME = 'templates';
const CANVAS_KEY = 'canvas_json';
const IMAGE_KEY = 'bg_image';
const FLAG_KEY = 'genzis_has_tpl'; // tiny localStorage flag only

// ── IndexedDB helpers ─────────────────────────────────────────────────────────

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror  = (e) => reject(new Error(`IDB open failed: ${e.target.error}`));
    req.onblocked = () => reject(new Error('IDB blocked — close other tabs and retry'));
  });
}

function idbPut(db, key, value) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror    = (e) => reject(new Error(`IDB write failed: ${e.target.error}`));
  });
}

function idbGet(db, key) {
  return new Promise((resolve, reject) => {
    const tx  = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = (e) => resolve(e.target.result ?? null);
    req.onerror   = (e) => reject(new Error(`IDB read failed: ${e.target.error}`));
  });
}

function idbDel(db, key) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror    = (e) => reject(new Error(`IDB delete failed: ${e.target.error}`));
  });
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Save the full canvas state.
 * Strips the background image src from the layers JSON and stores it
 * separately so neither piece is oversized.
 */
export async function saveTemplate(canvasJSON) {
  const data = typeof canvasJSON === 'string' ? JSON.parse(canvasJSON) : canvasJSON;

  let imageDataUrl = null;

  const layersData = {
    ...data,
    objects: (data.objects || []).map((obj) => {
      if (obj.isBackground && obj.type === 'image') {
        const src = obj.src || '';
        if (src.startsWith('data:')) {
          imageDataUrl = src;
        }
        // Store placeholder — image lives in IDB separately
        return { ...obj, src: '__IDB__' };
      }
      return obj;
    }),
  };

  const db = await openDB();

  // Store image (can be many MB — IDB handles it fine)
  if (imageDataUrl) {
    await idbPut(db, IMAGE_KEY, imageDataUrl);
  }

  // Store layers without image data (a few KB)
  await idbPut(db, CANVAS_KEY, JSON.stringify(layersData));

  // Tiny flag so hasTemplateSync() works without async
  try { localStorage.setItem(FLAG_KEY, '1'); } catch {}
}

/**
 * Load the full canvas state, rehydrating the image from IDB.
 * Returns null if nothing has been saved yet.
 */
export async function loadTemplate() {
  const db = await openDB();

  const [layersRaw, imageDataUrl] = await Promise.all([
    idbGet(db, CANVAS_KEY),
    idbGet(db, IMAGE_KEY),
  ]);

  if (!layersRaw) return null;

  let layersData;
  try {
    layersData = typeof layersRaw === 'string' ? JSON.parse(layersRaw) : layersRaw;
  } catch {
    return null;
  }

  // Rehydrate background image
  const rehydrated = {
    ...layersData,
    objects: (layersData.objects || []).map((obj) => {
      if (obj.isBackground && obj.src === '__IDB__' && imageDataUrl) {
        return { ...obj, src: imageDataUrl };
      }
      return obj;
    }),
  };

  return { canvasJSON: JSON.stringify(rehydrated) };
}

/** Clear all saved template data. */
export async function clearTemplate() {
  try { localStorage.removeItem(FLAG_KEY); } catch {}
  const db = await openDB();
  await Promise.all([idbDel(db, CANVAS_KEY), idbDel(db, IMAGE_KEY)]);
}

/** Synchronous check — no async needed. */
export function hasTemplateSync() {
  try { return !!localStorage.getItem(FLAG_KEY); } catch { return false; }
}
