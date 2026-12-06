import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  AlertTriangle,
  History,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Lock,
  Layers,
  Store,
  Save,
  X,
  ArrowUp,
  ArrowDown,
  Search,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SalesmanAreaAssignment, isAdminRole } from '../../types';

export const SalesmanAreaAssignmentManager: React.FC = () => {
  const {
    currentUser,
    users,
    areas,
    beats,
    villages,
    retailers,
    salesmanAreaAssignments,
    salesmanAssignmentHistory,
    createSalesmanAreaAssignment,
    actionSalesmanAreaAssignment,
  } = useApp();

  const isAdmin = isAdminRole(currentUser.role);
  const canAssign =
    isAdmin || (currentUser.role === 'BILLER' && currentUser.billerPermissions?.assignSalesmanArea === true);
  const disabledReason =
    currentUser.billerPermissions?.disabledReasons?.assignSalesmanArea ||
    currentUser.billerPermissions?.disabledReason ||
    'Admin has not enabled Salesman Area Assignment permission for your Biller account.';

  const salesmen = useMemo(() => users.filter((u) => u.role === 'SALESMAN' && u.status === 'ACTIVE'), [users]);

  const [selectedSalesmanId, setSelectedSalesmanId] = useState<string>(() => salesmen[0]?.id || '');
  const [backupSalesmanId, setBackupSalesmanId] = useState<string>('');
  const [assignmentMode, setAssignmentMode] = useState<'DAILY_VILLAGES' | 'COMPLETE_AREA' | 'SELECTIVE'>('DAILY_VILLAGES');
  const [assignmentDate, setAssignmentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [villageSearch, setVillageSearch] = useState('');
  const [selectedAreaIds, setSelectedAreaIds] = useState<string[]>([]);
  const [selectedBeatIds, setSelectedBeatIds] = useState<string[]>([]);
  const [selectedVillageIds, setSelectedVillageIds] = useState<string[]>([]);
  const [selectedShopIds, setSelectedShopIds] = useState<string[]>([]);
  const [visitFrequency, setVisitFrequency] = useState<'WEEKLY' | 'FORTNIGHTLY' | 'CUSTOM'>('WEEKLY');
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [confirmOverride, setConfirmOverride] = useState(false);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [conflictPrompt, setConflictPrompt] = useState<string | null>(null);
  const [filterDate, setFilterDate] = useState('');
  const [filterSalesmanId, setFilterSalesmanId] = useState('ALL');

  // Action modal on existing assignment
  const [actionModal, setActionModal] = useState<{
    assignment: SalesmanAreaAssignment;
    action: 'CHANGE_SALESMAN' | 'PAUSE' | 'RESUME' | 'END';
  } | null>(null);
  const [actionSalesmanId, setActionSalesmanId] = useState('');
  const [actionReason, setActionReason] = useState('');

  const notify = (text: string, type: 'ok' | 'err' = 'ok') => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 5000);
  };

  const activeVillagesList = useMemo(() => villages.filter((v) => v.isActive), [villages]);

  const approvedShopsByVillage = useMemo(() => {
    const map = new Map<string, number>();
    activeVillagesList.forEach((v) => {
      const cnt = retailers.filter(
        (r) =>
          r.status === 'APPROVED' &&
          (r.villageId === v.id ||
            (v.assignedShopIds || []).includes(r.id) ||
            r.village.toLowerCase() === v.name.toLowerCase())
      ).length;
      map.set(v.id, cnt);
    });
    return map;
  }, [activeVillagesList, retailers]);

  const filteredMasterVillages = useMemo(() => {
    const q = villageSearch.trim().toLowerCase();
    return activeVillagesList.filter((v) => {
      if (!q) return true;
      return `${v.name} ${v.villageCode || ''} ${v.pincode || ''} ${v.district || ''} ${v.areaName || ''}`.toLowerCase().includes(q);
    });
  }, [activeVillagesList, villageSearch]);

  // Cascading options for COMPLETE_AREA & SELECTIVE modes
  const availableBeats = useMemo(
    () => beats.filter((b) => b.isActive !== false && (!b.areaId || selectedAreaIds.includes(b.areaId))),
    [beats, selectedAreaIds]
  );

  const availableVillages = useMemo(() => {
    if (assignmentMode === 'DAILY_VILLAGES') return activeVillagesList;
    const activeBeatIds = assignmentMode === 'COMPLETE_AREA' ? availableBeats.map((b) => b.id) : selectedBeatIds;
    return activeVillagesList.filter(
      (v) => (v.areaId && selectedAreaIds.includes(v.areaId)) || (v.beatId && activeBeatIds.includes(v.beatId))
    );
  }, [activeVillagesList, selectedAreaIds, selectedBeatIds, availableBeats, assignmentMode]);

  const availableShops = useMemo(() => {
    const activeBeatIds = new Set(
      assignmentMode === 'COMPLETE_AREA' ? availableBeats.map((b) => b.id) : selectedBeatIds
    );
    const activeVillageIds = new Set(
      assignmentMode === 'COMPLETE_AREA' ? availableVillages.map((v) => v.id) : selectedVillageIds
    );
    const activeVils = villages.filter((v) => activeVillageIds.has(v.id));
    const vNames = new Set(activeVils.map((v) => v.name.toLowerCase()));
    const vShopIds = new Set(activeVils.flatMap((v) => v.assignedShopIds || []));

    return retailers.filter(
      (r) =>
        r.status === 'APPROVED' &&
        ((r.villageId && activeVillageIds.has(r.villageId)) ||
          vShopIds.has(r.id) ||
          vNames.has(r.village.toLowerCase()) ||
          (assignmentMode === 'COMPLETE_AREA' && ((r.areaId && selectedAreaIds.includes(r.areaId)) || (r.beatId && activeBeatIds.has(r.beatId)))))
    );
  }, [retailers, villages, availableBeats, availableVillages, selectedAreaIds, selectedBeatIds, selectedVillageIds, assignmentMode]);

  // Auto-select cascade when toggling Areas in COMPLETE_AREA / SELECTIVE mode
  const toggleArea = (areaId: string) => {
    setConflictPrompt(null);
    setSelectedAreaIds((prev) => {
      const next = prev.includes(areaId) ? prev.filter((id) => id !== areaId) : [...prev, areaId];
      const nextBeats = beats.filter((b) => b.isActive !== false && b.areaId && next.includes(b.areaId)).map((b) => b.id);
      const nextVillages = villages
        .filter((v) => v.isActive && ((v.areaId && next.includes(v.areaId)) || (v.beatId && nextBeats.includes(v.beatId))))
        .map((v) => v.id);
      const nextShopSet = new Set(
        retailers
          .filter(
            (r) =>
              r.status === 'APPROVED' &&
              ((r.areaId && next.includes(r.areaId)) ||
                (r.beatId && nextBeats.includes(r.beatId)) ||
                villages.filter((v) => nextVillages.includes(v.id)).some((v) => v.name.toLowerCase() === r.village.toLowerCase()))
          )
          .map((r) => r.id)
      );
      setSelectedBeatIds(nextBeats);
      setSelectedVillageIds(nextVillages);
      setSelectedShopIds(Array.from(nextShopSet));
      return next;
    });
  };

  const toggleVillageSelection = (villageId: string) => {
    setConflictPrompt(null);
    setSelectedVillageIds((prev) =>
      prev.includes(villageId) ? prev.filter((x) => x !== villageId) : [...prev, villageId]
    );
  };

  const moveVillageOrder = (villageId: string, dir: -1 | 1) => {
    setSelectedVillageIds((prev) => {
      const idx = prev.indexOf(villageId);
      const swap = idx + dir;
      if (idx < 0 || swap < 0 || swap >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[swap]] = [copy[swap], copy[idx]];
      return copy;
    });
  };

  const previewCounts = useMemo(() => {
    if (assignmentMode === 'COMPLETE_AREA') {
      return {
        areas: selectedAreaIds.length,
        beats: availableBeats.length,
        villages: availableVillages.length,
        shops: availableShops.length,
      };
    }
    const derivedAreaIds =
      assignmentMode === 'DAILY_VILLAGES'
        ? Array.from(new Set(villages.filter((v) => selectedVillageIds.includes(v.id)).map((v) => v.areaId).filter(Boolean)))
        : selectedAreaIds;
    const derivedBeatIds =
      assignmentMode === 'DAILY_VILLAGES'
        ? Array.from(new Set(villages.filter((v) => selectedVillageIds.includes(v.id)).map((v) => v.beatId).filter(Boolean)))
        : selectedBeatIds;
    return {
      areas: derivedAreaIds.length,
      beats: derivedBeatIds.length,
      villages: selectedVillageIds.length,
      shops: assignmentMode === 'DAILY_VILLAGES' ? availableShops.length : selectedShopIds.length || availableShops.length,
    };
  }, [assignmentMode, selectedAreaIds, availableBeats, availableVillages, availableShops, selectedBeatIds, selectedVillageIds, selectedShopIds, villages]);

  const handleSubmit = async (e: React.FormEvent, overrideFlag = confirmOverride) => {
    e.preventDefault();
    if (!canAssign) return notify(disabledReason, 'err');
    if (!selectedSalesmanId) {
      return notify('कृपया Salesman चुनें।', 'err');
    }
    if (assignmentMode === 'DAILY_VILLAGES' && selectedVillageIds.length === 0) {
      return notify('कम से कम 1 Village चुनना अनिवार्य है।', 'err');
    }
    if (assignmentMode !== 'DAILY_VILLAGES' && selectedAreaIds.length === 0 && selectedVillageIds.length === 0) {
      return notify('कृपया कम से कम 1 Area या Village चुनें।', 'err');
    }
    setSaving(true);
    const apiMode = assignmentMode === 'COMPLETE_AREA' ? 'COMPLETE_AREA' : 'SELECTIVE';
    const res = await createSalesmanAreaAssignment({
      salesmanId: selectedSalesmanId,
      assignmentMode: apiMode,
      areaIds: apiMode === 'COMPLETE_AREA' ? selectedAreaIds : selectedAreaIds.length > 0 ? selectedAreaIds : undefined,
      beatIds: apiMode === 'COMPLETE_AREA' ? availableBeats.map((b) => b.id) : selectedBeatIds,
      villageIds: apiMode === 'COMPLETE_AREA' ? availableVillages.map((v) => v.id) : selectedVillageIds,
      routeSequenceVillages: apiMode === 'SELECTIVE' ? selectedVillageIds : undefined,
      shopIds:
        apiMode === 'COMPLETE_AREA'
          ? availableShops.map((s) => s.id)
          : selectedShopIds.length > 0
          ? selectedShopIds
          : availableShops.map((s) => s.id),
      assignmentDate,
      backupSalesmanId: backupSalesmanId || undefined,
      visitFrequency,
      effectiveDate: assignmentDate || effectiveDate,
      notes: notes.trim() || undefined,
      confirmOverride: overrideFlag,
    });
    setSaving(false);

    if (!res.success) {
      if (res.duplicateConflict) {
        setConflictPrompt(res.error || 'Duplicate territory conflict');
      } else {
        notify(res.error || 'Assignment failed', 'err');
      }
      return;
    }

    setConflictPrompt(null);
    setConfirmOverride(false);
    setSelectedAreaIds([]);
    setSelectedBeatIds([]);
    setSelectedVillageIds([]);
    setSelectedShopIds([]);
    setNotes('');
    notify('Salesman Beat / Territory Assignment saved & activated!');
  };

  const handleActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal || !canAssign) return;
    const res = await actionSalesmanAreaAssignment(actionModal.assignment.id, {
      action: actionModal.action,
      salesmanId: actionModal.action === 'CHANGE_SALESMAN' ? actionSalesmanId : undefined,
      reason: actionReason.trim(),
    });
    if (!res.success) return notify(res.error || 'Action failed', 'err');
    setActionModal(null);
    setActionReason('');
    notify('Assignment updated & logged permanently.');
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="mi-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--erp-border)] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#142B3B] dark:text-white flex items-center gap-2">
              <Briefcase className="w-5 h-5 text-[#13A89E]" />
              <span>Salesman Area Assignment (सेल्समैन क्षेत्र, बीट व दुकान आवंटन)</span>
            </h2>
            <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
              Complete Area या Selective Beats/Villages/Shops असाइन करें — सेव से पहले कुल संख्या देखें और Duplicate रोकें।
            </p>
          </div>
          {!canAssign && (
            <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>Permission Disabled by Admin</span>
            </span>
          )}
        </div>

        {!canAssign && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>{disabledReason}</span>
          </div>
        )}

        {banner && (
          <div
            className={`p-3 rounded-xl border font-semibold flex items-center gap-2 ${
              banner.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {banner.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{banner.text}</span>
          </div>
        )}

        {conflictPrompt && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 space-y-2">
            <div className="flex items-start gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
              <span>{conflictPrompt}</span>
            </div>
            {canAssign && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => void handleSubmit(e, true)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#142B3B] text-white font-bold cursor-pointer"
                >
                  Confirm Override &amp; Reassign Territory
                </button>
                <button
                  type="button"
                  onClick={() => setConflictPrompt(null)}
                  className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}

        {/* Assignment Builder Form */}
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block font-semibold mb-1">1. Select Salesman *</label>
              <select
                value={selectedSalesmanId}
                onChange={(e) => setSelectedSalesmanId(e.target.value)}
                disabled={!canAssign}
                className="w-full mi-input"
              >
                {salesmen.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} ({s.employeeId || s.id})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Backup Salesman (Optional)</label>
              <select
                value={backupSalesmanId}
                onChange={(e) => setBackupSalesmanId(e.target.value)}
                disabled={!canAssign}
                className="w-full mi-input"
              >
                <option value="">-- None --</option>
                {salesmen.filter((s) => s.id !== selectedSalesmanId).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Assignment Method</label>
              <select
                value={assignmentMode}
                onChange={(e) => {
                  const m = e.target.value as 'DAILY_VILLAGES' | 'COMPLETE_AREA' | 'SELECTIVE';
                  setAssignmentMode(m);
                  setConflictPrompt(null);
                }}
                disabled={!canAssign}
                className="w-full mi-input"
              >
                <option value="DAILY_VILLAGES">Daily Beat: Multiple Villages Direct</option>
                <option value="COMPLETE_AREA">Assign Complete Area (All Beats/Villages/Shops)</option>
                <option value="SELECTIVE">Assign Selected Beats / Villages via Area</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold mb-1">Beat / Effective Date *</label>
                <input
                  type="date"
                  value={assignmentDate}
                  onChange={(e) => {
                    setAssignmentDate(e.target.value);
                    setEffectiveDate(e.target.value);
                  }}
                  disabled={!canAssign}
                  className="w-full mi-input font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Visit Frequency</label>
                <select
                  value={visitFrequency}
                  onChange={(e) => setVisitFrequency(e.target.value as 'WEEKLY' | 'FORTNIGHTLY' | 'CUSTOM')}
                  disabled={!canAssign}
                  className="w-full mi-input"
                >
                  <option value="WEEKLY">Weekly</option>
                  <option value="FORTNIGHTLY">Fortnightly</option>
                  <option value="CUSTOM">Custom / Daily</option>
                </select>
              </div>
            </div>
          </div>

          {/* Step 2A: Direct Multiple Villages Selection + Route Sequence (Daily Beat) */}
          {assignmentMode === 'DAILY_VILLAGES' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl border border-[var(--erp-border)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#142B3B] dark:text-white">
                    2. Select Multiple Active Villages ({selectedVillageIds.length}/{activeVillagesList.length})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedVillageIds(filteredMasterVillages.map((v) => v.id))}
                      className="text-[11px] text-[#13A89E] font-bold cursor-pointer"
                    >
                      Select Filtered
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedVillageIds([])}
                      className="text-[11px] text-[var(--erp-muted)] font-semibold cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={villageSearch}
                    onChange={(e) => setVillageSearch(e.target.value)}
                    placeholder="गाँव का नाम, PIN कोड या जिला खोजें..."
                    className="w-full mi-input pl-8"
                  />
                </div>
                <div className="space-y-1 max-h-56 overflow-y-auto pr-1">
                  {filteredMasterVillages.map((v) => {
                    const checked = selectedVillageIds.includes(v.id);
                    const shopCount = approvedShopsByVillage.get(v.id) || 0;
                    return (
                      <label
                        key={v.id}
                        className={`flex items-center justify-between gap-2 p-2 rounded-lg border cursor-pointer transition ${
                          checked
                            ? 'border-[#13A89E] bg-[#13A89E]/10'
                            : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)]/40'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!canAssign}
                            onChange={() => toggleVillageSelection(v.id)}
                            className="accent-[#13A89E]"
                          />
                          <span>
                            <strong className="text-[#142B3B] dark:text-white">{v.name}</strong>
                            <span className="ml-1.5 text-[10px] text-[var(--erp-muted)] font-mono">
                              {v.pincode ? `PIN ${v.pincode}` : ''} {v.areaName ? `· ${v.areaName}` : ''}
                            </span>
                          </span>
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[var(--erp-surface)] border border-[var(--erp-border)] font-mono text-[10px] font-bold">
                          {shopCount} Shops
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-[var(--erp-border)] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#142B3B] dark:text-white">
                    3. Route Sequence Order ({selectedVillageIds.length} Villages)
                  </span>
                  <span className="text-[10px] text-[var(--erp-muted)]">Order ↑↓ for Today&apos;s Beat</span>
                </div>
                {selectedVillageIds.length === 0 ? (
                  <p className="text-[var(--erp-muted)] py-8 text-center">
                    बाईं तरफ से गाँव चुनें — दुकानें और रूट क्रम अपने आप दिखेगा।
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {selectedVillageIds.map((vid, idx) => {
                      const v = villages.find((item) => item.id === vid);
                      if (!v) return null;
                      return (
                        <div
                          key={vid}
                          className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)]"
                        >
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-[#142B3B] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                              {idx + 1}
                            </span>
                            <div>
                              <span className="font-bold text-[#142B3B] dark:text-white">{v.name}</span>
                              <span className="ml-2 text-[10px] text-[var(--erp-muted)] font-mono">
                                ({approvedShopsByVillage.get(v.id) || 0} Approved Shops)
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveVillageOrder(vid, -1)}
                              className="p-1 rounded bg-white border border-[var(--erp-border)] disabled:opacity-40 cursor-pointer"
                              title="Move Up"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === selectedVillageIds.length - 1}
                              onClick={() => moveVillageOrder(vid, 1)}
                              className="p-1 rounded bg-white border border-[var(--erp-border)] disabled:opacity-40 cursor-pointer"
                              title="Move Down"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 2B: Select Areas (COMPLETE_AREA or SELECTIVE via Area) */}
          {assignmentMode !== 'DAILY_VILLAGES' && (
            <div className="space-y-1.5">
              <label className="block font-bold text-[#142B3B] dark:text-white">
                2. Select One or Multiple Areas ({selectedAreaIds.length} selected)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {areas.filter((a) => a.isActive).map((a) => {
                  const checked = selectedAreaIds.includes(a.id);
                  return (
                    <label
                      key={a.id}
                      className={`p-3 rounded-xl border flex items-start gap-2.5 cursor-pointer transition ${
                        checked
                          ? 'border-[#13A89E] bg-[#13A89E]/10'
                          : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!canAssign}
                        onChange={() => toggleArea(a.id)}
                        className="mt-0.5 accent-[#13A89E]"
                      />
                      <div>
                        <div className="font-bold text-[#142B3B] dark:text-white">{a.areaName}</div>
                        <span className="text-[10px] text-[var(--erp-muted)]">
                          {a.areaCode} · Current: {a.assignedSalesmanName || 'Unassigned'}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 3 & 4: Selective Beats & Villages */}
          {selectedAreaIds.length > 0 && assignmentMode === 'SELECTIVE' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-xl border border-[var(--erp-border)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold">3. Beats in Selected Areas ({selectedBeatIds.length}/{availableBeats.length})</span>
                  <button
                    type="button"
                    onClick={() => setSelectedBeatIds(availableBeats.map((b) => b.id))}
                    className="text-[11px] text-[#13A89E] font-bold cursor-pointer"
                  >
                    Select All Beats
                  </button>
                </div>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {availableBeats.map((b) => (
                    <label key={b.id} className="flex items-center gap-2 py-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedBeatIds.includes(b.id)}
                        onChange={() =>
                          setSelectedBeatIds((p) => (p.includes(b.id) ? p.filter((x) => x !== b.id) : [...p, b.id]))
                        }
                        className="accent-[#13A89E]"
                      />
                      <span>{b.name} ({b.dayOfWeek})</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-[var(--erp-border)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold">4. Villages in Selected Beats ({selectedVillageIds.length}/{availableVillages.length})</span>
                  <button
                    type="button"
                    onClick={() => setSelectedVillageIds(availableVillages.map((v) => v.id))}
                    className="text-[11px] text-[#13A89E] font-bold cursor-pointer"
                  >
                    Select All Villages
                  </button>
                </div>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {availableVillages.map((v) => (
                    <label key={v.id} className="flex items-center gap-2 py-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedVillageIds.includes(v.id)}
                        onChange={() => toggleVillageSelection(v.id)}
                        className="accent-[#13A89E]"
                      />
                      <span>{v.name} ({v.beatName || v.visitDays?.[0] || '-'})</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Shops auto-display & Summary Preview Bar before Saving */}
          {(selectedAreaIds.length > 0 || selectedVillageIds.length > 0) && (
            <div className="p-4 rounded-xl bg-[#142B3B] text-white space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#E5B86B]" />
                  <span className="font-bold text-sm">
                    Assignment Preview ({assignmentDate})
                  </span>
                </div>
                <div className="flex flex-wrap gap-3 tabular-nums text-xs">
                  <span className="px-2.5 py-1 rounded-lg bg-[#203F52]">Areas: <strong>{previewCounts.areas}</strong></span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#203F52]">Beats: <strong>{previewCounts.beats}</strong></span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#203F52]">Villages: <strong>{previewCounts.villages}</strong></span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#13A89E] text-white">Approved Shops: <strong>{previewCounts.shops}</strong></span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {availableShops.map((s) => (
                  <span key={s.id} className="px-2 py-0.5 rounded bg-white/10 text-[11px] inline-flex items-center gap-1">
                    <Store className="w-3 h-3 text-[#E5B86B]" />
                    <span>{s.shopName} ({s.village})</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={!canAssign}
              placeholder="Assignment remarks / instructions (optional)..."
              className="mi-input flex-1"
            />
            {canAssign && (
              <button
                type="submit"
                disabled={saving || (selectedAreaIds.length === 0 && selectedVillageIds.length === 0)}
                className="mi-btn-primary px-5 py-2.5 inline-flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Confirm & Save Beat Assignment'}</span>
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Active Assignments Table */}
      <div className="mi-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--erp-border)] flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-sm text-[#142B3B] dark:text-white">
            Active &amp; Paused Beat / Territory Assignments ({salesmanAreaAssignments.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterSalesmanId}
              onChange={(e) => setFilterSalesmanId(e.target.value)}
              className="mi-input"
            >
              <option value="ALL">All Salesmen</option>
              {salesmen.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="mi-input font-mono"
            />
            {(filterDate || filterSalesmanId !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setFilterDate('');
                  setFilterSalesmanId('ALL');
                }}
                className="mi-btn-outline px-2.5 py-1.5"
              >
                Clear
              </button>
            )}
          </div>
        </div>
        <div className="erp-table-wrap">
          <table className="w-full mi-table">
            <thead>
              <tr>
                <th>Salesman</th>
                <th>Villages &amp; Route Sequence</th>
                <th>Counts (A / B / V / S)</th>
                <th>Date &amp; Frequency</th>
                <th>Status</th>
                {canAssign && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {salesmanAreaAssignments
                .filter((asg) => filterSalesmanId === 'ALL' || asg.salesmanId === filterSalesmanId)
                .filter((asg) => !filterDate || (asg.assignmentDate || asg.effectiveDate) === filterDate)
                .map((asg) => {
                  const areaLabels = asg.areaIds.map((aid) => areas.find((a) => a.id === aid)?.areaName || aid).join(', ');
                  const villageSeq = (asg.routeSequenceVillages && asg.routeSequenceVillages.length > 0
                    ? asg.routeSequenceVillages
                    : asg.villageIds
                  )
                    .map((vid) => villages.find((v) => v.id === vid)?.name || vid)
                    .join(' → ');
                  return (
                    <tr key={asg.id}>
                      <td>
                        <div className="font-bold text-[#142B3B] dark:text-white">{asg.salesmanName}</div>
                        {asg.backupSalesmanName && (
                          <span className="text-[10px] text-[var(--erp-muted)]">Backup: {asg.backupSalesmanName}</span>
                        )}
                      </td>
                      <td>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--erp-surface-2)]">{asg.assignmentMode}</span>
                        {villageSeq && <div className="mt-0.5 text-[11px] font-semibold">{villageSeq}</div>}
                        {areaLabels && <div className="text-[10px] text-[var(--erp-muted)]">Areas: {areaLabels}</div>}
                      </td>
                      <td className="font-mono tabular-nums">
                        {asg.areaIds.length}A / {asg.beatIds.length}B / {asg.villageIds.length}V / <strong>{asg.shopIds.length}S</strong>
                      </td>
                      <td>
                        <div className="font-mono font-bold">{asg.assignmentDate || asg.effectiveDate}</div>
                        <span className="text-[10px] text-[var(--erp-muted)]">{asg.visitFrequency}</span>
                      </td>
                      <td>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          asg.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : asg.status === 'PAUSED'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {asg.status}
                      </span>
                    </td>
                    {canAssign && (
                      <td>
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setActionModal({ assignment: asg, action: 'CHANGE_SALESMAN' });
                              setActionSalesmanId(salesmen.find((s) => s.id !== asg.salesmanId)?.id || asg.salesmanId);
                              setActionReason('');
                            }}
                            className="px-2 py-1 rounded bg-sky-50 text-sky-800 font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Reassign</span>
                          </button>
                          {asg.status === 'ACTIVE' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setActionModal({ assignment: asg, action: 'PAUSE' });
                                setActionReason('');
                              }}
                              className="px-2 py-1 rounded bg-amber-50 text-amber-800 font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <PauseCircle className="w-3 h-3" />
                              <span>Pause</span>
                            </button>
                          ) : asg.status === 'PAUSED' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setActionModal({ assignment: asg, action: 'RESUME' });
                                setActionReason('');
                              }}
                              className="px-2 py-1 rounded bg-emerald-50 text-emerald-800 font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <PlayCircle className="w-3 h-3" />
                              <span>Resume</span>
                            </button>
                          ) : null}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* History Log */}
      <div className="mi-card p-5 space-y-3">
        <h3 className="font-bold text-sm flex items-center gap-2 text-[#142B3B] dark:text-white">
          <History className="w-4 h-4 text-[#13A89E]" />
          <span>Salesman Territory Assignment History ({salesmanAssignmentHistory.length})</span>
        </h3>
        <div className="divide-y divide-[var(--erp-border)] max-h-64 overflow-y-auto">
          {salesmanAssignmentHistory.map((h) => (
            <div key={h.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#142B3B] text-[#E5B86B] font-bold">{h.action}</span>
                <span className="ml-2 font-bold">{h.newSalesmanName || h.previousSalesmanName}</span>
                <span className="ml-2 text-[var(--erp-muted)] tabular-nums">
                  ({h.areaCount}A · {h.beatCount}B · {h.villageCount}V · {h.shopCount}S)
                </span>
                <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
                  {h.reason} · By {h.actorName} ({h.actorRole})
                </p>
              </div>
              <span className="font-mono text-[11px] text-[var(--erp-muted)]">
                {new Date(h.timestamp).toLocaleString('en-IN')}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Reassign / Pause / Resume Modal */}
      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md mi-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#142B3B] text-white">
              <h3 className="font-bold text-sm">
                {actionModal.action === 'CHANGE_SALESMAN'
                  ? 'Reassign Territory to Another Salesman'
                  : `${actionModal.action} Territory Assignment`}
              </h3>
              <button type="button" onClick={() => setActionModal(null)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleActionSubmit(e)} className="p-5 space-y-3">
              {actionModal.action === 'CHANGE_SALESMAN' && (
                <div>
                  <label className="block font-semibold mb-1">New Salesman *</label>
                  <select
                    required
                    value={actionSalesmanId}
                    onChange={(e) => setActionSalesmanId(e.target.value)}
                    className="w-full mi-input"
                  >
                    {salesmen.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block font-semibold mb-1">Reason (Audit Mandatory) *</label>
                <textarea
                  rows={2}
                  required
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="बदलाव या रोकने का कारण दर्ज करें..."
                  className="w-full mi-input"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setActionModal(null)} className="mi-btn-outline px-4 py-2">Cancel</button>
                <button type="submit" className="mi-btn-primary px-4 py-2">Confirm</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
