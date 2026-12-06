import React, { useMemo, useState } from 'react';
import {
  ClipboardCheck,
  Printer,
  Download,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Eye,
  AlertTriangle,
  Lock,
  Search,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DeliveryDayClosing, isAdminRole } from '../../types';
import { PrintableDeliveryClosingReport, downloadDeliveryClosingPdf } from '../delivery/PrintableDeliveryClosingReport';

export const DeliveryClosingMonitor: React.FC = () => {
  const {
    currentUser,
    users,
    areas,
    beats,
    villages,
    deliveryDayClosings,
    actionDeliveryDayClosing,
  } = useApp();

  const isAdmin = isAdminRole(currentUser.role);
  const canVerifyClosing =
    isAdmin ||
    (currentUser.role === 'BILLER' &&
      (currentUser.billerPermissions?.verifyDailyCollectionClosing === true ||
        currentUser.billerPermissions?.verifyCashHandover === true));
  const canVerifyCash =
    isAdmin || (currentUser.role === 'BILLER' && currentUser.billerPermissions?.verifyCashHandover === true);
  const canReopen =
    isAdmin || (currentUser.role === 'BILLER' && currentUser.billerPermissions?.reopenClosedDayClosing === true);

  const deliveryBoys = useMemo(() => users.filter((u) => u.role === 'DELIVERY_BOY'), [users]);

  const [dateFilter, setDateFilter] = useState('');
  const [boyFilter, setBoyFilter] = useState('ALL');
  const [areaFilter, setAreaFilter] = useState('ALL');
  const [beatFilter, setBeatFilter] = useState('ALL');
  const [villageFilter, setVillageFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [verifyFilter, setVerifyFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const [summaryMode, setSummaryMode] = useState<'LIST' | 'BY_BOY' | 'BY_AREA' | 'BY_VILLAGE'>('LIST');
  const [inspectTarget, setInspectTarget] = useState<DeliveryDayClosing | null>(null);
  const [printTarget, setPrintTarget] = useState<DeliveryDayClosing | null>(null);
  const [actionModal, setActionModal] = useState<{
    closing: DeliveryDayClosing;
    action: 'VERIFY_CASH_HANDOVER' | 'MARK_DISCREPANCY' | 'REQUEST_CLARIFICATION' | 'REOPEN';
  } | null>(null);
  const [countedCash, setCountedCash] = useState<number>(0);
  const [actionNote, setActionNote] = useState('');
  const [chequeStatus, setChequeStatus] = useState<'NONE' | 'RECEIVED' | 'DEPOSITED' | 'CLEARED'>('RECEIVED');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const notify = (text: string, type: 'ok' | 'err' = 'ok') => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 5000);
  };

  const filtered = useMemo(() => {
    return deliveryDayClosings.filter((c) => {
      if (dateFilter && c.date !== dateFilter) return false;
      if (boyFilter !== 'ALL' && c.deliveryBoyId !== boyFilter) return false;
      if (areaFilter !== 'ALL') {
        const aObj = areas.find((a) => a.id === areaFilter);
        if (!c.areaNames?.some((n) => n === aObj?.areaName) && !c.shopStatements?.some((s) => s.areaName === aObj?.areaName)) {
          return false;
        }
      }
      if (beatFilter !== 'ALL') {
        const bObj = beats.find((b) => b.id === beatFilter);
        if (!c.beatNames?.some((n) => n === bObj?.name) && !c.shopStatements?.some((s) => s.beatName === bObj?.name)) {
          return false;
        }
      }
      if (villageFilter !== 'ALL') {
        if (!c.villageNames?.includes(villageFilter) && !c.shopStatements?.some((s) => s.villageName === villageFilter)) {
          return false;
        }
      }
      const lifecycle = c.closingStatus || (c.status === 'VERIFIED_BY_ADMIN' ? 'VERIFIED' : 'SUBMITTED');
      if (statusFilter !== 'ALL' && lifecycle !== statusFilter) return false;
      if (verifyFilter === 'VERIFIED' && lifecycle !== 'VERIFIED') return false;
      if (verifyFilter === 'PENDING' && lifecycle === 'VERIFIED') return false;
      if (modeFilter === 'CASH' && c.cashCollected <= 0) return false;
      if (modeFilter === 'UPI' && c.upiCollected <= 0) return false;
      if (modeFilter === 'BANK' && (c.bankTransferCollected || 0) <= 0) return false;
      if (modeFilter === 'CHEQUE' && c.chequeCollected <= 0) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !c.deliveryBoyName.toLowerCase().includes(q) &&
          !(c.reportNumber || c.id).toLowerCase().includes(q) &&
          !(c.assignedRoute || '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [deliveryDayClosings, dateFilter, boyFilter, areaFilter, beatFilter, villageFilter, statusFilter, modeFilter, verifyFilter, search, areas, beats]);

  const byBoySummary = useMemo(() => {
    const map = new Map<string, { name: string; count: number; total: number; cash: number; upi: number; diff: number }>();
    filtered.forEach((c) => {
      const prev = map.get(c.deliveryBoyId) || { name: c.deliveryBoyName, count: 0, total: 0, cash: 0, upi: 0, diff: 0 };
      prev.count += 1;
      prev.total += c.totalCollected;
      prev.cash += c.cashCollected;
      prev.upi += c.upiCollected;
      prev.diff += c.cashHandover?.cashDifference || 0;
      map.set(c.deliveryBoyId, prev);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const byAreaSummary = useMemo(() => {
    const map = new Map<string, { orders: number; total: number; cash: number; upi: number }>();
    filtered.forEach((c) => {
      (c.shopStatements || []).forEach((s) => {
        const key = s.areaName || 'General Zone';
        const prev = map.get(key) || { orders: 0, total: 0, cash: 0, upi: 0 };
        prev.orders += 1;
        prev.cash += s.cashCollected;
        prev.upi += s.upiCollected;
        prev.total += s.cashCollected + s.upiCollected + s.bankTransferCollected + s.chequeCollected;
        map.set(key, prev);
      });
    });
    return Array.from(map.entries());
  }, [filtered]);

  const byVillageSummary = useMemo(() => {
    const map = new Map<string, { orders: number; total: number; cash: number; pending: number }>();
    filtered.forEach((c) => {
      (c.shopStatements || []).forEach((s) => {
        const key = s.villageName || '-';
        const prev = map.get(key) || { orders: 0, total: 0, cash: 0, pending: 0 };
        prev.orders += 1;
        prev.cash += s.cashCollected;
        prev.pending += s.pendingBalance;
        prev.total += s.cashCollected + s.upiCollected + s.bankTransferCollected + s.chequeCollected;
        map.set(key, prev);
      });
    });
    return Array.from(map.entries());
  }, [filtered]);

  const handleActionConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal) return;
    const diff = countedCash - (actionModal.closing.cashCollected || 0);
    if (actionModal.action === 'VERIFY_CASH_HANDOVER' && Math.abs(diff) > 0.01 && !actionNote.trim()) {
      return notify('Declared vs Counted Cash में अंतर होने पर कारण लिखना अनिवार्य है।', 'err');
    }
    const res = await actionDeliveryDayClosing(actionModal.closing.id, {
      action: actionModal.action,
      physicallyCountedCash: countedCash,
      note: actionNote.trim(),
      reason: actionNote.trim(),
      chequeStatus: actionModal.action === 'VERIFY_CASH_HANDOVER' ? chequeStatus : undefined,
    });
    if (!res.success) return notify(res.error || 'Action failed', 'err');
    setActionModal(null);
    setActionNote('');
    notify(`Closing report updated (${actionModal.action}).`);
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="mi-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--erp-border)] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#142B3B] dark:text-white flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-[#13A89E]" />
              <span>Delivery Daily Closing Monitor (दैनिक डिलीवरी क्लोज़िंग सत्यापन केंद्र)</span>
            </h2>
            <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
              तारीख, डिलीवरी बॉय, एरिया, बीट, गाँव और पेमेंट मोड के अनुसार क्लोज़िंग जांचें, वेरीफाई/री-ओपन करें और A4 PDF निकालें।
            </p>
          </div>
          {!canVerifyClosing && (
            <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>View Only (Admin Verification Permission Off)</span>
            </span>
          )}
        </div>

        {banner && (
          <div
            className={`p-3 rounded-xl border font-semibold flex items-center gap-2 ${
              banner.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {banner.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{banner.text}</span>
          </div>
        )}

        {/* 8+ Filter Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="mi-input" title="Date" />
          <select value={boyFilter} onChange={(e) => setBoyFilter(e.target.value)} className="mi-input">
            <option value="ALL">All Boys</option>
            {deliveryBoys.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
          <select value={areaFilter} onChange={(e) => setAreaFilter(e.target.value)} className="mi-input">
            <option value="ALL">All Areas</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>{a.areaName}</option>
            ))}
          </select>
          <select value={beatFilter} onChange={(e) => setBeatFilter(e.target.value)} className="mi-input">
            <option value="ALL">All Beats</option>
            {beats.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
          <select value={villageFilter} onChange={(e) => setVillageFilter(e.target.value)} className="mi-input">
            <option value="ALL">All Villages</option>
            {villages.map((v) => (
              <option key={v.id} value={v.name}>{v.name}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="mi-input">
            <option value="ALL">All Closing Status</option>
            <option value="DRAFT">Draft</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="UNDER_VERIFICATION">Under Verification</option>
            <option value="VERIFIED">Verified</option>
            <option value="REJECTED_CORRECTION_REQUIRED">Correction Required</option>
            <option value="REOPENED">Reopened</option>
          </select>
          <select value={modeFilter} onChange={(e) => setModeFilter(e.target.value)} className="mi-input">
            <option value="ALL">All Modes</option>
            <option value="CASH">Cash</option>
            <option value="UPI">UPI</option>
            <option value="BANK">Bank Transfer</option>
            <option value="CHEQUE">Cheque</option>
          </select>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Report / Boy..."
              className="w-full mi-input pl-7"
            />
          </div>
        </div>

        {/* Summary View Switcher */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'LIST' as const, label: `All Closings (${filtered.length})` },
            { id: 'BY_BOY' as const, label: 'Delivery Boy-wise Summary' },
            { id: 'BY_AREA' as const, label: 'Area-wise Summary' },
            { id: 'BY_VILLAGE' as const, label: 'Village-wise Summary' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSummaryMode(s.id)}
              className={`px-3.5 py-1.5 rounded-xl font-semibold cursor-pointer ${
                summaryMode === s.id ? 'bg-[#142B3B] text-white' : 'bg-[var(--erp-surface-2)]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {summaryMode === 'LIST' && (
        <div className="mi-card overflow-hidden">
          <div className="erp-table-wrap">
            <table className="w-full mi-table tabular-nums">
              <thead>
                <tr>
                  <th>Report ID &amp; Date</th>
                  <th>Delivery Boy &amp; Route</th>
                  <th>Orders (A/D/F/P)</th>
                  <th>Cash</th>
                  <th>UPI / Bank / Chq</th>
                  <th>Total</th>
                  <th>Cash Diff</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center text-[var(--erp-muted)] py-6">
                      No delivery closings match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((c) => {
                    const lifecycle = c.closingStatus || (c.status === 'VERIFIED_BY_ADMIN' ? 'VERIFIED' : 'SUBMITTED');
                    return (
                      <tr key={c.id}>
                        <td>
                          <div className="font-mono font-bold text-[#142B3B] dark:text-white">{c.reportNumber || c.id}</div>
                          <span className="text-[10px] text-[var(--erp-muted)]">{c.date}</span>
                        </td>
                        <td>
                          <div className="font-semibold">{c.deliveryBoyName}</div>
                          <span className="text-[10px] text-[var(--erp-muted)]">{c.assignedRoute || '-'}</span>
                        </td>
                        <td>
                          {c.assignedOrdersCount} / <strong className="text-emerald-600">{c.deliveredOrdersCount}</strong> /{' '}
                          <span className="text-rose-600">{c.failedOrdersCount}</span> / {c.pendingOrdersCount || 0}
                        </td>
                        <td>₹{c.cashCollected.toLocaleString('en-IN')}</td>
                        <td>
                          ₹{(c.upiCollected + (c.bankTransferCollected || 0) + c.chequeCollected).toLocaleString('en-IN')}
                        </td>
                        <td className="font-bold">₹{c.totalCollected.toLocaleString('en-IN')}</td>
                        <td className={Math.abs(c.cashHandover?.cashDifference || 0) > 0.01 ? 'text-rose-600 font-bold' : 'text-emerald-600'}>
                          ₹{(c.cashHandover?.cashDifference || 0).toLocaleString('en-IN')}
                        </td>
                        <td>
                          <span className="px-2 py-0.5 rounded bg-[var(--erp-surface-2)] text-[10px] font-bold">{lifecycle}</span>
                        </td>
                        <td>
                          <div className="flex flex-wrap gap-1">
                            <button
                              type="button"
                              onClick={() => setInspectTarget(c)}
                              className="px-2 py-1 rounded bg-slate-100 text-slate-900 font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Inspect</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPrintTarget(c)}
                              className="px-2 py-1 rounded bg-[#142B3B] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadDeliveryClosingPdf(c)}
                              className="px-2 py-1 rounded bg-[#13A89E] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3 h-3" />
                            </button>
                            {canVerifyClosing && lifecycle !== 'VERIFIED' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (c.cashCollected > 0 && !canVerifyCash) {
                                      return notify('Cash Handover verification permission is disabled for your Biller account.', 'err');
                                    }
                                    setCountedCash(c.cashCollected);
                                    setActionModal({ closing: c, action: 'VERIFY_CASH_HANDOVER' });
                                    setActionNote('Verified against physical cash & bank refs');
                                  }}
                                  className="px-2 py-1 rounded bg-emerald-600 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>Verify Cash</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCountedCash(c.cashCollected);
                                    setActionModal({ closing: c, action: 'MARK_DISCREPANCY' });
                                    setActionNote('');
                                  }}
                                  className="px-2 py-1 rounded bg-rose-600 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <XCircle className="w-3 h-3" />
                                  <span>Discrepancy</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCountedCash(c.cashCollected);
                                    setActionModal({ closing: c, action: 'REQUEST_CLARIFICATION' });
                                    setActionNote('');
                                  }}
                                  className="px-2 py-1 rounded bg-amber-600 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <span>Clarify</span>
                                </button>
                              </>
                            )}
                            {canReopen && lifecycle === 'VERIFIED' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActionModal({ closing: c, action: 'REOPEN' });
                                  setActionNote('');
                                }}
                                className="px-2 py-1 rounded bg-amber-600 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>Reopen</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {summaryMode === 'BY_BOY' && (
        <div className="mi-card overflow-hidden">
          <div className="erp-table-wrap">
            <table className="w-full mi-table tabular-nums">
              <thead>
                <tr>
                  <th>Delivery Boy</th>
                  <th>Closings Count</th>
                  <th>Cash Collected</th>
                  <th>UPI Collected</th>
                  <th>Total Collected</th>
                  <th>Net Cash Diff</th>
                </tr>
              </thead>
              <tbody>
                {byBoySummary.map(([id, s]) => (
                  <tr key={id}>
                    <td className="font-bold">{s.name}</td>
                    <td>{s.count}</td>
                    <td>₹{s.cash.toLocaleString('en-IN')}</td>
                    <td>₹{s.upi.toLocaleString('en-IN')}</td>
                    <td className="font-bold text-[#13A89E]">₹{s.total.toLocaleString('en-IN')}</td>
                    <td className={Math.abs(s.diff) > 0.01 ? 'text-rose-600 font-bold' : 'text-emerald-600'}>
                      ₹{s.diff.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {summaryMode === 'BY_AREA' && (
        <div className="mi-card overflow-hidden">
          <div className="erp-table-wrap">
            <table className="w-full mi-table tabular-nums">
              <thead>
                <tr>
                  <th>Area Name</th>
                  <th>Order Statements</th>
                  <th>Cash</th>
                  <th>UPI</th>
                  <th>Total Collected</th>
                </tr>
              </thead>
              <tbody>
                {byAreaSummary.map(([name, s]) => (
                  <tr key={name}>
                    <td className="font-bold">{name}</td>
                    <td>{s.orders}</td>
                    <td>₹{s.cash.toLocaleString('en-IN')}</td>
                    <td>₹{s.upi.toLocaleString('en-IN')}</td>
                    <td className="font-bold text-[#13A89E]">₹{s.total.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {summaryMode === 'BY_VILLAGE' && (
        <div className="mi-card overflow-hidden">
          <div className="erp-table-wrap">
            <table className="w-full mi-table tabular-nums">
              <thead>
                <tr>
                  <th>Village Name</th>
                  <th>Order Statements</th>
                  <th>Cash</th>
                  <th>Total Collected</th>
                  <th>Pending Balance</th>
                </tr>
              </thead>
              <tbody>
                {byVillageSummary.map(([name, s]) => (
                  <tr key={name}>
                    <td className="font-bold">{name}</td>
                    <td>{s.orders}</td>
                    <td>₹{s.cash.toLocaleString('en-IN')}</td>
                    <td className="font-bold text-[#13A89E]">₹{s.total.toLocaleString('en-IN')}</td>
                    <td className="text-rose-600">₹{s.pending.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Inspect Full Statement & Audit Trail */}
      {inspectTarget && <PrintableDeliveryClosingReport closing={inspectTarget} onClose={() => setInspectTarget(null)} />}
      {printTarget && <PrintableDeliveryClosingReport closing={printTarget} onClose={() => setPrintTarget(null)} />}

      {/* Verify / Reject / Reopen Modal */}
      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md mi-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#142B3B] text-white">
              <h3 className="font-bold text-sm">
                {actionModal.action} Daily Closing — {actionModal.closing.deliveryBoyName}
              </h3>
              <button type="button" onClick={() => setActionModal(null)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleActionConfirm(e)} className="p-5 space-y-3">
              {actionModal.action !== 'REOPEN' && (
                <div className="space-y-2 p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                  <div className="flex justify-between font-mono text-[11px]">
                    <span>Declared Cash: <strong>₹{actionModal.closing.cashCollected.toLocaleString('en-IN')}</strong></span>
                    <span className={Math.abs(countedCash - actionModal.closing.cashCollected) > 0.01 ? 'text-rose-600 font-bold' : 'text-emerald-600 font-bold'}>
                      Diff: ₹{(countedCash - actionModal.closing.cashCollected).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Physically Counted Cash (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={countedCash}
                      onChange={(e) => setCountedCash(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full mi-input font-mono font-bold"
                    />
                  </div>
                </div>
              )}
              {actionModal.action === 'VERIFY_CASH_HANDOVER' && actionModal.closing.chequeCollected > 0 && (
                <div>
                  <label className="block font-semibold mb-1">Cheque Verification Status</label>
                  <select
                    value={chequeStatus}
                    onChange={(e) => setChequeStatus(e.target.value as any)}
                    className="w-full mi-input"
                  >
                    <option value="RECEIVED">Received</option>
                    <option value="DEPOSITED">Deposited</option>
                    <option value="CLEARED">Cleared</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block font-semibold mb-1">
                  {actionModal.action === 'VERIFY_CASH_HANDOVER' ? 'Verification Note' : 'Mandatory Reason *'}
                </label>
                <textarea
                  rows={2}
                  required={actionModal.action !== 'VERIFY_CASH_HANDOVER'}
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder="Enter audit remark or reason..."
                  className="w-full mi-input"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setActionModal(null)} className="mi-btn-outline px-4 py-2">Cancel</button>
                <button type="submit" className="mi-btn-primary px-4 py-2">Confirm</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
