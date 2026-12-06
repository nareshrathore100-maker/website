import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Search,
  Eye,
  RotateCcw,
  History,
  X,
  FileText,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { PaymentAllocationItem, PaymentCollection } from '../../types';
import { SafeImage } from './SafeImage';
import { PaymentReceiptModal } from './PaymentReceiptModal';

export const PaymentVerificationCentre: React.FC = () => {
  const {
    currentUser,
    payments,
    orders,
    retailers,
    paymentVerificationHistory,
    verifyPaymentAction,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING_QUEUE' | 'SUCCESS_UNDER_VERIFICATION' | 'PENDING_CLOSING' | 'OVERDUE_24H' | 'VERIFIED' | 'REJECTED' | 'FAILED' | 'REFUNDED'>('PENDING_QUEUE');
  const [purposeFilter, setPurposeFilter] = useState<'ALL' | 'INVOICE_WISE' | 'MANUAL_ON_ACCOUNT'>('ALL');
  const [search, setSearch] = useState('');
  const [selectedProofUrl, setSelectedProofUrl] = useState<string | null>(null);
  const [historyPaymentId, setHistoryPaymentId] = useState<string | null>(null);
  const [receiptModalPayment, setReceiptModalPayment] = useState<PaymentCollection | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [actionModal, setActionModal] = useState<{
    payment: PaymentCollection;
    action: 'UNDER_VERIFICATION' | 'VERIFY' | 'REJECT' | 'REQUEST_INFO' | 'FAILED' | 'REFUND';
  } | null>(null);
  const [actionRemark, setActionRemark] = useState('');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [selectedAllocMap, setSelectedAllocMap] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);

  const isOverdue24h = (p: PaymentCollection) => {
    const vStatus = p.verificationStatus || p.status;
    if (['VERIFIED', 'REJECTED', 'FAILED', 'REFUNDED', 'REVERSED'].includes(vStatus)) return false;
    return Boolean(p.verificationDueAt && Date.now() > Date.parse(p.verificationDueAt));
  };

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      const vStatus = p.verificationStatus || p.status;
      if (statusFilter === 'PENDING_QUEUE') {
        if (!['PENDING', 'PENDING_APPROVAL', 'UNDER_VERIFICATION', 'SUCCESS_UNDER_VERIFICATION', 'PENDING_CLOSING', 'INFO_REQUESTED', 'INITIATED'].includes(vStatus)) {
          return false;
        }
      } else if (statusFilter === 'SUCCESS_UNDER_VERIFICATION' && vStatus !== 'SUCCESS_UNDER_VERIFICATION') {
        return false;
      } else if (statusFilter === 'PENDING_CLOSING' && vStatus !== 'PENDING_CLOSING') {
        return false;
      } else if (statusFilter === 'OVERDUE_24H' && !isOverdue24h(p)) {
        return false;
      } else if (statusFilter === 'VERIFIED' && vStatus !== 'VERIFIED') {
        return false;
      } else if (statusFilter === 'REJECTED' && vStatus !== 'REJECTED') {
        return false;
      } else if (statusFilter === 'FAILED' && vStatus !== 'FAILED') {
        return false;
      } else if (statusFilter === 'REFUNDED' && vStatus !== 'REFUNDED' && vStatus !== 'REVERSED') {
        return false;
      }
      if (purposeFilter !== 'ALL') {
        const purp = p.paymentPurpose || (p.orderId || p.invoiceNumber ? 'INVOICE_WISE' : 'MANUAL_ON_ACCOUNT');
        if (purp !== purposeFilter) return false;
      }
      if (q) {
        const hay = `${p.receiptNumber} ${p.retailerName} ${p.upiTxnId || ''} ${p.invoiceNumber || ''} ${p.mode} ${p.payerPhone || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payments, statusFilter, purposeFilter, search]);

  const candidateOrdersForModal = useMemo(() => {
    if (!actionModal) return [];
    return orders.filter(
      (o) =>
        o.retailerId === actionModal.payment.retailerId &&
        !['CANCELLED', 'REJECTED'].includes(o.status) &&
        (Boolean(o.busyInvoiceNumber) || Number(o.totalAmount || 0) > 0)
    );
  }, [actionModal, orders]);

  const openActionModal = (
    payment: PaymentCollection,
    action: 'UNDER_VERIFICATION' | 'VERIFY' | 'REJECT' | 'REQUEST_INFO' | 'FAILED' | 'REFUND'
  ) => {
    setActionModal({ payment, action });
    setActionRemark('');
    setSelectedInvoiceId(payment.orderId || '');
    const initMap: Record<string, number> = {};
    (payment.allocatedInvoices || []).forEach((al) => {
      if (al.orderId) initMap[al.orderId] = al.amount;
    });
    setSelectedAllocMap(initMap);
  };

  const handleConfirmAction = async () => {
    if (!actionModal) return;
    if (['REJECT', 'REQUEST_INFO', 'FAILED', 'REFUND'].includes(actionModal.action) && !actionRemark.trim()) {
      setStatusMsg({ type: 'err', text: 'Reason / Verification remark is mandatory for this action.' });
      return;
    }
    setBusy(true);
    let allocatedInvoices: PaymentAllocationItem[] | undefined;
    const checkedEntries = Object.entries(selectedAllocMap).filter(([, amt]) => Number(amt) > 0);
    if (actionModal.action === 'VERIFY' && checkedEntries.length > 0) {
      allocatedInvoices = checkedEntries.map(([ordId, amt]) => {
        const ord = orders.find((o) => o.id === ordId);
        return {
          orderId: ordId,
          invoiceNumber: ord?.busyInvoiceNumber || ord?.orderNumber || ordId,
          orderNumber: ord?.orderNumber,
          amount: Number(amt),
        };
      });
    } else if (actionModal.action === 'VERIFY' && selectedInvoiceId) {
      const ord = orders.find((o) => o.id === selectedInvoiceId);
      if (ord) {
        allocatedInvoices = [
          {
            orderId: ord.id,
            invoiceNumber: ord.busyInvoiceNumber || ord.orderNumber,
            orderNumber: ord.orderNumber,
            amount: actionModal.payment.amount,
          },
        ];
      }
    }
    const resp = await verifyPaymentAction(
      actionModal.payment.id,
      actionModal.action,
      actionRemark.trim() || undefined,
      allocatedInvoices
    );
    setBusy(false);
    if (!resp.success) {
      setStatusMsg({ type: 'err', text: resp.error || 'Action failed' });
      return;
    }
    setStatusMsg({
      type: 'ok',
      text: `${actionModal.payment.receiptNumber} updated (${actionModal.action}).`,
    });
    setActionModal(null);
  };

  const getBadgeClass = (vStatus: string) => {
    if (vStatus === 'VERIFIED') return 'bg-emerald-100 text-emerald-800';
    if (vStatus === 'REJECTED' || vStatus === 'FAILED') return 'bg-rose-100 text-rose-800';
    if (vStatus === 'REFUNDED' || vStatus === 'REVERSED') return 'bg-slate-200 text-slate-800';
    if (vStatus === 'INFO_REQUESTED') return 'bg-orange-100 text-orange-800';
    return 'bg-amber-100 text-amber-800';
  };

  const isAdmin = currentUser.role === 'ADMIN' || currentUser.role === 'SUPER_ADMIN';

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 text-xs text-sky-900 dark:text-sky-100 flex items-start gap-2">
        <FileText className="w-4 h-4 mt-0.5 shrink-0" />
        <div>
          <strong>Payment Verification & Invoice Allocation Centre:</strong> Review Shopkeeper UPI/Bank/Cheque receipts, inspect proof screenshots, allocate Manual/On-Account payments to invoices, and verify against bank statements. Official GST ledger vouchers in BUSY remain separate.
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold flex items-center justify-between ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <span>{statusMsg.text}</span>
          <button type="button" onClick={() => setStatusMsg(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(['PENDING_QUEUE', 'SUCCESS_UNDER_VERIFICATION', 'PENDING_CLOSING', 'OVERDUE_24H', 'ALL', 'VERIFIED', 'REJECTED', 'FAILED', 'REFUNDED'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setStatusFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                statusFilter === f
                  ? 'bg-[#142B3B] text-white'
                  : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border border-[var(--erp-border)]'
              }`}
            >
              {f === 'OVERDUE_24H' ? '>24h Overdue' : f.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={purposeFilter}
            onChange={(e) => setPurposeFilter(e.target.value as typeof purposeFilter)}
            className="mi-input text-xs py-1.5"
          >
            <option value="ALL">All Types (Invoice + Manual)</option>
            <option value="INVOICE_WISE">Against Invoice</option>
            <option value="MANUAL_ON_ACCOUNT">Manual / On-Account / Advance</option>
          </select>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[var(--erp-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Receipt, Shop, UTR, Invoice..."
              className="mi-input pl-8 pr-3 py-1.5 text-xs w-52"
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto border border-[var(--erp-border)] rounded-xl bg-[var(--erp-surface)]">
        <table className="min-w-full text-xs">
          <thead className="bg-[var(--erp-surface-2)] text-[11px] uppercase text-[var(--erp-muted)]">
            <tr>
              <th className="px-3 py-2.5 text-left">Receipt & Date</th>
              <th className="px-3 py-2.5 text-left">Shopkeeper</th>
              <th className="px-3 py-2.5 text-left">Type / Invoice Ref</th>
              <th className="px-3 py-2.5 text-left">Mode / UTR / Account</th>
              <th className="px-3 py-2.5 text-right">Amount</th>
              <th className="px-3 py-2.5 text-center">Proof</th>
              <th className="px-3 py-2.5 text-center">Status</th>
              <th className="px-3 py-2.5 text-right">Verification Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--erp-border)]">
            {filteredPayments.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-[var(--erp-muted)]">
                  No payment records match this filter.
                </td>
              </tr>
            ) : (
              filteredPayments.map((p) => {
                const vStatus = p.verificationStatus || p.status;
                const purp = p.paymentPurpose || (p.orderId || p.invoiceNumber ? 'INVOICE_WISE' : 'MANUAL_ON_ACCOUNT');
                return (
                  <tr key={p.id} className="hover:bg-[var(--erp-surface-2)]/60">
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-bold font-mono">{p.receiptNumber}</div>
                      <div className="text-[11px] text-[var(--erp-muted)]">{p.paymentDate || p.timestamp.slice(0, 10)}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold">{p.retailerName}</div>
                      <div className="text-[11px] text-[var(--erp-muted)]">{p.village}</div>
                      {p.submittedFromAlternatePhone && (
                        <div className="text-[10px] font-bold text-amber-700 dark:text-amber-300 mt-0.5">
                          Alt Phone: {p.payerName || 'Payer'} ({p.payerPhone})
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${purp === 'INVOICE_WISE' ? 'bg-indigo-100 text-indigo-800' : 'bg-teal-100 text-teal-800'}`}>
                        {purp === 'INVOICE_WISE' ? 'Invoice-Wise' : 'On-Account'}
                      </span>
                      <div className="text-[11px] mt-0.5 font-mono">
                        {p.invoiceNumber || (p.allocatedInvoices?.map((a) => `${a.invoiceNumber || a.orderNumber} (₹${a.amount})`).join(', ')) || 'Unallocated'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold">{p.paymentMethodSnapshot?.modeLabel || p.mode}</div>
                      {p.upiTxnId && <div className="text-[11px] font-mono text-[var(--erp-muted)]">UTR: {p.upiTxnId}</div>}
                      {p.paymentMethodSnapshot?.upiId && (
                        <div className="text-[10px] text-[var(--erp-muted)]">VPA: {p.paymentMethodSnapshot.upiId}</div>
                      )}
                      {p.paymentMethodSnapshot?.accountNumberMasked && (
                        <div className="text-[10px] text-[var(--erp-muted)]">A/c: {p.paymentMethodSnapshot.accountNumberMasked}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold whitespace-nowrap tabular-nums">
                      ₹{p.amount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {p.screenshotUrl || p.proofImageUrl ? (
                        <button
                          type="button"
                          onClick={() => setSelectedProofUrl(p.screenshotUrl || p.proofImageUrl || '')}
                          className="mi-btn-outline px-2 py-1 text-[11px] inline-flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" /> Proof
                        </button>
                      ) : (
                        <span className="text-[11px] text-[var(--erp-muted)]">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getBadgeClass(vStatus)}`}>
                        {vStatus}
                      </span>
                      {isOverdue24h(p) && (
                        <div className="text-[10px] font-bold text-rose-600 mt-0.5">&gt;24h OVERDUE</div>
                      )}
                      {(p.verificationRemarks || p.adminRemarks) && (
                        <div className="text-[10px] text-[var(--erp-muted)] mt-0.5 max-w-[140px] truncate" title={p.verificationRemarks || p.adminRemarks}>
                          {p.verificationRemarks || p.adminRemarks}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap justify-end gap-1">
                        {vStatus !== 'VERIFIED' && (
                          <button
                            type="button"
                            onClick={() => openActionModal(p, 'VERIFY')}
                            className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 cursor-pointer inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Verify
                          </button>
                        )}
                        {vStatus !== 'VERIFIED' && vStatus !== 'REJECTED' && (
                          <>
                            <button
                              type="button"
                              onClick={() => openActionModal(p, 'REQUEST_INFO')}
                              className="px-2 py-1 rounded bg-amber-500 text-white text-[11px] font-semibold hover:bg-amber-600 cursor-pointer inline-flex items-center gap-1"
                            >
                              <Clock className="w-3 h-3" /> Info
                            </button>
                            <button
                              type="button"
                              onClick={() => openActionModal(p, 'REJECT')}
                              className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700 cursor-pointer inline-flex items-center gap-1"
                            >
                              <XCircle className="w-3 h-3" /> Reject
                            </button>
                            <button
                              type="button"
                              onClick={() => openActionModal(p, 'FAILED')}
                              className="px-2 py-1 rounded bg-slate-700 text-white text-[11px] font-semibold hover:bg-slate-800 cursor-pointer"
                            >
                              Fail
                            </button>
                          </>
                        )}
                        {isAdmin && vStatus === 'VERIFIED' && (
                          <button
                            type="button"
                            onClick={() => openActionModal(p, 'REFUND')}
                            className="px-2 py-1 rounded bg-rose-700 text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" /> Refund
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReceiptModalPayment(p)}
                          className="mi-btn-outline px-2 py-1 text-[11px] inline-flex items-center gap-1"
                        >
                          <FileText className="w-3 h-3" /> Receipt PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryPaymentId(p.id)}
                          className="mi-btn-outline px-2 py-1 text-[11px] inline-flex items-center gap-1"
                        >
                          <History className="w-3 h-3" /> Log
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Verify / Reject / Allocate Modal */}
      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-[var(--erp-surface)] rounded-2xl shadow-2xl border border-[var(--erp-border)] p-5 space-y-3 text-xs">
            <h4 className="font-bold text-sm">
              {actionModal.action} Payment · {actionModal.payment.receiptNumber}
            </h4>
            <p className="text-[var(--erp-muted)]">
              Shop: <strong>{actionModal.payment.retailerName}</strong> · Amount:{' '}
              <strong>₹{actionModal.payment.amount.toLocaleString('en-IN')}</strong> · UTR:{' '}
              <strong>{actionModal.payment.upiTxnId || '—'}</strong>
            </p>
            {actionModal.action === 'VERIFY' && (
              <div className="space-y-2">
                <label className="block font-semibold">
                  Allocate to Single or Multiple BUSY Invoices (Optional)
                </label>
                {candidateOrdersForModal.length > 0 && (
                  <div className="max-h-36 overflow-y-auto space-y-1 p-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]">
                    {candidateOrdersForModal.map((o) => {
                      const checked = selectedAllocMap[o.id] !== undefined;
                      const defAmt = o.busyInvoiceAmount ?? o.totalAmount ?? 0;
                      return (
                        <div key={o.id} className="flex items-center justify-between gap-2 text-[11px]">
                          <label className="flex items-center gap-2 cursor-pointer min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setSelectedAllocMap((prev) => {
                                  const next = { ...prev };
                                  if (e.target.checked) next[o.id] = Math.min(defAmt || actionModal.payment.amount, actionModal.payment.amount);
                                  else delete next[o.id];
                                  return next;
                                });
                              }}
                            />
                            <span className="font-mono truncate">{o.busyInvoiceNumber || o.orderNumber}</span>
                          </label>
                          {checked ? (
                            <input
                              type="number"
                              min={1}
                              value={selectedAllocMap[o.id]}
                              onChange={(e) => setSelectedAllocMap((prev) => ({ ...prev, [o.id]: Number(e.target.value) || 0 }))}
                              className="mi-input w-24 py-0.5 text-right font-mono"
                            />
                          ) : (
                            <span className="font-mono text-[var(--erp-muted)]">₹{defAmt.toLocaleString('en-IN')}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                <select
                  value={selectedInvoiceId}
                  onChange={(e) => setSelectedInvoiceId(e.target.value)}
                  className="mi-input w-full"
                >
                  <option value="">-- Or Single Link / On-Account --</option>
                  {candidateOrdersForModal.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.busyInvoiceNumber || o.orderNumber} · ₹{(o.busyInvoiceAmount ?? o.totalAmount ?? 0).toLocaleString('en-IN')} ({o.createdAt.slice(0, 10)})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block font-semibold mb-1">
                Verification Remarks {['REJECT', 'FAILED', 'REFUND', 'REQUEST_INFO'].includes(actionModal.action) ? '*' : '(Optional)'}
              </label>
              <textarea
                rows={3}
                value={actionRemark}
                onChange={(e) => setActionRemark(e.target.value)}
                placeholder="Bank statement reconciliation reference or rejection reason..."
                className="mi-input w-full"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setActionModal(null)} className="mi-btn-outline px-4 py-2 text-xs">
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmAction}
                className={['REJECT', 'FAILED', 'REFUND'].includes(actionModal.action) ? 'mi-btn-danger px-4 py-2 text-xs' : 'mi-btn-primary px-4 py-2 text-xs'}
              >
                {busy ? 'Saving...' : `Confirm ${actionModal.action}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Proof Viewer Modal */}
      {selectedProofUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/80 p-4">
          <div className="bg-[var(--erp-surface)] rounded-2xl max-w-lg w-full overflow-hidden border border-[var(--erp-border)]">
            <div className="flex items-center justify-between px-4 py-3 bg-[#142B3B] text-white text-xs font-bold">
              <span>Payment Screenshot / Receipt Proof</span>
              <button type="button" onClick={() => setSelectedProofUrl(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 flex justify-center bg-black/5">
              <SafeImage src={selectedProofUrl} alt="Payment Proof" fallbackText="Proof" className="max-h-[70vh] object-contain rounded-lg" />
            </div>
          </div>
        </div>
      )}

      {/* Payment Verification History Modal */}
      {historyPaymentId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/75 p-4">
          <div className="bg-[var(--erp-surface)] rounded-2xl max-w-lg w-full overflow-hidden border border-[var(--erp-border)]">
            <div className="flex items-center justify-between px-4 py-3 bg-[#142B3B] text-white text-xs font-bold">
              <span>Permanent Payment Verification History</span>
              <button type="button" onClick={() => setHistoryPaymentId(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 space-y-2 max-h-[70vh] overflow-y-auto text-xs">
              {paymentVerificationHistory.filter((h) => h.paymentId === historyPaymentId).length === 0 ? (
                <div className="text-center py-6 text-[var(--erp-muted)]">No verification audit entries yet.</div>
              ) : (
                paymentVerificationHistory
                  .filter((h) => h.paymentId === historyPaymentId)
                  .map((h) => (
                    <div key={h.id} className="p-2.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]">
                      <div className="flex justify-between font-bold">
                        <span>{h.action}: {h.previousStatus} → {h.newStatus}</span>
                        <span className="text-[11px] text-[var(--erp-muted)]">{new Date(h.timestamp).toLocaleString('en-IN')}</span>
                      </div>
                      <div className="text-[11px] text-[var(--erp-muted)]">
                        Actor: {h.actorName} ({h.actorRole})
                      </div>
                      {h.remarks && <div className="text-[11px] mt-1">{h.remarks}</div>}
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {receiptModalPayment && (
        <PaymentReceiptModal
          payment={receiptModalPayment}
          retailer={retailers.find((r) => r.id === receiptModalPayment.retailerId)}
          onClose={() => setReceiptModalPayment(null)}
        />
      )}
    </div>
  );
};
