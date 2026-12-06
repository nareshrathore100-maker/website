import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ClipboardCheck,
  Lock,
  Download,
  Printer,
  Send,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type {
  StaffClosingDenomination,
  StaffDailyClosingReport,
} from '../../types/index';
import {
  erpApiFetch,
  formatDateTime,
  formatInr,
  getTodayIstIsoDate,
} from '../../utils/erpApi';
import { exportStaffClosingPdf } from '../../utils/erpReportExporter';

interface StaffDailyClosingPanelProps {
  role: 'SALESMAN' | 'DELIVERY_BOY';
  employeeId?: string;
}

export const StaffDailyClosingPanel: React.FC<StaffDailyClosingPanelProps> = ({
  role,
  employeeId,
}) => {
  const { currentUser } = useApp();
  const [date, setDate] = useState<string>(getTodayIstIsoDate());
  const [report, setReport] = useState<StaffDailyClosingReport | null>(null);
  const [pastReports, setPastReports] = useState<StaffDailyClosingReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');

  // Editable closing inputs
  const [openingCash, setOpeningCash] = useState('0');
  const [otherCashReceived, setOtherCashReceived] = useState('0');
  const [handoverMode, setHandoverMode] = useState<'DENOM' | 'DIRECT'>('DIRECT');
  const [directHandover, setDirectHandover] = useState('0');
  const [denoms, setDenoms] = useState<StaffClosingDenomination>({
    n2000: 0,
    n500: 0,
    n200: 0,
    n100: 0,
    n50: 0,
    n20: 0,
    n10: 0,
    coins: 0,
  });
  const [remarks, setRemarks] = useState('');

  // Reopen state (Admin / authorized Biller)
  const [showReopen, setShowReopen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');

  const canReopen =
    currentUser.role === 'ADMIN' ||
    currentUser.role === 'SUPER_ADMIN' ||
    (currentUser.role === 'BILLER' &&
      currentUser.billerPermissions?.reopenClosedDayClosing === true);

  const denomTotal = useMemo(
    () =>
      (denoms.n2000 || 0) * 2000 +
      (denoms.n500 || 0) * 500 +
      (denoms.n200 || 0) * 200 +
      (denoms.n100 || 0) * 100 +
      (denoms.n50 || 0) * 50 +
      (denoms.n20 || 0) * 20 +
      (denoms.n10 || 0) * 10 +
      (denoms.coins || 0),
    [denoms]
  );

  const effectiveHandover =
    handoverMode === 'DENOM' ? denomTotal : Number(directHandover || 0);

  const loadPreview = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams({ date });
      if (employeeId) qs.set('employeeId', employeeId);
      const data = await erpApiFetch<{ report: StaffDailyClosingReport }>(
        `/api/daily-closings/staff-preview?${qs.toString()}`
      );
      setReport(data.report);
      setOpeningCash(String(data.report.openingCash ?? 0));
      setOtherCashReceived(String(data.report.otherCashReceived ?? 0));
      setDirectHandover(String(data.report.cashHandedOver ?? 0));
      if (data.report.denominations) setDenoms(data.report.denominations);
      setRemarks(data.report.remarks || '');

      const hist = await erpApiFetch<{ reports: StaffDailyClosingReport[] }>(
        '/api/daily-closings/list'
      );
      setPastReports(hist.reports || []);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load daily closing summary.'
      );
    } finally {
      setLoading(false);
    }
  }, [date, employeeId]);

  useEffect(() => {
    void loadPreview();
  }, [loadPreview]);

  const liveExpectedClosingCash = useMemo(() => {
    if (!report) return 0;
    return Number(
      (
        (Number(openingCash) || 0) +
        report.cashCollected +
        (Number(otherCashReceived) || 0) -
        report.approvedCashExpenses -
        effectiveHandover
      ).toFixed(2)
    );
  }, [report, openingCash, otherCashReceived, effectiveHandover]);

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!report) return;
    setSubmitting(true);
    setErrorMsg('');
    setNoticeMsg('');
    try {
      const res = await erpApiFetch<{ report: StaffDailyClosingReport }>(
        '/api/daily-closings/staff-submit',
        {
          method: 'POST',
          body: JSON.stringify({
            date,
            employeeId: report.employeeId,
            openingCash: Number(openingCash || 0),
            otherCashReceived: Number(otherCashReceived || 0),
            cashHandedOver: effectiveHandover,
            denominations: handoverMode === 'DENOM' ? denoms : report.denominations,
            remarks: remarks.trim() || undefined,
          }),
        }
      );
      setReport(res.report);
      setNoticeMsg(
        `Daily Report ${res.report.reportNumber} submitted & locked. Cash handover sent for Biller physical verification.`
      );
      await loadPreview();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to submit daily closing.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReopen = async () => {
    if (!report || !reopenReason.trim()) {
      setErrorMsg('Mandatory reason is required to reopen.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await erpApiFetch<{ report: StaffDailyClosingReport }>(
        `/api/daily-closings/${report.id}/reopen`,
        {
          method: 'POST',
          body: JSON.stringify({ reason: reopenReason.trim() }),
        }
      );
      setReport(res.report);
      setShowReopen(false);
      setReopenReason('');
      setNoticeMsg('Daily report reopened for revision.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reopen report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-slate-700" />
            {role === 'DELIVERY_BOY'
              ? 'Delivery Boy Daily Report & Cash Handover'
              : 'Salesman Daily Collection & Cash Closing'}
          </h2>
          <p className="text-xs text-slate-500">
            Live auto-summary separated by Cash vs UPI / PhonePe / Bank Transfer + Approved Expense deductions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
          />
          {report && (
            <>
              <button
                type="button"
                onClick={() => exportStaffClosingPdf(report)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> Download PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" /> Print A4
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => void loadPreview()}
            className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
          {errorMsg}
        </div>
      )}
      {noticeMsg && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {noticeMsg}
        </div>
      )}

      {report && (
        <>
          {/* Lock & Status Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-bold text-slate-900">
                {report.reportNumber}
              </span>
              <span className="rounded border border-slate-300 bg-white px-2 py-0.5 font-semibold text-slate-800">
                {report.status}
              </span>
              {report.locked && (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                  <Lock className="h-3.5 w-3.5" /> Locked after submission
                </span>
              )}
              <span className="text-slate-500">
                Route/Beat: {report.assignedSummary.assignedTerritoryOrRoute || 'Assigned'} ·{' '}
                Completed: {report.assignedSummary.completedCount}/
                {report.assignedSummary.totalOrdersOrDeliveries}
              </span>
            </div>
            {report.locked && canReopen && (
              <button
                type="button"
                onClick={() => setShowReopen(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-400 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reopen Report
              </button>
            )}
          </div>

          {/* Collection Split Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-semibold uppercase text-slate-500">
                Cash Collected
              </div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-emerald-700">
                {formatInr(report.cashCollected)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-semibold uppercase text-slate-500">
                UPI
              </div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
                {formatInr(report.onlineUpi)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-semibold uppercase text-slate-500">
                PhonePe
              </div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
                {formatInr(report.onlinePhonePe)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-semibold uppercase text-slate-500">
                Bank Transfer
              </div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-slate-900">
                {formatInr(report.onlineBank)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="text-[11px] font-semibold uppercase text-slate-500">
                Approved Cash Exp
              </div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums text-rose-700">
                {formatInr(report.approvedCashExpenses)}
              </div>
              <div className="text-[10px] text-slate-400">
                Pending excl: {formatInr(report.pendingExpensesExcluded)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-300 bg-slate-900 p-3 text-white">
              <div className="text-[11px] font-semibold uppercase text-slate-300">
                Expected Closing Cash
              </div>
              <div className="mt-1 font-mono text-base font-bold tabular-nums">
                {formatInr(
                  report.locked ? report.expectedClosingCash : liveExpectedClosingCash
                )}
              </div>
            </div>
          </div>

          {/* Closing Form */}
          <form
            onSubmit={(e) => void handleSubmitReport(e)}
            className="rounded-xl border border-slate-200 bg-white p-4 space-y-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Opening Cash (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  disabled={report.locked}
                  value={openingCash}
                  onChange={(e) => setOpeningCash(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Other Cash Received (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  disabled={report.locked}
                  value={otherCashReceived}
                  onChange={(e) => setOtherCashReceived(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cash Handover Entry Mode
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={report.locked}
                    onClick={() => setHandoverMode('DIRECT')}
                    className={`rounded-lg border py-2 text-xs font-semibold ${
                      handoverMode === 'DIRECT'
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    Direct Amount
                  </button>
                  <button
                    type="button"
                    disabled={report.locked}
                    onClick={() => setHandoverMode('DENOM')}
                    className={`rounded-lg border py-2 text-xs font-semibold ${
                      handoverMode === 'DENOM'
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    Denominations
                  </button>
                </div>
              </div>
            </div>

            {handoverMode === 'DIRECT' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cash Handed Over to Office Biller (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  disabled={report.locked}
                  value={directHandover}
                  onChange={(e) => setDirectHandover(e.target.value)}
                  className="w-full sm:w-64 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm font-bold disabled:bg-slate-100"
                />
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="flex justify-between text-xs font-bold text-slate-800">
                  <span>Currency Note Breakdown</span>
                  <span className="font-mono">Total: {formatInr(denomTotal)}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      ['n2000', '₹2000'],
                      ['n500', '₹500'],
                      ['n200', '₹200'],
                      ['n100', '₹100'],
                      ['n50', '₹50'],
                      ['n20', '₹20'],
                      ['n10', '₹10'],
                      ['coins', 'Coins (₹)'],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field} className="flex items-center justify-between gap-2 rounded bg-white border border-slate-200 px-2.5 py-1.5">
                      <span className="text-xs font-semibold text-slate-700">{label}</span>
                      <input
                        type="number"
                        min="0"
                        disabled={report.locked}
                        value={denoms[field] || 0}
                        onChange={(e) =>
                          setDenoms((prev) => ({
                            ...prev,
                            [field]: Math.max(0, Number(e.target.value || 0)),
                          }))
                        }
                        className="w-16 rounded border border-slate-300 px-1.5 py-0.5 text-right font-mono text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Closing Remarks (Optional)
              </label>
              <input
                type="text"
                disabled={report.locked}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Any notes on collections or balance..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs disabled:bg-slate-100"
              />
            </div>

            {!report.locked && (
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" /> Submit Daily Report & Lock Closing
              </button>
            )}
          </form>

          {/* Past Submitted Reports */}
          {pastReports.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <h3 className="text-sm font-bold text-slate-900">
                Past Submitted Daily Reports
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-2.5 py-1.5">Report No</th>
                      <th className="px-2.5 py-1.5">Date</th>
                      <th className="px-2.5 py-1.5 text-right">Cash</th>
                      <th className="px-2.5 py-1.5 text-right">Online</th>
                      <th className="px-2.5 py-1.5 text-right">Handover</th>
                      <th className="px-2.5 py-1.5">Status</th>
                      <th className="px-2.5 py-1.5 text-right">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pastReports.slice(0, 10).map((pr) => (
                      <tr key={pr.id}>
                        <td className="px-2.5 py-1.5 font-mono font-semibold">
                          {pr.reportNumber}
                        </td>
                        <td className="px-2.5 py-1.5 font-mono">
                          {pr.date}
                          {pr.submittedAt && (
                            <span className="ml-1 text-[10px] text-slate-400">
                              ({formatDateTime(pr.submittedAt)})
                            </span>
                          )}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                          {formatInr(pr.cashCollected)}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                          {formatInr(pr.totalOnlineCollected)}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                          {formatInr(pr.cashHandedOver)}
                        </td>
                        <td className="px-2.5 py-1.5 font-semibold">{pr.status}</td>
                        <td className="px-2.5 py-1.5 text-right">
                          <button
                            type="button"
                            onClick={() => exportStaffClosingPdf(pr)}
                            className="rounded border border-slate-300 px-2 py-0.5 text-[11px] font-semibold hover:bg-slate-50"
                          >
                            PDF
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {showReopen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-300 bg-white p-5 space-y-3">
            <h3 className="text-base font-bold text-slate-900">
              Reopen Locked Daily Closing ({report?.reportNumber})
            </h3>
            <textarea
              rows={3}
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder="Mandatory reason for reopening closed report..."
              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowReopen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleReopen()}
                className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800"
              >
                Confirm Reopen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
