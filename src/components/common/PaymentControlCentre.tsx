import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import {
  FileSpreadsheet,
  FileText,
  Printer,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Search,
  RefreshCw,
  Layers,
  Receipt,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PaymentAllocationItem, PaymentCollection, isAdminRole } from '../../types';
import { PaymentReceiptModal } from './PaymentReceiptModal';

type ControlTabKey =
  | 'ALL'
  | 'UNDER_VERIFICATION'
  | 'SUCCESS_UNDER_VERIFICATION'
  | 'OVERDUE_24H'
  | 'VERIFIED'
  | 'PENDING_CLOSING'
  | 'HARD_COPY'
  | 'SYSTEM_RECEIPT'
  | 'DYNAMIC_QR'
  | 'ALTERNATE_PHONE'
  | 'PARTIAL_ALLOCATED'
  | 'REJECTED'
  | 'FAILED'
  | 'REVERSED';

type ReportTypeKey =
  | 'shopkeeperWiseOutstanding'
  | 'pendingVerificationPayments'
  | 'overdue24HourVerification'
  | 'verifiedPaymentReceipts'
  | 'salesmanDailyCashClosing'
  | 'salesmanDynamicQrCollections'
  | 'hardCopyReceiptRegister'
  | 'alternatePhonePaymentLog'
  | 'gatewayPaymentLog'
  | 'disputedRejectedFailedPayments';

const REPORT_DEFS: Array<{ key: ReportTypeKey; label: string; description: string }> = [
  { key: 'shopkeeperWiseOutstanding', label: '1. Shopkeeper-wise Outstanding Report', description: 'Opening Balance + Verified Dues - Verified Payments' },
  { key: 'pendingVerificationPayments', label: '2. Pending Verification Payments', description: 'All payments awaiting Biller/Admin verification' },
  { key: 'overdue24HourVerification', label: '3. Overdue >24h Verification SLA', description: 'Submissions crossing 24-hour verification window' },
  { key: 'verifiedPaymentReceipts', label: '4. Verified Payment Receipts Register', description: 'Confirmed receipts with MI/RCPT numbers' },
  { key: 'salesmanDailyCashClosing', label: '5. Salesman Daily Cash Closing Report', description: 'Cash vs Online closing submissions & variances' },
  { key: 'salesmanDynamicQrCollections', label: '6. Salesman Dynamic QR Collections', description: 'Dynamic QR intents, paid receipts & invalidated QRs' },
  { key: 'hardCopyReceiptRegister', label: '7. Hard Copy Manual Receipt Register', description: 'Receipt book numbers, hard receipt numbers & duplicate flags' },
  { key: 'alternatePhonePaymentLog', label: '8. Alternate Phone Payments Log', description: 'Third-party / non-registered phone submissions' },
  { key: 'gatewayPaymentLog', label: '9. Gateway Event & Webhook Log', description: 'Merchant gateway orders, callbacks & HMAC logs' },
  { key: 'disputedRejectedFailedPayments', label: '10. Disputed, Rejected & Reversed Payments', description: 'Voided, rejected, failed and reversed transactions' },
];

const TAB_DEFS: Array<{ key: ControlTabKey; label: string }> = [
  { key: 'ALL', label: 'All Payments' },
  { key: 'UNDER_VERIFICATION', label: 'Under Verification' },
  { key: 'SUCCESS_UNDER_VERIFICATION', label: 'Gateway Under Verify' },
  { key: 'OVERDUE_24H', label: '>24h Overdue' },
  { key: 'VERIFIED', label: 'Verified' },
  { key: 'PENDING_CLOSING', label: 'Pending Closing' },
  { key: 'HARD_COPY', label: 'Hard Copy' },
  { key: 'SYSTEM_RECEIPT', label: 'System MI/SC' },
  { key: 'DYNAMIC_QR', label: 'Dynamic QR' },
  { key: 'ALTERNATE_PHONE', label: 'Alt Phone' },
  { key: 'PARTIAL_ALLOCATED', label: 'Allocated / Multi-Bill' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'FAILED', label: 'Failed' },
  { key: 'REVERSED', label: 'Reversed' },
];

