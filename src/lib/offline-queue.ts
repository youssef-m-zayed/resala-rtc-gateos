/**
 * Client-side IndexedDB Offline Gate Queue
 * Stores gate scans locally when venue Wi-Fi drops and replays them atomically.
 */
export interface QueuedScan {
  id: string;
  eventId: string;
  token: string;
  gateName: string;
  scannedAt: string;
}

const DB_NAME = 'gateos_offline_db';
const STORE = 'pending_scans';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getPendingOfflineCount(): Promise<number> {
  if (typeof indexedDB === 'undefined') return 0;
  try {
    const db = await openDb();
    return await new Promise<number>((resolve) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => resolve(0);
    });
  } catch {
    return 0;
  }
}

export async function enqueueOfflineScan(scan: Omit<QueuedScan, 'id'>): Promise<QueuedScan> {
  const db = await openDb();
  const item: QueuedScan = { ...scan, id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}` };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(item);
    tx.oncomplete = () => resolve(item);
    tx.onerror = () => reject(tx.error);
  });
}

export async function flushOfflineQueue(): Promise<{ synced: number; remaining: number }> {
  if (typeof indexedDB === 'undefined') return { synced: 0, remaining: 0 };
  const db = await openDb();
  const items: QueuedScan[] = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  if (!items.length) return { synced: 0, remaining: 0 };

  const res = await fetch('/api/checkin/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scans: items }),
  });
  if (!res.ok) return { synced: 0, remaining: items.length };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    items.forEach((i) => tx.objectStore(STORE).delete(i.id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return { synced: items.length, remaining: 0 };
}
