import type { OfflineOrderDraft, OfflineSyncBundle } from '../types';

const DB_NAME = 'monika_erp_offline_v1';
const DB_VERSION = 1;

const STORE_BUNDLES = 'sync_bundles';
const STORE_ORDERS = 'offline_orders';
const STORE_CATALOGUES = 'cached_catalogues';
const STORE_META = 'sync_meta';

export interface CachedCatalogueRecord {
  catalogueId: string;
  title: string;
  fileName: string;
  versionNumber: number;
  updatedAt: string;
  mimeType: string;
  buffer: ArrayBuffer;
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BUNDLES)) {
        db.createObjectStore(STORE_BUNDLES, { keyPath: 'bundleKey' });
      }
      if (!db.objectStoreNames.contains(STORE_ORDERS)) {
        const orderStore = db.createObjectStore(STORE_ORDERS, { keyPath: 'localId' });
        orderStore.createIndex('byUser', 'userId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_CATALOGUES)) {
        db.createObjectStore(STORE_CATALOGUES, { keyPath: 'catalogueId' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB.'));
  });
}

function txDone<T>(tx: IDBTransaction, valuePromise?: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    let resolvedValue: T | undefined;
    if (valuePromise) {
      valuePromise.then((v) => {
        resolvedValue = v;
      }).catch(reject);
    }
    tx.oncomplete = () => resolve(resolvedValue as T);
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction error.'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted.'));
  });
}

export function getOrCreateLocalDeviceRef(): string {
  try {
    const existing = localStorage.getItem('monika_device_ref');
    if (existing) return existing;
    const next = `DEV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    localStorage.setItem('monika_device_ref', next);
    return next;
  } catch {
    return 'DEV-BROWSER';
  }
}

export async function saveOfflineBundle(bundle: OfflineSyncBundle): Promise<void> {
  const db = await openOfflineDb();
  const tx = db.transaction([STORE_BUNDLES, STORE_META], 'readwrite');
  const bundleKey = `${bundle.userId}_${bundle.role}`;
  tx.objectStore(STORE_BUNDLES).put({ ...bundle, bundleKey });
  tx.objectStore(STORE_META).put({
    key: `lastSync_${bundleKey}`,
    value: bundle.syncedAt,
    updatedAt: new Date().toISOString(),
  });
  await txDone(tx);
  db.close();
}

export async function getOfflineBundle(userId: string, role: string): Promise<OfflineSyncBundle | null> {
  if (!userId || !role) return null;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_BUNDLES, 'readonly');
    const req = tx.objectStore(STORE_BUNDLES).get(`${userId}_${role}`);
    const result = await new Promise<OfflineSyncBundle | null>((resolve, reject) => {
      req.onsuccess = () => resolve((req.result as OfflineSyncBundle) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function listOfflineOrderDrafts(userId: string): Promise<OfflineOrderDraft[]> {
  if (!userId) return [];
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_ORDERS, 'readonly');
    const index = tx.objectStore(STORE_ORDERS).index('byUser');
    const req = index.getAll(userId);
    const items = await new Promise<OfflineOrderDraft[]>((resolve, reject) => {
      req.onsuccess = () => resolve((req.result as OfflineOrderDraft[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => (b.updatedAt || b.clientCreatedAt).localeCompare(a.updatedAt || a.clientCreatedAt));
  } catch {
    return [];
  }
}

export async function putOfflineOrderDraft(draft: OfflineOrderDraft): Promise<void> {
  const db = await openOfflineDb();
  const tx = db.transaction(STORE_ORDERS, 'readwrite');
  tx.objectStore(STORE_ORDERS).put(draft);
  await txDone(tx);
  db.close();
}

export async function removeOfflineOrderDraft(localId: string): Promise<void> {
  const db = await openOfflineDb();
  const tx = db.transaction(STORE_ORDERS, 'readwrite');
  tx.objectStore(STORE_ORDERS).delete(localId);
  await txDone(tx);
  db.close();
}

export async function saveCachedCatalogue(record: CachedCatalogueRecord): Promise<void> {
  const db = await openOfflineDb();
  const tx = db.transaction(STORE_CATALOGUES, 'readwrite');
  tx.objectStore(STORE_CATALOGUES).put(record);
  await txDone(tx);
  db.close();
}

export async function getCachedCatalogue(catalogueId: string): Promise<CachedCatalogueRecord | null> {
  if (!catalogueId) return null;
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_CATALOGUES, 'readonly');
    const req = tx.objectStore(STORE_CATALOGUES).get(catalogueId);
    const item = await new Promise<CachedCatalogueRecord | null>((resolve, reject) => {
      req.onsuccess = () => resolve((req.result as CachedCatalogueRecord) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return item;
  } catch {
    return null;
  }
}

export async function listCachedCatalogues(): Promise<CachedCatalogueRecord[]> {
  try {
    const db = await openOfflineDb();
    const tx = db.transaction(STORE_CATALOGUES, 'readonly');
    const req = tx.objectStore(STORE_CATALOGUES).getAll();
    const items = await new Promise<CachedCatalogueRecord[]>((resolve, reject) => {
      req.onsuccess = () => resolve((req.result as CachedCatalogueRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items;
  } catch {
    return [];
  }
}
