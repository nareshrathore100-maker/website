import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  RotateCcw,
  Package,
  FileText,
  Truck,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  Camera,
  Download,
  Printer,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Edit3,
  Undo2,
  Eye,
  Clock,
  Play,
  Pause,
  Flag,
  Check,
  SlidersHorizontal,
  History,
  X,
} from 'lucide-react';
import jsPDF from 'jspdf';
import { useApp } from '../../context/AppContext';
import { t, tx } from '../../utils/i18n';
import {
  Order,
  BillRegisterEntry,
  BillerWorkflowSectionId,
  OrderPrimaryWorkflowStage,
  OrderSourceFilter,
  OrderIssueHoldType,
  BillerWorkflowOrderRow,
  BillerWorkflowQueryResponse,
} from '../../types';

export type WorkflowSectionId = BillerWorkflowSectionId;

interface BillerOrderWorkflowBoardProps {
  initialSection?: WorkflowSectionId;
  initialSourceFilter?: OrderSourceFilter;
  onOpenBillingModal: (order: Order) => void;
  onOpenSelfPackModal: (order: Order) => void;
  onOpenModifyOrder: (order: Order) => void;
  onOpenAssignDelivery: (order: Order) => void;
  onViewInvoice: (order: Order) => void;
  onViewPhoto: (order: Order) => void;
  onViewProof: (order: Order) => void;
  onOpenCollectionDesk?: () => void;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

const FILTER_STORAGE_KEY = 'monika_biller_workflow_filters_v2';

interface PersistedFilters {
  source: OrderSourceFilter;
  dateScope: 'TODAY_ACTIVE' | 'HISTORY' | 'ALL';
  exactDate: string;
  dateFrom: string;
  dateTo: string;
  search: string;
  village: string;
  salesmanId: string;
  packerId: string;
  deliveryBoyId: string;
  workflowStatus: string;
  paymentStatus: string;
  sort: 'NEWEST' | 'OLDEST' | 'PRIORITY' | 'AMOUNT_DESC' | 'AMOUNT_ASC';
  pageSize: 25 | 50 | 100;
}

const DEFAULT_FILTERS: PersistedFilters = {
  source: 'ALL',
  dateScope: 'TODAY_ACTIVE',
  exactDate: '',
  dateFrom: '',
  dateTo: '',
  search: '',
  village: 'ALL',
  salesmanId: 'ALL',
  packerId: 'ALL',
  deliveryBoyId: 'ALL',
  workflowStatus: 'ALL',
  paymentStatus: 'ALL',
  sort: 'NEWEST',
  pageSize: 25,
};

function loadPersistedFilters(): PersistedFilters {
  try {
    const raw = sessionStorage.getItem(FILTER_STORAGE_KEY);
    if (!raw) return DEFAULT_FILTERS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_FILTERS, ...parsed };
  } catch {
    return DEFAULT_FILTERS;
  }
}

const STAGE_META: Record<
  BillerWorkflowSectionId,
  { label: string; shortLabel: string; description: string; tone: 'neutral' | 'sky' | 'amber' | 'teal' | 'emerald' | 'rose' }
> = {
  NEW_PENDING: {
    label: '1. New / Pending Orders',
    shortLabel: 'New Orders',
    description: 'Newly received Shopkeeper, Salesman & Biller orders not yet started by any Packer.',
    tone: 'neutral',
  },
  PACKING_IN_PROGRESS: {
    label: '2. Packing In Progress',
    shortLabel: 'Packing In Progress',
    description: 'Orders whose packing has actively started. Completed packing never appears here.',
    tone: 'sky',
  },
  PACKED_BILL_PENDING: {
    label: '3. Packed – Bill Pending',
    shortLabel: 'Packed – Bill Pending',
    description: 'Fully packed orders awaiting BUSY billing.',
    tone: 'amber',
  },
  BILLING_IN_PROGRESS: {
    label: '4. Billing In Progress',
    shortLabel: 'Billing Pending',
    description: 'Orders currently being processed for BUSY bill generation.',
    tone: 'amber',
  },
  READY_FOR_DELIVERY: {
    label: '5. Bills Generated – Ready for Delivery',
    shortLabel: 'Ready for Delivery',
    description: 'BUSY bill generated; Delivery Boy not yet assigned.',
    tone: 'teal',
  },
  DELIVERY_ASSIGNED: {
    label: '6. Delivery Assigned',
    shortLabel: 'Delivery Assigned',
    description: 'Assigned to Delivery Boy with route stop order; not yet out for delivery.',
    tone: 'sky',
  },
  OUT_FOR_DELIVERY: {
    label: '7. Out for Delivery',
    shortLabel: 'Out for Delivery',
    description: 'Orders currently out on active delivery routes.',
    tone: 'sky',
  },
  DELIVERED_COMPLETED: {
    label: '8. Delivered / Completed',
    shortLabel: 'Delivered / Completed',
    description: 'Successfully delivered and completed orders, kept strictly separate from active queues.',
    tone: 'emerald',
  },
  ISSUES_HOLD: {
    label: '9. Issues / Hold / Exceptions',
    shortLabel: 'Issues / Hold',
    description: 'Blocked orders with packing, stock, billing, delivery, or verification issues. Resolving returns order to its exact stage.',
    tone: 'rose',
  },
  CANCELLED_RETURNED: {
    label: '10. Cancelled / Returned',
    shortLabel: 'Cancelled / Returned',
    description: 'Permanent searchable history of cancelled and returned orders.',
    tone: 'rose',
  },
  PAYMENT_PENDING_VERIFICATION: {
    label: '11. Payment Pending Verification',
    shortLabel: 'Payment Pending',
    description: 'Cash handovers, online/UPI transfers, and cheques awaiting verification or clearance.',
    tone: 'amber',
  },
  PENDING_DISCUSSIONS: {
    label: '12. Pending Discussions',
    shortLabel: 'Pending Discussions',
    description: 'Unresolved order discussions requiring follow-up; solved threads move to Discussion History.',
    tone: 'neutral',
  },
  ALL_ORDERS: {
    label: 'All Orders (Searchable Overview)',
    shortLabel: 'All Orders',
    description: 'Searchable overview across all workflow stages with clear stage badges.',
    tone: 'neutral',
  },
};

const SOURCE_LABELS: Record<'SHOPKEEPER' | 'SALESMAN' | 'BILLER', string> = {
  SHOPKEEPER: 'Shopkeeper Self',
  SALESMAN: 'Salesman Order',
  BILLER: 'Biller Created',
};

const ISSUE_TYPE_OPTIONS: Array<{ value: OrderIssueHoldType; label: string }> = [
  { value: 'PACKING_PROBLEM', label: 'Packing Problem / Hold' },
  { value: 'PRODUCT_UNAVAILABLE', label: 'Product Unavailable / Out of Stock' },
  { value: 'QUANTITY_MISMATCH', label: 'Quantity Mismatch / Clarification' },
  { value: 'BILLING_ERROR', label: 'Billing Error / BUSY Amendment' },
  { value: 'DELIVERY_FAILURE', label: 'Delivery Failure / Shop Closed' },
  { value: 'SHORT_PARTIAL_DELIVERY', label: 'Short / Partial Delivery' },
  { value: 'PAYMENT_VERIFICATION_ISSUE', label: 'Payment Verification Issue' },
  { value: 'DISPUTE', label: 'Shopkeeper / Staff Dispute' },
  { value: 'OTHER', label: 'Other Blocking Exception' },
];

const RESTORE_STAGE_OPTIONS: Array<{ value: OrderPrimaryWorkflowStage; label: string }> = [
  { value: 'NEW_PENDING', label: 'New / Pending Orders' },
  { value: 'PACKING_IN_PROGRESS', label: 'Packing In Progress' },
  { value: 'PACKED_BILL_PENDING', label: 'Packed – Bill Pending' },
  { value: 'BILLING_IN_PROGRESS', label: 'Billing In Progress' },
  { value: 'READY_FOR_DELIVERY', label: 'Bills Generated – Ready for Delivery' },
  { value: 'DELIVERY_ASSIGNED', label: 'Delivery Assigned' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { value: 'DELIVERED_COMPLETED', label: 'Delivered / Completed' },
  { value: 'CANCELLED_RETURNED', label: 'Cancelled / Returned' },
];

function formatShortDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDuration(mins: number): string {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h < 24) return `${h}h ${m}m`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}

function getStageBadgeClass(stage: OrderPrimaryWorkflowStage): string {
  switch (stage) {
    case 'DELIVERED_COMPLETED':
      return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25';
    case 'ISSUES_HOLD':
    case 'CANCELLED_RETURNED':
      return 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/25';
    case 'PACKED_BILL_PENDING':
    case 'BILLING_IN_PROGRESS':
      return 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/25';
    case 'READY_FOR_DELIVERY':
      return 'bg-teal-500/12 text-teal-800 dark:text-teal-300 border border-teal-500/25';
    case 'PACKING_IN_PROGRESS':
    case 'DELIVERY_ASSIGNED':
    case 'OUT_FOR_DELIVERY':
      return 'bg-sky-500/12 text-sky-800 dark:text-sky-300 border border-sky-500/25';
    case 'NEW_PENDING':
    default:
      return 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border border-[var(--erp-border)]';
  }
}

