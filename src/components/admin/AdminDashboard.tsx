import React, { useEffect, useMemo, useState } from 'react';
import {
  Package,
  Users,
  Truck,
  AlertTriangle,
  MapPin,
  Sparkles,
  Store,
  ShieldCheck,
  Save,
  FileText,
  History,
  Globe,
  Lock,
  Search,
  CheckCircle2,
  XCircle,
  Menu,
  X,
  ShoppingCart,
  WalletCards,
  BarChart3,
  RotateCcw,
  Sliders,
  LayoutDashboard,
  Bell,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  IndianRupee,
  Camera,
  Settings,
  Activity,
  MessageSquare,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Order, PaymentCollection, PermissionModule, UserRole } from '../../types';
import { hasClientModulePermission } from '../../utils/rbac';
import { InvoiceViewModal } from '../common/InvoiceViewModal';
import { SafeImage } from '../common/SafeImage';
import {
  SparkKpiCard,
  OrderTrendSvgChart,
  OrderStatusDonutChart,
  PhotoVsManualChart,
} from '../common/ErpCharts';
import { AdminRetailersTab } from './AdminRetailersTab';
import { AdminProductsTab } from './AdminProductsTab';
import { AdminStaffTab } from './AdminStaffTab';
import { AdminBeatsTab } from './AdminBeatsTab';
import { AdminSchemesTab } from './AdminSchemesTab';
import { AdminOrdersTab } from './AdminOrdersTab';
import { AdminLiveOperationsTab } from './AdminLiveOperationsTab';
import { AdminOutstandingAgingTab } from './AdminOutstandingAgingTab';
import { AdminFrontPageCmsTab } from './AdminFrontPageCmsTab';
import { AdminAuditHistoryTab } from './AdminAuditHistoryTab';
import { AdminMasterRolesTab } from './AdminMasterRolesTab';
import { AdminApprovalsTab } from './AdminApprovalsTab';
import { AdminRightsTab } from './AdminRightsTab';
import { AdminRolePermissionsTab } from './AdminRolePermissionsTab';
import { AdminComplaintsTab } from './AdminComplaintsTab';
import { AdminPurchaseTab } from './AdminPurchaseTab';
import { AdminInventoryTab } from './AdminInventoryTab';
import { AdminManufacturingTab } from './AdminManufacturingTab';
import { AdminHrExpensesTab } from './AdminHrExpensesTab';
import { AdminReportsTab } from './AdminReportsTab';
import { BillerDailyClosingPanel } from '../biller/BillerDailyClosingPanel';
import { AdminSalesmanManagementTab } from './AdminSalesmanManagementTab';
import { AdminAttendanceTab } from './AdminAttendanceTab';
import { AdminLeaveHolidayTab } from './AdminLeaveHolidayTab';
import { AdminPayrollTab } from './AdminPayrollTab';
import { AdminGlobalSettingsTab } from './AdminGlobalSettingsTab';
import { AdminUsersDirectoryTab } from './AdminUsersDirectoryTab';
import { AdminGranularPermissionsTab } from './AdminGranularPermissionsTab';
import { AdminBillingFinanceTab } from './AdminBillingFinanceTab';
import { AdminMonitoringDelayTab } from './AdminMonitoringDelayTab';
import { AdminWarehouseBranchTab } from './AdminWarehouseBranchTab';
import { AdminSystemSecurityTab } from './AdminSystemSecurityTab';
import { AdminNotificationsControlTab } from './AdminNotificationsControlTab';
import { AdminBillerPermissionsTab } from './AdminBillerPermissionsTab';
import { AdminDeliveryControlTab } from './AdminDeliveryControlTab';
import { AdminProductVisibilityTab } from './AdminProductVisibilityTab';
import { AdminSalesCollectionControlTab } from './AdminSalesCollectionControlTab';
import { AdminMenuPermissionsTab } from './AdminMenuPermissionsTab';
import { AdminWorkflowSettingsSections } from './AdminWorkflowSettingsSections';
import { AdminRestrictedCorrectionModal } from './AdminRestrictedCorrectionModal';
import { AdminBankingUpiTab } from './AdminBankingUpiTab';
import { AdminCataloguePdfTab } from './AdminCataloguePdfTab';
import { AccountCenterPanel } from '../common/AccountCenterPanel';
import { AreaBeatVillageManager } from '../common/AreaBeatVillageManager';
import { SalesmanAreaAssignmentManager } from '../common/SalesmanAreaAssignmentManager';
import { DeliveryBoyManagementPanel } from '../common/DeliveryBoyManagementPanel';
import { DeliveryClosingMonitor } from '../common/DeliveryClosingMonitor';
import { GoogleMapLiveTracking } from './GoogleMapLiveTracking';
import { LiveTrackingAndActivityPanel } from '../common/LiveTrackingAndActivityPanel';
import { ShopkeeperKycVerificationPanel } from '../common/ShopkeeperKycVerificationPanel';
import { ShopkeeperAccountLoginManager } from './ShopkeeperAccountLoginManager';
import { PaymentControlCentre } from '../common/PaymentControlCentre';
import { EmployeeKycVerificationPanel } from './EmployeeKycVerificationPanel';
import { generateFeaturesPdf } from '../../utils/generateFeaturesPdf';
import { StockInwardPanel } from '../common/StockInwardPanel';
import { ProfitAndLossPanel } from './ProfitAndLossPanel';
import { BillerDayBookPanel } from '../biller/BillerDayBookPanel';
import { EmployeeCashHandoverCentre } from '../biller/EmployeeCashHandoverCentre';
import { DailyOfficeClosingPanel } from '../biller/DailyOfficeClosingPanel';
import { ReportHistoryPanel } from '../common/ReportHistoryPanel';
import { TeamChatModule } from '../chat/TeamChatModule';
import { DailyPackingReportPanel } from '../packing/DailyPackingReportPanel';
import { DeliveryDailyReportsPanel } from '../reports/DeliveryDailyReportsPanel';

type ControlSectionKey =
  | 'OVERVIEW'
  | 'SEC_1_EMPLOYEES'
  | 'SEC_2_PERMISSIONS'
  | 'SEC_3_ORDERS'
  | 'SEC_4_BILLING_PACKING'
  | 'SEC_5_DELIVERY'
  | 'SEC_6_VILLAGES'
  | 'SEC_LIVE_TRACKING'
  | 'SEC_7_COLLECTIONS'
  | 'SEC_8_EXPENSES'
  | 'SEC_9_SHOPKEEPERS'
  | 'SEC_10_WEBSITE_CMS'
  | 'SEC_11_NOTIFICATIONS'
  | 'SEC_TEAM_CHAT'
  | 'SEC_12_REPORTS'
  | 'SEC_13_SECURITY'
  | 'SEC_14_AUDIT';

interface SubTabDef {
  id: string;
  label: string;
}

interface ControlNavItem {
  key: ControlSectionKey;
  numberLabel: string;
  title: string;
  subtitle: string;
  module: PermissionModule;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
  highlight?: boolean;
  subTabs: SubTabDef[];
}

