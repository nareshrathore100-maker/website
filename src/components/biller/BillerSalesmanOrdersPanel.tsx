import React, { useMemo, useState } from 'react';
import { Briefcase, Filter, Search, Store, Truck, FileText, Package, CheckCircle2, Camera } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Order } from '../../types';
import { getOrderStage16Info } from '../common/OrderLockUtils';
import { SparkKpiCard } from '../common/ErpCharts';

interface BillerSalesmanOrdersPanelProps {
  onOpenBillingModal: (order: Order) => void;
  onOpenAssignDeliveryModal: (order: Order) => void;
  onViewInvoice: (order: Order) => void;
  initialView?: 'SALESMAN' | 'SHOPKEEPER_SELF';
}

export const BillerSalesmanOrdersPanel: React.FC<BillerSalesmanOrdersPanelProps> = ({
  onOpenBillingModal,
  onOpenAssignDeliveryModal,
  onViewInvoice,
  initialView = 'SALESMAN',
}) => {
  const { orders, users } = useApp();
  const [viewMode, setViewMode] = useState<'SALESMAN' | 'SHOPKEEPER_SELF'>(initialView);
  const [selectedSalesmanId, setSelectedSalesmanId] = useState<string>('ALL');
  const [villageFilter, setVillageFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const salesmen = useMemo(() => users.filter(u => u.role === 'SALESMAN'), [users]);

  const salesmanOrders = useMemo(
    () =>
      orders.filter(
        o => o.placedByRole === 'SALESMAN' || (!o.placedByRole && o.salesmanId && o.salesmanId !== 'u-retailer')
      ),
    [orders]
  );

  const shopkeeperSelfOrders = useMemo(
    () => orders.filter(o => o.placedByRole === 'RETAILER' || o.salesmanId === 'u-retailer'),
    [orders]
  );

  const salesmanBreakdown = useMemo(() => {
    return salesmen.map(sm => {
      const list = salesmanOrders.filter(o => o.salesmanId === sm.id);
      return {
        salesman: sm,
        totalOrders: list.length,
        billPending: list.filter(o => !o.busyInvoiceNumber && o.status !== 'CANCELLED').length,
        packingPending: list.filter(o => ['PENDING_APPROVAL', 'APPROVED', 'PENDING_PACKING', 'PACKING_IN_PROGRESS'].includes(o.status)).length,
        packingCompleted: list.filter(o => o.status === 'PACKED' || Boolean(o.packedAt || o.packingCompletedAt)).length,
        readyForDelivery: list.filter(o => Boolean(o.busyInvoiceNumber) && ['BILLED_DISPATCHED', 'PACKED'].includes(o.status)).length,
        delivered: list.filter(o => o.status === 'DELIVERED').length,
      };
    });
  }, [salesmen, salesmanOrders]);

  const activeSourceList = viewMode === 'SALESMAN' ? salesmanOrders : shopkeeperSelfOrders;
  const villages = useMemo(() => Array.from(new Set(activeSourceList.map(o => o.village).filter(Boolean))), [activeSourceList]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return activeSourceList.filter(o => {
      if (viewMode === 'SALESMAN' && selectedSalesmanId !== 'ALL' && o.salesmanId !== selectedSalesmanId) return false;
      if (villageFilter !== 'ALL' && o.village !== villageFilter) return false;
      if (dateFilter && !(o.createdAt || '').startsWith(dateFilter)) return false;
      if (statusFilter === 'BILL_PENDING' && o.busyInvoiceNumber) return false;
      if (statusFilter === 'PACKING_PENDING' && !['PENDING_APPROVAL', 'APPROVED', 'PENDING_PACKING', 'PACKING_IN_PROGRESS'].includes(o.status)) return false;
      if (statusFilter === 'PACKED' && o.status !== 'PACKED' && !o.packedAt) return false;
      if (statusFilter === 'DELIVERY_READY' && !['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status)) return false;
      if (statusFilter === 'DELIVERED' && o.status !== 'DELIVERED') return false;
      if (q) {
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          o.retailerName.toLowerCase().includes(q) ||
          o.village.toLowerCase().includes(q) ||
          (o.salesmanName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activeSourceList, viewMode, selectedSalesmanId, villageFilter, dateFilter, statusFilter, searchTerm]);

  const photoOrdersCount = activeSourceList.filter(o => o.orderMode === 'PHOTO').length;
  const pendingBillCount = activeSourceList.filter(o => !o.busyInvoiceNumber && o.status !== 'CANCELLED').length;

  return (
    <div className="space-y-4 text-xs mi-animate-in">
      <div className="mi-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[var(--erp-text)]">
            Salesman-wise Order Control &amp; Shopkeeper Self Orders
          </h2>
          <p className="text-[11px] text-[var(--erp-muted)]">
            सेल्समैन द्वारा लिए गए ऑर्डर और दुकानदार सेल्फ-ऑर्डर अलग-अलग ट्रैक करें (16-Stage Pipeline)
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-[var(--erp-surface-2)] border border-[var(--erp-border)] rounded-xl font-bold">
          <button
            type="button"
            onClick={() => setViewMode('SALESMAN')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
              viewMode === 'SALESMAN' ? 'bg-[#13A89E] text-white shadow-xs' : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Salesman Orders ({salesmanOrders.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('SHOPKEEPER_SELF')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
              viewMode === 'SHOPKEEPER_SELF' ? 'bg-[#13A89E] text-white shadow-xs' : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>Shopkeeper Self ({shopkeeperSelfOrders.length})</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SparkKpiCard
          title="Salesman Orders"
          value={salesmanOrders.length}
          subtitle="Field team bookings"
          icon={<Briefcase className="w-4 h-4" />}
          tone="navy"
          onClick={() => setViewMode('SALESMAN')}
        />
        <SparkKpiCard
          title="Shopkeeper Self"
          value={shopkeeperSelfOrders.length}
          subtitle="Direct portal orders"
          icon={<Store className="w-4 h-4" />}
          tone="teal"
          onClick={() => setViewMode('SHOPKEEPER_SELF')}
        />
        <SparkKpiCard
          title="Photo Orders"
          value={photoOrdersCount}
          subtitle="Handwritten slips"
          icon={<Camera className="w-4 h-4" />}
          tone="gold"
        />
        <SparkKpiCard
          title="Bill Pending"
          value={pendingBillCount}
          subtitle="Awaiting BUSY ref"
          icon={<FileText className="w-4 h-4" />}
          tone="ocean"
          onClick={() => setStatusFilter('BILL_PENDING')}
        />
      </div>

      {viewMode === 'SALESMAN' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {salesmanBreakdown.map(row => {
            const active = selectedSalesmanId === row.salesman.id;
            return (
              <button
                key={row.salesman.id}
                type="button"
                onClick={() => setSelectedSalesmanId(active ? 'ALL' : row.salesman.id)}
                className={`text-left p-4 rounded-2xl border transition cursor-pointer space-y-2.5 ${
                  active
                    ? 'bg-gradient-to-br from-[#142B3B] to-[#203F52] text-white border-[#13A89E] shadow-md'
                    : 'mi-card mi-card-interactive'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm">{row.salesman.name}</div>
                    <div className={`text-[11px] font-mono ${active ? 'text-slate-300' : 'text-[var(--erp-muted)]'}`}>
                      {row.salesman.employeeId || row.salesman.id} · {row.salesman.phone}
                    </div>
                  </div>
                  <span className={`font-mono text-sm font-bold tabular-nums px-2 py-0.5 rounded-lg ${active ? 'bg-[#E5B86B] text-[#142B3B]' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'}`}>
                    {row.totalOrders} Orders
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px] tabular-nums">
                  <div className={`p-1.5 rounded-lg ${active ? 'bg-white/10' : 'bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'}`}>
                    <span className="block text-[10px] font-sans">Bill Pend</span>
                    <strong>{row.billPending}</strong>
                  </div>
                  <div className={`p-1.5 rounded-lg ${active ? 'bg-white/10' : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200'}`}>
                    <span className="block text-[10px] font-sans">Pack Pend</span>
                    <strong>{row.packingPending}</strong>
                  </div>
                  <div className={`p-1.5 rounded-lg ${active ? 'bg-white/10' : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'}`}>
                    <span className="block text-[10px] font-sans">Packed</span>
                    <strong>{row.packingCompleted}</strong>
                  </div>
                  <div className={`p-1.5 rounded-lg ${active ? 'bg-white/10' : 'bg-teal-50 dark:bg-teal-950/40 text-teal-900 dark:text-teal-200'}`}>
                    <span className="block text-[10px] font-sans">Del Ready</span>
                    <strong>{row.readyForDelivery}</strong>
                  </div>
                  <div className={`p-1.5 rounded-lg col-span-2 ${active ? 'bg-white/10' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'}`}>
                    <span className="block text-[10px] font-sans">Delivered</span>
                    <strong>{row.delivered}</strong>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Multi-Filters */}
      <div className="mi-card p-3.5 flex flex-wrap items-center gap-2">
        <Filter className="w-4 h-4 text-[var(--erp-muted)]" />
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="mi-input font-semibold"
        >
          <option value="ALL">All Pending / Statuses</option>
          <option value="BILL_PENDING">Bill Pending</option>
          <option value="PACKING_PENDING">Packing Pending</option>
          <option value="PACKED">Packing Completed</option>
          <option value="DELIVERY_READY">Ready / Out for Delivery</option>
          <option value="DELIVERED">Delivered</option>
        </select>
        <select
          value={villageFilter}
          onChange={e => setVillageFilter(e.target.value)}
          className="mi-input"
        >
          <option value="ALL">All Villages ({villages.length})</option>
          {villages.map(v => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFilter}
          onChange={e => setDateFilter(e.target.value)}
          className="mi-input font-mono"
        />
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[var(--erp-muted)]" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Search order no, shop, village, salesman..."
            className="mi-input w-full pl-9"
          />
        </div>
      </div>

      {/* Orders Table */}
      <div className="mi-card erp-table-wrap">
        <table className="mi-table w-full text-left">
          <thead className="text-[11px]">
            <tr>
              <th>Order &amp; Source</th>
              <th>Shopkeeper &amp; Village</th>
              <th>Stage (16-Stage)</th>
              <th>BUSY Bill / Packer</th>
              <th className="text-center">Mode</th>
              <th className="text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[var(--erp-muted)]">
                  फ़िल्टर के अनुसार कोई ऑर्डर नहीं मिला।
                </td>
              </tr>
            ) : (
              filtered.map(o => {
                const st = getOrderStage16Info(o);
                return (
                  <tr key={o.id} className="hover:bg-[var(--erp-surface-2)]/60 transition">
                    <td>
                      <div className="font-mono font-bold text-[var(--erp-text)]">{o.orderNumber}</div>
                      <div className="text-[11px] text-[var(--erp-muted)]">
                        {viewMode === 'SALESMAN' ? o.salesmanName : 'Shopkeeper Direct'} · {o.createdAt?.slice(0, 10)}
                      </div>
                    </td>
                    <td>
                      <div className="font-bold text-[var(--erp-text)]">{o.retailerName}</div>
                      <div className="text-[11px] text-[var(--erp-muted)]">{o.village}</div>
                    </td>
                    <td>
                      <span className={`inline-block px-2 py-0.5 rounded border text-[11px] font-bold ${st.colorClass}`}>
                        {st.label}
                      </span>
                    </td>
                    <td className="text-[11px] font-mono">
                      <div className="text-[var(--erp-text)] font-semibold">Bill: {o.busyInvoiceNumber || 'Pending'}</div>
                      <div className="text-[var(--erp-muted)]">
                        Packer: {o.packerName || (o.workflowMode === 'DIRECT_SELF_PACKING' || o.selfPackingByName ? `Self (${o.selfPackingByName || 'Biller'})` : 'Not Packed')}
                      </div>
                    </td>
                    <td className="text-center font-mono font-bold">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] ${
                          o.orderMode === 'PHOTO'
                            ? 'bg-[#E5B86B]/25 text-[#142B3B] dark:text-[#E5B86B] border border-[#E5B86B]/50'
                            : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)]'
                        }`}
                      >
                        {o.orderMode === 'PHOTO' ? `PHOTO (${o.photoPages?.length || 0}p)` : `MANUAL (${o.items.length})`}
                      </span>
                    </td>
                    <td className="text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {!o.busyInvoiceNumber && o.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            onClick={() => onOpenBillingModal(o)}
                            className="px-2.5 py-1 rounded-lg bg-[#E5B86B] hover:bg-[#d8a755] text-[#142B3B] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <FileText className="w-3 h-3" /> BUSY Bill
                          </button>
                        )}
                        {o.busyInvoiceNumber && !o.deliveryBoyId && o.status !== 'DELIVERED' && (
                          <button
                            type="button"
                            onClick={() => onOpenAssignDeliveryModal(o)}
                            className="mi-btn-primary px-2.5 py-1 text-xs inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Truck className="w-3 h-3" /> Assign
                          </button>
                        )}
                        {o.busyInvoiceNumber && (
                          <button
                            type="button"
                            onClick={() => onViewInvoice(o)}
                            className="mi-btn-outline px-2.5 py-1 text-xs inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <Package className="w-3 h-3" /> Slip
                          </button>
                        )}
                        {o.status === 'DELIVERED' && <CheckCircle2 className="w-4 h-4 text-[#21966F]" />}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
