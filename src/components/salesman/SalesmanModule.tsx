import React, { useState, useMemo } from 'react';
import {
  Home,
  MapPin,
  Search,
  PhoneCall,
  User as UserIcon,
  ShoppingBag,
  IndianRupee,
  CheckCircle2,
  UserPlus,
  Fuel,
  FileCheck,
  Navigation,
  Bell,
  Clock,
  ChevronRight,
  AlertTriangle,
  Store,
  Edit,
  Trash2,
  X,
  Camera,
  Phone,
  MonitorSmartphone,
  LayoutDashboard,
  WalletCards,
  BarChart3,
  ClipboardList,
  Download,
  Printer,
  Repeat,
  Lock,
  Edit3,
  MessageSquare,
  BookOpen,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  Order,
  Retailer,
  CustomerCategory,
  FollowUpCompletionResult,
  FollowUpMethod,
  FollowUpOutcome,
  MissedVisitEntry,
  PaymentMode,
  SalesmanCollectionEntry,
} from '../../types';
import { PhotoCaptureModal } from '../common/PhotoCaptureModal';
import { PhotoOrderViewerModal } from '../common/PhotoOrderViewerModal';
import { SalesmanShopDetailView, ShopProfileTab } from './SalesmanShopDetailView';
import { SafeImage } from '../common/SafeImage';
import { ROLE_MENU_REGISTRY } from '../../utils/menuRegistry';
import { getProductFlags } from '../../utils/productVisibility';
import { RoleSidebarLayout, SidebarMenuNode } from '../layout/RoleSidebarLayout';
import { ExpenseWorkspace } from '../common/ExpenseWorkspace';
import { AccountCenterPanel } from '../common/AccountCenterPanel';
import { SalesmanMarketPlanCard } from './SalesmanMarketPlanCard';
import QRCode from 'qrcode';
import { SalesmanCollectionClosingCard } from './SalesmanCollectionClosingCard';
import { OrderEditBeforeLockModal, isOrderLockedForCreatorEdit } from '../common/OrderLockUtils';
import { SparkKpiCard } from '../common/ErpCharts';
import { DutyGpsTrackerCard } from '../common/DutyGpsTrackerCard';
import { PaymentReceiptModal } from '../common/PaymentReceiptModal';
import { StaffDailyClosingPanel } from '../common/StaffDailyClosingPanel';
import { TeamChatModule } from '../chat/TeamChatModule';
import { CatalogueViewerModal } from '../common/CatalogueViewerModal';
import { OfflineOrdersWorkspace } from '../common/OfflineOrdersWorkspace';
import { t } from '../../utils/i18n';

type MissedVisitReason = MissedVisitEntry['reason'];

type SalesmanNavTab = 'HOME' | 'VILLAGES' | 'MY_COLLECTION' | 'SEARCH' | 'FOLLOW_UPS' | 'PROFILE';
type ShopFilterType =
  | 'ALL'
  | 'PENDING_VISIT'
  | 'NOT_VISITED'
  | 'OUTSTANDING'
  | 'PAYMENT_DUE'
  | 'FOLLOWUP_DUE'
  | 'NEW_SHOPS'
  | 'NO_ORDER'
  | 'HIGH_VALUE';

