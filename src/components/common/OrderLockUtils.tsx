import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Edit3,
  History,
  Lock,
  Package,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { Order, OrderStage16, Product } from '../../types';
import { SafeImage } from './SafeImage';

export const isOrderPackedByPacker = (order: Order): boolean => {
  const isSelfPacked = order.workflowMode === 'DIRECT_SELF_PACKING' || Boolean(order.selfPackingById);
  if (isSelfPacked && !order.packerId) return false;
  return Boolean(
    order.packedAt ||
      order.packingCompletedAt ||
      order.status === 'PACKED' ||
      (order.packerId &&
        ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY', 'PARTIALLY_DELIVERED', 'DELIVERED'].includes(
          order.status
        ) &&
        !isSelfPacked)
  );
};

export const isOrderPackingInProgressByPacker = (order: Order): boolean => {
  return order.status === 'PACKING_IN_PROGRESS' && Boolean(order.packerId || order.packerName);
};

export const isOrderLockedForCreatorEdit = (order: Order): boolean => {
  if (order.unlockHistory && order.unlockHistory.length > 0 && !order.busyInvoiceNumber && !order.packedAt && !order.packingCompletedAt && order.status !== 'PACKING_IN_PROGRESS') {
    return false;
  }
  return Boolean(
    order.busyInvoiceNumber ||
      order.billingCompletedAt ||
      order.packingStartedAt ||
      order.packedAt ||
      order.packingCompletedAt ||
      [
        'PACKING_IN_PROGRESS',
        'PACKED',
        'BILLED_DISPATCHED',
        'DELIVERY_SCHEDULED',
        'OUT_FOR_DELIVERY',
        'PARTIALLY_DELIVERED',
        'DELIVERED',
        'FAILED_DELIVERY',
        'CANCELLED',
      ].includes(order.status)
  );
};

