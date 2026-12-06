import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Camera,
  CheckCircle2,
  Eye,
  MessageSquare,
  Minus,
  PauseCircle,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Order } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { PhotoOrderViewerModal } from '../common/PhotoOrderViewerModal';
import {
  PackerStatusSummaryCard,
  isOrderPackedByPacker,
  isOrderPackingInProgressByPacker,
} from '../common/OrderLockUtils';

interface SelfPackWorkbenchModalProps {
  order: Order;
  onClose: () => void;
  onVerifiedOpenBilling?: (order: Order) => void;
  onSuccessNotify?: (message: string) => void;
}

interface ItemRowDraft {
  productId: string;
  productName: string;
  company?: string;
  unit: string;
  casePack: number;
  orderedQty: number;
  packedQty: number;
  packedChecked: boolean;
  removedDuringPacking: boolean;
  removedReason: string;
  quantityChangeReason: string;
  notes: string;
}

export const SelfPackWorkbenchModal: React.FC<SelfPackWorkbenchModalProps> = ({
  order,
  onClose,
  onVerifiedOpenBilling,
  onSuccessNotify,
}) => {
  const {
    currentUser,
    products,
    companySettings,
    submitSelfPacking,
    verifyOrderPacking,
    reopenOrderPacking,
    openOrderDiscussion,
    uploadMediaFile,
  } = useApp();

  const bPerms = currentUser.billerPermissions;
  const hasWorkPerm = (key: keyof NonNullable<typeof bPerms>, fallback = true) => {
    if (currentUser.role === 'ADMIN' || currentUser.role === 'SUPER_ADMIN') return true;
    if (!bPerms || bPerms[key] === undefined) return fallback;
    return Boolean(bPerms[key]);
  };
  const canTakeOverPacking = hasWorkPerm('takeOverPacking', false);
  const canCreateBusyRef = hasWorkPerm('createBusyInvoiceRef', true);

  const [billingMode, setBillingMode] = useState<'PACK_ONLY' | 'WITH_BILL'>(
    order.busyInvoiceNumber ? 'WITH_BILL' : 'PACK_ONLY'
  );
  const [busyInv, setBusyInv] = useState(
    order.busyInvoiceNumber || ''
  );
  const [busyDate, setBusyDate] = useState(
    order.busyInvoiceDate || new Date().toISOString().split('T')[0]
  );
  const [busyAmount, setBusyAmount] = useState<number>(order.busyInvoiceAmount || 0);
  const [expDelivery, setExpDelivery] = useState(
    order.expectedDeliveryDate || new Date().toISOString().split('T')[0]
  );

  const hasPhotoPages = Boolean(order.photoPages && order.photoPages.length > 0);
  const [packingMethod, setPackingMethod] = useState<'DIGITAL_ITEMS' | 'PHOTO_DIRECT'>(
    order.items.length === 0 && hasPhotoPages ? 'PHOTO_DIRECT' : 'DIGITAL_ITEMS'
  );
  const [showPhotoViewer, setShowPhotoViewer] = useState(false);

  const [itemRows, setItemRows] = useState<ItemRowDraft[]>(() =>
    order.items.map((it) => {
      const prod = products.find((p) => p.id === it.productId);
      return {
        productId: it.productId,
        productName: it.productName,
        company: it.company || prod?.company || prod?.brand,
        unit: it.unit || prod?.unit || 'Pcs',
        casePack: Number(it.casePack || prod?.casePack || 1) || 1,
        orderedQty: it.quantity,
        packedQty: it.packedQuantity ?? it.quantity,
        packedChecked: it.packedChecked !== false,
        removedDuringPacking: Boolean(it.removedDuringPacking),
        removedReason: it.removedReason || '',
        quantityChangeReason: it.quantityChangeReason || '',
        notes: it.packerNotes || '',
      };
    })
  );

  const [addedItems, setAddedItems] = useState<
    Array<{ productId: string; productName: string; unit: string; packedQuantity: number; reason: string; packerNotes: string }>
  >([]);
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [addSearch, setAddSearch] = useState('');
  const [addProductId, setAddProductId] = useState('');
  const [addQty, setAddQty] = useState(1);
  const [addReason, setAddReason] = useState('');

  const [cartonsCount, setCartonsCount] = useState<number>(
    order.cartonPackageCount ?? order.packedBoxesCount ?? 1
  );
  const [outerCartonCount, setOuterCartonCount] = useState<number>(order.outerCartonCount ?? 0);
  const [bagPacketCount, setBagPacketCount] = useState<number>(
    order.thailaPackageCount ?? order.packedTheliCount ?? 0
  );
  const [kattaCount, setKattaCount] = useState<number>(
    order.kattaPackageCount ?? order.packedKattaCount ?? 0
  );
  const [loosePiecesCount, setLoosePiecesCount] = useState<number>(
    order.loosePackageCount ?? order.otherPackageCount ?? 0
  );

  const [shortageReason, setShortageReason] = useState('');
  const [remarks, setRemarks] = useState(order.selfPackingRemarks || '');
  const [photoUrl, setPhotoUrl] = useState(order.selfPackingPhoto || '');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [takeoverReason, setTakeoverReason] = useState('');
  const [checklist, setChecklist] = useState({
    itemsMatched: order.packingChecklist?.itemsMatched ?? true,
    nagVerified: order.packingChecklist?.nagVerified ?? true,
    qualityChecked: order.packingChecklist?.qualityChecked ?? true,
    invoiceAttached: order.packingChecklist?.invoiceAttached ?? Boolean(order.busyInvoiceNumber),
  });

  const [holdModeOpen, setHoldModeOpen] = useState(false);
  const [holdReason, setHoldReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const totalPackages =
    cartonsCount + outerCartonCount + kattaCount + bagPacketCount + loosePiecesCount;

  const availableAddProducts = useMemo(() => {
    const existingIds = new Set([
      ...itemRows.map((i) => i.productId),
      ...addedItems.map((i) => i.productId),
    ]);
    const q = addSearch.trim().toLowerCase();
    return products
      .filter((p) => !existingIds.has(p.id) && p.isActive !== false && p.isArchived !== true)
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          (p.company || '').toLowerCase().includes(q) ||
          (p.productCode || '').toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [products, itemRows, addedItems, addSearch]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const res = await uploadMediaFile(dataUrl, file.name, 'GENERAL');
      setUploadingPhoto(false);
      if (res.success && res.url) {
        setPhotoUrl(res.url);
      } else {
        setErr(res.error || 'फोटो अपलोड विफल रहा');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddItem = () => {
    const prod = products.find((p) => p.id === addProductId);
    if (!prod) {
      setErr('कृपया उत्पाद चुनें');
      return;
    }
    if (addQty <= 0) {
      setErr('मात्रा 1 या अधिक होनी चाहिए');
      return;
    }
    if (!addReason.trim()) {
      setErr('नया आइटम जोड़ने का कारण लिखना अनिवार्य है');
      return;
    }
    setAddedItems((prev) => [
      ...prev,
      {
        productId: prod.id,
        productName: prod.name,
        unit: prod.unit || 'Pcs',
        packedQuantity: Number(addQty),
        reason: addReason.trim(),
        packerNotes: `Added by Biller: ${addReason.trim()}`,
      },
    ]);
    setAddProductId('');
    setAddQty(1);
    setAddReason('');
    setShowAddPanel(false);
    setErr(null);
  };

  const submitWithMode = async (dispatchMode: 'FULL' | 'PARTIAL_DISPATCH' | 'HOLD') => {
    setErr(null);

    if (
      isOrderPackingInProgressByPacker(order) &&
      (!canTakeOverPacking || !takeoverReason.trim())
    ) {
      setErr('Packing In Progress — Take Over Packing परमिशन व कारण आवश्यक है।');
      return;
    }

    if (dispatchMode === 'HOLD' && !holdReason.trim()) {
      setErr('Hold / Draft सेव करने के लिए कारण लिखना अनिवार्य है।');
      return;
    }

    if (dispatchMode !== 'HOLD') {
      for (const row of itemRows) {
        if (row.removedDuringPacking && !row.removedReason.trim()) {
          setErr(`"${row.productName}" को हटाने का कारण लिखें।`);
          return;
        }
        const effectivePacked = row.removedDuringPacking ? 0 : row.packedQty;
        if (!row.removedDuringPacking && effectivePacked !== row.orderedQty && !row.quantityChangeReason.trim()) {
          setErr(`"${row.productName}" की मात्रा बदलने (Ordered: ${row.orderedQty}, Packed: ${effectivePacked}) का कारण लिखें।`);
          return;
        }
      }
      if (
        companySettings.billingPackingSettings?.packingPhotoRequired &&
        !photoUrl.trim()
      ) {
        setErr('Admin सेटिंग के अनुसार पैकिंग फोटो अनिवार्य है।');
        return;
      }
      const totalPackedUnits =
        itemRows.reduce((s, r) => s + (r.removedDuringPacking ? 0 : r.packedQty), 0) +
        addedItems.reduce((s, a) => s + a.packedQuantity, 0);
      if (totalPackedUnits > 0 && totalPackages < 1) {
        setErr('कुल पैकेज / नग संख्या कम से कम 1 दर्ज करें।');
        return;
      }
    }

    if (dispatchMode !== 'HOLD' && !order.busyInvoiceNumber && billingMode === 'WITH_BILL' && !busyInv.trim()) {
      setErr('Direct Bill मोड में BUSY Invoice Number दर्ज करना अनिवार्य है।');
      return;
    }

    setSubmitting(true);
    const res = await submitSelfPacking(order.id, {
      busyInvoiceNumber:
        order.busyInvoiceNumber || billingMode !== 'WITH_BILL' ? undefined : busyInv.trim() || undefined,
      busyInvoiceDate:
        order.busyInvoiceNumber || billingMode !== 'WITH_BILL' ? undefined : busyDate,
      busyInvoiceAmount:
        order.busyInvoiceNumber || billingMode !== 'WITH_BILL' ? undefined : Number(busyAmount) || 0,
      expectedDeliveryDate: expDelivery,
      packingMethod,
      dispatchMode,
      holdReason: dispatchMode === 'HOLD' ? holdReason.trim() : undefined,
      addedItems: addedItems.map((a) => ({
        productId: a.productId,
        packedQuantity: a.packedQuantity,
        reason: a.reason,
        packerNotes: a.packerNotes,
      })),
      items: itemRows.map((r) => ({
        productId: r.productId,
        packedQuantity: r.removedDuringPacking ? 0 : Math.max(0, Number(r.packedQty)),
        removedDuringPacking: r.removedDuringPacking,
        removedReason: r.removedDuringPacking ? r.removedReason.trim() : undefined,
        shortageReason: !r.removedDuringPacking && r.packedQty < r.orderedQty ? r.quantityChangeReason.trim() : undefined,
        quantityChangeReason: !r.removedDuringPacking && r.packedQty !== r.orderedQty ? r.quantityChangeReason.trim() : undefined,
        packerNotes: r.notes.trim() || undefined,
        packedChecked: r.packedChecked,
      })),
      cartonsCount,
      outerCartonCount,
      kattaCount,
      bagPacketCount,
      loosePiecesCount,
      totalPackages: dispatchMode === 'HOLD' ? totalPackages : Math.max(1, totalPackages),
      shortageReason: shortageReason.trim() || undefined,
      remarks: remarks.trim() || undefined,
      photoUrl: photoUrl.trim() || undefined,
      packingChecklist: {
        allAvailableChecked: checklist.itemsMatched,
        quantityVerified: checklist.itemsMatched,
        missingChecked: true,
        extraItemApproved: true,
        nagCountEntered: checklist.nagVerified,
        remarksEntered: checklist.qualityChecked && checklist.invoiceAttached,
        itemsMatched: checklist.itemsMatched,
        nagVerified: checklist.nagVerified,
        qualityChecked: checklist.qualityChecked,
        invoiceAttached: checklist.invoiceAttached,
      },
      completedAt: dispatchMode === 'HOLD' ? undefined : new Date().toISOString(),
      takeoverReason: isOrderPackingInProgressByPacker(order) ? takeoverReason.trim() : undefined,
    });
    setSubmitting(false);

    if (!res.success) {
      setErr(res.error || 'Self-Packing सबमिट विफल');
      return;
    }

    onSuccessNotify?.(
      dispatchMode === 'HOLD'
        ? `${order.orderNumber} Self-Packing Hold पर सेव किया गया।`
        : `${order.orderNumber} Self-Packing (${dispatchMode}) सफलतापूर्वक पूर्ण हुआ!`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-4">
      <div className="w-full max-w-4xl mi-card overflow-hidden max-h-[94vh] flex flex-col text-xs">
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div>
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Box className="w-4 h-4 text-[#13A89E]" />
              <span>
                {isOrderPackedByPacker(order)
                  ? `Packer Completed Inspection — ${order.orderNumber}`
                  : `Biller Self-Packing Workbench — ${order.orderNumber}`}
              </span>
              {order.activePackingRefNumber && (
                <span className="px-2 py-0.5 rounded bg-white/15 font-mono text-[10px]">
                  {order.activePackingRefNumber}
                </span>
              )}
            </h3>
            <p className="text-[11px] text-white/75 mt-0.5">
              {order.retailerName} ({order.village}) · Placed By: {order.placedByRole || order.salesmanName} · Biller: {currentUser.employeeId || currentUser.id}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openOrderDiscussion(order.id)}
              className="px-3 py-1.5 rounded-lg bg-[#13A89E] hover:bg-[#0f8e85] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Discuss Order</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-white/70 hover:text-white cursor-pointer p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {isOrderPackedByPacker(order) ? (
            <div className="space-y-4">
              <PackerStatusSummaryCard
                order={order}
                canVerify={true}
                canReopen={hasWorkPerm('packingCorrectionRequest', true)}
                onVerify={async (status, verifyRemarks) => {
                  const decision = status === 'VERIFIED' ? 'VERIFY' : 'MISMATCH';
                  const r = await verifyOrderPacking(order.id, decision, verifyRemarks);
                  if (!r.success) setErr(r.error || 'Packing verification failed');
                  else {
                    onSuccessNotify?.(`${order.orderNumber} Packing Verification: ${status}`);
                    onClose();
                  }
                }}
                onReopen={async (reason) => {
                  const r = await reopenOrderPacking(order.id, reason);
                  if (!r.success) setErr(r.error || 'Packing reopen failed');
                  else {
                    onSuccessNotify?.(`${order.orderNumber} Packing Reopened for correction!`);
                    onClose();
                  }
                }}
              />
              {err && (
                <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-700 font-bold">
                  {err}
                </div>
              )}
              {onVerifiedOpenBilling && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onVerifiedOpenBilling(order)}
                    className="px-4 py-2 rounded-xl bg-[#E5B86B] hover:bg-[#d8a754] text-[#142B3B] font-bold cursor-pointer"
                  >
                    Proceed to BUSY Invoice Link →
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {err && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{err}</span>
                </div>
              )}

              {/* Takeover Warning */}
              {isOrderPackingInProgressByPacker(order) && (
                <div className="p-3 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/30 text-[var(--erp-text)] space-y-2">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-[#E6A23C]" />
                    <span>
                      यह ऑर्डर अभी पैकर <strong>{order.packerName}</strong> द्वारा पैकिंग में है (In Progress)।
                    </span>
                  </div>
                  {canTakeOverPacking ? (
                    <input
                      type="text"
                      value={takeoverReason}
                      onChange={(e) => setTakeoverReason(e.target.value)}
                      placeholder="Take Over Packing का अनिवार्य कारण लिखें *..."
                      className="mi-input py-1.5 w-full"
                    />
                  ) : (
                    <p className="text-[#D95757] font-bold">
                      Admin से Take Over Packing अधिकार बंद होने के कारण आप चल रही पैकिंग नहीं ले सकते।
                    </p>
                  )}
                </div>
              )}

              {/* Photo Order Viewer + Packing Method Switcher */}
              {hasPhotoPages && (
                <div className="p-3 rounded-xl border border-[#13A89E]/35 bg-[#13A89E]/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Camera className="w-4 h-4 text-[#13A89E]" />
                    <span className="font-bold text-[var(--erp-text)]">
                      हस्तलिखित / फोटो ऑर्डर संलग्न ({order.photoPages?.length || 1} पेज)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPhotoViewer(true)}
                      className="px-3 py-1.5 rounded-lg bg-[#142B3B] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Handwritten Photo Order</span>
                    </button>
                    <select
                      value={packingMethod}
                      onChange={(e) =>
                        setPackingMethod(e.target.value as 'DIGITAL_ITEMS' | 'PHOTO_DIRECT')
                      }
                      className="mi-input py-1 font-bold"
                    >
                      <option value="DIGITAL_ITEMS">Item-Wise Workbench</option>
                      <option value="PHOTO_DIRECT">Photo Direct Pack</option>
                    </select>
                  </div>
                </div>
              )}

              {/* BUSY Reference Block */}
              {order.busyInvoiceNumber ? (
                <div className="p-3 rounded-xl bg-[#E6A23C]/10 border border-[#E6A23C]/30 text-[#9B6412] dark:text-[#E5B86B] font-semibold">
                  यह ऑर्डर पहले से BUSY बिल <strong>{order.busyInvoiceNumber}</strong> से जुड़ा है। यदि मात्रा बदलेगी तो सिस्टम स्वतः{' '}
                  <strong>AMENDMENT_REQUIRED</strong> चिह्नित करेगा; मूल बिल ओवरराइट नहीं होगा।
                </div>
              ) : (
                <div className="space-y-2.5 p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[var(--erp-text)]">Self-Packing Billing Option:</span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setBillingMode('PACK_ONLY')}
                        className={`px-3 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                          billingMode === 'PACK_ONLY'
                            ? 'bg-[#13A89E] text-white'
                            : 'bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-muted)]'
                        }`}
                      >
                        Self-Pack Only → Packed – Bill Pending
                      </button>
                      <button
                        type="button"
                        disabled={!canCreateBusyRef}
                        onClick={() => setBillingMode('WITH_BILL')}
                        className={`px-3 py-1 rounded-lg font-bold text-[11px] cursor-pointer disabled:opacity-40 ${
                          billingMode === 'WITH_BILL'
                            ? 'bg-[#142B3B] text-white'
                            : 'bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-muted)]'
                        }`}
                      >
                        Direct BUSY Bill + Self-Pack
                      </button>
                    </div>
                  </div>
                  {billingMode === 'WITH_BILL' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block font-bold text-[var(--erp-text)] mb-1">BUSY Invoice No. *</label>
                        <input
                          type="text"
                          disabled={!canCreateBusyRef}
                          value={busyInv}
                          placeholder="e.g. BUSY-9001"
                          onChange={(e) => setBusyInv(e.target.value)}
                          className="mi-input py-1.5 font-mono font-bold w-full"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[var(--erp-text)] mb-1">Invoice Date</label>
                        <input
                          type="date"
                          value={busyDate}
                          onChange={(e) => setBusyDate(e.target.value)}
                          className="mi-input py-1.5 w-full"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[var(--erp-text)] mb-1">Bill Amount (₹)</label>
                        <input
                          type="number"
                          value={busyAmount}
                          onChange={(e) => setBusyAmount(Number(e.target.value) || 0)}
                          className="mi-input py-1.5 font-mono font-bold w-full"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[var(--erp-text)] mb-1">Exp. Delivery Date</label>
                        <input
                          type="date"
                          value={expDelivery}
                          onChange={(e) => setExpDelivery(e.target.value)}
                          className="mi-input py-1.5 w-full"
                        />
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-[#0F8C84] dark:text-[#7EE6DE] font-semibold">
                      सेल्फ-पैक पूरा होने पर यह ऑर्डर <strong>Packed – Bill Pending</strong> सूची में जाएगा जहाँ से आप बाद में BUSY बिल बना सकते हैं।
                    </p>
                  )}
                </div>
              )}

              {/* Per-Item Interactive Workbench */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-[var(--erp-text)]">
                    उत्पाद पैकिंग विवरण ({itemRows.length} items{addedItems.length > 0 ? ` + ${addedItems.length} added` : ''})
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowAddPanel((v) => !v)}
                    className="px-3 py-1 rounded-lg bg-[#13A89E]/15 border border-[#13A89E]/35 text-[#13A89E] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add New Item</span>
                  </button>
                </div>

                {showAddPanel && (
                  <div className="p-3 rounded-xl border border-[#13A89E]/40 bg-[#13A89E]/5 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <div className="sm:col-span-4 relative">
                        <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={addSearch}
                          onChange={(e) => setAddSearch(e.target.value)}
                          placeholder="Search product..."
                          className="mi-input pl-7 py-1.5 w-full"
                        />
                      </div>
                      <select
                        value={addProductId}
                        onChange={(e) => setAddProductId(e.target.value)}
                        className="mi-input py-1.5 sm:col-span-5 font-semibold"
                      >
                        <option value="">-- Select Product to Add --</option>
                        {availableAddProducts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.unit || 'Pcs'}) {p.company ? `· ${p.company}` : ''}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={addQty}
                        onChange={(e) => setAddQty(Math.max(1, Number(e.target.value) || 1))}
                        className="mi-input py-1.5 sm:col-span-3 font-mono font-bold"
                        placeholder="Qty"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={addReason}
                        onChange={(e) => setAddReason(e.target.value)}
                        placeholder="Reason for adding item (Mandatory) *"
                        className="mi-input py-1.5 flex-1 min-w-[200px]"
                      />
                      <button
                        type="button"
                        onClick={handleAddItem}
                        className="mi-btn-primary px-3.5 py-1.5"
                      >
                        Add to Pack
                      </button>
                    </div>
                  </div>
                )}

                <div className="divide-y divide-[var(--erp-border)] border border-[var(--erp-border)] rounded-xl overflow-hidden bg-[var(--erp-surface)]">
                  {itemRows.length === 0 && addedItems.length === 0 && (
                    <div className="p-4 text-center text-[var(--erp-muted)]">
                      फोटो डायरेक्ट पैकिंग मोड सक्रिय — नीचे पैकिंग सामग्री (Carton/Thaila/Katta/Loose) दर्ज करें।
                    </div>
                  )}
                  {itemRows.map((row, idx) => {
                    const prod = products.find((p) => p.id === row.productId);
                    const changed = !row.removedDuringPacking && row.packedQty !== row.orderedQty;
                    return (
                      <div
                        key={row.productId}
                        className={`p-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center ${
                          row.removedDuringPacking ? 'opacity-65 bg-rose-500/5' : ''
                        }`}
                      >
                        <div className="md:col-span-5 flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={row.packedChecked && !row.removedDuringPacking}
                            disabled={row.removedDuringPacking}
                            onChange={(e) =>
                              setItemRows((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, packedChecked: e.target.checked } : r))
                              )
                            }
                            className="w-4 h-4 shrink-0"
                            title="Packed Check"
                          />
                          {prod?.imageUrl ? (
                            <SafeImage
                              src={prod.imageUrl}
                              alt={row.productName}
                              className="w-9 h-9 rounded-lg object-cover border border-[var(--erp-border)] shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex items-center justify-center shrink-0">
                              <Box className="w-4 h-4 text-[var(--erp-muted)]" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className={`font-bold text-[var(--erp-text)] ${row.removedDuringPacking ? 'line-through' : ''}`}>
                              {row.productName}
                            </div>
                            <div className="text-[11px] font-mono text-[var(--erp-muted)]">
                              Ordered: {row.orderedQty} {row.unit} · Pack: {row.casePack}
                              {row.company ? ` · ${row.company}` : ''}
                            </div>
                          </div>
                        </div>

                        <div className="md:col-span-3 flex items-center gap-1">
                          <button
                            type="button"
                            disabled={row.removedDuringPacking}
                            onClick={() =>
                              setItemRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, packedQty: Math.max(0, r.packedQty - 1) } : r
                                )
                              )
                            }
                            className="p-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] cursor-pointer disabled:opacity-40"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            min={0}
                            disabled={row.removedDuringPacking}
                            value={row.removedDuringPacking ? 0 : row.packedQty}
                            onChange={(e) => {
                              const v = Math.max(0, Number(e.target.value) || 0);
                              setItemRows((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, packedQty: v } : r))
                              );
                            }}
                            className="mi-input py-1 w-20 text-center font-mono font-bold"
                          />
                          <button
                            type="button"
                            disabled={row.removedDuringPacking}
                            onClick={() =>
                              setItemRows((prev) =>
                                prev.map((r, i) => (i === idx ? { ...r, packedQty: r.packedQty + 1 } : r))
                              )
                            }
                            className="p-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] cursor-pointer disabled:opacity-40"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setItemRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? { ...r, removedDuringPacking: !r.removedDuringPacking }
                                    : r
                                )
                              )
                            }
                            className={`p-1.5 rounded-lg border cursor-pointer ${
                              row.removedDuringPacking
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'border-[var(--erp-border)] text-rose-600 hover:bg-rose-50'
                            }`}
                            title={row.removedDuringPacking ? 'Restore Item' : 'Remove Item'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="md:col-span-4 space-y-1">
                          {row.removedDuringPacking ? (
                            <input
                              type="text"
                              value={row.removedReason}
                              onChange={(e) =>
                                setItemRows((prev) =>
                                  prev.map((r, i) => (i === idx ? { ...r, removedReason: e.target.value } : r))
                                )
                              }
                              placeholder="Remove reason required *"
                              className="mi-input py-1 w-full border-rose-400"
                            />
                          ) : (
                            <>
                              {changed && (
                                <input
                                  type="text"
                                  value={row.quantityChangeReason}
                                  onChange={(e) =>
                                    setItemRows((prev) =>
                                      prev.map((r, i) =>
                                        i === idx ? { ...r, quantityChangeReason: e.target.value } : r
                                      )
                                    )
                                  }
                                  placeholder="Qty change reason required *"
                                  className="mi-input py-1 w-full border-amber-400"
                                />
                              )}
                              <input
                                type="text"
                                value={row.notes}
                                onChange={(e) =>
                                  setItemRows((prev) =>
                                    prev.map((r, i) => (i === idx ? { ...r, notes: e.target.value } : r))
                                  )
                                }
                                placeholder="Item note (optional)"
                                className="mi-input py-1 w-full"
                              />
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {addedItems.map((added, idx) => (
                    <div
                      key={`${added.productId}-${idx}`}
                      className="p-3 bg-emerald-500/5 grid grid-cols-1 md:grid-cols-12 gap-2 items-center"
                    >
                      <div className="md:col-span-5">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold mr-1.5">
                          ADDED
                        </span>
                        <span className="font-bold text-[var(--erp-text)]">{added.productName}</span>
                        <div className="text-[11px] text-[var(--erp-muted)]">Reason: {added.reason}</div>
                      </div>
                      <div className="md:col-span-4 font-mono font-bold">
                        {added.packedQuantity} {added.unit}
                      </div>
                      <div className="md:col-span-3 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setAddedItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-rose-600 font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Packing Materials & Nag Breakdown */}
              <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[var(--erp-text)]">
                    पैकिंग सामग्री व नग गणना (4 Packing Materials)
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#142B3B] text-white font-mono font-bold">
                    Total Packages: {totalPackages}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <div>
                    <label className="block font-bold text-[var(--erp-text)] mb-1">Carton</label>
                    <input
                      type="number"
                      min={0}
                      value={cartonsCount}
                      onChange={(e) => setCartonsCount(Math.max(0, Number(e.target.value) || 0))}
                      className="mi-input py-1.5 font-mono w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--erp-text)] mb-1">Outer Carton</label>
                    <input
                      type="number"
                      min={0}
                      value={outerCartonCount}
                      onChange={(e) => setOuterCartonCount(Math.max(0, Number(e.target.value) || 0))}
                      className="mi-input py-1.5 font-mono w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--erp-text)] mb-1">Thaila / Bag</label>
                    <input
                      type="number"
                      min={0}
                      value={bagPacketCount}
                      onChange={(e) => setBagPacketCount(Math.max(0, Number(e.target.value) || 0))}
                      className="mi-input py-1.5 font-mono w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--erp-text)] mb-1">Katta / Sack</label>
                    <input
                      type="number"
                      min={0}
                      value={kattaCount}
                      onChange={(e) => setKattaCount(Math.max(0, Number(e.target.value) || 0))}
                      className="mi-input py-1.5 font-mono w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--erp-text)] mb-1">Loose Pcs</label>
                    <input
                      type="number"
                      min={0}
                      value={loosePiecesCount}
                      onChange={(e) => setLoosePiecesCount(Math.max(0, Number(e.target.value) || 0))}
                      className="mi-input py-1.5 font-mono w-full"
                    />
                  </div>
                </div>
              </div>

              {/* Packing Photo + Remarks + 4 Checklist */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={shortageReason}
                  onChange={(e) => setShortageReason(e.target.value)}
                  placeholder="कुल कमी कारण (Overall Shortage Reason if any)"
                  className="mi-input"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="Packing Photo URL"
                    className="mi-input flex-1"
                  />
                  <label className="mi-btn-outline px-3 py-1.5 inline-flex items-center gap-1 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingPhoto ? '...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Self-Packing Remarks (वैकल्पिक)"
                className="mi-input w-full"
              />

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                {(
                  [
                    ['itemsMatched', 'Items Matched'],
                    ['nagVerified', 'Nag Verified'],
                    ['qualityChecked', 'Quality Checked'],
                    ['invoiceAttached', 'Invoice Attached'],
                  ] as const
                ).map(([k, lbl]) => (
                  <label key={k} className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(checklist[k])}
                      onChange={(e) =>
                        setChecklist((prev) => ({ ...prev, [k]: e.target.checked }))
                      }
                    />
                    <span>{lbl}</span>
                  </label>
                ))}
              </div>

              {holdModeOpen && (
                <div className="p-3 rounded-xl border border-amber-400/50 bg-amber-500/10 flex flex-wrap gap-2 items-center">
                  <input
                    type="text"
                    value={holdReason}
                    onChange={(e) => setHoldReason(e.target.value)}
                    placeholder="Hold / Save Draft का अनिवार्य कारण लिखें *"
                    className="mi-input flex-1 min-w-[200px]"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void submitWithMode('HOLD')}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-600 text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    Save Hold Draft
                  </button>
                </div>
              )}

              {/* Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--erp-border)]">
                <button
                  type="button"
                  onClick={() => setHoldModeOpen((v) => !v)}
                  className="px-3.5 py-2 rounded-xl border border-amber-500/50 text-amber-700 dark:text-amber-300 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PauseCircle className="w-4 h-4" />
                  <span>Hold / Save Draft</span>
                </button>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={onClose} className="mi-btn-outline px-3.5 py-2">
                    रद्द करें
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void submitWithMode('PARTIAL_DISPATCH')}
                    className="px-3.5 py-2 rounded-xl bg-[#E5B86B] hover:bg-[#d8a755] text-[#142B3B] font-bold cursor-pointer disabled:opacity-50"
                  >
                    Partial Dispatch
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void submitWithMode('FULL')}
                    className="mi-btn-primary px-4 py-2 inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{submitting ? 'Submitting...' : 'Confirm Complete Self-Packing'}</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {showPhotoViewer && (
        <PhotoOrderViewerModal
          order={order}
          onClose={() => setShowPhotoViewer(false)}
        />
      )}
    </div>
  );
};
