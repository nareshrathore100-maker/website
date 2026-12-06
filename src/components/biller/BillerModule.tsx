import React, { useState, useMemo } from 'react';
import {
  Building2,
  FileText,
  Link as LinkIcon,
  CheckCircle2,
  Truck,
  Eye,
  ExternalLink,
  Search,
  Store,
  UserCheck,
  Briefcase,
  Edit,
  Save,
  X,
  Package,
  AlertTriangle,
  KeyRound,
  Upload,
  IndianRupee,
  Lock,
  Unlock,
  Bell,
  Plus,
  PhoneCall,
  Calendar,
  Activity,
  Trash2,
  MessageSquare,
  ShieldCheck,
  LayoutDashboard,
  WalletCards,
  BarChart3,
  ClipboardCheck,
  Download,
  Printer,
  Camera,
  Globe,
  Image as ImageIcon,
  XCircle,
  Sparkles,
  MapPin,
  FileSpreadsheet,
  Landmark,
  Wallet,
  Layers,
  Building,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  Order,
  Retailer,
  CustomerCategory,
  ProductAvailability,
  Product,
  PaymentCollection,
  PaymentMode,
  NoticeCategory,
  ComplaintEntry,
  ComplaintStatus,
  FollowUpEntry,
  CashHandoverRecord,
} from '../../types';
import { InvoiceViewModal } from '../common/InvoiceViewModal';
import { PhotoOrderViewerModal } from '../common/PhotoOrderViewerModal';
import { PhotoOrderSplitEntryModal } from '../common/PhotoOrderSplitEntryModal';
import { DeliveryProofViewerModal } from '../common/DeliveryProofViewerModal';
import { AdminNotificationsControlTab } from '../admin/AdminNotificationsControlTab';
import { ROLE_MENU_REGISTRY } from '../../utils/menuRegistry';
import { RoleSidebarLayout, SidebarMenuNode } from '../layout/RoleSidebarLayout';
import { ExpenseWorkspace } from '../common/ExpenseWorkspace';
import { AccountCenterPanel } from '../common/AccountCenterPanel';
import { BillerSalesmanOrdersPanel } from './BillerSalesmanOrdersPanel';
import { BillerDailyClosingPanel } from './BillerDailyClosingPanel';
import { DeliveryDiscrepancySection } from './DeliveryDiscrepancySection';
import { AreaBeatVillageManager } from '../common/AreaBeatVillageManager';
import { SalesmanAreaAssignmentManager } from '../common/SalesmanAreaAssignmentManager';
import { DeliveryBoyManagementPanel } from '../common/DeliveryBoyManagementPanel';
import { DeliveryClosingMonitor } from '../common/DeliveryClosingMonitor';
import { BulkImportModal } from '../common/BulkImportModal';
import { PaymentVerificationCentre } from '../common/PaymentVerificationCentre';
import { AdminBankingUpiTab } from '../admin/AdminBankingUpiTab';
import { AdminComplaintsTab } from '../admin/AdminComplaintsTab';
import { AdminCataloguePdfTab } from '../admin/AdminCataloguePdfTab';
import { AdminMonitoringDelayTab } from '../admin/AdminMonitoringDelayTab';
import { OverriddenDeliveriesAndShortagePanel } from '../common/OverriddenDeliveriesAndShortagePanel';
import { LiveTrackingAndActivityPanel } from '../common/LiveTrackingAndActivityPanel';
import { ShopkeeperKycVerificationPanel } from '../common/ShopkeeperKycVerificationPanel';
import { ShopkeeperAccountLoginManager } from '../admin/ShopkeeperAccountLoginManager';
import { PaymentControlCentre } from '../common/PaymentControlCentre';
import { EmployeeKycVerificationPanel } from '../admin/EmployeeKycVerificationPanel';
import {
  PackerStatusSummaryCard,
  isOrderPackedByPacker,
  isOrderPackingInProgressByPacker,
} from '../common/OrderLockUtils';
import { SparkKpiCard } from '../common/ErpCharts';
import { StockInwardPanel } from '../common/StockInwardPanel';
import { BillerDayBookPanel } from './BillerDayBookPanel';
import { EmployeeCashHandoverCentre } from './EmployeeCashHandoverCentre';
import { DailyOfficeClosingPanel } from './DailyOfficeClosingPanel';
import { ProfitAndLossPanel } from '../admin/ProfitAndLossPanel';
import { ReportHistoryPanel } from '../common/ReportHistoryPanel';
import { TeamChatModule } from '../chat/TeamChatModule';
import { DailyPackingReportPanel } from '../packing/DailyPackingReportPanel';
import { SelfPackWorkbenchModal } from './SelfPackWorkbenchModal';
import { DeliveryDailyReportsPanel } from '../reports/DeliveryDailyReportsPanel';
import { BillerOrderWorkflowBoard, WorkflowSectionId } from './BillerOrderWorkflowBoard';
import { BillerShopManagementPanel } from './BillerShopManagementPanel';
import { BillerAccountAdjustmentPanel } from './BillerAccountAdjustmentPanel';
import { BillerProductCompanySortPanel } from './BillerProductCompanySortPanel';
import { BillerReportsSuitePanel } from './BillerReportsSuitePanel';

type BillerTab =
  | 'READY_FOR_BILLING'
  | 'DELIVERY_MANAGEMENT'
  | 'PACKING_APPROVALS'
  | 'AWAITING_PACKING'
  | 'BILLED_DISPATCHED'
  | 'COLLECTION_MANAGEMENT'
  | 'SALESMAN_MONITORING'
  | 'PAYMENTS'
  | 'SHOPKEEPERS'
  | 'PRODUCTS'
  | 'OPERATIONS'
  | 'NOTIF_CONTROLS';

