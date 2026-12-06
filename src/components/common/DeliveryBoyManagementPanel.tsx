import React, { useMemo, useState } from 'react';
import {
  Truck,
  UserPlus,
  Edit,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Package,
  MapPin,
  Save,
  X,
  ArrowUp,
  ArrowDown,
  History,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { User, isAdminRole } from '../../types';

export const DeliveryBoyManagementPanel: React.FC = () => {
  const {
    currentUser,
    users,
    areas,
    retailers,
    orders,
    deliveryAssignments,
    deliveryAssignmentHistory,
    createDeliveryBoy,
    updateDeliveryBoy,
    bulkAssignDeliveryOrders,
  } = useApp();

  const isAdmin = isAdminRole(currentUser.role);
  const canManageBoys =
    isAdmin || (currentUser.role === 'BILLER' && currentUser.billerPermissions?.assignDeliveryBoys === true);
  const canBulkAssign =
    isAdmin ||
    (currentUser.role === 'BILLER' &&
      (currentUser.billerPermissions?.deliveryAssignment === true ||
        currentUser.billerPermissions?.assignDeliveryBoys === true));

  const disabledReason =
    currentUser.billerPermissions?.disabledReasons?.assignDeliveryBoys ||
    currentUser.billerPermissions?.disabledReason ||
    'Admin has not enabled Delivery Boy & Route Management for your Biller account.';

  const deliveryBoys = useMemo(() => users.filter((u) => u.role === 'DELIVERY_BOY'), [users]);
  const [readyFilterMode, setReadyFilterMode] = useState<'UNASSIGNED' | 'ALL'>('ALL');
  const [historySearch, setHistorySearch] = useState('');

  const readyOrders = useMemo(
    () =>
      orders.filter((o) => {
        const isBilled = Boolean(o.busyInvoiceNumber);
        const isPacked = Boolean(o.packedAt || o.packingCompletedAt || ['PACKED', 'BILLED_DISPATCHED', 'DELIVERY_SCHEDULED'].includes(o.status));
        const notFinished = !['DELIVERED', 'CANCELLED'].includes(o.status) && !o.deliveryOnHold;
        if (!isBilled || !isPacked || !notFinished) return false;
        if (readyFilterMode === 'UNASSIGNED') return !o.deliveryBoyId;
        return true;
      }),
    [orders, readyFilterMode]
  );

  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBoy, setEditingBoy] = useState<User | null>(null);
  const [form, setForm] = useState({
    name: '',
    phone: '',
    username: '',
    password: '',
    email: '',
    assignedVehicle: '',
    assignedRoute: '',
    assignedDeliveryAreaIds: [] as string[],
    status: 'ACTIVE' as 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE',
  });

  // Bulk Assign State
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [bulkBoyId, setBulkBoyId] = useState<string>(() => deliveryBoys[0]?.id || '');
  const [bulkDate, setBulkDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [bulkPriority, setBulkPriority] = useState<'URGENT' | 'NORMAL' | 'SCHEDULED'>('NORMAL');
  const [bulkInstruction, setBulkInstruction] = useState<
    'COLLECT_FULL' | 'COLLECT_PARTIAL' | 'NO_COLLECTION_CREDIT' | 'COLLECT_AS_PER_INSTRUCTION'
  >('COLLECT_FULL');
  const [bulkNote, setBulkNote] = useState('');
  const [assigning, setAssigning] = useState(false);

  const notify = (text: string, type: 'ok' | 'err' = 'ok') => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 5000);
  };

  const openAdd = () => {
    setEditingBoy(null);
    setForm({
      name: '',
      phone: '',
      username: '',
      password: 'del123',
      email: '',
      assignedVehicle: '',
      assignedRoute: '',
      assignedDeliveryAreaIds: [],
      status: 'ACTIVE',
    });
    setModalOpen(true);
  };

  const openEdit = (boy: User) => {
    setEditingBoy(boy);
    setForm({
      name: boy.name,
      phone: boy.phone,
      username: boy.username || '',
      password: '',
      email: boy.email || '',
      assignedVehicle: boy.assignedVehicle || '',
      assignedRoute: boy.assignedRoute || '',
      assignedDeliveryAreaIds: boy.assignedDeliveryAreaIds || [],
      status: boy.status,
    });
    setModalOpen(true);
  };

  const handleSaveBoy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageBoys) return notify(disabledReason, 'err');
    if (editingBoy) {
      const res = await updateDeliveryBoy(editingBoy.id, {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || undefined,
        assignedVehicle: form.assignedVehicle.trim() || undefined,
        assignedRoute: form.assignedRoute.trim() || undefined,
        assignedDeliveryAreaIds: form.assignedDeliveryAreaIds,
        status: form.status,
        password: form.password.trim() || undefined,
      });
      if (!res.success) return notify(res.error || 'Update failed', 'err');
      notify(`Delivery Boy "${form.name}" updated.`);
    } else {
      const res = await createDeliveryBoy({
        name: form.name.trim(),
        phone: form.phone.trim(),
        username: form.username.trim() || form.phone.trim(),
        password: form.password.trim() || 'del123',
        email: form.email.trim() || undefined,
        assignedVehicle: form.assignedVehicle.trim() || undefined,
        assignedRoute: form.assignedRoute.trim() || undefined,
        assignedDeliveryAreaIds: form.assignedDeliveryAreaIds,
      });
      if (!res.success) return notify(res.error || 'Creation failed', 'err');
      notify(`Delivery Boy "${form.name}" created.`);
    }
    setModalOpen(false);
  };

  const moveSelectedOrder = (orderId: string, dir: -1 | 1) => {
    setSelectedOrderIds((prev) => {
      const idx = prev.indexOf(orderId);
      const swap = idx + dir;
      if (idx < 0 || swap < 0 || swap >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[swap]] = [copy[swap], copy[idx]];
      return copy;
    });
  };

  const handleBulkAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canBulkAssign) return notify(disabledReason, 'err');
    if (selectedOrderIds.length === 0 || !bulkBoyId) {
      return notify('कम से कम 1 Order और Delivery Boy चुनें।', 'err');
    }
    setAssigning(true);
    const hasAlreadyAssigned = selectedOrderIds.some((id) => Boolean(orders.find((o) => o.id === id)?.deliveryBoyId));
    const res = await bulkAssignDeliveryOrders({
      orderIds: selectedOrderIds,
      deliveryBoyId: bulkBoyId,
      expectedDeliveryDate: bulkDate,
      priority: bulkPriority,
      collectionInstruction: bulkInstruction,
      collectionInstructionNote: bulkNote.trim() || undefined,
      allowReassign: hasAlreadyAssigned,
      reason: bulkNote.trim() || `Bulk route sequence assignment (${selectedOrderIds.length} stops)`,
    });
    setAssigning(false);
    if (!res.success) return notify(res.error || 'Bulk assignment failed', 'err');
    setSelectedOrderIds([]);
    setBulkNote('');
    notify(`${selectedOrderIds.length} orders assigned to Delivery Boy in route order!`);
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Delivery Boys List */}
      <div className="mi-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--erp-border)] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#142B3B] dark:text-white flex items-center gap-2">
              <Truck className="w-5 h-5 text-[#13A89E]" />
              <span>Delivery Boys &amp; Route Assignment (डिलीवरी बॉय व रूट प्रबंधन)</span>
            </h2>
            <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
              नया Delivery Boy जोड़ें, क्षेत्र/रूट आवंटित करें और Packed + Billed ऑर्डर्स बल्क में सौंपें।
            </p>
          </div>
          {canManageBoys ? (
            <button type="button" onClick={openAdd} className="mi-btn-primary px-4 py-2 inline-flex items-center gap-1.5">
              <UserPlus className="w-4 h-4" />
              <span>+ Add Delivery Boy</span>
            </button>
          ) : (
            <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>View Only</span>
            </span>
          )}
        </div>

        {banner && (
          <div
            className={`p-3 rounded-xl border font-semibold flex items-center gap-2 ${
              banner.type === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {banner.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{banner.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {deliveryBoys.map((boy) => {
            const boyOrders = orders.filter((o) => o.deliveryBoyId === boy.id);
            const activeCount = boyOrders.filter((o) =>
              ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status)
            ).length;
            const deliveredCount = boyOrders.filter((o) => o.status === 'DELIVERED').length;
            const assignedAreas = areas.filter(
              (a) => a.assignedDeliveryBoyId === boy.id || boy.assignedDeliveryAreaIds?.includes(a.id)
            );
            return (
              <div key={boy.id} className="mi-card p-4 space-y-2.5 bg-[var(--erp-surface-2)]/40">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-[#142B3B] dark:text-white">{boy.name}</div>
                    <span className="font-mono text-[10px] text-[var(--erp-muted)]">
                      {boy.employeeId || boy.id} · {boy.phone}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      boy.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {boy.status}
                  </span>
                </div>

                <div className="text-[11px] space-y-1">
                  <p>Route: <strong>{boy.assignedRoute || 'Default Route'}</strong></p>
                  <p>Vehicle: <strong>{boy.assignedVehicle || 'N/A'}</strong></p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {assignedAreas.map((ar) => (
                      <span key={ar.id} className="px-2 py-0.5 rounded bg-white border border-[var(--erp-border)] text-[10px] inline-flex items-center gap-1">
                        <MapPin className="w-2.5 h-2.5 text-[#13A89E]" />
                        {ar.areaName}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-center bg-white dark:bg-[#142B3B] rounded-xl p-2 border border-[var(--erp-border)] tabular-nums">
                  <div>
                    <span className="block text-[10px] text-[var(--erp-muted)]">Pending</span>
                    <strong className="text-sm text-amber-600">{activeCount}</strong>
                  </div>
                  <div>
                    <span className="block text-[10px] text-[var(--erp-muted)]">Delivered</span>
                    <strong className="text-sm text-emerald-600">{deliveredCount}</strong>
                  </div>
                </div>

                {canManageBoys && (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openEdit(boy)}
                      className="flex-1 mi-btn-outline py-1.5 inline-flex items-center justify-center gap-1"
                    >
                      <Edit className="w-3 h-3" />
                      <span>Edit / Route</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await updateDeliveryBoy(boy.id, {
                          status: boy.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
                        });
                        if (!res.success) notify(res.error || 'Failed', 'err');
                        else notify(`${boy.name} ${boy.status === 'ACTIVE' ? 'deactivated' : 'activated'}.`);
                      }}
                      className="mi-btn-secondary px-3 py-1.5"
                    >
                      {boy.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bulk Assign Ready Billed+Packed Orders */}
      <div className="mi-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-sm text-[#142B3B] dark:text-white flex items-center gap-2">
            <Package className="w-4 h-4 text-[#13A89E]" />
            <span>READY FOR DELIVERY — Bulk Route Assignment ({readyOrders.length} Ready Orders)</span>
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setReadyFilterMode('UNASSIGNED')}
              className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                readyFilterMode === 'UNASSIGNED' ? 'bg-[#142B3B] text-white' : 'bg-[var(--erp-surface-2)]'
              }`}
            >
              Unassigned Only
            </button>
            <button
              type="button"
              onClick={() => setReadyFilterMode('ALL')}
              className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                readyFilterMode === 'ALL' ? 'bg-[#142B3B] text-white' : 'bg-[var(--erp-surface-2)]'
              }`}
            >
              All Ready / Reassign
            </button>
          </div>
        </div>
        <form onSubmit={(e) => void handleBulkAssign(e)} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block font-semibold mb-1">Delivery Boy *</label>
            <select
              value={bulkBoyId}
              onChange={(e) => setBulkBoyId(e.target.value)}
              disabled={!canBulkAssign}
              className="w-full mi-input"
            >
              {deliveryBoys.filter((d) => d.status === 'ACTIVE').map((d) => (
                <option key={d.id} value={d.id}>{d.name} ({d.assignedRoute || d.phone})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Delivery Date</label>
            <input
              type="date"
              value={bulkDate}
              onChange={(e) => setBulkDate(e.target.value)}
              disabled={!canBulkAssign}
              className="w-full mi-input font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Priority</label>
            <select
              value={bulkPriority}
              onChange={(e) => setBulkPriority(e.target.value as 'URGENT' | 'NORMAL' | 'SCHEDULED')}
              disabled={!canBulkAssign}
              className="w-full mi-input"
            >
              <option value="NORMAL">Normal</option>
              <option value="URGENT">Urgent</option>
              <option value="SCHEDULED">Scheduled</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Payment Instruction</label>
            <select
              value={bulkInstruction}
              onChange={(e) => setBulkInstruction(e.target.value as 'COLLECT_FULL' | 'COLLECT_PARTIAL' | 'NO_COLLECTION_CREDIT' | 'COLLECT_AS_PER_INSTRUCTION')}
              disabled={!canBulkAssign}
              className="w-full mi-input"
            >
              <option value="COLLECT_FULL">Collect Full Cash / UPI</option>
              <option value="COLLECT_PARTIAL">Partial Payment Allowed</option>
              <option value="NO_COLLECTION_CREDIT">Credit Approved / No Cash Collection</option>
              <option value="COLLECT_AS_PER_INSTRUCTION">Collect As Per Instruction</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={!canBulkAssign || assigning || selectedOrderIds.length === 0}
              className="w-full mi-btn-primary py-2"
            >
              {assigning ? 'Assigning...' : `Assign Selected (${selectedOrderIds.length})`}
            </button>
          </div>
        </form>

        {/* Route Sequence Preview Strip */}
        {selectedOrderIds.length > 0 && (
          <div className="p-3 rounded-xl bg-[#142B3B] text-white space-y-2">
            <div className="text-[11px] font-bold text-[#E5B86B]">
              Selected Route Sequence ({selectedOrderIds.length} Stops — use ↑↓ to reorder):
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedOrderIds.map((oid, idx) => {
                const ord = orders.find((x) => x.id === oid);
                if (!ord) return null;
                return (
                  <div key={oid} className="px-2.5 py-1 rounded-lg bg-white/10 inline-flex items-center gap-1.5 text-[11px]">
                    <span className="font-mono font-bold text-[#E5B86B]">#{idx + 1}</span>
                    <span>{ord.retailerName} ({ord.village})</span>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSelectedOrder(oid, -1)}
                      className="p-0.5 hover:bg-white/20 rounded disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === selectedOrderIds.length - 1}
                      onClick={() => moveSelectedOrder(oid, 1)}
                      className="p-0.5 hover:bg-white/20 rounded disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="erp-table-wrap">
          <table className="w-full mi-table">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    checked={readyOrders.length > 0 && selectedOrderIds.length === readyOrders.length}
                    onChange={(e) => setSelectedOrderIds(e.target.checked ? readyOrders.map((o) => o.id) : [])}
                  />
                </th>
                <th>Seq / Order #</th>
                <th>BUSY Inv &amp; Date</th>
                <th>Shopkeeper, Village &amp; PIN</th>
                <th>Full Address</th>
                <th>Packing Status</th>
                <th>Current Boy &amp; Status</th>
              </tr>
            </thead>
            <tbody>
              {readyOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-[var(--erp-muted)] py-4">
                    All billed &amp; packed orders ready for delivery have been processed.
                  </td>
                </tr>
              ) : (
                readyOrders.map((o) => {
                  const shop = retailers.find((r) => r.id === o.retailerId);
                  const seqIdx = selectedOrderIds.indexOf(o.id);
                  return (
                    <tr key={o.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={seqIdx >= 0}
                          onChange={() =>
                            setSelectedOrderIds((p) => (p.includes(o.id) ? p.filter((x) => x !== o.id) : [...p, o.id]))
                          }
                        />
                      </td>
                      <td className="font-mono font-bold">
                        {seqIdx >= 0 && (
                          <span className="mr-1 px-1.5 py-0.5 rounded bg-[#142B3B] text-[#E5B86B] text-[10px]">
                            #{seqIdx + 1}
                          </span>
                        )}
                        {o.orderNumber}
                      </td>
                      <td className="font-mono">
                        <div className="font-bold">{o.busyInvoiceNumber || '-'}</div>
                        <span className="text-[10px] text-[var(--erp-muted)]">{o.busyInvoiceDate || o.createdAt.slice(0, 10)}</span>
                      </td>
                      <td>
                        <div className="font-semibold">{o.retailerName}</div>
                        <span className="text-[10px] text-[var(--erp-muted)]">
                          {o.village} {shop?.pincode ? `· PIN ${shop.pincode}` : ''}
                        </span>
                      </td>
                      <td className="text-[11px] max-w-[200px]">{shop?.address || '-'}</td>
                      <td>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          {o.packingVerificationStatus || (o.packedAt ? 'PACKED' : o.status)}
                        </span>
                      </td>
                      <td>
                        <div>{o.deliveryBoyName || <span className="text-amber-700 font-semibold">Unassigned</span>}</div>
                        <span className="text-[10px] text-[var(--erp-muted)]">{o.status}</span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Immutable Delivery & Assignment History */}
      <div className="mi-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-sm text-[#142B3B] dark:text-white flex items-center gap-2">
            <History className="w-4 h-4 text-[#13A89E]" />
            <span>Delivery &amp; Assignment History ({deliveryAssignmentHistory.length + deliveryAssignments.length})</span>
          </h3>
          <input
            type="text"
            value={historySearch}
            onChange={(e) => setHistorySearch(e.target.value)}
            placeholder="Order #, Delivery Boy या Reason से खोजें..."
            className="mi-input w-64"
          />
        </div>
        <div className="erp-table-wrap max-h-72 overflow-y-auto">
          <table className="w-full mi-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Order #</th>
                <th>Action</th>
                <th>Previous → New Boy</th>
                <th>Assigned / Modified By</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {deliveryAssignmentHistory
                .filter((h) => {
                  const q = historySearch.trim().toLowerCase();
                  if (!q) return true;
                  return `${h.orderNumber} ${h.newDeliveryBoyName || ''} ${h.previousDeliveryBoyName || ''} ${h.actorName} ${h.reason}`.toLowerCase().includes(q);
                })
                .slice(0, 60)
                .map((h) => (
                  <tr key={h.id}>
                    <td className="font-mono text-[10px]">{new Date(h.timestamp).toLocaleString('en-IN')}</td>
                    <td className="font-mono font-bold">{h.orderNumber}</td>
                    <td>
                      <span className="px-2 py-0.5 rounded bg-[#142B3B] text-[#E5B86B] font-mono text-[10px] font-bold">
                        {h.action}
                      </span>
                    </td>
                    <td>
                      {h.previousDeliveryBoyName ? `${h.previousDeliveryBoyName} → ` : ''}
                      <strong>{h.newDeliveryBoyName || '-'}</strong>
                    </td>
                    <td>{h.actorName} ({h.actorRole})</td>
                    <td>{h.reason}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Delivery Boy Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg mi-card overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#142B3B] text-white">
              <h3 className="font-bold text-sm">{editingBoy ? 'Edit Delivery Boy & Route' : 'Create New Delivery Boy'}</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveBoy(e)} className="p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full mi-input"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Mobile Number *</label>
                  <input
                    type="text"
                    required
                    value={form.phone}
                    onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full mi-input"
                  />
                </div>
                {!editingBoy && (
                  <div>
                    <label className="block font-semibold mb-1">Login Username *</label>
                    <input
                      type="text"
                      required
                      value={form.username}
                      onChange={(e) => setForm((p) => ({ ...p, username: e.target.value }))}
                      placeholder="e.g. raju.delivery"
                      className="w-full mi-input"
                    />
                  </div>
                )}
                <div>
                  <label className="block font-semibold mb-1">{editingBoy ? 'Reset Password (optional)' : 'Password *'}</label>
                  <input
                    type="password"
                    required={!editingBoy}
                    value={form.password}
                    onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                    className="w-full mi-input"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Route Name</label>
                  <input
                    type="text"
                    value={form.assignedRoute}
                    onChange={(e) => setForm((p) => ({ ...p, assignedRoute: e.target.value }))}
                    placeholder="Sitapur Main Route"
                    className="w-full mi-input"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Vehicle Number</label>
                  <input
                    type="text"
                    value={form.assignedVehicle}
                    onChange={(e) => setForm((p) => ({ ...p, assignedVehicle: e.target.value }))}
                    placeholder="UP-34-T-8821"
                    className="w-full mi-input"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Assigned Areas</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {areas.map((a) => (
                    <label key={a.id} className="flex items-center gap-2 p-2 rounded-lg border border-[var(--erp-border)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.assignedDeliveryAreaIds.includes(a.id)}
                        onChange={() =>
                          setForm((p) => ({
                            ...p,
                            assignedDeliveryAreaIds: p.assignedDeliveryAreaIds.includes(a.id)
                              ? p.assignedDeliveryAreaIds.filter((x) => x !== a.id)
                              : [...p.assignedDeliveryAreaIds, a.id],
                          }))
                        }
                        className="accent-[#13A89E]"
                      />
                      <span>{a.areaName}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="mi-btn-outline px-4 py-2">Cancel</button>
                <button type="submit" className="mi-btn-primary px-4 py-2 inline-flex items-center gap-1.5">
                  <Save className="w-3.5 h-3.5" />
                  <span>{editingBoy ? 'Save Changes' : 'Create Delivery Boy'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
