import React, { useEffect, useState } from 'react';
import {
  FileText,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Eye,
  ArrowRightLeft,
} from 'lucide-react';
import { FinancialReconciliationReport, useApp } from '../../context/AppContext';
import { Order } from '../../types';

interface AdminBillingFinanceTabProps {
  initialView?: 'BILLING' | 'CREDIT_NOTES' | 'RECONCILIATION';
  onViewOrderInvoice: (order: Order) => void;
}

export const AdminBillingFinanceTab: React.FC<AdminBillingFinanceTabProps> = ({
  initialView = 'BILLING',
  onViewOrderInvoice,
}) => {
  const {
    orders,
    retailers,
    users,
    payments,
    purchases,
    returns,
    billCorrections,
    creditDebitNotes,
    linkBusyInvoice,
    submitBillCorrection,
    resolveBillCorrection,
    createCreditDebitNote,
    updateCreditDebitNote,
    fetchFinancialReconciliation,
  } = useApp();

  const [subView, setSubView] = useState<'BILLING' | 'CREDIT_NOTES' | 'RECONCILIATION'>(initialView);
  const [reconciliation, setReconciliation] = useState<FinancialReconciliationReport | null>(null);

  // Invoice Link / Replace Form
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [busyInvoiceNo, setBusyInvoiceNo] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState(new Date().toISOString().slice(0, 10));
  const [deliveryBoyId, setDeliveryBoyId] = useState('');

  // Bill Correction Inline Form
  const [correctionOrderId, setCorrectionOrderId] = useState<string>('');
  const [corrNewInvoiceNo, setCorrNewInvoiceNo] = useState('');
  const [corrNewAmount, setCorrNewAmount] = useState<number>(0);
  const [corrBusyRef, setCorrBusyRef] = useState('');
  const [corrReason, setCorrReason] = useState('');

  // Credit/Debit Note Form
  const [noteForm, setNoteForm] = useState({
    type: 'CREDIT_NOTE' as 'CREDIT_NOTE' | 'DEBIT_NOTE',
    retailerId: retailers[0]?.id || '',
    orderId: '',
    amount: 500,
    reason: '',
    invoiceNumber: '',
    applyImmediately: false,
  });

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setSubView(initialView);
  }, [initialView]);

  const loadRecon = async () => {
    const data = await fetchFinancialReconciliation();
    if (data) setReconciliation(data);
  };

  useEffect(() => {
    if (subView === 'RECONCILIATION') {
      void loadRecon();
    }
  }, [subView]);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const billableOrders = orders.filter(
    o =>
      o.status === 'PACKED' ||
      o.status === 'PENDING_BILLING' ||
      o.status === 'BILLED_DISPATCHED' ||
      o.status === 'DELIVERED'
  );
  const deliveryBoys = users.filter(u => u.role === 'DELIVERY_BOY' && u.status === 'ACTIVE');

  const handleCreateBusyInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!selectedOrderId || !busyInvoiceNo.trim()) {
      setErrorMsg('कृपया ऑर्डर और BUSY Invoice नंबर चुनें।');
      return;
    }
    const res = await linkBusyInvoice(
      selectedOrderId,
      busyInvoiceNo.trim(),
      pdfUrl.trim(),
      expectedDeliveryDate,
      deliveryBoyId || 'UNASSIGNED'
    );
    if (!res.success) {
      setErrorMsg(res.error || 'Invoice linking failed');
      return;
    }
    setBusyInvoiceNo('');
    setPdfUrl('');
    notify('BUSY इनवॉइस सफलतापूर्वक जनरेट/अपडेट हुआ व लेजर सिंक हो गया!');
  };

  const handleBillCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!correctionOrderId || !corrReason.trim()) return;
    const res = await submitBillCorrection(correctionOrderId, {
      newBusyInvoiceNumber: corrNewInvoiceNo.trim() || undefined,
      newAmount: Number(corrNewAmount),
      reason: corrReason.trim(),
      busyAdjustmentRef: corrBusyRef.trim() || undefined,
    });
    if (!res.success) {
      setErrorMsg(res.error || 'Bill correction failed');
      return;
    }
    setCorrectionOrderId('');
    setCorrReason('');
    notify('बिल संशोधन अनुरोध दर्ज हुआ — ऑडिट लॉग व लेजर अनुमोदन के लिए तैयार है!');
  };

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!noteForm.retailerId || !noteForm.reason.trim()) return;
    const res = await createCreditDebitNote({
      type: noteForm.type,
      retailerId: noteForm.retailerId,
      orderId: noteForm.orderId || undefined,
      amount: Number(noteForm.amount) || 0,
      reason: noteForm.reason.trim(),
      invoiceNumber: noteForm.invoiceNumber.trim() || undefined,
      applyImmediately: noteForm.applyImmediately,
    });
    if (!res.success) {
      setErrorMsg(res.error || 'Note creation failed');
      return;
    }
    setNoteForm(p => ({ ...p, reason: '', invoiceNumber: '' }));
    notify(`${noteForm.type === 'CREDIT_NOTE' ? 'Credit Note' : 'Debit Note'} सुरक्षित दर्ज हो गया!`);
  };

  // Live financial overview metrics
  const totalSales = orders.filter(o => o.status !== 'CANCELLED').reduce((s, o) => s + o.totalAmount, 0);
  const totalPurchase = purchases.filter(p => p.type === 'PURCHASE').reduce((s, p) => s + p.totalAmount, 0);
  const verifiedPayments = payments.filter(p => p.status === 'VERIFIED');
  const totalCollection = verifiedPayments.reduce((s, p) => s + p.amount, 0);
  const cashColl = verifiedPayments.filter(p => p.mode === 'CASH').reduce((s, p) => s + p.amount, 0);
  const upiColl = verifiedPayments.filter(p => p.mode === 'UPI' || p.mode === 'PHONEPE_QR').reduce((s, p) => s + p.amount, 0);
  const bankColl = verifiedPayments.filter(p => p.mode === 'NETBANKING' || p.mode === 'CHEQUE').reduce((s, p) => s + p.amount, 0);
  const totalOutstanding = retailers.reduce((s, r) => s + (r.currentDue || 0), 0);
  const totalReturnsVal = returns.filter(r => r.status !== 'REJECTED').reduce((s, r) => s + r.creditAmount, 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-700" />
            <span>सेंट्रल बिलिंग, BUSY इनवॉइसिंग व फाइनेंस नियंत्रण (Biller Parity & Finance Control)</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Admin के पास Biller के सभी अधिकार: BUSY बिल बनाना/बदलना, बिल व पेमेंट करेक्शन, Credit/Debit Notes और Reconciliation
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            onClick={() => setSubView('BILLING')}
            className={`px-3 py-2 rounded-xl font-bold cursor-pointer whitespace-nowrap ${
              subView === 'BILLING' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            बिल व संशोधन ({billableOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('CREDIT_NOTES')}
            className={`px-3 py-2 rounded-xl font-bold cursor-pointer whitespace-nowrap ${
              subView === 'CREDIT_NOTES' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Credit / Debit Notes ({creditDebitNotes.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('RECONCILIATION')}
            className={`px-3 py-2 rounded-xl font-bold cursor-pointer whitespace-nowrap ${
              subView === 'RECONCILIATION' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            BUSY बनाम ERP मिलान (Reconciliation)
          </button>
        </div>
      </div>

      {/* Financial Overview Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 text-xs font-mono tabular-nums">
        <div className="p-3.5 rounded-xl bg-slate-900 text-white">
          <span className="font-sans text-slate-300 block text-[11px]">कुल बिक्री (Sales)</span>
          <strong className="text-base mt-1 block">₹{Math.round(totalSales).toLocaleString('en-IN')}</strong>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-slate-200">
          <span className="font-sans text-slate-500 block text-[11px]">कुल खरीद (Purchase)</span>
          <strong className="text-base text-slate-900 mt-1 block">₹{Math.round(totalPurchase).toLocaleString('en-IN')}</strong>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-slate-200">
          <span className="font-sans text-slate-500 block text-[11px]">कुल वसूली (Verified)</span>
          <strong className="text-base text-emerald-700 mt-1 block">₹{Math.round(totalCollection).toLocaleString('en-IN')}</strong>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-slate-200">
          <span className="font-sans text-slate-500 block text-[11px]">कुल बकाया (Receivables)</span>
          <strong className="text-base text-rose-700 mt-1 block">₹{Math.round(totalOutstanding).toLocaleString('en-IN')}</strong>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-slate-200">
          <span className="font-sans text-slate-500 block text-[11px]">कैश / UPI / बैंक</span>
          <strong className="text-[11px] text-slate-800 mt-1 block">
            ₹{Math.round(cashColl)} / ₹{Math.round(upiColl)} / ₹{Math.round(bankColl)}
          </strong>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-slate-200">
          <span className="font-sans text-slate-500 block text-[11px]">सेल्स रिटर्न / CN-DN</span>
          <strong className="text-base text-amber-700 mt-1 block">₹{Math.round(totalReturnsVal).toLocaleString('en-IN')}</strong>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* SUBVIEW 1: BILLING & BILL CORRECTIONS */}
      {subView === 'BILLING' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleCreateBusyInvoice} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
            <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-2">
              BUSY इनवॉइस जनरेट / PDF लिंक करें (Admin = Full Biller Rights)
            </h3>
            <div>
              <label className="block font-bold text-slate-700 mb-1">पैक / बिल योग्य आर्डर चुनें *</label>
              <select
                required
                value={selectedOrderId}
                onChange={e => setSelectedOrderId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="">ऑर्डर चुनें...</option>
                {billableOrders.map(o => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} — {o.retailerName} (₹{o.totalAmount.toLocaleString('en-IN')}) [{o.status}]
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">BUSY Invoice No. *</label>
                <input
                  type="text"
                  required
                  placeholder="MI/26-27/1042"
                  value={busyInvoiceNo}
                  onChange={e => setBusyInvoiceNo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">डिलीवरी तिथि</label>
                <input
                  type="date"
                  value={expectedDeliveryDate}
                  onChange={e => setExpectedDeliveryDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">इनवॉइस PDF लिंक / पाथ (Optional)</label>
              <input
                type="text"
                placeholder="https://.../invoice.pdf"
                value={pdfUrl}
                onChange={e => setPdfUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">डिलीवरी बॉय असाइन करें</label>
              <select
                value={deliveryBoyId}
                onChange={e => setDeliveryBoyId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="">बाद में असाइन करें</option>
                {deliveryBoys.map(d => (
                  <option key={d.id} value={d.id}>{d.name} ({d.assignedVehicle || d.phone})</option>
                ))}
              </select>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold cursor-pointer">
              BUSY बिल सेव व डिस्पैच करें
            </button>
          </form>

          <form onSubmit={handleBillCorrectionSubmit} className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
            <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-2">
              जारी बिल का सुरक्षित संशोधन (Immutable Bill Correction + BUSY Adjustment Trail)
            </h3>
            <p className="text-slate-600">
              कोई भी जारी बिल चुपचाप डिलीट नहीं होता — नया करेक्शन रिकॉर्ड व BUSY वाउचर संदर्भ जुड़ता है।
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">बिल किया गया ऑर्डर चुनें *</label>
                <select
                  required
                  value={correctionOrderId}
                  onChange={e => {
                    const ord = orders.find(o => o.id === e.target.value);
                    setCorrectionOrderId(e.target.value);
                    if (ord) {
                      setCorrNewInvoiceNo(ord.busyInvoiceNumber || '');
                      setCorrNewAmount(ord.totalAmount);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="">ऑर्डर चुनें...</option>
                  {orders.filter(o => o.busyInvoiceNumber).map(o => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} · {o.busyInvoiceNumber} (₹{o.totalAmount})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">संशोधित Invoice नंबर *</label>
                <input
                  type="text"
                  required
                  value={corrNewInvoiceNo}
                  onChange={e => setCorrNewInvoiceNo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">संशोधित राशि (₹) *</label>
                <input
                  type="number"
                  required
                  value={corrNewAmount}
                  onChange={e => setCorrNewAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">BUSY Adjustment Ref No.</label>
                <input
                  type="text"
                  placeholder="CN/26-27/09"
                  value={corrBusyRef}
                  onChange={e => setCorrBusyRef(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                />
              </div>
            </div>
            <input
              type="text"
              required
              placeholder="संशोधन का अनिवार्य कारण लिखें..."
              value={corrReason}
              onChange={e => setCorrReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
            <button type="submit" className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer">
              बिल संशोधन दर्ज करें
            </button>
          </form>

          {/* All Billed Orders & Pending Bill Corrections */}
          <div className="lg:col-span-12 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-slate-900 text-sm">सभी जारी बिल व संशोधन स्थिति ({billCorrections.length} Corrections)</h3>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                  <tr>
                    <th className="p-3">ऑर्डर / BUSY बिल</th>
                    <th className="p-3">दुकानदार</th>
                    <th className="p-3 text-right">राशि</th>
                    <th className="p-3">BUSY स्टेटस</th>
                    <th className="p-3 text-center">इनवॉइस देखें</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.filter(o => o.busyInvoiceNumber || o.status === 'PACKED').map(o => (
                    <tr key={o.id}>
                      <td className="p-3 font-mono">
                        <div className="font-bold text-slate-900">{o.orderNumber}</div>
                        <div className="text-blue-700">{o.busyInvoiceNumber || 'Pending Billing'}</div>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-900">{o.retailerName}</div>
                        <div className="text-[11px] text-slate-500">{o.village}</div>
                      </td>
                      <td className="p-3 text-right font-mono font-bold tabular-nums">
                        ₹{o.totalAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="p-3 text-[11px] font-bold">
                        <span className={o.busyAdjustmentStatus === 'PENDING_BUSY_AMENDMENT' ? 'text-amber-700' : 'text-emerald-700'}>
                          {o.busyAdjustmentStatus || 'SYNCED'}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          onClick={() => onViewOrderInvoice(o)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>देखें</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {billCorrections.filter(c => c.status === 'PENDING').length > 0 && (
              <div className="space-y-2 pt-2">
                <h4 className="font-bold text-xs text-slate-700">लंबित बिल संशोधन अनुमोदन</h4>
                {billCorrections.filter(c => c.status === 'PENDING').map(c => (
                  <div key={c.id} className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong>{c.orderNumber}</strong> ({c.retailerName}): ₹{c.previousAmount} → ₹{c.newAmount} · {c.reason}
                    </span>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => resolveBillCorrection(c.id, 'APPROVE')} className="px-3 py-1 rounded-lg bg-emerald-700 text-white font-bold cursor-pointer">
                        Approve
                      </button>
                      <button type="button" onClick={() => resolveBillCorrection(c.id, 'REJECT')} className="px-3 py-1 rounded-lg bg-slate-200 text-slate-800 font-bold cursor-pointer">
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBVIEW 2: CREDIT & DEBIT NOTES */}
      {subView === 'CREDIT_NOTES' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleCreateNote} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
            <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-2">
              नया Credit / Debit Note जारी करें
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">नोट प्रकार *</label>
                <select
                  value={noteForm.type}
                  onChange={e => setNoteForm(p => ({ ...p, type: e.target.value as 'CREDIT_NOTE' | 'DEBIT_NOTE' }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                >
                  <option value="CREDIT_NOTE">CREDIT NOTE (बकाया घटाएं)</option>
                  <option value="DEBIT_NOTE">DEBIT NOTE (बकाया जोड़ें)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">राशि (₹) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={noteForm.amount}
                  onChange={e => setNoteForm(p => ({ ...p, amount: Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                />
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">दुकानदार चुनें *</label>
              <select
                required
                value={noteForm.retailerId}
                onChange={e => setNoteForm(p => ({ ...p, retailerId: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                {retailers.map(r => (
                  <option key={r.id} value={r.id}>{r.shopName} ({r.village})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">BUSY Voucher / Invoice Ref (Optional)</label>
              <input
                type="text"
                value={noteForm.invoiceNumber}
                onChange={e => setNoteForm(p => ({ ...p, invoiceNumber: e.target.value }))}
                placeholder="CN-2026-014"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
            </div>
            <input
              type="text"
              required
              placeholder="क्रेडिट / डेबिट नोट कारण..."
              value={noteForm.reason}
              onChange={e => setNoteForm(p => ({ ...p, reason: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
            <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={noteForm.applyImmediately}
                onChange={e => setNoteForm(p => ({ ...p, applyImmediately: e.target.checked }))}
              />
              <span>तुरंत दुकानदार लेजर पर लागू करें (Apply Immediately)</span>
            </label>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-blue-800 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" />
              <span>नोट सुरक्षित बनाएं</span>
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-slate-900 text-sm">Credit / Debit Notes रजिस्टर ({creditDebitNotes.length})</h3>
            {creditDebitNotes.length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                कोई Credit/Debit Note अभी तक जारी नहीं हुआ है।
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                    <tr>
                      <th className="p-3">नोट / प्रकार</th>
                      <th className="p-3">दुकानदार</th>
                      <th className="p-3 text-right">राशि</th>
                      <th className="p-3">स्थिति</th>
                      <th className="p-3 text-center">कार्रवाई</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {creditDebitNotes.map(n => (
                      <tr key={n.id}>
                        <td className="p-3">
                          <div className="font-mono font-bold text-slate-900">{n.noteNumber}</div>
                          <div className="text-[11px] font-bold text-blue-700">{n.type}</div>
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-slate-900">{n.retailerName}</div>
                          <div className="text-[11px] text-slate-500">{n.reason}</div>
                        </td>
                        <td className="p-3 text-right font-mono font-bold tabular-nums">
                          ₹{n.amount.toLocaleString('en-IN')}
                        </td>
                        <td className="p-3 font-bold text-[11px]">
                          <span className={n.status === 'APPLIED' ? 'text-emerald-700' : n.status === 'CANCELLED' ? 'text-rose-700' : 'text-amber-700'}>
                            {n.status}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          {n.status === 'OPEN' && (
                            <div className="flex justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => updateCreditDebitNote(n.id, 'APPLIED')}
                                className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-bold cursor-pointer"
                              >
                                Apply to Ledger
                              </button>
                              <button
                                type="button"
                                onClick={() => updateCreditDebitNote(n.id, 'CANCELLED')}
                                className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-800 font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBVIEW 3: BUSY VS ERP RECONCILIATION */}
      {subView === 'RECONCILIATION' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4 text-blue-700" />
                <span>BUSY Accounting बनाम ERP मिलान रिपोर्ट (Live Database Reconciliation)</span>
              </h3>
              <p className="text-xs text-slate-500">
                {reconciliation?.busyIntegrationNote || 'लाइव BUSY ERP सर्वर API कनेक्शन के लिए अलग क्रेडेंशियल आवश्यक हैं; यहाँ वर्तमान डेटाबेस के बिल, वसूली व पेंडिंग मिलान दिखाए जा रहे हैं।'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadRecon()}
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>मिलान रिफ्रेश करें</span>
            </button>
          </div>

          {!reconciliation ? (
            <p className="text-xs text-slate-500">मिलान डेटा लोड हो रहा है...</p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="font-sans text-slate-500 block text-[11px]">ERP Total Order Value</span>
                  <strong className="text-base text-slate-900">₹{Math.round(reconciliation.erpBilledTotal).toLocaleString('en-IN')}</strong>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="font-sans text-slate-500 block text-[11px]">BUSY Billed Value</span>
                  <strong className="text-base text-blue-700">₹{Math.round(reconciliation.busyBilledTotal).toLocaleString('en-IN')}</strong>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="font-sans text-slate-500 block text-[11px]">Unbilled Packed Orders</span>
                  <strong className="text-base text-amber-700">{reconciliation.unbilledPackedCount} Orders</strong>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="font-sans text-slate-500 block text-[11px]">Billing Variance</span>
                  <strong className="text-base text-rose-700">₹{Math.round(reconciliation.billingVariance).toLocaleString('en-IN')}</strong>
                </div>
              </div>

              {reconciliation.mismatches.length === 0 ? (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                  कोई मिलान विसंगति (Mismatch) नहीं मिली। सभी पैक और बिल रिकॉर्ड सिंक हैं।
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                      <tr>
                        <th className="p-3">ऑर्डर / दुकान</th>
                        <th className="p-3">BUSY Invoice</th>
                        <th className="p-3 text-right">ERP राशि</th>
                        <th className="p-3 text-right">BUSY राशि / अंतर</th>
                        <th className="p-3">Adjustment Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {reconciliation.mismatches.map((m, idx) => (
                        <tr key={idx}>
                          <td className="p-3 font-mono font-bold">{m.orderNumber} · {m.retailerName}</td>
                          <td className="p-3 font-mono">{m.busyInvoiceNumber || 'Unlinked'}</td>
                          <td className="p-3 text-right font-mono tabular-nums">₹{m.erpAmount.toLocaleString('en-IN')}</td>
                          <td className="p-3 text-right font-mono tabular-nums">
                            ₹{m.busyAmount.toLocaleString('en-IN')} ({m.difference >= 0 ? '+' : ''}₹{m.difference.toLocaleString('en-IN')})
                          </td>
                          <td className="p-3 text-rose-700 font-semibold">{m.adjustmentStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
