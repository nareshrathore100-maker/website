import React, { useState, useEffect, useCallback } from 'react';
import {
  Banknote,
  CheckCircle2,
  Download,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import type { EmployeeCashHandoverV2 } from '../../types/index';
import { erpApiFetch, formatDateTime, formatInr } from '../../utils/erpApi';
import { exportCashHandoverReceiptPdf } from '../../utils/erpReportExporter';

export const EmployeeCashHandoverCentre: React.FC = () => {
  const [handovers, setHandovers] = useState<EmployeeCashHandoverV2[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');

  const [verifyingHo, setVerifyingHo] = useState<EmployeeCashHandoverV2 | null>(null);
  const [actualReceivedInput, setActualReceivedInput] = useState('');
  const [diffReason, setDiffReason] = useState('');

  const loadHandovers = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      if (roleFilter !== 'ALL') qs.set('role', roleFilter);
      const data = await erpApiFetch<{ handovers: EmployeeCashHandoverV2[] }>(
        `/api/handovers-v2?${qs.toString()}`
      );
      setHandovers(data.handovers || []);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load Employee Cash Handovers.'
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, roleFilter]);

  useEffect(() => {
    void loadHandovers();
  }, [loadHandovers]);

  const openVerifyModal = (ho: EmployeeCashHandoverV2) => {
    setVerifyingHo(ho);
    setActualReceivedInput(String(ho.submittedAmount));
    setDiffReason('');
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyingHo) return;
    const actualAmt = Number(actualReceivedInput);
    if (!Number.isFinite(actualAmt) || actualAmt < 0) {
      setErrorMsg('Enter a valid non-negative actual physical cash count.');
      return;
    }
    const diff = Number((verifyingHo.submittedAmount - actualAmt).toFixed(2));
    if (Math.abs(diff) > 0.01 && !diffReason.trim()) {
      setErrorMsg(
        `Difference of ${formatInr(diff)} detected. Mandatory reason is required.`
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    setNoticeMsg('');
    try {
      const res = await erpApiFetch<{
        handover: EmployeeCashHandoverV2;
        dayBookEntryId: string;
      }>(`/api/handovers-v2/${verifyingHo.id}/verify`, {
        method: 'POST',
        body: JSON.stringify({
          actualReceivedAmount: actualAmt,
          differenceReason: diffReason.trim() || undefined,
        }),
      });
      setNoticeMsg(
        `Handover ${res.handover.handoverNumber} marked ${res.handover.status} and posted once to Day Book (${res.dayBookEntryId || '₹0'}).`
      );
      setVerifyingHo(null);
      await loadHandovers();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Cash handover verification failed.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const pendingCount = handovers.filter((h) => h.status === 'PENDING').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Banknote className="h-5 w-5 text-slate-700" />
            Employee Cash Handover Verification ({pendingCount} Pending)
          </h2>
          <p className="text-xs text-slate-500">
            Verify Salesman & Delivery Boy physical cash counts once — automatically posts a single verified receipt into Biller Day Book without double counting.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadHandovers()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap gap-1.5">
          {['ALL', 'PENDING', 'VERIFIED', 'DIFFERENCE_FOUND'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                statusFilter === st
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          {['ALL', 'SALESMAN', 'DELIVERY_BOY'].map((rl) => (
            <button
              key={rl}
              type="button"
              onClick={() => setRoleFilter(rl)}
              className={`rounded-lg border px-3 py-1 text-xs font-semibold ${
                roleFilter === rl
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 bg-white text-slate-700'
              }`}
            >
              {rl === 'ALL' ? 'All Roles' : rl.replace('_', ' ')}
            </button>
          ))}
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

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Handover No / Date</th>
                <th className="px-3 py-2.5 font-semibold">Employee</th>
                <th className="px-3 py-2.5 font-semibold text-right">Submitted Cash</th>
                <th className="px-3 py-2.5 font-semibold text-right">Actual Received</th>
                <th className="px-3 py-2.5 font-semibold text-right">Difference</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-3 py-2.5 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Loading handovers...
                  </td>
                </tr>
              ) : handovers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No cash handovers found.
                  </td>
                </tr>
              ) : (
                handovers.map((ho) => (
                  <tr key={ho.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5">
                      <div className="font-mono font-bold text-slate-900">
                        {ho.handoverNumber}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {ho.date} · {formatDateTime(ho.submittedAt)}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900">{ho.employeeName}</div>
                      <div className="text-[11px] text-slate-500">
                        {ho.employeeRole.replace('_', ' ')}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                      {formatInr(ho.submittedAmount)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums text-slate-900">
                      {ho.actualReceivedAmount !== undefined
                        ? formatInr(ho.actualReceivedAmount)
                        : '—'}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-mono font-bold tabular-nums ${
                        Math.abs(ho.differenceAmount) > 0.01
                          ? 'text-rose-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {formatInr(ho.differenceAmount)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                          ho.status === 'VERIFIED'
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                            : ho.status === 'DIFFERENCE_FOUND'
                            ? 'border-rose-300 bg-rose-50 text-rose-700'
                            : 'border-amber-300 bg-amber-50 text-amber-800'
                        }`}
                      >
                        {ho.status}
                      </span>
                      {ho.differenceReason && (
                        <div className="mt-1 text-[11px] text-rose-700">
                          {ho.differenceReason}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {ho.status === 'PENDING' && !ho.dayBookEntryId && (
                          <button
                            type="button"
                            onClick={() => openVerifyModal(ho)}
                            className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Verify Physical Cash
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => exportCashHandoverReceiptPdf(ho)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Download className="h-3 w-3" /> Receipt PDF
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

      {/* VERIFY MODAL */}
      {verifyingHo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form
            onSubmit={(e) => void handleVerifySubmit(e)}
            className="w-full max-w-md rounded-xl border border-slate-300 bg-white p-5 space-y-4"
          >
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Verify Physical Cash Handover ({verifyingHo.handoverNumber})
              </h3>
              <p className="text-xs text-slate-500">
                {verifyingHo.employeeName} ({verifyingHo.employeeRole}) · Submitted:{' '}
                <strong>{formatInr(verifyingHo.submittedAmount)}</strong>
              </p>
            </div>

            {verifyingHo.denominations && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-600">
                Denomination breakdown provided by employee:{' '}
                {Object.entries(verifyingHo.denominations)
                  .filter(([, count]) => Number(count || 0) > 0)
                  .map(([note, count]) => `${note.replace('n', '₹')}: ${count}`)
                  .join(' | ') || 'None'}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Actual Physical Cash Received by Biller (₹)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={actualReceivedInput}
                onChange={(e) => setActualReceivedInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm font-bold"
              />
            </div>

            {Math.abs(verifyingHo.submittedAmount - Number(actualReceivedInput || 0)) >
              0.01 && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="h-4 w-4 text-amber-700" />
                  Difference:{' '}
                  {formatInr(
                    verifyingHo.submittedAmount - Number(actualReceivedInput || 0)
                  )}
                </div>
                <textarea
                  rows={2}
                  required
                  value={diffReason}
                  onChange={(e) => setDiffReason(e.target.value)}
                  placeholder="Mandatory explanation for cash shortage / excess..."
                  className="w-full rounded border border-amber-300 bg-white p-2 text-xs"
                />
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVerifyingHo(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                Confirm & Post to Day Book
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
