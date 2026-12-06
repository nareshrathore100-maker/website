import React, { useMemo, useState } from 'react';
import {
  Search,
  Store,
  Plus,
  RefreshCw,
  ShoppingCart,
  IndianRupee,
  FileText,
  CreditCard,
  AlertTriangle,
  Truck,
  ShieldCheck,
  Lock,
  Unlock,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Order, OrderItem, Retailer } from '../../types';

interface BillerShopManagementPanelProps {
  onOpenEditRetailer?: (retailer: Retailer) => void;
  onOpenCreditModal?: (retailer: Retailer) => void;
  onOpenLockModal?: (retailer: Retailer, lockType: 'ORDER_LOCK' | 'ORDER_UNLOCK' | 'FULL_LOCK' | 'FULL_UNLOCK') => void;
  onViewInvoice?: (order: Order) => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

type ShopDetailTab = 'ORDERS' | 'BILLS' | 'PAYMENTS' | 'ADJUSTMENTS' | 'COMPLAINTS' | 'DELIVERIES';

export const BillerShopManagementPanel: React.FC<BillerShopManagementPanelProps> = ({
  onOpenEditRetailer,
  onOpenCreditModal,
  onOpenLockModal,
  onViewInvoice,
  onNotify,
}) => {
  const {
    retailers,
    users,
    orders,
    billRegister,
    payments,
    accountAdjustments,
    complaints,
    products,
    currentUser,
    createOrder,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [villageFilter, setVillageFilter] = useState('ALL');
  const [salesmanFilter, setSalesmanFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedShopId, setSelectedShopId] = useState<string>(retailers[0]?.id || '');
  const [detailTab, setDetailTab] = useState<ShopDetailTab>('ORDERS');

  // Inline Create Order / Repeat Order builder
  const [orderBuilderOpen, setOrderBuilderOpen] = useState(false);
  const [draftProductSearch, setDraftProductSearch] = useState('');
  const [draftItems, setDraftItems] = useState<
    Array<{ productId: string; productName: string; company?: string; unit: string; casePack: number; rate: number; cartons: number; pieces: number }>
  >([]);
  const [draftRemarks, setDraftRemarks] = useState('');
  const [orderBusy, setOrderBusy] = useState(false);

  const isAdmin = currentUser.role === 'ADMIN' || currentUser.role === 'SUPER_ADMIN';
  const bp = currentUser.billerPermissions;
  const canViewKyc = isAdmin || bp?.manageRetailerApprovals !== false;
  const canHandleCredit = isAdmin || bp?.creditOrderHandling !== false;

  const salesmenList = useMemo(
    () => users.filter((u) => u.role === 'SALESMAN' && !u.isDisabled && !u.isBlocked),
    [users]
  );
  const villages = useMemo(
    () => Array.from(new Set(retailers.map((r) => r.village))).filter(Boolean).sort(),
    [retailers]
  );

  const filteredShops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return retailers.filter((r) => {
      if (villageFilter !== 'ALL' && r.village !== villageFilter) return false;
      if (salesmanFilter !== 'ALL' && r.assignedSalesmanId !== salesmanFilter) return false;
      if (statusFilter === 'LOCKED' && !r.orderLocked && !r.fullLoginLocked) return false;
      if (statusFilter === 'ACTIVE' && (r.status !== 'APPROVED' || r.orderLocked || r.fullLoginLocked))
        return false;
      if (statusFilter === 'DUE' && (r.currentDue || 0) <= 0) return false;
      if (q) {
        const hay = `${r.shopName} ${r.ownerName} ${r.phone} ${r.village} ${r.retailerCode || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [retailers, searchQuery, villageFilter, salesmanFilter, statusFilter]);

  const activeShop = useMemo(
    () => retailers.find((r) => r.id === selectedShopId) || filteredShops[0] || null,
    [retailers, selectedShopId, filteredShops]
  );

  const shopOrders = useMemo(
    () => (activeShop ? orders.filter((o) => o.retailerId === activeShop.id) : []),
    [orders, activeShop]
  );
  const shopBills = useMemo(
    () => (activeShop ? billRegister.filter((b) => b.retailerId === activeShop.id) : []),
    [billRegister, activeShop]
  );
  const shopPayments = useMemo(
    () => (activeShop ? payments.filter((p) => p.retailerId === activeShop.id) : []),
    [payments, activeShop]
  );
  const shopAdjustments = useMemo(
    () => (activeShop ? accountAdjustments.filter((a) => a.retailerId === activeShop.id) : []),
    [accountAdjustments, activeShop]
  );
  const shopComplaints = useMemo(
    () => (activeShop ? complaints.filter((c) => c.retailerId === activeShop.id) : []),
    [complaints, activeShop]
  );
  const shopDeliveries = useMemo(
    () =>
      shopOrders.filter((o) =>
        ['DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'PARTIALLY_DELIVERED', 'FAILED_DELIVERY'].includes(
          o.status
        )
      ),
    [shopOrders]
  );

  const selectableProducts = useMemo(() => {
    const q = draftProductSearch.trim().toLowerCase();
    return products
      .filter((p) => p.isActive !== false && p.isArchived !== true)
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          (p.company || '').toLowerCase().includes(q) ||
          (p.productCode || '').toLowerCase().includes(q)
      )
      .sort((a, b) => (a.displayOrder ?? 9999) - (b.displayOrder ?? 9999))
      .slice(0, 40);
  }, [products, draftProductSearch]);

  const handleRepeatOrder = (pastOrder: Order) => {
    const mapped = pastOrder.items
      .map((it) => {
        const prod = products.find((p) => p.id === it.productId);
        if (!prod) return null;
        const cp = Math.max(1, Number(prod.casePack || it.casePack || 1));
        const qty = Math.max(1, it.packedQuantity ?? it.quantity);
        return {
          productId: prod.id,
          productName: prod.name,
          company: prod.company,
          unit: prod.unit,
          casePack: cp,
          rate: Number(prod.sellingRate || prod.ratePerUnit || it.rate || 0),
          cartons: Math.floor(qty / cp),
          pieces: qty % cp,
        };
      })
      .filter(Boolean) as typeof draftItems;
    if (mapped.length === 0) {
      onNotify('इस पुराने ऑर्डर में कोई सक्रिय उत्पाद नहीं मिला।', 'err');
      return;
    }
    setDraftItems(mapped);
    setDraftRemarks(`Repeat of ${pastOrder.orderNumber}`);
    setOrderBuilderOpen(true);
  };

  const addDraftProduct = (productId: string) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    if (draftItems.some((d) => d.productId === prod.id)) {
      setDraftItems((prev) =>
        prev.map((d) => (d.productId === prod.id ? { ...d, cartons: d.cartons + 1 } : d))
      );
      return;
    }
    setDraftItems((prev) => [
      ...prev,
      {
        productId: prod.id,
        productName: prod.name,
        company: prod.company,
        unit: prod.unit,
        casePack: Math.max(1, Number(prod.casePack || 1)),
        rate: Number(prod.sellingRate || prod.ratePerUnit || 0),
        cartons: 1,
        pieces: 0,
      },
    ]);
  };

  const handleSubmitBillerOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShop) return;
    if (activeShop.orderLocked || activeShop.fullLoginLocked) {
      onNotify('दुकानदार अकाउंट लॉक है — पहले अनलॉक करें।', 'err');
      return;
    }
    const itemsPayload: OrderItem[] = draftItems
      .map((d) => {
        const qty = d.cartons * d.casePack + d.pieces;
        if (qty <= 0) return null;
        return {
          productId: d.productId,
          productName: d.productName,
          company: d.company,
          unit: d.unit,
          casePack: d.casePack,
          cartons: d.cartons,
          pieces: d.pieces,
          quantity: qty,
          rate: d.rate,
          total: Number((qty * d.rate).toFixed(2)),
        };
      })
      .filter(Boolean) as OrderItem[];

    if (itemsPayload.length === 0) {
      onNotify('कम से कम 1 उत्पाद (Qty > 0) जोड़ें।', 'err');
      return;
    }
    setOrderBusy(true);
    const totalAmount = itemsPayload.reduce((s, it) => s + it.total, 0);
    const created = await createOrder({
      retailerId: activeShop.id,
      retailerName: activeShop.shopName,
      retailerPhone: activeShop.phone,
      village: activeShop.village,
      beatId: activeShop.beatId || '',
      salesmanId: activeShop.assignedSalesmanId || currentUser.id,
      salesmanName: currentUser.name,
      placedByRole: 'BILLER',
      orderSource: 'BILLER_DIRECT',
      orderSourceLabel: 'Biller Created Order',
      orderMode: 'MANUAL',
      items: itemsPayload,
      subtotal: totalAmount,
      schemeDiscount: 0,
      taxAmount: 0,
      totalAmount,
      isEmergency: false,
      orderRemarks: draftRemarks.trim() || undefined,
    });
    setOrderBusy(false);
    if (!created) {
      onNotify('ऑर्डर सबमिट करने में त्रुटि हुई।', 'err');
    } else {
      onNotify(
        `${created.orderNumber} ("Biller Created Order") सफलतापूर्वक बनाया गया व Common Packer Inbox में भेजा गया!`
      );
      setOrderBuilderOpen(false);
      setDraftItems([]);
      setDraftRemarks('');
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Search & Multi-Filter Header */}
      <div className="mi-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[var(--erp-text)]">
              दुकानदार प्रबंधन डेस्क (Shop Management &amp; Order Desk — {filteredShops.length})
            </h2>
            <p className="text-[11px] text-[var(--erp-muted)]">
              प्रोफ़ाइल, बकाया, बिल, पेमेंट, खाता समायोजन, शिकायतें, Repeat Order व नया Biller ऑर्डर
            </p>
          </div>
          {activeShop && (
            <button
              type="button"
              onClick={() => {
                setDraftItems([]);
                setDraftRemarks('');
                setOrderBuilderOpen((v) => !v);
              }}
              className="mi-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Biller Order ({activeShop.shopName})</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Shop, Owner, Mobile, Code..."
              className="mi-input pl-8 py-1.5 w-full"
            />
          </div>
          <select
            value={villageFilter}
            onChange={(e) => setVillageFilter(e.target.value)}
            className="mi-input py-1.5"
          >
            <option value="ALL">All Villages</option>
            {villages.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <select
            value={salesmanFilter}
            onChange={(e) => setSalesmanFilter(e.target.value)}
            className="mi-input py-1.5"
          >
            <option value="ALL">All Salesmen</option>
            {salesmenList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="mi-input py-1.5"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active &amp; Unlocked</option>
            <option value="DUE">Has Outstanding Due</option>
            <option value="LOCKED">Locked Accounts</option>
          </select>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Shop List */}
        <div className="lg:col-span-4 mi-card p-3 space-y-2 max-h-[680px] overflow-y-auto">
          {filteredShops.length === 0 ? (
            <p className="text-center py-8 text-[var(--erp-muted)]">कोई दुकानदार नहीं मिला।</p>
          ) : (
            filteredShops.map((r) => {
              const selected = activeShop?.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setSelectedShopId(r.id);
                    setOrderBuilderOpen(false);
                  }}
                  className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                    selected
                      ? 'border-[#13A89E] bg-[#13A89E]/10'
                      : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)]/60 hover:border-[#13A89E]/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-[var(--erp-text)] truncate">{r.shopName}</div>
                      <div className="text-[11px] text-[var(--erp-muted)] truncate">
                        {r.ownerName} · {r.village}
                      </div>
                      <div className="text-[10px] font-mono text-[var(--erp-muted)]">{r.phone}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-bold text-rose-600 tabular-nums">
                        ₹{(r.currentDue || 0).toLocaleString('en-IN')}
                      </div>
                      {(r.orderLocked || r.fullLoginLocked) && (
                        <span className="inline-block px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 text-[9px] font-bold">
                          LOCKED
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Shop 360 Workspace */}
        <div className="lg:col-span-8 space-y-4">
          {!activeShop ? (
            <div className="mi-card p-8 text-center text-[var(--erp-muted)]">
              विवरण देखने के लिए बाएँ से कोई दुकानदार चुनें।
            </div>
          ) : (
            <>
              {/* Profile Summary Card */}
              <div className="mi-card p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Store className="w-4 h-4 text-[#13A89E]" />
                      <h3 className="text-base font-bold text-[var(--erp-text)]">
                        {activeShop.shopName}
                      </h3>
                      {activeShop.retailerCode && (
                        <span className="px-2 py-0.5 rounded bg-[var(--erp-surface-2)] font-mono text-[10px]">
                          {activeShop.retailerCode}
                        </span>
                      )}
                      {canViewKyc && (
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 ${
                            activeShop.kycStatus === 'APPROVED' || activeShop.status === 'APPROVED'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                          }`}
                        >
                          <ShieldCheck className="w-3 h-3" />
                          KYC: {activeShop.kycStatus || activeShop.status}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[var(--erp-muted)] mt-1">
                      Owner: <strong>{activeShop.ownerName}</strong> · Phone:{' '}
                      <strong className="font-mono">{activeShop.phone}</strong> · Village:{' '}
                      <strong>{activeShop.village}</strong>
                      {activeShop.gstNumber ? ` · GST: ${activeShop.gstNumber}` : ''}
                    </p>
                    {activeShop.address && (
                      <p className="text-[11px] text-[var(--erp-muted)]">{activeShop.address}</p>
                    )}
                  </div>

                  <div className="text-right">
                    <div className="text-[10px] text-[var(--erp-muted)]">Current Outstanding</div>
                    <div className="text-lg font-mono font-black text-rose-600 tabular-nums">
                      ₹{(activeShop.currentDue || 0).toLocaleString('en-IN')}
                    </div>
                    {canHandleCredit && (
                      <div className="text-[10px] text-[var(--erp-muted)] font-mono">
                        Limit: ₹{(activeShop.creditLimit || 0).toLocaleString('en-IN')} ·{' '}
                        {activeShop.paymentType || 'CREDIT'}
                      </div>
                    )}
                  </div>
                </div>

                {/* Quick Shop Actions */}
                <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--erp-border)]">
                  {onOpenEditRetailer && (
                    <button
                      type="button"
                      onClick={() => onOpenEditRetailer(activeShop)}
                      className="mi-btn-outline px-3 py-1.5 text-[11px]"
                    >
                      Edit Profile
                    </button>
                  )}
                  {onOpenCreditModal && canHandleCredit && (
                    <button
                      type="button"
                      onClick={() => onOpenCreditModal(activeShop)}
                      className="mi-btn-outline px-3 py-1.5 text-[11px]"
                    >
                      Credit &amp; Terms
                    </button>
                  )}
                  {onOpenLockModal && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenLockModal(
                          activeShop,
                          activeShop.orderLocked ? 'ORDER_UNLOCK' : 'ORDER_LOCK'
                        )
                      }
                      className={`px-3 py-1.5 rounded-xl font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                        activeShop.orderLocked
                          ? 'bg-emerald-500/15 text-emerald-700'
                          : 'bg-rose-500/15 text-rose-700'
                      }`}
                    >
                      {activeShop.orderLocked ? (
                        <>
                          <Unlock className="w-3 h-3" /> Unlock Orders
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3" /> Lock Orders
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Inline Create / Repeat Order Builder */}
              {orderBuilderOpen && (
                <form
                  onSubmit={handleSubmitBillerOrder}
                  className="mi-card p-4 space-y-3 border-2 border-[#13A89E]"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-1.5">
                      <ShoppingCart className="w-4 h-4 text-[#13A89E]" />
                      <span>New Biller Created Order — {activeShop.shopName}</span>
                    </h4>
                    <button
                      type="button"
                      onClick={() => setOrderBuilderOpen(false)}
                      className="text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={draftProductSearch}
                      onChange={(e) => setDraftProductSearch(e.target.value)}
                      placeholder="Search product to add..."
                      className="mi-input py-1.5"
                    />
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) addDraftProduct(e.target.value);
                      }}
                      className="mi-input py-1.5 font-semibold"
                    >
                      <option value="">+ Select Product to Add...</option>
                      {selectableProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.company || '-'}) · Stock: {p.currentAvailableUnits ?? 0}{' '}
                          {p.unit}
                        </option>
                      ))}
                    </select>
                  </div>

                  {draftItems.length > 0 && (
                    <div className="space-y-1.5 max-h-56 overflow-y-auto">
                      {draftItems.map((it, idx) => (
                        <div
                          key={it.productId}
                          className="p-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-bold truncate">{it.productName}</div>
                            <div className="text-[10px] text-[var(--erp-muted)]">
                              1 Carton = {it.casePack} {it.unit} · Qty:{' '}
                              {it.cartons * it.casePack + it.pieces} {it.unit}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <label className="text-[10px] text-[var(--erp-muted)]">Ctn</label>
                            <input
                              type="number"
                              min={0}
                              value={it.cartons}
                              onChange={(e) =>
                                setDraftItems((prev) =>
                                  prev.map((row, rIdx) =>
                                    rIdx === idx
                                      ? { ...row, cartons: Math.max(0, Number(e.target.value) || 0) }
                                      : row
                                  )
                                )
                              }
                              className="mi-input w-14 py-1 font-mono"
                            />
                            <label className="text-[10px] text-[var(--erp-muted)]">Pcs</label>
                            <input
                              type="number"
                              min={0}
                              value={it.pieces}
                              onChange={(e) =>
                                setDraftItems((prev) =>
                                  prev.map((row, rIdx) =>
                                    rIdx === idx
                                      ? { ...row, pieces: Math.max(0, Number(e.target.value) || 0) }
                                      : row
                                  )
                                )
                              }
                              className="mi-input w-14 py-1 font-mono"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setDraftItems((prev) => prev.filter((_, rIdx) => rIdx !== idx))
                              }
                              className="p-1.5 text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <input
                    type="text"
                    value={draftRemarks}
                    onChange={(e) => setDraftRemarks(e.target.value)}
                    placeholder="Order remarks / delivery instructions..."
                    className="mi-input py-1.5 w-full"
                  />

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setOrderBuilderOpen(false)}
                      className="mi-btn-outline px-3 py-1.5"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={orderBusy || draftItems.length === 0}
                      className="mi-btn-primary px-4 py-1.5 disabled:opacity-50"
                    >
                      {orderBusy ? 'Placing...' : 'Place Biller Created Order'}
                    </button>
                  </div>
                </form>
              )}

              {/* Shop Detail Tabs */}
              <div className="mi-card p-4 space-y-3">
                <div className="flex flex-wrap gap-1.5 border-b border-[var(--erp-border)] pb-2.5">
                  {(
                    [
                      { id: 'ORDERS', label: `Orders (${shopOrders.length})`, icon: ShoppingCart },
                      { id: 'BILLS', label: `Bills (${shopBills.length})`, icon: FileText },
                      { id: 'PAYMENTS', label: `Payments (${shopPayments.length})`, icon: IndianRupee },
                      { id: 'ADJUSTMENTS', label: `Adjustments (${shopAdjustments.length})`, icon: CreditCard },
                      { id: 'COMPLAINTS', label: `Complaints (${shopComplaints.length})`, icon: AlertTriangle },
                      { id: 'DELIVERIES', label: `Deliveries (${shopDeliveries.length})`, icon: Truck },
                    ] as const
                  ).map((t) => {
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setDetailTab(t.id)}
                        className={`px-3 py-1.5 rounded-xl font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                          detailTab === t.id
                            ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                            : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{t.label}</span>
                      </button>
                    );
                  })}
                </div>

                {detailTab === 'ORDERS' && (
                  <div className="space-y-2">
                    {shopOrders.length === 0 ? (
                      <p className="text-center py-6 text-[var(--erp-muted)]">कोई ऑर्डर इतिहास नहीं।</p>
                    ) : (
                      shopOrders.map((o) => (
                        <div
                          key={o.id}
                          className="p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <div className="font-mono font-bold">
                              {o.orderNumber} {o.busyInvoiceNumber ? `· ${o.busyInvoiceNumber}` : ''}
                            </div>
                            <div className="text-[11px] text-[var(--erp-muted)]">
                              {o.createdAt.slice(0, 10)} · {o.items.length} items · {o.status} ·{' '}
                              {o.orderSourceLabel || o.placedByRole}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {o.items.length > 0 && (
                              <button
                                type="button"
                                onClick={() => handleRepeatOrder(o)}
                                className="px-2.5 py-1 rounded-lg bg-[#13A89E] text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <RefreshCw className="w-3 h-3" /> Repeat Order
                              </button>
                            )}
                            {onViewInvoice && (
                              <button
                                type="button"
                                onClick={() => onViewInvoice(o)}
                                className="mi-btn-outline px-2.5 py-1 text-[11px]"
                              >
                                Details
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {detailTab === 'BILLS' && (
                  <div className="space-y-2">
                    {shopBills.length === 0 ? (
                      <p className="text-center py-6 text-[var(--erp-muted)]">कोई स्थायी बिल नहीं।</p>
                    ) : (
                      shopBills.map((b) => (
                        <div
                          key={b.id}
                          className="p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex justify-between items-center gap-2"
                        >
                          <div>
                            <div className="font-mono font-bold text-[#13A89E]">{b.invoiceNumber}</div>
                            <div className="text-[11px] text-[var(--erp-muted)]">
                              {b.invoiceDate} · {b.orderNumber} · {b.deliveryStatus}
                            </div>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <div className="font-bold">₹{b.invoiceAmount.toLocaleString('en-IN')}</div>
                            <div className="text-[11px] text-rose-600">
                              Due: ₹{b.outstandingAmount.toLocaleString('en-IN')} ({b.paymentStatus})
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {detailTab === 'PAYMENTS' && (
                  <div className="space-y-2">
                    {shopPayments.length === 0 ? (
                      <p className="text-center py-6 text-[var(--erp-muted)]">कोई पेमेंट रिकॉर्ड नहीं।</p>
                    ) : (
                      shopPayments.map((p) => (
                        <div
                          key={p.id}
                          className="p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex justify-between items-center gap-2"
                        >
                          <div>
                            <div className="font-mono font-bold">{p.receiptNumber}</div>
                            <div className="text-[11px] text-[var(--erp-muted)]">
                              {(p.paymentDate || p.timestamp).slice(0, 10)} · {p.mode} ·{' '}
                              {p.collectorName}
                            </div>
                          </div>
                          <div className="text-right font-mono">
                            <div className="font-bold text-[#21966F]">
                              ₹{p.amount.toLocaleString('en-IN')}
                            </div>
                            <div className="text-[10px]">{p.verificationStatus || 'RECORDED'}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {detailTab === 'ADJUSTMENTS' && (
                  <div className="space-y-2">
                    {shopAdjustments.length === 0 ? (
                      <p className="text-center py-6 text-[var(--erp-muted)]">कोई खाता समायोजन नहीं।</p>
                    ) : (
                      shopAdjustments.map((a) => (
                        <div
                          key={a.id}
                          className="p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex justify-between items-center gap-2"
                        >
                          <div>
                            <div className="font-mono font-bold">
                              {a.adjustmentNumber} · {a.adjustmentType}
                            </div>
                            <div className="text-[11px] text-[var(--erp-muted)]">
                              {a.reason} · By {a.createdByName}
                            </div>
                          </div>
                          <div className="text-right font-mono">
                            <div className="font-bold">₹{a.amount.toLocaleString('en-IN')}</div>
                            <div className="text-[10px]">{a.approvalStatus}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {detailTab === 'COMPLAINTS' && (
                  <div className="space-y-2">
                    {shopComplaints.length === 0 ? (
                      <p className="text-center py-6 text-[var(--erp-muted)]">कोई शिकायत नहीं।</p>
                    ) : (
                      shopComplaints.map((c) => (
                        <div
                          key={c.id}
                          className="p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex justify-between items-center gap-2"
                        >
                          <div>
                            <div className="font-bold">{c.complaintNumber} · {c.category}</div>
                            <div className="text-[11px] text-[var(--erp-muted)]">{c.description}</div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 font-bold text-[10px]">
                            {c.status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {detailTab === 'DELIVERIES' && (
                  <div className="space-y-2">
                    {shopDeliveries.length === 0 ? (
                      <p className="text-center py-6 text-[var(--erp-muted)]">कोई डिलीवरी इतिहास नहीं।</p>
                    ) : (
                      shopDeliveries.map((o) => (
                        <div
                          key={o.id}
                          className="p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex justify-between items-center gap-2"
                        >
                          <div>
                            <div className="font-mono font-bold">
                              {o.orderNumber} {o.busyInvoiceNumber ? `· ${o.busyInvoiceNumber}` : ''}
                            </div>
                            <div className="text-[11px] text-[var(--erp-muted)]">
                              Boy: {o.deliveryBoyName || '-'} · Exp: {o.expectedDeliveryDate || '-'}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 font-bold text-[10px] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> {o.status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
