import React, { useState } from 'react';
import { Boxes, AlertTriangle, ArrowLeftRight, CheckCircle2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Product, StockLedgerEntry, isAdminRole } from '../../types';

export const AdminInventoryTab: React.FC = () => {
  const {
    currentUser,
    effectiveProductVisibility,
    products,
    stockLedger,
    warehouseDamageReports,
    adjustInventoryStock,
    resolveWarehouseDamage,
  } = useApp();
  const canSeeValuation =
    isAdminRole(currentUser.role) ||
    Boolean(effectiveProductVisibility?.defaultFlags?.showPurchaseRate);

  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [deltaCases, setDeltaCases] = useState<number>(10);
  const [changeType, setChangeType] = useState<StockLedgerEntry['changeType']>('ADJUSTMENT');
  const [godown, setGodown] = useState('Main Godown - Jabalpur');
  const [reason, setReason] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const totalStockCases = products.reduce((s, p) => s + (p.stockCases ?? 0), 0);
  const totalReserved = products.reduce((s, p) => s + (p.reservedCases ?? 0), 0);
  const totalDamaged = products.reduce((s, p) => s + (p.damagedCases ?? 0), 0);
  const totalQuarantined = products.reduce((s, p) => s + (p.quarantineCases ?? 0), 0);
  const lowStockProducts = products.filter(
    p => (p.stockCases ?? 0) <= (p.minStockCases ?? 20)
  );

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    await adjustInventoryStock({
      productId: adjustTarget.id,
      deltaCases,
      changeType,
      godown,
      reason: reason.trim() || `${changeType} entry`,
    });
    notify(`${adjustTarget.name} का स्टॉक (${deltaCases > 0 ? '+' : ''}${deltaCases} पेटी) अपडेट हो गया!`);
    setAdjustTarget(null);
    setReason('');
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
          <Boxes className="w-5 h-5 text-indigo-600" />
          <span>इन्वेंट्री स्टॉक व गोदाम लेजर (Inventory Control & Stock Ledger)</span>
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          उपलब्ध स्टॉक, रिज़र्व ऑर्डर्स, डैमेज स्टॉक, कम स्टॉक अलर्ट, गोदाम ट्रांसफर व पूर्ण स्टॉक लेजर इतिहास
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs tabular-nums">
        <div className="p-4 rounded-2xl bg-slate-900 text-white">
          <span className="text-slate-400 block">कुल गोदाम स्टॉक</span>
          <strong className="text-xl font-black font-mono mt-1 block">{totalStockCases} पेटी</strong>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <span className="text-slate-500 block">ऑर्डर्स में रिज़र्व स्टॉक</span>
          <strong className="text-xl font-black font-mono text-indigo-700 mt-1 block">{totalReserved} पेटी</strong>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <span className="text-slate-500 block">क्वारंटाइन होल्ड (Quarantine)</span>
          <strong className="text-xl font-black font-mono text-amber-700 mt-1 block">{totalQuarantined} पेटी</strong>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <span className="text-slate-500 block">डैमेज / रिजेक्टेड स्टॉक</span>
          <strong className="text-xl font-black font-mono text-rose-600 mt-1 block">{totalDamaged} पेटी</strong>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <span className="text-slate-500 block">कम स्टॉक अलर्ट आइटम</span>
          <strong className="text-xl font-black font-mono text-amber-700 mt-1 block">{lowStockProducts.length} उत्पाद</strong>
        </div>
      </div>

      {toast && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {lowStockProducts.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-amber-950 font-bold">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              कम स्टॉक चेतावनी: {lowStockProducts.map(p => `${p.name} (${p.stockCases ?? 0})`).join(', ')}
            </span>
          </div>
        </div>
      )}

      {/* Product Stock Matrix */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
        <h4 className="font-bold text-slate-900 text-sm">उत्पाद-वार स्टॉक व समायोजन (Product Stock Levels)</h4>
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
              <tr>
                <th className="p-3">उत्पाद / ब्रांड</th>
                <th className="p-3">गोदाम</th>
                <th className="p-3 text-right">भौतिक स्टॉक</th>
                <th className="p-3 text-right">रिज़र्व</th>
                <th className="p-3 text-right">क्वारंटाइन</th>
                <th className="p-3 text-right">उपलब्ध (Net)</th>
                <th className="p-3 text-right">Units Breakdown</th>
                {canSeeValuation && <th className="p-3 text-right">Avg Cost / Valuation</th>}
                <th className="p-3 text-right">डैमेज</th>
                <th className="p-3 text-center">कार्रवाई</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {products.map(p => {
                const stock = p.stockCases ?? 0;
                const reserved = p.reservedCases ?? 0;
                const quarantined = p.quarantineCases ?? 0;
                const netAvail = Math.max(0, stock - reserved - quarantined);
                const isLow = stock <= (p.minStockCases ?? 20);
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="p-3">
                      <div className="font-bold text-slate-900">{p.name}</div>
                      <div className="text-[11px] text-slate-500">{p.company} · Min: {p.minStockCases ?? 20}</div>
                    </td>
                    <td className="p-3 text-slate-600">{p.godownLocation || 'Main Godown'}</td>
                    <td className={`p-3 text-right font-mono font-bold ${isLow ? 'text-rose-600' : 'text-slate-900'}`}>
                      {stock}
                    </td>
                    <td className="p-3 text-right font-mono text-indigo-700">{reserved}</td>
                    <td className="p-3 text-right font-mono text-amber-700 font-bold">{quarantined}</td>
                    <td className="p-3 text-right font-mono font-bold text-emerald-700">
                      {netAvail} cs
                      {p.currentAvailableUnits !== undefined && (
                        <div className="text-[10px] font-normal text-slate-500">
                          {p.currentAvailableUnits} {p.looseUnit || 'Pcs'}
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-right font-mono text-[10px] text-slate-600">
                      <div>Open {p.openingStockUnits ?? 0} · In +{p.stockReceivedUnits ?? 0}</div>
                      <div>Sold -{p.soldUnits ?? 0} · Ret +{p.returnedUnits ?? 0} · Dmg -{p.damagedWastageUnits ?? 0}</div>
                    </td>
                    {canSeeValuation && (
                      <td className="p-3 text-right font-mono">
                        <div className="font-bold text-slate-900">₹{(p.stockValuation ?? 0).toLocaleString('en-IN')}</div>
                        <div className="text-[10px] text-slate-500">
                          Avg ₹{(p.weightedAvgPurchaseRate ?? p.purchaseRate ?? 0).toLocaleString('en-IN')}
                        </div>
                      </td>
                    )}
                    <td className="p-3 text-right font-mono text-rose-600">{p.damagedCases ?? 0}</td>
                    <td className="p-3 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setAdjustTarget(p);
                          setGodown(p.godownLocation || 'Main Godown');
                          setDeltaCases(10);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowLeftRight className="w-3 h-3" />
                        <span>समायोजित करें</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Warehouse Damage / Quarantine Hold Queue */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <h4 className="font-bold text-slate-900 text-sm">
            डैमेज व क्वारंटाइन होल्ड निपटान (Warehouse Damage & Quarantine Queue · {warehouseDamageReports.length})
          </h4>
        </div>
        {warehouseDamageReports.length === 0 ? (
          <p className="text-slate-400">कोई क्वारंटाइन या गोदाम डैमेज रिपोर्ट नहीं है।</p>
        ) : (
          <div className="space-y-2.5">
            {warehouseDamageReports.map(rep => (
              <div
                key={rep.id}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{rep.productName}</span>
                    <span className="font-mono font-bold text-rose-700">{rep.issueType}</span>
                    <span className="font-mono text-slate-700">
                      {rep.casesCount} पेटी {rep.piecesCount} पीस ({rep.totalUnits} यूनिट)
                    </span>
                  </div>
                  <div className="text-slate-600">
                    कारण: {rep.reason} · रिपोर्टर: {rep.reportedByName} {rep.orderNumber ? `(${rep.orderNumber})` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {rep.quarantineStatus === 'QUARANTINED' ? (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await resolveWarehouseDamage(rep.id, 'RESTORED_TO_STOCK');
                          if (res.success) notify(`${rep.productName} वापस गोदाम स्टॉक में जोड़ा गया!`);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                      >
                        स्टॉक में वापस जोड़ें
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await resolveWarehouseDamage(rep.id, 'RETURNED_TO_SUPPLIER');
                          if (res.success) notify(`${rep.productName} सप्लायर को रिटर्न मार्क किया गया!`);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                      >
                        सप्लायर रिटर्न
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await resolveWarehouseDamage(rep.id, 'WRITTEN_OFF');
                          if (res.success) notify(`${rep.productName} डैमेज राइट-ऑफ किया गया!`);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                      >
                        Write Off
                      </button>
                    </>
                  ) : (
                    <span className="font-bold text-emerald-700">
                      {rep.quarantineStatus.replace(/_/g, ' ')} {rep.resolvedBy ? `(${rep.resolvedBy})` : ''}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Full Stock Ledger Audit */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
        <h4 className="font-bold text-slate-900 text-sm">स्टॉक लेजर इतिहास ({stockLedger.length} प्रविष्टियाँ)</h4>
        <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-80 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px] sticky top-0">
              <tr>
                <th className="p-2.5">दिनांक / समय</th>
                <th className="p-2.5">उत्पाद</th>
                <th className="p-2.5">प्रकार</th>
                <th className="p-2.5 text-right">बदलाव</th>
                <th className="p-2.5 text-right">शेष स्टॉक</th>
                <th className="p-2.5">कारण / कर्ता</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {stockLedger.map(l => (
                <tr key={l.id}>
                  <td className="p-2.5 text-[11px] font-mono text-slate-500">{l.timestamp.slice(0, 16).replace('T', ' ')}</td>
                  <td className="p-2.5 font-semibold text-slate-800">{l.productName}</td>
                  <td className="p-2.5 font-bold text-[11px] text-slate-700">{l.changeType}</td>
                  <td className={`p-2.5 text-right font-mono font-bold ${l.deltaCases >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {l.deltaCases >= 0 ? `+${l.deltaCases}` : l.deltaCases}
                  </td>
                  <td className="p-2.5 text-right font-mono font-bold text-slate-900">{l.balanceAfterCases}</td>
                  <td className="p-2.5 text-slate-600">{l.reason} ({l.actorName})</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Adjust Stock Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 bg-slate-900 text-white font-bold text-sm flex justify-between items-center">
              <span>स्टॉक समायोजन: {adjustTarget.name}</span>
              <button type="button" onClick={() => setAdjustTarget(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAdjustSubmit} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">प्रकार</label>
                <select
                  value={changeType}
                  onChange={e => setChangeType(e.target.value as StockLedgerEntry['changeType'])}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="ADJUSTMENT">ADJUSTMENT (स्टॉक सुधार +/-)</option>
                  <option value="DAMAGE">DAMAGE (खराब माल घटाएं -)</option>
                  <option value="TRANSFER">TRANSFER (गोदाम ट्रांसफर)</option>
                  <option value="RETURN">RETURN (वापसी स्टॉक जोड़ें +)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">मात्रा (+ या - पेटी)</label>
                  <input
                    type="number"
                    required
                    value={deltaCases}
                    onChange={e => setDeltaCases(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">गोदाम</label>
                  <input
                    type="text"
                    value={godown}
                    onChange={e => setGodown(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">कारण / टिप्पणी *</label>
                <input
                  type="text"
                  required
                  placeholder="उदा. भौतिक गणना मिलान / सील लीकेज..."
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAdjustTarget(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
                  रद्द
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-slate-900 text-white font-bold cursor-pointer">
                  स्टॉक अपडेट करें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
