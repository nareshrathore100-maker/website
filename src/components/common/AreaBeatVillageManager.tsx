import React, { useMemo, useState } from 'react';
import {
  MapPin,
  Plus,
  Edit,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Store,
  History,
  Navigation,
  Search,
  Lock,
  X,
  Save,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AreaRecord, Beat, VillageRecord, isAdminRole } from '../../types';
import { BulkImportModal } from './BulkImportModal';

type ManagerSubTab = 'AREAS' | 'BEATS' | 'VILLAGES' | 'HISTORY';

export const AreaBeatVillageManager: React.FC = () => {
  const {
    currentUser,
    areas,
    beats,
    villages,
    retailers,
    users,
    villageAssignmentHistory,
    createArea,
    updateArea,
    toggleAreaStatus,
    addBeat,
    updateBeat,
    createVillage,
    updateVillage,
    deactivateVillage,
  } = useApp();

  const isAdmin = isAdminRole(currentUser.role);
  const canManageAbv =
    isAdmin || (currentUser.role === 'BILLER' && currentUser.billerPermissions?.manageAreasBeatsVillages === true);
  const disabledReason =
    currentUser.billerPermissions?.disabledReasons?.manageAreasBeatsVillages ||
    currentUser.billerPermissions?.disabledReason ||
    'Admin has not enabled Area, Beat & Village Management permission for your Biller account.';

  const salesmen = useMemo(() => users.filter((u) => u.role === 'SALESMAN' && u.status === 'ACTIVE'), [users]);
  const deliveryBoys = useMemo(() => users.filter((u) => u.role === 'DELIVERY_BOY' && u.status === 'ACTIVE'), [users]);

  const [tab, setTab] = useState<ManagerSubTab>('AREAS');
  const [search, setSearch] = useState('');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [shopsDrawerTarget, setShopsDrawerTarget] = useState<{ title: string; shops: typeof retailers } | null>(null);

  // Area modal
  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [editingArea, setEditingArea] = useState<AreaRecord | null>(null);
  const [areaForm, setAreaForm] = useState({
    areaName: '',
    areaCode: '',
    district: 'Sitapur',
    cityTown: '',
    description: '',
    isActive: true,
    assignedSalesmanId: '',
    backupSalesmanId: '',
    assignedDeliveryBoyId: '',
    deliveryRouteName: '',
  });

  // Beat modal
  const [beatModalOpen, setBeatModalOpen] = useState(false);
  const [editingBeat, setEditingBeat] = useState<Beat | null>(null);
  const [beatForm, setBeatForm] = useState({
    name: '',
    beatCode: '',
    areaId: '',
    visitFrequency: 'WEEKLY' as 'WEEKLY' | 'FORTNIGHTLY' | 'CUSTOM' | 'DAILY',
    dayOfWeek: 'MONDAY',
    assignedSalesmanId: '',
    backupSalesmanId: '',
    routeSequence: 1,
    isActive: true,
    villagesStr: '',
  });

  // Village modal & Bulk import
  const [showBulkVillageModal, setShowBulkVillageModal] = useState(false);
  const [villageModalOpen, setVillageModalOpen] = useState(false);
  const [editingVillage, setEditingVillage] = useState<VillageRecord | null>(null);
  const [villageForm, setVillageForm] = useState({
    villageCode: '',
    name: '',
    areaId: '',
    beatId: '',
    district: 'Sitapur',
    tehsil: '',
    pincode: '',
    visitDay: 'MONDAY',
    frequencyDays: 7,
    assignedSalesmanId: '',
    remarks: '',
    notes: '',
    reason: '',
  });

  const notify = (text: string, type: 'ok' | 'err' = 'ok') => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 5000);
  };

  const openNewArea = () => {
    setEditingArea(null);
    setAreaForm({
      areaName: '',
      areaCode: `AREA-${String(areas.length + 1).padStart(3, '0')}`,
      district: 'Sitapur',
      cityTown: '',
      description: '',
      isActive: true,
      assignedSalesmanId: salesmen[0]?.id || '',
      backupSalesmanId: '',
      assignedDeliveryBoyId: deliveryBoys[0]?.id || '',
      deliveryRouteName: '',
    });
    setAreaModalOpen(true);
  };

  const openEditArea = (a: AreaRecord) => {
    setEditingArea(a);
    setAreaForm({
      areaName: a.areaName,
      areaCode: a.areaCode,
      district: a.district,
      cityTown: a.cityTown,
      description: a.description || '',
      isActive: a.isActive,
      assignedSalesmanId: a.assignedSalesmanId || '',
      backupSalesmanId: a.backupSalesmanId || '',
      assignedDeliveryBoyId: a.assignedDeliveryBoyId || '',
      deliveryRouteName: a.deliveryRouteName || '',
    });
    setAreaModalOpen(true);
  };

  const handleSaveArea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAbv) return notify(disabledReason, 'err');
    if (editingArea) {
      const res = await updateArea(editingArea.id, areaForm);
      if (!res.success) return notify(res.error || 'Failed to update area', 'err');
      notify(`Area "${areaForm.areaName}" updated.`);
    } else {
      const res = await createArea(areaForm);
      if (!res.success) return notify(res.error || 'Failed to create area', 'err');
      notify(`Area "${areaForm.areaName}" created.`);
    }
    setAreaModalOpen(false);
  };

  const openNewBeat = () => {
    setEditingBeat(null);
    setBeatForm({
      name: '',
      beatCode: `BT-${String(beats.length + 1).padStart(2, '0')}`,
      areaId: areas[0]?.id || '',
      visitFrequency: 'WEEKLY',
      dayOfWeek: 'MONDAY',
      assignedSalesmanId: salesmen[0]?.id || '',
      backupSalesmanId: '',
      routeSequence: beats.length + 1,
      isActive: true,
      villagesStr: '',
    });
    setBeatModalOpen(true);
  };

  const openEditBeat = (b: Beat) => {
    setEditingBeat(b);
    setBeatForm({
      name: b.name,
      beatCode: b.beatCode || '',
      areaId: b.areaId || '',
      visitFrequency: b.visitFrequency || 'WEEKLY',
      dayOfWeek: b.dayOfWeek,
      assignedSalesmanId: b.assignedSalesmanId || '',
      backupSalesmanId: b.backupSalesmanId || '',
      routeSequence: b.routeSequence || 1,
      isActive: b.isActive !== false,
      villagesStr: (b.villageList || []).join(', '),
    });
    setBeatModalOpen(true);
  };

  const handleSaveBeat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAbv) return notify(disabledReason, 'err');
    const selectedArea = areas.find((a) => a.id === beatForm.areaId);
    const selectedSm = salesmen.find((s) => s.id === beatForm.assignedSalesmanId);
    const selectedBackup = salesmen.find((s) => s.id === beatForm.backupSalesmanId);
    const villageList = beatForm.villagesStr
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      name: beatForm.name.trim(),
      beatCode: beatForm.beatCode.trim().toUpperCase(),
      areaId: selectedArea?.id,
      areaName: selectedArea?.areaName,
      visitFrequency: beatForm.visitFrequency,
      dayOfWeek: beatForm.dayOfWeek,
      assignedSalesmanId: beatForm.assignedSalesmanId,
      assignedSalesmanName: selectedSm?.name,
      backupSalesmanId: beatForm.backupSalesmanId || undefined,
      backupSalesmanName: selectedBackup?.name,
      routeSequence: Number(beatForm.routeSequence || 1),
      isActive: beatForm.isActive,
      villageList: villageList.length > 0 ? villageList : ['Main Market'],
    };
    try {
      if (editingBeat) {
        await updateBeat(editingBeat.id, payload);
        notify(`Beat "${payload.name}" updated.`);
      } else {
        await addBeat({ ...payload, totalShops: 0 });
        notify(`Beat "${payload.name}" created.`);
      }
      setBeatModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save beat', 'err');
    }
  };

  const openNewVillage = () => {
    setEditingVillage(null);
    const defaultArea = areas[0];
    const defaultBeat = beats.find((b) => b.areaId === defaultArea?.id) || beats[0];
    setVillageForm({
      villageCode: `VIL-${String(villages.length + 1).padStart(3, '0')}`,
      name: '',
      areaId: defaultArea?.id || '',
      beatId: defaultBeat?.id || '',
      district: defaultArea?.district || 'Sitapur',
      tehsil: '',
      pincode: '',
      visitDay: defaultBeat?.dayOfWeek || 'MONDAY',
      frequencyDays: 7,
      assignedSalesmanId: defaultBeat?.assignedSalesmanId || defaultArea?.assignedSalesmanId || salesmen[0]?.id || '',
      remarks: '',
      notes: '',
      reason: 'Added new village to route',
    });
    setVillageModalOpen(true);
  };

  const openEditVillage = (v: VillageRecord) => {
    setEditingVillage(v);
    setVillageForm({
      villageCode: v.villageCode || '',
      name: v.name,
      areaId: v.areaId || '',
      beatId: v.beatId || '',
      district: v.district || 'Sitapur',
      tehsil: v.tehsil || '',
      pincode: v.pincode || '',
      visitDay: v.visitDays?.[0] || 'MONDAY',
      frequencyDays: v.frequencyDays || 7,
      assignedSalesmanId: v.assignedSalesmanId || '',
      remarks: v.remarks || v.notes || '',
      notes: v.notes || '',
      reason: '',
    });
    setVillageModalOpen(true);
  };

  const handleSaveVillage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAbv) return notify(disabledReason, 'err');
    const pinClean = villageForm.pincode.replace(/\D/g, '');
    if (pinClean && pinClean.length !== 6) {
      return notify('PIN Code must be 6 digits if provided.', 'err');
    }
    const selectedArea = areas.find((a) => a.id === villageForm.areaId);
    const selectedBeat = beats.find((b) => b.id === villageForm.beatId);
    if (editingVillage) {
      const res = await updateVillage(editingVillage.id, {
        villageCode: villageForm.villageCode.trim().toUpperCase() || undefined,
        name: villageForm.name.trim(),
        areaId: selectedArea?.id,
        areaName: selectedArea?.areaName,
        beatId: selectedBeat?.id,
        beatName: selectedBeat?.name,
        district: villageForm.district.trim(),
        tehsil: villageForm.tehsil.trim(),
        pincode: pinClean || undefined,
        visitDays: [villageForm.visitDay],
        frequencyDays: Number(villageForm.frequencyDays || 7),
        assignedSalesmanId: villageForm.assignedSalesmanId || undefined,
        remarks: villageForm.remarks.trim(),
        notes: villageForm.notes.trim() || villageForm.remarks.trim(),
        reason: villageForm.reason.trim() || 'Updated village metadata & hierarchy',
      });
      if (!res.success) return notify(res.error || 'Village update failed', 'err');
      notify(`Village "${villageForm.name}" updated.`);
    } else {
      const res = await createVillage({
        villageCode: villageForm.villageCode.trim().toUpperCase() || undefined,
        name: villageForm.name.trim(),
        areaId: selectedArea?.id,
        areaName: selectedArea?.areaName,
        beatId: selectedBeat?.id,
        beatName: selectedBeat?.name,
        district: villageForm.district.trim(),
        tehsil: villageForm.tehsil.trim(),
        pincode: pinClean || undefined,
        visitDays: [villageForm.visitDay],
        frequencyDays: Number(villageForm.frequencyDays || 7),
        assignedSalesmanId: villageForm.assignedSalesmanId || undefined,
        remarks: villageForm.remarks.trim(),
        notes: villageForm.notes.trim() || villageForm.remarks.trim(),
      });
      if (!res.success) return notify(res.error || 'Duplicate or invalid village', 'err');
      notify(`Village "${villageForm.name}" created.`);
    }
    setVillageModalOpen(false);
  };

  const shopsForArea = (areaId: string) =>
    retailers.filter((r) => {
      if (r.areaId === areaId) return true;
      const areaBeatIds = new Set(beats.filter((b) => b.areaId === areaId).map((b) => b.id));
      if (r.beatId && areaBeatIds.has(r.beatId)) return true;
      const areaVillageNames = new Set(
        villages.filter((v) => v.areaId === areaId).map((v) => v.name.toLowerCase())
      );
      return areaVillageNames.has(r.village.toLowerCase());
    });

  const shopsForBeat = (beat: Beat) =>
    retailers.filter(
      (r) => r.beatId === beat.id || (beat.villageList || []).some((vn) => vn.toLowerCase() === r.village.toLowerCase())
    );

  const shopsForVillage = (v: VillageRecord) =>
    retailers.filter(
      (r) => v.assignedShopIds.includes(r.id) || r.village.toLowerCase() === v.name.toLowerCase()
    );

  const q = search.trim().toLowerCase();
  const filteredAreas = areas.filter(
    (a) =>
      !q ||
      a.areaName.toLowerCase().includes(q) ||
      a.areaCode.toLowerCase().includes(q) ||
      a.district.toLowerCase().includes(q)
  );
  const filteredBeats = beats.filter(
    (b) =>
      !q ||
      b.name.toLowerCase().includes(q) ||
      (b.beatCode || '').toLowerCase().includes(q) ||
      (b.areaName || '').toLowerCase().includes(q)
  );
  const filteredVillages = villages.filter(
    (v) =>
      !q ||
      v.name.toLowerCase().includes(q) ||
      (v.villageCode || '').toLowerCase().includes(q) ||
      (v.pincode || '').includes(q) ||
      (v.district || '').toLowerCase().includes(q) ||
      (v.tehsil || '').toLowerCase().includes(q) ||
      (v.areaName || '').toLowerCase().includes(q) ||
      (v.beatName || '').toLowerCase().includes(q)
  );

  return (
    <div className="space-y-4 text-xs">
      {/* Header */}
      <div className="mi-card p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[var(--erp-border)] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#142B3B] dark:text-white flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[#13A89E]" />
              <span>Area, Beat &amp; Village Management (क्षेत्र, बीट व गाँव नियंत्रण)</span>
            </h2>
            <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
              Area → Beat → Village → Shopkeepers पदानुक्रम बनाएं, Salesman &amp; Delivery Route जोड़ें और Duplicate ग्राम रोकें।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search area, beat, village..."
                className="mi-input pl-8 w-52"
              />
            </div>
            {canManageAbv ? (
              <>
                <button type="button" onClick={openNewArea} className="mi-btn-primary px-3.5 py-2 inline-flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Area</span>
                </button>
                <button type="button" onClick={openNewBeat} className="mi-btn-secondary px-3.5 py-2 inline-flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Beat</span>
                </button>
                <button type="button" onClick={openNewVillage} className="mi-btn-outline px-3.5 py-2 inline-flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-[#13A89E]" />
                  <span>New Village</span>
                </button>
                <button type="button" onClick={() => setShowBulkVillageModal(true)} className="mi-btn-outline px-3.5 py-2 inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Bulk Village Import</span>
                </button>
              </>
            ) : (
              <span className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 font-semibold inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>View Only (Admin Permission Required to Edit)</span>
              </span>
            )}
          </div>
        </div>

        {!canManageAbv && (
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

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'AREAS' as const, label: `Areas (${areas.length})` },
            { id: 'BEATS' as const, label: `Beats (${beats.length})` },
            { id: 'VILLAGES' as const, label: `Villages (${villages.length})` },
            { id: 'HISTORY' as const, label: `Assignment History (${villageAssignmentHistory.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-xl font-semibold transition cursor-pointer ${
                tab === t.id
                  ? 'bg-[#142B3B] text-white'
                  : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] hover:opacity-90'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* AREAS TAB */}
      {tab === 'AREAS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredAreas.map((a) => {
            const areaBeats = beats.filter((b) => b.areaId === a.id);
            const areaVillages = villages.filter((v) => v.areaId === a.id);
            const areaShops = shopsForArea(a.id);
            return (
              <div key={a.id} className="mi-card p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#142B3B] text-[#E5B86B]">
                        {a.areaCode}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          a.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {a.isActive ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#142B3B] dark:text-white mt-1.5">{a.areaName}</h3>
                    <p className="text-[11px] text-[var(--erp-muted)]">
                      {a.district}{a.cityTown ? ` · ${a.cityTown}` : ''}
                    </p>
                  </div>
                  {canManageAbv && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditArea(a)}
                        className="p-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer"
                        title="Edit Area"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await toggleAreaStatus(a.id, !a.isActive);
                          if (!res.success) notify(res.error || 'Action failed', 'err');
                          else notify(`Area ${a.isActive ? 'deactivated' : 'activated'}.`);
                        }}
                        className={`p-1.5 rounded-lg cursor-pointer ${
                          a.isActive ? 'bg-rose-50 text-rose-700 hover:bg-rose-100' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                        title={a.isActive ? 'Deactivate' : 'Activate'}
                      >
                        {a.isActive ? <XCircle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  )}
                </div>

                {a.description && <p className="text-[11px] text-[var(--erp-muted)]">{a.description}</p>}

                <div className="grid grid-cols-3 gap-2 text-center bg-[var(--erp-surface-2)] rounded-xl p-2.5 tabular-nums">
                  <div>
                    <span className="block text-[10px] text-[var(--erp-muted)]">Beats</span>
                    <strong className="text-sm text-[#142B3B] dark:text-white">{areaBeats.length}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[var(--erp-muted)]">Villages</span>
                    <strong className="text-sm text-[#142B3B] dark:text-white">{areaVillages.length}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[var(--erp-muted)]">Shops</span>
                    <strong className="text-sm text-[#13A89E]">{areaShops.length}</strong>
                  </div>
                </div>

                <div className="space-y-1 text-[11px] pt-1 border-t border-[var(--erp-border)]">
                  <p>
                    Salesman: <strong>{a.assignedSalesmanName || 'Unassigned'}</strong>
                    {a.backupSalesmanName && <span className="text-[var(--erp-muted)]"> (Backup: {a.backupSalesmanName})</span>}
                  </p>
                  <p>
                    Delivery Route: <strong>{a.deliveryRouteName || 'Default'}</strong>
                    {a.assignedDeliveryBoyName && <span className="text-[var(--erp-muted)]"> · {a.assignedDeliveryBoyName}</span>}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShopsDrawerTarget({ title: `${a.areaName} — Shops (${areaShops.length})`, shops: areaShops })}
                  className="w-full mi-btn-outline py-2 inline-flex items-center justify-center gap-1.5"
                >
                  <Store className="w-3.5 h-3.5 text-[#13A89E]" />
                  <span>View All Shops in Area ({areaShops.length})</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* BEATS TAB */}
      {tab === 'BEATS' && (
        <div className="mi-card overflow-hidden">
          <div className="erp-table-wrap">
            <table className="w-full mi-table">
              <thead>
                <tr>
                  <th>Seq</th>
                  <th>Code / Beat Name</th>
                  <th>Parent Area</th>
                  <th>Schedule &amp; Frequency</th>
                  <th>Salesman &amp; Backup</th>
                  <th>Villages &amp; Shops</th>
                  <th>Status</th>
                  {canManageAbv && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredBeats.map((b) => {
                  const sm = users.find((u) => u.id === b.assignedSalesmanId);
                  const bShops = shopsForBeat(b);
                  return (
                    <tr key={b.id}>
                      <td className="font-mono font-bold tabular-nums">{b.routeSequence || '-'}</td>
                      <td>
                        <div className="font-bold text-[#142B3B] dark:text-white">{b.name}</div>
                        <span className="font-mono text-[10px] text-[var(--erp-muted)]">{b.beatCode || b.id}</span>
                      </td>
                      <td>{b.areaName || areas.find((a) => a.id === b.areaId)?.areaName || '-'}</td>
                      <td>
                        <span className="font-semibold">{b.dayOfWeek}</span>
                        <span className="block text-[10px] text-[var(--erp-muted)]">{b.visitFrequency || 'WEEKLY'}</span>
                      </td>
                      <td>
                        <div>{b.assignedSalesmanName || sm?.name || 'Unassigned'}</div>
                        {b.backupSalesmanName && (
                          <span className="text-[10px] text-[var(--erp-muted)]">Backup: {b.backupSalesmanName}</span>
                        )}
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1 mb-1">
                          {(b.villageList || []).slice(0, 4).map((vn) => (
                            <span key={vn} className="px-1.5 py-0.5 rounded bg-[var(--erp-surface-2)] text-[10px]">
                              {vn}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setShopsDrawerTarget({ title: `${b.name} — Shops (${bShops.length})`, shops: bShops })}
                          className="text-[11px] text-[#13A89E] font-bold hover:underline cursor-pointer"
                        >
                          View {bShops.length} Shops
                        </button>
                      </td>
                      <td>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            b.isActive !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {b.isActive !== false ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </td>
                      {canManageAbv && (
                        <td>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditBeat(b)}
                              className="px-2 py-1 rounded-lg bg-amber-50 text-amber-800 font-semibold cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => updateBeat(b.id, { isActive: b.isActive === false })}
                              className="px-2 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold cursor-pointer"
                            >
                              {b.isActive !== false ? 'Deactivate' : 'Activate'}
                            </button>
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
      )}

      {/* VILLAGES TAB */}
      {tab === 'VILLAGES' && (
        <div className="mi-card overflow-hidden">
          <div className="erp-table-wrap">
            <table className="w-full mi-table">
              <thead>
                <tr>
                  <th>Code / Village Name</th>
                  <th>Area → Beat</th>
                  <th>District / Tehsil / PIN</th>
                  <th>Visit Day &amp; Frequency</th>
                  <th>Salesman</th>
                  <th>Shops</th>
                  <th>Status</th>
                  {canManageAbv && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredVillages.map((v) => {
                  const vShops = shopsForVillage(v);
                  return (
                    <tr key={v.id}>
                      <td>
                        <div className="flex items-center gap-1.5">
                          {v.villageCode && (
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--erp-surface-2)] text-indigo-700 dark:text-indigo-300">
                              {v.villageCode}
                            </span>
                          )}
                          <span className="font-bold text-[#142B3B] dark:text-white">{v.name}</span>
                        </div>
                        {(v.remarks || v.notes) && (
                          <span className="text-[10px] text-[var(--erp-muted)] block mt-0.5">{v.remarks || v.notes}</span>
                        )}
                      </td>
                      <td>
                        <div className="font-semibold">{v.areaName || areas.find((a) => a.id === v.areaId)?.areaName || '-'}</div>
                        <span className="text-[10px] text-[var(--erp-muted)]">
                          Beat: {v.beatName || beats.find((b) => b.id === v.beatId)?.name || '-'}
                        </span>
                      </td>
                      <td>
                        <div>{v.district || '-'}{v.tehsil ? ` · ${v.tehsil}` : ''}</div>
                        {v.pincode && <span className="font-mono text-[10px] font-bold text-[#13A89E]">PIN: {v.pincode}</span>}
                      </td>
                      <td>
                        <span className="font-semibold">{v.visitDays?.[0] || '-'}</span>
                        <span className="block text-[10px] text-[var(--erp-muted)]">Every {v.frequencyDays || 7} days</span>
                      </td>
                      <td>{v.assignedSalesmanName || 'Unassigned'}</td>
                      <td>
                        <button
                          type="button"
                          onClick={() => setShopsDrawerTarget({ title: `${v.name} — Shops (${vShops.length})`, shops: vShops })}
                          className="text-[#13A89E] font-bold hover:underline cursor-pointer tabular-nums"
                        >
                          {vShops.length} Shops
                        </button>
                      </td>
                      <td>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            v.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {v.isActive ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </td>
                      {canManageAbv && (
                        <td>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditVillage(v)}
                              className="px-2 py-1 rounded-lg bg-amber-50 text-amber-800 font-semibold cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = v.isActive
                                  ? await deactivateVillage(v.id)
                                  : await updateVillage(v.id, { isActive: true, reason: 'Reactivated village' });
                                if (!res.success) notify(res.error || 'Action failed', 'err');
                                else notify(`Village "${v.name}" status updated.`);
                              }}
                              className="px-2 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold cursor-pointer"
                            >
                              {v.isActive ? 'Deactivate' : 'Activate'}
                            </button>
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
      )}

      {/* HISTORY TAB */}
      {tab === 'HISTORY' && (
        <div className="mi-card p-5 space-y-3">
          <h3 className="font-bold text-sm flex items-center gap-2 text-[#142B3B] dark:text-white">
            <History className="w-4 h-4 text-[#13A89E]" />
            <span>Territory &amp; Village Change History ({villageAssignmentHistory.length})</span>
          </h3>
          {villageAssignmentHistory.length === 0 ? (
            <p className="text-[var(--erp-muted)] py-4">No territory change history recorded yet.</p>
          ) : (
            <div className="divide-y divide-[var(--erp-border)] max-h-96 overflow-y-auto">
              {villageAssignmentHistory.map((h) => (
                <div key={h.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#142B3B] dark:text-white">{h.villageName}</span>
                    <span className="ml-2 font-mono text-[10px] px-2 py-0.5 rounded bg-[var(--erp-surface-2)]">{h.action}</span>
                    <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
                      {h.previousSalesmanName || 'Unassigned'} → <strong>{h.newSalesmanName || 'Same'}</strong> · {h.reason} · By {h.actorName}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--erp-muted)]">
                    {new Date(h.timestamp).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SHOPS MODAL */}
      {shopsDrawerTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl mi-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#142B3B] text-white">
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-[#E5B86B]" />
                <h3 className="font-bold text-sm">{shopsDrawerTarget.title}</h3>
              </div>
              <button type="button" onClick={() => setShopsDrawerTarget(null)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 max-h-[65vh] overflow-y-auto divide-y divide-[var(--erp-border)]">
              {shopsDrawerTarget.shops.length === 0 ? (
                <p className="text-[var(--erp-muted)] py-6 text-center">No shops currently mapped here.</p>
              ) : (
                shopsDrawerTarget.shops.map((s) => (
                  <div key={s.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[#142B3B] dark:text-white">{s.shopName}</p>
                      <p className="text-[11px] text-[var(--erp-muted)]">
                        {s.ownerName} · {s.phone} · {s.village} · {s.address}
                      </p>
                    </div>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[var(--erp-surface-2)]">
                      {s.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* AREA MODAL */}
      {areaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg mi-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#142B3B] text-white">
              <h3 className="font-bold text-sm">{editingArea ? 'Edit Area' : 'Create New Area'}</h3>
              <button type="button" onClick={() => setAreaModalOpen(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveArea} className="p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Area Name *</label>
                  <input
                    type="text"
                    required
                    value={areaForm.areaName}
                    onChange={(e) => setAreaForm((p) => ({ ...p, areaName: e.target.value }))}
                    className="w-full mi-input"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Area Code *</label>
                  <input
                    type="text"
                    required
                    value={areaForm.areaCode}
                    onChange={(e) => setAreaForm((p) => ({ ...p, areaCode: e.target.value }))}
                    className="w-full mi-input font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">District *</label>
                  <input
                    type="text"
                    required
                    value={areaForm.district}
                    onChange={(e) => setAreaForm((p) => ({ ...p, district: e.target.value }))}
                    className="w-full mi-input"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">City / Town</label>
                  <input
                    type="text"
                    value={areaForm.cityTown}
                    onChange={(e) => setAreaForm((p) => ({ ...p, cityTown: e.target.value }))}
                    className="w-full mi-input"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Assigned Salesman</label>
                  <select
                    value={areaForm.assignedSalesmanId}
                    onChange={(e) => setAreaForm((p) => ({ ...p, assignedSalesmanId: e.target.value }))}
                    className="w-full mi-input"
                  >
                    <option value="">-- Unassigned --</option>
                    {salesmen.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Backup Salesman</label>
                  <select
                    value={areaForm.backupSalesmanId}
                    onChange={(e) => setAreaForm((p) => ({ ...p, backupSalesmanId: e.target.value }))}
                    className="w-full mi-input"
                  >
                    <option value="">-- None --</option>
                    {salesmen.filter((s) => s.id !== areaForm.assignedSalesmanId).map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Assigned Delivery Boy</label>
                  <select
                    value={areaForm.assignedDeliveryBoyId}
                    onChange={(e) => setAreaForm((p) => ({ ...p, assignedDeliveryBoyId: e.target.value }))}
                    className="w-full mi-input"
                  >
                    <option value="">-- Unassigned --</option>
                    {deliveryBoys.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Delivery Route Name</label>
                  <input
                    type="text"
                    value={areaForm.deliveryRouteName}
                    onChange={(e) => setAreaForm((p) => ({ ...p, deliveryRouteName: e.target.value }))}
                    placeholder="e.g. Sitapur Main Route"
                    className="w-full mi-input"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Description</label>
                <textarea
                  rows={2}
                  value={areaForm.description}
                  onChange={(e) => setAreaForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full mi-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAreaModalOpen(false)} className="mi-btn-outline px-4 py-2">Cancel</button>
                <button type="submit" className="mi-btn-primary px-4 py-2 inline-flex items-center gap-1.5">
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingArea ? 'Update Area' : 'Create Area'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BEAT MODAL */}
      {beatModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg mi-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#142B3B] text-white">
              <h3 className="font-bold text-sm">{editingBeat ? 'Edit Beat' : 'Create New Beat'}</h3>
              <button type="button" onClick={() => setBeatModalOpen(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveBeat} className="p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Beat Name *</label>
                  <input
                    type="text"
                    required
                    value={beatForm.name}
                    onChange={(e) => setBeatForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full mi-input"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Beat Code *</label>
                  <input
                    type="text"
                    required
                    value={beatForm.beatCode}
                    onChange={(e) => setBeatForm((p) => ({ ...p, beatCode: e.target.value }))}
                    className="w-full mi-input font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Parent Area *</label>
                  <select
                    required
                    value={beatForm.areaId}
                    onChange={(e) => setBeatForm((p) => ({ ...p, areaId: e.target.value }))}
                    className="w-full mi-input"
                  >
                    <option value="">-- Select Area --</option>
                    {areas.map((a) => (
                      <option key={a.id} value={a.id}>{a.areaName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Visit Day *</label>
                  <select
                    value={beatForm.dayOfWeek}
                    onChange={(e) => setBeatForm((p) => ({ ...p, dayOfWeek: e.target.value }))}
                    className="w-full mi-input"
                  >
                    {['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY', 'DAILY'].map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Visit Frequency</label>
                  <select
                    value={beatForm.visitFrequency}
                    onChange={(e) => setBeatForm((p) => ({ ...p, visitFrequency: e.target.value as any }))}
                    className="w-full mi-input"
                  >
                    <option value="WEEKLY">Weekly</option>
                    <option value="FORTNIGHTLY">Fortnightly</option>
                    <option value="DAILY">Daily</option>
                    <option value="CUSTOM">Custom Schedule</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Route Sequence</label>
                  <input
                    type="number"
                    min={1}
                    value={beatForm.routeSequence}
                    onChange={(e) => setBeatForm((p) => ({ ...p, routeSequence: Number(e.target.value || 1) }))}
                    className="w-full mi-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Assigned Salesman</label>
                  <select
                    value={beatForm.assignedSalesmanId}
                    onChange={(e) => setBeatForm((p) => ({ ...p, assignedSalesmanId: e.target.value }))}
                    className="w-full mi-input"
                  >
                    {salesmen.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Backup Salesman</label>
                  <select
                    value={beatForm.backupSalesmanId}
                    onChange={(e) => setBeatForm((p) => ({ ...p, backupSalesmanId: e.target.value }))}
                    className="w-full mi-input"
                  >
                    <option value="">-- None --</option>
                    {salesmen.filter((s) => s.id !== beatForm.assignedSalesmanId).map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Villages in Beat (comma separated)</label>
                <input
                  type="text"
                  value={beatForm.villagesStr}
                  onChange={(e) => setBeatForm((p) => ({ ...p, villagesStr: e.target.value }))}
                  placeholder="Sitapur, Ramnagar, Hardua"
                  className="w-full mi-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setBeatModalOpen(false)} className="mi-btn-outline px-4 py-2">Cancel</button>
                <button type="submit" className="mi-btn-primary px-4 py-2 inline-flex items-center gap-1.5">
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingBeat ? 'Update Beat' : 'Create Beat'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* VILLAGE MODAL */}
      {villageModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg mi-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#142B3B] text-white">
              <h3 className="font-bold text-sm">{editingVillage ? 'Edit Village' : 'Add New Village'}</h3>
              <button type="button" onClick={() => setVillageModalOpen(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveVillage} className="p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Village Name *</label>
                  <input
                    type="text"
                    required
                    value={villageForm.name}
                    onChange={(e) => setVillageForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full mi-input"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Village Code</label>
                  <input
                    type="text"
                    value={villageForm.villageCode}
                    onChange={(e) => setVillageForm((p) => ({ ...p, villageCode: e.target.value.toUpperCase() }))}
                    placeholder="VIL-001"
                    className="w-full mi-input font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">PIN Code (6 Digits)</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={villageForm.pincode}
                    onChange={(e) => setVillageForm((p) => ({ ...p, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
                    placeholder="261001"
                    className="w-full mi-input font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Parent Area *</label>
                  <select
                    required
                    value={villageForm.areaId}
                    onChange={(e) => {
                      const aid = e.target.value;
                      const firstBeat = beats.find((b) => b.areaId === aid);
                      setVillageForm((p) => ({
                        ...p,
                        areaId: aid,
                        beatId: firstBeat?.id || p.beatId,
                      }));
                    }}
                    className="w-full mi-input"
                  >
                    <option value="">-- Select Area --</option>
                    {areas.map((a) => (
                      <option key={a.id} value={a.id}>{a.areaName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Parent Beat *</label>
                  <select
                    required
                    value={villageForm.beatId}
                    onChange={(e) => setVillageForm((p) => ({ ...p, beatId: e.target.value }))}
                    className="w-full mi-input"
                  >
                    <option value="">-- Select Beat --</option>
                    {beats
                      .filter((b) => !villageForm.areaId || !b.areaId || b.areaId === villageForm.areaId)
                      .map((b) => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Visit Day</label>
                  <select
                    value={villageForm.visitDay}
                    onChange={(e) => setVillageForm((p) => ({ ...p, visitDay: e.target.value }))}
                    className="w-full mi-input"
                  >
                    {['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY', 'DAILY'].map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Frequency (Days)</label>
                  <input
                    type="number"
                    min={1}
                    value={villageForm.frequencyDays}
                    onChange={(e) => setVillageForm((p) => ({ ...p, frequencyDays: Number(e.target.value || 7) }))}
                    className="w-full mi-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Salesman</label>
                  <select
                    value={villageForm.assignedSalesmanId}
                    onChange={(e) => setVillageForm((p) => ({ ...p, assignedSalesmanId: e.target.value }))}
                    className="w-full mi-input"
                  >
                    <option value="">-- Select Salesman --</option>
                    {salesmen.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">District</label>
                  <input
                    type="text"
                    value={villageForm.district}
                    onChange={(e) => setVillageForm((p) => ({ ...p, district: e.target.value }))}
                    className="w-full mi-input"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tehsil</label>
                  <input
                    type="text"
                    value={villageForm.tehsil}
                    onChange={(e) => setVillageForm((p) => ({ ...p, tehsil: e.target.value }))}
                    className="w-full mi-input"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Remarks</label>
                <input
                  type="text"
                  value={villageForm.remarks}
                  onChange={(e) => setVillageForm((p) => ({ ...p, remarks: e.target.value }))}
                  placeholder="Optional route / landmark remarks..."
                  className="w-full mi-input"
                />
              </div>
              {editingVillage && (
                <div>
                  <label className="block font-semibold mb-1">Reason for Change (Audit History)</label>
                  <input
                    type="text"
                    value={villageForm.reason}
                    onChange={(e) => setVillageForm((p) => ({ ...p, reason: e.target.value }))}
                    placeholder="Reason for re-mapping or editing village..."
                    className="w-full mi-input"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setVillageModalOpen(false)} className="mi-btn-outline px-4 py-2">Cancel</button>
                <button type="submit" className="mi-btn-primary px-4 py-2 inline-flex items-center gap-1.5">
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingVillage ? 'Update Village' : 'Create Village'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <BulkImportModal
        isOpen={showBulkVillageModal}
        onClose={() => setShowBulkVillageModal(false)}
        entityType="VILLAGES"
        title="Bulk Village Master Import"
      />
    </div>
  );
};
