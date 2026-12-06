import React, { useState } from 'react';
import {
  Warehouse as WarehouseIcon,
  GitBranch,
  ArrowRightLeft,
  Factory,
  Plus,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const AdminWarehouseBranchTab: React.FC = () => {
  const {
    warehouses,
    stockTransfers,
    branches,
    products,
    users,
    companySettings,
    createWarehouse,
    updateWarehouse,
    createStockTransfer,
    createBranch,
    updateBranch,
    toggleManufacturing,
  } = useApp();

  const staffList = users.filter(u => u.role !== 'RETAILER');

  const [whForm, setWhForm] = useState({
    name: '',
    code: '',
    location: 'Sitapur',
    inchargeUserId: staffList[0]?.id || '',
    isPrimary: false,
  });

  const [trForm, setTrForm] = useState({
    fromWarehouseId: warehouses[0]?.id || '',
    toWarehouseId: warehouses[1]?.id || '',
    productId: products[0]?.id || '',
    quantityCases: 10,
    reason: '',
  });

  const [brForm, setBrForm] = useState({
    name: '',
    code: '',
    city: 'Sitapur',
    phone: '',
    gstNumber: '',
    managerName: '',
  });

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleCreateWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const mgr = staffList.find(u => u.id === whForm.inchargeUserId);
    const res = await createWarehouse({
      name: whForm.name,
      code: whForm.code,
      location: whForm.location,
      inchargeUserId: whForm.inchargeUserId || undefined,
      inchargeName: mgr?.name,
      isPrimary: whForm.isPrimary,
    });
    if (!res.success) {
      setErrorMsg(res.error || 'Warehouse creation failed');
      return;
    }
    setWhForm({ name: '', code: '', location: 'Sitapur', inchargeUserId: '', isPrimary: false });
    notify('नया गोदाम (Warehouse) सुरक्षित जुड़ गया!');
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const res = await createStockTransfer({
      fromWarehouseId: trForm.fromWarehouseId,
      toWarehouseId: trForm.toWarehouseId,
      productId: trForm.productId,
      quantityCases: Number(trForm.quantityCases) || 1,
      reason: trForm.reason.trim() || 'Inter-godown stock balancing',
    });
    if (!res.success) {
      setErrorMsg(res.error || 'Stock transfer failed');
      return;
    }
    setTrForm(p => ({ ...p, reason: '' }));
    notify('गोदाम स्टॉक ट्रांसफर दर्ज व ऑडिट लॉग में सुरक्षित हुआ!');
  };

  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const res = await createBranch(brForm);
    if (!res.success) {
      setErrorMsg(res.error || 'Branch creation failed');
      return;
    }
    setBrForm({ name: '', code: '', city: 'Sitapur', phone: '', gstNumber: '', managerName: '' });
    notify('नई ब्रांच (Branch) सुरक्षित जुड़ गई!');
  };

  const mfgEnabled = companySettings.manufacturingEnabled !== false;

  return (
    <div className="space-y-5">
      {/* Manufacturing Optional Module Control */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Factory className="w-6 h-6 text-blue-700 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-bold text-slate-900">
              मल्टी-गोदाम, ब्रांच व पेपर कप मैन्युफैक्चरिंग मॉड्यूल नियंत्रण
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              मुख्य वितरण प्रणाली से अलग आप Paper Cup Manufacturing मॉड्यूल को कभी भी Enable / Disable कर सकते हैं।
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={async () => {
            const res = await toggleManufacturing(!mfgEnabled);
            if (res.success) {
              notify(`Manufacturing Module ${!mfgEnabled ? 'Enable' : 'Disable'} किया गया!`);
            }
          }}
          className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
            mfgEnabled ? 'bg-emerald-700 hover:bg-emerald-800 text-white' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
          }`}
        >
          Manufacturing: {mfgEnabled ? 'ENABLED (बंद करें)' : 'DISABLED (चालू करें)'}
        </button>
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

      {/* WAREHOUSES & INTER-WAREHOUSE TRANSFER */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 border-b border-slate-100 pb-2">
            <WarehouseIcon className="w-4 h-4 text-blue-700" />
            <span>गोदाम सूची ({warehouses.length}) एवं नया गोदाम जोड़ें</span>
          </h3>

          <div className="space-y-2">
            {warehouses.map(w => (
              <div key={w.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900">
                    {w.name} <span className="font-mono text-blue-700">({w.code})</span>
                    {w.isPrimary && <span className="ml-2 text-[10px] text-emerald-700 font-bold">PRIMARY</span>}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {w.location || w.city || '—'} · Incharge: {w.inchargeName || w.managerName || 'Unassigned'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => updateWarehouse(w.id, { status: w.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-bold cursor-pointer"
                >
                  {w.status || 'ACTIVE'}
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleCreateWarehouse} className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="font-bold text-slate-800">नया गोदाम जोड़ें</div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Warehouse Name *"
                value={whForm.name}
                onChange={e => setWhForm(p => ({ ...p, name: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
              <input
                type="text"
                required
                placeholder="Code (e.g. WH-EAST) *"
                value={whForm.code}
                onChange={e => setWhForm(p => ({ ...p, code: e.target.value.toUpperCase() }))}
                className="px-3 py-2 rounded-xl border border-slate-300 font-mono uppercase"
              />
              <input
                type="text"
                placeholder="Location / Address"
                value={whForm.location}
                onChange={e => setWhForm(p => ({ ...p, location: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300"
              />
              <select
                value={whForm.inchargeUserId}
                onChange={e => setWhForm(p => ({ ...p, inchargeUserId: e.target.value }))}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="">Incharge Staff चुनें</option>
                {staffList.map(u => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="w-full py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold flex items-center justify-center gap-1 cursor-pointer">
              <Plus className="w-4 h-4" />
              <span>गोदाम जोड़ें</span>
            </button>
          </form>
        </div>

        {/* Inter-warehouse Stock Transfer */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 border-b border-slate-100 pb-2">
            <ArrowRightLeft className="w-4 h-4 text-emerald-700" />
            <span>गोदाम-से-गोदाम स्टॉक ट्रांसफर (Stock Transfer)</span>
          </h3>

          <form onSubmit={handleTransfer} className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">From Warehouse</label>
                <select
                  required
                  value={trForm.fromWarehouseId}
                  onChange={e => setTrForm(p => ({ ...p, fromWarehouseId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  {warehouses.map(w => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">To Warehouse</label>
                <select
                  required
                  value={trForm.toWarehouseId}
                  onChange={e => setTrForm(p => ({ ...p, toWarehouseId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="">Destination चुनें...</option>
                  {warehouses.map(w => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="block font-bold text-slate-700 mb-1">उत्पाद चुनें</label>
                <select
                  required
                  value={trForm.productId}
                  onChange={e => setTrForm(p => ({ ...p, productId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>{p.name} ({p.stockCases} cs)</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Cases</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={trForm.quantityCases}
                  onChange={e => setTrForm(p => ({ ...p, quantityCases: Number(e.target.value) }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                />
              </div>
            </div>
            <input
              type="text"
              required
              placeholder="ट्रांसफर कारण / वाहन नंबर..."
              value={trForm.reason}
              onChange={e => setTrForm(p => ({ ...p, reason: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
            <button type="submit" className="w-full py-2 rounded-xl bg-slate-900 hover:bg-emerald-700 text-white font-bold cursor-pointer">
              स्टॉक ट्रांसफर दर्ज करें
            </button>
          </form>

          <div className="pt-2 border-t border-slate-100 space-y-1.5 max-h-48 overflow-y-auto">
            <div className="font-bold text-slate-700">ट्रांसफर लॉग ({stockTransfers.length})</div>
            {stockTransfers.length === 0 ? (
              <p className="text-slate-400">कोई इंटर-गोदाम ट्रांसफर अभी तक दर्ज नहीं है।</p>
            ) : (
              stockTransfers.map(t => (
                <div key={t.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">{t.productName} · {t.quantityCases ?? t.cases} Cases</div>
                    <div className="text-[11px] text-slate-500">{t.fromWarehouseName} → {t.toWarehouseName}</div>
                  </div>
                  <div className="font-mono text-[11px] text-blue-700 font-bold">{t.transferNumber}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* BRANCH MANAGEMENT */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 border-b border-slate-100 pb-2">
          <GitBranch className="w-4 h-4 text-blue-700" />
          <span>शाखाएं / ब्रांच प्रबंधन ({branches.length} Branches)</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {branches.map(b => (
            <div key={b.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <div className="font-bold text-slate-900">{b.name}</div>
                  <div className="font-mono text-[11px] text-blue-700">{b.code} · {b.city}</div>
                </div>
                <button
                  type="button"
                  onClick={() => updateBranch(b.id, { status: b.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })}
                  className="px-2 py-0.5 rounded bg-white border border-slate-300 font-bold text-[10px] cursor-pointer"
                >
                  {b.status || 'ACTIVE'}
                </button>
              </div>
              <div className="text-[11px] text-slate-600">
                GST: {b.gstNumber || 'Head Office GST'} · Phone: {b.phone || '—'}
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleCreateBranch} className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100">
          <input
            type="text"
            required
            placeholder="Branch Name *"
            value={brForm.name}
            onChange={e => setBrForm(p => ({ ...p, name: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-slate-300 sm:col-span-2"
          />
          <input
            type="text"
            required
            placeholder="Code (BR-02) *"
            value={brForm.code}
            onChange={e => setBrForm(p => ({ ...p, code: e.target.value.toUpperCase() }))}
            className="px-3 py-2 rounded-xl border border-slate-300 font-mono uppercase"
          />
          <input
            type="text"
            placeholder="City"
            value={brForm.city}
            onChange={e => setBrForm(p => ({ ...p, city: e.target.value }))}
            className="px-3 py-2 rounded-xl border border-slate-300"
          />
          <input
            type="text"
            placeholder="GSTIN"
            value={brForm.gstNumber}
            onChange={e => setBrForm(p => ({ ...p, gstNumber: e.target.value.toUpperCase() }))}
            className="px-3 py-2 rounded-xl border border-slate-300 font-mono"
          />
          <button type="submit" className="py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold cursor-pointer">
            + Add Branch
          </button>
        </form>
      </div>
    </div>
  );
};
