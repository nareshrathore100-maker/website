import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Package,
  CheckCircle2,
  Search,
  Store,
  Briefcase,
  Layers,
  Eye,
  Info,
  AlertTriangle,
  Barcode,
  Plus,
  RefreshCw,
  PauseCircle,
  PlayCircle,
  ShieldAlert,
  ClipboardCheck,
  FileWarning,
  ArrowUpRight,
  Wrench,
  X,
  LayoutDashboard,
  WalletCards,
  UserCheck,
  BarChart3,
  Camera,
  ZoomIn,
  Clock,
  Box,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Save,
  Trash2,
  MessageSquare,
  Printer,
  Download,
  Send,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DailyPackingReportResponse, Order, Product, WarehouseDamageIssueType, isAdminRole } from '../../types';
import { getProductFlags } from '../../utils/productVisibility';
import { ROLE_MENU_REGISTRY } from '../../utils/menuRegistry';
import { RoleSidebarLayout, SidebarMenuNode } from '../layout/RoleSidebarLayout';
import { ExpenseWorkspace } from '../common/ExpenseWorkspace';
import { AccountCenterPanel } from '../common/AccountCenterPanel';
import { PhotoOrderViewerModal } from '../common/PhotoOrderViewerModal';
import { PhotoOrderSplitEntryModal } from '../common/PhotoOrderSplitEntryModal';
import { EmployeeKycSubmissionModal } from '../common/EmployeeKycSubmissionModal';
import { SparkKpiCard } from '../common/ErpCharts';
import { SafeImage } from '../common/SafeImage';
import { TeamChatModule } from '../chat/TeamChatModule';

interface PackingItemDraft {
  productId: string;
  productName: string;
  company?: string;
  productCode?: string;
  barcode?: string;
  unit: string;
  orderedQty: number;
  originalQty: number;
  casePack: number;
  packedCartons: number;
  packedPieces: number;
  packedQuantity: number;
  damageQuantity: number;
  extraQuantity: number;
  packingStatus: 'PENDING' | 'PACKED' | 'SHORT' | 'OUT_OF_STOCK' | 'HOLD' | 'REMOVED';
  packerNotes: string;
  quantityChangeReason: string;
  removedDuringPacking?: boolean;
  removedReason?: string;
  barcodeVerified: boolean;
  packedChecked?: boolean;
  completed?: boolean;
  addedDuringPacking?: boolean;
  addedBy?: string;
  replacedFromProductName?: string;
  billerModified?: boolean;
  billerOldQty?: number;
  billerNewQty?: number;
}

const DAMAGE_ISSUE_LABELS: Record<WarehouseDamageIssueType, string> = {
  DAMAGED: 'फटा / टूटा माल (Damaged)',
  EXPIRED: 'एक्सपायर्ड बैच (Expired)',
  LEAKAGE: 'लीकेज / तेल रिसाव (Leakage)',
  BROKEN: 'पैकेट/कांच टूटा (Broken)',
  WRONG_PRODUCT: 'गलत उत्पाद मिला (Wrong Product)',
  OPEN_CARTON: 'खुला कार्टन / कम पीस (Open Carton)',
};

const SHORT_REASONS = [
  'गोदाम में स्टॉक कम उपलब्ध',
  'गोदाम में स्टॉक उपलब्ध नहीं (Out of Stock)',
  'माल डैमेज / एक्सपायरी बैच मिला',
  'कस्टमर ने मात्रा कम करवाई',
];

