import React, { useState, useEffect, useCallback } from 'react';
import {
  BookOpen,
  Plus,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  BookmarkCheck,
  RefreshCw,
} from 'lucide-react';
import type { DayBookDirection, DayBookPaymentMode, DayBookSummary } from '../../types/index';
import {
  erpApiFetch,
  formatDateTime,
  formatInr,
  getTodayIstIsoDate,
} from '../../utils/erpApi';
import { exportDayBookPdf, exportDayBookExcel } from '../../utils/erpReportExporter';

const RECEIVED_CATEGORIES = [
  'Employee Cash Handover',
  'Direct Shopkeeper Cash',
  'Online Customer Receipt',
  'Other Miscellaneous Income',
  'Internal Cash-to-Bank Deposit',
];

const PAID_CATEGORIES = [
  'Office Expense',
  'Petrol / Fuel',
  'Transport / Freight',
  'Labour / Helper',
  'Loading / Unloading',
  'Office Purchase / Stationery',
  'Other Approved Expense',
  'Bank Deposit (Cash Out)',
];

export const BillerDayBookPanel: React.FC = () => {
  const [date, setDate] = useState<string>(getTodayIstIsoDate());
  const [summary, setSummary] = useState<DayBookSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');

  // Opening cash edit state
  const [openingInput, setOpeningInput] = useState('');
  const [openingRemarks, setOpeningRemarks] = useState('');

  // Entry modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [direction, setDirection] = useState<DayBookDirection>('MONEY_RECEIVED');
  const [category, setCategory] = useState(RECEIVED_CATEGORIES[1]);
  const [paymentMode, setPaymentMode] = useState<DayBookPaymentMode>('CASH');
  const [amount, setAmount] = useState('');
  const [partyName, setPartyName] = useState('');
  const [reason, setReason] = useState('');
  const [utrRef, setUtrRef] = useState('');
  const [isInternalTransfer, setIsInternalTransfer] = useState(false);

  const loadDayBook = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await erpApiFetch<{ summary: DayBookSummary }>(
        `/api/day-book?date=${encodeURIComponent(date)}`
      );
      setSummary(data.summary);
      setOpeningInput(String(data.summary.openingCash));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load Day Book ledger.'
      );
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    void loadDayBook();
  }, [loadDayBook]);

  const handleConfirmOpening = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNoticeMsg('');
    setSubmitting(true);
    try {
      const res = await erpApiFetch<{ summary: DayBookSummary }>('/api/day-book/opening', {
        method: 'POST',
        body: JSON.stringify({
          date,
          openingCash: Number(openingInput || 0),
          remarks: openingRemarks.trim(),
        }),
      });
      setSummary(res.summary);
      setNoticeMsg(`Opening cash confirmed for ${date}.`);
      setOpeningRemarks('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to confirm opening cash.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNoticeMsg('');
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setErrorMsg('Amount must be greater than 0.');
      return;
    }
    if (!partyName.trim() || !reason.trim()) {
      setErrorMsg('Person/Party Name and Reason are mandatory.');
      return;
    }
    if (paymentMode !== 'CASH' && !utrRef.trim() && !isInternalTransfer) {
      setErrorMsg('UTR / Transaction Reference number is mandatory for online entries.');
      return;
    }

    setSubmitting(true);
    try {
      const idempKey = `manual-${date}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const res = await erpApiFetch<{ summary: DayBookSummary; entry: { txnNumber: string } }>(
        '/api/day-book/entries',
        {
          method: 'POST',
          body: JSON.stringify({
            idempotencyKey: idempKey,
            entryDate: date,
            direction,
            category,
            amount: amt,
            paymentMode,
            partyName: partyName.trim(),
            reason: reason.trim(),
            utrRef: utrRef.trim() || undefined,
            isInternalTransfer,
          }),
        }
      );
      setSummary(res.summary);
      setNoticeMsg(`Day Book entry ${res.entry.txnNumber} recorded.`);
      setShowAddModal(false);
      setAmount('');
      setPartyName('');
      setReason('');
      setUtrRef('');
      setIsInternalTransfer(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save Day Book entry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSnapshot = async () => {
    setErrorMsg('');
    setNoticeMsg('');
    try {
      const res = await erpApiFetch<{ savedReport: { reportNumber: string } }>(
        '/api/saved-reports/day-book-snapshot',
        {
          method: 'POST',
          body: JSON.stringify({ date }),
        }
      );
      setNoticeMsg(
        `Day Book snapshot ${res.savedReport.reportNumber} archived to Report History.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Snapshot save failed.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-slate-700" />
            Biller Day Book (Cash & Payment Ledger)
          </h2>
          <p className="text-xs text-slate-500">
            Strict channel separation across Cash in Hand, UPI, PhonePe, Bank Transfer, and Other Online modes.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
          />
          <button
            type="button"
            onClick={() => {
              setDirection('MONEY_RECEIVED');
              setCategory(RECEIVED_CATEGORIES[1]);
              setShowAddModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> Add Receipt / Expense
          </button>
          {summary && (
            <>
              <button
                type="button"
                onClick={() => void handleSaveSnapshot()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <BookmarkCheck className="h-3.5 w-3.5" /> Save Snapshot
              </button>
              <button
                type="button"
                onClick={() => exportDayBookExcel(summary)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
              </button>
              <button
                type="button"
                onClick={() => exportDayBookPdf(summary)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> PDF
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => void loadDayBook()}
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

      {summary && (
        <>
          {/* Opening Cash Carry-Forward Confirmation */}
          <form
            onSubmit={(e) => void handleConfirmOpening(e)}
            className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4"
          >
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Opening Cash Balance ({date})
              </label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={openingInput}
                  onChange={(e) => setOpeningInput(e.target.value)}
                  className="w-36 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-sm font-bold tabular-nums"
                />
                <span className="text-xs text-slate-500">
                  Carry-forward: {formatInr(summary.previousVerifiedClosingCash)}
                </span>
              </div>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Opening Cash Note (Mandatory if edited from carry-forward)
              </label>
              <input
                type="text"
                value={openingRemarks}
                onChange={(e) => setOpeningRemarks(e.target.value)}
                placeholder={
                  summary.openingConfirmed
                    ? `Confirmed by ${summary.openingRecord?.confirmedByName || 'Biller'}`
                    : 'Optional confirmation note...'
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {summary.openingConfirmed ? 'Update Opening Cash' : 'Confirm Opening Cash'}
            </button>
          </form>

          {/* 5 Strict Separated Balance Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-slate-300 bg-slate-900 p-3.5 text-white">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                1. Cash in Hand
              </div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums">
                {formatInr(summary.closingCashInHand)}
              </div>
              <div className="mt-1 text-[11px] text-slate-300">
                Open {formatInr(summary.openingCash)} + In {formatInr(summary.cashReceived)} − Out{' '}
                {formatInr(summary.cashPaid)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                2. UPI Balance
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                {formatInr(summary.upiNet)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                In {formatInr(summary.upiReceived)} · Out {formatInr(summary.upiPaid)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                3. PhonePe Balance
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                {formatInr(summary.phonepeNet)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                In {formatInr(summary.phonepeReceived)} · Out {formatInr(summary.phonepePaid)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                4. Bank Transfer
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                {formatInr(summary.bankNet)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                In {formatInr(summary.bankReceived)} · Out {formatInr(summary.bankPaid)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                5. Other Online
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                {formatInr(summary.otherOnlineNet)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Total Online: {formatInr(summary.totalOnlineBalance)}
              </div>
            </div>
          </div>

          {/* Chronological Ledger */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-700">
              Chronological Transactions ({summary.entries.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-white text-slate-600">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Txn No / Time</th>
                    <th className="px-3 py-2 font-semibold">Direction</th>
                    <th className="px-3 py-2 font-semibold">Category & Reason</th>
                    <th className="px-3 py-2 font-semibold">Party / Staff</th>
                    <th className="px-3 py-2 font-semibold">Mode / UTR</th>
                    <th className="px-3 py-2 font-semibold text-right">Amount</th>
                    <th className="px-3 py-2 font-semibold">Entered By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {summary.entries.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        No Day Book transactions recorded for {date} yet.
                      </td>
                    </tr>
                  ) : (
                    summary.entries.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2">
                          <div className="font-mono font-bold text-slate-900">
                            {entry.txnNumber}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {formatDateTime(entry.entryDateTime)}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                              entry.direction === 'MONEY_RECEIVED'
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                : 'border-rose-300 bg-rose-50 text-rose-700'
                            }`}
                          >
                            {entry.direction === 'MONEY_RECEIVED' ? 'RECEIVED (+)' : 'PAID (−)'}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900">{entry.category}</div>
                          <div className="text-[11px] text-slate-500">{entry.reason}</div>
                        </td>
                        <td className="px-3 py-2 font-medium text-slate-800">
                          {entry.partyName}
                        </td>
                        <td className="px-3 py-2">
                          <span className="font-semibold text-slate-800">
                            {entry.paymentMode}
                          </span>
                          {entry.utrRef && (
                            <div className="font-mono text-[11px] text-slate-500">
                              Ref: {entry.utrRef}
                            </div>
                          )}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-mono font-bold tabular-nums ${
                            entry.direction === 'MONEY_RECEIVED'
                              ? 'text-emerald-700'
                              : 'text-rose-700'
                          }`}
                        >
                          {entry.direction === 'MONEY_RECEIVED' ? '+' : '−'}
                          {formatInr(entry.amount)}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{entry.enteredByName}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ADD DAY BOOK ENTRY MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form
            onSubmit={(e) => void handleAddEntry(e)}
            className="w-full max-w-lg rounded-xl border border-slate-300 bg-white p-5 space-y-3.5"
          >
            <h3 className="text-base font-bold text-slate-900">
              Record Day Book Receipt / Payment
            </h3>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setDirection('MONEY_RECEIVED');
                  setCategory(RECEIVED_CATEGORIES[1]);
                }}
                className={`rounded-lg border py-2 text-xs font-semibold ${
                  direction === 'MONEY_RECEIVED'
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                Money Received (+)
              </button>
              <button
                type="button"
                onClick={() => {
                  setDirection('MONEY_PAID');
                  setCategory(PAID_CATEGORIES[0]);
                }}
                className={`rounded-lg border py-2 text-xs font-semibold ${
                  direction === 'MONEY_PAID'
                    ? 'border-rose-700 bg-rose-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                Money Paid (−)
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {(direction === 'MONEY_RECEIVED'
                    ? RECEIVED_CATEGORIES
                    : PAID_CATEGORIES
                  ).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Mode
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as DayBookPaymentMode)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="PHONEPE">PhonePe</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="OTHER_ONLINE">Other Online</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Person / Shop / Party Name
                </label>
                <input
                  type="text"
                  required
                  value={partyName}
                  onChange={(e) => setPartyName(e.target.value)}
                  placeholder="e.g. Sharma Kirana / Petrol Pump"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            {paymentMode !== 'CASH' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  UTR / Reference Number
                </label>
                <input
                  type="text"
                  value={utrRef}
                  onChange={(e) => setUtrRef(e.target.value)}
                  placeholder="Mandatory for online payments"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Reason / Particulars
              </label>
              <textarea
                rows={2}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Clear description for ledger audit..."
                className="w-full rounded-lg border border-slate-300 p-2 text-xs"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={isInternalTransfer}
                onChange={(e) => setIsInternalTransfer(e.target.checked)}
              />
              Mark as Internal Transfer (Cash-to-Bank Deposit — excluded from Sales income)
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Save Day Book Entry
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
