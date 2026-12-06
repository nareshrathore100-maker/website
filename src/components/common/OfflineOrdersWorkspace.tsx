import React, { useMemo, useState } from 'react';
import {
  Cloud,
  RefreshCw,
  WifiOff,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ShoppingBag,
  Edit3,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { OfflineOrderDraft, OfflineOrderItemDraft, Product, Retailer } from '../../types';
import { tx } from '../../utils/i18n';

interface OfflineOrdersWorkspaceProps {
  role: 'RETAILER' | 'SALESMAN';
  currentRetailer?: Retailer;
  assignedRetailers?: Retailer[];
  canViewRates?: boolean;
}

export const OfflineOrdersWorkspace: React.FC<OfflineOrdersWorkspaceProps> = ({
  role,
  currentRetailer,
  assignedRetailers = [],
  canViewRates = true,
}) => {
  const { language, products, retailers, offlineSync } = useApp();

  // Source products & shops: prefer live when online & non-empty, fallback to IndexedDB synced bundle
  const availableProducts = useMemo<Product[]>(() => {
    if (offlineSync.isOnline && products.length > 0) {
      return products.filter((p) => !p.isArchived && p.isActive !== false);
    }
    return (offlineSync.bundle?.products || products || []).filter((p) => !p.isArchived && p.isActive !== false);
  }, [offlineSync.isOnline, offlineSync.bundle?.products, products]);

  const availableShops = useMemo<Retailer[]>(() => {
    if (role === 'RETAILER') {
      return currentRetailer ? [currentRetailer] : offlineSync.bundle?.retailers || [];
    }
    if (offlineSync.isOnline && assignedRetailers.length > 0) return assignedRetailers;
    const syncedShops = offlineSync.bundle?.retailers || [];
    return syncedShops.length > 0 ? syncedShops : retailers.filter((r) => r.status === 'APPROVED');
  }, [role, currentRetailer, assignedRetailers, offlineSync.isOnline, offlineSync.bundle?.retailers, retailers]);

  const [showBuilder, setShowBuilder] = useState(false);
  const [editingLocalId, setEditingLocalId] = useState<string | null>(null);
  const [selectedShopId, setSelectedShopId] = useState<string>(() => currentRetailer?.id || availableShops[0]?.id || '');
  const [paymentType, setPaymentType] = useState<'CASH' | 'CREDIT'>('CREDIT');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [draftItems, setDraftItems] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return availableProducts.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.company || '').toLowerCase().includes(q) ||
        (p.productCode || '').toLowerCase().includes(q)
    );
  }, [availableProducts, searchQuery]);

  const selectedShop =
    availableShops.find((s) => s.id === (selectedShopId || currentRetailer?.id)) ||
    currentRetailer ||
    availableShops[0];

  const startNewDraft = () => {
    setEditingLocalId(null);
    setSelectedShopId(currentRetailer?.id || availableShops[0]?.id || '');
    setPaymentType('CREDIT');
    setDeliveryNotes('');
    setDraftItems({});
    setShowBuilder(true);
    setFeedback(null);
  };

  const openEditDraft = (draft: OfflineOrderDraft) => {
    setEditingLocalId(draft.localId);
    setSelectedShopId(draft.retailerId);
    setPaymentType(draft.paymentType);
    setDeliveryNotes(draft.deliveryNotes || '');
    const map: Record<string, number> = {};
    draft.items.forEach((it) => {
      map[it.productId] = it.quantity;
    });
    setDraftItems(map);
    setShowBuilder(true);
    setFeedback(null);
  };

  const handleSaveOfflineOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShop) {
      setFeedback(tx(language, 'Please select a shopkeeper.', 'कृपया दुकानदार चुनें।'));
      return;
    }
    const items: OfflineOrderItemDraft[] = Object.entries(draftItems)
      .filter(([, qty]) => qty > 0)
      .map(([productId, quantity]) => {
        const prod = availableProducts.find((p) => p.id === productId);
        const unitRate = Number(prod?.sellingRate ?? prod?.ratePerUnit ?? 0) || 0;
        return {
          productId,
          productName: prod?.name || productId,
          sku: prod?.productCode,
          company: prod?.company,
          unit: prod?.unit,
          quantity,
          unitRate,
          total: Number((unitRate * quantity).toFixed(2)),
        };
      });

    if (items.length === 0) {
      setFeedback(tx(language, 'Add at least 1 product quantity.', 'कृपया कम से कम 1 उत्पाद की मात्रा जोड़ें।'));
      return;
    }

    const estimatedTotal = Number(items.reduce((s, it) => s + it.total, 0).toFixed(2));
    const saved = await offlineSync.saveOfflineDraft({
      localId: editingLocalId || undefined,
      retailerId: selectedShop.id,
      retailerName: selectedShop.shopName,
      village: selectedShop.village,
      source: role === 'RETAILER' ? 'RETAILER_SELF' : 'SALESMAN',
      paymentType,
      deliveryNotes: deliveryNotes.trim() || undefined,
      items,
      estimatedTotal,
      syncStatus: 'PENDING_SYNC',
    });

    setShowBuilder(false);
    setEditingLocalId(null);
    setFeedback(
      role === 'RETAILER'
        ? tx(
            language,
            `Saved offline draft (${saved.localId}). NOTE: It is NOT received by Monika Industries until synced online.`,
            `ऑफलाइन ड्राफ्ट (${saved.localId}) सहेजा गया। ध्यान दें: ऑनलाइन सिंक होने तक यह Monika Industries को प्राप्त नहीं होगा।`
          )
        : tx(
            language,
            `Saved offline field order (${saved.localId}). Ready for automatic or manual sync.`,
            `ऑफलाइन फील्ड ऑर्डर (${saved.localId}) सहेजा गया। इंटरनेट आने पर स्वतः या मैन्युअल सिंक करें।`
          )
    );
  };

  return (
    <div className="mi-card p-4 sm:p-5 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--erp-border)] pb-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {offlineSync.isOnline ? (
              <Cloud className="w-4 h-4 text-[#13A89E]" />
            ) : (
              <WifiOff className="w-4 h-4 text-amber-500" />
            )}
            <h3 className="text-sm font-extrabold text-[var(--erp-text)]">
              {tx(language, 'Offline Ordering & Sync Hub', 'ऑफलाइन ऑर्डर व सिंक केंद्र')}
            </h3>
            {offlineSync.pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 font-bold text-[10px]">
                {tx(language, `Pending Sync: ${offlineSync.pendingCount}`, `सिंक लंबित: ${offlineSync.pendingCount}`)}
              </span>
            )}
          </div>
          <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
            {offlineSync.lastSyncedAt
              ? `${tx(language, 'Offline cache updated:', 'ऑफलाइन डेटा अपडेट:')} ${new Date(offlineSync.lastSyncedAt).toLocaleString('en-IN')} (${availableProducts.length} ${tx(language, 'products', 'उत्पाद')})`
              : tx(
                  language,
                  'Tap Sync Offline Data while online to download products, rates & latest catalogue for offline use.',
                  'ऑफलाइन उपयोग के लिए ऑनलाइन रहते हुए "ऑफलाइन डेटा सिंक करें" दबाएं।'
                )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!offlineSync.isOnline || offlineSync.isSyncing}
            onClick={() => void offlineSync.syncBundleNow()}
            className="mi-btn-outline min-h-[42px] px-3 py-1.5 text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${offlineSync.isSyncing ? 'animate-spin' : ''}`} />
            <span>{tx(language, 'Sync Offline Data', 'ऑफलाइन डेटा सिंक करें')}</span>
          </button>

          <button
            type="button"
            onClick={startNewDraft}
            className="mi-btn-primary min-h-[42px] px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{tx(language, 'Create Offline Order', 'ऑफलाइन ऑर्डर बनाएं')}</span>
          </button>

          {offlineSync.isOnline && offlineSync.pendingCount > 0 && (
            <button
              type="button"
              disabled={offlineSync.isSyncing}
              onClick={() => void offlineSync.syncPendingOrders()}
              className="min-h-[42px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Cloud className="w-4 h-4" />
              <span>{tx(language, 'Sync Pending Orders', 'लंबित ऑर्डर सिंक करें')}</span>
            </button>
          )}
        </div>
      </div>

      {role === 'RETAILER' && (offlineSync.pendingOrders.length > 0 || !offlineSync.isOnline) && (
        <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-500/40 text-amber-900 dark:text-amber-200 font-semibold flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {tx(
              language,
              'Important: An offline order is saved only on your device and is NOT received by Monika Industries until it is synced online.',
              'महत्वपूर्ण सूचना: ऑफलाइन ऑर्डर केवल आपके डिवाइस पर सहेजा जाता है और ऑनलाइन सिंक होने तक Monika Industries को प्राप्त नहीं होता।'
            )}
          </span>
        </div>
      )}

      {(feedback || offlineSync.syncMessage || offlineSync.syncError) && (
        <div
          className={`p-3 rounded-xl border font-semibold ${
            offlineSync.syncError
              ? 'bg-rose-500/12 border-rose-500/35 text-rose-700 dark:text-rose-300'
              : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {offlineSync.syncError || feedback || offlineSync.syncMessage}
        </div>
      )}

      {/* Draft Builder Modal/Panel */}
      {showBuilder && (
        <form onSubmit={handleSaveOfflineOrder} className="p-4 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-1.5">
              <ShoppingBag className="w-4 h-4 text-[#13A89E]" />
              <span>
                {editingLocalId
                  ? tx(language, `Edit Offline Draft (${editingLocalId})`, `ऑफलाइन ड्राफ्ट संपादित करें (${editingLocalId})`)
                  : tx(language, 'New Offline Draft Order', 'नया ऑफलाइन ड्राफ्ट ऑर्डर')}
              </span>
            </h4>
            <button
              type="button"
              onClick={() => setShowBuilder(false)}
              className="text-xs font-bold text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer"
            >
              {tx(language, 'Close', 'बंद करें')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {role === 'SALESMAN' && (
              <div>
                <label className="block font-bold mb-1 text-[var(--erp-text)]">{tx(language, 'Shopkeeper *', 'दुकानदार *')}</label>
                <select
                  value={selectedShopId}
                  onChange={(e) => setSelectedShopId(e.target.value)}
                  className="mi-input w-full"
                >
                  {availableShops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.shopName} ({s.village})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block font-bold mb-1 text-[var(--erp-text)]">{tx(language, 'Payment Mode', 'भुगतान माध्यम')}</label>
              <select
                value={paymentType}
                onChange={(e) => setPaymentType(e.target.value as 'CASH' | 'CREDIT')}
                className="mi-input w-full"
              >
                <option value="CREDIT">{tx(language, 'Credit', 'उधार (Credit)')}</option>
                <option value="CASH">{tx(language, 'Cash', 'नकद (Cash)')}</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1 text-[var(--erp-text)]">{tx(language, 'Notes', 'टिप्पणी')}</label>
              <input
                type="text"
                value={deliveryNotes}
                onChange={(e) => setDeliveryNotes(e.target.value)}
                placeholder={tx(language, 'Optional delivery note...', 'वैकल्पिक डिलीवरी टिप्पणी...')}
                className="mi-input w-full"
              />
            </div>
          </div>

          <div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tx(language, 'Search synced products...', 'सिंक किए उत्पाद खोजें...')}
              className="mi-input w-full"
            />
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-[var(--erp-border)] rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)]">
            {filteredProducts.slice(0, 60).map((p) => {
              const qty = draftItems[p.id] || 0;
              const rate = Number(p.sellingRate ?? p.ratePerUnit ?? 0) || 0;
              return (
                <div key={p.id} className="p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-[var(--erp-text)] truncate">{p.name}</p>
                    <p className="text-[11px] text-[var(--erp-muted)]">
                      {p.company} · {p.unit}
                      {canViewRates && rate > 0 ? ` · ₹${rate}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="number"
                      min={0}
                      value={qty || ''}
                      placeholder="0"
                      onChange={(e) =>
                        setDraftItems((prev) => ({
                          ...prev,
                          [p.id]: Math.max(0, parseInt(e.target.value, 10) || 0),
                        }))
                      }
                      className="mi-input w-20 text-center font-mono font-bold"
                    />
                  </div>
                </div>
              );
            })}
            {filteredProducts.length === 0 && (
              <p className="p-4 text-center text-[var(--erp-muted)]">
                {tx(language, 'No synced products available. Sync Offline Data first while online.', 'कोई उत्पाद उपलब्ध नहीं। पहले ऑनलाइन रहते हुए डेटा सिंक करें।')}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowBuilder(false)}
              className="mi-btn-outline min-h-[42px] px-4 py-2 text-xs"
            >
              {tx(language, 'Cancel', 'रद्द करें')}
            </button>
            <button
              type="submit"
              className="mi-btn-primary min-h-[42px] px-5 py-2 text-xs"
            >
              {tx(language, 'Save Offline Order', 'ऑफलाइन ऑर्डर सहेजें')}
            </button>
          </div>
        </form>
      )}

      {/* Conflicting Orders Requiring Confirmation */}
      {offlineSync.conflictOrders.length > 0 && (
        <div className="space-y-2.5">
          <h4 className="font-bold text-rose-600 dark:text-rose-400">
            {tx(language, 'Rate / Availability Conflicts Requiring Review', 'दर या उपलब्धता परिवर्तन — समीक्षा आवश्यक')} ({offlineSync.conflictOrders.length})
          </h4>
          {offlineSync.conflictOrders.map((c) => (
            <div key={c.localId} className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/35 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[var(--erp-text)]">
                  {c.retailerName} · <span className="font-mono">{c.localId}</span>
                </span>
                <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">CONFLICT</span>
              </div>
              <ul className="space-y-1 text-[11px] text-[var(--erp-text)]">
                {(c.conflictDetails || []).map((det, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                    <span>{det.message}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2 pt-1">
                {c.conflictDetails?.every((d) => d.issue === 'RATE_CHANGED') && (
                  <button
                    type="button"
                    disabled={!offlineSync.isOnline || offlineSync.isSyncing}
                    onClick={() =>
                      void offlineSync.syncPendingOrders({
                        targetLocalId: c.localId,
                        acceptRateUpdates: true,
                        includeConflict: true,
                      })
                    }
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                  >
                    {tx(language, 'Accept Updated Rate & Sync Order', 'नई दर स्वीकार करें व ऑर्डर सिंक करें')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEditDraft(c)}
                  className="mi-btn-outline min-h-[38px] px-3 py-1.5 text-xs inline-flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" /> {tx(language, 'Edit Draft', 'ड्राफ्ट बदलें')}
                </button>
                <button
                  type="button"
                  onClick={() => void offlineSync.deleteOfflineDraft(c.localId)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-600/15 text-rose-700 dark:text-rose-300 font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> {tx(language, 'Discard', 'हटाएं')}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pending Sync Drafts */}
      {offlineSync.pendingOrders.length > 0 && (
        <div className="space-y-2">
          <h4 className="font-bold text-[var(--erp-text)]">
            {tx(language, 'Pending Offline Drafts', 'लंबित ऑफलाइन ड्राफ्ट')} ({offlineSync.pendingOrders.length})
          </h4>
          {offlineSync.pendingOrders.map((d) => (
            <div key={d.localId} className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-bold text-[var(--erp-text)]">
                  {d.retailerName} · <span className="font-mono text-[11px]">{d.localId}</span>
                </p>
                <p className="text-[11px] text-[var(--erp-muted)]">
                  {d.items.length} {tx(language, 'items', 'आइटम')}
                  {canViewRates ? ` · Est ₹${d.estimatedTotal.toLocaleString('en-IN')}` : ''} · {d.paymentType}
                </p>
                {d.errorMessage && <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold">{d.errorMessage}</p>}
              </div>
              <div className="flex items-center gap-2">
                {offlineSync.isOnline && (
                  <button
                    type="button"
                    onClick={() => void offlineSync.syncPendingOrders({ targetLocalId: d.localId })}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#13A89E] text-white font-bold cursor-pointer"
                  >
                    {tx(language, 'Sync', 'सिंक करें')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEditDraft(d)}
                  className="mi-btn-outline min-h-[38px] px-2.5 py-1.5 text-xs"
                  title={tx(language, 'Edit', 'संपादित करें')}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void offlineSync.deleteOfflineDraft(d.localId)}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                  title={tx(language, 'Delete', 'हटाएं')}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Synced Confirmation Log */}
      {offlineSync.syncedOrders.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-[var(--erp-border)]">
          <h4 className="font-bold text-[var(--erp-muted)] text-[11px] uppercase tracking-wider">
            {tx(language, 'Recently Synced Offline Orders', 'हाल ही में सिंक हुए ऑफलाइन ऑर्डर')}
          </h4>
          {offlineSync.syncedOrders.slice(0, 5).map((s) => (
            <div key={s.localId} className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {s.retailerName} → <strong className="font-mono">{s.serverOrderNumber}</strong>
                </span>
              </span>
              <button
                type="button"
                onClick={() => void offlineSync.deleteOfflineDraft(s.localId)}
                className="text-[11px] underline text-[var(--erp-muted)] cursor-pointer"
              >
                {tx(language, 'Clear', 'हटाएं')}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