export const PackingModule: React.FC = () => {
  const {
    currentUser,
    orders,
    products,
    packingRequests,
    shortageReports,
    warehouseDamageReports,
    companySettings,
    startOrderPacking,
    savePackingProgress,
    completeOrderPacking,
    createPackingRequest,
    setOrderPackingPriority,
    holdOrderPacking,
    resumeOrderPacking,
    submitPackingClarification,
    fetchDailyPackingReport,
    openOrderDiscussion,
    chatUnreadCount,
    reportWarehouseDamage,
    effectiveProductVisibility,
  } = useApp();

  const [activeMenuKey, setActiveMenuKey] = useState<string>('PK_DASHBOARD');
  const [activeSubmenuKey, setActiveSubmenuKey] = useState<string>('PK_DASH_OVERVIEW');
  const [activeTab, setActiveTab] = useState<
    | 'PENDING_PACKING'
    | 'IN_PROGRESS'
    | 'ON_HOLD'
    | 'COMPLETE_PACKING'
    | 'PACKING_HISTORY'
    | 'REQUESTS'
    | 'SHORTAGES'
    | 'DAMAGE'
  >('PENDING_PACKING');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterVillage, setFilterVillage] = useState('ALL');
  const [filterSalesman, setFilterSalesman] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  useEffect(() => {
    const iv = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => {
    const onGlobalNav = (ev: Event) => {
      const detail = (ev as CustomEvent<{ targetTab?: string }>).detail;
      if (!detail?.targetTab) return;
      if (detail.targetTab === 'orders' || detail.targetTab === 'packing') {
        setActiveMenuKey('PK_PACKING');
        setActiveSubmenuKey('PK_PACK_QUEUE');
        setActiveTab('PENDING_PACKING');
      } else if (detail.targetTab === 'expenses') {
        setActiveMenuKey('PK_EXPENSES');
        setActiveSubmenuKey('PK_EXP_MY');
      } else if (detail.targetTab === 'chat') {
        setActiveMenuKey('PK_TEAM_CHAT');
        setActiveSubmenuKey('PK_CHAT_HOME');
      }
    };
    window.addEventListener('erp:navigate', onGlobalNav);
    return () => window.removeEventListener('erp:navigate', onGlobalNav);
  }, []);
  const [filterSource, setFilterSource] = useState<'ALL' | 'SHOPKEEPER' | 'SALESMAN' | 'BILLER'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<
    'ALL' | 'URGENT' | 'OLDEST' | 'TODAY_DELIVERY' | 'NORMAL' | 'HOLD'
  >('ALL');
  const [submitting, setSubmitting] = useState(false);
  const [globalNotice, setGlobalNotice] = useState<string | null>(null);

  // Selected Order for Packing Modal (Packer NEVER sees rates/financial totals)
  const [selectedOrderForPacking, setSelectedOrderForPacking] = useState<Order | null>(null);
  const [packingItemsState, setPackingItemsState] = useState<PackingItemDraft[]>([]);
  const [packedCartonsCount, setPackedCartonsCount] = useState<number>(1);
  const [packedTheliCount, setPackedTheliCount] = useState<number>(0);
  const [packedKattaCount, setPackedKattaCount] = useState<number>(0);
  const [otherPackageCount, setOtherPackageCount] = useState<number>(0);
  const [packingNotes, setPackingNotes] = useState<string>('');
  const [dispatchMode, setDispatchMode] = useState<'FULL' | 'PARTIAL_DISPATCH' | 'HOLD'>('FULL');
  const [createBackorder, setCreateBackorder] = useState<boolean>(true);
  const [holdReason, setHoldReason] = useState<string>('');
  const [checklist, setChecklist] = useState({
    allAvailableChecked: false,
    quantityVerified: false,
    missingChecked: false,
    extraItemApproved: true,
    nagCountEntered: false,
    remarksEntered: false,
  });
  const [packError, setPackError] = useState<string | null>(null);
  const [packingStep, setPackingStep] = useState<'STEP_A_OVERVIEW' | 'STEP_B_ITEMS' | 'STEP_C_DETAILS' | 'STEP_D_SUMMARY'>('STEP_A_OVERVIEW');
  const [currentItemIndex, setCurrentItemIndex] = useState<number>(0);
  const [savingProgress, setSavingProgress] = useState<boolean>(false);
  const [lastAutoSavedAt, setLastAutoSavedAt] = useState<string | null>(null);
  const [packingSessionStartedAt, setPackingSessionStartedAt] = useState<string | null>(null);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Barcode scanner state
  const [scanInput, setScanInput] = useState('');
  const [scanFeedback, setScanFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [highlightedProductId, setHighlightedProductId] = useState<string | null>(null);
  const qtyInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Add Item During Packing panel
  const [showAddItemPanel, setShowAddItemPanel] = useState(false);
  const [addSearch, setAddSearch] = useState('');
  const [addProductId, setAddProductId] = useState('');
  const [addCartons, setAddCartons] = useState(1);
  const [addPieces, setAddPieces] = useState(0);
  const [addReason, setAddReason] = useState('');
  const [addSubmitting, setAddSubmitting] = useState(false);

  // Increase Qty / Replace Item inline modal inside Packing Workspace
  const [increaseModalItem, setIncreaseModalItem] = useState<PackingItemDraft | null>(null);
  const [incCartons, setIncCartons] = useState(0);
  const [incPieces, setIncPieces] = useState(0);
  const [incReason, setIncReason] = useState('');

  const [replaceModalItem, setReplaceModalItem] = useState<PackingItemDraft | null>(null);
  const [repProductId, setRepProductId] = useState('');
  const [repCartons, setRepCartons] = useState(0);
  const [repPieces, setRepPieces] = useState(0);
  const [repReason, setRepReason] = useState('');
  const [repConsent, setRepConsent] = useState(false);
  const [repConsentNote, setRepConsentNote] = useState('');

  // Quick Hold Prompt Modal
  const [holdOrderTarget, setHoldOrderTarget] = useState<Order | null>(null);
  const [holdModalReason, setHoldModalReason] = useState('');

  // Packing Slip + Photo Order Viewer + Mistake Correction Modal
  const [viewingPackingSlip, setViewingPackingSlip] = useState<Order | null>(null);
  const [viewingPhotoOrder, setViewingPhotoOrder] = useState<Order | null>(null);
  const [splitPhotoEntryOrder, setSplitPhotoEntryOrder] = useState<Order | null>(null);
  const [correctionOrder, setCorrectionOrder] = useState<Order | null>(null);
  const [corrProductId, setCorrProductId] = useState('');
  const [corrQty, setCorrQty] = useState(0);
  const [corrCartonsNag, setCorrCartonsNag] = useState(1);
  const [corrTheliNag, setCorrTheliNag] = useState(0);
  const [corrKattaNag, setCorrKattaNag] = useState(0);
  const [corrOtherNag, setCorrOtherNag] = useState(0);
  const [corrReason, setCorrReason] = useState('');

  // Warehouse Damage Report Modal / Tab Form
  const [damageForm, setDamageForm] = useState({
    orderId: '',
    productId: products[0]?.id || '',
    issueType: 'DAMAGED' as WarehouseDamageIssueType,
    casesCount: 1,
    piecesCount: 0,
    reason: '',
    notes: '',
  });
  const [damageMsg, setDamageMsg] = useState<string | null>(null);
  const [kycModalOpen, setKycModalOpen] = useState(false);

  // Active Modal Hold Packing + Clarification Request State + Daily Packing Report State
  const [activeHoldModalOpen, setActiveHoldModalOpen] = useState(false);
  const [activeHoldReason, setActiveHoldReason] = useState('');
  const [clarificationTargetOrder, setClarificationTargetOrder] = useState<Order | null>(null);
  const [clarificationForm, setClarificationForm] = useState({
    productId: '',
    productName: '',
    originalQty: '',
    modifiedQty: '',
    issueDescription: '',
    requiredClarification: '',
    photoDataUrl: '',
  });
  const [clarificationSubmitting, setClarificationSubmitting] = useState(false);
  const [dailyReportData, setDailyReportData] = useState<DailyPackingReportResponse | null>(null);
  const [dailyReportLoading, setDailyReportLoading] = useState(false);
  const [dailyReportDate, setDailyReportDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dailyReportPackerId, setDailyReportPackerId] = useState('ALL');
  const [dailyReportSource, setDailyReportSource] = useState('ALL');

  const perms = companySettings.rolePermissions;
  const canMarkOos = perms?.packerCanMarkOutOfStock ?? true;
  const requireNag = perms?.packerRequireNagCount ?? true;
  const canAddItems = perms?.packerCanAddItems ?? true;
  const canHoldOrPartial = perms?.packerCanHoldAndPartialDispatch ?? true;
  const canRemoveItems = perms?.packerCanRemoveItemsDuringPacking ?? true;

  const notify = (msg: string) => {
    setGlobalNotice(msg);
    setTimeout(() => setGlobalNotice(null), 4500);
  };

  const totalNagCount =
    (Number(packedCartonsCount) || 0) +
    (Number(packedTheliCount) || 0) +
    (Number(packedKattaCount) || 0) +
    (Number(otherPackageCount) || 0);

  const getOrderSourceKey = (order: Order): 'SHOPKEEPER' | 'SALESMAN' | 'BILLER' => {
    const role = String(order.placedByRole || '').toUpperCase();
    if (role === 'BILLER' || role === 'ADMIN' || role === 'SUPER_ADMIN') return 'BILLER';
    if (role === 'RETAILER' || role === 'SHOPKEEPER_SELF' || order.salesmanId === 'u-retailer') return 'SHOPKEEPER';
    return 'SALESMAN';
  };

  const getOrderSourceLabel = (order: Order): string => {
    const src = getOrderSourceKey(order);
    if (src === 'BILLER') return 'Biller / Office Order';
    if (src === 'SHOPKEEPER') return 'Shopkeeper Self Order';
    return 'Salesman Order';
  };

  const isEmergencyOrder = (order: Order): boolean =>
    Boolean(order.isEmergency || order.packingPriority === 'URGENT');

  const isRetailerSelfOrder = (order: Order): boolean => getOrderSourceKey(order) === 'SHOPKEEPER';

  const formatWaitingSince = (iso?: string): string => {
    if (!iso) return 'Just now';
    const diffMs = Math.max(0, nowTick - new Date(iso).getTime());
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    const remM = mins % 60;
    if (hrs < 24) return `${hrs}h ${remM}m`;
    const days = Math.floor(hrs / 24);
    return `${days}d ${hrs % 24}h`;
  };

  const getUsableCases = (p?: Product): number => {
    if (!p) return 0;
    return Math.max(0, (p.stockCases ?? 0) - (p.quarantineCases ?? 0));
  };

  // Centralized Packer Inbox: receive ALL approved eligible orders from all 3 sources + own assigned orders
  const scopedOrders = useMemo(() => {
    if (currentUser.role !== 'PACKER') return orders;
    return orders.filter(
      o =>
        o.status !== 'PENDING_APPROVAL' &&
        o.status !== 'CANCELLED' &&
        ((!o.assignedPackerId && !o.packerId) ||
          o.packerId === currentUser.id ||
          o.assignedPackerId === currentUser.id)
    );
  }, [orders, currentUser.role, currentUser.id]);

  const isPackingHistoryOrder = (o: Order): boolean =>
    Boolean(o.busyInvoiceNumber) ||
    ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY', 'PARTIALLY_DELIVERED', 'DELIVERED'].includes(o.status);

  const isCompletedStatus = (o: Order): boolean =>
    o.status === 'PACKED' ||
    o.status === 'PENDING_BILLING' ||
    isPackingHistoryOrder(o);

  const isHoldOrder = (o: Order): boolean =>
    (Boolean(o.isHoldOrder) ||
      o.packingPriority === 'HOLD' ||
      (Boolean(o.packingHoldInfo?.heldAt) && !o.packingHoldInfo?.resumedAt)) &&
    !isCompletedStatus(o);

  const isClarificationOrder = (o: Order): boolean =>
    o.status === 'PACKING_CORRECTION_PENDING' ||
    Boolean((o.packingClarifications || []).some(c => c.status === 'OPEN'));

  // Exact 5 Packing Stage Queues (Complete Packing auto-moves to Packing History once Bill Generated)
  const pendingPackingOrders = scopedOrders.filter(
    o =>
      !isHoldOrder(o) &&
      !isPackingHistoryOrder(o) &&
      (o.status === 'PENDING_PACKING' || o.status === 'APPROVED')
  );
  const inProgressOrders = scopedOrders.filter(
    o =>
      !isHoldOrder(o) &&
      !isPackingHistoryOrder(o) &&
      (o.status === 'PACKING_IN_PROGRESS' ||
        (o.isPartiallyPacked && !['PACKED', 'PENDING_BILLING'].includes(o.status)))
  );
  const holdOrders = scopedOrders.filter(isHoldOrder);
  const completePackingOrders = scopedOrders.filter(
    o =>
      !isHoldOrder(o) &&
      !o.busyInvoiceNumber &&
      (o.status === 'PACKED' || o.status === 'PENDING_BILLING')
  );
  const packingHistoryOrders = scopedOrders.filter(isPackingHistoryOrder);
  const clarificationOrders = scopedOrders.filter(isClarificationOrder);
  const readyForBillingOrders = completePackingOrders;
  const packingCompletedOrders = [...completePackingOrders, ...packingHistoryOrders];
  const emergencyActiveOrders = scopedOrders.filter(
    o => isEmergencyOrder(o) && !isCompletedStatus(o)
  );

  const todayYmd = new Date().toISOString().slice(0, 10);
  const completedTodayCount = packingCompletedOrders.filter(
    o => (o.packingCompletedAt || o.packedAt || o.createdAt).slice(0, 10) === todayYmd
  ).length;

  const pendingReqCount = packingRequests.filter(r => r.status === 'PENDING').length;
  const quarantinedCount = warehouseDamageReports.filter(w => w.quarantineStatus === 'QUARANTINED').length;

  const availableVillages = useMemo(
    () => Array.from(new Set(scopedOrders.map(o => o.village).filter(Boolean))).sort(),
    [scopedOrders]
  );
  const availableSalesmen = useMemo(
    () => Array.from(new Set(scopedOrders.map(o => o.salesmanName).filter(Boolean))).sort(),
    [scopedOrders]
  );

  const currentOrdersList = useMemo(() => {
    switch (activeTab) {
      case 'PENDING_PACKING':
        return pendingPackingOrders;
      case 'IN_PROGRESS':
        return inProgressOrders;
      case 'ON_HOLD':
        return holdOrders;
      case 'COMPLETE_PACKING':
        return completePackingOrders;
      case 'PACKING_HISTORY':
        return packingHistoryOrders;
      default:
        return pendingPackingOrders;
    }
  }, [
    activeTab,
    pendingPackingOrders,
    inProgressOrders,
    holdOrders,
    completePackingOrders,
    packingHistoryOrders,
  ]);

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const base = currentOrdersList.filter(o => {
      const matchSearch =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        (o.activePackingRefNumber && o.activePackingRefNumber.toLowerCase().includes(q)) ||
        o.retailerName.toLowerCase().includes(q) ||
        o.village.toLowerCase().includes(q) ||
        o.salesmanName.toLowerCase().includes(q);
      if (!matchSearch) return false;

      if (filterDate && o.createdAt.slice(0, 10) !== filterDate) return false;
      if (filterVillage !== 'ALL' && o.village !== filterVillage) return false;
      if (filterSalesman !== 'ALL' && o.salesmanName !== filterSalesman) return false;
      if (filterStatus !== 'ALL' && o.status !== filterStatus) return false;

      const src = getOrderSourceKey(o);
      if (filterSource !== 'ALL' && src !== filterSource) return false;

      if (priorityFilter === 'URGENT' && !isEmergencyOrder(o)) return false;
      if (priorityFilter === 'TODAY_DELIVERY' && o.packingPriority !== 'TODAY_DELIVERY') return false;
      if (priorityFilter === 'HOLD' && !isHoldOrder(o)) return false;
      if (priorityFilter === 'NORMAL' && (isEmergencyOrder(o) || o.packingPriority === 'HOLD' || o.packingPriority === 'TODAY_DELIVERY')) {
        return false;
      }
      return true;
    });

    if (priorityFilter === 'OLDEST') {
      return [...base].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    }
    return [...base].sort((a, b) => {
      const aUrg = isEmergencyOrder(a) && !isCompletedStatus(a) ? 2 : a.packingPriority === 'TODAY_DELIVERY' ? 1 : 0;
      const bUrg = isEmergencyOrder(b) && !isCompletedStatus(b) ? 2 : b.packingPriority === 'TODAY_DELIVERY' ? 1 : 0;
      if (bUrg !== aUrg) return bUrg - aUrg;
      const aDone = isCompletedStatus(a) ? 1 : 0;
      const bDone = isCompletedStatus(b) ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [currentOrdersList, searchTerm, filterDate, filterVillage, filterSalesman, filterStatus, filterSource, priorityFilter]);

  // Sync live order into modal if requests auto-approve or state updates
  const activeOrder = useMemo(
    () => (selectedOrderForPacking ? orders.find(o => o.id === selectedOrderForPacking.id) || selectedOrderForPacking : null),
    [selectedOrderForPacking, orders]
  );

  const hydrateDraftItems = (order: Order): PackingItemDraft[] => {
    const draftMap = new globalThis.Map(
      (order.packingProgressDraft?.itemsDraft || []).map(d => [d.productId, d])
    );
    const modMap = new globalThis.Map<string, { oldQty?: number; newQty?: number }>();
    for (const mod of order.billerModifications || []) {
      for (const ch of mod.changes || []) {
        const prev = modMap.get(ch.productId);
        modMap.set(ch.productId, {
          oldQty: prev?.oldQty ?? ch.originalQty,
          newQty: ch.newQty,
        });
      }
    }
    const origSnapMap = new globalThis.Map(
      (order.originalOrderSnapshot?.items || []).map(si => [si.productId, si.quantity])
    );

    return order.items.map(item => {
      const prod = products.find(p => p.id === item.productId);
      const savedDraft = draftMap.get(item.productId);
      const casePack = prod?.casePack || item.casePack || 1;
      const initialPackedQty = savedDraft
        ? savedDraft.packedQuantity
        : item.packedQuantity !== undefined
        ? item.packedQuantity
        : item.quantity;
      const initialCartons = savedDraft ? savedDraft.packedCartons : Math.floor(initialPackedQty / casePack);
      const initialPieces = savedDraft ? savedDraft.packedPieces : initialPackedQty % casePack;
      const initialStatus: PackingItemDraft['packingStatus'] = savedDraft
        ? savedDraft.packingStatus
        : item.packingStatus === 'REPLACED'
        ? 'PACKED'
        : item.packingStatus || (initialPackedQty === 0 ? 'OUT_OF_STOCK' : initialPackedQty < item.quantity ? 'SHORT' : 'PACKED');

      const snapOldQty = origSnapMap.get(item.productId) ?? item.originalQuantity;
      const billerMod = modMap.get(item.productId);
      const wasModifiedByBiller =
        Boolean(billerMod) || (snapOldQty !== undefined && snapOldQty !== item.quantity);

      return {
        productId: item.productId,
        productName: item.productName,
        company: item.company || prod?.company,
        productCode: prod?.productCode,
        barcode: prod?.barcode,
        unit: item.unit,
        orderedQty: item.quantity,
        originalQty: snapOldQty ?? item.quantity,
        casePack,
        packedCartons: initialCartons,
        packedPieces: initialPieces,
        packedQuantity: initialPackedQty,
        damageQuantity: item.damageQuantity || 0,
        extraQuantity: Math.max(0, initialPackedQty - item.quantity),
        packingStatus: initialStatus,
        packerNotes: savedDraft?.packerNotes ?? item.packerNotes ?? '',
        quantityChangeReason: savedDraft?.quantityChangeReason ?? item.quantityChangeReason ?? '',
        removedDuringPacking: Boolean(item.removedDuringPacking),
        removedReason: item.removedReason || '',
        barcodeVerified: Boolean(savedDraft?.barcodeVerified ?? item.barcodeVerified),
        packedChecked: Boolean(savedDraft?.packedChecked ?? item.packedChecked ?? savedDraft?.completed),
        completed: Boolean(savedDraft?.completed ?? savedDraft?.packedChecked ?? item.packedChecked),
        addedDuringPacking: item.addedDuringPacking,
        addedBy: item.addedBy,
        replacedFromProductName: item.replacedFromProductName,
        billerModified: wasModifiedByBiller,
        billerOldQty: billerMod?.oldQty ?? snapOldQty,
        billerNewQty: billerMod?.newQty ?? item.quantity,
      };
    });
  };

  const persistProgressSnapshot = async (
    orderId: string,
    items: PackingItemDraft[],
    itemIdx: number,
    boxes = packedCartonsCount,
    theli = packedTheliCount,
    katta = packedKattaCount,
    other = otherPackageCount,
    notes = packingNotes
  ) => {
    setSavingProgress(true);
    const res = await savePackingProgress(orderId, {
      currentItemIndex: Math.max(0, Math.min(itemIdx, Math.max(0, items.length - 1))),
      itemsDraft: items.map(it => ({
        productId: it.productId,
        packedQuantity: it.packedQuantity,
        packedCartons: it.packedCartons,
        packedPieces: it.packedPieces,
        packingStatus: it.packingStatus === 'REMOVED' ? 'OUT_OF_STOCK' : it.packingStatus,
        quantityChangeReason: it.removedDuringPacking
          ? it.removedReason || it.quantityChangeReason || undefined
          : it.quantityChangeReason || undefined,
        packerNotes: it.packerNotes || undefined,
        barcodeVerified: it.barcodeVerified,
        packedChecked: Boolean(it.packedChecked),
        completed: Boolean(it.completed || it.packedChecked),
      })),
      boxesCount: Number(boxes) || 0,
      theliCount: Number(theli) || 0,
      kattaCount: Number(katta) || 0,
      otherCount: Number(other) || 0,
      packingNotes: notes || undefined,
    });
    setSavingProgress(false);
    if (res.success) {
      setLastAutoSavedAt(new Date().toISOString());
    }
  };

  const scheduleAutoSave = (
    orderId: string,
    items: PackingItemDraft[],
    itemIdx: number,
    boxes = packedCartonsCount,
    theli = packedTheliCount,
    katta = packedKattaCount,
    other = otherPackageCount,
    notes = packingNotes
  ) => {
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(() => {
      void persistProgressSnapshot(orderId, items, itemIdx, boxes, theli, katta, other, notes);
    }, 550);
  };

  const handleOpenPackingModal = (order: Order) => {
    const draft = order.packingProgressDraft;
    const holdSnap = order.packingHoldInfo;
    const hydrated = hydrateDraftItems(order);
    setSelectedOrderForPacking(order);
    setPackError(null);
    setScanInput('');
    setScanFeedback(null);
    setHighlightedProductId(null);
    setShowAddItemPanel(false);
    setActiveHoldModalOpen(false);
    setActiveHoldReason(order.holdReason || holdSnap?.holdReason || '');
    const initCartons = draft?.boxesCount ?? order.cartonPackageCount ?? order.packedBoxesCount ?? 0;
    const initThaila = draft?.theliCount ?? order.thailaPackageCount ?? order.packedTheliCount ?? 0;
    const initKatta = draft?.kattaCount ?? order.kattaPackageCount ?? order.packedKattaCount ?? 0;
    const initLoose = draft?.otherCount ?? order.loosePackageCount ?? order.otherPackageCount ?? 0;
    setPackedCartonsCount(initCartons);
    setPackedTheliCount(initThaila);
    setPackedKattaCount(initKatta);
    setOtherPackageCount(initLoose);
    setPackingNotes(draft?.packingNotes ?? order.packingNotes ?? '');
    setDispatchMode(order.isPartiallyPacked ? 'PARTIAL_DISPATCH' : 'FULL');
    setHoldReason(order.holdReason || '');
    setCreateBackorder(true);
    setChecklist({
      allAvailableChecked: false,
      quantityVerified: false,
      missingChecked: false,
      extraItemApproved: true,
      nagCountEntered: initCartons + initThaila + initKatta + initLoose > 0,
      remarksEntered: Boolean(draft?.packingNotes || order.packingNotes),
    });
    setPackingItemsState(hydrated);
    const savedIndex = Math.max(0, Math.min(draft?.currentItemIndex ?? 0, Math.max(0, hydrated.length - 1)));
    setCurrentItemIndex(savedIndex);
    setPackingSessionStartedAt(order.packingStartedAt || draft?.startedAt || null);
    setLastAutoSavedAt(draft?.lastSavedAt || null);
    setPackingStep(order.status === 'PACKING_IN_PROGRESS' && draft ? 'STEP_B_ITEMS' : 'STEP_A_OVERVIEW');
  };

  const handleResumeOrderPacking = async (order: Order) => {
    const res = await resumeOrderPacking(order.id);
    if (!res.success) {
      notify(res.error || 'Could not resume packing.');
      return;
    }
    notify(`Resumed packing for ${order.orderNumber} with saved checklist & material state.`);
    handleOpenPackingModal(res.order || order);
  };

  const handleStartPackingStepA = async () => {
    if (!activeOrder) return;
    setPackError(null);
    if (activeOrder.status === 'PENDING_PACKING' || activeOrder.status === 'APPROVED') {
      const res = await startOrderPacking(activeOrder.id);
      if (!res.success) {
        setPackError(
          res.error ||
            'यह ऑर्डर किसी अन्य पैकर द्वारा पहले ही क्लेम किया जा चुका है (Locked by another packer)।'
        );
        return;
      }
    }
    const nowIso = activeOrder.packingStartedAt || new Date().toISOString();
    setPackingSessionStartedAt(nowIso);
    setPackingStep('STEP_B_ITEMS');
    void persistProgressSnapshot(activeOrder.id, packingItemsState, currentItemIndex);
  };

  const updateItemPackedQty = (productId: string, cartons: number, pieces: number, damageQty?: number) => {
    setPackingItemsState(prev => {
      const next = prev.map(it => {
        if (it.productId !== productId) return it;
        const safeCartons = Math.max(0, cartons);
        const safePieces = Math.max(0, pieces);
        const safeDamage = damageQty !== undefined ? Math.max(0, damageQty) : it.damageQuantity;
        const totalQty = safeCartons * it.casePack + safePieces;
        const extraQty = Math.max(0, totalQty - it.orderedQty);
        let status: PackingItemDraft['packingStatus'] = 'PACKED';
        if (totalQty === 0) status = it.removedDuringPacking ? 'REMOVED' : 'OUT_OF_STOCK';
        else if (totalQty < it.orderedQty) status = 'SHORT';

        return {
          ...it,
          packedCartons: safeCartons,
          packedPieces: safePieces,
          packedQuantity: totalQty,
          damageQuantity: safeDamage,
          extraQuantity: extraQty,
          removedDuringPacking: totalQty > 0 ? false : it.removedDuringPacking,
          packingStatus: status,
          packedChecked: true,
          completed: true,
        };
      });
      if (activeOrder) {
        scheduleAutoSave(activeOrder.id, next, currentItemIndex);
      }
      return next;
    });
  };

  const toggleItemPackedChecked = (productId: string) => {
    setPackingItemsState(prev => {
      const next = prev.map(it => {
        if (it.productId !== productId) return it;
        const nextChecked = !it.packedChecked;
        return {
          ...it,
          packedChecked: nextChecked,
          completed: nextChecked,
        };
      });
      if (activeOrder) {
        scheduleAutoSave(activeOrder.id, next, currentItemIndex);
      }
      return next;
    });
  };

  const markItemRemoved = (productId: string, reason?: string) => {
    if (!canRemoveItems) return;
    setPackingItemsState(prev => {
      const next = prev.map(it =>
        it.productId === productId
          ? {
              ...it,
              packedCartons: 0,
              packedPieces: 0,
              packedQuantity: 0,
              extraQuantity: 0,
              removedDuringPacking: true,
              removedReason: reason ?? (it.removedReason || 'Removed during packing'),
              quantityChangeReason: reason ?? (it.removedReason || 'Removed during packing'),
              packingStatus: 'REMOVED' as const,
              packedChecked: true,
              completed: true,
            }
          : it
      );
      if (activeOrder) void persistProgressSnapshot(activeOrder.id, next, currentItemIndex);
      return next;
    });
  };

  const updateItemReason = (productId: string, reason: string) => {
    setPackingItemsState(prev => {
      const next = prev.map(it => (it.productId === productId ? { ...it, quantityChangeReason: reason } : it));
      if (activeOrder) scheduleAutoSave(activeOrder.id, next, currentItemIndex);
      return next;
    });
  };

  const markItemFull = (productId: string) => {
    setPackingItemsState(prev => {
      const next = prev.map(it =>
        it.productId === productId
          ? {
              ...it,
              packedCartons: Math.floor(it.orderedQty / it.casePack),
              packedPieces: it.orderedQty % it.casePack,
              packedQuantity: it.orderedQty,
              damageQuantity: 0,
              packingStatus: 'PACKED' as const,
              packerNotes: '',
              quantityChangeReason: '',
              packedChecked: true,
              completed: true,
            }
          : it
      );
      if (activeOrder) void persistProgressSnapshot(activeOrder.id, next, currentItemIndex);
      return next;
    });
  };

  const markItemOutOfStock = (productId: string) => {
    if (!canMarkOos) return;
    setPackingItemsState(prev => {
      const next = prev.map(it =>
        it.productId === productId
          ? {
              ...it,
              packedCartons: 0,
              packedPieces: 0,
              packedQuantity: 0,
              packingStatus: 'OUT_OF_STOCK' as const,
              quantityChangeReason: 'गोदाम में स्टॉक उपलब्ध नहीं (Out of Stock)',
              packerNotes: 'गोदाम में स्टॉक उपलब्ध नहीं (Out of Stock)',
              packedChecked: true,
              completed: true,
            }
          : it
      );
      if (activeOrder) void persistProgressSnapshot(activeOrder.id, next, currentItemIndex);
      return next;
    });
  };

  const handlePackAllFull = () => {
    setPackingItemsState(prev => {
      const next = prev.map(it => ({
        ...it,
        packedCartons: Math.floor(it.orderedQty / it.casePack),
        packedPieces: it.orderedQty % it.casePack,
        packedQuantity: it.orderedQty,
        damageQuantity: 0,
        packingStatus: 'PACKED' as const,
        packerNotes: '',
        quantityChangeReason: '',
        packedChecked: true,
        completed: true,
      }));
      if (activeOrder) void persistProgressSnapshot(activeOrder.id, next, currentItemIndex);
      return next;
    });
  };

  const goToItemIndex = (nextIdx: number, markCurrentCompleted = false) => {
    const safeIdx = Math.max(0, Math.min(nextIdx, Math.max(0, packingItemsState.length - 1)));
    let nextItems = packingItemsState;
    if (markCurrentCompleted && packingItemsState[currentItemIndex]) {
      const cur = packingItemsState[currentItemIndex];
      nextItems = packingItemsState.map((it, idx) =>
        idx === currentItemIndex ? { ...it, completed: true } : it
      );
      setPackingItemsState(nextItems);
      // Validate short reason on current item before moving forward if moving to next
      if (
        nextIdx > currentItemIndex &&
        !cur.removedDuringPacking &&
        cur.packedQuantity < cur.orderedQty &&
        !cur.quantityChangeReason.trim() &&
        !cur.packerNotes.trim()
      ) {
        setPackError(`${cur.productName}: कम पैक या Out-of-Stock होने का कारण चुनें/लिखें।`);
        return;
      }
      if (nextIdx > currentItemIndex && cur.removedDuringPacking && !(cur.removedReason || cur.quantityChangeReason).trim()) {
        setPackError(`${cur.productName}: आइटम हटाने का कारण दर्ज करें।`);
        return;
      }
    }
    setPackError(null);
    setCurrentItemIndex(safeIdx);
    if (activeOrder) {
      void persistProgressSnapshot(activeOrder.id, nextItems, safeIdx);
    }
  };

  // Barcode / Product Code Scan handler
  const handleBarcodeScan = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const code = scanInput.trim().toLowerCase();
    if (!code) return;

    const matchedDraft = packingItemsState.find(
      it =>
        (it.barcode && it.barcode.toLowerCase() === code) ||
        (it.productCode && it.productCode.toLowerCase() === code)
    );

    if (matchedDraft) {
      const prod = products.find(p => p.id === matchedDraft.productId);
      const usableCases = getUsableCases(prod);
      setPackingItemsState(prev =>
        prev.map(it => (it.productId === matchedDraft.productId ? { ...it, barcodeVerified: true } : it))
      );
      setHighlightedProductId(matchedDraft.productId);
      setScanFeedback({
        ok: true,
        msg: `सत्यापित: ${matchedDraft.productName} · कोड: ${matchedDraft.productCode || matchedDraft.barcode} · उपलब्ध स्टॉक: ${usableCases} पेटी`,
      });
      setTimeout(() => {
        qtyInputRefs.current[matchedDraft.productId]?.focus();
        qtyInputRefs.current[matchedDraft.productId]?.select();
      }, 60);
      setScanInput('');
      return;
    }

    const masterMatch = products.find(
      p => (p.barcode && p.barcode.toLowerCase() === code) || (p.productCode && p.productCode.toLowerCase() === code)
    );
    if (masterMatch) {
      setScanFeedback({
        ok: false,
        msg: `चेतावनी: "${masterMatch.name}" (${masterMatch.productCode}) इस ऑर्डर की सूची में नहीं है! जोड़ने हेतु "नया आइटम जोड़ें" का उपयोग करें।`,
      });
    } else {
      setScanFeedback({
        ok: false,
        msg: `अज्ञात कोड "${scanInput.trim()}" — कोई उत्पाद नहीं मिला। कृपया सही Barcode या Product Code स्कैन करें।`,
      });
    }
  };

  // Add Item During Packing submit
  const handleAddItemRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder || !addProductId || !addReason.trim()) return;
    setAddSubmitting(true);
    setPackError(null);

    const res = await createPackingRequest({
      orderId: activeOrder.id,
      requestType: 'ADD_ITEM',
      productId: addProductId,
      requestedCartons: addCartons,
      requestedPieces: addPieces,
      reason: addReason.trim(),
    });
    setAddSubmitting(false);

    if (!res.success) {
      setPackError(res.error || 'नया आइटम जोड़ने में समस्या आई।');
      return;
    }

    const prod = products.find(p => p.id === addProductId);
    const cp = prod?.casePack || 1;
    const reqUnits = addCartons * cp + addPieces;
    const autoApplied = isAdminRole(currentUser.role) || perms?.packerRequireApprovalForAdd === false;

    if (autoApplied && prod) {
      setPackingItemsState(prev => {
        const exists = prev.find(x => x.productId === prod.id);
        if (exists) {
          const nextUnits = exists.packedQuantity + reqUnits;
          return prev.map(x =>
            x.productId === prod.id
              ? {
                  ...x,
                  orderedQty: x.orderedQty + reqUnits,
                  packedQuantity: nextUnits,
                  packedCartons: Math.floor(nextUnits / cp),
                  packedPieces: nextUnits % cp,
                  addedDuringPacking: true,
                  addedBy: currentUser.name,
                }
              : x
          );
        }
        return [
          ...prev,
          {
            productId: prod.id,
            productName: prod.name,
            company: prod.company,
            productCode: prod.productCode,
            barcode: prod.barcode,
            unit: prod.unit,
            orderedQty: reqUnits,
            originalQty: 0,
            casePack: cp,
            packedCartons: Math.floor(reqUnits / cp),
            packedPieces: reqUnits % cp,
            packedQuantity: reqUnits,
            damageQuantity: 0,
            extraQuantity: 0,
            packingStatus: 'PACKED',
            packerNotes: `Added: ${addReason.trim()}`,
            quantityChangeReason: '',
            barcodeVerified: false,
            addedDuringPacking: true,
            addedBy: currentUser.name,
          },
        ];
      });
      notify(`${prod.name} ऑर्डर ${activeOrder.orderNumber} में जोड़ा गया!`);
    } else {
      notify(`${prod?.name} जोड़ने का अनुरोध Admin/Biller को अप्रूवल के लिए भेजा गया!`);
    }
    setShowAddItemPanel(false);
    setAddProductId('');
    setAddCartons(1);
    setAddPieces(0);
    setAddReason('');
  };

  // Increase Qty Request submit
  const handleIncreaseRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder || !increaseModalItem || !incReason.trim()) return;
    const reqUnits = incCartons * increaseModalItem.casePack + incPieces;
    if (reqUnits <= increaseModalItem.orderedQty) {
      setPackError('बढ़ाने की मात्रा वर्तमान आर्डर मात्रा से अधिक होनी चाहिए।');
      return;
    }

    const res = await createPackingRequest({
      orderId: activeOrder.id,
      requestType: 'INCREASE_QTY',
      productId: increaseModalItem.productId,
      requestedCartons: incCartons,
      requestedPieces: incPieces,
      requestedQty: reqUnits,
      reason: incReason.trim(),
    });
    if (!res.success) {
      setPackError(res.error || 'मात्रा बढ़ाने का अनुरोध विफल रहा।');
      return;
    }

    const autoApplied = isAdminRole(currentUser.role) || perms?.packerRequireApprovalForIncrease === false;
    if (autoApplied) {
      setPackingItemsState(prev =>
        prev.map(x =>
          x.productId === increaseModalItem.productId
            ? {
                ...x,
                orderedQty: reqUnits,
                packedCartons: incCartons,
                packedPieces: incPieces,
                packedQuantity: reqUnits,
                packingStatus: 'PACKED',
              }
            : x
        )
      );
      notify(`${increaseModalItem.productName} की मात्रा बढ़ाकर ${reqUnits} की गई!`);
    } else {
      notify(`${increaseModalItem.productName} के लिए Increase Qty Request भेजा गया — अप्रूवल के बाद शामिल होगा।`);
    }
    setIncreaseModalItem(null);
    setIncReason('');
  };

  // Replace Item Request submit
  const handleReplaceRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder || !replaceModalItem || !repProductId || !repReason.trim()) return;

    const res = await createPackingRequest({
      orderId: activeOrder.id,
      requestType: 'REPLACE_ITEM',
      productId: replaceModalItem.productId,
      replacementProductId: repProductId,
      replacementCartons: repCartons,
      replacementPieces: repPieces,
      shopkeeperConsent: repConsent,
      consentNote: repConsentNote.trim() || undefined,
      reason: repReason.trim(),
    });

    if (!res.success) {
      setPackError(res.error || 'रिप्लेसमेंट अनुरोध भेजने में त्रुटि आई।');
      return;
    }

    const repProd = products.find(p => p.id === repProductId);
    const autoApplied =
      isAdminRole(currentUser.role) || (perms?.packerRequireApprovalForReplacement === false && repConsent);

    if (autoApplied && repProd) {
      const repCp = repProd.casePack || 1;
      const repUnits = repCartons * repCp + repPieces;
      setPackingItemsState(prev =>
        prev.map(x =>
          x.productId === replaceModalItem.productId
            ? {
                ...x,
                productId: repProd.id,
                productName: repProd.name,
                company: repProd.company,
                productCode: repProd.productCode,
                barcode: repProd.barcode,
                unit: repProd.unit,
                casePack: repCp,
                orderedQty: repUnits,
                packedCartons: repCartons,
                packedPieces: repPieces,
                packedQuantity: repUnits,
                packingStatus: 'PACKED',
                replacedFromProductName: replaceModalItem.productName,
              }
            : x
        )
      );
      notify(`${replaceModalItem.productName} को ${repProd.name} से बदला गया!`);
    } else {
      notify(`रिप्लेसमेंट अनुरोध (${repProd?.name}) Admin/Biller को अप्रूवल के लिए भेजा गया!`);
    }
    setReplaceModalItem(null);
    setRepProductId('');
    setRepReason('');
    setRepConsent(false);
    setRepConsentNote('');
  };

  // Finalize Packing Submit (Full / Partial / Hold + Direct Photo-Based Packing)
  const handleSubmitPacking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder) return;
    setPackError(null);

    if (dispatchMode === 'HOLD') {
      if (!holdReason.trim()) {
        setPackError('ऑर्डर होल्ड पर रखने का कारण दर्ज करें।');
        return;
      }
      setSubmitting(true);
      const holdRes = await holdOrderPacking(activeOrder.id, {
        holdReason: holdReason.trim(),
        packingNotes,
        boxesCount: Number(packedCartonsCount) || 0,
        theliCount: Number(packedTheliCount) || 0,
        kattaCount: Number(packedKattaCount) || 0,
        otherCount: Number(otherPackageCount) || 0,
        currentItemIndex,
        itemsDraft: packingItemsState.map(it => ({
          productId: it.productId,
          packedQuantity: it.packedQuantity,
          packedCartons: it.packedCartons,
          packedPieces: it.packedPieces,
          packingStatus: it.packingStatus === 'REMOVED' ? 'OUT_OF_STOCK' : it.packingStatus,
          quantityChangeReason: it.quantityChangeReason || undefined,
          packerNotes: it.packerNotes || undefined,
          barcodeVerified: it.barcodeVerified,
          packedChecked: Boolean(it.packedChecked),
          completed: Boolean(it.completed || it.packedChecked),
        })),
      });
      setSubmitting(false);
      if (!holdRes.success) {
        setPackError(holdRes.error || 'Failed to hold packing.');
        return;
      }
      notify(`आर्डर ${activeOrder.orderNumber} होल्ड पर रखा गया — ड्राफ्ट व पैकिंग सामग्री सुरक्षित।`);
      setSelectedOrderForPacking(null);
      return;
    }

    const openClar = (activeOrder.packingClarifications || []).filter(c => c.status === 'OPEN');
    if (openClar.length > 0) {
      setPackError('इस ऑर्डर पर Biller Clarification लंबित है — Biller के जवाब के बिना पैकिंग पूर्ण नहीं की जा सकती।');
      return;
    }

    const isDirectPhotoPacking = activeOrder.orderMode === 'PHOTO' && packingItemsState.length === 0;
    const rawNag =
      (Number(packedCartonsCount) || 0) +
      (Number(packedTheliCount) || 0) +
      (Number(packedKattaCount) || 0) +
      (Number(otherPackageCount) || 0);
    if (requireNag && rawNag <= 0) {
      setPackError('कम से कम 1 Carton, Thaila, Katta या Loose पैकेज दर्ज करें।');
      return;
    }
    if (!isDirectPhotoPacking) {
      const uncheckedItems = packingItemsState.filter(it => !it.removedDuringPacking && !it.packedChecked);
      if (uncheckedItems.length > 0) {
        setPackError(`पैकिंग पूर्ण करने से पहले सभी चेकलिस्ट आइटम सत्यापित करें (${uncheckedItems.length} आइटम बाकी हैं)।`);
        return;
      }
      for (const it of packingItemsState) {
        if (it.removedDuringPacking && !(it.removedReason || it.quantityChangeReason).trim()) {
          setPackError(`${it.productName}: हटाए गए आइटम का कारण दर्ज करें।`);
          return;
        }
        if (!it.removedDuringPacking && it.packedQuantity < it.orderedQty && !it.quantityChangeReason.trim() && !it.packerNotes.trim()) {
          setPackError(`${it.productName}: कम पैक या Out-of-Stock होने का कारण चुनें/लिखें।`);
          return;
        }
      }
    }
    if (
      !checklist.allAvailableChecked ||
      !checklist.quantityVerified ||
      !checklist.missingChecked ||
      !checklist.extraItemApproved ||
      !checklist.nagCountEntered
    ) {
      setPackError('सबमिट करने से पहले Final Packing Confirmation Checklist के सभी बिंदु टिक करें।');
      return;
    }

    setSubmitting(true);
    const res = await completeOrderPacking({
      orderId: activeOrder.id,
      packedItems: packingItemsState.map(it => {
        const computedStatus: 'PACKED' | 'SHORT' | 'OUT_OF_STOCK' | 'REMOVED' = it.removedDuringPacking
          ? 'REMOVED'
          : it.packedQuantity === 0
          ? 'OUT_OF_STOCK'
          : it.packedQuantity < it.orderedQty
          ? 'SHORT'
          : 'PACKED';
        return {
          productId: it.productId,
          packedQuantity: it.removedDuringPacking ? 0 : it.packedQuantity,
          packedCartons: it.removedDuringPacking ? 0 : it.packedCartons,
          packedPieces: it.removedDuringPacking ? 0 : it.packedPieces,
          damagedQuantity: it.damageQuantity || 0,
          extraQuantity: it.extraQuantity || 0,
          removedDuringPacking: Boolean(it.removedDuringPacking),
          removedReason: it.removedDuringPacking ? (it.removedReason || it.quantityChangeReason).trim() : undefined,
          packingStatus: computedStatus,
          quantityChangeReason: it.quantityChangeReason.trim() || undefined,
          barcodeVerified: it.barcodeVerified,
          packedChecked: Boolean(it.packedChecked),
          packerNotes:
            it.damageQuantity > 0
              ? `Damage Qty: ${it.damageQuantity}. ${it.quantityChangeReason || it.packerNotes}`.trim()
              : it.quantityChangeReason || it.packerNotes,
        };
      }),
      packedBoxesCount: Number(packedCartonsCount) || 0,
      packedTheliCount: Number(packedTheliCount) || 0,
      packedKattaCount: Number(packedKattaCount) || 0,
      otherPackageCount: Number(otherPackageCount) || 0,
      cartonPackageCount: Number(packedCartonsCount) || 0,
      thailaPackageCount: Number(packedTheliCount) || 0,
      kattaPackageCount: Number(packedKattaCount) || 0,
      loosePackageCount: Number(otherPackageCount) || 0,
      totalNagCount: Math.max(1, totalNagCount),
      packingMethod: isDirectPhotoPacking ? 'PHOTO_DIRECT' : 'DIGITAL_ITEMS',
      packingNotes,
      dispatchMode,
      createBackorder: dispatchMode === 'PARTIAL_DISPATCH' ? createBackorder : false,
      packingChecklist: { ...checklist, remarksEntered: Boolean(checklist.remarksEntered || packingNotes.trim()) },
    });
    setSubmitting(false);

    if (!res.success) {
      setPackError(res.error || 'पैकिंग सेव करने में त्रुटि आई।');
      return;
    }

    const genRef = res.packingRefNumber ? ` · Ref: ${res.packingRefNumber}` : '';
    notify(
      res.postBillCorrectionPending
        ? `बिल के बाद बदलाव अनुरोध (${activeOrder.orderNumber}) Biller/Admin स्वीकृति के लिए भेजा गया — मूल बिल सुरक्षित है।`
        : dispatchMode === 'PARTIAL_DISPATCH'
        ? `आर्डर ${activeOrder.orderNumber} आंशिक डिस्पैच व बिलिंग हेतु भेजा गया!${genRef}`
        : `आर्डर ${activeOrder.orderNumber} सफलतापूर्वक पैक होकर बिलिंग हेतु तैयार!${genRef}`
    );
    setSelectedOrderForPacking(null);
  };

  const handleHoldFromModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOrder || !activeHoldReason.trim()) return;
    setSubmitting(true);
    const res = await holdOrderPacking(activeOrder.id, {
      holdReason: activeHoldReason.trim(),
      packingNotes,
      boxesCount: Number(packedCartonsCount) || 0,
      theliCount: Number(packedTheliCount) || 0,
      kattaCount: Number(packedKattaCount) || 0,
      otherCount: Number(otherPackageCount) || 0,
      currentItemIndex,
      itemsDraft: packingItemsState.map(it => ({
        productId: it.productId,
        packedQuantity: it.packedQuantity,
        packedCartons: it.packedCartons,
        packedPieces: it.packedPieces,
        packingStatus: it.packingStatus === 'REMOVED' ? 'OUT_OF_STOCK' : it.packingStatus,
        quantityChangeReason: it.quantityChangeReason || undefined,
        packerNotes: it.packerNotes || undefined,
        barcodeVerified: it.barcodeVerified,
        packedChecked: Boolean(it.packedChecked),
        completed: Boolean(it.completed || it.packedChecked),
      })),
    });
    setSubmitting(false);
    if (!res.success) {
      setPackError(res.error || 'Failed to hold packing.');
      return;
    }
    setActiveHoldModalOpen(false);
    setSelectedOrderForPacking(null);
    notify(`${activeOrder.orderNumber} होल्ड पर रखा गया — सभी चेकलिस्ट आइटम व सामग्री सुरक्षित।`);
  };

  const handleOpenClarificationModal = (order: Order) => {
    setClarificationTargetOrder(order);
    const firstItem = order.items[0];
    setClarificationForm({
      productId: firstItem?.productId || '',
      productName: firstItem?.productName || '',
      originalQty: firstItem ? String(firstItem.originalQuantity ?? firstItem.quantity) : '',
      modifiedQty: firstItem ? String(firstItem.quantity) : '',
      issueDescription: '',
      requiredClarification: '',
      photoDataUrl: '',
    });
  };

  const handleClarificationPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setClarificationForm(p => ({ ...p, photoDataUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleClarificationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clarificationTargetOrder || !clarificationForm.issueDescription.trim() || !clarificationForm.requiredClarification.trim()) return;
    setClarificationSubmitting(true);
    const res = await submitPackingClarification(clarificationTargetOrder.id, {
      productId: clarificationForm.productId || undefined,
      productName: clarificationForm.productName.trim() || 'Order Level Clarification',
      originalQty: clarificationForm.originalQty ? Number(clarificationForm.originalQty) : undefined,
      modifiedQty: clarificationForm.modifiedQty ? Number(clarificationForm.modifiedQty) : undefined,
      issueDescription: clarificationForm.issueDescription.trim(),
      requiredClarification: clarificationForm.requiredClarification.trim(),
      photoDataUrl: clarificationForm.photoDataUrl || undefined,
    });
    setClarificationSubmitting(false);
    if (!res.success) {
      setPackError(res.error || 'Failed to send clarification request.');
      return;
    }
    notify(`Clarification Request sent to Biller for ${clarificationTargetOrder.orderNumber}.`);
    setClarificationTargetOrder(null);
    if (selectedOrderForPacking?.id === clarificationTargetOrder.id) {
      setSelectedOrderForPacking(null);
    }
  };

  const loadDailyReport = async () => {
    setDailyReportLoading(true);
    const data = await fetchDailyPackingReport({
      date: dailyReportDate || undefined,
      packerId: dailyReportPackerId !== 'ALL' ? dailyReportPackerId : undefined,
      source: dailyReportSource !== 'ALL' ? dailyReportSource : undefined,
    });
    setDailyReportData(data);
    setDailyReportLoading(false);
  };

  useEffect(() => {
    if (activeMenuKey === 'PK_SUMMARY') {
      void loadDailyReport();
    }
  }, [activeMenuKey, dailyReportDate, dailyReportPackerId, dailyReportSource]);

  const exportDailyReportCsv = () => {
    if (!dailyReportData) return;
    const headers = ['Order Number', 'Packing Ref', 'Shop Name', 'Village', 'Source', 'Salesman', 'Packer', 'Priority', 'Status', 'Carton', 'Thaila', 'Katta', 'Loose', 'Total Packages', 'Packing Time (s)'];
    const rows = dailyReportData.orders.map((o) => [
      o.orderNumber,
      o.activePackingRefNumber || '',
      o.retailerName,
      o.village,
      o.placedByRole || '',
      o.salesmanName,
      o.packerName || '',
      o.packingPriority || 'NORMAL',
      o.status,
      String(o.packedBoxesCount || 0),
      String(o.packedTheliCount || 0),
      String(o.packedKattaCount || 0),
      String(o.otherPackageCount || 0),
      String(o.totalNagCount || 0),
      String(o.packingDurationSeconds || 0),
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-packing-report-${dailyReportData.summary.date || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Mistake Correction submit
  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionOrder || !corrReason.trim()) return;
    const res = await createPackingRequest({
      orderId: correctionOrder.id,
      requestType: 'CORRECTION',
      productId: corrProductId || correctionOrder.items[0]?.productId || '',
      requestedQty: corrQty,
      correctedNagCounts: {
        cartons: corrCartonsNag,
        theli: corrTheliNag,
        katta: corrKattaNag,
        other: corrOtherNag,
      },
      reason: corrReason.trim(),
    });
    if (!res.success) {
      setGlobalNotice(res.error || 'सुधार अनुरोध विफल रहा।');
      return;
    }
    notify(
      correctionOrder.busyInvoiceNumber
        ? `पोस्ट-बिल सुधार अनुरोध (${correctionOrder.orderNumber}) Biller/Admin स्वीकृति हेतु भेजा गया!`
        : `गलती सुधार अनुरोध (${correctionOrder.orderNumber}) सफलतापूर्वक भेजा गया!`
    );
    setCorrectionOrder(null);
    setCorrReason('');
  };

  // Warehouse Damage Report submit
  const handleDamageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!damageForm.productId || !damageForm.reason.trim()) return;
    const res = await reportWarehouseDamage({
      orderId: damageForm.orderId || undefined,
      productId: damageForm.productId,
      issueType: damageForm.issueType,
      casesCount: Number(damageForm.casesCount) || 0,
      piecesCount: Number(damageForm.piecesCount) || 0,
      reason: damageForm.reason.trim(),
      notes: damageForm.notes.trim() || undefined,
    });
    if (!res.success) {
      setDamageMsg(res.error || 'डैमेज रिपोर्ट दर्ज नहीं हो सकी।');
      return;
    }
    setDamageMsg('डैमेज / क्वारंटाइन स्टॉक रिपोर्ट दर्ज हो गई — बिक्री योग्य स्टॉक से स्वतः अलग कर दिया गया।');
    setDamageForm(prev => ({ ...prev, reason: '', notes: '', casesCount: 1, piecesCount: 0 }));
    setTimeout(() => setDamageMsg(null), 4000);
  };

  const outOfStockItemsCount = packingItemsState.filter(it => it.packedQuantity === 0).length;
  const shortItemsCount = packingItemsState.filter(it => it.packedQuantity > 0 && it.packedQuantity < it.orderedQty).length;
  const totalPackedUnits = packingItemsState.reduce((s, it) => s + it.packedQuantity, 0);

  const orderPendingRequests = useMemo(() => {
    if (!activeOrder) return [];
    return packingRequests.filter(r => r.orderId === activeOrder.id);
  }, [activeOrder, packingRequests]);

  const addableProducts = useMemo(() => {
    const q = addSearch.trim().toLowerCase();
    return products.filter(p => {
      if (p.availability && p.availability !== 'AVAILABLE') return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.company && p.company.toLowerCase().includes(q)) ||
        (p.productCode && p.productCode.toLowerCase().includes(q)) ||
        (p.barcode && p.barcode.toLowerCase().includes(q))
      );
    });
  }, [products, addSearch]);

  const packerSidebarMenus: SidebarMenuNode[] = useMemo(() => {
    const iconMap: Record<string, React.ReactNode> = {
      PK_DASHBOARD: <LayoutDashboard className="w-4 h-4" />,
      PK_PACKING: <Package className="w-4 h-4" />,
      PK_EXCEPTIONS: <ShieldAlert className="w-4 h-4" />,
      PK_SUMMARY: <BarChart3 className="w-4 h-4" />,
      PK_WORK: <ClipboardCheck className="w-4 h-4" />,
      PK_TEAM_CHAT: <MessageSquare className="w-4 h-4" />,
      PK_EXPENSES: <WalletCards className="w-4 h-4" />,
      PK_ACCOUNT: <UserCheck className="w-4 h-4" />,
    };
    return ROLE_MENU_REGISTRY.PACKER.map(m => ({
      ...m,
      icon: iconMap[m.key],
      badgeCount:
        m.key === 'PK_PACKING'
          ? pendingPackingOrders.length + inProgressOrders.length + holdOrders.length + clarificationOrders.length
          : m.key === 'PK_EXCEPTIONS'
          ? pendingReqCount + quarantinedCount + clarificationOrders.length
          : m.key === 'PK_TEAM_CHAT'
          ? chatUnreadCount
          : undefined,
      subBadges: {
        PK_PACK_QUEUE: pendingPackingOrders.length + inProgressOrders.length + holdOrders.length + completePackingOrders.length,
        PK_PACK_HISTORY: packingHistoryOrders.length,
        PK_EXC_CORRECTION: pendingReqCount + shortageReports.length + clarificationOrders.length,
        PK_EXC_DAMAGE: quarantinedCount,
      },
    }));
  }, [
    pendingPackingOrders.length,
    inProgressOrders.length,
    holdOrders.length,
    completePackingOrders.length,
    clarificationOrders.length,
    packingHistoryOrders.length,
    pendingReqCount,
    quarantinedCount,
    shortageReports.length,
    chatUnreadCount,
  ]);

  const handleSelectMenu = (menuKey: string, subKey: string) => {
    setActiveMenuKey(menuKey);
    setActiveSubmenuKey(subKey);
    if (menuKey === 'PK_PACKING') {
      if (subKey === 'PK_PACK_HISTORY') setActiveTab('PACKING_HISTORY');
      else if (['REQUESTS', 'SHORTAGES', 'DAMAGE', 'PACKING_HISTORY'].includes(activeTab)) {
        setActiveTab('PENDING_PACKING');
      }
    } else if (menuKey === 'PK_EXCEPTIONS') {
      if (subKey === 'PK_EXC_DAMAGE') setActiveTab('DAMAGE');
      else if (!['REQUESTS', 'SHORTAGES'].includes(activeTab)) setActiveTab('REQUESTS');
    }
  };

  const myPackedOrders = useMemo(
    () =>
      scopedOrders.filter(
        o =>
          o.packerId === currentUser.id ||
          o.assignedPackerId === currentUser.id ||
          (o.packerName && currentUser.name && o.packerName.toLowerCase() === currentUser.name.toLowerCase())
      ),
    [scopedOrders, currentUser.id, currentUser.name]
  );

  const packingVolumeStats = useMemo(() => {
    const cartons = scopedOrders.reduce((s, o) => s + (o.cartonPackageCount ?? o.packedBoxesCount ?? 0), 0);
    const theli = scopedOrders.reduce((s, o) => s + (o.thailaPackageCount ?? o.packedTheliCount ?? 0), 0);
    const katta = scopedOrders.reduce((s, o) => s + (o.kattaPackageCount ?? o.packedKattaCount ?? 0), 0);
    const loose = scopedOrders.reduce((s, o) => s + (o.loosePackageCount ?? o.otherPackageCount ?? 0), 0);
    const totalNag = scopedOrders.reduce((s, o) => s + (o.totalNagCount || 0), 0);
    const totalLoose = scopedOrders.reduce(
      (s, o) => s + o.items.reduce((isum, it) => isum + ((it.packedQuantity ?? 0) % (it.casePack || 1)), 0),
      0
    );
    return { cartons, theli, katta, loose, totalNag, totalLoose };
  }, [scopedOrders]);

  return (
    <RoleSidebarLayout
      roleTitle="Warehouse Packer"
      roleTitleHi="वेयरहाउस पैकर डेस्क"
      menus={packerSidebarMenus}
      activeMenuKey={activeMenuKey}
      activeSubmenuKey={activeSubmenuKey}
      onSelect={handleSelectMenu}
      headerActions={
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
          <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold">
            Pending: {pendingPackingOrders.length}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 font-semibold">
            In Progress: {inProgressOrders.length}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 font-semibold">
            Ready: {readyForBillingOrders.length}
          </span>
          <button
            type="button"
            onClick={() => setKycModalOpen(true)}
            className="mi-btn-outline px-2.5 py-1 text-xs font-sans inline-flex items-center gap-1"
          >
            <UserCheck className="w-3.5 h-3.5" /> My KYC
          </button>
        </div>
      }
    >
      <div className="space-y-5 text-[var(--erp-text)]">
      {globalNotice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{globalNotice}</span>
        </div>
      )}

      {/* PACKER DASHBOARD */}
      {activeMenuKey === 'PK_DASHBOARD' && (
        <div className="space-y-5 mi-animate-in">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
            <SparkKpiCard
              title="1. Pending Packing"
              value={pendingPackingOrders.length}
              subtitle="Shopkeeper / Salesman / Biller"
              tone="navy"
              icon={<Package className="w-4 h-4" />}
              onClick={() => {
                setActiveMenuKey('PK_PACKING');
                setActiveSubmenuKey('PK_PACK_QUEUE');
                setActiveTab('PENDING_PACKING');
              }}
            />
            <SparkKpiCard
              title="2. Packing In Progress"
              value={inProgressOrders.length}
              subtitle="Warehouse Floor"
              tone="teal"
              icon={<Clock className="w-4 h-4" />}
              onClick={() => {
                setActiveMenuKey('PK_PACKING');
                setActiveSubmenuKey('PK_PACK_QUEUE');
                setActiveTab('IN_PROGRESS');
              }}
            />
            <SparkKpiCard
              title="3. Hold"
              value={holdOrders.length}
              subtitle="Resume Any Time"
              tone="gold"
              icon={<PauseCircle className="w-4 h-4" />}
              onClick={() => {
                setActiveMenuKey('PK_PACKING');
                setActiveSubmenuKey('PK_PACK_QUEUE');
                setActiveTab('ON_HOLD');
              }}
            />
            <SparkKpiCard
              title="4. Complete Packing"
              value={completePackingOrders.length}
              subtitle="Ready for Billing"
              tone="ocean"
              icon={<CheckCircle2 className="w-4 h-4" />}
              onClick={() => {
                setActiveMenuKey('PK_PACKING');
                setActiveSubmenuKey('PK_PACK_QUEUE');
                setActiveTab('COMPLETE_PACKING');
              }}
            />
            <SparkKpiCard
              title="5. Packing History"
              value={packingHistoryOrders.length}
              subtitle={`Today Packed: ${completedTodayCount}`}
              tone="surface"
              icon={<ClipboardCheck className="w-4 h-4" />}
              onClick={() => {
                setActiveMenuKey('PK_PACKING');
                setActiveSubmenuKey('PK_PACK_HISTORY');
                setActiveTab('PACKING_HISTORY');
              }}
            />
          </div>

          <div className="mi-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--erp-text)]">तत्काल पैकिंग कतार (Priority Centralized Inbox)</h3>
                <p className="text-xs text-[var(--erp-muted)]">
                  Shopkeeper, Salesman व Biller के सभी अनुमोदित ऑर्डर स्वतः प्राप्त · दर/लाभ पूर्णतः गोपनीय
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectMenu('PK_PACKING', 'PK_PACK_QUEUE')}
                  className="mi-btn-primary px-3.5 py-2 text-xs whitespace-nowrap shrink-0"
                >
                  सभी पैकिंग कतार खोलें ({scopedOrders.length})
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectMenu('PK_SUMMARY', 'PK_SUM_REPORT')}
                  className="mi-btn-outline px-3.5 py-2 text-xs whitespace-nowrap shrink-0"
                >
                  Daily Packing Report
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectMenu('PK_EXCEPTIONS', 'PK_EXC_DAMAGE')}
                  className="mi-btn-outline px-3.5 py-2 text-xs whitespace-nowrap shrink-0"
                >
                  डैमेज / शॉर्टेज रिपोर्ट करें
                </button>
              </div>
            </div>
            {pendingPackingOrders.length === 0 && emergencyActiveOrders.length === 0 ? (
              <p className="text-xs text-[var(--erp-muted)] py-6 text-center">अभी कोई लंबित पैकिंग ऑर्डर नहीं है।</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="mi-table w-full text-left text-xs">
                  <thead>
                    <tr>
                      <th>Order &amp; Waiting</th>
                      <th>Shop &amp; Village</th>
                      <th>Source / Salesman</th>
                      <th>Items / Mode</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...pendingPackingOrders, ...inProgressOrders]
                      .sort((a, b) => (isEmergencyOrder(b) ? 1 : 0) - (isEmergencyOrder(a) ? 1 : 0))
                      .slice(0, 8)
                      .map(order => {
                        const srcKey = getOrderSourceKey(order);
                        const urgent = isEmergencyOrder(order);
                        return (
                          <tr key={order.id} className={urgent ? 'bg-rose-500/8' : 'hover:bg-[var(--erp-surface-2)]/60'}>
                            <td className="font-mono font-bold">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span>{order.orderNumber}</span>
                                {urgent && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-sans text-[10px] font-bold">
                                    EMERGENCY
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-sans text-[var(--erp-muted)]">
                                Waiting: {formatWaitingSince(order.createdAt)}
                              </div>
                            </td>
                            <td>
                              <span className="font-semibold">{order.retailerName}</span> ·{' '}
                              <span className="text-[var(--erp-muted)]">{order.village}</span>
                            </td>
                            <td>
                              <span className="font-semibold text-[var(--erp-text)]">{getOrderSourceLabel(order)}</span>
                              {srcKey === 'SALESMAN' && (
                                <div className="text-[11px] font-bold text-[#13A89E]">Salesman: {order.salesmanName}</div>
                              )}
                            </td>
                            <td className="font-mono tabular-nums">
                              {order.orderMode === 'PHOTO'
                                ? `Handwritten Photo (${order.photoPages?.length || 0} pgs)`
                                : `${order.items.length} items`}
                            </td>
                            <td className="text-right space-x-1.5 whitespace-nowrap">
                              {order.orderMode === 'PHOTO' && (
                                <button
                                  type="button"
                                  onClick={() => setViewingPhotoOrder(order)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#E5B86B] hover:bg-[#D9AC5F] text-[#142B3B] font-bold cursor-pointer inline-flex items-center gap-1"
                                >
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>Photo</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openOrderDiscussion(order.id)}
                                className="mi-btn-outline px-2.5 py-1.5 text-xs inline-flex items-center gap-1"
                                title="Discuss Order"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenPackingModal(order)}
                                className="mi-btn-primary px-3 py-1.5 text-xs"
                              >
                                {order.status === 'PACKING_IN_PROGRESS' ? 'Continue' : 'Start Packing'}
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
        </div>
      )}

      {/* PACKING-ONLY 5-STAGE WORKFLOW TABS */}
      {activeMenuKey === 'PK_PACKING' && (
        <div className="space-y-3 border-b border-[var(--erp-border)] pb-3">
          <div className="p-2.5 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/30 text-xs flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[var(--erp-text)]">
              Shared Packing Queue: Starting an order locks it to your Packer account. Only packing quantities &amp; nag counts are shown (delivery &amp; payment data are hidden).
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'PENDING_PACKING' as const, label: '1. Pending Packing', count: pendingPackingOrders.length },
              { id: 'IN_PROGRESS' as const, label: '2. Packing In Progress', count: inProgressOrders.length },
              { id: 'ON_HOLD' as const, label: '3. Hold', count: holdOrders.length },
              { id: 'COMPLETE_PACKING' as const, label: '4. Complete Packing', count: completePackingOrders.length },
              { id: 'PACKING_HISTORY' as const, label: '5. Packing History', count: packingHistoryOrders.length },
            ].map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap min-h-[40px] ${
                  activeTab === t.id
                    ? t.id === 'ON_HOLD'
                      ? 'bg-amber-600 text-white'
                      : 'bg-[var(--erp-primary)] text-white'
                    : 'bg-[var(--erp-surface)] text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] border border-[var(--erp-border)]'
                }`}
              >
                <span>{t.label}</span>
                <span className={`font-mono text-[11px] tabular-nums ${activeTab === t.id ? 'text-white/90' : 'text-[var(--erp-muted)]'}`}>
                  ({t.count})
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* EXCEPTIONS SUB-SWITCHER */}
      {activeMenuKey === 'PK_EXCEPTIONS' && activeSubmenuKey === 'PK_EXC_CORRECTION' && (
        <div className="flex flex-wrap gap-2 border-b border-[var(--erp-border)] pb-3">
          {[
            { id: 'REQUESTS' as const, label: 'आइटम व सुधार अनुरोध', count: packingRequests.length },
            { id: 'SHORTAGES' as const, label: 'शॉर्टेज लॉग', count: shortageReports.length },
          ].map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[var(--erp-primary)] text-white'
                  : 'bg-[var(--erp-surface)] text-[var(--erp-text)] border border-[var(--erp-border)]'
              }`}
            >
              <span>{t.label}</span>
              <span className="font-mono text-[11px] tabular-nums">({t.count})</span>
            </button>
          ))}
        </div>
      )}

      {/* FILTER BAR FOR PACKING WORKFLOW */}
      {activeMenuKey === 'PK_PACKING' && (
        <div className="mi-card p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2 text-xs">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Search Order #, MI/PACK Ref, Shop, Village, Salesman..."
              className="mi-input w-full pl-8 py-1.5 text-xs"
            />
          </div>
          <input
            type="date"
            value={filterDate}
            onChange={e => setFilterDate(e.target.value)}
            className="mi-input py-1.5 text-xs font-mono"
            title="Filter by Date"
          />
          <select
            value={filterVillage}
            onChange={e => setFilterVillage(e.target.value)}
            className="mi-input py-1.5 text-xs font-semibold"
          >
            <option value="ALL">All Villages</option>
            {availableVillages.map(v => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <select
            value={filterSalesman}
            onChange={e => setFilterSalesman(e.target.value)}
            className="mi-input py-1.5 text-xs font-semibold"
          >
            <option value="ALL">All Salesmen</option>
            {availableSalesmen.map(s => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={filterSource}
            onChange={e => setFilterSource(e.target.value as 'ALL' | 'SHOPKEEPER' | 'SALESMAN' | 'BILLER')}
            className="mi-input py-1.5 text-xs font-semibold"
          >
            <option value="ALL">All Sources</option>
            <option value="SHOPKEEPER">Shopkeeper Self</option>
            <option value="SALESMAN">Salesman</option>
            <option value="BILLER">Biller / Office</option>
          </select>
          <div className="flex gap-1.5">
            <select
              value={priorityFilter}
              onChange={e => setPriorityFilter(e.target.value as any)}
              className="mi-input flex-1 py-1.5 text-xs font-semibold"
            >
              <option value="ALL">All Priorities</option>
              <option value="URGENT">Emergency / Urgent</option>
              <option value="TODAY_DELIVERY">Today Delivery</option>
              <option value="NORMAL">Normal</option>
              <option value="HOLD">On Hold</option>
              <option value="OLDEST">Oldest Pending</option>
            </select>
            {(searchTerm || filterDate || filterVillage !== 'ALL' || filterSalesman !== 'ALL' || filterSource !== 'ALL' || filterStatus !== 'ALL' || priorityFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setFilterDate('');
                  setFilterVillage('ALL');
                  setFilterSalesman('ALL');
                  setFilterSource('ALL');
                  setFilterStatus('ALL');
                  setPriorityFilter('ALL');
                }}
                className="mi-btn-outline px-2 py-1.5 text-[11px]"
                title="Clear Filters"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      )}

      {/* CENTRALIZED INBOX ORDERS TABLE & MOBILE CARDS */}
      {activeMenuKey === 'PK_PACKING' && (
        <div className="mi-card p-4 sm:p-5 space-y-4">
          {filteredOrders.length === 0 ? (
            <div className="text-center py-12 border border-dashed border-[var(--erp-border)] rounded-xl text-[var(--erp-muted)] text-xs">
              <CheckCircle2 className="w-9 h-9 text-[#21966F] mx-auto mb-2" />
              <p className="font-bold text-[var(--erp-text)] text-sm">इस अनुभाग में कोई आर्डर लंबित नहीं है</p>
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden space-y-2.5">
                {filteredOrders.map(order => {
                  const srcKey = getOrderSourceKey(order);
                  const urgent = isEmergencyOrder(order);
                  const held = isHoldOrder(order);
                  const clarPending = isClarificationOrder(order);
                  const done = isCompletedStatus(order);
                  const draftList = order.packingProgressDraft?.itemsDraft || [];
                  const checkedCount =
                    draftList.length > 0
                      ? draftList.filter(d => d.packedChecked || d.completed).length
                      : order.items.filter(i => i.packedChecked).length;
                  const pct = order.items.length > 0 ? Math.round((checkedCount / order.items.length) * 100) : done ? 100 : 0;

                  return (
                    <div
                      key={order.id}
                      className={`rounded-xl border p-3.5 space-y-2.5 text-xs ${
                        urgent && !done
                          ? 'border-rose-500/60 bg-rose-500/8'
                          : clarPending
                          ? 'border-amber-500/60 bg-amber-500/8'
                          : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)]/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap font-mono font-bold text-[var(--erp-text)]">
                            <span>{order.orderNumber}</span>
                            {order.activePackingRefNumber && (
                              <span className="text-[10px] text-[#13A89E]">{order.activePackingRefNumber}</span>
                            )}
                            {urgent && !done && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-sans text-[10px] font-bold">
                                EMERGENCY
                              </span>
                            )}
                          </div>
                          <div className="font-bold text-[var(--erp-text)] mt-0.5">{order.retailerName}</div>
                          <div className="text-[11px] text-[var(--erp-muted)]">{order.village}</div>
                          <div className="text-[11px] font-semibold mt-0.5">
                            {getOrderSourceLabel(order)}
                            {srcKey === 'SALESMAN' && (
                              <span className="text-[#13A89E] font-bold"> · {order.salesmanName}</span>
                            )}
                          </div>
                        </div>
                        <div className="text-right shrink-0 space-y-1">
                          <span
                            className={`font-bold text-[10px] px-2 py-0.5 rounded inline-block ${
                              held
                                ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                : clarPending
                                ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                                : done
                                ? 'bg-emerald-500/15 text-[#21966F] dark:text-[#28B184]'
                                : 'bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-muted)]'
                            }`}
                          >
                            {held ? 'ON HOLD' : order.status.replace(/_/g, ' ')}
                          </span>
                          <div className="font-mono text-[10px] text-[var(--erp-muted)]">
                            Waiting: {formatWaitingSince(order.createdAt)}
                          </div>
                          <div className="font-mono text-[11px] font-bold text-[var(--erp-text)] tabular-nums">
                            {order.orderMode === 'PHOTO' && order.items.length === 0
                              ? `Photo (${order.photoPages?.length || 0} pgs)`
                              : `${order.items.length} items · ${pct}%`}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-[var(--erp-border)]">
                        {order.orderMode === 'PHOTO' && (
                          <button
                            type="button"
                            onClick={() => setViewingPhotoOrder(order)}
                            className="min-h-[38px] px-3 py-1.5 bg-[#E5B86B] hover:bg-[#D9AC5F] text-[#142B3B] font-bold rounded-xl text-xs inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" /> Photo
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openOrderDiscussion(order.id)}
                          className="mi-btn-outline min-h-[38px] px-2.5 py-1.5 text-xs inline-flex items-center gap-1"
                        >
                          <MessageSquare className="w-3.5 h-3.5" /> Discuss
                        </button>
                        {held ? (
                          <button
                            type="button"
                            onClick={() => void handleResumeOrderPacking(order)}
                            className="mi-btn-primary min-h-[38px] flex-1 px-3 py-1.5 text-xs inline-flex items-center justify-center gap-1"
                          >
                            <PlayCircle className="w-3.5 h-3.5" /> Resume Packing
                          </button>
                        ) : !done ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenPackingModal(order)}
                              className="mi-btn-primary min-h-[38px] flex-1 px-3 py-1.5 text-xs inline-flex items-center justify-center gap-1"
                            >
                              <Package className="w-3.5 h-3.5" />
                              <span>{order.status === 'PACKING_IN_PROGRESS' ? 'Continue' : 'Start Packing'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setHoldOrderTarget(order);
                                setHoldModalReason('');
                              }}
                              className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/40 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                            >
                              <PauseCircle className="w-3.5 h-3.5" /> Hold
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setViewingPackingSlip(order)}
                            className="mi-btn-secondary min-h-[38px] flex-1 px-3 py-1.5 text-xs inline-flex items-center justify-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> Packing Slip
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block erp-table-wrap">
                <table className="mi-table w-full text-left text-xs">
                  <thead>
                    <tr className="text-[11px]">
                      <th>Order ID &amp; Ref</th>
                      <th>Shop Name &amp; Village</th>
                      <th>Source &amp; Salesman</th>
                      <th>Date / Waiting</th>
                      <th>Priority &amp; Status</th>
                      <th>Items &amp; Progress</th>
                      <th className="text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map(order => {
                      const srcKey = getOrderSourceKey(order);
                      const urgent = isEmergencyOrder(order);
                      const held = isHoldOrder(order);
                      const clarPending = isClarificationOrder(order);
                      const done = isCompletedStatus(order);
                      const draftList = order.packingProgressDraft?.itemsDraft || [];
                      const checkedCount =
                        draftList.length > 0
                          ? draftList.filter(d => d.packedChecked || d.completed).length
                          : order.items.filter(i => i.packedChecked).length;
                      const pct = order.items.length > 0 ? Math.round((checkedCount / order.items.length) * 100) : done ? 100 : 0;
                      const prio = order.packingPriority || (urgent ? 'URGENT' : 'NORMAL');

                      return (
                        <tr
                          key={order.id}
                          className={`transition ${
                            urgent && !done
                              ? 'bg-rose-500/8 hover:bg-rose-500/12'
                              : clarPending
                              ? 'bg-amber-500/8 hover:bg-amber-500/12'
                              : 'hover:bg-[var(--erp-surface-2)]/60'
                          }`}
                        >
                          <td className="font-mono font-bold text-[var(--erp-text)]">
                            <div>{order.orderNumber}</div>
                            {order.activePackingRefNumber && (
                              <div className="text-[10px] text-[#13A89E] font-bold">{order.activePackingRefNumber}</div>
                            )}
                            {(order.billerModifications?.length || 0) > 0 && (
                              <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300 font-sans text-[10px] font-bold">
                                Changed by Biller
                              </span>
                            )}
                          </td>
                          <td>
                            <div className="font-bold text-[var(--erp-text)]">{order.retailerName}</div>
                            <div className="text-[11px] text-[var(--erp-muted)]">
                              {order.village} · {order.retailerPhone}
                            </div>
                            {order.holdReason && held && (
                              <div className="text-[10px] text-[#E6A23C] font-semibold mt-0.5">Hold: {order.holdReason}</div>
                            )}
                          </td>
                          <td>
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded ${
                                srcKey === 'BILLER'
                                  ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                                  : srcKey === 'SHOPKEEPER'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-[#13A89E]/15 text-[#13A89E]'
                              }`}
                            >
                              {srcKey === 'SHOPKEEPER' ? (
                                <Store className="w-3 h-3" />
                              ) : (
                                <Briefcase className="w-3 h-3" />
                              )}
                              <span>{getOrderSourceLabel(order)}</span>
                            </span>
                            {srcKey === 'SALESMAN' && (
                              <div className="text-[11px] font-bold text-[var(--erp-text)] mt-1">
                                Salesman: <span className="text-[#13A89E]">{order.salesmanName}</span>
                              </div>
                            )}
                          </td>
                          <td className="font-mono text-[11px]">
                            <div className="text-[var(--erp-text)]">
                              {new Date(order.createdAt).toLocaleString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                            {!done && (
                              <div className={`text-[10px] font-bold ${urgent ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--erp-muted)]'}`}>
                                Waiting: {formatWaitingSince(order.createdAt)}
                              </div>
                            )}
                          </td>
                          <td>
                            <div className="space-y-1">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-black ${
                                  prio === 'URGENT'
                                    ? 'bg-rose-600 text-white'
                                    : prio === 'TODAY_DELIVERY'
                                    ? 'bg-[#13A89E]/20 text-[#13A89E]'
                                    : held
                                    ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                    : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)]'
                                }`}
                              >
                                {held ? 'ON HOLD' : prio}
                              </span>
                              <div className="text-[11px] font-bold text-[var(--erp-text)]">
                                {isPackingHistoryOrder(order)
                                  ? 'PACKED · IN HISTORY'
                                  : order.status.replace(/_/g, ' ')}
                              </div>
                            </div>
                          </td>
                          <td className="font-mono tabular-nums">
                            {order.orderMode === 'PHOTO' && order.items.length === 0 ? (
                              <div className="space-y-1">
                                <span className="font-bold text-[#C89B4D] dark:text-[#E5B86B] inline-flex items-center gap-1">
                                  <Camera className="w-3.5 h-3.5" /> Photo ({order.photoPages?.length || 0} pgs)
                                </span>
                                {order.totalNagCount ? (
                                  <div className="text-[10px] text-[#21966F] font-bold">
                                    {order.cartonPackageCount ?? order.packedBoxesCount ?? 0}C ·{' '}
                                    {order.thailaPackageCount ?? order.packedTheliCount ?? 0}T ·{' '}
                                    {order.kattaPackageCount ?? order.packedKattaCount ?? 0}K ·{' '}
                                    {order.loosePackageCount ?? order.otherPackageCount ?? 0}L
                                  </div>
                                ) : null}
                              </div>
                            ) : (
                              <div className="space-y-1 min-w-[130px]">
                                <div className="font-bold text-[var(--erp-text)]">
                                  {order.items.length} items · {pct}%
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-[var(--erp-border)] overflow-hidden">
                                  <div className="h-full bg-[#13A89E]" style={{ width: `${pct}%` }} />
                                </div>
                                {order.totalNagCount ? (
                                  <div className="text-[10px] text-[#21966F] font-semibold">
                                    {order.cartonPackageCount ?? order.packedBoxesCount ?? 0}C /{' '}
                                    {order.thailaPackageCount ?? order.packedTheliCount ?? 0}T /{' '}
                                    {order.kattaPackageCount ?? order.packedKattaCount ?? 0}K /{' '}
                                    {order.loosePackageCount ?? order.otherPackageCount ?? 0}L
                                  </div>
                                ) : null}
                              </div>
                            )}
                          </td>
                          <td className="text-center">
                            <div className="flex items-center justify-center gap-1.5 flex-wrap">
                              {order.orderMode === 'PHOTO' && (
                                <button
                                  type="button"
                                  onClick={() => setViewingPhotoOrder(order)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#E5B86B] hover:bg-[#D9AC5F] text-[#142B3B] font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                                  title="View Handwritten Photo"
                                >
                                  <ZoomIn className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openOrderDiscussion(order.id)}
                                className="mi-btn-outline px-2.5 py-1.5 text-xs inline-flex items-center gap-1"
                                title="Discuss Order"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                              </button>
                              {held ? (
                                <button
                                  type="button"
                                  onClick={() => void handleResumeOrderPacking(order)}
                                  className="mi-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1 whitespace-nowrap"
                                >
                                  <PlayCircle className="w-3.5 h-3.5" />
                                  <span>Resume Packing</span>
                                </button>
                              ) : !done ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenPackingModal(order)}
                                    className="mi-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <Package className="w-3.5 h-3.5" />
                                    <span>{order.status === 'PACKING_IN_PROGRESS' ? 'Continue' : 'Start Packing'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setHoldOrderTarget(order);
                                      setHoldModalReason('');
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/40 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                                    title="Hold Packing"
                                  >
                                    <PauseCircle className="w-3.5 h-3.5" /> Hold
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setViewingPackingSlip(order)}
                                    className="mi-btn-outline px-2.5 py-1.5 text-xs inline-flex items-center gap-1 whitespace-nowrap"
                                  >
                                    <Eye className="w-3.5 h-3.5" /> Slip
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCorrectionOrder(order);
                                      const firstItem = order.items[0];
                                      setCorrProductId(firstItem?.productId || '');
                                      setCorrQty(firstItem?.packedQuantity ?? firstItem?.quantity ?? 0);
                                      setCorrCartonsNag(order.cartonPackageCount ?? order.packedBoxesCount ?? 1);
                                      setCorrTheliNag(order.thailaPackageCount ?? order.packedTheliCount ?? 0);
                                      setCorrKattaNag(order.kattaPackageCount ?? order.packedKattaCount ?? 0);
                                      setCorrOtherNag(order.loosePackageCount ?? order.otherPackageCount ?? 0);
                                      setCorrReason('');
                                    }}
                                    className="px-2.5 py-1.5 bg-[#E5B86B]/25 hover:bg-[#E5B86B]/40 text-[var(--erp-text)] border border-[#E5B86B]/50 font-bold rounded-xl text-xs transition inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                  >
                                    <Wrench className="w-3.5 h-3.5" /> Correction
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 4: PACKING MODIFICATION & CORRECTION REQUESTS */}
      {activeMenuKey === 'PK_EXCEPTIONS' && activeTab === 'REQUESTS' && (
        <div className="mi-card p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-3">
            <div>
              <h2 className="text-sm font-black text-[var(--erp-text)]">
                पैकिंग आइटम जोड़, मात्रा बदलाव, रिप्लेसमेंट व सुधार अनुरोध
              </h2>
              <p className="text-[var(--erp-muted)]">बिना मूल्य/दर दिखाए सभी अनुरोधों की लाइव अप्रूवल स्थिति जांचें</p>
            </div>
            <span className="font-mono font-bold text-[var(--erp-muted)] tabular-nums">{packingRequests.length} कुल अनुरोध</span>
          </div>

          {packingRequests.length === 0 ? (
            <p className="text-center py-10 text-[var(--erp-muted)]">कोई पैकिंग संशोधन अनुरोध दर्ज नहीं है।</p>
          ) : (
            <div className="space-y-2.5">
              {packingRequests.map(req => (
                <div
                  key={req.id}
                  className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-[var(--erp-text)]">{req.orderNumber}</span>
                      <span className="text-[var(--erp-muted)] font-semibold">· {req.retailerName}</span>
                      <span className="font-bold text-[#13A89E]">{req.requestType.replace(/_/g, ' ')}</span>
                    </div>
                    <div className="font-bold text-[var(--erp-text)]">
                      {req.productName}
                      {req.replacementProductName && (
                        <span className="text-[#E5B86B]"> → {req.replacementProductName} ({req.replacementQty} यूनिट)</span>
                      )}
                      {!req.replacementProductName && (
                        <span className="font-mono text-[var(--erp-muted)] ml-2 tabular-nums">
                          ({req.originalQty ?? 0} → {req.requestedQty} यूनिट)
                        </span>
                      )}
                    </div>
                    <p className="text-[var(--erp-muted)]">कारण: {req.reason}</p>
                    <p className="text-[11px] text-[var(--erp-muted)]">
                      अनुरोधकर्ता: {req.requestedByName} · {new Date(req.requestedAt).toLocaleString('en-IN')}
                      {req.shopkeeperConsent && ' · दुकानदार सहमति प्राप्त'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`font-bold text-xs ${
                        req.status === 'APPROVED'
                          ? 'text-[#21966F] dark:text-[#28B184]'
                          : req.status === 'REJECTED'
                          ? 'text-[#D95757]'
                          : 'text-[#E6A23C]'
                      }`}
                    >
                      {req.status}
                    </span>
                    {req.reviewedByName && (
                      <div className="text-[11px] text-[var(--erp-muted)] mt-0.5">
                        द्वारा: {req.reviewedByName}
                      </div>
                    )}
                    {req.reviewNote && <div className="text-[10px] text-[var(--erp-muted)]">{req.reviewNote}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: PRODUCT SHORTAGE REPORTS */}
      {activeMenuKey === 'PK_EXCEPTIONS' && activeTab === 'SHORTAGES' && (
        <div className="mi-card p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-3">
            <div>
              <h2 className="text-sm font-black text-[var(--erp-text)] flex items-center gap-2">
                <FileWarning className="w-4 h-4 text-[#D95757]" />
                <span>उत्पाद शॉर्टेज व स्टॉक कमी रिपोर्ट (Product Shortage Log)</span>
              </h2>
              <p className="text-[var(--erp-muted)]">ऑर्डर की तुलना में कम पैक या Out-of-Stock हुए माल का पूर्ण रिकॉर्ड</p>
            </div>
            <span className="font-mono font-bold text-[#D95757] tabular-nums">{shortageReports.length} प्रविष्टियाँ</span>
          </div>

          {shortageReports.length === 0 ? (
            <p className="text-center py-10 text-[var(--erp-muted)]">कोई शॉर्टेज रिपोर्ट दर्ज नहीं है।</p>
          ) : (
            <div className="erp-table-wrap border border-[var(--erp-border)] rounded-xl">
              <table className="mi-table w-full text-left">
                <thead className="text-[11px]">
                  <tr>
                    <th>आर्डर / दुकान</th>
                    <th>उत्पाद / कंपनी</th>
                    <th className="text-right">आर्डर</th>
                    <th className="text-right">उपलब्ध स्टॉक</th>
                    <th className="text-right">पैक</th>
                    <th className="text-right">शॉर्ट मात्रा</th>
                    <th>कारण व पैकर</th>
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums">
                  {shortageReports.map(sr => (
                    <tr key={sr.id} className="hover:bg-[var(--erp-surface-2)]/60">
                      <td className="font-sans">
                        <div className="font-mono font-bold text-[var(--erp-text)]">{sr.orderNumber}</div>
                        <div className="text-[11px] text-[var(--erp-muted)]">{sr.retailerName}</div>
                      </td>
                      <td className="font-sans">
                        <div className="font-bold text-[var(--erp-text)]">{sr.productName}</div>
                        <div className="text-[10px] text-[var(--erp-muted)]">{sr.company}</div>
                      </td>
                      <td className="text-right">{sr.orderedQty}</td>
                      <td className="text-right text-[var(--erp-muted)]">{sr.availableStockUnits}</td>
                      <td className="text-right text-[#21966F] dark:text-[#28B184] font-bold">{sr.packedQty}</td>
                      <td className="text-right text-[#D95757] font-black">-{sr.shortQty}</td>
                      <td className="font-sans">
                        <div className="text-[var(--erp-text)]">{sr.reason}</div>
                        <div className="text-[10px] text-[var(--erp-muted)]">
                          {sr.packerName} · {new Date(sr.timestamp).toLocaleDateString('en-IN')}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 6: DAMAGED / EXPIRED / QUARANTINE HOLD */}
      {activeMenuKey === 'PK_EXCEPTIONS' && activeTab === 'DAMAGE' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 text-xs">
          <div className="lg:col-span-2 mi-card p-5 space-y-4">
            <h2 className="text-sm font-black text-[var(--erp-text)] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#D95757]" />
              <span>खराब / एक्सपायर्ड / गलत माल क्वारंटाइन दर्ज करें</span>
            </h2>
            {damageMsg && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-[#21966F] dark:text-[#28B184] font-bold">
                {damageMsg}
              </div>
            )}
            <form onSubmit={handleDamageSubmit} className="space-y-3">
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">उत्पाद चुनें *</label>
                <select
                  required
                  value={damageForm.productId}
                  onChange={e => setDamageForm(p => ({ ...p, productId: e.target.value }))}
                  className="mi-input w-full font-semibold"
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Usable: {getUsableCases(p)} पेटी)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">समस्या का प्रकार *</label>
                <select
                  value={damageForm.issueType}
                  onChange={e => setDamageForm(p => ({ ...p, issueType: e.target.value as WarehouseDamageIssueType }))}
                  className="mi-input w-full font-semibold"
                >
                  {Object.entries(DAMAGE_ISSUE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">कार्टन / पेटी संख्या</label>
                  <input
                    type="number"
                    min={0}
                    value={damageForm.casesCount}
                    onChange={e => setDamageForm(p => ({ ...p, casesCount: Number(e.target.value) || 0 }))}
                    className="mi-input w-full font-mono font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">खुले पीस (Pieces)</label>
                  <input
                    type="number"
                    min={0}
                    value={damageForm.piecesCount}
                    onChange={e => setDamageForm(p => ({ ...p, piecesCount: Number(e.target.value) || 0 }))}
                    className="mi-input w-full font-mono font-bold tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">संबंधित आर्डर (वैकल्पिक)</label>
                <select
                  value={damageForm.orderId}
                  onChange={e => setDamageForm(p => ({ ...p, orderId: e.target.value }))}
                  className="mi-input w-full"
                >
                  <option value="">गोदाम जांच / बिना आर्डर के</option>
                  {orders.slice(0, 20).map(o => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} - {o.retailerName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">अनिवार्य कारण / बैच विवरण *</label>
                <input
                  type="text"
                  required
                  value={damageForm.reason}
                  onChange={e => setDamageForm(p => ({ ...p, reason: e.target.value }))}
                  placeholder="उदा. कार्टन फटा हुआ / तेल सील लीक / एक्सपायरी..."
                  className="mi-input w-full"
                />
              </div>
              <button
                type="submit"
                className="mi-btn-danger w-full py-2.5 text-xs"
              >
                क्वारंटाइन होल्ड दर्ज करें (Remove from Usable Stock)
              </button>
            </form>
          </div>

          <div className="lg:col-span-3 mi-card p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-3">
              <h3 className="text-sm font-black text-[var(--erp-text)]">
                क्वारंटाइन व डैमेज स्टॉक सूची ({warehouseDamageReports.length})
              </h3>
              <span className="text-[var(--erp-muted)]">एडमिन द्वारा निपटान स्थिति सहित</span>
            </div>
            {warehouseDamageReports.length === 0 ? (
              <p className="text-center py-10 text-[var(--erp-muted)]">कोई क्वारंटाइन रिपोर्ट नहीं है।</p>
            ) : (
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
                {warehouseDamageReports.map(rep => (
                  <div key={rep.id} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/70 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[var(--erp-text)]">{rep.productName}</span>
                      <span
                        className={`font-bold text-[11px] ${
                          rep.quarantineStatus === 'QUARANTINED'
                            ? 'text-[#D95757]'
                            : rep.quarantineStatus === 'RESTORED_TO_STOCK'
                            ? 'text-[#21966F] dark:text-[#28B184]'
                            : 'text-[var(--erp-muted)]'
                        }`}
                      >
                        {rep.quarantineStatus.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="font-mono text-[var(--erp-text)] tabular-nums">
                      {rep.issueType} · {rep.casesCount} पेटी {rep.piecesCount} पीस ({rep.totalUnits} कुल यूनिट)
                    </div>
                    <div className="text-[var(--erp-muted)]">कारण: {rep.reason}</div>
                    <div className="text-[11px] text-[var(--erp-muted)]">
                      रिपोर्टर: {rep.reportedByName} {rep.orderNumber ? `· ${rep.orderNumber}` : ''} ·{' '}
                      {new Date(rep.timestamp).toLocaleDateString('en-IN')}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* GODOWN STOCK (PHYSICAL COUNT ONLY WHEN SELECTED VIA DASHBOARD/SUB-VIEW) */}
      {(activeMenuKey === 'PK_WORK' && activeSubmenuKey === 'PK_WRK_STOCK') && (
        <div className="mi-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-3">
            <div>
              <h2 className="text-base font-bold text-[var(--erp-text)] flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#13A89E]" />
                <span>लाइव गोदाम स्टॉक (Physical Stock Count Only)</span>
              </h2>
              <p className="text-xs text-[var(--erp-muted)]">उपलब्ध पेटी, क्वारंटाइन होल्ड व प्रोडक्ट/बारकोड कोड</p>
            </div>
            <span className="text-xs font-mono font-bold text-[var(--erp-text)] tabular-nums">{products.length} आइटम्स</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {products.map(p => {
              const pFlags = getProductFlags(effectiveProductVisibility, p);
              const usable = getUsableCases(p);
              const qCases = p.quarantineCases ?? 0;
              const minStock = p.minStockCases ?? 10;
              const isLow = usable <= minStock;
              const canSeeQty = (pFlags.showStock || pFlags.showAvailableQuantity) && p.stockCases !== undefined;
              return (
                <div key={p.id} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/60 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="font-bold text-xs text-[var(--erp-text)] truncate">{p.name}</p>
                    <p className="text-[11px] text-[var(--erp-muted)] truncate">{p.hindiName}</p>
                    {pFlags.showSkuCode && (
                      <p className="text-[10px] text-[var(--erp-muted)] font-mono">
                        {p.productCode || p.id} {p.barcode ? `· ${p.barcode}` : ''}
                      </p>
                    )}
                    <p className="text-[10px] text-[var(--erp-muted)] font-mono">
                      1 कार्टन = {p.casePack} {p.unit} {pFlags.showStock && p.godownLocation ? `· ${p.godownLocation}` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {canSeeQty ? (
                      <>
                        <div className={`font-mono text-sm font-black tabular-nums ${isLow ? 'text-[#D95757]' : 'text-[#21966F] dark:text-[#28B184]'}`}>
                          {usable} पेटी
                        </div>
                        {pFlags.showStock && qCases > 0 && <div className="text-[10px] text-[#D95757] font-mono font-bold">Quarantine: {qCases}</div>}
                        {pFlags.showStock && (p.reservedCases ?? 0) > 0 && (
                          <div className="text-[10px] text-[#E6A23C] font-mono">Reserved: {p.reservedCases}</div>
                        )}
                      </>
                    ) : (
                      <div className="text-[10px] font-semibold text-[var(--erp-muted)]">Stock Hidden</div>
                    )}
                    <div className="text-[10px] text-[var(--erp-muted)]">{p.availability || 'AVAILABLE'}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* DAILY PACKING REPORT */}
      {activeMenuKey === 'PK_SUMMARY' && (
        <div className="space-y-4">
          <div className="mi-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <h2 className="text-base font-black text-[var(--erp-text)]">Daily Packing Report</h2>
              <p className="text-[var(--erp-muted)]">Warehouse packing counts, turnaround time &amp; Carton / Thaila / Katta / Loose summary</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={dailyReportDate}
                onChange={e => setDailyReportDate(e.target.value)}
                className="mi-input py-1.5 text-xs font-mono"
              />
              <select
                value={dailyReportSource}
                onChange={e => setDailyReportSource(e.target.value)}
                className="mi-input py-1.5 text-xs font-semibold"
              >
                <option value="ALL">All Sources</option>
                <option value="RETAILER">Shopkeeper Self</option>
                <option value="SALESMAN">Salesman</option>
                <option value="BILLER">Biller / Office</option>
              </select>
              <button
                type="button"
                onClick={() => void loadDailyReport()}
                className="mi-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${dailyReportLoading ? 'animate-spin' : ''}`} /> Refresh
              </button>
              <button
                type="button"
                onClick={exportDailyReportCsv}
                disabled={!dailyReportData}
                className="mi-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1 disabled:opacity-45"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="mi-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1"
              >
                <Printer className="w-3.5 h-3.5" /> Print / PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <SparkKpiCard tone="navy" title="Total Received" value={dailyReportData?.summary.totalReceived ?? 0} icon={<Package className="w-4 h-4" />} />
            <SparkKpiCard tone="teal" title="Completed" value={dailyReportData?.summary.completed ?? 0} icon={<CheckCircle2 className="w-4 h-4" />} />
            <SparkKpiCard tone="gold" title="Emergency Done" value={dailyReportData?.summary.emergencyCompleted ?? 0} icon={<AlertTriangle className="w-4 h-4" />} />
            <SparkKpiCard tone="ocean" title="On Hold" value={dailyReportData?.summary.onHold ?? 0} icon={<PauseCircle className="w-4 h-4" />} />
            <SparkKpiCard tone="surface" title="Clarification" value={dailyReportData?.summary.awaitingClarification ?? 0} icon={<AlertCircle className="w-4 h-4" />} />
            <SparkKpiCard
              tone="surface"
              title="Avg Packing Time"
              value={`${Math.floor((dailyReportData?.summary.avgPackingTimeSeconds ?? 0) / 60)}m ${(dailyReportData?.summary.avgPackingTimeSeconds ?? 0) % 60}s`}
              icon={<Clock className="w-4 h-4" />}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <SparkKpiCard tone="teal" title="Carton" value={dailyReportData?.summary.materialsTotals?.carton ?? packingVolumeStats.cartons} icon={<Box className="w-4 h-4" />} />
            <SparkKpiCard tone="ocean" title="Thaila" value={dailyReportData?.summary.materialsTotals?.thaila ?? packingVolumeStats.theli} icon={<Layers className="w-4 h-4" />} />
            <SparkKpiCard tone="gold" title="Katta" value={dailyReportData?.summary.materialsTotals?.katta ?? packingVolumeStats.katta} icon={<Package className="w-4 h-4" />} />
            <SparkKpiCard tone="surface" title="Loose" value={dailyReportData?.summary.materialsTotals?.loose ?? packingVolumeStats.loose} icon={<ClipboardCheck className="w-4 h-4" />} />
            <SparkKpiCard tone="navy" title="Total Packages" value={dailyReportData?.summary.materialsTotals?.totalPackages ?? packingVolumeStats.totalNag} icon={<Package className="w-4 h-4" />} />
          </div>

          {dailyReportData && dailyReportData.packerWorkHistory.length > 0 && (
            <div className="mi-card p-5">
              <h3 className="text-sm font-bold text-[var(--erp-text)] mb-3">Packer-Wise Performance ({dailyReportData.summary.date})</h3>
              <div className="erp-table-wrap">
                <table className="mi-table w-full text-left text-xs">
                  <thead>
                    <tr>
                      <th>Packer</th>
                      <th className="text-right font-mono">Orders</th>
                      <th className="text-right font-mono">Carton</th>
                      <th className="text-right font-mono">Thaila</th>
                      <th className="text-right font-mono">Katta</th>
                      <th className="text-right font-mono">Loose</th>
                      <th className="text-right font-mono">Total Packages</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums">
                    {dailyReportData.packerWorkHistory.map((pb) => (
                      <tr key={pb.packerId} className="hover:bg-[var(--erp-surface-2)]/60">
                        <td className="font-sans font-bold">{pb.packerName}</td>
                        <td className="text-right">{pb.totalCompleted}</td>
                        <td className="text-right">{pb.totalCartons}</td>
                        <td className="text-right">{pb.totalThaila}</td>
                        <td className="text-right">{pb.totalKatta}</td>
                        <td className="text-right">{pb.totalLoose}</td>
                        <td className="text-right font-bold text-[#13A89E]">{pb.totalPackages}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="mi-card p-5">
            <h3 className="text-sm font-bold text-[var(--erp-text)] mb-3">
              Order Packing Log ({dailyReportData?.orders.length ?? packingCompletedOrders.length})
            </h3>
            <div className="erp-table-wrap">
              <table className="mi-table w-full text-left text-xs">
                <thead>
                  <tr>
                    <th>Order &amp; Ref</th>
                    <th>Shop &amp; Village</th>
                    <th>Source / Salesman</th>
                    <th>Packer</th>
                    <th className="font-mono text-right">Carton</th>
                    <th className="font-mono text-right">Thaila</th>
                    <th className="font-mono text-right">Katta</th>
                    <th className="font-mono text-right">Loose</th>
                    <th className="font-mono text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums">
                  {(dailyReportData?.orders || []).map((o) => (
                    <tr key={o.id} className="hover:bg-[var(--erp-surface-2)]/60">
                      <td>
                        <div className="font-bold text-[var(--erp-text)]">{o.orderNumber}</div>
                        {o.activePackingRefNumber && <div className="text-[10px] text-[#13A89E]">{o.activePackingRefNumber}</div>}
                      </td>
                      <td className="font-sans">{o.retailerName} · {o.village}</td>
                      <td className="font-sans text-[11px]">{o.placedByRole}{o.salesmanName ? ` (${o.salesmanName})` : ''}</td>
                      <td className="font-sans text-[var(--erp-muted)]">{o.packerName || '-'}</td>
                      <td className="text-right">{o.packedBoxesCount || 0}</td>
                      <td className="text-right">{o.packedTheliCount || 0}</td>
                      <td className="text-right">{o.packedKattaCount || 0}</td>
                      <td className="text-right">{o.otherPackageCount || 0}</td>
                      <td className="text-right font-bold text-[#13A89E]">{o.totalNagCount || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MY WORK & PERFORMANCE */}
      {activeMenuKey === 'PK_WORK' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <SparkKpiCard
              tone="teal"
              title="मेरे द्वारा पैक ऑर्डर (My Packed Orders)"
              value={myPackedOrders.length}
              icon={<CheckCircle2 className="w-4 h-4" />}
            />
            <SparkKpiCard
              tone="gold"
              title="मेरी डैमेज/शॉर्टेज रिपोर्ट्स"
              value={warehouseDamageReports.filter(w => w.reportedById === currentUser.id).length}
              icon={<AlertTriangle className="w-4 h-4" />}
            />
            <SparkKpiCard
              tone="navy"
              title="सुधार अनुरोध (Correction Requests)"
              value={packingRequests.filter(r => r.requestedById === currentUser.id).length}
              icon={<Wrench className="w-4 h-4" />}
            />
          </div>

          <div className="mi-card p-5">
            <h3 className="text-sm font-bold text-[var(--erp-text)] mb-3">मेरे आवंटित व पूर्ण पैकिंग कार्य</h3>
            {myPackedOrders.length === 0 ? (
              <p className="text-xs text-[var(--erp-muted)] py-6 text-center">अभी कोई पैकिंग कार्य रिकॉर्ड नहीं है।</p>
            ) : (
              <div className="erp-table-wrap">
                <table className="mi-table w-full text-left text-xs">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Shop & Village</th>
                      <th className="font-mono">Items</th>
                      <th className="font-mono">Nag</th>
                      <th>Status</th>
                      <th className="text-right">Slip</th>
                    </tr>
                  </thead>
                  <tbody>
                    {myPackedOrders.map(o => (
                      <tr key={o.id} className="hover:bg-[var(--erp-surface-2)]/60">
                        <td className="font-mono font-bold text-[var(--erp-text)]">{o.orderNumber}</td>
                        <td>{o.retailerName} · {o.village}</td>
                        <td className="font-mono tabular-nums">{o.items.length}</td>
                        <td className="font-mono tabular-nums">{o.totalNagCount || 0}</td>
                        <td className="font-semibold text-[#13A89E]">{o.status.replace(/_/g, ' ')}</td>
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => setViewingPackingSlip(o)}
                            className="mi-btn-outline px-2.5 py-1 text-xs"
                          >
                            Slip
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MONIKA TEAM CHAT */}
      {activeMenuKey === 'PK_TEAM_CHAT' && <TeamChatModule />}

      {/* PACKER EXPENSES (SHOWN ONLY IF ENABLED BY ADMIN POLICY) */}
      {activeMenuKey === 'PK_EXPENSES' && (
        <ExpenseWorkspace initialTab="MY_EXPENSES" allowedTabs={['SUBMIT', 'MY_EXPENSES']} />
      )}

      {/* PACKER ACCOUNT CENTER */}
      {activeMenuKey === 'PK_ACCOUNT' && <AccountCenterPanel initialTab="PROFILE" />}

      {/* MODAL 1: 4-STEP MOBILE-FIRST PACKING WIZARD (PHYSICAL QUANTITIES ONLY - ZERO FINANCIALS) */}
      {activeOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/85 backdrop-blur-[2px] p-2 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-4xl my-2 sm:my-6 mi-card overflow-hidden flex flex-col max-h-[95vh]">
            {/* Modal Header + 4-Step Progress Indicator */}
            <div className="border-b border-white/10 px-4 sm:px-6 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white shrink-0 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Package className="w-5 h-5 text-[#E5B86B] shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-sm text-white truncate">
                        Step-by-Step Packing: {activeOrder.orderNumber}
                      </h3>
                      {activeOrder.activePackingRefNumber && (
                        <span className="px-2 py-0.5 rounded bg-[#13A89E] text-white font-mono text-[10px] font-bold">
                          {activeOrder.activePackingRefNumber}
                        </span>
                      )}
                      {isEmergencyOrder(activeOrder) && (
                        <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">
                          EMERGENCY
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#C8D8E2] truncate">
                      {activeOrder.retailerName} ({activeOrder.village}) · {getOrderSourceLabel(activeOrder)}
                      {getOrderSourceKey(activeOrder) === 'SALESMAN' ? ` · Salesman: ${activeOrder.salesmanName}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {savingProgress ? (
                    <span className="text-[11px] font-mono text-[#E5B86B] flex items-center gap-1">
                      <Save className="w-3.5 h-3.5 animate-pulse" /> Saving...
                    </span>
                  ) : lastAutoSavedAt ? (
                    <span className="hidden sm:inline text-[11px] font-mono text-emerald-300">
                      Saved {new Date(lastAutoSavedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => openOrderDiscussion(activeOrder.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> Discuss
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveHoldReason(activeOrder.holdReason || '');
                      setActiveHoldModalOpen(true);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[#E5B86B] hover:bg-[#D9AC5F] text-[#142B3B] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <PauseCircle className="w-3.5 h-3.5" /> Hold Packing
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenClarificationModal(activeOrder)}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-500/80 hover:bg-rose-600 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <AlertCircle className="w-3.5 h-3.5" /> Send Back to Biller
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedOrderForPacking(null)}
                    className="p-1.5 rounded-lg text-[#C8D8E2] hover:text-white hover:bg-white/10 cursor-pointer"
                    aria-label="Close packing modal"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Step Bar */}
              <div className="grid grid-cols-4 gap-1.5 text-[11px] font-bold">
                {[
                  { id: 'STEP_A_OVERVIEW' as const, label: 'A. Order' },
                  { id: 'STEP_B_ITEMS' as const, label: `B. Checklist (${packingItemsState.filter(i => i.packedChecked).length}/${packingItemsState.length})` },
                  { id: 'STEP_C_DETAILS' as const, label: 'C. Materials & Checklist' },
                  { id: 'STEP_D_SUMMARY' as const, label: 'D. Final Submit' },
                ].map((step) => {
                  const isCurrent = packingStep === step.id;
                  const canJump =
                    step.id === 'STEP_A_OVERVIEW' ||
                    activeOrder.status === 'PACKING_IN_PROGRESS' ||
                    Boolean(packingSessionStartedAt);
                  return (
                    <button
                      key={step.id}
                      type="button"
                      disabled={!canJump}
                      onClick={() => setPackingStep(step.id)}
                      className={`py-2 px-2 rounded-lg text-center transition truncate cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        isCurrent
                          ? 'bg-[#13A89E] text-white shadow'
                          : 'bg-white/10 text-[#C8D8E2] hover:bg-white/15'
                      }`}
                    >
                      {step.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSubmitPacking} className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
              {/* BILLER MODIFICATION HIGHLIGHT BANNER */}
              {((activeOrder.billerModifications?.length || 0) > 0 || activeOrder.updatedDuringPacking) && (
                <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-xs space-y-1.5">
                  <div className="font-black text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      Changed by Biller · Version v{activeOrder.currentOrderVersion || 1} (Original Order vs Modified Qty)
                    </span>
                  </div>
                  {(activeOrder.billerModifications || []).slice(-3).map((mod) => (
                    <div key={mod.id} className="text-[11px] text-[var(--erp-text)] pl-5">
                      • <strong>{mod.billerName}</strong> ({new Date(mod.changedAt).toLocaleString('en-IN')}): {mod.reason} —{' '}
                      {mod.changes.map((ch) => `${ch.productName}: ${ch.originalQty} → ${ch.newQty}`).join(', ')}
                    </div>
                  ))}
                </div>
              )}

              {/* PACKING CLARIFICATION BANNER */}
              {(activeOrder.packingClarifications || []).length > 0 && (
                <div className="space-y-2">
                  {(activeOrder.packingClarifications || []).map(clar => (
                    <div
                      key={clar.id}
                      className={`p-3 rounded-xl border text-xs ${
                        clar.status === 'OPEN'
                          ? 'bg-rose-500/15 border-rose-500/40 text-rose-800 dark:text-rose-300'
                          : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-800 dark:text-emerald-300'
                      }`}
                    >
                      <div className="font-black">
                        Clarification {clar.status === 'OPEN' ? 'OPEN (Completion Locked until Biller Resolves)' : 'RESOLVED by Biller'}
                      </div>
                      <div className="text-[11px] mt-0.5">
                        Issue: {clar.issueDescription} · Required: {clar.requiredClarification}
                      </div>
                      {clar.billerResponse && (
                        <div className="text-[11px] font-bold mt-1">
                          Biller Response ({clar.resolvedByName}): {clar.billerResponse}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {/* STEP A: ORDER DETAILS & START PACKING */}
              {packingStep === 'STEP_A_OVERVIEW' && (
                <div className="space-y-4">
                  <div className="p-5 rounded-2xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#13A89E]">Step A · Order Overview</span>
                        <h4 className="text-xl font-black text-[var(--erp-text)] font-mono mt-0.5">{activeOrder.orderNumber}</h4>
                      </div>
                      <span className="px-3 py-1 rounded-lg text-xs font-bold bg-[#142B3B] text-white">
                        {activeOrder.status.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="p-3.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                        <div className="text-[11px] text-[var(--erp-muted)]">Shopkeeper Name & Village</div>
                        <div className="text-sm font-black text-[var(--erp-text)] mt-0.5">{activeOrder.retailerName}</div>
                        <div className="text-xs text-[var(--erp-muted)]">{activeOrder.village}</div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                        <div className="text-[11px] text-[var(--erp-muted)]">Salesman Name</div>
                        <div className="text-sm font-black text-[var(--erp-text)] mt-0.5">{activeOrder.salesmanName || 'Self / Direct'}</div>
                        <div className="text-xs text-[var(--erp-muted)]">Source: {activeOrder.placedByRole || 'SALESMAN'}</div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                        <div className="text-[11px] text-[var(--erp-muted)]">Order Date & Time</div>
                        <div className="text-sm font-bold text-[var(--erp-text)] font-mono mt-0.5">
                          {new Date(activeOrder.createdAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </div>
                      <div className="p-3.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                        <div className="text-[11px] text-[var(--erp-muted)]">Items & Mode</div>
                        <div className="text-sm font-black text-[var(--erp-text)] font-mono mt-0.5">
                          {packingItemsState.length} Items · {activeOrder.orderMode === 'PHOTO' ? 'Handwritten Photo Order' : 'Standard Order'}
                        </div>
                        {activeOrder.orderRemarks && (
                          <div className="text-[11px] text-[#C89B4D] mt-0.5">Remark: {activeOrder.orderRemarks}</div>
                        )}
                      </div>
                    </div>

                    {activeOrder.orderMode === 'PHOTO' && (
                      <div className="p-4 rounded-xl border border-[#E5B86B]/50 bg-[#E5B86B]/12 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-bold text-[var(--erp-text)]">Handwritten Photo Order ({activeOrder.photoPages?.length || 0} Pages)</div>
                          <div className="text-[var(--erp-muted)]">Check original handwritten slip or enter split items before packing.</div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setSplitPhotoEntryOrder(activeOrder)}
                            className="mi-btn-primary px-3 py-2 text-xs"
                          >
                            {activeOrder.items.length > 0 ? `Edit Photo Items (${activeOrder.items.length})` : 'Enter Items from Photo'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewingPhotoOrder(activeOrder)}
                            className="mi-btn-outline px-3 py-2 text-xs"
                          >
                            View Photos
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedOrderForPacking(null)}
                        className="mi-btn-outline px-4 py-3 text-xs font-bold"
                      >
                        Cancel & Back
                      </button>
                      <button
                        type="button"
                        onClick={handleStartPackingStepA}
                        className="mi-btn-primary px-6 py-3.5 text-sm font-black flex items-center justify-center gap-2 shadow-lg"
                      >
                        <PlayCircle className="w-5 h-5" />
                        <span>
                          {activeOrder.status === 'PACKING_IN_PROGRESS'
                            ? 'Continue Step-by-Step Packing'
                            : 'Start Packing'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP B: ITEM-WISE CHECKLIST + ONE-BY-ONE ITEM PACKING */}
              {packingStep === 'STEP_B_ITEMS' && (() => {
                const checkedCount = packingItemsState.filter(i => i.packedChecked).length;
                const totalCount = packingItemsState.length;
                const pendingCheckCount = Math.max(0, totalCount - checkedCount);
                const progressPct = totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : activeOrder.orderMode === 'PHOTO' ? 100 : 0;
                const currentItem = packingItemsState[currentItemIndex];
                const currentProd = currentItem ? products.find(p => p.id === currentItem.productId) : undefined;
                const usableCases = getUsableCases(currentProd);
                const orderedCartons = currentItem ? Math.floor(currentItem.orderedQty / currentItem.casePack) : 0;
                const orderedLoose = currentItem ? currentItem.orderedQty % currentItem.casePack : 0;
                const shortageQty = currentItem ? Math.max(0, currentItem.orderedQty - currentItem.packedQuantity) : 0;

                return (
                  <div className="space-y-4">
                    {/* Live Checklist Summary Bar */}
                    <div className="p-3.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-3 font-mono font-bold">
                          <span className="text-[var(--erp-text)]">Total: {totalCount}</span>
                          <span className="text-[#21966F] dark:text-[#28B184]">Packed: {checkedCount}</span>
                          <span className="text-[#E6A23C]">Pending: {pendingCheckCount}</span>
                          <span className="text-[#13A89E]">{progressPct}% Completed</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handlePackAllFull}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-[#21966F] dark:text-[#28B184] font-bold text-[11px] cursor-pointer"
                          >
                            Pack &amp; Check All Full
                          </button>
                          {canAddItems && (
                            <button
                              type="button"
                              onClick={() => setShowAddItemPanel(p => !p)}
                              className="px-2.5 py-1 rounded-lg bg-[#13A89E]/15 hover:bg-[#13A89E]/25 text-[#13A89E] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" /> Add Item
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[var(--erp-border)] overflow-hidden">
                        <div
                          className="h-full bg-[#13A89E] transition-all duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>

                      {/* Item-Wise Checklist Matrix */}
                      {packingItemsState.length > 0 && (
                        <div className="max-h-48 overflow-y-auto border border-[var(--erp-border)] rounded-xl divide-y divide-[var(--erp-border)] bg-[var(--erp-surface)]">
                          {packingItemsState.map((it, idx) => {
                            const itProd = products.find(p => p.id === it.productId);
                            const isCur = idx === currentItemIndex;
                            return (
                              <div
                                key={`${it.productId}-${idx}`}
                                className={`px-3 py-2 flex items-center justify-between gap-2 text-xs ${
                                  isCur ? 'bg-[#13A89E]/12' : 'hover:bg-[var(--erp-surface-2)]/60'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(it.packedChecked)}
                                    onChange={() => toggleItemPackedChecked(it.productId)}
                                    className="w-4 h-4 accent-[#13A89E] cursor-pointer shrink-0"
                                    title="Mark item packed in checklist"
                                  />
                                  <div className="w-8 h-8 rounded-lg overflow-hidden border border-[var(--erp-border)] bg-[var(--erp-surface-2)] shrink-0">
                                    <SafeImage
                                      src={itProd?.imageUrl}
                                      alt={it.productName}
                                      fallbackText={it.company || it.productName}
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => goToItemIndex(idx, false)}
                                    className="text-left min-w-0 cursor-pointer"
                                  >
                                    <div className="font-bold text-[var(--erp-text)] truncate">
                                      {idx + 1}. {it.productName}
                                    </div>
                                    <div className="text-[10px] text-[var(--erp-muted)] flex items-center gap-1.5 flex-wrap">
                                      <span>{it.company || 'Monika'}</span>
                                      {it.billerModified && (
                                        <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300 font-bold">
                                          Changed by Biller ({it.billerOldQty} → {it.orderedQty})
                                        </span>
                                      )}
                                    </div>
                                  </button>
                                </div>
                                <div className="text-right font-mono tabular-nums shrink-0">
                                  <div className="font-bold text-[var(--erp-text)]">
                                    {it.packedQuantity}/{it.orderedQty} {it.unit}
                                  </div>
                                  <div className="text-[10px] text-[var(--erp-muted)]">
                                    {it.packedCartons}C + {it.packedPieces}P
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Barcode Quick Scan Bar */}
                    <div className="flex flex-wrap items-center gap-2 bg-[var(--erp-surface-2)] border border-[var(--erp-border)] p-2.5 rounded-xl text-xs">
                      <Barcode className="w-4 h-4 text-[#13A89E] shrink-0" />
                      <input
                        type="text"
                        value={scanInput}
                        onChange={e => setScanInput(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const code = scanInput.trim().toLowerCase();
                            const idx = packingItemsState.findIndex(
                              it =>
                                (it.barcode && it.barcode.toLowerCase() === code) ||
                                (it.productCode && it.productCode.toLowerCase() === code)
                            );
                            handleBarcodeScan();
                            if (idx >= 0) setCurrentItemIndex(idx);
                          }
                        }}
                        placeholder="Scan Barcode / Code to jump & verify..."
                        className="mi-input flex-1 font-mono text-xs py-1.5"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const code = scanInput.trim().toLowerCase();
                          const idx = packingItemsState.findIndex(
                            it =>
                              (it.barcode && it.barcode.toLowerCase() === code) ||
                              (it.productCode && it.productCode.toLowerCase() === code)
                          );
                          handleBarcodeScan();
                          if (idx >= 0) setCurrentItemIndex(idx);
                        }}
                        className="mi-btn-secondary px-3 py-1.5 text-xs"
                      >
                        Scan
                      </button>
                      {scanFeedback && (
                        <div className={`w-full text-[11px] font-bold ${scanFeedback.ok ? 'text-[#21966F]' : 'text-[#D95757]'}`}>
                          {scanFeedback.msg}
                        </div>
                      )}
                    </div>

                    {/* Add Item Inline Panel (preserved) */}
                    {showAddItemPanel && (
                      <div className="p-4 rounded-xl border border-[#13A89E]/40 bg-[#13A89E]/8 space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <h4 className="font-black text-[var(--erp-text)]">Add Extra Product During Packing</h4>
                          <button
                            type="button"
                            onClick={() => setShowAddItemPanel(false)}
                            className="text-[var(--erp-muted)] hover:text-[var(--erp-text)] font-bold cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                          <div className="sm:col-span-2">
                            <input
                              type="text"
                              value={addSearch}
                              onChange={e => setAddSearch(e.target.value)}
                              placeholder="Search product / company / code..."
                              className="mi-input w-full mb-1.5"
                            />
                            <select
                              value={addProductId}
                              onChange={e => setAddProductId(e.target.value)}
                              className="mi-input w-full font-semibold"
                            >
                              <option value="">-- Select Product ({addableProducts.length}) --</option>
                              {addableProducts.map(p => (
                                <option key={p.id} value={p.id}>
                                  {p.name} ({p.productCode || p.company}) · Stock: {getUsableCases(p)} Ctn
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block font-bold text-[var(--erp-text)] mb-1">Cartons + Pieces</label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                value={addCartons}
                                onChange={e => setAddCartons(Math.max(0, parseInt(e.target.value, 10) || 0))}
                                className="mi-input w-1/2 font-mono font-bold text-center"
                                placeholder="Ctn"
                              />
                              <input
                                type="number"
                                min={0}
                                value={addPieces}
                                onChange={e => setAddPieces(Math.max(0, parseInt(e.target.value, 10) || 0))}
                                className="mi-input w-1/2 font-mono font-bold text-center"
                                placeholder="Pcs"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block font-bold text-[var(--erp-text)] mb-1">Reason *</label>
                            <input
                              type="text"
                              value={addReason}
                              onChange={e => setAddReason(e.target.value)}
                              placeholder="Shopkeeper requested..."
                              className="mi-input w-full mb-2"
                            />
                            <button
                              type="button"
                              disabled={addSubmitting || !addProductId || !addReason.trim()}
                              onClick={handleAddItemRequest}
                              className="mi-btn-primary w-full py-1.5 text-xs"
                            >
                              {perms?.packerRequireApprovalForAdd !== false && !isAdminRole(currentUser.role)
                                ? 'Send Approval Request'
                                : 'Add to Order'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Photo Order Strip if applicable */}
                    {activeOrder.orderMode === 'PHOTO' && (
                      <div className="p-3 rounded-xl border border-[#E5B86B]/50 bg-[#E5B86B]/12 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[var(--erp-text)]">
                          Photo Order ({activeOrder.photoPages?.length || 0} Pages)
                        </span>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setSplitPhotoEntryOrder(activeOrder)} className="mi-btn-primary px-3 py-1.5 text-xs">
                            {packingItemsState.length > 0 ? 'Edit Photo Items' : 'Enter Items from Photo'}
                          </button>
                          <button type="button" onClick={() => setViewingPhotoOrder(activeOrder)} className="mi-btn-outline px-3 py-1.5 text-xs">
                            View Slip Photo
                          </button>
                        </div>
                      </div>
                    )}

                    {/* SINGLE ITEM MOBILE-FRIENDLY CARD */}
                    {currentItem ? (
                      <div className="p-4 sm:p-6 rounded-2xl border-2 border-[#13A89E]/40 bg-[var(--erp-surface)] shadow-md space-y-4">
                        <div className="flex flex-col sm:flex-row gap-4 items-start">
                          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border border-[var(--erp-border)] bg-[var(--erp-surface-2)] shrink-0 mx-auto sm:mx-0">
                            <SafeImage
                              src={currentProd?.imageUrl}
                              alt={currentItem.productName}
                              fallbackText={currentItem.company || currentItem.productName}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0 space-y-1.5 text-center sm:text-left w-full">
                            <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
                              <span className="px-2.5 py-0.5 rounded-lg bg-[#142B3B] text-white text-[11px] font-mono font-bold">
                                Item #{currentItemIndex + 1} of {totalCount}
                              </span>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {currentItem.billerModified && (
                                  <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-amber-500/20 text-amber-800 dark:text-amber-300">
                                    Changed by Biller ({currentItem.billerOldQty} → {currentItem.orderedQty})
                                  </span>
                                )}
                                <label className="px-2 py-0.5 rounded-lg bg-[#13A89E]/15 text-[#13A89E] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(currentItem.packedChecked)}
                                    onChange={() => toggleItemPackedChecked(currentItem.productId)}
                                    className="w-3.5 h-3.5 accent-[#13A89E]"
                                  />
                                  <span>Checklist Checked</span>
                                </label>
                                <span
                                  className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${
                                    !currentItem.completed
                                      ? 'bg-amber-500/15 text-[#C89B4D]'
                                      : currentItem.packedQuantity === 0
                                      ? 'bg-rose-500/15 text-[#D95757]'
                                      : currentItem.packedQuantity < currentItem.orderedQty
                                      ? 'bg-amber-500/20 text-[#C89B4D]'
                                      : 'bg-emerald-500/15 text-[#21966F] dark:text-[#28B184]'
                                  }`}
                                >
                                  {!currentItem.completed
                                    ? 'Pending Verification'
                                    : currentItem.packedQuantity === 0
                                    ? 'Out of Stock'
                                    : currentItem.packedQuantity < currentItem.orderedQty
                                    ? `Partial Packed (Short ${shortageQty})`
                                    : 'Fully Packed ✓'}
                                </span>
                              </div>
                            </div>
                            <h4 className="text-lg sm:text-xl font-black text-[var(--erp-text)] leading-tight">
                              {currentItem.productName}
                            </h4>
                            {currentProd?.hindiName && (
                              <p className="text-xs font-semibold text-[var(--erp-muted)]">{currentProd.hindiName}</p>
                            )}
                            <p className="text-xs font-mono text-[var(--erp-muted)]">
                              {currentItem.company || 'Monika'} · Code: {currentItem.productCode || currentItem.productId} · 1 Ctn = {currentItem.casePack} {currentItem.unit}
                            </p>
                          </div>
                        </div>

                        {/* Ordered Qty vs Actual Packed Qty */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="p-4 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex items-center justify-between">
                            <div>
                              <div className="text-[11px] font-bold text-[var(--erp-muted)] uppercase">Ordered Quantity</div>
                              <div className="text-2xl font-black font-mono text-[var(--erp-text)] tabular-nums mt-0.5">
                                {currentItem.orderedQty} <span className="text-sm font-bold">{currentItem.unit}</span>
                              </div>
                              <div className="text-xs font-mono text-[var(--erp-muted)]">
                                {orderedCartons} Ctn + {orderedLoose} Pcs
                              </div>
                              {currentItem.billerModified && (
                                <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300 mt-1">
                                  Original: {currentItem.billerOldQty} → Biller Modified: {currentItem.orderedQty}
                                </div>
                              )}
                            </div>
                            {currentProd &&
                              (getProductFlags(effectiveProductVisibility, currentProd).showStock ||
                                getProductFlags(effectiveProductVisibility, currentProd).showAvailableQuantity) &&
                              currentProd.stockCases !== undefined && (
                                <div className="text-right">
                                  <div className="text-[10px] text-[var(--erp-muted)]">Godown Stock</div>
                                  <div className="text-sm font-black font-mono text-[#13A89E]">{usableCases} Ctn</div>
                                </div>
                              )}
                          </div>

                          <div className="p-4 rounded-xl bg-[#13A89E]/8 border border-[#13A89E]/40 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-[#13A89E] uppercase">Actual Packed Quantity</span>
                              <span className="text-lg font-black font-mono text-[var(--erp-text)] tabular-nums">
                                {currentItem.packedQuantity} {currentItem.unit}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10px] font-bold text-[var(--erp-muted)] mb-1">Cartons</label>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateItemPackedQty(currentItem.productId, Math.max(0, currentItem.packedCartons - 1), currentItem.packedPieces)
                                    }
                                    className="mi-btn-outline w-9 h-10 font-bold text-base"
                                  >
                                    -
                                  </button>
                                  <input
                                    ref={el => {
                                      qtyInputRefs.current[currentItem.productId] = el;
                                    }}
                                    type="number"
                                    min={0}
                                    value={currentItem.packedCartons}
                                    onChange={e =>
                                      updateItemPackedQty(
                                        currentItem.productId,
                                        parseInt(e.target.value, 10) || 0,
                                        currentItem.packedPieces
                                      )
                                    }
                                    className="mi-input w-full h-10 text-center font-mono font-black text-base tabular-nums"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateItemPackedQty(currentItem.productId, currentItem.packedCartons + 1, currentItem.packedPieces)
                                    }
                                    className="mi-btn-secondary w-9 h-10 font-bold text-base"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-[var(--erp-muted)] mb-1">Loose Pieces</label>
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateItemPackedQty(currentItem.productId, currentItem.packedCartons, Math.max(0, currentItem.packedPieces - 1))
                                    }
                                    className="mi-btn-outline w-9 h-10 font-bold text-base"
                                  >
                                    -
                                  </button>
                                  <input
                                    type="number"
                                    min={0}
                                    value={currentItem.packedPieces}
                                    onChange={e =>
                                      updateItemPackedQty(
                                        currentItem.productId,
                                        currentItem.packedCartons,
                                        parseInt(e.target.value, 10) || 0
                                      )
                                    }
                                    className="mi-input w-full h-10 text-center font-mono font-black text-base tabular-nums"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateItemPackedQty(currentItem.productId, currentItem.packedCartons, currentItem.packedPieces + 1)
                                    }
                                    className="mi-btn-secondary w-9 h-10 font-bold text-base"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Quick Item Action Buttons + Damaged Qty */}
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => markItemFull(currentItem.productId)}
                            className="py-2.5 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-[#21966F] dark:text-[#28B184] border border-emerald-500/30 font-bold cursor-pointer"
                          >
                            ✓ Full Pack ({currentItem.orderedQty})
                          </button>
                          {canMarkOos && (
                            <button
                              type="button"
                              onClick={() => markItemOutOfStock(currentItem.productId)}
                              className="py-2.5 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-[#D95757] border border-rose-500/30 font-bold cursor-pointer"
                            >
                              ✕ Out of Stock (0)
                            </button>
                          )}
                          {canRemoveItems && (
                            <button
                              type="button"
                              onClick={() => markItemRemoved(currentItem.productId)}
                              className={`py-2.5 px-3 rounded-xl border font-bold cursor-pointer inline-flex items-center justify-center gap-1 ${
                                currentItem.removedDuringPacking
                                  ? 'bg-rose-600 text-white border-rose-700'
                                  : 'bg-rose-500/10 hover:bg-rose-500/20 text-[#D95757] border-rose-500/30'
                              }`}
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Remove Item
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setIncreaseModalItem(currentItem);
                              setIncCartons(currentItem.packedCartons + 1);
                              setIncPieces(currentItem.packedPieces);
                              setIncReason('');
                            }}
                            className="py-2.5 px-3 rounded-xl bg-[#13A89E]/15 hover:bg-[#13A89E]/25 text-[#13A89E] border border-[#13A89E]/30 font-bold cursor-pointer inline-flex items-center justify-center gap-1"
                          >
                            <ArrowUpRight className="w-3.5 h-3.5" /> Increase Qty
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReplaceModalItem(currentItem);
                              const alt = products.find(p => p.id !== currentItem.productId && p.availability === 'AVAILABLE');
                              setRepProductId(alt?.id || '');
                              setRepCartons(currentItem.packedCartons || 1);
                              setRepPieces(currentItem.packedPieces || 0);
                              setRepReason('');
                              setRepConsent(false);
                              setRepConsentNote('');
                            }}
                            className="py-2.5 px-3 rounded-xl bg-[#E5B86B]/20 hover:bg-[#E5B86B]/35 text-[var(--erp-text)] border border-[#E5B86B]/40 font-bold cursor-pointer inline-flex items-center justify-center gap-1"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Replace Item
                          </button>
                        </div>

                        {/* Damaged Qty Field */}
                        <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div>
                            <span className="font-bold text-[var(--erp-text)]">Damaged / Leakage Qty ({currentItem.unit})</span>
                            <p className="text-[10px] text-[var(--erp-muted)]">गोदाम में फटा/लीक/डैमेज मिला हो तो संख्या दर्ज करें</p>
                          </div>
                          <input
                            type="number"
                            min={0}
                            value={currentItem.damageQuantity}
                            onChange={e =>
                              updateItemPackedQty(
                                currentItem.productId,
                                currentItem.packedCartons,
                                currentItem.packedPieces,
                                parseInt(e.target.value, 10) || 0
                              )
                            }
                            className="mi-input w-24 text-center font-mono font-bold tabular-nums"
                          />
                        </div>

                        {currentItem.removedDuringPacking && (
                          <div className="p-3.5 rounded-xl bg-rose-500/12 border border-rose-500/35 space-y-2 text-xs">
                            <div className="font-bold text-[#D95757]">
                              Item Marked as REMOVED During Packing — Enter Removal Reason *
                            </div>
                            <input
                              type="text"
                              value={currentItem.removedReason || ''}
                              onChange={e => markItemRemoved(currentItem.productId, e.target.value)}
                              placeholder="उदा. उत्पाद बंद / दुकानदार सहमति से हटाया गया..."
                              className="mi-input w-full text-xs"
                            />
                          </div>
                        )}

                        {/* Partial Packing / Out of Stock Reason */}
                        {!currentItem.removedDuringPacking && currentItem.packedQuantity < currentItem.orderedQty && (
                          <div className="p-3.5 rounded-xl bg-amber-500/12 border border-amber-500/35 space-y-2 text-xs">
                            <div className="font-bold text-[#C89B4D]">
                              Shortage Detected: {shortageQty} {currentItem.unit} short — Please select/enter reason *
                            </div>
                            <select
                              value={SHORT_REASONS.includes(currentItem.quantityChangeReason) ? currentItem.quantityChangeReason : ''}
                              onChange={e => {
                                if (e.target.value) updateItemReason(currentItem.productId, e.target.value);
                              }}
                              className="mi-input w-full text-xs"
                            >
                              <option value="">Select Reason...</option>
                              {SHORT_REASONS.map(r => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={currentItem.quantityChangeReason}
                              onChange={e => updateItemReason(currentItem.productId, e.target.value)}
                              placeholder="Enter mandatory shortage / out-of-stock reason *"
                              className="mi-input w-full text-xs"
                            />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-5 text-center rounded-xl border border-[#E5B86B]/50 bg-[#E5B86B]/10 space-y-3 text-xs">
                        <div className="font-bold text-[var(--erp-text)]">
                          {activeOrder.orderMode === 'PHOTO'
                            ? 'Direct Photo-Based Packing Ready (No Digital SKU Entry Required)'
                            : 'No items listed yet. Use "Add Item" or "Enter Items from Photo".'}
                        </div>
                        {activeOrder.orderMode === 'PHOTO' && (
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => setViewingPhotoOrder(activeOrder)}
                              className="px-3 py-2 rounded-xl bg-[#E5B86B] hover:bg-[#D9AC5F] text-[#142B3B] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ZoomIn className="w-3.5 h-3.5" /> View Handwritten Photo
                            </button>
                            <button
                              type="button"
                              onClick={() => setSplitPhotoEntryOrder(activeOrder)}
                              className="mi-btn-outline px-3 py-2 text-xs"
                            >
                              Optional: Enter Digital Items
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Previous Item / Next Item / Continue to Step C Navigation */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={currentItemIndex <= 0}
                        onClick={() => goToItemIndex(currentItemIndex - 1, true)}
                        className="mi-btn-outline px-4 py-3 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
                      >
                        <ChevronLeft className="w-4 h-4" /> Previous Item
                      </button>

                      {currentItemIndex < totalCount - 1 ? (
                        <button
                          type="button"
                          onClick={() => goToItemIndex(currentItemIndex + 1, true)}
                          className="mi-btn-primary px-6 py-3 text-xs font-black inline-flex items-center gap-1.5"
                        >
                          <span>Save & Next Item</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            if (currentItem) {
                              const nextItems = packingItemsState.map((it, idx) =>
                                idx === currentItemIndex ? { ...it, packedChecked: true, completed: true } : it
                              );
                              setPackingItemsState(nextItems);
                              if (
                                currentItem.packedQuantity < currentItem.orderedQty &&
                                !currentItem.quantityChangeReason.trim() &&
                                !currentItem.packerNotes.trim()
                              ) {
                                setPackError(`${currentItem.productName}: कम पैक या Out-of-Stock होने का कारण चुनें/लिखें।`);
                                return;
                              }
                              if (activeOrder) void persistProgressSnapshot(activeOrder.id, nextItems, currentItemIndex);
                            }
                            setPackError(null);
                            setPackingStep('STEP_C_DETAILS');
                          }}
                          className="mi-btn-primary px-6 py-3 text-xs font-black inline-flex items-center gap-1.5"
                        >
                          <span>Continue to Step C: Materials &amp; Details</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {currentItemIndex < totalCount - 1 && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setPackingItemsState(prev =>
                              prev.map((it, idx) => (idx === currentItemIndex ? { ...it, completed: true } : it))
                            );
                            setPackError(null);
                            setPackingStep('STEP_C_DETAILS');
                          }}
                          className="text-xs font-bold text-[#13A89E] hover:underline cursor-pointer"
                        >
                          Skip remaining & go to Step C: Packing Details →
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* STEP C: PACKING UNITS, METADATA & CHECKLIST */}
              {packingStep === 'STEP_C_DETAILS' && (
                <div className="space-y-4">
                  {/* Packer Name + Timestamps */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                      <div className="text-[11px] text-[var(--erp-muted)]">Packer Name</div>
                      <div className="text-sm font-black text-[var(--erp-text)] mt-0.5">{currentUser.name}</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                      <div className="text-[11px] text-[var(--erp-muted)]">Packing Start Time</div>
                      <div className="text-sm font-bold font-mono text-[var(--erp-text)] mt-0.5">
                        {packingSessionStartedAt
                          ? new Date(packingSessionStartedAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : new Date().toLocaleTimeString('en-IN')}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                      <div className="text-[11px] text-[var(--erp-muted)]">Packing Completion Time (Est.)</div>
                      <div className="text-sm font-bold font-mono text-[#13A89E] mt-0.5">
                        {new Date().toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Dispatch Mode (Full / Partial / Hold) */}
                  <div className="p-4 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-3 text-xs">
                    <div className="font-black text-[var(--erp-text)]">पैकिंग व डिस्पैच मोड चुनें (Dispatch / Hold Mode)</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {[
                        { id: 'FULL' as const, title: 'पूर्ण पैकिंग (Full Pack)', desc: 'तैयार माल को सीधे बिलिंग में भेजें' },
                        {
                          id: 'PARTIAL_DISPATCH' as const,
                          title: 'आंशिक डिस्पैच (Partial Dispatch)',
                          desc: 'उपलब्ध माल बिलिंग को भेजें व बचे का Backorder बनाएं',
                          disabled: !canHoldOrPartial,
                        },
                        {
                          id: 'HOLD' as const,
                          title: 'पूरा आर्डर होल्ड करें (Hold Order)',
                          desc: 'स्टॉक/कन्फर्मेशन प्रतीक्षा हेतु बिलर से रोकें',
                          disabled: !canHoldOrPartial,
                        },
                      ].map(m => (
                        <button
                          key={m.id}
                          type="button"
                          disabled={m.disabled}
                          onClick={() => setDispatchMode(m.id)}
                          className={`p-3 rounded-xl border text-left transition cursor-pointer disabled:opacity-40 ${
                            dispatchMode === m.id
                              ? 'bg-[#142B3B] text-white border-[#13A89E]'
                              : 'bg-[var(--erp-surface)] text-[var(--erp-text)] border-[var(--erp-border)] hover:border-[#13A89E]'
                          }`}
                        >
                          <div className="font-bold">{m.title}</div>
                          <div className={`text-[11px] mt-0.5 ${dispatchMode === m.id ? 'text-[#C8D8E2]' : 'text-[var(--erp-muted)]'}`}>
                            {m.desc}
                          </div>
                        </button>
                      ))}
                    </div>

                    {dispatchMode === 'PARTIAL_DISPATCH' && (
                      <label className="flex items-center gap-2 font-bold text-[#13A89E] cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={createBackorder}
                          onChange={e => setCreateBackorder(e.target.checked)}
                        />
                        <span>बचे हुए (Short) माल के लिए स्वतः Linked Pending Backorder (-BO) बनाएं</span>
                      </label>
                    )}

                    {dispatchMode === 'HOLD' && (
                      <div>
                        <label className="block font-bold text-[#D95757] mb-1">ऑर्डर होल्ड करने का अनिवार्य कारण *</label>
                        <input
                          type="text"
                          value={holdReason}
                          onChange={e => setHoldReason(e.target.value)}
                          placeholder="उदा. नया ट्रक कल सुबह आएगा / दुकानदार से कन्फर्मेशन बाकी"
                          className="mi-input w-full text-xs"
                        />
                      </div>
                    )}
                  </div>

                  {/* Packaging Breakdown + Checklist */}
                  {dispatchMode !== 'HOLD' && (
                    <>
                      <div className="bg-[var(--erp-surface-2)] p-4 rounded-xl border border-[var(--erp-border)] space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h4 className="text-xs font-black text-[var(--erp-text)]">
                              Packing Material Details (Carton / Thaila / Katta / Loose) *
                            </h4>
                            <p className="text-[11px] text-[var(--erp-muted)]">
                              Enter outer package counts (0 or blank allowed, total packages must be &gt; 0)
                            </p>
                          </div>
                          <div className="font-mono text-sm font-black text-[#13A89E] tabular-nums">
                            Total Packages: {totalNagCount}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                          <div className="bg-[var(--erp-surface)] p-3 rounded-xl border border-[var(--erp-border)] space-y-2">
                            <span className="font-bold text-[var(--erp-text)] block">Carton</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPackedCartonsCount(p => Math.max(0, p - 1))}
                                className="mi-btn-outline w-8 h-8 font-bold"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min={0}
                                value={packedCartonsCount}
                                onChange={e => setPackedCartonsCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                                className="mi-input flex-1 text-center font-mono font-bold text-base py-1 tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() => setPackedCartonsCount(p => p + 1)}
                                className="mi-btn-secondary w-8 h-8 font-bold"
                              >
                                +
                              </button>
                            </div>
                          </div>
                          <div className="bg-[var(--erp-surface)] p-3 rounded-xl border border-[var(--erp-border)] space-y-2">
                            <span className="font-bold text-[var(--erp-text)] block">Thaila</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPackedTheliCount(p => Math.max(0, p - 1))}
                                className="mi-btn-outline w-8 h-8 font-bold"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min={0}
                                value={packedTheliCount}
                                onChange={e => setPackedTheliCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                                className="mi-input flex-1 text-center font-mono font-bold text-base py-1 tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() => setPackedTheliCount(p => p + 1)}
                                className="mi-btn-secondary w-8 h-8 font-bold"
                              >
                                +
                              </button>
                            </div>
                          </div>
                          <div className="bg-[var(--erp-surface)] p-3 rounded-xl border border-[var(--erp-border)] space-y-2">
                            <span className="font-bold text-[var(--erp-text)] block">Katta</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPackedKattaCount(p => Math.max(0, p - 1))}
                                className="mi-btn-outline w-8 h-8 font-bold"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min={0}
                                value={packedKattaCount}
                                onChange={e => setPackedKattaCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                                className="mi-input flex-1 text-center font-mono font-bold text-base py-1 tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() => setPackedKattaCount(p => p + 1)}
                                className="mi-btn-secondary w-8 h-8 font-bold"
                              >
                                +
                              </button>
                            </div>
                          </div>
                          <div className="bg-[var(--erp-surface)] p-3 rounded-xl border border-[var(--erp-border)] space-y-2">
                            <span className="font-bold text-[var(--erp-text)] block">Loose</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setOtherPackageCount(p => Math.max(0, p - 1))}
                                className="mi-btn-outline w-8 h-8 font-bold"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min={0}
                                value={otherPackageCount}
                                onChange={e => setOtherPackageCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                                className="mi-input flex-1 text-center font-mono font-bold text-base py-1 tabular-nums"
                              />
                              <button
                                type="button"
                                onClick={() => setOtherPackageCount(p => p + 1)}
                                className="mi-btn-secondary w-8 h-8 font-bold"
                              >
                                +
                              </button>
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[var(--erp-text)] mb-1">
                            Packing Remarks
                          </label>
                          <input
                            type="text"
                            value={packingNotes}
                            onChange={e => setPackingNotes(e.target.value)}
                            placeholder="Optional packing instructions or remarks..."
                            className="mi-input w-full text-xs"
                          />
                        </div>
                      </div>

                      <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between">
                          <h4 className="font-black text-[var(--erp-text)] flex items-center gap-1.5">
                            <ClipboardCheck className="w-4 h-4 text-[#21966F] dark:text-[#28B184]" />
                            <span>Final Confirmation Checklist *</span>
                          </h4>
                          <button
                            type="button"
                            onClick={() =>
                              setChecklist({
                                allAvailableChecked: true,
                                quantityVerified: true,
                                missingChecked: true,
                                extraItemApproved: true,
                                nagCountEntered: true,
                                remarksEntered: true,
                              })
                            }
                            className="mi-btn-primary px-2.5 py-1 text-[11px]"
                          >
                            Verify All
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {[
                            { key: 'allAvailableChecked' as const, label: 'सभी उपलब्ध उत्पाद जांचे गए' },
                            { key: 'quantityVerified' as const, label: 'कार्टन व खुले पीस मात्रा सत्यापित' },
                            { key: 'missingChecked' as const, label: 'कम/शॉर्ट उत्पादों का कारण दर्ज' },
                            { key: 'extraItemApproved' as const, label: 'अतिरिक्त/रिप्लेसमेंट अनुरोध चेक किए' },
                            { key: 'nagCountEntered' as const, label: 'सही कुल नग (Ctn/Theli/Katta) दर्ज' },
                            { key: 'remarksEntered' as const, label: 'पैकिंग टिप्पणी की समीक्षा की गई' },
                          ].map(c => (
                            <label
                              key={c.key}
                              className="flex items-center gap-2 p-2 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] cursor-pointer font-semibold text-[var(--erp-text)]"
                            >
                              <input
                                type="checkbox"
                                checked={checklist[c.key]}
                                onChange={e => setChecklist(prev => ({ ...prev, [c.key]: e.target.checked }))}
                              />
                              <span>{c.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPackingStep('STEP_B_ITEMS')}
                      className="mi-btn-outline px-4 py-3 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <ChevronLeft className="w-4 h-4" /> Back to Items
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPackError(null);
                        void persistProgressSnapshot(activeOrder.id, packingItemsState, currentItemIndex);
                        setPackingStep('STEP_D_SUMMARY');
                      }}
                      className="mi-btn-primary px-6 py-3 text-xs font-black inline-flex items-center gap-1.5"
                    >
                      <span>Review Final Summary</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP D: COMPLETE PACKING SUMMARY & DONE & SUBMIT */}
              {packingStep === 'STEP_D_SUMMARY' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                      <div className="text-[var(--erp-muted)]">Cartons / Thailas / Kattas / Other</div>
                      <div className="font-mono font-black text-sm text-[var(--erp-text)] mt-0.5 tabular-nums">
                        {packedCartonsCount}C · {packedTheliCount}T · {packedKattaCount}K · {otherPackageCount}O
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                      <div className="text-[var(--erp-muted)]">Ordered vs Packed Units</div>
                      <div className="font-mono font-black text-sm text-[#13A89E] mt-0.5 tabular-nums">
                        {packingItemsState.reduce((s, i) => s + i.orderedQty, 0)} → {totalPackedUnits}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                      <div className="text-[var(--erp-muted)]">Total Shortage Units</div>
                      <div className="font-mono font-black text-sm text-[#D95757] mt-0.5 tabular-nums">
                        {packingItemsState.reduce((s, i) => s + Math.max(0, i.orderedQty - i.packedQuantity), 0)}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                      <div className="text-[var(--erp-muted)]">Packer · Time</div>
                      <div className="font-bold text-[var(--erp-text)] mt-0.5 truncate">{currentUser.name}</div>
                      <div className="text-[10px] font-mono text-[var(--erp-muted)]">
                        Start: {packingSessionStartedAt ? new Date(packingSessionStartedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-'}
                      </div>
                    </div>
                  </div>

                  {/* Complete Packing Summary Table showing Ordered, Packed, Shortage separately */}
                  <div className="erp-table-wrap border border-[var(--erp-border)] rounded-xl">
                    <table className="mi-table w-full text-left text-xs">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th className="text-right font-mono">Ordered Qty</th>
                          <th className="text-right font-mono">Packed Qty</th>
                          <th className="text-right font-mono">Shortage Qty</th>
                          <th className="text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {packingItemsState.map(it => {
                          const short = it.removedDuringPacking ? it.orderedQty : Math.max(0, it.orderedQty - it.packedQuantity);
                          const isOos = !it.removedDuringPacking && it.packedQuantity === 0;
                          return (
                            <tr key={it.productId}>
                              <td>
                                <div className="font-bold text-[var(--erp-text)]">{it.productName}</div>
                                {it.addedDuringPacking && (
                                  <span className="text-[10px] font-bold text-[#13A89E] mr-1.5">Added</span>
                                )}
                                {it.damageQuantity > 0 && (
                                  <span className="text-[10px] font-bold text-[#D95757] mr-1.5">Dmg: {it.damageQuantity}</span>
                                )}
                                {(it.removedReason || it.quantityChangeReason) && (
                                  <div className="text-[10px] text-[var(--erp-muted)]">{it.removedReason || it.quantityChangeReason}</div>
                                )}
                              </td>
                              <td className="text-right font-mono font-semibold tabular-nums">
                                {it.orderedQty} {it.unit}
                              </td>
                              <td className="text-right font-mono font-bold text-[#21966F] dark:text-[#28B184] tabular-nums">
                                {it.removedDuringPacking ? 0 : it.packedQuantity} {it.unit}
                              </td>
                              <td className={`text-right font-mono font-bold tabular-nums ${short > 0 ? 'text-[#D95757]' : 'text-[var(--erp-muted)]'}`}>
                                {short} {it.unit}
                              </td>
                              <td className="text-center font-bold">
                                {it.removedDuringPacking ? (
                                  <span className="text-[#D95757]">REMOVED</span>
                                ) : isOos ? (
                                  <span className="text-[#D95757]">OUT OF STOCK</span>
                                ) : short > 0 ? (
                                  <span className="text-[#C89B4D]">SHORT</span>
                                ) : (
                                  <span className="text-[#21966F] dark:text-[#28B184]">PACKED</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {packError && (
                    <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-[#D95757] text-xs font-bold flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{packError}</span>
                    </div>
                  )}

                  {/* Footer Submit Bar */}
                  <div className="p-4 rounded-xl bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                    <div className="space-y-0.5 font-mono tabular-nums">
                      <div className="font-bold text-[#E5B86B]">
                        Final Summary: {totalPackedUnits} Units · {Math.max(1, totalNagCount)} Nag ({packedCartonsCount}C /{' '}
                        {packedTheliCount}T / {packedKattaCount}K / {otherPackageCount}O)
                      </div>
                      {(outOfStockItemsCount > 0 || shortItemsCount > 0) && (
                        <div className="text-rose-300">
                          Out of Stock: {outOfStockItemsCount} · Short Items: {shortItemsCount}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPackingStep('STEP_C_DETAILS')}
                        className="px-4 py-2.5 rounded-xl border border-white/25 text-white font-bold cursor-pointer hover:bg-white/10 inline-flex items-center gap-1"
                      >
                        <ChevronLeft className="w-4 h-4" /> Edit Units
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className={`px-5 py-2.5 rounded-xl font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                          dispatchMode === 'HOLD'
                            ? 'bg-[#E5B86B] hover:bg-[#D9AC5F] text-[#142B3B]'
                            : 'bg-[#13A89E] hover:bg-[#0F9188] text-white'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {submitting
                            ? 'Submitting...'
                            : dispatchMode === 'HOLD'
                            ? 'Confirm Hold Order'
                            : 'Done & Submit'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {packError && packingStep !== 'STEP_D_SUMMARY' && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-[#D95757] text-xs font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{packError}</span>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* SUB-MODAL: REQUEST QUANTITY INCREASE */}
      {increaseModalItem && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0C1B26]/80 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between border-b border-white/10">
              <h4 className="font-bold text-white">मात्रा बढ़ाने का अनुरोध (Increase Qty Request)</h4>
              <button type="button" onClick={() => setIncreaseModalItem(null)} className="text-[#C8D8E2] hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
            <form onSubmit={handleIncreaseRequestSubmit} className="p-5 space-y-3">
              <div className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <div className="font-bold text-[var(--erp-text)]">{increaseModalItem.productName}</div>
                <div className="text-[var(--erp-muted)] font-mono mt-0.5 tabular-nums">
                  वर्तमान आर्डर: {increaseModalItem.orderedQty} {increaseModalItem.unit} (CasePack: {increaseModalItem.casePack})
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">नई कुल कार्टन</label>
                  <input
                    type="number"
                    min={0}
                    value={incCartons}
                    onChange={e => setIncCartons(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="mi-input w-full font-mono font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">खुले पीस</label>
                  <input
                    type="number"
                    min={0}
                    value={incPieces}
                    onChange={e => setIncPieces(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="mi-input w-full font-mono font-bold tabular-nums"
                  />
                </div>
              </div>
              <div className="font-mono font-bold text-[#13A89E] tabular-nums">
                अनुरोधित कुल मात्रा: {incCartons * increaseModalItem.casePack + incPieces} {increaseModalItem.unit}
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">मात्रा बढ़ाने का अनिवार्य कारण *</label>
                <input
                  type="text"
                  required
                  value={incReason}
                  onChange={e => setIncReason(e.target.value)}
                  placeholder="उदा. ग्राहक ने 2 कार्टन अतिरिक्त मंगवाए"
                  className="mi-input w-full"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIncreaseModalItem(null)}
                  className="mi-btn-outline px-4 py-2 text-xs"
                >
                  रद्द
                </button>
                <button
                  type="submit"
                  className="mi-btn-primary px-4 py-2 text-xs"
                >
                  अप्रूवल अनुरोध भेजें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SUB-MODAL: REPLACE PRODUCT REQUEST */}
      {replaceModalItem && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#0C1B26]/80 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between border-b border-white/10">
              <h4 className="font-bold text-white">वैकल्पिक उत्पाद (Replace Item Request)</h4>
              <button type="button" onClick={() => setReplaceModalItem(null)} className="text-[#C8D8E2] hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
            <form onSubmit={handleReplaceRequestSubmit} className="p-5 space-y-3">
              <div className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <span className="text-[10px] text-[var(--erp-muted)] block">मूल अनुपलब्ध उत्पाद:</span>
                <div className="font-bold text-[var(--erp-text)]">{replaceModalItem.productName}</div>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">वैकल्पिक (Alternative) उत्पाद चुनें *</label>
                <select
                  required
                  value={repProductId}
                  onChange={e => setRepProductId(e.target.value)}
                  className="mi-input w-full font-semibold"
                >
                  {products
                    .filter(p => p.id !== replaceModalItem.productId && p.availability === 'AVAILABLE')
                    .map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.company}) · Stock: {getUsableCases(p)} पेटी
                      </option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">कार्टन</label>
                  <input
                    type="number"
                    min={0}
                    value={repCartons}
                    onChange={e => setRepCartons(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="mi-input w-full font-mono font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">खुले पीस</label>
                  <input
                    type="number"
                    min={0}
                    value={repPieces}
                    onChange={e => setRepPieces(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="mi-input w-full font-mono font-bold tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">रिप्लेसमेंट का अनिवार्य कारण *</label>
                <input
                  type="text"
                  required
                  value={repReason}
                  onChange={e => setRepReason(e.target.value)}
                  placeholder="उदा. मूल वेरिएंट गोदाम में समाप्त"
                  className="mi-input w-full"
                />
              </div>
              <label className="flex items-center gap-2 font-bold text-[var(--erp-text)] cursor-pointer">
                <input type="checkbox" checked={repConsent} onChange={e => setRepConsent(e.target.checked)} />
                <span>दुकानदार की फोन/सहमति प्राप्त है (Shopkeeper Consent)</span>
              </label>
              {repConsent && (
                <input
                  type="text"
                  value={repConsentNote}
                  onChange={e => setRepConsentNote(e.target.value)}
                  placeholder="सहमति नोट (उदा. फोन पर बात हुई)"
                  className="mi-input w-full"
                />
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReplaceModalItem(null)}
                  className="mi-btn-outline px-4 py-2 text-xs"
                >
                  रद्द
                </button>
                <button
                  type="submit"
                  className="mi-btn-primary px-4 py-2 text-xs"
                >
                  रिप्लेसमेंट अनुरोध भेजें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QUICK HOLD MODAL */}
      {holdOrderTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/80 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md mi-card p-5 space-y-4 text-xs">
            <h3 className="font-bold text-sm text-[var(--erp-text)]">
              आर्डर होल्ड करें: {holdOrderTarget.orderNumber}
            </h3>
            <div>
              <label className="block font-bold text-[var(--erp-text)] mb-1">होल्ड करने का अनिवार्य कारण *</label>
              <input
                type="text"
                value={holdModalReason}
                onChange={e => setHoldModalReason(e.target.value)}
                placeholder="उदा. मुख्य स्टॉक कल आएगा / कस्टमर कन्फर्मेशन बाकी"
                className="mi-input w-full"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setHoldOrderTarget(null)}
                className="mi-btn-outline px-4 py-2 text-xs"
              >
                रद्द
              </button>
              <button
                type="button"
                disabled={!holdModalReason.trim()}
                onClick={async () => {
                  const res = await setOrderPackingPriority(holdOrderTarget.id, 'HOLD', holdModalReason.trim());
                  if (res.success) notify(`${holdOrderTarget.orderNumber} होल्ड पर रखा गया।`);
                  setHoldOrderTarget(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#E5B86B] hover:bg-[#D9AC5F] text-[#142B3B] font-bold cursor-pointer disabled:opacity-50"
              >
                होल्ड पुष्टि करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PACKING SLIP + ACCOUNTABILITY MODAL (NO RATES) */}
      {viewingPackingSlip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/80 backdrop-blur-[2px] p-4 overflow-y-auto">
          <div className="w-full max-w-2xl my-6 mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between border-b border-white/10">
              <h3 className="font-bold text-white">पैकिंग चालान व जवाबदेही रिकॉर्ड: {viewingPackingSlip.orderNumber}</h3>
              <button
                type="button"
                onClick={() => setViewingPackingSlip(null)}
                className="text-[#C8D8E2] hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="p-3 bg-[var(--erp-surface-2)] rounded-xl border border-[var(--erp-border)] space-y-1">
                <p className="font-bold text-[var(--erp-text)] text-sm">{viewingPackingSlip.retailerName}</p>
                <p className="text-[var(--erp-muted)]">
                  {viewingPackingSlip.village} · पैकर: {viewingPackingSlip.packerName || 'Warehouse'}
                </p>
                <p className="font-mono font-bold text-[var(--erp-text)] tabular-nums">
                  कुल {viewingPackingSlip.totalNagCount || 1} नग ({viewingPackingSlip.packedBoxesCount || 0} कार्टन ·{' '}
                  {viewingPackingSlip.packedTheliCount || 0} थैली · {viewingPackingSlip.packedKattaCount || 0} कट्टा
                  {viewingPackingSlip.otherPackageCount ? ` · ${viewingPackingSlip.otherPackageCount} अन्य` : ''})
                </p>
                {viewingPackingSlip.packingDurationSeconds && (
                  <p className="text-[11px] font-mono text-[var(--erp-muted)] tabular-nums">
                    पैकिंग समय: {Math.floor(viewingPackingSlip.packingDurationSeconds / 60)}m {viewingPackingSlip.packingDurationSeconds % 60}s · पूर्ण: {viewingPackingSlip.packingCompletedAt ? new Date(viewingPackingSlip.packingCompletedAt).toLocaleString('en-IN') : '-'}
                  </p>
                )}
              </div>

              {viewingPackingSlip.orderMode === 'PHOTO' && (viewingPackingSlip.photoPages || []).length > 0 && (
                <div className="p-3 rounded-xl bg-[#E5B86B]/15 border border-[#E5B86B]/40 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-[var(--erp-text)]">Handwritten Photo Order ({viewingPackingSlip.photoPages?.length} Pages)</div>
                    {viewingPackingSlip.orderRemarks && <div className="text-[11px] text-[var(--erp-muted)]">{viewingPackingSlip.orderRemarks}</div>}
                  </div>
                  <button
                    type="button"
                    onClick={() => setViewingPhotoOrder(viewingPackingSlip)}
                    className="px-3 py-1.5 rounded-lg bg-[#E5B86B] hover:bg-[#D9AC5F] text-[#142B3B] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <ZoomIn className="w-3.5 h-3.5" /> View Handwritten Photo
                  </button>
                </div>
              )}

              {viewingPackingSlip.items.length > 0 && (
              <div className="erp-table-wrap border border-[var(--erp-border)] rounded-xl">
                <table className="mi-table w-full text-left text-[11px]">
                  <thead>
                    <tr>
                      <th>उत्पाद</th>
                      <th className="text-center">मूल आर्डर</th>
                      <th className="text-center">पैक</th>
                      <th className="text-center">स्थिति</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewingPackingSlip.items.map(it => (
                      <tr key={it.productId}>
                        <td className="font-medium text-[var(--erp-text)]">
                          {it.productName}
                          {it.addedDuringPacking && <span className="ml-1 text-[#13A89E] font-bold">(Added)</span>}
                          {it.replacedFromProductName && (
                            <span className="block text-[10px] text-[#E5B86B]">Replaced: {it.replacedFromProductName}</span>
                          )}
                        </td>
                        <td className="text-center font-mono tabular-nums">
                          {it.originalQuantity ?? it.quantity} {it.unit}
                        </td>
                        <td className="text-center font-mono font-bold tabular-nums">
                          {it.packedQuantity ?? it.quantity} {it.unit}
                        </td>
                        <td className="text-center font-bold text-[#13A89E]">{it.packingStatus || 'PACKED'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              )}

              {viewingPackingSlip.packingAccountability && (
                <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-1 text-[11px]">
                  <div className="font-bold text-[var(--erp-text)]">जवाबदेही रिकॉर्ड (Accountability Audit)</div>
                  <div className="grid grid-cols-2 gap-1.5 text-[var(--erp-muted)]">
                    <div>ऑर्डर बुक: {viewingPackingSlip.packingAccountability.originalBookedBy}</div>
                    <div>स्रोत: {viewingPackingSlip.packingAccountability.orderSource}</div>
                    <div>पैक किया: {viewingPackingSlip.packingAccountability.packedBy || '-'}</div>
                    <div>
                      अप्रूव किया:{' '}
                      {viewingPackingSlip.packingAccountability.approvedBy?.join(', ') || 'Direct / No Exception'}
                    </div>
                  </div>
                </div>
              )}

              {viewingPackingSlip.packingCorrections && viewingPackingSlip.packingCorrections.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 space-y-1 text-[11px]">
                  <div className="font-bold text-[var(--erp-text)]">पैकिंग सुधार इतिहास (Correction History)</div>
                  {viewingPackingSlip.packingCorrections.map(c => (
                    <div key={c.id} className="text-[var(--erp-muted)]">
                      • {c.itemChangesSummary} | Nag: {c.previousTotalNag} → {c.correctedTotalNag} ({c.reason}) — Approved by{' '}
                      {c.approvedBy}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PACKING MISTAKE CORRECTION MODAL */}
      {correctionOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/80 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between border-b border-white/10">
              <h4 className="font-bold text-white">पैकिंग गलती सुधार अनुरोध: {correctionOrder.orderNumber}</h4>
              <button type="button" onClick={() => setCorrectionOrder(null)} className="text-[#C8D8E2] hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
            <form onSubmit={handleCorrectionSubmit} className="p-5 space-y-3">
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">संशोधित उत्पाद चुनें</label>
                <select
                  value={corrProductId}
                  onChange={e => {
                    setCorrProductId(e.target.value);
                    const found = correctionOrder.items.find(i => i.productId === e.target.value);
                    if (found) setCorrQty(found.packedQuantity ?? found.quantity);
                  }}
                  className="mi-input w-full font-semibold"
                >
                  {correctionOrder.items.map(it => (
                    <option key={it.productId} value={it.productId}>
                      {it.productName} (Current Packed: {it.packedQuantity ?? it.quantity})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">सही पैक यूनिट संख्या</label>
                <input
                  type="number"
                  min={0}
                  value={corrQty}
                  onChange={e => setCorrQty(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="mi-input w-full font-mono font-bold tabular-nums"
                />
              </div>
              {correctionOrder.busyInvoiceNumber && (
                <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[var(--erp-text)] font-semibold">
                  यह ऑर्डर बिल ({correctionOrder.busyInvoiceNumber}) हो चुका है। सबमिट करने पर सीधे बदलने के बजाय Biller/Admin अनुमोदन के लिए जाएगा।
                </div>
              )}
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">सही कार्टन</label>
                  <input
                    type="number"
                    min={0}
                    value={corrCartonsNag}
                    onChange={e => setCorrCartonsNag(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="mi-input w-full px-2 py-1.5 font-mono font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">थैली</label>
                  <input
                    type="number"
                    min={0}
                    value={corrTheliNag}
                    onChange={e => setCorrTheliNag(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="mi-input w-full px-2 py-1.5 font-mono font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">कट्टा</label>
                  <input
                    type="number"
                    min={0}
                    value={corrKattaNag}
                    onChange={e => setCorrKattaNag(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="mi-input w-full px-2 py-1.5 font-mono font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">अन्य</label>
                  <input
                    type="number"
                    min={0}
                    value={corrOtherNag}
                    onChange={e => setCorrOtherNag(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="mi-input w-full px-2 py-1.5 font-mono font-bold tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">सुधार का अनिवार्य कारण *</label>
                <input
                  type="text"
                  required
                  value={corrReason}
                  onChange={e => setCorrReason(e.target.value)}
                  placeholder="उदा. गिनती में 1 कार्टन कम/ज्यादा पैक हुआ"
                  className="mi-input w-full"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCorrectionOrder(null)}
                  className="mi-btn-outline px-4 py-2 text-xs"
                >
                  रद्द
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#E5B86B] hover:bg-[#D9AC5F] text-[#142B3B] font-bold cursor-pointer"
                >
                  सुधार अप्रूवल भेजें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {viewingPhotoOrder && (
        <PhotoOrderViewerModal
          order={viewingPhotoOrder}
          onClose={() => setViewingPhotoOrder(null)}
        />
      )}
      {splitPhotoEntryOrder && (
        <PhotoOrderSplitEntryModal
          isOpen={Boolean(splitPhotoEntryOrder)}
          order={splitPhotoEntryOrder}
          mode="PACKER"
          onClose={() => {
            setSplitPhotoEntryOrder(null);
            setSelectedOrderForPacking(null);
          }}
        />
      )}
      <EmployeeKycSubmissionModal
        isOpen={kycModalOpen}
        onClose={() => setKycModalOpen(false)}
      />

      {/* HOLD PACKING MODAL (SAVES DRAFT & 4 MATERIALS) */}
      {activeHoldModalOpen && activeOrder && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0C1B26]/80 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between border-b border-white/10">
              <h4 className="font-bold text-white">Hold Packing: {activeOrder.orderNumber}</h4>
              <button type="button" onClick={() => setActiveHoldModalOpen(false)} className="text-[#C8D8E2] hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
            <form onSubmit={handleHoldFromModal} className="p-5 space-y-3">
              <p className="text-[var(--erp-muted)]">
                Your checked items, packed quantities and package counts ({packedCartonsCount}C / {packedTheliCount}T / {packedKattaCount}K / {otherPackageCount}L) will be saved and can be resumed later.
              </p>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">Hold Reason *</label>
                <input
                  type="text"
                  required
                  value={activeHoldReason}
                  onChange={e => setActiveHoldReason(e.target.value)}
                  placeholder="e.g. Waiting for stock transfer / customer confirmation"
                  className="mi-input w-full"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setActiveHoldModalOpen(false)} className="mi-btn-outline px-4 py-2 text-xs">
                  Cancel
                </button>
                <button type="submit" disabled={submitting || !activeHoldReason.trim()} className="px-4 py-2 rounded-xl bg-[#E5B86B] hover:bg-[#D9AC5F] text-[#142B3B] font-bold cursor-pointer disabled:opacity-50">
                  {submitting ? 'Saving...' : 'Confirm Hold Packing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SEND BACK TO BILLER / CLARIFICATION MODAL */}
      {clarificationTargetOrder && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0C1B26]/80 backdrop-blur-[2px] p-4 overflow-y-auto">
          <div className="w-full max-w-lg mi-card overflow-hidden text-xs my-4">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#7F1D1D] to-[#991B1B] text-white flex items-center justify-between border-b border-white/10">
              <h4 className="font-bold text-white flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>Send Back to Biller / Clarification Required: {clarificationTargetOrder.orderNumber}</span>
              </h4>
              <button type="button" onClick={() => setClarificationTargetOrder(null)} className="text-white/80 hover:text-white cursor-pointer">
                ✕
              </button>
            </div>
            <form onSubmit={handleClarificationSubmit} className="p-5 space-y-3">
              {clarificationTargetOrder.items.length > 0 && (
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Product / Item (Optional)</label>
                  <select
                    value={clarificationForm.productId}
                    onChange={e => {
                      const it = clarificationTargetOrder.items.find(x => x.productId === e.target.value);
                      setClarificationForm(p => ({
                        ...p,
                        productId: e.target.value,
                        productName: it?.productName || '',
                        originalQty: it ? String(it.originalQuantity ?? it.quantity) : '',
                        modifiedQty: it ? String(it.quantity) : '',
                      }));
                    }}
                    className="mi-input w-full font-semibold"
                  >
                    <option value="">General Order Issue</option>
                    {clarificationTargetOrder.items.map(it => (
                      <option key={it.productId} value={it.productId}>
                        {it.productName} (Qty: {it.quantity} {it.unit})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Original Qty</label>
                  <input
                    type="number"
                    value={clarificationForm.originalQty}
                    onChange={e => setClarificationForm(p => ({ ...p, originalQty: e.target.value }))}
                    className="mi-input w-full font-mono"
                    placeholder="e.g. 10"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Modified / Current Qty</label>
                  <input
                    type="number"
                    value={clarificationForm.modifiedQty}
                    onChange={e => setClarificationForm(p => ({ ...p, modifiedQty: e.target.value }))}
                    className="mi-input w-full font-mono"
                    placeholder="e.g. 8"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">Issue Description *</label>
                <input
                  type="text"
                  required
                  value={clarificationForm.issueDescription}
                  onChange={e => setClarificationForm(p => ({ ...p, issueDescription: e.target.value }))}
                  placeholder="Describe qty mismatch, missing photo clarity, or stock confusion"
                  className="mi-input w-full"
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">Required Clarification from Biller *</label>
                <textarea
                  required
                  rows={2}
                  value={clarificationForm.requiredClarification}
                  onChange={e => setClarificationForm(p => ({ ...p, requiredClarification: e.target.value }))}
                  placeholder="What confirmation do you need from Biller before completing packing?"
                  className="mi-input w-full"
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">Optional Photo Attachment</label>
                <input type="file" accept="image/*" onChange={handleClarificationPhotoChange} className="text-xs" />
                {clarificationForm.photoDataUrl && (
                  <p className="text-[11px] text-[#21966F] font-semibold mt-1">Photo attached cleanly.</p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setClarificationTargetOrder(null)} className="mi-btn-outline px-4 py-2 text-xs">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={clarificationSubmitting || !clarificationForm.issueDescription.trim() || !clarificationForm.requiredClarification.trim()}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{clarificationSubmitting ? 'Sending...' : 'Send Back to Biller'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </RoleSidebarLayout>
  );
};
