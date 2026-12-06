import { useState, useEffect, useCallback, useRef } from 'react';
import type { CataloguePdfItem, OfflineOrderDraft, OfflineSyncBundle, User } from '../types';
import {
  getOfflineBundle,
  saveOfflineBundle,
  listOfflineOrderDrafts,
  putOfflineOrderDraft,
  removeOfflineOrderDraft,
  saveCachedCatalogue,
  getOrCreateLocalDeviceRef,
} from './offlineDb';
import { useOnlineStatus } from './useOnlineStatus';

function getAuthHeaders(): Record<string, string> {
  try {
    const token = localStorage.getItem('vyapar_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export interface SyncOrderResultItem {
  localId: string;
  idempotencyKey: string;
  status: 'SYNCED' | 'CONFLICT' | 'ERROR';
  duplicate?: boolean;
  serverOrderId?: string;
  serverOrderNumber?: string;
  conflictDetails?: OfflineOrderDraft['conflictDetails'];
  errorMessage?: string;
}

export function useOfflineSync(params: {
  currentUser: User;
  isAuthenticated: boolean;
  cataloguePdfs?: CataloguePdfItem[];
  onBootstrapSynced?: (bootstrap: any) => void;
}) {
  const { currentUser, isAuthenticated, cataloguePdfs, onBootstrapSynced } = params;
  const isOnline = useOnlineStatus();
  const isSupportedRole = currentUser.role === 'SALESMAN' || currentUser.role === 'RETAILER';

  const [bundle, setBundle] = useState<OfflineSyncBundle | null>(null);
  const [offlineOrders, setOfflineOrders] = useState<OfflineOrderDraft[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const syncingRef = useRef(false);

  const loadLocalCache = useCallback(async () => {
    if (!isAuthenticated || !currentUser.id || !isSupportedRole) {
      setBundle(null);
      setOfflineOrders([]);
      return;
    }
    const [cachedBundle, drafts] = await Promise.all([
      getOfflineBundle(currentUser.id, currentUser.role),
      listOfflineOrderDrafts(currentUser.id),
    ]);
    setBundle(cachedBundle);
    setOfflineOrders(drafts);
  }, [isAuthenticated, currentUser.id, currentUser.role, isSupportedRole]);

  useEffect(() => {
    void loadLocalCache();
  }, [loadLocalCache]);

  const cacheCataloguesOffline = useCallback(async (items: CataloguePdfItem[]) => {
    if (!navigator.onLine) return;
    const active = items.filter((c) => !c.isArchived && c.isActive && c.isPublished).slice(0, 5);
    for (const cat of active) {
      try {
        const resp = await fetch(`/api/catalogues/${encodeURIComponent(cat.id)}/file?preview=1`, {
          headers: getAuthHeaders(),
          credentials: 'include',
        });
        if (!resp.ok) continue;
        const buffer = await resp.arrayBuffer();
        await saveCachedCatalogue({
          catalogueId: cat.id,
          title: cat.title,
          fileName: cat.fileName || `${cat.title}.pdf`,
          versionNumber: cat.versionNumber || 1,
          updatedAt: cat.updatedAt || new Date().toISOString(),
          mimeType: resp.headers.get('content-type') || 'application/pdf',
          buffer,
        });
      } catch {
        // Ignore individual PDF cache failure
      }
    }
  }, []);

  const syncBundleNow = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    if (!isAuthenticated || !isSupportedRole) {
      return { success: false, error: 'Offline sync is available for Salesman and Shopkeeper accounts.' };
    }
    if (!navigator.onLine) {
      return { success: false, error: 'Internet connection is required to download fresh sync data.' };
    }
    setIsSyncing(true);
    setSyncError(null);
    try {
      const pendingCount = offlineOrders.filter((o) => o.syncStatus !== 'SYNCED').length;
      const deviceRef = getOrCreateLocalDeviceRef();
      const resp = await fetch(
        `/api/offline/sync-bundle?pendingCount=${pendingCount}&deviceRef=${encodeURIComponent(deviceRef)}`,
        {
          headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
          credentials: 'include',
        }
      );
      const data = await resp.json();
      if (!resp.ok || !data.bundle) {
        throw new Error(data.error || 'Failed to sync offline bundle');
      }
      await saveOfflineBundle(data.bundle);
      setBundle(data.bundle);
      const catsToCache = data.bundle.latestCatalogue
        ? [data.bundle.latestCatalogue, ...(cataloguePdfs || [])]
        : cataloguePdfs || [];
      const deduped = Array.from(new Map(catsToCache.map((c: CataloguePdfItem) => [c.id, c])).values());
      await cacheCataloguesOffline(deduped);
      setSyncMessage(`Synced ${data.bundle.products?.length || 0} products & offline data`);
      return { success: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Offline bundle sync failed';
      setSyncError(msg);
      return { success: false, error: msg };
    } finally {
      setIsSyncing(false);
    }
  }, [isAuthenticated, isSupportedRole, offlineOrders, cataloguePdfs, cacheCataloguesOffline]);

  const saveOfflineDraft = useCallback(
    async (
      draftInput: Omit<OfflineOrderDraft, 'localId' | 'idempotencyKey' | 'localDeviceRef' | 'userId' | 'role' | 'clientCreatedAt' | 'updatedAt'> & {
        localId?: string;
        idempotencyKey?: string;
        clientCreatedAt?: string;
      }
    ): Promise<OfflineOrderDraft> => {
      const now = new Date().toISOString();
      const deviceRef = getOrCreateLocalDeviceRef();
      const localId = draftInput.localId || `off-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const idempotencyKey =
        draftInput.idempotencyKey || `${currentUser.id}-${localId}-${deviceRef}`;
      const fullDraft: OfflineOrderDraft = {
        ...draftInput,
        localId,
        idempotencyKey,
        localDeviceRef: deviceRef,
        userId: currentUser.id,
        role: currentUser.role as 'SALESMAN' | 'RETAILER',
        clientCreatedAt: draftInput.clientCreatedAt || now,
        updatedAt: now,
      };
      await putOfflineOrderDraft(fullDraft);
      const updated = await listOfflineOrderDrafts(currentUser.id);
      setOfflineOrders(updated);
      return fullDraft;
    },
    [currentUser.id, currentUser.role]
  );

  const deleteOfflineDraft = useCallback(
    async (localId: string): Promise<void> => {
      await removeOfflineOrderDraft(localId);
      const updated = await listOfflineOrderDrafts(currentUser.id);
      setOfflineOrders(updated);
    },
    [currentUser.id]
  );

  const syncPendingOrders = useCallback(
    async (opts?: { targetLocalId?: string; acceptRateUpdates?: boolean; includeConflict?: boolean }): Promise<{
      success: boolean;
      results: SyncOrderResultItem[];
      error?: string;
    }> => {
      if (!isAuthenticated || !isSupportedRole) {
        return { success: false, results: [], error: 'Not supported for this role.' };
      }
      if (!navigator.onLine) {
        return { success: false, results: [], error: 'Device is offline.' };
      }
      if (syncingRef.current) {
        return { success: false, results: [], error: 'Sync already in progress.' };
      }

      const currentDrafts = await listOfflineOrderDrafts(currentUser.id);
      const toSync = currentDrafts.filter((d) => {
        if (opts?.targetLocalId) return d.localId === opts.targetLocalId;
        if (d.syncStatus === 'SYNCED' || d.syncStatus === 'DRAFT') return false;
        if (d.syncStatus === 'CONFLICT' && !opts?.includeConflict) return false;
        return d.syncStatus === 'PENDING_SYNC' || d.syncStatus === 'ERROR' || (opts?.includeConflict && d.syncStatus === 'CONFLICT');
      });

      if (toSync.length === 0) {
        return { success: true, results: [] };
      }

      syncingRef.current = true;
      setIsSyncing(true);
      setSyncError(null);
      try {
        const payloadOrders = toSync.map((d) => ({
          ...d,
          acceptRateUpdates: Boolean(opts?.acceptRateUpdates),
        }));
        const resp = await fetch('/api/offline/sync-orders', {
          method: 'POST',
          headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ orders: payloadOrders }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.error || 'Offline order sync failed');
        }
        const results: SyncOrderResultItem[] = data.results || [];
        const now = new Date().toISOString();

        for (const r of results) {
          const orig = currentDrafts.find((d) => d.localId === r.localId);
          if (!orig) continue;
          if (r.status === 'SYNCED') {
            await putOfflineOrderDraft({
              ...orig,
              syncStatus: 'SYNCED',
              serverOrderId: r.serverOrderId,
              serverOrderNumber: r.serverOrderNumber,
              conflictDetails: undefined,
              errorMessage: undefined,
              syncedAt: now,
              updatedAt: now,
            });
          } else if (r.status === 'CONFLICT') {
            await putOfflineOrderDraft({
              ...orig,
              syncStatus: 'CONFLICT',
              conflictDetails: r.conflictDetails,
              errorMessage: r.errorMessage,
              updatedAt: now,
            });
          } else {
            await putOfflineOrderDraft({
              ...orig,
              syncStatus: 'ERROR',
              errorMessage: r.errorMessage,
              updatedAt: now,
            });
          }
        }

        const refreshed = await listOfflineOrderDrafts(currentUser.id);
        setOfflineOrders(refreshed);
        if (data.bootstrap && onBootstrapSynced) {
          onBootstrapSynced(data.bootstrap);
        }
        const syncedCount = results.filter((r) => r.status === 'SYNCED').length;
        const conflictCount = results.filter((r) => r.status === 'CONFLICT').length;
        if (syncedCount > 0) {
          setSyncMessage(`Synced ${syncedCount} offline order(s) to server.`);
        } else if (conflictCount > 0) {
          setSyncError(`${conflictCount} offline order(s) require your confirmation due to rate/product changes.`);
        }
        return { success: conflictCount === 0, results };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Sync failed';
        setSyncError(msg);
        return { success: false, results: [], error: msg };
      } finally {
        syncingRef.current = false;
        setIsSyncing(false);
      }
    },
    [isAuthenticated, isSupportedRole, currentUser.id, onBootstrapSynced]
  );

  // Auto-sync PENDING_SYNC drafts when device regains connectivity
  useEffect(() => {
    if (!isOnline || !isAuthenticated || !isSupportedRole) return;
    const pendingToPush = offlineOrders.filter((o) => o.syncStatus === 'PENDING_SYNC');
    if (pendingToPush.length > 0) {
      void syncPendingOrders();
    }
  }, [isOnline, isAuthenticated, isSupportedRole, offlineOrders, syncPendingOrders]);

  const pendingOrders = offlineOrders.filter((o) => o.syncStatus === 'PENDING_SYNC' || o.syncStatus === 'DRAFT' || o.syncStatus === 'ERROR');
  const conflictOrders = offlineOrders.filter((o) => o.syncStatus === 'CONFLICT');
  const syncedOrders = offlineOrders.filter((o) => o.syncStatus === 'SYNCED');

  return {
    isSupportedRole,
    isOnline,
    bundle,
    offlineOrders,
    pendingOrders,
    conflictOrders,
    syncedOrders,
    pendingCount: pendingOrders.length + conflictOrders.length,
    isSyncing,
    lastSyncedAt: bundle?.syncedAt || null,
    syncMessage,
    syncError,
    clearSyncFeedback: () => {
      setSyncMessage(null);
      setSyncError(null);
    },
    syncBundleNow,
    saveOfflineDraft,
    deleteOfflineDraft,
    syncPendingOrders,
    loadLocalCache,
  };
}