export const BillerOrderWorkflowBoard: React.FC<BillerOrderWorkflowBoardProps> = ({
  initialSection = 'NEW_PENDING',
  initialSourceFilter,
  onOpenBillingModal,
  onOpenSelfPackModal,
  onOpenModifyOrder,
  onOpenAssignDelivery,
  onViewInvoice,
  onViewPhoto,
  onViewProof,
  onOpenCollectionDesk,
  onNotify,
}) => {
  const {
    orders,
    users,
    billRegister,
    companySettings,
    currentUser,
    language,
    approveOrder,
    rejectOrder,
    reassignStuckPacker,
    returnOrderForPacking,
    bulkAssignDeliveryOrders,
    openOrderDiscussionWithTargets,
    fetchBillerWorkflowQueue,
    startOrderBilling,
    cancelOrderBilling,
    flagOrderIssueHold,
    resolveOrderIssueHold,
  } = useApp();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [activeSection, setActiveSection] = useState<WorkflowSectionId>(initialSection);
  const [filters, setFilters] = useState<PersistedFilters>(() => {
    const saved = loadPersistedFilters();
    return initialSourceFilter ? { ...saved, source: initialSourceFilter } : saved;
  });
  const [page, setPage] = useState<number>(1);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(false);
  const [showBillRegisterView, setShowBillRegisterView] = useState<boolean>(false);
  const [discussionViewMode, setDiscussionViewMode] = useState<'PENDING' | 'HISTORY'>('PENDING');

  const [data, setData] = useState<BillerWorkflowQueryResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState<number>(0);

  // Sync sidebar navigation changes
  useEffect(() => {
    setActiveSection(initialSection);
    setShowBillRegisterView(false);
    setPage(1);
  }, [initialSection]);

  useEffect(() => {
    if (initialSourceFilter) {
      setFilters((prev) => ({ ...prev, source: initialSourceFilter }));
      setPage(1);
    }
  }, [initialSourceFilter]);

  // Persist filters across navigation inside Biller module
  useEffect(() => {
    try {
      sessionStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(filters));
    } catch {
      // ignore storage issues
    }
  }, [filters]);

  // Debounced search value for crisp 100+ order performance
  const [debouncedSearch, setDebouncedSearch] = useState(filters.search);
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(filters.search), 180);
    return () => clearTimeout(t);
  }, [filters.search]);

  const loadWorkflowData = useCallback(async () => {
    setLoading(true);
    const resp = await fetchBillerWorkflowQueue({
      section: activeSection,
      source: filters.source,
      dateScope: filters.dateScope,
      exactDate: filters.exactDate || undefined,
      dateFrom: filters.dateFrom || undefined,
      dateTo: filters.dateTo || undefined,
      search: debouncedSearch.trim() || undefined,
      village: filters.village,
      salesmanId: filters.salesmanId,
      packerId: filters.packerId,
      deliveryBoyId: filters.deliveryBoyId,
      workflowStatus: activeSection === 'ALL_ORDERS' ? filters.workflowStatus : 'ALL',
      paymentStatus: filters.paymentStatus,
      sort: filters.sort,
      page,
      pageSize: filters.pageSize,
    });
    if (resp) setData(resp);
    setLoading(false);
  }, [
    fetchBillerWorkflowQueue,
    activeSection,
    filters.source,
    filters.dateScope,
    filters.exactDate,
    filters.dateFrom,
    filters.dateTo,
    debouncedSearch,
    filters.village,
    filters.salesmanId,
    filters.packerId,
    filters.deliveryBoyId,
    filters.workflowStatus,
    filters.paymentStatus,
    filters.sort,
    page,
    filters.pageSize,
  ]);

  // Re-fetch when query params change or global orders mutate (after billing/assign/modify/etc.)
  const ordersFingerprint = useMemo(
    () =>
      `${orders.length}:${orders
        .slice(0, 15)
        .map((o) => `${o.id}-${o.status}-${o.busyInvoiceNumber || ''}-${o.deliveryBoyId || ''}-${o.updatedAt || ''}`)
        .join('|')}`,
    [orders]
  );

  useEffect(() => {
    loadWorkflowData();
  }, [loadWorkflowData, ordersFingerprint, refreshTick]);

  // Expandable packed breakdown rows
  const [expandedPackedId, setExpandedPackedId] = useState<string | null>(null);

  // Return for Packing modal
  const [returnTargetOrder, setReturnTargetOrder] = useState<Order | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [returnBusy, setReturnBusy] = useState(false);

  // Reassign Stuck Packer modal
  const [reassignTargetOrder, setReassignTargetOrder] = useState<Order | null>(null);
  const [reassignPackerId, setReassignPackerId] = useState('');
  const [reassignReason, setReassignReason] = useState('');
  const [reassignBusy, setReassignBusy] = useState(false);

  // Reject Order modal
  const [rejectTargetOrder, setRejectTargetOrder] = useState<Order | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Flag Issue / Hold modal
  const [flagTargetOrder, setFlagTargetOrder] = useState<BillerWorkflowOrderRow | null>(null);
  const [flagIssueType, setFlagIssueType] = useState<OrderIssueHoldType>('PACKING_PROBLEM');
  const [flagReason, setFlagReason] = useState('');
  const [flagActionRequired, setFlagActionRequired] = useState('');
  const [flagRespEmployeeId, setFlagRespEmployeeId] = useState('');
  const [flagBusy, setFlagBusy] = useState(false);

  // Resolve Issue / Hold modal
  const [resolveTargetOrder, setResolveTargetOrder] = useState<BillerWorkflowOrderRow | null>(null);
  const [resolveTargetStage, setResolveTargetStage] = useState<OrderPrimaryWorkflowStage>('PACKED_BILL_PENDING');
  const [resolveNote, setResolveNote] = useState('');
  const [resolveReassignBoyId, setResolveReassignBoyId] = useState('');
  const [resolveBusy, setResolveBusy] = useState(false);

  // Multi-shop sequenced delivery assignment inside READY_FOR_DELIVERY
  const [selectedReadyIds, setSelectedReadyIds] = useState<string[]>([]);
  const [seqDeliveryBoyId, setSeqDeliveryBoyId] = useState('');
  const [seqExpectedDate, setSeqExpectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [seqNote, setSeqNote] = useState('');
  const [seqBusy, setSeqBusy] = useState(false);

  // Desktop keyboard productivity shortcuts: "/" focuses search, "Escape" closes active modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFlagTargetOrder(null);
        setResolveTargetOrder(null);
        setReturnTargetOrder(null);
        setReassignTargetOrder(null);
        setRejectTargetOrder(null);
        return;
      }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Permissions
  const bp = currentUser.billerPermissions;
  const isAdmin = currentUser.role === 'ADMIN' || currentUser.role === 'SUPER_ADMIN';
  const hasPerm = (k: keyof NonNullable<typeof bp>, fallback = true) =>
    isAdmin ? true : bp && bp[k] !== undefined ? Boolean(bp[k]) : fallback;

  const canDirectBilling = hasPerm('directBilling', true);
  const canSelfPack =
    hasPerm('selfPacking', true) &&
    companySettings.billingPackingSettings?.selfPackingEnabled !== false &&
    companySettings.billingPackingSettings?.packerMode !== 'PACKER_ONLY';
  const canAssignDelivery =
    hasPerm('deliveryAssignment', true) &&
    companySettings.rolePermissions?.billerCanAssignDelivery !== false;
  const canReassignStuckPacker = hasPerm('reassignStuckPacking', false);

  const staffOptions = useMemo(
    () =>
      users
        .filter((u) => !u.isDisabled && !u.isBlocked && u.role !== 'RETAILER')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [users]
  );
  const packersList = useMemo(
    () => data?.filterOptions.packers || users.filter((u) => u.role === 'PACKER' && !u.isDisabled).map((u) => ({ id: u.id, name: u.name })),
    [data, users]
  );
  const salesmenList = useMemo(
    () => data?.filterOptions.salesmen || users.filter((u) => u.role === 'SALESMAN' && !u.isDisabled).map((u) => ({ id: u.id, name: u.name })),
    [data, users]
  );
  const deliveryBoys = useMemo(
    () => data?.filterOptions.deliveryBoys || users.filter((u) => u.role === 'DELIVERY_BOY' && !u.isDisabled).map((u) => ({ id: u.id, name: u.name })),
    [data, users]
  );
  const villages = data?.filterOptions.villages || [];

  const counts = data?.counts;

  const updateFilter = <K extends keyof PersistedFilters>(key: K, value: PersistedFilters[K]) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  };

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (filters.source !== 'ALL') n++;
    if (filters.exactDate) n++;
    if (filters.dateFrom || filters.dateTo) n++;
    if (filters.village !== 'ALL') n++;
    if (filters.salesmanId !== 'ALL') n++;
    if (filters.packerId !== 'ALL') n++;
    if (filters.deliveryBoyId !== 'ALL') n++;
    if (filters.workflowStatus !== 'ALL') n++;
    if (filters.paymentStatus !== 'ALL') n++;
    if (filters.search.trim()) n++;
    return n;
  }, [filters]);

  const switchSection = (sec: WorkflowSectionId) => {
    setActiveSection(sec);
    setShowBillRegisterView(false);
    setPage(1);
    setSelectedReadyIds([]);
  };

  // Top 10 KPI Summary Cards (clicking opens exact workflow section)
  const kpiCards: Array<{
    id: WorkflowSectionId;
    label: string;
    value: number;
    sub: string;
    accentText: string;
  }> = [
    {
      id: 'NEW_PENDING',
      label: 'New Orders',
      value: counts?.NEW_PENDING ?? 0,
      sub: 'Awaiting packing',
      accentText: 'text-[var(--erp-text)]',
    },
    {
      id: 'PACKING_IN_PROGRESS',
      label: 'Packing In Progress',
      value: counts?.PACKING_IN_PROGRESS ?? 0,
      sub: 'Packer active',
      accentText: 'text-sky-700 dark:text-sky-300',
    },
    {
      id: 'PACKED_BILL_PENDING',
      label: 'Packed – Bill Pending',
      value: counts?.PACKED_BILL_PENDING ?? 0,
      sub: 'Ready to bill',
      accentText: 'text-amber-700 dark:text-amber-300',
    },
    {
      id: 'BILLING_IN_PROGRESS',
      label: 'Billing Pending',
      value: counts?.BILLING_IN_PROGRESS ?? 0,
      sub: 'Billing in progress',
      accentText: 'text-amber-700 dark:text-amber-300',
    },
    {
      id: 'READY_FOR_DELIVERY',
      label: 'Ready for Delivery',
      value: counts?.READY_FOR_DELIVERY ?? 0,
      sub: 'Billed, unassigned',
      accentText: 'text-teal-700 dark:text-teal-300',
    },
    {
      id: 'DELIVERY_ASSIGNED',
      label: 'Delivery Assigned',
      value: counts?.DELIVERY_ASSIGNED ?? 0,
      sub: 'Awaiting dispatch',
      accentText: 'text-sky-700 dark:text-sky-300',
    },
    {
      id: 'OUT_FOR_DELIVERY',
      label: 'Out for Delivery',
      value: counts?.OUT_FOR_DELIVERY ?? 0,
      sub: 'On delivery route',
      accentText: 'text-sky-700 dark:text-sky-300',
    },
    {
      id: 'DELIVERED_COMPLETED',
      label: 'Delivered Today',
      value: counts?.deliveredToday ?? 0,
      sub: `${counts?.deliveredTotal ?? 0} total completed`,
      accentText: 'text-emerald-700 dark:text-emerald-300',
    },
    {
      id: 'ISSUES_HOLD',
      label: 'Issues / Hold',
      value: counts?.ISSUES_HOLD ?? 0,
      sub: 'Action required',
      accentText: 'text-rose-700 dark:text-rose-300',
    },
    {
      id: 'PAYMENT_PENDING_VERIFICATION',
      label: 'Payment Pending',
      value: counts?.PAYMENT_PENDING_VERIFICATION ?? 0,
      sub: 'Verification queue',
      accentText: 'text-amber-700 dark:text-amber-300',
    },
  ];

  // Filtered Permanent Bill Register (accessible inside READY_FOR_DELIVERY)
  const filteredBillRegister = useMemo(() => {
    if (!showBillRegisterView) return [];
    const q = filters.search.trim().toLowerCase();
    return billRegister.filter((b) => {
      if (filters.exactDate && b.invoiceDate !== filters.exactDate) return false;
      if (filters.dateFrom && b.invoiceDate < filters.dateFrom) return false;
      if (filters.dateTo && b.invoiceDate > filters.dateTo) return false;
      if (filters.village !== 'ALL' && b.village !== filters.village) return false;
      if (filters.salesmanId !== 'ALL' && b.salesmanId !== filters.salesmanId) return false;
      if (filters.packerId !== 'ALL' && b.packerId !== filters.packerId) return false;
      if (q) {
        const hay = `${b.invoiceNumber} ${b.orderNumber} ${b.shopName} ${b.village} ${b.salesmanName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [showBillRegisterView, billRegister, filters]);

  const exportBillPdf = (bill: BillRegisterEntry) => {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const order = orders.find((o) => o.id === bill.orderId);
    doc.setFontSize(15);
    doc.text(companySettings.companyName || 'Monika Industries ERP', 14, 18);
    doc.setFontSize(11);
    doc.text(`BUSY Bill Register Copy: ${bill.invoiceNumber}`, 14, 26);
    doc.setFontSize(9.5);
    doc.text(`Order No: ${bill.orderNumber}   |   Invoice Date: ${bill.invoiceDate}`, 14, 33);
    doc.text(`Shopkeeper: ${bill.shopName} (${bill.village})`, 14, 39);
    doc.text(
      `Source: ${bill.orderSource}   |   Packer: ${bill.packerName || '-'}   |   Biller: ${bill.billerName || '-'}`,
      14,
      45
    );
    doc.text(
      `Bill Amount: Rs.${bill.invoiceAmount.toLocaleString('en-IN')}   |   Outstanding: Rs.${bill.outstandingAmount.toLocaleString('en-IN')}   |   Status: ${bill.paymentStatus}`,
      14,
      51
    );
    let y = 60;
    if (order && order.items.length > 0) {
      doc.setFontSize(9);
      doc.text('#   Item Name                                  Qty          Rate         Total', 14, y);
      y += 5;
      order.items.forEach((it, idx) => {
        if (y > 275) {
          doc.addPage();
          y = 20;
        }
        const qty = it.packedQuantity ?? it.quantity;
        const line = `${String(idx + 1).padEnd(3)} ${it.productName.slice(0, 38).padEnd(40)} ${String(qty).padStart(5)} ${it.unit.slice(0, 6).padEnd(7)} ${String(it.rate || 0).padStart(7)} ${String(it.total || 0).padStart(9)}`;
        doc.text(line, 14, y);
        y += 5;
      });
    }
    doc.save(`${bill.invoiceNumber || bill.orderNumber}.pdf`);
  };

  // Multi-shop sequence controls
  const moveSelectedSequence = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= selectedReadyIds.length) return;
    setSelectedReadyIds((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleAssignSequencedRoute = async () => {
    if (selectedReadyIds.length === 0) {
      onNotify('Select at least 1 Ready-for-Delivery order first.', 'err');
      return;
    }
    const targetBoy = seqDeliveryBoyId || deliveryBoys[0]?.id;
    if (!targetBoy) {
      onNotify('Please select an active Delivery Boy.', 'err');
      return;
    }
    setSeqBusy(true);
    const res = await bulkAssignDeliveryOrders({
      orderIds: selectedReadyIds,
      deliveryBoyId: targetBoy,
      expectedDeliveryDate: seqExpectedDate,
      priority: 'NORMAL',
      collectionInstruction: 'COLLECT_FULL',
      reason: seqNote.trim() || 'Sequenced route dispatch by Biller',
      sequences: selectedReadyIds.map((id, idx) => ({ orderId: id, sequence: idx + 1 })),
    });
    setSeqBusy(false);
    if (!res.success) {
      onNotify(res.error || 'Delivery assignment failed', 'err');
    } else {
      onNotify(
        `${res.assignedCount || selectedReadyIds.length} orders assigned (#1–#${selectedReadyIds.length}) and moved to Delivery Assigned.`
      );
      setSelectedReadyIds([]);
      setSeqNote('');
      setRefreshTick((t) => t + 1);
    }
  };

  const handleOpenDiscuss = async (orderId: string, orderNumber: string) => {
    const res = await openOrderDiscussionWithTargets(orderId, {
      targetRoles: ['ADMIN', 'PACKER', 'SALESMAN', 'DELIVERY_BOY'],
    });
    if (!res.success) onNotify(res.error || 'Could not open order discussion', 'err');
    else onNotify(`Discussion opened for ${orderNumber}.`);
  };

  const handleStartBilling = async (o: BillerWorkflowOrderRow) => {
    if (actionBusyId) return;
    setActionBusyId(o.id);
    const res = await startOrderBilling(o.id);
    setActionBusyId(null);
    if (!res.success) {
      onNotify(res.error || 'Could not start billing', 'err');
      return;
    }
    onNotify(`${o.orderNumber} moved to Billing In Progress.`);
    setRefreshTick((t) => t + 1);
    onOpenBillingModal(o);
  };

  const handlePauseBilling = async (o: BillerWorkflowOrderRow) => {
    if (actionBusyId) return;
    setActionBusyId(o.id);
    const res = await cancelOrderBilling(o.id, 'Returned to Packed – Bill Pending');
    setActionBusyId(null);
    if (!res.success) {
      onNotify(res.error || 'Could not pause billing', 'err');
      return;
    }
    onNotify(`${o.orderNumber} returned to Packed – Bill Pending.`);
    setRefreshTick((t) => t + 1);
  };

  const openFlagIssueModal = (o: BillerWorkflowOrderRow) => {
    setFlagTargetOrder(o);
    setFlagIssueType(
      o.primaryWorkflowStage === 'PACKING_IN_PROGRESS' || o.primaryWorkflowStage === 'PACKED_BILL_PENDING'
        ? 'PACKING_PROBLEM'
        : o.primaryWorkflowStage === 'BILLING_IN_PROGRESS' || o.primaryWorkflowStage === 'READY_FOR_DELIVERY'
        ? 'BILLING_ERROR'
        : o.primaryWorkflowStage === 'DELIVERY_ASSIGNED' || o.primaryWorkflowStage === 'OUT_FOR_DELIVERY'
        ? 'DELIVERY_FAILURE'
        : 'OTHER'
    );
    setFlagReason('');
    setFlagActionRequired('');
    setFlagRespEmployeeId('');
  };

  const openResolveIssueModal = (o: BillerWorkflowOrderRow) => {
    setResolveTargetOrder(o);
    const prev = o.issueSummary?.previousWorkflowStage || o.issueHoldState?.previousWorkflowStage || 'NEW_PENDING';
    setResolveTargetStage(prev === 'ISSUES_HOLD' ? 'NEW_PENDING' : prev);
    setResolveNote('');
    setResolveReassignBoyId(o.deliveryBoyId || '');
  };

  // Stage-specific action buttons ONLY (clean, single-line, zero irrelevant clutter)
  const renderStageActions = (o: BillerWorkflowOrderRow) => {
    const stage = o.primaryWorkflowStage;
    const busy = actionBusyId === o.id;
    const btnSecondary =
      'px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] hover:border-[#13A89E] text-[var(--erp-text)] font-semibold text-[11px] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 transition';
    const btnPrimary =
      'px-2.5 py-1.5 rounded-lg bg-[#142B3B] hover:bg-[#1e3d52] dark:bg-[#13A89E] dark:hover:bg-[#0f8f86] text-white font-semibold text-[11px] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 transition';
    const btnWarn =
      'px-2.5 py-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 font-semibold text-[11px] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 transition';
    const btnDanger =
      'px-2.5 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-semibold text-[11px] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 transition';

    return (
      <div className="flex flex-wrap items-center gap-1.5 justify-end">
        {/* Stage 1: NEW_PENDING */}
        {stage === 'NEW_PENDING' && (
          <>
            {o.status === 'PENDING_APPROVAL' && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setActionBusyId(o.id);
                    try {
                      await approveOrder(o.id);
                      onNotify(`${o.orderNumber} approved for packing.`);
                      setRefreshTick((t) => t + 1);
                    } catch (err) {
                      onNotify(err instanceof Error ? err.message : 'Approval failed', 'err');
                    } finally {
                      setActionBusyId(null);
                    }
                  }}
                  className={btnPrimary}
                >
                  <Check className="w-3 h-3" /> Approve
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRejectTargetOrder(o);
                    setRejectReason('');
                  }}
                  className={btnDanger}
                >
                  Reject
                </button>
              </>
            )}
            {canSelfPack && canDirectBilling && (
              <button type="button" onClick={() => onOpenSelfPackModal(o)} className={btnPrimary}>
                <Package className="w-3 h-3" /> Self Pack
              </button>
            )}
            <button type="button" onClick={() => onOpenModifyOrder(o)} className={btnSecondary}>
              <Edit3 className="w-3 h-3" /> Modify
            </button>
            {o.orderMode === 'PHOTO' && (
              <button type="button" onClick={() => onViewPhoto(o)} className={btnSecondary}>
                <Camera className="w-3 h-3" /> Photo
              </button>
            )}
            <button type="button" onClick={() => openFlagIssueModal(o)} className={btnWarn}>
              <Flag className="w-3 h-3" /> Hold
            </button>
            <button type="button" onClick={() => handleOpenDiscuss(o.id, o.orderNumber)} className={btnSecondary}>
              <MessageSquare className="w-3 h-3" /> Discuss
            </button>
            <button type="button" onClick={() => onViewInvoice(o)} className={btnSecondary}>
              <Eye className="w-3 h-3" /> View
            </button>
          </>
        )}

        {/* Stage 2: PACKING_IN_PROGRESS */}
        {stage === 'PACKING_IN_PROGRESS' && (
          <>
            {canReassignStuckPacker && (
              <button
                type="button"
                onClick={() => {
                  setReassignTargetOrder(o);
                  setReassignPackerId(packersList[0]?.id || '');
                  setReassignReason('');
                }}
                className={btnWarn}
              >
                <RefreshCw className="w-3 h-3" /> Reassign Packer
              </button>
            )}
            {o.orderMode === 'PHOTO' && (
              <button type="button" onClick={() => onViewPhoto(o)} className={btnSecondary}>
                <Camera className="w-3 h-3" /> Photo
              </button>
            )}
            <button type="button" onClick={() => openFlagIssueModal(o)} className={btnWarn}>
              <Flag className="w-3 h-3" /> Flag Issue
            </button>
            <button type="button" onClick={() => handleOpenDiscuss(o.id, o.orderNumber)} className={btnSecondary}>
              <MessageSquare className="w-3 h-3" /> Discuss
            </button>
            <button type="button" onClick={() => onViewInvoice(o)} className={btnPrimary}>
              <Eye className="w-3 h-3" /> View Progress
            </button>
          </>
        )}

        {/* Stage 3: PACKED_BILL_PENDING */}
        {stage === 'PACKED_BILL_PENDING' && (
          <>
            <button
              type="button"
              disabled={!canDirectBilling || busy}
              onClick={() => handleStartBilling(o)}
              className={btnPrimary}
            >
              <Play className="w-3 h-3" /> Start Billing
            </button>
            <button
              type="button"
              disabled={!canDirectBilling}
              onClick={() => onOpenBillingModal(o)}
              className={btnWarn}
            >
              <FileText className="w-3 h-3" /> Generate Bill
            </button>
            <button
              type="button"
              onClick={() => {
                setReturnTargetOrder(o);
                setReturnReason('');
              }}
              className={btnDanger}
            >
              <Undo2 className="w-3 h-3" /> Return Packing
            </button>
            <button type="button" onClick={() => openFlagIssueModal(o)} className={btnSecondary}>
              <Flag className="w-3 h-3" /> Hold
            </button>
            <button type="button" onClick={() => onViewInvoice(o)} className={btnSecondary}>
              <Eye className="w-3 h-3" /> View
            </button>
          </>
        )}

        {/* Stage 4: BILLING_IN_PROGRESS */}
        {stage === 'BILLING_IN_PROGRESS' && (
          <>
            <button
              type="button"
              disabled={!canDirectBilling}
              onClick={() => onOpenBillingModal(o)}
              className={btnPrimary}
            >
              <FileText className="w-3 h-3" /> Complete Bill
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handlePauseBilling(o)}
              className={btnSecondary}
            >
              <Pause className="w-3 h-3" /> Pause
            </button>
            <button type="button" onClick={() => openFlagIssueModal(o)} className={btnWarn}>
              <Flag className="w-3 h-3" /> Flag Issue
            </button>
            <button type="button" onClick={() => onViewInvoice(o)} className={btnSecondary}>
              <Eye className="w-3 h-3" /> View
            </button>
          </>
        )}

        {/* Stage 5: READY_FOR_DELIVERY */}
        {stage === 'READY_FOR_DELIVERY' && (
          <>
            {canAssignDelivery && (
              <button type="button" onClick={() => onOpenAssignDelivery(o)} className={btnPrimary}>
                <Truck className="w-3 h-3" /> Assign Delivery Boy
              </button>
            )}
            <button type="button" onClick={() => openFlagIssueModal(o)} className={btnWarn}>
              <Flag className="w-3 h-3" /> Hold
            </button>
            <button type="button" onClick={() => onViewInvoice(o)} className={btnSecondary}>
              <Eye className="w-3 h-3" /> View Bill
            </button>
          </>
        )}

        {/* Stage 6: DELIVERY_ASSIGNED */}
        {stage === 'DELIVERY_ASSIGNED' && (
          <>
            {canAssignDelivery && (
              <button type="button" onClick={() => onOpenAssignDelivery(o)} className={btnSecondary}>
                <RefreshCw className="w-3 h-3" /> Reassign
              </button>
            )}
            <button type="button" onClick={() => openFlagIssueModal(o)} className={btnWarn}>
              <Flag className="w-3 h-3" /> Hold
            </button>
            <button type="button" onClick={() => handleOpenDiscuss(o.id, o.orderNumber)} className={btnSecondary}>
              <MessageSquare className="w-3 h-3" /> Discuss
            </button>
            <button type="button" onClick={() => onViewInvoice(o)} className={btnSecondary}>
              <Eye className="w-3 h-3" /> View
            </button>
          </>
        )}

        {/* Stage 7: OUT_FOR_DELIVERY */}
        {stage === 'OUT_FOR_DELIVERY' && (
          <>
            <button type="button" onClick={() => onViewInvoice(o)} className={btnPrimary}>
              <Truck className="w-3 h-3" /> Delivery Progress
            </button>
            <button type="button" onClick={() => openFlagIssueModal(o)} className={btnWarn}>
              <Flag className="w-3 h-3" /> Flag Issue
            </button>
            <button type="button" onClick={() => handleOpenDiscuss(o.id, o.orderNumber)} className={btnSecondary}>
              <MessageSquare className="w-3 h-3" /> Discuss
            </button>
          </>
        )}

        {/* Stage 8: DELIVERED_COMPLETED */}
        {stage === 'DELIVERED_COMPLETED' && (
          <>
            <button type="button" onClick={() => onViewProof(o)} className={btnPrimary}>
              <CheckCircle2 className="w-3 h-3" /> POD Proof
            </button>
            <button type="button" onClick={() => onViewInvoice(o)} className={btnSecondary}>
              <Eye className="w-3 h-3" /> View Details
            </button>
            <button type="button" onClick={() => window.print()} className={btnSecondary}>
              <Printer className="w-3 h-3" /> Print
            </button>
          </>
        )}

        {/* Stage 9: ISSUES_HOLD */}
        {stage === 'ISSUES_HOLD' && (
          <>
            <button type="button" onClick={() => openResolveIssueModal(o)} className={btnPrimary}>
              <CheckCircle2 className="w-3 h-3" /> Resolve / Restore
            </button>
            <button type="button" onClick={() => handleOpenDiscuss(o.id, o.orderNumber)} className={btnSecondary}>
              <MessageSquare className="w-3 h-3" /> Discuss
            </button>
            <button type="button" onClick={() => onViewInvoice(o)} className={btnSecondary}>
              <Eye className="w-3 h-3" /> View
            </button>
          </>
        )}

        {/* Stage 10: CANCELLED_RETURNED */}
        {stage === 'CANCELLED_RETURNED' && (
          <button type="button" onClick={() => onViewInvoice(o)} className={btnSecondary}>
            <Eye className="w-3 h-3" /> View Record
          </button>
        )}
      </div>
    );
  };

  const currentMeta = STAGE_META[activeSection];
  const showingFrom = data && data.totalCount > 0 ? (data.page - 1) * data.pageSize + 1 : 0;
  const showingTo = data ? Math.min(data.page * data.pageSize, data.totalCount) : 0;

  return (
    <div className="space-y-4 text-xs">
      {/* TOP SUMMARY KPI CARDS (10 LIVE DB METRICS — CLICK OPENS EXACT SECTION) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {kpiCards.map((card) => {
          const isActive = activeSection === card.id && !showBillRegisterView;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => switchSection(card.id)}
              className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                isActive
                  ? 'border-[#13A89E] bg-[#13A89E]/8 dark:bg-[#13A89E]/15'
                  : 'border-[var(--erp-border)] bg-[var(--erp-surface)] hover:border-[#13A89E]/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[var(--erp-muted)] truncate">
                  {card.label}
                </span>
                {isActive && (
                  <span className="text-[10px] font-bold text-[#0F8C84] dark:text-[#7EE6DE] shrink-0">
                    Active
                  </span>
                )}
              </div>
              <div className={`mt-1 text-xl font-bold font-mono tabular-nums leading-tight ${card.accentText}`}>
                {card.value.toLocaleString('en-IN')}
              </div>
              <div className="mt-0.5 text-[10px] text-[var(--erp-muted)] truncate">{card.sub}</div>
            </button>
          );
        })}
      </div>

      {/* CLEAN WORKFLOW SECTION HEADER + UNIFIED SEARCH & PERSISTENT FILTER BAR */}
      <div className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] p-3.5 space-y-3">
        {/* Row 1: Stage Switcher + Secondary Queues (Zero Crowded Multi-Row Tabs!) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <label htmlFor="biller-wf-stage-select" className="text-[11px] font-semibold text-[var(--erp-muted)] whitespace-nowrap">
              Workflow Stage:
            </label>
            <select
              id="biller-wf-stage-select"
              value={activeSection}
              onChange={(e) => switchSection(e.target.value as WorkflowSectionId)}
              className="mi-input py-1.5 px-2.5 text-xs font-bold min-w-[230px]"
            >
              <optgroup label="Active Order Pipeline">
                <option value="NEW_PENDING">1. New / Pending Orders ({counts?.NEW_PENDING ?? 0})</option>
                <option value="PACKING_IN_PROGRESS">2. Packing In Progress ({counts?.PACKING_IN_PROGRESS ?? 0})</option>
                <option value="PACKED_BILL_PENDING">3. Packed – Bill Pending ({counts?.PACKED_BILL_PENDING ?? 0})</option>
                <option value="BILLING_IN_PROGRESS">4. Billing In Progress ({counts?.BILLING_IN_PROGRESS ?? 0})</option>
                <option value="READY_FOR_DELIVERY">5. Bills Generated – Ready for Delivery ({counts?.READY_FOR_DELIVERY ?? 0})</option>
                <option value="DELIVERY_ASSIGNED">6. Delivery Assigned ({counts?.DELIVERY_ASSIGNED ?? 0})</option>
                <option value="OUT_FOR_DELIVERY">7. Out for Delivery ({counts?.OUT_FOR_DELIVERY ?? 0})</option>
              </optgroup>
              <optgroup label="Completed, Exceptions & Terminal">
                <option value="DELIVERED_COMPLETED">8. Delivered / Completed ({counts?.deliveredTotal ?? 0})</option>
                <option value="ISSUES_HOLD">9. Issues / Hold / Exceptions ({counts?.ISSUES_HOLD ?? 0})</option>
                <option value="CANCELLED_RETURNED">10. Cancelled / Returned ({counts?.cancelledTotal ?? 0})</option>
              </optgroup>
              <optgroup label="Verification, Discussions & Overview">
                <option value="PAYMENT_PENDING_VERIFICATION">11. Payment Pending Verification ({counts?.PAYMENT_PENDING_VERIFICATION ?? 0})</option>
                <option value="PENDING_DISCUSSIONS">12. Pending Discussions ({counts?.PENDING_DISCUSSIONS ?? 0})</option>
                <option value="ALL_ORDERS">All Orders Overview ({counts?.totalDbOrders ?? 0})</option>
              </optgroup>
            </select>

            {/* Quick-access secondary links */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => switchSection('PENDING_DISCUSSIONS')}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition ${
                  activeSection === 'PENDING_DISCUSSIONS'
                    ? 'border-[#13A89E] bg-[#13A89E]/12 text-[#0F8C84] dark:text-[#7EE6DE]'
                    : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] hover:border-[#13A89E]'
                }`}
              >
                Discussions ({counts?.PENDING_DISCUSSIONS ?? 0})
              </button>
              <button
                type="button"
                onClick={() => switchSection('CANCELLED_RETURNED')}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition ${
                  activeSection === 'CANCELLED_RETURNED'
                    ? 'border-rose-500 bg-rose-500/12 text-rose-700 dark:text-rose-300'
                    : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] hover:border-rose-400'
                }`}
              >
                Cancelled ({counts?.cancelledTotal ?? 0})
              </button>
              <button
                type="button"
                onClick={() => switchSection('ALL_ORDERS')}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition ${
                  activeSection === 'ALL_ORDERS'
                    ? 'border-[#13A89E] bg-[#13A89E]/12 text-[#0F8C84] dark:text-[#7EE6DE]'
                    : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] hover:border-[#13A89E]'
                }`}
              >
                All Orders ({counts?.totalDbOrders ?? 0})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {activeSection === 'READY_FOR_DELIVERY' && (
              <button
                type="button"
                onClick={() => setShowBillRegisterView((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition ${
                  showBillRegisterView
                    ? 'border-[#13A89E] bg-[#142B3B] text-white dark:bg-[#13A89E]'
                    : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] hover:border-[#13A89E]'
                }`}
              >
                {showBillRegisterView ? '← Back to Ready Queue' : `Permanent Bill Register (${billRegister.length})`}
              </button>
            )}
            <button
              type="button"
              onClick={() => setRefreshTick((tick) => tick + 1)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] hover:border-[#13A89E] text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="Refresh live database counts"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{t(language, 'biller.refresh')}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Unified Search + Order Source Filter (Source is ALWAYS a filter, never a mixed status list!) + Date Scope */}
        <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-[var(--erp-border)]">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              ref={searchInputRef}
              type="text"
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder={t(language, 'biller.searchHint')}
              className="mi-input pl-8 py-1.5 w-full text-xs"
            />
          </div>

          {/* Order Source Segmented Filter (works cleanly inside EVERY workflow stage) */}
          {activeSection !== 'PAYMENT_PENDING_VERIFICATION' && activeSection !== 'PENDING_DISCUSSIONS' && (
            <div className="inline-flex items-center rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-0.5 shrink-0">
              {(
                [
                  { id: 'ALL', label: 'All Sources' },
                  { id: 'SHOPKEEPER', label: 'Shopkeeper' },
                  { id: 'SALESMAN', label: 'Salesman' },
                  { id: 'BILLER', label: 'Biller' },
                ] as Array<{ id: OrderSourceFilter; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateFilter('source', opt.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer transition ${
                    filters.source === opt.id
                      ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                      : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {/* Date Scope Switcher (Default: Today Active; instant switch to History / All Dates) */}
          <div className="inline-flex items-center rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-0.5 shrink-0">
            {(
              [
                { id: 'TODAY_ACTIVE', label: 'Today Active' },
                { id: 'ALL', label: 'All Dates' },
                { id: 'HISTORY', label: 'History' },
              ] as const
            ).map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  setFilters((prev) => ({ ...prev, dateScope: sc.id, exactDate: '', dateFrom: '', dateTo: '' }));
                  setPage(1);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer transition ${
                  filters.dateScope === sc.id && !filters.exactDate && !filters.dateFrom && !filters.dateTo
                    ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                    : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAdvancedFilters((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              showAdvancedFilters || activeFilterCount > 0
                ? 'border-[#13A89E] bg-[#13A89E]/10 text-[#0F8C84] dark:text-[#7EE6DE]'
                : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
          </button>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-2.5 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/8 text-rose-700 dark:text-rose-300 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          )}
        </div>

        {/* Row 3: Expandable Detailed Filters (Date Range, Village, Staff, Status, Payment, Sort, Page Size) */}
        {showAdvancedFilters && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2.5 border-t border-[var(--erp-border)]">
            <div>
              <label className="block text-[10px] font-semibold text-[var(--erp-muted)] mb-1">Exact Date</label>
              <input
                type="date"
                value={filters.exactDate}
                onChange={(e) => updateFilter('exactDate', e.target.value)}
                className="mi-input py-1.5 w-full text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-[var(--erp-muted)] mb-1">From Date</label>
              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) => updateFilter('dateFrom', e.target.value)}
                className="mi-input py-1.5 w-full text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-[var(--erp-muted)] mb-1">To Date</label>
              <input
                type="date"
                value={filters.dateTo}
                onChange={(e) => updateFilter('dateTo', e.target.value)}
                className="mi-input py-1.5 w-full text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-[var(--erp-muted)] mb-1">Village</label>
              <select
                value={filters.village}
                onChange={(e) => updateFilter('village', e.target.value)}
                className="mi-input py-1.5 w-full text-xs"
              >
                <option value="ALL">All Villages</option>
                {villages.map((v) => (
                  <option key={v} value={v}>{v}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-[var(--erp-muted)] mb-1">Salesman</label>
              <select
                value={filters.salesmanId}
                onChange={(e) => updateFilter('salesmanId', e.target.value)}
                className="mi-input py-1.5 w-full text-xs"
              >
                <option value="ALL">All Salesmen</option>
                {salesmenList.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-[var(--erp-muted)] mb-1">Packer</label>
              <select
                value={filters.packerId}
                onChange={(e) => updateFilter('packerId', e.target.value)}
                className="mi-input py-1.5 w-full text-xs"
              >
                <option value="ALL">All Packers</option>
                {packersList.map((pk) => (
                  <option key={pk.id} value={pk.id}>{pk.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-[var(--erp-muted)] mb-1">Delivery Boy</label>
              <select
                value={filters.deliveryBoyId}
                onChange={(e) => updateFilter('deliveryBoyId', e.target.value)}
                className="mi-input py-1.5 w-full text-xs"
              >
                <option value="ALL">All Delivery Boys</option>
                {deliveryBoys.map((db) => (
                  <option key={db.id} value={db.id}>{db.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-[var(--erp-muted)] mb-1">Payment Status</label>
              <select
                value={filters.paymentStatus}
                onChange={(e) => updateFilter('paymentStatus', e.target.value)}
                className="mi-input py-1.5 w-full text-xs"
              >
                <option value="ALL">All Payment Statuses</option>
                <option value="UNPAID">Unpaid</option>
                <option value="PARTIAL">Partial</option>
                <option value="PAID">Paid</option>
                <option value="PENDING_VERIFICATION">Pending Verification</option>
              </select>
            </div>
            {activeSection === 'ALL_ORDERS' && (
              <div>
                <label className="block text-[10px] font-semibold text-[var(--erp-muted)] mb-1">Workflow Stage</label>
                <select
                  value={filters.workflowStatus}
                  onChange={(e) => updateFilter('workflowStatus', e.target.value)}
                  className="mi-input py-1.5 w-full text-xs"
                >
                  <option value="ALL">All Stages</option>
                  {RESTORE_STAGE_OPTIONS.map((st) => (
                    <option key={st.value} value={st.value}>{st.label}</option>
                  ))}
                  <option value="ISSUES_HOLD">Issues / Hold</option>
                </select>
              </div>
            )}
            <div>
              <label className="block text-[10px] font-semibold text-[var(--erp-muted)] mb-1">Sort By</label>
              <select
                value={filters.sort}
                onChange={(e) => updateFilter('sort', e.target.value as PersistedFilters['sort'])}
                className="mi-input py-1.5 w-full text-xs"
              >
                <option value="NEWEST">Newest Updated</option>
                <option value="OLDEST">Oldest First</option>
                <option value="PRIORITY">Urgent Priority First</option>
                <option value="AMOUNT_DESC">Amount: High to Low</option>
                <option value="AMOUNT_ASC">Amount: Low to High</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-[var(--erp-muted)] mb-1">Rows Per Page</label>
              <select
                value={filters.pageSize}
                onChange={(e) => updateFilter('pageSize', Number(e.target.value) as 25 | 50 | 100)}
                className="mi-input py-1.5 w-full text-xs font-mono"
              >
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
                <option value={100}>100 / page</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* PERMANENT BILL REGISTER VIEW (SECONDARY TOGGLE INSIDE READY_FOR_DELIVERY) */}
      {activeSection === 'READY_FOR_DELIVERY' && showBillRegisterView && (
        <div className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--erp-border)]">
            <div>
              <h3 className="font-bold text-sm text-[var(--erp-text)]">
                Permanent BUSY Bill Register ({filteredBillRegister.length})
              </h3>
              <p className="text-[11px] text-[var(--erp-muted)]">
                Historical archive of all generated BUSY invoices with PDF download and payment status.
              </p>
            </div>
            <div className="flex items-center gap-4 font-mono font-bold tabular-nums text-xs">
              <span>
                Billed: ₹{filteredBillRegister.reduce((s, b) => s + b.invoiceAmount, 0).toLocaleString('en-IN')}
              </span>
              <span className="text-rose-700 dark:text-rose-300">
                Due: ₹{filteredBillRegister.reduce((s, b) => s + b.outstandingAmount, 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {filteredBillRegister.length === 0 ? (
            <div className="py-10 text-center text-[var(--erp-muted)]">No bill records match the active filters.</div>
          ) : (
            <div className="erp-table-wrap">
              <table className="mi-table w-full text-left">
                <thead>
                  <tr>
                    <th>BUSY Invoice</th>
                    <th>Date / Order</th>
                    <th>Shopkeeper &amp; Village</th>
                    <th>Source / Packer</th>
                    <th className="text-right">Bill Amt</th>
                    <th className="text-right">Due Amt</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBillRegister.map((b) => {
                    const linkedOrd = orders.find((o) => o.id === b.orderId);
                    return (
                      <tr key={b.id} className="hover:bg-[var(--erp-surface-2)]/60">
                        <td className="font-mono font-bold text-[#0F8C84] dark:text-[#7EE6DE]">{b.invoiceNumber}</td>
                        <td className="font-mono tabular-nums">
                          <div>{b.invoiceDate}</div>
                          <div className="text-[10px] text-[var(--erp-muted)]">{b.orderNumber}</div>
                        </td>
                        <td>
                          <div className="font-semibold text-[var(--erp-text)]">{b.shopName}</div>
                          <div className="text-[10px] text-[var(--erp-muted)]">{b.village} · {b.itemCount} items</div>
                        </td>
                        <td>
                          <div>{b.orderSource}</div>
                          <div className="text-[10px] text-[var(--erp-muted)]">
                            Packer: {b.packerName || '—'} · Biller: {b.billerName || '—'}
                          </div>
                        </td>
                        <td className="text-right font-mono font-bold tabular-nums">
                          ₹{b.invoiceAmount.toLocaleString('en-IN')}
                        </td>
                        <td className="text-right font-mono font-bold tabular-nums text-rose-700 dark:text-rose-300">
                          ₹{b.outstandingAmount.toLocaleString('en-IN')}
                        </td>
                        <td>
                          <span className="font-semibold">{b.paymentStatus}</span>
                          <div className="text-[10px] text-[var(--erp-muted)]">{b.deliveryStatus}</div>
                        </td>
                        <td className="text-right whitespace-nowrap space-x-1">
                          {linkedOrd && (
                            <button
                              type="button"
                              onClick={() => onViewInvoice(linkedOrd)}
                              className="px-2 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-semibold text-[11px] cursor-pointer"
                            >
                              View
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => exportBillPdf(b)}
                            className="px-2 py-1 rounded-lg bg-[#142B3B] dark:bg-[#13A89E] text-white font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3 h-3" /> PDF
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SECTION 11: PAYMENT PENDING VERIFICATION (SEPARATE FROM NORMAL ORDER PROCESSING) */}
      {activeSection === 'PAYMENT_PENDING_VERIFICATION' && (
        <div className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--erp-border)]">
            <div>
              <h3 className="font-bold text-sm text-[var(--erp-text)]">
                {currentMeta.label} ({data?.totalCount ?? 0})
              </h3>
              <p className="text-[11px] text-[var(--erp-muted)]">{currentMeta.description}</p>
            </div>
            {onOpenCollectionDesk && (
              <button
                type="button"
                onClick={onOpenCollectionDesk}
                className="mi-btn-primary px-3 py-1.5 text-xs whitespace-nowrap"
              >
                Open Collection Verification Desk →
              </button>
            )}
          </div>

          {loading ? (
            <div className="space-y-2 py-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 rounded-lg bg-[var(--erp-surface-2)] animate-pulse" />
              ))}
            </div>
          ) : (data?.paymentPendingItems?.length || 0) === 0 ? (
            <div className="py-10 text-center space-y-1">
              <p className="font-semibold text-[var(--erp-text)]">No Pending Payment Verifications</p>
              <p className="text-[11px] text-[var(--erp-muted)]">
                All cash handovers, online/UPI receipts, and cheques are verified.
              </p>
            </div>
          ) : (
            <div className="erp-table-wrap">
              <table className="mi-table w-full text-left">
                <thead>
                  <tr>
                    <th>Queue Type</th>
                    <th>Reference / UTR / Receipt</th>
                    <th>Shop / Staff</th>
                    <th>Collector</th>
                    <th>Mode</th>
                    <th className="text-right">Amount</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {data!.paymentPendingItems.map((it) => (
                    <tr key={it.id} className="hover:bg-[var(--erp-surface-2)]/60">
                      <td className="font-semibold text-amber-800 dark:text-amber-300">
                        {it.kind.replace(/_/g, ' ')}
                      </td>
                      <td className="font-mono font-bold">{it.ref}</td>
                      <td>
                        <div className="font-semibold text-[var(--erp-text)]">{it.shopName}</div>
                        <div className="text-[10px] text-[var(--erp-muted)]">{it.village}</div>
                      </td>
                      <td>{it.collectorName}</td>
                      <td className="font-mono">{it.mode}</td>
                      <td className="text-right font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                        ₹{it.amount.toLocaleString('en-IN')}
                      </td>
                      <td className="font-mono tabular-nums">{it.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SECTION 12: PENDING DISCUSSIONS (+ DISCUSSION HISTORY) */}
      {activeSection === 'PENDING_DISCUSSIONS' && (
        <div className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--erp-border)]">
            <div>
              <h3 className="font-bold text-sm text-[var(--erp-text)]">
                {discussionViewMode === 'PENDING'
                  ? `Pending Discussions (${counts?.PENDING_DISCUSSIONS ?? 0})`
                  : `Discussion History (${counts?.resolvedDiscussions ?? 0})`}
              </h3>
              <p className="text-[11px] text-[var(--erp-muted)]">{currentMeta.description}</p>
            </div>
            <div className="inline-flex items-center rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-0.5">
              <button
                type="button"
                onClick={() => setDiscussionViewMode('PENDING')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  discussionViewMode === 'PENDING'
                    ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                    : 'text-[var(--erp-muted)]'
                }`}
              >
                Unresolved ({counts?.PENDING_DISCUSSIONS ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setDiscussionViewMode('HISTORY')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  discussionViewMode === 'HISTORY'
                    ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                    : 'text-[var(--erp-muted)]'
                }`}
              >
                <History className="w-3 h-3" /> History ({counts?.resolvedDiscussions ?? 0})
              </button>
            </div>
          </div>

          {loading ? (
            <div className="space-y-2 py-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-lg bg-[var(--erp-surface-2)] animate-pulse" />
              ))}
            </div>
          ) : (() => {
            const list =
              discussionViewMode === 'PENDING'
                ? data?.pendingDiscussions || []
                : data?.resolvedDiscussions || [];
            if (list.length === 0) {
              return (
                <div className="py-10 text-center space-y-1">
                  <p className="font-semibold text-[var(--erp-text)]">
                    {discussionViewMode === 'PENDING' ? 'No Pending Discussions' : 'No Resolved Discussion History'}
                  </p>
                  <p className="text-[11px] text-[var(--erp-muted)]">
                    {discussionViewMode === 'PENDING'
                      ? 'All order threads have been resolved.'
                      : 'Resolved discussions will be archived here permanently.'}
                  </p>
                </div>
              );
            }
            return (
              <div className="divide-y divide-[var(--erp-border)]">
                {list.map((d) => (
                  <div key={d.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[var(--erp-text)]">{d.orderNumber}</span>
                        <span className="font-semibold text-[var(--erp-text)]">{d.retailerName}</span>
                        {d.village && <span className="text-[var(--erp-muted)]">· {d.village}</span>}
                        {d.orderPrimaryStage && (
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${getStageBadgeClass(d.orderPrimaryStage)}`}>
                            {STAGE_META[d.orderPrimaryStage].shortLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--erp-text)] truncate">
                        <span className="text-[var(--erp-muted)]">{d.latestSenderName}:</span> {d.latestMessage}
                      </p>
                      <div className="text-[11px] text-[var(--erp-muted)] flex flex-wrap gap-x-2 gap-y-0.5">
                        <span>Recipient: <strong className="text-[var(--erp-text)]">{d.recipientLabel}</strong></span>
                        <span>·</span>
                        {discussionViewMode === 'PENDING' ? (
                          <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">
                            Pending: {formatDuration(d.pendingMinutes)}
                          </span>
                        ) : (
                          <span>
                            Resolved by <strong className="text-[var(--erp-text)]">{d.resolvedByName || 'Staff'}</strong>{' '}
                            {d.resolvedAt ? `(${formatShortDateTime(d.resolvedAt)})` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenDiscuss(d.orderId, d.orderNumber)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#142B3B] dark:bg-[#13A89E] text-white font-semibold text-[11px] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <MessageSquare className="w-3 h-3" /> Open Thread
                    </button>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* PRIMARY ORDER SECTIONS (1–10) & ALL ORDERS OVERVIEW */}
      {activeSection !== 'PAYMENT_PENDING_VERIFICATION' &&
        activeSection !== 'PENDING_DISCUSSIONS' &&
        !showBillRegisterView && (
          <div className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] overflow-hidden">
            {/* Section Title & Live Counter Strip */}
            <div className="px-4 py-3 border-b border-[var(--erp-border)] flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm text-[var(--erp-text)] truncate">{currentMeta.label}</h3>
                  <span className="font-mono font-bold tabular-nums text-xs text-[#0F8C84] dark:text-[#7EE6DE]">
                    ({data?.totalCount ?? 0})
                  </span>
                </div>
                <p className="text-[11px] text-[var(--erp-muted)]">{currentMeta.description}</p>
              </div>
              {data && data.totalCount > 0 && (
                <div className="text-[11px] font-mono tabular-nums text-[var(--erp-muted)]">
                  Showing {showingFrom}–{showingTo} of {data.totalCount}
                </div>
              )}
            </div>

            {/* Multi-Shop Sequenced Route Bar (ONLY inside READY_FOR_DELIVERY when orders selected) */}
            {activeSection === 'READY_FOR_DELIVERY' && selectedReadyIds.length > 0 && canAssignDelivery && (
              <div className="px-4 py-3 border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-xs text-[var(--erp-text)]">
                    Selected Route Sequence ({selectedReadyIds.length} Stops: #1–#{selectedReadyIds.length})
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedReadyIds([])}
                    className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                  >
                    Clear Selection
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedReadyIds.map((oid, idx) => {
                    const ord = data?.orders.find((x) => x.id === oid) || orders.find((x) => x.id === oid);
                    return (
                      <div
                        key={oid}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[11px]"
                      >
                        <span className="font-mono font-bold text-[#0F8C84] dark:text-[#7EE6DE]">#{idx + 1}</span>
                        <span className="font-semibold max-w-[140px] truncate">{ord?.retailerName || oid}</span>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSelectedSequence(idx, -1)}
                          className="p-0.5 disabled:opacity-30 cursor-pointer"
                          title="Move earlier"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === selectedReadyIds.length - 1}
                          onClick={() => moveSelectedSequence(idx, 1)}
                          className="p-0.5 disabled:opacity-30 cursor-pointer"
                          title="Move later"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
                  <div>
                    <label className="block text-[10px] font-semibold text-[var(--erp-muted)] mb-1">Delivery Boy *</label>
                    <select
                      value={seqDeliveryBoyId || deliveryBoys[0]?.id || ''}
                      onChange={(e) => setSeqDeliveryBoyId(e.target.value)}
                      className="mi-input py-1.5 w-full text-xs font-semibold"
                    >
                      {deliveryBoys.map((db) => (
                        <option key={db.id} value={db.id}>{db.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[var(--erp-muted)] mb-1">Expected Delivery Date *</label>
                    <input
                      type="date"
                      value={seqExpectedDate}
                      onChange={(e) => setSeqExpectedDate(e.target.value)}
                      className="mi-input py-1.5 w-full text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-[var(--erp-muted)] mb-1">Route Note</label>
                    <input
                      type="text"
                      value={seqNote}
                      onChange={(e) => setSeqNote(e.target.value)}
                      placeholder="Stop order or route note..."
                      className="mi-input py-1.5 w-full text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={seqBusy}
                    onClick={handleAssignSequencedRoute}
                    className="mi-btn-primary py-1.5 px-3 text-xs font-semibold whitespace-nowrap disabled:opacity-50"
                  >
                    {seqBusy ? 'Assigning...' : `Assign ${selectedReadyIds.length} Stops`}
                  </button>
                </div>
              </div>
            )}

            {/* Order Rows List */}
            {loading && !data ? (
              <div className="p-4 space-y-2.5">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-20 rounded-lg bg-[var(--erp-surface-2)] animate-pulse" />
                ))}
              </div>
            ) : (data?.orders?.length || 0) === 0 ? (
              <div className="py-12 px-4 text-center space-y-2">
                <p className="text-sm font-bold text-[var(--erp-text)]">No Orders Found</p>
                <p className="text-xs text-[var(--erp-muted)] max-w-md mx-auto">
                  No orders match <strong>{currentMeta.shortLabel}</strong> with the current filters
                  {filters.dateScope === 'TODAY_ACTIVE' ? ' (Today Active view).' : '.'}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mi-btn-outline px-3 py-1.5 text-xs"
                    >
                      Reset Filters
                    </button>
                  )}
                  {filters.dateScope === 'TODAY_ACTIVE' && (
                    <button
                      type="button"
                      onClick={() => updateFilter('dateScope', 'ALL')}
                      className="mi-btn-primary px-3 py-1.5 text-xs"
                    >
                      Show All Dates
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* OFFICE DESKTOP DATA TABLE (lg and above — sticky headers, aligned tabular columns, inline actions) */}
                <div className="hidden lg:block erp-table-wrap max-h-[68vh] overflow-y-auto">
                  <table className="mi-table mi-table-sticky text-xs">
                    <thead>
                      <tr>
                        {activeSection === 'READY_FOR_DELIVERY' && canAssignDelivery && (
                          <th className="w-9 text-center">
                            <input
                              type="checkbox"
                              checked={
                                data!.orders.length > 0 &&
                                data!.orders.every((ord) => selectedReadyIds.includes(ord.id))
                              }
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedReadyIds(data!.orders.map((ord) => ord.id));
                                } else {
                                  setSelectedReadyIds([]);
                                }
                              }}
                              aria-label="Select all orders on page for route dispatch"
                              className="w-3.5 h-3.5 cursor-pointer accent-[#13A89E]"
                            />
                          </th>
                        )}
                        <th>{t(language, 'biller.colOrder')}</th>
                        <th>{t(language, 'biller.colShop')}</th>
                        <th>{t(language, 'biller.colPacking')}</th>
                        <th>{t(language, 'biller.colOwner')}</th>
                        <th className="text-right">{t(language, 'biller.colAmount')}</th>
                        <th>{t(language, 'biller.colTimeline')}</th>
                        <th className="text-right">{t(language, 'biller.colActions')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data!.orders.map((o) => {
                        const stage = o.primaryWorkflowStage;
                        const isExpanded = expandedPackedId === o.id;
                        const cartons = o.cartonPackageCount ?? o.packedBoxesCount ?? 0;
                        const thailas = o.thailaPackageCount ?? o.packedTheliCount ?? 0;
                        const kattas = o.kattaPackageCount ?? o.packedKattaCount ?? 0;
                        const loose = o.loosePackageCount ?? o.otherPackageCount ?? 0;
                        const totalNag = o.totalNagCount || cartons + thailas + kattas + loose;
                        const seqIdx = selectedReadyIds.indexOf(o.id);
                        const isCheckedForRoute = seqIdx !== -1;
                        const showBillAmount = o.busyInvoiceAmount !== undefined && o.busyInvoiceAmount > 0;
                        const isUrgent = o.isEmergency || o.packingPriority === 'URGENT' || o.deliveryPriority === 'URGENT';
                        const colSpan = activeSection === 'READY_FOR_DELIVERY' && canAssignDelivery ? 8 : 7;

                        return (
                          <React.Fragment key={o.id}>
                            <tr className={isCheckedForRoute ? 'bg-[#13A89E]/8' : ''}>
                              {activeSection === 'READY_FOR_DELIVERY' && canAssignDelivery && (
                                <td className="text-center">
                                  <input
                                    type="checkbox"
                                    checked={isCheckedForRoute}
                                    onChange={(e) => {
                                      if (e.target.checked) setSelectedReadyIds((p) => [...p, o.id]);
                                      else setSelectedReadyIds((p) => p.filter((x) => x !== o.id));
                                    }}
                                    aria-label={`Select ${o.orderNumber} for route dispatch`}
                                    className="w-3.5 h-3.5 cursor-pointer accent-[#13A89E]"
                                  />
                                </td>
                              )}

                              {/* Order ID & Invoice # */}
                              <td className="whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  {isCheckedForRoute && (
                                    <span className="font-mono font-bold text-[10px] text-[#0F8C84] dark:text-[#7EE6DE]">
                                      #{seqIdx + 1}
                                    </span>
                                  )}
                                  {o.deliverySequence && (stage === 'DELIVERY_ASSIGNED' || stage === 'OUT_FOR_DELIVERY') ? (
                                    <span className="font-mono font-bold text-[10px] text-sky-700 dark:text-sky-300">
                                      Stop #{o.deliverySequence}
                                    </span>
                                  ) : null}
                                  <span className="font-mono font-bold text-xs text-[var(--erp-text)] tabular-nums">
                                    {o.orderNumber}
                                  </span>
                                  {isUrgent && (
                                    <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                                      URGENT
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] font-mono tabular-nums text-[var(--erp-muted)] mt-0.5">
                                  {o.busyInvoiceNumber ? (
                                    <span className="text-[#0F8C84] dark:text-[#7EE6DE] font-semibold">
                                      Inv {o.busyInvoiceNumber}
                                    </span>
                                  ) : (
                                    <span>{SOURCE_LABELS[o.normalizedSource]}</span>
                                  )}
                                </div>
                              </td>

                              {/* Shop & Village */}
                              <td className="max-w-[230px]">
                                <div className="font-semibold text-[var(--erp-text)] truncate" title={o.retailerName}>
                                  {o.retailerName}
                                </div>
                                <div className="text-[11px] text-[var(--erp-muted)] truncate">
                                  {o.village} · <span className="font-mono tabular-nums">{o.retailerPhone}</span>
                                </div>
                                {o.busyInvoiceNumber && (
                                  <div className="text-[10px] text-[var(--erp-muted)]">
                                    {SOURCE_LABELS[o.normalizedSource]}
                                  </div>
                                )}
                              </td>

                              {/* Items / Nag / Packing */}
                              <td className="whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono tabular-nums font-semibold text-[var(--erp-text)]">
                                    {o.items.length} {tx(language, 'items', 'आइटम')}
                                  </span>
                                  {(stage === 'PACKED_BILL_PENDING' ||
                                    stage === 'BILLING_IN_PROGRESS' ||
                                    stage === 'READY_FOR_DELIVERY') && (
                                    <button
                                      type="button"
                                      onClick={() => setExpandedPackedId(isExpanded ? null : o.id)}
                                      className="px-1.5 py-0.5 rounded border border-[var(--erp-border)] bg-[var(--erp-surface-2)] hover:border-[#13A89E] font-mono tabular-nums text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <span>{totalNag} Nag</span>
                                      {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                    </button>
                                  )}
                                </div>
                                {stage === 'PACKING_IN_PROGRESS' && o.packingProgressPercent !== undefined && (
                                  <div className="mt-1 flex items-center gap-1.5">
                                    <div className="w-16 h-1.5 rounded-full bg-[var(--erp-surface-2)] overflow-hidden">
                                      <div
                                        className="h-full bg-[#13A89E]"
                                        style={{ width: `${Math.min(100, Math.max(0, o.packingProgressPercent))}%` }}
                                      />
                                    </div>
                                    <span className="font-mono text-[10px] font-semibold text-sky-700 dark:text-sky-300 tabular-nums">
                                      {o.packingProgressPercent}%
                                    </span>
                                  </div>
                                )}
                                {(stage === 'DELIVERY_ASSIGNED' || stage === 'OUT_FOR_DELIVERY') && totalNag > 0 && (
                                  <div className="text-[11px] font-mono tabular-nums text-[var(--erp-muted)] mt-0.5">
                                    {totalNag} Nag
                                  </div>
                                )}
                              </td>

                              {/* Responsible Owner / Employee */}
                              <td className="max-w-[150px]">
                                <div className="font-medium text-[var(--erp-text)] truncate" title={o.responsibleEmployeeName}>
                                  {o.responsibleEmployeeName}
                                </div>
                                {stage === 'DELIVERED_COMPLETED' && (
                                  <div className="text-[10px] text-[var(--erp-muted)]">
                                    Pay: <strong className="text-[var(--erp-text)]">{o.derivedPaymentStatus}</strong>
                                  </div>
                                )}
                              </td>

                              {/* Amount (Right-aligned tabular numerals) */}
                              <td className="text-right font-mono tabular-nums whitespace-nowrap">
                                {showBillAmount ? (
                                  <span className="font-bold text-emerald-700 dark:text-emerald-300">
                                    ₹{o.busyInvoiceAmount!.toLocaleString('en-IN')}
                                  </span>
                                ) : (
                                  <span className="text-[var(--erp-muted)]">—</span>
                                )}
                              </td>

                              {/* Stage & Timestamp */}
                              <td className="whitespace-nowrap">
                                {(activeSection === 'ALL_ORDERS' || stage === 'ISSUES_HOLD') && (
                                  <div className="mb-0.5">
                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${getStageBadgeClass(stage)}`}>
                                      {STAGE_META[stage].shortLabel}
                                    </span>
                                  </div>
                                )}
                                <div className="text-[11px] font-mono tabular-nums text-[var(--erp-muted)]">
                                  {stage === 'DELIVERED_COMPLETED' && o.deliveredAt
                                    ? `Del: ${formatShortDateTime(o.deliveredAt)}`
                                    : stage === 'PACKED_BILL_PENDING' && (o.packingCompletedAt || o.packedAt)
                                    ? `Packed: ${formatShortDateTime(o.packingCompletedAt || o.packedAt)}`
                                    : stage === 'DELIVERY_ASSIGNED' && o.assignedAt
                                    ? `Asgn: ${formatShortDateTime(o.assignedAt)}`
                                    : formatShortDateTime(o.lastUpdatedAt)}
                                </div>
                              </td>

                              {/* Inline Stage Actions */}
                              <td className="text-right">
                                {renderStageActions(o)}
                              </td>
                            </tr>

                            {/* Issue Summary Sub-Row for Stage 9 */}
                            {stage === 'ISSUES_HOLD' && o.issueSummary && (
                              <tr className="bg-rose-500/6">
                                <td colSpan={colSpan} className="py-2 px-4">
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                    <div className="flex flex-wrap items-center gap-2 text-rose-800 dark:text-rose-200 font-semibold">
                                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                      <span>
                                        {o.issueSummary.issueType.replace(/_/g, ' ')}: {o.issueSummary.reason}
                                      </span>
                                      <span className="font-normal text-[var(--erp-muted)]">
                                        · Owner: <strong className="text-[var(--erp-text)]">{o.issueSummary.responsibleEmployeeName}</strong>
                                        {o.issueSummary.previousWorkflowStage && (
                                          <>
                                            {' '}· Returns to: <strong className="text-[var(--erp-text)]">{STAGE_META[o.issueSummary.previousWorkflowStage].shortLabel}</strong>
                                          </>
                                        )}
                                      </span>
                                    </div>
                                    <span className="font-semibold text-rose-700 dark:text-rose-300">
                                      Action: {o.issueSummary.actionRequired}
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            )}

                            {/* Expandable Packing Breakdown Sub-Row */}
                            {isExpanded && (
                              <tr className="bg-[var(--erp-surface-2)]/60">
                                <td colSpan={colSpan} className="px-4 py-3">
                                  <div className="space-y-2">
                                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono tabular-nums text-[var(--erp-muted)]">
                                      <span>Carton: <strong className="text-[var(--erp-text)]">{cartons}</strong></span>
                                      <span>·</span>
                                      <span>Thaila: <strong className="text-[var(--erp-text)]">{thailas}</strong></span>
                                      <span>·</span>
                                      <span>Katta: <strong className="text-[var(--erp-text)]">{kattas}</strong></span>
                                      <span>·</span>
                                      <span>Loose: <strong className="text-[var(--erp-text)]">{loose}</strong></span>
                                      <span>·</span>
                                      <span className="font-bold text-[#0F8C84] dark:text-[#7EE6DE]">Total Nag: {totalNag}</span>
                                      {o.packingNotes && (
                                        <>
                                          <span>·</span>
                                          <span className="font-sans text-[var(--erp-text)]">Note: {o.packingNotes}</span>
                                        </>
                                      )}
                                    </div>
                                    {o.items.length > 0 && (
                                      <div className="grid grid-cols-2 xl:grid-cols-4 gap-1.5">
                                        {o.items.map((it) => {
                                          const orig = it.originalQuantity ?? it.quantity;
                                          const packed = it.packedQuantity ?? it.quantity;
                                          const diff = packed !== orig;
                                          return (
                                            <div
                                              key={it.productId}
                                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] flex justify-between items-center gap-2 ${
                                                packed === 0
                                                  ? 'border-rose-500/30 bg-rose-500/8'
                                                  : diff
                                                  ? 'border-amber-500/30 bg-amber-500/8'
                                                  : 'border-[var(--erp-border)] bg-[var(--erp-surface)]'
                                              }`}
                                            >
                                              <span className="font-semibold truncate">{it.productName}</span>
                                              <span className="font-mono font-bold tabular-nums shrink-0">
                                                {packed} {it.unit}
                                                {diff ? ` (Ord: ${orig})` : ''}
                                              </span>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* MOBILE & TABLET TOUCH CARDS (below lg — zero horizontal squeeze, large touch targets) */}
                <div className="lg:hidden divide-y divide-[var(--erp-border)]">
                  {data!.orders.map((o) => {
                    const stage = o.primaryWorkflowStage;
                    const isExpanded = expandedPackedId === o.id;
                    const cartons = o.cartonPackageCount ?? o.packedBoxesCount ?? 0;
                    const thailas = o.thailaPackageCount ?? o.packedTheliCount ?? 0;
                    const kattas = o.kattaPackageCount ?? o.packedKattaCount ?? 0;
                    const loose = o.loosePackageCount ?? o.otherPackageCount ?? 0;
                    const totalNag = o.totalNagCount || cartons + thailas + kattas + loose;
                    const seqIdx = selectedReadyIds.indexOf(o.id);
                    const isCheckedForRoute = seqIdx !== -1;
                    const showBillAmount = o.busyInvoiceAmount !== undefined && o.busyInvoiceAmount > 0;
                    const isUrgent = o.isEmergency || o.packingPriority === 'URGENT' || o.deliveryPriority === 'URGENT';

                    return (
                      <div
                        key={o.id}
                        className={`px-3.5 py-3 transition hover:bg-[var(--erp-surface-2)]/50 space-y-2.5 ${
                          isCheckedForRoute ? 'bg-[#13A89E]/8' : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2.5">
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            {activeSection === 'READY_FOR_DELIVERY' && canAssignDelivery && (
                              <input
                                type="checkbox"
                                checked={isCheckedForRoute}
                                onChange={(e) => {
                                  if (e.target.checked) setSelectedReadyIds((p) => [...p, o.id]);
                                  else setSelectedReadyIds((p) => p.filter((x) => x !== o.id));
                                }}
                                aria-label={`Select ${o.orderNumber} for route dispatch`}
                                className="mt-1 w-4 h-4 shrink-0 cursor-pointer accent-[#13A89E]"
                              />
                            )}

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {isCheckedForRoute && (
                                  <span className="font-mono font-bold text-[11px] text-[#0F8C84] dark:text-[#7EE6DE]">
                                    Route #{seqIdx + 1}
                                  </span>
                                )}
                                {o.deliverySequence && (stage === 'DELIVERY_ASSIGNED' || stage === 'OUT_FOR_DELIVERY') ? (
                                  <span className="font-mono font-bold text-[11px] text-sky-700 dark:text-sky-300">
                                    Stop #{o.deliverySequence}
                                  </span>
                                ) : null}
                                <span className="font-mono font-bold text-xs text-[var(--erp-text)] tabular-nums">
                                  {o.orderNumber}
                                </span>
                                {o.busyInvoiceNumber && (
                                  <span className="font-mono font-bold text-xs text-[#0F8C84] dark:text-[#7EE6DE] tabular-nums">
                                    · Inv {o.busyInvoiceNumber}
                                  </span>
                                )}
                                {(activeSection === 'ALL_ORDERS' || stage === 'ISSUES_HOLD') && (
                                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${getStageBadgeClass(stage)}`}>
                                    {STAGE_META[stage].shortLabel}
                                  </span>
                                )}
                                {isUrgent && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                                    URGENT
                                  </span>
                                )}
                                {showBillAmount && (
                                  <span className="font-mono font-bold tabular-nums text-xs text-emerald-700 dark:text-emerald-300">
                                    · ₹{o.busyInvoiceAmount!.toLocaleString('en-IN')}
                                  </span>
                                )}
                              </div>

                              <div className="text-xs text-[var(--erp-text)]">
                                <strong className="font-bold">{o.retailerName}</strong>
                                <span className="text-[var(--erp-muted)]">
                                  {' '}· {o.village} · {o.retailerPhone} · {SOURCE_LABELS[o.normalizedSource]}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--erp-muted)]">
                                <span className="font-mono tabular-nums">
                                  Ordered: {formatShortDateTime(o.createdAt)}
                                </span>
                                <span>·</span>
                                <span className="font-mono tabular-nums">{o.items.length} items</span>
                                <span>·</span>
                                <span>
                                  Owner: <strong className="text-[var(--erp-text)] font-semibold">{o.responsibleEmployeeName}</strong>
                                </span>

                                {stage === 'PACKING_IN_PROGRESS' && o.packingProgressPercent !== undefined && (
                                  <>
                                    <span>·</span>
                                    <span className="font-mono font-semibold text-sky-700 dark:text-sky-300 tabular-nums">
                                      Progress: {o.packingProgressPercent}%
                                    </span>
                                  </>
                                )}

                                {(stage === 'PACKED_BILL_PENDING' || stage === 'BILLING_IN_PROGRESS') &&
                                  (o.packingCompletedAt || o.packedAt) && (
                                    <>
                                      <span>·</span>
                                      <span className="font-mono tabular-nums">
                                        Packed: {formatShortDateTime(o.packingCompletedAt || o.packedAt)}
                                      </span>
                                    </>
                                  )}

                                {(stage === 'READY_FOR_DELIVERY' || stage === 'DELIVERY_ASSIGNED') && totalNag > 0 && (
                                  <>
                                    <span>·</span>
                                    <span className="font-mono tabular-nums">{totalNag} Nag</span>
                                  </>
                                )}

                                {stage === 'DELIVERED_COMPLETED' && (
                                  <>
                                    {o.deliveredAt && (
                                      <>
                                        <span>·</span>
                                        <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                                          Delivered: {formatShortDateTime(o.deliveredAt)}
                                        </span>
                                      </>
                                    )}
                                    <span>·</span>
                                    <span>Pay: <strong className="text-[var(--erp-text)]">{o.derivedPaymentStatus}</strong></span>
                                  </>
                                )}

                                <span>·</span>
                                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                  <Clock className="w-3 h-3" /> {formatShortDateTime(o.lastUpdatedAt)}
                                </span>
                              </div>

                              {stage === 'ISSUES_HOLD' && o.issueSummary && (
                                <div className="mt-1.5 px-2.5 py-2 rounded-lg border border-rose-500/25 bg-rose-500/8 text-[11px] space-y-1">
                                  <div className="font-semibold text-rose-800 dark:text-rose-200 flex items-center gap-1.5">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {o.issueSummary.issueType.replace(/_/g, ' ')}: {o.issueSummary.reason}
                                    </span>
                                  </div>
                                  <div className="text-[var(--erp-muted)]">
                                    Responsible: <strong className="text-[var(--erp-text)]">{o.issueSummary.responsibleEmployeeName}</strong> · Action: {o.issueSummary.actionRequired}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 w-full justify-end">
                            {(stage === 'PACKED_BILL_PENDING' || stage === 'BILLING_IN_PROGRESS' || stage === 'READY_FOR_DELIVERY') && (
                              <button
                                type="button"
                                onClick={() => setExpandedPackedId(isExpanded ? null : o.id)}
                                className="px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-semibold text-[11px] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Package className="w-3 h-3 text-[#13A89E]" />
                                <span className="font-mono tabular-nums">{totalNag} Nag</span>
                                {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              </button>
                            )}
                            {renderStageActions(o)}
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="pt-2.5 mt-1 border-t border-[var(--erp-border)] space-y-2">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-[var(--erp-muted)]">
                              <span>Carton: <strong className="text-[var(--erp-text)]">{cartons}</strong></span>
                              <span>·</span>
                              <span>Thaila: <strong className="text-[var(--erp-text)]">{thailas}</strong></span>
                              <span>·</span>
                              <span>Katta: <strong className="text-[var(--erp-text)]">{kattas}</strong></span>
                              <span>·</span>
                              <span>Loose: <strong className="text-[var(--erp-text)]">{loose}</strong></span>
                              <span>·</span>
                              <span className="font-bold text-[#0F8C84] dark:text-[#7EE6DE]">Total Nag: {totalNag}</span>
                            </div>
                            {o.items.length > 0 && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {o.items.map((it) => {
                                  const orig = it.originalQuantity ?? it.quantity;
                                  const packed = it.packedQuantity ?? it.quantity;
                                  const diff = packed !== orig;
                                  return (
                                    <div
                                      key={it.productId}
                                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] flex justify-between items-center gap-2 ${
                                        packed === 0
                                          ? 'border-rose-500/30 bg-rose-500/8'
                                          : diff
                                          ? 'border-amber-500/30 bg-amber-500/8'
                                          : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)]'
                                      }`}
                                    >
                                      <span className="font-semibold truncate">{it.productName}</span>
                                      <span className="font-mono font-bold tabular-nums shrink-0">
                                        {packed} {it.unit}
                                        {diff ? ` (Ord: ${orig})` : ''}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Pagination Footer */}
            {data && data.totalCount > 0 && (
              <div className="px-4 py-2.5 border-t border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="font-mono tabular-nums text-[var(--erp-muted)]">
                  Showing {showingFrom}–{showingTo} of {data.totalCount} records · Page {data.page} of {data.totalPages}
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    value={filters.pageSize}
                    onChange={(e) => updateFilter('pageSize', Number(e.target.value) as 25 | 50 | 100)}
                    className="mi-input py-1 px-2 text-[11px] font-mono"
                    aria-label="Orders per page"
                  >
                    <option value={25}>25 / page</option>
                    <option value={50}>50 / page</option>
                    <option value={100}>100 / page</option>
                  </select>
                  <button
                    type="button"
                    disabled={data.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={data.page >= data.totalPages}
                    onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                    className="px-2.5 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                  >
                    Next <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

      {/* MODAL: FLAG BLOCKING ISSUE / HOLD */}
      {flagTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] overflow-hidden text-xs">
            <div className="px-4 py-3 border-b border-[var(--erp-border)] flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-[var(--erp-text)]">
                  Move Order to Issues / Hold — {flagTargetOrder.orderNumber}
                </h3>
                <p className="text-[11px] text-[var(--erp-muted)]">
                  Current stage ({STAGE_META[flagTargetOrder.primaryWorkflowStage].shortLabel}) will be saved for automatic restoration.
                </p>
              </div>
              <button type="button" onClick={() => setFlagTargetOrder(null)} className="text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!flagReason.trim()) return;
                setFlagBusy(true);
                const r = await flagOrderIssueHold(flagTargetOrder.id, {
                  issueType: flagIssueType,
                  reason: flagReason.trim(),
                  actionRequired: flagActionRequired.trim() || undefined,
                  responsibleEmployeeId: flagRespEmployeeId || undefined,
                });
                setFlagBusy(false);
                if (!r.success) onNotify(r.error || 'Could not flag issue', 'err');
                else {
                  onNotify(`${flagTargetOrder.orderNumber} moved to Issues / Hold.`);
                  setFlagTargetOrder(null);
                  setRefreshTick((t) => t + 1);
                }
              }}
              className="p-4 space-y-3"
            >
              <div>
                <label className="block font-semibold mb-1">Issue Category *</label>
                <select
                  value={flagIssueType}
                  onChange={(e) => setFlagIssueType(e.target.value as OrderIssueHoldType)}
                  className="mi-input py-1.5 w-full"
                >
                  {ISSUE_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Responsible Employee</label>
                <select
                  value={flagRespEmployeeId}
                  onChange={(e) => setFlagRespEmployeeId(e.target.value)}
                  className="mi-input py-1.5 w-full"
                >
                  <option value="">Auto ({flagTargetOrder.responsibleEmployeeName})</option>
                  {staffOptions.map((u) => (
                    <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-rose-700 dark:text-rose-300 mb-1">Issue Reason *</label>
                <textarea
                  rows={3}
                  required
                  value={flagReason}
                  onChange={(e) => setFlagReason(e.target.value)}
                  placeholder="Describe the blocking problem clearly..."
                  className="mi-input w-full"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Action Required</label>
                <input
                  type="text"
                  value={flagActionRequired}
                  onChange={(e) => setFlagActionRequired(e.target.value)}
                  placeholder="e.g., Confirm substitute item with shopkeeper"
                  className="mi-input py-1.5 w-full"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setFlagTargetOrder(null)} className="mi-btn-outline">
                  Cancel
                </button>
                <button type="submit" disabled={flagBusy} className="mi-btn-danger px-4 py-1.5 font-semibold disabled:opacity-50">
                  {flagBusy ? 'Saving...' : 'Move to Issues / Hold'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: RESOLVE ISSUE / RESTORE TO WORKFLOW STAGE */}
      {resolveTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] overflow-hidden text-xs">
            <div className="px-4 py-3 border-b border-[var(--erp-border)] flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-[var(--erp-text)]">
                  Resolve Issue — {resolveTargetOrder.orderNumber}
                </h3>
                <p className="text-[11px] text-[var(--erp-muted)]">
                  Clears hold and returns order cleanly to its workflow stage with permanent audit trail.
                </p>
              </div>
              <button type="button" onClick={() => setResolveTargetOrder(null)} className="text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!resolveNote.trim()) return;
                setResolveBusy(true);
                const r = await resolveOrderIssueHold(resolveTargetOrder.id, {
                  resolutionNote: resolveNote.trim(),
                  targetStage: resolveTargetStage,
                  reassignDeliveryBoyId:
                    resolveTargetStage === 'DELIVERY_ASSIGNED' && resolveReassignBoyId
                      ? resolveReassignBoyId
                      : undefined,
                });
                setResolveBusy(false);
                if (!r.success) onNotify(r.error || 'Could not resolve issue', 'err');
                else {
                  onNotify(
                    `${resolveTargetOrder.orderNumber} resolved and restored to ${STAGE_META[r.primaryWorkflowStage || resolveTargetStage].shortLabel}.`
                  );
                  setResolveTargetOrder(null);
                  setRefreshTick((t) => t + 1);
                }
              }}
              className="p-4 space-y-3"
            >
              {resolveTargetOrder.issueSummary && (
                <div className="p-2.5 rounded-lg border border-rose-500/25 bg-rose-500/8 space-y-0.5">
                  <div className="font-semibold text-rose-800 dark:text-rose-200">
                    {resolveTargetOrder.issueSummary.issueType.replace(/_/g, ' ')}
                  </div>
                  <div className="text-[var(--erp-text)]">{resolveTargetOrder.issueSummary.reason}</div>
                  <div className="text-[10px] text-[var(--erp-muted)]">
                    Responsible: {resolveTargetOrder.issueSummary.responsibleEmployeeName}
                  </div>
                </div>
              )}
              <div>
                <label className="block font-semibold mb-1">Restore to Workflow Stage *</label>
                <select
                  value={resolveTargetStage}
                  onChange={(e) => setResolveTargetStage(e.target.value as OrderPrimaryWorkflowStage)}
                  className="mi-input py-1.5 w-full font-semibold"
                >
                  {RESTORE_STAGE_OPTIONS.map((st) => (
                    <option key={st.value} value={st.value}>
                      {st.label}
                      {resolveTargetOrder.issueSummary?.previousWorkflowStage === st.value ? ' (Previous Stage)' : ''}
                    </option>
                  ))}
                </select>
              </div>
              {resolveTargetStage === 'DELIVERY_ASSIGNED' && (
                <div>
                  <label className="block font-semibold mb-1">Delivery Boy (Optional Reassign)</label>
                  <select
                    value={resolveReassignBoyId}
                    onChange={(e) => setResolveReassignBoyId(e.target.value)}
                    className="mi-input py-1.5 w-full"
                  >
                    <option value="">Keep Current ({resolveTargetOrder.deliveryBoyName || 'None'})</option>
                    {deliveryBoys.map((db) => (
                      <option key={db.id} value={db.id}>{db.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block font-semibold mb-1">Resolution Note *</label>
                <textarea
                  rows={3}
                  required
                  value={resolveNote}
                  onChange={(e) => setResolveNote(e.target.value)}
                  placeholder="Enter how the issue was resolved..."
                  className="mi-input w-full"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setResolveTargetOrder(null)} className="mi-btn-outline">
                  Cancel
                </button>
                <button type="submit" disabled={resolveBusy} className="mi-btn-primary px-4 py-1.5 font-semibold disabled:opacity-50">
                  {resolveBusy ? 'Restoring...' : 'Resolve & Restore Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: RETURN FOR PACKING CORRECTION */}
      {returnTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] overflow-hidden text-xs">
            <div className="px-4 py-3 border-b border-[var(--erp-border)] flex items-center justify-between">
              <h3 className="font-bold text-sm text-[var(--erp-text)]">
                Return for Packing Correction — {returnTargetOrder.orderNumber}
              </h3>
              <button type="button" onClick={() => setReturnTargetOrder(null)} className="text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!returnReason.trim()) return;
                setReturnBusy(true);
                const r = await returnOrderForPacking(returnTargetOrder.id, returnReason.trim());
                setReturnBusy(false);
                if (!r.success) onNotify(r.error || 'Return failed', 'err');
                else {
                  onNotify(`${returnTargetOrder.orderNumber} returned to packing queue.`);
                  setReturnTargetOrder(null);
                  setRefreshTick((t) => t + 1);
                }
              }}
              className="p-4 space-y-3"
            >
              <p className="text-[var(--erp-muted)]">
                Order will return to the packing queue with full version history preserved.
              </p>
              <div>
                <label className="block font-semibold text-rose-700 dark:text-rose-300 mb-1">
                  Mandatory Reason / Correction Note *
                </label>
                <textarea
                  rows={3}
                  required
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="e.g., Missing 1 carton, recount nag..."
                  className="mi-input w-full"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setReturnTargetOrder(null)} className="mi-btn-outline">
                  Cancel
                </button>
                <button type="submit" disabled={returnBusy} className="mi-btn-danger px-4 py-1.5 font-semibold disabled:opacity-50">
                  {returnBusy ? 'Returning...' : 'Return to Packing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REASSIGN STUCK PACKER */}
      {reassignTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] overflow-hidden text-xs">
            <div className="px-4 py-3 border-b border-[var(--erp-border)] flex items-center justify-between">
              <h3 className="font-bold text-sm text-[var(--erp-text)]">
                Reassign Packer — {reassignTargetOrder.orderNumber}
              </h3>
              <button type="button" onClick={() => setReassignTargetOrder(null)} className="text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!reassignReason.trim()) return;
                setReassignBusy(true);
                const r = await reassignStuckPacker(reassignTargetOrder.id, {
                  packerId: reassignPackerId || undefined,
                  reason: reassignReason.trim(),
                });
                setReassignBusy(false);
                if (!r.success) onNotify(r.error || 'Reassign failed', 'err');
                else {
                  onNotify(`${reassignTargetOrder.orderNumber} packer reassigned.`);
                  setReassignTargetOrder(null);
                  setRefreshTick((t) => t + 1);
                }
              }}
              className="p-4 space-y-3"
            >
              <div>
                <label className="block font-semibold mb-1">Target Packer</label>
                <select
                  value={reassignPackerId}
                  onChange={(e) => setReassignPackerId(e.target.value)}
                  className="mi-input py-1.5 w-full font-semibold"
                >
                  <option value="">Release to Common Packer Inbox</option>
                  {packersList.map((pk) => (
                    <option key={pk.id} value={pk.id}>{pk.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-rose-700 dark:text-rose-300 mb-1">Mandatory Reason *</label>
                <input
                  type="text"
                  required
                  value={reassignReason}
                  onChange={(e) => setReassignReason(e.target.value)}
                  placeholder="Reason for reassigning packer..."
                  className="mi-input py-1.5 w-full"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setReassignTargetOrder(null)} className="mi-btn-outline">
                  Cancel
                </button>
                <button type="submit" disabled={reassignBusy} className="mi-btn-primary px-4 py-1.5 disabled:opacity-50">
                  {reassignBusy ? 'Saving...' : 'Confirm Reassign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REJECT PENDING ORDER */}
      {rejectTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] overflow-hidden text-xs">
            <div className="px-4 py-3 border-b border-[var(--erp-border)] flex items-center justify-between">
              <h3 className="font-bold text-sm text-[var(--erp-text)]">
                Reject Order — {rejectTargetOrder.orderNumber}
              </h3>
              <button type="button" onClick={() => setRejectTargetOrder(null)} className="text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!rejectReason.trim()) return;
                try {
                  await rejectOrder(rejectTargetOrder.id, rejectReason.trim());
                  onNotify(`${rejectTargetOrder.orderNumber} moved to Cancelled / Returned.`);
                  setRejectTargetOrder(null);
                  setRefreshTick((t) => t + 1);
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Reject failed', 'err');
                }
              }}
              className="p-4 space-y-3"
            >
              <input
                type="text"
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Reason for rejecting order *"
                className="mi-input py-1.5 w-full"
              />
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setRejectTargetOrder(null)} className="mi-btn-outline">
                  Cancel
                </button>
                <button type="submit" className="mi-btn-danger px-4 py-1.5 font-semibold">
                  Reject Order
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