export const BillerModule: React.FC = () => {
  const {
    currentUser,
    orders,
    users,
    retailers,
    products,
    companies,
    payments,
    packingRequests,
    billCorrections,
    paymentCorrections,
    productChangeRequests,
    shopkeeperNotices,
    complaints,
    followUps,
    shopVisits,
    auditLogs,
    staffExpenses,
    companySettings,
    contactSettings,
    deliveryCollectionEntries,
    salesmanCollectionEntries,
    cashHandoverRecords,
    collectionCorrectionRequests,
    invoiceUpdateHistory,
    packingActivityLogs,
    creditApprovalRequests,
    deliveryAssignmentHistory,
    schemeTemplates,
    websiteBanners,
    villages: villageMaster,
    openingBalanceHistory,
    createOrder,
    reassignStuckPacker,
    linkBusyInvoice,
    submitBillCorrection,
    updateDeliverySchedule,
    resolvePackingRequest,
    submitSelfPacking,
    assignDeliveryOrder,
    bulkAssignDeliveryOrders,
    resolveDeliveryReschedule,
    updateRetailerCreditSettings,
    updateBusyOutstanding,
    updateRetailerOpeningBalance,
    resolveCreditApproval,
    reconcileDeliveryCollection,
    verifyCollectionEntry,
    verifyCashHandover,
    resolveCollectionCorrection,
    allocatePaymentToInvoices,
    reconcileCollectionInBusy,
    updateRetailer,
    approveShopkeeper,
    updateRetailerStatus,
    approveProfileEdit,
    resetRetailerPassword,
    setRetailerLock,
    createShopkeeperNotice,
    deleteNotice,
    addProduct,
    updateProduct,
    updateProductAvailability,
    createCompanyMaster,
    approvePayment,
    correctPayment,
    updateComplaint,
    billerFollowUpAction,
    calculateAppliedSchemes,
    verifyOrderPacking,
    reopenOrderPacking,
    reviewSchemeTemplate,
    reviewWebsiteBanner,
    chatUnreadCount,
    openOrderDiscussion,
    billerModifyOrder,
    resolvePackingClarification,
    changeOrderPackingPriority,
    dispatchSelectionRequests,
    externalUpiSubmissions,
    resolveDispatchSelection,
  } = useApp();

  const [activeMenuKey, setActiveMenuKey] = useState<string>('BL_DASHBOARD');
  const [activeSubmenuKey, setActiveSubmenuKey] = useState<string>('BL_DASH_OVERVIEW');
  const [activeBillerTab, setActiveBillerTab] = useState<BillerTab>('READY_FOR_BILLING');
  const [shopkeeperSubTab, setShopkeeperSubTab] = useState<'WORKSPACE' | 'DIRECTORY' | 'LOGINS'>('WORKSPACE');
  const [workflowSection, setWorkflowSection] = useState<WorkflowSectionId>('NEW_PENDING');
  const [workflowSourceFilter, setWorkflowSourceFilter] = useState<'ALL' | 'SHOPKEEPER' | 'SALESMAN' | 'BILLER' | undefined>(undefined);
  const [colQuickView, setColQuickView] = useState<string>('ALL');

  React.useEffect(() => {
    const onGlobalNav = (ev: Event) => {
      const detail = (ev as CustomEvent<{ targetTab?: string }>).detail;
      if (!detail?.targetTab) return;
      if (detail.targetTab === 'orders' || detail.targetTab === 'billing') {
        setActiveMenuKey('BL_BILLING');
        setActiveSubmenuKey('BL_BILL_READY');
        setActiveBillerTab('READY_FOR_BILLING');
      } else if (detail.targetTab === 'delivery') {
        setActiveMenuKey('BL_DELIVERY');
        setActiveSubmenuKey('BL_DEL_ASSIGN');
        setActiveBillerTab('DELIVERY_MANAGEMENT');
      } else if (detail.targetTab === 'finance') {
        setActiveMenuKey('BL_COLLECTION');
        setActiveSubmenuKey('BL_COL_STAFF');
        setActiveBillerTab('COLLECTION_MANAGEMENT');
      } else if (detail.targetTab === 'expenses') {
        setActiveMenuKey('BL_EXPENSE_APPROVALS');
        setActiveSubmenuKey('BL_EXP_APP_PENDING');
      }
    };
    window.addEventListener('erp:navigate', onGlobalNav);
    return () => window.removeEventListener('erp:navigate', onGlobalNav);
  }, []);
  const [reqNoteMap, setReqNoteMap] = useState<Record<string, string>>({});
  const [reqConsentMap, setReqConsentMap] = useState<Record<string, boolean>>({});

  const [selectedOrderForBilling, setSelectedOrderForBilling] = useState<Order | null>(null);
  const [selectedInvoiceView, setSelectedInvoiceView] = useState<Order | null>(null);
  const [selectedProofOrder, setSelectedProofOrder] = useState<Order | null>(null);
  const [viewingPhotoOrder, setViewingPhotoOrder] = useState<Order | null>(null);
  const [splitPhotoEntryOrder, setSplitPhotoEntryOrder] = useState<Order | null>(null);
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'SALESMAN' | 'RETAILER' | 'BILLER'>('ALL');
  const [orderCategoryFilter, setOrderCategoryFilter] = useState<
    | 'ALL'
    | 'SHOPKEEPER_SELF'
    | 'SALESMAN_MANUAL'
    | 'SALESMAN_PHOTO'
    | 'NEW'
    | 'PENDING_APPROVAL'
    | 'PACKING_PENDING'
    | 'PACKING_IN_PROGRESS'
    | 'PACKING_COMPLETED'
    | 'BUSY_PENDING'
    | 'INVOICE_UPLOADED'
    | 'DELIVERY_PENDING'
  >('ALL');
  const packersList = useMemo(() => users.filter(u => u.role === 'PACKER'), [users]);
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form states for linking BUSY bill (Reference Upload Only)
  const [busyInvoiceNumber, setBusyInvoiceNumber] = useState('');
  const [busyInvoiceAmount, setBusyInvoiceAmount] = useState<string>('');
  const [busyInvoiceDate, setBusyInvoiceDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [paymentTerms, setPaymentTerms] = useState('15 Days Credit');
  const [busyBillingRemarks, setBusyBillingRemarks] = useState('');
  const [busyInvoiceLink, setBusyInvoiceLink] = useState('');
  const [pdfBase64, setPdfBase64] = useState<string>('');
  const [pdfFilename, setPdfFilename] = useState<string>('');
  const [busySupportingDocUrl, setBusySupportingDocUrl] = useState<string>('');
  const [busySupportingDocName, setBusySupportingDocName] = useState<string>('');
  const [expectedDispatchDate, setExpectedDispatchDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [deliveryDate, setDeliveryDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [deliveryRemarks, setDeliveryRemarks] = useState('');
  const deliveryBoys = users.filter(u => u.role === 'DELIVERY_BOY');
  const [selectedDeliveryBoy, setSelectedDeliveryBoy] = useState('UNASSIGNED');
  const [billingError, setBillingError] = useState<string | null>(null);
  const [submittingBill, setSubmittingBill] = useState(false);

  // Collection Management Filters & Action Modals
  const [colEmpFilter, setColEmpFilter] = useState('ALL');
  const [colRoleFilter, setColRoleFilter] = useState<'ALL' | 'SALESMAN' | 'DELIVERY_BOY'>('ALL');
  const [colDateFrom, setColDateFrom] = useState('');
  const [colDateTo, setColDateTo] = useState('');
  const [colVillageFilter, setColVillageFilter] = useState('ALL');
  const [colShopFilter, setColShopFilter] = useState('ALL');
  const [colModeFilter, setColModeFilter] = useState('ALL');
  const [colInvoiceSearch, setColInvoiceSearch] = useState('');
  const [colVerifyFilter, setColVerifyFilter] = useState('ALL');
  const [colHandoverFilter, setColHandoverFilter] = useState('ALL');

  const [handoverModalTarget, setHandoverModalTarget] = useState<CashHandoverRecord | null>(null);
  const [handoverReceivedAmt, setHandoverReceivedAmt] = useState<number>(0);
  const [handoverDiscrepancyReason, setHandoverDiscrepancyReason] = useState('');

  const [allocModalTarget, setAllocModalTarget] = useState<{
    sourceType: 'SALESMAN' | 'DELIVERY';
    id: string;
    retailerId: string;
    retailerName: string;
    totalAmount: number;
  } | null>(null);
  const [allocDrafts, setAllocDrafts] = useState<Record<string, number>>({});
  const [busyReconVoucherMap, setBusyReconVoucherMap] = useState<Record<string, string>>({});

  // Salesman Monitoring State
  const [monSalesmanId, setMonSalesmanId] = useState<string>('ALL');
  const [monDateFrom, setMonDateFrom] = useState('');
  const [monDateTo, setMonDateTo] = useState('');
  const [monVillageFilter, setMonVillageFilter] = useState('ALL');
  const [monShopFilter, setMonShopFilter] = useState('ALL');
  const [monStatusFilter, setMonStatusFilter] = useState('ALL');

  // Bill Correction Modal
  const [correctingOrder, setCorrectingOrder] = useState<Order | null>(null);
  const [billCorrForm, setBillCorrForm] = useState({
    newBusyInvoiceNumber: '',
    newAmount: 0,
    busyInvoiceDate: '',
    paymentTerms: '',
    billRemarks: '',
    busyAdjustmentRef: '',
    reason: '',
    pdfBase64: '',
  });
  const [billCorrError, setBillCorrError] = useState<string | null>(null);

  // Delivery Schedule / Reschedule Modal
  const [schedulingOrder, setSchedulingOrder] = useState<Order | null>(null);
  const [schedForm, setSchedForm] = useState({
    deliveryBoyId: 'UNASSIGNED',
    expectedDispatchDate: '',
    expectedDeliveryDate: '',
    deliveryRemarks: '',
    reason: '',
  });
  const [schedError, setSchedError] = useState<string | null>(null);

  // Phone Order Modal
  const [phoneOrderOpen, setPhoneOrderOpen] = useState(false);
  const [phoneRetailerId, setPhoneRetailerId] = useState('');
  const [phoneCartQty, setPhoneCartQty] = useState<Record<string, { cartons: number; pieces: number }>>({});
  const [phoneOrderNotes, setPhoneOrderNotes] = useState('');
  const [phoneOrderIsEmergency, setPhoneOrderIsEmergency] = useState(false);
  const [phoneOrderSearch, setPhoneOrderSearch] = useState('');
  const [phoneOrderError, setPhoneOrderError] = useState<string | null>(null);
  const [showPackingReportInReports, setShowPackingReportInReports] = useState(false);
  const [showDeliveryReportsInReports, setShowDeliveryReportsInReports] = useState(true);

  // Biller Modify Order & Packing Clarification Resolution modals
  const [modifyTargetOrder, setModifyTargetOrder] = useState<Order | null>(null);
  const [modifyDraftItems, setModifyDraftItems] = useState<Array<{ productId: string; productName: string; originalQty: number; quantity: number; removed: boolean }>>([]);
  const [modifyReason, setModifyReason] = useState('');
  const [modifyBusy, setModifyBusy] = useState(false);
  const [clarTargetOrder, setClarTargetOrder] = useState<Order | null>(null);
  const [clarTargetId, setClarTargetId] = useState<string>('');
  const [clarResponseText, setClarResponseText] = useState('');
  const [clarBusy, setClarBusy] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [retailerSearchTerm, setRetailerSearchTerm] = useState('');

  // Edit Shopkeeper Modal State
  const [editingRetailer, setEditingRetailer] = useState<Retailer | null>(null);
  const [editForm, setEditForm] = useState({
    shopName: '',
    ownerName: '',
    phone: '',
    whatsappNumber: '',
    villageId: '',
    village: '',
    address: '',
    category: 'RETAILER' as CustomerCategory,
    creditLimit: 25000,
  });

  const [showBulkShopModal, setShowBulkShopModal] = useState(false);
  const [showBulkItemModal, setShowBulkItemModal] = useState(false);
  const [showBankingPanel, setShowBankingPanel] = useState(false);

  // Opening Balance Modal State
  const [obTarget, setObTarget] = useState<Retailer | null>(null);
  const [obForm, setObForm] = useState<{
    openingBalance: number;
    openingBalanceType: 'DEBIT' | 'CREDIT' | 'NONE';
    asOnDate: string;
    remarks: string;
  }>({
    openingBalance: 0,
    openingBalanceType: 'DEBIT',
    asOnDate: new Date().toISOString().split('T')[0],
    remarks: '',
  });
  const [savingOb, setSavingOb] = useState(false);

  // Shopkeeper Village-Verified Approval & Reject Modal State
  const [approveTarget, setApproveTarget] = useState<Retailer | null>(null);
  const [approveVillageId, setApproveVillageId] = useState('');
  const [approveCreditLimit, setApproveCreditLimit] = useState(25000);
  const [approveTempPass, setApproveTempPass] = useState('monika123');
  const [approveReviewNote, setApproveReviewNote] = useState('');
  const [rejectTarget, setRejectTarget] = useState<Retailer | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState<Retailer | null>(null);
  const [newTempPass, setNewTempPass] = useState('monika@2026');
  const [newLoginId, setNewLoginId] = useState('');

  // Dual Lock Modal
  const [lockTarget, setLockTarget] = useState<{
    retailer: Retailer;
    lockType: 'ORDER_LOCK' | 'ORDER_UNLOCK' | 'FULL_LOCK' | 'FULL_UNLOCK';
  } | null>(null);
  const [lockReason, setLockReason] = useState('');
  const [lockCondition, setLockCondition] = useState('Overdue भुगतान जमा करने पर अनलॉक होगा');

  // Notice Composer Modal / Panel
  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [noticeForm, setNoticeForm] = useState({
    retailerIds: [] as string[],
    category: 'PAYMENT_REMINDER' as NoticeCategory,
    title: '',
    message: '',
    expiryDate: '',
  });

  // Payment Correction Modal
  const [correctingPayment, setCorrectingPayment] = useState<PaymentCollection | null>(null);
  const [payCorrForm, setPayCorrForm] = useState({
    newAmount: 0,
    newMode: 'CASH' as PaymentMode,
    reason: '',
    notes: '',
  });

  // Product Add & Edit Modals (Operational Master — No Rate/MRP/GST!)
  const [addProdOpen, setAddProdOpen] = useState(false);
  const [groupByCompanyBiller, setGroupByCompanyBiller] = useState(false);
  const [showInlineNewCompBiller, setShowInlineNewCompBiller] = useState(false);
  const [inlineCompNameBiller, setInlineCompNameBiller] = useState('');
  const [inlineCompErrBiller, setInlineCompErrBiller] = useState('');
  const [inlineCompBusyBiller, setInlineCompBusyBiller] = useState(false);
  const [newProdForm, setNewProdForm] = useState({
    name: '',
    hindiName: '',
    company: 'Monika Industries',
    category: 'EDIBLE_OIL' as Product['category'],
    unit: 'Litre',
    casePack: 12,
    packingDetails: '12 Units / Carton',
    stockCases: 20,
    description: '',
  });
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editProdForm, setEditProdForm] = useState({
    name: '',
    hindiName: '',
    company: 'Monika Industries',
    packingDetails: '',
    stockCases: 0,
    changeReason: '',
  });

  // Operations Sub-tabs: Complaints, Follow-ups, Monitors, Design Approvals, Overrides & Shortages
  const [opsSubTab, setOpsSubTab] = useState<'COMPLAINTS' | 'FOLLOWUPS' | 'MONITORS' | 'DESIGN_APPROVALS' | 'SHORTAGES_OVERRIDES'>('COMPLAINTS');
  const [selectedComplaint, setSelectedComplaint] = useState<ComplaintEntry | null>(null);
  const [cmpStatus, setCmpStatus] = useState<ComplaintStatus>('IN_PROGRESS');
  const [cmpReply, setCmpReply] = useState('');
  const [cmpInternalNote, setCmpInternalNote] = useState('');

  const [callbackTarget, setCallbackTarget] = useState<FollowUpEntry | null>(null);
  const [callbackNote, setCallbackNote] = useState('');
  const [callbackMarkDone, setCallbackMarkDone] = useState(true);

  // Option B Direct Billing & Self-Packing Modal State
  const [selfPackOrder, setSelfPackOrder] = useState<Order | null>(null);
  const [selfPackTakeoverReason, setSelfPackTakeoverReason] = useState('');
  const [selfPackBusyInv, setSelfPackBusyInv] = useState('');
  const [selfPackBusyDate, setSelfPackBusyDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [selfPackBusyAmount, setSelfPackBusyAmount] = useState<number>(0);
  const [selfPackExpDelivery, setSelfPackExpDelivery] = useState(() => new Date().toISOString().split('T')[0]);
  const [selfPackItems, setSelfPackItems] = useState<Record<string, { packedQty: number; shortageReason: string; notes: string }>>({});
  const [selfPackCartons, setSelfPackCartons] = useState(0);
  const [selfPackOuterCartons, setSelfPackOuterCartons] = useState(0);
  const [selfPackKatta, setSelfPackKatta] = useState(0);
  const [selfPackBags, setSelfPackBags] = useState(0);
  const [selfPackLoose, setSelfPackLoose] = useState(0);
  const [selfPackShortageReason, setSelfPackShortageReason] = useState('');
  const [selfPackRemarks, setSelfPackRemarks] = useState('');
  const [selfPackPhotoUrl, setSelfPackPhotoUrl] = useState('');
  const [selfPackBusy, setSelfPackBusy] = useState(false);

  // Delivery Management Assignment & Bulk Assignment State
  const [selectedDeliveryIds, setSelectedDeliveryIds] = useState<string[]>([]);
  const [deliveryVillageFilter, setDeliveryVillageFilter] = useState('ALL');
  const [assignModalOrder, setAssignModalOrder] = useState<Order | null>(null);
  const [assignForm, setAssignForm] = useState({
    deliveryBoyId: 'u-delivery-1',
    expectedDeliveryDate: new Date().toISOString().split('T')[0],
    priority: 'NORMAL' as 'URGENT' | 'NORMAL' | 'SCHEDULED',
    collectionInstruction: 'COLLECT_FULL' as NonNullable<Order['collectionInstruction']>,
    collectionTargetAmount: 0,
    collectionInstructionNote: '',
    deliveryRemarks: '',
    reason: '',
  });
  const [bulkAssignOpen, setBulkAssignOpen] = useState(false);
  const [bulkAssignForm, setBulkAssignForm] = useState({
    deliveryBoyId: 'u-delivery-1',
    expectedDeliveryDate: new Date().toISOString().split('T')[0],
    priority: 'NORMAL' as 'URGENT' | 'NORMAL' | 'SCHEDULED',
    collectionInstruction: 'COLLECT_FULL' as NonNullable<Order['collectionInstruction']>,
    collectionInstructionNote: '',
    reason: '',
    allowReassign: true,
  });
  const [dispatchConfirmChecked, setDispatchConfirmChecked] = useState(false);
  const [dispatchSelRejectMap, setDispatchSelRejectMap] = useState<Record<string, string>>({});
  const [dispatchSelBusyId, setDispatchSelBusyId] = useState<string | null>(null);

  // Credit Customer & BUSY Sync Modal State
  const [creditModalRetailer, setCreditModalRetailer] = useState<Retailer | null>(null);
  const [creditForm, setCreditForm] = useState({
    paymentType: 'CREDIT' as 'CASH' | 'CREDIT' | 'PARTIAL',
    creditFacilityEnabled: true,
    creditLimit: 25000,
    allowedCreditDays: 15,
    creditOrderPermission: true,
    creditStartDate: '',
    creditReviewDate: '',
    specialCreditInstructions: '',
    temporaryCreditHold: false,
    temporaryCreditHoldReason: '',
    busyOutstandingAmount: 0,
    busySyncNote: '',
  });
  const [busyVoucherMap, setBusyVoucherMap] = useState<Record<string, string>>({});

  const perms = companySettings.rolePermissions;
  const bp = currentUser.billerPermissions;
  const isDefaultPrimaryBiller = !bp && currentUser.id === 'u-biller-1';
  const hasWorkPerm = (k: keyof NonNullable<typeof bp>, fallback = true) =>
    bp ? Boolean(bp[k]) : isDefaultPrimaryBiller ? true : fallback;

  const canCreateBusyRef = hasWorkPerm('createBusyInvoiceRef', true);
  const canDirectBilling = hasWorkPerm('directBilling', true);
  const billingPackingCfg = companySettings.billingPackingSettings;
  const isSelfPackEnabledByAdmin =
    billingPackingCfg?.selfPackingEnabled !== false &&
    billingPackingCfg?.packerMode !== 'PACKER_ONLY' &&
    (!billingPackingCfg?.allowedSelfPackingBillerIds?.length ||
      billingPackingCfg.allowedSelfPackingBillerIds.includes(currentUser.id));
  const canSelfPack = hasWorkPerm('selfPacking', true) && isSelfPackEnabledByAdmin;
  const canAssignDeliveryWork = hasWorkPerm('deliveryAssignment', true);
  const canReassignDeliveryWork = hasWorkPerm('deliveryReassignment', true);
  const canHandleCreditOrders = hasWorkPerm('creditOrderHandling', true);
  const canRecordCollection = hasWorkPerm('paymentCollectionEntry', true);
  const canCollectInstruct = hasWorkPerm('paymentCollectionInstructions', true);
  const canViewCentralCollections = hasWorkPerm('viewCentralCollections', true);
  const canVerifyCollections = hasWorkPerm('verifyCollections', true);
  const canVerifyCashHandovers = canVerifyCollections;
  const canReconcileBusyCollections = canRecordCollection;
  const canAllocatePayments = hasWorkPerm('allocatePayments', true);
  const canViewSalesmanOrdersTab = hasWorkPerm('viewSalesmanOrdersMonitor', true);
  const canTakeOverPacking = hasWorkPerm('takeOverPacking', false);
  const canBulkShopImport = hasWorkPerm('bulkShopImport', isDefaultPrimaryBiller);
  const canBulkItemImport = hasWorkPerm('bulkItemImport', isDefaultPrimaryBiller);
  const canManageOpeningBalance = hasWorkPerm('openingBalanceManage', isDefaultPrimaryBiller);
  const canManageRetailerApprovalsPerm = hasWorkPerm('manageRetailerApprovals', true);
  const canVerifyShopkeeperPayments = hasWorkPerm('verifyShopkeeperPayments', isDefaultPrimaryBiller);
  const canManageBankingUpi = hasWorkPerm('manageBankingUpi', false);
  const canViewLiveTrackingPerm = hasWorkPerm('viewLiveTracking', true) && perms?.billerCanViewLiveTracking !== false;
  const canVerifyKycPerm = (perms?.billerCanVerifyKyc !== false || perms?.billerCanApproveRetailers !== false) && canManageRetailerApprovalsPerm;
  const canResetShopkeeperPasswordsPerm =
    hasWorkPerm('resetShopkeeperPasswords', true) &&
    perms?.billerCanResetShopkeeperPasswords !== false &&
    (perms?.billerCanManagePasswords ?? true);
  const canViewPaymentControlPerm =
    hasWorkPerm('viewPaymentControlCentre', true) &&
    perms?.billerCanViewPaymentControlCentre !== false;
  const canVerifyEmpKycPerm =
    hasWorkPerm('manageEmployeeKyc', true) &&
    perms?.billerCanVerifyEmployeeKyc !== false;
  const canManageStockInwardPerm = hasWorkPerm('manageStockInward', true);
  const canViewProfitLossPerm = bp?.viewProfitAndLoss === true;
  const canManageDayBookPerm = hasWorkPerm('manageDayBook', true);
  const canSubmitOfficeClosingPerm = hasWorkPerm('submitOfficeClosing', true);
  const canViewReportHistoryPerm = hasWorkPerm('viewReportHistory', true);
  const canExportDeliveryReportsPerm = hasWorkPerm('exportDeliveryReports', true);

  const disabledWorkPermEntries = bp
    ? (
        [
          ['directBilling', 'Direct Billing'],
          ['selfPacking', 'Self Packing'],
          ['submitPackingDetails', 'Submit Packing Details'],
          ['createBusyInvoiceRef', 'BUSY Invoice Ref'],
          ['uploadBusyPdf', 'BUSY PDF Upload'],
          ['deliveryAssignment', 'Delivery Assignment'],
          ['deliveryReassignment', 'Delivery Reassignment'],
          ['creditOrderHandling', 'Credit Order Handling'],
          ['paymentCollectionEntry', 'Payment Collection & BUSY Reconcile'],
          ['paymentCollectionInstructions', 'Collection Instructions'],
          ['viewCentralCollections', 'Central Collection Desk'],
          ['verifyCollections', 'Verify Digital/Cheque/Cash Collections'],
          ['allocatePayments', 'Multi-Invoice Payment Allocation'],
          ['viewSalesmanOrdersMonitor', 'Salesman Orders Monitor'],
          ['bulkShopImport', 'Bulk Shopkeeper Import'],
          ['bulkItemImport', 'Bulk Item Import'],
          ['openingBalanceManage', 'Opening Balance Management'],
          ['manageRetailerApprovals', 'Shopkeeper Approval & Village Verification'],
          ['verifyShopkeeperPayments', 'Verify Shopkeeper Payments'],
          ['manageBankingUpi', 'Company Bank & UPI Management'],
          ['viewLiveTracking', 'Live Tracking & Employee Activity'],
          ['resetShopkeeperPasswords', 'Reset Shopkeeper Passwords'],
          ['viewPaymentControlCentre', 'Payment & Collection Control Centre'],
          ['manageEmployeeKyc', 'Verify Employee KYC & Documents'],
        ] as const
      ).filter(([key]) => bp[key] === false)
    : [];

  const canApproveRetailers = (perms?.billerCanApproveRetailers ?? true) && canManageRetailerApprovalsPerm;
  const canManagePasswords = perms?.billerCanManagePasswords ?? true;
  const canChangeAvailability = perms?.billerCanChangeProductAvailability ?? true;
  const canApprovePacking = perms?.billerCanApprovePackingChanges !== false;
  const canCreatePhoneOrder = perms?.billerCanCreatePhoneOrder !== false;
  const canEditBills = perms?.billerCanEditBills !== false;
  const canApprovePayments = perms?.billerCanApprovePayments !== false;
  const canCorrectPayments = perms?.billerCanCorrectPayments !== false;
  const canTempLockOrders = perms?.billerCanTempLockOrders !== false;
  const canFullLockAccounts = Boolean(perms?.billerCanFullLockAccounts);
  const canSendNotices = perms?.billerCanSendNotices !== false;
  const canAssignDelivery = (perms?.billerCanAssignDelivery !== false) && canAssignDeliveryWork;
  const canManageProducts = perms?.billerCanManageProducts !== false;
  const canManageComplaints = perms?.billerCanManageComplaints !== false;
  const canViewSalesmanMonitor = perms?.billerCanViewSalesmanMonitor !== false;
  const canViewPackerMonitor = perms?.billerCanViewPackerMonitor !== false;
  const canViewDeliveryMonitor = perms?.billerCanViewDeliveryMonitor !== false;
  const canManageNotifications = Boolean(perms?.billerCanManageNotifications);
  const canManageTerms = Boolean(perms?.billerCanManageTerms);
  const canManageContacts = Boolean(perms?.billerCanManageContacts);
  const canOpenNotifControlDesk = canManageNotifications || canManageTerms || canManageContacts || canTempLockOrders;
  const paymentThreshold = perms?.billerPaymentApprovalThreshold ?? 10000;

  const pendingPackingRequests = packingRequests.filter(r => r.status === 'PENDING');
  const pendingCreditApprovals = creditApprovalRequests.filter(c => c.status === 'PENDING');
  const deliveryReadyOrders = orders.filter(
    o =>
      Boolean(o.busyInvoiceNumber) &&
      Boolean(o.packedAt || o.packingCompletedAt || isOrderPackedByPacker(o)) &&
      !o.deliveryBoyId &&
      !['DELIVERED', 'PARTIALLY_DELIVERED', 'CANCELLED', 'REJECTED'].includes(o.status)
  );
  const pendingReschedules = orders.filter(o => o.rescheduleRequest?.status === 'PENDING');

  const notify = (text: string, type: 'ok' | 'err' = 'ok') => {
    setActionMsg({ type, text });
    setTimeout(() => setActionMsg(null), 4500);
  };

  const openSelfPackModal = (order: Order) => {
    setSelfPackOrder(order);
    setSelfPackBusyInv(order.busyInvoiceNumber || `BUSY-INV-${Math.floor(9000 + Math.random() * 999)}`);
    setSelfPackBusyDate(order.busyInvoiceDate || new Date().toISOString().split('T')[0]);
    setSelfPackBusyAmount(order.busyInvoiceAmount || 0);
    setSelfPackExpDelivery(order.expectedDeliveryDate || new Date().toISOString().split('T')[0]);
    const itemMap: Record<string, { packedQty: number; shortageReason: string; notes: string }> = {};
    order.items.forEach(it => {
      itemMap[it.productId] = {
        packedQty: it.packedQuantity ?? it.quantity,
        shortageReason: it.quantityChangeReason || '',
        notes: it.packerNotes || '',
      };
    });
    setSelfPackItems(itemMap);
    setSelfPackCartons(order.packedBoxesCount ?? 1);
    setSelfPackOuterCartons(order.outerCartonCount ?? 0);
    setSelfPackKatta(order.packedKattaCount ?? 0);
    setSelfPackBags(order.packedTheliCount ?? 0);
    setSelfPackLoose(order.otherPackageCount ?? 0);
    setSelfPackShortageReason('');
    setSelfPackRemarks(order.selfPackingRemarks || '');
    setSelfPackPhotoUrl(order.selfPackingPhoto || '');
    setSelfPackTakeoverReason('');
  };

  const openAssignModal = (order: Order) => {
    const ret = retailers.find(r => r.id === order.retailerId);
    setDispatchConfirmChecked(false);
    setAssignModalOrder(order);
    setAssignForm({
      deliveryBoyId: order.deliveryBoyId || deliveryBoys[0]?.id || 'u-delivery-1',
      expectedDeliveryDate: order.expectedDeliveryDate || new Date().toISOString().split('T')[0],
      priority: order.deliveryPriority || 'NORMAL',
      collectionInstruction:
        order.collectionInstruction ||
        (ret?.paymentType === 'CASH' ? 'COLLECT_FULL' : ret?.paymentType === 'PARTIAL' ? 'COLLECT_PARTIAL' : 'NO_COLLECTION_CREDIT'),
      collectionTargetAmount: order.collectionTargetAmount ?? (order.busyInvoiceAmount || 0),
      collectionInstructionNote: order.collectionInstructionNote || '',
      deliveryRemarks: order.deliveryRemarks || '',
      reason: '',
    });
  };

  const openCreditModal = (ret: Retailer) => {
    setCreditModalRetailer(ret);
    setCreditForm({
      paymentType: ret.paymentType || 'CREDIT',
      creditFacilityEnabled: ret.creditFacilityEnabled !== false,
      creditLimit: ret.creditLimit || 25000,
      allowedCreditDays: ret.allowedCreditDays ?? 15,
      creditOrderPermission: ret.creditOrderPermission !== false,
      creditStartDate: ret.creditStartDate || '',
      creditReviewDate: ret.creditReviewDate || '',
      specialCreditInstructions: ret.specialCreditInstructions || '',
      temporaryCreditHold: Boolean(ret.temporaryCreditHold),
      temporaryCreditHoldReason: ret.temporaryCreditHoldReason || '',
      busyOutstandingAmount: ret.busyOutstandingAmount ?? ret.currentDue ?? 0,
      busySyncNote: '',
    });
  };

  const isRetailerSelfOrder = (order: Order): boolean =>
    order.placedByRole === 'RETAILER' || order.salesmanId === 'u-retailer';

  // Live Queue counts
  const pendingApprovalOrders = orders.filter(o => o.status === 'PENDING_APPROVAL');
  const approvedOrders = orders.filter(o => o.status === 'APPROVED');
  const awaitingPackingOrders = orders.filter(
    o => o.status === 'PENDING_PACKING' || o.status === 'PACKING_IN_PROGRESS' || o.status === 'PACKING_CORRECTION_PENDING'
  );
  const packedOrders = orders.filter(o => o.status === 'PACKED' || o.status === 'PENDING_BILLING');
  const billedOrders = orders.filter(o =>
    ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'PARTIALLY_DELIVERED', 'FAILED_DELIVERY'].includes(o.status)
  );
  const dispatchedOrders = orders.filter(o =>
    ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status)
  );
  const pendingPayments = payments.filter(p => p.status === 'PENDING_APPROVAL');
  const openComplaints = complaints.filter(c => c.status !== 'RESOLVED' && c.status !== 'CLOSED');
  const pendingFollowUps = followUps.filter(f => f.status === 'PENDING');

  const readyFiltered = packedOrders.filter(o => {
    const isSelf = isRetailerSelfOrder(o);
    const isBillerOrd = o.placedByRole === 'BILLER';
    if (sourceFilter === 'SALESMAN' && (isSelf || isBillerOrd)) return false;
    if (sourceFilter === 'RETAILER' && !isSelf) return false;
    if (sourceFilter === 'BILLER' && !isBillerOrd) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.retailerName.toLowerCase().includes(q) ||
        o.village.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const openBillingModal = (order: Order) => {
    setSelectedOrderForBilling(order);
    setBillingError(null);
    const autoBillNum = order.busyInvoiceNumber || `BUSY-INV-${Math.floor(9000 + Math.random() * 999)}`;
    setBusyInvoiceNumber(autoBillNum);
    setBusyInvoiceAmount(order.busyInvoiceAmount ? String(order.busyInvoiceAmount) : '');
    setBusyInvoiceDate(order.busyInvoiceDate || new Date().toISOString().split('T')[0]);
    setPaymentTerms(order.paymentTerms || '15 Days Credit');
    setBusyBillingRemarks(order.busyBillingRemarks || order.billRemarks || '');
    setBusyInvoiceLink('');
    setPdfBase64('');
    setPdfFilename('');
    setBusySupportingDocUrl(order.busySupportingDocUrl || '');
    setBusySupportingDocName(order.busySupportingDocName || '');
    setExpectedDispatchDate(order.expectedDispatchDate || new Date().toISOString().split('T')[0]);
    setDeliveryDate(order.expectedDeliveryDate || new Date().toISOString().split('T')[0]);
    setDeliveryRemarks(order.deliveryRemarks || '');
    setSelectedDeliveryBoy(order.deliveryBoyId || 'UNASSIGNED');
  };

  const handlePdfUpload = (e: React.ChangeEvent<HTMLInputElement>, target: 'BILL' | 'CORR' | 'SUPPORT' = 'BILL') => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (target === 'BILL') setPdfFilename(file.name);
    if (target === 'SUPPORT') setBusySupportingDocName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (target === 'BILL') setPdfBase64(reader.result);
        else if (target === 'SUPPORT') setBusySupportingDocUrl(reader.result);
        else setBillCorrForm(prev => ({ ...prev, pdfBase64: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveBusyBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderForBilling) return;
    setSubmittingBill(true);
    setBillingError(null);

    const parsedRefAmt = busyInvoiceAmount.trim() ? Number(busyInvoiceAmount) : 0;

    const res = await linkBusyInvoice(
      selectedOrderForBilling.id,
      busyInvoiceNumber.trim(),
      busyInvoiceLink.trim(),
      deliveryDate,
      selectedDeliveryBoy,
      {
        busyInvoiceAmount: Number.isFinite(parsedRefAmt) && parsedRefAmt > 0 ? parsedRefAmt : undefined,
        pdfBase64: pdfBase64 || undefined,
        pdfFilename: pdfFilename || undefined,
        busySupportingDocUrl: busySupportingDocUrl || undefined,
        busySupportingDocName: busySupportingDocName || undefined,
        busyBillingRemarks: busyBillingRemarks.trim() || undefined,
        busyInvoiceDate,
        paymentTerms: paymentTerms.trim() || undefined,
        billRemarks: busyBillingRemarks.trim() || undefined,
        invoiceStatus: 'GENERATED',
        expectedDispatchDate,
        deliveryRemarks: deliveryRemarks.trim() || undefined,
      }
    );

    setSubmittingBill(false);
    if (!res.success) {
      setBillingError(res.error || 'BUSY बिल सेव करने में त्रुटि आई।');
      return;
    }

    notify(`BUSY इनवॉइस ${busyInvoiceNumber} सुरक्षित रूप से अपलोड व डिस्पैच हो गया!`);
    setSelectedOrderForBilling(null);
  };

  // Phone Order Calculation (Operational — Zero Rates!)
  const selectedPhoneRetailer = retailers.find(r => r.id === phoneRetailerId);
  const phoneOrderItemsCalc = useMemo(() => {
    const list: { productId: string; quantity: number }[] = [];
    Object.entries(phoneCartQty).forEach(([pid, q]) => {
      const p = products.find(x => x.id === pid);
      if (!p) return;
      const qty = (q.cartons || 0) * (p.casePack || 1) + (q.pieces || 0);
      if (qty > 0) list.push({ productId: pid, quantity: qty });
    });
    return list;
  }, [phoneCartQty, products]);

  const phoneSchemes = useMemo(
    () => calculateAppliedSchemes(phoneOrderItemsCalc, selectedPhoneRetailer?.category || 'RETAILER'),
    [phoneOrderItemsCalc, selectedPhoneRetailer, calculateAppliedSchemes]
  );

  const handleSubmitPhoneOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPhoneRetailer || phoneOrderItemsCalc.length === 0) return;
    setPhoneOrderError(null);
    try {
      const items = phoneOrderItemsCalc.map(i => {
        const p = products.find(x => x.id === i.productId)!;
        const q = phoneCartQty[p.id] || { cartons: 0, pieces: 0 };
        const free = phoneSchemes.freeItems.find(f => f.productId === i.productId);
        return {
          productId: p.id,
          productName: p.name,
          unit: p.unit,
          casePack: p.casePack,
          cartons: q.cartons,
          pieces: q.pieces,
          quantity: i.quantity,
          rate: 0,
          total: 0,
          freeQuantity: free ? free.quantity : 0,
          freeItemName: free ? free.name : undefined,
        };
      });
      const created = await createOrder({
        retailerId: selectedPhoneRetailer.id,
        retailerName: selectedPhoneRetailer.shopName,
        retailerPhone: selectedPhoneRetailer.phone,
        village: selectedPhoneRetailer.village,
        beatId: selectedPhoneRetailer.beatId || '',
        salesmanId: selectedPhoneRetailer.assignedSalesmanId || 'u-biller-1',
        salesmanName: 'Phone Order (Biller Desk)',
        placedByRole: 'BILLER',
        orderMode: 'MANUAL',
        orderSource: 'BILLER_DIRECT',
        items,
        subtotal: 0,
        schemeDiscount: 0,
        taxAmount: 0,
        totalAmount: 0,
        isEmergency: phoneOrderIsEmergency,
        deliveryNotes: phoneOrderNotes || 'Placed over phone via Billing Desk',
      });
      notify(`फोन ऑर्डर ${created?.orderNumber || ''} पैकिंग कतार में भेजा गया!`);
      setPhoneOrderOpen(false);
      setPhoneCartQty({});
      setPhoneOrderNotes('');
      setPhoneOrderIsEmergency(false);
    } catch (err) {
      setPhoneOrderError(err instanceof Error ? err.message : 'फोन ऑर्डर दर्ज नहीं हो सका');
    }
  };

  const openEditRetailerModal = (retailer: Retailer) => {
    setEditingRetailer(retailer);
    const matchedVillage =
      villageMaster.find((v) => v.id === retailer.villageId) ||
      villageMaster.find((v) => v.name.toLowerCase() === (retailer.village || '').toLowerCase());
    setEditForm({
      shopName: retailer.shopName || '',
      ownerName: retailer.ownerName || '',
      phone: retailer.phone || '',
      whatsappNumber: retailer.whatsappNumber || retailer.phone || '',
      villageId: matchedVillage?.id || retailer.villageId || '',
      village: matchedVillage?.name || retailer.village || '',
      address: retailer.address || '',
      category: retailer.category || 'RETAILER',
      creditLimit: retailer.creditLimit || 25000,
    });
  };

  const handleSaveRetailerEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRetailer) return;
    const selectedVil = villageMaster.find((v) => v.id === editForm.villageId);
    await updateRetailer(editingRetailer.id, {
      shopName: editForm.shopName.trim(),
      ownerName: editForm.ownerName.trim(),
      phone: editForm.phone.trim(),
      whatsappNumber: editForm.whatsappNumber.trim(),
      villageId: selectedVil?.id || editForm.villageId || undefined,
      village: selectedVil?.name || editForm.village.trim(),
      pincode: selectedVil?.pincode || editingRetailer.pincode,
      district: selectedVil?.district || editingRetailer.district,
      tehsil: selectedVil?.tehsil || editingRetailer.tehsil,
      address: editForm.address.trim(),
      category: editForm.category,
      creditLimit: Number(editForm.creditLimit) || 0,
    });
    notify(`${editForm.shopName} का विवरण अपडेट हो गया!`);
    setEditingRetailer(null);
  };

  const handleResetPassSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    const res = await resetRetailerPassword(resetTarget.id, newTempPass, newLoginId || undefined);
    if (res) {
      notify(`${resetTarget.shopName} का पासवर्ड रीसेट हो गया (Login ID: ${res.loginId}, Temp Pass: ${res.tempPassword})`);
    }
    setResetTarget(null);
  };

  const filteredRetailers = retailers.filter(r => {
    const q = retailerSearchTerm.toLowerCase();
    return (
      r.shopName.toLowerCase().includes(q) ||
      r.ownerName.toLowerCase().includes(q) ||
      r.phone.includes(q) ||
      r.village.toLowerCase().includes(q)
    );
  });

  const pendingLowerExpensesCount = useMemo(
    () =>
      staffExpenses.filter(
        (e) =>
          (e.status === 'PENDING' || e.status === 'PENDING_APPROVAL' || e.status === 'REVISION_REQUIRED') &&
          e.userId !== currentUser.id &&
          (e.role === 'SALESMAN' ||
            e.role === 'DELIVERY_BOY' ||
            e.role === 'PACKER')
      ).length,
    [staffExpenses, currentUser.id]
  );

  const pendingDesignApprovalsCount = useMemo(
    () =>
      schemeTemplates.filter((s) => s.status === 'PENDING_APPROVAL').length +
      websiteBanners.filter((b) => b.approvalStatus === 'PENDING_APPROVAL').length,
    [schemeTemplates, websiteBanners]
  );

  const billerSidebarMenus: SidebarMenuNode[] = useMemo(() => {
    const iconMap: Record<string, React.ReactNode> = {
      BL_DASHBOARD: <LayoutDashboard className="w-4 h-4" />,
      BL_ORDERS: <Briefcase className="w-4 h-4" />,
      BL_BILLING: <FileText className="w-4 h-4" />,
      BL_PACKING: <Package className="w-4 h-4" />,
      BL_DELIVERY: <Truck className="w-4 h-4" />,
      BL_TERRITORY: <MapPin className="w-4 h-4" />,
      BL_LIVE_TRACKING: <Activity className="w-4 h-4" />,
      BL_COLLECTION: <IndianRupee className="w-4 h-4" />,
      BL_PAYMENT_CONTROL: <WalletCards className="w-4 h-4" />,
      BL_EXPENSES: <WalletCards className="w-4 h-4" />,
      BL_EXPENSE_APPROVALS: <ClipboardCheck className="w-4 h-4" />,
      BL_SHOPKEEPERS: <UserCheck className="w-4 h-4" />,
      BL_ACCOUNT_ADJUSTMENTS: <IndianRupee className="w-4 h-4" />,
      BL_KYC_VERIFICATION: <ShieldCheck className="w-4 h-4" />,
      BL_EMP_KYC: <ShieldCheck className="w-4 h-4" />,
      BL_PRODUCTS: <Store className="w-4 h-4" />,
      BL_STOCK_INWARD: <Package className="w-4 h-4" />,
      BL_DAY_BOOK: <FileSpreadsheet className="w-4 h-4" />,
      BL_CASH_HANDOVER: <Wallet className="w-4 h-4" />,
      BL_OFFICE_CLOSING: <Landmark className="w-4 h-4" />,
      BL_PROFIT_LOSS: <BarChart3 className="w-4 h-4" />,
      BL_REPORTS: <BarChart3 className="w-4 h-4" />,
      BL_REPORT_HISTORY: <FileText className="w-4 h-4" />,
      BL_SUPPORT: <MessageSquare className="w-4 h-4" />,
      BL_TEAM_CHAT: <MessageSquare className="w-4 h-4" />,
      BL_ACCOUNT: <ShieldCheck className="w-4 h-4" />,
    };
    return ROLE_MENU_REGISTRY.BILLER.filter(
      (m) => m.key !== 'BL_PROFIT_LOSS' || canViewProfitLossPerm
    ).map((m) => ({
      ...m,
      icon: iconMap[m.key],
      badgeCount:
        m.key === 'BL_BILLING'
          ? packedOrders.length
          : m.key === 'BL_DELIVERY'
          ? deliveryReadyOrders.length
          : m.key === 'BL_EXPENSE_APPROVALS'
          ? pendingLowerExpensesCount
          : m.key === 'BL_PACKING'
          ? awaitingPackingOrders.length + pendingPackingRequests.length
          : m.key === 'BL_TEAM_CHAT'
          ? chatUnreadCount || undefined
          : m.key === 'BL_PRODUCTS'
          ? pendingDesignApprovalsCount || undefined
          : undefined,
      subBadges: {
        BL_BILL_READY: packedOrders.length,
        BL_DEL_ASSIGN: deliveryReadyOrders.length,
        BL_ORD_MODS: pendingPackingRequests.length,
        BL_EXP_APP_PENDING: pendingLowerExpensesCount,
        BL_PROD_LIST: pendingDesignApprovalsCount,
      },
    }));
  }, [
    packedOrders.length,
    deliveryReadyOrders.length,
    pendingLowerExpensesCount,
    awaitingPackingOrders.length,
    pendingPackingRequests.length,
    pendingDesignApprovalsCount,
    canViewProfitLossPerm,
    chatUnreadCount,
  ]);

  const handleSelectMenu = (menuKey: string, subKey: string) => {
    setActiveMenuKey(menuKey);
    setActiveSubmenuKey(subKey);
    if (menuKey === 'BL_DASHBOARD') {
      setWorkflowSection('NEW_PENDING');
      setWorkflowSourceFilter('ALL');
    } else if (menuKey === 'BL_ORDERS') {
      if (subKey === 'BL_ORD_PHONE') {
        const firstApproved = retailers.find(r => r.status === 'APPROVED' && !r.orderLocked && !r.fullLoginLocked);
        setPhoneRetailerId(firstApproved?.id || retailers[0]?.id || '');
        setPhoneOrderError(null);
        setPhoneOrderOpen(true);
        setWorkflowSection('NEW_PENDING');
        setWorkflowSourceFilter('BILLER');
      } else if (subKey === 'BL_ORD_MODS') {
        setActiveBillerTab('PACKING_APPROVALS');
      } else if (subKey === 'BL_ORD_SELF') {
        setWorkflowSection('NEW_PENDING');
        setWorkflowSourceFilter('SHOPKEEPER');
      } else {
        setWorkflowSection('ALL_ORDERS');
        setWorkflowSourceFilter('ALL');
      }
    } else if (menuKey === 'BL_BILLING') {
      if (subKey === 'BL_BILL_CORRECTIONS') {
        setActiveBillerTab('BILLED_DISPATCHED');
      } else {
        setWorkflowSection('PACKED_BILL_PENDING');
        setWorkflowSourceFilter('ALL');
      }
    } else if (menuKey === 'BL_PACKING') {
      setWorkflowSection(subKey === 'BL_PACK_SELF' ? 'NEW_PENDING' : 'PACKING_IN_PROGRESS');
      setWorkflowSourceFilter('ALL');
    } else if (menuKey === 'BL_DELIVERY') {
      if (subKey === 'BL_DEL_TRACK') {
        setWorkflowSection('OUT_FOR_DELIVERY');
        setWorkflowSourceFilter('ALL');
      } else if (subKey === 'BL_DEL_ASSIGN') {
        setWorkflowSection('READY_FOR_DELIVERY');
        setWorkflowSourceFilter('ALL');
      }
    } else if (menuKey === 'BL_COLLECTION') {
      setActiveBillerTab(subKey === 'BL_COL_RECONCILE' ? 'PAYMENTS' : 'COLLECTION_MANAGEMENT');
    } else if (menuKey === 'BL_SHOPKEEPERS') {
      setActiveBillerTab('SHOPKEEPERS');
    } else if (menuKey === 'BL_PRODUCTS') {
      setActiveBillerTab('PRODUCTS');
    } else if (menuKey === 'BL_SUPPORT') {
      setActiveBillerTab('OPERATIONS');
    }
  };

  const openModifyOrderModal = (order: Order) => {
    setModifyTargetOrder(order);
    setModifyDraftItems(
      order.items.map((it) => ({
        productId: it.productId,
        productName: it.productName,
        originalQty: it.originalQuantity ?? it.quantity,
        quantity: it.quantity,
        removed: false,
      }))
    );
    setModifyReason('');
  };

  const downloadBillerCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const csv = [headers.join(','), ...rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isLegacyTabMenu = ![
    'BL_DASHBOARD',
    'BL_SALESMAN_ORDERS',
    'BL_DAILY_CLOSING',
    'BL_STOCK_INWARD',
    'BL_DAY_BOOK',
    'BL_CASH_HANDOVER',
    'BL_OFFICE_CLOSING',
    'BL_PROFIT_LOSS',
    'BL_REPORT_HISTORY',
    'BL_ACCOUNT_ADJUSTMENTS',
    'BL_PAYMENT_CONTROL',
    'BL_TERRITORY',
    'BL_LIVE_TRACKING',
    'BL_KYC_VERIFICATION',
    'BL_EMP_KYC',
    'BL_EXPENSES',
    'BL_EXPENSE_APPROVALS',
    'BL_REPORTS',
    'BL_TEAM_CHAT',
    'BL_ACCOUNT',
  ].includes(activeMenuKey) &&
  !(activeMenuKey === 'BL_ORDERS' && activeSubmenuKey !== 'BL_ORD_MODS') &&
  !(activeMenuKey === 'BL_PACKING') &&
  !(activeMenuKey === 'BL_BILLING' && activeSubmenuKey !== 'BL_BILL_CORRECTIONS') &&
  !(activeMenuKey === 'BL_DELIVERY');

  return (
    <RoleSidebarLayout
      roleTitle="Biller Command Desk"
      roleTitleHi="बिलर कमांड सेंटर"
      menus={billerSidebarMenus}
      activeMenuKey={activeMenuKey}
      activeSubmenuKey={activeSubmenuKey}
      onSelect={handleSelectMenu}
      headerActions={
        <div className="flex flex-wrap items-center gap-2">
          {canCreatePhoneOrder && (
            <button
              type="button"
              onClick={() => {
                const firstApproved = retailers.find(r => r.status === 'APPROVED' && !r.orderLocked && !r.fullLoginLocked);
                setPhoneRetailerId(firstApproved?.id || retailers[0]?.id || '');
                setPhoneOrderError(null);
                setPhoneOrderOpen(true);
              }}
              className="mi-btn-primary px-3 py-1.5 text-xs flex items-center gap-1.5 whitespace-nowrap"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>+ नया फोन ऑर्डर</span>
            </button>
          )}
          <span className="text-xs font-mono font-bold tabular-nums px-2.5 py-1.5 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
            डिस्पैच्ड बिल: {billedOrders.length}
          </span>
        </div>
      }
    >
      <div className="space-y-6 text-[var(--erp-text)] mi-animate-in">
      {actionMsg && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            actionMsg.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {actionMsg.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-[#21966F] shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-[#D95757] shrink-0" />
          )}
          <span>{actionMsg.text}</span>
        </div>
      )}

      {disabledWorkPermEntries.length > 0 && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-200 space-y-1.5">
          <div className="flex items-center gap-2 font-bold">
            <Lock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
            <span>Admin द्वारा आपके Biller ID ({currentUser.employeeId || currentUser.id}) के कुछ अधिकार बंद हैं:</span>
          </div>
          {bp?.disabledReason && (
            <p className="text-[11px] font-semibold text-amber-900 dark:text-amber-300">मुख्य कारण: {bp.disabledReason}</p>
          )}
          <div className="flex flex-wrap gap-2 pt-0.5">
            {disabledWorkPermEntries.map(([key, label]) => (
              <span key={key} className="px-2 py-0.5 rounded bg-[var(--erp-surface)] border border-amber-300 dark:border-amber-700 text-[11px] font-semibold">
                {label}: {bp?.disabledReasons?.[key] || 'Disabled by Admin'}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* BILLER EXECUTIVE DASHBOARD + 12-STAGE WORKFLOW BOARD */}
      {(activeMenuKey === 'BL_DASHBOARD' ||
        (activeMenuKey === 'BL_ORDERS' && activeSubmenuKey !== 'BL_ORD_MODS') ||
        activeMenuKey === 'BL_PACKING' ||
        (activeMenuKey === 'BL_BILLING' && activeSubmenuKey !== 'BL_BILL_CORRECTIONS') ||
        (activeMenuKey === 'BL_DELIVERY' &&
          activeSubmenuKey !== 'BL_DEL_BOYS' &&
          activeSubmenuKey !== 'BL_DEL_CLOSING_MON')) && (
        <div className="space-y-4">
          <BillerOrderWorkflowBoard
            initialSection={workflowSection}
            initialSourceFilter={workflowSourceFilter}
            onOpenBillingModal={openBillingModal}
            onOpenSelfPackModal={openSelfPackModal}
            onOpenModifyOrder={openModifyOrderModal}
            onOpenAssignDelivery={openAssignModal}
            onViewInvoice={setSelectedInvoiceView}
            onViewPhoto={setViewingPhotoOrder}
            onViewProof={setSelectedProofOrder}
            onOpenCollectionDesk={() => handleSelectMenu('BL_COLLECTION', 'BL_COL_STAFF')}
            onNotify={notify}
          />
        </div>
      )}

      {/* SHOPKEEPER ACCOUNT ADJUSTMENTS */}
      {activeMenuKey === 'BL_ACCOUNT_ADJUSTMENTS' && (
        <BillerAccountAdjustmentPanel onNotify={notify} />
      )}

      {/* SALESMAN-WISE ORDER CONTROL (DEDICATED SEPARATE SECTION) */}
      {activeMenuKey === 'BL_SALESMAN_ORDERS' && (
        <BillerSalesmanOrdersPanel
          onOpenBillingModal={openBillingModal}
          onOpenAssignDeliveryModal={openAssignModal}
          onViewInvoice={setSelectedInvoiceView}
        />
      )}

      {/* DAILY EMPLOYEE COLLECTION CLOSING */}
      {activeMenuKey === 'BL_DAILY_CLOSING' && <BillerDailyClosingPanel />}

      {/* STOCK INWARD / PURCHASE RATE ENTRY */}
      {activeMenuKey === 'BL_STOCK_INWARD' && (
        canManageStockInwardPerm ? (
          <StockInwardPanel mode="BILLER" />
        ) : (
          <div className="mi-card p-6 text-center text-xs text-rose-700 font-bold">
            Stock Inward entry permission is currently disabled by Admin.
          </div>
        )
      )}

      {/* BILLER DAY BOOK */}
      {activeMenuKey === 'BL_DAY_BOOK' && (
        canManageDayBookPerm ? (
          <BillerDayBookPanel />
        ) : (
          <div className="mi-card p-6 text-center text-xs text-rose-700 font-bold">
            Day Book permission is currently disabled by Admin.
          </div>
        )
      )}

      {/* EMPLOYEE CASH HANDOVER VERIFICATION */}
      {activeMenuKey === 'BL_CASH_HANDOVER' && <EmployeeCashHandoverCentre />}

      {/* DAILY CONSOLIDATED OFFICE CLOSING */}
      {activeMenuKey === 'BL_OFFICE_CLOSING' && (
        canSubmitOfficeClosingPerm ? (
          <DailyOfficeClosingPanel isAdminView={false} />
        ) : (
          <div className="mi-card p-6 text-center text-xs text-rose-700 font-bold">
            Office Closing submission permission is currently disabled by Admin.
          </div>
        )
      )}

      {/* PROFIT & LOSS (ONLY IF ADMIN GRANTS PERMISSION) */}
      {activeMenuKey === 'BL_PROFIT_LOSS' && (
        canViewProfitLossPerm ? (
          <ProfitAndLossPanel />
        ) : (
          <div className="mi-card p-6 text-center text-xs text-rose-700 font-bold">
            Access Denied: Profit &amp; Loss visibility is restricted unless explicitly granted by Admin.
          </div>
        )
      )}

      {/* PERMANENT SAVED REPORT HISTORY */}
      {activeMenuKey === 'BL_REPORT_HISTORY' && (
        canViewReportHistoryPerm ? (
          <ReportHistoryPanel />
        ) : (
          <div className="mi-card p-6 text-center text-xs text-rose-700 font-bold">
            Report History permission is currently disabled by Admin.
          </div>
        )
      )}

      {/* AREA, BEAT, VILLAGE & SALESMAN AREA ASSIGNMENT */}
      {activeMenuKey === 'BL_TERRITORY' && (
        activeSubmenuKey === 'BL_TERR_ASSIGN' ? <SalesmanAreaAssignmentManager /> : <AreaBeatVillageManager />
      )}

      {/* LIVE TRACKING & EMPLOYEE ACTIVITY */}
      {activeMenuKey === 'BL_LIVE_TRACKING' && (
        canViewLiveTrackingPerm ? (
          <LiveTrackingAndActivityPanel />
        ) : (
          <div className="mi-card p-6 text-center text-xs text-rose-700 dark:text-rose-300 font-bold">
            Admin द्वारा आपकी Biller ID के लिए Live Tracking &amp; Employee Activity देखने का अधिकार बंद है।
          </div>
        )
      )}

      {/* PAYMENT & COLLECTION CONTROL CENTRE */}
      {activeMenuKey === 'BL_PAYMENT_CONTROL' && (
        canViewPaymentControlPerm ? (
          <PaymentControlCentre />
        ) : (
          <div className="mi-card p-6 text-center text-xs text-rose-700 dark:text-rose-300 font-bold">
            Admin द्वारा आपकी Biller ID के लिए Payment &amp; Collection Control Centre देखने का अधिकार बंद है।
          </div>
        )
      )}

      {/* SHOPKEEPER KYC VERIFICATION */}
      {activeMenuKey === 'BL_KYC_VERIFICATION' && (
        canVerifyKycPerm ? (
          <ShopkeeperKycVerificationPanel />
        ) : (
          <div className="mi-card p-6 text-center text-xs text-rose-700 dark:text-rose-300 font-bold">
            Admin द्वारा आपकी Biller ID के लिए Shopkeeper KYC Verification अधिकार बंद है।
          </div>
        )
      )}

      {/* EMPLOYEE KYC VERIFICATION */}
      {activeMenuKey === 'BL_EMP_KYC' && (
        canVerifyEmpKycPerm ? (
          <EmployeeKycVerificationPanel />
        ) : (
          <div className="mi-card p-6 text-center text-xs text-rose-700 dark:text-rose-300 font-bold">
            Admin द्वारा आपकी Biller ID के लिए Employee KYC Verification अधिकार बंद है।
          </div>
        )
      )}

      {/* DELIVERY BOY MANAGEMENT & CLOSING MONITOR */}
      {activeMenuKey === 'BL_DELIVERY' && activeSubmenuKey === 'BL_DEL_BOYS' && <DeliveryBoyManagementPanel />}
      {activeMenuKey === 'BL_DELIVERY' && activeSubmenuKey === 'BL_DEL_CLOSING_MON' && <DeliveryClosingMonitor />}

      {/* BILLER MY EXPENSES */}
      {activeMenuKey === 'BL_EXPENSES' && (
        <ExpenseWorkspace
          key={activeSubmenuKey}
          initialTab={activeSubmenuKey === 'BL_EXP_SUBMIT' ? 'SUBMIT' : 'MY_EXPENSES'}
          allowedTabs={['SUBMIT', 'MY_EXPENSES']}
        />
      )}

      {/* BILLER EXPENSE APPROVAL CENTRE & REIMBURSEMENTS */}
      {activeMenuKey === 'BL_EXPENSE_APPROVALS' && (
        <ExpenseWorkspace
          key={activeSubmenuKey}
          initialTab={activeSubmenuKey === 'BL_EXP_APP_REIMBURSE' ? 'REIMBURSEMENTS' : 'APPROVALS'}
          allowedTabs={['APPROVALS', 'REIMBURSEMENTS', 'REPORTS']}
        />
      )}

      {/* BILLER 20-REPORT SUITE + DAILY PACKING & DELIVERY DAILY REPORTS */}
      {activeMenuKey === 'BL_REPORTS' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPackingReportInReports((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${showPackingReportInReports ? 'bg-[#13A89E] text-white' : 'mi-btn-secondary'}`}
            >
              {showPackingReportInReports ? 'Hide Daily Packing Report' : 'Open Daily Packing Report'}
            </button>
            {(canExportDeliveryReportsPerm || canViewReportHistoryPerm) && (
              <button
                type="button"
                onClick={() => setShowDeliveryReportsInReports((v) => !v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${showDeliveryReportsInReports ? 'bg-[#142B3B] text-white' : 'mi-btn-outline'}`}
              >
                {showDeliveryReportsInReports ? 'Hide Delivery Daily Reports (A/B/C)' : 'Open Delivery Daily Reports (A/B/C)'}
              </button>
            )}
          </div>
          {showPackingReportInReports && <DailyPackingReportPanel />}
          {showDeliveryReportsInReports && (canExportDeliveryReportsPerm || canViewReportHistoryPerm) && (
            <DeliveryDailyReportsPanel />
          )}
          <BillerReportsSuitePanel onNotify={notify} />
        </div>
      )}

      {/* MONIKA TEAM CHAT */}
      {activeMenuKey === 'BL_TEAM_CHAT' && <TeamChatModule />}

      {/* BILLER ACCOUNT CENTER */}
      {activeMenuKey === 'BL_ACCOUNT' && <AccountCenterPanel initialTab="PROFILE" />}

      {/* SUB-TAB TOGGLE INSIDE SUPPORT MENU FOR NOTIF CONTROLS */}
      {activeMenuKey === 'BL_SUPPORT' && canOpenNotifControlDesk && (
        <div className="flex gap-2 border-b border-[var(--erp-border)] pb-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveBillerTab('OPERATIONS')}
            className={`px-3 py-1.5 rounded-lg cursor-pointer transition ${activeBillerTab === 'OPERATIONS' ? 'bg-[#13A89E] text-white' : 'mi-btn-outline'}`}
          >
            शिकायत व फॉलो-अप ({openComplaints.length + pendingFollowUps.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveBillerTab('NOTIF_CONTROLS')}
            className={`px-3 py-1.5 rounded-lg cursor-pointer transition ${activeBillerTab === 'NOTIF_CONTROLS' ? 'bg-[#13A89E] text-white' : 'mi-btn-outline'}`}
          >
            नोटिस, अधिकार व शर्तें
          </button>
        </div>
      )}

      {/* TAB 1: READY FOR BILLING */}
      {isLegacyTabMenu && activeBillerTab === 'READY_FOR_BILLING' && (
        <div className="mi-card p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[var(--erp-surface-2)] border border-[var(--erp-border)] rounded-xl text-xs font-bold">
              {[
                { id: 'ALL' as const, label: `सभी (${packedOrders.length})` },
                { id: 'SALESMAN' as const, label: 'सेल्समैन' },
                { id: 'RETAILER' as const, label: 'दुकानदार सेल्फ' },
                { id: 'BILLER' as const, label: 'फोन ऑर्डर (Biller)' },
              ].map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSourceFilter(s.id)}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer transition whitespace-nowrap ${
                    sourceFilter === s.id
                      ? 'bg-[#13A89E] text-white shadow-xs'
                      : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--erp-muted)]" />
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="आर्डर नं, दुकान या गाँव खोजें..."
                className="mi-input w-full pl-9"
              />
            </div>
          </div>

          {readyFiltered.length === 0 ? (
            <div className="text-center py-12 border border-dashed border-[var(--erp-border)] rounded-xl text-[var(--erp-muted)] text-xs">
              <CheckCircle2 className="w-8 h-8 text-[#21966F] mx-auto mb-2" />
              <p className="font-bold text-[var(--erp-text)]">कोई आर्डर BUSY बिलिंग के लिए लंबित नहीं है</p>
            </div>
          ) : (
            <>
              <div className="md:hidden space-y-2.5">
                {readyFiltered.map(order => {
                  const isSelf = isRetailerSelfOrder(order);
                  const isBillerOrd = order.placedByRole === 'BILLER';
                  return (
                    <div key={order.id} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-3.5 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-mono font-bold text-[var(--erp-text)]">{order.orderNumber}</div>
                          <div className="font-bold text-[var(--erp-text)]">{order.retailerName}</div>
                          <div className="text-[11px] text-[var(--erp-muted)]">
                            {order.village} · {isSelf ? 'Self Order' : isBillerOrd ? 'Phone (Biller)' : order.salesmanName}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              order.orderMode === 'PHOTO'
                                ? 'bg-[#E5B86B]/25 text-[#142B3B] dark:text-[#E5B86B]'
                                : 'bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-muted)]'
                            }`}
                          >
                            {order.orderMode === 'PHOTO' ? `PHOTO (${order.photoPages?.length || 0}p)` : 'MANUAL'}
                          </span>
                          <div className="text-[11px] font-bold text-[#13A89E] mt-0.5">{order.totalNagCount || order.packedBoxesCount || 1} नग</div>
                        </div>
                      </div>
                      <div className="text-[11px] text-[var(--erp-muted)] bg-[var(--erp-surface)] rounded-lg border border-[var(--erp-border)] p-2 flex items-center justify-between gap-2">
                        <span>
                          पैकर: <strong className="text-[var(--erp-text)]">{order.packerName || 'Warehouse'}</strong> · {order.orderMode === 'PHOTO' ? `${order.photoPages?.length || 0} फोटो पेज` : `${order.items.length} आइटम्स`}
                        </span>
                        {order.orderMode === 'PHOTO' && (
                          <button
                            type="button"
                            onClick={() => setViewingPhotoOrder(order)}
                            className="px-2 py-1 rounded bg-[#E5B86B] text-[#142B3B] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Camera className="w-3 h-3" /> Photo
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => openBillingModal(order)}
                          className="min-h-[42px] px-3 py-2 bg-[#E5B86B] hover:bg-[#d8a755] text-[#142B3B] font-bold rounded-xl text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <LinkIcon className="w-3.5 h-3.5" />
                          <span>Option A: BUSY बिल लिंक</span>
                        </button>
                        {isOrderPackedByPacker(order) ? (
                          <button
                            type="button"
                            onClick={() => openSelfPackModal(order)}
                            className="min-h-[42px] px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 font-bold rounded-xl text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{order.packingVerificationStatus === 'VERIFIED' ? 'Packer Verified ✓' : 'Verify / View Packing'}</span>
                          </button>
                        ) : canSelfPack ? (
                          <button
                            type="button"
                            onClick={() => openSelfPackModal(order)}
                            className="mi-btn-secondary min-h-[42px] px-3 py-2 text-xs inline-flex items-center justify-center gap-1.5"
                          >
                            <Package className="w-3.5 h-3.5" />
                            <span>Option B: Direct Bill + Self-Pack</span>
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="hidden md:block erp-table-wrap">
                <table className="mi-table w-full text-left text-xs">
                <thead>
                  <tr className="text-[11px]">
                    <th>आर्डर सं.</th>
                    <th>दुकान व गाँव</th>
                    <th>पैकर सत्यापन व नग</th>
                    <th>पैक आइटम्स / फोटो</th>
                    <th className="text-center">मोड</th>
                    <th className="text-center">एक्शन</th>
                  </tr>
                </thead>
                <tbody>
                  {readyFiltered.map(order => {
                    const isSelf = isRetailerSelfOrder(order);
                    const isBillerOrd = order.placedByRole === 'BILLER';
                    return (
                      <tr key={order.id} className="hover:bg-[var(--erp-surface-2)]/60 transition">
                        <td className="font-mono font-bold text-[var(--erp-text)]">
                          <div>{order.orderNumber}</div>
                          <div className="text-[10px] font-sans text-[var(--erp-muted)] flex items-center gap-1 mt-0.5">
                            {isSelf ? (
                              <Store className="w-3 h-3 text-[#13A89E]" />
                            ) : isBillerOrd ? (
                              <PhoneCall className="w-3 h-3 text-[#E5B86B]" />
                            ) : (
                              <Briefcase className="w-3 h-3 text-[#13A89E]" />
                            )}
                            <span>{isSelf ? 'Self Order' : isBillerOrd ? 'Phone (Biller)' : order.salesmanName}</span>
                          </div>
                          {order.postBillCorrectionPending && (
                            <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 text-[10px] font-sans font-bold">
                              Post-Bill Correction Pending
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="font-bold text-[var(--erp-text)]">{order.retailerName}</div>
                          <div className="text-[11px] text-[var(--erp-muted)]">{order.village} · {order.retailerPhone}</div>
                        </td>
                        <td className="font-mono text-[11px] text-[var(--erp-muted)] tabular-nums">
                          <div className="font-bold text-[var(--erp-text)]">{order.totalNagCount || order.packedBoxesCount || 1} Pkg</div>
                          <div className="text-[10px]">
                            Carton:{order.cartonPackageCount ?? order.packedBoxesCount ?? 0} · Thaila:{order.thailaPackageCount ?? order.packedTheliCount ?? 0} · Katta:{order.kattaPackageCount ?? order.packedKattaCount ?? 0} · Loose:{order.loosePackageCount ?? order.otherPackageCount ?? 0}
                          </div>
                          {order.activePackingRefNumber && (
                            <div className="text-[10px] font-mono font-bold text-[#13A89E]">{order.activePackingRefNumber}</div>
                          )}
                          <div>
                            पैकर: {order.packerName || 'Warehouse'}
                            {order.packingDurationSeconds ? ` (${Math.max(1, Math.round(order.packingDurationSeconds / 60))}m)` : ''}
                          </div>
                          {order.unpackedItemsCount ? (
                            <span className="text-[#D95757] font-bold font-sans">{order.unpackedItemsCount} आइटम 0 पैक</span>
                          ) : null}
                        </td>
                        <td className="text-[11px] text-[var(--erp-muted)] space-y-0.5">
                          {order.orderMode === 'PHOTO' ? (
                            <button
                              type="button"
                              onClick={() => setViewingPhotoOrder(order)}
                              className="px-2.5 py-1 rounded-lg bg-[#E5B86B] hover:bg-[#d8a755] text-[#142B3B] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              <span>Handwritten ({order.photoPages?.length || 0} pages)</span>
                            </button>
                          ) : (
                            order.items.map(i => {
                              const pQty = i.packedQuantity ?? i.quantity;
                              const orig = i.originalQuantity ?? i.quantity;
                              const zero = pQty === 0;
                              const changed = pQty !== orig;
                              return (
                                <div key={i.productId} className={zero ? 'line-through text-[#D95757]' : 'text-[var(--erp-text)]'}>
                                  <span className="font-semibold">
                                    {pQty}x {i.productName.split(' ')[0]}
                                  </span>
                                  {i.addedDuringPacking && (
                                    <span className="ml-1 text-[10px] font-bold text-[#13A89E]">(Added)</span>
                                  )}
                                  {i.replacedFromProductName && (
                                    <span className="ml-1 text-[10px] font-bold text-purple-600 dark:text-purple-400">(Replaced)</span>
                                  )}
                                  {!zero && changed && (
                                    <span className="ml-1 text-[10px] text-[#E6A23C]">(Orig: {orig})</span>
                                  )}
                                </div>
                              );
                            })
                          )}
                          {order.isPartiallyPacked && (
                            <div className="text-[10px] font-bold text-[#E6A23C]">Partial Dispatch</div>
                          )}
                        </td>
                        <td className="text-center font-mono font-bold text-[var(--erp-text)]">
                          {order.orderMode === 'PHOTO' ? 'PHOTO' : 'MANUAL'}
                        </td>
                        <td className="text-center">
                          <div className="flex flex-wrap items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openBillingModal(order)}
                              className="px-3 py-1.5 bg-[#E5B86B] hover:bg-[#d8a755] text-[#142B3B] font-bold rounded-xl text-xs transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <LinkIcon className="w-3.5 h-3.5" />
                              <span>Option A: BUSY बिल लिंक</span>
                            </button>
                            {isOrderPackedByPacker(order) ? (
                              <button
                                type="button"
                                onClick={() => openSelfPackModal(order)}
                                className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700 font-bold rounded-xl text-xs transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>
                                  {order.packingVerificationStatus === 'VERIFIED'
                                    ? 'Packer Verified ✓'
                                    : 'Verify / View Packing'}
                                </span>
                              </button>
                            ) : isOrderPackingInProgressByPacker(order) || Boolean(order.packerId) || order.status === 'PACKING_IN_PROGRESS' ? (
                              <span className="px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 text-[11px] font-semibold text-amber-800 dark:text-amber-200 whitespace-nowrap shrink-0">
                                Packer Active ({order.packerName || 'Assigned'})
                              </span>
                            ) : canSelfPack ? (
                              <button
                                type="button"
                                onClick={() => openSelfPackModal(order)}
                                className="mi-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                              >
                                <Package className="w-3.5 h-3.5" />
                                <span>Option B: Direct Bill + Self-Pack</span>
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => openOrderDiscussion(order.id)}
                              className="px-2.5 py-1.5 rounded-xl bg-[#13A89E]/15 text-[#0F8C84] dark:text-[#7EE6DE] font-bold text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <MessageSquare className="w-3.5 h-3.5" /> Discuss
                            </button>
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

          {/* Option B Direct Bill & Self-Packing Queue for Orders in Warehouse / Approved */}
          {orders.filter(o => ['APPROVED', 'PENDING_PACKING'].includes(o.status) && !isOrderPackedByPacker(o) && !isOrderPackingInProgressByPacker(o) && !o.packerId).length > 0 && (
            <div className="pt-4 border-t border-[var(--erp-border)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-[var(--erp-text)]">
                    {canSelfPack
                      ? 'Option B: पैकर के बिना Direct Billing + Self-Packing हेतु उपलब्ध ऑर्डर'
                      : 'पैकिंग प्रक्रिया में लंबित ऑर्डर (Warehouse Packing Queue)'}
                  </h3>
                  <p className="text-[11px] text-[var(--erp-muted)]">
                    {canSelfPack
                      ? 'जब पैकर उपलब्ध न हो तब Biller BUSY बिल बनाकर सीधे Self-Packing विवरण दर्ज कर सकता है (पैकर के शुरू करते ही Self-Pack स्वतः बंद हो जाता है)'
                      : !isSelfPackEnabledByAdmin
                      ? 'Admin द्वारा Packer-Only / Self-Packing निष्क्रिय है — यह ऑर्डर पैकर द्वारा पैक होंगे।'
                      : 'Self-Packing अनुमति Admin द्वारा बंद है।'}
                  </p>
                </div>
              </div>
              {canSelfPack && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                  {orders
                    .filter(o => ['APPROVED', 'PENDING_PACKING'].includes(o.status) && !isOrderPackedByPacker(o) && !isOrderPackingInProgressByPacker(o) && !o.packerId)
                    .slice(0, 9)
                    .map(o => (
                      <div key={o.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono font-bold text-[var(--erp-text)]">{o.orderNumber}</div>
                          <div className="font-semibold text-[var(--erp-text)] truncate">{o.retailerName} · {o.village}</div>
                          <div className="text-[11px] text-[var(--erp-muted)] font-mono tabular-nums">
                            {o.orderMode === 'PHOTO' ? `PHOTO (${o.photoPages?.length || 0}p)` : `${o.items.length} items`} · {o.status}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canDirectBilling}
                          onClick={() => openSelfPackModal(o)}
                          className="mi-btn-primary px-3 py-1.5 text-xs whitespace-nowrap shrink-0 disabled:opacity-40"
                        >
                          Self-Pack
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 1C: DELIVERY MANAGEMENT, BULK ROUTE ASSIGNMENT, RESCHEDULES & CREDIT QUEUE */}
      {isLegacyTabMenu && activeBillerTab === 'DELIVERY_MANAGEMENT' && (
        <div className="space-y-4 text-xs">
          {/* Delivery Boy Active Load Roster */}
          <div className="mi-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[var(--erp-text)]">सक्रिय डिलीवरी बॉय कार्यभार (Active Delivery Boy Roster)</h2>
                <p className="text-[11px] text-[var(--erp-muted)]">केवल BUSY बिल और पैकिंग पूर्ण ऑर्डर ही डिलीवरी बॉय को असाइन होंगे · 8+ सक्रिय ऑर्डर पर Overload चेतावनी</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectMenu('BL_DELIVERY', 'BL_DEL_BOYS')}
                  className="mi-btn-outline px-3 py-1.5 text-xs whitespace-nowrap shrink-0"
                >
                  Delivery Boys &amp; Routes
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectMenu('BL_DELIVERY', 'BL_DEL_CLOSING_MON')}
                  className="mi-btn-outline px-3 py-1.5 text-xs whitespace-nowrap shrink-0"
                >
                  Daily Closing Monitor
                </button>
                {selectedDeliveryIds.length > 0 && canAssignDelivery && (
                  <button
                    type="button"
                    onClick={() => setBulkAssignOpen(true)}
                    className="mi-btn-primary px-3.5 py-2 text-xs whitespace-nowrap shrink-0"
                  >
                    Bulk Assign ({selectedDeliveryIds.length} Orders)
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {deliveryBoys.map(db => {
                const activeCount = orders.filter(
                  o => o.deliveryBoyId === db.id && !['DELIVERED', 'CANCELLED'].includes(o.status)
                ).length;
                const overloaded = activeCount >= 8;
                return (
                  <div
                    key={db.id}
                    className={`p-3 rounded-xl border ${
                      overloaded
                        ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40'
                        : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--erp-text)] truncate">{db.name}</span>
                      <span
                        className={`font-mono font-bold px-2 py-0.5 rounded text-[11px] ${
                          overloaded
                            ? 'bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
                            : 'bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-text)]'
                        }`}
                      >
                        {activeCount} active{overloaded ? ' · OVERLOAD' : ''}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--erp-muted)] font-mono mt-1">
                      {db.employeeId || db.id} · {db.assignedVehicle || 'Route Vehicle'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Route / Village Quick Select & Dispatchable Orders Table */}
          <div className="mi-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-[var(--erp-muted)] mr-1">गाँव रूट फ़िल्टर:</span>
                {['ALL', ...Array.from(new Set(deliveryReadyOrders.map(o => o.village)))].map(v => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setDeliveryVillageFilter(v)}
                    className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition ${
                      deliveryVillageFilter === v
                        ? 'bg-[#13A89E] text-white'
                        : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border border-[var(--erp-border)]'
                    }`}
                  >
                    {v === 'ALL' ? `All (${deliveryReadyOrders.length})` : v}
                  </button>
                ))}
              </div>
              {deliveryVillageFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => {
                    const routeIds = deliveryReadyOrders.filter(o => o.village === deliveryVillageFilter).map(o => o.id);
                    setSelectedDeliveryIds(routeIds);
                  }}
                  className="px-3 py-1 rounded-lg bg-[#E5B86B] text-[#142B3B] font-bold cursor-pointer"
                >
                  Select All in {deliveryVillageFilter}
                </button>
              )}
            </div>

            {deliveryReadyOrders.length === 0 ? (
              <p className="text-center py-8 text-[var(--erp-muted)]">बिल और पैकिंग पूर्ण कोई ऑर्डर डिलीवरी असाइनमेंट के लिए लंबित नहीं है।</p>
            ) : (
              <>
                <div className="md:hidden space-y-2.5">
                  {deliveryReadyOrders
                    .filter(o => deliveryVillageFilter === 'ALL' || o.village === deliveryVillageFilter)
                    .map(o => (
                      <div key={o.id} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-3.5 space-y-2.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <label className="flex items-start gap-2.5 cursor-pointer min-w-0">
                            <input
                              type="checkbox"
                              className="mt-1 w-4 h-4"
                              checked={selectedDeliveryIds.includes(o.id)}
                              onChange={e => {
                                setSelectedDeliveryIds(prev =>
                                  e.target.checked ? [...prev, o.id] : prev.filter(id => id !== o.id)
                                );
                              }}
                            />
                            <div className="min-w-0">
                              <div className="font-mono font-bold text-[var(--erp-text)]">{o.orderNumber} · {o.busyInvoiceNumber}</div>
                              <div className="font-bold text-[var(--erp-text)] truncate">{o.retailerName}</div>
                              <div className="text-[11px] text-[var(--erp-muted)]">{o.village} · {o.retailerPhone}</div>
                            </div>
                          </label>
                          <div className="text-right font-mono tabular-nums shrink-0">
                            <div className="font-bold text-[var(--erp-text)]">{o.busyInvoiceAmount ? `Ref ₹${o.busyInvoiceAmount.toLocaleString('en-IN')}` : 'BUSY PDF'}</div>
                            <div className="text-[11px] text-[#13A89E] font-bold">{o.totalNagCount || 1} नग</div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--erp-border)]">
                          <div className="text-[11px] text-[var(--erp-muted)]">
                            Boy: <strong className="text-[var(--erp-text)]">{o.deliveryBoyName || 'Unassigned'}</strong> · Exp: {o.expectedDeliveryDate || '-'}
                          </div>
                          <button
                            type="button"
                            disabled={!canAssignDelivery || (Boolean(o.deliveryBoyId) && !canReassignDeliveryWork)}
                            onClick={() => openAssignModal(o)}
                            className="mi-btn-primary min-h-[40px] px-3 py-1.5 text-xs disabled:opacity-40"
                          >
                            {o.deliveryBoyId ? 'Reassign / Update' : 'Assign Delivery'}
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
                <div className="hidden md:block erp-table-wrap">
                  <table className="mi-table w-full text-left">
                  <thead className="text-[11px]">
                    <tr>
                      <th className="w-8">
                        <input
                          type="checkbox"
                          checked={selectedDeliveryIds.length > 0 && selectedDeliveryIds.length === deliveryReadyOrders.filter(o => deliveryVillageFilter === 'ALL' || o.village === deliveryVillageFilter).length}
                          onChange={e => {
                            if (e.target.checked) {
                              setSelectedDeliveryIds(
                                deliveryReadyOrders
                                  .filter(o => deliveryVillageFilter === 'ALL' || o.village === deliveryVillageFilter)
                                  .map(o => o.id)
                              );
                            } else {
                              setSelectedDeliveryIds([]);
                            }
                          }}
                        />
                      </th>
                      <th>आर्डर / BUSY इनवॉइस</th>
                      <th>दुकान व गाँव</th>
                      <th>पैक / नग</th>
                      <th>वर्तमान डिलीवरी बॉय व निर्देश</th>
                      <th className="text-right">राशि (₹)</th>
                      <th className="text-center">कार्रवाई</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deliveryReadyOrders
                      .filter(o => deliveryVillageFilter === 'ALL' || o.village === deliveryVillageFilter)
                      .map(o => (
                        <tr key={o.id} className="hover:bg-[var(--erp-surface-2)]/60 transition">
                          <td>
                            <input
                              type="checkbox"
                              checked={selectedDeliveryIds.includes(o.id)}
                              onChange={e => {
                                setSelectedDeliveryIds(prev =>
                                  e.target.checked ? [...prev, o.id] : prev.filter(id => id !== o.id)
                                );
                              }}
                            />
                          </td>
                          <td className="font-mono">
                            <div className="font-bold text-[var(--erp-text)]">{o.orderNumber}</div>
                            <div className="text-[11px] text-[#13A89E] font-bold">{o.busyInvoiceNumber}</div>
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-sans font-bold mt-0.5 ${
                                o.workflowMode === 'DIRECT_SELF_PACKING'
                                  ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                  : 'bg-teal-500/15 text-teal-800 dark:text-teal-300'
                              }`}
                            >
                              {o.workflowMode === 'DIRECT_SELF_PACKING'
                                ? `Self-Packed (${o.selfPackingByName || o.selfPackingByEmployeeId || o.billerEmployeeId})`
                                : `Packer (${o.packerName || 'Warehouse'})`}
                            </span>
                          </td>
                          <td>
                            <div className="font-bold text-[var(--erp-text)]">{o.retailerName}</div>
                            <div className="text-[11px] text-[var(--erp-muted)]">{o.village} · {o.retailerPhone}</div>
                          </td>
                          <td className="font-mono tabular-nums">
                            <div className="font-bold">{o.totalNagCount || 1} नग</div>
                            <div className="text-[10px] text-[var(--erp-muted)]">
                              C:{o.cartonPackageCount ?? o.packedBoxesCount ?? 0} · T:{o.thailaPackageCount ?? o.packedTheliCount ?? 0} · K:{o.kattaPackageCount ?? o.packedKattaCount ?? 0} · L:{o.loosePackageCount ?? o.otherPackageCount ?? 0}
                            </div>
                            <div className="text-[10px] text-[var(--erp-muted)]">{o.status}</div>
                          </td>
                          <td>
                            <div className="font-bold text-[var(--erp-text)]">{o.deliveryBoyName || 'Unassigned'}</div>
                            <div className="text-[11px] text-[var(--erp-muted)] font-mono">
                              Exp: {o.expectedDeliveryDate || '-'} · {o.deliveryPriority || 'NORMAL'}
                            </div>
                            {o.collectionInstruction && (
                              <div className="text-[10px] font-bold text-[#21966F]">
                                {o.collectionInstruction.replace(/_/g, ' ')}
                                {o.collectionTargetAmount ? ` (₹${o.collectionTargetAmount.toLocaleString('en-IN')})` : ''}
                              </div>
                            )}
                            {o.deliveryOnHold && (
                              <span className="inline-block text-[10px] font-bold text-[#D95757]">ON HOLD: {o.deliveryHoldReason}</span>
                            )}
                          </td>
                          <td className="text-right font-mono font-bold tabular-nums">
                            {o.busyInvoiceAmount ? `₹${o.busyInvoiceAmount.toLocaleString('en-IN')}` : 'BUSY Ref'}
                          </td>
                          <td className="text-center">
                            <button
                              type="button"
                              disabled={!canAssignDelivery || (Boolean(o.deliveryBoyId) && !canReassignDeliveryWork)}
                              onClick={() => openAssignModal(o)}
                              className="mi-btn-primary px-3 py-1.5 text-xs whitespace-nowrap shrink-0 disabled:opacity-40"
                            >
                              {o.deliveryBoyId ? 'Reassign / Update' : 'Assign Delivery'}
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>

          {/* Delivery Boy Dispatch Self-Selection Requests Approval Queue */}
          {dispatchSelectionRequests.length > 0 && (
            <div className="mi-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-2">
                <div>
                  <h3 className="font-bold text-sm text-[var(--erp-text)]">
                    डिलीवरी बॉय डिस्पैच चयन अनुरोध (Dispatch Selection Requests — {dispatchSelectionRequests.filter(r => r.status === 'PENDING_BILLER_APPROVAL').length} Pending)
                  </h3>
                  <p className="text-[11px] text-[var(--erp-muted)]">
                    केवल Admin द्वारा अनुमत होने पर डिलीवरी बॉय दुकानों का चयन अनुरोध भेज सकते हैं; Biller की स्वीकृति के बाद ही ऑर्डर डिलीवरी हेतु असाइन होगा।
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {dispatchSelectionRequests.map((reqItem) => (
                  <div
                    key={reqItem.id}
                    className={`p-3 rounded-xl border space-y-2 ${
                      reqItem.status === 'PENDING_BILLER_APPROVAL'
                        ? 'border-amber-400/50 bg-amber-500/10'
                        : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-[var(--erp-text)]">{reqItem.deliveryBoyName}</span>
                        <span className="ml-2 font-mono text-[11px] text-[var(--erp-muted)]">
                          {reqItem.orderIds.length} Orders · {new Date(reqItem.requestedAt).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                        {reqItem.status}
                      </span>
                    </div>
                    {reqItem.remarks && <p className="text-[11px] text-[var(--erp-muted)]">Note: {reqItem.remarks}</p>}
                    <div className="text-[11px] font-mono text-[var(--erp-text)]">
                      Orders:{' '}
                      {reqItem.orderIds
                        .map((id) => orders.find((o) => o.id === id)?.orderNumber || id)
                        .join(', ')}
                    </div>
                    {reqItem.status === 'PENDING_BILLER_APPROVAL' && canAssignDelivery && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={dispatchSelBusyId === reqItem.id}
                          onClick={async () => {
                            setDispatchSelBusyId(reqItem.id);
                            const r = await resolveDispatchSelection(reqItem.id, { action: 'APPROVE', note: 'Approved by Biller for dispatch' });
                            setDispatchSelBusyId(null);
                            if (!r.success) notify(r.error || 'Approve failed', 'err');
                            else notify(`${reqItem.deliveryBoyName} का डिस्पैच अनुरोध स्वीकृत और असाइन किया गया!`);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#21966F] text-white font-bold cursor-pointer disabled:opacity-50"
                        >
                          Approve &amp; Assign
                        </button>
                        <input
                          type="text"
                          placeholder="Reject reason *"
                          value={dispatchSelRejectMap[reqItem.id] || ''}
                          onChange={(e) =>
                            setDispatchSelRejectMap((p) => ({ ...p, [reqItem.id]: e.target.value }))
                          }
                          className="mi-input py-1 flex-1 min-w-[140px]"
                        />
                        <button
                          type="button"
                          disabled={dispatchSelBusyId === reqItem.id}
                          onClick={async () => {
                            const reason = (dispatchSelRejectMap[reqItem.id] || '').trim();
                            if (!reason) {
                              notify('Reject करने के लिए कारण लिखना अनिवार्य है।', 'err');
                              return;
                            }
                            setDispatchSelBusyId(reqItem.id);
                            const r = await resolveDispatchSelection(reqItem.id, { action: 'REJECT', note: reason });
                            setDispatchSelBusyId(null);
                            if (!r.success) notify(r.error || 'Reject failed', 'err');
                            else notify(`${reqItem.deliveryBoyName} का डिस्पैच अनुरोध अस्वीकृत।`);
                          }}
                          className="mi-btn-danger px-3 py-1.5"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reschedule Requests & Credit Approval Requests */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="mi-card p-4 space-y-2.5">
              <h3 className="font-bold text-sm text-[var(--erp-text)]">डिलीवरी री-शेड्यूल अनुरोध ({pendingReschedules.length})</h3>
              {pendingReschedules.length === 0 ? (
                <p className="text-[var(--erp-muted)] py-4">कोई लंबित री-शेड्यूल अनुरोध नहीं है।</p>
              ) : (
                pendingReschedules.map(o => (
                  <div key={o.id} className="p-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 space-y-2">
                    <div className="flex justify-between font-bold">
                      <span className="font-mono">{o.orderNumber} · {o.retailerName}</span>
                      <span className="font-mono text-amber-900 dark:text-amber-200">Req: {o.rescheduleRequest?.requestedDate}</span>
                    </div>
                    <p className="text-[var(--erp-text)]">कारण: {o.rescheduleRequest?.reason} (By {o.rescheduleRequest?.requestedByName})</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await resolveDeliveryReschedule(o.id, 'APPROVE', 'Approved by Biller');
                          if (!r.success) notify(r.error || 'Failed', 'err');
                          else notify(`${o.orderNumber} री-शेड्यूल स्वीकृत!`);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#21966F] text-white font-bold cursor-pointer"
                      >
                        Approve Date
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await resolveDeliveryReschedule(o.id, 'REJECT', 'Rejected by Biller');
                          if (!r.success) notify(r.error || 'Failed', 'err');
                          else notify(`${o.orderNumber} री-शेड्यूल अस्वीकृत`);
                        }}
                        className="mi-btn-danger px-3 py-1.5 text-xs"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mi-card p-4 space-y-2.5">
              <h3 className="font-bold text-sm text-[var(--erp-text)]">क्रेडिट ओवर-लिमिट / ओवरड्यू अनुमोदन ({pendingCreditApprovals.length})</h3>
              {pendingCreditApprovals.length === 0 ? (
                <p className="text-[var(--erp-muted)] py-4">कोई क्रेडिट अनुमोदन लंबित नहीं है।</p>
              ) : (
                pendingCreditApprovals.map(ca => (
                  <div key={ca.id} className="p-3 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/30 space-y-2">
                    <div className="flex justify-between font-bold">
                      <span>{ca.retailerName} ({ca.orderNumber})</span>
                      <span className="font-mono tabular-nums">₹{ca.requestedAmount.toLocaleString('en-IN')}</span>
                    </div>
                    <p className="text-[11px] text-[var(--erp-muted)]">
                      Due: ₹{ca.currentDue.toLocaleString('en-IN')}
                      {canHandleCreditOrders ? ` / Limit: ₹${ca.creditLimit.toLocaleString('en-IN')}` : ''} · {ca.reason}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={!canHandleCreditOrders}
                        onClick={async () => {
                          const r = await resolveCreditApproval(ca.id, 'APPROVE', 'Approved by Biller');
                          if (!r.success) notify(r.error || 'Credit approval failed', 'err');
                          else notify(`${ca.orderNumber} क्रेडिट अनुमोदित!`);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#21966F] disabled:opacity-40 text-white font-bold cursor-pointer"
                      >
                        Approve Credit Order
                      </button>
                      <button
                        type="button"
                        disabled={!canHandleCreditOrders}
                        onClick={async () => {
                          const r = await resolveCreditApproval(ca.id, 'REJECT', 'Rejected by Biller');
                          if (!r.success) notify(r.error || 'Credit rejection failed', 'err');
                          else notify(`${ca.orderNumber} क्रेडिट अस्वीकृत`);
                        }}
                        className="mi-btn-danger px-3 py-1.5 text-xs disabled:opacity-40"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <DeliveryDiscrepancySection />

          {deliveryAssignmentHistory.length > 0 && (
            <div className="mi-card p-4 space-y-2">
              <h3 className="font-bold text-sm text-[var(--erp-text)]">डिलीवरी असाइनमेंट व री-असाइनमेंट लॉग ({deliveryAssignmentHistory.length})</h3>
              <div className="divide-y divide-[var(--erp-border)] max-h-48 overflow-y-auto">
                {deliveryAssignmentHistory.slice(0, 12).map(h => (
                  <div key={h.id} className="py-1.5 flex flex-wrap justify-between gap-2 text-[11px]">
                    <span>
                      <strong className="font-mono">{h.orderNumber}</strong> · {h.action} · {h.previousDeliveryBoyName || 'None'} →{' '}
                      <strong>{h.newDeliveryBoyName || '-'}</strong> ({h.reason})
                    </span>
                    <span className="font-mono text-[var(--erp-muted)]">
                      {h.actorName} · {new Date(h.timestamp).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 1B: PACKING MODIFICATION & POST-BILL CORRECTION APPROVALS */}
      {isLegacyTabMenu && activeBillerTab === 'PACKING_APPROVALS' && (
        <div className="mi-card p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-3">
            <div>
              <h2 className="font-bold text-sm text-[var(--erp-text)]">
                पैकिंग बदलाव, अतिरिक्त आइटम, रिप्लेसमेंट व पोस्ट-बिल सुधार स्वीकृति
              </h2>
              <p className="text-[var(--erp-muted)]">
                पैकर द्वारा भेजे गए आइटम बदलाव या बिल बनने के बाद सुधार अनुरोध (Correction) की जांच कर स्वीकृति दें
              </p>
            </div>
            {!canApprovePacking && (
              <span className="font-bold text-[#D95757]">Admin ने Biller अप्रूवल अधिकार बंद किए हुए हैं (केवल View)</span>
            )}
          </div>

          {packingRequests.length === 0 ? (
            <p className="text-center py-10 text-[var(--erp-muted)]">कोई पैकिंग संशोधन अनुरोध नहीं है</p>
          ) : (
            <div className="space-y-3">
              {packingRequests.map(req => {
                const consentChecked = reqConsentMap[req.id] ?? Boolean(req.shopkeeperConsent);
                return (
                  <div
                    key={req.id}
                    className={`p-4 rounded-xl border space-y-2.5 ${
                      req.status === 'PENDING'
                        ? 'border-amber-200 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/30'
                        : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[var(--erp-text)]">{req.orderNumber}</span>
                          <span className="font-bold text-[#13A89E]">{req.requestType.replace(/_/g, ' ')}</span>
                          {req.requestType === 'CORRECTION' && (
                            <span className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 text-[10px] font-bold">
                              Post-Bill Correction
                            </span>
                          )}
                          <span className="text-[var(--erp-muted)]">· {req.retailerName}</span>
                        </div>
                        <div className="font-bold text-[var(--erp-text)] mt-1">
                          {req.productName}
                          {req.replacementProductName ? (
                            <span className="text-purple-600 dark:text-purple-400"> → {req.replacementProductName} ({req.replacementQty} यूनिट)</span>
                          ) : (
                            <span className="font-mono text-[var(--erp-muted)] ml-2">
                              ({req.originalQty ?? 0} → {req.requestedQty} यूनिट)
                            </span>
                          )}
                        </div>
                        <p className="text-[var(--erp-muted)] mt-0.5">
                          कारण: {req.reason} · अनुरोधकर्ता: {req.requestedByName}
                        </p>
                        {req.correctedNagCounts && (
                          <p className="text-[11px] font-mono text-[#13A89E] mt-0.5">
                            संशोधित नग: C:{req.correctedNagCounts.cartons}, T:{req.correctedNagCounts.theli}, K:{req.correctedNagCounts.katta}, O:{req.correctedNagCounts.other || 0}
                          </p>
                        )}
                        {req.schemeDifference && (
                          <p className="text-[11px] text-[#13A89E] font-semibold mt-0.5">
                            स्कीम प्रभाव: {req.schemeDifference}
                          </p>
                        )}
                      </div>

                      <div className="text-right font-mono tabular-nums">
                        {req.priceDifference !== undefined && (
                          <div
                            className={`font-black text-sm ${
                              req.priceDifference >= 0 ? 'text-[#21966F]' : 'text-[#D95757]'
                            }`}
                          >
                            अंतर: {req.priceDifference >= 0 ? '+' : ''}₹{req.priceDifference.toLocaleString('en-IN')}
                          </div>
                        )}
                        <span
                          className={`text-[11px] font-bold ${
                            req.status === 'APPROVED'
                              ? 'text-[#21966F]'
                              : req.status === 'REJECTED'
                              ? 'text-[#D95757]'
                              : 'text-[#E6A23C]'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>
                    </div>

                    {req.status === 'PENDING' && canApprovePacking && (
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-[var(--erp-border)]">
                        {req.requestType === 'REPLACE_ITEM' && (
                          <label className="flex items-center gap-1.5 font-semibold text-[var(--erp-text)] cursor-pointer shrink-0">
                            <input
                              type="checkbox"
                              checked={consentChecked}
                              onChange={e => setReqConsentMap(p => ({ ...p, [req.id]: e.target.checked }))}
                            />
                            <span>दुकानदार सहमति सत्यापित</span>
                          </label>
                        )}
                        <input
                          type="text"
                          value={reqNoteMap[req.id] || ''}
                          onChange={e => setReqNoteMap(p => ({ ...p, [req.id]: e.target.value }))}
                          placeholder="बिलर समीक्षा टिप्पणी (वैकल्पिक/रिप्लेसमेंट नोट)..."
                          className="mi-input flex-1"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await resolvePackingRequest(req.id, 'APPROVE', reqNoteMap[req.id], consentChecked);
                              if (!res.success) notify(res.error || 'अनुमोदन विफल', 'err');
                              else notify(`${req.orderNumber} का ${req.requestType} स्वीकृत व बिल में अपडेट हो गया!`);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#21966F] hover:bg-[#1a7b5a] text-white font-bold cursor-pointer"
                          >
                            Approve & Sync Bill
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await resolvePackingRequest(req.id, 'REJECT', reqNoteMap[req.id] || 'Rejected by Biller');
                              if (!res.success) notify(res.error || 'अस्वीकृति विफल', 'err');
                              else notify(`${req.orderNumber} का अनुरोध खारिज किया गया।`);
                            }}
                            className="mi-btn-danger px-3 py-1.5 text-xs"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AWAITING PACKING */}
      {isLegacyTabMenu && activeBillerTab === 'AWAITING_PACKING' && (
        <div className="mi-card p-5 space-y-3 text-xs">
          <h2 className="font-bold text-sm text-[var(--erp-text)]">वेयरहाउस में पैकिंग प्रक्रियाधीन आर्डर्स (Live Packing Status)</h2>
          {awaitingPackingOrders.length === 0 ? (
            <p className="text-center py-10 text-[var(--erp-muted)]">कोई आर्डर पैकिंग में लंबित नहीं है</p>
          ) : (
            <div className="erp-table-wrap">
              <table className="mi-table w-full text-left">
                <thead>
                  <tr>
                    <th>आर्डर सं.</th>
                    <th>दुकान / गाँव</th>
                    <th>पैकर व असाइनमेंट</th>
                    <th>प्राथमिकता / होल्ड</th>
                    <th className="text-center">ऑर्डर प्रकार</th>
                    <th className="text-center">स्थिति</th>
                    <th className="text-center">कार्रवाई / Option B</th>
                  </tr>
                </thead>
                <tbody>
                  {awaitingPackingOrders.map(o => {
                    const openClar = (o.packingClarifications || []).find((c) => c.status === 'OPEN');
                    return (
                    <tr key={o.id} className={`hover:bg-[var(--erp-surface-2)]/60 transition ${o.status === 'PACKING_CORRECTION_PENDING' ? 'bg-purple-500/5' : ''}`}>
                      <td className="font-mono font-bold text-[var(--erp-text)]">
                        <div>{o.orderNumber}</div>
                        {(o.isEmergency || o.packingPriority === 'URGENT') && (
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 text-[10px] font-sans font-bold">URGENT</span>
                        )}
                        {(o.billerModifications?.length || 0) > 0 && (
                          <span className="inline-block ml-1 mt-0.5 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 text-[10px] font-sans font-bold">
                            Modified v{o.currentOrderVersion || o.billerModifications!.length + 1}
                          </span>
                        )}
                      </td>
                      <td className="font-semibold text-[var(--erp-text)]">
                        <div>{o.retailerName} · {o.village}</div>
                        {openClar && (
                          <div className="mt-1 p-1.5 rounded bg-purple-500/10 border border-purple-500/25 text-[10px] text-purple-700 dark:text-purple-300 font-normal">
                            <strong>Packer Query ({openClar.productName}):</strong> {openClar.issueDescription} · {openClar.requiredClarification}
                          </div>
                        )}
                      </td>
                      <td className="text-[var(--erp-muted)] space-y-1">
                        <div className="font-semibold text-[var(--erp-text)]">
                          {o.packerName || 'Common Packer Inbox'}
                        </div>
                        {o.packingPriority === 'HOLD' && hasWorkPerm('reassignStuckPacking', false) && (
                          <button
                            type="button"
                            onClick={async () => {
                              const r = await reassignStuckPacker(o.id, { reason: 'Released from Hold by Biller' });
                              if (r.success) notify(`${o.orderNumber} Common Packer Inbox में वापस भेजा गया!`);
                              else notify(r.error || 'Reassign failed', 'err');
                            }}
                            className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-200 font-bold text-[10px] cursor-pointer"
                          >
                            Release Hold to Inbox
                          </button>
                        )}
                        {o.packingStartedAt && (
                          <span className="block text-[10px] font-mono">
                            Started: {new Date(o.packingStartedAt).toLocaleTimeString()}
                          </span>
                        )}
                      </td>
                      <td className="space-y-1">
                        <select
                          value={o.packingPriority || (o.isEmergency ? 'URGENT' : 'NORMAL')}
                          onChange={async (e) => {
                            const pr = e.target.value as 'URGENT' | 'TODAY_DELIVERY' | 'NORMAL' | 'HOLD';
                            const r = await changeOrderPackingPriority(o.id, pr, `Biller set ${pr}`);
                            if (r.success) notify(`${o.orderNumber} priority set to ${pr}`);
                            else notify(r.error || 'Priority update failed', 'err');
                          }}
                          className="mi-input py-1 text-[10px] font-bold"
                        >
                          <option value="NORMAL">Normal</option>
                          <option value="URGENT">Urgent</option>
                          <option value="TODAY_DELIVERY">Today Delivery</option>
                          <option value="HOLD">Hold</option>
                        </select>
                        {o.holdReason && <p className="text-[10px] text-[#D95757] mt-0.5">{o.holdReason}</p>}
                      </td>
                      <td className="text-center">
                        {o.orderMode === 'PHOTO' ? (
                          <button
                            type="button"
                            onClick={() => setViewingPhotoOrder(o)}
                            className="px-2 py-1 rounded-lg bg-[#E5B86B] text-[#142B3B] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Camera className="w-3 h-3" /> {o.photoPages?.length || 0}p Photo
                          </button>
                        ) : (
                          <span className="font-mono text-[11px] font-semibold">MANUAL ({o.items.length})</span>
                        )}
                      </td>
                      <td className="text-center font-bold text-[#E6A23C]">{o.status}</td>
                      <td className="text-center">
                        <div className="flex flex-wrap items-center justify-center gap-1">
                          {openClar && (
                            <button
                              type="button"
                              onClick={() => {
                                setClarTargetOrder(o);
                                setClarTargetId(openClar.id);
                                setClarResponseText('');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-purple-600 text-white font-bold text-[10px] cursor-pointer"
                            >
                              Resolve Query
                            </button>
                          )}
                          {o.orderMode !== 'PHOTO' && !o.busyInvoiceNumber && (
                            <button
                              type="button"
                              onClick={() => {
                                setModifyTargetOrder(o);
                                setModifyDraftItems(
                                  o.items.map((it) => ({
                                    productId: it.productId,
                                    productName: it.productName,
                                    originalQty: it.originalQuantity ?? it.quantity,
                                    quantity: it.quantity,
                                    removed: false,
                                  }))
                                );
                                setModifyReason('');
                              }}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/30 font-bold text-[10px] cursor-pointer"
                            >
                              Modify Qty
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openOrderDiscussion(o.id)}
                            className="px-2 py-1 rounded-lg bg-[#13A89E]/15 text-[#0F8C84] dark:text-[#7EE6DE] font-bold text-[10px] cursor-pointer"
                          >
                            Discuss
                          </button>
                          {isOrderPackedByPacker(o) ? (
                            <button
                              type="button"
                              onClick={() => openSelfPackModal(o)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-bold whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Verify Packer
                            </button>
                          ) : isOrderPackingInProgressByPacker(o) ? (
                            <button
                              type="button"
                              disabled={!canSelfPack || !canTakeOverPacking}
                              title={!canTakeOverPacking ? 'Take Over Packing permission required from Admin' : 'Take over active packing'}
                              onClick={() => openSelfPackModal(o)}
                              className="mi-btn-secondary px-2.5 py-1 text-xs disabled:opacity-40 whitespace-nowrap shrink-0"
                            >
                              Take Over
                            </button>
                          ) : canSelfPack ? (
                            <button
                              type="button"
                              disabled={!canDirectBilling}
                              onClick={() => openSelfPackModal(o)}
                              className="mi-btn-primary px-2.5 py-1 text-xs disabled:opacity-40 whitespace-nowrap shrink-0"
                            >
                              Self-Pack
                            </button>
                          ) : null}
                        </div>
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

      {/* TAB 3: BILLED, BILL CORRECTIONS & DELIVERY SCHEDULING */}
      {isLegacyTabMenu && activeBillerTab === 'BILLED_DISPATCHED' && (
        <div className="space-y-4">
          <div className="mi-card p-5 space-y-4">
            <div className="erp-table-wrap">
              <table className="mi-table w-full text-left text-xs">
                <thead>
                  <tr>
                    <th>BUSY बिल सं.</th>
                    <th>आर्डर सं.</th>
                    <th>दुकान</th>
                    <th>डिलीवरी बॉय / तिथि</th>
                    <th className="text-right">राशि (₹)</th>
                    <th className="text-center">स्थिति</th>
                    <th className="text-center">इनवॉइस व कार्रवाई</th>
                  </tr>
                </thead>
                <tbody>
                  {billedOrders.map(order => (
                    <tr key={order.id} className="hover:bg-[var(--erp-surface-2)]/60 transition">
                      <td className="font-mono font-bold text-[var(--erp-text)]">
                        <div>{order.busyInvoiceNumber || 'BUSY'}</div>
                        {order.invoiceStatus && order.invoiceStatus !== 'GENERATED' && (
                          <span
                            className={`inline-block mt-0.5 px-1.5 py-0.5 rounded font-sans text-[10px] font-bold ${
                              order.invoiceStatus === 'AMENDED'
                                ? 'bg-teal-100 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200'
                                : 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200'
                            }`}
                          >
                            {order.invoiceStatus.replace(/_/g, ' ')}
                          </span>
                        )}
                      </td>
                      <td className="font-mono text-[var(--erp-muted)]">
                        <div>{order.orderNumber}</div>
                        {order.postBillCorrectionPending && (
                          <span className="text-[10px] font-sans font-bold text-[#D95757]">Pack Correction Pending</span>
                        )}
                      </td>
                      <td className="font-semibold text-[var(--erp-text)]">{order.retailerName}</td>
                      <td className="text-[var(--erp-text)]">
                        <div className="font-semibold">{order.deliveryBoyName || 'Unassigned'}</div>
                        <div className="font-mono text-[11px] text-[var(--erp-muted)]">
                          Exp: {order.expectedDeliveryDate || '-'}
                          {order.deliveryDateHistory && order.deliveryDateHistory.length > 1 && (
                            <span className="ml-1 text-[#E6A23C] font-bold">
                              ({order.deliveryDateHistory.length}x)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="text-right font-mono font-bold tabular-nums">
                        {order.busyInvoiceAmount ? `₹${order.busyInvoiceAmount.toLocaleString('en-IN')}` : 'BUSY PDF'}
                      </td>
                      <td className="text-center font-bold text-[#13A89E]">{order.status}</td>
                      <td className="text-center">
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoiceView(order)}
                            className="mi-btn-primary px-2.5 py-1 text-xs inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> PDF
                          </button>
                          {['DELIVERED', 'PARTIALLY_DELIVERED', 'FAILED_DELIVERY'].includes(order.status) && (
                            <button
                              type="button"
                              onClick={() => setSelectedProofOrder(order)}
                              className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" /> POD
                            </button>
                          )}
                          {canEditBills && (
                            <button
                              type="button"
                              onClick={() => {
                                setCorrectingOrder(order);
                                setBillCorrError(null);
                                setBillCorrForm({
                                  newBusyInvoiceNumber: order.busyInvoiceNumber || '',
                                  newAmount: order.busyInvoiceAmount ?? 0,
                                  busyInvoiceDate: order.busyInvoiceDate || new Date().toISOString().split('T')[0],
                                  paymentTerms: order.paymentTerms || '15 Days Credit',
                                  billRemarks: order.billRemarks || '',
                                  busyAdjustmentRef: order.busyAdjustmentRef || '',
                                  reason: '',
                                  pdfBase64: '',
                                });
                              }}
                              className="px-2.5 py-1 bg-[#E5B86B] hover:bg-[#d8a755] text-[#142B3B] rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit className="w-3 h-3" /> बिल सुधार
                            </button>
                          )}
                          {canAssignDelivery && (
                            <button
                              type="button"
                              onClick={() => {
                                setSchedulingOrder(order);
                                setSchedError(null);
                                setSchedForm({
                                  deliveryBoyId: order.deliveryBoyId || 'UNASSIGNED',
                                  expectedDispatchDate: order.expectedDispatchDate || new Date().toISOString().split('T')[0],
                                  expectedDeliveryDate: order.expectedDeliveryDate || new Date().toISOString().split('T')[0],
                                  deliveryRemarks: order.deliveryRemarks || '',
                                  reason: '',
                                });
                              }}
                              className="mi-btn-outline px-2.5 py-1 text-xs inline-flex items-center gap-1"
                            >
                              <Calendar className="w-3 h-3" /> डिलीवरी तिथि
                            </button>
                          )}
                          {order.busyInvoiceLink && (
                            <a href={order.busyInvoiceLink} target="_blank" rel="noreferrer" className="p-1 text-[var(--erp-muted)] hover:text-[#13A89E]">
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {billCorrections.length > 0 && (
            <div className="mi-card p-5 space-y-2.5 text-xs">
              <h3 className="font-bold text-[var(--erp-text)] text-sm">हालिया बिल संशोधन इतिहास (Bill Corrections Log)</h3>
              <div className="divide-y divide-[var(--erp-border)]">
                {billCorrections.slice(0, 6).map(bc => (
                  <div key={bc.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-[var(--erp-text)]">{bc.orderNumber}</span> · {bc.retailerName} ·{' '}
                      <span className="font-mono">{bc.previousInvoiceNumber} → {bc.newInvoiceNumber}</span>
                      <p className="text-[11px] text-[var(--erp-muted)]">कारण: {bc.reason}</p>
                    </div>
                    <div className="text-right font-mono">
                      <span className="font-bold">₹{bc.previousAmount} → ₹{bc.newAmount}</span>
                      <span
                        className={`ml-2 px-2 py-0.5 rounded font-sans text-[10px] font-bold ${
                          bc.status === 'APPROVED'
                            ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200'
                            : bc.status === 'REJECTED'
                            ? 'bg-rose-100 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
                            : 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200'
                        }`}
                      >
                        {bc.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PAYMENTS VERIFICATION & CORRECTION */}
      {isLegacyTabMenu && activeBillerTab === 'PAYMENTS' && (
        <div className="space-y-4">
          {canManageBankingUpi && (
            <div className="mi-card p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-[var(--erp-text)]">
                  <Landmark className="w-4 h-4 text-[#13A89E]" />
                  <span>फर्म बैंक खाते व UPI QR सेटिंग्स (Admin Authorized)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBankingPanel((v) => !v)}
                  className="mi-btn-outline px-3 py-1.5 text-xs"
                >
                  {showBankingPanel ? 'Hide Bank & UPI Panel' : 'Manage Firm Bank & UPI'}
                </button>
              </div>
              {showBankingPanel && <AdminBankingUpiTab initialTab="BANKS" />}
            </div>
          )}

          {canVerifyShopkeeperPayments ? (
            <PaymentVerificationCentre />
          ) : (
            <div className="p-4 rounded-xl bg-[#E6A23C]/10 border border-[#E6A23C]/30 text-[#9B6412] dark:text-[#F0B85A] text-xs font-bold flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>Admin द्वारा दुकानदार भुगतान सत्यापन (Verify Shopkeeper Payments) अधिकार आपके Biller ID के लिए बंद है।</span>
            </div>
          )}

          <div className="mi-card p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-sm text-[var(--erp-text)]">लंबित भुगतान सत्यापन (Manual UTR / Cheque Verification)</h2>
              <span className="text-[11px] text-[var(--erp-muted)] font-mono">
                Biller Limit: ₹{paymentThreshold.toLocaleString('en-IN')}
              </span>
            </div>
            {pendingPayments.length === 0 ? (
              <p className="text-center py-6 text-[var(--erp-muted)]">कोई भुगतान सत्यापन लंबित नहीं है</p>
            ) : (
              <div className="space-y-2">
                {pendingPayments.map(p => {
                  const aboveThreshold =
                    perms?.billerRequireAdminApprovalForLargePayment !== false && p.amount > paymentThreshold;
                  return (
                    <div key={p.id} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-bold text-[var(--erp-text)]">{p.retailerName} · {p.receiptNumber}</div>
                        <div className="text-[var(--erp-muted)] font-mono">
                          {p.mode} · Ref: {p.upiTxnId || p.chequeNumber || 'N/A'} · कलेक्टर: {p.collectorName}
                        </div>
                        {aboveThreshold && (
                          <span className="inline-block mt-1 px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 text-[10px] font-bold">
                            ₹{paymentThreshold.toLocaleString('en-IN')} सीमा से अधिक — Admin Approval आवश्यक
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-[#21966F] text-sm tabular-nums">
                          ₹{p.amount.toLocaleString('en-IN')}
                        </span>
                        {canApprovePayments && !aboveThreshold && (
                          <button
                            type="button"
                            onClick={() => approvePayment(p.id).then(() => notify(`${p.receiptNumber} सत्यापित हो गया!`))}
                            className="px-3 py-1.5 rounded-lg bg-[#21966F] hover:bg-[#1a7b5a] text-white font-bold cursor-pointer"
                          >
                            Verify
                          </button>
                        )}
                        {canCorrectPayments && (
                          <button
                            type="button"
                            onClick={() => {
                              setCorrectingPayment(p);
                              setPayCorrForm({ newAmount: p.amount, newMode: p.mode, reason: '', notes: '' });
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#E5B86B] hover:bg-[#d8a755] text-[#142B3B] font-bold cursor-pointer"
                          >
                            संशोधित करें
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mi-card p-5 space-y-3 text-xs">
            <h3 className="font-bold text-sm text-[var(--erp-text)]">हालिया सभी भुगतान व रसीद सुधार (Recent Payments)</h3>
            <div className="erp-table-wrap">
              <table className="mi-table w-full text-left">
                <thead>
                  <tr>
                    <th>रसीद सं.</th>
                    <th>दुकान</th>
                    <th>माध्यम / कलेक्टर</th>
                    <th className="text-right">राशि (₹)</th>
                    <th className="text-center">स्थिति</th>
                    <th className="text-center">कार्रवाई</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.slice(0, 20).map(p => (
                    <tr key={p.id} className="hover:bg-[var(--erp-surface-2)]/60 transition">
                      <td className="font-mono font-bold">{p.receiptNumber}</td>
                      <td className="font-semibold">{p.retailerName}</td>
                      <td className="text-[var(--erp-muted)]">{p.mode} · {p.collectorName}</td>
                      <td className="text-right font-mono font-bold tabular-nums">₹{p.amount.toLocaleString('en-IN')}</td>
                      <td className="text-center font-bold">{p.status}</td>
                      <td className="text-center">
                        {canCorrectPayments && (
                          <button
                            type="button"
                            onClick={() => {
                              setCorrectingPayment(p);
                              setPayCorrForm({ newAmount: p.amount, newMode: p.mode, reason: '', notes: '' });
                            }}
                            className="mi-btn-outline px-2.5 py-1 text-xs"
                          >
                            Correct Entry
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {paymentCorrections.length > 0 && (
              <div className="pt-3 border-t border-[var(--erp-border)] space-y-1.5">
                <p className="font-bold text-[var(--erp-muted)]">पेमेंट संशोधन लॉग ({paymentCorrections.length})</p>
                {paymentCorrections.slice(0, 5).map(pc => (
                  <div key={pc.id} className="p-2 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex justify-between">
                    <span>
                      <strong>{pc.receiptNumber}</strong> ({pc.retailerName}): ₹{pc.previousAmount} → ₹{pc.newAmount} ({pc.reason})
                    </span>
                    <span className="font-bold">{pc.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Delivery Boy Doorstep Collections & BUSY Voucher Reconciliation */}
          <div className="mi-card p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm text-[var(--erp-text)]">डिलीवरी बॉय कलेक्शन एंट्री व BUSY मिलान ({deliveryCollectionEntries.length})</h3>
                <p className="text-[11px] text-[var(--erp-muted)]">डिलीवरी बॉय द्वारा दर्ज संग्रह अपरिवर्तनीय (Immutable) है · आधिकारिक लेखांकन BUSY वाउचर संदर्भ से मिलाएं</p>
              </div>
            </div>
            {deliveryCollectionEntries.length === 0 ? (
              <p className="text-center py-6 text-[var(--erp-muted)]">अभी कोई डिलीवरी कलेक्शन एंट्री दर्ज नहीं हुई है।</p>
            ) : (
              <div className="erp-table-wrap">
                <table className="mi-table w-full text-left">
                  <thead>
                    <tr>
                      <th>आर्डर / इनवॉइस</th>
                      <th>दुकान</th>
                      <th>डिलीवरी बॉय</th>
                      <th>माध्यम / Ref</th>
                      <th className="text-right">राशि (₹)</th>
                      <th className="text-center">BUSY मिलान</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deliveryCollectionEntries.map(dc => (
                      <tr key={dc.id} className="hover:bg-[var(--erp-surface-2)]/60 transition">
                        <td className="font-mono font-bold">
                          <div>{dc.orderNumber}</div>
                          <div className="text-[10px] text-[var(--erp-muted)]">{dc.busyInvoiceNumber || '-'}</div>
                        </td>
                        <td className="font-semibold">{dc.retailerName} · {dc.village}</td>
                        <td>{dc.deliveryBoyName} ({dc.deliveryBoyEmployeeId || 'Staff'})</td>
                        <td className="font-mono">
                          {dc.method} {dc.utrRef ? `· ${dc.utrRef}` : ''}
                          <span className="block text-[10px] font-sans text-[var(--erp-muted)]">Immutable Record</span>
                        </td>
                        <td className="text-right font-mono font-bold text-[#21966F] tabular-nums">
                          ₹{dc.amountCollected.toLocaleString('en-IN')}
                        </td>
                        <td className="text-center">
                          {dc.busyReconciled ? (
                            <span className="text-[#21966F] font-bold font-mono text-[11px]">
                              Reconciled ({dc.busyVoucherRef || 'BUSY'})
                            </span>
                          ) : (
                            <div className="flex items-center justify-center gap-1">
                              <input
                                type="text"
                                placeholder="BUSY Voucher #"
                                value={busyVoucherMap[dc.id] || ''}
                                onChange={e => setBusyVoucherMap(p => ({ ...p, [dc.id]: e.target.value }))}
                                className="mi-input w-28 py-1 font-mono text-[11px]"
                              />
                              <button
                                type="button"
                                disabled={!canRecordCollection}
                                onClick={async () => {
                                  const r = await reconcileDeliveryCollection(dc.id, busyVoucherMap[dc.id]);
                                  if (!r.success) notify(r.error || 'Reconcile failed', 'err');
                                  else notify(`${dc.orderNumber} BUSY में मिलान हो गया!`);
                                }}
                                className="mi-btn-primary px-2.5 py-1 text-xs disabled:opacity-40 whitespace-nowrap"
                              >
                                Reconcile
                              </button>
                            </div>
                          )}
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

      {/* TAB 4B: CENTRAL COLLECTION MANAGEMENT DESK (BILLER PANEL) */}
      {isLegacyTabMenu && activeBillerTab === 'COLLECTION_MANAGEMENT' && (() => {
        if (!canViewCentralCollections) {
          return (
            <div className="p-5 rounded-2xl bg-[#E6A23C]/10 border border-[#E6A23C]/30 text-[#9B6412] dark:text-[#F0B85A] text-xs font-bold flex items-center gap-2">
              <Lock className="w-5 h-5 shrink-0" />
              <span>
                Admin द्वारा आपके Biller ID ({currentUser.employeeId || currentUser.id}) के लिए Central Collection Management अधिकार बंद है:
                {bp?.disabledReasons?.viewCentralCollections ? ` ${bp.disabledReasons.viewCentralCollections}` : ' Disabled by Admin.'}
              </span>
            </div>
          );
        }

        const todayPrefix = new Date().toISOString().split('T')[0];
        const isDigitalMode = (m: PaymentMode) => ['UPI', 'GPAY', 'PHONEPE_QR', 'PAYTM'].includes(m);
        const isBankMode = (m: PaymentMode) => ['BANK_TRANSFER', 'NETBANKING'].includes(m);

        const unifiedRows = [
          ...salesmanCollectionEntries.map((s) => ({
            uid: `SM-${s.id}`,
            sourceType: 'SALESMAN' as const,
            id: s.id,
            receiptNumber: s.receiptNumber,
            employeeId: s.salesmanId,
            employeeName: s.salesmanName,
            employeeRole: 'SALESMAN' as const,
            retailerId: s.retailerId,
            retailerName: s.retailerName,
            village: s.village,
            invoiceNumber: s.invoiceNumber || '-',
            amount: s.amount,
            mode: s.mode,
            ref: s.utrRef || s.chequeNumber || '',
            chequeStatus: s.chequeStatus,
            collectedAt: s.collectedAt || s.serverTimestamp,
            verificationStatus: s.verificationStatus,
            handoverStatus: s.handoverStatus,
            allocatedInvoices: s.allocatedInvoices || [],
            busyReconciled: s.busyReconciled,
            busyVoucherRef: s.busyVoucherRef,
          })),
          ...deliveryCollectionEntries.map((d) => ({
            uid: `DL-${d.id}`,
            sourceType: 'DELIVERY' as const,
            id: d.id,
            receiptNumber: d.receiptNumber || d.id,
            employeeId: d.deliveryBoyId,
            employeeName: d.deliveryBoyName,
            employeeRole: 'DELIVERY_BOY' as const,
            retailerId: d.retailerId || '',
            retailerName: d.retailerName,
            village: retailers.find((r) => r.id === d.retailerId)?.village || '',
            invoiceNumber: d.busyInvoiceNumber || d.orderNumber,
            amount: d.amountCollected,
            mode: d.method,
            ref: d.utrRef || d.chequeNumber || '',
            chequeStatus: d.chequeStatus,
            collectedAt: d.collectedAt,
            verificationStatus: d.verificationStatus || 'PENDING_VERIFICATION',
            handoverStatus: d.handoverStatus || 'PENDING',
            allocatedInvoices: d.allocatedInvoices || [],
            busyReconciled: d.busyReconciled,
            busyVoucherRef: d.busyVoucherRef,
          })),
        ].sort((a, b) => new Date(b.collectedAt || 0).getTime() - new Date(a.collectedAt || 0).getTime());

        const filteredUnified = unifiedRows.filter((r) => {
          if (colEmpFilter !== 'ALL' && r.employeeId !== colEmpFilter) return false;
          if (colRoleFilter !== 'ALL' && r.employeeRole !== colRoleFilter) return false;
          if (colDateFrom && (r.collectedAt || '').slice(0, 10) < colDateFrom) return false;
          if (colDateTo && (r.collectedAt || '').slice(0, 10) > colDateTo) return false;
          if (colVillageFilter !== 'ALL' && r.village !== colVillageFilter) return false;
          if (colShopFilter !== 'ALL' && r.retailerId !== colShopFilter) return false;
          if (colModeFilter === 'ONLINE_ALL') {
            if (!isDigitalMode(r.mode) && !isBankMode(r.mode)) return false;
          } else if (colModeFilter !== 'ALL' && r.mode !== colModeFilter) {
            return false;
          }
          if (colInvoiceSearch.trim() && !`${r.invoiceNumber} ${r.receiptNumber} ${r.ref}`.toLowerCase().includes(colInvoiceSearch.toLowerCase())) return false;
          if (colVerifyFilter !== 'ALL' && r.verificationStatus !== colVerifyFilter) return false;
          if (colHandoverFilter !== 'ALL' && r.handoverStatus !== colHandoverFilter) return false;
          return true;
        });

        const validCols = unifiedRows.filter((r) => r.verificationStatus !== 'REJECTED' && r.verificationStatus !== 'REVERSED');
        const kpiTotal = validCols.reduce((s, r) => s + r.amount, 0);
        const kpiToday = validCols.filter((r) => (r.collectedAt || '').startsWith(todayPrefix)).reduce((s, r) => s + r.amount, 0);
        const kpiCash = validCols.filter((r) => r.mode === 'CASH').reduce((s, r) => s + r.amount, 0);
        const kpiDigital = validCols.filter((r) => isDigitalMode(r.mode)).reduce((s, r) => s + r.amount, 0);
        const kpiBank = validCols.filter((r) => isBankMode(r.mode)).reduce((s, r) => s + r.amount, 0);
        const kpiCheque = validCols.filter((r) => r.mode === 'CHEQUE').reduce((s, r) => s + r.amount, 0);
        const kpiCashPendingHandover = validCols
          .filter((r) => r.mode === 'CASH' && (r.handoverStatus === 'PENDING' || r.handoverStatus === 'SUBMITTED'))
          .reduce((s, r) => s + r.amount, 0);
        const kpiPendingVerifyRows = validCols.filter((r) => r.verificationStatus === 'PENDING_VERIFICATION' && r.mode !== 'CASH');
        const kpiPendingVerifyAmt = kpiPendingVerifyRows.reduce((s, r) => s + r.amount, 0);
        const kpiDiscrepancyCount = cashHandoverRecords.filter((h) => h.status === 'DIFFERENCE_FOUND').length;
        const kpiVerifiedCleared = validCols.filter((r) => r.verificationStatus === 'VERIFIED').reduce((s, r) => s + r.amount, 0);
        const kpiBusyReconciled = validCols.filter((r) => r.busyReconciled).reduce((s, r) => s + r.amount, 0);

        const collectors = users.filter((u) => u.role === 'SALESMAN' || u.role === 'DELIVERY_BOY');
        const villages = Array.from(new Set(retailers.map((r) => r.village))).filter(Boolean);
        const pendingCorrections = collectionCorrectionRequests.filter((c) => c.status === 'PENDING');

        return (
          <div className="space-y-4 text-xs">
            {/* Key Collection Metrics (SparkKpiCard) + Breakdown Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <SparkKpiCard
                title="Total Collected"
                value={`₹${kpiTotal.toLocaleString('en-IN')}`}
                subtitle={`Today: ₹${kpiToday.toLocaleString('en-IN')}`}
                tone="navy"
                icon={<IndianRupee className="w-4 h-4" />}
              />
              <SparkKpiCard
                title="Cash Pending Handover"
                value={`₹${kpiCashPendingHandover.toLocaleString('en-IN')}`}
                subtitle={`Cash Total: ₹${kpiCash.toLocaleString('en-IN')}`}
                tone="gold"
                icon={<WalletCards className="w-4 h-4" />}
              />
              <SparkKpiCard
                title="Digital / Chq Verify"
                value={`₹${kpiPendingVerifyAmt.toLocaleString('en-IN')}`}
                subtitle={`${kpiPendingVerifyRows.length} entries · ${kpiDiscrepancyCount} mismatch`}
                tone="ocean"
                icon={<ClipboardCheck className="w-4 h-4" />}
              />
              <SparkKpiCard
                title="Verified & BUSY Synced"
                value={`₹${kpiVerifiedCleared.toLocaleString('en-IN')}`}
                subtitle={`BUSY Reconciled: ₹${kpiBusyReconciled.toLocaleString('en-IN')}`}
                tone="teal"
                icon={<CheckCircle2 className="w-4 h-4" />}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 font-mono tabular-nums">
              <div className="mi-card p-3">
                <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Today Collection</span>
                <strong className="text-sm font-black text-[#21966F]">₹{kpiToday.toLocaleString('en-IN')}</strong>
              </div>
              <div className="mi-card p-3">
                <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Cash Collected</span>
                <strong className="text-sm font-black text-[var(--erp-text)]">₹{kpiCash.toLocaleString('en-IN')}</strong>
              </div>
              <div className="mi-card p-3">
                <span className="text-[10px] font-sans text-[var(--erp-muted)] block">UPI / Digital</span>
                <strong className="text-sm font-black text-[#13A89E]">₹{kpiDigital.toLocaleString('en-IN')}</strong>
              </div>
              <div className="mi-card p-3">
                <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Bank Transfer</span>
                <strong className="text-sm font-black text-[#203F52] dark:text-sky-400">₹{kpiBank.toLocaleString('en-IN')}</strong>
              </div>
              <div className="mi-card p-3">
                <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Cheque Collected</span>
                <strong className="text-sm font-black text-[#9B6412] dark:text-[#E5B86B]">₹{kpiCheque.toLocaleString('en-IN')}</strong>
              </div>
              <div className="mi-card p-3 border-[#D95757]/30 bg-[#D95757]/5">
                <span className="text-[10px] font-sans text-[#D95757] block">Discrepancy Batches</span>
                <strong className="text-sm font-black text-[#D95757]">{kpiDiscrepancyCount} batches</strong>
              </div>
            </div>

            {/* Employee-Wise Collection Matrix */}
            <div className="mi-card p-4 space-y-2.5">
              <h3 className="font-bold text-sm text-[var(--erp-text)]">कर्मचारी-वार कलेक्शन सारांश (Employee-Wise Collection Matrix)</h3>
              <div className="erp-table-wrap">
                <table className="mi-table w-full text-left">
                  <thead>
                    <tr>
                      <th>Employee</th>
                      <th>Role</th>
                      <th className="text-right">Cash</th>
                      <th className="text-right">UPI / Digital</th>
                      <th className="text-right">Bank</th>
                      <th className="text-right">Cheque</th>
                      <th className="text-right">Total Collected</th>
                      <th className="text-right">Handed Over</th>
                      <th className="text-right">Verified</th>
                      <th className="text-right">Pending</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums">
                    {collectors.map((emp) => {
                      const rows = validCols.filter((r) => r.employeeId === emp.id);
                      const cashAmt = rows.filter((r) => r.mode === 'CASH').reduce((s, r) => s + r.amount, 0);
                      const digAmt = rows.filter((r) => isDigitalMode(r.mode)).reduce((s, r) => s + r.amount, 0);
                      const bnkAmt = rows.filter((r) => isBankMode(r.mode)).reduce((s, r) => s + r.amount, 0);
                      const chqAmt = rows.filter((r) => r.mode === 'CHEQUE').reduce((s, r) => s + r.amount, 0);
                      const totAmt = rows.reduce((s, r) => s + r.amount, 0);
                      const handedCash = rows
                        .filter((r) => r.mode === 'CASH' && (r.handoverStatus === 'VERIFIED' || r.handoverStatus === 'RECEIVED' || r.handoverStatus === 'CLOSED'))
                        .reduce((s, r) => s + r.amount, 0);
                      const verAmt = rows.filter((r) => r.verificationStatus === 'VERIFIED').reduce((s, r) => s + r.amount, 0);
                      const pendAmt = Math.max(0, totAmt - verAmt);
                      return (
                        <tr key={emp.id} className="hover:bg-[var(--erp-surface-2)]/60 transition">
                          <td className="font-sans font-bold text-[var(--erp-text)]">{emp.name}</td>
                          <td className="font-sans text-[11px] text-[var(--erp-muted)]">{emp.role}</td>
                          <td className="text-right">₹{cashAmt.toLocaleString('en-IN')}</td>
                          <td className="text-right">₹{digAmt.toLocaleString('en-IN')}</td>
                          <td className="text-right">₹{bnkAmt.toLocaleString('en-IN')}</td>
                          <td className="text-right">₹{chqAmt.toLocaleString('en-IN')}</td>
                          <td className="text-right font-bold text-[var(--erp-text)]">₹{totAmt.toLocaleString('en-IN')}</td>
                          <td className="text-right text-[#13A89E]">₹{handedCash.toLocaleString('en-IN')}</td>
                          <td className="text-right text-[#21966F]">₹{verAmt.toLocaleString('en-IN')}</td>
                          <td className="text-right text-[#D95757]">₹{pendAmt.toLocaleString('en-IN')}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Cash Handover Verification Queue & Correction Requests */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="mi-card p-4 space-y-2.5">
                <h3 className="font-bold text-sm text-[var(--erp-text)]">कैश हैंडओवर प्राप्त व सत्यापन ({cashHandoverRecords.length})</h3>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {cashHandoverRecords.map((h) => (
                    <div key={h.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-mono font-bold text-[var(--erp-text)]">{h.handoverNumber} · {h.employeeName} ({h.employeeRole})</div>
                        <div className="text-[11px] text-[var(--erp-muted)]">
                          Date: {h.date} · Submitted: ₹{h.submittedCashAmount.toLocaleString('en-IN')}
                          {h.receivedCashAmount !== undefined && ` · Received: ₹${h.receivedCashAmount.toLocaleString('en-IN')}`}
                        </div>
                        {h.discrepancyReason && (
                          <div className="text-[10px] font-bold text-[#D95757]">Mismatch Reason: {h.discrepancyReason}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-lg font-bold text-[10px] ${h.status === 'VERIFIED' ? 'bg-[#21966F]/15 text-[#21966F]' : h.status === 'DIFFERENCE_FOUND' ? 'bg-[#D95757]/15 text-[#D95757]' : 'bg-[#E6A23C]/15 text-[#9B6412] dark:text-[#E5B86B]'}`}>
                          {h.status}
                        </span>
                        {canVerifyCashHandovers && h.status !== 'VERIFIED' && (
                          <button
                            type="button"
                            onClick={() => {
                              setHandoverModalTarget(h);
                              setHandoverReceivedAmt(h.submittedCashAmount);
                              setHandoverDiscrepancyReason('');
                            }}
                            className="mi-btn-secondary px-2.5 py-1 text-[11px] whitespace-nowrap"
                          >
                            Receive / Verify
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {cashHandoverRecords.length === 0 && <p className="text-[var(--erp-muted)] text-center py-4">कोई कैश हैंडओवर रिकॉर्ड नहीं।</p>}
                </div>
              </div>

              <div className="mi-card p-4 space-y-2.5">
                <h3 className="font-bold text-sm text-[var(--erp-text)]">कलेक्शन सुधार अनुरोध ({pendingCorrections.length} Pending)</h3>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {collectionCorrectionRequests.map((cr) => (
                    <div key={cr.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50 space-y-1.5">
                      <div className="flex justify-between gap-2">
                        <span className="font-bold text-[var(--erp-text)]">{cr.receiptNumber || cr.collectionEntryId} · {cr.requestedByName}</span>
                        <span className="font-bold text-[#13A89E]">{cr.status}</span>
                      </div>
                      <p className="text-[11px] text-[var(--erp-muted)]">
                        {cr.fieldName}: <span className="line-through">{cr.originalValue}</span> → <strong className="text-[var(--erp-text)]">{cr.newValue}</strong> · Reason: {cr.reason}
                      </p>
                      {cr.status === 'PENDING' && canVerifyCollections && (
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            onClick={async () => {
                              const r = await resolveCollectionCorrection(cr.id, 'APPROVE', 'Verified by Biller');
                              notify(r.success ? 'Correction approved!' : r.error || 'Failed', r.success ? 'ok' : 'err');
                            }}
                            className="mi-btn-primary px-2.5 py-1 text-[11px]"
                          >
                            Approve Correction
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const r = await resolveCollectionCorrection(cr.id, 'REJECT', 'Rejected by Biller');
                              notify(r.success ? 'Correction rejected' : r.error || 'Failed', r.success ? 'ok' : 'err');
                            }}
                            className="mi-btn-danger px-2.5 py-1 text-[11px]"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                  {collectionCorrectionRequests.length === 0 && <p className="text-[var(--erp-muted)] text-center py-4">कोई सुधार अनुरोध नहीं।</p>}
                </div>
              </div>
            </div>

            {/* Filters & Unified Collection Verification + BUSY Reconciliation Table */}
            <div className="mi-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-[var(--erp-text)]">सत्यापन, इनवॉइस आवंटन व BUSY वाउचर मिलान ({filteredUnified.length})</h3>
                <div className="flex flex-wrap items-center gap-2">
                  {externalUpiSubmissions.filter((u) => u.verificationStatus === 'PENDING_VERIFICATION').length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveMenuKey('BL_PAYMENT_CONTROL');
                        setActiveSubmenuKey('BL_PC_ALL');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#E6A23C]/15 text-[#9B6412] dark:text-[#E5B86B] font-bold text-[11px] cursor-pointer"
                    >
                      Pending Ext UPI: {externalUpiSubmissions.filter((u) => u.verificationStatus === 'PENDING_VERIFICATION').length}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveMenuKey('BL_PAYMENT_CONTROL');
                      setActiveSubmenuKey('BL_PC_ALL');
                    }}
                    className="mi-btn-outline px-2.5 py-1 text-[11px]"
                  >
                    Office / Gateway / Ext UPI Centre →
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'ALL', label: 'All Collections' },
                  { id: 'SALESMAN', label: 'Salesman Collections' },
                  { id: 'DELIVERY', label: 'Delivery Boy Collections' },
                  { id: 'CASH', label: 'Cash Received' },
                  { id: 'ONLINE', label: 'Online Payments' },
                  { id: 'CHEQUE', label: 'Cheque Collections' },
                  { id: 'PENDING', label: 'Payment Approval Pending' },
                  { id: 'VERIFIED', label: 'Verified Payments' },
                ].map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setColQuickView(q.id);
                      if (q.id === 'ALL') {
                        setColRoleFilter('ALL');
                        setColModeFilter('ALL');
                        setColVerifyFilter('ALL');
                      } else if (q.id === 'SALESMAN') {
                        setColRoleFilter('SALESMAN');
                        setColModeFilter('ALL');
                        setColVerifyFilter('ALL');
                      } else if (q.id === 'DELIVERY') {
                        setColRoleFilter('DELIVERY_BOY');
                        setColModeFilter('ALL');
                        setColVerifyFilter('ALL');
                      } else if (q.id === 'CASH') {
                        setColRoleFilter('ALL');
                        setColModeFilter('CASH');
                        setColVerifyFilter('ALL');
                      } else if (q.id === 'ONLINE') {
                        setColRoleFilter('ALL');
                        setColModeFilter('ONLINE_ALL');
                        setColVerifyFilter('ALL');
                      } else if (q.id === 'CHEQUE') {
                        setColRoleFilter('ALL');
                        setColModeFilter('CHEQUE');
                        setColVerifyFilter('ALL');
                      } else if (q.id === 'PENDING') {
                        setColRoleFilter('ALL');
                        setColModeFilter('ALL');
                        setColVerifyFilter('PENDING_VERIFICATION');
                      } else if (q.id === 'VERIFIED') {
                        setColRoleFilter('ALL');
                        setColModeFilter('ALL');
                        setColVerifyFilter('VERIFIED');
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                      colQuickView === q.id
                        ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                        : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border border-[var(--erp-border)]'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                <select value={colEmpFilter} onChange={(e) => setColEmpFilter(e.target.value)} className="mi-input py-1.5">
                  <option value="ALL">All Employees</option>
                  {collectors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <select value={colRoleFilter} onChange={(e) => setColRoleFilter(e.target.value as any)} className="mi-input py-1.5">
                  <option value="ALL">All Roles</option>
                  <option value="SALESMAN">Salesman</option>
                  <option value="DELIVERY_BOY">Delivery Boy</option>
                </select>
                <select value={colVillageFilter} onChange={(e) => setColVillageFilter(e.target.value)} className="mi-input py-1.5">
                  <option value="ALL">All Villages</option>
                  {villages.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
                <select value={colShopFilter} onChange={(e) => setColShopFilter(e.target.value)} className="mi-input py-1.5">
                  <option value="ALL">All Shopkeepers</option>
                  {retailers.map((r) => <option key={r.id} value={r.id}>{r.shopName}</option>)}
                </select>
                <select value={colModeFilter} onChange={(e) => setColModeFilter(e.target.value)} className="mi-input py-1.5">
                  <option value="ALL">All Modes</option>
                  <option value="ONLINE_ALL">All Online / UPI / Bank</option>
                  {['CASH', 'UPI', 'GPAY', 'PHONEPE_QR', 'PAYTM', 'BANK_TRANSFER', 'CHEQUE', 'OTHER'].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <input type="date" value={colDateFrom} onChange={(e) => setColDateFrom(e.target.value)} className="mi-input py-1.5" />
                <input type="date" value={colDateTo} onChange={(e) => setColDateTo(e.target.value)} className="mi-input py-1.5" />
                <input type="text" value={colInvoiceSearch} onChange={(e) => setColInvoiceSearch(e.target.value)} placeholder="Search Invoice / Receipt / UTR..." className="mi-input py-1.5" />
                <select value={colVerifyFilter} onChange={(e) => setColVerifyFilter(e.target.value)} className="mi-input py-1.5">
                  <option value="ALL">All Verify Status</option>
                  <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
                  <option value="VERIFIED">VERIFIED</option>
                  <option value="REJECTED">REJECTED</option>
                  <option value="REVERSED">REVERSED</option>
                </select>
                <select value={colHandoverFilter} onChange={(e) => setColHandoverFilter(e.target.value)} className="mi-input py-1.5">
                  <option value="ALL">All Handover Status</option>
                  <option value="PENDING">PENDING</option>
                  <option value="SUBMITTED">SUBMITTED</option>
                  <option value="VERIFIED">VERIFIED</option>
                  <option value="DIFFERENCE_FOUND">DIFFERENCE_FOUND</option>
                </select>
              </div>

              <div className="erp-table-wrap">
                <table className="mi-table w-full text-left">
                  <thead>
                    <tr>
                      <th>Receipt / Source</th>
                      <th>Collector</th>
                      <th>Shop / Invoice</th>
                      <th>Mode / UTR</th>
                      <th className="text-right">Amount</th>
                      <th>Verify / Handover</th>
                      <th>Actions & BUSY Reconcile</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUnified.map((row) => (
                      <tr key={row.uid} className="hover:bg-[var(--erp-surface-2)]/60 transition">
                        <td className="font-mono">
                          <div className="font-bold text-[var(--erp-text)]">{row.receiptNumber}</div>
                          <div className="text-[10px] text-[var(--erp-muted)]">{row.sourceType} · {(row.collectedAt || '').slice(0, 10)}</div>
                        </td>
                        <td className="font-semibold text-[var(--erp-text)]">{row.employeeName}</td>
                        <td>
                          <div className="font-bold text-[var(--erp-text)]">{row.retailerName}</div>
                          <div className="text-[10px] text-[var(--erp-muted)] font-mono">Inv: {row.invoiceNumber}</div>
                          {row.allocatedInvoices.length > 0 && (
                            <div className="text-[10px] text-[#13A89E] font-mono">
                              Split: {row.allocatedInvoices.map((a) => `${a.invoiceNumber}:₹${a.amount}`).join(', ')}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className="font-bold text-[var(--erp-text)]">{row.mode}</span>
                          {row.ref && <div className="font-mono text-[10px] text-[#13A89E]">{row.ref}</div>}
                          {row.chequeStatus && <div className="text-[10px] text-[#9B6412] dark:text-[#E5B86B]">Chq: {row.chequeStatus}</div>}
                        </td>
                        <td className="text-right font-mono font-bold text-[#21966F] tabular-nums">
                          ₹{row.amount.toLocaleString('en-IN')}
                        </td>
                        <td>
                          <span className={`px-2 py-0.5 rounded-lg font-bold text-[10px] ${row.verificationStatus === 'VERIFIED' ? 'bg-[#21966F]/15 text-[#21966F]' : row.verificationStatus === 'REJECTED' || row.verificationStatus === 'REVERSED' ? 'bg-[#D95757]/15 text-[#D95757]' : 'bg-[#E6A23C]/15 text-[#9B6412] dark:text-[#E5B86B]'}`}>
                            {row.verificationStatus}
                          </span>
                          {row.mode === 'CASH' && (
                            <div className="text-[10px] text-[var(--erp-muted)] mt-0.5">HO: {row.handoverStatus}</div>
                          )}
                        </td>
                        <td className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1">
                            {canVerifyCollections && row.verificationStatus === 'PENDING_VERIFICATION' && (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const r = await verifyCollectionEntry(row.sourceType, row.id, 'VERIFY', 'Verified by Biller');
                                    notify(r.success ? `${row.receiptNumber} verified!` : r.error || 'Verify failed', r.success ? 'ok' : 'err');
                                  }}
                                  className="mi-btn-primary px-2 py-1 text-[10px]"
                                >
                                  Verify
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const r = await verifyCollectionEntry(row.sourceType, row.id, 'REJECT', 'Rejected by Biller');
                                    notify(r.success ? `${row.receiptNumber} rejected` : r.error || 'Reject failed', r.success ? 'ok' : 'err');
                                  }}
                                  className="mi-btn-danger px-2 py-1 text-[10px]"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {canVerifyCollections && row.mode === 'CHEQUE' && row.chequeStatus !== 'CLEARED' && row.verificationStatus !== 'REVERSED' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const r = await verifyCollectionEntry(row.sourceType, row.id, 'CLEAR_CHEQUE', 'Cheque cleared in bank');
                                  notify(r.success ? 'Cheque cleared!' : r.error || 'Failed', r.success ? 'ok' : 'err');
                                }}
                                className="mi-btn-secondary px-2 py-1 text-[10px]"
                              >
                                Clear Chq
                              </button>
                            )}
                            {canAllocatePayments && row.retailerId && row.verificationStatus !== 'REVERSED' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAllocModalTarget({
                                    sourceType: row.sourceType,
                                    id: row.id,
                                    retailerId: row.retailerId,
                                    retailerName: row.retailerName,
                                    totalAmount: row.amount,
                                  });
                                  setAllocDrafts({});
                                }}
                                className="mi-btn-outline px-2 py-1 text-[10px]"
                              >
                                Split Invoices
                              </button>
                            )}
                          </div>
                          {row.busyReconciled ? (
                            <span className="inline-block font-mono text-[10px] font-bold text-[#13A89E]">
                              BUSY Voucher: {row.busyVoucherRef}
                            </span>
                          ) : (
                            canReconcileBusyCollections && row.verificationStatus === 'VERIFIED' && (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  placeholder="BUSY Vch #"
                                  value={busyReconVoucherMap[row.uid] || ''}
                                  onChange={(e) => setBusyReconVoucherMap((p) => ({ ...p, [row.uid]: e.target.value }))}
                                  className="mi-input w-24 py-0.5 px-1.5 font-mono text-[10px]"
                                />
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const v = (busyReconVoucherMap[row.uid] || '').trim();
                                    if (!v) {
                                      notify('BUSY Voucher Number दर्ज करें', 'err');
                                      return;
                                    }
                                    const r = await reconcileCollectionInBusy({
                                      sourceType: row.sourceType,
                                      collectionEntryId: row.id,
                                      busyVoucherNumber: v,
                                    });
                                    notify(r.success ? 'BUSY में Reconcile हो गया!' : r.error || 'Failed', r.success ? 'ok' : 'err');
                                  }}
                                  className="mi-btn-secondary px-2 py-0.5 text-[10px] whitespace-nowrap"
                                >
                                  BUSY Mark
                                </button>
                              </div>
                            )
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 4C: SALESMAN-WISE ORDER MONITORING (STRICTLY SEPARATED FROM COLLECTIONS) */}
      {isLegacyTabMenu && activeBillerTab === 'SALESMAN_MONITORING' && (() => {
        if (!canViewSalesmanOrdersTab) {
          return (
            <div className="p-5 rounded-2xl bg-[#E6A23C]/10 border border-[#E6A23C]/30 text-[#9B6412] dark:text-[#F0B85A] text-xs font-bold flex items-center gap-2">
              <Lock className="w-5 h-5 shrink-0" />
              <span>Admin द्वारा Salesman Orders Monitoring अधिकार बंद है।</span>
            </div>
          );
        }

        const salesmenList = users.filter((u) => u.role === 'SALESMAN');
        const villages = Array.from(new Set(orders.map((o) => o.village))).filter(Boolean);
        const statuses = Array.from(new Set(orders.map((o) => o.status)));

        const categoryFilters: { id: typeof orderCategoryFilter; label: string; count: number }[] = [
          { id: 'ALL', label: 'All', count: orders.length },
          { id: 'SHOPKEEPER_SELF', label: 'Shopkeeper Self', count: orders.filter(o => o.orderSource === 'SHOPKEEPER_SELF' || o.placedByRole === 'RETAILER').length },
          { id: 'SALESMAN_MANUAL', label: 'Salesman Manual', count: orders.filter(o => (o.placedByRole === 'SALESMAN' || !o.placedByRole) && o.orderMode !== 'PHOTO').length },
          { id: 'SALESMAN_PHOTO', label: 'Salesman Photo', count: orders.filter(o => o.orderMode === 'PHOTO' || o.orderSource === 'SALESMAN_PHOTO').length },
          { id: 'NEW', label: 'New', count: orders.filter(o => ['NEW', 'PENDING_APPROVAL', 'APPROVED'].includes(o.status) && !o.assignedPackerId && !o.packerId).length },
          { id: 'PENDING_APPROVAL', label: 'Pending Approval', count: orders.filter(o => o.status === 'PENDING_APPROVAL').length },
          { id: 'PACKING_PENDING', label: 'Packing Pending', count: orders.filter(o => ['NEW', 'PENDING_APPROVAL', 'APPROVED', 'PENDING_PACKING'].includes(o.status)).length },
          { id: 'PACKING_IN_PROGRESS', label: 'Packing in Progress', count: orders.filter(o => o.status === 'PACKING_IN_PROGRESS').length },
          { id: 'PACKING_COMPLETED', label: 'Packing Completed', count: orders.filter(o => o.status === 'PACKED' || o.status === 'PENDING_BILLING' || Boolean(o.packedAt || o.packingCompletedAt)).length },
          { id: 'BUSY_PENDING', label: 'BUSY Invoice Pending', count: orders.filter(o => !o.busyInvoiceNumber && o.status !== 'CANCELLED').length },
          { id: 'INVOICE_UPLOADED', label: 'Invoice Uploaded', count: orders.filter(o => Boolean(o.busyInvoiceNumber)).length },
          { id: 'DELIVERY_PENDING', label: 'Delivery Pending', count: orders.filter(o => Boolean(o.busyInvoiceNumber) && !['DELIVERED', 'CANCELLED'].includes(o.status)).length },
        ];

        const filteredMonOrders = orders.filter((o) => {
          if (monSalesmanId !== 'ALL' && o.salesmanId !== monSalesmanId) return false;
          if (monDateFrom && o.createdAt.slice(0, 10) < monDateFrom) return false;
          if (monDateTo && o.createdAt.slice(0, 10) > monDateTo) return false;
          if (monVillageFilter !== 'ALL' && o.village !== monVillageFilter) return false;
          if (monShopFilter !== 'ALL' && o.retailerId !== monShopFilter) return false;
          if (monStatusFilter !== 'ALL' && o.status !== monStatusFilter) return false;
          if (orderCategoryFilter === 'SHOPKEEPER_SELF' && !(o.orderSource === 'SHOPKEEPER_SELF' || o.placedByRole === 'RETAILER')) return false;
          if (orderCategoryFilter === 'SALESMAN_MANUAL' && !((o.placedByRole === 'SALESMAN' || !o.placedByRole) && o.orderMode !== 'PHOTO')) return false;
          if (orderCategoryFilter === 'SALESMAN_PHOTO' && !(o.orderMode === 'PHOTO' || o.orderSource === 'SALESMAN_PHOTO')) return false;
          if (orderCategoryFilter === 'NEW' && !(['NEW', 'PENDING_APPROVAL', 'APPROVED'].includes(o.status) && !o.assignedPackerId && !o.packerId)) return false;
          if (orderCategoryFilter === 'PENDING_APPROVAL' && o.status !== 'PENDING_APPROVAL') return false;
          if (orderCategoryFilter === 'PACKING_PENDING' && !['NEW', 'PENDING_APPROVAL', 'APPROVED', 'PENDING_PACKING'].includes(o.status)) return false;
          if (orderCategoryFilter === 'PACKING_IN_PROGRESS' && o.status !== 'PACKING_IN_PROGRESS') return false;
          if (orderCategoryFilter === 'PACKING_COMPLETED' && !(o.status === 'PACKED' || o.status === 'PENDING_BILLING' || Boolean(o.packedAt || o.packingCompletedAt))) return false;
          if (orderCategoryFilter === 'BUSY_PENDING' && !(!o.busyInvoiceNumber && o.status !== 'CANCELLED')) return false;
          if (orderCategoryFilter === 'INVOICE_UPLOADED' && !o.busyInvoiceNumber) return false;
          if (orderCategoryFilter === 'DELIVERY_PENDING' && !(Boolean(o.busyInvoiceNumber) && !['DELIVERED', 'CANCELLED'].includes(o.status))) return false;
          return true;
        });

        return (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-[#13A89E]/10 border border-[#13A89E]/25 text-[var(--erp-text)] font-semibold flex flex-wrap items-center justify-between gap-2">
              <span>ऑर्डर मॉनिटरिंग बोर्ड: सभी मैन्युअल, दुकानदार व हस्तलिखित फोटो ऑर्डर्स देखें, पैकर असाइन करें और BUSY इनवॉइस ट्रैक करें</span>
              {monSalesmanId !== 'ALL' && (
                <button type="button" onClick={() => setMonSalesmanId('ALL')} className="mi-btn-outline px-2.5 py-1 text-xs">
                  Show All Salesmen
                </button>
              )}
            </div>

            {/* 12 Categorized Order Filter Tabs */}
            <div className="mi-card p-3 flex flex-wrap gap-1.5">
              {categoryFilters.map(cf => (
                <button
                  key={cf.id}
                  type="button"
                  onClick={() => setOrderCategoryFilter(cf.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl font-bold border transition cursor-pointer ${
                    orderCategoryFilter === cf.id
                      ? 'bg-[#142B3B] text-white border-[#142B3B] dark:bg-[#13A89E] dark:border-[#13A89E]'
                      : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border-[var(--erp-border)] hover:border-[#13A89E]/50'
                  }`}
                >
                  {cf.label} ({cf.count})
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {salesmenList.map((sm) => {
                const smOrders = orders.filter((o) => o.salesmanId === sm.id && o.status !== 'CANCELLED');
                const photoCount = smOrders.filter((o) => o.orderMode === 'PHOTO').length;
                const invoicedCount = smOrders.filter((o) => Boolean(o.busyInvoiceNumber)).length;
                const smCollections = salesmanCollectionEntries
                  .filter((c) => c.salesmanId === sm.id && c.verificationStatus !== 'REJECTED' && c.verificationStatus !== 'REVERSED')
                  .reduce((s, c) => s + c.amount, 0);
                const selected = monSalesmanId === sm.id;
                return (
                  <button
                    key={sm.id}
                    type="button"
                    onClick={() => setMonSalesmanId(selected ? 'ALL' : sm.id)}
                    className={`mi-card-interactive text-left p-4 transition cursor-pointer ${
                      selected ? 'ring-2 ring-[#13A89E] border-[#13A89E]' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-bold text-sm text-[var(--erp-text)]">{sm.name}</span>
                      <span className="font-mono text-[10px] text-[#13A89E] font-bold">{sm.employeeId || sm.id}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono tabular-nums pt-2 border-t border-[var(--erp-border)]">
                      <div>
                        <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Orders / BUSY</span>
                        <strong className="text-[var(--erp-text)]">{smOrders.length} ({invoicedCount})</strong>
                      </div>
                      <div>
                        <span className="text-[10px] font-sans text-[#9B6412] dark:text-[#E5B86B] block">Photo Orders</span>
                        <strong className="text-[#9B6412] dark:text-[#E5B86B]">{photoCount}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] font-sans text-[#21966F] block">Collected</span>
                        <strong className="text-[#21966F]">₹{smCollections.toLocaleString('en-IN')}</strong>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mi-card p-4 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <select value={monSalesmanId} onChange={(e) => setMonSalesmanId(e.target.value)} className="mi-input py-1.5">
                  <option value="ALL">All Salesmen</option>
                  {salesmenList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <input type="date" value={monDateFrom} onChange={(e) => setMonDateFrom(e.target.value)} className="mi-input py-1.5" />
                <input type="date" value={monDateTo} onChange={(e) => setMonDateTo(e.target.value)} className="mi-input py-1.5" />
                <select value={monVillageFilter} onChange={(e) => setMonVillageFilter(e.target.value)} className="mi-input py-1.5">
                  <option value="ALL">All Villages</option>
                  {villages.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
                <select value={monStatusFilter} onChange={(e) => setMonStatusFilter(e.target.value)} className="mi-input py-1.5">
                  <option value="ALL">All Statuses</option>
                  {statuses.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>

              <div className="erp-table-wrap">
                <table className="mi-table w-full text-left">
                  <thead>
                    <tr>
                      <th>Order / Date</th>
                      <th>Source & Mode</th>
                      <th>Shop & Village</th>
                      <th>Packer Status</th>
                      <th>BUSY Invoice</th>
                      <th>Status</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMonOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-[var(--erp-surface-2)]/60 transition">
                        <td className="font-mono font-bold">
                          <div className="text-[var(--erp-text)]">{o.orderNumber}</div>
                          <div className="text-[10px] text-[var(--erp-muted)]">{o.createdAt.slice(0, 10)}</div>
                        </td>
                        <td>
                          <div className="font-semibold text-[var(--erp-text)]">{o.salesmanName}</div>
                          <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${o.orderMode === 'PHOTO' ? 'bg-[#E5B86B]/20 text-[#9B6412] dark:text-[#E5B86B]' : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)]'}`}>
                            {o.orderMode === 'PHOTO' ? `PHOTO (${o.photoPages?.length || 0}p)` : `MANUAL (${o.items.length}i)`}
                          </span>
                        </td>
                        <td>
                          <div className="font-bold text-[var(--erp-text)]">{o.retailerName}</div>
                          <div className="text-[10px] text-[var(--erp-muted)]">{o.village}</div>
                        </td>
                        <td className="font-semibold text-[11px] text-[var(--erp-muted)]">
                          {o.selfPackingByName || o.packerName || 'Common Packer Inbox'}
                        </td>
                        <td className="font-mono text-[#13A89E] font-bold">{o.busyInvoiceNumber || 'Pending'}</td>
                        <td className="font-bold text-[10px] text-[var(--erp-text)]">{o.status}</td>
                        <td className="text-right whitespace-nowrap space-x-1">
                          {o.orderMode === 'PHOTO' && (
                            <button type="button" onClick={() => setViewingPhotoOrder(o)} className="px-2.5 py-1 rounded-lg bg-[#E5B86B] text-[#142B3B] font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer">
                              <Camera className="w-3 h-3" /> Photo
                            </button>
                          )}
                          {!o.busyInvoiceNumber && (o.status === 'PACKED' || o.status === 'PENDING_BILLING') && (
                            <button type="button" onClick={() => openBillingModal(o)} className="px-2.5 py-1 rounded-lg bg-[#E5B86B] text-[#142B3B] font-bold text-[10px] cursor-pointer">
                              BUSY Bill
                            </button>
                          )}
                          <button type="button" onClick={() => openOrderDiscussion(o.id)} className="px-2 py-1 rounded-lg bg-[#13A89E]/15 text-[#0F8C84] dark:text-[#7EE6DE] font-bold text-[10px] cursor-pointer">
                            Discuss
                          </button>
                          <button type="button" onClick={() => setSelectedInvoiceView(o)} className="mi-btn-secondary px-2.5 py-1 text-[10px]">
                            Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 5: SHOPKEEPERS DIRECTORY (360 WORKSPACE, DUAL LOCKS, NOTICES & PASSWORDS) */}
      {isLegacyTabMenu && activeBillerTab === 'SHOPKEEPERS' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShopkeeperSubTab('WORKSPACE')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                shopkeeperSubTab === 'WORKSPACE'
                  ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                  : 'bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-muted)]'
              }`}
            >
              Shop Workspace, Ledger &amp; New Order
            </button>
            <button
              type="button"
              onClick={() => setShopkeeperSubTab('DIRECTORY')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                shopkeeperSubTab === 'DIRECTORY'
                  ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                  : 'bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-muted)]'
              }`}
            >
              दुकानदार सूची, बल्क इम्पोर्ट व लॉक (Directory)
            </button>
            {canResetShopkeeperPasswordsPerm && (
              <button
                type="button"
                onClick={() => setShopkeeperSubTab('LOGINS')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  shopkeeperSubTab === 'LOGINS'
                    ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                    : 'bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-muted)]'
                }`}
              >
                Login ID, Passwords &amp; Reset Requests
              </button>
            )}
          </div>

          {shopkeeperSubTab === 'LOGINS' && canResetShopkeeperPasswordsPerm ? (
            <ShopkeeperAccountLoginManager />
          ) : shopkeeperSubTab === 'WORKSPACE' ? (
            <BillerShopManagementPanel
              onOpenEditRetailer={(ret) => setEditingRetailer(ret)}
              onOpenCreditModal={openCreditModal}
              onOpenLockModal={(ret, lockType) => {
                setLockTarget({ retailer: ret, lockType });
                setLockReason('');
              }}
              onViewInvoice={setSelectedInvoiceView}
              onNotify={notify}
            />
          ) : (
            <>
          <div className="mi-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-[var(--erp-text)]">दुकानदार मास्टर, ऑर्डर/फुल लॉक व खाता नियंत्रण</h2>
                <p className="text-[11px] text-[var(--erp-muted)]">Order Lock (अस्थायी ऑर्डर रोकें) या Full Lock, पासवर्ड रीसेट और नोटिस प्रबंधन</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canBulkShopImport && (
                  <button
                    type="button"
                    onClick={() => setShowBulkShopModal(true)}
                    className="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer text-xs whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Bulk Import Shops</span>
                  </button>
                )}
                {canSendNotices && (
                  <button
                    type="button"
                    onClick={() => {
                      setNoticeForm({
                        retailerIds: retailers.filter(r => r.status === 'APPROVED').slice(0, 1).map(r => r.id),
                        category: 'PAYMENT_REMINDER',
                        title: '',
                        message: '',
                        expiryDate: '',
                      });
                      setNoticeModalOpen(true);
                    }}
                    className="mi-btn-primary text-xs whitespace-nowrap"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>नया नोटिस भेजें</span>
                  </button>
                )}
                <input
                  type="text"
                  placeholder="दुकान, मालिक, फोन खोजें..."
                  value={retailerSearchTerm}
                  onChange={e => setRetailerSearchTerm(e.target.value)}
                  className="mi-input w-full sm:w-64"
                />
              </div>
            </div>

            <div className="erp-table-wrap">
              <table className="mi-table w-full text-left text-xs">
                <thead>
                  <tr>
                    <th>दुकान / मालिक</th>
                    <th>फोन / गाँव</th>
                    <th className="text-right">{canHandleCreditOrders ? 'लिमिट / बकाया' : 'बकाया (BUSY)'}</th>
                    <th className="text-center">स्थिति व लॉक</th>
                    <th className="text-center">कार्रवाई</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRetailers.map(ret => (
                    <tr key={ret.id} className="hover:bg-[var(--erp-surface-2)]/60 transition">
                      <td>
                        <div className="font-bold text-[var(--erp-text)]">{ret.shopName}</div>
                        <div className="text-[11px] text-[var(--erp-muted)]">{ret.ownerName} · {ret.category}</div>
                      </td>
                      <td>
                        <div className="font-mono text-[var(--erp-text)]">{ret.phone}</div>
                        <div className="text-[11px] text-[var(--erp-muted)]">{ret.village}</div>
                      </td>
                      <td className="text-right font-mono tabular-nums">
                        {canHandleCreditOrders && (
                          <div className="text-[var(--erp-muted)]">Limit: ₹{(ret.creditLimit ?? 0).toLocaleString('en-IN')}</div>
                        )}
                        <div className="text-[#D95757] font-bold">Due: ₹{ret.currentDue.toLocaleString('en-IN')}</div>
                      </td>
                      <td className="text-center font-bold space-y-1">
                        <span className={ret.status === 'APPROVED' ? 'text-[#21966F] block' : 'text-[#E6A23C] block'}>
                          {ret.status}
                        </span>
                        {ret.orderLocked && (
                          <span className="inline-block px-2 py-0.5 rounded-lg bg-[#E6A23C]/15 text-[#9B6412] dark:text-[#E5B86B] text-[10px]">
                            ORDER LOCKED
                          </span>
                        )}
                        {ret.fullLoginLocked && (
                          <span className="inline-block px-2 py-0.5 rounded-lg bg-[#D95757]/15 text-[#D95757] text-[10px]">
                            FULL LOGIN LOCKED
                          </span>
                        )}
                        {ret.pendingEditRequest && (
                          <span className="block text-[10px] text-[#13A89E]">Edit Request Pending</span>
                        )}
                      </td>
                      <td className="text-center">
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditRetailerModal(ret)}
                            className="mi-btn-outline px-2 py-1 text-[11px]"
                          >
                            <Edit className="w-3 h-3" /> एडिट
                          </button>
                          {canHandleCreditOrders && (
                            <button
                              type="button"
                              onClick={() => openCreditModal(ret)}
                              className="px-2 py-1 bg-[#13A89E]/10 hover:bg-[#13A89E]/20 text-[#13A89E] border border-[#13A89E]/30 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap text-[11px]"
                            >
                              <IndianRupee className="w-3 h-3" /> क्रेडिट / BUSY
                            </button>
                          )}
                          {canManageOpeningBalance && (
                            <button
                              type="button"
                              onClick={() => {
                                setObTarget(ret);
                                setObForm({
                                  openingBalance: ret.openingBalance ?? 0,
                                  openingBalanceType: ret.openingBalanceType || 'DEBIT',
                                  asOnDate: ret.openingBalanceAsOnDate || new Date().toISOString().split('T')[0],
                                  remarks: ret.openingBalanceRemarks || '',
                                });
                              }}
                              className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap text-[11px]"
                            >
                              <Wallet className="w-3 h-3" /> OB
                            </button>
                          )}
                          {canApproveRetailers && ret.status === 'PENDING_APPROVAL' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  const matchedVil =
                                    villageMaster.find((v) => v.id === ret.villageId) ||
                                    villageMaster.find((v) => v.name.toLowerCase() === (ret.village || '').toLowerCase());
                                  setApproveTarget(ret);
                                  setApproveVillageId(matchedVil?.id || ret.villageId || '');
                                  setApproveCreditLimit(ret.requestedCreditLimit ?? ret.creditLimit ?? 25000);
                                  setApproveTempPass(ret.loginPassword || 'monika123');
                                  setApproveReviewNote('');
                                }}
                                className="mi-btn-primary px-2 py-1 text-[11px]"
                              >
                                Verify Village &amp; Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => updateRetailerStatus(ret.id, 'MORE_INFO_REQUIRED', 'Biller requested additional KYC verification').then(() => notify(`${ret.shopName}: More Info Requested`))}
                                className="px-2 py-1 bg-[#E6A23C]/15 text-[#9B6412] dark:text-[#E5B86B] rounded-lg font-bold cursor-pointer text-[11px]"
                              >
                                More Info
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectTarget(ret);
                                  setRejectReason('');
                                }}
                                className="px-2 py-1 bg-[#D95757]/15 text-[#D95757] rounded-lg font-bold cursor-pointer text-[11px]"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {canApproveRetailers && ret.pendingEditRequest && (
                            <button
                              type="button"
                              onClick={() => approveProfileEdit(ret.id).then(() => notify('Profile edit approved'))}
                              className="mi-btn-secondary px-2 py-1 text-[11px]"
                            >
                              Approve Edit
                            </button>
                          )}
                          {canManagePasswords && (
                            <button
                              type="button"
                              onClick={() => {
                                setResetTarget(ret);
                                setNewLoginId(ret.loginId || ret.phone);
                                setNewTempPass('monika@2026');
                              }}
                              className="px-2 py-1 bg-[#E5B86B]/20 hover:bg-[#E5B86B]/30 text-[#9B6412] dark:text-[#E5B86B] rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer text-[11px]"
                            >
                              <KeyRound className="w-3 h-3" /> Pass
                            </button>
                          )}
                          {canTempLockOrders && (
                            <button
                              type="button"
                              onClick={() => {
                                setLockReason('');
                                setLockCondition('Overdue भुगतान जमा करने पर अनलॉक होगा');
                                setLockTarget({
                                  retailer: ret,
                                  lockType: ret.orderLocked ? 'ORDER_UNLOCK' : 'ORDER_LOCK',
                                });
                              }}
                              className={`px-2 py-1 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer text-[11px] ${
                                ret.orderLocked
                                  ? 'bg-[#21966F]/15 text-[#21966F] hover:bg-[#21966F]/25'
                                  : 'bg-[#E6A23C]/15 text-[#9B6412] dark:text-[#E5B86B] hover:bg-[#E6A23C]/25'
                              }`}
                            >
                              {ret.orderLocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                              <span>{ret.orderLocked ? 'Unlock Order' : 'Order Lock'}</span>
                            </button>
                          )}
                          {canFullLockAccounts && (
                            <button
                              type="button"
                              onClick={() => {
                                setLockReason('');
                                setLockTarget({
                                  retailer: ret,
                                  lockType: ret.fullLoginLocked ? 'FULL_UNLOCK' : 'FULL_LOCK',
                                });
                              }}
                              className={`px-2 py-1 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer text-[11px] ${
                                ret.fullLoginLocked
                                  ? 'mi-btn-primary'
                                  : 'bg-[#D95757]/15 text-[#D95757] hover:bg-[#D95757]/25'
                              }`}
                            >
                              <span>{ret.fullLoginLocked ? 'Full Unlock' : 'Full Lock'}</span>
                            </button>
                          )}
                          {canSendNotices && (
                            <button
                              type="button"
                              onClick={() => {
                                setNoticeForm({
                                  retailerIds: [ret.id],
                                  category: 'PAYMENT_REMINDER',
                                  title: '',
                                  message: '',
                                  expiryDate: '',
                                });
                                setNoticeModalOpen(true);
                              }}
                              className="px-2 py-1 bg-[#13A89E]/10 hover:bg-[#13A89E]/20 text-[#13A89E] rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer text-[11px]"
                            >
                              <Bell className="w-3 h-3" /> Notice
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Active Notices List */}
          <div className="mi-card p-5 space-y-3 text-xs">
            <h3 className="font-bold text-sm text-[var(--erp-text)]">भेजे गए दुकानदार नोटिस ({shopkeeperNotices.length})</h3>
            {shopkeeperNotices.length === 0 ? (
              <p className="text-[var(--erp-muted)]">अभी कोई सक्रिय नोटिस नहीं है</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {shopkeeperNotices.slice(0, 10).map(n => (
                  <div key={n.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50 flex justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#13A89E] text-[10px] uppercase">{n.category.replace(/_/g, ' ')}</span>
                        <span className="font-bold text-[var(--erp-text)]">{n.retailerName}</span>
                        <span className="text-[10px] text-[var(--erp-muted)]">
                          {n.readByRetailer ? '• Read' : '• Unread'}
                        </span>
                      </div>
                      <p className="font-bold text-[var(--erp-text)] mt-0.5">{n.title}</p>
                      <p className="text-[var(--erp-muted)]">{n.message}</p>
                    </div>
                    {canSendNotices && (
                      <button
                        type="button"
                        onClick={() => deleteNotice(n.id).then(() => notify('नोटिस हटाया गया'))}
                        className="p-1.5 text-[#D95757] hover:bg-[#D95757]/10 rounded-lg self-start cursor-pointer"
                        title="Delete Notice"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
            </>
          )}
        </div>
      )}

      {/* TAB 6: PRODUCT MASTER, COMPANIES, STOCK ADJUSTMENTS & CUSTOM SORTING */}
      {isLegacyTabMenu && activeBillerTab === 'PRODUCTS' && (
        <div className="space-y-4">
          {canBulkItemImport && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowBulkItemModal(true)}
                className="px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer text-xs"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Bulk Import Items</span>
              </button>
            </div>
          )}
          <BillerProductCompanySortPanel onNotify={notify} />

          {hasWorkPerm('manageCatalogues', true) && <AdminCataloguePdfTab isDesignPortal={false} />}

          {productChangeRequests.length > 0 && (
            <div className="mi-card p-5 space-y-2 text-xs">
              <h3 className="font-bold text-sm text-[var(--erp-text)]">उत्पाद रेट/स्टॉक बदलाव अनुरोध ({productChangeRequests.length})</h3>
              {productChangeRequests.slice(0, 6).map(pcr => (
                <div key={pcr.id} className="p-2.5 rounded-xl bg-[var(--erp-surface-2)]/50 border border-[var(--erp-border)] flex justify-between">
                  <span className="text-[var(--erp-text)]">
                    <strong>{pcr.productName}</strong> — {pcr.reason}
                  </span>
                  <span className="font-bold text-[#13A89E]">{pcr.status}</span>
                </div>
              ))}
            </div>
          )}

          {/* Design Studio Scheme Templates & Website Banners Review */}
          <div className="mi-card p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#13A89E]" />
                  <span>डिज़ाइन स्टूडियो अनुमोदन: स्कीम टेम्पलेट व वेबसाइट बैनर ({pendingDesignApprovalsCount} लंबित)</span>
                </h3>
                <p className="text-[11px] text-[var(--erp-muted)]">
                  Design Manager द्वारा भेजे गए Scheme Templates और Promotional Website Banners की समीक्षा व प्रकाशन (केवल क्रिएटिव डिस्प्ले — बिलिंग/रेट अलग रहेंगे)
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-[var(--erp-text)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#E5B86B]" />
                <span>स्कीम टेम्पलेट्स ({schemeTemplates.length})</span>
              </h4>
              {schemeTemplates.length === 0 ? (
                <p className="text-[var(--erp-muted)] p-4 border border-dashed border-[var(--erp-border)] rounded-xl text-center">
                  कोई Scheme Template समीक्षा के लिए उपलब्ध नहीं है।
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {schemeTemplates.map(tpl => (
                    <div key={tpl.id} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-[10px] font-bold text-[#13A89E]">
                            {tpl.templateKey} · {tpl.targetMode}
                          </span>
                          <p className="font-bold text-[var(--erp-text)] text-sm">{tpl.titleEn}</p>
                          {tpl.titleHi && <p className="text-[11px] text-[var(--erp-muted)]">{tpl.titleHi}</p>}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-lg font-bold text-[10px] shrink-0 ${
                            tpl.status === 'PUBLISHED'
                              ? 'bg-[#21966F]/15 text-[#21966F]'
                              : tpl.status === 'PENDING_APPROVAL'
                              ? 'bg-[#E6A23C]/15 text-[#9B6412] dark:text-[#E5B86B]'
                              : tpl.status === 'REJECTED'
                              ? 'bg-[#D95757]/15 text-[#D95757]'
                              : 'bg-[var(--erp-surface)] text-[var(--erp-muted)]'
                          }`}
                        >
                          {tpl.status}
                        </span>
                      </div>
                      <p className="text-[var(--erp-muted)]">{tpl.descriptionEn}</p>
                      {(tpl.promoOfferText || tpl.displayMrpText) && (
                        <div className="p-2 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[11px] text-[var(--erp-text)]">
                          <span className="font-bold text-[#13A89E]">Creative Promo Display Only:</span>{' '}
                          {tpl.promoOfferText} {tpl.displayMrpText ? `· ${tpl.displayMrpText}` : ''}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await reviewSchemeTemplate(tpl.id, { action: 'PUBLISH', publishToWebsite: true });
                            notify(r.success ? `${tpl.titleEn} अनुमोदित व लाइव प्रकाशित हो गया!` : r.error || 'Publish failed', r.success ? 'ok' : 'err');
                          }}
                          className="mi-btn-primary px-2.5 py-1.5 text-[11px]"
                        >
                          <Globe className="w-3.5 h-3.5" /> Approve & Publish
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await reviewSchemeTemplate(tpl.id, { action: 'APPROVE' });
                            notify(r.success ? `${tpl.titleEn} अनुमोदित हो गया!` : r.error || 'Approve failed', r.success ? 'ok' : 'err');
                          }}
                          className="mi-btn-secondary px-2.5 py-1.5 text-[11px]"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                        </button>
                        {tpl.status === 'PUBLISHED' && (
                          <button
                            type="button"
                            onClick={async () => {
                              const r = await reviewSchemeTemplate(tpl.id, { action: 'UNPUBLISH' });
                              notify(r.success ? `${tpl.titleEn} वेबसाइट से हटाया गया` : r.error || 'Unpublish failed', r.success ? 'ok' : 'err');
                            }}
                            className="mi-btn-outline px-2.5 py-1.5 text-[11px]"
                          >
                            Unpublish
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await reviewSchemeTemplate(tpl.id, { action: 'REJECT', reviewNote: 'Rejected by Biller' });
                            notify(r.success ? `${tpl.titleEn} अस्वीकार किया गया` : r.error || 'Reject failed', r.success ? 'ok' : 'err');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#D95757]/15 text-[#D95757] font-bold inline-flex items-center gap-1 cursor-pointer text-[11px]"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2.5 border-t border-[var(--erp-border)] pt-3">
              <h4 className="font-bold text-[var(--erp-text)] flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#E5B86B]" />
                <span>वेबसाइट प्रमोशनल बैनर ({websiteBanners.length})</span>
              </h4>
              {websiteBanners.length === 0 ? (
                <p className="text-[var(--erp-muted)] p-4 border border-dashed border-[var(--erp-border)] rounded-xl text-center">
                  कोई वेबसाइट बैनर समीक्षा के लिए नहीं मिला।
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {websiteBanners.map(b => (
                    <div key={b.id} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-[10px] font-bold text-[var(--erp-muted)]">{b.placement}</span>
                          <p className="font-bold text-[var(--erp-text)] text-sm">{b.titleEn}</p>
                          {b.subtitleEn && <p className="text-[11px] text-[var(--erp-muted)]">{b.subtitleEn}</p>}
                        </div>
                        <span className="px-2 py-0.5 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] font-bold text-[10px] text-[var(--erp-text)] shrink-0">
                          {b.approvalStatus}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await reviewWebsiteBanner(b.id, 'PUBLISH');
                            notify(r.success ? `Banner "${b.titleEn}" लाइव प्रकाशित हो गया!` : r.error || 'Publish failed', r.success ? 'ok' : 'err');
                          }}
                          className="mi-btn-primary px-2.5 py-1.5 text-[11px]"
                        >
                          Publish Live
                        </button>
                        {b.approvalStatus === 'PUBLISHED' && (
                          <button
                            type="button"
                            onClick={async () => {
                              const r = await reviewWebsiteBanner(b.id, 'UNPUBLISH');
                              notify(r.success ? `Banner "${b.titleEn}" अप्रकाशित किया गया` : r.error || 'Unpublish failed', r.success ? 'ok' : 'err');
                            }}
                            className="mi-btn-outline px-2.5 py-1.5 text-[11px]"
                          >
                            Unpublish
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await reviewWebsiteBanner(b.id, 'REJECT', 'Rejected by Biller');
                            notify(r.success ? `Banner "${b.titleEn}" अस्वीकार किया गया` : r.error || 'Reject failed', r.success ? 'ok' : 'err');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#D95757]/15 text-[#D95757] font-bold cursor-pointer text-[11px]"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: OPERATIONS (COMPLAINTS, SALESMAN FOLLOW-UPS & MONITORS) */}
      {isLegacyTabMenu && activeBillerTab === 'OPERATIONS' && (
        <div className="space-y-4 text-xs">
          <div className="mi-card flex flex-wrap gap-2 p-2 font-bold">
            <button
              type="button"
              onClick={() => setOpsSubTab('COMPLAINTS')}
              className={`px-3.5 py-2 rounded-xl cursor-pointer transition ${opsSubTab === 'COMPLAINTS' ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]' : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'}`}
            >
              ग्राहक शिकायतें ({openComplaints.length})
            </button>
            <button
              type="button"
              onClick={() => setOpsSubTab('FOLLOWUPS')}
              className={`px-3.5 py-2 rounded-xl cursor-pointer transition ${opsSubTab === 'FOLLOWUPS' ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]' : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'}`}
            >
              सेल्समैन फॉलो-अप कॉलबैक ({pendingFollowUps.length})
            </button>
            <button
              type="button"
              onClick={() => setOpsSubTab('MONITORS')}
              className={`px-3.5 py-2 rounded-xl cursor-pointer transition ${opsSubTab === 'MONITORS' ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]' : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'}`}
            >
              पैकर / डिलीवरी / ऑडिट मॉनिटर
            </button>
            <button
              type="button"
              onClick={() => setOpsSubTab('DESIGN_APPROVALS')}
              className={`px-3.5 py-2 rounded-xl cursor-pointer transition ${opsSubTab === 'DESIGN_APPROVALS' ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]' : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'}`}
            >
              स्कीम / बैनर अनुमोदन ({pendingDesignApprovalsCount})
            </button>
            <button
              type="button"
              onClick={() => setOpsSubTab('SHORTAGES_OVERRIDES')}
              className={`px-3.5 py-2 rounded-xl cursor-pointer transition ${opsSubTab === 'SHORTAGES_OVERRIDES' ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]' : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'}`}
            >
              OTP Overrides &amp; 5-Stage Shortage
            </button>
          </div>

          {opsSubTab === 'SHORTAGES_OVERRIDES' && (
            <OverriddenDeliveriesAndShortagePanel isAdminOverride={false} />
          )}

          {/* Complaints Desk */}
          {opsSubTab === 'COMPLAINTS' && (
            !canManageComplaints ? (
              <div className="mi-card p-5">
                <p className="text-[#D95757] font-bold">Admin ने Biller को शिकायत प्रबंधन की अनुमति बंद की है।</p>
              </div>
            ) : (
              <AdminComplaintsTab />
            )
          )}

          {/* Salesman Follow-ups & Visits Monitor */}
          {opsSubTab === 'FOLLOWUPS' && (
            <div className="space-y-4">
              {!canViewSalesmanMonitor ? (
                <div className="mi-card p-5 text-[#D95757] font-bold">
                  Admin ने Salesman Monitor अधिकार बंद रखा है।
                </div>
              ) : (
                <>
                  <div className="mi-card p-5 space-y-3">
                    <h3 className="font-bold text-sm text-[var(--erp-text)]">सेल्समैन फॉलो-अप कॉलबैक कतार (Salesman History सुरक्षित रहते हुए)</h3>
                    <div className="space-y-2">
                      {followUps.slice(0, 15).map(fu => (
                        <div key={fu.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="font-bold text-[var(--erp-text)]">
                              {fu.retailerName} ({fu.village}) · {fu.phone}
                            </div>
                            <p className="text-[11px] text-[var(--erp-muted)]">
                              Salesman: {fu.salesmanName} · {fu.followUpDate} {fu.followUpTime} · {fu.reason}
                            </p>
                            {fu.billerActionNote && (
                              <p className="text-[11px] text-[#13A89E] font-semibold mt-0.5">
                                Office Note ({fu.billerActionBy}): {fu.billerActionNote}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] font-bold text-[10px] text-[var(--erp-text)]">{fu.status}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setCallbackTarget(fu);
                                setCallbackNote(fu.billerActionNote || '');
                                setCallbackMarkDone(true);
                              }}
                              className="mi-btn-primary px-3 py-1.5 text-[11px]"
                            >
                              Log Callback
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mi-card p-5 space-y-2">
                    <h3 className="font-bold text-sm text-[var(--erp-text)]">हालिया सेल्समैन शॉप विज़िट्स ({shopVisits.length})</h3>
                    {shopVisits.slice(0, 8).map(v => (
                      <div key={v.id} className="p-2.5 rounded-lg bg-[var(--erp-surface-2)]/50 border border-[var(--erp-border)] flex justify-between">
                        <span className="text-[var(--erp-text)]">
                          <strong>{v.salesmanName}</strong> → {v.retailerName} ({v.village}) · {v.result}
                        </span>
                        <span className="font-mono text-[var(--erp-muted)]">{v.visitDate}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Packer, Delivery, Offline Sync & Restricted Audit Monitor */}
          {opsSubTab === 'MONITORS' && (
            <div className="space-y-4">
              <AdminMonitoringDelayTab initialView="OPS_LIVE" />
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {canViewPackerMonitor && (
                  <div className="mi-card p-5 space-y-2.5">
                    <h3 className="font-bold text-sm text-[var(--erp-text)]">लाइव पैकर गतिविधि मॉनिटर (Warehouse Monitor)</h3>
                    {orders
                      .filter(o => o.packerName || o.status === 'PACKING_IN_PROGRESS')
                      .slice(0, 8)
                      .map(o => (
                        <div key={o.id} className="p-2.5 rounded-xl bg-[var(--erp-surface-2)]/50 border border-[var(--erp-border)] flex justify-between gap-2">
                          <div>
                            <span className="font-mono font-bold text-[var(--erp-text)]">{o.orderNumber}</span> · <span className="text-[var(--erp-text)]">{o.retailerName}</span>
                            <p className="text-[11px] text-[var(--erp-muted)]">
                              Packer: {o.packerName || 'Active'} · {o.totalNagCount || 0} Nag ({o.packedBoxesCount || 0}C / {o.packedTheliCount || 0}T / {o.packedKattaCount || 0}K{o.otherPackageCount ? ` / ${o.otherPackageCount}O` : ''})
                            </p>
                            {(o.packingStartedAt || o.packingCompletedAt) && (
                              <p className="text-[10px] font-mono text-[var(--erp-muted)]">
                                {o.packingStartedAt ? `Start: ${new Date(o.packingStartedAt).toLocaleTimeString('en-IN')}` : ''}
                                {o.packingStartedAt && o.packingCompletedAt ? ' · ' : ''}
                                {o.packingCompletedAt ? `Done: ${new Date(o.packingCompletedAt).toLocaleTimeString('en-IN')}` : ''}
                              </p>
                            )}
                          </div>
                          <span className="font-bold text-[#13A89E] shrink-0">{o.status}</span>
                        </div>
                      ))}
                  </div>
                )}

                {canViewDeliveryMonitor && (
                  <div className="mi-card p-5 space-y-2.5">
                    <h3 className="font-bold text-sm text-[var(--erp-text)]">डिलीवरी बॉय डिस्पैच व असफल डिलीवरी</h3>
                    {deliveryBoys.map(db => {
                      const activeCount = orders.filter(
                        o => o.deliveryBoyId === db.id && ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status)
                      ).length;
                      const failedCount = orders.filter(
                        o => o.deliveryBoyId === db.id && o.status === 'FAILED_DELIVERY'
                      ).length;
                      return (
                        <div key={db.id} className="p-2.5 rounded-xl bg-[var(--erp-surface-2)]/50 border border-[var(--erp-border)] flex justify-between">
                          <div>
                            <p className="font-bold text-[var(--erp-text)]">{db.name}</p>
                            <p className="text-[11px] text-[var(--erp-muted)]">{db.phone} · {db.assignedVehicle || 'Vehicle'}</p>
                          </div>
                          <div className="text-right font-mono">
                            <span className="font-bold text-[#13A89E]">{activeCount} Active</span>
                            {failedCount > 0 && <span className="block text-[#D95757] font-bold">{failedCount} Failed</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="lg:col-span-2 mi-card p-5 space-y-2">
                  <h3 className="font-bold text-sm text-[var(--erp-text)]">बिलिंग व संचालन ऑडिट लॉग (Restricted Audit Feed)</h3>
                  {auditLogs.slice(0, 10).map(a => (
                    <div key={a.id} className="p-2.5 rounded-lg bg-[var(--erp-surface-2)]/50 border border-[var(--erp-border)] flex justify-between gap-2">
                      <div className="text-[var(--erp-text)]">
                        <span className="font-bold">{a.targetTitle}</span> — {a.description}
                        <span className="text-[11px] text-[var(--erp-muted)] ml-2">by {a.actorName} ({a.actorRole})</span>
                      </div>
                      <span className="font-mono text-[10px] text-[var(--erp-muted)] shrink-0">
                        {new Date(a.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {opsSubTab === 'DESIGN_APPROVALS' && (
            <div className="mi-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#13A89E]" />
                  <span>डिज़ाइन मैनेजर स्कीम व बैनर अनुमोदन ({pendingDesignApprovalsCount} लंबित)</span>
                </h3>
                <button
                  type="button"
                  onClick={() => handleSelectMenu('BL_PRODUCTS', 'BL_PROD_LIST')}
                  className="mi-btn-secondary text-xs"
                >
                  Open in Product & Scheme Desk
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {schemeTemplates.map(tpl => (
                  <div key={tpl.id} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50 space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <span className="font-mono text-[10px] text-[#13A89E] font-bold">{tpl.templateKey}</span>
                        <p className="font-bold text-[var(--erp-text)]">{tpl.titleEn}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] font-bold text-[10px] text-[var(--erp-text)]">{tpl.status}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await reviewSchemeTemplate(tpl.id, { action: 'PUBLISH', publishToWebsite: true });
                          notify(r.success ? `${tpl.titleEn} लाइव प्रकाशित हो गया!` : r.error || 'Error', r.success ? 'ok' : 'err');
                        }}
                        className="mi-btn-primary px-2.5 py-1 text-[11px]"
                      >
                        Approve & Publish
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await reviewSchemeTemplate(tpl.id, { action: 'REJECT', reviewNote: 'Rejected by Biller' });
                          notify(r.success ? `${tpl.titleEn} अस्वीकार किया गया` : r.error || 'Error', r.success ? 'ok' : 'err');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#D95757]/15 text-[#D95757] font-bold cursor-pointer text-[11px]"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
                {websiteBanners.map(b => (
                  <div key={b.id} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50 space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <span className="font-mono text-[10px] text-[#E5B86B] font-bold">BANNER · {b.placement}</span>
                        <p className="font-bold text-[var(--erp-text)]">{b.titleEn}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] font-bold text-[10px] text-[var(--erp-text)]">{b.approvalStatus}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await reviewWebsiteBanner(b.id, 'PUBLISH');
                          notify(r.success ? `Banner "${b.titleEn}" लाइव प्रकाशित!` : r.error || 'Error', r.success ? 'ok' : 'err');
                        }}
                        className="mi-btn-primary px-2.5 py-1 text-[11px]"
                      >
                        Publish Banner
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await reviewWebsiteBanner(b.id, 'REJECT', 'Rejected by Biller');
                          notify(r.success ? `Banner "${b.titleEn}" अस्वीकार!` : r.error || 'Error', r.success ? 'ok' : 'err');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#D95757]/15 text-[#D95757] font-bold cursor-pointer text-[11px]"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: LINK BUSY INVOICE MODAL (ENRICHED WITH OPTIONAL DELIVERY BOY, DATES, TERMS & REMARKS) */}
      {selectedOrderForBilling && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-2xl my-6 mi-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#E5B86B]" />
                <span>BUSY बिल लिंक व डिस्पैच ({selectedOrderForBilling.orderNumber})</span>
              </h3>
              <button type="button" onClick={() => setSelectedOrderForBilling(null)} className="text-white/70 hover:text-white cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleSaveBusyBill} className="p-6 space-y-4 text-xs max-h-[82vh] overflow-y-auto">
              <div className="p-3 bg-[var(--erp-surface-2)]/60 rounded-xl border border-[var(--erp-border)] space-y-2">
                <div className="flex justify-between items-center flex-wrap gap-2">
                  <div>
                    <div className="font-bold text-[var(--erp-text)]">{selectedOrderForBilling.retailerName}</div>
                    <div className="text-[var(--erp-muted)]">
                      {selectedOrderForBilling.village} · {selectedOrderForBilling.totalNagCount || 1} Pkg (
                      {selectedOrderForBilling.cartonPackageCount ?? selectedOrderForBilling.packedBoxesCount ?? 0} Carton /{' '}
                      {selectedOrderForBilling.thailaPackageCount ?? selectedOrderForBilling.packedTheliCount ?? 0} Thaila /{' '}
                      {selectedOrderForBilling.kattaPackageCount ?? selectedOrderForBilling.packedKattaCount ?? 0} Katta /{' '}
                      {selectedOrderForBilling.loosePackageCount ?? selectedOrderForBilling.otherPackageCount ?? 0} Loose)
                      {selectedOrderForBilling.activePackingRefNumber ? ` · Ref: ${selectedOrderForBilling.activePackingRefNumber}` : ''}
                    </div>
                    {(selectedOrderForBilling.packerName || selectedOrderForBilling.packingStartedAt || selectedOrderForBilling.packingCompletedAt) && (
                      <div className="text-[10px] font-mono text-[var(--erp-muted)] mt-0.5">
                        Packer: <strong>{selectedOrderForBilling.packerName || 'N/A'}</strong>
                        {selectedOrderForBilling.packingStartedAt ? ` · Start: ${new Date(selectedOrderForBilling.packingStartedAt).toLocaleTimeString('en-IN')}` : ''}
                        {selectedOrderForBilling.packingCompletedAt ? ` · Completed: ${new Date(selectedOrderForBilling.packingCompletedAt).toLocaleTimeString('en-IN')}` : ''}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-[#13A89E]/10 border border-[#13A89E]/25 font-bold text-[#13A89E]">
                      BUSY Enterprises 21 Reference
                    </span>
                    {selectedOrderForBilling.orderMode === 'PHOTO' && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSplitPhotoEntryOrder(selectedOrderForBilling)}
                          className="px-2.5 py-1 rounded-lg bg-[#13A89E] hover:bg-[#0F9188] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>
                            {selectedOrderForBilling.items.length > 0
                              ? 'Option A: Edit Items from Photo'
                              : 'Option A: Enter Items from Photo'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewingPhotoOrder(selectedOrderForBilling)}
                          className="px-2.5 py-1 rounded-lg bg-[#E5B86B] text-[#142B3B] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" /> View Photos
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                {selectedOrderForBilling.orderMode === 'PHOTO' && (
                  <div className="border-t border-[var(--erp-border)] pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <p className="text-[#13A89E] font-semibold">
                      Handwritten Photo Order ({selectedOrderForBilling.photoPages?.length || 0} pages) · Verify packed Nag or review itemized entries &amp; attach BUSY Enterprises 21 PDF below.
                    </p>
                    {selectedOrderForBilling.items.length > 0 && (
                      <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 font-bold">
                        Option B Ready: {selectedOrderForBilling.itemsEnteredByRole === 'PACKER' ? `Packed & Itemized by ${selectedOrderForBilling.itemsEnteredByName || selectedOrderForBilling.packerName || 'Packer'}` : `Itemized by ${selectedOrderForBilling.itemsEnteredByName || 'Staff'}`}
                      </span>
                    )}
                  </div>
                )}
                {selectedOrderForBilling.items.length > 0 && (
                  <div className="border-t border-[var(--erp-border)] pt-2 erp-table-wrap">
                    <table className="mi-table w-full text-left text-[11px]">
                      <thead>
                        <tr>
                          <th>SKU / Code</th>
                          <th>Company & Item</th>
                          <th className="text-right">Ordered</th>
                          <th className="text-right">Packed</th>
                          <th>Scheme</th>
                          <th>Pack Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedOrderForBilling.items.map(it => {
                          const prod = products.find(p => p.id === it.productId);
                          const pQty = it.packedQuantity ?? it.quantity;
                          const orig = it.originalQuantity ?? it.quantity;
                          const packStat =
                            it.packingStatus || (pQty === 0 ? 'out_of_stock' : pQty < orig ? 'short' : 'packed');
                          return (
                            <tr key={it.productId} className={pQty === 0 ? 'line-through text-[#D95757]' : ''}>
                              <td className="font-mono text-[var(--erp-muted)]">{prod?.productCode || it.productId}</td>
                              <td>
                                <span className="font-bold text-[var(--erp-text)]">{it.productName}</span>
                                {prod?.company && <span className="text-[10px] text-[var(--erp-muted)] block">{prod.company}</span>}
                              </td>
                              <td className="text-right font-mono">
                                {orig} {it.unit}
                                {(it.cartons || it.pieces) ? ` (${it.cartons || 0}C+${it.pieces || 0}P)` : ''}
                              </td>
                              <td className="text-right font-mono font-bold text-[var(--erp-text)]">
                                {pQty} {it.unit}
                              </td>
                              <td className="text-[#21966F]">
                                {it.freeQuantity ? `+${it.freeQuantity} ${it.freeItemName || 'Free'}` : '-'}
                              </td>
                              <td className="font-bold uppercase text-[10px]">{packStat}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">BUSY Invoice Number *</label>
                  <input
                    type="text"
                    required
                    value={busyInvoiceNumber}
                    onChange={e => setBusyInvoiceNumber(e.target.value)}
                    className="mi-input font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Invoice Date *</label>
                  <input
                    type="date"
                    required
                    value={busyInvoiceDate}
                    onChange={e => setBusyInvoiceDate(e.target.value)}
                    className="mi-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Invoice Amount (Reference Only - Optional ₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={busyInvoiceAmount}
                    onChange={e => setBusyInvoiceAmount(e.target.value)}
                    placeholder="Optional BUSY PDF Ref ₹"
                    className="mi-input font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Payment Terms</label>
                  <input
                    type="text"
                    value={paymentTerms}
                    onChange={e => setPaymentTerms(e.target.value)}
                    placeholder="15 Days Credit / Cash on Delivery"
                    className="mi-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">BUSY Billing Remarks</label>
                  <input
                    type="text"
                    value={busyBillingRemarks}
                    onChange={e => setBusyBillingRemarks(e.target.value)}
                    placeholder="उदा. Scheme Free Item Included / BUSY dispatch note..."
                    className="mi-input"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">BUSY Invoice Portal Link (वैकल्पिक)</label>
                <input
                  type="url"
                  value={busyInvoiceLink}
                  onChange={e => setBusyInvoiceLink(e.target.value)}
                  placeholder="https://busy.in/portal/invoices/..."
                  className="mi-input font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">BUSY Invoice PDF Upload (Original PDF)</label>
                  <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-dashed border-[var(--erp-border)] bg-[var(--erp-surface-2)]/60 hover:border-[#13A89E] cursor-pointer">
                    <span className="flex items-center gap-2 font-semibold text-[var(--erp-text)] truncate">
                      <Upload className="w-4 h-4 text-[#13A89E] shrink-0" />
                      <span className="truncate">{pdfFilename || 'Upload BUSY PDF'}</span>
                    </span>
                    <input type="file" accept="application/pdf" onChange={e => handlePdfUpload(e, 'BILL')} className="hidden" />
                  </label>
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Supporting Document (Optional)</label>
                  <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-dashed border-[var(--erp-border)] bg-[var(--erp-surface-2)]/60 hover:border-[#13A89E] cursor-pointer">
                    <span className="flex items-center gap-2 font-semibold text-[var(--erp-text)] truncate">
                      <Upload className="w-4 h-4 text-[var(--erp-muted)] shrink-0" />
                      <span className="truncate">{busySupportingDocName || 'E-Way / Slip / Support Doc'}</span>
                    </span>
                    <input type="file" accept="application/pdf,image/*" onChange={e => handlePdfUpload(e, 'SUPPORT')} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">अपेक्षित डिस्पैच तिथि</label>
                  <input
                    type="date"
                    value={expectedDispatchDate}
                    onChange={e => setExpectedDispatchDate(e.target.value)}
                    className="mi-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">अपेक्षित डिलीवरी तिथि *</label>
                  <input
                    type="date"
                    required
                    value={deliveryDate}
                    onChange={e => setDeliveryDate(e.target.value)}
                    className="mi-input"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">डिलीवरी बॉय (वैकल्पिक)</label>
                  <select
                    value={selectedDeliveryBoy}
                    onChange={e => setSelectedDeliveryBoy(e.target.value)}
                    className="mi-input font-semibold"
                  >
                    <option value="UNASSIGNED">-- बाद में असाइन करें (Unassigned) --</option>
                    {deliveryBoys.map(db => (
                      <option key={db.id} value={db.id}>{db.name} ({db.assignedVehicle || 'Vehicle'})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">डिलीवरी निर्देश (Delivery Remarks)</label>
                <input
                  type="text"
                  value={deliveryRemarks}
                  onChange={e => setDeliveryRemarks(e.target.value)}
                  placeholder="उदा. सुबह 11 बजे से पहले भेजें"
                  className="mi-input"
                />
              </div>

              {billingError && (
                <div className="p-3 rounded-xl bg-[#D95757]/10 border border-[#D95757]/30 text-[#D95757] font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{billingError}</span>
                </div>
              )}

              <div className="pt-3 border-t border-[var(--erp-border)] flex justify-end gap-2">
                <button type="button" onClick={() => setSelectedOrderForBilling(null)} className="mi-btn-outline">रद्द करें</button>
                <button type="submit" disabled={submittingBill} className="px-5 py-2 rounded-xl bg-[#E5B86B] hover:bg-[#d8a754] text-[#142B3B] font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{submittingBill ? 'सेव हो रहा है...' : 'बिल सेव व डिस्पैच करें'}</span>
                </button>
              </div>
            </form>

            {invoiceUpdateHistory.filter(h => h.orderId === selectedOrderForBilling.id).length > 0 && (
              <div className="px-6 pb-5 pt-2 border-t border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50 space-y-1.5 text-[11px]">
                <h4 className="font-bold text-[var(--erp-text)]">BUSY Invoice Audit History</h4>
                {invoiceUpdateHistory
                  .filter(h => h.orderId === selectedOrderForBilling.id)
                  .map(h => (
                    <div key={h.id} className="flex justify-between font-mono text-[var(--erp-muted)]">
                      <span>{h.action} · {h.busyInvoiceNumber} (₹{h.busyInvoiceAmount}) by {h.actorName}</span>
                      <span>{new Date(h.timestamp).toLocaleString()}</span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 1B: PHONE ORDER CREATE MODAL */}
      {phoneOrderOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-2xl my-4 mi-card overflow-hidden text-xs max-h-[92dvh] overflow-y-auto">
            <div className="px-6 py-4 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-[#E5B86B]" />
                <span>फोन ऑर्डर दर्ज करें (Biller Phone Order Entry)</span>
              </h3>
              <button type="button" onClick={() => setPhoneOrderOpen(false)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSubmitPhoneOrder} className="p-6 space-y-4">
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">दुकानदार चुनें *</label>
                <select
                  required
                  value={phoneRetailerId}
                  onChange={e => setPhoneRetailerId(e.target.value)}
                  className="mi-input font-bold"
                >
                  {retailers
                    .filter(r => r.status === 'APPROVED')
                    .map(r => (
                      <option key={r.id} value={r.id} disabled={Boolean(r.orderLocked || r.fullLoginLocked)}>
                        {r.shopName} ({r.village}) {r.orderLocked ? '[ORDER LOCKED]' : ''}
                      </option>
                    ))}
                </select>
              </div>

              <input
                type="text"
                value={phoneOrderSearch}
                onChange={e => setPhoneOrderSearch(e.target.value)}
                placeholder="प्रोडक्ट खोजें..."
                className="mi-input"
              />

              <div className="max-h-60 overflow-y-auto space-y-2 border border-[var(--erp-border)] rounded-xl p-3 bg-[var(--erp-surface-2)]/40">
                {products
                  .filter(
                    p =>
                      (!p.availability || p.availability === 'AVAILABLE') &&
                      (!phoneOrderSearch || p.name.toLowerCase().includes(phoneOrderSearch.toLowerCase()))
                  )
                  .map(p => {
                    const q = phoneCartQty[p.id] || { cartons: 0, pieces: 0 };
                    return (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--erp-border)] last:border-b-0">
                        <div>
                          <span className="font-bold text-[var(--erp-text)]">{p.name}</span>
                          <span className="text-[11px] text-[var(--erp-muted)] block">{p.company} · Pack {p.casePack} {p.unit}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="text-[10px] font-bold text-[var(--erp-muted)]">Ctn</label>
                          <input
                            type="number"
                            min={0}
                            value={q.cartons}
                            onChange={e =>
                              setPhoneCartQty(prev => ({
                                ...prev,
                                [p.id]: { ...q, cartons: Math.max(0, Number(e.target.value) || 0) },
                              }))
                            }
                            className="mi-input w-16 py-1 px-2 font-mono"
                          />
                          <label className="text-[10px] font-bold text-[var(--erp-muted)]">Pcs</label>
                          <input
                            type="number"
                            min={0}
                            value={q.pieces}
                            onChange={e =>
                              setPhoneCartQty(prev => ({
                                ...prev,
                                [p.id]: { ...q, pieces: Math.max(0, Number(e.target.value) || 0) },
                              }))
                            }
                            className="mi-input w-16 py-1 px-2 font-mono"
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>

              <label className="flex items-center gap-2 font-bold text-rose-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={phoneOrderIsEmergency}
                  onChange={e => setPhoneOrderIsEmergency(e.target.checked)}
                  className="w-4 h-4 accent-rose-600"
                />
                <span>Mark as Emergency / Priority Dispatch Order (पैकिंग प्राथमिकता)</span>
              </label>

              <input
                type="text"
                value={phoneOrderNotes}
                onChange={e => setPhoneOrderNotes(e.target.value)}
                placeholder="फोन कॉल नोट्स / डिलीवरी निर्देश..."
                className="mi-input"
              />

              {phoneOrderError && (
                <div className="p-2.5 rounded-lg bg-[#D95757]/10 border border-[#D95757]/30 text-[#D95757] font-bold">{phoneOrderError}</div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-[var(--erp-border)]">
                <div className="font-mono font-bold text-[var(--erp-text)]">
                  Items: {phoneOrderItemsCalc.length} · Rate on BUSY Invoice
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setPhoneOrderOpen(false)} className="mi-btn-outline">रद्द करें</button>
                  <button type="submit" disabled={phoneOrderItemsCalc.length === 0} className="mi-btn-primary disabled:opacity-40">
                    ऑर्डर पैकिंग में भेजें
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 1C: BILL CORRECTION MODAL */}
      {correctingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-4">
          <div className="w-full max-w-lg mi-card overflow-hidden text-xs max-h-[92dvh] overflow-y-auto">
            <div className="px-6 py-4 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">BUSY बिल संशोधन: {correctingOrder.busyInvoiceNumber}</h3>
              <button type="button" onClick={() => setCorrectingOrder(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                setBillCorrError(null);
                const res = await submitBillCorrection(correctingOrder.id, {
                  newBusyInvoiceNumber: billCorrForm.newBusyInvoiceNumber,
                  newAmount: Number(billCorrForm.newAmount),
                  busyInvoiceDate: billCorrForm.busyInvoiceDate,
                  paymentTerms: billCorrForm.paymentTerms,
                  billRemarks: billCorrForm.billRemarks,
                  busyAdjustmentRef: billCorrForm.busyAdjustmentRef || undefined,
                  pdfBase64: billCorrForm.pdfBase64 || undefined,
                  reason: billCorrForm.reason,
                });
                if (!res.success) {
                  setBillCorrError(res.error || 'संशोधन विफल');
                  return;
                }
                notify(
                  perms?.billerRequireAdminApprovalForBillEdit
                    ? 'बिल सुधार अनुरोध Admin अनुमोदन कतार में भेजा गया!'
                    : 'BUSY बिल संशोधित व लेजर अपडेट हो गया!'
                );
                setCorrectingOrder(null);
              }}
              className="p-6 space-y-3"
            >
              {perms?.billerRequireAdminApprovalForBillEdit && (
                <div className="p-2.5 rounded-lg bg-[#E6A23C]/10 border border-[#E6A23C]/30 text-[#9B6412] dark:text-[#E5B86B] font-bold">
                  नोट: Admin Approval के बाद ही संशोधन लागू होगा।
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">नया BUSY बिल नं *</label>
                  <input type="text" required value={billCorrForm.newBusyInvoiceNumber} onChange={e => setBillCorrForm(p => ({ ...p, newBusyInvoiceNumber: e.target.value }))} className="mi-input font-mono" />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">संशोधित राशि (₹) *</label>
                  <input type="number" required value={billCorrForm.newAmount} onChange={e => setBillCorrForm(p => ({ ...p, newAmount: Number(e.target.value) }))} className="mi-input font-mono font-bold" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">बिल दिनांक</label>
                  <input type="date" value={billCorrForm.busyInvoiceDate} onChange={e => setBillCorrForm(p => ({ ...p, busyInvoiceDate: e.target.value }))} className="mi-input" />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">BUSY Credit/Debit Note Ref</label>
                  <input type="text" value={billCorrForm.busyAdjustmentRef} onChange={e => setBillCorrForm(p => ({ ...p, busyAdjustmentRef: e.target.value }))} placeholder="CN-2026-01" className="mi-input font-mono" />
                </div>
              </div>
              <input type="text" value={billCorrForm.paymentTerms} onChange={e => setBillCorrForm(p => ({ ...p, paymentTerms: e.target.value }))} placeholder="Payment Terms" className="mi-input" />
              <input type="text" value={billCorrForm.billRemarks} onChange={e => setBillCorrForm(p => ({ ...p, billRemarks: e.target.value }))} placeholder="Bill Remarks" className="mi-input" />
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">संशोधित कारण (Mandatory Reason) *</label>
                <input type="text" required value={billCorrForm.reason} onChange={e => setBillCorrForm(p => ({ ...p, reason: e.target.value }))} placeholder="जैसे: ग्राहक के कहने पर 1 पेटी कम हुई" className="mi-input" />
              </div>
              <label className="flex items-center justify-between px-3 py-2 rounded-xl border border-dashed border-[var(--erp-border)] bg-[var(--erp-surface-2)]/60 text-[var(--erp-text)] cursor-pointer">
                <span>नया PDF अपलोड करें (वैकल्पिक)</span>
                <input type="file" accept="application/pdf" onChange={e => handlePdfUpload(e, 'CORR')} className="hidden" />
              </label>
              {billCorrError && <p className="text-[#D95757] font-bold">{billCorrError}</p>}
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setCorrectingOrder(null)} className="mi-btn-outline">रद्द करें</button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#E5B86B] hover:bg-[#d8a754] text-[#142B3B] font-black cursor-pointer">संशोधन सबमिट करें</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 1D: DELIVERY SCHEDULE / RESCHEDULE MODAL */}
      {schedulingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs max-h-[92dvh] overflow-y-auto">
            <div className="px-6 py-4 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">डिलीवरी बॉय व तिथि शेड्यूल ({schedulingOrder.orderNumber})</h3>
              <button type="button" onClick={() => setSchedulingOrder(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                setSchedError(null);
                const res = await updateDeliverySchedule(schedulingOrder.id, schedForm);
                if (!res.success) {
                  setSchedError(res.error || 'शेड्यूल अपडेट विफल');
                  return;
                }
                notify(`${schedulingOrder.orderNumber} की डिलीवरी तिथि/एजेंट अपडेट हो गई!`);
                setSchedulingOrder(null);
              }}
              className="p-6 space-y-3"
            >
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">डिलीवरी बॉय चुनें</label>
                <select value={schedForm.deliveryBoyId} onChange={e => setSchedForm(p => ({ ...p, deliveryBoyId: e.target.value }))} className="mi-input font-semibold">
                  <option value="UNASSIGNED">-- Unassigned --</option>
                  {deliveryBoys.map(db => (
                    <option key={db.id} value={db.id}>{db.name} ({db.assignedVehicle || 'Vehicle'})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">अपेक्षित डिस्पैच तिथि</label>
                  <input type="date" value={schedForm.expectedDispatchDate} onChange={e => setSchedForm(p => ({ ...p, expectedDispatchDate: e.target.value }))} className="mi-input" />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">अपेक्षित डिलीवरी तिथि *</label>
                  <input type="date" required value={schedForm.expectedDeliveryDate} onChange={e => setSchedForm(p => ({ ...p, expectedDeliveryDate: e.target.value }))} className="mi-input" />
                </div>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">
                  तिथि बदलने का कारण {schedulingOrder.expectedDeliveryDate && schedulingOrder.expectedDeliveryDate !== schedForm.expectedDeliveryDate ? '*' : '(वैकल्पिक)'}
                </label>
                <input
                  type="text"
                  required={Boolean(schedulingOrder.expectedDeliveryDate && schedulingOrder.expectedDeliveryDate !== schedForm.expectedDeliveryDate)}
                  value={schedForm.reason}
                  onChange={e => setSchedForm(p => ({ ...p, reason: e.target.value }))}
                  placeholder="जैसे: दुकानदार के अनुरोध पर कल डिलीवरी होगी"
                  className="mi-input"
                />
              </div>
              <input type="text" value={schedForm.deliveryRemarks} onChange={e => setSchedForm(p => ({ ...p, deliveryRemarks: e.target.value }))} placeholder="डिलीवरी रिमार्क्स" className="mi-input" />
              {schedError && <p className="text-[#D95757] font-bold">{schedError}</p>}
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setSchedulingOrder(null)} className="mi-btn-outline">रद्द करें</button>
                <button type="submit" className="mi-btn-primary">अपडेट करें</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: EDIT SHOPKEEPER MODAL */}
      {editingRetailer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg mi-card overflow-hidden text-xs">
            <div className="px-6 py-4 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">दुकानदार विवरण एडिट करें</h3>
              <button type="button" onClick={() => setEditingRetailer(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSaveRetailerEdit} className="p-6 space-y-3">
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">दुकान का नाम</label>
                <input type="text" required value={editForm.shopName} onChange={e => setEditForm(p => ({ ...p, shopName: e.target.value }))} className="mi-input font-bold" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">मालिक का नाम</label>
                  <input type="text" required value={editForm.ownerName} onChange={e => setEditForm(p => ({ ...p, ownerName: e.target.value }))} className="mi-input" />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">मोबाइल</label>
                  <input type="tel" required value={editForm.phone} onChange={e => setEditForm(p => ({ ...p, phone: e.target.value }))} className="mi-input font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">गाँव (Village Master) *</label>
                  <select
                    required
                    value={editForm.villageId}
                    onChange={(e) => {
                      const v = villageMaster.find((x) => x.id === e.target.value);
                      setEditForm((p) => ({
                        ...p,
                        villageId: e.target.value,
                        village: v ? v.name : p.village,
                      }));
                    }}
                    className="mi-input font-semibold"
                  >
                    <option value="">-- Select Village --</option>
                    {villageMaster.filter((v) => v.isActive !== false).map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} {v.pincode ? `(${v.pincode})` : ''} {v.district ? `- ${v.district}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                {canHandleCreditOrders && (
                  <div>
                    <label className="block font-bold text-[var(--erp-text)] mb-1">क्रेडिट लिमिट (₹)</label>
                    <input type="number" value={editForm.creditLimit} onChange={e => setEditForm(p => ({ ...p, creditLimit: Number(e.target.value) || 0 }))} className="mi-input font-mono" />
                  </div>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setEditingRetailer(null)} className="mi-btn-outline">रद्द करें</button>
                <button type="submit" className="mi-btn-primary">
                  <Save className="w-4 h-4" /> सुरक्षित करें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: RESET LOGIN/PASSWORD */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm truncate">लॉगिन रीसेट: {resetTarget.shopName}</h3>
              <button type="button" onClick={() => setResetTarget(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleResetPassSubmit} className="p-5 space-y-3">
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">Login ID</label>
                <input type="text" value={newLoginId} onChange={e => setNewLoginId(e.target.value)} className="mi-input font-mono" />
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">New Temporary Password *</label>
                <input type="text" required value={newTempPass} onChange={e => setNewTempPass(e.target.value)} className="mi-input font-mono font-bold" />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setResetTarget(null)} className="mi-btn-outline">रद्द करें</button>
                <button type="submit" className="mi-btn-primary">रीसेट करें</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: DUAL LOCK MODAL */}
      {lockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm truncate">
                {lockTarget.lockType.replace(/_/g, ' ')}: {lockTarget.retailer.shopName}
              </h3>
              <button type="button" onClick={() => setLockTarget(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                const res = await setRetailerLock(lockTarget.retailer.id, {
                  lockType: lockTarget.lockType,
                  reason: lockReason || 'Unlocked by Billing Desk',
                  unlockCondition: lockTarget.lockType === 'ORDER_LOCK' ? lockCondition : undefined,
                });
                if (!res.success) {
                  notify(res.error || 'लॉक एक्शन विफल', 'err');
                } else {
                  notify(`${lockTarget.retailer.shopName}: ${lockTarget.lockType} लागू हो गया!`);
                }
                setLockTarget(null);
              }}
              className="p-5 space-y-3"
            >
              {(lockTarget.lockType === 'ORDER_LOCK' || lockTarget.lockType === 'FULL_LOCK') && (
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">अनिवार्य कारण (Mandatory Reason) *</label>
                  <input type="text" required value={lockReason} onChange={e => setLockReason(e.target.value)} placeholder="उदा. ₹28,000 बकाया 20 दिनों से लंबित है" className="mi-input" />
                </div>
              )}
              {lockTarget.lockType === 'ORDER_LOCK' && (
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">अनलॉक शर्त (Unlock Condition)</label>
                  <input type="text" value={lockCondition} onChange={e => setLockCondition(e.target.value)} className="mi-input" />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setLockTarget(null)} className="mi-btn-outline">रद्द करें</button>
                <button type="submit" className="mi-btn-secondary">पुष्टि करें</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: SHOPKEEPER NOTICE MODAL */}
      {noticeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">दुकानदार को नोटिस भेजें (Shopkeeper Notice)</h3>
              <button type="button" onClick={() => setNoticeModalOpen(false)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                const res = await createShopkeeperNotice({
                  retailerIds: noticeForm.retailerIds,
                  category: noticeForm.category,
                  title: noticeForm.title,
                  message: noticeForm.message,
                  expiryDate: noticeForm.expiryDate || undefined,
                });
                if (!res.success) notify(res.error || 'नोटिस नहीं भेजा जा सका', 'err');
                else notify(`${noticeForm.retailerIds.length} दुकानदार को नोटिस भेज दिया गया!`);
                setNoticeModalOpen(false);
              }}
              className="p-5 space-y-3"
            >
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">श्रेणी (Category)</label>
                <select value={noticeForm.category} onChange={e => setNoticeForm(p => ({ ...p, category: e.target.value as NoticeCategory }))} className="mi-input font-bold">
                  <option value="PAYMENT_REMINDER">Payment Reminder</option>
                  <option value="OVERDUE_WARNING">Overdue Warning</option>
                  <option value="ORDER_LOCK_NOTICE">Order Lock Notice</option>
                  <option value="BILL_CORRECTION">Bill Correction</option>
                  <option value="DELIVERY_UPDATE">Delivery Update</option>
                  <option value="SCHEME_UPDATE">Scheme Update</option>
                  <option value="GENERAL_NOTICE">General Notice</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">दुकानदार चुनें (Ctrl/Cmd से एक से अधिक)</label>
                <select
                  multiple
                  required
                  value={noticeForm.retailerIds}
                  onChange={e => {
                    const selected = Array.from(e.target.selectedOptions).map(o => o.value);
                    setNoticeForm(p => ({ ...p, retailerIds: selected }));
                  }}
                  className="mi-input h-24"
                >
                  {retailers.filter(r => r.status === 'APPROVED').map(r => (
                    <option key={r.id} value={r.id}>{r.shopName} ({r.village})</option>
                  ))}
                </select>
              </div>
              <input type="text" required value={noticeForm.title} onChange={e => setNoticeForm(p => ({ ...p, title: e.target.value }))} placeholder="नोटिस शीर्षक (Title) *" className="mi-input font-bold" />
              <textarea rows={3} required value={noticeForm.message} onChange={e => setNoticeForm(p => ({ ...p, message: e.target.value }))} placeholder="संदेश (Message) *" className="mi-input" />
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">समाप्ति तिथि (Expiry Date - Optional)</label>
                <input type="date" value={noticeForm.expiryDate} onChange={e => setNoticeForm(p => ({ ...p, expiryDate: e.target.value }))} className="mi-input" />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setNoticeModalOpen(false)} className="mi-btn-outline">रद्द करें</button>
                <button type="submit" className="mi-btn-primary">नोटिस भेजें</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 6: PAYMENT CORRECTION MODAL */}
      {correctingPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">पेमेंट सुधार: {correctingPayment.receiptNumber}</h3>
              <button type="button" onClick={() => setCorrectingPayment(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                const res = await correctPayment(correctingPayment.id, {
                  newAmount: Number(payCorrForm.newAmount),
                  newMode: payCorrForm.newMode,
                  reason: payCorrForm.reason,
                  notes: payCorrForm.notes || undefined,
                });
                if (!res.success) notify(res.error || 'पेमेंट संशोधन विफल', 'err');
                else notify('पेमेंट संशोधन दर्ज हो गया!');
                setCorrectingPayment(null);
              }}
              className="p-5 space-y-3"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">नई राशि (₹) *</label>
                  <input type="number" required value={payCorrForm.newAmount} onChange={e => setPayCorrForm(p => ({ ...p, newAmount: Number(e.target.value) }))} className="mi-input font-mono font-bold" />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">माध्यम (Mode)</label>
                  <select value={payCorrForm.newMode} onChange={e => setPayCorrForm(p => ({ ...p, newMode: e.target.value as PaymentMode }))} className="mi-input font-bold">
                    <option value="CASH">CASH</option>
                    <option value="UPI">UPI</option>
                    <option value="PHONEPE_QR">PHONEPE_QR</option>
                    <option value="GPAY">GPAY</option>
                    <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                    <option value="CHEQUE">CHEQUE</option>
                  </select>
                </div>
              </div>
              <input type="text" required value={payCorrForm.reason} onChange={e => setPayCorrForm(p => ({ ...p, reason: e.target.value }))} placeholder="संशोधन कारण *" className="mi-input" />
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setCorrectingPayment(null)} className="mi-btn-outline">रद्द करें</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#E5B86B] hover:bg-[#d8a754] text-[#142B3B] font-black cursor-pointer">संशोधन सेव करें</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 7: ADD PRODUCT (OPERATIONAL MASTER ONLY — ZERO RATES) */}
      {addProdOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">नया उत्पाद जोड़ें (Operational Master Only)</h3>
              <button type="button" onClick={() => setAddProdOpen(false)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                await addProduct({
                  name: newProdForm.name.trim(),
                  hindiName: newProdForm.hindiName.trim() || newProdForm.name.trim(),
                  company: newProdForm.company,
                  category: newProdForm.category,
                  unit: newProdForm.unit,
                  casePack: Number(newProdForm.casePack) || 12,
                  packingDetails: newProdForm.packingDetails.trim() || undefined,
                  ratePerUnit: 0,
                  mrp: 0,
                  gstRate: 0,
                  stockCases: Number(newProdForm.stockCases) || 0,
                  description: newProdForm.description,
                  availability: 'AVAILABLE',
                });
                notify(`नया उत्पाद "${newProdForm.name}" जोड़ा गया!`);
                setAddProdOpen(false);
              }}
              className="p-5 space-y-3"
            >
              <div className="grid grid-cols-2 gap-3">
                <input type="text" required placeholder="उत्पाद का नाम *" value={newProdForm.name} onChange={e => setNewProdForm(p => ({ ...p, name: e.target.value }))} className="mi-input font-bold" />
                <input type="text" placeholder="हिंदी नाम" value={newProdForm.hindiName} onChange={e => setNewProdForm(p => ({ ...p, hindiName: e.target.value }))} className="mi-input" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <select
                    required
                    value={showInlineNewCompBiller ? '__ADD_NEW__' : newProdForm.company}
                    onChange={e => {
                      if (e.target.value === '__ADD_NEW__') {
                        setShowInlineNewCompBiller(true);
                        setInlineCompErrBiller('');
                      } else {
                        setShowInlineNewCompBiller(false);
                        setNewProdForm(p => ({ ...p, company: e.target.value }));
                      }
                    }}
                    className="mi-input w-full font-bold"
                  >
                    <option value="">-- कंपनी चुनें --</option>
                    {companies
                      .filter(c => c.status === 'ACTIVE')
                      .map(c => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    <option value="__ADD_NEW__">+ Add New Company (नई कंपनी जोड़ें)</option>
                  </select>
                </div>
                <select value={newProdForm.category} onChange={e => setNewProdForm(p => ({ ...p, category: e.target.value as Product['category'] }))} className="mi-input font-bold">
                  <option value="EDIBLE_OIL">EDIBLE_OIL</option>
                  <option value="GHEE">GHEE</option>
                  <option value="SPICES">SPICES</option>
                  <option value="BEVERAGES">BEVERAGES</option>
                  <option value="CONFECTIONERY">CONFECTIONERY</option>
                  <option value="GRAINS">GRAINS</option>
                </select>
              </div>
              {showInlineNewCompBiller && (
                <div className="p-2.5 rounded-xl border border-[#13A89E]/40 bg-[#13A89E]/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#13A89E] text-[11px]">+ नई कंपनी जोड़ें</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowInlineNewCompBiller(false);
                        setInlineCompErrBiller('');
                      }}
                      className="text-[10px] text-[var(--erp-muted)] cursor-pointer"
                    >
                      रद्द करें
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="New Company Name *"
                      value={inlineCompNameBiller}
                      onChange={e => setInlineCompNameBiller(e.target.value)}
                      className="mi-input flex-1 text-xs"
                    />
                    <button
                      type="button"
                      disabled={inlineCompBusyBiller}
                      onClick={async () => {
                        setInlineCompBusyBiller(true);
                        setInlineCompErrBiller('');
                        const r = await createCompanyMaster({ name: inlineCompNameBiller.trim() });
                        setInlineCompBusyBiller(false);
                        if (r.success && r.company) {
                          setNewProdForm(p => ({ ...p, company: r.company!.name }));
                          setInlineCompNameBiller('');
                          setShowInlineNewCompBiller(false);
                          notify(`नई कंपनी "${r.company.name}" जोड़ी गई!`);
                        } else {
                          setInlineCompErrBiller(r.error || 'कंपनी जोड़ने में त्रुटि');
                        }
                      }}
                      className="mi-btn-primary px-3 py-1.5 text-xs"
                    >
                      {inlineCompBusyBiller ? '...' : 'Save'}
                    </button>
                  </div>
                  {inlineCompErrBiller && <p className="text-[11px] text-rose-600 font-semibold">{inlineCompErrBiller}</p>}
                </div>
              )}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-[var(--erp-muted)] mb-1">Carton Qty</label>
                  <input type="number" min={1} value={newProdForm.casePack} onChange={e => setNewProdForm(p => ({ ...p, casePack: Number(e.target.value) }))} className="mi-input py-1.5 font-mono" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[var(--erp-muted)] mb-1">Unit</label>
                  <input type="text" value={newProdForm.unit} onChange={e => setNewProdForm(p => ({ ...p, unit: e.target.value }))} className="mi-input py-1.5" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-[var(--erp-muted)] mb-1">Stock Cases</label>
                  <input type="number" value={newProdForm.stockCases} onChange={e => setNewProdForm(p => ({ ...p, stockCases: Number(e.target.value) }))} className="mi-input py-1.5 font-mono" />
                </div>
              </div>
              <input type="text" placeholder="Packing Details (e.g. 1L x 12 Jar Case)" value={newProdForm.packingDetails} onChange={e => setNewProdForm(p => ({ ...p, packingDetails: e.target.value }))} className="mi-input" />
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setAddProdOpen(false)} className="mi-btn-outline">रद्द करें</button>
                <button type="submit" className="mi-btn-primary">उत्पाद जोड़ें</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 8: EDIT PRODUCT (OPERATIONAL MASTER ONLY — ZERO RATES) */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm truncate">उत्पाद अपडेट: {editingProduct.name}</h3>
              <button type="button" onClick={() => setEditingProduct(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                await updateProduct(editingProduct.id, {
                  name: editProdForm.name,
                  hindiName: editProdForm.hindiName,
                  company: editProdForm.company,
                  brand: editProdForm.company,
                  packingDetails: editProdForm.packingDetails,
                  stockCases: Number(editProdForm.stockCases),
                  changeReason: editProdForm.changeReason || 'Biller Product Update',
                });
                notify('उत्पाद विवरण सफलतापूर्वक अपडेट हुआ!');
                setEditingProduct(null);
              }}
              className="p-5 space-y-3"
            >
              <input type="text" required value={editProdForm.name} onChange={e => setEditProdForm(p => ({ ...p, name: e.target.value }))} className="mi-input font-bold" />
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">कंपनी (Company Master)</label>
                <select
                  required
                  value={showInlineNewCompBiller ? '__ADD_NEW__' : editProdForm.company}
                  onChange={e => {
                    if (e.target.value === '__ADD_NEW__') {
                      setShowInlineNewCompBiller(true);
                      setInlineCompErrBiller('');
                    } else {
                      setShowInlineNewCompBiller(false);
                      setEditProdForm(p => ({ ...p, company: e.target.value }));
                    }
                  }}
                  className="mi-input w-full font-semibold"
                >
                  {companies
                    .filter(c => c.status === 'ACTIVE')
                    .map(c => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  {editProdForm.company && !companies.some(c => c.name.toLowerCase() === editProdForm.company.toLowerCase()) && (
                    <option value={editProdForm.company}>{editProdForm.company}</option>
                  )}
                  <option value="__ADD_NEW__">+ Add New Company (नई कंपनी जोड़ें)</option>
                </select>
                {showInlineNewCompBiller && (
                  <div className="mt-2 p-2 rounded-xl border border-[#13A89E]/40 bg-[#13A89E]/10 space-y-1.5">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="New Company Name *"
                        value={inlineCompNameBiller}
                        onChange={e => setInlineCompNameBiller(e.target.value)}
                        className="mi-input flex-1 text-xs"
                      />
                      <button
                        type="button"
                        disabled={inlineCompBusyBiller}
                        onClick={async () => {
                          setInlineCompBusyBiller(true);
                          setInlineCompErrBiller('');
                          const r = await createCompanyMaster({ name: inlineCompNameBiller.trim() });
                          setInlineCompBusyBiller(false);
                          if (r.success && r.company) {
                            setEditProdForm(p => ({ ...p, company: r.company!.name }));
                            setInlineCompNameBiller('');
                            setShowInlineNewCompBiller(false);
                            notify(`नई कंपनी "${r.company.name}" जोड़ी गई!`);
                          } else {
                            setInlineCompErrBiller(r.error || 'कंपनी जोड़ने में त्रुटि');
                          }
                        }}
                        className="mi-btn-primary px-3 py-1 text-xs"
                      >
                        Save
                      </button>
                    </div>
                    {inlineCompErrBiller && <p className="text-[11px] text-rose-600">{inlineCompErrBiller}</p>}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Packing Details</label>
                  <input type="text" value={editProdForm.packingDetails} onChange={e => setEditProdForm(p => ({ ...p, packingDetails: e.target.value }))} className="mi-input" />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Stock Cases</label>
                  <input type="number" value={editProdForm.stockCases} onChange={e => setEditProdForm(p => ({ ...p, stockCases: Number(e.target.value) }))} className="mi-input font-mono" />
                </div>
              </div>
              <input type="text" required value={editProdForm.changeReason} onChange={e => setEditProdForm(p => ({ ...p, changeReason: e.target.value }))} placeholder="बदलाव का कारण *" className="mi-input" />
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setEditingProduct(null)} className="mi-btn-outline">रद्द करें</button>
                <button type="submit" className="mi-btn-primary">सेव करें</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 9: COMPLAINT UPDATE MODAL */}
      {selectedComplaint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">शिकायत अपडेट: {selectedComplaint.complaintNumber}</h3>
              <button type="button" onClick={() => setSelectedComplaint(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                await updateComplaint(selectedComplaint.id, {
                  status: cmpStatus,
                  customerReply: cmpReply.trim() || undefined,
                  internalNote: cmpInternalNote.trim() || undefined,
                });
                notify(`${selectedComplaint.complaintNumber} अपडेट हो गई!`);
                setSelectedComplaint(null);
              }}
              className="p-5 space-y-3"
            >
              <select value={cmpStatus} onChange={e => setCmpStatus(e.target.value as ComplaintStatus)} className="mi-input font-bold">
                <option value="OPEN">OPEN</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="ESCALATED">ESCALATED</option>
                <option value="RESOLVED">RESOLVED</option>
                <option value="CLOSED">CLOSED</option>
              </select>
              <textarea rows={2} value={cmpReply} onChange={e => setCmpReply(e.target.value)} placeholder="दुकानदार को जवाब (Customer Reply)..." className="mi-input" />
              <input type="text" value={cmpInternalNote} onChange={e => setCmpInternalNote(e.target.value)} placeholder="आंतरिक ऑफिस नोट (Internal Note)..." className="mi-input" />
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setSelectedComplaint(null)} className="mi-btn-outline">रद्द करें</button>
                <button type="submit" className="mi-btn-primary">अपडेट करें</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 10: BILLER FOLLOW-UP CALLBACK MODAL */}
      {callbackTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm truncate">कॉल बैक लॉग: {callbackTarget.retailerName}</h3>
              <button type="button" onClick={() => setCallbackTarget(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                const res = await billerFollowUpAction(callbackTarget.id, {
                  billerActionNote: callbackNote,
                  markCompleted: callbackMarkDone,
                  completionResult: 'PAYMENT_PROMISED',
                });
                if (!res.success) notify(res.error || 'कॉल लॉग विफल', 'err');
                else notify(`${callbackTarget.retailerName} का कॉलबैक अपडेट सेव हो गया!`);
                setCallbackTarget(null);
              }}
              className="p-5 space-y-3"
            >
              <textarea rows={3} required value={callbackNote} onChange={e => setCallbackNote(e.target.value)} placeholder="ग्राहक से बातचीत का विवरण लिखें *" className="mi-input" />
              <label className="flex items-center gap-2 font-bold text-[var(--erp-text)] cursor-pointer">
                <input type="checkbox" checked={callbackMarkDone} onChange={e => setCallbackMarkDone(e.target.checked)} />
                <span>इस फॉलो-अप को Completed चिह्नित करें</span>
              </label>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setCallbackTarget(null)} className="mi-btn-outline">रद्द करें</button>
                <button type="submit" className="mi-btn-primary">लॉग सेव करें</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 11: OPTION B DIRECT BILLING + FULL SELF-PACKING WORKBENCH */}
      {selfPackOrder && (
        <SelfPackWorkbenchModal
          order={selfPackOrder}
          onClose={() => setSelfPackOrder(null)}
          onVerifiedOpenBilling={(ord) => {
            setSelfPackOrder(null);
            openBillingModal(ord);
          }}
          onSuccessNotify={(m) => notify(m)}
        />
      )}

      {/* MODAL 12: SINGLE DELIVERY ASSIGN / REASSIGN MODAL */}
      {assignModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg mi-card overflow-hidden text-xs">
            <div className="px-6 py-4 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">
                  {assignModalOrder.deliveryBoyId ? 'Reassign / Update Delivery' : 'Assign Delivery Boy'} — {assignModalOrder.orderNumber}
                </h3>
                <p className="text-[11px] text-white/75">
                  {assignModalOrder.retailerName} · {assignModalOrder.village} · Invoice: {assignModalOrder.busyInvoiceNumber}
                </p>
              </div>
              <button type="button" onClick={() => setAssignModalOrder(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                const res = await assignDeliveryOrder(assignModalOrder.id, {
                  deliveryBoyId: assignForm.deliveryBoyId,
                  expectedDeliveryDate: assignForm.expectedDeliveryDate,
                  priority: assignForm.priority,
                  collectionInstruction: canCollectInstruct ? assignForm.collectionInstruction : undefined,
                  collectionTargetAmount: canCollectInstruct ? Number(assignForm.collectionTargetAmount) || 0 : undefined,
                  collectionInstructionNote: canCollectInstruct ? assignForm.collectionInstructionNote.trim() || undefined : undefined,
                  deliveryRemarks: assignForm.deliveryRemarks.trim() || undefined,
                  reason: assignForm.reason.trim() || undefined,
                });
                if (!res.success) {
                  notify(res.error || 'Delivery Assignment Failed', 'err');
                  return;
                }
                notify(`${assignModalOrder.orderNumber} डिलीवरी बॉय को सफलतापूर्वक असाइन हो गया!`);
                setAssignModalOrder(null);
              }}
              className="p-5 space-y-3"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">डिलीवरी बॉय चुनें *</label>
                  <select required value={assignForm.deliveryBoyId} onChange={e => setAssignForm(p => ({ ...p, deliveryBoyId: e.target.value }))} className="mi-input font-bold">
                    {deliveryBoys.map(db => (
                      <option key={db.id} value={db.id}>{db.name} ({db.employeeId || db.id})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Expected Delivery Date *</label>
                  <input type="date" required value={assignForm.expectedDeliveryDate} onChange={e => setAssignForm(p => ({ ...p, expectedDeliveryDate: e.target.value }))} className="mi-input" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Delivery Priority</label>
                  <select value={assignForm.priority} onChange={e => setAssignForm(p => ({ ...p, priority: e.target.value as 'URGENT' | 'NORMAL' | 'SCHEDULED' }))} className="mi-input font-bold">
                    <option value="NORMAL">NORMAL</option>
                    <option value="URGENT">URGENT</option>
                    <option value="SCHEDULED">SCHEDULED</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Collection Instruction</label>
                  <select
                    disabled={!canCollectInstruct}
                    value={assignForm.collectionInstruction}
                    onChange={e => setAssignForm(p => ({ ...p, collectionInstruction: e.target.value as NonNullable<Order['collectionInstruction']> }))}
                    className="mi-input font-bold disabled:opacity-50"
                  >
                    <option value="COLLECT_FULL">COLLECT_FULL</option>
                    <option value="COLLECT_PARTIAL">COLLECT_PARTIAL</option>
                    <option value="NO_COLLECTION_CREDIT">NO_COLLECTION_CREDIT</option>
                    <option value="COLLECT_PREVIOUS_DUE">COLLECT_PREVIOUS_DUE</option>
                    <option value="COLLECT_AS_PER_INSTRUCTION">COLLECT_AS_PER_INSTRUCTION</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Target Collection (₹)</label>
                  <input type="number" disabled={!canCollectInstruct} value={assignForm.collectionTargetAmount} onChange={e => setAssignForm(p => ({ ...p, collectionTargetAmount: Number(e.target.value) || 0 }))} className="mi-input font-mono font-bold" />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">
                    {assignModalOrder.deliveryBoyId && assignForm.deliveryBoyId !== assignModalOrder.deliveryBoyId ? 'Reassignment Reason *' : 'Note / Reason'}
                  </label>
                  <input
                    type="text"
                    required={Boolean(assignModalOrder.deliveryBoyId && assignForm.deliveryBoyId !== assignModalOrder.deliveryBoyId)}
                    value={assignForm.reason}
                    onChange={e => setAssignForm(p => ({ ...p, reason: e.target.value }))}
                    placeholder="Reason for reassign / note"
                    className="mi-input"
                  />
                </div>
              </div>
              <input type="text" value={assignForm.collectionInstructionNote} onChange={e => setAssignForm(p => ({ ...p, collectionInstructionNote: e.target.value }))} placeholder="Collection note for delivery boy..." className="mi-input" />
              {/* Dispatch Summary Confirmation Step */}
              <div className="p-3 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/35 space-y-1.5">
                <div className="font-bold text-[var(--erp-text)]">
                  Dispatch Confirmation Summary: {assignModalOrder.orderNumber} · {assignModalOrder.retailerName} ({assignModalOrder.village})
                </div>
                <div className="text-[11px] font-mono text-[var(--erp-muted)]">
                  Pkg: {assignModalOrder.totalNagCount || 1} Nag (C:{assignModalOrder.cartonPackageCount ?? assignModalOrder.packedBoxesCount ?? 0} T:{assignModalOrder.thailaPackageCount ?? assignModalOrder.packedTheliCount ?? 0} K:{assignModalOrder.kattaPackageCount ?? assignModalOrder.packedKattaCount ?? 0} L:{assignModalOrder.loosePackageCount ?? assignModalOrder.otherPackageCount ?? 0}) · Boy: {deliveryBoys.find(b => b.id === assignForm.deliveryBoyId)?.name || assignForm.deliveryBoyId} · Date: {assignForm.expectedDeliveryDate}
                </div>
                <label className="flex items-center gap-2 font-bold text-[var(--erp-text)] cursor-pointer pt-1">
                  <input type="checkbox" required checked={dispatchConfirmChecked} onChange={e => setDispatchConfirmChecked(e.target.checked)} />
                  <span>मैं पुष्टि करता हूँ कि BUSY बिल, पैकिंग नग और डिलीवरी बॉय विवरण सही हैं।</span>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setAssignModalOrder(null)} className="mi-btn-outline">रद्द करें</button>
                <button type="submit" disabled={!dispatchConfirmChecked} className="mi-btn-primary disabled:opacity-50">Confirm &amp; Dispatch Assignment</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 13: BULK ROUTE ASSIGNMENT MODAL */}
      {bulkAssignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Bulk Route Delivery Assignment ({selectedDeliveryIds.length} Orders)</h3>
              <button type="button" onClick={() => setBulkAssignOpen(false)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                const res = await bulkAssignDeliveryOrders({
                  orderIds: selectedDeliveryIds,
                  deliveryBoyId: bulkAssignForm.deliveryBoyId,
                  expectedDeliveryDate: bulkAssignForm.expectedDeliveryDate,
                  priority: bulkAssignForm.priority,
                  collectionInstruction: bulkAssignForm.collectionInstruction,
                  collectionInstructionNote: bulkAssignForm.collectionInstructionNote || undefined,
                  reason: bulkAssignForm.reason || 'Bulk route assignment',
                  allowReassign: bulkAssignForm.allowReassign,
                });
                if (!res.success) {
                  notify(res.error || 'Bulk assign failed', 'err');
                  return;
                }
                notify(`${res.assignedCount || selectedDeliveryIds.length} ऑर्डर डिलीवरी बॉय को असाइन हो गए!`);
                setSelectedDeliveryIds([]);
                setBulkAssignOpen(false);
              }}
              className="p-5 space-y-3"
            >
              <select value={bulkAssignForm.deliveryBoyId} onChange={e => setBulkAssignForm(p => ({ ...p, deliveryBoyId: e.target.value }))} className="mi-input font-bold">
                {deliveryBoys.map(db => (
                  <option key={db.id} value={db.id}>{db.name} ({db.assignedVehicle || 'Route'})</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input type="date" required value={bulkAssignForm.expectedDeliveryDate} onChange={e => setBulkAssignForm(p => ({ ...p, expectedDeliveryDate: e.target.value }))} className="mi-input" />
                <select value={bulkAssignForm.priority} onChange={e => setBulkAssignForm(p => ({ ...p, priority: e.target.value as 'URGENT' | 'NORMAL' | 'SCHEDULED' }))} className="mi-input font-bold">
                  <option value="NORMAL">NORMAL</option>
                  <option value="URGENT">URGENT</option>
                  <option value="SCHEDULED">SCHEDULED</option>
                </select>
              </div>
              <input type="text" value={bulkAssignForm.reason} onChange={e => setBulkAssignForm(p => ({ ...p, reason: e.target.value }))} placeholder="Route assignment reason..." className="mi-input" />
              <div className="p-2.5 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/35 text-[11px] font-bold text-[var(--erp-text)]">
                Confirm Bulk Dispatch: {selectedDeliveryIds.length} Orders → {deliveryBoys.find(b => b.id === bulkAssignForm.deliveryBoyId)?.name || bulkAssignForm.deliveryBoyId} ({bulkAssignForm.expectedDeliveryDate})
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setBulkAssignOpen(false)} className="mi-btn-outline">रद्द करें</button>
                <button type="submit" className="mi-btn-primary">Confirm &amp; Assign All</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 14: CREDIT CUSTOMER & MANUAL BUSY SYNC MODAL */}
      {creditModalRetailer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl mi-card overflow-hidden max-h-[92vh] overflow-y-auto text-xs">
            <div className="px-6 py-4 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">क्रेडिट व BUSY बकाया नियंत्रण — {creditModalRetailer.shopName}</h3>
                <p className="text-[11px] text-white/75">आधिकारिक लेजर, GST व हिसाब-किताब हमेशा BUSY ERP में ही रहेगा (यह केवल संदर्भ सत्यापन है)</p>
              </div>
              <button type="button" onClick={() => setCreditModalRetailer(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="p-5 space-y-4">
              <form
                onSubmit={async e => {
                  e.preventDefault();
                  const r = await updateRetailerCreditSettings(creditModalRetailer.id, {
                    paymentType: creditForm.paymentType,
                    creditFacilityEnabled: creditForm.creditFacilityEnabled,
                    creditLimit: Number(creditForm.creditLimit) || 0,
                    allowedCreditDays: Number(creditForm.allowedCreditDays) || 0,
                    creditOrderPermission: creditForm.creditOrderPermission,
                    creditStartDate: creditForm.creditStartDate || undefined,
                    creditReviewDate: creditForm.creditReviewDate || undefined,
                    specialCreditInstructions: creditForm.specialCreditInstructions.trim() || undefined,
                    temporaryCreditHold: creditForm.temporaryCreditHold,
                    temporaryCreditHoldReason: creditForm.temporaryCreditHold ? creditForm.temporaryCreditHoldReason.trim() : undefined,
                  });
                  if (!r.success) notify(r.error || 'Credit update failed', 'err');
                  else notify(`${creditModalRetailer.shopName} की क्रेडिट सेटिंग्स सेव हो गईं!`);
                  setCreditModalRetailer(null);
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block font-bold text-[var(--erp-text)] mb-1">Payment Type</label>
                    <select value={creditForm.paymentType} onChange={e => setCreditForm(p => ({ ...p, paymentType: e.target.value as 'CASH' | 'CREDIT' | 'PARTIAL' }))} className="mi-input py-1.5 font-bold">
                      <option value="CASH">CASH ONLY</option>
                      <option value="CREDIT">CREDIT</option>
                      <option value="PARTIAL">PARTIAL</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--erp-text)] mb-1">Credit Limit (₹)</label>
                    <input type="number" value={creditForm.creditLimit} onChange={e => setCreditForm(p => ({ ...p, creditLimit: Number(e.target.value) || 0 }))} className="mi-input py-1.5 font-mono font-bold" />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--erp-text)] mb-1">Allowed Credit Days</label>
                    <input type="number" value={creditForm.allowedCreditDays} onChange={e => setCreditForm(p => ({ ...p, allowedCreditDays: Number(e.target.value) || 0 }))} className="mi-input py-1.5 font-mono font-bold" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-[var(--erp-text)] mb-1">Credit Start Date</label>
                    <input type="date" value={creditForm.creditStartDate} onChange={e => setCreditForm(p => ({ ...p, creditStartDate: e.target.value }))} className="mi-input py-1.5" />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--erp-text)] mb-1">Credit Review Date</label>
                    <input type="date" value={creditForm.creditReviewDate} onChange={e => setCreditForm(p => ({ ...p, creditReviewDate: e.target.value }))} className="mi-input py-1.5" />
                  </div>
                </div>
                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="flex items-center gap-2 font-bold text-[var(--erp-text)] cursor-pointer">
                    <input type="checkbox" checked={creditForm.creditFacilityEnabled} onChange={e => setCreditForm(p => ({ ...p, creditFacilityEnabled: e.target.checked }))} />
                    <span>Credit Facility Enabled</span>
                  </label>
                  <label className="flex items-center gap-2 font-bold text-[var(--erp-text)] cursor-pointer">
                    <input type="checkbox" checked={creditForm.creditOrderPermission} onChange={e => setCreditForm(p => ({ ...p, creditOrderPermission: e.target.checked }))} />
                    <span>Credit Order Permission</span>
                  </label>
                  <label className="flex items-center gap-2 font-bold text-[#D95757] cursor-pointer">
                    <input type="checkbox" checked={creditForm.temporaryCreditHold} onChange={e => setCreditForm(p => ({ ...p, temporaryCreditHold: e.target.checked }))} />
                    <span>Temporary Credit Hold</span>
                  </label>
                </div>
                {creditForm.temporaryCreditHold && (
                  <input type="text" required value={creditForm.temporaryCreditHoldReason} onChange={e => setCreditForm(p => ({ ...p, temporaryCreditHoldReason: e.target.value }))} placeholder="Credit Hold Reason *" className="mi-input border-[#D95757]/50" />
                )}
                <input type="text" value={creditForm.specialCreditInstructions} onChange={e => setCreditForm(p => ({ ...p, specialCreditInstructions: e.target.value }))} placeholder="Special Credit Instructions..." className="mi-input" />
                <div className="flex justify-end">
                  <button type="submit" className="mi-btn-primary">Save Credit Terms</button>
                </div>
              </form>

              <div className="pt-3 border-t border-[var(--erp-border)] space-y-2">
                <p className="font-bold text-[var(--erp-text)]">Manual BUSY Outstanding Sync (Reference Only)</p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    value={creditForm.busyOutstandingAmount}
                    onChange={e => setCreditForm(p => ({ ...p, busyOutstandingAmount: Number(e.target.value) || 0 }))}
                    className="mi-input w-36 py-1.5 font-mono font-bold"
                  />
                  <input
                    type="text"
                    value={creditForm.busySyncNote}
                    onChange={e => setCreditForm(p => ({ ...p, busySyncNote: e.target.value }))}
                    placeholder="BUSY ledger verification note..."
                    className="mi-input flex-1 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const r = await updateBusyOutstanding(creditModalRetailer.id, Number(creditForm.busyOutstandingAmount) || 0, creditForm.busySyncNote || undefined);
                      if (!r.success) notify(r.error || 'BUSY Sync failed', 'err');
                      else notify(`BUSY बकाया ₹${Number(creditForm.busyOutstandingAmount).toLocaleString('en-IN')} अपडेट हो गया!`);
                    }}
                    className="mi-btn-secondary py-1.5 whitespace-nowrap"
                  >
                    Sync BUSY Due
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {isLegacyTabMenu && activeBillerTab === 'NOTIF_CONTROLS' && canOpenNotifControlDesk && (
        <AdminNotificationsControlTab
          permissions={{
            canNotifications: canManageNotifications,
            canRights: canTempLockOrders,
            canTerms: canManageTerms,
            canContacts: canManageContacts,
            canInactiveAlerts: true,
            canModSub: true,
          }}
        />
      )}

      <InvoiceViewModal order={selectedInvoiceView} isOpen={!!selectedInvoiceView} onClose={() => setSelectedInvoiceView(null)} />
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
          mode="BILLER"
          onClose={() => {
            setSplitPhotoEntryOrder(null);
            setSelectedOrderForBilling(null);
          }}
        />
      )}
      <DeliveryProofViewerModal
        order={selectedProofOrder}
        isOpen={Boolean(selectedProofOrder)}
        onClose={() => setSelectedProofOrder(null)}
      />

      {/* MODAL: BILLER MODIFY ORDER ITEMS (WITH VERSIONED HISTORY) */}
      {modifyTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-xl mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Modify Order Before Packing / Billing ({modifyTargetOrder.orderNumber})</h3>
              <button type="button" onClick={() => setModifyTargetOrder(null)} className="text-white/70 hover:text-white cursor-pointer">✕</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!modifyReason.trim()) return;
                setModifyBusy(true);
                const res = await billerModifyOrder(modifyTargetOrder.id, {
                  items: modifyDraftItems.map((it) => ({
                    productId: it.productId,
                    quantity: it.removed ? 0 : Math.max(0, Number(it.quantity) || 0),
                    removed: it.removed,
                  })),
                  reason: modifyReason.trim(),
                });
                setModifyBusy(false);
                if (res.success) {
                  notify(`${modifyTargetOrder.orderNumber} modified cleanly; original snapshot & audit preserved.`);
                  setModifyTargetOrder(null);
                } else {
                  notify(res.error || 'Modification failed', 'err');
                }
              }}
              className="p-5 space-y-3 max-h-[82vh] overflow-y-auto"
            >
              <div className="space-y-2">
                {modifyDraftItems.map((it, idx) => (
                  <div key={it.productId} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                    <div className="min-w-0">
                      <p className={`font-bold ${it.removed ? 'line-through text-rose-500' : 'text-[var(--erp-text)]'}`}>{it.productName}</p>
                      <p className="text-[10px] text-[var(--erp-muted)]">Original Qty: {it.originalQty}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={0}
                        disabled={it.removed}
                        value={it.quantity}
                        onChange={(e) => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          setModifyDraftItems((prev) => prev.map((r, rIdx) => rIdx === idx ? { ...r, quantity: val } : r));
                        }}
                        className="mi-input w-20 py-1 font-mono"
                      />
                      <label className="flex items-center gap-1 text-[10px] font-bold text-rose-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={it.removed}
                          onChange={(e) => setModifyDraftItems((prev) => prev.map((r, rIdx) => rIdx === idx ? { ...r, removed: e.target.checked } : r))}
                        />
                        Remove
                      </label>
                    </div>
                  </div>
                ))}
              </div>
              <div>
                <label className="block font-bold text-rose-600 mb-1">Modification Reason *</label>
                <input
                  type="text"
                  required
                  value={modifyReason}
                  onChange={(e) => setModifyReason(e.target.value)}
                  placeholder="Enter reason for quantity adjustment..."
                  className="mi-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setModifyTargetOrder(null)} className="mi-btn-outline">Cancel</button>
                <button type="submit" disabled={modifyBusy} className="mi-btn-primary disabled:opacity-50">
                  {modifyBusy ? 'Saving...' : 'Save Order Modification'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: RESOLVE PACKER CLARIFICATION REQUEST */}
      {clarTargetOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-purple-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Resolve Packer Query: {clarTargetOrder.orderNumber}</h3>
              <button type="button" onClick={() => setClarTargetOrder(null)} className="text-white/70 hover:text-white cursor-pointer">✕</button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!clarResponseText.trim()) return;
                setClarBusy(true);
                const res = await resolvePackingClarification(clarTargetOrder.id, {
                  clarificationId: clarTargetId || undefined,
                  billerResponse: clarResponseText.trim(),
                });
                setClarBusy(false);
                if (res.success) {
                  notify(`${clarTargetOrder.orderNumber} clarification resolved & resumed for Packer.`);
                  setClarTargetOrder(null);
                } else {
                  notify(res.error || 'Clarification resolve failed', 'err');
                }
              }}
              className="p-5 space-y-3"
            >
              {(clarTargetOrder.packingClarifications || []).filter((c) => c.status === 'OPEN').map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/25 space-y-1">
                  <p className="font-bold text-purple-800 dark:text-purple-200">{c.productName}</p>
                  <p className="text-[var(--erp-muted)]">Issue: {c.issueDescription}</p>
                  <p className="text-[var(--erp-text)] font-semibold">Asked: {c.requiredClarification}</p>
                </div>
              ))}
              <div>
                <label className="block font-bold mb-1">Biller Clarification Answer *</label>
                <textarea
                  rows={3}
                  required
                  value={clarResponseText}
                  onChange={(e) => setClarResponseText(e.target.value)}
                  placeholder="Provide instruction / confirmation so Packer can complete packing..."
                  className="mi-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setClarTargetOrder(null)} className="mi-btn-outline">Cancel</button>
                <button type="submit" disabled={clarBusy} className="px-4 py-2 rounded-xl bg-purple-700 text-white font-bold cursor-pointer disabled:opacity-50">
                  {clarBusy ? 'Resolving...' : 'Send Answer & Resume Packing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CASH HANDOVER VERIFY (MANDATORY DISCREPANCY REASON ON MISMATCH) */}
      {handoverModalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Cash Handover Verify: {handoverModalTarget.handoverNumber}</h3>
              <button type="button" onClick={() => setHandoverModalTarget(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const isDiff = Number(handoverReceivedAmt) !== handoverModalTarget.submittedCashAmount;
                if (isDiff && !handoverDiscrepancyReason.trim()) {
                  notify('राशि अंतर (Mismatch) होने पर Discrepancy Reason अनिवार्य है', 'err');
                  return;
                }
                const r = await verifyCashHandover(handoverModalTarget.id, {
                  receivedCashAmount: Number(handoverReceivedAmt),
                  discrepancyReason: handoverDiscrepancyReason.trim() || undefined,
                  status: isDiff ? 'DIFFERENCE_FOUND' : 'VERIFIED',
                });
                if (!r.success) {
                  notify(r.error || 'Handover verify failed', 'err');
                  return;
                }
                notify(`Handover ${handoverModalTarget.handoverNumber} ${isDiff ? 'DIFFERENCE_FOUND' : 'VERIFIED'} चिह्नित हो गया!`);
                setHandoverModalTarget(null);
              }}
              className="p-5 space-y-3"
            >
              <p className="text-[var(--erp-muted)]">
                Employee: <strong className="text-[var(--erp-text)]">{handoverModalTarget.employeeName}</strong> · Submitted Cash: <strong className="text-[var(--erp-text)]">₹{handoverModalTarget.submittedCashAmount.toLocaleString('en-IN')}</strong>
              </p>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">Actual Cash Received (₹) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={handoverReceivedAmt}
                  onChange={(e) => setHandoverReceivedAmt(Number(e.target.value) || 0)}
                  className="mi-input font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">
                  Discrepancy / Audit Reason {Number(handoverReceivedAmt) !== handoverModalTarget.submittedCashAmount ? '*' : '(Optional)'}
                </label>
                <input
                  type="text"
                  required={Number(handoverReceivedAmt) !== handoverModalTarget.submittedCashAmount}
                  value={handoverDiscrepancyReason}
                  onChange={(e) => setHandoverDiscrepancyReason(e.target.value)}
                  placeholder="यदि राशि कम/ज्यादा हो तो कारण लिखें..."
                  className="mi-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setHandoverModalTarget(null)} className="mi-btn-outline">रद्द करें</button>
                <button type="submit" className="mi-btn-primary">Confirm Cash Handover</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: MULTI-INVOICE PAYMENT ALLOCATION */}
      {allocModalTarget && (() => {
        const shopOrders = orders.filter(
          (o) => o.retailerId === allocModalTarget.retailerId && o.status !== 'CANCELLED'
        );
        const allocatedSum = Object.values(allocDrafts).reduce((s: number, v: number) => s + (Number(v) || 0), 0);
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
            <div className="w-full max-w-lg mi-card overflow-hidden text-xs">
              <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
                <h3 className="font-bold text-sm truncate">Multi-Invoice Allocation — {allocModalTarget.retailerName}</h3>
                <button type="button" onClick={() => setAllocModalTarget(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const allocations = Object.entries(allocDrafts)
                    .filter(([, amt]) => Number(amt) > 0)
                    .map(([orderId, amt]) => {
                      const ord = shopOrders.find((o) => o.id === orderId);
                      return {
                        orderId,
                        invoiceNumber: ord?.busyInvoiceNumber || ord?.orderNumber || orderId,
                        amount: Number(amt),
                      };
                    });
                  if (allocations.length === 0) {
                    notify('कम से कम 1 इनवॉइस में राशि आवंटित करें', 'err');
                    return;
                  }
                  const r = await allocatePaymentToInvoices(allocModalTarget.sourceType, allocModalTarget.id, allocations);
                  if (!r.success) {
                    notify(r.error || 'Allocation failed', 'err');
                    return;
                  }
                  notify('इनवॉइस आवंटन सुरक्षित रूप से सेव हो गया!');
                  setAllocModalTarget(null);
                }}
                className="p-5 space-y-3"
              >
                <p className="text-[var(--erp-muted)] font-mono">
                  Collection Limit: ₹{allocModalTarget.totalAmount.toLocaleString('en-IN')} · Allocated: ₹{allocatedSum.toLocaleString('en-IN')}
                </p>
                <div className="max-h-60 overflow-y-auto space-y-2 border border-[var(--erp-border)] rounded-xl p-2.5 bg-[var(--erp-surface-2)]/50">
                  {shopOrders.map((o) => (
                    <div key={o.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                      <div>
                        <div className="font-mono font-bold text-[var(--erp-text)]">{o.busyInvoiceNumber || o.orderNumber}</div>
                        <div className="text-[10px] text-[var(--erp-muted)]">{o.busyInvoiceAmount ? `BUSY ₹${o.busyInvoiceAmount.toLocaleString('en-IN')}` : 'Order'} · {o.createdAt.slice(0, 10)}</div>
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={allocModalTarget.totalAmount}
                        value={allocDrafts[o.id] || ''}
                        onChange={(e) => setAllocDrafts((p) => ({ ...p, [o.id]: Number(e.target.value) || 0 }))}
                        placeholder="₹ Amount"
                        className="mi-input w-28 py-1 font-mono text-right"
                      />
                    </div>
                  ))}
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                  <button type="button" onClick={() => setAllocModalTarget(null)} className="mi-btn-outline">रद्द करें</button>
                  <button type="submit" disabled={allocatedSum > allocModalTarget.totalAmount} className="mi-btn-primary disabled:opacity-40">
                    Save Allocation
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* MODAL: VILLAGE-VERIFIED SHOPKEEPER APPROVAL (NO BEAT ASSIGNED TO SHOPKEEPER) */}
      {approveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Verify Village &amp; Approve Shopkeeper</h3>
                <p className="text-[11px] text-white/75">{approveTarget.shopName} ({approveTarget.ownerName}) · {approveTarget.phone}</p>
              </div>
              <button type="button" onClick={() => setApproveTarget(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!approveVillageId) {
                  notify('अनुमोदन के लिए वैध गाँव (Village Master) चुनें', 'err');
                  return;
                }
                const creds = await approveShopkeeper(
                  approveTarget.id,
                  undefined,
                  Number(approveCreditLimit) || 25000,
                  approveTempPass.trim() || 'monika123',
                  undefined,
                  undefined,
                  { villageId: approveVillageId, reviewNote: approveReviewNote.trim() || undefined }
                );
                notify(
                  creds
                    ? `${approveTarget.shopName} स्वीकृत! Login: ${creds.username || creds.phone} · Pass: ${creds.password}`
                    : `${approveTarget.shopName} स्वीकृत हो गया!`
                );
                setApproveTarget(null);
              }}
              className="p-5 space-y-3"
            >
              <div className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] text-[11px]">
                Submitted Address: <strong>{approveTarget.address}</strong> · Village: <strong>{approveTarget.village}</strong> · PIN: <strong>{approveTarget.pincode || '-'}</strong>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">Verify / Confirm Village (Village Master) *</label>
                <select
                  required
                  value={approveVillageId}
                  onChange={(e) => setApproveVillageId(e.target.value)}
                  className="mi-input font-semibold"
                >
                  <option value="">-- Select Verified Village --</option>
                  {villageMaster.filter((v) => v.isActive !== false).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} {v.pincode ? `(${v.pincode})` : ''} {v.district ? `- ${v.district}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Approved Credit Limit (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={approveCreditLimit}
                    onChange={(e) => setApproveCreditLimit(Number(e.target.value) || 0)}
                    className="mi-input font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">Temporary Password</label>
                  <input
                    type="text"
                    value={approveTempPass}
                    onChange={(e) => setApproveTempPass(e.target.value)}
                    className="mi-input font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">Verification / Approval Note</label>
                <input
                  type="text"
                  value={approveReviewNote}
                  onChange={(e) => setApproveReviewNote(e.target.value)}
                  placeholder="KYC & Village verified by Biller..."
                  className="mi-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setApproveTarget(null)} className="mi-btn-outline">Cancel</button>
                <button type="submit" className="mi-btn-primary">Confirm Village &amp; Approve</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REJECT SHOPKEEPER WITH REASON */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-rose-900 to-rose-700 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Reject Registration: {rejectTarget.shopName}</h3>
              <button type="button" onClick={() => setRejectTarget(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!rejectReason.trim()) return;
                await updateRetailerStatus(rejectTarget.id, 'REJECTED', rejectReason.trim());
                notify(`${rejectTarget.shopName} अस्वीकार कर दिया गया`);
                setRejectTarget(null);
              }}
              className="p-5 space-y-3"
            >
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">Mandatory Rejection Reason *</label>
                <textarea
                  rows={3}
                  required
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="अस्वीकृति का कारण लिखें..."
                  className="mi-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setRejectTarget(null)} className="mi-btn-outline">Cancel</button>
                <button type="submit" className="mi-btn-danger">Confirm Reject</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: OPENING BALANCE & AUDIT HISTORY (BILLER) */}
      {obTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-xl mi-card overflow-hidden max-h-[92vh] overflow-y-auto text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Opening Balance — {obTarget.shopName}</h3>
                <p className="text-[11px] text-white/75">{obTarget.village} · Permanent Audit Trail</p>
              </div>
              <button type="button" onClick={() => setObTarget(null)} className="text-white/70 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSavingOb(true);
                  const res = await updateRetailerOpeningBalance(obTarget.id, obForm);
                  setSavingOb(false);
                  if (res.success) {
                    notify(`Opening Balance updated for ${obTarget.shopName}`);
                    setObTarget(null);
                  } else {
                    notify(res.error || 'Opening balance update failed', 'err');
                  }
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-[var(--erp-text)] mb-1">Opening Balance (₹)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={obForm.openingBalance}
                      onChange={(e) => setObForm((p) => ({ ...p, openingBalance: Math.max(0, Number(e.target.value) || 0) }))}
                      className="mi-input font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--erp-text)] mb-1">Type</label>
                    <select
                      value={obForm.openingBalanceType}
                      onChange={(e) => setObForm((p) => ({ ...p, openingBalanceType: e.target.value as 'DEBIT' | 'CREDIT' | 'NONE' }))}
                      className="mi-input font-bold"
                    >
                      <option value="DEBIT">DEBIT (Receivable)</option>
                      <option value="CREDIT">CREDIT (Advance)</option>
                      <option value="NONE">NONE</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-[var(--erp-text)] mb-1">As On Date</label>
                    <input
                      type="date"
                      value={obForm.asOnDate}
                      onChange={(e) => setObForm((p) => ({ ...p, asOnDate: e.target.value }))}
                      className="mi-input"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={obForm.remarks}
                  onChange={(e) => setObForm((p) => ({ ...p, remarks: e.target.value }))}
                  placeholder="Opening balance note from BUSY..."
                  className="mi-input"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setObTarget(null)} className="mi-btn-outline">Cancel</button>
                  <button type="submit" disabled={savingOb} className="mi-btn-primary">
                    {savingOb ? 'Saving...' : 'Save Opening Balance'}
                  </button>
                </div>
              </form>

              <div className="pt-3 border-t border-[var(--erp-border)] space-y-1.5">
                <h4 className="font-bold text-[var(--erp-text)]">Opening Balance Change History</h4>
                {openingBalanceHistory.filter((h) => h.retailerId === obTarget.id).length === 0 ? (
                  <p className="text-[var(--erp-muted)]">No previous opening balance history.</p>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {openingBalanceHistory
                      .filter((h) => h.retailerId === obTarget.id)
                      .map((h) => (
                        <div key={h.id} className="p-2 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex justify-between gap-2">
                          <div>
                            <div className="font-bold">₹{(h.previousBalance ?? 0).toLocaleString('en-IN')} ({h.previousType}) → ₹{h.newBalance.toLocaleString('en-IN')} ({h.newType})</div>
                            <div className="text-[10px] text-[var(--erp-muted)]">As On: {h.asOnDate} · By: {h.actorName} {h.remarks ? `· ${h.remarks}` : ''}</div>
                          </div>
                          <span className="font-mono text-[10px] text-[var(--erp-muted)]">{new Date(h.timestamp).toLocaleString('en-IN')}</span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <BulkImportModal
        isOpen={showBulkShopModal}
        onClose={() => setShowBulkShopModal(false)}
        entityType="SHOPS"
        title="Bulk Shopkeeper Import (with Village & Opening Balance)"
      />
      <BulkImportModal
        isOpen={showBulkItemModal}
        onClose={() => setShowBulkItemModal(false)}
        entityType="PRODUCTS"
        title="Bulk Item / Product Import"
      />
      </div>
    </RoleSidebarLayout>
  );
};
