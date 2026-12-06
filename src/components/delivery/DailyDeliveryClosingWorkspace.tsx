import React, { useEffect, useMemo, useState } from 'react';
import {
  ClipboardCheck,
  Printer,
  Download,
  CheckCircle2,
  AlertTriangle,
  IndianRupee,
  Send,
  Save,
  RefreshCw,
  Plus,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  DeliveryClosingPreview,
  DeliveryDayClosing,
  DeliveryPaymentStatusOption,
  Order,
  PaymentMode,
  isAdminRole,
} from '../../types';
import { PrintableDeliveryClosingReport, downloadDeliveryClosingPdf } from './PrintableDeliveryClosingReport';

interface Props {
  initialView?: 'FORM' | 'HISTORY';
}

const PAYMENT_STATUS_OPTIONS: Array<{ value: DeliveryPaymentStatusOption; label: string }> = [
  { value: 'CASH', label: 'Cash Received (नकद प्राप्त)' },
  { value: 'UPI_ONLINE', label: 'UPI / Online Paid (QR / GPay / PhonePe)' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer / NEFT / IMPS' },
  { value: 'CHEQUE', label: 'Cheque Received (चेक प्राप्त)' },
  { value: 'PARTIAL_PAYMENT', label: 'Partial Payment / Multi-Mode Split' },
  { value: 'CREDIT_NO_PAYMENT', label: 'Credit Approved — No Payment Today' },
  { value: 'NO_COLLECTION_REQUIRED', label: 'No Collection Required (Failed / Pre-paid / Hold)' },
  { value: 'PAYMENT_PENDING', label: 'Payment Pending / Next Visit' },
];

export const DailyDeliveryClosingWorkspace: React.FC<Props> = ({ initialView = 'FORM' }) => {
  const {
    currentUser,
    users,
    orders,
    deliveryDayClosings,
    externalUpiSubmissions,
    fetchDeliveryClosingPreview,
    submitStructuredDeliveryClosing,
    submitDeliverySplitCollection,
    fetchDeliveryClosingHistory,
  } = useApp();

  const [historySummaryRows, setHistorySummaryRows] = useState<Array<Record<string, any>>>([]);
  const [drillClosingRow, setDrillClosingRow] = useState<DeliveryDayClosing | null>(null);

  const [view, setView] = useState<'FORM' | 'HISTORY'>(initialView);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const deliveryBoys = useMemo(() => users.filter((u) => u.role === 'DELIVERY_BOY'), [users]);
  const [selectedBoyId, setSelectedBoyId] = useState<string>(() =>
    currentUser.role === 'DELIVERY_BOY' ? currentUser.id : deliveryBoys[0]?.id || ''
  );

  const [preview, setPreview] = useState<DeliveryClosingPreview | null>(null);
  const [existingClosing, setExistingClosing] = useState<DeliveryDayClosing | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const [actualCash, setActualCash] = useState<number>(0);
  const [cashDiffReason, setCashDiffReason] = useState('');
  const [handedOverToId, setHandedOverToId] = useState<string>(
    () => users.find((u) => u.role === 'BILLER' || isAdminRole(u.role))?.id || ''
  );
  const [chequeStatus, setChequeStatus] = useState<'NONE' | 'RECEIVED' | 'DEPOSITED' | 'CLEARED'>('NONE');
  const [pendingReasons, setPendingReasons] = useState<Record<string, string>>({});
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [printTarget, setPrintTarget] = useState<DeliveryDayClosing | null>(null);

  // Split Payment Quick Entry Modal for any order in the closing table
  const [splitOrder, setSplitOrder] = useState<Order | null>(null);
  const [splitStatus, setSplitStatus] = useState<DeliveryPaymentStatusOption>('CASH');
  const [splitLines, setSplitLines] = useState<
    Array<{
      mode: PaymentMode;
      amount: number;
      utrRef: string;
      chequeNumber: string;
      chequeBank: string;
      chequeDate: string;
    }>
  >([{ mode: 'CASH', amount: 0, utrRef: '', chequeNumber: '', chequeBank: '', chequeDate: date }]);
  const [splitNotes, setSplitNotes] = useState('');
  const [savingSplit, setSavingSplit] = useState(false);

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  const loadPreview = async () => {
    if (!selectedBoyId) return;
    setLoadingPreview(true);
    const res = await fetchDeliveryClosingPreview(date, selectedBoyId);
    setLoadingPreview(false);
    if (res.error) {
      setBanner({ type: 'err', text: res.error });
      return;
    }
    if (res.preview) {
      setPreview(res.preview);
      setExistingClosing(res.existingClosing || null);
      setActualCash(res.existingClosing?.cashHandover?.actualCashHandedOver ?? res.preview.cashCollected);
      setCashDiffReason(res.existingClosing?.cashHandover?.differenceReason || '');
      setChequeStatus(
        res.existingClosing?.cashHandover?.chequeStatus || (res.preview.chequeCollected > 0 ? 'RECEIVED' : 'NONE')
      );
      setRemarks(res.existingClosing?.remarks || '');
      const initialReasonMap: Record<string, string> = {};
      res.preview.unresolvedOrders.forEach((uo) => {
        initialReasonMap[uo.orderId] = uo.existingReason || '';
      });
      setPendingReasons(initialReasonMap);
    }
  };

  useEffect(() => {
    void loadPreview();
  }, [date, selectedBoyId]);

  useEffect(() => {
    if (view === 'HISTORY') {
      void fetchDeliveryClosingHistory({ deliveryBoyId: selectedBoyId || undefined }).then((r) => {
        if (r?.history) setHistorySummaryRows(r.history);
      });
    }
  }, [view, selectedBoyId]);

  const myClosingHistory = useMemo(
    () =>
      deliveryDayClosings.filter((d) =>
        currentUser.role === 'DELIVERY_BOY' ? d.deliveryBoyId === currentUser.id : true
      ),
    [deliveryDayClosings, currentUser.id, currentUser.role]
  );

  const cashDifference = preview ? Number((actualCash - preview.cashCollected).toFixed(2)) : 0;
  const isLockedSubmitted =
    existingClosing &&
    !['DRAFT', 'REJECTED_CORRECTION_REQUIRED', 'REOPENED'].includes(
      existingClosing.closingStatus || existingClosing.status
    );

  const handleClosingSubmit = async (action: 'DRAFT' | 'SUBMITTED') => {
    if (!preview) return;
    setSubmitting(true);
    setBanner(null);
    const receiver = users.find((u) => u.id === handedOverToId);
    const res = await submitStructuredDeliveryClosing({
      date,
      deliveryBoyId: selectedBoyId,
      action,
      actualCashHandedOver: actualCash,
      cashDifferenceReason: cashDiffReason.trim() || undefined,
      handedOverToId: receiver?.id,
      handedOverToName: receiver?.name,
      chequeStatus,
      pendingOrderReasons: pendingReasons,
      remarks: remarks.trim() || undefined,
    });
    setSubmitting(false);
    if (!res.success) {
      setBanner({ type: 'err', text: res.error || 'Closing action failed' });
      return;
    }
    setBanner({
      type: 'ok',
      text:
        action === 'DRAFT'
          ? `Draft saved for ${date}.`
          : `Daily Closing (${res.dayClosing?.reportNumber || date}) submitted for Admin/Biller verification!`,
    });
    await loadPreview();
  };

  const isDeliveryBoy = currentUser.role === 'DELIVERY_BOY';

  const openSplitModalForOrder = (orderId: string) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;
    setSplitOrder(ord);
    setSplitStatus('CASH');
    const amt = isDeliveryBoy ? 0 : Number(ord.busyInvoiceAmount ?? ord.totalAmount ?? 0);
    setSplitLines([{ mode: 'CASH', amount: amt, utrRef: '', chequeNumber: '', chequeBank: '', chequeDate: date }]);
    setSplitNotes('');
  };

  const handleSaveSplitCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!splitOrder) return;
    setSavingSplit(true);
    const res = await submitDeliverySplitCollection({
      orderId: splitOrder.id,
      retailerId: splitOrder.retailerId,
      deliveryBoyId: selectedBoyId,
      paymentStatus: splitStatus,
      notes: splitNotes.trim() || undefined,
      splits: ['CREDIT_NO_PAYMENT', 'NO_COLLECTION_REQUIRED', 'PAYMENT_PENDING'].includes(splitStatus)
        ? undefined
        : splitLines.map((l) => ({
            mode: l.mode,
            amount: Number(l.amount || 0),
            utrRef: l.utrRef.trim() || undefined,
            chequeNumber: l.chequeNumber.trim() || undefined,
            chequeBank: l.chequeBank.trim() || undefined,
            chequeDate: l.chequeDate || undefined,
          })),
    });
    setSavingSplit(false);
    if (!res.success) {
      setBanner({ type: 'err', text: res.error || 'Could not save split payment' });
      return;
    }
    setSplitOrder(null);
    setBanner({ type: 'ok', text: `Payment collection updated for ${splitOrder.orderNumber}!` });
    await loadPreview();
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Header & Tabs */}
      <div className="mi-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--erp-border)] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#142B3B] dark:text-white flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-[#13A89E]" />
              <span>Daily Delivery &amp; Collection Closing (दैनिक डिलीवरी क्लोज़िंग व प्रिंट रिपोर्ट)</span>
            </h2>
            <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
              17-कॉलम दुकान-वार विवरण, स्प्लिट पेमेंट (Cash+UPI+Bank+Cheque), कैश हैंडओवर अंतर और A4 प्रिंट/PDF डाउनलोड।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setView('FORM')}
              className={`px-3.5 py-2 rounded-xl font-bold cursor-pointer ${
                view === 'FORM' ? 'bg-[#142B3B] text-white' : 'bg-[var(--erp-surface-2)]'
              }`}
            >
              Today&apos;s Closing
            </button>
            <button
              type="button"
              onClick={() => setView('HISTORY')}
              className={`px-3.5 py-2 rounded-xl font-bold cursor-pointer ${
                view === 'HISTORY' ? 'bg-[#142B3B] text-white' : 'bg-[var(--erp-surface-2)]'
              }`}
            >
              Closing History ({myClosingHistory.length})
            </button>
          </div>
        </div>

        {banner && (
          <div
            className={`p-3 rounded-xl border font-semibold flex items-center gap-2 ${
              banner.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {banner.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{banner.text}</span>
          </div>
        )}

        {view === 'FORM' && (
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block font-semibold mb-1">Closing Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="mi-input" />
            </div>
            {currentUser.role !== 'DELIVERY_BOY' && (
              <div>
                <label className="block font-semibold mb-1">Delivery Boy</label>
                <select
                  value={selectedBoyId}
                  onChange={(e) => setSelectedBoyId(e.target.value)}
                  className="mi-input"
                >
                  {deliveryBoys.map((b) => (
                    <option key={b.id} value={b.id}>{b.name} ({b.employeeId || b.id})</option>
                  ))}
                </select>
              </div>
            )}
            <button type="button" onClick={() => void loadPreview()} className="mi-btn-outline px-3.5 py-2 inline-flex items-center gap-1.5">
              <RefreshCw className={`w-3.5 h-3.5 ${loadingPreview ? 'animate-spin' : ''}`} />
              <span>Refresh Live Preview</span>
            </button>
            {existingClosing && (
              <>
                <button
                  type="button"
                  onClick={() => setPrintTarget(existingClosing)}
                  className="mi-btn-secondary px-3.5 py-2 inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadDeliveryClosingPdf(existingClosing, isDeliveryBoy)}
                  className="mi-btn-outline px-3.5 py-2 inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {view === 'FORM' && preview && (
        <>
          {existingClosing && (
            <div
              className={`p-3.5 rounded-xl border font-semibold flex flex-wrap items-center justify-between gap-2 ${
                existingClosing.closingStatus === 'VERIFIED'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : existingClosing.closingStatus === 'REJECTED_CORRECTION_REQUIRED'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-sky-50 border-sky-200 text-sky-900'
              }`}
            >
              <div className="space-y-0.5">
                <div>
                  Report <strong>{existingClosing.reportNumber || existingClosing.id}</strong> — Status:{' '}
                  <strong>{existingClosing.closingStatus || existingClosing.status}</strong>
                  {existingClosing.handoverRefNumber && (
                    <span className="ml-2 px-2 py-0.5 rounded bg-[#142B3B] text-white font-mono text-[10px]">
                      {existingClosing.handoverRefNumber}
                    </span>
                  )}
                  {existingClosing.rejectedReason && ` · Reason: ${existingClosing.rejectedReason}`}
                  {existingClosing.reopenedReason && ` · Reopened: ${existingClosing.reopenedReason}`}
                </div>
                {isLockedSubmitted && (
                  <p className="text-[11px] font-bold text-[#142B3B]">
                    🔒 यह दैनिक क्लोज़िंग लॉक/सबमिट हो चुकी है (Read-Only Locked Mode) — केवल Admin Reopen द्वारा ही बदलाव संभव है।
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Live Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 tabular-nums">
            <div className="mi-card p-3.5">
              <span className="text-[11px] text-[var(--erp-muted)]">Assigned / Delivered</span>
              <div className="text-base font-bold text-[#142B3B] dark:text-white">
                {preview.assignedOrdersCount} / <span className="text-emerald-600">{preview.deliveredOrdersCount}</span>
              </div>
            </div>
            <div className="mi-card p-3.5">
              <span className="text-[11px] text-[var(--erp-muted)]">Partial / Failed / Pend</span>
              <div className="text-base font-bold text-amber-600">
                {preview.partialOrdersCount} / {preview.failedOrdersCount} / {preview.pendingOrdersCount}
              </div>
            </div>
            <div className="mi-card p-3.5">
              <span className="text-[11px] text-[var(--erp-muted)]">Cash (Pending Handover)</span>
              <div className="text-base font-bold text-[#13A89E]">₹{preview.cashCollected.toLocaleString('en-IN')}</div>
            </div>
            <div className="mi-card p-3.5">
              <span className="text-[11px] text-[var(--erp-muted)]">Dynamic QR / Verified UPI</span>
              <div className="text-base font-bold text-[#142B3B] dark:text-white">
                ₹{(preview.upiCollected + preview.bankTransferCollected).toLocaleString('en-IN')}
              </div>
            </div>
            <div className="mi-card p-3.5">
              <span className="text-[11px] text-[var(--erp-muted)]">Ext. UPI Pending Verify</span>
              <div className="text-base font-bold text-amber-600">
                ₹{externalUpiSubmissions
                  .filter((e) => e.deliveryBoyId === selectedBoyId && e.verificationStatus === 'PENDING_VERIFICATION')
                  .reduce((s, e) => s + Number(e.amount || 0), 0)
                  .toLocaleString('en-IN')}
              </div>
            </div>
            <div className="mi-card p-3.5 bg-[#142B3B] text-white">
              <span className="text-[11px] text-[#E5B86B]">
                {isDeliveryBoy ? 'Cheque / No-Collection' : 'Total / Credit Pending'}
              </span>
              <div className="text-base font-bold">
                {isDeliveryBoy
                  ? `₹${preview.chequeCollected.toLocaleString('en-IN')} (${preview.noCollectionRequiredCount} No-Coll)`
                  : `₹${preview.totalCollected.toLocaleString('en-IN')} / ₹${Number(preview.creditUnpaidAmount || 0).toLocaleString('en-IN')}`}
              </div>
            </div>
          </div>

          {/* Shop-Wise Live Preview Table */}
          <div className="mi-card overflow-hidden">
            <div className="px-5 py-3 border-b border-[var(--erp-border)] flex items-center justify-between">
              <h3 className="font-bold text-sm text-[#142B3B] dark:text-white">
                Shop-Wise Closing Statement ({preview.shopStatements.length} rows)
              </h3>
            </div>
            <div className="erp-table-wrap">
              <table className="w-full mi-table text-[11px] tabular-nums">
                <thead>
                  <tr>
                    <th>Sr</th>
                    <th>Order #</th>
                    <th>BUSY Inv</th>
                    <th>Shop</th>
                    <th>Area / Beat / Village</th>
                    <th>Delivery Status</th>
                    {!isDeliveryBoy && <th>Inv Amt</th>}
                    <th>Payment Status</th>
                    <th>Cash</th>
                    <th>UPI</th>
                    <th>Bank</th>
                    <th>Cheque</th>
                    {!isDeliveryBoy && <th>Pending</th>}
                    <th>Ref / UTR</th>
                    <th>Reason / Remarks</th>
                    {!isLockedSubmitted && <th>Payment Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {preview.shopStatements.map((st) => (
                    <tr key={`${st.srNo}-${st.orderId}`}>
                      <td>{st.srNo}</td>
                      <td className="font-mono font-bold">{st.orderNumber}</td>
                      <td className="font-mono">{st.busyInvoiceNumber}</td>
                      <td className="font-semibold">{st.shopName}</td>
                      <td>
                        <div>{st.areaName}</div>
                        <span className="text-[10px] text-[var(--erp-muted)]">{st.beatName} · {st.villageName}</span>
                      </td>
                      <td>
                        <span className="px-1.5 py-0.5 rounded bg-[var(--erp-surface-2)] text-[10px] font-bold">
                          {st.deliveryStatus}
                        </span>
                      </td>
                      {!isDeliveryBoy && <td>₹{Number(st.invoiceAmount || 0).toLocaleString('en-IN')}</td>}
                      <td>
                        <span className="px-1.5 py-0.5 rounded bg-[#13A89E]/15 text-[#142B3B] dark:text-[#13A89E] font-bold text-[10px]">
                          {st.paymentStatus}
                        </span>
                      </td>
                      <td>{st.cashCollected}</td>
                      <td>{st.upiCollected}</td>
                      <td>{st.bankTransferCollected}</td>
                      <td>{st.chequeCollected}</td>
                      {!isDeliveryBoy && (
                        <td className={(st.pendingBalance || 0) > 0 ? 'text-rose-600 font-bold' : ''}>
                          {st.pendingBalance ?? 0}
                        </td>
                      )}
                      <td className="font-mono">{st.referenceNo || '-'}</td>
                      <td>{st.reasonRemarks || '-'}</td>
                      {!isLockedSubmitted && (
                        <td>
                          {st.deliveryStatus !== 'COLLECTION_ONLY' && (
                            <button
                              type="button"
                              onClick={() => openSplitModalForOrder(st.orderId)}
                              className="px-2 py-1 rounded bg-[#13A89E] text-white font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Collect / Split
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Unresolved Orders Mandatory Reason Completion */}
          {preview.unresolvedOrders.length > 0 && !isLockedSubmitted && (
            <div className="mi-card p-5 space-y-3 border-amber-300 bg-amber-50/40">
              <h3 className="font-bold text-sm text-amber-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                <span>Pending / Failed / Partial Orders — Mandatory Final Reason</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {preview.unresolvedOrders.map((uo) => (
                  <div key={uo.orderId} className="p-3 rounded-xl bg-white border border-amber-200 space-y-1.5">
                    <div className="font-bold text-[#142B3B]">
                      {uo.orderNumber} — {uo.shopName}{' '}
                      <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">{uo.status}</span>
                    </div>
                    <input
                      type="text"
                      value={pendingReasons[uo.orderId] || ''}
                      onChange={(e) => setPendingReasons((p) => ({ ...p, [uo.orderId]: e.target.value }))}
                      placeholder="अंतिम कारण लिखें (उदा. दुकान बंद थी / कल डिलीवरी होगी)..."
                      className="w-full mi-input"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Cash Handover & Submit Box */}
          <div className="mi-card p-5 space-y-4">
            <h3 className="font-bold text-sm text-[#142B3B] dark:text-white flex items-center gap-2">
              <IndianRupee className="w-4 h-4 text-[#13A89E]" />
              <span>Cash Handover &amp; Closing Submission</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold mb-1">Expected Cash (₹)</label>
                <input type="number" readOnly value={preview.cashCollected} className="w-full mi-input bg-[var(--erp-surface-2)] tabular-nums" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Actual Cash Handed Over (₹) *</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  disabled={Boolean(isLockedSubmitted)}
                  value={actualCash}
                  onChange={(e) => setActualCash(Number(e.target.value || 0))}
                  className="w-full mi-input tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Difference (₹)</label>
                <input
                  type="text"
                  readOnly
                  value={`${cashDifference > 0 ? '+' : ''}${cashDifference}`}
                  className={`w-full mi-input tabular-nums font-bold ${
                    Math.abs(cashDifference) > 0.01 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Handed Over To</label>
                <select
                  disabled={Boolean(isLockedSubmitted)}
                  value={handedOverToId}
                  onChange={(e) => setHandedOverToId(e.target.value)}
                  className="w-full mi-input"
                >
                  {users
                    .filter((u) => u.role === 'BILLER' || isAdminRole(u.role))
                    .map((u) => (
                      <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                    ))}
                </select>
              </div>
            </div>

            {Math.abs(cashDifference) > 0.01 && (
              <div>
                <label className="block font-semibold text-rose-700 mb-1">
                  Mandatory Cash Difference Explanation (अंतर ₹{cashDifference}) *
                </label>
                <input
                  type="text"
                  disabled={Boolean(isLockedSubmitted)}
                  value={cashDiffReason}
                  onChange={(e) => setCashDiffReason(e.target.value)}
                  placeholder="कैश अंतर का स्पष्ट कारण लिखें..."
                  className="w-full mi-input border-rose-300"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Cheque Handover Status</label>
                <select
                  disabled={Boolean(isLockedSubmitted)}
                  value={chequeStatus}
                  onChange={(e) => setChequeStatus(e.target.value as any)}
                  className="w-full mi-input"
                >
                  <option value="NONE">No Cheques</option>
                  <option value="RECEIVED">Cheque Received</option>
                  <option value="DEPOSITED">Deposited in Bank</option>
                  <option value="CLEARED">Cleared</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Closing Remarks</label>
                <input
                  type="text"
                  disabled={Boolean(isLockedSubmitted)}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional day closing note..."
                  className="w-full mi-input"
                />
              </div>
            </div>

            {!isLockedSubmitted && (
              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleClosingSubmit('DRAFT')}
                  className="mi-btn-outline px-4 py-2.5 inline-flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Draft</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleClosingSubmit('SUBMITTED')}
                  className="mi-btn-primary px-5 py-2.5 inline-flex items-center gap-1.5"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'Submitting...' : 'Submit Daily Closing Report'}</span>
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {/* HISTORY TAB (Previous Day History + Shop-wise Drill-down + CSV/Print/PDF) */}
      {view === 'HISTORY' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[var(--erp-text)]">Previous Day Closing History</h3>
              <p className="text-[11px] text-[var(--erp-muted)]">
                Permanent read-only archive — closing today clears Today&apos;s workspace without deleting history.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const headers = ['Date', 'ReportID', 'DeliveryBoy', 'Assigned', 'Delivered', 'Pending', 'Cash', 'Online', 'ClosingStatus'];
                const rows = myClosingHistory.map((c) => [
                  c.date,
                  c.reportNumber || c.id,
                  c.deliveryBoyName,
                  c.assignedCount ?? c.assignedOrdersCount ?? (c.deliveredOrdersCount + c.failedOrdersCount + (c.pendingOrdersCount || 0)),
                  c.deliveredOrdersCount,
                  c.pendingOrdersCount || 0,
                  c.cashCollected,
                  c.upiCollected + (c.bankTransferCollected || 0) + c.chequeCollected,
                  c.closingStatus || c.status,
                ]);
                const csv = [headers.join(','), ...rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `delivery-closing-history-${selectedBoyId || 'all'}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="mi-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
          <div className="mi-card overflow-hidden">
            <div className="erp-table-wrap">
              <table className="w-full mi-table tabular-nums">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Report ID</th>
                    <th>Delivery Boy</th>
                    <th>Assigned</th>
                    <th>Delivered</th>
                    <th>Pending</th>
                    <th>Cash</th>
                    <th>Online / Digital</th>
                    <th>Closing Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {myClosingHistory.map((c) => {
                    const summaryMatch = historySummaryRows.find((hs) => hs.id === c.id);
                    const assignedCnt =
                      summaryMatch?.assigned ??
                      c.assignedCount ??
                      c.assignedOrdersCount ??
                      c.deliveredOrdersCount + c.failedOrdersCount + (c.pendingOrdersCount || 0);
                    const onlineTotal =
                      summaryMatch?.online ??
                      c.upiCollected + (c.bankTransferCollected || 0) + c.chequeCollected;
                    return (
                      <tr key={c.id}>
                        <td className="font-mono font-bold">{c.date}</td>
                        <td className="font-mono text-[11px]">{c.reportNumber || c.id}</td>
                        <td>{c.deliveryBoyName}</td>
                        <td className="font-bold">{assignedCnt}</td>
                        <td className="font-bold text-emerald-600 dark:text-emerald-400">{c.deliveredOrdersCount}</td>
                        <td className="font-bold text-amber-700 dark:text-amber-300">{c.pendingOrdersCount || 0}</td>
                        <td>₹{c.cashCollected.toLocaleString('en-IN')}</td>
                        <td>₹{Number(onlineTotal).toLocaleString('en-IN')}</td>
                        <td>
                          <span className="px-2 py-0.5 rounded bg-[var(--erp-surface-2)] text-[10px] font-bold">
                            {c.closingStatus || c.status}
                          </span>
                        </td>
                        <td>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDrillClosingRow(c)}
                              className="px-2.5 py-1 rounded bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-semibold cursor-pointer"
                            >
                              Shops ({(c.rows || c.shopStatements || []).length})
                            </button>
                            <button
                              type="button"
                              onClick={() => setPrintTarget(c)}
                              className="px-2.5 py-1 rounded bg-[#142B3B] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3 h-3" />
                              <span>Print</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => downloadDeliveryClosingPdf(c, isDeliveryBoy)}
                              className="px-2.5 py-1 rounded bg-[#13A89E] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3 h-3" />
                              <span>PDF</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {myClosingHistory.length === 0 && (
                    <tr>
                      <td colSpan={10} className="text-center py-8 text-[var(--erp-muted)]">
                        No closing history available yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Split Collection Quick Modal */}
      {splitOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl mi-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#142B3B] text-white">
              <h3 className="font-bold text-sm">
                Payment Collection Entry — {splitOrder.orderNumber} ({splitOrder.retailerName})
              </h3>
              <button type="button" onClick={() => setSplitOrder(null)} className="text-slate-300 hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveSplitCollection(e)} className="p-5 space-y-3">
              <div>
                <label className="block font-semibold mb-1">Payment Status *</label>
                <select
                  value={splitStatus}
                  onChange={(e) => {
                    const st = e.target.value as DeliveryPaymentStatusOption;
                    setSplitStatus(st);
                    if (st === 'UPI_ONLINE') setSplitLines((p) => [{ ...p[0], mode: 'UPI' }]);
                    else if (st === 'BANK_TRANSFER') setSplitLines((p) => [{ ...p[0], mode: 'BANK_TRANSFER' }]);
                    else if (st === 'CHEQUE') setSplitLines((p) => [{ ...p[0], mode: 'CHEQUE' }]);
                    else if (st === 'CASH') setSplitLines((p) => [{ ...p[0], mode: 'CASH' }]);
                  }}
                  className="w-full mi-input"
                >
                  {PAYMENT_STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>

              {!['CREDIT_NO_PAYMENT', 'NO_COLLECTION_REQUIRED', 'PAYMENT_PENDING'].includes(splitStatus) && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Mode Split Rows (Multi-Mode Supported)</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSplitLines((p) => [
                          ...p,
                          { mode: 'UPI', amount: 0, utrRef: '', chequeNumber: '', chequeBank: '', chequeDate: date },
                        ])
                      }
                      className="text-[#13A89E] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Split Mode</span>
                    </button>
                  </div>
                  {splitLines.map((ln, idx) => (
                    <div key={idx} className="p-3 rounded-xl border border-[var(--erp-border)] grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={ln.mode}
                        onChange={(e) =>
                          setSplitLines((p) =>
                            p.map((r, i) => (i === idx ? { ...r, mode: e.target.value as PaymentMode } : r))
                          )
                        }
                        className="mi-input"
                      >
                        <option value="CASH">Cash</option>
                        <option value="UPI">UPI / QR</option>
                        <option value="GPAY">GPay</option>
                        <option value="PHONEPE">PhonePe</option>
                        <option value="BANK_TRANSFER">Bank Transfer</option>
                        <option value="CHEQUE">Cheque</option>
                      </select>
                      <input
                        type="number"
                        min={1}
                        required
                        placeholder="Amount ₹"
                        value={ln.amount || ''}
                        onChange={(e) =>
                          setSplitLines((p) =>
                            p.map((r, i) => (i === idx ? { ...r, amount: Number(e.target.value || 0) } : r))
                          )
                        }
                        className="mi-input tabular-nums"
                      />
                      <div className="flex gap-1">
                        {ln.mode === 'CHEQUE' ? (
                          <input
                            type="text"
                            required
                            placeholder="Cheque # / Bank"
                            value={ln.chequeNumber}
                            onChange={(e) =>
                              setSplitLines((p) =>
                                p.map((r, i) =>
                                  i === idx ? { ...r, chequeNumber: e.target.value, chequeBank: r.chequeBank || 'SBI' } : r
                                )
                              )
                            }
                            className="mi-input flex-1"
                          />
                        ) : ln.mode !== 'CASH' ? (
                          <input
                            type="text"
                            required
                            placeholder="UTR / Ref # *"
                            value={ln.utrRef}
                            onChange={(e) =>
                              setSplitLines((p) => p.map((r, i) => (i === idx ? { ...r, utrRef: e.target.value } : r)))
                            }
                            className="mi-input flex-1 font-mono"
                          />
                        ) : (
                          <span className="text-[11px] text-[var(--erp-muted)] self-center px-2">Cash Entry</span>
                        )}
                        {splitLines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setSplitLines((p) => p.filter((_, i) => i !== idx))}
                            className="p-1.5 text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <label className="block font-semibold mb-1">
                  Remarks / Reason {['CREDIT_NO_PAYMENT', 'NO_COLLECTION_REQUIRED', 'PAYMENT_PENDING'].includes(splitStatus) ? '*' : ''}
                </label>
                <input
                  type="text"
                  required={['CREDIT_NO_PAYMENT', 'NO_COLLECTION_REQUIRED', 'PAYMENT_PENDING'].includes(splitStatus)}
                  value={splitNotes}
                  onChange={(e) => setSplitNotes(e.target.value)}
                  placeholder="Enter note, credit terms, or reason..."
                  className="w-full mi-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setSplitOrder(null)} className="mi-btn-outline px-4 py-2">Cancel</button>
                <button type="submit" disabled={savingSplit} className="mi-btn-primary px-4 py-2">
                  {savingSplit ? 'Saving...' : 'Save Payment Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {printTarget && (
        <PrintableDeliveryClosingReport
          closing={printTarget}
          hideInvoiceAmounts={isDeliveryBoy}
          onClose={() => setPrintTarget(null)}
        />
      )}

      {drillClosingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-3xl mi-card overflow-hidden">
            <div className="px-5 py-3.5 bg-[#142B3B] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">
                  Shop-wise Closing Breakdown — {drillClosingRow.date} ({drillClosingRow.reportNumber || drillClosingRow.id})
                </h3>
                <p className="text-[11px] text-slate-300">
                  Cash: ₹{drillClosingRow.cashCollected.toLocaleString('en-IN')} · Total: ₹{drillClosingRow.totalCollected.toLocaleString('en-IN')}
                </p>
              </div>
              <button type="button" onClick={() => setDrillClosingRow(null)} className="text-slate-300 hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
            <div className="p-4 max-h-[70vh] overflow-y-auto erp-table-wrap">
              <table className="w-full mi-table text-xs tabular-nums">
                <thead>
                  <tr>
                    <th>Shopkeeper</th>
                    <th>Order #</th>
                    <th>Delivery Status</th>
                    <th>Collection Mode</th>
                    <th>Collected</th>
                  </tr>
                </thead>
                <tbody>
                  {(drillClosingRow.rows || drillClosingRow.shopStatements || []).map((r: any, i: number) => (
                    <tr key={`${r.orderId || i}`}>
                      <td className="font-bold">{r.shopName}</td>
                      <td className="font-mono">{r.orderNumber}</td>
                      <td>{r.deliveryStatus}</td>
                      <td>{r.paymentStatus || r.paymentMode || '—'}</td>
                      <td className="font-bold">₹{Number(r.totalCollectedOnRow || 0).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                  {(!(drillClosingRow.rows || drillClosingRow.shopStatements) ||
                    (drillClosingRow.rows || drillClosingRow.shopStatements || []).length === 0) && (
                    <tr>
                      <td colSpan={5} className="text-center py-6 text-[var(--erp-muted)]">
                        No shop rows recorded for this session.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
