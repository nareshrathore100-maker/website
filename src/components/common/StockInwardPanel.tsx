import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Trash2,
  Save,
  Send,
  CheckCircle2,
  XCircle,
  Edit3,
  History,
  PackageCheck,
  Search,
  Lock,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type {
  Product,
  StockInwardSession,
  ProductRateHistoryEntry,
  ProductStockUnitLedgerEntry,
} from '../../types/index';
import { erpApiFetch, formatDateTime, formatInr } from '../../utils/erpApi';

interface StockInwardPanelProps {
  mode: 'BILLER' | 'ADMIN';
}

interface DraftRow {
  productId: string;
  purchaseRate: string;
  saleRate: string;
  quantity: string;
  entryDateTime: string;
}

function toLocalDateTimeInput(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export const StockInwardPanel: React.FC<StockInwardPanelProps> = ({ mode }) => {
  const { products, currentUser, refreshBootstrap } = useApp();
  const activeProducts = useMemo(
    () => products.filter((p) => !p.isArchived),
    [products]
  );

  const canSeeValuationAndCost =
    mode === 'ADMIN' ||
    currentUser.role === 'ADMIN' ||
    currentUser.role === 'SUPER_ADMIN' ||
    currentUser.billerPermissions?.viewProfitAndLoss === true;

  const [sessions, setSessions] = useState<StockInwardSession[]>([]);
  const [canEditDateTime, setCanEditDateTime] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [activeTab, setActiveTab] = useState<'ENTRY' | 'QUEUE' | 'STOCK_VALUATION'>(
    mode === 'ADMIN' ? 'QUEUE' : 'ENTRY'
  );
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [stockSearch, setStockSearch] = useState('');

  // Entry Form State (strictly 5 fields per row)
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [sessionDateTime, setSessionDateTime] = useState<string>(toLocalDateTimeInput());
  const [rows, setRows] = useState<DraftRow[]>([
    {
      productId: '',
      purchaseRate: '',
      saleRate: '',
      quantity: '',
      entryDateTime: toLocalDateTimeInput(),
    },
  ]);

  // Review / Correction Modal State
  const [reviewSession, setReviewSession] = useState<StockInwardSession | null>(null);
  const [reviewAction, setReviewAction] = useState<'APPROVE' | 'REJECT' | 'CORRECT'>(
    'APPROVE'
  );
  const [reviewReason, setReviewReason] = useState('');
  const [correctedItems, setCorrectedItems] = useState<
    Array<{
      id: string;
      productId: string;
      productName: string;
      purchaseRate: number;
      saleRate: number;
      quantity: number;
      entryDateTime: string;
    }>
  >([]);

  // Product Rate & Ledger History Modal
  const [historyModal, setHistoryModal] = useState<{
    product: Product;
    rateHistory: ProductRateHistoryEntry[];
    unitLedger: ProductStockUnitLedgerEntry[];
  } | null>(null);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await erpApiFetch<{
        sessions: StockInwardSession[];
        canEditDateTime: boolean;
      }>('/api/stock-inward');
      setSessions(data.sessions || []);
      setCanEditDateTime(Boolean(data.canEditDateTime));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load Stock Inward entries.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const handleProductSelect = (idx: number, productId: string) => {
    const prod = activeProducts.find((p) => p.id === productId);
    setRows((prev) =>
      prev.map((r, i) =>
        i !== idx
          ? r
          : {
              ...r,
              productId,
              purchaseRate:
                prod && Number(prod.lastPurchaseRate || prod.purchaseRate) > 0
                  ? String(prod.lastPurchaseRate || prod.purchaseRate)
                  : r.purchaseRate,
              saleRate:
                prod && Number(prod.sellingRate || prod.ratePerUnit) > 0
                  ? String(prod.sellingRate || prod.ratePerUnit)
                  : r.saleRate,
            }
      )
    );
  };

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      {
        productId: '',
        purchaseRate: '',
        saleRate: '',
        quantity: '',
        entryDateTime: sessionDateTime,
      },
    ]);
  };

  const removeRow = (idx: number) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const resetForm = () => {
    const nowLocal = toLocalDateTimeInput();
    setEditingDraftId(null);
    setSessionDateTime(nowLocal);
    setRows([
      {
        productId: '',
        purchaseRate: '',
        saleRate: '',
        quantity: '',
        entryDateTime: nowLocal,
      },
    ]);
  };

  const handleSaveOrSubmit = async (submitNow: boolean) => {
    setErrorMsg('');
    setSuccessMsg('');
    for (const r of rows) {
      if (!r.productId) {
        setErrorMsg('Please select a Product for every row.');
        return;
      }
      const pr = Number(r.purchaseRate);
      const sr = Number(r.saleRate);
      const qty = Number(r.quantity);
      if (!Number.isFinite(pr) || pr <= 0 || !Number.isFinite(sr) || sr <= 0 || !Number.isFinite(qty) || qty <= 0) {
        setErrorMsg('Purchase Rate, Sale Rate, and Quantity must all be greater than 0.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const payloadItems = rows.map((r) => ({
        productId: r.productId,
        purchaseRate: Number(r.purchaseRate),
        saleRate: Number(r.saleRate),
        quantity: Number(r.quantity),
        entryDateTime: canEditDateTime
          ? new Date(r.entryDateTime || sessionDateTime).toISOString()
          : undefined,
      }));

      if (editingDraftId) {
        await erpApiFetch(`/api/stock-inward/${editingDraftId}`, {
          method: 'PATCH',
          body: JSON.stringify({
            items: payloadItems,
            reason: 'Updated draft before submission',
          }),
        });
        if (submitNow) {
          await erpApiFetch(`/api/stock-inward/${editingDraftId}/submit`, {
            method: 'POST',
            body: JSON.stringify({}),
          });
        }
        setSuccessMsg(
          submitNow
            ? 'Stock Inward draft updated and submitted for Admin approval.'
            : 'Stock Inward draft updated.'
        );
      } else {
        const res = await erpApiFetch<{ session: StockInwardSession }>(
          '/api/stock-inward',
          {
            method: 'POST',
            body: JSON.stringify({
              items: payloadItems,
              entryDateTime: canEditDateTime
                ? new Date(sessionDateTime).toISOString()
                : undefined,
              submit: submitNow,
            }),
          }
        );
        setSuccessMsg(
          submitNow
            ? `Stock Inward ${res.session.inwardNumber} submitted for Admin approval.`
            : `Draft ${res.session.inwardNumber} saved.`
        );
      }
      resetForm();
      await loadSessions();
      await refreshBootstrap();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Stock Inward save failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadDraftForEdit = (s: StockInwardSession) => {
    setEditingDraftId(s.id);
    setSessionDateTime(toLocalDateTimeInput(s.entryDateTime));
    setRows(
      s.items.map((it) => ({
        productId: it.productId,
        purchaseRate: String(it.purchaseRate),
        saleRate: String(it.saleRate),
        quantity: String(it.quantity),
        entryDateTime: toLocalDateTimeInput(it.entryDateTime),
      }))
    );
    setActiveTab('ENTRY');
  };

  const handleSubmitDraft = async (sessionId: string) => {
    setErrorMsg('');
    setSuccessMsg('');
    setSubmitting(true);
    try {
      await erpApiFetch(`/api/stock-inward/${sessionId}/submit`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setSuccessMsg('Draft submitted to Admin for approval.');
      await loadSessions();
      await refreshBootstrap();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Submit failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const openReviewModal = (
    s: StockInwardSession,
    action: 'APPROVE' | 'REJECT' | 'CORRECT'
  ) => {
    setReviewSession(s);
    setReviewAction(action);
    setReviewReason('');
    setCorrectedItems(
      s.items.map((it) => ({
        id: it.id,
        productId: it.productId,
        productName: it.productName,
        purchaseRate: it.purchaseRate,
        saleRate: it.saleRate,
        quantity: it.quantity,
        entryDateTime: it.entryDateTime,
      }))
    );
  };

  const handleConfirmReview = async (approveImmediately = false) => {
    if (!reviewSession) return;
    if ((reviewAction === 'REJECT' || reviewAction === 'CORRECT') && !reviewReason.trim()) {
      setErrorMsg('Mandatory reason is required when rejecting or correcting Stock Inward.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      await erpApiFetch(`/api/stock-inward/${reviewSession.id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          action: reviewAction,
          reason: reviewReason.trim() || 'Verified & Approved',
          correctedItems: reviewAction === 'CORRECT' ? correctedItems : undefined,
          approveImmediately,
        }),
      });
      setSuccessMsg(
        reviewAction === 'APPROVE' || approveImmediately
          ? `Stock Inward ${reviewSession.inwardNumber} approved. Available stock & weighted average rates updated.`
          : reviewAction === 'REJECT'
          ? `Stock Inward ${reviewSession.inwardNumber} rejected.`
          : `Stock Inward ${reviewSession.inwardNumber} corrected.`
      );
      setReviewSession(null);
      await loadSessions();
      await refreshBootstrap();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Review action failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const openProductRateHistory = async (productId: string) => {
    setErrorMsg('');
    try {
      const data = await erpApiFetch<{
        product: Product;
        rateHistory: ProductRateHistoryEntry[];
        unitLedger: ProductStockUnitLedgerEntry[];
      }>(`/api/products/${productId}/rate-stock-ledger`);
      setHistoryModal(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to fetch product rate & stock history.'
      );
    }
  };

  const filteredSessions = useMemo(() => {
    if (statusFilter === 'ALL') return sessions;
    return sessions.filter((s) => s.status === statusFilter);
  }, [sessions, statusFilter]);

  const filteredProducts = useMemo(() => {
    const q = stockSearch.trim().toLowerCase();
    return activeProducts.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.company || p.brand || '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [activeProducts, stockSearch]);

  const pendingApprovalsCount = sessions.filter((s) => s.status === 'SUBMITTED').length;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Stock Inward & Product Rate Management
          </h2>
          <p className="text-xs text-slate-500">
            Operational inward stock & rate recording (No Supplier Ledger or Purchase Accounting — BUSY 21 remains official).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('ENTRY')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
              activeTab === 'ENTRY'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            New Stock Inward Entry
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('QUEUE')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
              activeTab === 'QUEUE'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Inward Sessions & Approvals ({pendingApprovalsCount} Pending)
          </button>
          {canSeeValuationAndCost && (
            <button
              type="button"
              onClick={() => setActiveTab('STOCK_VALUATION')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                activeTab === 'STOCK_VALUATION'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Product Stock & Weighted Valuation
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadSessions()}
            className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
            title="Refresh"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {successMsg}
        </div>
      )}

      {/* TAB 1: BILLER/ADMIN 5-FIELD STOCK INWARD ENTRY */}
      {activeTab === 'ENTRY' && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {editingDraftId
                  ? 'Edit Stock Inward Draft'
                  : 'Stock Inward Session (5 Fields Only)'}
              </h3>
              <p className="text-xs text-slate-500">
                Select Product, enter Purchase Rate, Sale Rate, Stock Received Quantity, and review Entry Date & Time.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-600">
                Entry Date & Time:
              </label>
              <input
                type="datetime-local"
                value={sessionDateTime}
                readOnly={!canEditDateTime}
                disabled={!canEditDateTime}
                onChange={(e) => setSessionDateTime(e.target.value)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-mono ${
                  canEditDateTime
                    ? 'border-slate-300 bg-white text-slate-900'
                    : 'border-slate-200 bg-slate-100 text-slate-600 cursor-not-allowed'
                }`}
              />
              {!canEditDateTime && (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Lock className="h-3 w-3" /> Auto
                </span>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">#</th>
                  <th className="px-3 py-2 font-semibold">1. Product Name</th>
                  <th className="px-3 py-2 font-semibold">2. Purchase Rate (₹/unit)</th>
                  <th className="px-3 py-2 font-semibold">3. Sale Rate (₹/unit)</th>
                  <th className="px-3 py-2 font-semibold">4. Stock Received Qty</th>
                  <th className="px-3 py-2 font-semibold">5. Entry Date & Time</th>
                  <th className="px-3 py-2 font-semibold text-right">Line Cost</th>
                  <th className="px-3 py-2 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map((r, idx) => {
                  const selectedProd = activeProducts.find((p) => p.id === r.productId);
                  const lineCost =
                    (Number(r.purchaseRate) || 0) * (Number(r.quantity) || 0);
                  return (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-mono text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2">
                        <select
                          value={r.productId}
                          onChange={(e) => handleProductSelect(idx, e.target.value)}
                          className="w-full min-w-[210px] rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                        >
                          <option value="">-- Select Product --</option>
                          {activeProducts.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.company || p.brand || p.category}) [
                              {p.looseUnit || p.unit || 'Pcs'}]
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={r.purchaseRate}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, purchaseRate: e.target.value } : row
                              )
                            )
                          }
                          placeholder="0.00"
                          className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={r.saleRate}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, saleRate: e.target.value } : row
                              )
                            )
                          }
                          placeholder="0.00"
                          className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={r.quantity}
                            onChange={(e) =>
                              setRows((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, quantity: e.target.value } : row
                                )
                              )
                            }
                            placeholder="Qty"
                            className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs tabular-nums"
                          />
                          <span className="text-[11px] text-slate-500">
                            {selectedProd?.looseUnit || selectedProd?.unit || 'Units'}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="datetime-local"
                          value={r.entryDateTime || sessionDateTime}
                          readOnly={!canEditDateTime}
                          disabled={!canEditDateTime}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, entryDateTime: e.target.value } : row
                              )
                            )
                          }
                          className={`rounded-lg border px-2 py-1 font-mono text-[11px] ${
                            canEditDateTime
                              ? 'border-slate-300 bg-white'
                              : 'border-slate-200 bg-slate-100 text-slate-500'
                          }`}
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatInr(lineCost)}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => removeRow(idx)}
                          disabled={rows.length <= 1}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" /> Add Product Row
              </button>
              {editingDraftId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSaveOrSubmit(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" /> Save Draft
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSaveOrSubmit(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" /> Submit for Admin Approval
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INWARD SESSIONS & APPROVAL QUEUE */}
      {activeTab === 'QUEUE' && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900">
              Stock Inward Sessions History
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'SUBMITTED', 'DRAFT', 'APPROVED', 'REJECTED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                    statusFilter === st
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-600'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p className="py-6 text-center text-xs text-slate-500">
              Loading Stock Inward sessions...
            </p>
          ) : filteredSessions.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No Stock Inward sessions found for this filter.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredSessions.map((s) => (
                <div
                  key={s.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-slate-900">
                          {s.inwardNumber}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                            s.status === 'APPROVED'
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                              : s.status === 'SUBMITTED'
                              ? 'border-amber-300 bg-amber-50 text-amber-800'
                              : s.status === 'REJECTED'
                              ? 'border-rose-300 bg-rose-50 text-rose-700'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          {s.status}
                        </span>
                        <span className="text-xs text-slate-500">
                          Entered by {s.enteredByName} · {formatDateTime(s.entryDateTime)}
                        </span>
                      </div>
                      {s.reviewReason && (
                        <p className="mt-1 text-xs text-slate-600">
                          Review Note: <strong>{s.reviewReason}</strong> ({s.reviewedByName})
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold tabular-nums text-slate-900">
                        {s.totalUnits} Units · {formatInr(s.totalCostValue)}
                      </span>
                      {s.status === 'DRAFT' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleLoadDraftForEdit(s)}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3 w-3" /> Edit Draft
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSubmitDraft(s.id)}
                            className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                          >
                            <Send className="h-3 w-3" /> Submit
                          </button>
                        </>
                      )}
                      {mode === 'ADMIN' && s.status !== 'APPROVED' && (
                        <>
                          <button
                            type="button"
                            onClick={() => openReviewModal(s, 'APPROVE')}
                            className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => openReviewModal(s, 'CORRECT')}
                            className="inline-flex items-center gap-1 rounded border border-amber-400 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                          >
                            <Edit3 className="h-3 w-3" /> Correct
                          </button>
                          <button
                            type="button"
                            onClick={() => openReviewModal(s, 'REJECT')}
                            className="inline-flex items-center gap-1 rounded border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            <XCircle className="h-3 w-3" /> Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Items table */}
                  <div className="overflow-x-auto rounded border border-slate-200 bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-2.5 py-1.5 font-semibold">Product</th>
                          <th className="px-2.5 py-1.5 font-semibold text-right">
                            Purchase Rate
                          </th>
                          <th className="px-2.5 py-1.5 font-semibold text-right">
                            Sale Rate
                          </th>
                          <th className="px-2.5 py-1.5 font-semibold text-right">
                            Qty Received
                          </th>
                          <th className="px-2.5 py-1.5 font-semibold text-right">
                            Line Cost
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {s.items.map((it) => (
                          <tr key={it.id}>
                            <td className="px-2.5 py-1.5 font-medium text-slate-900">
                              {it.productName}
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                              {formatInr(it.purchaseRate)}
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                              {formatInr(it.saleRate)}
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                              {it.quantity} {it.unit}
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-mono font-semibold tabular-nums">
                              {formatInr(it.lineTotalCost)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Audit Trail */}
                  {s.correctionHistory.length > 0 && (
                    <div className="flex flex-wrap gap-2 text-[11px] text-slate-500">
                      {s.correctionHistory.map((h) => (
                        <span key={h.id} className="rounded bg-white px-2 py-0.5 border border-slate-200">
                          {h.action} by {h.actorName} ({formatDateTime(h.timestamp)})
                          {h.reason ? ` — ${h.reason}` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PRODUCT RATE, UNIT LEDGER & WEIGHTED AVERAGE VALUATION */}
      {activeTab === 'STOCK_VALUATION' && canSeeValuationAndCost && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Product Master Stock Breakdown & Weighted Average Valuation
              </h3>
              <p className="text-xs text-slate-500">
                Available = Opening + Approved Inward + Returns − Sold − Adjustments − Damaged/Wastage
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={stockSearch}
                onChange={(e) => setStockSearch(e.target.value)}
                placeholder="Search product or brand..."
                className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-xs">
              <thead className="border-y border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-2.5 py-2 font-semibold">Product</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Opening</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Received</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Sold</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Returned</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Damaged</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Available</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Last Purch</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Avg Purch</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Sale Rate</th>
                  <th className="px-2.5 py-2 font-semibold text-right">Valuation</th>
                  <th className="px-2.5 py-2 text-center font-semibold">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-2.5 py-2">
                      <div className="font-semibold text-slate-900">{p.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {p.company || p.brand} · {p.category}
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                      {p.openingStockUnits ?? 0}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-emerald-700">
                      +{p.stockReceivedUnits ?? 0}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                      -{p.soldUnits ?? 0}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                      +{p.returnedUnits ?? 0}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-rose-700">
                      -{p.damagedWastageUnits ?? 0}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono font-bold tabular-nums text-slate-900">
                      {p.currentAvailableUnits ?? 0} {p.looseUnit || p.unit || 'Pcs'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                      {formatInr(p.lastPurchaseRate ?? p.purchaseRate)}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                      {formatInr(p.weightedAvgPurchaseRate ?? p.purchaseRate)}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                      {formatInr(p.sellingRate ?? p.ratePerUnit)}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono font-bold tabular-nums text-slate-900">
                      {formatInr(p.stockValuation)}
                    </td>
                    <td className="px-2.5 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => void openProductRateHistory(p.id)}
                        className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <History className="h-3 w-3" /> Rate History
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ADMIN REVIEW / CORRECTION MODAL */}
      {reviewSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-300 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {reviewAction === 'APPROVE'
                    ? 'Approve Stock Inward'
                    : reviewAction === 'REJECT'
                    ? 'Reject Stock Inward'
                    : 'Correct Stock Inward Rates / Quantities'}{' '}
                  ({reviewSession.inwardNumber})
                </h3>
                <p className="text-xs text-slate-500">
                  Submitted by {reviewSession.enteredByName}
                </p>
              </div>
            </div>

            {reviewAction === 'CORRECT' && (
              <div className="max-h-60 overflow-y-auto rounded border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-2.5 py-1.5">Product</th>
                      <th className="px-2.5 py-1.5">Purchase Rate</th>
                      <th className="px-2.5 py-1.5">Sale Rate</th>
                      <th className="px-2.5 py-1.5">Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {correctedItems.map((it, idx) => (
                      <tr key={it.id}>
                        <td className="px-2.5 py-1.5 font-medium">{it.productName}</td>
                        <td className="px-2.5 py-1.5">
                          <input
                            type="number"
                            step="0.01"
                            value={it.purchaseRate}
                            onChange={(e) =>
                              setCorrectedItems((prev) =>
                                prev.map((c, i) =>
                                  i === idx
                                    ? { ...c, purchaseRate: Number(e.target.value) }
                                    : c
                                )
                              )
                            }
                            className="w-24 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                          />
                        </td>
                        <td className="px-2.5 py-1.5">
                          <input
                            type="number"
                            step="0.01"
                            value={it.saleRate}
                            onChange={(e) =>
                              setCorrectedItems((prev) =>
                                prev.map((c, i) =>
                                  i === idx
                                    ? { ...c, saleRate: Number(e.target.value) }
                                    : c
                                )
                              )
                            }
                            className="w-24 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                          />
                        </td>
                        <td className="px-2.5 py-1.5">
                          <input
                            type="number"
                            step="1"
                            value={it.quantity}
                            onChange={(e) =>
                              setCorrectedItems((prev) =>
                                prev.map((c, i) =>
                                  i === idx
                                    ? { ...c, quantity: Number(e.target.value) }
                                    : c
                                )
                              )
                            }
                            className="w-20 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {reviewAction === 'APPROVE'
                  ? 'Approval Remarks (Optional)'
                  : 'Mandatory Reason for Rejection / Correction'}
              </label>
              <textarea
                rows={2}
                value={reviewReason}
                onChange={(e) => setReviewReason(e.target.value)}
                placeholder="Enter audit remark or reason..."
                className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewSession(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              {reviewAction === 'CORRECT' ? (
                <>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleConfirmReview(false)}
                    className="rounded-lg border border-amber-400 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900"
                  >
                    Save Correction Only
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleConfirmReview(true)}
                    className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white"
                  >
                    Correct & Approve Stock Now
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleConfirmReview(false)}
                  className={`rounded-lg px-4 py-2 text-xs font-semibold text-white ${
                    reviewAction === 'REJECT'
                      ? 'bg-rose-700 hover:bg-rose-800'
                      : 'bg-emerald-700 hover:bg-emerald-800'
                  }`}
                >
                  Confirm {reviewAction}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PRODUCT RATE & UNIT STOCK LEDGER MODAL */}
      {historyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-slate-300 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <PackageCheck className="h-4 w-4 text-slate-700" />
                  {historyModal.product.name} — Historical Rates & Stock Ledger
                </h3>
                <p className="text-xs text-slate-500">
                  Available: {historyModal.product.currentAvailableUnits} Units · Avg Cost:{' '}
                  {formatInr(historyModal.product.weightedAvgPurchaseRate)} · Valuation:{' '}
                  {formatInr(historyModal.product.stockValuation)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryModal(null)}
                className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700"
              >
                Close
              </button>
            </div>
            <div className="overflow-y-auto p-5 space-y-5">
              <div>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Historical Purchase & Sale Rate Timeline (Preserved Without Overwrite)
                </h4>
                {historyModal.rateHistory.length === 0 ? (
                  <p className="text-xs text-slate-500">No Stock Inward rate changes recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto rounded border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-2.5 py-1.5">Date</th>
                          <th className="px-2.5 py-1.5">Ref</th>
                          <th className="px-2.5 py-1.5 text-right">Qty Added</th>
                          <th className="px-2.5 py-1.5 text-right">Batch Purch Rate</th>
                          <th className="px-2.5 py-1.5 text-right">Prev Avg Cost</th>
                          <th className="px-2.5 py-1.5 text-right">New Weighted Avg</th>
                          <th className="px-2.5 py-1.5 text-right">Sale Rate</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {historyModal.rateHistory.map((rh) => (
                          <tr key={rh.id}>
                            <td className="px-2.5 py-1.5 text-slate-600">
                              {formatDateTime(rh.recordedAt)}
                            </td>
                            <td className="px-2.5 py-1.5 font-mono">{rh.sourceRef}</td>
                            <td className="px-2.5 py-1.5 text-right font-mono">+{rh.qtyAdded}</td>
                            <td className="px-2.5 py-1.5 text-right font-mono">
                              {formatInr(rh.purchaseRate)}
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-mono text-slate-500">
                              {formatInr(rh.prevWeightedAvg)}
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-mono font-bold">
                              {formatInr(rh.newWeightedAvg)}
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-mono">
                              {formatInr(rh.saleRate)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Unit Stock Movement Ledger
                </h4>
                {historyModal.unitLedger.length === 0 ? (
                  <p className="text-xs text-slate-500">No unit inward ledger entries yet.</p>
                ) : (
                  <div className="overflow-x-auto rounded border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-2.5 py-1.5">Timestamp</th>
                          <th className="px-2.5 py-1.5">Type</th>
                          <th className="px-2.5 py-1.5">Ref</th>
                          <th className="px-2.5 py-1.5 text-right">Delta Units</th>
                          <th className="px-2.5 py-1.5 text-right">Balance After</th>
                          <th className="px-2.5 py-1.5">Actor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {historyModal.unitLedger.map((ul) => (
                          <tr key={ul.id}>
                            <td className="px-2.5 py-1.5 text-slate-600">
                              {formatDateTime(ul.timestamp)}
                            </td>
                            <td className="px-2.5 py-1.5 font-semibold">{ul.movementType}</td>
                            <td className="px-2.5 py-1.5 font-mono">{ul.sourceRef}</td>
                            <td className="px-2.5 py-1.5 text-right font-mono">
                              {ul.qtyDeltaUnits > 0 ? `+${ul.qtyDeltaUnits}` : ul.qtyDeltaUnits}
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-mono font-semibold">
                              {ul.balanceUnitsAfter}
                            </td>
                            <td className="px-2.5 py-1.5 text-slate-600">{ul.actorName}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
