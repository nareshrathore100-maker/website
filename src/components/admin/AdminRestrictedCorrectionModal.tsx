import React, { useState } from 'react';
import { Lock, Unlock, ShieldAlert, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const AdminRestrictedCorrectionModal: React.FC = () => {
  const {
    orders,
    employeeCollectionClosings,
    adminUnlockOrder,
    reopenEmployeeCollectionClosing,
  } = useApp();

  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [orderUnlockReason, setOrderUnlockReason] = useState('');
  const [selectedClosingId, setSelectedClosingId] = useState('');
  const [closingReopenReason, setClosingReopenReason] = useState('');
  const [confirmStep, setConfirmStep] = useState<'NONE' | 'ORDER' | 'CLOSING'>('NONE');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const lockedOrders = orders.filter(
    (o) =>
      o.status === 'BILLED_DISPATCHED' ||
      o.status === 'PACKED' ||
      o.status === 'DELIVERED' ||
      Boolean(o.busyInvoiceNumber)
  );

  const closedClosings = employeeCollectionClosings.filter(
    (c) => c.status === 'CLOSED' || c.status === 'VERIFIED'
  );

  const chosenOrder = lockedOrders.find((o) => o.id === selectedOrderId);
  const chosenClosing = closedClosings.find((c) => c.id === selectedClosingId);

  const handleConfirmUnlockOrder = async () => {
    if (!chosenOrder || orderUnlockReason.trim().length < 3) return;
    setBusy(true);
    setFeedback(null);
    const res = await adminUnlockOrder(chosenOrder.id, orderUnlockReason.trim());
    setBusy(false);
    setConfirmStep('NONE');
    if (res.success) {
      setFeedback({
        type: 'ok',
        msg: `Order ${chosenOrder.orderNumber} नियंत्रित संशोधन हेतु अनलॉक किया गया (Audit Logged)।`,
      });
      setSelectedOrderId('');
      setOrderUnlockReason('');
    } else {
      setFeedback({ type: 'err', msg: res.error || 'Unlock failed' });
    }
  };

  const handleConfirmReopenClosing = async () => {
    if (!chosenClosing || closingReopenReason.trim().length < 3) return;
    setBusy(true);
    setFeedback(null);
    const res = await reopenEmployeeCollectionClosing(chosenClosing.id, closingReopenReason.trim());
    setBusy(false);
    setConfirmStep('NONE');
    if (res.success) {
      setFeedback({
        type: 'ok',
        msg: `${chosenClosing.employeeName} (${chosenClosing.closingDate}) का क्लोज़्ड डेली खाता पुनः खोला गया।`,
      });
      setSelectedClosingId('');
      setClosingReopenReason('');
    } else {
      setFeedback({ type: 'err', msg: res.error || 'Reopen closing failed' });
    }
  };

  return (
    <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-3">
        <div>
          <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600" />
            <span>Type 3: नियंत्रित अनलॉक व लॉक्ड रिकॉर्ड सुधार (Restricted Records Governance)</span>
          </h3>
          <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
            लॉक हो चुके ऑर्डर्स, BUSY बिल व बंद किए गए दैनिक खातों में सीधा संपादन वर्जित है — केवल कारण व पुष्टि के बाद नियंत्रित Unlock/Reopen संभव है।
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border font-semibold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Card A: Unlock Locked Order */}
        <div className="p-4 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-sm flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-amber-600" />
              <span>Locked Order / Billed Record Unlock</span>
            </span>
            <span className="font-mono text-[11px] text-[var(--erp-muted)] tabular-nums">
              {lockedOrders.length} locked
            </span>
          </div>

          <select
            value={selectedOrderId}
            onChange={(e) => setSelectedOrderId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] font-semibold"
          >
            <option value="">-- अनलॉक करने हेतु ऑर्डर चुनें --</option>
            {lockedOrders.slice(0, 40).map((o) => (
              <option key={o.id} value={o.id}>
                {o.orderNumber} · {o.retailerName} · ₹{o.totalAmount.toLocaleString('en-IN')} ({o.status})
              </option>
            ))}
          </select>

          <input
            type="text"
            value={orderUnlockReason}
            onChange={(e) => setOrderUnlockReason(e.target.value)}
            placeholder="अनलॉक करने का अनिवार्य कारण लिखें..."
            className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)]"
          />

          <button
            type="button"
            disabled={!chosenOrder || orderUnlockReason.trim().length < 3 || busy}
            onClick={() => setConfirmStep('ORDER')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-40 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Unlock className="w-4 h-4" />
            <span>Controlled Unlock (पुष्टि सहित)</span>
          </button>
        </div>

        {/* Card B: Reopen Closed Daily Cash Closing */}
        <div className="p-4 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-sm flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-rose-600" />
              <span>Reopen Closed Daily Collection Account</span>
            </span>
            <span className="font-mono text-[11px] text-[var(--erp-muted)] tabular-nums">
              {closedClosings.length} closed
            </span>
          </div>

          <select
            value={selectedClosingId}
            onChange={(e) => setSelectedClosingId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] font-semibold"
          >
            <option value="">-- पुनः खोलने हेतु डे-क्लोजिंग चुनें --</option>
            {closedClosings.slice(0, 40).map((c) => (
              <option key={c.id} value={c.id}>
                {c.closingDate} · {c.employeeName} · ₹{c.cashSubmitted.toLocaleString('en-IN')} ({c.status})
              </option>
            ))}
          </select>

          <input
            type="text"
            value={closingReopenReason}
            onChange={(e) => setClosingReopenReason(e.target.value)}
            placeholder="खाता पुनः खोलने का अनिवार्य कारण लिखें..."
            className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)]"
          />

          <button
            type="button"
            disabled={!chosenClosing || closingReopenReason.trim().length < 3 || busy}
            onClick={() => setConfirmStep('CLOSING')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 disabled:opacity-40 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Unlock className="w-4 h-4" />
            <span>Reopen Closed Account</span>
          </button>
        </div>
      </div>

      {/* In-app Confirmation Overlay */}
      {confirmStep !== 'NONE' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-sm">
                  {confirmStep === 'ORDER'
                    ? `क्या आप ${chosenOrder?.orderNumber} को अनलॉक करना चाहते हैं?`
                    : `क्या आप ${chosenClosing?.employeeName} (${chosenClosing?.closingDate}) का क्लोज़्ड खाता पुनः खोलना चाहते हैं?`}
                </h4>
                <p className="text-[11px] text-[var(--erp-muted)] mt-1">
                  यह एक संवेदनशील Type-3 प्रशासनिक क्रिया है। आपका कारण व एडमिन आईडी स्थायी ऑडिट इतिहास में दर्ज किया जाएगा।
                </p>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] text-[11px]">
              <strong>कारण:</strong>{' '}
              {confirmStep === 'ORDER' ? orderUnlockReason : closingReopenReason}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmStep('NONE')}
                className="px-4 py-2 rounded-xl border border-[var(--erp-border)] font-bold cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  confirmStep === 'ORDER'
                    ? void handleConfirmUnlockOrder()
                    : void handleConfirmReopenClosing()
                }
                className="px-4 py-2 rounded-xl bg-rose-700 text-white font-bold cursor-pointer"
              >
                {busy ? 'प्रक्रिया जारी...' : 'पुष्टि करें (Confirm Action)'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
