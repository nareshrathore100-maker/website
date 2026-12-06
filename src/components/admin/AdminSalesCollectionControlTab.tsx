import React, { useMemo, useState } from 'react';
import {
  IndianRupee,
  Users,
  Truck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Banknote,
  FileCheck2,
  ShieldAlert,
  RotateCcw,
  Split,
  Lock,
  Unlock,
  History,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { CashHandoverRecord, Order } from '../../types';

type SubView =
  | 'SALESMAN_LEDGER'
  | 'DELIVERY_COLLECTIONS'
  | 'HANDOVERS'
  | 'DIGITAL_CHEQUE'
  | 'CORRECTIONS'
  | 'RECONCILE_AUDIT'
  | 'PERMISSIONS';

const isDigital = (mode: string) => ['UPI', 'GPAY', 'PHONEPE', 'PAYTM', 'BANK_TRANSFER'].includes(mode);

export const AdminSalesCollectionControlTab: React.FC = () => {
  const {
    users,
    orders,
    retailers,
    salesmanCollectionEntries,
    deliveryCollectionEntries,
    cashHandoverRecords,
    collectionCorrectionRequests,
    busyReconciliationRecords,
    auditLogs,
    companySettings,
    verifyCollectionEntry,
    reverseCollectionEntry,
    resolveCollectionCorrection,
    allocatePaymentToInvoices,
    verifyCashHandover,
    reconcileCollectionInBusy,
    toggleEmployeeCollectionPermission,
  } = useApp();

  const [subView, setSubView] = useState<SubView>('SALESMAN_LEDGER');
  const [dateFilter, setDateFilter] = useState<string>(new Date().toISOString().slice(0, 10));
  const [statusFeedback, setStatusFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Handover verify modal state
  const [activeHandover, setActiveHandover] = useState<CashHandoverRecord | null>(null);
  const [receivedCashInput, setReceivedCashInput] = useState('');
  const [discrepancyReasonInput, setDiscrepancyReasonInput] = useState('');

  // Reversal modal state
  const [reverseTarget, setReverseTarget] = useState<{ sourceType: 'SALESMAN' | 'DELIVERY'; id: string; receipt?: string } | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  // BUSY reconcile modal
  const [busyTarget, setBusyTarget] = useState<{ sourceType: 'SALESMAN' | 'DELIVERY'; id: string; receipt?: string; amount: number } | null>(null);
  const [busyVoucherNo, setBusyVoucherNo] = useState('');
  const [busyEntryDate, setBusyEntryDate] = useState(new Date().toISOString().slice(0, 10));

  // Multi-invoice allocation modal
  const [allocTarget, setAllocTarget] = useState<{ sourceType: 'SALESMAN' | 'DELIVERY'; id: string; retailerId: string; amount: number; receipt?: string } | null>(null);
  const [allocRows, setAllocRows] = useState<Array<{ orderId: string; invoiceNumber: string; amount: string }>>([]);

  const salesmen = useMemo(() => users.filter((u) => u.role === 'SALESMAN'), [users]);
  const deliveryBoys = useMemo(() => users.filter((u) => u.role === 'DELIVERY_BOY'), [users]);

  const salesmanSummaryRows = useMemo(() => {
    return salesmen.map((s) => {
      const sOrders = orders.filter((o) => o.salesmanId === s.id && o.status !== 'CANCELLED');
      const orderValue = sOrders.reduce((sum, o) => sum + (o.busyInvoiceAmount ?? o.totalAmount), 0);
      const entries = salesmanCollectionEntries.filter((e) => e.salesmanId === s.id && e.verificationStatus !== 'REVERSED' && e.verificationStatus !== 'REJECTED');
      const todayEntries = entries.filter((e) => (e.collectionDate || (e.collectedAt || '').slice(0, 10)) === dateFilter);
      const openingUnsettled = entries
        .filter((e) => (e.collectionDate || (e.collectedAt || '').slice(0, 10)) < dateFilter && e.mode === 'CASH' && (!e.handoverStatus || e.handoverStatus === 'PENDING' || e.handoverStatus === 'DIFFERENCE_FOUND'))
        .reduce((sum, e) => sum + e.amount, 0);
      const todayCash = todayEntries.filter((e) => e.mode === 'CASH').reduce((sum, e) => sum + e.amount, 0);
      const todayDigital = todayEntries.filter((e) => isDigital(e.mode) && e.mode !== 'BANK_TRANSFER').reduce((sum, e) => sum + e.amount, 0);
      const todayBank = todayEntries.filter((e) => e.mode === 'BANK_TRANSFER').reduce((sum, e) => sum + e.amount, 0);
      const todayCheque = todayEntries.filter((e) => e.mode === 'CHEQUE').reduce((sum, e) => sum + e.amount, 0);
      const totalCollected = entries.reduce((sum, e) => sum + e.amount, 0);
      const cashTotal = entries.filter((e) => e.mode === 'CASH').reduce((sum, e) => sum + e.amount, 0);
      const handedOver = cashHandoverRecords
        .filter((h) => h.employeeId === s.id)
        .reduce((sum, h) => sum + h.submittedCashAmount, 0);
      const verifiedTotal = entries.filter((e) => e.verificationStatus === 'VERIFIED').reduce((sum, e) => sum + e.amount, 0);
      const pendingHandover = entries
        .filter((e) => e.mode === 'CASH' && (!e.handoverStatus || e.handoverStatus === 'PENDING'))
        .reduce((sum, e) => sum + e.amount, 0);
      const discrepancyTotal = cashHandoverRecords
        .filter((h) => h.employeeId === s.id)
        .reduce((sum, h) => sum + (h.discrepancyAmount || 0), 0);

      return {
        salesman: s,
        orderCount: sOrders.length,
        orderValue,
        openingUnsettled,
        todayCash,
        todayDigital,
        todayBank,
        todayCheque,
        totalCollected,
        cashTotal,
        handedOver,
        verifiedTotal,
        pendingHandover,
        discrepancyTotal,
      };
    });
  }, [salesmen, orders, salesmanCollectionEntries, cashHandoverRecords, dateFilter]);

  const deliveryBoySummaryRows = useMemo(() => {
    return deliveryBoys.map((d) => {
      const dOrders = orders.filter((o) => o.deliveryBoyId === d.id && o.status !== 'CANCELLED');
      const entries = deliveryCollectionEntries.filter((e) => e.deliveryBoyId === d.id && e.verificationStatus !== 'REVERSED' && e.verificationStatus !== 'REJECTED');
      const cash = entries.filter((e) => e.method === 'CASH').reduce((sum, e) => sum + e.amountCollected, 0);
      const upiBank = entries.filter((e) => isDigital(e.method)).reduce((sum, e) => sum + e.amountCollected, 0);
      const cheque = entries.filter((e) => e.method === 'CHEQUE').reduce((sum, e) => sum + e.amountCollected, 0);
      const total = entries.reduce((sum, e) => sum + e.amountCollected, 0);
      const verified = entries.filter((e) => e.verificationStatus === 'VERIFIED').reduce((sum, e) => sum + e.amountCollected, 0);
      const pendingHandover = entries
        .filter((e) => e.method === 'CASH' && (!e.handoverStatus || e.handoverStatus === 'PENDING'))
        .reduce((sum, e) => sum + e.amountCollected, 0);
      const discrepancy = cashHandoverRecords
        .filter((h) => h.employeeId === d.id)
        .reduce((sum, h) => sum + (h.discrepancyAmount || 0), 0);
      return { deliveryBoy: d, orderCount: dOrders.length, cash, upiBank, cheque, total, verified, pendingHandover, discrepancy };
    });
  }, [deliveryBoys, orders, deliveryCollectionEntries, cashHandoverRecords]);

  const pendingHandoverCount = cashHandoverRecords.filter((h) => h.status === 'SUBMITTED' || h.status === 'DIFFERENCE_FOUND').length;
  const pendingCorrectionCount = collectionCorrectionRequests.filter((c) => c.status === 'PENDING').length;

  const openHandoverModal = (ho: CashHandoverRecord) => {
    setActiveHandover(ho);
    setReceivedCashInput(String(ho.receivedCashAmount ?? ho.submittedCashAmount));
    setDiscrepancyReasonInput(ho.discrepancyReason || '');
  };

  const handleConfirmHandover = async (forceStatus?: CashHandoverRecord['status']) => {
    if (!activeHandover) return;
    const res = await verifyCashHandover(activeHandover.id, {
      receivedCashAmount: Number(receivedCashInput || 0),
      discrepancyReason: discrepancyReasonInput.trim() || undefined,
      status: forceStatus,
    });
    if (!res.success) {
      setStatusFeedback({ type: 'err', text: res.error || 'Failed to verify handover' });
      return;
    }
    setActiveHandover(null);
    setStatusFeedback({ type: 'ok', text: `Cash Handover ${activeHandover.handoverNumber} updated.` });
  };

  const handleConfirmReverse = async () => {
    if (!reverseTarget) return;
    const res = await reverseCollectionEntry(reverseTarget.sourceType, reverseTarget.id, reverseReason);
    if (!res.success) {
      setStatusFeedback({ type: 'err', text: res.error || 'Reversal failed' });
      return;
    }
    setReverseTarget(null);
    setReverseReason('');
    setStatusFeedback({ type: 'ok', text: 'Collection reversed with mandatory reason & audit trail.' });
  };

  const handleConfirmBusy = async () => {
    if (!busyTarget) return;
    const res = await reconcileCollectionInBusy({
      sourceType: busyTarget.sourceType,
      collectionEntryId: busyTarget.id,
      busyVoucherNumber: busyVoucherNo,
      busyEntryDate,
    });
    if (!res.success) {
      setStatusFeedback({ type: 'err', text: res.error || 'BUSY reconciliation failed' });
      return;
    }
    setBusyTarget(null);
    setBusyVoucherNo('');
    setStatusFeedback({ type: 'ok', text: 'Collection verified & reconciled in BUSY ledger.' });
  };

  const openAllocModal = (sourceType: 'SALESMAN' | 'DELIVERY', id: string, retailerId: string, amount: number, receipt?: string) => {
    const shopOrders: Order[] = orders.filter((o) => o.retailerId === retailerId && o.busyInvoiceNumber);
    setAllocTarget({ sourceType, id, retailerId, amount, receipt });
    setAllocRows(
      shopOrders.length > 0
        ? shopOrders.slice(0, 3).map((o) => ({
            orderId: o.id,
            invoiceNumber: o.busyInvoiceNumber || o.orderNumber,
            amount: '',
          }))
        : [{ orderId: '', invoiceNumber: '', amount: String(amount) }]
    );
  };

  const handleConfirmAlloc = async () => {
    if (!allocTarget) return;
    const cleaned = allocRows
      .filter((r) => r.invoiceNumber.trim() && Number(r.amount) > 0)
      .map((r) => ({ orderId: r.orderId, invoiceNumber: r.invoiceNumber.trim(), amount: Number(r.amount) }));
    const res = await allocatePaymentToInvoices(allocTarget.sourceType, allocTarget.id, cleaned);
    if (!res.success) {
      setStatusFeedback({ type: 'err', text: res.error || 'Allocation failed' });
      return;
    }
    setAllocTarget(null);
    setStatusFeedback({ type: 'ok', text: `Multi-invoice allocation saved for ${allocTarget.receipt || allocTarget.id}.` });
  };

  const relevantAuditLogs = useMemo(
    () =>
      auditLogs.filter((l) =>
        [
          'SALESMAN_COLLECTION',
          'DELIVERY_COLLECTION',
          'CASH_HANDOVER',
          'COLLECTION_CORRECTION',
          'PAYMENT_ALLOCATION',
          'BUSY_RECONCILE',
          'PAYMENT_REVERSAL',
          'VISIBILITY_SETTINGS',
        ].includes(l.actionType)
      ),
    [auditLogs]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-bold flex items-center gap-2">
            <IndianRupee className="w-5 h-5 text-emerald-600" /> Admin Sales & Collection Master Control
          </h3>
          <p className="text-xs text-[var(--erp-muted)] mt-1">
            Salesman Orders vs Collection, Delivery Boy Collection, Cash Handover Ledger, Digital Verification, Cheque Clearing, Correction Queue, Reversal & BUSY Reconciliation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-bold text-[var(--erp-muted)]">Date:</label>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-xs font-semibold"
          />
        </div>
      </div>

      {statusFeedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            statusFeedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span>{statusFeedback.text}</span>
          <button type="button" onClick={() => setStatusFeedback(null)} className="text-[11px] underline cursor-pointer">Dismiss</button>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { k: 'SALESMAN_LEDGER', label: '1. Salesman Orders & Cash Ledger', icon: Users },
            { k: 'DELIVERY_COLLECTIONS', label: '2. Delivery Boy Collections', icon: Truck },
            { k: 'HANDOVERS', label: `3. Cash Handovers (${pendingHandoverCount})`, icon: Banknote },
            { k: 'DIGITAL_CHEQUE', label: '4. UPI / Bank / Cheque Queue', icon: FileCheck2 },
            { k: 'CORRECTIONS', label: `5. Correction Approvals (${pendingCorrectionCount})`, icon: AlertTriangle },
            { k: 'RECONCILE_AUDIT', label: '6. BUSY Reconcile & Audit', icon: History },
            { k: 'PERMISSIONS', label: '7. Employee Collection Toggles', icon: Lock },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.k}
              type="button"
              onClick={() => setSubView(t.k)}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                subView === t.k
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-[var(--erp-surface)] border border-[var(--erp-border)] hover:bg-[var(--erp-bg)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* 1. Salesman Orders & Operational Cash Ledger */}
      {subView === 'SALESMAN_LEDGER' && (
        <div className="space-y-4">
          <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-4 sm:p-5 shadow-xs">
            <h4 className="font-bold text-sm mb-3">Salesman Operational Cash Ledger &amp; Order Value Comparison</h4>
            {/* Mobile Summary Cards */}
            <div className="md:hidden space-y-2.5">
              {salesmanSummaryRows.map((row) => (
                <div key={row.salesman.id} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] p-3 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-[var(--erp-text)]">{row.salesman.name}</p>
                      <p className="text-[11px] text-[var(--erp-muted)] font-mono">{row.salesman.employeeId || row.salesman.id}</p>
                    </div>
                    <span className="font-mono font-bold text-blue-600">{row.orderCount} Orders</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 font-mono tabular-nums text-[11px]">
                    <div>Order Val: <strong>₹{row.orderValue.toLocaleString('en-IN')}</strong></div>
                    <div>Collected: <strong className="text-emerald-600">₹{row.totalCollected.toLocaleString('en-IN')}</strong></div>
                    <div>Cash/UPI: ₹{row.todayCash.toLocaleString('en-IN')} / ₹{row.todayDigital.toLocaleString('en-IN')}</div>
                    <div>Pending HO: <strong className="text-amber-600">₹{row.pendingHandover.toLocaleString('en-IN')}</strong></div>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs border-collapse min-w-[980px]">
                <thead>
                  <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-bg)]">
                    <th className="text-left p-2 font-bold">Salesman</th>
                    <th className="text-right p-2 font-bold">Orders</th>
                    <th className="text-right p-2 font-bold">Order Value (Separate)</th>
                    <th className="text-right p-2 font-bold">Opening Unsettled</th>
                    <th className="text-right p-2 font-bold">Today Cash</th>
                    <th className="text-right p-2 font-bold">Today UPI</th>
                    <th className="text-right p-2 font-bold">Today Bank</th>
                    <th className="text-right p-2 font-bold">Total Collected</th>
                    <th className="text-right p-2 font-bold">Handed Over</th>
                    <th className="text-right p-2 font-bold">Verified</th>
                    <th className="text-right p-2 font-bold">Pending Handover</th>
                    <th className="text-right p-2 font-bold">Diff / Short</th>
                  </tr>
                </thead>
                <tbody>
                  {salesmanSummaryRows.map((row) => (
                    <tr key={row.salesman.id} className="border-b border-[var(--erp-border)] hover:bg-[var(--erp-bg)]/50">
                      <td className="p-2 font-semibold">
                        {row.salesman.name}
                        <div className="text-[10px] text-[var(--erp-muted)]">{row.salesman.employeeId || row.salesman.id}</div>
                      </td>
                      <td className="p-2 text-right font-mono">{row.orderCount}</td>
                      <td className="p-2 text-right font-mono font-bold text-blue-600">₹{row.orderValue.toLocaleString('en-IN')}</td>
                      <td className="p-2 text-right font-mono">₹{row.openingUnsettled.toLocaleString('en-IN')}</td>
                      <td className="p-2 text-right font-mono">₹{row.todayCash.toLocaleString('en-IN')}</td>
                      <td className="p-2 text-right font-mono">₹{row.todayDigital.toLocaleString('en-IN')}</td>
                      <td className="p-2 text-right font-mono">₹{row.todayBank.toLocaleString('en-IN')}</td>
                      <td className="p-2 text-right font-mono font-bold text-emerald-600">₹{row.totalCollected.toLocaleString('en-IN')}</td>
                      <td className="p-2 text-right font-mono">₹{row.handedOver.toLocaleString('en-IN')}</td>
                      <td className="p-2 text-right font-mono">₹{row.verifiedTotal.toLocaleString('en-IN')}</td>
                      <td className="p-2 text-right font-mono text-amber-600 font-bold">₹{row.pendingHandover.toLocaleString('en-IN')}</td>
                      <td className={`p-2 text-right font-mono font-bold ${row.discrepancyTotal !== 0 ? 'text-rose-600' : ''}`}>
                        ₹{row.discrepancyTotal.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detailed Salesman Collection Entries with Reversal & Allocation */}
          <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-4 sm:p-5 shadow-xs">
            <h4 className="font-bold text-sm mb-3">Salesman Collection Entries (Immutable Records)</h4>
            {/* Mobile Entry Cards */}
            <div className="md:hidden space-y-2.5 mb-2">
              {salesmanCollectionEntries.map((sc) => (
                <div key={sc.id} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] p-3 space-y-1.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono font-bold">{sc.receiptNumber} · {sc.mode}</div>
                      <div className="font-semibold text-[var(--erp-text)]">{sc.retailerName}</div>
                      <div className="text-[11px] text-[var(--erp-muted)]">{sc.salesmanName} · {sc.village}</div>
                    </div>
                    <div className="text-right font-mono font-bold text-emerald-600">
                      ₹{sc.amount.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="px-2 py-0.5 rounded bg-slate-200/60 text-[10px] font-bold">{sc.verificationStatus}</span>
                    {sc.verificationStatus === 'PENDING_VERIFICATION' && (
                      <button
                        type="button"
                        onClick={() => void verifyCollectionEntry('SALESMAN', sc.id, 'VERIFY')}
                        className="px-3 min-h-[36px] py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Verify
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-bg)]">
                    <th className="text-left p-2 font-bold">Receipt</th>
                    <th className="text-left p-2 font-bold">Salesman</th>
                    <th className="text-left p-2 font-bold">Shopkeeper</th>
                    <th className="text-left p-2 font-bold">Mode / UTR</th>
                    <th className="text-right p-2 font-bold">Amount</th>
                    <th className="text-left p-2 font-bold">Status</th>
                    <th className="text-left p-2 font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {salesmanCollectionEntries.map((sc) => (
                    <tr key={sc.id} className="border-b border-[var(--erp-border)]">
                      <td className="p-2 font-mono">{sc.receiptNumber}<div className="text-[10px] text-[var(--erp-muted)]">{sc.collectionDate}</div></td>
                      <td className="p-2">{sc.salesmanName}</td>
                      <td className="p-2 font-semibold">{sc.retailerName} <span className="text-[10px] text-[var(--erp-muted)]">({sc.village})</span></td>
                      <td className="p-2">
                        <span className="font-bold">{sc.mode}</span>
                        {sc.utrRef && <div className="text-[10px] font-mono text-blue-600">UTR: {sc.utrRef}</div>}
                        {sc.invoiceNumber && <div className="text-[10px] text-[var(--erp-muted)]">Inv: {sc.invoiceNumber}</div>}
                      </td>
                      <td className="p-2 text-right font-mono font-bold">₹{sc.amount.toLocaleString('en-IN')}</td>
                      <td className="p-2">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          sc.verificationStatus === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800'
                          : sc.verificationStatus === 'REVERSED' || sc.verificationStatus === 'REJECTED' ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                        }`}>
                          {sc.verificationStatus}
                        </span>
                        {sc.busyReconciled && <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">BUSY: {sc.busyVoucherNumber}</div>}
                      </td>
                      <td className="p-2 flex flex-wrap gap-1.5">
                        {sc.verificationStatus === 'PENDING_VERIFICATION' && (
                          <button
                            type="button"
                            onClick={() => void verifyCollectionEntry('SALESMAN', sc.id, 'VERIFY')}
                            className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                          >
                            Verify
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openAllocModal('SALESMAN', sc.id, sc.retailerId, sc.amount, sc.receiptNumber)}
                          className="px-2 py-1 rounded bg-indigo-600 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Split className="w-3 h-3" /> Allocate
                        </button>
                        {sc.verificationStatus === 'VERIFIED' && !sc.busyReconciled && (
                          <button
                            type="button"
                            onClick={() => setBusyTarget({ sourceType: 'SALESMAN', id: sc.id, receipt: sc.receiptNumber, amount: sc.amount })}
                            className="px-2 py-1 rounded bg-blue-600 text-white text-[10px] font-bold cursor-pointer"
                          >
                            Reconcile BUSY
                          </button>
                        )}
                        {sc.verificationStatus !== 'REVERSED' && (
                          <button
                            type="button"
                            onClick={() => setReverseTarget({ sourceType: 'SALESMAN', id: sc.id, receipt: sc.receiptNumber })}
                            className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" /> Reverse
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {salesmanCollectionEntries.length === 0 && (
                    <tr><td colSpan={7} className="p-4 text-center text-[var(--erp-muted)]">No salesman collections recorded yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. Delivery Boy Collections */}
      {subView === 'DELIVERY_COLLECTIONS' && (
        <div className="space-y-4">
          <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs">
            <h4 className="font-bold text-sm mb-3">Delivery Boy-wise Collection Comparison</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-bg)]">
                    <th className="text-left p-2 font-bold">Delivery Boy</th>
                    <th className="text-right p-2 font-bold">Assigned Orders</th>
                    <th className="text-right p-2 font-bold">Cash</th>
                    <th className="text-right p-2 font-bold">UPI / Bank</th>
                    <th className="text-right p-2 font-bold">Cheque</th>
                    <th className="text-right p-2 font-bold">Total Collected</th>
                    <th className="text-right p-2 font-bold">Verified</th>
                    <th className="text-right p-2 font-bold">Pending Handover</th>
                    <th className="text-right p-2 font-bold">Difference</th>
                  </tr>
                </thead>
                <tbody>
                  {deliveryBoySummaryRows.map((row) => (
                    <tr key={row.deliveryBoy.id} className="border-b border-[var(--erp-border)]">
                      <td className="p-2 font-semibold">{row.deliveryBoy.name}</td>
                      <td className="p-2 text-right font-mono">{row.orderCount}</td>
                      <td className="p-2 text-right font-mono">₹{row.cash.toLocaleString('en-IN')}</td>
                      <td className="p-2 text-right font-mono">₹{row.upiBank.toLocaleString('en-IN')}</td>
                      <td className="p-2 text-right font-mono">₹{row.cheque.toLocaleString('en-IN')}</td>
                      <td className="p-2 text-right font-mono font-bold text-emerald-600">₹{row.total.toLocaleString('en-IN')}</td>
                      <td className="p-2 text-right font-mono">₹{row.verified.toLocaleString('en-IN')}</td>
                      <td className="p-2 text-right font-mono text-amber-600">₹{row.pendingHandover.toLocaleString('en-IN')}</td>
                      <td className={`p-2 text-right font-mono font-bold ${row.discrepancy !== 0 ? 'text-rose-600' : ''}`}>₹{row.discrepancy.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs">
            <h4 className="font-bold text-sm mb-3">Delivery Collection Transactions</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-bg)]">
                    <th className="text-left p-2 font-bold">Receipt / Order</th>
                    <th className="text-left p-2 font-bold">Delivery Boy</th>
                    <th className="text-left p-2 font-bold">Shopkeeper</th>
                    <th className="text-left p-2 font-bold">Mode / UTR</th>
                    <th className="text-right p-2 font-bold">Amount</th>
                    <th className="text-left p-2 font-bold">Status</th>
                    <th className="text-left p-2 font-bold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {deliveryCollectionEntries.map((dc) => (
                    <tr key={dc.id} className="border-b border-[var(--erp-border)]">
                      <td className="p-2 font-mono">{dc.receiptNumber || dc.orderNumber}<div className="text-[10px] text-[var(--erp-muted)]">{dc.busyInvoiceNumber || 'Standalone'}</div></td>
                      <td className="p-2">{dc.deliveryBoyName}</td>
                      <td className="p-2 font-semibold">{dc.retailerName}</td>
                      <td className="p-2">{dc.method} {dc.utrRef ? <span className="font-mono text-[10px] text-blue-600">({dc.utrRef})</span> : ''}</td>
                      <td className="p-2 text-right font-mono font-bold">₹{dc.amountCollected.toLocaleString('en-IN')}</td>
                      <td className="p-2">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          dc.verificationStatus === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800'
                          : dc.verificationStatus === 'REVERSED' || dc.verificationStatus === 'REJECTED' ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                        }`}>
                          {dc.verificationStatus || 'PENDING'}
                        </span>
                      </td>
                      <td className="p-2 flex flex-wrap gap-1.5">
                        {(!dc.verificationStatus || dc.verificationStatus === 'PENDING_VERIFICATION') && (
                          <button type="button" onClick={() => void verifyCollectionEntry('DELIVERY', dc.id, 'VERIFY')} className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer">Verify</button>
                        )}
                        {dc.verificationStatus === 'VERIFIED' && !dc.busyReconciled && (
                          <button type="button" onClick={() => setBusyTarget({ sourceType: 'DELIVERY', id: dc.id, receipt: dc.receiptNumber || dc.orderNumber, amount: dc.amountCollected })} className="px-2 py-1 rounded bg-blue-600 text-white text-[10px] font-bold cursor-pointer">Reconcile BUSY</button>
                        )}
                        {dc.verificationStatus !== 'REVERSED' && (
                          <button type="button" onClick={() => setReverseTarget({ sourceType: 'DELIVERY', id: dc.id, receipt: dc.receiptNumber || dc.orderNumber })} className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer">Reverse</button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {deliveryCollectionEntries.length === 0 && (
                    <tr><td colSpan={7} className="p-4 text-center text-[var(--erp-muted)]">No delivery collection entries yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. Cash Handovers */}
      {subView === 'HANDOVERS' && (
        <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs space-y-3">
          <h4 className="font-bold text-sm">Cash Handover Verification & Mismatch Approvals (Cash Only)</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-bg)]">
                  <th className="text-left p-2 font-bold">Handover #</th>
                  <th className="text-left p-2 font-bold">Employee</th>
                  <th className="text-left p-2 font-bold">Date</th>
                  <th className="text-right p-2 font-bold">Expected Cash</th>
                  <th className="text-right p-2 font-bold">Submitted</th>
                  <th className="text-right p-2 font-bold">Received</th>
                  <th className="text-right p-2 font-bold">Difference</th>
                  <th className="text-left p-2 font-bold">Status</th>
                  <th className="text-left p-2 font-bold">Action</th>
                </tr>
              </thead>
              <tbody>
                {cashHandoverRecords.map((ho) => (
                  <tr key={ho.id} className="border-b border-[var(--erp-border)]">
                    <td className="p-2 font-mono font-bold">{ho.handoverNumber}</td>
                    <td className="p-2">{ho.employeeName} <span className="text-[10px] text-[var(--erp-muted)]">({ho.employeeRole})</span></td>
                    <td className="p-2">{ho.handoverDate || ho.date}</td>
                    <td className="p-2 text-right font-mono">₹{ho.expectedCashAmount.toLocaleString('en-IN')}</td>
                    <td className="p-2 text-right font-mono">₹{ho.submittedCashAmount.toLocaleString('en-IN')}</td>
                    <td className="p-2 text-right font-mono">{ho.receivedCashAmount !== undefined ? `₹${ho.receivedCashAmount.toLocaleString('en-IN')}` : '-'}</td>
                    <td className={`p-2 text-right font-mono font-bold ${ho.discrepancyAmount ? 'text-rose-600' : ''}`}>₹{(ho.discrepancyAmount || 0).toLocaleString('en-IN')}</td>
                    <td className="p-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        ho.status === 'VERIFIED' || ho.status === 'CLOSED' ? 'bg-emerald-100 text-emerald-800'
                        : ho.status === 'DIFFERENCE_FOUND' ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                      }`}>
                        {ho.status}
                      </span>
                    </td>
                    <td className="p-2">
                      <button
                        type="button"
                        onClick={() => openHandoverModal(ho)}
                        className="px-2.5 py-1 rounded bg-blue-600 text-white text-[10px] font-bold cursor-pointer"
                      >
                        Receive / Verify
                      </button>
                    </td>
                  </tr>
                ))}
                {cashHandoverRecords.length === 0 && (
                  <tr><td colSpan={9} className="p-4 text-center text-[var(--erp-muted)]">No cash handovers submitted yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Digital / Bank / Cheque Queue */}
      {subView === 'DIGITAL_CHEQUE' && (
        <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs space-y-3">
          <h4 className="font-bold text-sm">UPI / Bank Transfer UTR Verification & Cheque Clearing</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-bg)]">
                  <th className="text-left p-2 font-bold">Source</th>
                  <th className="text-left p-2 font-bold">Collector</th>
                  <th className="text-left p-2 font-bold">Shopkeeper</th>
                  <th className="text-left p-2 font-bold">Mode & Reference</th>
                  <th className="text-right p-2 font-bold">Amount</th>
                  <th className="text-left p-2 font-bold">Status</th>
                  <th className="text-left p-2 font-bold">Verify / Cheque Action</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ...salesmanCollectionEntries
                    .filter((s) => s.mode !== 'CASH')
                    .map((s) => ({ src: 'SALESMAN' as const, id: s.id, receipt: s.receiptNumber, collector: s.salesmanName, shop: s.retailerName, mode: s.mode, ref: s.utrRef || s.chequeNumber, chequeBank: s.chequeBank, chequeDate: s.chequeDate, amount: s.amount, status: s.verificationStatus, chequeStatus: s.chequeStatus })),
                  ...deliveryCollectionEntries
                    .filter((d) => d.method !== 'CASH')
                    .map((d) => ({ src: 'DELIVERY' as const, id: d.id, receipt: d.receiptNumber || d.orderNumber, collector: d.deliveryBoyName, shop: d.retailerName, mode: d.method, ref: d.utrRef || d.chequeNumber, chequeBank: d.chequeBank, chequeDate: d.chequeDate, amount: d.amountCollected, status: d.verificationStatus || 'PENDING', chequeStatus: d.chequeStatus })),
                ].map((row) => (
                  <tr key={`${row.src}-${row.id}`} className="border-b border-[var(--erp-border)]">
                    <td className="p-2 font-mono">{row.src} · {row.receipt}</td>
                    <td className="p-2">{row.collector}</td>
                    <td className="p-2 font-semibold">{row.shop}</td>
                    <td className="p-2">
                      <span className="font-bold">{row.mode}</span>
                      {row.ref && <div className="text-[10px] font-mono text-blue-600">{row.ref}</div>}
                      {row.chequeBank && <div className="text-[10px] text-[var(--erp-muted)]">{row.chequeBank} ({row.chequeDate})</div>}
                    </td>
                    <td className="p-2 text-right font-mono font-bold">₹{row.amount.toLocaleString('en-IN')}</td>
                    <td className="p-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${row.status === 'VERIFIED' ? 'bg-emerald-100 text-emerald-800' : row.status === 'REJECTED' || row.status === 'REVERSED' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>
                        {row.chequeStatus || row.status}
                      </span>
                    </td>
                    <td className="p-2 flex flex-wrap gap-1.5">
                      {row.mode === 'CHEQUE' ? (
                        <>
                          <button type="button" onClick={() => void verifyCollectionEntry(row.src, row.id, 'CLEAR_CHEQUE')} className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer">Mark Cleared</button>
                          <button type="button" onClick={() => void verifyCollectionEntry(row.src, row.id, 'BOUNCE_CHEQUE', 'Cheque bounced')} className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer">Mark Bounced</button>
                        </>
                      ) : (
                        <>
                          <button type="button" onClick={() => void verifyCollectionEntry(row.src, row.id, 'VERIFY')} className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer">Verify</button>
                          <button type="button" onClick={() => void verifyCollectionEntry(row.src, row.id, 'REJECT', 'UTR mismatch')} className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer">Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. Corrections */}
      {subView === 'CORRECTIONS' && (
        <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs space-y-3">
          <h4 className="font-bold text-sm">Collection Correction Request Approvals (Mandatory Reason + Original vs Requested Audit)</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-bg)]">
                  <th className="text-left p-2 font-bold">Receipt</th>
                  <th className="text-left p-2 font-bold">Requested By</th>
                  <th className="text-left p-2 font-bold">Field</th>
                  <th className="text-left p-2 font-bold">Original → Requested</th>
                  <th className="text-left p-2 font-bold">Reason</th>
                  <th className="text-left p-2 font-bold">Status</th>
                  <th className="text-left p-2 font-bold">Action</th>
                </tr>
              </thead>
              <tbody>
                {collectionCorrectionRequests.map((req) => (
                  <tr key={req.id} className="border-b border-[var(--erp-border)]">
                    <td className="p-2 font-mono">{req.sourceType} · {req.receiptNumber || req.collectionEntryId}</td>
                    <td className="p-2">{req.requestedByName} ({req.requestedByRole})</td>
                    <td className="p-2 font-semibold">{req.fieldName}</td>
                    <td className="p-2 font-mono"><span className="text-rose-600">{req.originalValue}</span> → <span className="text-emerald-600 font-bold">{req.newValue}</span></td>
                    <td className="p-2">{req.reason}</td>
                    <td className="p-2"><span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[10px] font-bold">{req.status}</span></td>
                    <td className="p-2 flex gap-1.5">
                      {req.status === 'PENDING' && (
                        <>
                          <button type="button" onClick={() => void resolveCollectionCorrection(req.id, 'APPROVE')} className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"><CheckCircle2 className="w-3 h-3" /> Approve</button>
                          <button type="button" onClick={() => void resolveCollectionCorrection(req.id, 'REJECT')} className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"><XCircle className="w-3 h-3" /> Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {collectionCorrectionRequests.length === 0 && (
                  <tr><td colSpan={7} className="p-4 text-center text-[var(--erp-muted)]">No collection correction requests.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. BUSY Reconciliation & Audit */}
      {subView === 'RECONCILE_AUDIT' && (
        <div className="space-y-4">
          <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs">
            <h4 className="font-bold text-sm mb-3">BUSY Voucher Reconciliation History ({busyReconciliationRecords.length})</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-bg)]">
                    <th className="text-left p-2 font-bold">BUSY Voucher #</th>
                    <th className="text-left p-2 font-bold">ERP Receipt</th>
                    <th className="text-left p-2 font-bold">Shopkeeper</th>
                    <th className="text-right p-2 font-bold">Amount</th>
                    <th className="text-left p-2 font-bold">Entry Date</th>
                    <th className="text-left p-2 font-bold">Reconciled By</th>
                  </tr>
                </thead>
                <tbody>
                  {busyReconciliationRecords.map((br) => (
                    <tr key={br.id} className="border-b border-[var(--erp-border)]">
                      <td className="p-2 font-mono font-bold text-emerald-600">{br.busyVoucherNumber}</td>
                      <td className="p-2 font-mono">{br.receiptNumber} ({br.sourceType})</td>
                      <td className="p-2 font-semibold">{br.retailerName}</td>
                      <td className="p-2 text-right font-mono font-bold">₹{br.amount.toLocaleString('en-IN')}</td>
                      <td className="p-2">{br.busyEntryDate}</td>
                      <td className="p-2">{br.reconciledByName}</td>
                    </tr>
                  ))}
                  {busyReconciliationRecords.length === 0 && (
                    <tr><td colSpan={6} className="p-4 text-center text-[var(--erp-muted)]">No BUSY reconciliation records yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs">
            <h4 className="font-bold text-sm mb-3">Collection & Visibility Audit Trail</h4>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {relevantAuditLogs.slice(0, 40).map((log) => (
                <div key={log.id} className="p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-xs flex items-start justify-between gap-3">
                  <div>
                    <div className="font-bold">{log.targetTitle}</div>
                    <div className="text-[11px] text-[var(--erp-muted)]">{log.description}</div>
                  </div>
                  <div className="text-right shrink-0 text-[10px] text-[var(--erp-muted)]">
                    <div className="font-bold text-[var(--erp-text)]">{log.actorName} ({log.actorRole})</div>
                    <div>{new Date(log.timestamp).toLocaleString('en-IN')}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 7. Employee Collection Permissions */}
      {subView === 'PERMISSIONS' && (
        <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs space-y-3">
          <h4 className="font-bold text-sm">Enable / Disable Payment Collection Rights</h4>
          <p className="text-xs text-[var(--erp-muted)]">
            Salesman, Delivery Boy और Biller के Payment Collection अधिकार तुरंत Enable या Disable करें।
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {users
              .filter((u) => ['SALESMAN', 'DELIVERY_BOY', 'BILLER'].includes(u.role))
              .map((u) => {
                const enabled =
                  u.role === 'SALESMAN'
                    ? companySettings.rolePermissions?.salesmanCanCollectCash !== false
                    : u.role === 'DELIVERY_BOY'
                    ? companySettings.rolePermissions?.deliveryCanCollectPayment !== false
                    : u.billerPermissions?.paymentCollectionEntry !== false;
                return (
                  <div key={u.id} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-xs">{u.name}</div>
                      <div className="text-[10px] text-[var(--erp-muted)]">{u.role} · {u.employeeId || u.id}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggleEmployeeCollectionPermission(u.id, !enabled)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                        enabled ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                      }`}
                    >
                      {enabled ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                      {enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Modals */}
      {activeHandover && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[var(--erp-surface)] rounded-2xl max-w-md w-full p-5 space-y-4 border border-[var(--erp-border)]">
            <h4 className="font-bold text-base">Verify Cash Handover · {activeHandover.handoverNumber}</h4>
            <div className="text-xs space-y-1 bg-[var(--erp-bg)] p-3 rounded-xl">
              <div>Employee: <strong>{activeHandover.employeeName}</strong></div>
              <div>Expected System Cash: <strong>₹{activeHandover.expectedCashAmount}</strong></div>
              <div>Submitted Claimed Cash: <strong>₹{activeHandover.submittedCashAmount}</strong></div>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Actual Cash Received (₹)</label>
              <input type="number" value={receivedCashInput} onChange={(e) => setReceivedCashInput(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Discrepancy / Verification Note (Mandatory if Difference)</label>
              <input type="text" value={discrepancyReasonInput} onChange={(e) => setDiscrepancyReasonInput(e.target.value)} placeholder="e.g. Verified full cash or Short ₹200 due to..." className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-xs" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActiveHandover(null)} className="px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer">Cancel</button>
              <button type="button" onClick={() => void handleConfirmHandover('CLOSED')} className="px-3 py-2 rounded-xl bg-slate-700 text-white text-xs font-bold cursor-pointer">Close Settlement</button>
              <button type="button" onClick={() => void handleConfirmHandover()} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer">Confirm Receipt</button>
            </div>
          </div>
        </div>
      )}

      {reverseTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[var(--erp-surface)] rounded-2xl max-w-md w-full p-5 space-y-4 border border-[var(--erp-border)]">
            <h4 className="font-bold text-base flex items-center gap-2 text-rose-600"><ShieldAlert className="w-5 h-5" /> Reverse Collection · {reverseTarget.receipt}</h4>
            <p className="text-xs text-[var(--erp-muted)]">यह रिकॉर्ड सिस्टम से डिलीट नहीं होगा बल्कि REVERSED चिह्नित होकर ऑडिट लॉग में दर्ज होगा।</p>
            <input type="text" value={reverseReason} onChange={(e) => setReverseReason(e.target.value)} placeholder="Mandatory reversal reason..." className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-xs" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReverseTarget(null)} className="px-3 py-2 rounded-xl border text-xs cursor-pointer">Cancel</button>
              <button type="button" onClick={() => void handleConfirmReverse()} className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer">Confirm Reversal</button>
            </div>
          </div>
        </div>
      )}

      {busyTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[var(--erp-surface)] rounded-2xl max-w-md w-full p-5 space-y-4 border border-[var(--erp-border)]">
            <h4 className="font-bold text-base">Reconcile in BUSY · {busyTarget.receipt} (₹{busyTarget.amount})</h4>
            <input type="text" value={busyVoucherNo} onChange={(e) => setBusyVoucherNo(e.target.value)} placeholder="BUSY Receipt Voucher No (e.g. RCPT-2026-104)" className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-xs" />
            <input type="date" value={busyEntryDate} onChange={(e) => setBusyEntryDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-xs" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setBusyTarget(null)} className="px-3 py-2 rounded-xl border text-xs cursor-pointer">Cancel</button>
              <button type="button" onClick={() => void handleConfirmBusy()} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer">Save BUSY Sync</button>
            </div>
          </div>
        </div>
      )}

      {allocTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[var(--erp-surface)] rounded-2xl max-w-lg w-full p-5 space-y-4 border border-[var(--erp-border)]">
            <h4 className="font-bold text-base">Multi-Invoice Allocation · {allocTarget.receipt} (Max ₹{allocTarget.amount})</h4>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {allocRows.map((row, i) => (
                <div key={i} className="grid grid-cols-2 gap-2">
                  <input type="text" value={row.invoiceNumber} onChange={(e) => { const n = [...allocRows]; n[i].invoiceNumber = e.target.value; setAllocRows(n); }} placeholder="BUSY Invoice No" className="px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-bg)] text-xs" />
                  <input type="number" value={row.amount} onChange={(e) => { const n = [...allocRows]; n[i].amount = e.target.value; setAllocRows(n); }} placeholder="Amount ₹" className="px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-bg)] text-xs font-mono" />
                </div>
              ))}
              <button type="button" onClick={() => setAllocRows((p) => [...p, { orderId: '', invoiceNumber: '', amount: '' }])} className="text-xs text-blue-600 font-bold cursor-pointer">+ Add Invoice Line</button>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAllocTarget(null)} className="px-3 py-2 rounded-xl border text-xs cursor-pointer">Cancel</button>
              <button type="button" onClick={() => void handleConfirmAlloc()} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer">Save Allocation</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