const fmtInr = (val?: number) =>
  `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const PaymentControlCentre: React.FC = () => {
  const {
    currentUser,
    payments,
    retailers,
    users,
    orders,
    employeeCollectionClosings,
    dynamicQrIntents,
    paymentGatewayLogs,
    verifyPaymentAction,
    allocatePaymentInvoices,
    fetchCollectionControlReport,
  } = useApp();

  const [activeTab, setActiveTab] = useState<ControlTabKey>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [retailerId, setRetailerId] = useState('');
  const [salesmanId, setSalesmanId] = useState('');
  const [modeFilter, setModeFilter] = useState('');
  const [receiptSourceFilter, setReceiptSourceFilter] = useState('');
  const [alternatePhoneOnly, setAlternatePhoneOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [reportData, setReportData] = useState<Record<string, unknown> | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [selectedReportKey, setSelectedReportKey] = useState<ReportTypeKey>('shopkeeperWiseOutstanding');
  const [receiptModalPayment, setReceiptModalPayment] = useState<PaymentCollection | null>(null);
  const [allocatingPayment, setAllocatingPayment] = useState<PaymentCollection | null>(null);
  const [allocationDraft, setAllocationDraft] = useState<Record<string, number>>({});
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const salesmen = useMemo(() => users.filter((u) => u.role === 'SALESMAN'), [users]);

  const loadReportData = async () => {
    setLoadingReport(true);
    const data = await fetchCollectionControlReport({
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      retailerId: retailerId || undefined,
      salesmanId: salesmanId || undefined,
      mode: modeFilter || undefined,
      receiptSourceType: receiptSourceFilter || undefined,
      alternatePhoneOnly: alternatePhoneOnly || undefined,
    });
    if (data) setReportData(data);
    setLoadingReport(false);
  };

  useEffect(() => {
    void loadReportData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate, toDate, retailerId, salesmanId, modeFilter, receiptSourceFilter, alternatePhoneOnly, payments.length, employeeCollectionClosings.length]);

  const nowMs = Date.now();
  const isOverdue24h = (p: PaymentCollection) => {
    const st = String(p.verificationStatus || p.status || '').toUpperCase();
    if (!['UNDER_VERIFICATION', 'SUCCESS_UNDER_VERIFICATION', 'PENDING_APPROVAL', 'INFO_REQUESTED', 'CLARIFICATION_REQUESTED'].includes(st)) {
      return false;
    }
    const dueMs = p.verificationDueAt ? new Date(p.verificationDueAt).getTime() : new Date(p.timestamp).getTime() + 24 * 3600 * 1000;
    return Number.isFinite(dueMs) && nowMs > dueMs;
  };

  // Compute live 15 KPI cards from report summary or local state
  const kpi = useMemo(() => {
    const summary = (reportData?.summary || {}) as Record<string, number>;
    const verifiedList = payments.filter((p) => (p.verificationStatus || p.status) === 'VERIFIED');
    const underVerifyList = payments.filter((p) =>
      ['UNDER_VERIFICATION', 'PENDING_APPROVAL', 'INFO_REQUESTED', 'CLARIFICATION_REQUESTED'].includes(
        String(p.verificationStatus || p.status)
      )
    );
    const gatewayPendingList = payments.filter((p) => p.verificationStatus === 'SUCCESS_UNDER_VERIFICATION');
    const overdueList = payments.filter(isOverdue24h);
    const pendingClosingList = payments.filter((p) => p.verificationStatus === 'PENDING_CLOSING');
    const hardCopyList = payments.filter((p) => p.receiptSourceType === 'HARD_COPY');
    const systemScList = payments.filter((p) => Boolean(p.systemCollectionReceiptNumber));
    const dynQrVerifiedList = payments.filter((p) => Boolean(p.dynamicQrIntentId) && (p.verificationStatus || p.status) === 'VERIFIED');
    const altPhoneList = payments.filter((p) => Boolean(p.submittedFromAlternatePhone));
    const disputedList = payments.filter((p) =>
      ['REJECTED', 'FAILED', 'REVERSED', 'REFUNDED'].includes(String(p.verificationStatus || p.status))
    );
    const pendingClosingsCount = employeeCollectionClosings.filter((c) =>
      ['SUBMITTED_BY_SALESMAN', 'PENDING_BILLER_VERIFICATION', 'DISCREPANCY_FOUND', 'PARTIALLY_VERIFIED'].includes(c.status)
    ).length;
    const totalOutstanding = retailers.reduce((s, r) => s + Number(r.currentDue || 0), 0);

    return {
      totalCount: summary.totalCount ?? payments.length,
      totalAmount: summary.totalAmount ?? payments.reduce((s, p) => s + Number(p.amount || 0), 0),
      verifiedAmount: summary.verifiedAmount ?? verifiedList.reduce((s, p) => s + Number(p.amount || 0), 0),
      verifiedCount: summary.verifiedCount ?? verifiedList.length,
      underVerificationAmount: summary.underVerificationAmount ?? underVerifyList.reduce((s, p) => s + Number(p.amount || 0), 0),
      underVerificationCount: summary.underVerificationCount ?? underVerifyList.length,
      gatewaySuccessUnderVerifyAmount: gatewayPendingList.reduce((s, p) => s + Number(p.amount || 0), 0),
      overdue24hCount: summary.overdueCount ?? overdueList.length,
      overdue24hAmount: summary.overdueAmount ?? overdueList.reduce((s, p) => s + Number(p.amount || 0), 0),
      pendingClosingAmount: summary.pendingClosingAmount ?? pendingClosingList.reduce((s, p) => s + Number(p.amount || 0), 0),
      hardCopyCount: summary.hardCopyCount ?? hardCopyList.length,
      systemReceiptCount: systemScList.length,
      dynamicQrVerifiedAmount: dynQrVerifiedList.reduce((s, p) => s + Number(p.amount || 0), 0),
      alternatePhoneCount: summary.alternatePhoneCount ?? altPhoneList.length,
      disputedAmount: disputedList.reduce((s, p) => s + Number(p.amount || 0), 0),
      pendingClosingsCount,
      totalOutstanding,
    };
  }, [reportData, payments, employeeCollectionClosings, retailers]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments.filter((p) => {
      const st = String(p.verificationStatus || p.status || '').toUpperCase();
      if (activeTab === 'UNDER_VERIFICATION' && !['UNDER_VERIFICATION', 'PENDING_APPROVAL', 'INFO_REQUESTED', 'CLARIFICATION_REQUESTED'].includes(st)) return false;
      if (activeTab === 'SUCCESS_UNDER_VERIFICATION' && st !== 'SUCCESS_UNDER_VERIFICATION') return false;
      if (activeTab === 'OVERDUE_24H' && !isOverdue24h(p)) return false;
      if (activeTab === 'VERIFIED' && st !== 'VERIFIED') return false;
      if (activeTab === 'PENDING_CLOSING' && st !== 'PENDING_CLOSING') return false;
      if (activeTab === 'HARD_COPY' && p.receiptSourceType !== 'HARD_COPY') return false;
      if (activeTab === 'SYSTEM_RECEIPT' && !p.systemCollectionReceiptNumber) return false;
      if (activeTab === 'DYNAMIC_QR' && !p.dynamicQrIntentId) return false;
      if (activeTab === 'ALTERNATE_PHONE' && !p.submittedFromAlternatePhone) return false;
      if (activeTab === 'PARTIAL_ALLOCATED' && !(p.allocatedInvoices && p.allocatedInvoices.length > 0)) return false;
      if (activeTab === 'REJECTED' && st !== 'REJECTED') return false;
      if (activeTab === 'FAILED' && st !== 'FAILED') return false;
      if (activeTab === 'REVERSED' && !['REVERSED', 'REFUNDED'].includes(st)) return false;

      if (fromDate && (p.paymentDate || p.timestamp.slice(0, 10)) < fromDate) return false;
      if (toDate && (p.paymentDate || p.timestamp.slice(0, 10)) > toDate) return false;
      if (retailerId && p.retailerId !== retailerId) return false;
      if (salesmanId && p.collectorId !== salesmanId) return false;
      if (modeFilter && p.mode !== modeFilter) return false;
      if (receiptSourceFilter && (p.receiptSourceType || 'SYSTEM') !== receiptSourceFilter) return false;
      if (alternatePhoneOnly && !p.submittedFromAlternatePhone) return false;
      if (q) {
        const hay = `${p.receiptNumber} ${p.systemCollectionReceiptNumber || ''} ${p.hardReceiptNumber || ''} ${p.retailerName} ${p.collectorName} ${p.upiTxnId || ''} ${p.payerPhone || ''} ${p.payerName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payments, activeTab, fromDate, toDate, retailerId, salesmanId, modeFilter, receiptSourceFilter, alternatePhoneOnly, searchQuery]);

  // Build tabular rows for whichever of the 10 named reports is selected
  const selectedReportRows = useMemo((): Array<Record<string, string | number>> => {
    const reportsObj = (reportData?.reports || {}) as Record<string, unknown[]>;
    if (selectedReportKey === 'shopkeeperWiseOutstanding') {
      const apiRows = reportsObj.shopkeeperWiseOutstanding as Array<Record<string, unknown>> | undefined;
      if (apiRows && apiRows.length > 0) {
        return apiRows.map((r) => ({
          Shop: String(r.shopName || ''),
          Village: String(r.village || ''),
          Opening: Number(r.openingBalance || 0),
          VerifiedDues: Number(r.verifiedInvoiceDues || 0),
          VerifiedPaid: Number(r.verifiedPaymentsTotal || 0),
          UnderVerification: Number(r.pendingVerificationAmount || 0),
          CurrentOutstanding: Number(r.currentOutstanding || 0),
        }));
      }
      return retailers.map((r) => ({
        Shop: r.shopName,
        Village: r.village,
        Opening: Number(r.openingBalance || 0),
        CurrentOutstanding: Number(r.currentDue || 0),
      }));
    }
    if (selectedReportKey === 'salesmanDailyCashClosing') {
      return employeeCollectionClosings.map((c) => ({
        Date: c.closingDate,
        Employee: c.employeeName,
        CashExpected: c.cashTotal,
        CashSubmitted: c.cashSubmitted ?? c.cashTotal,
        OnlineTotal: Number(c.upiTotal || 0) + Number(c.bankTransferTotal || 0) + Number(c.chequeTotal || 0),
        TotalCollected: c.totalCollected,
        Status: c.status,
      }));
    }
    if (selectedReportKey === 'salesmanDynamicQrCollections') {
      return dynamicQrIntents.map((q) => ({
        IntentCode: q.intentCode,
        Date: q.createdAt.slice(0, 10),
        Salesman: q.salesmanName || q.salesmanId,
        Shopkeeper: q.retailerName || q.retailerId,
        Amount: q.amount,
        Status: q.status,
        Receipt: q.finalReceiptNumber || '—',
      }));
    }
    if (selectedReportKey === 'gatewayPaymentLog') {
      return paymentGatewayLogs.map((l) => ({
        Time: l.createdAt.slice(0, 19).replace('T', ' '),
        Provider: l.provider,
        Event: l.eventType,
        GatewayOrder: l.gatewayOrderId || '—',
        Amount: l.amount,
        Status: l.status,
        HMACVerified: l.signatureVerified ? 'YES' : 'NO',
      }));
    }

    let subset = payments;
    if (selectedReportKey === 'pendingVerificationPayments') {
      subset = payments.filter((p) => ['UNDER_VERIFICATION', 'SUCCESS_UNDER_VERIFICATION', 'PENDING_APPROVAL', 'INFO_REQUESTED'].includes(String(p.verificationStatus || p.status)));
    } else if (selectedReportKey === 'overdue24HourVerification') {
      subset = payments.filter(isOverdue24h);
    } else if (selectedReportKey === 'verifiedPaymentReceipts') {
      subset = payments.filter((p) => (p.verificationStatus || p.status) === 'VERIFIED');
    } else if (selectedReportKey === 'hardCopyReceiptRegister') {
      subset = payments.filter((p) => p.receiptSourceType === 'HARD_COPY');
    } else if (selectedReportKey === 'alternatePhonePaymentLog') {
      subset = payments.filter((p) => Boolean(p.submittedFromAlternatePhone));
    } else if (selectedReportKey === 'disputedRejectedFailedPayments') {
      subset = payments.filter((p) => ['REJECTED', 'FAILED', 'REVERSED', 'REFUNDED'].includes(String(p.verificationStatus || p.status)));
    }

    return subset.map((p) => ({
      ReceiptNo: p.receiptNumber,
      Date: p.paymentDate || p.timestamp.slice(0, 10),
      Shopkeeper: p.retailerName,
      Collector: `${p.collectorName} (${p.collectedByRole})`,
      Mode: p.mode,
      RefOrHardCopy: p.hardReceiptNumber || p.upiTxnId || p.chequeNumber || '—',
      PayerPhone: p.submittedFromAlternatePhone ? `${p.payerName || ''} ${p.payerPhone || ''}`.trim() : 'Registered',
      Amount: p.amount,
      Status: p.verificationStatus || p.status,
    }));
  }, [selectedReportKey, reportData, retailers, employeeCollectionClosings, dynamicQrIntents, paymentGatewayLogs, payments]);

  const handleExportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(selectedReportRows.length ? selectedReportRows : [{ Info: 'No records matching filter' }]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    XLSX.writeFile(wb, `Monika_${selectedReportKey}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleExportPdf = () => {
    const def = REPORT_DEFS.find((d) => d.key === selectedReportKey);
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`MONIKA INDUSTRIES — ${def?.label || selectedReportKey}`, 14, 15);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`Generated: ${new Date().toLocaleString('en-IN')} · Sojat City`, 14, 21);

    const rows = selectedReportRows;
    if (rows.length === 0) {
      doc.text('No records matching active filters.', 14, 32);
      doc.save(`Monika_${selectedReportKey}.pdf`);
      return;
    }
    const headers = Object.keys(rows[0]);
    const colW = Math.floor(268 / Math.max(headers.length, 1));
    let y = 28;
    doc.setFillColor(241, 245, 249);
    doc.rect(14, y - 4, 268, 7, 'F');
    doc.setFont('helvetica', 'bold');
    headers.forEach((h, i) => doc.text(String(h).slice(0, 18), 16 + i * colW, y + 0.5));
    y += 7;
    doc.setFont('helvetica', 'normal');
    rows.slice(0, 45).forEach((row) => {
      if (y > 192) {
        doc.addPage();
        y = 16;
      }
      headers.forEach((h, i) => {
        doc.text(String(row[h] ?? '—').slice(0, 22), 16 + i * colW, y);
      });
      y += 6;
    });
    doc.save(`Monika_${selectedReportKey}_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleVerifyDecision = async (p: PaymentCollection, action: 'VERIFY' | 'REJECT' | 'REQUEST_INFO') => {
    let remarks = '';
    if (action === 'REJECT' || action === 'REQUEST_INFO') {
      remarks = window.prompt(
        action === 'REJECT' ? 'Enter mandatory rejection reason:' : 'Specify clarification / proof required from payer:'
      ) || '';
      if (!remarks.trim()) return;
    }
    setActionBusyId(p.id);
    const res = await verifyPaymentAction(p.id, action, remarks);
    setActionBusyId(null);
    if (res.success) {
      setBannerMsg({ type: 'ok', text: `Payment ${p.receiptNumber} updated (${action}).` });
      void loadReportData();
    } else {
      setBannerMsg({ type: 'err', text: res.error || 'Action failed' });
    }
  };

  const openAllocationModal = (p: PaymentCollection) => {
    const initial: Record<string, number> = {};
    (p.allocatedInvoices || []).forEach((a) => {
      if (a.orderId) initial[a.orderId] = a.amount;
    });
    setAllocationDraft(initial);
    setAllocatingPayment(p);
  };

  const saveAllocation = async () => {
    if (!allocatingPayment) return;
    const items: PaymentAllocationItem[] = [];
    const shopOrders = orders.filter((o) => o.retailerId === allocatingPayment.retailerId && o.status !== 'CANCELLED');
    for (const o of shopOrders) {
      const amt = Number(allocationDraft[o.id] || 0);
      if (amt > 0) {
        items.push({
          orderId: o.id,
          orderNumber: o.orderNumber,
          invoiceNumber: o.busyInvoiceNumber || o.orderNumber,
          amount: amt,
        });
      }
    }
    const res = await allocatePaymentInvoices(allocatingPayment.id, items, 'Allocated from Control Centre');
    if (res.success) {
      setBannerMsg({ type: 'ok', text: `Invoice allocation saved for ${allocatingPayment.receiptNumber}.` });
      setAllocatingPayment(null);
      void loadReportData();
    } else {
      setBannerMsg({ type: 'err', text: res.error || 'Allocation failed' });
    }
  };

  const statusLabel = (p: PaymentCollection) => {
    const st = String(p.verificationStatus || p.status || 'UNDER_VERIFICATION').toUpperCase();
    if (st === 'VERIFIED') return { text: 'VERIFIED', cls: 'text-emerald-700 bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800' };
    if (st === 'SUCCESS_UNDER_VERIFICATION') return { text: 'GATEWAY · UNDER VERIFY', cls: 'text-amber-800 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800' };
    if (st === 'PENDING_CLOSING') return { text: 'PENDING CLOSING', cls: 'text-blue-800 bg-blue-50 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800' };
    if (['REJECTED', 'FAILED', 'REVERSED', 'REFUNDED'].includes(st)) return { text: st, cls: 'text-red-700 bg-red-50 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800' };
    return { text: st.replace(/_/g, ' '), cls: 'text-amber-800 bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800' };
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="mi-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 mi-no-print">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#13A89E]">
            <ShieldCheck className="w-4 h-4" />
            <span>Payment &amp; Collection Control Centre</span>
            <span aria-hidden="true">·</span>
            <span>{isAdminRole(currentUser.role) ? 'Admin Authority' : 'Biller Desk'}</span>
          </div>
          <h2 className="text-xl font-bold mt-1">Financial Verification, 24h SLA Monitor &amp; 10 Exportable Reports</h2>
          <p className="text-xs text-[var(--erp-muted)] mt-0.5">
            Strict Ledger Policy: Shopkeeper Current Outstanding decreases strictly when payments reach VERIFIED status.
          </p>
        </div>
        <button
          type="button"
          onClick={loadReportData}
          disabled={loadingReport}
          className="mi-btn-outline px-3.5 py-2 text-xs flex items-center gap-1.5 self-start whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingReport ? 'animate-spin' : ''}`} />
          Refresh Analytics
        </button>
      </div>

      {bannerMsg && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between mi-no-print ${
            bannerMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
          }`}
        >
          <span>{bannerMsg.text}</span>
          <button type="button" onClick={() => setBannerMsg(null)} className="font-bold cursor-pointer">✕</button>
        </div>
      )}

      {/* 15 Live KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mi-no-print">
        {[
          { label: 'Total Submitted Count', val: String(kpi.totalCount), sub: fmtInr(kpi.totalAmount) },
          { label: 'Verified Payments', val: fmtInr(kpi.verifiedAmount), sub: `${kpi.verifiedCount} receipts` },
          { label: 'Under Verification', val: fmtInr(kpi.underVerificationAmount), sub: `${kpi.underVerificationCount} awaiting` },
          { label: 'Gateway Under Verify', val: fmtInr(kpi.gatewaySuccessUnderVerifyAmount), sub: '24h SLA tracked' },
          { label: 'Overdue >24h Count', val: String(kpi.overdue24hCount), sub: 'Escalate immediately', warn: kpi.overdue24hCount > 0 },
          { label: 'Overdue >24h Amount', val: fmtInr(kpi.overdue24hAmount), sub: 'Past SLA window', warn: kpi.overdue24hAmount > 0 },
          { label: 'Cash Pending Closing', val: fmtInr(kpi.pendingClosingAmount), sub: 'Not yet handed over' },
          { label: 'Hard Copy Receipts', val: String(kpi.hardCopyCount), sub: 'Physical receipt books' },
          { label: 'System MI/SC Receipts', val: String(kpi.systemReceiptCount), sub: 'Sequential field receipts' },
          { label: 'Dynamic QR Verified', val: fmtInr(kpi.dynamicQrVerifiedAmount), sub: 'Webhook settled' },
          { label: 'Alternate Phone Logs', val: String(kpi.alternatePhoneCount), sub: 'Third-party payers' },
          { label: 'Disputed / Rejected', val: fmtInr(kpi.disputedAmount), sub: 'Void / Failed / Reversed' },
          { label: 'Pending Daily Closings', val: String(kpi.pendingClosingsCount), sub: 'Employee closings open' },
          { label: 'Gateway Webhook Events', val: String(paymentGatewayLogs.length), sub: 'Audited events' },
          { label: 'Active Ledger Outstanding', val: fmtInr(kpi.totalOutstanding), sub: 'Across all shops' },
        ].map((card) => (
          <div
            key={card.label}
            className={`mi-card p-3.5 ${card.warn ? 'border-red-300 dark:border-red-800' : ''}`}
          >
            <div className="text-[11px] text-[var(--erp-muted)] truncate">{card.label}</div>
            <div className={`text-base font-bold mt-1 tabular-nums ${card.warn ? 'text-red-600' : 'text-[var(--erp-text)]'}`}>
              {card.val}
            </div>
            <div className="text-[11px] text-[var(--erp-muted)] mt-0.5 truncate">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* 8 Filter Controls + 14 Category Tabs */}
      <div className="mi-card p-4 space-y-4 mi-no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[var(--erp-muted)] mb-1">From Date</label>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="mi-input w-full" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--erp-muted)] mb-1">To Date</label>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="mi-input w-full" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--erp-muted)] mb-1">Shopkeeper</label>
            <select value={retailerId} onChange={(e) => setRetailerId(e.target.value)} className="mi-input w-full">
              <option value="">All Shopkeepers</option>
              {retailers.map((r) => (
                <option key={r.id} value={r.id}>{r.shopName} ({r.village})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--erp-muted)] mb-1">Salesman / Collector</label>
            <select value={salesmanId} onChange={(e) => setSalesmanId(e.target.value)} className="mi-input w-full">
              <option value="">All Collectors</option>
              {salesmen.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.employeeId || s.role})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--erp-muted)] mb-1">Payment Mode</label>
            <select value={modeFilter} onChange={(e) => setModeFilter(e.target.value)} className="mi-input w-full">
              <option value="">All Modes</option>
              {['CASH', 'UPI', 'PHONEPE_QR', 'GPAY', 'BANK_TRANSFER', 'NETBANKING', 'CARD', 'CHEQUE'].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--erp-muted)] mb-1">Receipt Source Type</label>
            <select value={receiptSourceFilter} onChange={(e) => setReceiptSourceFilter(e.target.value)} className="mi-input w-full">
              <option value="">All Receipt Sources</option>
              <option value="SYSTEM">System Sequential (MI/RCPT &amp; MI/SC)</option>
              <option value="HARD_COPY">Hard Copy Receipt Book</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--erp-muted)] mb-1">Search Receipt / UTR / Shop</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Receipt #, UTR, Payer..."
                className="mi-input w-full pl-8"
              />
            </div>
          </div>
          <div className="flex items-end pb-1">
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer select-none">
              <input
                type="checkbox"
                checked={alternatePhoneOnly}
                onChange={(e) => setAlternatePhoneOnly(e.target.checked)}
                className="w-4 h-4 accent-[#13A89E]"
              />
              Alternate Phone Payments Only
            </label>
          </div>
        </div>

        {/* 14 Category Tabs */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--erp-border)]">
          {TAB_DEFS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                activeTab === tab.key
                  ? 'bg-[#142B3B] text-white'
                  : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] hover:bg-[var(--erp-border)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Payments Verification & Control Table */}
        <div className="erp-table-wrap">
          <table className="w-full mi-table text-xs">
            <thead>
              <tr>
                <th>Receipt # &amp; Date</th>
                <th>Shopkeeper</th>
                <th>Collector &amp; Source</th>
                <th>Mode / UTR / Payer</th>
                <th className="text-right">Amount</th>
                <th>Status &amp; 24h SLA</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-[var(--erp-muted)]">
                    No payment records match the selected view and filters.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p) => {
                  const st = statusLabel(p);
                  const overdue = isOverdue24h(p);
                  const canDecide = !['VERIFIED', 'REJECTED', 'FAILED', 'REVERSED', 'REFUNDED', 'PENDING_CLOSING'].includes(
                    String(p.verificationStatus || p.status).toUpperCase()
                  );
                  return (
                    <tr key={p.id} className="hover:bg-[var(--erp-surface-2)]/50">
                      <td className="tabular-nums">
                        <div className="font-mono font-bold text-[var(--erp-text)]">{p.receiptNumber}</div>
                        <div className="text-[11px] text-[var(--erp-muted)]">{fmtDate(p.paymentDate || p.timestamp)}</div>
                        {p.systemCollectionReceiptNumber && p.systemCollectionReceiptNumber !== p.receiptNumber && (
                          <div className="text-[11px] font-mono text-[#13A89E]">{p.systemCollectionReceiptNumber}</div>
                        )}
                      </td>
                      <td>
                        <div className="font-semibold text-[var(--erp-text)]">{p.retailerName}</div>
                        <div className="text-[11px] text-[var(--erp-muted)]">{p.village}</div>
                      </td>
                      <td>
                        <div className="font-medium">{p.collectorName}</div>
                        <div className="text-[11px] text-[var(--erp-muted)]">
                          {p.collectedByRole}
                          {p.receiptSourceType === 'HARD_COPY' ? ` · Hard #${p.hardReceiptNumber || '—'}` : ''}
                        </div>
                      </td>
                      <td>
                        <div className="font-medium">
                          {p.mode}
                          {p.upiTxnId ? ` · ${p.upiTxnId}` : ''}
                        </div>
                        {p.submittedFromAlternatePhone && (
                          <div className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold flex items-center gap-1 mt-0.5">
                            <Phone className="w-3 h-3" /> Alt: {p.payerName || 'Payer'} ({p.payerPhone})
                          </div>
                        )}
                      </td>
                      <td className="text-right font-bold tabular-nums">{fmtInr(p.amount)}</td>
                      <td>
                        <span className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-semibold ${st.cls}`}>
                          {st.text}
                        </span>
                        {overdue && (
                          <div className="text-[11px] text-red-600 font-bold flex items-center gap-1 mt-1">
                            <AlertTriangle className="w-3 h-3" /> Overdue &gt;24h
                          </div>
                        )}
                      </td>
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setReceiptModalPayment(p)}
                            className="px-2 py-1 rounded-md border border-[var(--erp-border)] hover:bg-[var(--erp-surface-2)] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Receipt className="w-3 h-3" /> Receipt
                          </button>
                          <button
                            type="button"
                            onClick={() => openAllocationModal(p)}
                            className="px-2 py-1 rounded-md border border-[var(--erp-border)] hover:bg-[var(--erp-surface-2)] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <Layers className="w-3 h-3" /> Allocate
                          </button>
                          {canDecide && (
                            <>
                              <button
                                type="button"
                                disabled={actionBusyId === p.id}
                                onClick={() => handleVerifyDecision(p, 'VERIFY')}
                                className="px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3 h-3" /> Verify
                              </button>
                              <button
                                type="button"
                                disabled={actionBusyId === p.id}
                                onClick={() => handleVerifyDecision(p, 'REJECT')}
                                className="px-2 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                              >
                                <XCircle className="w-3 h-3" /> Reject
                              </button>
                            </>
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

      {/* 10 Exportable Reports Generator */}
      <div className="mi-card p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mi-no-print">
          <div>
            <h3 className="text-base font-bold">10 Exportable Financial &amp; Control Reports</h3>
            <p className="text-xs text-[var(--erp-muted)]">Select any report below to preview and export to PDF, Excel, or A4 Print.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleExportPdf} className="mi-btn-secondary px-3 py-1.5 text-xs flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" /> Export PDF
            </button>
            <button type="button" onClick={handleExportExcel} className="mi-btn-primary px-3 py-1.5 text-xs flex items-center gap-1.5">
              <FileSpreadsheet className="w-3.5 h-3.5" /> Export Excel
            </button>
            <button type="button" onClick={() => window.print()} className="mi-btn-outline px-3 py-1.5 text-xs flex items-center gap-1.5">
              <Printer className="w-3.5 h-3.5" /> Print A4
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2 mi-no-print">
          {REPORT_DEFS.map((rep) => (
            <button
              key={rep.key}
              type="button"
              onClick={() => setSelectedReportKey(rep.key)}
              className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                selectedReportKey === rep.key
                  ? 'border-[#13A89E] bg-[#13A89E]/10'
                  : 'border-[var(--erp-border)] hover:bg-[var(--erp-surface-2)]'
              }`}
            >
              <div className="text-xs font-bold text-[var(--erp-text)]">{rep.label}</div>
              <div className="text-[11px] text-[var(--erp-muted)] mt-0.5 line-clamp-2">{rep.description}</div>
            </button>
          ))}
        </div>

        {/* Preview + Print Sheet Table */}
        <div className="mi-print-sheet border border-[var(--erp-border)] rounded-xl overflow-hidden">
          <div className="mi-print-only p-3 border-b border-slate-300">
            <div className="font-bold text-sm">MONIKA INDUSTRIES — Kewal Aashram ke samne, Mela Chowk, Sojat City</div>
            <div className="text-xs">{REPORT_DEFS.find((r) => r.key === selectedReportKey)?.label} · Printed {new Date().toLocaleString('en-IN')}</div>
          </div>
          <div className="erp-table-wrap">
            <table className="w-full mi-table mi-print-table text-xs">
              <thead>
                <tr>
                  {selectedReportRows.length > 0 ? (
                    Object.keys(selectedReportRows[0]).map((col) => <th key={col}>{col}</th>)
                  ) : (
                    <th>Report Preview</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {selectedReportRows.length === 0 ? (
                  <tr>
                    <td className="text-center py-6 text-[var(--erp-muted)]">No records for this report under active filters.</td>
                  </tr>
                ) : (
                  selectedReportRows.slice(0, 100).map((row, idx) => (
                    <tr key={idx}>
                      {Object.values(row).map((val, cIdx) => (
                        <td key={cIdx} className="tabular-nums">
                          {typeof val === 'number' ? fmtInr(val) : String(val ?? '—')}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Receipt PDF/Print Modal */}
      {receiptModalPayment && (
        <PaymentReceiptModal
          payment={receiptModalPayment}
          retailer={retailers.find((r) => r.id === receiptModalPayment.retailerId)}
          onClose={() => setReceiptModalPayment(null)}
          onReceiptUpdated={() => {
            const refreshed = payments.find((x) => x.id === receiptModalPayment.id);
            if (refreshed) setReceiptModalPayment(refreshed);
            void loadReportData();
          }}
        />
      )}

      {/* Multi-Invoice Allocation Modal */}
      {allocatingPayment && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl w-full max-w-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                Allocate Invoices · {allocatingPayment.receiptNumber} ({fmtInr(allocatingPayment.amount)})
              </h3>
              <button type="button" onClick={() => setAllocatingPayment(null)} className="text-sm font-bold cursor-pointer">✕</button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {orders
                .filter((o) => o.retailerId === allocatingPayment.retailerId && o.status !== 'CANCELLED')
                .map((o) => (
                  <div key={o.id} className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-[var(--erp-border)] text-xs">
                    <div>
                      <div className="font-semibold">{o.busyInvoiceNumber || o.orderNumber}</div>
                      <div className="text-[11px] text-[var(--erp-muted)]">
                        Order {o.orderNumber} · Total {fmtInr(o.busyInvoiceAmount || o.totalAmount)} · {o.status}
                      </div>
                    </div>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={allocationDraft[o.id] ?? ''}
                      onChange={(e) => setAllocationDraft((prev) => ({ ...prev, [o.id]: Number(e.target.value || 0) }))}
                      placeholder="0"
                      className="mi-input w-28 text-right tabular-nums"
                    />
                  </div>
                ))}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
              <button type="button" onClick={() => setAllocatingPayment(null)} className="mi-btn-outline px-4 py-2 text-xs">Cancel</button>
              <button type="button" onClick={saveAllocation} className="mi-btn-primary px-4 py-2 text-xs">Save Allocation</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