export const SalesmanModule: React.FC = () => {
  const {
    currentUser,
    retailers,
    areas,
    beats,
    villages,
    publicVillages,
    salesmanAreaAssignments,
    orders,
    products,
    payments,
    nilVisits,
    shopVisits,
    followUps,
    followUpTasks,
    missedVisits,
    staffExpenses,
    notifications,
    unreadNotifCount,
    companySettings,
    contactSettings,
    salesmanCollectionEntries,
    cashHandoverRecords,
    collectionCorrectionRequests,
    paymentGatewayConfig,
    dynamicQrIntents,
    submitDayClosing,
    registerShopkeeper,
    fetchSalesmanAllShops,
    submitExpense,
    markNotificationRead,
    updateSalesmanProfile,
    completeFollowUp,
    deleteFollowUp,
    updateFollowUpTask,
    recordMissedVisit,
    recordShopVisitAction,
    submitSalesmanCollection,
    submitCashHandover,
    requestCollectionCorrection,
    editLockedOrder,
    createDynamicQrIntent,
    invalidateDynamicQr,
    effectiveProductVisibility,
    chatUnreadCount,
    openOrderDiscussion,
    cataloguePdfs,
    language,
    offlineSync,
  } = useApp();

  const [assignedTaskDrafts, setAssignedTaskDrafts] = useState<
    Record<string, { outcome: FollowUpOutcome; resultNote: string; nextFollowUpDate: string }>
  >({});

  const perms = companySettings.rolePermissions;
  const visFlags = getProductFlags(effectiveProductVisibility);
  const canAddRetailer = perms?.salesmanCanAddRetailer ?? true;
  const canViewRates = (perms?.salesmanCanViewRates ?? true) && visFlags.showSellingRate;
  const canViewFinancials = perms?.salesmanCanViewFinancialDetails ?? true;
  const canViewCollectionDue = canViewFinancials && visFlags.showCollectionAmount;
  const canViewBusyRefAmt = canViewFinancials && visFlags.showBusyInvoiceAmountRef;

  const [activeMenuKey, setActiveMenuKey] = useState<string>('SM_DASHBOARD');
  const [activeSubmenuKey, setActiveSubmenuKey] = useState<string>('SM_DASH_OVERVIEW');
  const [navTab, setNavTab] = useState<SalesmanNavTab>('HOME');
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [selectedShopInitialTab, setSelectedShopInitialTab] = useState<ShopProfileTab>('OVERVIEW');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('ALL');
  const [catalogueModalOpen, setCatalogueModalOpen] = useState(false);
  const [catalogueInitialId, setCatalogueInitialId] = useState<string | undefined>(undefined);

  const accessibleCatalogues = useMemo(
    () =>
      (cataloguePdfs || []).filter(
        (c) =>
          c.isActive &&
          c.isPublished &&
          c.approvalStatus === 'PUBLISHED' &&
          (c.accessLevel === 'PUBLIC' ||
            c.accessLevel === 'LOGIN_REQUIRED' ||
            (c.accessLevel === 'SELECTED_ROLES' && (c.allowedRoles || []).includes('SALESMAN')))
      ),
    [cataloguePdfs]
  );

  React.useEffect(() => {
    const onGlobalNav = (ev: Event) => {
      const detail = (ev as CustomEvent<{ targetTab?: string }>).detail;
      if (!detail?.targetTab) return;
      if (detail.targetTab === 'orders') {
        setSelectedShopId(null);
        setActiveMenuKey('SM_ORDERS');
        setActiveSubmenuKey('SM_ORD_LIST');
        setNavTab('HOME');
      } else if (detail.targetTab === 'retailers') {
        setSelectedShopId(null);
        setActiveMenuKey('SM_SHOPS');
        setActiveSubmenuKey('SM_SHOPS_ALL');
        setNavTab('VILLAGES');
      } else if (detail.targetTab === 'finance') {
        setSelectedShopId(null);
        setActiveMenuKey('SM_COLLECTION');
        setActiveSubmenuKey('SM_COL_ADD');
        setNavTab('MY_COLLECTION');
      } else if (detail.targetTab === 'expenses') {
        setSelectedShopId(null);
        setActiveMenuKey('SM_EXPENSES');
        setActiveSubmenuKey('SM_EXP_MY');
        setNavTab('HOME');
      }
    };
    window.addEventListener('erp:navigate', onGlobalNav);
    return () => window.removeEventListener('erp:navigate', onGlobalNav);
  }, []);

  const [selectedBeatId, setSelectedBeatId] = useState<string>('ALL');
  const [selectedVillage, setSelectedVillage] = useState<string | null>(null);
  const [shopFilter, setShopFilter] = useState<ShopFilterType>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const [followSubTab, setFollowSubTab] = useState<
    'TODAY' | 'OVERDUE' | 'UPCOMING' | 'ORDER_PROMISED' | 'COMPLETED'
  >('TODAY');

  // Territory Drilldown & Shop Visit Action Modal State
  const [selectedTerritoryAreaId, setSelectedTerritoryAreaId] = useState<string>('ALL');
  const [selectedTerritoryBeatId, setSelectedTerritoryBeatId] = useState<string>('ALL');
  const [selectedTerritoryVillage, setSelectedTerritoryVillage] = useState<string | null>(null);
  const [visitActionShop, setVisitActionShop] = useState<Retailer | null>(null);
  const [visitActionType, setVisitActionType] = useState<
    'START_VISIT' | 'COMPLETE_VISIT' | 'NO_ORDER' | 'SHOP_CLOSED' | 'SHOPKEEPER_NOT_AVAILABLE' | 'RESCHEDULE_VISIT' | 'FOLLOW_UP'
  >('START_VISIT');
  const [visitActionRemarks, setVisitActionRemarks] = useState('');
  const [visitActionFollowDate, setVisitActionFollowDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  });
  const [visitActionSaving, setVisitActionSaving] = useState(false);

  // Toast Banner
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const showToast = (text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  };

  // Start Day / GPS State (Real Browser Geolocation only — zero fake coords)
  const [dayStartedAt, setDayStartedAt] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsLocation, setGpsLocation] = useState<{ lat: number; lng: number; address: string } | null>(null);
  const [checkedInShops, setCheckedInShops] = useState<
    Record<string, { photo: string; time: string }>
  >({});

  // Notifications Drawer
  const [showNotifs, setShowNotifs] = useState(false);

  // ALL SHOPS (Direct / Outside-Beat Directory) State
  const [allShopsList, setAllShopsList] = useState<Array<Retailer & { inTodayBeat?: boolean }>>([]);
  const [allShopsLoading, setAllShopsLoading] = useState(false);
  const [allShopsSearch, setAllShopsSearch] = useState('');
  const [allShopsVillageId, setAllShopsVillageId] = useState('');
  const [allShopsCategory, setAllShopsCategory] = useState('');

  // Permanent Visit History Filters
  const [visitHistDate, setVisitHistDate] = useState('');
  const [visitHistVillage, setVisitHistVillage] = useState('');
  const [visitHistShop, setVisitHistShop] = useState('');
  const [visitHistType, setVisitHistType] = useState<'ALL' | 'BEAT' | 'OUTSIDE_BEAT'>('ALL');

  // Modals State
  const [newShopModalOpen, setNewShopModalOpen] = useState(false);
  const [newShopVillageSearch, setNewShopVillageSearch] = useState('');
  const [newShopForm, setNewShopForm] = useState({
    shopName: '',
    ownerName: '',
    phone: '',
    alternatePhone: '',
    email: '',
    whatsappNumber: '',
    villageId: '',
    village: '',
    tehsil: '',
    district: '',
    state: 'Uttar Pradesh',
    pincode: '',
    address: '',
    areaId: '',
    areaName: '',
    category: 'RETAILER' as CustomerCategory,
    gstNumber: '',
    panNumber: '',
    shopPhoto: '',
    expectedMonthlyBusiness: 25000,
    requestedCreditLimit: 30000,
    notes: '',
  });
  const [shopPhotoCaptureOpen, setShopPhotoCaptureOpen] = useState(false);

  // Day Closing & Expense Modals
  const [closingModalOpen, setClosingModalOpen] = useState(false);
  const [closingKm, setClosingKm] = useState(46);
  const [closingNotes, setClosingNotes] = useState('');
  const [unvisitedReason, setUnvisitedReason] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [closingError, setClosingError] = useState<string | null>(null);
  const [editOrderTarget, setEditOrderTarget] = useState<Order | null>(null);

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    category: 'FUEL' as 'FUEL' | 'FOOD' | 'REPAIR' | 'OTHER',
    kmDriven: 42,
    amount: 350,
    description: '',
  });

  // Missed Visit Modal
  const [missedTargetShop, setMissedTargetShop] = useState<Retailer | null>(null);
  const [missedReason, setMissedReason] = useState<MissedVisitReason>('TIME_SHORTAGE');
  const [missedNote, setMissedNote] = useState('');

  // Follow-up Complete/Delete Modals
  const [compFollowId, setCompFollowId] = useState<string | null>(null);
  const [compResult, setCompResult] = useState<FollowUpCompletionResult>('CALL_AGAIN');
  const [compNote, setCompNote] = useState('');
  const [compNextDate, setCompNextDate] = useState('');
  const [compNextMethod, setCompNextMethod] = useState<FollowUpMethod>('PHONE_CALL');

  const [delFollowId, setDelFollowId] = useState<string | null>(null);
  const [delReason, setDelReason] = useState('');

  // Profile Edit Request Modal
  const [profileEditModalOpen, setProfileEditModalOpen] = useState(false);
  const [profileEditForm, setProfileEditForm] = useState({
    phone: currentUser.phone || '',
    alternatePhone: currentUser.alternatePhone || '',
    address: currentUser.address || '',
    reason: '',
  });

  // My Collection State
  const [colRetailerId, setColRetailerId] = useState<string>('');
  const [colOrderId, setColOrderId] = useState<string>('');
  const [colInvoiceNo, setColInvoiceNo] = useState<string>('');
  const [colSelectedAllocations, setColSelectedAllocations] = useState<Record<string, number>>({});
  const [colAmount, setColAmount] = useState<number>(0);
  const [colMode, setColMode] = useState<PaymentMode>('CASH');
  const [colUtrRef, setColUtrRef] = useState<string>('');
  const [colChequeNo, setColChequeNo] = useState<string>('');
  const [colChequeBank, setColChequeBank] = useState<string>('');
  const [colChequeDate, setColChequeDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [colDate, setColDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [colRemarks, setColRemarks] = useState<string>('');
  const [colProofUrl, setColProofUrl] = useState<string>('');
  const [colProofCaptureOpen, setColProofCaptureOpen] = useState(false);
  const [colReceiptSourceType, setColReceiptSourceType] = useState<'HARD_COPY' | 'SYSTEM'>('SYSTEM');
  const [colHardReceiptNo, setColHardReceiptNo] = useState('');
  const [colReceiptBookNo, setColReceiptBookNo] = useState('');
  const [colHardReceiptPhotoUrl, setColHardReceiptPhotoUrl] = useState('');
  const [colHardPhotoCaptureOpen, setColHardPhotoCaptureOpen] = useState(false);
  const [colAltPhoneEnabled, setColAltPhoneEnabled] = useState(false);
  const [colPayerName, setColPayerName] = useState('');
  const [colPayerPhone, setColPayerPhone] = useState('');
  const [colSubmitting, setColSubmitting] = useState(false);
  const [activeReceiptModalPayment, setActiveReceiptModalPayment] = useState<import('../../types').PaymentCollection | null>(null);

  // Dynamic QR Collection State (Option B)
  const [qrRetailerId, setQrRetailerId] = useState<string>('');
  const [qrAmount, setQrAmount] = useState<number>(0);
  const [qrGenerating, setQrGenerating] = useState(false);
  const [activeQrIntent, setActiveQrIntent] = useState<import('../../types').DynamicQrIntent | null>(null);
  const [qrPreviewDataUrl, setQrPreviewDataUrl] = useState<string>('');
  const [qrNotice, setQrNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  React.useEffect(() => {
    let mounted = true;
    const payload = activeQrIntent?.qrPayload || activeQrIntent?.qrImageUrl;
    if (!activeQrIntent || !payload) {
      setQrPreviewDataUrl('');
      return;
    }
    if (payload.startsWith('data:image/') || payload.startsWith('http://') || payload.startsWith('https://')) {
      setQrPreviewDataUrl(payload);
      return;
    }
    QRCode.toDataURL(payload, { width: 220, margin: 1 })
      .then((url) => {
        if (mounted) setQrPreviewDataUrl(url);
      })
      .catch(() => {
        if (mounted) setQrPreviewDataUrl('');
      });
    return () => {
      mounted = false;
    };
  }, [activeQrIntent]);

  // Cash Handover State
  const [selectedCashIds, setSelectedCashIds] = useState<string[] | null>(null);
  const [handoverDate, setHandoverDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [handoverAmountOverride, setHandoverAmountOverride] = useState<string>('');
  const [handoverRemarks, setHandoverRemarks] = useState<string>('');
  const [handoverSubmitting, setHandoverSubmitting] = useState(false);

  // Collection Correction Modal
  const [corrTargetEntry, setCorrTargetEntry] = useState<SalesmanCollectionEntry | null>(null);
  const [corrField, setCorrField] = useState<'amount' | 'mode' | 'utrRef' | 'invoiceNumber' | 'remarks'>('amount');
  const [corrNewValue, setCorrNewValue] = useState<string>('');
  const [corrReason, setCorrReason] = useState<string>('');
  const [corrSubmitting, setCorrSubmitting] = useState(false);

  const todayIso = new Date().toISOString().split('T')[0];

  // Filter Retailers assigned to this Salesman (Backend already filters unless salesmanCanViewAllShops is true)
  const myAssignedRetailers = useMemo(() => retailers, [retailers]);

  const myOrders = useMemo(
    () => orders.filter((o) => o.salesmanId === currentUser.id),
    [orders, currentUser.id]
  );
  const todayOrders = useMemo(
    () => myOrders.filter((o) => (o.createdAt || '').startsWith(todayIso)),
    [myOrders, todayIso]
  );
  const myPayments = useMemo(
    () =>
      payments.filter(
        (p) =>
          p.collectorId === currentUser.id && p.status !== 'REJECTED' && p.status !== 'REVERSED'
      ),
    [payments, currentUser.id]
  );
  const todayPayments = useMemo(
    () => myPayments.filter((p) => (p.timestamp || '').startsWith(todayIso)),
    [myPayments, todayIso]
  );
  const myVisits = useMemo(
    () => shopVisits.filter((v) => v.salesmanId === currentUser.id),
    [shopVisits, currentUser.id]
  );
  const todayVisits = useMemo(
    () => myVisits.filter((v) => (v.startTime || '').startsWith(todayIso)),
    [myVisits, todayIso]
  );
  const myFollowUps = useMemo(
    () => followUps.filter((f) => f.salesmanId === currentUser.id),
    [followUps, currentUser.id]
  );
  const pendingFollowUps = useMemo(
    () => myFollowUps.filter((f) => f.status === 'PENDING'),
    [myFollowUps]
  );
  const myMissedVisits = useMemo(
    () => missedVisits.filter((m) => m.salesmanId === currentUser.id),
    [missedVisits, currentUser.id]
  );
  const myExpenses = useMemo(
    () => staffExpenses.filter((e) => e.employeeId === currentUser.id || e.userId === currentUser.id),
    [staffExpenses, currentUser.id]
  );
  const myCollectionEntries = useMemo(
    () => salesmanCollectionEntries.filter((c) => c.salesmanId === currentUser.id),
    [salesmanCollectionEntries, currentUser.id]
  );
  const unsettledCashEntries = useMemo(
    () =>
      myCollectionEntries.filter(
        (c) =>
          c.mode === 'CASH' &&
          c.verificationStatus !== 'REJECTED' &&
          c.verificationStatus !== 'REVERSED' &&
          c.handoverStatus === 'PENDING'
      ),
    [myCollectionEntries]
  );
  const myHandovers = useMemo(
    () => cashHandoverRecords.filter((h) => h.employeeId === currentUser.id),
    [cashHandoverRecords, currentUser.id]
  );
  const myCollectionCorrections = useMemo(
    () => collectionCorrectionRequests.filter((cr) => cr.requestedById === currentUser.id),
    [collectionCorrectionRequests, currentUser.id]
  );

  // Dashboard Metrics
  const todayVisitedShopIds = useMemo(() => {
    const s = new Set<string>(Object.keys(checkedInShops));
    todayVisits.forEach((v) => s.add(v.retailerId));
    todayOrders.forEach((o) => s.add(o.retailerId));
    todayPayments.forEach((p) => s.add(p.retailerId));
    return s;
  }, [checkedInShops, todayVisits, todayOrders, todayPayments]);

  const productiveVisitsCount = useMemo(
    () => todayVisits.filter((v) => v.isProductive).length,
    [todayVisits]
  );

  const todayPhotoOrdersCount = useMemo(
    () => todayOrders.filter((o) => o.orderMode === 'PHOTO').length,
    [todayOrders]
  );
  const [viewingPhotoOrder, setViewingPhotoOrder] = useState<Order | null>(null);
  const todayCollectionVal = useMemo(
    () => todayPayments.reduce((s, p) => s + p.amount, 0),
    [todayPayments]
  );
  const monthlyCollectionVal = useMemo(
    () => myPayments.reduce((s, p) => s + p.amount, 0),
    [myPayments]
  );
  const todaySalesVal = useMemo(
    () => todayOrders.filter((o) => o.status !== 'CANCELLED').reduce((s, o) => s + (o.totalAmount || o.busyInvoiceAmount || 0), 0),
    [todayOrders]
  );
  const monthlySalesVal = useMemo(
    () => myOrders.filter((o) => o.status !== 'CANCELLED').reduce((s, o) => s + (o.totalAmount || o.busyInvoiceAmount || 0), 0),
    [myOrders]
  );
  const dailySalesTarget = currentUser.dailySalesTarget || 25000;
  const monthlyTarget = currentUser.monthlyTarget || 450000;
  const cashCollectedToday = useMemo(
    () => todayPayments.filter((p) => p.mode === 'CASH').reduce((s, p) => s + p.amount, 0),
    [todayPayments]
  );
  const upiCollectedToday = useMemo(
    () =>
      todayPayments
        .filter((p) => p.mode === 'UPI' || p.mode === 'PHONEPE_QR' || p.mode === 'GPAY')
        .reduce((s, p) => s + p.amount, 0),
    [todayPayments]
  );
  const chequeCollectedToday = useMemo(
    () => todayPayments.filter((p) => p.mode === 'CHEQUE').reduce((s, p) => s + p.amount, 0),
    [todayPayments]
  );
  const pendingApprovalPaymentsCount = useMemo(
    () => myPayments.filter((p) => p.status === 'PENDING_APPROVAL').length,
    [myPayments]
  );

  const totalOutstandingAll = useMemo(
    () => myAssignedRetailers.reduce((s, r) => s + (r.currentDue || 0), 0),
    [myAssignedRetailers]
  );
  const newShopsCount = useMemo(
    () =>
      myAssignedRetailers.filter(
        (r) => r.registeredBySalesmanId === currentUser.id || r.status === 'PENDING_APPROVAL'
      ).length,
    [myAssignedRetailers, currentUser.id]
  );

  const dailyVisitTarget = currentUser.dailyVisitTarget || 10;

  // Territory hierarchy assigned to this Salesman (Part 2)
  const myActiveAssignments = useMemo(
    () =>
      salesmanAreaAssignments.filter(
        (a) =>
          a.status === 'ACTIVE' &&
          (a.salesmanId === currentUser.id || a.backupSalesmanId === currentUser.id)
      ),
    [salesmanAreaAssignments, currentUser.id]
  );

  const myAssignedAreas = useMemo(
    () =>
      areas.filter(
        (a) =>
          a.isActive &&
          (a.assignedSalesmanId === currentUser.id ||
            a.backupSalesmanId === currentUser.id ||
            myActiveAssignments.some((asg) => asg.areaIds.includes(a.id)))
      ),
    [areas, currentUser.id, myActiveAssignments]
  );

  const myAssignedBeats = useMemo(
    () =>
      beats.filter(
        (b) =>
          b.isActive !== false &&
          (b.assignedSalesmanId === currentUser.id ||
            b.backupSalesmanId === currentUser.id ||
            myAssignedAreas.some((a) => a.id === b.areaId) ||
            myActiveAssignments.some((asg) => asg.beatIds.includes(b.id)))
      ),
    [beats, currentUser.id, myAssignedAreas, myActiveAssignments]
  );

  const myAssignedVillages = useMemo(
    () =>
      villages.filter(
        (v) =>
          v.isActive &&
          (v.assignedSalesmanId === currentUser.id ||
            myAssignedAreas.some((a) => a.id === v.areaId) ||
            myAssignedBeats.some((b) => b.id === v.beatId) ||
            myActiveAssignments.some((asg) => asg.villageIds.includes(v.id)) ||
            (currentUser.assignedVillages || []).some((vn) => vn.toLowerCase() === v.name.toLowerCase()))
      ),
    [villages, currentUser.id, currentUser.assignedVillages, myAssignedAreas, myAssignedBeats, myActiveAssignments]
  );

  // Village List Summary
  const villageCards = useMemo(() => {
    const namesSet = new Set<string>(currentUser.assignedVillages || []);
    myAssignedVillages.forEach((v) => {
      if (v.name?.trim()) namesSet.add(v.name.trim());
    });
    myAssignedRetailers.forEach((r) => {
      if (r.village?.trim()) namesSet.add(r.village.trim());
    });
    return Array.from(namesSet).map((vName) => {
      const vShops = myAssignedRetailers.filter(
        (r) =>
          r.village.toLowerCase().includes(vName.toLowerCase()) ||
          vName.toLowerCase().includes(r.village.toLowerCase())
      );
      const visited = vShops.filter((r) => todayVisitedShopIds.has(r.id)).length;
      const due = vShops.reduce((s, r) => s + (r.currentDue || 0), 0);
      const freq = currentUser.villageFrequencies?.[vName] || 7;
      return {
        name: vName,
        shopsCount: vShops.length,
        visitedCount: visited,
        pendingCount: Math.max(0, vShops.length - visited),
        totalDue: due,
        frequencyDays: freq,
      };
    });
  }, [currentUser.assignedVillages, currentUser.villageFrequencies, myAssignedVillages, myAssignedRetailers, todayVisitedShopIds]);

  // Shop Status Helper (Part 4.1)
  const getShopVisitStatus = (r: Retailer) => {
    const hasOrderToday = todayOrders.some((o) => o.retailerId === r.id);
    if (hasOrderToday) return { label: 'Order Received', cls: 'bg-emerald-100 text-emerald-800' };
    const hasPayToday = todayPayments.some((p) => p.retailerId === r.id);
    if (hasPayToday) return { label: 'Payment Collected', cls: 'bg-teal-100 text-teal-800' };
    const latestVisit = todayVisits.find((v) => v.retailerId === r.id);
    if (latestVisit) {
      if (latestVisit.result === 'SHOP_CLOSED') {
        return { label: 'Shop Closed', cls: 'bg-rose-100 text-rose-700' };
      }
      if (latestVisit.nextFollowUpDate) {
        return { label: 'Follow-up Required', cls: 'bg-amber-100 text-amber-800' };
      }
      return { label: 'Visited (No Order)', cls: 'bg-indigo-100 text-indigo-800' };
    }
    if (checkedInShops[r.id]) return { label: 'Visited', cls: 'bg-indigo-100 text-indigo-800' };
    return { label: 'Not Visited', cls: 'bg-slate-100 text-slate-700' };
  };

  // Filtered Shop List for Villages & Search tabs (Part 4.1, 4.2, 4.3)
  const filteredShops = useMemo(() => {
    return myAssignedRetailers.filter((r) => {
      if (selectedBeatId !== 'ALL' && r.beatId !== selectedBeatId) return false;
      if (
        selectedVillage &&
        !r.village.toLowerCase().includes(selectedVillage.toLowerCase()) &&
        !selectedVillage.toLowerCase().includes(r.village.toLowerCase())
      ) {
        return false;
      }

      const q = searchTerm.toLowerCase().trim();
      if (q) {
        const matchQ =
          r.shopName.toLowerCase().includes(q) ||
          r.ownerName.toLowerCase().includes(q) ||
          r.phone.includes(q) ||
          r.village.toLowerCase().includes(q) ||
          (r.retailerCode || '').toLowerCase().includes(q) ||
          r.address.toLowerCase().includes(q);
        if (!matchQ) return false;
      }

      if (shopFilter === 'PENDING_VISIT' || shopFilter === 'NOT_VISITED') {
        return !todayVisitedShopIds.has(r.id);
      }
      if (shopFilter === 'OUTSTANDING' || shopFilter === 'PAYMENT_DUE') {
        return (r.currentDue || 0) > 0;
      }
      if (shopFilter === 'FOLLOWUP_DUE') {
        return pendingFollowUps.some((f) => f.retailerId === r.id);
      }
      if (shopFilter === 'NEW_SHOPS') {
        return r.registeredBySalesmanId === currentUser.id || r.status === 'PENDING_APPROVAL';
      }
      if (shopFilter === 'NO_ORDER') {
        return !myOrders.some((o) => o.retailerId === r.id);
      }
      if (shopFilter === 'HIGH_VALUE') {
        return (r.currentDue || 0) >= 20000;
      }
      return true;
    });
  }, [
    myAssignedRetailers,
    selectedBeatId,
    selectedVillage,
    searchTerm,
    shopFilter,
    todayVisitedShopIds,
    pendingFollowUps,
    currentUser.id,
    myOrders,
  ]);

  const handleStartDayGps = () => {
    setGpsLoading(true);
    const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setDayStartedAt(ts);
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsLocation({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            address: `Live GPS (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`,
          });
          setGpsLoading(false);
          showToast(`आज का फील्ड कार्य ${ts} पर शुरू हुआ!`);
        },
        () => {
          setGpsLoading(false);
          showToast(`फील्ड कार्य ${ts} पर शुरू हुआ!`);
        },
        { timeout: 4000 }
      );
    } else {
      setGpsLoading(false);
      showToast(`फील्ड कार्य ${ts} पर शुरू हुआ!`);
    }
  };

  const openShopProfile = (shopId: string, tab: ShopProfileTab = 'OVERVIEW') => {
    setSelectedShopInitialTab(tab);
    setSelectedShopId(shopId);
  };

  React.useEffect(() => {
    if (activeMenuKey !== 'SM_ALL_SHOPS') return;
    let active = true;
    setAllShopsLoading(true);
    void fetchSalesmanAllShops({
      search: allShopsSearch.trim() || undefined,
      villageId: allShopsVillageId || undefined,
      category: allShopsCategory || undefined,
    }).then((res) => {
      if (!active) return;
      if (res?.shops) setAllShopsList(res.shops);
      setAllShopsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [activeMenuKey, allShopsSearch, allShopsVillageId, allShopsCategory, fetchSalesmanAllShops]);

  const masterVillagesForForm = useMemo(() => {
    const activeFromFull = villages.filter((v) => v.isActive);
    return activeFromFull.length > 0 ? activeFromFull : publicVillages;
  }, [villages, publicVillages]);

  const salesmanSidebarMenus: SidebarMenuNode[] = useMemo(() => {
    const iconMap: Record<string, React.ReactNode> = {
      SM_DASHBOARD: <LayoutDashboard className="w-4 h-4" />,
      SM_AREAS: <Navigation className="w-4 h-4" />,
      SM_SHOPS: <Store className="w-4 h-4" />,
      SM_ALL_SHOPS: <Search className="w-4 h-4" />,
      SM_ORDERS: <ShoppingBag className="w-4 h-4" />,
      SM_CATALOGUE: <BookOpen className="w-4 h-4" />,
      SM_VISITS: <MapPin className="w-4 h-4" />,
      SM_COLLECT_PAYMENT: <IndianRupee className="w-4 h-4" />,
      SM_DAILY_CLOSING: <ClipboardList className="w-4 h-4" />,
      SM_COLLECTION: <IndianRupee className="w-4 h-4" />,
      SM_EXPENSES: <WalletCards className="w-4 h-4" />,
      SM_FOLLOWUPS: <PhoneCall className="w-4 h-4" />,
      SM_REPORTS: <BarChart3 className="w-4 h-4" />,
      SM_TEAM_CHAT: <MessageSquare className="w-4 h-4" />,
      SM_ACCOUNT: <UserIcon className="w-4 h-4" />,
    };
    const pendingExp = myExpenses.filter((e) => e.status === 'PENDING' || e.status === 'PENDING_APPROVAL' || e.status === 'REVISION_REQUIRED').length;
    return ROLE_MENU_REGISTRY.SALESMAN.map((m) => ({
      ...m,
      icon: iconMap[m.key],
      badgeCount:
        m.key === 'SM_AREAS'
          ? myAssignedAreas.length || myAssignedVillages.length || undefined
          : m.key === 'SM_CATALOGUE'
          ? accessibleCatalogues.length || undefined
          : m.key === 'SM_FOLLOWUPS'
          ? pendingFollowUps.length
          : m.key === 'SM_EXPENSES'
          ? pendingExp
          : m.key === 'SM_ORDERS'
          ? todayOrders.length + (offlineSync.pendingCount || 0)
          : m.key === 'SM_TEAM_CHAT'
          ? chatUnreadCount || undefined
          : undefined,
      subBadges: {
        SM_AREA_LIST: myAssignedAreas.length,
        SM_BEAT_LIST: myAssignedBeats.length,
        SM_VILLAGE_LIST: myAssignedVillages.length || villageCards.length,
        SM_SHOPS_ALL: myAssignedRetailers.length,
        SM_CATALOGUE_VIEW: accessibleCatalogues.length,
        SM_COL_HISTORY: myCollectionEntries.length,
        SM_EXP_MY: pendingExp,
        SM_FU_TODAY: pendingFollowUps.length,
      },
    }));
  }, [
    myExpenses,
    pendingFollowUps.length,
    todayOrders.length,
    offlineSync.pendingCount,
    myAssignedRetailers.length,
    accessibleCatalogues.length,
    myCollectionEntries.length,
    myAssignedAreas.length,
    myAssignedBeats.length,
    myAssignedVillages.length,
    villageCards.length,
    chatUnreadCount,
  ]);

  const handleSelectMenu = (menuKey: string, subKey: string) => {
    setSelectedShopId(null);
    setActiveMenuKey(menuKey);
    setActiveSubmenuKey(subKey);
    if (menuKey === 'SM_DASHBOARD') {
      setNavTab('HOME');
    } else if (menuKey === 'SM_AREAS') {
      setNavTab('HOME');
    } else if (menuKey === 'SM_SHOPS') {
      setNavTab('VILLAGES');
      if (subKey === 'SM_SHOPS_NEW') {
        setNewShopModalOpen(true);
      } else if (subKey === 'SM_SHOPS_INACTIVE') {
        setShopFilter('NOT_VISITED');
      } else {
        setShopFilter('ALL');
      }
    } else if (menuKey === 'SM_COLLECTION' || menuKey === 'SM_COLLECT_PAYMENT' || menuKey === 'SM_DAILY_CLOSING') {
      setNavTab('MY_COLLECTION');
    } else if (menuKey === 'SM_FOLLOWUPS') {
      setNavTab('FOLLOW_UPS');
      setFollowSubTab(subKey === 'SM_FU_HISTORY' ? 'COMPLETED' : 'TODAY');
    } else {
      setNavTab('HOME');
    }
  };

  const downloadSalesmanCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const csv = [headers.join(','), ...rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderHeaderActions = () => (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => handleSelectMenu('SM_EXPENSES', 'SM_EXP_SUBMIT')}
        className="mi-btn-outline px-3 py-1.5 text-xs cursor-pointer hidden sm:inline-flex items-center gap-1 whitespace-nowrap shrink-0"
      >
        <Fuel className="w-3.5 h-3.5 text-[#E5B86B]" /> Expense
      </button>
      <button
        type="button"
        onClick={() => setShowNotifs((v) => !v)}
        className="relative p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition"
        title="Notifications"
      >
        <Bell className="w-4 h-4" />
        {unreadNotifCount > 0 && (
          <span className="absolute -top-1 -right-1 px-1.5 py-0.5 rounded-full bg-[#D95757] text-white text-[9px] font-bold leading-none tabular-nums">
            {unreadNotifCount}
          </span>
        )}
      </button>
    </div>
  );

  const selectedShop = selectedShopId
    ? myAssignedRetailers.find((r) => r.id === selectedShopId) ||
      allShopsList.find((r) => r.id === selectedShopId) ||
      null
    : null;

  const selectedShopInTodayBeat = selectedShop
    ? typeof (selectedShop as Retailer & { inTodayBeat?: boolean }).inTodayBeat === 'boolean'
      ? Boolean((selectedShop as Retailer & { inTodayBeat?: boolean }).inTodayBeat)
      : myAssignedRetailers.some((r) => r.id === selectedShop.id)
    : true;

  if (selectedShop) {
    return (
      <RoleSidebarLayout
        roleTitle="Salesman Field Desk"
        roleTitleHi="सेल्समैन फील्ड डेस्क"
        menus={salesmanSidebarMenus}
        activeMenuKey={activeMenuKey}
        activeSubmenuKey={activeSubmenuKey}
        onSelect={handleSelectMenu}
        headerActions={renderHeaderActions()}
      >
        <SalesmanShopDetailView
          shop={selectedShop}
          inTodayBeat={selectedShopInTodayBeat}
          onBack={() => setSelectedShopId(null)}
          checkinInfo={checkedInShops[selectedShop.id]}
          initialTab={selectedShopInitialTab}
          onCheckinSuccess={(photoUrl) => {
            setCheckedInShops((prev) => ({
              ...prev,
              [selectedShop.id]: {
                photo: photoUrl,
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              },
            }));
            showToast(`${selectedShop.shopName} चेक-इन फोटो सुरक्षित!`);
          }}
        />
      </RoleSidebarLayout>
    );
  }

  return (
    <RoleSidebarLayout
      roleTitle="Salesman Field Desk"
      roleTitleHi="सेल्समैन फील्ड डेस्क"
      menus={salesmanSidebarMenus}
      activeMenuKey={activeMenuKey}
      activeSubmenuKey={activeSubmenuKey}
      onSelect={handleSelectMenu}
      headerActions={renderHeaderActions()}
    >
      <div className="space-y-4 text-[var(--erp-text)] mi-animate-in">
      {/* Notifications Dropdown Drawer */}
      {showNotifs && (
        <div className="mi-card p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2">
            <h3 className="font-bold text-sm">अलर्ट व सूचनाएँ ({notifications.length})</h3>
            <button
              type="button"
              onClick={() => setShowNotifs(false)}
              className="text-[var(--erp-muted)] hover:text-[var(--erp-text)] font-bold cursor-pointer"
            >
              बंद करें
            </button>
          </div>
          <div className="space-y-1.5 max-h-52 overflow-y-auto">
            {notifications.slice(0, 8).map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => markNotificationRead(n.id)}
                className={`w-full text-left p-2.5 rounded-xl border transition cursor-pointer ${
                  n.isRead
                    ? 'bg-[var(--erp-surface-2)] border-[var(--erp-border)]'
                    : 'bg-[#13A89E]/10 border-[#13A89E]/35'
                }`}
              >
                <p className="font-bold">{n.title}</p>
                <p className="text-[11px] text-[var(--erp-muted)]">{n.message}</p>
              </button>
            ))}
            {notifications.length === 0 && <p className="text-[var(--erp-muted)]">कोई नई सूचना नहीं है।</p>}
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            toast.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast.text}</span>
        </div>
      )}

      {/* ==================== ALL SHOPS DIRECTORY (OUTSIDE BEAT / DIRECT CALL ORDERS) ==================== */}
      {activeMenuKey === 'SM_ALL_SHOPS' && (
        <div className="space-y-4 text-xs">
          <div className="mi-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--erp-border)] pb-3">
              <div>
                <h2 className="text-base font-bold text-[#142B3B] dark:text-white flex items-center gap-2">
                  <Store className="w-5 h-5 text-[#13A89E]" />
                  <span>ALL SHOPS Directory — सभी स्वीकृत दुकानें ({allShopsList.length})</span>
                </h2>
                <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
                  आज की Beat से बाहर की दुकानों पर भी तुरंत कॉल / विज़िट या Outside Beat / Direct Call Order बुक करें।
                </p>
              </div>
              <span className="px-3 py-1 rounded-full bg-[#13A89E]/15 text-[#0F8C84] dark:text-[#7EE6DE] font-bold">
                Today&apos;s Beat अलग व सुरक्षित रहेगा
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={allShopsSearch}
                  onChange={(e) => setAllShopsSearch(e.target.value)}
                  placeholder="दुकान, मालिक, मोबाइल, गाँव या PIN खोजें..."
                  className="w-full mi-input pl-8"
                />
              </div>
              <select
                value={allShopsVillageId}
                onChange={(e) => setAllShopsVillageId(e.target.value)}
                className="mi-input"
              >
                <option value="">All Approved Villages</option>
                {masterVillagesForForm.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} {v.pincode ? `(${v.pincode})` : ''}
                  </option>
                ))}
              </select>
              <select
                value={allShopsCategory}
                onChange={(e) => setAllShopsCategory(e.target.value)}
                className="mi-input"
              >
                <option value="">All Categories</option>
                <option value="RETAILER">Retailer</option>
                <option value="WHOLESALER">Wholesaler</option>
                <option value="SUPER_STOCKIST">Super Stockist</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            {allShopsLoading ? (
              <div className="py-8 text-center text-[var(--erp-muted)] font-semibold">
                Loading approved shops from Village Master...
              </div>
            ) : allShopsList.length === 0 ? (
              <div className="py-8 text-center text-[var(--erp-muted)]">
                कोई स्वीकृत दुकान फ़िल्टर से मेल नहीं खाती।
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {allShopsList.map((s) => (
                  <div
                    key={s.id}
                    className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#142B3B] dark:text-white truncate">{s.shopName}</div>
                        <p className="text-[11px] text-[var(--erp-muted)]">
                          {s.ownerName} · <span className="font-mono font-bold">{s.phone}</span>
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          s.inTodayBeat
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {s.inTodayBeat ? "Today's Beat" : 'Outside Beat'}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--erp-muted)]">
                      <strong>{s.village}</strong> {s.pincode ? `· PIN ${s.pincode}` : ''} — {s.address}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openShopProfile(s.id, 'SALE_ORDER')}
                        className="flex-1 mi-btn-primary py-1.5 text-xs"
                      >
                        {s.inTodayBeat ? 'Book Order' : 'Book Outside-Beat Order'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openShopProfile(s.id, 'OVERVIEW')}
                        className="mi-btn-outline px-3 py-1.5 text-xs"
                      >
                        Profile
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== SALESMAN ORDER MANAGEMENT HUB ==================== */}
      {activeMenuKey === 'SM_ORDERS' && (
        <div className="space-y-4 text-xs">
          <OfflineOrdersWorkspace
            role="SALESMAN"
            assignedRetailers={myAssignedRetailers}
            canViewRates={canViewRates}
          />
          <div className="mi-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[#13A89E]" />
                  <span>ऑर्डर प्रबंधन (Create / Quick / Repeat Order &amp; Status Tracking)</span>
                </h3>
                <p className="text-[var(--erp-muted)]">दुकान चुनकर तुरंत नया ऑर्डर बनाएं या पिछले ऑर्डर को दोहराएं</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', 'PENDING_APPROVAL', 'APPROVED', 'PENDING_PACKING', 'DELIVERED', 'REJECTED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOrderStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg border font-semibold cursor-pointer whitespace-nowrap shrink-0 transition ${
                      orderStatusFilter === st
                        ? 'bg-[#142B3B] text-white border-[#142B3B] dark:bg-[#13A89E] dark:border-[#13A89E]'
                        : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border-[var(--erp-border)] hover:text-[var(--erp-text)]'
                    }`}
                  >
                    {st.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            </div>

            {(activeSubmenuKey === 'SM_ORD_CREATE' || activeSubmenuKey === 'SM_ORD_QUICK' || activeSubmenuKey === 'SM_ORD_PHOTO') && (
              <div className="p-4 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-2.5">
                <p className="font-bold text-[var(--erp-text)]">
                  {activeSubmenuKey === 'SM_ORD_PHOTO'
                    ? 'हस्तलिखित फोटो ऑर्डर अपलोड करने के लिए दुकान चुनें (Photo Order Upload)'
                    : 'त्वरित ऑर्डर के लिए दुकान चुनें (Quick Order Launch)'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {myAssignedRetailers.slice(0, 12).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => openShopProfile(r.id, 'SALE_ORDER')}
                      className="mi-card mi-card-interactive p-3 text-left flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="font-bold truncate text-[var(--erp-text)]">{r.shopName}</p>
                        <p className="text-[11px] text-[var(--erp-muted)] truncate font-mono tabular-nums">
                          {r.village}
                          {canViewCollectionDue ? ` · Due: ₹${(r.currentDue || 0).toLocaleString('en-IN')}` : ''}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 shrink-0 text-[#13A89E]" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Mobile Order Cards (< md) */}
            <div className="md:hidden space-y-2.5">
              {myOrders
                .filter((o) => activeSubmenuKey !== 'SM_ORD_PHOTO' || o.orderMode === 'PHOTO')
                .filter((o) => orderStatusFilter === 'ALL' || o.status === orderStatusFilter)
                .map((o) => (
                  <div key={o.id} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-mono font-bold text-[var(--erp-text)]">{o.orderNumber}</p>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            o.orderMode === 'PHOTO'
                              ? 'bg-[#E5B86B]/25 text-[#8E6114] dark:text-[#E5B86B]'
                              : 'bg-[var(--erp-surface)] text-[var(--erp-muted)] border border-[var(--erp-border)]'
                          }`}>
                            {o.orderMode === 'PHOTO' ? `PHOTO (${o.photoPages?.length || 0}p)` : 'MANUAL'}
                          </span>
                        </div>
                        <p className="font-bold text-sm mt-0.5">{o.retailerName}</p>
                        <p className="text-[11px] text-[var(--erp-muted)]">{o.village} · {new Date(o.createdAt).toLocaleDateString('en-IN')}</p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="font-bold text-xs text-[var(--erp-text)]">
                          {o.orderMode === 'PHOTO' ? `${o.photoPages?.length || 0} Photo Pages` : `${o.items.length} Items`}
                        </p>
                        {o.busyInvoiceNumber && (
                          <p className="text-[10px] text-[#13A89E] font-bold">BUSY: {o.busyInvoiceNumber}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--erp-border)]">
                      <span className="font-semibold text-[11px] text-[var(--erp-muted)]">{o.status.replace(/_/g, ' ')}</span>
                      <div className="flex items-center gap-1.5">
                        {o.orderMode === 'PHOTO' && (
                          <button
                            type="button"
                            onClick={() => setViewingPhotoOrder(o)}
                            className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#E5B86B] text-[#142B3B] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Camera className="w-3 h-3" /> Photo
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditOrderTarget(o)}
                          className={`min-h-[38px] px-2.5 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 border ${
                            isOrderLockedForCreatorEdit(o)
                              ? 'bg-[var(--erp-surface)] text-[var(--erp-muted)] border-[var(--erp-border)]'
                              : 'bg-[#13A89E]/12 text-[#0F8C84] dark:text-[#7EE6DE] border-[#13A89E]/30'
                          }`}
                        >
                          {isOrderLockedForCreatorEdit(o) ? <Lock className="w-3 h-3" /> : <Edit3 className="w-3 h-3" />}
                          <span>{isOrderLockedForCreatorEdit(o) ? 'Locked' : 'Edit'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openOrderDiscussion(o.id)}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#13A89E]/12 text-[#0F8C84] dark:text-[#7EE6DE] border border-[#13A89E]/30 font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <MessageSquare className="w-3 h-3" /> Discuss
                        </button>
                        <button
                          type="button"
                          onClick={() => openShopProfile(o.retailerId, 'SALE_ORDER')}
                          className="mi-btn-secondary min-h-[38px] px-2.5 py-1.5 text-xs inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                          <Repeat className="w-3 h-3" /> New / Repeat
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>

            <div className="hidden md:block erp-table-wrap rounded-xl border border-[var(--erp-border)]">
              <table className="mi-table w-full text-left">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Shop &amp; Village</th>
                    <th className="font-mono">Mode / Count</th>
                    <th>BUSY Ref</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {myOrders
                    .filter((o) => activeSubmenuKey !== 'SM_ORD_PHOTO' || o.orderMode === 'PHOTO')
                    .filter((o) => orderStatusFilter === 'ALL' || o.status === orderStatusFilter)
                    .map((o) => (
                      <tr key={o.id} className="hover:bg-[var(--erp-surface-2)]/60">
                        <td className="font-mono font-bold">
                          {o.orderNumber}
                          <div className="text-[10px] text-[var(--erp-muted)] font-normal">{new Date(o.createdAt).toLocaleDateString('en-IN')}</div>
                        </td>
                        <td>
                          <div className="font-semibold">{o.retailerName}</div>
                          <div className="text-[11px] text-[var(--erp-muted)]">{o.village}</div>
                        </td>
                        <td className="font-mono tabular-nums">
                          {o.orderMode === 'PHOTO' ? (
                            <span className="text-[#B88428] dark:text-[#E5B86B] font-bold">
                              PHOTO ({o.photoPages?.length || 0} pages)
                            </span>
                          ) : (
                            <span>MANUAL ({o.items.length} items)</span>
                          )}
                        </td>
                        <td className="font-mono text-[11px] text-[#13A89E] font-semibold">
                          {o.busyInvoiceNumber || 'Pending'}
                        </td>
                        <td className="font-semibold">{o.status.replace(/_/g, ' ')}</td>
                        <td className="text-right whitespace-nowrap space-x-1.5">
                          {o.orderMode === 'PHOTO' && (
                            <button
                              type="button"
                              onClick={() => setViewingPhotoOrder(o)}
                              className="px-2.5 py-1 rounded-lg bg-[#E5B86B] hover:opacity-90 text-[#142B3B] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Camera className="w-3 h-3" /> View Photos
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setEditOrderTarget(o)}
                            className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 border ${
                              isOrderLockedForCreatorEdit(o)
                                ? 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border-[var(--erp-border)]'
                                : 'bg-[#13A89E]/12 text-[#0F8C84] dark:text-[#7EE6DE] border-[#13A89E]/30 hover:bg-[#13A89E]/20'
                            }`}
                          >
                            {isOrderLockedForCreatorEdit(o) ? <Lock className="w-3 h-3" /> : <Edit3 className="w-3 h-3" />}
                            <span>{isOrderLockedForCreatorEdit(o) ? 'Locked' : 'Edit Order'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openOrderDiscussion(o.id)}
                            className="px-2.5 py-1 rounded-lg bg-[#13A89E]/12 text-[#0F8C84] dark:text-[#7EE6DE] border border-[#13A89E]/30 font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 hover:bg-[#13A89E]/20"
                          >
                            <MessageSquare className="w-3 h-3" /> Discuss
                          </button>
                          <button
                            type="button"
                            onClick={() => openShopProfile(o.retailerId, 'SALE_ORDER')}
                            className="mi-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <Repeat className="w-3 h-3" /> Repeat / New
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SALESMAN ASSIGNED AREAS, BEATS & VILLAGES (PART 2) ==================== */}
      {activeMenuKey === 'SM_AREAS' && (() => {
        const subMode =
          activeSubmenuKey === 'SM_BEAT_LIST'
            ? 'BEATS'
            : activeSubmenuKey === 'SM_VILLAGE_LIST'
            ? 'VILLAGES'
            : 'AREAS';

        const visibleBeats = myAssignedBeats.filter(
          (b) => selectedTerritoryAreaId === 'ALL' || b.areaId === selectedTerritoryAreaId
        );
        const visibleVillages = myAssignedVillages.filter(
          (v) =>
            (selectedTerritoryAreaId === 'ALL' || v.areaId === selectedTerritoryAreaId) &&
            (selectedTerritoryBeatId === 'ALL' || v.beatId === selectedTerritoryBeatId)
        );
        const drillShops = myAssignedRetailers.filter((r) => {
          if (selectedTerritoryVillage) {
            return r.village.toLowerCase() === selectedTerritoryVillage.toLowerCase();
          }
          if (selectedTerritoryBeatId !== 'ALL') {
            return r.beatId === selectedTerritoryBeatId;
          }
          if (selectedTerritoryAreaId !== 'ALL') {
            const areaBeats = beats.filter((b) => b.areaId === selectedTerritoryAreaId).map((b) => b.id);
            const areaVillages = villages.filter((v) => v.areaId === selectedTerritoryAreaId).map((v) => v.name.toLowerCase());
            return r.areaId === selectedTerritoryAreaId || (Boolean(r.beatId) && areaBeats.includes(r.beatId!)) || areaVillages.includes(r.village.toLowerCase());
          }
          return true;
        });

        return (
          <div className="space-y-4 text-xs">
            <div className="mi-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[var(--erp-text)]">
                    मेरे असाइंड एरिया, बीट व ग्राम कवरेज (My Territory &amp; Village Shops)
                  </h2>
                  <p className="text-[11px] text-[var(--erp-muted)]">
                    किसी भी गाँव को खोलकर सभी दुकानों की विज़िट, ऑर्डर बुकिंग व फॉलो-अप तुरंत दर्ज करें
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 font-bold">
                  {[
                    { sub: 'SM_AREA_LIST', label: `My Areas (${myAssignedAreas.length})` },
                    { sub: 'SM_BEAT_LIST', label: `My Beats (${myAssignedBeats.length})` },
                    { sub: 'SM_VILLAGE_LIST', label: `My Villages (${myAssignedVillages.length})` },
                  ].map((t) => (
                    <button
                      key={t.sub}
                      type="button"
                      onClick={() => handleSelectMenu('SM_AREAS', t.sub)}
                      className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                        activeSubmenuKey === t.sub || (subMode === 'AREAS' && t.sub === 'SM_AREA_LIST')
                          ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                          : 'bg-[var(--erp-surface-2)] border border-[var(--erp-border)] text-[var(--erp-text)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {subMode === 'AREAS' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {myAssignedAreas.length === 0 ? (
                    <p className="col-span-full text-[var(--erp-muted)] py-4">
                      कोई एरिया सीधे असाइंड नहीं है — नीचे गाँव या बीट सूची देखें।
                    </p>
                  ) : (
                    myAssignedAreas.map((area) => {
                      const aBeats = beats.filter((b) => b.areaId === area.id);
                      const aVillages = villages.filter((v) => v.areaId === area.id);
                      const active = selectedTerritoryAreaId === area.id;
                      return (
                        <button
                          key={area.id}
                          type="button"
                          onClick={() => {
                            setSelectedTerritoryAreaId(active ? 'ALL' : area.id);
                            setSelectedTerritoryBeatId('ALL');
                            setSelectedTerritoryVillage(null);
                          }}
                          className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                            active
                              ? 'bg-[#142B3B] text-white border-[#142B3B]'
                              : 'bg-[var(--erp-surface-2)] border-[var(--erp-border)] hover:border-[#13A89E]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm">{area.areaName}</span>
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#13A89E]/20 text-[#13A89E]">
                              {area.areaCode}
                            </span>
                          </div>
                          <p className={`text-[11px] mt-1 ${active ? 'text-[#C8D8E2]' : 'text-[var(--erp-muted)]'}`}>
                            {area.cityTown || '-'}, {area.district || '-'}
                          </p>
                          <p className="text-[11px] mt-1.5 font-mono">
                            Beats: {aBeats.length} · Villages: {aVillages.length}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {subMode === 'BEATS' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {visibleBeats.map((b) => {
                    const active = selectedTerritoryBeatId === b.id;
                    const parentArea = areas.find((a) => a.id === b.areaId);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setSelectedTerritoryBeatId(active ? 'ALL' : b.id);
                          setSelectedTerritoryVillage(null);
                        }}
                        className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'bg-[#142B3B] text-white border-[#142B3B]'
                            : 'bg-[var(--erp-surface-2)] border-[var(--erp-border)] hover:border-[#13A89E]'
                        }`}
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-bold">{b.name}</span>
                          <span className="font-mono text-[10px]">{b.dayOfWeek || b.visitFrequency || 'WEEKLY'}</span>
                        </div>
                        <p className={`text-[11px] mt-1 ${active ? 'text-[#C8D8E2]' : 'text-[var(--erp-muted)]'}`}>
                          Area: {parentArea?.areaName || b.areaName || '-'} · {b.villageList.length} Villages
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Villages Selector Cards (always accessible below Areas/Beats or in Villages tab) */}
              <div className="pt-2 border-t border-[var(--erp-border)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--erp-text)]">
                    गाँव चुनें (Click a Village to Open All Shops Inside)
                  </span>
                  {(selectedTerritoryVillage || selectedTerritoryAreaId !== 'ALL' || selectedTerritoryBeatId !== 'ALL') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTerritoryAreaId('ALL');
                        setSelectedTerritoryBeatId('ALL');
                        setSelectedTerritoryVillage(null);
                      }}
                      className="text-[#13A89E] font-bold underline cursor-pointer"
                    >
                      Clear Territory Filter
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {(visibleVillages.length > 0 ? visibleVillages.map((v) => ({ name: v.name, visitDay: v.visitDays?.[0] || '-', freq: v.frequencyDays })) : villageCards.map((v) => ({ name: v.name, visitDay: '-', freq: v.frequencyDays }))).map((v) => {
                    const active = selectedTerritoryVillage?.toLowerCase() === v.name.toLowerCase();
                    return (
                      <button
                        key={v.name}
                        type="button"
                        onClick={() => setSelectedTerritoryVillage(active ? null : v.name)}
                        className={`px-3 py-2 rounded-xl border font-semibold cursor-pointer transition ${
                          active
                            ? 'bg-[#13A89E] text-white border-[#13A89E]'
                            : 'bg-[var(--erp-surface-2)] border-[var(--erp-border)] hover:border-[#13A89E]'
                        }`}
                      >
                        {v.name} {v.visitDay && v.visitDay !== '-' ? `(${v.visitDay})` : ''} · {v.freq || 7}d
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Drilldown Shops Table / Cards with Part 2 Fields & Visit Action Buttons */}
            <div className="mi-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--erp-text)]">
                  {selectedTerritoryVillage ? `${selectedTerritoryVillage} की दुकानें` : 'असाइंड क्षेत्र की दुकानें'} ({drillShops.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {drillShops.map((r) => {
                  const beat = beats.find((b) => b.id === r.beatId);
                  const vil = villages.find((v) => v.name.toLowerCase() === r.village.toLowerCase());
                  const area = areas.find((a) => a.id === (r.areaId || vil?.areaId || beat?.areaId));
                  const lastVisit = myVisits.find((v) => v.retailerId === r.id);
                  const lastOrder = myOrders.find((o) => o.retailerId === r.id);
                  const nextFu = pendingFollowUps.find((f) => f.retailerId === r.id);
                  const st = getShopVisitStatus(r);

                  return (
                    <div key={r.id} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="font-extrabold text-sm text-[var(--erp-text)] truncate">{r.shopName}</h4>
                          <p className="text-[11px] text-[var(--erp-muted)]">
                            {r.ownerName} · <span className="font-mono font-bold">{r.phone}</span>
                          </p>
                          <p className="text-[11px] text-[var(--erp-muted)] truncate">{r.address}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${st.cls}`}>{st.label}</span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] bg-[var(--erp-surface)] p-2 rounded-lg border border-[var(--erp-border)]">
                        <div><span className="text-[var(--erp-muted)] block text-[10px]">Area / Beat</span><strong>{area?.areaName || '-'} / {beat?.name || '-'}</strong></div>
                        <div><span className="text-[var(--erp-muted)] block text-[10px]">Village</span><strong>{r.village}</strong></div>
                        <div><span className="text-[var(--erp-muted)] block text-[10px]">Follow-up Date</span><strong className="font-mono">{nextFu?.followUpDate || '-'}</strong></div>
                        <div><span className="text-[var(--erp-muted)] block text-[10px]">Last Visit</span><strong className="font-mono">{lastVisit ? (lastVisit.visitDate || lastVisit.startTime.slice(0, 10)) : '-'}</strong></div>
                        <div><span className="text-[var(--erp-muted)] block text-[10px]">Last Order</span><strong className="font-mono">{lastOrder ? lastOrder.createdAt.slice(0, 10) : 'None'}</strong></div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await recordShopVisitAction({ retailerId: r.id, action: 'START_VISIT' });
                            showToast(res.success ? `${r.shopName}: Visit Started` : res.error || 'Error', res.success ? 'ok' : 'err');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#142B3B] text-white font-bold cursor-pointer"
                        >
                          Start Visit
                        </button>
                        <button
                          type="button"
                          onClick={() => openShopProfile(r.id, 'SALE_ORDER')}
                          className="px-2.5 py-1.5 rounded-lg bg-[#13A89E] text-white font-bold cursor-pointer"
                        >
                          Book Order / Photo
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setVisitActionShop(r);
                            setVisitActionType('COMPLETE_VISIT');
                            setVisitActionRemarks('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-[var(--erp-border)] text-[var(--erp-text)] font-bold cursor-pointer"
                        >
                          Status / No Order / Closed
                        </button>
                        <button
                          type="button"
                          onClick={() => openShopProfile(r.id, 'OVERVIEW')}
                          className="px-2.5 py-1.5 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] font-bold cursor-pointer"
                        >
                          Profile
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== SALESMAN VISIT MANAGEMENT (PART 2 LIVE KPIS + 9 STATUSES + HISTORY) ==================== */}
      {activeMenuKey === 'SM_VISITS' && (() => {
        const totalAssigned = myAssignedRetailers.length;
        const visitedCount = todayVisitedShopIds.size;
        const pendingCount = Math.max(0, totalAssigned - visitedCount);
        const orderRecCount = new Set(todayOrders.map((o) => o.retailerId)).size;
        const noOrderCount = todayVisits.filter((v) => v.result === 'NO_STOCK_REQUIREMENT' || v.result === 'OTHER').length;
        const closedCount = todayVisits.filter((v) => v.result === 'SHOP_CLOSED' || v.result === 'TEMPORARILY_CLOSED').length;
        const completionPct = totalAssigned > 0 ? Math.round((visitedCount / totalAssigned) * 100) : 0;

        const visitShopsToShow =
          activeSubmenuKey === 'SM_VIS_PENDING'
            ? myAssignedRetailers.filter((r) => !todayVisitedShopIds.has(r.id))
            : activeSubmenuKey === 'SM_VIS_COMPLETED'
            ? myAssignedRetailers.filter((r) => todayVisitedShopIds.has(r.id))
            : myAssignedRetailers;

        return (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
            <SparkKpiCard title="Assigned" value={totalAssigned} tone="navy" />
            <SparkKpiCard title="Visited" value={visitedCount} tone="teal" />
            <SparkKpiCard title="Pending" value={pendingCount} tone="gold" />
            <SparkKpiCard title="Order Recd" value={orderRecCount} tone="teal" />
            <SparkKpiCard title="No Order" value={noOrderCount} tone="surface" />
            <SparkKpiCard title="Closed" value={closedCount} tone="surface" />
            <SparkKpiCard title="Follow-ups" value={pendingFollowUps.length} tone="ocean" />
            <SparkKpiCard title="Completion" value={`${completionPct}%`} tone="navy" />
          </div>

          <div className="flex flex-wrap gap-1.5 font-bold">
            {[
              { sub: 'SM_VIS_TODAY', label: `Today's Visits (${totalAssigned})` },
              { sub: 'SM_VIS_PENDING', label: `Pending (${pendingCount})` },
              { sub: 'SM_VIS_COMPLETED', label: `Completed (${visitedCount})` },
              { sub: 'SM_VIS_HISTORY', label: `Permanent Visit History (${myVisits.length})` },
            ].map((t) => (
              <button
                key={t.sub}
                type="button"
                onClick={() => handleSelectMenu('SM_VISITS', t.sub)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                  activeSubmenuKey === t.sub || (t.sub === 'SM_VIS_TODAY' && !['SM_VIS_PENDING', 'SM_VIS_COMPLETED', 'SM_VIS_HISTORY'].includes(activeSubmenuKey))
                    ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                    : 'bg-[var(--erp-surface)] border border-[var(--erp-border)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeSubmenuKey === 'SM_VIS_HISTORY' ? (
            <div className="mi-card p-4 space-y-3 overflow-x-auto">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold">स्थायी विज़िट इतिहास (Permanent Non-Deletable Visit History)</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={visitHistDate}
                    onChange={(e) => setVisitHistDate(e.target.value)}
                    className="mi-input font-mono"
                  />
                  <input
                    type="text"
                    value={visitHistVillage}
                    onChange={(e) => setVisitHistVillage(e.target.value)}
                    placeholder="Filter Village..."
                    className="mi-input w-36"
                  />
                  <input
                    type="text"
                    value={visitHistShop}
                    onChange={(e) => setVisitHistShop(e.target.value)}
                    placeholder="Filter Shop..."
                    className="mi-input w-40"
                  />
                  <select
                    value={visitHistType}
                    onChange={(e) => setVisitHistType(e.target.value as 'ALL' | 'BEAT' | 'OUTSIDE_BEAT')}
                    className="mi-input"
                  >
                    <option value="ALL">All Types (Beat + Outside)</option>
                    <option value="BEAT">BEAT Only</option>
                    <option value="OUTSIDE_BEAT">OUTSIDE_BEAT Only</option>
                  </select>
                </div>
              </div>
              <table className="mi-table w-full text-left">
                <thead>
                  <tr>
                    <th>Date / Time</th>
                    <th>Visit Type</th>
                    <th>Shopkeeper</th>
                    <th>Village</th>
                    <th>Order # / Collection</th>
                    <th>Status / Outcome</th>
                    <th>Follow-up</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {myVisits
                    .filter((v) => !visitHistDate || (v.visitDate || v.startTime.slice(0, 10)) === visitHistDate)
                    .filter((v) => !visitHistVillage || v.village.toLowerCase().includes(visitHistVillage.trim().toLowerCase()))
                    .filter((v) => !visitHistShop || v.retailerName.toLowerCase().includes(visitHistShop.trim().toLowerCase()))
                    .filter((v) => visitHistType === 'ALL' || (v.visitType || 'BEAT') === visitHistType)
                    .slice(0, 150)
                    .map((v) => (
                      <tr key={v.id}>
                        <td className="font-mono">{v.visitDate || v.startTime.slice(0, 10)}</td>
                        <td>
                          <span
                            className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                              v.visitType === 'OUTSIDE_BEAT'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {v.visitType || 'BEAT'}
                          </span>
                        </td>
                        <td className="font-bold">{v.retailerName}</td>
                        <td>{v.village}</td>
                        <td className="font-mono text-[11px]">
                          {v.orderNumber ? <div>Ord: {v.orderNumber}</div> : null}
                          {v.paymentRecordedAmount ? (
                            <div className="text-emerald-700">₹{v.paymentRecordedAmount.toLocaleString('en-IN')}</div>
                          ) : null}
                          {!v.orderNumber && !v.paymentRecordedAmount ? '-' : null}
                        </td>
                        <td className="font-bold text-[#13A89E]">{v.result.replace(/_/g, ' ')}</td>
                        <td className="font-mono">{v.nextFollowUpDate || '-'}</td>
                        <td>{v.notes || v.reason || '-'}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mi-card p-5 space-y-3">
              <h3 className="text-sm font-bold">दुकान चेक-इन व 9-स्थिति विज़िट प्रबंधन (Shop Visit Actions)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {visitShopsToShow.slice(0, 30).map((r) => {
                  const st = getShopVisitStatus(r);
                  return (
                    <div key={r.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold truncate text-[var(--erp-text)]">{r.shopName}</p>
                          <p className="text-[11px] text-[var(--erp-muted)] truncate">{r.village} · {r.ownerName} · {r.phone}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${st.cls}`}>{st.label}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await recordShopVisitAction({ retailerId: r.id, action: 'START_VISIT' });
                            showToast(res.success ? `${r.shopName} Visit Started` : res.error || 'Error', res.success ? 'ok' : 'err');
                          }}
                          className="mi-btn-primary px-2.5 py-1 text-xs whitespace-nowrap"
                        >
                          Start Visit
                        </button>
                        <button
                          type="button"
                          onClick={() => openShopProfile(r.id, 'SALE_ORDER')}
                          className="mi-btn-secondary px-2.5 py-1 text-xs whitespace-nowrap"
                        >
                          Order / Photo
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setVisitActionShop(r);
                            setVisitActionType('NO_ORDER');
                            setVisitActionRemarks('');
                          }}
                          className="mi-btn-outline px-2.5 py-1 text-xs whitespace-nowrap"
                        >
                          Log Visit Status
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        );
      })()}

      {/* ==================== SALESMAN EXPENSES ==================== */}
      {activeMenuKey === 'SM_EXPENSES' && (
        <ExpenseWorkspace
          key={activeSubmenuKey}
          initialTab={activeSubmenuKey === 'SM_EXP_SUBMIT' ? 'SUBMIT' : 'MY_EXPENSES'}
          allowedTabs={['SUBMIT', 'MY_EXPENSES']}
        />
      )}

      {/* ==================== 9 SALESMAN REPORTS ==================== */}
      {activeMenuKey === 'SM_REPORTS' && (
        <div className="mi-card p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">सेल्समैन रिपोर्ट्स (9 Operational Reports · CSV / Print)</h3>
              <p className="text-[var(--erp-muted)]">Daily/Monthly Sales, Shop-wise Orders, Collection, Handover, Visit, Expense, Reimbursement &amp; Target</p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="mi-btn-outline px-3 py-1.5 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {[
              {
                title: '1. Daily Orders Report',
                count: todayOrders.length,
                onExport: () =>
                  downloadSalesmanCsv(
                    'salesman-daily-orders.csv',
                    ['OrderNo', 'Category', 'Shopkeeper', 'Village', 'Mode', 'ItemsCount', 'Status'],
                    todayOrders.map((o) => [
                      o.orderNumber,
                      o.orderCategory || 'BEAT_ORDER',
                      o.retailerName,
                      o.village,
                      o.orderMode || 'MANUAL',
                      o.orderMode === 'PHOTO' ? `${o.photoPages?.length || 0} pages` : o.items.length,
                      o.status,
                    ])
                  ),
              },
              {
                title: '2. Monthly Orders Report',
                count: myOrders.length,
                onExport: () =>
                  downloadSalesmanCsv(
                    'salesman-monthly-orders.csv',
                    ['Date', 'OrderNo', 'Category', 'Shopkeeper', 'Mode', 'BUSYRef', 'Status'],
                    myOrders.map((o) => [
                      o.createdAt.slice(0, 10),
                      o.orderNumber,
                      o.orderCategory || 'BEAT_ORDER',
                      o.retailerName,
                      o.orderMode || 'MANUAL',
                      o.busyInvoiceNumber || 'PENDING',
                      o.status,
                    ])
                  ),
              },
              {
                title: '3. Shop-wise Order Report',
                count: myAssignedRetailers.length,
                onExport: () =>
                  downloadSalesmanCsv(
                    'salesman-shopwise.csv',
                    ['Shopkeeper', 'Village', 'Outstanding', 'OrdersCount', 'PhotoOrdersCount'],
                    myAssignedRetailers.map((r) => {
                      const sOrders = myOrders.filter((o) => o.retailerId === r.id);
                      return [
                        r.shopName,
                        r.village,
                        r.currentDue,
                        sOrders.length,
                        sOrders.filter((o) => o.orderMode === 'PHOTO').length,
                      ];
                    })
                  ),
              },
              {
                title: '4. Collection Report (Mode-wise)',
                count: myCollectionEntries.length,
                onExport: () =>
                  downloadSalesmanCsv(
                    'salesman-collections.csv',
                    ['Receipt', 'Shopkeeper', 'Mode', 'UTR', 'Amount', 'Status'],
                    myCollectionEntries.map((c) => [c.receiptNumber, c.retailerName, c.mode, c.utrRef || '', c.amount, c.verificationStatus])
                  ),
              },
              {
                title: '5. Cash Handover Report',
                count: myHandovers.length,
                onExport: () =>
                  downloadSalesmanCsv(
                    'salesman-handovers.csv',
                    ['HandoverNo', 'Date', 'Submitted', 'Received', 'Status'],
                    myHandovers.map((h) => [h.handoverNumber, h.date || h.handoverDate || '', h.submittedCashAmount, h.receivedCashAmount ?? 0, h.status])
                  ),
              },
              {
                title: '6. Visit Report (Productive/Nil)',
                count: myVisits.length,
                onExport: () =>
                  downloadSalesmanCsv(
                    'salesman-visits.csv',
                    ['Date', 'Shopkeeper', 'Village', 'Productive', 'Result'],
                    myVisits.map((v) => [(v.startTime || '').slice(0, 10), v.retailerName, v.village, v.isProductive ? 'YES' : 'NO', v.result || ''])
                  ),
              },
              {
                title: '7. Expense Report',
                count: myExpenses.length,
                onExport: () =>
                  downloadSalesmanCsv(
                    'salesman-expenses.csv',
                    ['Date', 'Category', 'Description', 'Amount', 'Status'],
                    myExpenses.map((e) => [e.date || e.submittedAt?.slice(0, 10) || '', e.categoryLabel || e.category, e.description, e.amount, e.status])
                  ),
              },
              {
                title: '8. Reimbursement Status Report',
                count: myExpenses.filter((e) => e.status === 'APPROVED' || e.status === 'PARTIALLY_APPROVED').length,
                onExport: () =>
                  downloadSalesmanCsv(
                    'salesman-reimbursements.csv',
                    ['Date', 'Description', 'Approved', 'Paid', 'Pending', 'Status'],
                    myExpenses
                      .filter((e) => e.status === 'APPROVED' || e.status === 'PARTIALLY_APPROVED')
                      .map((e) => [
                        e.date || e.submittedAt?.slice(0, 10) || '',
                        e.description,
                        e.approvedAmount ?? e.amount,
                        e.paidAmount ?? 0,
                        e.pendingAmount ?? 0,
                        e.reimbursementStatus || 'PENDING',
                      ])
                  ),
              },
              {
                title: '9. Target vs Achievement Report',
                count: 1,
                onExport: () =>
                  downloadSalesmanCsv(
                    'salesman-target.csv',
                    ['Salesman', 'DailyTarget', 'TodaySales', 'MonthlyTarget', 'MonthlySales'],
                    [[currentUser.name, dailySalesTarget, todaySalesVal, monthlyTarget, monthlySalesVal]]
                  ),
              },
            ].map((rep) => (
              <div key={rep.title} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[var(--erp-text)]">{rep.title}</p>
                  <p className="text-[11px] font-mono tabular-nums text-[var(--erp-muted)]">{rep.count} rows</p>
                </div>
                <button
                  type="button"
                  onClick={rep.onExport}
                  className="mi-btn-secondary px-2.5 py-1.5 text-xs inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== COMPANY PRODUCT CATALOGUE ==================== */}
      {activeMenuKey === 'SM_CATALOGUE' && (
        <div className="space-y-4 text-xs">
          <div className="mi-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-extrabold text-[var(--erp-text)] flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-[#13A89E]" />
                  <span>{t(language, 'catalogue.title')}</span>
                </h3>
                <p className="text-[var(--erp-muted)]">{t(language, 'catalogue.subtitle')}</p>
              </div>
              {accessibleCatalogues.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCatalogueInitialId(accessibleCatalogues[0]?.id);
                    setCatalogueModalOpen(true);
                  }}
                  className="mi-btn-primary px-4 py-2.5 text-xs min-h-[44px]"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>{t(language, 'catalogue.openViewer')}</span>
                </button>
              )}
            </div>
            {accessibleCatalogues.length === 0 ? (
              <div className="p-8 text-center rounded-xl border border-dashed border-[var(--erp-border)] text-[var(--erp-muted)]">
                {t(language, 'catalogue.noPublished')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {accessibleCatalogues.map((cat) => (
                  <div key={cat.id} className="p-4 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex flex-col justify-between gap-3">
                    <div className="flex items-start gap-3">
                      {cat.coverImageUrl ? (
                        <img src={cat.coverImageUrl} alt={cat.title} className="w-14 h-18 rounded-lg object-cover border border-[var(--erp-border)] shrink-0" />
                      ) : (
                        <div className="w-14 h-18 rounded-lg bg-[#142B3B] text-white flex items-center justify-center shrink-0">
                          <BookOpen className="w-6 h-6 text-[#E5B86B]" />
                        </div>
                      )}
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-bold text-[var(--erp-text)] break-words">{cat.title}</p>
                        <p className="text-[11px] text-[var(--erp-muted)]">{cat.brand || cat.category || 'Monika Industries'}</p>
                        {cat.description && <p className="text-[11px] text-[var(--erp-muted)] line-clamp-2">{cat.description}</p>}
                        <p className="text-[10px] font-mono text-[#13A89E] font-bold">v{cat.versionNumber || 1}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-[var(--erp-border)]">
                      <button
                        type="button"
                        onClick={() => {
                          setCatalogueInitialId(cat.id);
                          setCatalogueModalOpen(true);
                        }}
                        className="flex-1 mi-btn-primary py-2 text-xs min-h-[40px]"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>{t(language, 'catalogue.openViewer')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const token = localStorage.getItem('vyapar_token');
                            const resp = await fetch(`/api/catalogues/${cat.id}/file?download=1`, {
                              headers: token ? { Authorization: `Bearer ${token}` } : {},
                              credentials: 'include',
                            });
                            if (!resp.ok) return;
                            const blob = await resp.blob();
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `${cat.title.replace(/[^a-z0-9_-]+/gi, '_')}.pdf`;
                            a.click();
                            setTimeout(() => URL.revokeObjectURL(url), 1000);
                          } catch {
                            setCatalogueInitialId(cat.id);
                            setCatalogueModalOpen(true);
                          }
                        }}
                        className="mi-btn-outline px-3 py-2 text-xs min-h-[40px]"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <OfflineOrdersWorkspace
            role="SALESMAN"
            assignedRetailers={myAssignedRetailers}
            canViewRates={canViewRates}
          />
        </div>
      )}

      {/* ==================== MONIKA TEAM CHAT ==================== */}
      {activeMenuKey === 'SM_TEAM_CHAT' && <TeamChatModule />}

      {/* ==================== ACCOUNT CENTER ==================== */}
      {activeMenuKey === 'SM_ACCOUNT' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setProfileEditModalOpen(true)}
              className="mi-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Edit className="w-3.5 h-3.5" /> प्रोफाइल बदलाव अनुरोध भेजें
            </button>
          </div>
          <AccountCenterPanel initialTab={activeSubmenuKey === 'SM_ACC_HR' ? 'ATTENDANCE' : 'PROFILE'} />
        </div>
      )}

      {/* ==================== TAB 1: HOME DASHBOARD ==================== */}
      {activeMenuKey === 'SM_DASHBOARD' && navTab === 'HOME' && (
        <div className="space-y-4">
          <SalesmanMarketPlanCard onOpenShop={(retailerId) => openShopProfile(retailerId)} />

          {/* Today's Sparkline KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <SparkKpiCard
              title="Route / Shops"
              value={`${myAssignedRetailers.length}`}
              subtitle={`${villageCards.length} गांव असाइंड`}
              icon={<Store className="w-4 h-4" />}
              tone="navy"
              onClick={() => {
                setActiveMenuKey('SM_SHOPS');
                setNavTab('VILLAGES');
              }}
            />
            <SparkKpiCard
              title="Visited / Pending"
              value={`${todayVisitedShopIds.size} / ${Math.max(0, myAssignedRetailers.length - todayVisitedShopIds.size)}`}
              subtitle={`Productive: ${productiveVisitsCount}`}
              icon={<MapPin className="w-4 h-4" />}
              tone="teal"
              onClick={() => {
                setActiveMenuKey('SM_SHOPS');
                setShopFilter('PENDING_VISIT');
                setNavTab('VILLAGES');
              }}
            />
            <SparkKpiCard
              title="Today's Orders"
              value={`${todayOrders.length} (${todayPhotoOrdersCount} Photo)`}
              subtitle={`Total Orders: ${myOrders.length}`}
              icon={<ShoppingBag className="w-4 h-4" />}
              tone="gold"
              onClick={() => setActiveMenuKey('SM_ORDERS')}
            />
            <SparkKpiCard
              title="Today Collection"
              value={`₹${todayCollectionVal.toLocaleString('en-IN')}`}
              subtitle={`माह: ₹${monthlyCollectionVal.toLocaleString('en-IN')}`}
              icon={<IndianRupee className="w-4 h-4" />}
              tone="ocean"
              onClick={() => handleSelectMenu('SM_COLLECTION', 'SM_COL_ADD')}
            />
            <SparkKpiCard
              title="Total Outstanding"
              value={`₹${totalOutstandingAll.toLocaleString('en-IN')}`}
              subtitle={`New Shops: ${newShopsCount}`}
              icon={<WalletCards className="w-4 h-4" />}
              tone="surface"
            />
            <SparkKpiCard
              title="Follow-ups / Missed"
              value={`${pendingFollowUps.length} / ${myMissedVisits.length}`}
              subtitle="लंबित फॉलो-अप / छूटी"
              icon={<PhoneCall className="w-4 h-4" />}
              tone="surface"
              onClick={() => handleSelectMenu('SM_FOLLOWUPS', 'SM_FU_TODAY')}
            />
          </div>

          {/* Consent-Based Duty ON/OFF & Live GPS Tracking */}
          <DutyGpsTrackerCard onLocationUpdate={(loc) => setGpsLocation(loc)} />

          {/* Daily Visit & Order Operational Progress */}
          <div className="mi-card p-4 sm:p-5 space-y-3 text-xs">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h3 className="font-bold text-[var(--erp-text)]">दैनिक विज़िट व ऑर्डर गतिविधि (Activity Progress)</h3>
              <span className="font-mono font-bold text-[#13A89E] tabular-nums">
                Total Booked: {myOrders.length} Orders · {myOrders.filter((o) => o.orderMode === 'PHOTO').length} Photo Orders
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <div className="flex justify-between mb-1.5">
                  <span className="text-[var(--erp-muted)] font-semibold">Today Orders</span>
                  <span className="font-mono font-bold tabular-nums">
                    {todayOrders.length} Orders ({todayPhotoOrdersCount} Photo)
                  </span>
                </div>
                <div className="h-2.5 bg-[var(--erp-surface-2)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#13A89E] rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, todayOrders.length * 10)}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between mb-1.5">
                  <span className="text-[var(--erp-muted)] font-semibold">Today Visit Target</span>
                  <span className="font-mono font-bold tabular-nums">
                    {todayVisitedShopIds.size} / {dailyVisitTarget} दुकानें
                  </span>
                </div>
                <div className="h-2.5 bg-[var(--erp-surface-2)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#E5B86B] rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((todayVisitedShopIds.size / dailyVisitTarget) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions Touch Grid (Minimum 44px touch targets) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs font-bold">
            <button
              type="button"
              onClick={handleStartDayGps}
              className="mi-btn-secondary min-h-[52px] p-3 flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Navigation className="w-4 h-4 text-[#7EE6DE]" />
              <span>{gpsLoading ? 'Syncing...' : dayStartedAt ? 'Sync GPS' : 'Start Day'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveMenuKey('SM_SHOPS');
                setActiveSubmenuKey('SM_SHOPS_ALL');
                setShopFilter('PENDING_VISIT');
                setNavTab('VILLAGES');
              }}
              className="mi-btn-outline min-h-[52px] p-3 flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <MapPin className="w-4 h-4 text-[#13A89E]" />
              <span>Today Visit Plan</span>
            </button>
            <button
              type="button"
              onClick={() => setNavTab('SEARCH')}
              className="mi-btn-outline min-h-[52px] p-3 flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Search className="w-4 h-4 text-[#13A89E]" />
              <span>Search Shop</span>
            </button>
            {canAddRetailer && (
              <button
                type="button"
                onClick={() => setNewShopModalOpen(true)}
                className="min-h-[52px] p-3 rounded-[10px] bg-[#13A89E]/12 border border-[#13A89E]/30 hover:bg-[#13A89E]/20 text-[#0F8C84] dark:text-[#7EE6DE] font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add New Shop</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSelectMenu('SM_FOLLOWUPS', 'SM_FU_TODAY')}
              className="min-h-[52px] p-3 rounded-[10px] bg-[#E5B86B]/20 border border-[#E5B86B]/45 hover:bg-[#E5B86B]/30 text-[#142B3B] dark:text-[#E5B86B] font-semibold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Follow-ups ({pendingFollowUps.length})</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectMenu('SM_EXPENSES', 'SM_EXP_SUBMIT')}
              className="mi-btn-outline min-h-[52px] p-3 flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Fuel className="w-4 h-4 text-[#E5B86B]" />
              <span>Fuel Expense</span>
            </button>
            <button
              type="button"
              onClick={() => setClosingModalOpen(true)}
              className="mi-btn-primary min-h-[52px] p-3 flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <FileCheck className="w-4 h-4" />
              <span>Day Closing</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCatalogueInitialId(accessibleCatalogues[0]?.id);
                setCatalogueModalOpen(true);
              }}
              className="mi-btn-outline min-h-[52px] p-3 flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 text-[#13A89E]" />
              <span>{t(language, 'catalogue.title')}</span>
            </button>
          </div>
          <OfflineOrdersWorkspace
            role="SALESMAN"
            assignedRetailers={myAssignedRetailers}
            canViewRates={canViewRates}
          />
        </div>
      )}

      {/* ==================== TAB 2: VILLAGE-WISE SHOP MANAGEMENT ==================== */}
      {navTab === 'VILLAGES' && (
        <div className="space-y-4">
          {/* Village Summary Selector */}
          <div className="mi-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-[var(--erp-text)] text-sm">
                गांव-वार दुकानें व विज़िट फ्रीक्वेंसी (Village Wise Shops)
              </h2>
              {selectedVillage && (
                <button
                  type="button"
                  onClick={() => setSelectedVillage(null)}
                  className="text-xs font-bold text-[#13A89E] underline cursor-pointer"
                >
                  सभी गांव देखें ({myAssignedRetailers.length} दुकानें)
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              {villageCards.map((v) => {
                const active = selectedVillage === v.name;
                return (
                  <button
                    key={v.name}
                    type="button"
                    onClick={() => setSelectedVillage(active ? null : v.name)}
                    className={`min-h-[56px] p-3 rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? 'bg-[#142B3B] text-white border-[#142B3B] dark:bg-[#13A89E] dark:border-[#13A89E]'
                        : 'bg-[var(--erp-surface-2)] border-[var(--erp-border)] hover:border-[#13A89E] text-[var(--erp-text)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold flex items-center gap-1">
                        <MapPin className={`w-3.5 h-3.5 ${active ? 'text-[#E5B86B]' : 'text-[#13A89E]'}`} />
                        {v.name}
                      </span>
                      <span className="font-mono text-[10px] font-bold">
                        हर {v.frequencyDays}d
                      </span>
                    </div>
                    <p
                      className={`text-[11px] mt-1 font-mono tabular-nums ${
                        active ? 'text-[#C8D8E2] dark:text-white/85' : 'text-[var(--erp-muted)]'
                      }`}
                    >
                      {v.shopsCount} दुकानें · विज़िट {v.visitedCount} · बाकी {v.pendingCount}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Multi-Filter Controls */}
          <div className="flex overflow-x-auto gap-1.5 pb-1 no-scrollbar text-xs font-semibold">
            {(
              [
                { key: 'ALL', label: 'All Shops' },
                { key: 'PENDING_VISIT', label: 'Pending Visit' },
                { key: 'NOT_VISITED', label: 'Not Visited' },
                { key: 'OUTSTANDING', label: 'Outstanding' },
                { key: 'FOLLOWUP_DUE', label: 'Follow-up Due' },
                { key: 'NEW_SHOPS', label: 'New Shops' },
                { key: 'NO_ORDER', label: 'No Order' },
                { key: 'HIGH_VALUE', label: 'High Value' },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setShopFilter(f.key)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border whitespace-nowrap shrink-0 cursor-pointer transition ${
                  shopFilter === f.key
                    ? 'bg-[#142B3B] text-white border-[#142B3B] dark:bg-[#13A89E] dark:border-[#13A89E]'
                    : 'bg-[var(--erp-surface)] text-[var(--erp-muted)] border-[var(--erp-border)] hover:text-[var(--erp-text)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Shop List */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {filteredShops.map((r) => {
              const st = getShopVisitStatus(r);
              const lastOrder = myOrders.find((o) => o.retailerId === r.id);
              const lastVisit = myVisits.find((v) => v.retailerId === r.id);
              const followCount = pendingFollowUps.filter((f) => f.retailerId === r.id).length;

              return (
                <div
                  key={r.id}
                  className="mi-card mi-card-interactive p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-extrabold text-[var(--erp-text)] text-sm truncate">{r.shopName}</h3>
                      <p className="text-[11px] text-[var(--erp-muted)]">
                        {r.ownerName} · {r.phone} · <span className="font-mono">{r.retailerCode || r.id}</span>
                      </p>
                      <p className="text-[11px] text-[var(--erp-muted)] truncate">{r.address}, {r.village}</p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] text-[11px] font-mono tabular-nums">
                    <div>
                      <span className="text-[var(--erp-muted)] font-sans block text-[10px]">बकाया</span>
                      <span className="font-bold text-rose-700 dark:text-rose-300">
                        {canViewCollectionDue ? `₹${r.currentDue.toLocaleString('en-IN')}` : 'Restricted'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--erp-muted)] font-sans block text-[10px]">आखिरी विज़िट</span>
                      <span className="font-bold text-[var(--erp-text)]">
                        {lastVisit ? new Date(lastVisit.startTime).toLocaleDateString() : '-'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--erp-muted)] font-sans block text-[10px]">आखिरी ऑर्डर</span>
                      <span className="font-bold text-[#0F8C84] dark:text-[#7EE6DE]">
                        {lastOrder ? new Date(lastOrder.createdAt).toLocaleDateString() : 'None'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {followCount > 0 ? (
                      <span className="text-[10px] font-bold text-[#8E6114] dark:text-[#E5B86B] bg-[#E5B86B]/18 border border-[#E5B86B]/35 px-2 py-1 rounded-lg">
                        {followCount} Follow-up Pending
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setMissedTargetShop(r)}
                        className="text-[11px] font-bold text-[var(--erp-muted)] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      >
                        Missed Visit दर्ज करें
                      </button>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                          r.lat && r.lng ? `${r.lat},${r.lng}` : `${r.shopName} ${r.address} ${r.village}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                        title="Open Google Maps Route"
                      >
                        <MapPin className="w-3.5 h-3.5" /> Map
                      </a>
                      <button
                        type="button"
                        onClick={() => openShopProfile(r.id, 'SALE_ORDER')}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#13A89E]/12 border border-[#13A89E]/30 text-[#0F8C84] dark:text-[#7EE6DE] font-bold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Order
                      </button>
                      <button
                        type="button"
                        onClick={() => openShopProfile(r.id, 'OVERVIEW')}
                        className="mi-btn-secondary min-h-[38px] px-3.5 py-1.5 text-xs whitespace-nowrap shrink-0"
                      >
                        <span>Open Shop</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: FAST SHOP SEARCH ==================== */}
      {navTab === 'SEARCH' && (
        <div className="space-y-4">
          <div className="mi-card p-4 space-y-3">
            <h2 className="font-extrabold text-[var(--erp-text)] text-sm">
              त्वरित दुकान खोज (Search Shop Name / Owner / Mobile / Village / ID / Address)
            </h2>
            <div className="relative">
              <Search className="w-5 h-5 text-[var(--erp-muted)] absolute left-3.5 top-3" />
              <input
                type="text"
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="दुकान का नाम, मालिक, मोबाइल नंबर, गांव या Retailer ID टाइप करें..."
                className="mi-input min-h-[46px] pl-11 pr-4 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2 text-xs">
            {filteredShops.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => openShopProfile(r.id, 'OVERVIEW')}
                className="w-full text-left mi-card mi-card-interactive hover:border-[#13A89E] p-4 flex items-center justify-between gap-3 cursor-pointer"
              >
                <div>
                  <p className="font-extrabold text-[var(--erp-text)] text-sm">
                    {r.shopName}{' '}
                    <span className="font-mono text-xs text-[#0F8C84] dark:text-[#7EE6DE] font-bold">
                      ({r.retailerCode || r.id})
                    </span>
                  </p>
                  <p className="text-[var(--erp-muted)]">
                    {r.ownerName} · {r.phone} · {r.village}
                  </p>
                  <p className="text-[11px] text-[var(--erp-muted)] opacity-80">{r.address}</p>
                </div>
                <div className="text-right shrink-0">
                  {canViewCollectionDue && (
                    <span className="font-mono font-bold text-rose-700 dark:text-rose-300 block tabular-nums">
                      Due: ₹{r.currentDue.toLocaleString('en-IN')}
                    </span>
                  )}
                  <span className="text-[11px] text-[#0F8C84] dark:text-[#7EE6DE] font-bold">Open Profile →</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 4: MY FOLLOW-UPS ==================== */}
      {navTab === 'FOLLOW_UPS' && (
        <div className="space-y-4 text-xs">
          {followUpTasks.filter((t) => t.assignedSalesmanId === currentUser.id).length > 0 && (
            <div className="mi-card bg-[#E5B86B]/14 border-[#E5B86B]/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-extrabold text-[#8E6114] dark:text-[#E5B86B] text-sm">
                  एडमिन असाइन किए गए फॉलो-अप टास्क (Inactive Shop Alerts)
                </h3>
                <span className="font-mono font-bold text-[#8E6114] dark:text-[#E5B86B]">
                  {followUpTasks.filter((t) => t.assignedSalesmanId === currentUser.id && t.status !== 'COMPLETED').length} Active
                </span>
              </div>
              <div className="space-y-2.5">
                {followUpTasks
                  .filter((t) => t.assignedSalesmanId === currentUser.id)
                  .map((t) => {
                    const draft = assignedTaskDrafts[t.id] || {
                      outcome: t.outcome,
                      resultNote: t.resultNote || '',
                      nextFollowUpDate: t.nextFollowUpDate || '',
                    };
                    return (
                      <div key={t.id} className="bg-[var(--erp-surface)] rounded-xl border border-[var(--erp-border)] p-3.5 space-y-2">
                        <div className="flex flex-wrap justify-between items-start gap-2">
                          <div>
                            <p className="font-extrabold text-[var(--erp-text)] text-sm">
                              {t.retailerName} <span className="text-xs font-normal text-[var(--erp-muted)]">({t.village})</span>
                            </p>
                            <p className="text-[var(--erp-muted)]">
                              Inactive: <strong className="text-[var(--erp-text)]">{t.inactiveDays} days</strong> · Prev Orders: {t.totalPreviousOrders}
                              {t.lastOrderAmount ? ` · Last Order: ₹${t.lastOrderAmount.toLocaleString('en-IN')}` : ''}
                            </p>
                            {t.notes && <p className="text-[#8E6114] dark:text-[#E5B86B] mt-0.5">Admin Note: {t.notes}</p>}
                          </div>
                          <span className="font-bold text-[11px] text-[#8E6114] dark:text-[#E5B86B]">{t.status}</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <select
                            value={draft.outcome}
                            onChange={(e) =>
                              setAssignedTaskDrafts((p) => ({
                                ...p,
                                [t.id]: { ...draft, outcome: e.target.value as FollowUpOutcome },
                              }))
                            }
                            className="mi-input font-semibold"
                          >
                            <option value="CALL_REQUIRED">Call Required</option>
                            <option value="VISIT_REQUIRED">Visit Required</option>
                            <option value="SCHEME_OFFER_SENT">Scheme Offer Sent</option>
                            <option value="ORDER_EXPECTED">Order Expected</option>
                            <option value="CUSTOMER_NOT_INTERESTED">Not Interested</option>
                            <option value="SHOP_PERMANENTLY_CLOSED">Shop Permanently Closed</option>
                            <option value="FOLLOW_UP_COMPLETED">Follow-up Completed</option>
                          </select>
                          <input
                            type="date"
                            value={draft.nextFollowUpDate}
                            onChange={(e) =>
                              setAssignedTaskDrafts((p) => ({
                                ...p,
                                [t.id]: { ...draft, nextFollowUpDate: e.target.value },
                              }))
                            }
                            className="mi-input"
                          />
                          <input
                            type="text"
                            placeholder="रिजल्ट नोट लिखें..."
                            value={draft.resultNote}
                            onChange={(e) =>
                              setAssignedTaskDrafts((p) => ({
                                ...p,
                                [t.id]: { ...draft, resultNote: e.target.value },
                              }))
                            }
                            className="mi-input"
                          />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <a
                            href={`tel:${t.phone}`}
                            className="px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <Phone className="w-3.5 h-3.5" /> Call ({t.phone})
                          </a>
                          <button
                            type="button"
                            onClick={() => openShopProfile(t.retailerId, 'SALE_ORDER')}
                            className="mi-btn-primary px-3 py-1.5 text-xs whitespace-nowrap shrink-0"
                          >
                            Book Order
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await updateFollowUpTask(t.id, {
                                outcome: draft.outcome,
                                resultNote: draft.resultNote,
                                nextFollowUpDate: draft.nextFollowUpDate || undefined,
                                status: draft.outcome === 'FOLLOW_UP_COMPLETED' ? 'COMPLETED' : 'IN_PROGRESS',
                              });
                              if (res.success) showToast('फॉलो-अप टास्क अपडेट हो गया!');
                              else showToast(res.error || 'अपडेट असफल', 'err');
                            }}
                            className="mi-btn-secondary px-3 py-1.5 text-xs whitespace-nowrap shrink-0"
                          >
                            Save Outcome
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          <div className="mi-card p-4 flex flex-wrap gap-2 font-bold">
            {(
              [
                { key: 'TODAY', label: 'Today Follow-ups' },
                { key: 'OVERDUE', label: 'Overdue' },
                { key: 'UPCOMING', label: 'Upcoming' },
                { key: 'ORDER_PROMISED', label: 'Order Promised' },
                { key: 'COMPLETED', label: 'Completed History' },
              ] as const
            ).map((sub) => (
              <button
                key={sub.key}
                type="button"
                onClick={() => setFollowSubTab(sub.key)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border whitespace-nowrap shrink-0 cursor-pointer transition ${
                  followSubTab === sub.key
                    ? 'bg-[#142B3B] text-white border-[#142B3B] dark:bg-[#13A89E] dark:border-[#13A89E]'
                    : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border-[var(--erp-border)] hover:text-[var(--erp-text)]'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {myFollowUps
              .filter((f) => {
                if (followSubTab === 'COMPLETED') return f.status === 'COMPLETED';
                if (f.status !== 'PENDING') return false;
                if (followSubTab === 'TODAY') return f.followUpDate === todayIso;
                if (followSubTab === 'OVERDUE') return f.followUpDate < todayIso;
                if (followSubTab === 'UPCOMING') return f.followUpDate > todayIso;
                if (followSubTab === 'ORDER_PROMISED') {
                  return f.reason.toLowerCase().includes('order') || f.method === 'PHONE_CALL';
                }
                return true;
              })
              .map((f) => (
                <div
                  key={f.id}
                  className="mi-card p-4 space-y-2.5"
                >
                  <div className="flex flex-wrap justify-between items-start gap-2">
                    <div>
                      <h3 className="font-extrabold text-[var(--erp-text)] text-sm">
                        {f.retailerName}{' '}
                        <span className="text-xs font-normal text-[var(--erp-muted)]">({f.village})</span>
                      </h3>
                      <p className="text-[#0F8C84] dark:text-[#7EE6DE] font-mono font-bold">
                        {f.followUpDate} · {f.followUpTime} · Mode: {f.method}
                      </p>
                      <p className="text-[var(--erp-text)] mt-1">{f.reason}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-[#E5B86B]/20 text-[#8E6114] dark:text-[#E5B86B]">
                      {f.status}
                    </span>
                  </div>

                  {f.status === 'PENDING' && (
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={`tel:${f.phone}`}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Call ({f.phone})</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => openShopProfile(f.retailerId, 'SALE_ORDER')}
                        className="mi-btn-primary min-h-[38px] px-3 py-1.5 text-xs whitespace-nowrap shrink-0"
                      >
                        Phone Order बनाएं
                      </button>
                      <button
                        type="button"
                        onClick={() => setCompFollowId(f.id)}
                        className="mi-btn-secondary min-h-[38px] px-3 py-1.5 text-xs whitespace-nowrap shrink-0"
                      >
                        Complete / Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => setDelFollowId(f.id)}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 font-bold cursor-pointer shrink-0"
                        title="Delete with mandatory reason"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {f.status === 'COMPLETED' && (
                    <p className="text-emerald-700 dark:text-emerald-300 font-semibold">
                      Result: {f.completionResult} {f.completionNote ? `— ${f.completionNote}` : ''}
                    </p>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 2B: MY COLLECTION (SALESMAN COLLECTION & CASH HANDOVER) ==================== */}
      {navTab === 'MY_COLLECTION' && (() => {
        const activeColEntries = myCollectionEntries.filter(
          (c) => c.verificationStatus !== 'REJECTED' && c.verificationStatus !== 'REVERSED'
        );
        const openingUnsettledCash = activeColEntries
          .filter((c) => c.mode === 'CASH' && c.handoverStatus === 'PENDING' && !(c.collectedAt || '').startsWith(todayIso))
          .reduce((s, c) => s + c.amount, 0);
        const todayCash = activeColEntries
          .filter((c) => c.mode === 'CASH' && (c.collectedAt || '').startsWith(todayIso))
          .reduce((s, c) => s + c.amount, 0);
        const isDigital = (m: PaymentMode) =>
          ['UPI', 'GPAY', 'PHONEPE_QR', 'PAYTM', 'NETBANKING', 'BANK_TRANSFER'].includes(m);
        const todayDigital = activeColEntries
          .filter((c) => isDigital(c.mode) && (c.collectedAt || '').startsWith(todayIso))
          .reduce((s, c) => s + c.amount, 0);
        const totalCheque = activeColEntries
          .filter((c) => c.mode === 'CHEQUE')
          .reduce((s, c) => s + c.amount, 0);
        const pendingHandoverCash = activeColEntries
          .filter((c) => c.mode === 'CASH' && (c.handoverStatus === 'PENDING' || c.handoverStatus === 'SUBMITTED'))
          .reduce((s, c) => s + c.amount, 0);
        const verifiedTotal = activeColEntries
          .filter((c) => c.verificationStatus === 'VERIFIED')
          .reduce((s, c) => s + c.amount, 0);

        const activeShop = myAssignedRetailers.find((r) => r.id === (colRetailerId || myAssignedRetailers[0]?.id));
        const shopOrdersForSelect = activeShop
          ? orders.filter((o) => o.retailerId === activeShop.id && o.status !== 'CANCELLED')
          : [];

        const effectiveCashIds =
          selectedCashIds ?? unsettledCashEntries.map((c) => c.id);
        const expectedHandoverCash = unsettledCashEntries
          .filter((c) => effectiveCashIds.includes(c.id))
          .reduce((s, c) => s + c.amount, 0);

        const collectionDisabled = currentUser.collectionEntryEnabled === false;

        return (
          <div className="space-y-4 text-xs">
            {collectionDisabled && (
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Admin द्वारा आपका Payment Collection अधिकार अस्थायी रूप से बंद है। कृपया एडमिन से संपर्क करें।</span>
              </div>
            )}

            {/* Operational Cash & Collection KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <SparkKpiCard
                title="Opening Unsettled Cash"
                value={`₹${openingUnsettledCash.toLocaleString('en-IN')}`}
                tone="navy"
              />
              <SparkKpiCard
                title="Today Cash Collected"
                value={`₹${todayCash.toLocaleString('en-IN')}`}
                tone="teal"
              />
              <SparkKpiCard
                title="Today UPI / Digital / Bank"
                value={`₹${todayDigital.toLocaleString('en-IN')}`}
                tone="ocean"
              />
              <SparkKpiCard
                title="Cheque Collected"
                value={`₹${totalCheque.toLocaleString('en-IN')}`}
                tone="gold"
              />
              <SparkKpiCard
                title="Pending Cash Handover"
                value={`₹${pendingHandoverCash.toLocaleString('en-IN')}`}
                tone="surface"
              />
              <SparkKpiCard
                title="Office Verified Total"
                value={`₹${verifiedTotal.toLocaleString('en-IN')}`}
                tone="teal"
              />
            </div>

            <StaffDailyClosingPanel role="SALESMAN" />

            <SalesmanCollectionClosingCard role="SALESMAN" />

            {/* OPTION B: DYNAMIC QR COLLECTION (MERCHANT GATEWAY QR WITH AUTO-INVALIDATION) */}
            <div className="mi-card p-5 space-y-3 border-[#13A89E]/30">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-2.5">
                <div>
                  <h2 className="font-extrabold text-[var(--erp-text)] text-sm">
                    Option B: Dynamic QR Payment Collection (Auto-Settling Merchant QR)
                  </h2>
                  <p className="text-[11px] text-[var(--erp-muted)]">
                    दुकानदार के सामने नया डायनामिक QR बनाएं · राशि बदलने पर पिछला अनपेड QR स्वतः Invalid हो जाता है
                  </p>
                </div>
                <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                  paymentGatewayConfig?.isLiveReady
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                }`}>
                  {paymentGatewayConfig?.isLiveReady
                    ? `Gateway Live Ready (${paymentGatewayConfig.provider} · ${paymentGatewayConfig.mode})`
                    : 'Gateway Configuration Required in Admin'}
                </span>
              </div>

              {!paymentGatewayConfig?.isLiveReady && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-[11px] font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    Admin has not configured live Merchant Payment Gateway credentials yet. Dynamic QR will only activate once Razorpay/PhonePe/Cashfree/Custom gateway is saved & active. Meanwhile use Option A (Cash/UPI Proof/Cheque).
                  </span>
                </div>
              )}

              {qrNotice && (
                <div className={`p-2.5 rounded-xl border text-[11px] font-bold ${
                  qrNotice.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
                }`}>
                  {qrNotice.text}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div className="lg:col-span-6 space-y-2.5">
                  <div>
                    <label className="block font-bold text-[var(--erp-muted)] mb-1">Shopkeeper *</label>
                    <select
                      value={qrRetailerId || colRetailerId || myAssignedRetailers[0]?.id || ''}
                      onChange={(e) => setQrRetailerId(e.target.value)}
                      className="mi-input font-semibold"
                    >
                      {myAssignedRetailers.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.shopName} ({r.retailerCode || r.id}) · {r.village}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-bold text-[var(--erp-muted)] mb-1">QR Amount (₹) *</label>
                      <input
                        type="number"
                        min={1}
                        value={qrAmount || ''}
                        onChange={(e) => setQrAmount(Number(e.target.value) || 0)}
                        placeholder="₹ Amount"
                        className="mi-input font-mono font-bold tabular-nums"
                      />
                    </div>
                    <div className="flex items-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const target = myAssignedRetailers.find(
                            (r) => r.id === (qrRetailerId || colRetailerId || myAssignedRetailers[0]?.id)
                          );
                          if (target && (target.currentDue || 0) > 0) {
                            setQrAmount(Math.round(target.currentDue));
                          }
                        }}
                        className="mi-btn-outline px-3 py-2 text-[11px] whitespace-nowrap"
                      >
                        Fill Outstanding
                      </button>
                      <button
                        type="button"
                        disabled={qrGenerating || qrAmount <= 0 || collectionDisabled}
                        onClick={async () => {
                          const targetId = qrRetailerId || colRetailerId || myAssignedRetailers[0]?.id;
                          if (!targetId) return;
                          setQrGenerating(true);
                          setQrNotice(null);
                          const res = await createDynamicQrIntent({
                            retailerId: targetId,
                            amount: Number(qrAmount),
                          });
                          setQrGenerating(false);
                          if (!res.success || !res.intent) {
                            setQrNotice({ type: 'err', text: res.error || 'Could not generate Dynamic QR.' });
                            return;
                          }
                          setActiveQrIntent(res.intent);
                          setQrNotice({
                            type: 'ok',
                            text: `Dynamic QR ${res.intent.intentCode} generated for ₹${res.intent.amount.toLocaleString('en-IN')}${
                              res.invalidatedPreviousCount ? ` (${res.invalidatedPreviousCount} prior open QR auto-invalidated)` : ''
                            }.`,
                          });
                        }}
                        className="mi-btn-primary px-4 py-2 text-xs whitespace-nowrap disabled:opacity-40"
                      >
                        {qrGenerating ? 'Generating...' : 'Generate Dynamic QR'}
                      </button>
                    </div>
                  </div>
                  <p className="text-[10px] text-[var(--erp-muted)]">
                    Tip: If Shopkeeper asks to change the amount, simply enter the new amount and click Generate Dynamic QR — any previous open QR for this shop is automatically invalidated.
                  </p>
                </div>

                <div className="lg:col-span-6 p-3.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex flex-col sm:flex-row items-center gap-4">
                  {activeQrIntent ? (
                    <>
                      <div className="w-40 h-40 rounded-xl bg-white p-2 border border-[var(--erp-border)] flex items-center justify-center shrink-0">
                        {qrPreviewDataUrl ? (
                          <img src={qrPreviewDataUrl} alt={activeQrIntent.intentCode} className="w-full h-full object-contain" />
                        ) : (
                          <span className="text-[10px] text-slate-500 text-center">QR Payload Ready</span>
                        )}
                      </div>
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[var(--erp-text)]">{activeQrIntent.intentCode}</span>
                          <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            activeQrIntent.status === 'PAID'
                              ? 'bg-emerald-500/15 text-emerald-700'
                              : activeQrIntent.status === 'PENDING'
                              ? 'bg-amber-500/15 text-amber-800'
                              : 'bg-rose-500/15 text-rose-700'
                          }`}>
                            {activeQrIntent.status}
                          </span>
                        </div>
                        <div className="font-mono font-black text-lg text-[#0F8C84] dark:text-[#7EE6DE] tabular-nums">
                          ₹{activeQrIntent.amount.toLocaleString('en-IN')}
                        </div>
                        <div className="text-[10px] text-[var(--erp-muted)]">
                          Shop: <strong>{activeQrIntent.retailerName || activeQrIntent.retailerId}</strong> · Expires:{' '}
                          {activeQrIntent.expiresAt ? new Date(activeQrIntent.expiresAt).toLocaleTimeString('en-IN') : '15 mins'}
                        </div>
                        {activeQrIntent.finalReceiptNumber && (
                          <div className="text-[11px] font-mono font-bold text-emerald-700">
                            Settled Receipt: {activeQrIntent.finalReceiptNumber}
                          </div>
                        )}
                        {activeQrIntent.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await invalidateDynamicQr(activeQrIntent.id, 'Cancelled manually by salesman');
                              setActiveQrIntent((prev) => (prev ? { ...prev, status: 'INVALIDATED' } : null));
                            }}
                            className="mi-btn-outline px-2.5 py-1 text-[10px] text-rose-600"
                          >
                            Cancel / Invalidate QR
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="text-center w-full py-6 text-[11px] text-[var(--erp-muted)]">
                      No active Dynamic QR generated in this session yet.
                      {dynamicQrIntents.filter((q) => q.salesmanId === currentUser.id).length > 0 && (
                        <div className="mt-1 font-mono text-[10px]">
                          Recent QR Intents: {dynamicQrIntents.filter((q) => q.salesmanId === currentUser.id).slice(0, 3).map((q) => `${q.intentCode} (${q.status})`).join(' · ')}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Option A: Payment Collection Entry Form */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const targetShopId = colRetailerId || myAssignedRetailers[0]?.id;
                  if (!targetShopId) {
                    showToast('कोई असाइंड दुकान चयनित नहीं है', 'err');
                    return;
                  }
                  if (colAmount <= 0) {
                    showToast('कलेक्शन राशि ₹1 या अधिक दर्ज करें', 'err');
                    return;
                  }
                  if (['UPI', 'GPAY', 'PHONEPE_QR', 'PAYTM', 'BANK_TRANSFER'].includes(colMode) && !colUtrRef.trim()) {
                    showToast('डिजिटल/UPI पेमेंट के लिए UTR / Reference अनिवार्य है', 'err');
                    return;
                  }
                  if (colMode === 'CHEQUE' && (!colChequeNo.trim() || !colChequeBank.trim())) {
                    showToast('चेक नंबर और बैंक का नाम अनिवार्य है', 'err');
                    return;
                  }
                  if (colMode === 'CASH' && colReceiptSourceType === 'HARD_COPY' && !colHardReceiptNo.trim()) {
                    showToast('Hard Copy रसीद संख्या (Receipt Number) दर्ज करना अनिवार्य है', 'err');
                    return;
                  }
                  if (colAltPhoneEnabled && (!colPayerName.trim() || !colPayerPhone.trim())) {
                    showToast('अन्य फोन से भुगतान होने पर Payer Name व Phone अनिवार्य है', 'err');
                    return;
                  }
                  const allocatedInvoices: import('../../types').PaymentAllocationItem[] = Object.entries(colSelectedAllocations)
                    .filter(([, amt]) => Number(amt) > 0)
                    .map(([ordId, amt]) => {
                      const ord = shopOrdersForSelect.find((o) => o.id === ordId);
                      return {
                        orderId: ordId,
                        orderNumber: ord?.orderNumber,
                        invoiceNumber: ord?.busyInvoiceNumber || ord?.orderNumber || ordId,
                        amount: Number(amt),
                      };
                    });
                  setColSubmitting(true);
                  const res = await submitSalesmanCollection({
                    retailerId: targetShopId,
                    orderId: colOrderId || allocatedInvoices[0]?.orderId || undefined,
                    invoiceNumber: colInvoiceNo.trim() || allocatedInvoices.map((a) => a.invoiceNumber).filter(Boolean).join(', ') || undefined,
                    allocatedInvoices: allocatedInvoices.length > 0 ? allocatedInvoices : undefined,
                    amount: Number(colAmount),
                    mode: colMode,
                    utrRef: colUtrRef.trim() || undefined,
                    chequeNumber: colChequeNo.trim() || undefined,
                    chequeBank: colChequeBank.trim() || undefined,
                    chequeDate: colMode === 'CHEQUE' ? colChequeDate : undefined,
                    collectionDate: colDate,
                    proofUrl: colProofUrl.trim() || undefined,
                    receiptSourceType: colMode === 'CASH' ? colReceiptSourceType : 'SYSTEM',
                    hardReceiptNumber: colMode === 'CASH' && colReceiptSourceType === 'HARD_COPY' ? colHardReceiptNo.trim() : undefined,
                    receiptBookNumber: colMode === 'CASH' && colReceiptSourceType === 'HARD_COPY' ? colReceiptBookNo.trim() : undefined,
                    hardReceiptPhotoUrl: colMode === 'CASH' && colReceiptSourceType === 'HARD_COPY' ? colHardReceiptPhotoUrl.trim() || undefined : undefined,
                    submittedFromAlternatePhone: colAltPhoneEnabled,
                    payerName: colAltPhoneEnabled ? colPayerName.trim() : undefined,
                    payerPhone: colAltPhoneEnabled ? colPayerPhone.trim() : undefined,
                    remarks: colRemarks.trim() || undefined,
                  });
                  setColSubmitting(false);
                  if (!res.success) {
                    showToast(res.error || 'Collection submit failed', 'err');
                    return;
                  }
                  showToast(`रसीद ${res.entry?.receiptNumber || ''} सुरक्षित रूप से दर्ज हो गई!`);
                  if (res.payment) setActiveReceiptModalPayment(res.payment);
                  setColAmount(0);
                  setColOrderId('');
                  setColInvoiceNo('');
                  setColSelectedAllocations({});
                  setColUtrRef('');
                  setColChequeNo('');
                  setColChequeBank('');
                  setColRemarks('');
                  setColProofUrl('');
                  setColHardReceiptNo('');
                  setColReceiptBookNo('');
                  setColHardReceiptPhotoUrl('');
                  setColAltPhoneEnabled(false);
                  setColPayerName('');
                  setColPayerPhone('');
                }}
                className="lg:col-span-7 mi-card p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-2.5">
                  <div>
                    <h2 className="font-extrabold text-[var(--erp-text)] text-sm flex items-center gap-1.5">
                      <IndianRupee className="w-4 h-4 text-[#13A89E]" />
                      <span>Option A: Cash, Hard-Copy / System Receipt &amp; Proof Collection</span>
                    </h2>
                    <p className="text-[11px] text-[var(--erp-muted)]">
                      केवल असाइंड दुकानों से कलेक्शन · सबमिट के बाद Edit/Delete बंद रहेगा (केवल Correction Request संभव)
                    </p>
                  </div>
                  <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)] text-[var(--erp-text)]">
                    Received By: {currentUser.name} ({currentUser.employeeId || currentUser.id})
                  </span>
                </div>

                {colMode === 'CASH' && (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-[11px] font-semibold">
                    नियम: Cash collection से <strong>PENDING_CLOSING</strong> एंट्री बनती है और जब तक Biller/Admin Daily Closing व Handover सत्यापित नहीं करते, दुकानदार का Current Outstanding कम नहीं होता।
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[var(--erp-muted)] mb-1">Authorized Shopkeeper *</label>
                    <select
                      required
                      value={colRetailerId || myAssignedRetailers[0]?.id || ''}
                      onChange={(e) => {
                        setColRetailerId(e.target.value);
                        setColOrderId('');
                        setColInvoiceNo('');
                        setColSelectedAllocations({});
                      }}
                      className="mi-input font-semibold"
                    >
                      {myAssignedRetailers.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.shopName} ({r.retailerCode || r.id}) · {r.village}
                        </option>
                      ))}
                    </select>
                    {activeShop && (
                      <p className="text-[10px] text-[var(--erp-muted)] mt-1">
                        Owner: {activeShop.ownerName} · Village: {activeShop.village}
                        {canViewCollectionDue ? ` · Due: ₹${(activeShop.currentDue || 0).toLocaleString('en-IN')}` : ''}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block font-bold text-[var(--erp-muted)] mb-1">Single Invoice Link (Optional)</label>
                    <select
                      value={colOrderId}
                      onChange={(e) => {
                        const oid = e.target.value;
                        setColOrderId(oid);
                        const ord = shopOrdersForSelect.find((o) => o.id === oid);
                        if (ord) {
                          setColInvoiceNo(ord.busyInvoiceNumber || ord.orderNumber);
                          if (!colAmount && ord.busyInvoiceAmount) setColAmount(ord.busyInvoiceAmount);
                        }
                      }}
                      className="mi-input"
                    >
                      <option value="">-- On-Account / Multi-Invoice Below --</option>
                      {shopOrdersForSelect.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.busyInvoiceNumber || o.orderNumber}
                          {canViewBusyRefAmt && o.busyInvoiceAmount ? ` (BUSY ₹${o.busyInvoiceAmount.toLocaleString('en-IN')})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {shopOrdersForSelect.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[var(--erp-text)]">Multi-Invoice Bill Allocation (Optional)</span>
                      <span className="font-mono text-[var(--erp-muted)]">
                        Selected: ₹{Object.values(colSelectedAllocations).reduce((s, v) => s + (Number(v) || 0), 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="max-h-28 overflow-y-auto space-y-1">
                      {shopOrdersForSelect.slice(0, 12).map((o) => {
                        const checked = colSelectedAllocations[o.id] !== undefined;
                        const defAmt = o.busyInvoiceAmount ?? o.totalAmount ?? 0;
                        return (
                          <div key={o.id} className="flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                            <label className="flex items-center gap-2 cursor-pointer min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  setColSelectedAllocations((prev) => {
                                    const next = { ...prev };
                                    if (e.target.checked) next[o.id] = defAmt;
                                    else delete next[o.id];
                                    const sum = Object.values(next).reduce((s, v) => s + (Number(v) || 0), 0);
                                    if (sum > 0) setColAmount(sum);
                                    return next;
                                  });
                                }}
                              />
                              <span className="font-mono font-semibold truncate">{o.busyInvoiceNumber || o.orderNumber}</span>
                            </label>
                            {checked ? (
                              <input
                                type="number"
                                min={1}
                                value={colSelectedAllocations[o.id]}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0;
                                  setColSelectedAllocations((prev) => {
                                    const next = { ...prev, [o.id]: val };
                                    setColAmount(Object.values(next).reduce((s, v) => s + (Number(v) || 0), 0));
                                    return next;
                                  });
                                }}
                                className="mi-input w-24 py-0.5 text-right font-mono"
                              />
                            ) : (
                              <span className="font-mono text-[var(--erp-muted)]">₹{defAmt.toLocaleString('en-IN')}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-[var(--erp-muted)] mb-1">Invoice Number (Manual)</label>
                    <input
                      type="text"
                      value={colInvoiceNo}
                      onChange={(e) => setColInvoiceNo(e.target.value)}
                      placeholder="BUSY-INV-..."
                      className="mi-input font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--erp-muted)] mb-1">Collection Amount (₹) *</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={colAmount || ''}
                      onChange={(e) => setColAmount(Number(e.target.value) || 0)}
                      placeholder="₹ 0"
                      className="mi-input font-mono font-bold tabular-nums text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--erp-muted)] mb-1">Collection Date *</label>
                    <input
                      type="date"
                      required
                      value={colDate}
                      onChange={(e) => setColDate(e.target.value)}
                      className="mi-input"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[var(--erp-muted)] mb-1">Payment Mode *</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'CASH', label: 'Cash' },
                        { id: 'UPI', label: 'UPI' },
                        { id: 'GPAY', label: 'Google Pay' },
                        { id: 'PHONEPE_QR', label: 'PhonePe' },
                        { id: 'PAYTM', label: 'Paytm' },
                        { id: 'BANK_TRANSFER', label: 'Bank Transfer' },
                        { id: 'CHEQUE', label: 'Cheque' },
                        { id: 'OTHER', label: 'Other' },
                      ] as { id: PaymentMode; label: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setColMode(m.id)}
                        className={`py-2 px-2 rounded-xl border font-bold text-[11px] cursor-pointer transition ${
                          colMode === m.id
                            ? 'bg-[#142B3B] text-white border-[#142B3B] dark:bg-[#13A89E] dark:border-[#13A89E]'
                            : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border-[var(--erp-border)] hover:text-[var(--erp-text)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {colMode === 'CASH' && (
                  <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[var(--erp-text)]">Cash Receipt Source</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setColReceiptSourceType('SYSTEM')}
                          className={`px-3 py-1 rounded-lg font-bold text-[11px] border cursor-pointer ${
                            colReceiptSourceType === 'SYSTEM'
                              ? 'bg-[#142B3B] text-white border-[#142B3B]'
                              : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-muted)]'
                          }`}
                        >
                          System Auto Receipt (MI/SC/...)
                        </button>
                        <button
                          type="button"
                          onClick={() => setColReceiptSourceType('HARD_COPY')}
                          className={`px-3 py-1 rounded-lg font-bold text-[11px] border cursor-pointer ${
                            colReceiptSourceType === 'HARD_COPY'
                              ? 'bg-[#142B3B] text-white border-[#142B3B]'
                              : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-muted)]'
                          }`}
                        >
                          Hard Copy Receipt Book
                        </button>
                      </div>
                    </div>

                    {colReceiptSourceType === 'HARD_COPY' && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <label className="block font-bold text-[var(--erp-muted)] mb-1">Hard Receipt No. *</label>
                          <input
                            type="text"
                            required
                            value={colHardReceiptNo}
                            onChange={(e) => setColHardReceiptNo(e.target.value)}
                            placeholder="e.g. BK04-109"
                            className="mi-input font-mono"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-[var(--erp-muted)] mb-1">Receipt Book No.</label>
                          <input
                            type="text"
                            value={colReceiptBookNo}
                            onChange={(e) => setColReceiptBookNo(e.target.value)}
                            placeholder="e.g. BOOK-04"
                            className="mi-input font-mono"
                          />
                        </div>
                        <div>
                          <label className="block font-bold text-[var(--erp-muted)] mb-1">Hard Copy Photo</label>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={colHardReceiptPhotoUrl}
                              onChange={(e) => setColHardReceiptPhotoUrl(e.target.value)}
                              placeholder="Photo URL or capture"
                              className="mi-input flex-1"
                            />
                            <button
                              type="button"
                              onClick={() => setColHardPhotoCaptureOpen(true)}
                              className="mi-btn-outline px-2.5 py-1.5 shrink-0"
                            >
                              <Camera className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {['UPI', 'GPAY', 'PHONEPE_QR', 'PAYTM', 'BANK_TRANSFER'].includes(colMode) && (
                  <div>
                    <label className="block font-bold text-[#0F8C84] dark:text-[#7EE6DE] mb-1">
                      Transaction Reference / UTR Number * (Duplicate UTR Guard Active)
                    </label>
                    <input
                      type="text"
                      required
                      value={colUtrRef}
                      onChange={(e) => setColUtrRef(e.target.value)}
                      placeholder="उदा. 412345678901"
                      className="mi-input border-[#13A89E]/40 bg-[#13A89E]/5 font-mono font-bold"
                    />
                  </div>
                )}

                {colMode === 'CHEQUE' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-[#E5B86B]/14 border border-[#E5B86B]/35">
                    <div>
                      <label className="block font-bold text-[#8E6114] dark:text-[#E5B86B] mb-1">Cheque Number *</label>
                      <input
                        type="text"
                        required
                        value={colChequeNo}
                        onChange={(e) => setColChequeNo(e.target.value)}
                        className="mi-input font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#8E6114] dark:text-[#E5B86B] mb-1">Bank Name *</label>
                      <input
                        type="text"
                        required
                        value={colChequeBank}
                        onChange={(e) => setColChequeBank(e.target.value)}
                        className="mi-input"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[#8E6114] dark:text-[#E5B86B] mb-1">Cheque Date *</label>
                      <input
                        type="date"
                        required
                        value={colChequeDate}
                        onChange={(e) => setColChequeDate(e.target.value)}
                        className="mi-input"
                      />
                    </div>
                  </div>
                )}

                <div className="p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
                  <label className="flex items-center gap-2 font-bold cursor-pointer text-[var(--erp-text)]">
                    <input
                      type="checkbox"
                      checked={colAltPhoneEnabled}
                      onChange={(e) => setColAltPhoneEnabled(e.target.checked)}
                    />
                    <span>Paid Using Another Person's Phone (तीसरे व्यक्ति / स्टाफ के फोन से भुगतान)</span>
                  </label>
                  {colAltPhoneEnabled && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={colPayerName}
                        onChange={(e) => setColPayerName(e.target.value)}
                        placeholder="Payer Full Name *"
                        className="mi-input"
                      />
                      <input
                        type="tel"
                        required
                        value={colPayerPhone}
                        onChange={(e) => setColPayerPhone(e.target.value)}
                        placeholder="Payer Mobile Number *"
                        className="mi-input font-mono"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[var(--erp-muted)] mb-1">Remarks</label>
                    <input
                      type="text"
                      value={colRemarks}
                      onChange={(e) => setColRemarks(e.target.value)}
                      placeholder="पार्ट पेमेंट / रसीद टिप्पणी..."
                      className="mi-input"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--erp-muted)] mb-1">Payment Proof / Screenshot (Optional)</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={colProofUrl}
                        onChange={(e) => setColProofUrl(e.target.value)}
                        placeholder="Screenshot URL या कैमरा से कैप्चर करें"
                        className="mi-input flex-1"
                      />
                      <button
                        type="button"
                        onClick={() => setColProofCaptureOpen(true)}
                        className="mi-btn-outline px-3 py-2 shrink-0"
                      >
                        <Camera className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={colSubmitting || collectionDisabled}
                    className="mi-btn-primary min-h-[44px] px-5 py-2.5 text-xs whitespace-nowrap shrink-0 disabled:opacity-40"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{colSubmitting ? 'Saving...' : 'Confirm & Record Collection'}</span>
                  </button>
                </div>
              </form>

              {/* Cash Handover Box (CASH ONLY) */}
              <div className="lg:col-span-5 mi-card p-5 space-y-3">
                <div className="border-b border-[var(--erp-border)] pb-2.5">
                  <h2 className="font-extrabold text-[var(--erp-text)] text-sm">ऑफिस कैश हैंडओवर (Cash Only Handover)</h2>
                  <p className="text-[11px] text-[var(--erp-muted)]">
                    UPI / Bank / Cheque हैंडओवर में शामिल नहीं होंगे — केवल नकद (Cash) ऑफिस बिलर को जमा करें
                  </p>
                </div>

                {unsettledCashEntries.length === 0 ? (
                  <p className="text-[var(--erp-muted)] py-4 text-center bg-[var(--erp-surface-2)] rounded-xl border border-dashed border-[var(--erp-border)]">
                    कोई अनसेटल्ड कैश एंट्री शेष नहीं है।
                  </p>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (effectiveCashIds.length === 0) {
                        showToast('कम से कम 1 कैश रसीद चुनें', 'err');
                        return;
                      }
                      const submitAmt = handoverAmountOverride.trim()
                        ? Number(handoverAmountOverride)
                        : expectedHandoverCash;
                      setHandoverSubmitting(true);
                      const res = await submitCashHandover({
                        collectionEntryIds: effectiveCashIds,
                        submittedCashAmount: submitAmt,
                        handoverDate,
                        remarks: handoverRemarks.trim() || undefined,
                        employeeRole: 'SALESMAN',
                      });
                      setHandoverSubmitting(false);
                      if (!res.success) {
                        showToast(res.error || 'Cash handover failed', 'err');
                        return;
                      }
                      showToast(`कैश हैंडओवर ${res.handover?.handoverNumber || ''} ऑफिस सत्यापन हेतु भेजा गया!`);
                      setSelectedCashIds(null);
                      setHandoverAmountOverride('');
                      setHandoverRemarks('');
                    }}
                    className="space-y-2.5"
                  >
                    <div className="max-h-40 overflow-y-auto space-y-1.5 border border-[var(--erp-border)] rounded-xl p-2 bg-[var(--erp-surface-2)]">
                      {unsettledCashEntries.map((c) => {
                        const checked = effectiveCashIds.includes(c.id);
                        return (
                          <label key={c.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] cursor-pointer">
                            <span className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const base = selectedCashIds ?? unsettledCashEntries.map((x) => x.id);
                                  setSelectedCashIds(
                                    e.target.checked ? [...base, c.id] : base.filter((id) => id !== c.id)
                                  );
                                }}
                              />
                              <span className="truncate font-semibold text-[var(--erp-text)]">
                                {c.receiptNumber} · {c.retailerName}
                              </span>
                            </span>
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                              ₹{c.amount.toLocaleString('en-IN')}
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-bold text-[var(--erp-muted)] mb-1">
                          Submitted Cash (Expected ₹{expectedHandoverCash.toLocaleString('en-IN')})
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={handoverAmountOverride === '' ? expectedHandoverCash : handoverAmountOverride}
                          onChange={(e) => setHandoverAmountOverride(e.target.value)}
                          className="mi-input font-mono font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[var(--erp-muted)] mb-1">Handover Date</label>
                        <input
                          type="date"
                          value={handoverDate}
                          onChange={(e) => setHandoverDate(e.target.value)}
                          className="mi-input"
                        />
                      </div>
                    </div>

                    <input
                      type="text"
                      value={handoverRemarks}
                      onChange={(e) => setHandoverRemarks(e.target.value)}
                      placeholder="Handover note (उदा. ₹500 notes bundle)..."
                      className="mi-input"
                    />

                    <button
                      type="submit"
                      disabled={handoverSubmitting}
                      className="mi-btn-secondary w-full min-h-[42px] py-2 text-xs disabled:opacity-40"
                    >
                      {handoverSubmitting ? 'Submitting...' : `Submit Cash Handover (${effectiveCashIds.length} receipts)`}
                    </button>
                  </form>
                )}

                {myHandovers.length > 0 && (
                  <div className="pt-2 border-t border-[var(--erp-border)] space-y-1.5 max-h-48 overflow-y-auto">
                    <h4 className="font-bold text-[var(--erp-text)]">Recent Cash Handovers ({myHandovers.length})</h4>
                    {myHandovers.map((h) => (
                      <div key={h.id} className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono font-bold text-[var(--erp-text)]">{h.handoverNumber} · {h.date}</div>
                          <div className="text-[11px] text-[var(--erp-muted)] tabular-nums">
                            Submitted: ₹{h.submittedCashAmount.toLocaleString('en-IN')}
                            {h.receivedCashAmount !== undefined && ` · Received: ₹${h.receivedCashAmount.toLocaleString('en-IN')}`}
                          </div>
                          {h.discrepancyReason && (
                            <div className="text-[10px] font-bold text-rose-700 dark:text-rose-300">Discrepancy: {h.discrepancyReason}</div>
                          )}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] shrink-0 ${
                            h.status === 'VERIFIED' || h.status === 'CLOSED'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : h.status === 'DIFFERENCE_FOUND'
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : 'bg-[#E5B86B]/20 text-[#8E6114] dark:text-[#E5B86B]'
                          }`}
                        >
                          {h.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Immutable Collection Ledger */}
            <div className="mi-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-extrabold text-[var(--erp-text)] text-sm">
                    कलेक्शन इतिहास (Immutable Collection Ledger — {myCollectionEntries.length})
                  </h3>
                  <p className="text-[11px] text-[var(--erp-muted)]">
                    एक बार कन्फर्म हुई एंट्री बदली या डिलीट नहीं की जा सकती · त्रुटि होने पर Request Correction का उपयोग करें
                  </p>
                </div>
              </div>

              {myCollectionEntries.length === 0 ? (
                <p className="text-center py-6 text-[var(--erp-muted)]">अभी तक कोई कलेक्शन एंट्री दर्ज नहीं हुई है।</p>
              ) : (
                <>
                  <div className="md:hidden space-y-2.5">
                    {myCollectionEntries.map((c) => (
                      <div key={c.id} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-3.5 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono font-bold text-[var(--erp-text)]">{c.receiptNumber}</div>
                            <div className="font-bold text-[var(--erp-text)]">{c.retailerName}</div>
                            <div className="text-[11px] text-[var(--erp-muted)]">{c.village} · {c.mode}</div>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <div className="font-black text-emerald-700 dark:text-emerald-300 text-sm">₹{c.amount.toLocaleString('en-IN')}</div>
                            <span className={`inline-block px-2 py-0.5 rounded font-bold text-[10px] ${
                              c.verificationStatus === 'VERIFIED'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : c.verificationStatus === 'REJECTED' || c.verificationStatus === 'REVERSED'
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                : 'bg-[#E5B86B]/20 text-[#8E6114] dark:text-[#E5B86B]'
                            }`}>
                              {c.verificationStatus}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--erp-muted)] pt-1.5 border-t border-[var(--erp-border)]">
                          <span className="font-mono">{new Date(c.serverTimestamp || c.collectedAt).toLocaleDateString('en-IN')}</span>
                          {c.verificationStatus !== 'REVERSED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setCorrTargetEntry(c);
                                setCorrField('amount');
                                setCorrNewValue(String(c.amount));
                                setCorrReason('');
                              }}
                              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#E5B86B]/40 bg-[#E5B86B]/18 text-[#8E6114] dark:text-[#E5B86B] font-bold text-[11px] cursor-pointer"
                            >
                              Request Correction
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block erp-table-wrap">
                    <table className="mi-table">
                    <thead>
                      <tr>
                        <th>रसीद / समय</th>
                        <th>दुकान व गाँव</th>
                        <th>Invoice</th>
                        <th>Mode & Ref</th>
                        <th className="text-right">राशि (₹)</th>
                        <th>Verification / Handover</th>
                        <th className="text-right">Correction</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myCollectionEntries.map((c) => (
                        <tr key={c.id}>
                          <td className="font-mono">
                            <div className="font-bold text-[var(--erp-text)]">{c.receiptNumber}</div>
                            <div className="text-[10px] text-[var(--erp-muted)]">{new Date(c.serverTimestamp || c.collectedAt).toLocaleString()}</div>
                          </td>
                          <td>
                            <div className="font-bold text-[var(--erp-text)]">{c.retailerName}</div>
                            <div className="text-[10px] text-[var(--erp-muted)]">{c.village}</div>
                          </td>
                          <td className="font-mono text-[var(--erp-text)]">{c.invoiceNumber || '-'}</td>
                          <td>
                            <span className="font-bold text-[var(--erp-text)]">{c.mode}</span>
                            {c.utrRef && <div className="font-mono text-[10px] text-[#0F8C84] dark:text-[#7EE6DE]">UTR: {c.utrRef}</div>}
                            {c.chequeNumber && (
                              <div className="font-mono text-[10px] text-[#8E6114] dark:text-[#E5B86B]">
                                Chq: {c.chequeNumber} ({c.chequeStatus || 'PENDING'})
                              </div>
                            )}
                          </td>
                          <td className="text-right font-mono font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
                            ₹{c.amount.toLocaleString('en-IN')}
                          </td>
                          <td>
                            <span
                              className={`inline-block px-2 py-0.5 rounded font-bold text-[10px] ${
                                c.verificationStatus === 'VERIFIED'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : c.verificationStatus === 'REJECTED' || c.verificationStatus === 'REVERSED'
                                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                  : 'bg-[#E5B86B]/20 text-[#8E6114] dark:text-[#E5B86B]'
                              }`}
                            >
                              {c.verificationStatus}
                            </span>
                            {c.mode === 'CASH' && (
                              <div className="text-[10px] text-[var(--erp-muted)] mt-0.5">Handover: {c.handoverStatus}</div>
                            )}
                            {c.busyReconciled && (
                              <div className="text-[10px] text-[#0F8C84] dark:text-[#7EE6DE] font-mono">BUSY: {c.busyVoucherRef}</div>
                            )}
                          </td>
                          <td className="text-right">
                            <div className="inline-flex items-center gap-1.5 justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  const match = payments.find((p) => p.receiptNumber === c.receiptNumber || p.id === `pay-${c.id}`);
                                  if (match) {
                                    setActiveReceiptModalPayment(match);
                                  } else {
                                    setActiveReceiptModalPayment({
                                      id: c.id,
                                      receiptNumber: c.finalReceiptNumber || c.receiptNumber,
                                      retailerId: c.retailerId,
                                      retailerName: c.retailerName,
                                      village: c.village,
                                      collectorId: c.salesmanId,
                                      collectorName: c.salesmanName,
                                      collectedByRole: 'SALESMAN',
                                      amount: c.amount,
                                      mode: c.mode,
                                      upiTxnId: c.utrRef,
                                      chequeNumber: c.chequeNumber,
                                      chequeBank: c.chequeBank,
                                      orderId: c.orderId,
                                      invoiceNumber: c.invoiceNumber,
                                      allocatedInvoices: c.allocatedInvoices,
                                      receiptSourceType: c.receiptSourceType,
                                      hardReceiptNumber: c.hardReceiptNumber,
                                      receiptBookNumber: c.receiptBookNumber,
                                      systemCollectionReceiptNumber: c.systemCollectionReceiptNumber,
                                      submittedFromAlternatePhone: c.submittedFromAlternatePhone,
                                      payerName: c.payerName,
                                      payerPhone: c.payerPhone,
                                      status: c.verificationStatus === 'VERIFIED' ? 'VERIFIED' : c.verificationStatus === 'REJECTED' ? 'REJECTED' : 'PENDING_APPROVAL',
                                      verificationStatus: c.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'PENDING_CLOSING',
                                      timestamp: c.collectedAt,
                                    } as import('../../types').PaymentCollection);
                                  }
                                }}
                                className="mi-btn-outline px-2 py-1 text-[11px] whitespace-nowrap"
                              >
                                Receipt PDF
                              </button>
                              {c.verificationStatus !== 'REVERSED' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCorrTargetEntry(c);
                                    setCorrField('amount');
                                    setCorrNewValue(String(c.amount));
                                    setCorrReason('');
                                  }}
                                  className="px-2.5 py-1 rounded-lg border border-[#E5B86B]/40 bg-[#E5B86B]/18 text-[#8E6114] dark:text-[#E5B86B] font-bold text-[11px] cursor-pointer whitespace-nowrap"
                                >
                                  Request Correction
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </>
              )}

              {myCollectionCorrections.length > 0 && (
                <div className="pt-3 border-t border-[var(--erp-border)] space-y-1.5">
                  <h4 className="font-bold text-[var(--erp-text)]">My Correction Requests ({myCollectionCorrections.length})</h4>
                  {myCollectionCorrections.map((cr) => (
                    <div key={cr.id} className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex flex-wrap justify-between gap-2 text-[var(--erp-text)]">
                      <span>
                        <strong>{cr.receiptNumber || cr.collectionEntryId}</strong> · {cr.fieldName}: {cr.originalValue} → <strong>{cr.newValue}</strong> ({cr.reason})
                      </span>
                      <span className="font-bold text-[#0F8C84] dark:text-[#7EE6DE]">{cr.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ==================== TAB 5: SALESMAN PROFILE & LOGINS ==================== */}
      {navTab === 'PROFILE' && (
        <div className="space-y-4 text-xs">
          <div className="mi-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--erp-border)] pb-4">
              <div className="flex items-center gap-3.5">
                <SafeImage
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  fallbackText={currentUser.name}
                  className="w-16 h-16 rounded-2xl object-cover ring-1 ring-[var(--erp-border)]"
                />
                <div>
                  <h2 className="font-extrabold text-[var(--erp-text)] text-base">{currentUser.name}</h2>
                  <p className="text-[#0F8C84] dark:text-[#7EE6DE] font-bold">
                    {currentUser.designation || 'Salesman'} ·{' '}
                    <span className="font-mono">{currentUser.employeeId || currentUser.username}</span>
                  </p>
                  <p className="text-[var(--erp-muted)]">
                    Email: {currentUser.email} · Phone: {currentUser.phone}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setProfileEditModalOpen(true)}
                className="mi-btn-secondary min-h-[42px] px-4 py-2 text-xs whitespace-nowrap shrink-0"
              >
                <Edit className="w-4 h-4" />
                <span>प्रोफाइल बदलाव अनुरोध भेजें</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <span className="text-[10px] text-[var(--erp-muted)] block">Aadhaar / PAN (Masked)</span>
                <span className="font-mono font-bold text-[var(--erp-text)]">
                  Aadhaar: {currentUser.aadharCard || '-'} · PAN: {currentUser.panCard || '-'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <span className="text-[10px] text-[var(--erp-muted)] block">Assigned Beat & Villages</span>
                <span className="font-bold text-[var(--erp-text)]">
                  {(currentUser.assignedVillages || []).join(', ') || '-'}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <span className="text-[10px] text-[var(--erp-muted)] block">Status & Login</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-300">
                  {currentUser.employmentStatus || 'ACTIVE'} ({(currentUser.allowedLoginMethods || ['PASSWORD', 'EMAIL_OTP']).join(' / ')})
                </span>
              </div>
            </div>

            {currentUser.pendingProfileEdit && (
              <div className="p-3 rounded-xl bg-[#E5B86B]/16 border border-[#E5B86B]/40 text-[#8E6114] dark:text-[#E5B86B] font-bold">
                प्रोफाइल संशोधन अनुरोध एडमिन स्वीकृति के लिए लंबित है ({currentUser.pendingProfileEdit.reason})
              </div>
            )}
          </div>

          {/* Company & Office Support Contacts (Centralized Admin Settings) */}
          <div className="mi-card p-5 space-y-3">
            <h3 className="font-extrabold text-[var(--erp-text)] text-sm flex items-center gap-1.5">
              <Phone className="w-4 h-4 text-[#13A89E]" />
              <span>कंपनी व ऑफिस सपोर्ट संपर्क (Office & Support Contacts)</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(contactSettings.salesmanVisibleFields || []).includes('companyPhone') && contactSettings.companyPhone && (
                <a href={`tel:${contactSettings.companyPhone}`} className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex justify-between font-semibold text-[var(--erp-text)]">
                  <span>Company Office</span>
                  <span className="font-mono text-[#0F8C84] dark:text-[#7EE6DE]">{contactSettings.companyPhone}</span>
                </a>
              )}
              {(contactSettings.salesmanVisibleFields || []).includes('orderBookingHelpPhone') && contactSettings.orderBookingHelpPhone && (
                <a href={`tel:${contactSettings.orderBookingHelpPhone}`} className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex justify-between font-semibold text-[var(--erp-text)]">
                  <span>Order Desk</span>
                  <span className="font-mono text-[#0F8C84] dark:text-[#7EE6DE]">{contactSettings.orderBookingHelpPhone}</span>
                </a>
              )}
              {(contactSettings.salesmanVisibleFields || []).includes('paymentSupportPhone') && contactSettings.paymentSupportPhone && (
                <a href={`tel:${contactSettings.paymentSupportPhone}`} className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex justify-between font-semibold text-[var(--erp-text)]">
                  <span>Payment / Accounts</span>
                  <span className="font-mono text-[#0F8C84] dark:text-[#7EE6DE]">{contactSettings.paymentSupportPhone}</span>
                </a>
              )}
              {(contactSettings.salesmanVisibleFields || []).includes('whatsappNumber') && contactSettings.whatsappNumber && (
                <a
                  href={`https://wa.me/${contactSettings.whatsappButtonNumber.replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex justify-between font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  <span>WhatsApp Desk</span>
                  <span className="font-mono">{contactSettings.whatsappNumber}</span>
                </a>
              )}
            </div>
            {(contactSettings.salesmanVisibleFields || []).includes('officeAddress') && (
              <p className="text-[var(--erp-muted)]">
                Address: <strong className="text-[var(--erp-text)]">{contactSettings.officeAddressHi || contactSettings.officeAddress}</strong> · Hours: {contactSettings.businessHours}
              </p>
            )}
          </div>

          <div className="mi-card p-5 space-y-3">
            <h3 className="font-extrabold text-[var(--erp-text)] text-sm flex items-center gap-1.5">
              <MonitorSmartphone className="w-4 h-4 text-[#13A89E]" />
              <span>मेरा लॉगिन इतिहास (Device & Session History)</span>
            </h3>
            <div className="space-y-1.5">
              {(currentUser.loginHistory || []).map((log, idx) => (
                <div
                  key={`${log.timestamp}-${idx}`}
                  className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex justify-between text-[var(--erp-text)]"
                >
                  <span>
                    <strong>{log.method}</strong> · {log.device}
                  </span>
                  <span className="font-mono text-[var(--erp-muted)]">
                    {new Date(log.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: NEW SHOP REGISTRATION (MANDATORY VILLAGE MASTER) ==================== */}
      {newShopModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] mi-card shadow-2xl flex flex-col overflow-hidden text-xs p-0">
            <div className="bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="font-extrabold text-sm">नई दुकान पंजीकरण — Village Master अनिवार्य (Admin Approval)</h3>
              <button
                type="button"
                onClick={() => setNewShopModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newShopForm.villageId) {
                  showToast('कृपया Village Master सूची से गाँव चुनें।', 'err');
                  return;
                }
                if (!/^\d{6}$/.test(newShopForm.pincode)) {
                  showToast('कृपया 6 अंकों का मान्य PIN Code दर्ज करें।', 'err');
                  return;
                }
                const res = await registerShopkeeper({
                  ...newShopForm,
                  creditLimit: 0,
                  lat: gpsLocation?.lat,
                  lng: gpsLocation?.lng,
                  photoUrl: newShopForm.shopPhoto || undefined,
                  registrationSource: 'SALESMAN',
                });
                if (res.success) {
                  setNewShopModalOpen(false);
                  setNewShopVillageSearch('');
                  showToast(
                    `${newShopForm.shopName} (${res.retailerCode || 'Pending'}) एडमिन / बिलर स्वीकृति के लिए भेजा गया!`
                  );
                } else {
                  showToast(res.error || 'पंजीकरण में त्रुटि', 'err');
                }
              }}
              className="p-5 overflow-y-auto space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="1. दुकान का नाम (Shop Name) *"
                  value={newShopForm.shopName}
                  onChange={(e) => setNewShopForm((f) => ({ ...f, shopName: e.target.value }))}
                  className="mi-input"
                />
                <input
                  type="text"
                  required
                  placeholder="2. मालिक का नाम (Shopkeeper Name) *"
                  value={newShopForm.ownerName}
                  onChange={(e) => setNewShopForm((f) => ({ ...f, ownerName: e.target.value }))}
                  className="mi-input"
                />
                <input
                  type="tel"
                  required
                  maxLength={10}
                  placeholder="3. मोबाइल नंबर (10 अंक) *"
                  value={newShopForm.phone}
                  onChange={(e) =>
                    setNewShopForm((f) => ({ ...f, phone: e.target.value.replace(/\D/g, '') }))
                  }
                  className="mi-input font-mono"
                />
                <input
                  type="tel"
                  maxLength={10}
                  placeholder="4. वैकल्पिक मोबाइल / WhatsApp (Alternate)"
                  value={newShopForm.alternatePhone}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    setNewShopForm((f) => ({ ...f, alternatePhone: digits, whatsappNumber: digits }));
                  }}
                  className="mi-input font-mono"
                />
                <input
                  type="email"
                  placeholder="5. Email (Optional)"
                  value={newShopForm.email}
                  onChange={(e) => setNewShopForm((f) => ({ ...f, email: e.target.value }))}
                  className="mi-input"
                />
                <select
                  value={newShopForm.category}
                  onChange={(e) =>
                    setNewShopForm((f) => ({ ...f, category: e.target.value as CustomerCategory }))
                  }
                  className="mi-input font-bold"
                >
                  <option value="RETAILER">Retailer (किराना दुकान)</option>
                  <option value="WHOLESALER">Wholesaler (थोक विक्रेता)</option>
                  <option value="SUPER_STOCKIST">Super Stockist / Supermarket</option>
                  <option value="OTHER">Halwai / Caterer / Other</option>
                </select>
                <div className="sm:col-span-2 p-3 rounded-xl border border-[#13A89E]/40 bg-[#13A89E]/5 space-y-2">
                  <label className="block font-bold text-[#142B3B] dark:text-white">
                    6. Village Master से गाँव चुनें (Mandatory — नया गाँव केवल Admin/Biller जोड़ सकते हैं) *
                  </label>
                  <input
                    type="text"
                    placeholder="गाँव या PIN कोड टाइप करके फ़िल्टर करें..."
                    value={newShopVillageSearch}
                    onChange={(e) => setNewShopVillageSearch(e.target.value)}
                    className="w-full mi-input"
                  />
                  <select
                    required
                    value={newShopForm.villageId}
                    onChange={(e) => {
                      const v = masterVillagesForForm.find((item) => item.id === e.target.value);
                      if (!v) {
                        setNewShopForm((f) => ({ ...f, villageId: '', village: '' }));
                        return;
                      }
                      setNewShopForm((f) => ({
                        ...f,
                        villageId: v.id,
                        village: v.name,
                        district: v.district || f.district,
                        tehsil: v.tehsil || f.tehsil,
                        pincode: v.pincode || f.pincode,
                        areaId: v.areaId || '',
                        areaName: v.areaName || '',
                      }));
                    }}
                    className="w-full mi-input font-bold"
                  >
                    <option value="">-- Village Master से गाँव चुनें * --</option>
                    {masterVillagesForForm
                      .filter((v) => {
                        const q = newShopVillageSearch.trim().toLowerCase();
                        if (!q) return true;
                        return `${v.name} ${v.pincode || ''} ${v.district || ''} ${v.tehsil || ''}`.toLowerCase().includes(q);
                      })
                      .map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} {v.pincode ? `· PIN ${v.pincode}` : ''} {v.tehsil ? `(${v.tehsil})` : ''}
                        </option>
                      ))}
                  </select>
                </div>
                <input
                  type="text"
                  required
                  maxLength={6}
                  placeholder="7. PIN Code (6 अंक) *"
                  value={newShopForm.pincode}
                  onChange={(e) =>
                    setNewShopForm((f) => ({ ...f, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) }))
                  }
                  className="mi-input font-mono"
                />
                <input
                  type="text"
                  placeholder="8. जिला (District)"
                  value={newShopForm.district}
                  onChange={(e) => setNewShopForm((f) => ({ ...f, district: e.target.value }))}
                  className="mi-input"
                />
                <input
                  type="text"
                  placeholder="9. तहसील / Town (Tehsil)"
                  value={newShopForm.tehsil}
                  onChange={(e) => setNewShopForm((f) => ({ ...f, tehsil: e.target.value }))}
                  className="mi-input"
                />
                <input
                  type="text"
                  placeholder="10. GST नंबर (Optional)"
                  value={newShopForm.gstNumber}
                  onChange={(e) => setNewShopForm((f) => ({ ...f, gstNumber: e.target.value.toUpperCase() }))}
                  className="mi-input font-mono"
                />
                <input
                  type="text"
                  required
                  placeholder="11. पूरा दुकान पता (Full Shop Address) *"
                  value={newShopForm.address}
                  onChange={(e) => setNewShopForm((f) => ({ ...f, address: e.target.value }))}
                  className="mi-input sm:col-span-2"
                />
                <input
                  type="text"
                  placeholder="12. Remarks / Notes (Optional)"
                  value={newShopForm.notes}
                  onChange={(e) => setNewShopForm((f) => ({ ...f, notes: e.target.value }))}
                  className="mi-input sm:col-span-2"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShopPhotoCaptureOpen(true)}
                  className="mi-btn-outline px-3 py-2 text-xs"
                >
                  <Camera className="w-4 h-4" />
                  <span>{newShopForm.shopPhoto ? 'दुकान फोटो संलग्न ✓' : 'दुकान की फोटो लें'}</span>
                </button>
                <span className="text-[11px] text-[var(--erp-muted)]">
                  {gpsLocation
                    ? `GPS: ${gpsLocation.lat.toFixed(4)}, ${gpsLocation.lng.toFixed(4)}`
                    : 'GPS: Enable Duty / Sync GPS to capture live coords'}
                </span>
              </div>

              <button
                type="submit"
                className="mi-btn-primary w-full min-h-[44px] py-2.5 text-xs"
              >
                पंजीकरण सबमिट करें (Admin / Biller Approval Required)
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL: DAY CLOSING (PART 15) ==================== */}
      {closingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg mi-card shadow-2xl overflow-hidden text-xs p-0">
            <div className="bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="font-extrabold text-sm">
                दिन का समापन रिपोर्ट (Day Closing Handover)
              </h3>
              <button
                type="button"
                onClick={() => setClosingModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-[var(--erp-surface-2)] border border-[var(--erp-border)] p-3 rounded-xl font-mono tabular-nums">
                <div>
                  <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Visited / Total</span>
                  <span className="font-bold text-[var(--erp-text)]">
                    {todayVisitedShopIds.size} / {myAssignedRetailers.length}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Orders / Sales</span>
                  <span className="font-bold text-[#0F8C84] dark:text-[#7EE6DE]">
                    {todayOrders.length} · ₹{todaySalesVal.toLocaleString('en-IN')}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Cash / UPI / Cheque</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-300">
                    ₹{cashCollectedToday} / ₹{upiCollectedToday} / ₹{chequeCollectedToday}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Pending Payments</span>
                  <span className="font-bold text-[var(--erp-text)]">{pendingApprovalPaymentsCount}</span>
                </div>
                <div>
                  <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Follow-ups Pending</span>
                  <span className="font-bold text-[var(--erp-text)]">{pendingFollowUps.length}</span>
                </div>
                <div>
                  <span className="text-[10px] font-sans text-[var(--erp-muted)] block">New Shops</span>
                  <span className="font-bold text-[var(--erp-text)]">{newShopsCount}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-muted)] mb-1">कुल KM यात्रा</label>
                  <input
                    type="number"
                    value={closingKm}
                    onChange={(e) => setClosingKm(Number(e.target.value))}
                    className="mi-input font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-muted)] mb-1">समापन नोट्स</label>
                  <input
                    type="text"
                    value={closingNotes}
                    onChange={(e) => setClosingNotes(e.target.value)}
                    placeholder="आज का बाजार अपडेट..."
                    className="mi-input"
                  />
                </div>
              </div>

              {myAssignedRetailers.length > todayVisitedShopIds.size && (
                <div className="p-3 rounded-xl bg-[#E5B86B]/16 border border-[#E5B86B]/40 text-[#8E6114] dark:text-[#E5B86B] space-y-2">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      असाइंड मार्केट प्लान में {myAssignedRetailers.length - todayVisitedShopIds.size} दुकानें अभी भी Unvisited हैं। डे क्लोज़िंग के लिए कारण व अगली फॉलो-अप तारीख अनिवार्य है:
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={unvisitedReason}
                      onChange={(e) => setUnvisitedReason(e.target.value)}
                      placeholder="Unvisited reason *..."
                      className="mi-input"
                    />
                    <input
                      type="date"
                      value={nextFollowUpDate}
                      onChange={(e) => setNextFollowUpDate(e.target.value)}
                      className="mi-input font-mono"
                    />
                  </div>
                </div>
              )}

              {closingError && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-700 dark:text-rose-300 font-bold">
                  {closingError}
                </div>
              )}

              <button
                type="button"
                onClick={async () => {
                  const pendingShopsCount = Math.max(0, myAssignedRetailers.length - todayVisitedShopIds.size);
                  if (pendingShopsCount > 0 && (!unvisitedReason.trim() || !nextFollowUpDate)) {
                    setClosingError('बकाया दुकानों के लिए Unvisited Reason और Next Follow-Up Date दर्ज करें।');
                    return;
                  }
                  setClosingError(null);
                  try {
                    await submitDayClosing({
                      date: todayIso,
                      salesmanId: currentUser.id,
                      salesmanName: currentUser.name,
                      beatId: currentUser.assignedBeat || beats[0]?.id || 'beat-1',
                      beatName:
                        beats.find((b) => b.id === currentUser.assignedBeat)?.name || 'Assigned Route',
                      totalAssignedShops: myAssignedRetailers.length,
                      visitedShops: todayVisitedShopIds.size,
                      ordersCount: todayOrders.length,
                      totalOrderValue: todaySalesVal,
                      cashCollected: cashCollectedToday,
                      upiCollected: upiCollectedToday,
                      chequeCollected: chequeCollectedToday,
                      totalCollected: cashCollectedToday + upiCollectedToday + chequeCollectedToday,
                      nilVisitsCount: nilVisits.filter((n) => n.salesmanId === currentUser.id).length,
                      pendingPaymentsCount: pendingApprovalPaymentsCount,
                      newRetailersCount: newShopsCount,
                      followUpsPendingCount: pendingFollowUps.length,
                      dailyExpensesTotal: myExpenses.reduce((s, e) => s + e.amount, 0),
                      kmTravelled: closingKm,
                      notes: closingNotes,
                      unvisitedReason: unvisitedReason.trim() || undefined,
                      nextFollowUpDate: nextFollowUpDate || undefined,
                    } as any);
                    setClosingModalOpen(false);
                    showToast('डे क्लोजिंग रिपोर्ट सफलतापूर्वक एडमिन को सबमिट हो गई!');
                  } catch (err: any) {
                    setClosingError(err?.message || 'Day closing submit failed');
                  }
                }}
                className="mi-btn-primary w-full min-h-[44px] py-2.5 text-xs"
              >
                Day Closing सबमिट करें
              </button>
            </div>
          </div>
        </div>
      )}

      {editOrderTarget && (
        <OrderEditBeforeLockModal
          order={editOrderTarget}
          products={products}
          onClose={() => setEditOrderTarget(null)}
          onSaveEdit={editLockedOrder}
        />
      )}

      {/* ==================== MODAL: FUEL / TRAVEL EXPENSE ==================== */}
      {expenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await submitExpense({
                userId: currentUser.id,
                userName: currentUser.name,
                userRole: 'SALESMAN',
                date: todayIso,
                category: expenseForm.category,
                kmDriven: expenseForm.kmDriven,
                amount: expenseForm.amount,
                description: expenseForm.description || 'Field Route Travel Expense',
              });
              setExpenseModalOpen(false);
              showToast('फ्यूल/यात्रा खर्च एडमिन स्वीकृति हेतु दर्ज हुआ!');
            }}
            className="w-full max-w-md mi-card shadow-2xl overflow-hidden text-xs p-0"
          >
            <div className="bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="font-extrabold text-sm">फ्यूल व यात्रा खर्च दर्ज करें</h3>
              <button
                type="button"
                onClick={() => setExpenseModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  required
                  placeholder="KM चले"
                  value={expenseForm.kmDriven}
                  onChange={(e) => setExpenseForm((f) => ({ ...f, kmDriven: Number(e.target.value) }))}
                  className="mi-input font-mono tabular-nums"
                />
                <input
                  type="number"
                  required
                  placeholder="खर्च राशि (₹)"
                  value={expenseForm.amount}
                  onChange={(e) => setExpenseForm((f) => ({ ...f, amount: Number(e.target.value) }))}
                  className="mi-input font-mono tabular-nums"
                />
              </div>
              <input
                type="text"
                placeholder="विवरण (रूट / बाइक खर्च)..."
                value={expenseForm.description}
                onChange={(e) => setExpenseForm((f) => ({ ...f, description: e.target.value }))}
                className="mi-input"
              />
              <button
                type="submit"
                className="mi-btn-primary w-full min-h-[44px] py-2 text-xs"
              >
                खर्च सबमिट करें
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== MODAL: MISSED VISIT LOGGER ==================== */}
      {missedTargetShop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md mi-card shadow-2xl overflow-hidden text-xs p-0">
            <div className="bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="font-extrabold text-sm">
                छूटी विज़िट (Missed Visit) — {missedTargetShop.shopName}
              </h3>
              <button
                type="button"
                onClick={() => setMissedTargetShop(null)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <select
                value={missedReason}
                onChange={(e) => setMissedReason(e.target.value as MissedVisitReason)}
                className="mi-input font-bold"
              >
                <option value="TIME_SHORTAGE">Time Shortage</option>
                <option value="ROUTE_CHANGE">Route Change</option>
                <option value="SHOP_NOT_REACHABLE">Shop Not Reachable</option>
                <option value="HOLIDAY">Holiday / Bandh</option>
                <option value="OTHER">Other</option>
              </select>
              <input
                type="text"
                value={missedNote}
                onChange={(e) => setMissedNote(e.target.value)}
                placeholder="टिप्पणी (Optional)..."
                className="mi-input"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMissedTargetShop(null)}
                  className="mi-btn-outline px-4 py-2 text-xs"
                >
                  रद्द
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await recordMissedVisit({
                      retailerId: missedTargetShop.id,
                      retailerName: missedTargetShop.shopName,
                      village: missedTargetShop.village,
                      date: todayIso,
                      reason: missedReason,
                      notes: missedNote,
                    });
                    setMissedTargetShop(null);
                    setMissedNote('');
                    showToast('छूटी हुई विज़िट का कारण सुरक्षित हुआ');
                  }}
                  className="mi-btn-danger px-4 py-2 text-xs"
                >
                  सेव करें
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: COMPLETE FOLLOW-UP ==================== */}
      {compFollowId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md mi-card shadow-2xl overflow-hidden text-xs p-0">
            <div className="bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="font-extrabold text-sm">फॉलो-अप परिणाम व रिशेड्यूल</h3>
              <button
                type="button"
                onClick={() => setCompFollowId(null)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <select
                value={compResult}
                onChange={(e) => setCompResult(e.target.value as FollowUpCompletionResult)}
                className="mi-input font-bold"
              >
                <option value="ORDER_RECEIVED">Order Received</option>
                <option value="CALL_AGAIN">Call Again</option>
                <option value="CUSTOMER_NOT_RESPONDING">Customer Not Responding</option>
                <option value="ORDER_REFUSED">Order Refused</option>
                <option value="VISIT_REQUIRED">Visit Required</option>
                <option value="RESCHEDULED">Rescheduled</option>
              </select>
              <input
                type="text"
                value={compNote}
                onChange={(e) => setCompNote(e.target.value)}
                placeholder="बातचीत का विवरण..."
                className="mi-input"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={compNextDate}
                  onChange={(e) => setCompNextDate(e.target.value)}
                  className="mi-input"
                />
                <select
                  value={compNextMethod}
                  onChange={(e) => setCompNextMethod(e.target.value as FollowUpMethod)}
                  className="mi-input font-bold"
                >
                  <option value="PHONE_CALL">Phone Call</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="PHYSICAL_VISIT">Shop Revisit</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCompFollowId(null)}
                  className="mi-btn-outline px-4 py-2 text-xs"
                >
                  रद्द
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await completeFollowUp(compFollowId, {
                      completionResult: compResult,
                      completionNote: compNote,
                      nextFollowUpDate: compNextDate || undefined,
                      nextMethod: compNextMethod,
                    });
                    setCompFollowId(null);
                    setCompNote('');
                    setCompNextDate('');
                    showToast('फॉलो-अप परिणाम सुरक्षित किया गया');
                  }}
                  className="mi-btn-primary px-4 py-2 text-xs"
                >
                  सेव करें
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: DELETE FOLLOW-UP WITH MANDATORY REASON ==================== */}
      {delFollowId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md mi-card shadow-2xl overflow-hidden text-xs p-0">
            <div className="bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="font-extrabold text-sm">फॉलो-अप रद्द करें (Mandatory Reason)</h3>
              <button
                type="button"
                onClick={() => {
                  setDelFollowId(null);
                  setDelReason('');
                }}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <input
                type="text"
                required
                value={delReason}
                onChange={(e) => setDelReason(e.target.value)}
                placeholder="रद्द करने का कारण लिखें (अनिवार्य)..."
                className="mi-input"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDelFollowId(null);
                    setDelReason('');
                  }}
                  className="mi-btn-outline px-4 py-2 text-xs"
                >
                  वापस
                </button>
                <button
                  type="button"
                  disabled={!delReason.trim()}
                  onClick={async () => {
                    const res = await deleteFollowUp(delFollowId, delReason.trim());
                    if (res.success) {
                      setDelFollowId(null);
                      setDelReason('');
                      showToast('फॉलो-अप कारण के साथ बंद कर दिया गया');
                    } else {
                      showToast(res.error || 'त्रुटि', 'err');
                    }
                  }}
                  className="mi-btn-danger px-4 py-2 text-xs disabled:opacity-50"
                >
                  कन्फर्म करें
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: REQUEST PROFILE EDIT (ADMIN APPROVAL) ==================== */}
      {profileEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md mi-card shadow-2xl overflow-hidden text-xs p-0">
            <div className="bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="font-extrabold text-sm">
                व्यक्तिगत प्रोफाइल बदलाव अनुरोध (Admin Approval Required)
              </h3>
              <button
                type="button"
                onClick={() => setProfileEditModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <input
                type="tel"
                placeholder="नया मोबाइल नंबर"
                value={profileEditForm.phone}
                onChange={(e) => setProfileEditForm((p) => ({ ...p, phone: e.target.value }))}
                className="mi-input font-mono"
              />
              <input
                type="text"
                placeholder="नया पता"
                value={profileEditForm.address}
                onChange={(e) => setProfileEditForm((p) => ({ ...p, address: e.target.value }))}
                className="mi-input"
              />
              <input
                type="text"
                required
                placeholder="बदलाव का कारण *"
                value={profileEditForm.reason}
                onChange={(e) => setProfileEditForm((p) => ({ ...p, reason: e.target.value }))}
                className="mi-input"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setProfileEditModalOpen(false)}
                  className="mi-btn-outline px-4 py-2 text-xs"
                >
                  रद्द
                </button>
                <button
                  type="button"
                  disabled={!profileEditForm.reason.trim()}
                  onClick={async () => {
                    const res = await updateSalesmanProfile(currentUser.id, profileEditForm);
                    if (res.success) {
                      setProfileEditModalOpen(false);
                      showToast('प्रोफाइल संशोधन अनुरोध एडमिन को भेजा गया!');
                    } else {
                      showToast(res.error || 'अनुरोध असफल', 'err');
                    }
                  }}
                  className="mi-btn-primary px-4 py-2 text-xs disabled:opacity-50"
                >
                  एडमिन को भेजें
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: COLLECTION CORRECTION REQUEST ==================== */}
      {corrTargetEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!corrReason.trim() || !corrNewValue.trim()) return;
              setCorrSubmitting(true);
              const res = await requestCollectionCorrection('SALESMAN', corrTargetEntry.id, {
                fieldName: corrField,
                newValue: corrNewValue.trim(),
                reason: corrReason.trim(),
              });
              setCorrSubmitting(false);
              if (!res.success) {
                showToast(res.error || 'Correction request failed', 'err');
                return;
              }
              showToast('कलेक्शन संशोधन अनुरोध Biller/Admin स्वीकृति के लिए भेज दिया गया!');
              setCorrTargetEntry(null);
            }}
            className="w-full max-w-md mi-card shadow-2xl overflow-hidden text-xs p-0"
          >
            <div className="bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white px-5 py-4 flex items-center justify-between">
              <h3 className="font-extrabold text-sm">
                कलेक्शन सुधार अनुरोध — {corrTargetEntry.receiptNumber}
              </h3>
              <button
                type="button"
                onClick={() => setCorrTargetEntry(null)}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-[11px] text-[var(--erp-muted)]">
                {corrTargetEntry.retailerName} · Current: ₹{corrTargetEntry.amount.toLocaleString('en-IN')} ({corrTargetEntry.mode})
              </p>
              <div>
                <label className="block font-bold text-[var(--erp-muted)] mb-1">Field to Correct *</label>
                <select
                  value={corrField}
                  onChange={(e) => setCorrField(e.target.value as typeof corrField)}
                  className="mi-input font-bold"
                >
                  <option value="amount">Amount (₹)</option>
                  <option value="mode">Payment Mode</option>
                  <option value="utrRef">UTR / Transaction Reference</option>
                  <option value="invoiceNumber">Invoice Number</option>
                  <option value="remarks">Remarks</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-muted)] mb-1">Proposed New Value *</label>
                <input
                  type="text"
                  required
                  value={corrNewValue}
                  onChange={(e) => setCorrNewValue(e.target.value)}
                  className="mi-input font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-muted)] mb-1">Mandatory Reason *</label>
                <textarea
                  rows={2}
                  required
                  value={corrReason}
                  onChange={(e) => setCorrReason(e.target.value)}
                  placeholder="सुधार का स्पष्ट कारण लिखें..."
                  className="mi-input"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCorrTargetEntry(null)}
                  className="mi-btn-outline px-4 py-2 text-xs"
                >
                  रद्द
                </button>
                <button
                  type="submit"
                  disabled={corrSubmitting}
                  className="px-4 py-2 rounded-xl bg-[#E5B86B] text-[#142B3B] font-bold hover:brightness-95 disabled:opacity-50 cursor-pointer"
                >
                  {corrSubmitting ? 'Sending...' : 'अनुरोध भेजें'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Photo Capture Modal for Collection Proof */}
      <PhotoCaptureModal
        isOpen={colProofCaptureOpen}
        title="पेमेंट प्रूफ / स्क्रीनशॉट फोटो"
        subtitle="दुकानदार रसीद या UPI भुगतान स्क्रीनशॉट कैप्चर करें"
        onClose={() => setColProofCaptureOpen(false)}
        onCapture={(url) => {
          setColProofUrl(url);
          setColProofCaptureOpen(false);
          showToast('पेमेंट प्रूफ संलग्न!');
        }}
      />

      {/* Photo Capture Modal for Hard Copy Receipt Book */}
      <PhotoCaptureModal
        isOpen={colHardPhotoCaptureOpen}
        title="हार्ड कॉपी रसीद बुक फोटो"
        subtitle="दुकानदार को दी गई हाथ की रसीद का स्पष्ट फोटो कैप्चर करें"
        onClose={() => setColHardPhotoCaptureOpen(false)}
        onCapture={(url) => {
          setColHardReceiptPhotoUrl(url);
          setColHardPhotoCaptureOpen(false);
          showToast('Hard Copy रसीद फोटो संलग्न!');
        }}
      />

      {activeReceiptModalPayment && (
        <PaymentReceiptModal
          payment={activeReceiptModalPayment}
          retailer={retailers.find((r) => r.id === activeReceiptModalPayment.retailerId)}
          onClose={() => setActiveReceiptModalPayment(null)}
        />
      )}

      {/* Photo Capture Modal for New Shop Registration */}
      <PhotoCaptureModal
        isOpen={shopPhotoCaptureOpen}
        title="नई दुकान फ्रंट फोटो"
        subtitle={newShopForm.shopName || 'New Retailer'}
        onClose={() => setShopPhotoCaptureOpen(false)}
        onCapture={(url) => {
          setNewShopForm((f) => ({ ...f, shopPhoto: url }));
          setShopPhotoCaptureOpen(false);
        }}
      />

      {/* Read-Only Handwritten Photo Order Viewer */}
      {viewingPhotoOrder && (
        <PhotoOrderViewerModal
          order={viewingPhotoOrder}
          onClose={() => setViewingPhotoOrder(null)}
        />
      )}

      {/* Shop Visit Status Action Modal (Part 2: Complete / No Order / Shop Closed / Not Available / Reschedule / Follow-up) */}
      {visitActionShop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/70 backdrop-blur-xs p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setVisitActionSaving(true);
              const res = await recordShopVisitAction({
                retailerId: visitActionShop.id,
                action: visitActionType,
                remarks: visitActionRemarks.trim() || undefined,
                followUpDate:
                  visitActionType === 'RESCHEDULE_VISIT' || visitActionType === 'FOLLOW_UP'
                    ? visitActionFollowDate
                    : undefined,
                lat: gpsLocation?.lat,
                lng: gpsLocation?.lng,
              });
              setVisitActionSaving(false);
              if (res.success) {
                showToast(`${visitActionShop.shopName}: ${visitActionType.replace(/_/g, ' ')} saved!`);
                setVisitActionShop(null);
              } else {
                showToast(res.error || 'Could not record visit', 'err');
              }
            }}
            className="w-full max-w-md bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-3 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2">
              <h3 className="font-bold text-sm">Log Shop Visit Status — {visitActionShop.shopName}</h3>
              <button type="button" onClick={() => setVisitActionShop(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-bold mb-1">Visit Action / Outcome *</label>
              <select
                value={visitActionType}
                onChange={(e) => setVisitActionType(e.target.value as typeof visitActionType)}
                className="mi-input w-full font-bold"
              >
                <option value="COMPLETE_VISIT">Complete Visit (Visited)</option>
                <option value="NO_ORDER">Mark No Order</option>
                <option value="SHOP_CLOSED">Mark Shop Closed</option>
                <option value="SHOPKEEPER_NOT_AVAILABLE">Mark Shopkeeper Not Available</option>
                <option value="RESCHEDULE_VISIT">Reschedule Visit</option>
                <option value="FOLLOW_UP">Create Follow-up</option>
              </select>
            </div>
            {(visitActionType === 'RESCHEDULE_VISIT' || visitActionType === 'FOLLOW_UP') && (
              <div>
                <label className="block font-bold mb-1">Next Follow-up / Reschedule Date *</label>
                <input
                  type="date"
                  required
                  value={visitActionFollowDate}
                  onChange={(e) => setVisitActionFollowDate(e.target.value)}
                  className="mi-input w-full"
                />
              </div>
            )}
            <div>
              <label className="block font-bold mb-1">Remarks</label>
              <textarea
                rows={2}
                value={visitActionRemarks}
                onChange={(e) => setVisitActionRemarks(e.target.value)}
                placeholder="Shop feedback, stock status or closing notes..."
                className="mi-input w-full"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setVisitActionShop(null)} className="mi-btn-outline px-4 py-2">
                Cancel
              </button>
              <button type="submit" disabled={visitActionSaving} className="mi-btn-primary px-4 py-2">
                {visitActionSaving ? 'Saving...' : 'Save Visit Status'}
              </button>
            </div>
          </form>
        </div>
      )}
      </div>
      <CatalogueViewerModal
        isOpen={catalogueModalOpen}
        onClose={() => setCatalogueModalOpen(false)}
        catalogues={accessibleCatalogues}
        initialCatalogueId={catalogueInitialId}
        language={language}
      />
    </RoleSidebarLayout>
  );
};
