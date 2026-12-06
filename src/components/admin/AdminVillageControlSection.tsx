import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  History,
  MapPin,
  Plus,
  RefreshCw,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { VillageRecord, VisitScheduleType } from '../../types';

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

export const AdminVillageControlSection: React.FC = () => {
  const {
    villages,
    villageAssignmentHistory,
    users,
    retailers,
    createVillage,
    updateVillage,
    deactivateVillage,
    assignVillage,
    assignVillageShops,
    fetchAllSalesmanMarketPlans,
  } = useApp();

  const salesmen = users.filter(u => u.role === 'SALESMAN');

  const [marketPlans, setMarketPlans] = useState<any[]>([]);
  const [plansLoading, setPlansLoading] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    name: '',
    hindiName: '',
    tehsil: 'Sojat',
    district: 'Pali',
    routeName: '',
    assignedSalesmanId: '',
    scheduleType: 'DAILY' as VisitScheduleType,
    visitDays: ['MONDAY', 'WEDNESDAY', 'FRIDAY'] as string[],
    frequencyDays: 7,
    routePriority: 1,
  });

  // Assign / Reassign modal with duplicate conflict guard
  const [assignTarget, setAssignTarget] = useState<VillageRecord | null>(null);
  const [assignSalesmanId, setAssignSalesmanId] = useState('');
  const [assignReason, setAssignReason] = useState('');
  const [assignConfirmOverride, setAssignConfirmOverride] = useState(false);
  const [assignConflictMsg, setAssignConflictMsg] = useState<string | null>(null);

  // Shop link modal
  const [shopLinkTarget, setShopLinkTarget] = useState<VillageRecord | null>(null);
  const [selectedShopIds, setSelectedShopIds] = useState<string[]>([]);
  const [shopOverride, setShopOverride] = useState(false);
  const [shopConflictMsg, setShopConflictMsg] = useState<string | null>(null);

  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadMarketPlans = async () => {
    setPlansLoading(true);
    const data = await fetchAllSalesmanMarketPlans();
    if (data?.plans && Array.isArray(data.plans)) setMarketPlans(data.plans);
    setPlansLoading(false);
  };

  useEffect(() => {
    void loadMarketPlans();
  }, [villages.length]);

  const notify = (t: string) => {
    setErr(null);
    setMsg(t);
    setTimeout(() => setMsg(null), 4000);
  };

  return (
    <div className="space-y-6 text-xs">
      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{msg}</span>
        </div>
      )}
      {err && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600" />
          <span>{err}</span>
        </div>
      )}

      {/* Live Salesman Market Plans Monitoring */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-indigo-600" />
              <span>Admin Live Salesman Daily Market Plan Monitor</span>
            </h3>
            <p className="text-[11px] text-slate-500">
              सभी सेल्समैन की आज की विज़िट प्रगति, शेष दुकानें व मार्केट प्लान लाइव देखें
            </p>
          </div>
          <button
            type="button"
            onClick={loadMarketPlans}
            className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${plansLoading ? 'animate-spin' : ''}`} />
            <span>Refresh Live Plans</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {marketPlans.map(p => {
            const c = p.counters || {};
            const total = c.assignedShopsToday || 0;
            const visited = c.shopsVisited || 0;
            const remaining = c.shopsRemaining || 0;
            const pct = c.progressPercent ?? (total > 0 ? Math.min(100, Math.round((visited / total) * 100)) : 0);
            const vCount = (p.allAssignedVillages?.length ?? p.todaysVillages?.length) || 0;
            return (
              <div key={p.salesmanId} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="flex justify-between items-center">
                  <div>
                    <div className="font-bold text-slate-900">{p.salesmanName}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      Villages: {vCount} · {visited}/{total} Shops ({pct}%)
                    </div>
                  </div>
                  <span
                    className={`font-bold font-mono text-[11px] ${
                      remaining === 0 && total > 0 ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {remaining} Left
                  </span>
                </div>
                <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-600" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Villages Directory */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-bold text-sm text-slate-900">
              Village &amp; Route Assignment Control ({villages.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              गाँव बनाएं, शेड्यूल (Daily/Weekly/Fortnightly/Custom) तय करें, सेल्समैन व दुकानें लिंक करें (Duplicate Guard सहित)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-indigo-900 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Village / Route</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {villages.map(v => (
            <div
              key={v.id}
              className={`p-4 rounded-xl border space-y-2.5 ${
                v.isActive === false ? 'bg-slate-100 border-slate-300 opacity-70' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="font-bold text-sm text-slate-900">
                    {v.name} {v.hindiName ? `(${v.hindiName})` : ''}
                  </h4>
                  <div className="text-[11px] text-slate-500">
                    Route: {v.routeName || '—'} · Priority #{v.routePriority} · {v.tehsil || ''}, {v.district || ''}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-900 font-bold text-[10px]">
                  {v.scheduleType}
                </span>
              </div>

              <div className="space-y-1 text-[11px]">
                <div className="flex items-center gap-1.5 text-slate-700">
                  <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    Salesman: <strong>{v.assignedSalesmanName || 'Unassigned'}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-700">
                  <Store className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    Linked Shops: <strong>{v.assignedShopIds?.length || 0}</strong>
                  </span>
                </div>
                {v.visitDays && v.visitDays.length > 0 && (
                  <div className="text-[10px] text-slate-500 font-mono">Days: {v.visitDays.join(', ')}</div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setAssignTarget(v);
                    setAssignSalesmanId(v.assignedSalesmanId || salesmen[0]?.id || '');
                    setAssignReason('');
                    setAssignConfirmOverride(false);
                    setAssignConflictMsg(null);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-bold cursor-pointer"
                >
                  Assign / Reassign
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShopLinkTarget(v);
                    setSelectedShopIds(v.assignedShopIds || []);
                    setShopOverride(false);
                    setShopConflictMsg(null);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 font-bold text-slate-800 cursor-pointer"
                >
                  Link Shops
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (v.isActive === false) {
                      await updateVillage(v.id, { isActive: true });
                      notify(`${v.name} reactivated`);
                    } else {
                      await deactivateVillage(v.id);
                      notify(`${v.name} deactivated (history preserved)`);
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold cursor-pointer"
                >
                  <Trash2 className="w-3 h-3 inline mr-0.5" />
                  {v.isActive === false ? 'Activate' : 'Deactivate'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Assignment History */}
      {villageAssignmentHistory.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
          <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
            <History className="w-4 h-4 text-slate-600" />
            <span>Village Assignment &amp; Reassignment Audit History ({villageAssignmentHistory.length})</span>
          </h4>
          <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto">
            {villageAssignmentHistory.slice(0, 20).map(h => (
              <div key={h.id} className="py-1.5 flex flex-wrap justify-between gap-2 text-[11px]">
                <span>
                  <strong>{h.villageName}</strong> · {h.action} · {h.previousSalesmanName || 'None'} →{' '}
                  <strong>{h.newSalesmanName || '-'}</strong>
                  {h.reason ? ` (${h.reason})` : ''}
                </span>
                <span className="font-mono text-slate-500">
                  {h.actorName} · {new Date(h.timestamp).toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create Village Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form
            onSubmit={async e => {
              e.preventDefault();
              const res = await createVillage({
                ...form,
                assignedSalesmanId: form.assignedSalesmanId || undefined,
              });
              if (!res.success) {
                setErr(res.error || 'Create village failed');
                return;
              }
              setShowCreate(false);
              notify(`Village "${form.name}" created!`);
            }}
            className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-sm">Create New Village &amp; Visit Schedule</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                placeholder="Village Name (English) *"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold"
              />
              <input
                type="text"
                placeholder="Hindi Name"
                value={form.hindiName}
                onChange={e => setForm(f => ({ ...f, hindiName: e.target.value }))}
                className="px-3 py-1.5 rounded-lg border border-slate-300"
              />
              <input
                type="text"
                placeholder="Route Name"
                value={form.routeName}
                onChange={e => setForm(f => ({ ...f, routeName: e.target.value }))}
                className="px-3 py-1.5 rounded-lg border border-slate-300"
              />
              <select
                value={form.scheduleType}
                onChange={e => setForm(f => ({ ...f, scheduleType: e.target.value as VisitScheduleType }))}
                className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold"
              >
                <option value="DAILY">DAILY</option>
                <option value="WEEKLY">WEEKLY</option>
                <option value="FORTNIGHTLY">FORTNIGHTLY</option>
                <option value="CUSTOM">CUSTOM</option>
              </select>
              <select
                value={form.assignedSalesmanId}
                onChange={e => setForm(f => ({ ...f, assignedSalesmanId: e.target.value }))}
                className="px-3 py-1.5 rounded-lg border border-slate-300"
              >
                <option value="">-- Optional Initial Salesman --</option>
                {salesmen.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                value={form.routePriority}
                onChange={e => setForm(f => ({ ...f, routePriority: Math.max(1, Number(e.target.value) || 1) }))}
                placeholder="Priority (1..10)"
                className="px-3 py-1.5 rounded-lg border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Preferred Visit Days</label>
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map(day => {
                  const checked = form.visitDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        setForm(f => ({
                          ...f,
                          visitDays: checked ? f.visitDays.filter(d => d !== day) : [...f.visitDays, day],
                        }))
                      }
                      className={`px-2 py-1 rounded text-[10px] font-bold border cursor-pointer ${
                        checked ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 border-slate-300'
                      }`}
                    >
                      {day.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-bold cursor-pointer">
                Save Village
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Assign / Reassign Modal with Duplicate Guard */}
      {assignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-sm">Assign / Reassign Village — {assignTarget.name}</h3>
            {assignTarget.assignedSalesmanName && (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 font-semibold">
                Currently assigned to: <strong>{assignTarget.assignedSalesmanName}</strong>
              </div>
            )}
            {assignConflictMsg && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 space-y-2">
                <p className="font-bold">{assignConflictMsg}</p>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={assignConfirmOverride}
                    onChange={e => setAssignConfirmOverride(e.target.checked)}
                  />
                  <span>Confirm Transfer / Override Existing Assignment</span>
                </label>
              </div>
            )}
            <select
              value={assignSalesmanId}
              onChange={e => setAssignSalesmanId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
            >
              {salesmen.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.phone})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={assignReason}
              onChange={e => setAssignReason(e.target.value)}
              placeholder="Assignment / Reassignment reason..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAssignTarget(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await assignVillage(assignTarget.id, {
                    salesmanId: assignSalesmanId,
                    reason: assignReason.trim() || undefined,
                    confirmOverride: assignConfirmOverride,
                  });
                  if (!res.success) {
                    setAssignConflictMsg(res.error || 'Duplicate assignment requires override confirmation');
                    return;
                  }
                  setAssignTarget(null);
                  notify(`Village "${assignTarget.name}" assigned!`);
                }}
                className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-bold cursor-pointer"
              >
                Confirm Assignment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Link Shops Modal */}
      {shopLinkTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-sm">Link Shops to {shopLinkTarget.name}</h3>
            {shopConflictMsg && (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 space-y-1">
                <p className="font-bold">{shopConflictMsg}</p>
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input type="checkbox" checked={shopOverride} onChange={e => setShopOverride(e.target.checked)} />
                  <span>Confirm Move Shop(s) from Other Village</span>
                </label>
              </div>
            )}
            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl px-3">
              {retailers.map(r => {
                const checked = selectedShopIds.includes(r.id);
                return (
                  <label key={r.id} className="py-2 flex items-center justify-between gap-2 cursor-pointer">
                    <span>
                      <strong>{r.shopName}</strong> ({r.village})
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={e =>
                        setSelectedShopIds(prev =>
                          e.target.checked ? [...prev, r.id] : prev.filter(id => id !== r.id)
                        )
                      }
                    />
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShopLinkTarget(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const res = await assignVillageShops(shopLinkTarget.id, selectedShopIds, shopOverride);
                  if (!res.success) {
                    setShopConflictMsg(res.error || 'Duplicate shop conflict');
                    return;
                  }
                  setShopLinkTarget(null);
                  notify(`Updated shops for ${shopLinkTarget.name}`);
                }}
                className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-bold cursor-pointer"
              >
                Save Linked Shops ({selectedShopIds.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
