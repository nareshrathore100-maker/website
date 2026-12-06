import React, { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  Search,
  Eye,
  Download,
  Lock,
  RefreshCw,
} from 'lucide-react';
import type { SavedReportRecord } from '../../types/index';
import { erpApiFetch, formatDateTime, formatInr } from '../../utils/erpApi';
import { exportSavedReportPdf } from '../../utils/erpReportExporter';
import { ReportViewerModal } from './ReportViewerModal';

const REPORT_TYPES = [
  { key: 'ALL', label: 'All Saved Reports' },
  { key: 'SALESMAN_DAILY_REPORT', label: 'Salesman Daily Reports' },
  { key: 'DELIVERY_DAILY_REPORT', label: 'Delivery Boy Daily Reports' },
  { key: 'CASH_HANDOVER_RECEIPT', label: 'Cash Handover Receipts' },
  { key: 'DAY_BOOK_REPORT', label: 'Day Book Snapshots' },
  { key: 'DAILY_OFFICE_CLOSING', label: 'Daily Office Closings' },
  { key: 'PROFIT_LOSS_REPORT', label: 'Profit & Loss Snapshots' },
  { key: 'STOCK_INWARD_REPORT', label: 'Stock Inward Approvals' },
];

export const ReportHistoryPanel: React.FC = () => {
  const [reports, setReports] = useState<SavedReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [query, setQuery] = useState('');
  const [reportType, setReportType] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedReport, setSelectedReport] = useState<SavedReportRecord | null>(null);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams();
      if (query.trim()) qs.set('q', query.trim());
      if (reportType !== 'ALL') qs.set('reportType', reportType);
      if (dateFrom) qs.set('dateFrom', dateFrom);
      if (dateTo) qs.set('dateTo', dateTo);
      const data = await erpApiFetch<{ reports: SavedReportRecord[] }>(
        `/api/saved-reports?${qs.toString()}`
      );
      setReports(data.reports || []);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load permanent report history.'
      );
    } finally {
      setLoading(false);
    }
  }, [query, reportType, dateFrom, dateTo]);

  useEffect(() => {
    void fetchReports();
  }, [fetchReports]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <FileText className="h-5 w-5 text-slate-700" />
            Permanent Report History & Archives
          </h2>
          <p className="text-xs text-slate-500">
            Every submitted daily report, handover receipt, Day Book ledger, office closing, and stock approval is permanently archived and protected from deletion.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchReports()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Report No / Employee / Title..."
            className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs"
          />
        </div>
        <select
          value={reportType}
          onChange={(e) => setReportType(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
        >
          {REPORT_TYPES.map((rt) => (
            <option key={rt.key} value={rt.key}>
              {rt.label}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          title="From Date"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          title="To Date"
        />
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          {errorMsg}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Report No</th>
                <th className="px-3 py-2.5 font-semibold">Report Title & Employee</th>
                <th className="px-3 py-2.5 font-semibold">Date</th>
                <th className="px-3 py-2 font-semibold text-right">Cash</th>
                <th className="px-3 py-2 font-semibold text-right">Online</th>
                <th className="px-3 py-2 font-semibold text-right">Closing / Net</th>
                <th className="px-3 py-2 font-semibold">Status</th>
                <th className="px-3 py-2 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Loading permanent reports...
                  </td>
                </tr>
              ) : reports.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No saved reports match your filter.
                  </td>
                </tr>
              ) : (
                reports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5">
                      <div className="font-mono font-bold text-slate-900 flex items-center gap-1">
                        {rep.reportNumber}
                        {rep.isLocked && (
                          <span title="Protected Archive">
                            <Lock className="h-3 w-3 text-emerald-600" />
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        v{rep.versionNumber} · {rep.reportType.replace(/_/g, ' ')}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">{rep.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {rep.employeeName ? `Staff: ${rep.employeeName} · ` : ''}
                        By {rep.generatedByName} · {formatDateTime(rep.generatedAt)}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 font-mono">{rep.reportDate}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatInr(rep.totalCash)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                      {formatInr(rep.totalOnline)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums">
                      {rep.reportType === 'STOCK_INWARD_REPORT'
                        ? `${rep.closingBalance} Units`
                        : formatInr(rep.closingBalance)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {rep.verificationStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedReport(rep)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3 w-3" /> View
                        </button>
                        <button
                          type="button"
                          onClick={() => exportSavedReportPdf(rep)}
                          className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                        >
                          <Download className="h-3 w-3" /> PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ReportViewerModal report={selectedReport} onClose={() => setSelectedReport(null)} />
    </div>
  );
};
