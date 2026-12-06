import React, { useMemo, useState } from 'react';
import { CheckCircle2, Lock, Send } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const SalesmanCollectionClosingCard: React.FC<{ role?: 'SALESMAN' | 'DELIVERY_BOY' }> = ({
  role = 'SALESMAN',
}) => {
  const {
    currentUser,
    orders,
    salesmanCollectionEntries,
    deliveryCollectionEntries,
    employeeCollectionClosings,
    submitEmployeeCollectionClosing,
  } = useApp();

  const todayIso = new Date().toISOString().slice(0, 10);

  const defaults = useMemo(() => {
    if (!currentUser) return { orderVal: 0, invVal: 0, cash: 0, upi: 0, bank: 0, cheque: 0 };
    if (role === 'SALESMAN') {
      const todayOrds = orders.filter(
        o => o.salesmanId === currentUser.id && (o.createdAt || '').slice(0, 10) === todayIso
      );
      const todayCols = salesmanCollectionEntries.filter(
        c => c.salesmanId === currentUser.id && (c.collectedAt || '').slice(0, 10) === todayIso
      );
      return {
        orderVal: todayOrds.length,
        invVal: todayOrds.reduce((s, o) => s + (o.busyInvoiceAmount || 0), 0),
        cash: todayCols.filter(c => c.mode === 'CASH').reduce((s, c) => s + c.amount, 0),
        upi: todayCols.filter(c => ['UPI', 'PHONEPE_QR', 'GPAY', 'PAYTM'].includes(c.mode)).reduce((s, c) => s + c.amount, 0),
        bank: todayCols.filter(c => c.mode === 'NETBANKING').reduce((s, c) => s + c.amount, 0),
        cheque: todayCols.filter(c => c.mode === 'CHEQUE').reduce((s, c) => s + c.amount, 0),
      };
    }
    const todayCols = deliveryCollectionEntries.filter(
      c => c.deliveryBoyId === currentUser.id && (c.collectedAt || '').slice(0, 10) === todayIso
    );
    return {
      orderVal: 0,
      invVal: 0,
      cash: todayCols.filter(c => c.method === 'CASH').reduce((s, c) => s + c.amountCollected, 0),
      upi: todayCols.filter(c => ['UPI', 'PHONEPE_QR', 'GPAY', 'PAYTM'].includes(c.method)).reduce((s, c) => s + c.amountCollected, 0),
      bank: todayCols.filter(c => c.method === 'NETBANKING').reduce((s, c) => s + c.amountCollected, 0),
      cheque: todayCols.filter(c => c.method === 'CHEQUE').reduce((s, c) => s + c.amountCollected, 0),
    };
  }, [currentUser, role, orders, salesmanCollectionEntries, deliveryCollectionEntries, todayIso]);

  const myTodayClosing = useMemo(
    () =>
      employeeCollectionClosings.find(
        c => c.employeeId === currentUser?.id && c.closingDate === todayIso
      ),
    [employeeCollectionClosings, currentUser?.id, todayIso]
  );

  const [cashSubmitted, setCashSubmitted] = useState<number>(defaults.cash);
  const [notes, setNotes] = useState('');
  const [pendingCashReason, setPendingCashReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const totalOnline = defaults.upi + defaults.bank;
  const totalCollected = defaults.cash + totalOnline + defaults.cheque;
  const pendingCash = Math.max(0, defaults.cash - cashSubmitted);

  if (myTodayClosing?.status === 'CLOSED') {
    return (
      <div className="bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white rounded-[14px] border border-[#203F52] p-4 text-xs flex flex-wrap items-center justify-between gap-2 mi-animate-in">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#13A89E]/20 flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4 text-[#7EE6DE]" />
          </div>
          <div>
            <strong className="text-sm font-bold block">आज की पेमेंट क्लोज़िंग लॉक (CLOSED) हो चुकी है</strong>
            <div className="text-[11px] text-[#C8D8E2] font-mono tabular-nums mt-0.5">
              Collected: ₹{myTodayClosing.totalCollected.toLocaleString('en-IN')} · Cash Received: ₹
              {(myTodayClosing.actualCashReceived ?? myTodayClosing.cashSubmitted).toLocaleString('en-IN')} · Verified by{' '}
              {myTodayClosing.verifiedByName || 'Biller'}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mi-card p-4 sm:p-5 space-y-3.5 text-xs text-[var(--erp-text)] mi-animate-in">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-bold text-sm text-[var(--erp-text)]">
            MY DAILY COLLECTION CLOSING — Cash vs Online/QR Summary
          </h3>
          <p className="text-[11px] text-[var(--erp-muted)]">
            Cash (हैंडओवर तक PENDING_CLOSING) व Online/Dynamic QR/Bank/Cheque की अलग-अलग पुष्टि कर बिलर को दैनिक क्लोज़िंग भेजें
          </p>
        </div>
        {myTodayClosing && (
          <span className="font-semibold text-[11px] text-[#B88428] dark:text-[#E5B86B]">
            Status: {myTodayClosing.status}
          </span>
        )}
      </div>

      {msg && (
        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {err && (
        <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 font-bold">
          {err}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 font-mono tabular-nums text-[11px]">
        <div className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
          <span className="text-[10px] text-[var(--erp-muted)] font-sans block">Total Collected</span>
          <strong className="text-sm text-[var(--erp-text)]">₹{totalCollected.toLocaleString('en-IN')}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30">
          <span className="text-[10px] text-amber-800 dark:text-amber-300 font-sans block">Cash (To Handover)</span>
          <strong className="text-sm text-amber-900 dark:text-amber-200">₹{defaults.cash.toLocaleString('en-IN')}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/25">
          <span className="text-[10px] text-[#0F8C84] dark:text-[#7EE6DE] font-sans block">Online (UPI / QR / Bank)</span>
          <strong className="text-sm text-[#142B3B] dark:text-[#7EE6DE]">₹{totalOnline.toLocaleString('en-IN')}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-[#203F52]/10 border border-[#203F52]/25 dark:bg-[#203F52]/40 dark:border-[#2A5168]">
          <span className="text-[10px] text-[#203F52] dark:text-[#C8D8E2] font-sans block">Bank Transfer</span>
          <strong className="text-sm text-[#142B3B] dark:text-white">₹{defaults.bank.toLocaleString('en-IN')}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-[#E5B86B]/18 border border-[#E5B86B]/40">
          <span className="text-[10px] text-[#8E6114] dark:text-[#E5B86B] font-sans block">Cheque</span>
          <strong className="text-sm text-[#142B3B] dark:text-[#E5B86B]">₹{defaults.cheque.toLocaleString('en-IN')}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25">
          <span className="text-[10px] text-rose-700 dark:text-rose-300 font-sans block">Cash Difference</span>
          <strong className="text-sm text-rose-700 dark:text-rose-300">₹{pendingCash.toLocaleString('en-IN')}</strong>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block font-semibold text-[var(--erp-text)] mb-1">Cash Handed Over / Submitted (₹)</label>
          <input
            type="number"
            min={0}
            value={cashSubmitted}
            onChange={e => setCashSubmitted(Math.max(0, Number(e.target.value) || 0))}
            className="mi-input w-full font-mono font-bold"
          />
        </div>
        <div>
          <label className="block font-semibold text-[var(--erp-text)] mb-1">
            Discrepancy / Pending Cash Remark {pendingCash > 0 ? '*' : '(Optional)'}
          </label>
          <input
            type="text"
            value={pendingCashReason}
            onChange={e => setPendingCashReason(e.target.value)}
            placeholder={pendingCash > 0 ? `₹${pendingCash} नकद अंतर/बकाया कारण लिखें...` : 'यदि कोई कैश अंतर हो तो कारण'}
            className="mi-input w-full"
          />
        </div>
        <div>
          <label className="block font-semibold text-[var(--erp-text)] mb-1">Remarks / Hard Copy &amp; UTR Summary</label>
          <input
            type="text"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="दैनिक क्लोज़िंग टिप्पणी..."
            className="mi-input w-full"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={busy || (pendingCash > 0 && !pendingCashReason.trim())}
          onClick={async () => {
            setBusy(true);
            setErr(null);
            const res = await submitEmployeeCollectionClosing({
              date: todayIso,
              orderValueTotal: defaults.orderVal,
              invoiceAmountTotal: defaults.invVal,
              cashTotal: defaults.cash,
              upiTotal: defaults.upi,
              bankTransferTotal: defaults.bank,
              chequeTotal: defaults.cheque,
              cashSubmitted,
              remarks: [pendingCashReason.trim() ? `Pending Cash: ${pendingCashReason.trim()}` : '', notes.trim()].filter(Boolean).join(' · ') || undefined,
            });
            setBusy(false);
            if (!res.success) {
              setErr(res.error || 'क्लोज़िंग सबमिट विफल');
              return;
            }
            setMsg('दैनिक पेमेंट क्लोज़िंग सफलतापूर्वक बिलर सत्यापन के लिए भेजी गई!');
          }}
          className="mi-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{busy ? 'Sending...' : 'Submit Daily Collection Closing'}</span>
        </button>
      </div>
    </div>
  );
};