export const AdminDashboard: React.FC = () => {
  const {
    currentUser,
    effectivePermissions,
    orders,
    payments,
    returns,
    complaints,
    products,
    staffExpenses,
    dayClosings,
    employeeCollectionClosings,
    cashHandoverRecords,
    retailers,
    users,
    beats,
    villages,
    shopVisits,
    paymentReminders,
    schemes,
    packingRequests,
    warehouseDamageReports,
    attendance,
    leaveRequests,
    customerEnquiries,
    auditLogs,
    companySettings,
    profileUpdateRequests,
    schemeTemplates,
    websiteBanners,
    smartNotifications,
    genericApprovalRequests,
    cataloguePdfs,
    verifyDayClosing,
    approvePayment,
    rejectPayment,
    reversePayment,
    updateCompanySettings,
    updateDesignPermissions,
    switchRole,
    chatUnreadCount,
    language,
  } = useApp();

  const [activeSection, setActiveSection] = useState<ControlSectionKey>('OVERVIEW');
  const [subTabBySection, setSubTabBySection] = useState<Record<ControlSectionKey, string>>({
    OVERVIEW: 'DASHBOARD',
    SEC_1_EMPLOYEES: 'DIRECTORY',
    SEC_2_PERMISSIONS: 'MENU_TREE',
    SEC_3_ORDERS: 'ALL_ORDERS',
    SEC_4_BILLING_PACKING: 'PACKING_SETTINGS',
    SEC_5_DELIVERY: 'DELIVERY_SETTINGS',
    SEC_6_VILLAGES: 'VILLAGES_BEATS',
    SEC_LIVE_TRACKING: 'LIVE_ACTIVITY',
    SEC_7_COLLECTIONS: 'BANKING_UPI',
    SEC_8_EXPENSES: 'CENTRAL_APPROVALS',
    SEC_9_SHOPKEEPERS: 'RETAILERS_ALL',
    SEC_10_WEBSITE_CMS: 'CMS_POLICIES',
    SEC_11_NOTIFICATIONS: 'NOTIFICATIONS',
    SEC_TEAM_CHAT: 'TEAM_CHAT',
    SEC_12_REPORTS: 'MASTER_REPORTS',
    SEC_13_SECURITY: 'SECURITY_BACKUPS',
    SEC_14_AUDIT: 'AUDIT_TIMELINE',
  });

  const [approvalInitialSubTab, setApprovalInitialSubTab] = useState<
    'CENTRAL_QUEUE' | 'APPROVAL_RULES' | 'RETAILERS' | 'EDITS' | 'PACKING' | 'RETURNS' | 'ORDERS' | 'PAYMENTS' | 'CLOSINGS'
  >('CENTRAL_QUEUE');
  const [orderListFilter, setOrderListFilter] = useState<{
    status?: string;
    source?: 'ALL' | 'RETAILER' | 'SALESMAN' | 'PHONE_ADMIN';
  }>({});
  const [selectedPermissionUserId, setSelectedPermissionUserId] = useState<string | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mi_admin_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const toggleAdminSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('mi_admin_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };
  const [sidebarSearch, setSidebarSearch] = useState('');

  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState<Order | null>(null);
  const [overviewDateFilter, setOverviewDateFilter] = useState<'ALL' | 'TODAY' | '7D' | '30D'>('ALL');
  const [trendDays, setTrendDays] = useState<7 | 14 | 30>(7);

  // Payments State
  const [paymentSearch, setPaymentSearch] = useState('');
  const [reverseTargetPayment, setReverseTargetPayment] = useState<PaymentCollection | null>(null);
  const [reversalReason, setReversalReason] = useState('');

  // Company Profile form state
  const [companyForm, setCompanyForm] = useState({ ...companySettings });
  const [settingsSavedMsg, setSettingsSavedMsg] = useState(false);

  useEffect(() => {
    setCompanyForm({ ...companySettings });
  }, [companySettings]);

  const openSection = (section: ControlSectionKey, subTab?: string) => {
    setActiveSection(section);
    if (subTab) {
      setSubTabBySection((prev) => ({ ...prev, [section]: subTab }));
    }
    setMobileMenuOpen(false);
  };

  useEffect(() => {
    const onGlobalNav = (ev: Event) => {
      const detail = (ev as CustomEvent<{ targetTab?: string }>).detail;
      if (!detail?.targetTab) return;
      const map: Record<string, { sec: ControlSectionKey; sub?: string }> = {
        orders: { sec: 'SEC_3_ORDERS', sub: 'ALL_ORDERS' },
        retailers: { sec: 'SEC_9_SHOPKEEPERS', sub: 'RETAILERS_ALL' },
        salesmen: { sec: 'SEC_1_EMPLOYEES', sub: 'SALESMAN' },
        users: { sec: 'SEC_1_EMPLOYEES', sub: 'DIRECTORY' },
        inventory: { sec: 'SEC_4_BILLING_PACKING', sub: 'INVENTORY' },
        finance: { sec: 'SEC_7_COLLECTIONS', sub: 'PAYMENTS_LEDGER' },
        expenses: { sec: 'SEC_8_EXPENSES', sub: 'EXPENSES_APPROVALS' },
        purchases: { sec: 'SEC_4_BILLING_PACKING', sub: 'PURCHASE' },
        leaves: { sec: 'SEC_1_EMPLOYEES', sub: 'LEAVES' },
      };
      const target = map[detail.targetTab];
      if (target) openSection(target.sec, target.sub);
    };
    window.addEventListener('erp:navigate', onGlobalNav);
    return () => window.removeEventListener('erp:navigate', onGlobalNav);
  }, []);

  // =========================================================================
  // LIVE BUSINESS CONTROL OVERVIEW METRICS (REAL SQLITE STATE ONLY)
  // =========================================================================
  const todayIso = new Date().toISOString().slice(0, 10);
  const pendingOrdersCount = orders.filter((o) => o.status === 'PENDING_APPROVAL').length;
  const pendingBillingCount = orders.filter(
    (o) =>
      o.status === 'PENDING_BILLING' ||
      o.status === 'PACKED' ||
      (o.status === 'BILLED_DISPATCHED' && !o.busyInvoiceNumber)
  ).length;
  const pendingPackingCount = orders.filter(
    (o) =>
      o.status === 'PENDING_PACKING' ||
      o.status === 'PACKING_IN_PROGRESS' ||
      o.status === 'PACKING_CORRECTION_PENDING'
  ).length;
  const pendingDeliveryCount = orders.filter(
    (o) =>
      o.status === 'BILLED_DISPATCHED' ||
      o.status === 'DELIVERY_SCHEDULED' ||
      o.status === 'OUT_FOR_DELIVERY'
  ).length;

  const validPayments = useMemo(
    () => payments.filter((p) => p.status !== 'REJECTED' && p.status !== 'REVERSED'),
    [payments]
  );
  const todaysCollection = validPayments
    .filter((p) => (p.paymentDate || p.timestamp || '').slice(0, 10) === todayIso)
    .reduce((s, p) => s + (p.amount || 0), 0);
  const totalPaymentsCollected = validPayments.reduce((s, p) => s + (p.amount || 0), 0);
  const pendingPayments = payments.filter((p) => p.status === 'PENDING_APPROVAL');

  const cashHandoverPendingCount =
    cashHandoverRecords.filter((h) => h.status === 'SUBMITTED').length +
    employeeCollectionClosings.filter((c) => c.status === 'SUBMITTED_BY_SALESMAN' || c.status === 'PENDING_BILLER_VERIFICATION').length +
    dayClosings.filter((c) => c.status !== 'VERIFIED_BY_ADMIN').length;

  const creditFollowUpAlertsCount =
    paymentReminders.filter((r) => r.channel !== 'SETTLEMENT_NOTE').length +
    retailers.filter((r) => (r.currentDue || 0) > (r.creditLimit || 0) && (r.creditLimit || 0) > 0).length;

  const shopsOnHoldCount = retailers.filter((r) => r.holdMode && r.holdMode !== 'ACTIVE').length;
  const newRegistrationsCount = retailers.filter((r) => r.status === 'PENDING_APPROVAL').length;
  const activeShopkeepersCount = retailers.filter(
    (r) => r.status === 'APPROVED' && !r.fullLoginLocked && r.holdMode !== 'INACTIVE_CLOSED'
  ).length;

  const staffList = useMemo(() => users.filter((u) => u.role !== 'RETAILER'), [users]);
  const activeStaffCount = staffList.filter(
    (u) => u.status === 'ACTIVE' && !u.isBlocked && !u.isDisabled
  ).length;

  const todayAttendance = useMemo(
    () => attendance.filter((a) => a.date === todayIso),
    [attendance, todayIso]
  );
  const pendingLeavesCount = leaveRequests.filter((l) => l.status === 'PENDING').length;

  const pendingReturns = returns.filter((r) => r.status === 'PENDING_APPROVAL');
  const openComplaintsCount = complaints.filter(
    (c) => c.status !== 'RESOLVED' && c.status !== 'REJECTED' && c.status !== 'CLOSED'
  ).length;
  const lowStockCount = products.filter((p) => (p.stockCases ?? 0) <= (p.minStockCases ?? 10)).length;
  const pendingExpensesCount = staffExpenses.filter((e) => e.status === 'PENDING').length;
  const emergencyOrders = orders.filter(
    (o) =>
      o.isEmergency &&
      (o.status === 'PENDING_PACKING' || o.status === 'PENDING_BILLING' || o.status === 'PACKED')
  );
  const pendingRetailers = retailers.filter((r) => r.status === 'PENDING_APPROVAL');
  const pendingEdits = retailers.filter((r) => r.pendingEditRequest !== undefined);
  const pendingClosings = dayClosings.filter((c) => c.status !== 'VERIFIED_BY_ADMIN');
  const pendingPackingReqs = packingRequests.filter((r) => r.status === 'PENDING');
  const activeQuarantinesCount = warehouseDamageReports.filter(
    (w) => w.quarantineStatus === 'QUARANTINED'
  ).length;

  const pendingGenericApprovalsCount = genericApprovalRequests.filter(
    (g) => g.status === 'PENDING' || g.status === 'UNDER_REVIEW' || g.status === 'CORRECTION_REQUESTED'
  ).length;
  const websitePublishRequestsCount =
    cataloguePdfs.filter((c) => c.approvalStatus === 'PENDING_APPROVAL').length +
    websiteBanners.filter((b) => b.approvalStatus === 'PENDING_APPROVAL').length +
    schemeTemplates.filter((s) => s.status === 'PENDING_APPROVAL').length;
  const photoOrdersCount = orders.filter((o) => o.orderType === 'PHOTO_ORDER' || (o.photoPages && o.photoPages.length > 0)).length;
  const pendingVerificationPaymentsCount = payments.filter((p) => {
    const st = p.verificationStatus || p.status;
    return st === 'PENDING_APPROVAL' || st === 'UNDER_VERIFICATION' || st === 'INFO_REQUESTED';
  }).length;

  const pendingApprovalsTotal =
    pendingGenericApprovalsCount +
    pendingReturns.length +
    emergencyOrders.length +
    pendingRetailers.length +
    pendingEdits.length +
    pendingPackingReqs.length +
    pendingPayments.length +
    pendingClosings.length;

  const newEnquiriesCount = customerEnquiries.filter((e) => e.status === 'NEW').length;

  const recentSystemChanges = useMemo(
    () =>
      auditLogs
        .filter(
          (l) =>
            l.changeType === 'CONFIG_CHANGE' ||
            l.changeType === 'RESTRICTED_CORRECTION' ||
            l.actionType === 'POLICY_UPDATE' ||
            l.actionType === 'ORDER_UNLOCK'
        )
        .slice(0, 7),
    [auditLogs]
  );

  const recentEmployeeActivities = useMemo(() => auditLogs.slice(0, 10), [auditLogs]);

  // =========================================================================
  // OVERVIEW FILTERED ORDERS & CHARTS
  // =========================================================================
  const filteredOverviewOrders = useMemo(() => {
    const base = orders.filter((o) => o.status !== 'CANCELLED');
    if (overviewDateFilter === 'ALL') return base;
    if (overviewDateFilter === 'TODAY') {
      return base.filter((o) => (o.createdAt || '').slice(0, 10) === todayIso);
    }
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - (overviewDateFilter === '7D' ? 6 : 29));
    const cutoffIso = cutoff.toISOString().slice(0, 10);
    return base.filter((o) => (o.createdAt || '').slice(0, 10) >= cutoffIso);
  }, [orders, overviewDateFilter, todayIso]);

  const filteredNewOrdersCount = filteredOverviewOrders.filter(
    (o) => o.status === 'PENDING_APPROVAL' || o.status === 'APPROVED'
  ).length;
  const filteredPendingPackingCount = filteredOverviewOrders.filter(
    (o) => o.status === 'PENDING_PACKING' || o.status === 'PACKING_IN_PROGRESS' || o.status === 'PACKING_CORRECTION_PENDING'
  ).length;
  const filteredPackedCount = filteredOverviewOrders.filter(
    (o) => o.status === 'PACKED' || Boolean(o.packedAt || o.packingCompletedAt)
  ).length;
  const filteredBusyPendingCount = filteredOverviewOrders.filter(
    (o) => (o.status === 'PENDING_BILLING' || o.status === 'PACKED' || o.status === 'BILLED_DISPATCHED') && !o.busyInvoiceNumber
  ).length;
  const filteredInvoiceUploadedCount = filteredOverviewOrders.filter((o) => Boolean(o.busyInvoiceNumber)).length;
  const filteredDeliveryPendingCount = filteredOverviewOrders.filter(
    (o) => o.status === 'BILLED_DISPATCHED' || o.status === 'DELIVERY_SCHEDULED' || o.status === 'OUT_FOR_DELIVERY'
  ).length;
  const filteredDeliveredCount = filteredOverviewOrders.filter((o) => o.status === 'DELIVERED' || o.status === 'PARTIALLY_DELIVERED').length;

  // =========================================================================
  // 14 CLEAN ADMIN CONTROL CENTRE SECTIONS (+ LIVE OVERVIEW HOME)
  // =========================================================================
  const controlNavItems: ControlNavItem[] = [
    {
      key: 'OVERVIEW',
      numberLabel: 'HOME',
      title: 'Live Business Control Overview',
      subtitle: 'लाइव ऑर्डर्स, बिलिंग, पैकिंग, डिलीवरी व अलर्ट',
      module: 'DASHBOARD',
      icon: LayoutDashboard,
      badgeCount: pendingApprovalsTotal > 0 ? pendingApprovalsTotal : undefined,
      highlight: pendingApprovalsTotal > 0,
      subTabs: [{ id: 'DASHBOARD', label: 'Control Overview' }],
    },
    {
      key: 'SEC_1_EMPLOYEES',
      numberLabel: '1',
      title: 'Employee & Role Management',
      subtitle: 'कर्मचारी, रोल, उपस्थिति, छुट्टी व वेतन',
      module: 'USERS',
      icon: Users,
      badgeCount: pendingLeavesCount > 0 ? pendingLeavesCount : activeStaffCount,
      highlight: pendingLeavesCount > 0,
      subTabs: [
        { id: 'DIRECTORY', label: `All Employees (${staffList.length})` },
        { id: 'STAFF_ROSTER', label: 'Staff Roster & Targets' },
        { id: 'SALESMAN', label: 'Salesman Profiles & Transfer' },
        { id: 'EMP_KYC', label: 'Employee KYC & Docs' },
        { id: 'ATTENDANCE', label: `Attendance (${todayAttendance.length})` },
        { id: 'LEAVES', label: `Leaves & Holidays (${pendingLeavesCount})` },
        { id: 'PAYROLL', label: 'Payroll & Advances' },
      ],
    },
    {
      key: 'SEC_2_PERMISSIONS',
      numberLabel: '2',
      title: 'Menu & Permission Management',
      subtitle: 'मेनू ट्री, रोल डिफ़ॉल्ट व व्यक्तिगत अधिकार',
      module: 'ROLES',
      icon: ShieldCheck,
      subTabs: [
        { id: 'MENU_TREE', label: 'Menu & Action Tree' },
        { id: 'BILLER_PERMS', label: 'Biller Work Rights (30)' },
        { id: 'DESIGN_MANAGER_PERMS', label: 'Design Manager Rights (12)' },
        { id: 'ROLE_DEFAULTS', label: 'Role Matrix' },
        { id: 'GRANULAR_USER', label: 'Granular User Overrides' },
        { id: 'MASTER_ROLES', label: '5-Roles Master Desk' },
        { id: 'ADMIN_RIGHTS', label: 'Admin Special Rights' },
      ],
    },
    {
      key: 'SEC_3_ORDERS',
      numberLabel: '3',
      title: 'Order & Workflow Settings',
      subtitle: 'आर्डर निर्माण, लॉक नियम, संशोधन व अनलॉक',
      module: 'ORDERS',
      icon: ShoppingCart,
      badgeCount: pendingOrdersCount > 0 ? pendingOrdersCount : orders.length,
      highlight: pendingOrdersCount > 0,
      subTabs: [
        { id: 'WORKFLOW_SETTINGS', label: 'Order Workflow Settings' },
        { id: 'ALL_ORDERS', label: `All Orders (${orders.length})` },
        { id: 'APPROVAL_QUEUES', label: `Approvals (${pendingApprovalsTotal})` },
        { id: 'LOCKED_UNLOCK', label: 'Locked Order Unlock (Type 3)' },
        { id: 'LIVE_OPS', label: 'Live Operations & Delays' },
      ],
    },
    {
      key: 'SEC_4_BILLING_PACKING',
      numberLabel: '4',
      title: 'Billing & Packing Settings',
      subtitle: 'पैकर-ओनली / सेल्फ-पैक नियम, उत्पाद व स्टॉक',
      module: 'BILLING',
      icon: Package,
      badgeCount: pendingBillingCount + pendingPackingCount > 0 ? pendingBillingCount + pendingPackingCount : undefined,
      subTabs: [
        { id: 'PACKING_SETTINGS', label: 'Billing & Packing Rules' },
        { id: 'BILLING_SYNC', label: `Billing & BUSY Sync (${pendingBillingCount})` },
        { id: 'PRODUCTS', label: `Products, Categories & Brands (${products.length})` },
        { id: 'PRODUCT_VISIBILITY', label: 'Product Price & Visibility Control (11 Rules)' },
        { id: 'SCHEMES', label: `Trade Schemes (${schemes.length})` },
        { id: 'INVENTORY', label: `Inventory (${lowStockCount + activeQuarantinesCount})` },
        { id: 'STOCK_INWARD', label: 'Stock Inward & Rate Valuation' },
        { id: 'WAREHOUSE_BRANCH', label: 'Warehouses & Transfers' },
        { id: 'PURCHASE', label: 'Purchases & Suppliers' },
        { id: 'MANUFACTURING', label: 'Paper Cup Unit' },
      ],
    },
    {
      key: 'SEC_5_DELIVERY',
      numberLabel: '5',
      title: 'Delivery Settings',
      subtitle: 'OTP, फोटो/साइन प्रूफ, पार्शियल डिलीवरी नियम',
      module: 'ORDERS',
      icon: Truck,
      badgeCount: pendingDeliveryCount > 0 ? pendingDeliveryCount : undefined,
      subTabs: [
        { id: 'DELIVERY_SETTINGS', label: 'Delivery Rules & OTP' },
        { id: 'DELIVERY_CONTROL', label: `Delivery Control & Closings (${pendingDeliveryCount})` },
        { id: 'DELIVERY_BOYS', label: 'Delivery Boys & Route Assign' },
        { id: 'DELIVERY_CLOSING_MONITOR', label: 'Closing Monitor & Print' },
      ],
    },
    {
      key: 'SEC_6_VILLAGES',
      numberLabel: '6',
      title: 'Area, Beat & Village Management',
      subtitle: 'एरिया, बीट, गाँव, सेल्समैन असाइनमेंट व लाइव फील्ड GPS',
      module: 'ORDERS',
      icon: MapPin,
      badgeCount: villages.length || beats.length,
      subTabs: [
        { id: 'VILLAGES_BEATS', label: 'Area, Beat & Village Master' },
        { id: 'SALESMAN_AREA_ASSIGN', label: 'Salesman Area Assignment' },
        { id: 'LEGACY_BEAT_OVERVIEW', label: 'Beat Coverage Overview' },
        { id: 'FIELD_GPS', label: 'Live Field GPS Tracking' },
      ],
    },
    {
      key: 'SEC_LIVE_TRACKING',
      numberLabel: '6A',
      title: 'Live Tracking & Employee Activity',
      subtitle: 'Salesman व Delivery Boy की लाइव लोकेशन, 10 KPI व पूरा Activity Timeline',
      module: 'ORDERS',
      icon: Activity,
      subTabs: [{ id: 'LIVE_ACTIVITY', label: 'Live Map, Status & Activity History' }],
    },
    {
      key: 'SEC_7_COLLECTIONS',
      numberLabel: '7',
      title: 'Banking, UPI & Payment Reconciliation',
      subtitle: 'बैंक खाता, UPI QR, पेमेंट वेरिफिकेशन व डे-क्लोजिंग',
      module: 'FINANCE',
      icon: WalletCards,
      badgeCount: pendingVerificationPaymentsCount + cashHandoverPendingCount > 0 ? pendingVerificationPaymentsCount + cashHandoverPendingCount : undefined,
      highlight: pendingVerificationPaymentsCount > 0 || cashHandoverPendingCount > 0,
      subTabs: [
        { id: 'BANKING_UPI', label: 'Banking & UPI QR Settings' },
        { id: 'GATEWAY_CONFIG', label: 'Payment Gateway & Logs' },
        { id: 'PAYMENT_CONTROL', label: 'Payment & Collection Control Centre' },
        { id: 'PAYMENT_VERIFICATION', label: `Payment Verification Queue (${pendingVerificationPaymentsCount})` },
        { id: 'COLLECTION_SETTINGS', label: 'Closing & Handover Rules' },
        { id: 'SALES_COLLECTION_CONTROL', label: 'Sales & Collection Control' },
        { id: 'PAYMENTS_LEDGER', label: `Payments Ledger (${payments.length})` },
        { id: 'DAY_BOOK', label: 'Office Day Book' },
        { id: 'CASH_HANDOVERS', label: 'Employee Cash Handovers' },
        { id: 'OFFICE_CLOSING', label: 'Daily Office Closing' },
        { id: 'DAY_CLOSINGS', label: `Legacy Day Closings (${cashHandoverPendingCount})` },
        { id: 'CREDIT_DEBIT_NOTES', label: 'Credit / Debit Notes' },
        { id: 'RECONCILIATION', label: 'Financial Reconciliation' },
        { id: 'REOPEN_CLOSED', label: 'Reopen Closed Account (Type 3)' },
      ],
    },
    {
      key: 'SEC_8_EXPENSES',
      numberLabel: '8',
      title: 'Central Approval Centre & Expenses',
      subtitle: 'सभी 22 अप्रूवल श्रेणियाँ, वर्कफ़्लो नियम व खर्च स्वीकृति',
      module: 'FINANCE',
      icon: ReceiptText,
      badgeCount: pendingApprovalsTotal + pendingExpensesCount > 0 ? pendingApprovalsTotal + pendingExpensesCount : undefined,
      highlight: pendingApprovalsTotal + pendingExpensesCount > 0,
      subTabs: [
        { id: 'CENTRAL_APPROVALS', label: `Central Approval Centre (${pendingApprovalsTotal})` },
        { id: 'EXPENSES_APPROVALS', label: `Expense Claims & Policy (${pendingExpensesCount})` },
      ],
    },
    {
      key: 'SEC_9_SHOPKEEPERS',
      numberLabel: '9',
      title: 'Shopkeeper & Credit Settings',
      subtitle: 'आंतरिक क्रेडिट सीमा (दुकानदार से छिपी), होल्ड व बकाया',
      module: 'SHOPKEEPERS',
      icon: Store,
      badgeCount: newRegistrationsCount + shopsOnHoldCount > 0 ? newRegistrationsCount + shopsOnHoldCount : undefined,
      highlight: newRegistrationsCount > 0,
      subTabs: [
        { id: 'KYC_VERIFICATION', label: `Shopkeeper KYC Verification (${newRegistrationsCount})` },
        { id: 'ACCOUNT_LOGINS', label: 'Login IDs, Passwords & Reset Requests' },
        { id: 'SHOPKEEPER_CREDIT_POLICY', label: 'Shopkeeper & Credit Policy' },
        { id: 'RETAILERS_ALL', label: `All Shopkeepers (${retailers.length})` },
        { id: 'RETAILERS_PENDING', label: `Pending Approval (${newRegistrationsCount})` },
        { id: 'RETAILERS_HOLD', label: `Shops on Hold (${shopsOnHoldCount})` },
        { id: 'OUTSTANDING', label: `Outstanding & Follow-ups (${creditFollowUpAlertsCount})` },
        { id: 'COMPLAINTS', label: `Complaints & Returns (${openComplaintsCount})` },
      ],
    },
    {
      key: 'SEC_10_WEBSITE_CMS',
      numberLabel: '10',
      title: 'Website Design, CMS & Catalogue PDFs',
      subtitle: 'होमपेज सेक्शन एडिटर, प्रोडक्ट लेआउट, 5 पॉलिसी व PDF कैटलॉग',
      module: 'SETTINGS',
      icon: Globe,
      badgeCount: websitePublishRequestsCount + newEnquiriesCount > 0 ? websitePublishRequestsCount + newEnquiriesCount : undefined,
      highlight: websitePublishRequestsCount + newEnquiriesCount > 0,
      subTabs: [
        { id: 'CMS_POLICIES', label: 'Website Sections, Layout & Policies' },
        { id: 'CATALOGUE_PDFS', label: `Catalogue PDF Manager (${cataloguePdfs.length})` },
      ],
    },
    {
      key: 'SEC_11_NOTIFICATIONS',
      numberLabel: '11',
      title: 'Notification Settings',
      subtitle: 'स्मार्ट सूचनाएं, अलर्ट नियम व अधिकार नीतियाँ',
      module: 'SETTINGS',
      icon: Bell,
      subTabs: [
        { id: 'NOTIFICATIONS', label: 'Smart Notices, Rights & T&C' },
        { id: 'EMP_TERMS', label: 'Employee Role Terms & Compliance' },
      ],
    },
    {
      key: 'SEC_TEAM_CHAT',
      numberLabel: '11A',
      title: 'Monika Team Chat',
      subtitle: 'आंतरिक स्टाफ चैट, ग्रुप मॉडरेशन व ऑर्डर चर्चा',
      module: 'DASHBOARD',
      icon: MessageSquare,
      badgeCount: chatUnreadCount > 0 ? chatUnreadCount : undefined,
      highlight: chatUnreadCount > 0,
      subTabs: [{ id: 'TEAM_CHAT', label: 'Groups, Moderation, Direct & Order Chats' }],
    },
    {
      key: 'SEC_12_REPORTS',
      numberLabel: '12',
      title: 'Reports & Profit & Loss',
      subtitle: 'P&L विश्लेषण, दैनिक पैकिंग रिपोर्ट व स्थायी इतिहास',
      module: 'REPORTS',
      icon: BarChart3,
      subTabs: [
        { id: 'PROFIT_LOSS', label: 'Profit & Loss (P&L)' },
        { id: 'DAILY_PACKING_REPORT', label: 'Daily Packing Report' },
        { id: 'DELIVERY_DAILY_REPORTS', label: 'Daily Delivery & Handover Reports' },
        { id: 'REPORT_HISTORY', label: 'Permanent Report History' },
        { id: 'MASTER_REPORTS', label: 'Master Reports & Exports' },
      ],
    },
    {
      key: 'SEC_13_SECURITY',
      numberLabel: '13',
      title: 'Security & Login Settings',
      subtitle: 'सेशन, पासवर्ड नीति, कंपनी प्रोफाइल व बैकअप',
      module: 'SETTINGS',
      icon: Lock,
      subTabs: [
        { id: 'SECURITY_BACKUPS', label: 'Security Policy & DB Backups' },
        { id: 'ACTIVE_SESSIONS', label: 'Active Sessions & Login Security' },
        { id: 'GLOBAL_SETTINGS', label: 'Global Settings & Themes' },
        { id: 'FIRM_PROFILE', label: 'Company Firm Profile' },
        { id: 'MY_ACCOUNT', label: 'My Admin Account' },
      ],
    },
    {
      key: 'SEC_14_AUDIT',
      numberLabel: '14',
      title: 'System Activity & Change History',
      subtitle: 'अपरिवर्तनीय ऑडिट ट्रेल: किसने, कब, क्या और क्यों बदला',
      module: 'SETTINGS',
      icon: History,
      badgeCount: auditLogs.length,
      subTabs: [{ id: 'AUDIT_TIMELINE', label: `Audit & Change Logs (${auditLogs.length})` }],
    },
  ];

  const visibleNavItems = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase();
    return controlNavItems
      .filter((item) =>
        hasClientModulePermission(effectivePermissions, currentUser?.role, item.module, 'VIEW')
      )
      .filter(
        (item) =>
          !q ||
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.subTabs.some((st) => st.label.toLowerCase().includes(q))
      );
  }, [controlNavItems, effectivePermissions, currentUser?.role, sidebarSearch]);

  const activeControlItem =
    controlNavItems.find((c) => c.key === activeSection) || controlNavItems[0];
  const currentSubTab =
    subTabBySection[activeSection] || activeControlItem.subTabs[0]?.id || '';

  const mapGlobalTab = (tabKey: string) => {
    if (tabKey === 'ROLE_PERMISSIONS') openSection('SEC_2_PERMISSIONS', 'ROLE_DEFAULTS');
    else if (tabKey === 'GRANULAR_PERMISSIONS') openSection('SEC_2_PERMISSIONS', 'GRANULAR_USER');
    else if (tabKey === 'PAYROLL') openSection('SEC_1_EMPLOYEES', 'PAYROLL');
    else if (tabKey === 'ATTENDANCE') openSection('SEC_1_EMPLOYEES', 'ATTENDANCE');
    else if (tabKey === 'LEAVE_HOLIDAY') openSection('SEC_1_EMPLOYEES', 'LEAVES');
    else if (tabKey === 'SYSTEM_SECURITY') openSection('SEC_13_SECURITY', 'SECURITY_BACKUPS');
    else if (tabKey === 'REPORTS') openSection('SEC_12_REPORTS', 'MASTER_REPORTS');
    else if (tabKey === 'FRONT_PAGE_CMS') openSection('SEC_10_WEBSITE_CMS', 'CMS_POLICIES');
    else if (tabKey === 'SETTINGS') openSection('SEC_13_SECURITY', 'FIRM_PROFILE');
  };

  const openApprovalsAt = (
    subTab: 'CENTRAL_QUEUE' | 'APPROVAL_RULES' | 'RETAILERS' | 'EDITS' | 'PACKING' | 'RETURNS' | 'ORDERS' | 'PAYMENTS' | 'CLOSINGS'
  ) => {
    setApprovalInitialSubTab(subTab);
    openSection('SEC_8_EXPENSES', 'CENTRAL_APPROVALS');
  };

  const renderNavList = (onSelectClose?: () => void) => (
    <div className="space-y-1 flex-1 overflow-y-auto pr-0.5">
      {visibleNavItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeSection === item.key;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              openSection(item.key);
              onSelectClose?.();
            }}
            title={sidebarCollapsed ? item.title : undefined}
            className={`w-full min-h-[40px] px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition cursor-pointer ${
              isActive
                ? 'bg-[#0D7A6F] text-white shadow-sm'
                : 'text-[#DCE5EA] hover:bg-[#132340] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive
                    ? 'text-white'
                    : item.highlight
                    ? 'text-[#C8A258]'
                    : 'text-[#9FB0CC]'
                }`}
              />
              {!sidebarCollapsed && (
                <span className="text-left min-w-0">
                  <span className="block truncate">
                    {item.numberLabel !== 'HOME' ? `${item.numberLabel}. ` : ''}
                    {item.title}
                  </span>
                </span>
              )}
            </span>
            {!sidebarCollapsed && item.badgeCount !== undefined && (
              <span
                className={`font-mono text-[10px] tabular-nums px-1.5 py-0.5 rounded-md shrink-0 ${
                  isActive
                    ? 'bg-[#0B1528]/40 text-white'
                    : item.highlight
                    ? 'bg-[#132340] text-[#C8A258] font-bold'
                    : 'bg-[#132340]/80 text-[#9FB0CC]'
                }`}
              >
                {item.badgeCount}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="max-w-[1680px] mx-auto px-2.5 sm:px-5 lg:px-6 py-4 space-y-4 text-[var(--erp-text)]">
      {/* Top Command Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[var(--erp-surface)] p-4 sm:p-5 rounded-2xl border border-[var(--erp-border)] shadow-xs">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden min-w-[42px] min-h-[42px] p-2 rounded-xl bg-[#0B1528] text-white shrink-0 cursor-pointer flex items-center justify-center"
            aria-label="Toggle Admin Control Centre Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[var(--erp-muted)] flex flex-wrap items-center gap-1.5">
              <span>Monika Industries Admin Control Centre</span>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-[var(--erp-teal)] truncate">
                {activeControlItem.numberLabel !== 'HOME'
                  ? `${activeControlItem.numberLabel}. ${activeControlItem.title}`
                  : activeControlItem.title}
              </span>
            </div>
            <h1 className="text-base sm:text-xl font-bold tracking-tight flex items-center gap-2 mt-0.5 text-[var(--erp-text)]">
              <ShieldCheck className="w-5 h-5 text-[var(--erp-teal)] shrink-0" />
              <span className="truncate">{activeControlItem.subtitle}</span>
            </h1>
          </div>
        </div>

        {/* Top Primary Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
          <button
            type="button"
            onClick={() => openApprovalsAt('RETAILERS')}
            className={`px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0 ${
              pendingApprovalsTotal > 0
                ? 'bg-[#C53030] hover:opacity-90 text-white shadow-xs'
                : 'bg-[var(--erp-surface-2)] hover:opacity-80 border border-[var(--erp-border)] text-[var(--erp-text)]'
            }`}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span className="font-mono tabular-nums">Approvals ({pendingApprovalsTotal})</span>
          </button>
          <button
            type="button"
            onClick={() => openSection('SEC_2_PERMISSIONS', 'MENU_TREE')}
            className="px-3.5 py-2 rounded-xl bg-[#0D7A6F] hover:bg-[#0A635A] text-white font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sliders className="w-4 h-4 shrink-0" />
            <span>Permissions</span>
          </button>
          <button
            type="button"
            onClick={() => generateFeaturesPdf()}
            className="px-3.5 py-2 rounded-xl bg-[#0B1528] hover:bg-[#16366B] text-[#FAF8F4] font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4 shrink-0 text-[#C8A258]" />
            <span>ERP PDF</span>
          </button>
        </div>
      </div>

      {/* Main Split Layout: Midnight Navy 14-Section Sidebar + Workspace */}
      <div className="flex flex-col lg:flex-row gap-5 items-start pb-16 lg:pb-0">
        {/* MOBILE SLIDE-OVER DRAWER */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Admin Control Centre Menu">
            <div
              className="fixed inset-0 bg-[#091120]/70 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="relative z-10 w-80 max-w-[88vw] h-full bg-[#0B1528] text-[#FAF8F4] border-r border-[#C8A258]/20 p-3 flex flex-col gap-2 overflow-y-auto shadow-2xl pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                <div>
                  <p className="text-xs font-bold text-[#C8A258]">Admin Control Centre</p>
                  <p className="text-[11px] text-[#9FB0CC]">14 Control Sections</p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#9FB0CC] hover:bg-[#132340] hover:text-white cursor-pointer"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="relative pb-2 border-b border-white/10">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-3 text-[#9FB0CC]" />
                <input
                  type="text"
                  value={sidebarSearch}
                  onChange={(e) => setSidebarSearch(e.target.value)}
                  placeholder="Search 14 sections..."
                  className="w-full pl-8 pr-7 py-2 rounded-xl bg-[#132340] border border-white/10 text-xs text-white placeholder:text-[#9FB0CC]"
                />
              </div>
              {renderNavList(() => setMobileMenuOpen(false))}
            </div>
          </div>
        )}

        {/* DESKTOP COLLAPSIBLE SIDEBAR */}
        <aside
          className={`hidden lg:flex flex-col shrink-0 bg-[#0B1528] text-[#FAF8F4] rounded-2xl border border-[#C8A258]/20 shadow-md p-2.5 gap-2 lg:sticky lg:top-20 max-h-[84vh] transition-all ${
            sidebarCollapsed ? 'w-16' : 'w-72'
          }`}
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
            {!sidebarCollapsed && (
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-[#9FB0CC]" />
                <input
                  type="text"
                  value={sidebarSearch}
                  onChange={(e) => setSidebarSearch(e.target.value)}
                  placeholder="सेक्शन खोजें..."
                  className="w-full pl-8 pr-6 py-1.5 rounded-xl bg-[#132340] border border-white/10 text-xs text-white placeholder:text-[#9FB0CC]"
                />
                {sidebarSearch && (
                  <button
                    type="button"
                    onClick={() => setSidebarSearch('')}
                    className="absolute right-2 top-2 text-[#9FB0CC] hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
            <button
              type="button"
              onClick={toggleAdminSidebar}
              className="p-1.5 rounded-xl hover:bg-[#132340] text-[#9FB0CC] hover:text-white cursor-pointer shrink-0 mx-auto"
              title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          </div>
          {renderNavList()}
          {!sidebarCollapsed && (
            <div className="pt-2 border-t border-white/10">
              <div className="rounded-xl bg-[#11203B] border border-[#C8A258]/25 px-3 py-2">
                <p className="text-[11px] font-semibold italic text-[#C8A258]">Growing Together...</p>
                <p className="text-[11px] font-bold text-[#FAF8F4]">Monika Industries ERP</p>
              </div>
            </div>
          )}
        </aside>

        {/* RIGHT WORKSPACE */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          {/* Quick 1-Click Role Desk Simulation Strip */}
          <div className="bg-[#0B1528] text-[#FAF8F4] p-3.5 rounded-2xl border border-[#C8A258]/20 flex flex-col xl:flex-row xl:items-center justify-between gap-3 text-xs shadow-xs">
            <div className="min-w-0">
              <div className="font-bold text-[#C8A258]">
                1-Click Role Desk Switcher (किसी भी स्टाफ डेस्क पर लाइव जाएं)
              </div>
              <p className="text-[#9FB0CC] text-[11px] mt-0.5">
                Shopkeeper, Salesman, Packer, Biller या Delivery Boy पोर्टल का तुरंत लाइव दृश्य देखें
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {[
                { role: 'RETAILER' as UserRole, label: 'दुकानदार' },
                { role: 'SALESMAN' as UserRole, label: 'सेल्समैन' },
                { role: 'PACKER' as UserRole, label: 'माल पैकर' },
                { role: 'BILLER' as UserRole, label: 'बिलर' },
                { role: 'DELIVERY_BOY' as UserRole, label: 'डिलीवरी बॉय' },
                { role: 'DESIGN_MANAGER' as UserRole, label: 'डिज़ाइन मैनेजर' },
              ].map((r) => (
                <button
                  key={r.role}
                  type="button"
                  onClick={() => switchRole(r.role)}
                  className="px-3 py-1.5 rounded-xl bg-[#203F52] hover:bg-[#13A89E] text-white border border-white/10 font-bold transition text-[11px] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Section Internal Sub-Tabs Bar */}
          {activeControlItem.subTabs.length > 1 && (
            <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-2 flex flex-wrap gap-1.5 text-xs">
              {activeControlItem.subTabs.map((st) => {
                const active = currentSubTab === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => openSection(activeSection, st.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--erp-primary)] text-white shadow-xs'
                        : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] hover:opacity-80'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* =============================================================== */}
          {/* HOME: LIVE BUSINESS CONTROL OVERVIEW                            */}
          {/* =============================================================== */}
          {activeSection === 'OVERVIEW' && (
            <div className="space-y-5 mi-animate-in">
              {/* Welcome Banner + Date Filter */}
              <div className="mi-card p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-[var(--erp-text)]">
                    Welcome Back, {currentUser.name.split(' ')[0]}!
                  </h2>
                  <p className="text-xs text-[var(--erp-muted)] mt-0.5">
                    Monika Industries Live Control Overview · Booking ₹{filteredOverviewOrders.reduce((s, o) => s + (o.totalAmount || 0), 0).toLocaleString('en-IN')} · Today Collection ₹{todaysCollection.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 bg-[var(--erp-surface-2)] border border-[var(--erp-border)] rounded-xl p-1 text-xs font-semibold">
                  {(
                    [
                      { key: 'TODAY', label: 'Today' },
                      { key: '7D', label: '7 Days' },
                      { key: '30D', label: '30 Days' },
                      { key: 'ALL', label: 'All Time' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setOverviewDateFilter(f.key)}
                      className={`px-3 py-1.5 rounded-lg cursor-pointer transition ${
                        overviewDateFilter === f.key
                          ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                          : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 11 Required Executive KPI Cards (+ Collections) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <SparkKpiCard
                  tone="navy"
                  title="Total Orders"
                  value={filteredOverviewOrders.length}
                  subtitle={`₹${filteredOverviewOrders.reduce((s, o) => s + (o.totalAmount || 0), 0).toLocaleString('en-IN')} booking value`}
                  icon={<ShoppingCart className="w-4 h-4" />}
                  onClick={() => openSection('SEC_3_ORDERS', 'ALL_ORDERS')}
                />
                <SparkKpiCard
                  tone="teal"
                  title="New Orders"
                  value={filteredNewOrdersCount}
                  subtitle="Pending review / newly booked"
                  icon={<Sparkles className="w-4 h-4" />}
                  onClick={() => {
                    setOrderListFilter({ status: 'PENDING_APPROVAL', source: 'ALL' });
                    openSection('SEC_3_ORDERS', 'ALL_ORDERS');
                  }}
                />
                <SparkKpiCard
                  tone="gold"
                  title="Pending Packing"
                  value={filteredPendingPackingCount}
                  subtitle="Assigned / awaiting packer"
                  icon={<Package className="w-4 h-4" />}
                  onClick={() => openSection('SEC_4_BILLING_PACKING', 'PACKING_SETTINGS')}
                />
                <SparkKpiCard
                  tone="ocean"
                  title="Packing Completed"
                  value={filteredPackedCount}
                  subtitle="Packed & verified at godown"
                  icon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={() => openSection('SEC_4_BILLING_PACKING', 'PACKING_SETTINGS')}
                />
                <SparkKpiCard
                  tone="surface"
                  title="BUSY Invoice Pending"
                  value={filteredBusyPendingCount}
                  subtitle="Awaiting BUSY Enterprises 21 ref"
                  icon={<FileText className="w-4 h-4" />}
                  onClick={() => openSection('SEC_4_BILLING_PACKING', 'BILLING_SYNC')}
                />
                <SparkKpiCard
                  tone="surface"
                  title="Invoice Uploaded"
                  value={filteredInvoiceUploadedCount}
                  subtitle="Synced with BUSY bill reference"
                  icon={<ReceiptText className="w-4 h-4" />}
                  onClick={() => openSection('SEC_4_BILLING_PACKING', 'BILLING_SYNC')}
                />
                <SparkKpiCard
                  tone="surface"
                  title="Delivery Pending"
                  value={filteredDeliveryPendingCount}
                  subtitle="Dispatched & in transit"
                  icon={<Truck className="w-4 h-4" />}
                  onClick={() => openSection('SEC_5_DELIVERY', 'DELIVERY_CONTROL')}
                />
                <SparkKpiCard
                  tone="surface"
                  title="Delivered Orders"
                  value={filteredDeliveredCount}
                  subtitle={`Cash handover pending: ${cashHandoverPendingCount}`}
                  icon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={() => openSection('SEC_5_DELIVERY', 'DELIVERY_CONTROL')}
                />
                <SparkKpiCard
                  tone="surface"
                  title="Active Shopkeepers"
                  value={activeShopkeepersCount}
                  subtitle={`${newRegistrationsCount} pending KYC · ${shopsOnHoldCount} hold`}
                  icon={<Store className="w-4 h-4" />}
                  onClick={() => openSection('SEC_9_SHOPKEEPERS', 'RETAILERS_ALL')}
                />
                <SparkKpiCard
                  tone="surface"
                  title="Active Employees"
                  value={activeStaffCount}
                  subtitle={`${todayAttendance.length} present today · ${pendingLeavesCount} leaves`}
                  icon={<Users className="w-4 h-4" />}
                  onClick={() => openSection('SEC_1_EMPLOYEES', 'DIRECTORY')}
                />
                <SparkKpiCard
                  tone={pendingApprovalsTotal > 0 ? 'gold' : 'surface'}
                  title="Pending Approvals"
                  value={pendingApprovalsTotal}
                  subtitle={`${pendingGenericApprovalsCount} central · ${pendingExpensesCount} expenses`}
                  icon={<AlertTriangle className="w-4 h-4" />}
                  onClick={() => openApprovalsAt('CENTRAL_QUEUE')}
                />
                <SparkKpiCard
                  tone="teal"
                  title="Photo Orders"
                  value={photoOrdersCount}
                  subtitle="Original handwritten photo orders"
                  icon={<Camera className="w-4 h-4" />}
                  onClick={() => openSection('SEC_3_ORDERS', 'ALL_ORDERS')}
                />
                <SparkKpiCard
                  tone={pendingVerificationPaymentsCount > 0 ? 'gold' : 'surface'}
                  title="Pending Payment Verification"
                  value={pendingVerificationPaymentsCount}
                  subtitle={`Verified today: ₹${todaysCollection.toLocaleString('en-IN')}`}
                  icon={<IndianRupee className="w-4 h-4" />}
                  onClick={() => openSection('SEC_7_COLLECTIONS', 'PAYMENT_VERIFICATION')}
                />
                <SparkKpiCard
                  tone="surface"
                  title="Website Publish Requests"
                  value={websitePublishRequestsCount}
                  subtitle={`${cataloguePdfs.length} catalogue PDFs · ${newEnquiriesCount} enquiries`}
                  icon={<Globe className="w-4 h-4" />}
                  onClick={() => openSection('SEC_10_WEBSITE_CMS', 'CATALOGUE_PDFS')}
                />
              </div>

              {/* Interactive SVG Analytics Row */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7">
                  <OrderTrendSvgChart
                    orders={orders}
                    days={trendDays}
                    onChangeDays={setTrendDays}
                  />
                </div>
                <div className="lg:col-span-5">
                  <OrderStatusDonutChart orders={filteredOverviewOrders} />
                </div>
              </div>

              {/* Photo vs Manual + Quick Actions */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7">
                  <PhotoVsManualChart orders={filteredOverviewOrders} users={users} />
                </div>
                <div className="lg:col-span-5 mi-card p-4 sm:p-5 space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--erp-text)]">Quick Actions</h3>
                    <p className="text-[11px] text-[var(--erp-muted)]">Jump straight into daily ERP operations</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => switchRole('SALESMAN')}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#13A89E] hover:bg-[#0F9188] text-white font-bold flex items-center justify-between cursor-pointer transition"
                    >
                      <span className="flex items-center gap-2"><Camera className="w-4 h-4" /> Book / Upload Photo Order</span>
                      <span>→</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openSection('SEC_4_BILLING_PACKING', 'BILLING_SYNC')}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#142B3B] hover:bg-[#203F52] text-white font-bold flex items-center justify-between cursor-pointer transition"
                    >
                      <span className="flex items-center gap-2"><FileText className="w-4 h-4 text-[#E5B86B]" /> BUSY Invoice References ({filteredBusyPendingCount})</span>
                      <span>→</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openSection('SEC_5_DELIVERY', 'DELIVERY_CONTROL')}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#203F52] hover:opacity-90 text-white font-bold flex items-center justify-between cursor-pointer transition"
                    >
                      <span className="flex items-center gap-2"><Truck className="w-4 h-4 text-[#13A89E]" /> Delivery Assignment ({filteredDeliveryPendingCount})</span>
                      <span>→</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openSection('SEC_12_REPORTS', 'MASTER_REPORTS')}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--erp-surface-2)] hover:border-[#13A89E] border border-[var(--erp-border)] text-[var(--erp-text)] font-bold flex items-center justify-between cursor-pointer transition"
                    >
                      <span className="flex items-center gap-2"><BarChart3 className="w-4 h-4 text-[#13A89E]" /> Executive Reports &amp; Exports</span>
                      <span>→</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openSection('SEC_13_SECURITY', 'GLOBAL_SETTINGS')}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#E5B86B] hover:opacity-90 text-[#142B3B] font-bold flex items-center justify-between cursor-pointer transition"
                    >
                      <span className="flex items-center gap-2"><Settings className="w-4 h-4" /> Control Centre &amp; Theme Settings</span>
                      <span>→</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Recent Activities + Pending Actions + Recent Notifications */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
                <div className="mi-card p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2.5">
                    <h3 className="font-bold text-sm flex items-center gap-2">
                      <Activity className="w-4 h-4 text-[#13A89E]" />
                      <span>Recent Activities</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => openSection('SEC_14_AUDIT', 'AUDIT_TIMELINE')}
                      className="text-[11px] font-bold text-[#13A89E] hover:underline cursor-pointer"
                    >
                      View All →
                    </button>
                  </div>
                  <div className="divide-y divide-[var(--erp-border)]">
                    {recentEmployeeActivities.length === 0 ? (
                      <p className="py-6 text-center text-[var(--erp-muted)]">No activity recorded yet.</p>
                    ) : (
                      recentEmployeeActivities.slice(0, 5).map((log) => (
                        <div key={log.id} className="py-2.5 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-bold text-[var(--erp-text)] truncate">{log.targetTitle}</div>
                            <p className="text-[11px] text-[var(--erp-muted)] truncate">{log.description}</p>
                            <div className="text-[10px] font-mono text-[var(--erp-muted)] mt-0.5">
                              {log.actorName} · {log.actorRole}
                            </div>
                          </div>
                          <span className="font-mono text-[10px] text-[var(--erp-muted)] shrink-0 tabular-nums">
                            {log.timestamp}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="mi-card p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2.5">
                    <h3 className="font-bold text-sm flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-[#E6A23C]" />
                      <span>Pending Actions</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => openApprovalsAt('RETAILERS')}
                      className="text-[11px] font-bold text-[#13A89E] hover:underline cursor-pointer"
                    >
                      Review Queue →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {[
                      { label: 'Packing Pending', count: filteredPendingPackingCount, action: () => openSection('SEC_4_BILLING_PACKING', 'PACKING_SETTINGS') },
                      { label: 'BUSY Invoice Pending', count: filteredBusyPendingCount, action: () => openSection('SEC_4_BILLING_PACKING', 'BILLING_SYNC') },
                      { label: 'Delivery Pending', count: filteredDeliveryPendingCount, action: () => openSection('SEC_5_DELIVERY', 'DELIVERY_CONTROL') },
                      { label: 'Shopkeeper KYC Pending', count: newRegistrationsCount, action: () => openSection('SEC_9_SHOPKEEPERS', 'RETAILERS_PENDING') },
                      { label: 'Design / Scheme Reviews', count: schemeTemplates.filter((s) => s.status === 'PENDING_APPROVAL').length + websiteBanners.filter((b) => b.approvalStatus === 'PENDING_APPROVAL').length, action: () => openSection('SEC_10_WEBSITE_CMS', 'CMS_POLICIES') },
                    ].map((row) => (
                      <button
                        key={row.label}
                        type="button"
                        onClick={row.action}
                        className="w-full px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] hover:border-[#13A89E] border border-[var(--erp-border)] flex items-center justify-between cursor-pointer transition"
                      >
                        <span className="font-semibold text-[var(--erp-text)]">{row.label}</span>
                        <span className={`px-2 py-0.5 rounded-md font-mono font-bold tabular-nums text-[11px] ${row.count > 0 ? 'bg-[#13A89E]/15 text-[#13A89E]' : 'text-[var(--erp-muted)]'}`}>
                          {row.count}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mi-card p-5 space-y-3">
                  <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2.5">
                    <h3 className="font-bold text-sm flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[#13A89E]" />
                      <span>Recent Notifications &amp; Changes</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => openSection('SEC_11_NOTIFICATIONS', 'NOTIFICATIONS')}
                      className="text-[11px] font-bold text-[#13A89E] hover:underline cursor-pointer"
                    >
                      Manage →
                    </button>
                  </div>
                  <div className="divide-y divide-[var(--erp-border)]">
                    {(smartNotifications || []).slice(0, 4).map((n) => (
                      <div key={n.id} className="py-2 space-y-0.5">
                        <div className="font-bold text-[var(--erp-text)] truncate">{n.titleEn}</div>
                        <p className="text-[11px] text-[var(--erp-muted)] truncate">{n.contentEn}</p>
                      </div>
                    ))}
                    {(smartNotifications || []).length === 0 && recentSystemChanges.slice(0, 4).map((log) => (
                      <div key={log.id} className="py-2 space-y-0.5">
                        <div className="font-bold text-[var(--erp-text)] truncate">{log.targetTitle}</div>
                        <p className="text-[11px] text-[var(--erp-muted)] truncate">{log.description}</p>
                      </div>
                    ))}
                    {(smartNotifications || []).length === 0 && recentSystemChanges.length === 0 && (
                      <p className="py-6 text-center text-[var(--erp-muted)]">All caught up — no urgent notices.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* SECTION 1: EMPLOYEE & ROLE MANAGEMENT                           */}
          {/* =============================================================== */}
          {activeSection === 'SEC_1_EMPLOYEES' && (
            <>
              {currentSubTab === 'DIRECTORY' && (
                <AdminUsersDirectoryTab
                  key="SEC1_DIR"
                  initialSubView="DIRECTORY"
                  onOpenPermissionsForUser={(userId) => {
                    setSelectedPermissionUserId(userId);
                    openSection('SEC_2_PERMISSIONS', 'GRANULAR_USER');
                  }}
                />
              )}
              {currentSubTab === 'STAFF_ROSTER' && <AdminStaffTab />}
              {currentSubTab === 'SALESMAN' && <AdminSalesmanManagementTab />}
              {currentSubTab === 'EMP_KYC' && <EmployeeKycVerificationPanel />}
              {currentSubTab === 'ATTENDANCE' && <AdminAttendanceTab />}
              {currentSubTab === 'LEAVES' && <AdminLeaveHolidayTab />}
              {currentSubTab === 'PAYROLL' && <AdminPayrollTab />}
            </>
          )}

          {/* =============================================================== */}
          {/* SECTION 2: MENU & PERMISSION MANAGEMENT                         */}
          {/* =============================================================== */}
          {activeSection === 'SEC_2_PERMISSIONS' && (
            <>
              {currentSubTab === 'MENU_TREE' && <AdminMenuPermissionsTab />}
              {currentSubTab === 'BILLER_PERMS' && <AdminBillerPermissionsTab />}
              {currentSubTab === 'DESIGN_MANAGER_PERMS' && (
                <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-3">
                    <div>
                      <h3 className="font-bold text-sm text-[var(--erp-text)]">
                        Website Design Manager Permissions (12 Controls)
                      </h3>
                      <p className="text-[11px] text-[var(--erp-muted)]">
                        Grant or revoke website studio, banner, scheme template, shopkeeper info edit, analytics, and direct-publish controls. Financial/billing modules remain permanently locked.
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--erp-muted)]">
                      Pending Reviews: {profileUpdateRequests.filter((r) => r.status === 'PENDING').length} profiles · {schemeTemplates.filter((s) => s.status === 'PENDING_APPROVAL').length} schemes · {websiteBanners.filter((b) => b.approvalStatus === 'PENDING_APPROVAL').length} banners
                    </span>
                  </div>
                  {users.filter((u) => u.role === 'DESIGN_MANAGER').length === 0 ? (
                    <p className="py-6 text-center text-[var(--erp-muted)]">
                      No DESIGN_MANAGER account found. Create a user with role Website &amp; Design Manager in Employee Management.
                    </p>
                  ) : (
                    users
                      .filter((u) => u.role === 'DESIGN_MANAGER')
                      .map((dm) => {
                        const dp = dm.designPermissions || {
                          editWebsiteLayout: true,
                          manageBanners: true,
                          createSchemeTemplates: true,
                          editSchemeTemplates: true,
                          submitSchemesForApproval: true,
                          uploadWebsiteMedia: true,
                          editShopkeeperProfileInfo: true,
                          createPromoContent: true,
                          viewContentAnalytics: true,
                          manageCategoriesShowcase: true,
                          publishContent: false,
                          editContactFooterInfo: true,
                        };
                        const permKeys: Array<{ key: keyof typeof dp; label: string }> = [
                          { key: 'editWebsiteLayout', label: 'Edit Website Layout & Hero' },
                          { key: 'manageBanners', label: 'Manage Website Banners' },
                          { key: 'createSchemeTemplates', label: 'Create Scheme Templates' },
                          { key: 'editSchemeTemplates', label: 'Edit Scheme Templates' },
                          { key: 'submitSchemesForApproval', label: 'Submit Schemes for Approval' },
                          { key: 'uploadWebsiteMedia', label: 'Upload Logos & Media' },
                          { key: 'editShopkeeperProfileInfo', label: 'Edit Shopkeeper Profile Info' },
                          { key: 'createPromoContent', label: 'Create Promotional Notices' },
                          { key: 'viewContentAnalytics', label: 'View Content Analytics' },
                          { key: 'manageCategoriesShowcase', label: 'Manage Categories & Showcase' },
                          { key: 'publishContent', label: 'Direct Publish Live (No Queue)' },
                          { key: 'editContactFooterInfo', label: 'Edit Contact & Footer Info' },
                        ];
                        return (
                          <div key={dm.id} className="p-4 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <span className="font-bold text-sm">{dm.name}</span>
                                <span className="ml-2 font-mono text-[11px] text-[var(--erp-muted)]">{dm.employeeId || dm.username}</span>
                              </div>
                              <span className="text-[11px] font-mono text-teal-700 font-bold">DESIGN_MANAGER</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                              {permKeys.map((pk) => {
                                const val = Boolean(dp[pk.key]);
                                return (
                                  <button
                                    key={String(pk.key)}
                                    type="button"
                                    onClick={() => updateDesignPermissions(dm.id, { [pk.key]: !val })}
                                    className="flex items-center justify-between px-3 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] hover:border-[var(--erp-primary)] text-left cursor-pointer"
                                  >
                                    <span className="font-semibold text-[var(--erp-text)] pr-2">{pk.label}</span>
                                    <span className={`font-mono text-[11px] font-bold shrink-0 ${val ? 'text-emerald-700' : 'text-slate-400'}`}>
                                      {val ? 'ON' : 'OFF'}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })
                  )}
                </div>
              )}
              {currentSubTab === 'ROLE_DEFAULTS' && <AdminRolePermissionsTab />}
              {currentSubTab === 'GRANULAR_USER' && (
                <AdminGranularPermissionsTab
                  key={selectedPermissionUserId || 'GRANULAR'}
                  initialUserId={selectedPermissionUserId}
                />
              )}
              {currentSubTab === 'MASTER_ROLES' && <AdminMasterRolesTab onSimulateRole={switchRole} />}
              {currentSubTab === 'ADMIN_RIGHTS' && <AdminRightsTab />}
            </>
          )}

          {/* =============================================================== */}
          {/* SECTION 3: ORDER & WORKFLOW SETTINGS                            */}
          {/* =============================================================== */}
          {activeSection === 'SEC_3_ORDERS' && (
            <>
              {currentSubTab === 'WORKFLOW_SETTINGS' && <AdminWorkflowSettingsSections mode="ORDER" />}
              {currentSubTab === 'ALL_ORDERS' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {[
                      { label: 'All Orders', status: undefined, source: 'ALL' as const },
                      { label: 'Pending Approval', status: 'PENDING_APPROVAL', source: 'ALL' as const },
                      { label: 'Approved', status: 'APPROVED', source: 'ALL' as const },
                      { label: 'Pending Packing', status: 'PENDING_PACKING', source: 'ALL' as const },
                      { label: 'Packed', status: 'PACKED', source: 'ALL' as const },
                      { label: 'Out for Delivery', status: 'OUT_FOR_DELIVERY', source: 'ALL' as const },
                      { label: 'Delivered', status: 'DELIVERED', source: 'ALL' as const },
                      { label: 'Shopkeeper Self', status: undefined, source: 'RETAILER' as const },
                      { label: 'Salesman Bookings', status: undefined, source: 'SALESMAN' as const },
                      { label: 'Phone / Biller', status: undefined, source: 'PHONE_ADMIN' as const },
                    ].map((chip) => {
                      const active =
                        orderListFilter.status === chip.status &&
                        (orderListFilter.source || 'ALL') === chip.source;
                      return (
                        <button
                          key={chip.label}
                          type="button"
                          onClick={() => setOrderListFilter({ status: chip.status, source: chip.source })}
                          className={`px-3 py-1 rounded-lg border font-bold cursor-pointer ${
                            active
                              ? 'bg-[#142B3B] text-white border-[#142B3B] dark:bg-[#13A89E] dark:border-[#13A89E]'
                              : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-text)]'
                          }`}
                        >
                          {chip.label}
                        </button>
                      );
                    })}
                  </div>
                  <AdminOrdersTab
                    key={`${orderListFilter.status || 'ALL'}-${orderListFilter.source || 'ALL'}`}
                    initialStatusFilter={orderListFilter.status}
                    initialSourceFilter={orderListFilter.source}
                    onViewOrderInvoice={setSelectedInvoiceOrder}
                  />
                </div>
              )}
              {currentSubTab === 'APPROVAL_QUEUES' && (
                <AdminApprovalsTab
                  initialSubTab={approvalInitialSubTab}
                  onViewOrderInvoice={setSelectedInvoiceOrder}
                />
              )}
              {currentSubTab === 'LOCKED_UNLOCK' && <AdminRestrictedCorrectionModal />}
              {currentSubTab === 'LIVE_OPS' && (
                <div className="space-y-5">
                  <AdminLiveOperationsTab onOpenOrderInvoice={setSelectedInvoiceOrder} onSimulateRole={switchRole} />
                  <AdminMonitoringDelayTab initialView="MONITORING" />
                </div>
              )}
            </>
          )}

          {/* =============================================================== */}
          {/* SECTION 4: BILLING & PACKING SETTINGS                           */}
          {/* =============================================================== */}
          {activeSection === 'SEC_4_BILLING_PACKING' && (
            <>
              {currentSubTab === 'PACKING_SETTINGS' && <AdminWorkflowSettingsSections mode="PACKING" />}
              {currentSubTab === 'BILLING_SYNC' && (
                <AdminBillingFinanceTab initialView="BILLING" onViewOrderInvoice={setSelectedInvoiceOrder} />
              )}
              {currentSubTab === 'PRODUCTS' && <AdminProductsTab />}
              {currentSubTab === 'PRODUCT_VISIBILITY' && <AdminProductVisibilityTab />}
              {currentSubTab === 'SCHEMES' && <AdminSchemesTab />}
              {currentSubTab === 'INVENTORY' && <AdminInventoryTab />}
              {currentSubTab === 'STOCK_INWARD' && <StockInwardPanel mode="ADMIN" />}
              {currentSubTab === 'WAREHOUSE_BRANCH' && <AdminWarehouseBranchTab />}
              {currentSubTab === 'PURCHASE' && <AdminPurchaseTab />}
              {currentSubTab === 'MANUFACTURING' && <AdminManufacturingTab />}
            </>
          )}

          {/* =============================================================== */}
          {/* SECTION 5: DELIVERY SETTINGS                                    */}
          {/* =============================================================== */}
          {activeSection === 'SEC_5_DELIVERY' && (
            <>
              {currentSubTab === 'DELIVERY_SETTINGS' && <AdminWorkflowSettingsSections mode="DELIVERY" />}
              {currentSubTab === 'DELIVERY_CONTROL' && <AdminDeliveryControlTab />}
              {currentSubTab === 'DELIVERY_BOYS' && <DeliveryBoyManagementPanel />}
              {currentSubTab === 'DELIVERY_CLOSING_MONITOR' && <DeliveryClosingMonitor />}
            </>
          )}

          {/* =============================================================== */}
          {/* SECTION 6: AREA, BEAT & VILLAGE MANAGEMENT                      */}
          {/* =============================================================== */}
          {activeSection === 'SEC_6_VILLAGES' && (
            <>
              {currentSubTab === 'VILLAGES_BEATS' && <AreaBeatVillageManager />}
              {currentSubTab === 'SALESMAN_AREA_ASSIGN' && <SalesmanAreaAssignmentManager />}
              {currentSubTab === 'LEGACY_BEAT_OVERVIEW' && <AdminBeatsTab />}
              {currentSubTab === 'FIELD_GPS' && <GoogleMapLiveTracking />}
            </>
          )}

          {/* =============================================================== */}
          {/* SECTION 6A: LIVE TRACKING & EMPLOYEE ACTIVITY                    */}
          {/* =============================================================== */}
          {activeSection === 'SEC_LIVE_TRACKING' && <LiveTrackingAndActivityPanel />}

          {/* =============================================================== */}
          {/* SECTION 7: COLLECTION & CASH CLOSING SETTINGS                   */}
          {/* =============================================================== */}
          {activeSection === 'SEC_7_COLLECTIONS' && (
            <>
              {currentSubTab === 'BANKING_UPI' && <AdminBankingUpiTab key="BANK_TAB" initialTab="BANKS" />}
              {currentSubTab === 'GATEWAY_CONFIG' && <AdminBankingUpiTab key="GW_TAB" initialTab="GATEWAY" />}
              {currentSubTab === 'PAYMENT_CONTROL' && <PaymentControlCentre />}
              {currentSubTab === 'PAYMENT_VERIFICATION' && <AdminBankingUpiTab key="VERIFY_TAB" initialTab="RECONCILIATION" />}
              {currentSubTab === 'COLLECTION_SETTINGS' && <AdminWorkflowSettingsSections mode="COLLECTION" />}
              {currentSubTab === 'SALES_COLLECTION_CONTROL' && <AdminSalesCollectionControlTab />}
              {currentSubTab === 'PAYMENTS_LEDGER' && (
                <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-6 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--erp-border)] pb-4">
                    <div>
                      <h3 className="font-bold text-base">कलेक्शन व भुगतान खाता (Central Payments Ledger)</h3>
                      <p className="text-xs text-[var(--erp-muted)]">
                        लंबित चेक व भुगतान को यहीं से अप्रूव या अस्वीकार करें, रिवर्सल पर मूल प्रविष्टि सुरक्षित रहती है
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/30 tabular-nums">
                      कुल सत्यापित वसूली: ₹{totalPaymentsCollected.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="relative w-full sm:w-80">
                    <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--erp-muted)]" />
                    <input
                      type="text"
                      placeholder="रसीद सं, दुकान, कलेक्टर खोजें..."
                      value={paymentSearch}
                      onChange={(e) => setPaymentSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] text-xs"
                    />
                  </div>

                  <div className="overflow-x-auto border border-[var(--erp-border)] rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[var(--erp-surface-2)] text-[var(--erp-muted)] font-bold border-b border-[var(--erp-border)] uppercase tracking-wider text-[11px]">
                        <tr>
                          <th className="py-3 px-3">रसीद सं.</th>
                          <th className="py-3 px-3">दुकान / रिटेलर</th>
                          <th className="py-3 px-3">कलेक्टर</th>
                          <th className="py-3 px-3">मोड / विवरण</th>
                          <th className="py-3 px-3 text-right">राशि (₹)</th>
                          <th className="py-3 px-3 text-center">स्थिति</th>
                          <th className="py-3 px-3 text-center">एडमिन कार्रवाई</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--erp-border)]">
                        {payments
                          .filter(
                            (p) =>
                              p.receiptNumber.toLowerCase().includes(paymentSearch.toLowerCase()) ||
                              p.retailerName.toLowerCase().includes(paymentSearch.toLowerCase()) ||
                              p.collectorName.toLowerCase().includes(paymentSearch.toLowerCase())
                          )
                          .map((p) => (
                            <tr key={p.id} className="hover:bg-[var(--erp-surface-2)] transition">
                              <td className="py-3 px-3 font-mono font-bold">{p.receiptNumber}</td>
                              <td className="py-3 px-3">
                                <div className="font-semibold">{p.retailerName}</div>
                                <div className="text-[11px] text-[var(--erp-muted)]">{p.village}</div>
                              </td>
                              <td className="py-3 px-3">
                                {p.collectorName}{' '}
                                <span className="text-[10px] text-[var(--erp-muted)]">({p.collectedByRole})</span>
                              </td>
                              <td className="py-3 px-3">
                                <div className="font-bold">{p.mode}</div>
                                <div className="text-[11px] text-[var(--erp-muted)] font-mono">
                                  {p.upiTxnId || (p.chequeNumber ? `Chq: ${p.chequeNumber} (${p.chequeBank})` : 'Cash / Direct')}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                ₹{p.amount.toLocaleString('en-IN')}
                              </td>
                              <td className="py-3 px-3 text-center font-bold text-[11px]">
                                <span
                                  className={
                                    p.status === 'VERIFIED'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : p.status === 'REJECTED' || p.status === 'REVERSED'
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : 'text-amber-600 dark:text-amber-400'
                                  }
                                >
                                  {p.status}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-center">
                                <div className="flex items-center justify-center gap-1">
                                  {p.status === 'PENDING_APPROVAL' && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => approvePayment(p.id)}
                                        className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 transition cursor-pointer"
                                        title="भुगतान स्वीकृत करें"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => rejectPayment(p.id)}
                                        className="p-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 transition cursor-pointer"
                                        title="भुगतान अस्वीकृत करें"
                                      >
                                        <XCircle className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    disabled={p.status === 'REVERSED'}
                                    onClick={() => {
                                      setReverseTargetPayment(p);
                                      setReversalReason('');
                                    }}
                                    className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 text-rose-600 dark:text-rose-400 transition cursor-pointer"
                                    title="भुगतान रिवर्स करें"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>

                  {reverseTargetPayment && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/70 p-4 backdrop-blur-xs">
                      <div className="w-full max-w-md bg-[var(--erp-surface)] rounded-2xl shadow-2xl border border-[var(--erp-border)] p-6 space-y-4">
                        <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
                          <AlertTriangle className="w-6 h-6" />
                          <h3 className="font-bold text-base text-[var(--erp-text)]">भुगतान रिवर्सल (Payment Reversal)</h3>
                        </div>
                        <p className="text-xs text-[var(--erp-muted)]">
                          रसीद <strong>"{reverseTargetPayment.receiptNumber}"</strong> ({reverseTargetPayment.retailerName} · ₹
                          {reverseTargetPayment.amount.toLocaleString('en-IN')}) डिलीट नहीं होगी, बल्कि{' '}
                          <strong>REVERSED</strong> दर्ज होकर बकाया वापस जुड़ेगा।
                        </p>
                        <div>
                          <label className="block text-xs font-bold mb-1">रिवर्सल का अनिवार्य कारण *</label>
                          <input
                            type="text"
                            required
                            placeholder="उदा. चेक बाउंस / गलत अमाउंट एंट्री"
                            value={reversalReason}
                            onChange={(e) => setReversalReason(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] text-xs"
                          />
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => setReverseTargetPayment(null)}
                            className="px-4 py-2 rounded-xl border border-[var(--erp-border)] font-bold text-xs cursor-pointer"
                          >
                            रद्द करें
                          </button>
                          <button
                            type="button"
                            disabled={!reversalReason.trim()}
                            onClick={async () => {
                              if (!reversalReason.trim()) return;
                              await reversePayment(reverseTargetPayment.id, reversalReason.trim());
                              setReverseTargetPayment(null);
                            }}
                            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs cursor-pointer"
                          >
                            रिवर्सल पुष्टि करें
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
              {currentSubTab === 'DAY_BOOK' && <BillerDayBookPanel />}
              {currentSubTab === 'CASH_HANDOVERS' && <EmployeeCashHandoverCentre />}
              {currentSubTab === 'OFFICE_CLOSING' && <DailyOfficeClosingPanel isAdminView={true} />}
              {currentSubTab === 'DAY_CLOSINGS' && (
                <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-6 shadow-xs space-y-4">
                  <div>
                    <h3 className="font-bold text-base">फील्ड सेल्समैन व बिलर डे क्लोजिंग (Day Closing &amp; Handover)</h3>
                    <p className="text-xs text-[var(--erp-muted)]">
                      Review end-of-day cash handover, visit counts and order summaries
                    </p>
                  </div>
                  {dayClosings.length === 0 ? (
                    <div className="text-center py-8 text-[var(--erp-muted)] text-xs border border-dashed border-[var(--erp-border)] rounded-xl">
                      आज की कोई फील्ड सेल्समैन डे क्लोजिंग रिपोर्ट जमा नहीं हुई है।
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {dayClosings.map((c) => (
                        <div
                          key={c.id}
                          className="p-4 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs space-y-2"
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="font-bold text-sm">{c.salesmanName}</h4>
                              <p className="text-[var(--erp-muted)]">{c.beatName}</p>
                            </div>
                            <span
                              className={`text-[11px] font-bold ${
                                c.status === 'VERIFIED_BY_ADMIN'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {c.status === 'VERIFIED_BY_ADMIN' ? 'सत्यापित (Verified)' : 'जांच लंबित'}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 py-2 border-y border-[var(--erp-border)] font-mono tabular-nums">
                            <div>
                              <span className="text-[10px] text-[var(--erp-muted)] block">विज़िट्स</span>
                              <span className="font-bold">{c.visitedShops} / {c.totalAssignedShops}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-[var(--erp-muted)] block">कुल आर्डर्स</span>
                              <span className="font-bold text-[var(--erp-primary)]">
                                {c.ordersCount} (₹{c.totalOrderValue.toLocaleString('en-IN')})
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] text-[var(--erp-muted)] block">कैश जमा</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                ₹{c.cashCollected.toLocaleString('en-IN')}
                              </span>
                            </div>
                          </div>
                          <div className="flex justify-between items-center pt-2">
                            <span className="text-[10px] text-[var(--erp-muted)]">
                              समय: {new Date(c.submittedAt).toLocaleTimeString()}
                            </span>
                            {c.status !== 'VERIFIED_BY_ADMIN' && (
                              <button
                                type="button"
                                onClick={() => verifyDayClosing(c.id)}
                                className="px-3 py-1 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition cursor-pointer"
                              >
                                सत्यापित करें (Verify Handover)
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="pt-4 border-t border-[var(--erp-border)]">
                    <BillerDailyClosingPanel isAdminView={true} />
                  </div>
                </div>
              )}
              {currentSubTab === 'CREDIT_DEBIT_NOTES' && (
                <AdminBillingFinanceTab initialView="CREDIT_NOTES" onViewOrderInvoice={setSelectedInvoiceOrder} />
              )}
              {currentSubTab === 'RECONCILIATION' && (
                <AdminBillingFinanceTab initialView="RECONCILIATION" onViewOrderInvoice={setSelectedInvoiceOrder} />
              )}
              {currentSubTab === 'REOPEN_CLOSED' && <AdminRestrictedCorrectionModal />}
            </>
          )}

          {/* =============================================================== */}
          {/* SECTION 8: EXPENSE & APPROVAL SETTINGS                          */}
          {/* =============================================================== */}
          {activeSection === 'SEC_8_EXPENSES' && (
            <>
              {currentSubTab === 'EXPENSES_APPROVALS' && <AdminHrExpensesTab />}
              {currentSubTab === 'CENTRAL_APPROVALS' && (
                <AdminApprovalsTab
                  initialSubTab={approvalInitialSubTab}
                  onViewOrderInvoice={setSelectedInvoiceOrder}
                />
              )}
            </>
          )}

          {/* =============================================================== */}
          {/* SECTION 9: SHOPKEEPER & CREDIT SETTINGS                         */}
          {/* =============================================================== */}
          {activeSection === 'SEC_9_SHOPKEEPERS' && (
            <>
              {currentSubTab === 'KYC_VERIFICATION' && <ShopkeeperKycVerificationPanel />}
              {currentSubTab === 'ACCOUNT_LOGINS' && <ShopkeeperAccountLoginManager />}
              {currentSubTab === 'SHOPKEEPER_CREDIT_POLICY' && (
                <AdminWorkflowSettingsSections mode="SHOPKEEPER_CREDIT" />
              )}
              {currentSubTab === 'RETAILERS_ALL' && (
                <AdminRetailersTab key="RET_ALL" initialFilter="ALL" onViewOrderInvoice={setSelectedInvoiceOrder} />
              )}
              {currentSubTab === 'RETAILERS_PENDING' && (
                <AdminRetailersTab key="RET_PENDING" initialFilter="PENDING_APPROVAL" onViewOrderInvoice={setSelectedInvoiceOrder} />
              )}
              {currentSubTab === 'RETAILERS_HOLD' && (
                <AdminRetailersTab key="RET_HOLD" initialFilter="HOLD" onViewOrderInvoice={setSelectedInvoiceOrder} />
              )}
              {currentSubTab === 'OUTSTANDING' && <AdminOutstandingAgingTab />}
              {currentSubTab === 'COMPLAINTS' && <AdminComplaintsTab />}
            </>
          )}

          {/* =============================================================== */}
          {/* SECTION 10: WEBSITE & CONTENT MANAGEMENT                        */}
          {/* =============================================================== */}
          {activeSection === 'SEC_10_WEBSITE_CMS' && (
            <>
              {currentSubTab === 'CATALOGUE_PDFS' ? (
                <AdminCataloguePdfTab />
              ) : (
                <AdminFrontPageCmsTab />
              )}
            </>
          )}

          {/* =============================================================== */}
          {/* SECTION 11: NOTIFICATION SETTINGS                               */}
          {/* =============================================================== */}
          {activeSection === 'SEC_11_NOTIFICATIONS' && (
            <AdminNotificationsControlTab
              key={currentSubTab === 'EMP_TERMS' ? 'EMP_TERMS_TAB' : 'NOTIF_TAB'}
              initialSubTab={currentSubTab === 'EMP_TERMS' ? 'TERMS' : undefined}
            />
          )}

          {/* =============================================================== */}
          {/* SECTION 11A: MONIKA TEAM CHAT                                   */}
          {/* =============================================================== */}
          {activeSection === 'SEC_TEAM_CHAT' && <TeamChatModule />}

          {/* =============================================================== */}
          {/* SECTION 12: REPORTS & DATA ACCESS                               */}
          {/* =============================================================== */}
          {activeSection === 'SEC_12_REPORTS' && (
            <>
              {currentSubTab === 'PROFIT_LOSS' && <ProfitAndLossPanel />}
              {currentSubTab === 'DAILY_PACKING_REPORT' && <DailyPackingReportPanel />}
              {currentSubTab === 'DELIVERY_DAILY_REPORTS' && <DeliveryDailyReportsPanel />}
              {currentSubTab === 'REPORT_HISTORY' && <ReportHistoryPanel />}
              {currentSubTab === 'MASTER_REPORTS' && <AdminReportsTab />}
            </>
          )}

          {/* =============================================================== */}
          {/* SECTION 13: SECURITY & LOGIN SETTINGS                           */}
          {/* =============================================================== */}
          {activeSection === 'SEC_13_SECURITY' && (
            <>
              {currentSubTab === 'SECURITY_BACKUPS' && <AdminSystemSecurityTab />}
              {currentSubTab === 'ACTIVE_SESSIONS' && (
                <AdminUsersDirectoryTab
                  key="SEC13_SESS"
                  initialSubView="LOGIN_SECURITY"
                  onOpenPermissionsForUser={(userId) => {
                    setSelectedPermissionUserId(userId);
                    openSection('SEC_2_PERMISSIONS', 'GRANULAR_USER');
                  }}
                />
              )}
              {currentSubTab === 'GLOBAL_SETTINGS' && <AdminGlobalSettingsTab onNavigateTab={mapGlobalTab} />}
              {currentSubTab === 'FIRM_PROFILE' && (
                <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-6 shadow-xs space-y-6 max-w-4xl">
                  <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-4">
                    <div>
                      <h3 className="font-bold text-base">कंपनी प्रोफाइल व फर्म विवरण</h3>
                      <p className="text-xs text-[var(--erp-muted)]">
                        फर्म का नाम, मालिक, बिलर फोन, GSTIN नंबर व पता अपडेट करें
                      </p>
                    </div>
                    {settingsSavedMsg && (
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        ✓ सेटिंग्स सुरक्षित हो गईं!
                      </span>
                    )}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      updateCompanySettings(companyForm);
                      setSettingsSavedMsg(true);
                      setTimeout(() => setSettingsSavedMsg(false), 2500);
                    }}
                    className="space-y-4 text-xs"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-bold mb-1">फर्म / एजेंसी का नाम:</label>
                        <input
                          type="text"
                          value={companyForm.companyName}
                          onChange={(e) => setCompanyForm((prev) => ({ ...prev, companyName: e.target.value }))}
                          required
                          className="w-full px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">टैगलाइन:</label>
                        <input
                          type="text"
                          value={companyForm.tagline}
                          onChange={(e) => setCompanyForm((prev) => ({ ...prev, tagline: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">मालिक / एडमिन का नाम:</label>
                        <input
                          type="text"
                          value={companyForm.ownerName}
                          onChange={(e) => setCompanyForm((prev) => ({ ...prev, ownerName: e.target.value }))}
                          required
                          className="w-full px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">मालिक फोन (Admin Phone):</label>
                        <input
                          type="tel"
                          value={companyForm.adminPhone}
                          onChange={(e) => setCompanyForm((prev) => ({ ...prev, adminPhone: e.target.value }))}
                          required
                          className="w-full px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">बिलर नाम:</label>
                        <input
                          type="text"
                          value={companyForm.billerName}
                          onChange={(e) => setCompanyForm((prev) => ({ ...prev, billerName: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">बिलर फोन:</label>
                        <input
                          type="tel"
                          value={companyForm.billerPhone}
                          onChange={(e) => setCompanyForm((prev) => ({ ...prev, billerPhone: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">GSTIN नंबर:</label>
                        <input
                          type="text"
                          value={companyForm.gstNumber}
                          onChange={(e) => setCompanyForm((prev) => ({ ...prev, gstNumber: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-mono font-bold uppercase"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">व्हाट्सएप सपोर्ट नंबर:</label>
                        <input
                          type="tel"
                          value={companyForm.whatsappSupportNumber}
                          onChange={(e) => setCompanyForm((prev) => ({ ...prev, whatsappSupportNumber: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-mono"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block font-bold mb-1">गोडाउन / ऑफिस का पता:</label>
                        <input
                          type="text"
                          value={companyForm.address}
                          onChange={(e) => setCompanyForm((prev) => ({ ...prev, address: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">शहर, राज्य, पिनकोड:</label>
                        <input
                          type="text"
                          value={companyForm.cityStatePin}
                          onChange={(e) => setCompanyForm((prev) => ({ ...prev, cityStatePin: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold mb-1">इंस्टाग्राम प्रोफाइल लिंक:</label>
                        <input
                          type="url"
                          value={companyForm.instagramUrl || ''}
                          onChange={(e) => setCompanyForm((prev) => ({ ...prev, instagramUrl: e.target.value }))}
                          placeholder="https://instagram.com/yourhandle"
                          className="w-full px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]"
                        />
                      </div>
                    </div>
                    <div className="pt-4 border-t border-[var(--erp-border)] flex justify-end gap-2">
                      <button
                        type="submit"
                        className="px-5 py-2.5 bg-[var(--erp-primary)] hover:opacity-90 text-white rounded-xl font-bold flex items-center gap-2 shadow-xs transition cursor-pointer"
                      >
                        <Save className="w-4 h-4" />
                        <span>कंपनी सेटिंग्स सुरक्षित करें</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}
              {currentSubTab === 'MY_ACCOUNT' && <AccountCenterPanel initialTab="PROFILE" />}
            </>
          )}

          {/* =============================================================== */}
          {/* SECTION 14: SYSTEM ACTIVITY & CHANGE HISTORY                    */}
          {/* =============================================================== */}
          {activeSection === 'SEC_14_AUDIT' && <AdminAuditHistoryTab />}
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Admin Quick Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--erp-surface)]/95 backdrop-blur-md border-t border-[var(--erp-border)] pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(15,23,42,0.06)]"
      >
        <div className="grid grid-cols-5 gap-0.5 px-1 py-1">
          {[
            { key: 'OVERVIEW' as ControlSectionKey, label: language === 'hi' ? 'होम' : 'Home', icon: LayoutDashboard },
            { key: 'SEC_3_ORDERS' as ControlSectionKey, label: language === 'hi' ? 'ऑर्डर्स' : 'Orders', icon: ShoppingCart },
            { key: 'SEC_9_SHOPKEEPERS' as ControlSectionKey, label: language === 'hi' ? 'दुकानें' : 'Shops', icon: Store },
            { key: 'SEC_7_COLLECTIONS' as ControlSectionKey, label: language === 'hi' ? 'कलेक्शन' : 'Pay', icon: WalletCards },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => openSection(item.key)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[46px] px-1 py-1 rounded-lg transition cursor-pointer ${
                  active
                    ? 'text-[var(--erp-primary)] bg-[var(--erp-surface-2)] font-bold'
                    : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)] font-medium'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] leading-tight truncate max-w-full">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 min-h-[46px] px-1 py-1 rounded-lg text-[var(--erp-muted)] hover:text-[var(--erp-text)] font-medium cursor-pointer"
          >
            <Menu className="w-4 h-4" />
            <span className="text-[10px] leading-tight">{language === 'hi' ? 'मेनू' : 'More'}</span>
          </button>
        </div>
      </nav>

      {/* Invoice Viewer Modal */}
      <InvoiceViewModal
        order={selectedInvoiceOrder}
        isOpen={!!selectedInvoiceOrder}
        onClose={() => setSelectedInvoiceOrder(null)}
      />
    </div>
  );
};
