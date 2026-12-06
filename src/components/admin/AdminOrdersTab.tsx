import React, { useMemo, useState } from 'react';
import {
  ShoppingBag,
  Briefcase,
  Store,
  Eye,
  Trash2,
  Search,
  CheckCircle2,
  AlertTriangle,
  Edit,
  Plus,
  X,
  PhoneCall,
  Lock,
  Unlock,
  ShieldCheck,
  History,
  Camera,
  FileDown,
  MessageSquare,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Order, OrderStatus } from '../../types';
import { DeliveryProofViewerModal } from '../common/DeliveryProofViewerModal';
import { PhotoOrderViewerModal } from '../common/PhotoOrderViewerModal';
import { getOrderStage16Info, isOrderLockedForCreatorEdit } from '../common/OrderLockUtils';
import { DeliveryDiscrepancySection } from '../biller/DeliveryDiscrepancySection';

interface AdminOrdersTabProps {
  onViewOrderInvoice: (order: Order) => void;
  initialSourceFilter?: 'ALL' | 'SALESMAN' | 'RETAILER' | 'PHONE_ADMIN' | 'PHOTO';
  initialStatusFilter?: string;
}

export const AdminOrdersTab: React.FC<AdminOrdersTabProps> = ({
  onViewOrderInvoice,
  initialSourceFilter = 'ALL',
  initialStatusFilter = 'ALL',
}) => {
  const {
    currentUser,
    orders,
    retailers,
    products,
    users,
    createOrder,
    updateOrderStatus,
    deleteOrder,
    adminEditOrderFull,
    adminUnlockOrder,
    approveOrder,
    assignPacker,
    setOrderPackingPriority,
    changeOrderPackingPriority,
    resolvePackingClarification,
    openOrderDiscussion,
  } = useApp();
  const [clarResolveNote, setClarResolveNote] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'SALESMAN' | 'RETAILER' | 'PHONE_ADMIN' | 'PHOTO'>(initialSourceFilter);
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [deleteTargetOrder, setDeleteTargetOrder] = useState<Order | null>(null);
  const [proofTargetOrder, setProofTargetOrder] = useState<Order | null>(null);
  const [photoViewerOrder, setPhotoViewerOrder] = useState<Order | null>(null);
  const [unlockTargetOrder, setUnlockTargetOrder] = useState<Order | null>(null);
  const [unlockReason, setUnlockReason] = useState('');
  const [unlockInvoiceImpact, setUnlockInvoiceImpact] = useState('NONE_PRE_BILL');
  const [unlockBusy, setUnlockBusy] = useState(false);

  // Full Pre-Invoice Editor Modal (operational quantities & assignments only — zero prices)
  const [editTargetOrder, setEditTargetOrder] = useState<Order | null>(null);
  const [editItems, setEditItems] = useState<
    { productId: string; productName: string; quantity: number }[]
  >([]);
  const [editForm, setEditForm] = useState({
    packingPriority: 'NORMAL' as NonNullable<Order['packingPriority']>,
    expectedDeliveryDate: '',
    deliveryNotes: '',
    packerId: '',
    billerId: '',
    deliveryBoyId: '',
    status: 'PENDING_PACKING' as OrderStatus,
    reason: '',
  });
  const [addItemProductId, setAddItemProductId] = useState(products[0]?.id || '');

  // Create Admin / Phone Order Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createOrderForm, setCreateOrderForm] = useState({
    retailerId: retailers[0]?.id || '',
    placedByRole: 'ADMIN' as 'ADMIN' | 'BILLER' | 'SALESMAN',
    isEmergency: false,
    deliveryNotes: '',
    items: [] as { productId: string; quantity: number }[],
  });
  const [newOrderProductId, setNewOrderProductId] = useState(products[0]?.id || '');
  const [newOrderQty, setNewOrderQty] = useState(1);

  const notify = (msg: string) => {
    setErrorMsg(null);
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const isRetailerSelfOrder = (order: Order): boolean => {
    return (
      order.placedByRole === 'RETAILER' ||
      order.salesmanId === 'u-retailer' ||
      Boolean(order.salesmanName && order.salesmanName.includes('दुकानदार'))
    );
  };

  const isPhoneOrAdminOrder = (order: Order): boolean => {
    return order.placedByRole === 'ADMIN' || order.placedByRole === 'BILLER';
  };

  const isPhotoOrder = (order: Order): boolean =>
    order.orderMode === 'PHOTO' || Boolean(order.photoPages && order.photoPages.length > 0);

  const isOrderItemEditLocked = (order: Order): boolean => {
    return Boolean(
      order.busyInvoiceNumber ||
        order.status === 'OUT_FOR_DELIVERY' ||
        order.status === 'DELIVERED' ||
        order.status === 'CANCELLED'
    );
  };

  const handleOpenEdit = (o: Order) => {
    setErrorMsg(null);
    setEditTargetOrder(o);
    setEditItems(
      o.items.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
      }))
    );
    setEditForm({
      packingPriority: o.packingPriority || (o.isEmergency ? 'URGENT' : 'NORMAL'),
      expectedDeliveryDate: o.expectedDeliveryDate || '',
      deliveryNotes: o.deliveryNotes || '',
      packerId: o.packerId || o.assignedPackerId || '',
      billerId: o.billerId || '',
      deliveryBoyId: o.deliveryBoyId || '',
      status: o.status,
      reason: '',
    });
  };

  const handleSaveFullEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTargetOrder) return;
    if (!editForm.reason.trim()) {
      setErrorMsg('ऑर्डर संशोधन का कारण (Reason) लिखना अनिवार्य है।');
      return;
    }

    const locked = isOrderItemEditLocked(editTargetOrder);
    const isPhoto = isPhotoOrder(editTargetOrder);
    const res = await adminEditOrderFull(editTargetOrder.id, {
      ...(locked || isPhoto
        ? {}
        : {
            items: editItems.map((i) => ({
              productId: i.productId,
              quantity: Math.max(1, Number(i.quantity) || 1),
              rate: 0,
            })),
          }),
      packingPriority: editForm.packingPriority,
      expectedDeliveryDate: editForm.expectedDeliveryDate || undefined,
      deliveryNotes: editForm.deliveryNotes || undefined,
      packerId: editForm.packerId || undefined,
      billerId: editForm.billerId || undefined,
      deliveryBoyId: editForm.deliveryBoyId || undefined,
      reason: editForm.reason.trim(),
    });
    if (!res.success) {
      setErrorMsg(res.error || 'Failed to update order');
      return;
    }
    if (editForm.packerId && editForm.packerId !== (editTargetOrder.packerId || editTargetOrder.assignedPackerId)) {
      await assignPacker(editTargetOrder.id, editForm.packerId, editForm.reason.trim());
    }
    if (editForm.status !== editTargetOrder.status) {
      await updateOrderStatus(editTargetOrder.id, editForm.status);
    }
    setEditTargetOrder(null);
    notify(`ऑर्डर ${editTargetOrder.orderNumber} सफलतापूर्वक संशोधित किया गया।`);
  };

  const handleAddItemToEdit = () => {
    const prod = products.find((p) => p.id === addItemProductId);
    if (!prod) return;
    if (editItems.some((i) => i.productId === prod.id)) return;
    setEditItems((prev) => [
      ...prev,
      {
        productId: prod.id,
        productName: prod.name,
        quantity: 1,
      },
    ]);
  };

  const handleAddLineToCreateOrder = () => {
    const prod = products.find((p) => p.id === newOrderProductId);
    if (!prod || newOrderQty <= 0) return;
    setCreateOrderForm((f) => {
      const existing = f.items.find((i) => i.productId === prod.id);
      if (existing) {
        return {
          ...f,
          items: f.items.map((i) =>
            i.productId === prod.id ? { ...i, quantity: i.quantity + newOrderQty } : i
          ),
        };
      }
      return {
        ...f,
        items: [
          ...f.items,
          { productId: prod.id, quantity: newOrderQty },
        ],
      };
    });
  };

  const handleCreateOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const shop = retailers.find((r) => r.id === createOrderForm.retailerId);
    if (!shop || createOrderForm.items.length === 0) {
      setErrorMsg('दुकानदार और कम से कम 1 उत्पाद चुनें।');
      return;
    }
    const items = createOrderForm.items.map((i) => {
      const prod = products.find((p) => p.id === i.productId);
      const qty = Math.max(1, i.quantity);
      return {
        productId: i.productId,
        productName: prod?.name || 'Item',
        company: prod?.company,
        unit: prod?.unit || 'Case',
        casePack: prod?.casePack || 1,
        cartons: qty,
        quantity: qty,
        rate: 0,
        total: 0,
      };
    });
    const created = await createOrder({
      retailerId: shop.id,
      retailerName: shop.shopName,
      retailerPhone: shop.phone,
      village: shop.village,
      beatId: shop.beatId || '',
      salesmanId: currentUser.id,
      salesmanName: `${currentUser.name} (${createOrderForm.placedByRole})`,
      placedByRole: createOrderForm.placedByRole,
      orderMode: 'MANUAL',
      items,
      subtotal: 0,
      schemeDiscount: 0,
      taxAmount: 0,
      totalAmount: 0,
      isEmergency: createOrderForm.isEmergency,
      deliveryNotes: createOrderForm.deliveryNotes || undefined,
    });
    if (!created) {
      setErrorMsg('ऑर्डर बनाने में समस्या आई (कृपया दुकानदार की होल्ड स्थिति/क्रेडिट जांचें)।');
      return;
    }
    setShowCreateModal(false);
    setCreateOrderForm((f) => ({ ...f, items: [], deliveryNotes: '' }));
    notify(`नया फोन/एडमिन ऑर्डर ${created.orderNumber} बन गया।`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetOrder) return;
    await deleteOrder(deleteTargetOrder.id);
    setDeleteTargetOrder(null);
    notify('ऑर्डर हटाया गया।');
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const isSelf = isRetailerSelfOrder(order);
      const isAdminPhone = isPhoneOrAdminOrder(order);
      const isPhoto = isPhotoOrder(order);
      if (sourceFilter === 'SALESMAN' && (isSelf || isAdminPhone)) return false;
      if (sourceFilter === 'RETAILER' && !isSelf) return false;
      if (sourceFilter === 'PHONE_ADMIN' && !isAdminPhone) return false;
      if (sourceFilter === 'PHOTO' && !isPhoto) return false;

      if (statusFilter === 'ON_HOLD') {
        if (order.packingPriority !== 'HOLD') return false;
      } else if (statusFilter !== 'ALL' && order.status !== statusFilter) {
        return false;
      }

      const q = searchQuery.toLowerCase();
      if (!q) return true;
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.retailerName.toLowerCase().includes(q) ||
        (order.salesmanName && order.salesmanName.toLowerCase().includes(q)) ||
        (order.busyInvoiceNumber && order.busyInvoiceNumber.toLowerCase().includes(q)) ||
        order.village.toLowerCase().includes(q)
      );
    });
  }, [orders, sourceFilter, statusFilter, searchQuery]);

  const salesmanOrdersCount = orders.filter((o) => !isRetailerSelfOrder(o) && !isPhoneOrAdminOrder(o)).length;
  const retailerOrdersCount = orders.filter((o) => isRetailerSelfOrder(o)).length;
  const phoneAdminCount = orders.filter((o) => isPhoneOrAdminOrder(o)).length;
  const photoOrdersCount = orders.filter((o) => isPhotoOrder(o)).length;

  const packers = users.filter((u) => u.role === 'PACKER');
  const billers = users.filter((u) => u.role === 'BILLER');
  const deliveryStaff = users.filter((u) => u.role === 'DELIVERY_BOY');

  const getPackQtySummary = (o: Order) => {
    if (isPhotoOrder(o)) {
      return `${o.photoPages?.length || 1} Handwritten Page(s)`;
    }
    const qty = o.items.reduce((s, it) => s + (it.packedQuantity ?? it.quantity), 0);
    return `${o.items.length} SKU · ${qty} Units`;
  };

  return (
    <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-4 sm:p-5 shadow-xs space-y-4">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--erp-border)] pb-4">
        <div>
          <h3 className="font-bold text-[var(--erp-text)] text-base flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[var(--erp-primary)]" />
            <span>ऑर्डर मास्टर, फोटो ऑर्डर, पैकर असाइनमेंट व BUSY रेफरेंस</span>
          </h3>
          <p className="text-xs text-[var(--erp-muted)]">
            हैंडरिटन फोटो ऑर्डर्स (No AI OCR), पैकर असाइनमेंट व BUSY 21 इनवॉइस रेफरेंस (सभी दरें/GST केवल BUSY में)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setShowCreateModal(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-[var(--erp-primary)] text-white font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> नया फोन / एडमिन ऑर्डर
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 rounded-lg px-4 py-2 text-xs font-semibold">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 rounded-lg px-4 py-2 text-xs font-semibold flex justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="underline cursor-pointer">बंद</button>
        </div>
      )}

      {/* Operational Pipeline Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-[11px]">
        {[
          { label: '1-3. New / Review', count: orders.filter(o => ['PENDING_APPROVAL', 'APPROVED'].includes(o.status)).length, tone: 'bg-slate-50 border-slate-200 text-slate-800' },
          { label: '4-5. Packing Queue', count: orders.filter(o => o.status === 'PENDING_PACKING' || o.status === 'PACKING_IN_PROGRESS').length, tone: 'bg-purple-50 border-purple-200 text-purple-800' },
          { label: '6-7. Packed / Verified', count: orders.filter(o => o.status === 'PACKED' || o.packingVerificationStatus === 'VERIFIED').length, tone: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
          { label: '8-9. BUSY Billed', count: orders.filter(o => Boolean(o.busyInvoiceNumber)).length, tone: 'bg-blue-50 border-blue-200 text-blue-800' },
          { label: '10. Photo Orders', count: photoOrdersCount, tone: 'bg-indigo-50 border-indigo-200 text-indigo-800' },
          { label: '11-12. Out Delivery', count: orders.filter(o => ['DELIVERY_SCHEDULED', 'BILLED_DISPATCHED', 'OUT_FOR_DELIVERY'].includes(o.status)).length, tone: 'bg-sky-50 border-sky-200 text-sky-800' },
          { label: '13-14. Delivered/Part', count: orders.filter(o => o.status === 'DELIVERED' || o.status === 'PARTIALLY_DELIVERED').length, tone: 'bg-teal-50 border-teal-200 text-teal-800' },
          { label: '15-16. Failed/Hold', count: orders.filter(o => o.status === 'FAILED_DELIVERY' || o.status === 'CANCELLED' || o.packingPriority === 'HOLD').length, tone: 'bg-amber-50 border-amber-200 text-amber-800' },
        ].map(tile => (
          <div key={tile.label} className={`p-2 rounded-xl border ${tile.tone}`}>
            <div className="font-semibold truncate">{tile.label}</div>
            <div className="font-mono font-black text-base tabular-nums">{tile.count}</div>
          </div>
        ))}
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col lg:flex-row gap-3 items-center justify-between">
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--erp-muted)]" />
          <input
            type="text"
            placeholder="आर्डर सं., BUSY No, दुकान, सेल्समैन..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="flex flex-wrap rounded-xl bg-[var(--erp-surface-2)] p-0.5 border border-[var(--erp-border)] text-xs">
            <button
              type="button"
              onClick={() => setSourceFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                sourceFilter === 'ALL' ? 'bg-[var(--erp-surface)] text-[var(--erp-text)] shadow-xs' : 'text-[var(--erp-muted)]'
              }`}
            >
              सभी ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter('SALESMAN')}
              className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
                sourceFilter === 'SALESMAN' ? 'bg-[var(--erp-primary)] text-white' : 'text-[var(--erp-muted)]'
              }`}
            >
              <Briefcase className="w-3 h-3" /> सेल्समैन ({salesmanOrdersCount})
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter('PHOTO')}
              className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
                sourceFilter === 'PHOTO' ? 'bg-indigo-600 text-white' : 'text-[var(--erp-muted)]'
              }`}
            >
              <Camera className="w-3 h-3" /> फोटो ({photoOrdersCount})
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter('RETAILER')}
              className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
                sourceFilter === 'RETAILER' ? 'bg-teal-600 text-white' : 'text-[var(--erp-muted)]'
              }`}
            >
              <Store className="w-3 h-3" /> सेल्फ ({retailerOrdersCount})
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter('PHONE_ADMIN')}
              className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
                sourceFilter === 'PHONE_ADMIN' ? 'bg-amber-600 text-white' : 'text-[var(--erp-muted)]'
              }`}
            >
              <PhoneCall className="w-3 h-3" /> फोन ({phoneAdminCount})
            </button>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-xs font-medium"
          >
            <option value="ALL">सभी स्थितियां</option>
            <option value="PENDING_APPROVAL">PENDING_APPROVAL</option>
            <option value="PENDING_PACKING">PENDING_PACKING</option>
            <option value="PACKING_IN_PROGRESS">PACKING_IN_PROGRESS</option>
            <option value="PACKED">PACKED</option>
            <option value="PENDING_BILLING">PENDING_BILLING</option>
            <option value="BILLED_DISPATCHED">BILLED_DISPATCHED</option>
            <option value="OUT_FOR_DELIVERY">OUT_FOR_DELIVERY</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="PARTIALLY_DELIVERED">PARTIALLY_DELIVERED</option>
            <option value="FAILED_DELIVERY">FAILED_DELIVERY</option>
            <option value="ON_HOLD">ON_HOLD</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
        </div>
      </div>

      {/* Mobile Order Summary Cards (< md) */}
      <div className="md:hidden space-y-2.5">
        {filteredOrders.map((o) => {
          const isSelf = isRetailerSelfOrder(o);
          const isPhone = isPhoneOrAdminOrder(o);
          const isPhoto = isPhotoOrder(o);
          const st16 = getOrderStage16Info(o);
          return (
            <div key={o.id} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50 p-3.5 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono font-bold text-[var(--erp-text)] flex items-center gap-1.5">
                    <span>{o.orderNumber}</span>
                    {isPhoto && (
                      <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">PHOTO</span>
                    )}
                  </div>
                  <div className="font-bold text-sm text-[var(--erp-text)] truncate">{o.retailerName}</div>
                  <div className="text-[11px] text-[var(--erp-muted)]">
                    {o.village} · {isPhone ? 'फोन/एडमिन' : isSelf ? 'Self' : o.salesmanName}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono font-bold text-xs text-[var(--erp-text)]">
                    {getPackQtySummary(o)}
                  </div>
                  <span className={`inline-block mt-0.5 px-2 py-0.5 rounded border text-[10px] font-bold ${st16.colorClass}`}>
                    {st16.label}
                  </span>
                </div>
              </div>

              {(o.busyInvoiceNumber || o.packerName || o.packingCompletedAt || o.packingStartedAt) && (
                <div className="space-y-1 text-[11px] text-[var(--erp-muted)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>Packer: <strong>{o.packerName || 'Unassigned'}</strong></span>
                    {o.busyInvoiceNumber && (
                      <span className="font-mono text-indigo-600 dark:text-indigo-400 font-bold">
                        BUSY: {o.busyInvoiceNumber}
                        {typeof o.busyInvoiceAmount === 'number' && o.busyInvoiceAmount > 0 ? ` (Ref ₹${o.busyInvoiceAmount.toLocaleString('en-IN')})` : ''}
                      </span>
                    )}
                  </div>
                  {(o.totalNagCount || o.packedBoxesCount || o.packedTheliCount || o.packedKattaCount || o.packingStartedAt || o.packingCompletedAt) && (
                    <div className="text-[10px] font-mono text-[var(--erp-muted)]">
                      {o.activePackingRefNumber ? `${o.activePackingRefNumber} · ` : ''}
                      {o.totalNagCount ? `${o.totalNagCount} Pkg (${o.cartonPackageCount ?? o.packedBoxesCount ?? 0} Carton/${o.thailaPackageCount ?? o.packedTheliCount ?? 0} Thaila/${o.kattaPackageCount ?? o.packedKattaCount ?? 0} Katta/${o.loosePackageCount ?? o.otherPackageCount ?? 0} Loose)` : ''}
                      {o.packingStartedAt ? ` · Start: ${new Date(o.packingStartedAt).toLocaleTimeString('en-IN')}` : ''}
                      {o.packingCompletedAt ? ` · Done: ${new Date(o.packingCompletedAt).toLocaleTimeString('en-IN')}` : ''}
                    </div>
                  )}
                  {(o.packingClarifications || []).some((c) => c.status === 'OPEN') && (
                    <div className="px-2 py-1 rounded bg-purple-500/15 text-purple-700 dark:text-purple-300 text-[10px] font-bold">
                      Clarification Needed ({(o.packingClarifications || []).filter((c) => c.status === 'OPEN').length})
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={o.packerId || o.assignedPackerId || ''}
                  onChange={(e) => {
                    if (e.target.value) void assignPacker(o.id, e.target.value, 'Admin Order View Quick Assign');
                  }}
                  className="px-2 py-1.5 min-h-[40px] rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[11px] font-semibold text-[var(--erp-text)]"
                >
                  <option value="">Packer चुनें (Assign)...</option>
                  {packers.map(pk => (
                    <option key={pk.id} value={pk.id}>{pk.name}</option>
                  ))}
                </select>
                <div className="flex items-center justify-end gap-1.5 flex-wrap">
                  {isPhoto && (
                    <button
                      type="button"
                      onClick={() => setPhotoViewerOrder(o)}
                      className="min-h-[40px] px-2.5 py-2 rounded-lg bg-indigo-600 text-white font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" /> Photo
                    </button>
                  )}
                  {(o.status === 'PENDING_APPROVAL' || o.status === 'PENDING_PACKING' || o.status === 'PENDING_BILLING') && (
                    <button
                      type="button"
                      onClick={() => approveOrder(o.id)}
                      className="min-w-[40px] min-h-[40px] p-2 rounded-lg bg-emerald-600 text-white flex items-center justify-center cursor-pointer"
                      title="Approve"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openOrderDiscussion(o.id)}
                    className="min-h-[40px] px-2.5 py-2 rounded-lg bg-[#13A89E]/15 text-[#0F8C84] dark:text-[#7EE6DE] font-bold flex items-center gap-1 cursor-pointer"
                    title="Discuss Order in Team Chat"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> Discuss
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(o)}
                    className="min-w-[40px] min-h-[40px] p-2 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center cursor-pointer"
                    title="Edit"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewOrderInvoice(o)}
                    className="min-w-[40px] min-h-[40px] p-2 rounded-lg bg-indigo-100 text-indigo-800 flex items-center justify-center cursor-pointer"
                    title="BUSY Invoice View"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetOrder(o)}
                    className="min-w-[40px] min-h-[40px] p-2 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Orders Table (Desktop md+) */}
      <div className="hidden md:block overflow-x-auto border border-[var(--erp-border)] rounded-xl">
        <table className="w-full text-left text-xs">
          <thead className="bg-[var(--erp-surface-2)] text-[var(--erp-muted)] font-bold border-b border-[var(--erp-border)] text-[11px]">
            <tr>
              <th className="p-3">आर्डर सं. व स्रोत</th>
              <th className="p-3">दुकानदार व गाँव</th>
              <th className="p-3">बुककर्ता व दिनांक</th>
              <th className="p-3">मात्रा / फोटो व पैकर</th>
              <th className="p-3">BUSY 21 रेफरेंस</th>
              <th className="p-3 text-center">स्थिति</th>
              <th className="p-3 text-center">Status / Priority</th>
              <th className="p-3 text-center">कार्रवाई</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--erp-border)]">
            {filteredOrders.map((o) => {
              const isSelf = isRetailerSelfOrder(o);
              const isPhone = isPhoneOrAdminOrder(o);
              const isPhoto = isPhotoOrder(o);
              const locked = isOrderItemEditLocked(o);
              return (
                <tr key={o.id} className="hover:bg-[var(--erp-surface-2)]/60">
                  <td className="p-3">
                    <div className="font-mono font-bold text-[var(--erp-text)] flex items-center gap-1.5">
                      <span>{o.orderNumber}</span>
                      {isPhoto && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">PHOTO</span>
                      )}
                    </div>
                    <div className="text-[11px] font-semibold text-[var(--erp-muted)]">
                      {isPhone ? 'फोन / एडमिन ऑर्डर' : isSelf ? 'दुकानदार सेल्फ' : isPhoto ? 'फोटो ऑर्डर (No AI)' : 'सेल्समैन बुक'}
                      {o.isEmergency ? ' · URGENT' : ''}
                    </div>
                  </td>
                  <td className="p-3">
                    <div className="font-bold text-[var(--erp-text)]">{o.retailerName}</div>
                    <div className="text-[11px] text-[var(--erp-muted)]">{o.village}</div>
                  </td>
                  <td className="p-3 text-[var(--erp-text)]">
                    <div>{o.salesmanName}</div>
                    <div className="text-[11px] text-[var(--erp-muted)] tabular-nums">
                      {new Date(o.createdAt).toLocaleDateString('en-IN')}
                    </div>
                  </td>
                  <td className="p-3 text-[var(--erp-muted)] space-y-1">
                    {isPhoto ? (
                      <button
                        type="button"
                        onClick={() => setPhotoViewerOrder(o)}
                        className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" /> {o.photoPages?.length || 1} Pages View
                      </button>
                    ) : (
                      <div>
                        <strong className="text-[var(--erp-text)] tabular-nums">{o.items.length}</strong> आइटम ·{' '}
                        {o.items.map((i) => `${i.packedQuantity ?? i.quantity}x ${i.productName.split(' ')[0]}`).slice(0, 2).join(', ')}
                      </div>
                    )}
                    <select
                      value={o.packerId || o.assignedPackerId || ''}
                      onChange={(e) => {
                        if (e.target.value) void assignPacker(o.id, e.target.value, 'Admin Desktop Table Assign');
                      }}
                      className="w-full px-2 py-1 rounded border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[11px] font-semibold text-[var(--erp-text)]"
                    >
                      <option value="">-- Assign Packer --</option>
                      {packers.map((pk) => (
                        <option key={pk.id} value={pk.id}>{pk.name}</option>
                      ))}
                    </select>
                    {(o.totalNagCount || o.packingStartedAt || o.packingCompletedAt || o.activePackingRefNumber) && (
                      <div className="text-[10px] font-mono text-[var(--erp-muted)] leading-tight">
                        {o.activePackingRefNumber ? `${o.activePackingRefNumber} · ` : ''}
                        {o.totalNagCount ? `${o.cartonPackageCount ?? o.packedBoxesCount ?? 0} Carton / ${o.thailaPackageCount ?? o.packedTheliCount ?? 0} Thaila / ${o.kattaPackageCount ?? o.packedKattaCount ?? 0} Katta / ${o.loosePackageCount ?? o.otherPackageCount ?? 0} Loose` : ''}
                        {o.packingStartedAt ? ` · S:${new Date(o.packingStartedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : ''}
                        {o.packingCompletedAt ? ` · D:${new Date(o.packingCompletedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}` : ''}
                      </div>
                    )}
                    {(o.packingClarifications || []).some((c) => c.status === 'OPEN') && (
                      <div className="inline-block px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950/50 text-purple-800 dark:text-purple-200 text-[10px] font-bold">
                        Clarification Pending
                      </div>
                    )}
                    {(o.billerModifications?.length || 0) > 0 && (
                      <div className="inline-block ml-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 text-[10px] font-bold">
                        Modified ({o.billerModifications!.length}x)
                      </div>
                    )}
                  </td>
                  <td className="p-3 font-mono text-[11px]">
                    {o.busyInvoiceNumber ? (
                      <div className="space-y-0.5">
                        <div className="font-bold text-indigo-700 dark:text-indigo-400">{o.busyInvoiceNumber}</div>
                        {typeof o.busyInvoiceAmount === 'number' && o.busyInvoiceAmount > 0 && (
                          <div className="text-slate-600 dark:text-slate-300 tabular-nums">
                            Ref ₹{o.busyInvoiceAmount.toLocaleString('en-IN')}
                          </div>
                        )}
                        {o.busySupportingDocUrl && (
                          <a
                            href={o.busySupportingDocUrl}
                            download={o.busySupportingDocName || `BUSY-${o.busyInvoiceNumber}`}
                            className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-sans font-bold"
                          >
                            <FileDown className="w-3 h-3" /> Doc
                          </a>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-400 font-sans">Pending BUSY PDF</span>
                    )}
                  </td>
                  <td className="p-3 text-center font-bold space-y-1">
                    {(() => {
                      const st16 = getOrderStage16Info(o);
                      return (
                        <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold ${st16.colorClass}`}>
                          {st16.label}
                        </span>
                      );
                    })()}
                    <div className="text-[10px] text-[var(--erp-muted)] font-mono">{o.status}</div>
                    {o.packingPriority === 'HOLD' && (
                      <div className="text-[10px] text-rose-600">ON HOLD</div>
                    )}
                  </td>
                  <td className="p-3 text-center space-y-1">
                    <select
                      value={o.status}
                      onChange={(e) => updateOrderStatus(o.id, e.target.value as OrderStatus)}
                      className="w-full px-2 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[11px] font-semibold text-[var(--erp-text)]"
                    >
                      <option value="PENDING_APPROVAL">PENDING_APPROVAL</option>
                      <option value="PENDING_PACKING">PENDING_PACKING</option>
                      <option value="PACKED">PACKED</option>
                      <option value="PENDING_BILLING">PENDING_BILLING</option>
                      <option value="BILLED_DISPATCHED">BILLED_DISPATCHED</option>
                      <option value="OUT_FOR_DELIVERY">OUT_FOR_DELIVERY</option>
                      <option value="DELIVERED">DELIVERED</option>
                      <option value="CANCELLED">CANCELLED</option>
                    </select>
                    <select
                      value={o.packingPriority || (o.isEmergency ? 'URGENT' : 'NORMAL')}
                      onChange={async (e) => {
                        const pr = e.target.value as 'URGENT' | 'TODAY_DELIVERY' | 'NORMAL' | 'HOLD';
                        const res = await changeOrderPackingPriority(
                          o.id,
                          pr,
                          pr === 'HOLD' ? 'Admin Put On Hold' : `Admin Priority -> ${pr}`
                        );
                        if (!res.success) {
                          void setOrderPackingPriority(o.id, pr, pr === 'HOLD' ? 'Admin Put On Hold' : undefined);
                        }
                      }}
                      className="w-full px-2 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[10px] font-bold text-[var(--erp-text)]"
                    >
                      <option value="NORMAL">Priority: Normal</option>
                      <option value="URGENT">Priority: Urgent</option>
                      <option value="TODAY_DELIVERY">Priority: Today Delivery</option>
                      <option value="HOLD">Priority: Hold</option>
                    </select>
                  </td>
                  <td className="p-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      {(o.status === 'PENDING_APPROVAL' || o.status === 'PENDING_PACKING' || o.status === 'PENDING_BILLING') && (
                        <button
                          type="button"
                          onClick={() => approveOrder(o.id)}
                          className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer"
                          title="आर्डर पास करें"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openOrderDiscussion(o.id)}
                        className="p-1.5 rounded-lg bg-[#13A89E]/15 hover:bg-[#13A89E]/25 text-[#0F8C84] dark:text-[#7EE6DE] cursor-pointer"
                        title="Discuss Order in Team Chat"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(o)}
                        className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 cursor-pointer"
                        title={locked ? 'बिल के बाद केवल डिलीवरी/नोट्स एडिट करें' : 'आइटम्स व असाइनमेंट एडिट करें'}
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      {isOrderLockedForCreatorEdit(o) && o.status !== 'DELIVERED' && o.status !== 'CANCELLED' && (
                        <button
                          type="button"
                          onClick={() => {
                            setUnlockTargetOrder(o);
                            setUnlockReason('');
                            setUnlockInvoiceImpact(o.busyInvoiceNumber ? 'BUSY_CREDIT_DEBIT_NOTE_REQUIRED' : 'NONE_PRE_BILL');
                          }}
                          className="p-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 cursor-pointer"
                          title="Admin Unlock Override"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onViewOrderInvoice(o)}
                        className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 cursor-pointer"
                        title="BUSY इनवॉइस रेफरेंस देखें"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {(o.status === 'DELIVERED' || o.status === 'PARTIALLY_DELIVERED' || o.status === 'FAILED_DELIVERY') && (
                        <button
                          type="button"
                          onClick={() => setProofTargetOrder(o)}
                          className="p-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 cursor-pointer"
                          title="डिलीवरी प्रूफ व इतिहास (POD)"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTargetOrder(o)}
                        className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                        title="डिलीट करें"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* MODAL: CREATE ADMIN / PHONE ORDER */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleCreateOrderSubmit}
            className="w-full max-w-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="bg-slate-900 px-5 py-3.5 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <PhoneCall className="w-4 h-4" /> नया एडमिन / फोन ऑर्डर दर्ज करें (Quantities Only)
              </h3>
              <button type="button" onClick={() => setShowCreateModal(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">दुकानदार चुनें *</label>
                  <select
                    value={createOrderForm.retailerId}
                    onChange={(e) => setCreateOrderForm((f) => ({ ...f, retailerId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                  >
                    {retailers
                      .filter((r) => r.status === 'APPROVED')
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.shopName} ({r.village})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">ऑर्डर स्रोत (Order Source)</label>
                  <select
                    value={createOrderForm.placedByRole}
                    onChange={(e) =>
                      setCreateOrderForm((f) => ({ ...f, placedByRole: e.target.value as 'ADMIN' | 'BILLER' | 'SALESMAN' }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                  >
                    <option value="ADMIN">ADMIN (एडमिन / फोन ऑर्डर)</option>
                    <option value="BILLER">BILLER (बिलिंग डेस्क फोन ऑर्डर)</option>
                    <option value="SALESMAN">SALESMAN (फील्ड प्रतिनिधि)</option>
                  </select>
                </div>
              </div>

              <div className="border border-[var(--erp-border)] rounded-xl p-3 space-y-2 bg-[var(--erp-surface-2)]">
                <div className="font-bold text-[var(--erp-text)]">उत्पाद और मात्रा जोड़ें (Rates billed in BUSY 21)</div>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={newOrderProductId}
                    onChange={(e) => setNewOrderProductId(e.target.value)}
                    className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)]"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.unit} · Stock: {p.stockCases ?? 0})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={newOrderQty}
                    onChange={(e) => setNewOrderQty(Number(e.target.value))}
                    className="w-20 px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={handleAddLineToCreateOrder}
                    className="px-3 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-semibold cursor-pointer"
                  >
                    + Add Item
                  </button>
                </div>

                {createOrderForm.items.length > 0 && (
                  <div className="divide-y divide-[var(--erp-border)] pt-2">
                    {createOrderForm.items.map((line) => {
                      const prod = products.find((p) => p.id === line.productId);
                      return (
                        <div key={line.productId} className="py-1.5 flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--erp-text)]">{prod?.name}</span>
                          <div className="flex items-center gap-3 tabular-nums">
                            <span className="font-mono font-bold">{line.quantity} {prod?.unit || 'Case'}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setCreateOrderForm((f) => ({
                                  ...f,
                                  items: f.items.filter((i) => i.productId !== line.productId),
                                }))
                              }
                              className="text-rose-600 font-bold cursor-pointer"
                            >
                              हटाएं
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 font-bold text-rose-600">
                  <input
                    type="checkbox"
                    checked={createOrderForm.isEmergency}
                    onChange={(e) => setCreateOrderForm((f) => ({ ...f, isEmergency: e.target.checked }))}
                  />
                  आपातकालीन प्राथमिकता (Urgent Dispatch)
                </label>
                <div className="font-bold text-xs tabular-nums text-[var(--erp-muted)]">
                  कुल: {createOrderForm.items.length} आइटम ({createOrderForm.items.reduce((s, i) => s + i.quantity, 0)} यूनिट)
                </div>
              </div>

              <input
                type="text"
                placeholder="डिलीवरी / फोन निर्देश (वैकल्पिक)"
                value={createOrderForm.deliveryNotes}
                onChange={(e) => setCreateOrderForm((f) => ({ ...f, deliveryNotes: e.target.value }))}
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>

            <div className="p-4 border-t border-[var(--erp-border)] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--erp-border)] font-semibold cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[var(--erp-primary)] text-white font-bold cursor-pointer"
              >
                ऑर्डर सुरक्षित दर्ज करें
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: FULL PRE-INVOICE ORDER EDITOR */}
      {editTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={handleSaveFullEdit}
            className="w-full max-w-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="bg-slate-900 p-4 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">ऑर्डर संपादन व स्टाफ असाइनमेंट</h3>
                <p className="text-xs text-slate-300">
                  {editTargetOrder.orderNumber} · {editTargetOrder.retailerName}
                </p>
              </div>
              <button type="button" onClick={() => setEditTargetOrder(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              {isPhotoOrder(editTargetOrder) ? (
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 flex items-center justify-between gap-2">
                  <div>
                    <strong>Handwritten Photo Order (Zero-AI Policy):</strong> मूल हस्तलिखित ऑर्डर फोटो ही मुख्य रिकॉर्ड है। इसमें कोई डिजिटल आइटम सूची नहीं है।
                  </div>
                  <button
                    type="button"
                    onClick={() => setPhotoViewerOrder(editTargetOrder)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-700 text-white font-bold shrink-0 cursor-pointer"
                  >
                    फोटो खोलें
                  </button>
                </div>
              ) : isOrderItemEditLocked(editTargetOrder) ? (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-start gap-2">
                  <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <strong>आइटम/मात्रा बदलाव लॉक है:</strong> इस ऑर्डर का BUSY इनवॉइस (
                    {editTargetOrder.busyInvoiceNumber || editTargetOrder.status}) लिंक हो चुका है या माल डिस्पैच हो चुका है।
                  </div>
                </div>
              ) : (
                <div className="border border-[var(--erp-border)] rounded-xl p-3 space-y-2 bg-[var(--erp-surface-2)]">
                  <div className="font-bold text-[var(--erp-text)]">ऑर्डर आइटम्स व मात्रा संपादित करें</div>
                  <div className="space-y-2">
                    {editItems.map((it, idx) => (
                      <div key={it.productId} className="grid grid-cols-12 gap-2 items-center">
                        <span className="col-span-8 font-semibold text-[var(--erp-text)] truncate">{it.productName}</span>
                        <input
                          type="number"
                          min={1}
                          value={it.quantity}
                          onChange={(e) =>
                            setEditItems((prev) =>
                              prev.map((row, rIdx) =>
                                rIdx === idx ? { ...row, quantity: Number(e.target.value) } : row
                              )
                            )
                          }
                          className="col-span-3 px-2 py-1 rounded border border-[var(--erp-border)] bg-[var(--erp-surface)] tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => setEditItems((prev) => prev.filter((_, rIdx) => rIdx !== idx))}
                          disabled={editItems.length <= 1}
                          className="col-span-1 text-rose-600 font-bold disabled:opacity-40 cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2 pt-2 border-t border-[var(--erp-border)]">
                    <select
                      value={addItemProductId}
                      onChange={(e) => setAddItemProductId(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)]"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.unit})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleAddItemToEdit}
                      className="px-3 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-semibold cursor-pointer"
                    >
                      + उत्पाद जोड़ें
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Packer असाइन करें</label>
                  <select
                    value={editForm.packerId}
                    onChange={(e) => setEditForm((f) => ({ ...f, packerId: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                  >
                    <option value="">Unassigned</option>
                    {packers.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Biller असाइन करें</label>
                  <select
                    value={editForm.billerId}
                    onChange={(e) => setEditForm((f) => ({ ...f, billerId: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                  >
                    <option value="">Unassigned</option>
                    {billers.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Delivery Boy असाइन करें</label>
                  <select
                    value={editForm.deliveryBoyId}
                    onChange={(e) => setEditForm((f) => ({ ...f, deliveryBoyId: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                  >
                    <option value="">Unassigned</option>
                    {deliveryStaff.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">प्राथमिकता (Priority)</label>
                  <select
                    value={editForm.packingPriority}
                    onChange={(e) =>
                      setEditForm((f) => ({ ...f, packingPriority: e.target.value as NonNullable<Order['packingPriority']> }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                  >
                    <option value="NORMAL">NORMAL</option>
                    <option value="URGENT">URGENT</option>
                    <option value="TODAY_DELIVERY">TODAY_DELIVERY</option>
                    <option value="HOLD">HOLD</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">अपेक्षित डिलीवरी तिथि</label>
                  <input
                    type="date"
                    value={editForm.expectedDeliveryDate}
                    onChange={(e) => setEditForm((f) => ({ ...f, expectedDeliveryDate: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">स्थिति (Status)</label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value as OrderStatus }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                  >
                    <option value="PENDING_APPROVAL">PENDING_APPROVAL</option>
                    <option value="PENDING_PACKING">PENDING_PACKING</option>
                    <option value="PACKED">PACKED</option>
                    <option value="PENDING_BILLING">PENDING_BILLING</option>
                    <option value="BILLED_DISPATCHED">BILLED_DISPATCHED</option>
                    <option value="OUT_FOR_DELIVERY">OUT_FOR_DELIVERY</option>
                    <option value="DELIVERED">DELIVERED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">डिलीवरी / एडमिन नोट्स</label>
                <input
                  type="text"
                  value={editForm.deliveryNotes}
                  onChange={(e) => setEditForm((f) => ({ ...f, deliveryNotes: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                />
              </div>

              <div>
                <label className="block font-bold text-rose-600 mb-1">संशोधन का अनिवार्य कारण (Mandatory Reason) *</label>
                <input
                  type="text"
                  required
                  value={editForm.reason}
                  onChange={(e) => setEditForm((f) => ({ ...f, reason: e.target.value }))}
                  placeholder="जैसे: पैकर असाइन किया गया या मात्रा बदली गई"
                  className="w-full px-3 py-1.5 rounded-lg border border-rose-300 bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                />
              </div>

              {(editTargetOrder.revisionHistory?.length || 0) > 0 && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-[var(--erp-border)] space-y-1.5">
                  <div className="font-bold text-[var(--erp-text)] flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5" /> Order Revision Audit ({editTargetOrder.revisionHistory?.length})
                  </div>
                  {editTargetOrder.revisionHistory!.map((rev) => (
                    <div key={rev.id} className="text-[11px] text-[var(--erp-muted)] flex justify-between gap-2 border-t border-[var(--erp-border)] pt-1">
                      <span>
                        <strong>{rev.actorName}</strong> ({rev.actorRole})
                        {rev.reason ? ` — ${rev.reason}` : ''}
                      </span>
                      <span className="font-mono shrink-0">{new Date(rev.timestamp).toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                </div>
              )}

              {(editTargetOrder.packingClarifications?.length || 0) > 0 && (
                <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 space-y-2">
                  <div className="font-bold text-purple-900 dark:text-purple-200">
                    Packer Clarifications ({editTargetOrder.packingClarifications!.length})
                  </div>
                  {editTargetOrder.packingClarifications!.map((c) => (
                    <div key={c.id} className="p-2 rounded-lg bg-[var(--erp-surface)] border border-purple-200/60 space-y-1 text-[11px]">
                      <div className="flex justify-between gap-2">
                        <strong>{c.productName}</strong>
                        <span className={`font-bold ${c.status === 'OPEN' ? 'text-purple-700' : 'text-emerald-700'}`}>{c.status}</span>
                      </div>
                      <p className="text-[var(--erp-muted)]">Issue: {c.issueDescription} · Ask: {c.requiredClarification}</p>
                      {c.billerResponse && <p className="text-emerald-700 font-semibold">Response: {c.billerResponse}</p>}
                      {c.status === 'OPEN' && (
                        <div className="flex gap-1.5 pt-1">
                          <input
                            type="text"
                            value={clarResolveNote}
                            onChange={(e) => setClarResolveNote(e.target.value)}
                            placeholder="Write clarification response..."
                            className="mi-input py-1 flex-1 text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              if (!clarResolveNote.trim()) return;
                              const res = await resolvePackingClarification(editTargetOrder.id, {
                                clarificationId: c.id,
                                billerResponse: clarResolveNote.trim(),
                              });
                              if (res.success) {
                                setClarResolveNote('');
                                notify('Clarification resolved and order resumed for Packer.');
                                setEditTargetOrder(null);
                              } else {
                                setErrorMsg(res.error || 'Failed to resolve clarification');
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-purple-700 text-white font-bold cursor-pointer"
                          >
                            Resolve
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {(editTargetOrder.billerModifications?.length || 0) > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 space-y-1">
                  <div className="font-bold text-amber-900 dark:text-amber-200">
                    Biller / Admin Modification Audit ({editTargetOrder.billerModifications!.length})
                  </div>
                  {editTargetOrder.billerModifications!.map((mod) => (
                    <div key={mod.id} className="text-[11px] text-amber-900 dark:text-amber-200 border-t border-amber-200/50 pt-1">
                      <strong>v{mod.orderVersion}</strong> by {mod.billerName} — {mod.reason} ({mod.changes.map((ch) => `${ch.productName}: ${ch.originalQty}→${ch.newQty}`).join(', ')})
                    </div>
                  ))}
                </div>
              )}

              {(editTargetOrder.unlockHistory?.length || 0) > 0 && (
                <div className="p-3 rounded-xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 space-y-1">
                  <div className="font-bold text-purple-900 dark:text-purple-200">Admin Unlock Audit ({editTargetOrder.unlockHistory?.length})</div>
                  {editTargetOrder.unlockHistory!.map((u) => (
                    <div key={u.id} className="text-[11px] text-purple-800 dark:text-purple-300">
                      Unlocked by <strong>{u.unlockedByName}</strong> · Reason: {u.reason} · Impact: {u.invoiceImpactNote || 'N/A'}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-[var(--erp-border)] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditTargetOrder(null)}
                className="px-4 py-2 rounded-xl border border-[var(--erp-border)] font-semibold cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[var(--erp-primary)] text-white font-bold cursor-pointer"
              >
                संशोधन सेव करें
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: DELETE ORDER CONFIRMATION */}
      {deleteTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-bold text-base text-[var(--erp-text)]">आर्डर हटाने की पुष्टि</h3>
            </div>
            <p className="text-xs text-[var(--erp-muted)]">
              क्या आप सचमुच आर्डर <strong>"{deleteTargetOrder.orderNumber}"</strong> (ग्राहक:{' '}
              {deleteTargetOrder.retailerName}) को हटाना चाहते हैं?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTargetOrder(null)}
                className="px-4 py-2 rounded-xl border border-[var(--erp-border)] text-xs font-bold cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs cursor-pointer"
              >
                हाँ, आर्डर हटाएं
              </button>
            </div>
          </div>
        </div>
      )}

      <DeliveryProofViewerModal
        order={proofTargetOrder}
        isOpen={Boolean(proofTargetOrder)}
        onClose={() => setProofTargetOrder(null)}
      />

      {photoViewerOrder && (
        <PhotoOrderViewerModal
          order={photoViewerOrder}
          onClose={() => setPhotoViewerOrder(null)}
        />
      )}

      {/* MODAL: ADMIN UNLOCK ORDER */}
      {unlockTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!unlockReason.trim()) return;
              setUnlockBusy(true);
              const res = await adminUnlockOrder(unlockTargetOrder.id, unlockReason.trim(), unlockInvoiceImpact);
              setUnlockBusy(false);
              if (!res.success) {
                setErrorMsg(res.error || 'ऑर्डर अनलॉक विफल रहा');
                return;
              }
              setUnlockTargetOrder(null);
              notify(`ऑर्डर ${unlockTargetOrder.orderNumber} Admin द्वारा अनलॉक किया गया (Audit Recorded)।`);
            }}
            className="w-full max-w-md bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl shadow-2xl overflow-hidden text-xs"
          >
            <div className="bg-purple-900 px-5 py-3.5 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Unlock className="w-4 h-4" /> Admin Order Unlock Override
              </h3>
              <button type="button" onClick={() => setUnlockTargetOrder(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                <strong>{unlockTargetOrder.orderNumber}</strong> ({unlockTargetOrder.retailerName}) को अनलॉक करने पर सभी संशोधन और BUSY इनवॉइस प्रभाव स्थायी ऑडिट में दर्ज होंगे।
              </div>
              <div>
                <label className="block font-bold mb-1 text-[var(--erp-text)]">BUSY Invoice Impact</label>
                <select
                  value={unlockInvoiceImpact}
                  onChange={(e) => setUnlockInvoiceImpact(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                >
                  <option value="NONE_PRE_BILL">Pre-Bill Packing Reopen (No BUSY impact yet)</option>
                  <option value="BUSY_AMENDMENT_REQUIRED">BUSY Invoice Amendment Required</option>
                  <option value="BUSY_CREDIT_DEBIT_NOTE_REQUIRED">Credit / Debit Note Adjustment in BUSY</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1 text-rose-600">Unlock Reason *</label>
                <textarea
                  rows={2}
                  required
                  value={unlockReason}
                  onChange={(e) => setUnlockReason(e.target.value)}
                  placeholder="अनलॉक करने का स्पष्ट कारण लिखें..."
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                />
              </div>
            </div>
            <div className="p-4 border-t border-[var(--erp-border)] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setUnlockTargetOrder(null)}
                className="px-4 py-2 rounded-xl border border-[var(--erp-border)] font-semibold cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="submit"
                disabled={unlockBusy}
                className="px-5 py-2 rounded-xl bg-purple-700 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {unlockBusy ? 'Unlocking...' : 'Confirm Admin Unlock'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delivery Discrepancies & Legal Rights Review */}
      <DeliveryDiscrepancySection />
    </div>
  );
};
