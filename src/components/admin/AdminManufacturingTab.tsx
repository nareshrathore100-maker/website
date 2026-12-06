import React, { useState } from 'react';
import { Factory, Plus, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const AdminManufacturingTab: React.FC = () => {
  const { mfgMaterials, mfgBatches, updateMfgMaterial, createMfgBatch } = useApp();

  const [batchForm, setBatchForm] = useState({
    machineName: 'High-Speed Cup Machine M1',
    cupSize: '85ML' as '60ML' | '85ML' | 'CUSTOM_PRINTED',
    customerOrderName: '',
    paperUsedKg: 110,
    bottomRollUsedKg: 30,
    producedCups: 75000,
    rejectedCups: 500,
    wastageKg: 3.5,
    packedCartons: 15,
    rawMaterialCost: 14500,
    labourCost: 1500,
    electricityCost: 900,
    packingCost: 600,
    otherCost: 200,
  });

  const [matDelta, setMatDelta] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const totalCupsProduced = mfgBatches.reduce((s, b) => s + b.producedCups, 0);
  const totalCartons = mfgBatches.reduce((s, b) => s + b.packedCartons, 0);
  const totalCost = mfgBatches.reduce((s, b) => s + b.totalBatchCost, 0);

  const handleBatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await createMfgBatch({
      batchNumber: `CUP-BATCH-${Math.floor(1000 + Math.random() * 9000)}`,
      date: new Date().toISOString().slice(0, 10),
      ...batchForm,
      customerOrderName: batchForm.customerOrderName.trim() || undefined,
      status: 'COMPLETED',
    });
    notify('नया पेपर कप प्रोडक्शन बैच दर्ज हुआ व कच्चा माल स्वतः घटा दिया गया!');
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
          <Factory className="w-5 h-5 text-indigo-600" />
          <span>Monika Paper Cup Manufacturing (कच्चा माल, प्रोडक्शन बैच व कॉस्टिंग)</span>
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          60ml, 85ml व कस्टम प्रिंटेड कप उत्पादन, पेपर व बॉटम रोल स्टॉक, वेस्टेज और प्रति कप लागत विश्लेषण
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs tabular-nums">
        <div className="p-4 rounded-2xl bg-slate-900 text-white">
          <span className="text-slate-400 block">कुल उत्पादन बैच</span>
          <strong className="text-xl font-black font-mono mt-1 block">{mfgBatches.length} बैच</strong>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <span className="text-slate-500 block">कुल निर्मित कप्स</span>
          <strong className="text-xl font-black font-mono text-indigo-700 mt-1 block">
            {totalCupsProduced.toLocaleString('en-IN')}
          </strong>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <span className="text-slate-500 block">तैयार कार्टन पैक</span>
          <strong className="text-xl font-black font-mono text-emerald-700 mt-1 block">{totalCartons} कार्टन</strong>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <span className="text-slate-500 block">कुल निर्माण लागत</span>
          <strong className="text-xl font-black font-mono text-slate-900 mt-1 block">
            ₹{totalCost.toLocaleString('en-IN')}
          </strong>
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {/* Raw Material Stock Cards */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
        <h4 className="font-bold text-slate-900 text-sm">कच्चा माल स्टॉक (Raw Materials Inventory)</h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs tabular-nums">
          {mfgMaterials.map(m => (
            <div key={m.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-bold text-slate-900">{m.name}</div>
                  <div className="text-[11px] text-slate-500">
                    दर: ₹{m.costPerUnit}/{m.unit} · Min: {m.minStockQty}
                  </div>
                </div>
                <strong
                  className={`font-mono text-base ${
                    m.stockQty <= m.minStockQty ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {m.stockQty} {m.unit}
                </strong>
              </div>
              <div className="flex gap-1.5 pt-1">
                <input
                  type="number"
                  placeholder="+/- Qty"
                  value={matDelta[m.id] ?? 100}
                  onChange={e => setMatDelta(p => ({ ...p, [m.id]: Number(e.target.value) }))}
                  className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const dq = matDelta[m.id] ?? 100;
                    await updateMfgMaterial({ id: m.id, deltaQty: dq });
                    notify(`${m.name} स्टॉक (${dq > 0 ? '+' : ''}${dq} ${m.unit}) अपडेट हुआ!`);
                  }}
                  className="flex-1 py-1.5 rounded-lg bg-slate-900 text-white font-bold cursor-pointer"
                >
                  स्टॉक जोड़ें
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Batch Entry Form */}
        <form
          onSubmit={handleBatchSubmit}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs"
        >
          <h4 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-2">
            नया प्रोडक्शन बैच दर्ज करें
          </h4>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">कप साइज *</label>
              <select
                value={batchForm.cupSize}
                onChange={e => setBatchForm(p => ({ ...p, cupSize: e.target.value as typeof p.cupSize }))}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="60ML">60 ML Tea Cup</option>
                <option value="85ML">85 ML Ripple Cup</option>
                <option value="CUSTOM_PRINTED">Custom Printed Cup</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">मशीन नाम</label>
              <input
                type="text"
                value={batchForm.machineName}
                onChange={e => setBatchForm(p => ({ ...p, machineName: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <input
            type="text"
            placeholder="कस्टम पार्टी नाम (वैकल्पिक)"
            value={batchForm.customerOrderName}
            onChange={e => setBatchForm(p => ({ ...p, customerOrderName: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-300"
          />

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">पेपर (KG)</label>
              <input type="number" value={batchForm.paperUsedKg} onChange={e => setBatchForm(p => ({ ...p, paperUsedKg: Number(e.target.value) }))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">बॉटम (KG)</label>
              <input type="number" value={batchForm.bottomRollUsedKg} onChange={e => setBatchForm(p => ({ ...p, bottomRollUsedKg: Number(e.target.value) }))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">वेस्टेज (KG)</label>
              <input type="number" step="0.1" value={batchForm.wastageKg} onChange={e => setBatchForm(p => ({ ...p, wastageKg: Number(e.target.value) }))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono" />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">निर्मित कप्स *</label>
              <input type="number" required value={batchForm.producedCups} onChange={e => setBatchForm(p => ({ ...p, producedCups: Number(e.target.value) }))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-bold" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">रिजेक्टेड</label>
              <input type="number" value={batchForm.rejectedCups} onChange={e => setBatchForm(p => ({ ...p, rejectedCups: Number(e.target.value) }))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">पैक कार्टन</label>
              <input type="number" value={batchForm.packedCartons} onChange={e => setBatchForm(p => ({ ...p, packedCartons: Number(e.target.value) }))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-bold" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">कच्चा माल लागत (₹)</label>
              <input type="number" value={batchForm.rawMaterialCost} onChange={e => setBatchForm(p => ({ ...p, rawMaterialCost: Number(e.target.value) }))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">लेबर + बिजली + पैकिंग (₹)</label>
              <input
                type="number"
                value={batchForm.labourCost + batchForm.electricityCost + batchForm.packingCost}
                onChange={e => setBatchForm(p => ({ ...p, labourCost: Number(e.target.value), electricityCost: 0, packingCost: 0 }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>प्रोडक्शन बैच सुरक्षित करें</span>
          </button>
        </form>

        {/* Production Batches Table */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <h4 className="font-bold text-slate-900 text-sm">प्रोडक्शन बैच रजिस्टर ({mfgBatches.length})</h4>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="p-2.5">बैच नं. / दिनांक</th>
                  <th className="p-2.5">साइज / मशीन</th>
                  <th className="p-2.5 text-right">उत्पादन कप्स</th>
                  <th className="p-2.5 text-right">कार्टन</th>
                  <th className="p-2.5 text-right">कुल लागत</th>
                  <th className="p-2.5 text-right">लागत / 100 कप</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {mfgBatches.map(b => {
                  const per100 = b.producedCups > 0 ? ((b.totalBatchCost / b.producedCups) * 100).toFixed(2) : '0';
                  return (
                    <tr key={b.id}>
                      <td className="p-2.5">
                        <div className="font-mono font-bold text-slate-900">{b.batchNumber}</div>
                        <div className="text-[10px] text-slate-400">{b.date}</div>
                      </td>
                      <td className="p-2.5">
                        <div className="font-bold text-indigo-700">{b.cupSize}</div>
                        <div className="text-[11px] text-slate-500">{b.customerOrderName || b.machineName}</div>
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold">{b.producedCups.toLocaleString('en-IN')}</td>
                      <td className="p-2.5 text-right font-mono font-bold text-emerald-700">{b.packedCartons}</td>
                      <td className="p-2.5 text-right font-mono font-bold">₹{b.totalBatchCost.toLocaleString('en-IN')}</td>
                      <td className="p-2.5 text-right font-mono text-slate-600">₹{per100}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
