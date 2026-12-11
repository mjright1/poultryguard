import type { SyncItem } from '../api/types';

const DB_NAME = 'flockora-sync-db';
const STORE_NAME = 'sync_queue';
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || '';

function openSyncDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function persistQueueToIndexedDb(items: SyncItem[]): Promise<void> {
  const db = await openSyncDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      for (const item of items) store.put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export interface ServerSyncOutcome {
  confirmedByServer: boolean;
  appliedIds: string[];
  duplicateIds: string[];
  conflicts: Array<{ idempotencyKey: string; reason: string }>;
  message: string;
}

/**
 * Attempts real synchronization against the Stage 7 Backend API (/api/v1/sync/push).
 * Never reports server synchronization success unless confirmed by the backend;
 * never discards locally saved records when offline or on failure.
 */
export async function pushQueueToBackend(
  readyItems: SyncItem[],
  farmId = 'farm-kawempe-1',
  accessToken?: string,
): Promise<ServerSyncOutcome> {
  if (!API_BASE) {
    return {
      confirmedByServer: false,
      appliedIds: [],
      duplicateIds: [],
      conflicts: [],
      message:
        'Backend API URL (VITE_API_URL) not configured — records remain safely queued on this device (IndexedDB + localStorage). No server sync claimed.',
    };
  }

  try {
    const response = await fetch(`${API_BASE}/api/v1/sync/push`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({
        mutations: readyItems.map((item) => ({
          idempotencyKey: item.idempotencyKey ?? item.id,
          farmId,
          entityType: 'farm_activity',
          entityId: item.record,
          baseVersion: 0,
          payload: { detail: item.detail, queuedAt: item.queuedAt },
        })),
      }),
    });

    if (!response.ok) {
      return {
        confirmedByServer: false,
        appliedIds: [],
        duplicateIds: [],
        conflicts: [],
        message: `Backend rejected sync (HTTP ${response.status}). All local records remain preserved on this device.`,
      };
    }

    const body = (await response.json()) as {
      applied: string[];
      duplicates: string[];
      conflicts: Array<{ idempotencyKey: string; reason: string }>;
    };
    return {
      confirmedByServer: true,
      appliedIds: body.applied ?? [],
      duplicateIds: body.duplicates ?? [],
      conflicts: body.conflicts ?? [],
      message: `Server confirmed ${body.applied.length} synced, ${body.duplicates.length} deduplicated, ${body.conflicts.length} conflict(s).`,
    };
  } catch (err) {
    return {
      confirmedByServer: false,
      appliedIds: [],
      duplicateIds: [],
      conflicts: [],
      message: `Server unreachable (${err instanceof Error ? err.message : 'offline'}). Local records preserved in pending queue for automatic retry.`,
    };
  }
}
