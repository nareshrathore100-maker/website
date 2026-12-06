import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Lock,
  QrCode,
  RotateCcw,
  ShieldCheck,
  WalletCards,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DeliveryDayClosing, EmployeeCollectionClosing } from '../../types';
import { SparkKpiCard } from '../common/ErpCharts';

interface BillerDailyClosingPanelProps {
  isAdminView?: boolean;
}

export const BillerDailyClosingPanel: React.FC<BillerDailyClosingPanelProps> = ({ isAdminView = false }) => {
  const {
    currentUser,
    employeeCollectionClosings,
    verifyEmployeeCollectionClosing,
    reopenEmployeeCollectionClosing,
    billerCashHandoverRegister,
    deliveryDayClosings,
    actionDeliveryDayClosing,
    externalUpiSubmissions,
    verifyExternalUpi,
  } = useApp();
  const billerPerms = currentUser?.billerPermissions as Record<string, unknown> | undefined;

  const [roleFilter, setRoleFilter] = useState<'ALL' | 'SALESMAN' | 'DELIVERY_BOY'>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [activeClosing, setActiveClosing] = useState<EmployeeCollectionClosing | null>(null);
  const [actualCash, setActualCash] = useState<number>(0);
  const [modeChecks, setModeChecks] = useState({
    cashVerified: true,
    upiVerified: true,
    bankVerified: true,
    chequeVerified: true,
    note: '',
  });
  const [verifyNote, setVerifyNote] = useState('');
  const [reopenTarget, setReopenTarget] = useState<EmployeeCollectionClosing | null>(null);
  const [reopenReason, setReopenReason] = useState('');
  const [cashVerifyClosing, setCashVerifyClosing] = useState<DeliveryDayClosing | null>(null);
  const [countedCashInput, setCountedCashInput] = useState<number>(0);
  const [cashVerifyReason, setCashVerifyReason] = useState('');
  const [upiActionId, setUpiActionId] = useState<string | null>(null);
  const [upiRejectReasonMap, setUpiRejectReasonMap] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canVerify =
    isAdminView ||
    currentUser?.role === 'ADMIN' ||
    currentUser?.role === 'SUPER_ADMIN' ||
    billerPerms?.verifyDailyCollectionClosing !== false;
  const canVerifyExternalUpi =
    isAdminView ||
    currentUser?.role === 'ADMIN' ||
    currentUser?.role === 'SUPER_ADMIN' ||
    billerPerms?.verifyExternalUpi !== false;
  const canReopen =
    isAdminView ||
    currentUser?.role === 'ADMIN' ||
    currentUser?.role === 'SUPER_ADMIN' ||
    Boolean(billerPerms?.reopenClosedDayClosing);

  const filtered = useMemo(() => {
    return employeeCollectionClosings.filter(c => {
      if (roleFilter !== 'ALL' && c.employeeRole !== roleFilter) return false;
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      return true;
    });
  }, [employeeCollectionClosings, roleFilter, statusFilter]);

  const totalCollectedSum = employeeCollectionClosings.reduce((s, c) => s + (c.totalCollected || 0), 0);
  const pendingVerifyCount = employeeCollectionClosings.filter(c => c.status === 'PENDING_BILLER_VERIFICATION').length;
  const verifiedClosedCount = employeeCollectionClosings.filter(c => c.status === 'VERIFIED' || c.status === 'CLOSED').length;

  const openVerify = (c: EmployeeCollectionClosing) => {
    setActiveClosing(c);
    setActualCash(c.actualCashReceived ?? c.cashSubmitted);
    setModeChecks({
      cashVerified: c.modeVerifications?.cashVerified ?? true,
      upiVerified: c.modeVerifications?.upiVerified ?? true,
      bankVerified: c.modeVerifications?.bankVerified ?? true,
      chequeVerified: c.modeVerifications?.chequeVerified ?? true,
      note: c.modeVerifications?.note || '',
    });
    setVerifyNote(c.discrepancyRemarks || '');
    setErr(null);
  };

  const handleAction = async (
    action: 'VERIFY' | 'CLARIFICATION' | 'REJECT' | 'CLOSE'
  ) => {
    if (!activeClosing) return;
    if ((action === 'CLARIFICATION' || action === 'REJECT') && !verifyNote.trim()) {
      setErr('विसंगति, स्पष्टीकरण या अस्वीकृति के लिए नोट दर्ज करना अनिवार्य है');
      return;
    }
    setBusy(true);
    setErr(null);
    const res = await verifyEmployeeCollectionClosing(activeClosing.id, {
      action,
      actualCashReceived: actualCash,
      cashVerified: modeChecks.cashVerified,
      upiVerified: modeChecks.upiVerified,
      bankVerified: modeChecks.bankVerified,
      chequeVerified: modeChecks.chequeVerified,
      discrepancyRemarks: verifyNote.trim() || undefined,
    });
    setBusy(false);
    if (!res.success) {
      setErr(res.error || 'कार्रवाई विफल रही');
      return;
    }
    setMsg(`${activeClosing.employeeName} की दैनिक क्लोज़िंग अपडेट हो गई (${action})!`);
    setActiveClosing(null);
  };

  return (
    <div className="space-y-4 text-xs mi-animate-in">
      <div className="mi-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[var(--erp-text)]">
            Salesman &amp; Delivery Boy Daily Payment Closing Reconciliation
          </h2>
          <p className="text-[11px] text-[var(--erp-muted)]">
            Order Value, Invoice Amount, Collected, Cash Submitted, Actual Received, Short/Excess और Verified/Unverified का स्पष्ट विभाजन
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value as any)}
            className="mi-input font-bold"
          >
            <option value="ALL">All Staff</option>
            <option value="SALESMAN">Salesmen</option>
            <option value="DELIVERY_BOY">Delivery Boys</option>
          </select>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="mi-input font-semibold"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING_BILLER_VERIFICATION">Submitted (Pending Verify)</option>
            <option value="VERIFIED">Verified</option>
            <option value="DISCREPANCY_FOUND">Discrepancy</option>
            <option value="RECONCILIATION_PENDING">Clarification Needed</option>
            <option value="CLOSED">Closed / Locked</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <SparkKpiCard
          title="Total Closing Collected"
          value={`₹${totalCollectedSum.toLocaleString('en-IN')}`}
          subtitle={`${employeeCollectionClosings.length} daily closings`}
          icon={<WalletCards className="w-4 h-4" />}
          tone="navy"
        />
        <SparkKpiCard
          title="Pending Verify"
          value={pendingVerifyCount}
          subtitle="Awaiting counter check"
          icon={<AlertTriangle className="w-4 h-4" />}
          tone="gold"
          onClick={() => setStatusFilter('PENDING_BILLER_VERIFICATION')}
        />
        <SparkKpiCard
          title="Verified / Closed"
          value={verifiedClosedCount}
          subtitle="Reconciled sheets"
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="teal"
          onClick={() => setStatusFilter('VERIFIED')}
        />
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#21966F]" />
          <span>{msg}</span>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="p-10 text-center mi-card border-dashed text-[var(--erp-muted)]">
          कोई दैनिक पेमेंट क्लोज़िंग रिकॉर्ड नहीं मिला।
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map(c => {
            const diff = (c.actualCashReceived ?? c.cashSubmitted) - c.cashTotal;
            return (
              <div key={c.id} className="mi-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2 border-b border-[var(--erp-border)] pb-2.5">
                  <div>
                    <div className="font-bold text-sm text-[var(--erp-text)]">
                      {c.employeeName} <span className="font-mono text-[11px] text-[var(--erp-muted)]">({c.employeeRole})</span>
                    </div>
                    <div className="text-[11px] text-[var(--erp-muted)] font-mono">
                      Date: {c.closingDate} · Submitted: {c.submittedAt ? new Date(c.submittedAt).toLocaleString('en-IN') : '—'}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded font-bold text-[11px] border ${
                      c.status === 'CLOSED'
                        ? 'bg-[#142B3B] text-white border-[#142B3B]'
                        : c.status === 'VERIFIED'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                        : c.status === 'DISCREPANCY_FOUND'
                        ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                        : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800'
                    }`}
                  >
                    {c.status === 'CLOSED' && <Lock className="w-3 h-3 inline mr-1" />}
                    {c.status}
                  </span>
                </div>

                {/* Strict Ledger Separation Grid */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 font-mono tabular-nums text-[11px]">
                  <div className="p-2 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                    <span className="text-[10px] text-[var(--erp-muted)] font-sans block">Order Value</span>
                    <strong>₹{(c.orderValueTotal || 0).toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                    <span className="text-[10px] text-[var(--erp-muted)] font-sans block">Invoice Amt</span>
                    <strong>₹{(c.invoiceAmountTotal || 0).toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-teal-950 dark:text-teal-200">
                    <span className="text-[10px] font-sans block">Collected</span>
                    <strong>₹{c.totalCollected.toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-200">
                    <span className="text-[10px] font-sans block">Cash Submitted</span>
                    <strong>₹{c.cashSubmitted.toLocaleString('en-IN')}</strong>
                  </div>
                  <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-200">
                    <span className="text-[10px] font-sans block">Pending Cash</span>
                    <strong>₹{c.pendingCashAmount.toLocaleString('en-IN')}</strong>
                  </div>
                  <div
                    className={`p-2 rounded-lg border ${
                      diff === 0
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : diff < 0
                        ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                        : 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200'
                    }`}
                  >
                    <span className="text-[10px] font-sans block">Short / Excess</span>
                    <strong>{diff >= 0 ? `+₹${diff.toLocaleString('en-IN')}` : `-₹${Math.abs(diff).toLocaleString('en-IN')}`}</strong>
                  </div>
                </div>

                {/* Per-mode totals */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
                  <div className="p-1.5 rounded bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                    Cash: ₹{c.cashTotal.toLocaleString('en-IN')} {c.modeVerifications?.cashVerified ? '✓' : '⏳'}
                  </div>
                  <div className="p-1.5 rounded bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                    UPI: ₹{c.upiTotal.toLocaleString('en-IN')} {c.modeVerifications?.upiVerified ? '✓' : '⏳'}
                  </div>
                  <div className="p-1.5 rounded bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                    Bank: ₹{c.bankTransferTotal.toLocaleString('en-IN')} {c.modeVerifications?.bankVerified ? '✓' : '⏳'}
                  </div>
                  <div className="p-1.5 rounded bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                    Cheque: ₹{c.chequeTotal.toLocaleString('en-IN')} {c.modeVerifications?.chequeVerified ? '✓' : '⏳'}
                  </div>
                </div>

                {c.discrepancyRemarks && (
                  <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-950 dark:text-amber-200">
                    Note: {c.discrepancyRemarks}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--erp-border)]">
                  <span className="text-[11px] text-[var(--erp-muted)]">
                    {c.verifiedByName ? `Verified by ${c.verifiedByName}` : 'Awaiting Biller Verification'}
                  </span>
                  <div className="flex gap-2">
                    {c.status !== 'CLOSED' && canVerify && (
                      <button
                        type="button"
                        onClick={() => openVerify(c)}
                        className="mi-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Verify / Reconcile</span>
                      </button>
                    )}
                    {c.status === 'CLOSED' && canReopen && (
                      <button
                        type="button"
                        onClick={() => {
                          setReopenTarget(c);
                          setReopenReason('');
                          setErr(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#E5B86B] hover:bg-[#d8a755] text-[#142B3B] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Admin Reopen</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Verify / Close Modal */}
      {activeClosing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-white">Verify Collection Closing — {activeClosing.employeeName}</h3>
                <p className="text-[11px] text-slate-300">Date: {activeClosing.closingDate}</p>
              </div>
              <button type="button" onClick={() => setActiveClosing(null)} className="text-slate-300 hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
            <div className="p-5 space-y-3">
              {err && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{err}</span>
                </div>
              )}

              <div>
                <label className="block font-bold mb-1">Actual Cash Received in Counter (₹) *</label>
                <input
                  type="number"
                  value={actualCash}
                  onChange={e => setActualCash(Math.max(0, Number(e.target.value) || 0))}
                  className="mi-input w-full font-mono font-bold"
                />
                <span className="text-[11px] text-[var(--erp-muted)]">
                  Declared Cash: ₹{activeClosing.cashTotal.toLocaleString('en-IN')} · Difference:{' '}
                  <strong className={actualCash - activeClosing.cashTotal < 0 ? 'text-[#D95757]' : 'text-[#21966F]'}>
                    ₹{(actualCash - activeClosing.cashTotal).toLocaleString('en-IN')}
                  </strong>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                {(
                  [
                    ['cashVerified', `Cash (₹${activeClosing.cashTotal})`],
                    ['upiVerified', `UPI (₹${activeClosing.upiTotal})`],
                    ['bankVerified', `Bank Transfer (₹${activeClosing.bankTransferTotal})`],
                    ['chequeVerified', `Cheque (₹${activeClosing.chequeTotal})`],
                  ] as const
                ).map(([k, lbl]) => (
                  <label key={k} className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(modeChecks[k])}
                      onChange={e => setModeChecks(p => ({ ...p, [k]: e.target.checked }))}
                    />
                    <span>{lbl}</span>
                  </label>
                ))}
              </div>

              <div>
                <label className="block font-bold mb-1">Verification / Discrepancy Notes</label>
                <textarea
                  rows={2}
                  value={verifyNote}
                  onChange={e => setVerifyNote(e.target.value)}
                  placeholder="UTR reference / cash short/excess details / clarification..."
                  className="mi-input w-full"
                />
              </div>

              <div className="flex flex-wrap gap-2 justify-end pt-2 border-t border-[var(--erp-border)]">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction('CLARIFICATION')}
                  className="px-3 py-1.5 rounded-lg bg-[#E5B86B] text-[#142B3B] font-bold cursor-pointer"
                >
                  Request Clarification
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction('REJECT')}
                  className="mi-btn-danger px-3 py-1.5 text-xs inline-flex items-center gap-1"
                >
                  <XCircle className="w-3.5 h-3.5" /> Flag / Reject
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction('VERIFY')}
                  className="px-3 py-1.5 rounded-lg bg-[#21966F] hover:bg-[#1a7b5a] text-white font-bold cursor-pointer"
                >
                  Verify Only
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleAction('CLOSE')}
                  className="mi-btn-primary px-3.5 py-1.5 text-xs inline-flex items-center gap-1"
                >
                  <Lock className="w-3.5 h-3.5" /> Verify &amp; Close Lock
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reopen Modal */}
      {reopenTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white">
              <h3 className="font-bold text-sm text-white">Reopen Closed Collection Day — {reopenTarget.employeeName}</h3>
            </div>
            <div className="p-5 space-y-3">
              {err && <div className="p-2 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 font-bold">{err}</div>}
              <input
                type="text"
                value={reopenReason}
                onChange={e => setReopenReason(e.target.value)}
                placeholder="Mandatory reopen reason for audit log..."
                className="mi-input w-full"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setReopenTarget(null)} className="mi-btn-outline px-3 py-1.5 text-xs">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!reopenReason.trim() || busy}
                  onClick={async () => {
                    setBusy(true);
                    const res = await reopenEmployeeCollectionClosing(reopenTarget.id, reopenReason.trim());
                    setBusy(false);
                    if (!res.success) {
                      setErr(res.error || 'Reopen failed');
                      return;
                    }
                    setMsg(`Reopened closing for ${reopenTarget.employeeName}`);
                    setReopenTarget(null);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-[#E5B86B] text-[#142B3B] font-bold cursor-pointer disabled:opacity-50"
                >
                  Confirm Reopen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* A. DELIVERY BOY PHYSICAL CASH HANDOVER & COUNTER REGISTER (NO DOUBLE COUNTING) */}
      <div className="mi-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-2.5">
          <div>
            <h3 className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#13A89E]" />
              <span>Delivery Boy Cash Verification Register (Counter Handover Only — Zero Double Counting)</span>
            </h3>
            <p className="text-[11px] text-[var(--erp-muted)]">
              ग्राहक का कैश डिलीवरी समय Pending रहता है; केवल Biller द्वारा काउंटर पर भौतिक गिनती सत्यापन के बाद ही Shopkeeper बैलेंस व रसीद Settled होती है।
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-[#142B3B] text-white font-mono font-bold text-[11px]">
            {billerCashHandoverRegister.length} Register Entries
          </span>
        </div>

        {/* Pending Delivery Day Closings needing Counter Cash Verification */}
        {deliveryDayClosings.filter((d) => (d.closingStatus || d.status) !== 'VERIFIED' && d.status !== 'VERIFIED_BY_ADMIN').length > 0 && (
          <div className="space-y-2">
            <p className="font-bold text-[var(--erp-text)]">Awaiting Physical Cash Counter Verification:</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {deliveryDayClosings
                .filter((d) => (d.closingStatus || d.status) !== 'VERIFIED' && d.status !== 'VERIFIED_BY_ADMIN')
                .map((dc) => (
                  <div
                    key={dc.id}
                    className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-[var(--erp-text)]">
                        {dc.deliveryBoyName} · <span className="font-mono text-[#13A89E]">{dc.handoverRefNumber || dc.reportNumber || dc.id}</span>
                      </div>
                      <div className="text-[11px] font-mono text-[var(--erp-muted)]">
                        Date: {dc.date} · Declared Cash: ₹{dc.cashCollected.toLocaleString('en-IN')} · UPI: ₹{dc.upiCollected.toLocaleString('en-IN')} · {dc.closingStatus || dc.status}
                      </div>
                    </div>
                    {canVerify && (
                      <button
                        type="button"
                        onClick={() => {
                          setCashVerifyClosing(dc);
                          setCountedCashInput(dc.cashCollected);
                          setCashVerifyReason('');
                          setErr(null);
                        }}
                        className="mi-btn-primary px-3 py-1.5"
                      >
                        Count &amp; Verify Cash
                      </button>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Register Ledger Table */}
        <div className="erp-table-wrap border border-[var(--erp-border)] rounded-xl overflow-hidden">
          <table className="w-full mi-table tabular-nums text-left">
            <thead>
              <tr>
                <th>Handover Ref</th>
                <th>Date</th>
                <th>Delivery Boy</th>
                <th>Declared Cash</th>
                <th>Counted Cash</th>
                <th>Diff</th>
                <th>Verified By</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {billerCashHandoverRegister.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-5 text-[var(--erp-muted)]">
                    अभी कोई Counter Cash Handover सत्यापन रजिस्टर एंट्री नहीं है।
                  </td>
                </tr>
              ) : (
                billerCashHandoverRegister.map((reg) => (
                  <tr key={reg.id}>
                    <td className="font-mono font-bold text-[#13A89E]">{reg.handoverRefNumber}</td>
                    <td className="font-mono">{reg.date}</td>
                    <td className="font-bold">{reg.deliveryBoyName}</td>
                    <td className="font-mono">₹{Number(reg.declaredCash || 0).toLocaleString('en-IN')}</td>
                    <td className="font-mono font-bold">₹{Number(reg.physicallyCountedCash || 0).toLocaleString('en-IN')}</td>
                    <td
                      className={`font-mono font-bold ${
                        Math.abs(reg.differenceAmount || 0) > 0.01 ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      ₹{Number(reg.differenceAmount || 0).toLocaleString('en-IN')}
                    </td>
                    <td>{reg.billerName || '—'}</td>
                    <td>
                      <span className="px-2 py-0.5 rounded bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-bold text-[10px]">
                        {reg.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* B. EXTERNAL / INVOICE QR UPI VERIFICATION QUEUE */}
      <div className="mi-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-2.5">
          <div>
            <h3 className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-[#13A89E]" />
              <span>External / Invoice QR UPI Verification Queue ({externalUpiSubmissions.filter((u) => u.verificationStatus === 'PENDING_VERIFICATION').length} Pending)</span>
            </h3>
            <p className="text-[11px] text-[var(--erp-muted)]">
              डिलीवरी बॉय द्वारा सबमिट किए गए Invoice QR / Company UPI पेमेंट — Approve होने तक Shopkeeper बैलेंस कम नहीं होता।
            </p>
          </div>
        </div>

        {externalUpiSubmissions.length === 0 ? (
          <p className="text-center py-5 text-[var(--erp-muted)]">कोई External / Invoice QR UPI सबमिशन नहीं मिला।</p>
        ) : (
          <div className="erp-table-wrap border border-[var(--erp-border)] rounded-xl overflow-hidden">
            <table className="w-full mi-table tabular-nums text-left">
              <thead>
                <tr>
                  <th>UTR &amp; Source</th>
                  <th>Shopkeeper &amp; Delivery Boy</th>
                  <th>Amount</th>
                  <th>Paid Time</th>
                  <th>Proof</th>
                  <th>Status</th>
                  <th>Verification Action</th>
                </tr>
              </thead>
              <tbody>
                {externalUpiSubmissions.map((sub) => (
                  <tr key={sub.id}>
                    <td>
                      <div className="font-mono font-bold text-[var(--erp-text)]">{sub.utrNumber}</div>
                      <span className="text-[10px] text-[var(--erp-muted)]">{sub.upiReference || sub.receiptRef}</span>
                    </td>
                    <td>
                      <div className="font-bold">{sub.retailerName || sub.retailerId}</div>
                      <span className="text-[10px] text-[var(--erp-muted)]">By: {sub.deliveryBoyName}</span>
                    </td>
                    <td className="font-mono font-bold text-[#13A89E]">₹{Number(sub.amount || 0).toLocaleString('en-IN')}</td>
                    <td className="font-mono text-[11px]">{sub.paymentTimestamp || sub.createdAt.slice(0, 16)}</td>
                    <td>
                      {sub.screenshotUrl ? (
                        <a
                          href={sub.screenshotUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#13A89E] font-bold underline"
                        >
                          <Eye className="w-3.5 h-3.5" /> View Proof
                        </a>
                      ) : (
                        <span className="text-[var(--erp-muted)]">—</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          sub.verificationStatus === 'VERIFIED'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : sub.verificationStatus === 'REJECTED'
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {sub.verificationStatus}
                      </span>
                    </td>
                    <td>
                      {sub.verificationStatus === 'PENDING_VERIFICATION' && canVerifyExternalUpi ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={upiActionId === sub.id}
                            onClick={async () => {
                              setUpiActionId(sub.id);
                              const r = await verifyExternalUpi(sub.id, 'APPROVE', 'Verified against bank statement');
                              setUpiActionId(null);
                              if (!r.success) setErr(r.error || 'Verify failed');
                              else setMsg(`UTR ${sub.utrNumber} verified & settled!`);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#21966F] text-white font-bold cursor-pointer disabled:opacity-50"
                          >
                            Approve &amp; Settle
                          </button>
                          <input
                            type="text"
                            placeholder="Reject reason *"
                            value={upiRejectReasonMap[sub.id] || ''}
                            onChange={(e) =>
                              setUpiRejectReasonMap((p) => ({ ...p, [sub.id]: e.target.value }))
                            }
                            className="mi-input py-1 w-32"
                          />
                          <button
                            type="button"
                            disabled={upiActionId === sub.id}
                            onClick={async () => {
                              const reason = (upiRejectReasonMap[sub.id] || '').trim();
                              if (!reason) {
                                setErr('Reject करने के लिए कारण अनिवार्य है।');
                                return;
                              }
                              setUpiActionId(sub.id);
                              const r = await verifyExternalUpi(sub.id, 'REJECT', reason);
                              setUpiActionId(null);
                              if (!r.success) setErr(r.error || 'Reject failed');
                              else setMsg(`UTR ${sub.utrNumber} rejected.`);
                            }}
                            className="mi-btn-danger px-2.5 py-1"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[var(--erp-muted)]">
                          {sub.verifiedByName ? `By ${sub.verifiedByName}` : sub.verificationNote || '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Physical Counter Cash Handover Verification Modal */}
      {cashVerifyClosing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">
                Verify Cash Handover — {cashVerifyClosing.deliveryBoyName}
              </h3>
              <button type="button" onClick={() => setCashVerifyClosing(null)} className="text-slate-300 hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
            <div className="p-5 space-y-3">
              {err && <div className="p-2 rounded bg-rose-500/15 text-rose-700 font-bold">{err}</div>}
              <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-mono">
                <div>
                  <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Declared Cash</span>
                  <strong>₹{cashVerifyClosing.cashCollected.toLocaleString('en-IN')}</strong>
                </div>
                <div>
                  <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Difference</span>
                  <strong
                    className={
                      Math.abs(countedCashInput - cashVerifyClosing.cashCollected) > 0.01
                        ? 'text-rose-600'
                        : 'text-emerald-600'
                    }
                  >
                    ₹{(countedCashInput - cashVerifyClosing.cashCollected).toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Physically Counted Cash at Counter (₹) *</label>
                <input
                  type="number"
                  min={0}
                  value={countedCashInput}
                  onChange={(e) => setCountedCashInput(Math.max(0, Number(e.target.value) || 0))}
                  className="mi-input w-full font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">
                  Remark / Discrepancy Reason {Math.abs(countedCashInput - cashVerifyClosing.cashCollected) > 0.01 ? '*' : '(Optional)'}
                </label>
                <textarea
                  rows={2}
                  value={cashVerifyReason}
                  onChange={(e) => setCashVerifyReason(e.target.value)}
                  placeholder="Enter note or reason if difference exists..."
                  className="mi-input w-full"
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    if (!cashVerifyReason.trim()) {
                      setErr('Clarification मांगने के लिए कारण लिखें।');
                      return;
                    }
                    setBusy(true);
                    const r = await actionDeliveryDayClosing(cashVerifyClosing.id, {
                      action: 'REQUEST_CLARIFICATION',
                      physicallyCountedCash: countedCashInput,
                      reason: cashVerifyReason.trim(),
                      note: cashVerifyReason.trim(),
                    });
                    setBusy(false);
                    if (!r.success) setErr(r.error || 'Action failed');
                    else {
                      setMsg(`Clarification requested from ${cashVerifyClosing.deliveryBoyName}.`);
                      setCashVerifyClosing(null);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#E5B86B] text-[#142B3B] font-bold cursor-pointer"
                >
                  Request Clarification
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    if (!cashVerifyReason.trim()) {
                      setErr('Discrepancy चिह्नित करने के लिए कारण अनिवार्य है।');
                      return;
                    }
                    setBusy(true);
                    const r = await actionDeliveryDayClosing(cashVerifyClosing.id, {
                      action: 'MARK_DISCREPANCY',
                      physicallyCountedCash: countedCashInput,
                      reason: cashVerifyReason.trim(),
                      note: cashVerifyReason.trim(),
                    });
                    setBusy(false);
                    if (!r.success) setErr(r.error || 'Action failed');
                    else {
                      setMsg(`Discrepancy flagged for ${cashVerifyClosing.deliveryBoyName}.`);
                      setCashVerifyClosing(null);
                    }
                  }}
                  className="mi-btn-danger px-3 py-1.5"
                >
                  Mark Discrepancy
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      Math.abs(countedCashInput - cashVerifyClosing.cashCollected) > 0.01 &&
                      !cashVerifyReason.trim()
                    ) {
                      setErr('गिने गए कैश में अंतर होने पर कारण लिखना अनिवार्य है।');
                      return;
                    }
                    setBusy(true);
                    const r = await actionDeliveryDayClosing(cashVerifyClosing.id, {
                      action: 'VERIFY_CASH_HANDOVER',
                      physicallyCountedCash: countedCashInput,
                      reason: cashVerifyReason.trim() || 'Physical cash verified at counter',
                      note: cashVerifyReason.trim() || 'Physical cash verified at counter',
                    });
                    setBusy(false);
                    if (!r.success) setErr(r.error || 'Verification failed');
                    else {
                      setMsg(`Cash Handover verified (${cashVerifyClosing.handoverRefNumber || cashVerifyClosing.cashHandoverRefNumber || 'MI/HO'}) & settled!`);
                      setCashVerifyClosing(null);
                    }
                  }}
                  className="mi-btn-primary px-3.5 py-1.5"
                >
                  Verify Cash Handover
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

