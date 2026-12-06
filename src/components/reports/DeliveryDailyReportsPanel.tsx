import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  History,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { useApp } from '../../context/AppContext';
import { SavedReportRecord } from '../../types';

export type DeliveryReportTypeTab =
  | 'DELIVERY_BOY_DAILY_REPORT'
  | 'BILLER_CASH_VERIFICATION_REGISTER'
  | 'CONSOLIDATED_SUMMARY';

interface ReportPayload {
  reportType: string;
  date: string;
  generatedAt: string;
  summary: Record<string, any>;
  rows: Array<Record<string, any>>;
  villageSummary?: Array<Record<string, any>>;
}

export const DeliveryDailyReportsPanel: React.FC = () => {
  const {
    currentUser,
    users,
    retailers,
    villages,
    fetchDeliveryDailyReport,
    archiveDeliveryDailyReport,
    fetchDeliveryDailyReportHistory,
  } = useApp();

  const isDeliveryBoy = currentUser.role === 'DELIVERY_BOY';

  const [reportTab, setReportTab] = useState<DeliveryReportTypeTab>('DELIVERY_BOY_DAILY_REPORT');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [deliveryBoyId, setDeliveryBoyId] = useState(
    isDeliveryBoy ? currentUser.id : 'ALL'
  );
  const [billerId, setBillerId] = useState('ALL');
  const [village, setVillage] = useState('ALL');
  const [retailerId, setRetailerId] = useState('ALL');
  const [paymentMode, setPaymentMode] = useState('ALL');
  const [deliveryStatus, setDeliveryStatus] = useState('ALL');

  const [loading, setLoading] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [reportData, setReportData] = useState<ReportPayload | null>(null);
  const [historyList, setHistoryList] = useState<SavedReportRecord[]>([]);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const deliveryBoys = useMemo(
    () => users.filter((u) => u.role === 'DELIVERY_BOY'),
    [users]
  );
  const billers = useMemo(
    () => users.filter((u) => u.role === 'BILLER' || u.role === 'ADMIN'),
    [users]
  );
  const villageOptions = useMemo(() => {
    const names = new Set<string>();
    villages.forEach((v) => v.name && names.add(v.name));
    retailers.forEach((r) => r.village && names.add(r.village));
    return Array.from(names).sort();
  }, [villages, retailers]);

  const loadReport = async () => {
    setLoading(true);
    const payload = await fetchDeliveryDailyReport({
      date,
      deliveryBoyId: deliveryBoyId !== 'ALL' ? deliveryBoyId : undefined,
      billerId: billerId !== 'ALL' ? billerId : undefined,
      village: village !== 'ALL' ? village : undefined,
      retailerId: retailerId !== 'ALL' ? retailerId : undefined,
      paymentMode: paymentMode !== 'ALL' ? paymentMode : undefined,
      deliveryStatus: deliveryStatus !== 'ALL' ? deliveryStatus : undefined,
    });
    setLoading(false);
    if (!payload) {
      setBanner({ type: 'err', text: 'रिपोर्ट लोड नहीं हो सकी' });
      return;
    }

    let mappedRows: Array<Record<string, any>> = [];
    let mappedSummary: Record<string, any> = {};
    if (reportTab === 'DELIVERY_BOY_DAILY_REPORT') {
      mappedRows = payload.reportA_DeliveryBoyDaily.map((d) => ({
        deliveryBoyName: d.deliveryBoyName,
        assignedShops: d.assignedShops,
        deliveredCount: d.deliveredCount,
        partialCount: d.partialCount,
        failedCount: d.failedCount,
        pendingCount: d.pendingCount,
        cashCollected: d.cashCollected,
        cashPendingHandover: d.cashPendingHandover,
        verifiedCashHandedOver: d.verifiedCashHandedOver,
        dynamicQrVerified: d.dynamicQrVerified,
        externalUpiVerified: d.externalUpiVerified,
        externalUpiPending: d.externalUpiPending,
        chequeCollected: d.chequeCollected,
        totalCollection: d.totalCollection,
        ...(isDeliveryBoy ? {} : { pendingBalance: d.pendingBalance }),
        closingStatus: d.closingStatus,
      }));
      mappedSummary = {
        totalAssigned: payload.reportC_Consolidated.totalAssigned,
        totalDelivered: payload.reportC_Consolidated.totalDelivered,
        totalPartial: payload.reportC_Consolidated.totalPartial,
        totalFailed: payload.reportC_Consolidated.totalFailed,
        totalPending: payload.reportC_Consolidated.totalPending,
        totalVerifiedCollection: payload.reportC_Consolidated.totalVerifiedCollection,
      };
    } else if (reportTab === 'BILLER_CASH_VERIFICATION_REGISTER') {
      mappedRows = payload.reportB_BillerCashVerification.map((r) => ({
        handoverRefNumber: r.handoverRefNumber,
        date: r.date,
        deliveryBoyName: r.deliveryBoyName,
        declaredCash: r.declaredCash,
        physicallyCountedCash: r.physicallyCountedCash,
        differenceAmount: r.differenceAmount,
        billerName: r.billerName,
        status: r.status,
      }));
      mappedSummary = {
        totalCashDeclared: payload.reportC_Consolidated.totalCashDeclared,
        totalCashCounted: payload.reportC_Consolidated.totalCashCounted,
        totalCashDifference: payload.reportC_Consolidated.totalCashDifference,
        entriesCount: payload.reportB_BillerCashVerification.length,
      };
    } else {
      mappedRows = payload.reportA_DeliveryBoyDaily.flatMap((d) =>
        d.shops.map((s) => ({
          deliveryBoyName: d.deliveryBoyName,
          orderNumber: s.orderNumber,
          invoiceNumber: s.invoiceNumber,
          shopName: s.shopName,
          village: s.village,
          deliveryStatus: s.deliveryStatus,
          packedBy: s.packedBy,
          packingSummary: s.packingSummary,
          cashAmount: s.cashAmount,
          dynamicQrAmount: s.dynamicQrAmount,
          externalUpiAmount: s.externalUpiAmount,
          chequeAmount: s.chequeAmount,
          verificationStatus: s.verificationStatus,
          otpMode: s.otpMode,
        }))
      );
      const { villageWiseSummary: _vs, ...restCons } = payload.reportC_Consolidated;
      mappedSummary = restCons;
    }

    setBanner(null);
    setReportData({
      reportType: reportTab,
      date: payload.date,
      generatedAt: new Date().toISOString(),
      summary: mappedSummary,
      rows: mappedRows,
      villageSummary: payload.reportC_Consolidated.villageWiseSummary.map((vs) => ({
        village: vs.village,
        orders: vs.ordersCount,
        delivered: vs.deliveredCount,
        totalCollected: vs.collectedAmount,
      })),
    });
  };

  const loadHistory = async () => {
    const reports = await fetchDeliveryDailyReportHistory();
    if (Array.isArray(reports)) {
      setHistoryList(reports);
    }
  };

  useEffect(() => {
    void loadReport();
    void loadHistory();
  }, [reportTab, date, deliveryBoyId, billerId, village, retailerId, paymentMode, deliveryStatus]);

  const handleArchive = async () => {
    setArchiving(true);
    const res = await archiveDeliveryDailyReport({
      reportType:
        reportTab === 'BILLER_CASH_VERIFICATION_REGISTER'
          ? 'BILLER_CASH_VERIFICATION_REPORT'
          : 'CONSOLIDATED_DAILY_DELIVERY_REPORT',
      date,
      deliveryBoyId: deliveryBoyId !== 'ALL' ? deliveryBoyId : undefined,
      billerId: billerId !== 'ALL' ? billerId : undefined,
      village: village !== 'ALL' ? village : undefined,
      retailerId: retailerId !== 'ALL' ? retailerId : undefined,
      paymentMode: paymentMode !== 'ALL' ? paymentMode : undefined,
      deliveryStatus: deliveryStatus !== 'ALL' ? deliveryStatus : undefined,
    });
    setArchiving(false);
    if (!res.success) {
      setBanner({ type: 'err', text: res.error || 'Archive failed' });
      return;
    }
    setBanner({
      type: 'ok',
      text: `Report Archived (${res.savedReport?.reportNumber || 'SAVED'}) — Saved Report History में सुरक्षित।`,
    });
    void loadHistory();
  };

  const exportPdf = () => {
    if (!reportData) return;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const w = doc.internal.pageSize.getWidth();
    const h = doc.internal.pageSize.getHeight();

    const drawHdr = () => {
      doc.setFillColor(20, 43, 59);
      doc.rect(0, 0, w, 22, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text('MONIKA INDUSTRIES — DAILY DELIVERY & VERIFICATION REPORT', 12, 9);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(
        `Report: ${reportTab.replace(/_/g, ' ')} | Date: ${reportData.date}`,
        12,
        16.5
      );
      doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, w - 12, 16.5, {
        align: 'right',
      });
      doc.setTextColor(15, 23, 42);
      return 29;
    };

    let y = drawHdr();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    const summaryEntries = Object.entries(reportData.summary || {}).filter(
      ([k]) => !(isDeliveryBoy && k.toLowerCase().includes('pendingbalance'))
    );
    const summaryText = summaryEntries
      .map(([k, v]) => `${k}: ${typeof v === 'number' ? v.toLocaleString('en-IN') : v}`)
      .join('  |  ');
    const sumLines = doc.splitTextToSize(summaryText, w - 24);
    doc.text(sumLines, 12, y);
    y += sumLines.length * 5 + 4;

    const rows = reportData.rows || [];
    if (rows.length > 0) {
      const keys = Object.keys(rows[0]).filter(
        (k) => !(isDeliveryBoy && k.toLowerCase().includes('pendingbalance'))
      );
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.text(keys.slice(0, 10).join(' | '), 12, y);
      y += 5;
      doc.setDrawColor(203, 213, 225);
      doc.line(12, y - 2, w - 12, y - 2);

      doc.setFont('helvetica', 'normal');
      rows.forEach((r) => {
        if (y > h - 18) {
          doc.addPage();
          y = drawHdr();
        }
        const line = keys
          .slice(0, 10)
          .map((k) => {
            const val = r[k];
            if (val === null || val === undefined) return '-';
            return String(val).slice(0, 22);
          })
          .join(' | ');
        doc.text(line, 12, y);
        y += 5;
      });
    }

    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`Page ${i} of ${totalPages}`, w - 12, h - 8, { align: 'right' });
    }
    doc.save(`monika-${reportTab.toLowerCase()}-${reportData.date}.pdf`);
  };

  const exportExcel = () => {
    if (!reportData) return;
    const rows = (reportData.rows || []).map((r) => {
      if (!isDeliveryBoy) return r;
      const copy = { ...r };
      delete copy.pendingBalance;
      return copy;
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    if (reportData.villageSummary && reportData.villageSummary.length > 0) {
      const vRows = reportData.villageSummary.map((r) => {
        if (!isDeliveryBoy) return r;
        const copy = { ...r };
        delete copy.pendingBalance;
        return copy;
      });
      const ws2 = XLSX.utils.json_to_sheet(vRows);
      XLSX.utils.book_append_sheet(wb, ws2, 'Village Summary');
    }
    XLSX.writeFile(wb, `monika-${reportTab.toLowerCase()}-${reportData.date}.xlsx`);
  };

  const rows = reportData?.rows || [];
  const columns = useMemo(() => {
    if (rows.length === 0) return [];
    return Object.keys(rows[0]).filter(
      (k) => !(isDeliveryBoy && k.toLowerCase().includes('pendingbalance'))
    );
  }, [rows, isDeliveryBoy]);

  return (
    <div className="space-y-4 text-xs">
      <div className="mi-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--erp-border)] pb-3">
          <div>
            <h2 className="text-base font-bold text-[var(--erp-text)] flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#13A89E]" />
              <span>Daily Delivery Reports, Cash Handover Register &amp; Consolidated Summary</span>
            </h2>
            <p className="text-[11px] text-[var(--erp-muted)]">
              Report A (Delivery Boy Daily), Report B (Biller Cash Verification Register), Report C (Consolidated + Village Summary)
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadReport}
              disabled={loading}
              className="mi-btn-outline px-3 py-1.5 inline-flex items-center gap-1"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={exportPdf}
              disabled={!reportData}
              className="px-3 py-1.5 rounded-lg bg-[#142B3B] text-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
            <button
              type="button"
              onClick={exportExcel}
              disabled={!reportData}
              className="px-3 py-1.5 rounded-lg bg-[#21966F] text-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="mi-btn-outline px-3 py-1.5 inline-flex items-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print A4</span>
            </button>
            {!isDeliveryBoy && (
              <button
                type="button"
                onClick={handleArchive}
                disabled={archiving}
                className="px-3 py-1.5 rounded-lg bg-[#E5B86B] text-[#142B3B] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>{archiving ? 'Saving...' : 'Archive Report'}</span>
              </button>
            )}
          </div>
        </div>

        {/* 3 Report Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              {
                id: 'DELIVERY_BOY_DAILY_REPORT' as const,
                label: 'Report A: Delivery Boy Daily Delivery & Payment Report',
                hideForDeliveryBoy: false,
              },
              {
                id: 'BILLER_CASH_VERIFICATION_REGISTER' as const,
                label: 'Report B: Biller Cash Verification Register',
                hideForDeliveryBoy: true,
              },
              {
                id: 'CONSOLIDATED_SUMMARY' as const,
                label: 'Report C: Consolidated Delivery & Collection Summary',
                hideForDeliveryBoy: false,
              },
            ] as const
          )
            .filter((t) => !(isDeliveryBoy && t.hideForDeliveryBoy))
            .map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setReportTab(t.id)}
                className={`px-3.5 py-2 rounded-xl font-bold cursor-pointer transition ${
                  reportTab === t.id
                    ? 'bg-[#13A89E] text-white'
                    : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border border-[var(--erp-border)]'
                }`}
              >
                {t.label}
              </button>
            ))}
        </div>

        {/* 7 Filter Controls */}
        <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-2">
          <div className="flex items-center gap-1.5 font-bold text-[var(--erp-muted)]">
            <Filter className="w-3.5 h-3.5" />
            <span>Filters (7 Dimensions)</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mi-input"
              title="Date"
            />
            <select
              value={deliveryBoyId}
              disabled={isDeliveryBoy}
              onChange={(e) => setDeliveryBoyId(e.target.value)}
              className="mi-input disabled:opacity-60"
            >
              <option value="ALL">All Delivery Boys</option>
              {deliveryBoys.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              value={billerId}
              onChange={(e) => setBillerId(e.target.value)}
              className="mi-input"
            >
              <option value="ALL">All Billers</option>
              {billers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              className="mi-input"
            >
              <option value="ALL">All Villages</option>
              {villageOptions.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
            <select
              value={retailerId}
              onChange={(e) => setRetailerId(e.target.value)}
              className="mi-input"
            >
              <option value="ALL">All Shopkeepers</option>
              {retailers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.shopName}
                </option>
              ))}
            </select>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="mi-input"
            >
              <option value="ALL">All Payment Modes</option>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CHEQUE">Cheque</option>
            </select>
            <select
              value={deliveryStatus}
              onChange={(e) => setDeliveryStatus(e.target.value)}
              className="mi-input"
            >
              <option value="ALL">All Delivery Status</option>
              <option value="DELIVERED">Delivered</option>
              <option value="PARTIALLY_DELIVERED">Partial</option>
              <option value="OUT_FOR_DELIVERY">Out For Delivery</option>
              <option value="DELIVERY_FAILED">Failed</option>
            </select>
          </div>
        </div>

        {banner && (
          <div
            className={`p-3 rounded-xl font-bold flex items-center gap-2 ${
              banner.type === 'ok'
                ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{banner.text}</span>
          </div>
        )}

        {/* Summary KPI Strip */}
        {reportData?.summary && (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 font-mono tabular-nums">
            {Object.entries(reportData.summary)
              .filter(([k]) => !(isDeliveryBoy && k.toLowerCase().includes('pendingbalance')))
              .map(([k, v]) => (
                <div
                  key={k}
                  className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]"
                >
                  <span className="text-[10px] font-sans text-[var(--erp-muted)] block uppercase">
                    {k.replace(/([A-Z])/g, ' $1')}
                  </span>
                  <strong className="text-sm text-[var(--erp-text)]">
                    {typeof v === 'number' && !k.toLowerCase().includes('count') && !k.toLowerCase().includes('orders')
                      ? `₹${v.toLocaleString('en-IN')}`
                      : String(v)}
                  </strong>
                </div>
              ))}
          </div>
        )}

        {/* Main Table */}
        <div className="erp-table-wrap border border-[var(--erp-border)] rounded-xl overflow-hidden">
          <table className="w-full mi-table tabular-nums text-left">
            <thead>
              <tr>
                {columns.length === 0 ? (
                  <th>Data</th>
                ) : (
                  columns.map((c) => (
                    <th key={c} className="whitespace-nowrap">
                      {c.replace(/([A-Z])/g, ' $1')}
                    </th>
                  ))
                )}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={Math.max(1, columns.length)} className="text-center py-6 text-[var(--erp-muted)]">
                    Loading report...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={Math.max(1, columns.length)} className="text-center py-6 text-[var(--erp-muted)]">
                    चयनित फ़िल्टर के लिए कोई रिकॉर्ड उपलब्ध नहीं है।
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={i}>
                    {columns.map((c) => {
                      const val = r[c];
                      return (
                        <td key={c} className="whitespace-nowrap">
                          {val === null || val === undefined
                            ? '—'
                            : typeof val === 'boolean'
                            ? val
                              ? 'Yes'
                              : 'No'
                            : typeof val === 'number' &&
                              /(amount|cash|upi|total|diff|balance|cheque)/i.test(c)
                            ? `₹${val.toLocaleString('en-IN')}`
                            : String(val)}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Village Summary for Report C */}
        {reportData?.villageSummary && reportData.villageSummary.length > 0 && (
          <div className="space-y-2 pt-2">
            <h3 className="font-bold text-sm text-[var(--erp-text)]">Village-Wise Summary</h3>
            <div className="erp-table-wrap border border-[var(--erp-border)] rounded-xl overflow-hidden">
              <table className="w-full mi-table tabular-nums text-left">
                <thead>
                  <tr>
                    <th>Village</th>
                    <th>Orders</th>
                    <th>Delivered</th>
                    <th>Cash</th>
                    <th>UPI / Online</th>
                    <th>Total Collected</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.villageSummary.map((v, idx) => (
                    <tr key={idx}>
                      <td className="font-bold">{v.village || '-'}</td>
                      <td>{v.orders ?? 0}</td>
                      <td className="text-emerald-600 font-bold">{v.delivered ?? 0}</td>
                      <td>₹{Number(v.cash || 0).toLocaleString('en-IN')}</td>
                      <td>₹{Number(v.upi || 0).toLocaleString('en-IN')}</td>
                      <td className="font-bold text-[#13A89E]">
                        ₹{Number(v.totalCollected || 0).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Saved Archive History */}
      {historyList.length > 0 && (
        <div className="mi-card p-4 space-y-2">
          <h3 className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-1.5">
            <History className="w-4 h-4 text-[#13A89E]" />
            <span>Saved Daily Delivery Archive History ({historyList.length})</span>
          </h3>
          <div className="erp-table-wrap">
            <table className="w-full mi-table text-left">
              <thead>
                <tr>
                  <th>Archive Ref</th>
                  <th>Report Type</th>
                  <th>Date</th>
                  <th>Generated By</th>
                  <th>Saved At</th>
                </tr>
              </thead>
              <tbody>
                {historyList.slice(0, 15).map((h) => (
                  <tr key={h.id}>
                    <td className="font-mono font-bold">{h.reportNumber}</td>
                    <td>{h.reportType}</td>
                    <td className="font-mono">{h.reportDate}</td>
                    <td>{h.generatedByName}</td>
                    <td className="font-mono text-[11px] text-[var(--erp-muted)]">
                      {new Date(h.generatedAt).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
