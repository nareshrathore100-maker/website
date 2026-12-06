import React, { useState, useEffect, useCallback } from 'react';
import {
  Building2,
  Bell,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Download,
  Printer,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import type { OfficeDailyClosingReport } from '../../types/index';
import {
  erpApiFetch,
  formatInr,
  getTodayIstIsoDate,
} from '../../utils/erpApi';
import { exportOfficeClosingPdf } from '../../utils/erpReportExporter';

interface DailyOfficeClosingPanelProps {
  isAdminView?: boolean;
}

export const DailyOfficeClosingPanel: React.FC<DailyOfficeClosingPanelProps> = ({
  isAdminView = false,
}) => {
  const [date, setDate] = useState<string>(getTodayIstIsoDate());
  const [closing, setClosing] = useState<OfficeDailyClosingReport | null>(null);
  const [recentClosings, setRecentClosings] = useState<OfficeDailyClosingReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');

  const [actualCashInput, setActualCashInput] = useState('');
  const [diffReason, setDiffReason] = useState('');
  const [reviewModal, setReviewModal] = useState<{
    action: 'APPROVE' | 'REJECT' | 'REOPEN';
    reason: string;
  } | null>(null);

  const loadPreview = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await erpApiFetch<{
        closing: OfficeDailyClosingReport;
        recentClosings: OfficeDailyClosingReport[];
      }>(`/api/office-closing/preview?date=${encodeURIComponent(date)}`);
      setClosing(data.closing);
      setRecentClosings(data.recentClosings || []);
      setActualCashInput(
        String(data.closing.actualPhysicalCash ?? data.closing.expectedClosingCash)
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load Daily Office Closing.'
      );
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    void loadPreview();
  }, [loadPreview]);

  const handleRemindUnsubmitted = async () => {
    setErrorMsg('');
    setNoticeMsg('');
    try {
      const res = await erpApiFetch<{ remindedCount: number }>(
        '/api/office-closing/remind-unsubmitted',
        {
          method: 'POST',
          body: JSON.stringify({ date }),
        }
      );
      setNoticeMsg(
        `Sent pending daily closing reminder to ${res.remindedCount} employee(s).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send reminders.');
    }
  };

  const handleSubmitOfficeClosing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closing) return;
    const actual = Number(actualCashInput);
    if (!Number.isFinite(actual) || actual < 0) {
      setErrorMsg('Valid non-negative Physical Cash count is required.');
      return;
    }
    const diff = Number((closing.expectedClosingCash - actual).toFixed(2));
    if (Math.abs(diff) > 0.01 && !diffReason.trim()) {
      setErrorMsg(
        `Cash discrepancy of ${formatInr(diff)} requires a mandatory explanation reason.`
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    setNoticeMsg('');
    try {
      const res = await erpApiFetch<{ closing: OfficeDailyClosingReport }>(
        '/api/office-closing/submit',
        {
          method: 'POST',
          body: JSON.stringify({
            date,
            actualPhysicalCash: actual,
            cashDifferenceReason: diffReason.trim() || undefined,
          }),
        }
      );
      setClosing(res.closing);
      setNoticeMsg(
        `Consolidated Office Closing ${res.closing.reportNumber} submitted for Admin approval.`
      );
      await loadPreview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminReview = async () => {
    if (!closing || !reviewModal) return;
    if (
      (reviewModal.action === 'REJECT' || reviewModal.action === 'REOPEN') &&
      !reviewModal.reason.trim()
    ) {
      setErrorMsg('Mandatory reason is required when rejecting or reopening Office Closing.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await erpApiFetch<{ closing: OfficeDailyClosingReport }>(
        `/api/office-closing/${closing.id}/review`,
        {
          method: 'POST',
          body: JSON.stringify({
            action: reviewModal.action,
            reason: reviewModal.reason.trim() || 'Verified & Approved',
          }),
        }
      );
      setClosing(res.closing);
      setReviewModal(null);
      setNoticeMsg(`Office Closing ${res.closing.reportNumber} marked ${res.closing.status}.`);
      await loadPreview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Admin review failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const snap = closing?.consolidatedSnapshot;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="h-5 w-5 text-slate-700" />
            Daily Consolidated Office Closing Report
          </h2>
          <p className="text-xs text-slate-500">
            Consolidates Salesman collections, Delivery Boy collections, Office Day Book, Online channels, Expenses, and Physical Cash Reconciliation.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
          />
          {closing && (
            <>
              <button
                type="button"
                onClick={() => exportOfficeClosingPdf(closing)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" /> Print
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

      {closing && snap && (
        <>
          {/* Unsubmitted Employees Warning */}
          {snap.unsubmittedEmployees.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
                <div>
                  <strong>
                    {snap.unsubmittedEmployees.length} Employee(s) have not submitted daily closing for {date}:
                  </strong>{' '}
                  {snap.unsubmittedEmployees
                    .map((e) => `${e.employeeName} (${e.employeeRole.replace('_', ' ')})`)
                    .join(', ')}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleRemindUnsubmitted()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-900"
              >
                <Bell className="h-3.5 w-3.5" /> Send Reminder Alert
              </button>
            </div>
          )}

          {/* Status & Admin Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-bold text-slate-900">
                {closing.reportNumber || 'PREVIEW'}
              </span>
              <span className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 font-semibold text-slate-800">
                Status: {closing.status}
              </span>
              {closing.submittedByName && (
                <span className="text-slate-500">Submitted by {closing.submittedByName}</span>
              )}
              {closing.reviewedByName && (
                <span className="text-slate-500">· Reviewed by {closing.reviewedByName}</span>
              )}
            </div>
            {isAdminView && closing.id && closing.status !== 'NOT_STARTED' && (
              <div className="flex items-center gap-2">
                {closing.status !== 'APPROVED' && (
                  <button
                    type="button"
                    onClick={() => setReviewModal({ action: 'APPROVE', reason: '' })}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve Closing
                  </button>
                )}
                {closing.status !== 'APPROVED' && (
                  <button
                    type="button"
                    onClick={() => setReviewModal({ action: 'REJECT', reason: '' })}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReviewModal({ action: 'REOPEN', reason: '' })}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-400 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reopen
                </button>
              </div>
            )}
          </div>

          {/* Section F & D Summary Cards */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Section F: Final Cash Reconciliation */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2">
                F. Final Office Cash Reconciliation
              </h3>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600">Opening Office Cash</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatInr(closing.openingCash)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">+ Direct Shopkeeper Cash Received</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatInr(closing.directShopCash)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">+ Verified Employee Cash Handovers</span>
                  <span className="font-mono font-semibold tabular-nums text-emerald-700">
                    {formatInr(closing.employeeHandoverCash)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">+ Other Office Cash In</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatInr(closing.otherCashIn)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">− Approved Cash Expenses</span>
                  <span className="font-mono font-semibold tabular-nums text-rose-700">
                    {formatInr(closing.approvedCashExpenses)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">− Other Cash Paid / Deposits</span>
                  <span className="font-mono font-semibold tabular-nums text-rose-700">
                    {formatInr(closing.otherCashOut)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                  <span>Expected Office Closing Cash</span>
                  <span className="font-mono tabular-nums">
                    {formatInr(closing.expectedClosingCash)}
                  </span>
                </div>
              </div>

              {closing.status !== 'APPROVED' && (
                <form
                  onSubmit={(e) => void handleSubmitOfficeClosing(e)}
                  className="mt-3 space-y-2.5 border-t border-slate-200 pt-3"
                >
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Actual Physical Cash Count (₹)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={actualCashInput}
                        onChange={(e) => setActualCashInput(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Difference / Audit Remark
                      </label>
                      <input
                        type="text"
                        value={diffReason}
                        onChange={(e) => setDiffReason(e.target.value)}
                        placeholder="Mandatory if physical cash differs..."
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    Submit Consolidated Office Closing for Admin Approval
                  </button>
                </form>
              )}
            </div>

            {/* Section D: Online Collection Breakdown */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2">
                D. Online Collection Breakdown (Strict Non-Cash Separation)
              </h3>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <div className="text-slate-500">UPI Collections</div>
                  <div className="mt-1 font-mono text-sm font-bold tabular-nums">
                    {formatInr(closing.onlineBreakdown.upi)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <div className="text-slate-500">PhonePe Collections</div>
                  <div className="mt-1 font-mono text-sm font-bold tabular-nums">
                    {formatInr(closing.onlineBreakdown.phonePe)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <div className="text-slate-500">Bank Transfer</div>
                  <div className="mt-1 font-mono text-sm font-bold tabular-nums">
                    {formatInr(closing.onlineBreakdown.bankTransfer)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <div className="text-slate-500">Other Online / Gateway</div>
                  <div className="mt-1 font-mono text-sm font-bold tabular-nums">
                    {formatInr(closing.onlineBreakdown.otherOnline)}
                  </div>
                </div>
              </div>
              <div className="space-y-1 border-t border-slate-200 pt-2 text-xs">
                <div className="flex justify-between font-bold text-slate-900">
                  <span>Total Online Collection</span>
                  <span className="font-mono tabular-nums">
                    {formatInr(closing.totalOnlineCollection)}
                  </span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Gateway / Biller Verified</span>
                  <span className="font-mono tabular-nums">
                    {formatInr(closing.onlineBreakdown.gatewayVerified)}
                  </span>
                </div>
                <div className="flex justify-between text-amber-700">
                  <span>Pending Verification</span>
                  <span className="font-mono tabular-nums">
                    {formatInr(closing.onlineBreakdown.pendingVerification)}
                  </span>
                </div>
                <div className="flex justify-between text-rose-700">
                  <span>Failed / Reversed</span>
                  <span className="font-mono tabular-nums">
                    {formatInr(closing.onlineBreakdown.failedOrReversed)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Sections A & B: Salesman & Delivery Boy Summaries */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <h3 className="text-sm font-bold text-slate-900">
                A. Salesman Collection Summary ({snap.salesmanSummaries.length})
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-2 py-1.5">Salesman</th>
                      <th className="px-2 py-1.5 text-right">Cash</th>
                      <th className="px-2 py-1.5 text-right">Online</th>
                      <th className="px-2 py-1.5 text-right">Handover</th>
                      <th className="px-2 py-1.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {snap.salesmanSummaries.map((sm) => (
                      <tr key={sm.employeeId}>
                        <td className="px-2 py-1.5 font-medium">{sm.employeeName}</td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums">
                          {formatInr(sm.cashCollected)}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums">
                          {formatInr(sm.onlineCollected)}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums">
                          {formatInr(sm.cashHandedOver)}
                        </td>
                        <td className="px-2 py-1.5 font-semibold text-slate-700">
                          {sm.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <h3 className="text-sm font-bold text-slate-900">
                B. Delivery Boy Collection Summary ({snap.deliverySummaries.length})
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-2 py-1.5">Delivery Boy</th>
                      <th className="px-2 py-1.5 text-right">Deliv</th>
                      <th className="px-2 py-1.5 text-right">Cash</th>
                      <th className="px-2 py-1.5 text-right">Online</th>
                      <th className="px-2 py-1.5 text-right">Handover</th>
                      <th className="px-2 py-1.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {snap.deliverySummaries.map((dbItem) => (
                      <tr key={dbItem.employeeId}>
                        <td className="px-2 py-1.5 font-medium">{dbItem.employeeName}</td>
                        <td className="px-2 py-1.5 text-right font-mono">
                          {dbItem.deliveredCount}/{dbItem.assignedCount}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums">
                          {formatInr(dbItem.cashCollected)}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums">
                          {formatInr(dbItem.onlineCollected)}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums">
                          {formatInr(dbItem.cashHandedOver)}
                        </td>
                        <td className="px-2 py-1.5 font-semibold text-slate-700">
                          {dbItem.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Section E: Approved Expenses */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <h3 className="text-sm font-bold text-slate-900">
              E. Approved Expenses for {date} ({snap.expenseRows.length}) — Total:{' '}
              {formatInr(closing.totalApprovedExpenses)}
            </h3>
            {snap.expenseRows.length === 0 ? (
              <p className="text-xs text-slate-500">No approved expenses on {date}.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-2.5 py-1.5">Expense No</th>
                      <th className="px-2.5 py-1.5">Employee</th>
                      <th className="px-2.5 py-1.5">Category</th>
                      <th className="px-2.5 py-1.5">Mode</th>
                      <th className="px-2.5 py-1.5">Approved By</th>
                      <th className="px-2.5 py-1.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {snap.expenseRows.map((er) => (
                      <tr key={er.id}>
                        <td className="px-2.5 py-1.5 font-mono">{er.expenseNumber || er.id}</td>
                        <td className="px-2.5 py-1.5 font-medium">{er.employeeName}</td>
                        <td className="px-2.5 py-1.5">{er.category}</td>
                        <td className="px-2.5 py-1.5">{er.paymentMode}</td>
                        <td className="px-2.5 py-1.5 text-slate-600">{er.approvedBy}</td>
                        <td className="px-2.5 py-1.5 text-right font-mono font-semibold tabular-nums text-rose-700">
                          {formatInr(er.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent Closings History */}
          {recentClosings.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <h3 className="text-sm font-bold text-slate-900">
                Recent Office Closing Submissions
              </h3>
              <div className="flex flex-wrap gap-2">
                {recentClosings.slice(0, 8).map((rc) => (
                  <button
                    key={rc.id}
                    type="button"
                    onClick={() => setDate(rc.date)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs hover:bg-slate-100"
                  >
                    <div className="font-mono font-bold">{rc.date}</div>
                    <div className="text-[11px] text-slate-600">
                      {rc.reportNumber} · {rc.status}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* ADMIN REVIEW MODAL */}
      {reviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-300 bg-white p-5 space-y-3.5">
            <h3 className="text-base font-bold text-slate-900">
              {reviewModal.action} Daily Office Closing ({closing?.reportNumber})
            </h3>
            <textarea
              rows={3}
              value={reviewModal.reason}
              onChange={(e) =>
                setReviewModal((prev) =>
                  prev ? { ...prev, reason: e.target.value } : null
                )
              }
              placeholder={
                reviewModal.action === 'APPROVE'
                  ? 'Optional approval remarks...'
                  : 'Mandatory audit reason required...'
              }
              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewModal(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleAdminReview()}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Confirm {reviewModal.action}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
