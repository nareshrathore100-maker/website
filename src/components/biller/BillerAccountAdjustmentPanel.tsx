import React, { useMemo, useState } from 'react';
import {
  IndianRupee,
  CheckCircle2,
  XCircle,
  Search,
  ShieldAlert,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AccountAdjustmentType } from '../../types';

interface BillerAccountAdjustmentPanelProps {
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

const ADJ_LABELS: Record<AccountAdjustmentType, string> = {
  DISCOUNT: 'Discount (-₹)',
  CREDIT_NOTE: 'Credit Note (-₹)',
  AMOUNT_LESS: 'Amount Less (-₹)',
  AMOUNT_ADD: 'Amount Add (+₹)',
  APPROVED_CORRECTION: 'Approved Correction (+/-₹)',
  OTHER: 'Other Account Adjustment (+/-₹)',
};

export const BillerAccountAdjustmentPanel: React.FC<BillerAccountAdjustmentPanelProps> = ({
  onNotify,
}) => {
  const {
    retailers,
    billRegister,
    accountAdjustments,
    companySettings,
    currentUser,
    createAccountAdjustment,
    reviewAccountAdjustment,
  } = useApp();

  const [retailerId, setRetailerId] = useState(retailers[0]?.id || '');
  const [adjustmentType, setAdjustmentType] = useState<AccountAdjustmentType>('DISCOUNT');
  const [direction, setDirection] = useState<'LESS' | 'ADD'>('LESS');
  const [amount, setAmount] = useState<number>(0);
  const [referenceInvoice, setReferenceInvoice] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [historySearch, setHistorySearch] = useState('');
  const [historyStatusFilter, setHistoryStatusFilter] = useState('ALL');
  const [rejectReasonMap, setRejectReasonMap] = useState<Record<string, string>>({});
  const [reviewBusyId, setReviewBusyId] = useState<string | null>(null);

  const isAdmin = currentUser.role === 'ADMIN' || currentUser.role === 'SUPER_ADMIN';
  const canCreate =
    isAdmin || currentUser.billerPermissions?.createAccountAdjustment !== false;

  const selectedShop = retailers.find((r) => r.id === retailerId) || retailers[0];
  const prevOutstanding = Number(selectedShop?.currentDue ?? 0);
  const effectiveDirection: 'ADD' | 'LESS' =
    adjustmentType === 'AMOUNT_ADD'
      ? 'ADD'
      : adjustmentType === 'APPROVED_CORRECTION' || adjustmentType === 'OTHER'
      ? direction
      : 'LESS';

  const safeAmt = Math.max(0, Number(amount) || 0);
  const projectedOutstanding =
    effectiveDirection === 'ADD'
      ? Number((prevOutstanding + safeAmt).toFixed(2))
      : Math.max(0, Number((prevOutstanding - safeAmt).toFixed(2)));

  const approvalLimit = Number(companySettings.accountAdjustmentApprovalLimit ?? 2000);
  const needsAdminApproval = !isAdmin && safeAmt > approvalLimit;

  const shopInvoices = useMemo(
    () =>
      billRegister
        .filter((b) => b.retailerId === retailerId)
        .map((b) => b.invoiceNumber),
    [billRegister, retailerId]
  );

  const pendingApprovals = useMemo(
    () => accountAdjustments.filter((a) => a.approvalStatus === 'PENDING_ADMIN_APPROVAL'),
    [accountAdjustments]
  );

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return accountAdjustments.filter((a) => {
      if (historyStatusFilter !== 'ALL' && a.approvalStatus !== historyStatusFilter)
        return false;
      if (
        q &&
        !`${a.adjustmentNumber} ${a.shopName} ${a.reason} ${a.referenceInvoice || ''}`
          .toLowerCase()
          .includes(q)
      )
        return false;
      return true;
    });
  }, [accountAdjustments, historySearch, historyStatusFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!retailerId || safeAmt <= 0 || !reason.trim()) {
      onNotify('दुकानदार, राशि (> 0) और कारण अनिवार्य हैं।', 'err');
      return;
    }
    setSubmitting(true);
    const idempotencyKey = `adj-${retailerId}-${adjustmentType}-${safeAmt}-${Date.now()}`;
    const res = await createAccountAdjustment({
      retailerId,
      adjustmentType,
      amount: safeAmt,
      reason: reason.trim(),
      referenceInvoice: referenceInvoice.trim() || undefined,
      direction: effectiveDirection,
      idempotencyKey,
    });
    setSubmitting(false);
    if (!res.success) {
      onNotify(res.error || 'Account adjustment failed', 'err');
      return;
    }
    const statusLabel =
      res.adjustment?.approvalStatus === 'PENDING_ADMIN_APPROVAL'
        ? `Admin Approval Queue में भेजा गया (> ₹${approvalLimit} सीमा)`
        : `खाता समायोजित: नया बकाया ₹${(
            res.adjustment?.newOutstanding ?? projectedOutstanding
          ).toLocaleString('en-IN')}`;
    onNotify(`${res.adjustment?.adjustmentNumber || ''} — ${statusLabel}`);
    setAmount(0);
    setReason('');
    setReferenceInvoice('');
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Adjustment Form */}
      <div className="mi-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--erp-text)]">
              दुकानदार खाता समायोजन (Shopkeeper Account Adjustment / Discount / Credit-Debit)
            </h2>
            <p className="text-[11px] text-[var(--erp-muted)]">
              ₹{approvalLimit.toLocaleString('en-IN')} से कम तुरंत लेज़र में लागू · इससे अधिक पर Admin Approval अनिवार्य
            </p>
          </div>
          {!canCreate && (
            <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-700 font-bold">
              Permission Disabled by Admin
            </span>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold mb-1">Shopkeeper *</label>
              <select
                required
                value={retailerId}
                onChange={(e) => setRetailerId(e.target.value)}
                className="mi-input w-full font-semibold"
              >
                {retailers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.shopName} ({r.village}) — Due ₹{(r.currentDue || 0).toLocaleString('en-IN')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Adjustment Type *</label>
              <select
                value={adjustmentType}
                onChange={(e) => setAdjustmentType(e.target.value as AccountAdjustmentType)}
                className="mi-input w-full font-semibold"
              >
                {Object.entries(ADJ_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>
            {(adjustmentType === 'APPROVED_CORRECTION' || adjustmentType === 'OTHER') && (
              <div>
                <label className="block font-bold mb-1">Direction *</label>
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as 'LESS' | 'ADD')}
                  className="mi-input w-full font-bold"
                >
                  <option value="LESS">LESS (Decrease Outstanding -₹)</option>
                  <option value="ADD">ADD (Increase Outstanding +₹)</option>
                </select>
              </div>
            )}
            <div>
              <label className="block font-bold mb-1">Amount (₹) *</label>
              <input
                type="number"
                min={1}
                step="0.01"
                required
                value={amount || ''}
                onChange={(e) => setAmount(Number(e.target.value) || 0)}
                placeholder="0.00"
                className="mi-input w-full font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Reference Invoice (Optional)</label>
              <input
                list="adj-shop-invoices"
                value={referenceInvoice}
                onChange={(e) => setReferenceInvoice(e.target.value)}
                placeholder="e.g. BUSY-INV-9001"
                className="mi-input w-full font-mono"
              />
              <datalist id="adj-shop-invoices">
                {shopInvoices.map((inv) => (
                  <option key={inv} value={inv} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="block font-bold mb-1">Mandatory Adjustment Reason *</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Damaged carton credit note / Agreed trade discount / Rounding adjustment..."
              className="mi-input w-full"
            />
          </div>

          {/* Live Ledger Impact Preview */}
          <div className="p-3.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
              <div>
                <span className="text-[10px] font-sans text-[var(--erp-muted)] block">
                  Previous Outstanding
                </span>
                <strong className="text-sm">₹{prevOutstanding.toLocaleString('en-IN')}</strong>
              </div>
              <ArrowRight className="w-4 h-4 text-[var(--erp-muted)]" />
              <div>
                <span className="text-[10px] font-sans text-[var(--erp-muted)] block">
                  Adjustment ({effectiveDirection})
                </span>
                <strong
                  className={`text-sm ${
                    effectiveDirection === 'ADD' ? 'text-rose-600' : 'text-[#21966F]'
                  }`}
                >
                  {effectiveDirection === 'ADD' ? '+' : '-'}₹{safeAmt.toLocaleString('en-IN')}
                </strong>
              </div>
              <ArrowRight className="w-4 h-4 text-[var(--erp-muted)]" />
              <div>
                <span className="text-[10px] font-sans text-[var(--erp-muted)] block">
                  Projected New Outstanding
                </span>
                <strong className="text-sm text-[#13A89E]">
                  ₹{projectedOutstanding.toLocaleString('en-IN')}
                </strong>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {needsAdminApproval && (
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-200 font-bold inline-flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" /> Pending Admin Approval (&gt; ₹{approvalLimit})
                </span>
              )}
              <button
                type="submit"
                disabled={!canCreate || submitting || safeAmt <= 0}
                className="mi-btn-primary px-4 py-2 text-xs disabled:opacity-45"
              >
                {submitting
                  ? 'Saving...'
                  : needsAdminApproval
                  ? 'Submit for Admin Approval'
                  : 'Apply Account Adjustment'}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Admin Approval Queue (when Admin/Super Admin views) */}
      {isAdmin && pendingApprovals.length > 0 && (
        <div className="mi-card p-4 space-y-3 border-l-4 border-l-amber-500">
          <h3 className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-600" />
            <span>Admin Approval Pending Adjustments ({pendingApprovals.length})</span>
          </h3>
          <div className="space-y-2">
            {pendingApprovals.map((a) => (
              <div
                key={a.id}
                className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <div className="font-mono font-bold">
                    {a.adjustmentNumber} · {a.shopName} · ₹{a.amount.toLocaleString('en-IN')} (
                    {a.adjustmentType})
                  </div>
                  <div className="text-[11px] text-[var(--erp-muted)]">
                    By {a.createdByName} · Reason: {a.reason}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    value={rejectReasonMap[a.id] || ''}
                    onChange={(e) =>
                      setRejectReasonMap((p) => ({ ...p, [a.id]: e.target.value }))
                    }
                    placeholder="Reject / approval note..."
                    className="mi-input py-1 w-44"
                  />
                  <button
                    type="button"
                    disabled={reviewBusyId === a.id}
                    onClick={async () => {
                      setReviewBusyId(a.id);
                      const r = await reviewAccountAdjustment(
                        a.id,
                        'APPROVE',
                        rejectReasonMap[a.id] || undefined
                      );
                      setReviewBusyId(null);
                      if (!r.success) onNotify(r.error || 'Approve failed', 'err');
                      else onNotify(`${a.adjustmentNumber} Approved & Ledger Updated!`);
                    }}
                    className="px-3 py-1 rounded-lg bg-[#21966F] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    disabled={reviewBusyId === a.id}
                    onClick={async () => {
                      const rr = (rejectReasonMap[a.id] || '').trim();
                      if (!rr) {
                        onNotify('Reject करने के लिए कारण लिखें।', 'err');
                        return;
                      }
                      setReviewBusyId(a.id);
                      const r = await reviewAccountAdjustment(a.id, 'REJECT', rr);
                      setReviewBusyId(null);
                      if (!r.success) onNotify(r.error || 'Reject failed', 'err');
                      else onNotify(`${a.adjustmentNumber} Rejected.`);
                    }}
                    className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Immutable Adjustment Audit Register */}
      <div className="mi-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-sm text-[var(--erp-text)]">
            स्थायी खाता समायोजन इतिहास (Immutable Adjustment History — {filteredHistory.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Ref / Shop / Reason..."
                className="mi-input pl-8 py-1"
              />
            </div>
            <select
              value={historyStatusFilter}
              onChange={(e) => setHistoryStatusFilter(e.target.value)}
              className="mi-input py-1"
            >
              <option value="ALL">All Statuses</option>
              <option value="AUTO_APPLIED">AUTO_APPLIED</option>
              <option value="PENDING_ADMIN_APPROVAL">PENDING_ADMIN_APPROVAL</option>
              <option value="APPROVED">APPROVED</option>
              <option value="REJECTED">REJECTED</option>
            </select>
          </div>
        </div>

        {filteredHistory.length === 0 ? (
          <p className="text-center py-8 text-[var(--erp-muted)]">कोई खाता समायोजन प्रविष्टि नहीं।</p>
        ) : (
          <div className="erp-table-wrap">
            <table className="mi-table w-full text-left">
              <thead>
                <tr>
                  <th>Adj No / Date</th>
                  <th>Shopkeeper</th>
                  <th>Type &amp; Reason</th>
                  <th className="text-right">Amount</th>
                  <th className="text-right">Before → After</th>
                  <th>Status</th>
                  <th>Actor / Reviewer</th>
                </tr>
              </thead>
              <tbody>
                {filteredHistory.map((a) => (
                  <tr key={a.id}>
                    <td className="font-mono font-bold">
                      <div>{a.adjustmentNumber}</div>
                      <div className="text-[10px] text-[var(--erp-muted)]">
                        {a.createdAt.slice(0, 10)}
                      </div>
                    </td>
                    <td className="font-bold">
                      <div>{a.shopName}</div>
                      {a.referenceInvoice && (
                        <div className="text-[10px] font-mono text-[#13A89E]">
                          Inv: {a.referenceInvoice}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="font-bold">{a.adjustmentType}</div>
                      <div className="text-[11px] text-[var(--erp-muted)]">{a.reason}</div>
                    </td>
                    <td className="text-right font-mono font-bold tabular-nums">
                      <span className="inline-flex items-center">
                        <IndianRupee className="w-3 h-3" />
                        {a.amount.toLocaleString('en-IN')}
                      </span>
                    </td>
                    <td className="text-right font-mono tabular-nums text-[11px]">
                      ₹{a.previousOutstanding.toLocaleString('en-IN')} →{' '}
                      <strong className="text-[#13A89E]">
                        ₹{a.newOutstanding.toLocaleString('en-IN')}
                      </strong>
                    </td>
                    <td>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          a.approvalStatus === 'AUTO_APPLIED' || a.approvalStatus === 'APPROVED'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : a.approvalStatus === 'REJECTED'
                            ? 'bg-rose-500/15 text-rose-700'
                            : 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                        }`}
                      >
                        {a.approvalStatus}
                      </span>
                    </td>
                    <td className="text-[11px]">
                      <div>{a.createdByName}</div>
                      {a.reviewedByName && (
                        <div className="text-[10px] text-[var(--erp-muted)]">
                          Rev: {a.reviewedByName}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