export const getOrderStage16Info = (order: Order): { stage: OrderStage16; label: string; colorClass: string } => {
  if (order.status === 'CANCELLED') {
    return { stage: 'CANCELLED', label: 'Cancelled', colorClass: 'text-rose-700 bg-rose-50 border-rose-200' };
  }
  if (order.status === 'FAILED_DELIVERY') {
    return { stage: 'FAILED_DELIVERY', label: 'Failed / Returned', colorClass: 'text-rose-700 bg-rose-50 border-rose-200' };
  }
  if (order.status === 'PARTIALLY_DELIVERED') {
    return { stage: 'PARTIALLY_DELIVERED', label: 'Partially Delivered', colorClass: 'text-amber-800 bg-amber-50 border-amber-200' };
  }
  if (order.status === 'DELIVERED') {
    return { stage: 'DELIVERED', label: 'Delivered', colorClass: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
  }
  if (order.status === 'OUT_FOR_DELIVERY') {
    return { stage: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', colorClass: 'text-sky-700 bg-sky-50 border-sky-200' };
  }
  if (order.status === 'DELIVERY_SCHEDULED' || (order.deliveryBoyId && order.busyInvoiceNumber)) {
    return { stage: 'ASSIGNED_FOR_DELIVERY', label: 'Delivery Assigned', colorClass: 'text-indigo-700 bg-indigo-50 border-indigo-200' };
  }
  if (order.busyInvoiceNumber && (order.packedAt || order.packingCompletedAt)) {
    return { stage: 'BILL_CREATED', label: 'Ready / Billed', colorClass: 'text-teal-700 bg-teal-50 border-teal-200' };
  }
  if (order.busyInvoiceNumber) {
    return { stage: 'BILL_CREATED', label: 'Invoice Created', colorClass: 'text-blue-700 bg-blue-50 border-blue-200' };
  }
  if (order.status === 'PACKING_CORRECTION_PENDING' || order.packingVerificationStatus === 'MISMATCH_FOUND') {
    return { stage: 'PACKING_MODIFICATION_PENDING', label: 'Packing Mismatch / Correction', colorClass: 'text-rose-700 bg-rose-50 border-rose-200' };
  }
  if (order.packingVerificationStatus === 'VERIFIED') {
    return { stage: 'READY_FOR_BILLING', label: 'Packing Verified', colorClass: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
  }
  if (order.status === 'PACKED' || order.packedAt || order.packingCompletedAt) {
    return { stage: 'PACKING_COMPLETED', label: 'Packing Completed', colorClass: 'text-emerald-700 bg-emerald-50 border-emerald-200' };
  }
  if (order.status === 'PACKING_IN_PROGRESS') {
    return { stage: 'PACKING_IN_PROGRESS', label: 'Packing Started', colorClass: 'text-purple-700 bg-purple-50 border-purple-200' };
  }
  if (order.packerId || order.status === 'PENDING_PACKING') {
    return { stage: 'PENDING_PACKING', label: 'Pending Packing', colorClass: 'text-indigo-700 bg-indigo-50 border-indigo-200' };
  }
  if (order.status === 'PENDING_BILLING') {
    return { stage: 'BILLER_REVIEW', label: 'Biller Review / Pending', colorClass: 'text-amber-700 bg-amber-50 border-amber-200' };
  }
  if (order.status === 'APPROVED') {
    return { stage: 'APPROVED', label: 'Approved', colorClass: 'text-blue-700 bg-blue-50 border-blue-200' };
  }
  return { stage: 'NEW_ORDER', label: 'Order Placed', colorClass: 'text-slate-700 bg-slate-100 border-slate-200' };
};

interface PackerStatusSummaryCardProps {
  order: Order;
  canVerify?: boolean;
  canReopen?: boolean;
  onVerify?: (status: 'VERIFIED' | 'MISMATCH_FOUND', remarks?: string) => Promise<void>;
  onReopen?: (reason: string) => Promise<void>;
}

export const PackerStatusSummaryCard: React.FC<PackerStatusSummaryCardProps> = ({
  order,
  canVerify = false,
  canReopen = false,
  onVerify,
  onReopen,
}) => {
  const [mismatchNote, setMismatchNote] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const [showReopenBox, setShowReopenBox] = useState(false);
  const [showMismatchBox, setShowMismatchBox] = useState(false);
  const [busy, setBusy] = useState(false);

  const packedByPacker = isOrderPackedByPacker(order);
  const inProgressByPacker = isOrderPackingInProgressByPacker(order);

  if (!packedByPacker && !inProgressByPacker) return null;

  return (
    <div
      className={`p-3.5 rounded-xl border text-xs space-y-2.5 ${
        packedByPacker
          ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
          : 'bg-purple-50/70 border-purple-200 text-purple-950'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold">
          {packedByPacker ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <Clock className="w-4 h-4 text-purple-600 shrink-0" />
          )}
          <span>
            {packedByPacker
              ? 'Packer Completed (Self-Packing बंद — पैकिंग पहले से पूर्ण)'
              : 'Packing In Progress (पैकर द्वारा कार्य चालू है)'}
          </span>
        </div>
        {order.packingVerificationStatus && (
          <span
            className={`px-2 py-0.5 rounded font-bold text-[10px] border ${
              order.packingVerificationStatus === 'VERIFIED'
                ? 'bg-emerald-100 border-emerald-300 text-emerald-900'
                : order.packingVerificationStatus === 'MISMATCH_FOUND'
                ? 'bg-rose-100 border-rose-300 text-rose-900'
                : 'bg-white border-slate-300 text-slate-700'
            }`}
          >
            Verify: {order.packingVerificationStatus}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] bg-white/80 p-2.5 rounded-lg border border-black/10">
        <div>
          <span className="text-slate-500 block">Packer Name / ID</span>
          <strong className="text-slate-900">
            {order.packerName || order.selfPackingByName || 'Warehouse Packer'}
          </strong>
          <div className="font-mono text-[10px] text-slate-600">{order.packerEmployeeId || order.packerId || 'PK-01'}</div>
        </div>
        <div>
          <span className="text-slate-500 block">Start / Complete Time</span>
          <div className="font-mono text-[10px] text-slate-800">
            Start: {order.packingStartedAt ? new Date(order.packingStartedAt).toLocaleString('en-IN') : '—'}
          </div>
          <div className="font-mono text-[10px] text-slate-800">
            Done: {(order.packingCompletedAt || order.packedAt) ? new Date(order.packingCompletedAt || order.packedAt || '').toLocaleString('en-IN') : 'In Progress'}
          </div>
        </div>
        <div>
          <span className="text-slate-500 block">Packages / Nags</span>
          <strong className="font-mono text-slate-900 tabular-nums">
            Total: {order.totalNagCount || order.packedBoxesCount || 0}
          </strong>
          <div className="font-mono text-[10px] text-slate-600 tabular-nums">
            C:{order.packedBoxesCount || 0} · Outer:{order.outerCartonCount || 0} · Katta:{order.packedKattaCount || 0} · Bag:{order.packedTheliCount || 0}
          </div>
        </div>
        <div>
          <span className="text-slate-500 block">Shortage / Remarks</span>
          <div className="text-slate-800 truncate">{order.packingNotes || order.packingMismatchNote || 'None'}</div>
          {order.packingVerifiedBy && (
            <div className="text-[10px] text-emerald-700 font-semibold">Verified by {order.packingVerifiedBy}</div>
          )}
        </div>
      </div>

      {order.selfPackingPhoto && (
        <div className="flex flex-wrap gap-2">
          <SafeImage
            src={order.selfPackingPhoto}
            alt="Packing Photo"
            fallbackText="Photo"
            className="w-12 h-12 rounded-lg object-cover border border-slate-300"
          />
        </div>
      )}

      {packedByPacker && (canVerify || canReopen) && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {canVerify && onVerify && order.packingVerificationStatus !== 'VERIFIED' && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await onVerify('VERIFIED');
                setBusy(false);
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verify Packing Details</span>
            </button>
          )}
          {canVerify && onVerify && (
            <button
              type="button"
              onClick={() => setShowMismatchBox(p => !p)}
              className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold border border-amber-300 cursor-pointer"
            >
              Report Mismatch
            </button>
          )}
          {canReopen && onReopen && (
            <button
              type="button"
              onClick={() => setShowReopenBox(p => !p)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reopen Packing</span>
            </button>
          )}
        </div>
      )}

      {showMismatchBox && onVerify && (
        <div className="flex gap-2 items-center pt-1">
          <input
            type="text"
            value={mismatchNote}
            onChange={e => setMismatchNote(e.target.value)}
            placeholder="Packing mismatch / shortage remark दर्ज करें..."
            className="flex-1 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-slate-900"
          />
          <button
            type="button"
            disabled={!mismatchNote.trim() || busy}
            onClick={async () => {
              setBusy(true);
              await onVerify('MISMATCH_FOUND', mismatchNote.trim());
              setBusy(false);
              setShowMismatchBox(false);
              setMismatchNote('');
            }}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold disabled:opacity-50 cursor-pointer"
          >
            Submit Mismatch
          </button>
        </div>
      )}

      {showReopenBox && onReopen && (
        <div className="flex gap-2 items-center pt-1">
          <input
            type="text"
            value={reopenReason}
            onChange={e => setReopenReason(e.target.value)}
            placeholder="Reopen reason (obligatory)..."
            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900"
          />
          <button
            type="button"
            disabled={!reopenReason.trim() || busy}
            onClick={async () => {
              setBusy(true);
              await onReopen(reopenReason.trim());
              setBusy(false);
              setShowReopenBox(false);
              setReopenReason('');
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold disabled:opacity-50 cursor-pointer"
          >
            Confirm Reopen
          </button>
        </div>
      )}
    </div>
  );
};

interface OrderEditBeforeLockModalProps {
  order: Order;
  products: Product[];
  onClose: () => void;
  onSaveEdit: (
    orderId: string,
    payload: { items: { productId: string; quantity: number }[]; deliveryNotes?: string; reason?: string }
  ) => Promise<{ success: boolean; error?: string }>;
  onOpenCorrectionRequest?: () => void;
}

export const OrderEditBeforeLockModal: React.FC<OrderEditBeforeLockModalProps> = ({
  order,
  products,
  onClose,
  onSaveEdit,
  onOpenCorrectionRequest,
}) => {
  const locked = isOrderLockedForCreatorEdit(order);
  const [items, setItems] = useState<{ productId: string; quantity: number }[]>(
    order.items.map(i => ({ productId: i.productId, quantity: i.quantity }))
  );
  const [notes, setNotes] = useState(order.deliveryNotes || '');
  const [reason, setReason] = useState('');
  const [addProdId, setAddProdId] = useState(products[0]?.id || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const stageInfo = getOrderStage16Info(order);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 overflow-hidden max-h-[90vh] overflow-y-auto text-xs">
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm flex items-center gap-2">
              {locked ? <Lock className="w-4 h-4 text-amber-400" /> : <Edit3 className="w-4 h-4 text-emerald-400" />}
              <span>
                {locked ? `Order Locked — ${order.orderNumber}` : `Edit Order Before Billing/Packing — ${order.orderNumber}`}
              </span>
            </h3>
            <p className="text-[11px] text-slate-300">
              {order.retailerName} · Stage: {stageInfo.label}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {locked ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 space-y-2">
              <div className="font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Order is locked because billing or packing has started.</span>
              </div>
              <p className="text-[11px]">
                यह ऑर्डर अब लॉक है क्योंकि इसकी पैकिंग या BUSY बिलिंग शुरू हो चुकी है। सीधे बदलाव संभव नहीं हैं — यदि आवश्यक हो तो Correction / Modification Request भेजें या Admin से Unlock करवाएं।
              </p>
              {onOpenCorrectionRequest && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCorrectionRequest();
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white font-bold cursor-pointer"
                >
                  Request Modification / Correction
                </button>
              )}
            </div>
          ) : (
            <form
              onSubmit={async e => {
                e.preventDefault();
                if (items.length === 0) {
                  setErr('कम से कम 1 उत्पाद आवश्यक है');
                  return;
                }
                setBusy(true);
                setErr(null);
                const res = await onSaveEdit(order.id, { items, deliveryNotes: notes, reason: reason.trim() || undefined });
                setBusy(false);
                if (!res.success) {
                  setErr(res.error || 'ऑर्डर अपडेट विफल रहा');
                  return;
                }
                onClose();
              }}
              className="space-y-3"
            >
              {err && <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-bold">{err}</div>}
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                {items.map((it, idx) => {
                  const prod = products.find(p => p.id === it.productId);
                  return (
                    <div key={it.productId} className="p-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-slate-900 truncate">{prod?.name || it.productId}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {prod?.company || ''} {prod?.unit ? `· 1 Ctn = ${prod.casePack} ${prod.unit}` : ''}
                        </div>
                      </div>
                      <input
                        type="number"
                        min={1}
                        value={it.quantity}
                        onChange={e => {
                          const qty = Math.max(1, Number(e.target.value) || 1);
                          setItems(prev => prev.map((x, i) => (i === idx ? { ...x, quantity: qty } : x)));
                        }}
                        className="w-20 px-2 py-1 rounded-lg border border-slate-300 font-mono font-bold text-center"
                      />
                      <button
                        type="button"
                        onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Remove Item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <select
                  value={addProdId}
                  onChange={e => setAddProdId(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300"
                >
                  {products
                    .filter(p => !items.some(i => i.productId === p.id))
                    .map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.unit})
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (!addProdId || items.some(i => i.productId === addProdId)) return;
                    setItems(prev => [...prev, { productId: addProdId, quantity: 1 }]);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-300 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Delivery Notes (optional)"
                  className="px-3 py-1.5 rounded-lg border border-slate-300"
                />
                <input
                  type="text"
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  placeholder="Edit Reason (for revision audit log)"
                  className="px-3 py-1.5 rounded-lg border border-slate-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Saving...' : 'Save Order Revision'}
                </button>
              </div>
            </form>
          )}

          {order.revisionHistory && order.revisionHistory.length > 0 && (
            <div className="pt-2 border-t border-slate-200 space-y-1.5">
              <div className="font-bold text-slate-700 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                <span>Revision History ({order.revisionHistory.length})</span>
              </div>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {order.revisionHistory.map(rev => (
                  <div key={rev.id} className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] flex justify-between gap-2">
                    <div>
                      <strong>{rev.actorName}</strong> ({rev.actorRole}) · Order Items Revised
                      {rev.reason && <span className="text-slate-600"> — {rev.reason}</span>}
                    </div>
                    <span className="font-mono text-slate-500">{new Date(rev.timestamp).toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {order.unlockHistory && order.unlockHistory.length > 0 && (
            <div className="pt-2 border-t border-slate-200 space-y-1">
              <div className="font-bold text-indigo-800 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" />
                <span>Admin Unlock Audit ({order.unlockHistory.length})</span>
              </div>
              {order.unlockHistory.map(u => (
                <div key={u.id} className="p-2 rounded-lg bg-indigo-50 border border-indigo-200 text-[11px]">
                  Unlocked by <strong>{u.unlockedByName}</strong> · Reason: {u.reason} · Invoice Impact: {u.invoiceImpactNote || '—'}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
