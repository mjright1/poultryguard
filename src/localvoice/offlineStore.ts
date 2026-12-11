const DB_NAME = 'flockora-localvoice-db';
const STORE_NAME = 'offline_packs';
const LS_FALLBACK_KEY = 'flockora-localvoice-offline-ids';

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readFallbackIds(): string[] {
  try {
    const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return ['pack-biosecurity-vax'];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return ['pack-biosecurity-vax'];
  }
}

function writeFallbackIds(ids: string[]): void {
  window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(ids));
}

export async function loadSavedOfflinePackIds(): Promise<string[]> {
  const db = await openOfflineDb();
  if (!db) {
    return readFallbackIds();
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAllKeys();
      req.onsuccess = () => {
        const keys = (req.result ?? []).map(String);
        if (keys.length === 0) {
          resolve(readFallbackIds());
        } else {
          resolve(keys);
        }
      };
      req.onerror = () => resolve(readFallbackIds());
    } catch {
      resolve(readFallbackIds());
    }
  });
}

export async function saveOfflinePackId(packId: string): Promise<string[]> {
  const next = Array.from(new Set([...readFallbackIds(), packId]));
  writeFallbackIds(next);

  const db = await openOfflineDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({ id: packId, savedAt: new Date().toISOString() });
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  return next;
}

export async function removeOfflinePackId(packId: string): Promise<string[]> {
  const next = readFallbackIds().filter((id) => id !== packId);
  writeFallbackIds(next);

  const db = await openOfflineDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(packId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }
  return next;
}
