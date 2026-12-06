import React from 'react';
import { X, Printer, Download, Lock, History, CheckCircle2 } from 'lucide-react';
import type { SavedReportRecord } from '../../types/index';
import { formatDateTime, formatInr } from '../../utils/erpApi';
import { exportSavedReportPdf } from '../../utils/erpReportExporter';

interface ReportViewerModalProps {
  report: SavedReportRecord | null;
  onClose: () => void;
}

export const ReportViewerModal: React.FC<ReportViewerModalProps> = ({
  report,
  onClose,
}) => {
  if (!report) return null;

  const payloadObj = report.payload || {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-300 bg-white">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 print:hidden">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-slate-700">
              {report.reportNumber}
            </span>
            <span className="border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 rounded">
              v{report.versionNumber}
            </span>
            {report.isLocked && (
              <span className="inline-flex items-center gap-1 border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 rounded">
                <Lock className="h-3 w-3" /> Permanent Archive
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => exportSavedReportPdf(report)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
            >
              <Download className="h-3.5 w-3.5" /> Download PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Printer className="h-3.5 w-3.5" /> Print A4
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close report viewer"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Sheet */}
        <div className="flex-1 overflow-y-auto bg-slate-100/70 p-4 sm:p-6">
          <div className="mx-auto max-w-3xl rounded-lg border border-slate-300 bg-white p-5 sm:p-8 print:border-0 print:p-0">
            {/* Business Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-slate-900">
                  MONIKA INDUSTRIES
                </h2>
                <p className="mt-0.5 text-sm font-semibold text-slate-700">
                  {report.title}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Report Date: {report.reportDate} · Generated:{' '}
                  {formatDateTime(report.generatedAt)}
                </p>
              </div>
              <div className="text-right">
                <div className="font-mono text-sm font-bold text-slate-900">
                  {report.reportNumber}
                </div>
                <div className="mt-1 inline-flex items-center gap-1 border border-slate-300 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-700 rounded">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  {report.verificationStatus}
                </div>
                {report.employeeName && (
                  <p className="mt-1 text-xs text-slate-600">
                    Employee: {report.employeeName}
                  </p>
                )}
              </div>
            </div>

            {/* Key Totals */}
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Total Cash
                </div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">
                  {formatInr(report.totalCash)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Total Online
                </div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">
                  {formatInr(report.totalOnline)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Expenses / Cost
                </div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">
                  {formatInr(report.totalExpenses)}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Closing / Net
                </div>
                <div className="mt-1 font-mono text-sm font-bold tabular-nums text-slate-900">
                  {report.reportType === 'STOCK_INWARD_REPORT'
                    ? `${report.closingBalance} Units`
                    : formatInr(report.closingBalance)}
                </div>
              </div>
            </div>

            {/* Structured Snapshot Details */}
            <div className="mt-5">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Verified Report Snapshot Details
              </h3>
              <div className="overflow-hidden rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Field</th>
                      <th className="px-3 py-2 font-semibold">Recorded Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {Object.entries(payloadObj)
                      .filter(
                        ([k, v]) =>
                          v !== null &&
                          v !== undefined &&
                          typeof v !== 'object' &&
                          !k.toLowerCase().includes('json')
                      )
                      .slice(0, 24)
                      .map(([k, v]) => (
                        <tr key={k}>
                          <td className="px-3 py-1.5 font-medium text-slate-600 capitalize">
                            {k.replace(/([A-Z])/g, ' $1')}
                          </td>
                          <td className="px-3 py-1.5 font-mono tabular-nums text-slate-900">
                            {typeof v === 'number' &&
                            !k.toLowerCase().includes('count') &&
                            !k.toLowerCase().includes('qty') &&
                            !k.toLowerCase().includes('unit')
                              ? formatInr(v)
                              : String(v)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Version & Reopen History */}
            {report.versionHistory && report.versionHistory.length > 0 && (
              <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50/50 p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                  <History className="h-3.5 w-3.5" /> Reopen & Revision Audit History
                </div>
                <div className="mt-2 space-y-1.5">
                  {report.versionHistory.map((vh, i) => (
                    <div
                      key={`${vh.versionNumber}-${i}`}
                      className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/70 pt-1.5 text-xs text-slate-700"
                    >
                      <span>
                        <strong>v{vh.versionNumber}</strong> ({vh.previousStatus || '—'}) ·{' '}
                        {vh.reason || 'Updated'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {vh.actorName} · {formatDateTime(vh.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Signature Footer */}
            <div className="mt-8 grid grid-cols-3 gap-6 pt-6 text-center text-xs text-slate-600">
              <div className="border-t border-slate-400 pt-2">
                Prepared By: {report.generatedByName}
              </div>
              <div className="border-t border-slate-400 pt-2">
                Verified By (Biller / Accounts)
              </div>
              <div className="border-t border-slate-400 pt-2">
                Approved By (Admin)
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
