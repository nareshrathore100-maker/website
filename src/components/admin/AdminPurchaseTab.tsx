import React, { useState } from 'react';
import { Truck, Plus, CheckCircle2, Building2, FileSpreadsheet, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const AdminPurchaseTab: React.FC = () => {
  const { suppliers, purchases, products, addSupplier, createPurchase } = useApp();

  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [supForm, setSupForm] = useState({
    name: '',
    companyName: '',
    phone: '',
    gstNumber: '',
    address: '',
    outstandingPayable: 0,
  });

  const [purType, setPurType] = useState<'PURCHASE' | 'PURCHASE_RETURN'>('PURCHASE');
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [cases, setCases] = useState(25);
  const [ratePerCase, setRatePerCase] = useState(14500);
  const [paidAmount, setPaidAmount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const totalPayables = suppliers.reduce((s, sup) => s + sup.outstandingPayable, 0);
  const totalPurchasesVal = purchases
    .filter(p => p.type === 'PURCHASE')
    .reduce((s, p) => s + p.totalAmount, 0);

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    await addSupplier({
      name: supForm.name.trim(),
      companyName: supForm.companyName.trim(),
      phone: supForm.phone.trim(),
      gstNumber: supForm.gstNumber.trim() || undefined,
      address: supForm.address.trim(),
      outstandingPayable: Number(supForm.outstandingPayable) || 0,
    });
    setSupForm({ name: '', companyName: '', phone: '', gstNumber: '', address: '', outstandingPayable: 0 });
    setShowSupplierModal(false);
    notify('नया सप्लायर मास्टर सूची में जुड़ गया!');
  };

  const handleCreatePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    const sup = suppliers.find(s => s.id === supplierId);
    const prod = products.find(p => p.id === productId);
    if (!sup || !prod) return;

    const total = cases * ratePerCase;
    await createPurchase({
      supplierId: sup.id,
      supplierName: sup.name,
      invoiceNumber: invoiceNumber.trim() || `SUP-INV-${Date.now().toString().slice(-4)}`,
      invoiceDate,
      items: [
        {
          productId: prod.id,
          productName: prod.name,
          cases,
          ratePerCase,
          total,
        },
      ],
      totalAmount: total,
      paidAmount,
      type: purType,
    });
    setInvoiceNumber('');
    notify(
      `${purType === 'PURCHASE' ? 'खरीद बिल' : 'पर्चेज रिटर्न'} दर्ज हो गया व गोदाम स्टॉक अपडेट हुआ!`
    );
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
            <Truck className="w-5 h-5 text-indigo-600" />
            <span>सप्लायर व माल खरीद प्रबंधन (Suppliers & Purchase Entry)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            कंपनी से नया स्टॉक खरीद बिल चढ़ाएं, पर्चेज रिटर्न दर्ज करें और सप्लायर बकाया खाता संभालें
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowSupplierModal(true)}
          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>नया सप्लायर जोड़ें</span>
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
        <div className="p-4 rounded-2xl bg-slate-900 text-white">
          <span className="text-slate-400 block">कुल पंजीकृत सप्लायर्स</span>
          <strong className="text-xl font-black font-mono mt-1 block">{suppliers.length}</strong>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <span className="text-slate-500 block">कुल खरीद (Purchases)</span>
          <strong className="text-xl font-black font-mono text-slate-900 mt-1 block">
            ₹{totalPurchasesVal.toLocaleString('en-IN')}
          </strong>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <span className="text-slate-500 block">सप्लायर्स को देय बकाया (Payable)</span>
          <strong className="text-xl font-black font-mono text-rose-600 mt-1 block">
            ₹{totalPayables.toLocaleString('en-IN')}
          </strong>
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Purchase Entry Form */}
        <form
          onSubmit={handleCreatePurchase}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs"
        >
          <h4 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-2.5">
            नया खरीद बिल / वापसी दर्ज करें (Auto Stock + Ledger)
          </h4>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPurType('PURCHASE')}
              className={`py-2 rounded-xl font-bold border cursor-pointer ${
                purType === 'PURCHASE' ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              स्टॉक खरीद (Purchase)
            </button>
            <button
              type="button"
              onClick={() => setPurType('PURCHASE_RETURN')}
              className={`py-2 rounded-xl font-bold border cursor-pointer ${
                purType === 'PURCHASE_RETURN' ? 'bg-rose-600 text-white border-rose-600' : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              खरीद वापसी (Return)
            </button>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">सप्लायर चुनें *</label>
            <select
              value={supplierId}
              onChange={e => setSupplierId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
            >
              {suppliers.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.companyName})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">सप्लायर बिल सं.</label>
              <input
                type="text"
                placeholder="उदा. AWL-9942"
                value={invoiceNumber}
                onChange={e => setInvoiceNumber(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">बिल दिनांक</label>
              <input
                type="date"
                value={invoiceDate}
                onChange={e => setInvoiceDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">उत्पाद चुनें *</label>
            <select
              value={productId}
              onChange={e => setProductId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
            >
              {products.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} (स्टॉक: {p.stockCases ?? 0} पेटी)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">पेटी संख्या *</label>
              <input
                type="number"
                min={1}
                required
                value={cases}
                onChange={e => setCases(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">दर/पेटी (₹) *</label>
              <input
                type="number"
                min={1}
                required
                value={ratePerCase}
                onChange={e => setRatePerCase(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">भुगतान दिया (₹)</label>
              <input
                type="number"
                min={0}
                value={paidAmount}
                onChange={e => setPaidAmount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between font-bold tabular-nums">
            <span>कुल बिल मूल्य:</span>
            <span className="font-mono text-slate-900">₹{(cases * ratePerCase).toLocaleString('en-IN')}</span>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
          >
            खरीद प्रविष्टि सेव करें
          </button>
        </form>

        {/* Right: Suppliers & Purchase History */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Building2 className="w-4 h-4 text-slate-600" />
              <span>सप्लायर सूची व देय बकाया</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {suppliers.map(s => (
                <div key={s.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-start">
                  <div>
                    <div className="font-bold text-slate-900">{s.name}</div>
                    <div className="text-[11px] text-slate-500">{s.companyName} · {s.phone}</div>
                    {s.gstNumber && <div className="text-[10px] font-mono text-slate-400">{s.gstNumber}</div>}
                  </div>
                  <div className="text-right font-mono font-bold text-rose-600 tabular-nums">
                    ₹{s.outstandingPayable.toLocaleString('en-IN')}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-slate-600" />
              <span>हालिया खरीद रजिस्टर ({purchases.length})</span>
            </h4>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                  <tr>
                    <th className="p-2.5">PUR नं. / दिनांक</th>
                    <th className="p-2.5">सप्लायर व बिल</th>
                    <th className="p-2.5">प्रकार</th>
                    <th className="p-2.5 text-right">कुल राशि</th>
                    <th className="p-2.5 text-right">भुगतान</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {purchases.map(p => (
                    <tr key={p.id}>
                      <td className="p-2.5">
                        <div className="font-mono font-bold text-slate-900">{p.purchaseNumber}</div>
                        <div className="text-[10px] text-slate-400">{p.invoiceDate}</div>
                      </td>
                      <td className="p-2.5">
                        <div className="font-semibold text-slate-800">{p.supplierName}</div>
                        <div className="text-[11px] font-mono text-slate-500">{p.invoiceNumber}</div>
                      </td>
                      <td className="p-2.5 font-bold text-[11px]">
                        <span className={p.type === 'PURCHASE' ? 'text-emerald-700' : 'text-rose-600'}>
                          {p.type}
                        </span>
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold">₹{p.totalAmount.toLocaleString('en-IN')}</td>
                      <td className="p-2.5 text-right font-mono text-emerald-700">₹{p.paidAmount.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Add Supplier Modal */}
      {showSupplierModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 bg-slate-900 text-white font-bold text-sm flex justify-between items-center">
              <span>नया सप्लायर जोड़ें</span>
              <button type="button" onClick={() => setShowSupplierModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddSupplier} className="p-5 space-y-3 text-xs">
              <input type="text" required placeholder="फर्म / सप्लायर का नाम *" value={supForm.name} onChange={e => setSupForm(p => ({ ...p, name: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              <input type="text" required placeholder="ब्रांड / कंपनी *" value={supForm.companyName} onChange={e => setSupForm(p => ({ ...p, companyName: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              <div className="grid grid-cols-2 gap-2">
                <input type="tel" required placeholder="मोबाइल *" value={supForm.phone} onChange={e => setSupForm(p => ({ ...p, phone: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-300 font-mono" />
                <input type="text" placeholder="GSTIN" value={supForm.gstNumber} onChange={e => setSupForm(p => ({ ...p, gstNumber: e.target.value }))} className="px-3 py-2 rounded-xl border border-slate-300 font-mono uppercase" />
              </div>
              <input type="text" required placeholder="पता *" value={supForm.address} onChange={e => setSupForm(p => ({ ...p, address: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowSupplierModal(false)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">रद्द</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-slate-900 text-white font-bold cursor-pointer">सेव करें</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
