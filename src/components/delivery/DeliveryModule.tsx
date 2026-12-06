import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Truck,
  MapPin,
  FileText,
  CheckCircle2,
  Camera,
  QrCode,
  Phone,
  XCircle,
  Navigation,
  AlertTriangle,
  CalendarClock,
  ShieldCheck,
  PenTool,
  PackageCheck,
  ClipboardCheck,
  RefreshCw,
  Lock,
  IndianRupee,
  LayoutDashboard,
  WalletCards,
  BarChart3,
  UserCheck,
  Download,
  Printer,
  MessageSquare,
  ListChecks,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useApp } from '../../context/AppContext';
import {
  Order,
  PaymentMode,
  DeliverySubStatus,
  DeliveryDayClosing,
  OrderItemDeliveryDetail,
  DeliveryCollectionEntry,
  DeliveryDaySession,
  isAdminRole,
} from '../../types';
import { t } from '../../utils/i18n';
import { InvoiceViewModal } from '../common/InvoiceViewModal';
import { PhotoCaptureModal } from '../common/PhotoCaptureModal';
import { DeliveryProofViewerModal } from '../common/DeliveryProofViewerModal';
import { ROLE_MENU_REGISTRY } from '../../utils/menuRegistry';
import { RoleSidebarLayout, SidebarMenuNode } from '../layout/RoleSidebarLayout';
import { ExpenseWorkspace } from '../common/ExpenseWorkspace';
import { AccountCenterPanel } from '../common/AccountCenterPanel';
import { SalesmanCollectionClosingCard } from '../salesman/SalesmanCollectionClosingCard';
import { DailyDeliveryClosingWorkspace } from './DailyDeliveryClosingWorkspace';
import { SparkKpiCard } from '../common/ErpCharts';
import { DutyGpsTrackerCard } from '../common/DutyGpsTrackerCard';
import { StaffDailyClosingPanel } from '../common/StaffDailyClosingPanel';
import { TeamChatModule } from '../chat/TeamChatModule';
import { DeliveryDailyReportsPanel } from '../reports/DeliveryDailyReportsPanel';

type DeliveryFilterTab =
  | 'TODAY'
  | 'TOMORROW'
  | 'UPCOMING'
  | 'UNASSIGNED'
  | 'OUT_FOR_DELIVERY'
  | 'PARTIALLY_DELIVERED'
  | 'DELIVERED'
  | 'FAILED'
  | 'SELECT_SHOPS'
  | 'MY_COLLECTION';

const FAILED_SUB_STATUSES: { value: DeliverySubStatus; label: string }[] = [
  { value: 'CUSTOMER_NOT_AVAILABLE', label: 'Customer Not Available (ग्राहक अनुपस्थित)' },
  { value: 'SHOP_CLOSED', label: 'Shop Closed (दुकान बंद थी)' },
  { value: 'WRONG_ADDRESS', label: 'Address Not Found (पता नहीं मिला)' },
  { value: 'DELIVERY_REFUSED', label: 'Customer Refused Delivery (माल लेने से मना)' },
  { value: 'PAYMENT_ISSUE', label: 'Payment Issue (पेमेंट समस्या)' },
  { value: 'OTHER_REASON', label: 'Other Reason (अन्य कारण)' },
];

export const DeliveryModule: React.FC = () => {
  const {
    currentUser,
    orders,
    retailers,
    products,
    areas,
    companySettings,
    deliveryProofs,
    deliveryStatusHistory,
    deliveryDayClosings,
    deliveryCollectionEntries,
    cashHandoverRecords,
    collectionCorrectionRequests,
    staffExpenses,
    chatUnreadCount,
    openOrderDiscussion,
    updateDeliveryStep,
    generateDeliveryOtp,
    submitDeliveryDayClosing,
    submitDeliveryCollection,
    submitCashHandover,
    requestCollectionCorrection,
    dispatchSelectionRequests,
    externalUpiSubmissions,
    fetchSelectableDispatchOrders,
    requestDispatchSelection,
    startDeliveryRoute,
    createDeliveryDynamicQr,
    checkDeliveryDynamicQrStatus,
    submitExternalUpi,
    uploadMediaFile,
    language,
    syncDeliveryTodayData,
    startDeliveryDaySession,
  } = useApp();

  const [daySession, setDaySession] = useState<DeliveryDaySession | null>(null);
  const [todaySyncLoading, setTodaySyncLoading] = useState(false);
  const [startDayLoading, setStartDayLoading] = useState(false);

  const handleSyncTodayData = async (silent = false) => {
    setTodaySyncLoading(true);
    const res = await syncDeliveryTodayData();
    setTodaySyncLoading(false);
    if (res?.session) setDaySession(res.session);
    if (!silent) {
      if (!res || res.error) setDeliveryError(res?.error || 'Could not sync today delivery route');
      else notify(t(language, 'delivery.syncedMsg') || `Today's route synced (${res.assignedOrders?.length || 0} stops)`);
    }
  };

  const handleStartDeliveryDay = async () => {
    setStartDayLoading(true);
    const res = await startDeliveryDaySession();
    setStartDayLoading(false);
    if (!res.success) {
      setDeliveryError(res.error || 'Could not start delivery day');
      return;
    }
    if (res.session) setDaySession(res.session);
    notify(t(language, 'delivery.dayStartedMsg') || 'Duty started — Today assigned shops synced!');
  };

  useEffect(() => {
    void handleSyncTodayData(true);
  }, [currentUser.id]);

  const [activeMenuKey, setActiveMenuKey] = useState<string>('DB_DASHBOARD');
  const [activeSubmenuKey, setActiveSubmenuKey] = useState<string>('DB_DASH_OVERVIEW');
  const [activeTab, setActiveTab] = useState<DeliveryFilterTab>('TODAY');

  useEffect(() => {
    const onGlobalNav = (ev: Event) => {
      const detail = (ev as CustomEvent<{ targetTab?: string }>).detail;
      if (!detail?.targetTab) return;
      if (detail.targetTab === 'orders' || detail.targetTab === 'delivery') {
        setActiveMenuKey('DB_DELIVERIES');
        setActiveSubmenuKey('DB_DEL_ASSIGNED');
        setActiveTab('TODAY');
      } else if (detail.targetTab === 'finance') {
        setActiveMenuKey('DB_COLLECTION');
        setActiveSubmenuKey('DB_COL_ADD');
        setActiveTab('MY_COLLECTION');
      } else if (detail.targetTab === 'expenses') {
        setActiveMenuKey('DB_EXPENSES');
        setActiveSubmenuKey('DB_EXP_MY');
      }
    };
    window.addEventListener('erp:navigate', onGlobalNav);
    return () => window.removeEventListener('erp:navigate', onGlobalNav);
  }, []);
  const [activeDeliveryOrder, setActiveDeliveryOrder] = useState<Order | null>(null);
  const [failedModalOrder, setFailedModalOrder] = useState<Order | null>(null);
  const [failedSubStatus, setFailedSubStatus] = useState<DeliverySubStatus>('SHOP_CLOSED');
  const [failedReason, setFailedReason] = useState('');
  const [suggestedNextDate, setSuggestedNextDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [viewingInvoiceOrder, setViewingInvoiceOrder] = useState<Order | null>(null);
  const [proofViewerOrder, setProofViewerOrder] = useState<Order | null>(null);
  const [deliveryError, setDeliveryError] = useState<string | null>(null);
  const [stepNotice, setStepNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Full Proof & Signature Capture State
  const [deliveryOutcome, setDeliveryOutcome] = useState<'DELIVERED' | 'PARTIALLY_DELIVERED'>('DELIVERED');
  const [packageVerified, setPackageVerified] = useState(false);
  const [ackPhoto, setAckPhoto] = useState<string | null>(null);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpHint, setOtpHint] = useState<string | null>(null);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpSmsRetry, setOtpSmsRetry] = useState(false);
  const [useAdminOtpBypass, setUseAdminOtpBypass] = useState(false);
  const [useEmergencyOverride, setUseEmergencyOverride] = useState(false);
  const [emergencyOverrideReason, setEmergencyOverrideReason] = useState('');
  const [liveGpsLoc, setLiveGpsLoc] = useState<{ lat: number; lng: number; address: string } | null>(null);
  const [exceptionReason, setExceptionReason] = useState('');
  const [partialReason, setPartialReason] = useState('');
  const [returnedPackagesCount, setReturnedPackagesCount] = useState(0);
  const [damagedPackagesCount, setDamagedPackagesCount] = useState(0);
  const [itemDeliveries, setItemDeliveries] = useState<OrderItemDeliveryDetail[]>([]);

  // Day Closing Modal
  const [dayClosingOpen, setDayClosingOpen] = useState(false);
  const [closingDepositStatus, setClosingDepositStatus] =
    useState<NonNullable<DeliveryDayClosing['depositStatus']>>('PENDING');
  const [closingRemarks, setClosingRemarks] = useState('');
  const [closingSubmitting, setClosingSubmitting] = useState(false);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [otpCooldown]);

  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const [collectPayment, setCollectPayment] = useState(true);
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('CASH');
  const [upiRefId, setUpiRefId] = useState('');
  const [chequeNo, setChequeNo] = useState('');
  const [chequeBank, setChequeBank] = useState('');

  const [hasReturnItem, setHasReturnItem] = useState(false);
  const [returnProductId, setReturnProductId] = useState(products[0]?.id || '');
  const [returnQty, setReturnQty] = useState(1);
  const [returnReason, setReturnReason] = useState<
    'DAMAGE' | 'EXPIRY' | 'SEAL_LEAK' | 'WRONG_ITEM' | 'EXCESS_STOCK'
  >('SEAL_LEAK');
  const [deliveryNotes, setDeliveryNotes] = useState('माल सकुशल दुकान पर प्राप्त कराया गया।');

  // Standalone My Payment Collection State
  const [delColOrderId, setDelColOrderId] = useState('');
  const [delColRetailerId, setDelColRetailerId] = useState('');
  const [delColInvoiceNo, setDelColInvoiceNo] = useState('');
  const [delColAmount, setDelColAmount] = useState(0);
  const [delColMode, setDelColMode] = useState<PaymentMode>('CASH');
  const [delColUtr, setDelColUtr] = useState('');
  const [delColChequeNo, setDelColChequeNo] = useState('');
  const [delColChequeBank, setDelColChequeBank] = useState('');
  const [delColChequeDate, setDelColChequeDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [delColRemarks, setDelColRemarks] = useState('');
  const [delColProofUrl, setDelColProofUrl] = useState('');
  const [delColProofModalOpen, setDelColProofModalOpen] = useState(false);
  const [delColSubmitting, setDelColSubmitting] = useState(false);

  // Cash Handover State
  const [delSelectedCashIds, setDelSelectedCashIds] = useState<string[] | null>(null);
  const [delHandoverDate, setDelHandoverDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [delHandoverOverride, setDelHandoverOverride] = useState('');
  const [delHandoverRemarks, setDelHandoverRemarks] = useState('');
  const [delHandoverSubmitting, setDelHandoverSubmitting] = useState(false);

  // Correction Modal
  const [delCorrTarget, setDelCorrTarget] = useState<DeliveryCollectionEntry | null>(null);
  const [delCorrField, setDelCorrField] = useState<'amount' | 'mode' | 'utrRef' | 'invoiceNumber' | 'remarks'>('amount');
  const [delCorrValue, setDelCorrValue] = useState('');
  const [delCorrReason, setDelCorrReason] = useState('');
  const [delCorrSubmitting, setDelCorrSubmitting] = useState(false);

  // Start Route + Optional Dispatch Selection + Dynamic QR & External UPI State
  const [startingRoute, setStartingRoute] = useState(false);
  const [selectableOrders, setSelectableOrders] = useState<Array<Record<string, any>>>([]);
  const [selectableLoading, setSelectableLoading] = useState(false);
  const [selectedShopOrderIds, setSelectedShopOrderIds] = useState<string[]>([]);
  const [selectionNote, setSelectionNote] = useState('');
  const [selectionBusy, setSelectionBusy] = useState(false);

  const [paymentCategory, setPaymentCategory] = useState<'CASH' | 'DYNAMIC_QR' | 'EXTERNAL_UPI' | 'OTHER'>('CASH');
  const [dynQrTxnId, setDynQrTxnId] = useState<string | null>(null);
  const [dynQrDataUrl, setDynQrDataUrl] = useState<string | null>(null);
  const [dynQrStatus, setDynQrStatus] = useState<string>('');
  const [dynQrError, setDynQrError] = useState<string | null>(null);
  const [dynQrBusy, setDynQrBusy] = useState(false);

  const [extUpiAmount, setExtUpiAmount] = useState(0);
  const [extUpiUtr, setExtUpiUtr] = useState('');
  const [extUpiTime, setExtUpiTime] = useState(() => new Date().toISOString().slice(0, 16));
  const [extUpiSource, setExtUpiSource] = useState<'SHOPKEEPER_INVOICE_QR' | 'DIRECT_COMPANY_UPI'>('SHOPKEEPER_INVOICE_QR');
  const [extUpiProofUrl, setExtUpiProofUrl] = useState('');
  const [extUpiRemarks, setExtUpiRemarks] = useState('');
  const [extUpiBusy, setExtUpiBusy] = useState(false);

  const todayStr = new Date().toISOString().slice(0, 10);
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowStr = tomorrowDate.toISOString().slice(0, 10);

  const isAssignedToMe = (o: Order) => {
    if (isAdminRole(currentUser.role)) return true;
    return o.deliveryBoyId === currentUser.id;
  };

  const myOrders = useMemo(
    () => orders.filter(isAssignedToMe),
    [orders, currentUser.id, currentUser.role]
  );

  const activePending = useMemo(
    () =>
      myOrders.filter((o) =>
        ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY', 'PACKING_CORRECTION_PENDING'].includes(
          o.status
        )
      ),
    [myOrders]
  );

  const myRecentClosings = deliveryDayClosings.filter(
    (c) => isAdminRole(currentUser.role) || c.deliveryBoyId === currentUser.id
  );

  const isTodayClosed = Boolean(
    !isAdminRole(currentUser.role) &&
    (daySession?.dutyStatus === 'CLOSED' ||
      myRecentClosings.some(
        (c) =>
          c.date === todayStr &&
          ['SUBMITTED', 'VERIFIED', 'APPROVED'].includes((c.closingStatus || c.status || '').toUpperCase())
      ))
  );

  const grouped = useMemo(() => {
    const bySeq = (a: Order, b: Order) =>
      (a.deliverySequence ?? 9999) - (b.deliverySequence ?? 9999);
    const today = isTodayClosed
      ? []
      : activePending
          .filter((o) => (o.expectedDeliveryDate || o.createdAt.slice(0, 10)) <= todayStr)
          .sort(bySeq);
    const tomorrow = activePending
      .filter((o) => o.expectedDeliveryDate === tomorrowStr)
      .sort(bySeq);
    const upcoming = activePending
      .filter((o) => o.expectedDeliveryDate && o.expectedDeliveryDate > tomorrowStr)
      .sort(bySeq);
    const unassigned = orders.filter(
      (o) =>
        isAdminRole(currentUser.role) &&
        !o.deliveryBoyId &&
        ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'PACKING_CORRECTION_PENDING'].includes(o.status)
    );
    const outForDelivery = myOrders
      .filter((o) => o.status === 'OUT_FOR_DELIVERY')
      .sort(bySeq);
    const partiallyDelivered = myOrders.filter((o) => o.status === 'PARTIALLY_DELIVERED');
    const delivered = myOrders.filter((o) => o.status === 'DELIVERED');
    const deliveredToday = delivered.filter((o) => (o.deliveredAt || '').startsWith(todayStr));
    const failed = myOrders.filter((o) => o.status === 'FAILED_DELIVERY');
    const reassignedCount = myOrders.filter((o) =>
      (o.statusTimeline || []).some((t) => t.step === 'DELIVERY_REASSIGNED')
    ).length;
    return {
      today,
      tomorrow,
      upcoming,
      unassigned,
      outForDelivery,
      partiallyDelivered,
      delivered,
      deliveredToday,
      failed,
      reassignedCount,
    };
  }, [activePending, myOrders, orders, currentUser.role, todayStr, tomorrowStr]);

  const dispatchSelectionEnabled = Boolean(
    companySettings.deliverySettings?.deliveryBoyCanSelectDispatchShops ||
      companySettings.rolePermissions?.deliveryBoyCanSelectDispatchShops
  );
  const otpOverrideCfg = companySettings.deliverySettings;
  const isRoleAllowedForOverride =
    !otpOverrideCfg?.allowedOtpOverrideRoles?.length ||
    otpOverrideCfg.allowedOtpOverrideRoles.includes(currentUser.role);
  const isUserAllowedForOverride =
    !otpOverrideCfg?.allowedOtpOverrideUserIds?.length ||
    otpOverrideCfg.allowedOtpOverrideUserIds.includes(currentUser.id);
  const canUseEmergencyOverride =
    companySettings.deliverySettings?.allowEmergencyOtpOverrideByDeliveryBoy !== false &&
    isRoleAllowedForOverride &&
    isUserAllowedForOverride;

  const canUseAdminOtpBypass =
    isAdminRole(currentUser.role) ||
    (currentUser.role === 'BILLER' && currentUser.billerPermissions?.deliveryExceptionApproval === true) ||
    (isRoleAllowedForOverride && isUserAllowedForOverride && currentUser.role !== 'DELIVERY_BOY');

  const totalCollectionAmount = useMemo(
    () =>
      deliveryCollectionEntries
        .filter((d) => isAdminRole(currentUser.role) || d.deliveryBoyId === currentUser.id)
        .filter((d) => d.verificationStatus !== 'REJECTED' && d.verificationStatus !== 'REVERSED')
        .reduce((s, d) => s + d.amountCollected, 0),
    [deliveryCollectionEntries, currentUser.id, currentUser.role]
  );
  const canViewBusyPdf =
    isAdminRole(currentUser.role) ||
    (companySettings.rolePermissions?.deliveryCanViewInvoice ?? true);
  const myDeliveryCollections = useMemo(
    () =>
      deliveryCollectionEntries.filter(
        (d) => isAdminRole(currentUser.role) || d.deliveryBoyId === currentUser.id
      ),
    [deliveryCollectionEntries, currentUser.id, currentUser.role]
  );
  const myHandoverRecords = useMemo(
    () =>
      cashHandoverRecords.filter(
        (h) => isAdminRole(currentUser.role) || h.employeeId === currentUser.id
      ),
    [cashHandoverRecords, currentUser.id, currentUser.role]
  );
  const myDeliveryCorrections = useMemo(
    () => collectionCorrectionRequests.filter((cr) => cr.requestedById === currentUser.id),
    [collectionCorrectionRequests, currentUser.id]
  );

  const notify = (msg: string) => {
    setStepNotice(msg);
    setTimeout(() => setStepNotice(null), 4000);
  };

  const handleStartDelivery = async (order: Order) => {
    const res = await updateDeliveryStep(order.id, 'START_DELIVERY');
    if (res.success) notify(`${order.orderNumber} - Out for Delivery! Daily Delivery OTP sent to shopkeeper.`);
    else setDeliveryError(res.error || 'Could not start delivery');
  };

  const handleShopReached = async (order: Order) => {
    const res = await updateDeliveryStep(order.id, 'SHOP_REACHED');
    if (res.success) notify(`${order.orderNumber} - Shop Reached recorded`);
    else setDeliveryError(res.error || 'Could not mark shop reached');
  };

  const clearSignature = () => {
    const canvas = sigCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setSignatureDataUrl(null);
  };

  const getCanvasPoint = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const canvas = sigCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) * canvas.width) / rect.width,
      y: ((clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const handleSigStart = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    drawingRef.current = true;
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
  };

  const handleSigMove = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    if (!drawingRef.current) return;
    const canvas = sigCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handleSigEnd = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = sigCanvasRef.current;
    if (canvas) setSignatureDataUrl(canvas.toDataURL('image/png'));
  };

  const startDeliveryWorkflow = (order: Order) => {
    setActiveDeliveryOrder(order);
    setDeliveryOutcome('DELIVERED');
    setPackageVerified(Boolean(order.packageVerifiedByDelivery));
    setAckPhoto(null);
    setSignatureDataUrl(null);
    setReceiverName(order.receiverName || '');
    setReceiverPhone(order.receiverPhone || order.retailerPhone || '');
    setOtpInput('');
    setUseAdminOtpBypass(false);
    setUseEmergencyOverride(false);
    setEmergencyOverrideReason('');
    setExceptionReason('');
    setOtpSmsRetry(false);
    if (order.deliveryOtpVerified) {
      setOtpHint('✓ Delivery OTP already verified for this order.');
      setOtpCooldown(0);
    } else if (order.deliveryOtpSentAt) {
      const rem = Math.max(0, 60 - Math.floor((Date.now() - new Date(order.deliveryOtpSentAt).getTime()) / 1000));
      setOtpCooldown(rem);
      setOtpHint(
        `Daily 6-digit OTP already active & sent to shopkeeper (${order.deliveryOtpLastChannel || 'PORTAL'}). Valid today till midnight IST.`
      );
    } else {
      setOtpCooldown(0);
      setOtpHint(null);
    }
    setPartialReason('');
    setReturnedPackagesCount(0);
    setItemDeliveries(
      order.items.map((it) => {
        const ordQty = it.packedQuantity ?? it.quantity;
        return {
          productId: it.productId,
          productName: it.productName,
          orderedQty: ordQty,
          deliveredQty: ordQty,
          remainingQty: 0,
          reason: '',
        };
      })
    );
    setDeliveryError(null);
    const shouldCollect =
      order.collectionInstruction === 'NO_COLLECTION_CREDIT'
        ? false
        : companySettings.rolePermissions?.deliveryCanCollectPayment ?? true;
    setCollectPayment(shouldCollect);
    setPaymentCategory('CASH');
    setPaymentAmount(
      order.collectionTargetAmount || 0
    );
    setExtUpiAmount(order.collectionTargetAmount || 0);
    setExtUpiUtr('');
    setExtUpiProofUrl('');
    setExtUpiRemarks('');
    setDynQrTxnId(null);
    setDynQrDataUrl(null);
    setDynQrStatus('');
    setDynQrError(null);
    setPaymentMode('CASH');
    setHasReturnItem(false);
    setDeliveryNotes('माल सकुशल दुकान पर प्राप्त कराया गया।');
  };

  useEffect(() => {
    if (!dynQrTxnId || dynQrStatus === 'PAID' || dynQrStatus === 'FAILED') return;
    const iv = setInterval(async () => {
      const r = await checkDeliveryDynamicQrStatus(dynQrTxnId);
      if (r.success && r.status) {
        setDynQrStatus(r.status);
        if (r.status === 'PAID') {
          setStepNotice('Dynamic QR पेमेंट बैंक से Verified प्राप्त हो गया!');
        }
      }
    }, 5000);
    return () => clearInterval(iv);
  }, [dynQrTxnId, dynQrStatus]);

  const loadSelectableDispatch = async () => {
    if (!dispatchSelectionEnabled && !isAdminRole(currentUser.role)) return;
    setSelectableLoading(true);
    const r = await fetchSelectableDispatchOrders();
    setSelectableLoading(false);
    if (r && Array.isArray(r.orders)) {
      setSelectableOrders(r.orders);
    }
  };

  useEffect(() => {
    if (activeTab === 'SELECT_SHOPS') {
      void loadSelectableDispatch();
    }
  }, [activeTab, dispatchSelectionEnabled]);

  const handleRequestOtp = async () => {
    if (!activeDeliveryOrder) return;
    setDeliveryError(null);
    setOtpSmsRetry(false);
    const res = await generateDeliveryOtp(activeDeliveryOrder.id);
    if (res.success) {
      setOtpCooldown(res.cooldownSeconds || 60);
      setOtpHint(
        `Active Daily 6-digit OTP re-sent via ${res.channel || 'PORTAL'} to ${res.maskedPhone || 'Shopkeeper'} (Valid all day today till midnight IST).`
      );
    } else {
      setOtpSmsRetry(true);
      setDeliveryError(res.error || 'Could not send OTP to shopkeeper.');
    }
  };

  const handleConfirmDelivered = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDeliveryOrder) return;

    if (!packageVerified) {
      setDeliveryError('कृपया पहले Packing Summary के अनुसार कार्टन/नग की गिनती सत्यापित करें (Package Verification)।');
      return;
    }

    if (!receiverName.trim() && !useAdminOtpBypass) {
      setDeliveryError('प्राप्तकर्ता का नाम (Receiver Name) अनिवार्य है।');
      return;
    }

    if (useAdminOtpBypass) {
      if (!exceptionReason.trim()) {
        setDeliveryError('Admin/Authorized OTP Exception के लिए कारण (Reason) अनिवार्य है।');
        return;
      }
    } else if (useEmergencyOverride) {
      if (!emergencyOverrideReason.trim() || emergencyOverrideReason.trim().length < 5) {
        setDeliveryError('Emergency OTP Override के लिए स्पष्ट कारण (कम से कम 5 अक्षर) अनिवार्य है।');
        return;
      }
      if (!receiverName.trim()) {
        setDeliveryError('Emergency Override के लिए प्राप्तकर्ता का नाम (Receiver Name) अनिवार्य है।');
        return;
      }
      if (!signatureDataUrl) {
        setDeliveryError('Emergency Override के लिए दुकानदार के डिजिटल हस्ताक्षर (Signature) अनिवार्य हैं।');
        return;
      }
      if (!ackPhoto) {
        setDeliveryError('Emergency Override के लिए डिलीवरी प्रमाण फोटो (Proof Photo) अनिवार्य है।');
        return;
      }
    } else if (!activeDeliveryOrder.deliveryOtpVerified && otpInput.trim().length !== 6) {
      setDeliveryError('Shopkeeper से प्राप्त 6-अंकीय Delivery OTP दर्ज करना अनिवार्य है।');
      return;
    }

    if (deliveryOutcome === 'PARTIALLY_DELIVERED' && !partialReason.trim()) {
      setDeliveryError('आंशिक डिलीवरी का कारण (Partial Delivery Reason) अनिवार्य है।');
      return;
    }

    setSubmitting(true);
    setDeliveryError(null);

    const returnProd = products.find((p) => p.id === returnProductId);
    const returnCredit = 0;

    const totalPackCount = activeDeliveryOrder.totalNagCount || activeDeliveryOrder.packedBoxesCount || 1;
    const deliveredPkgs = Math.max(0, totalPackCount - returnedPackagesCount);

    const stepName = deliveryOutcome === 'PARTIALLY_DELIVERED' ? 'PARTIAL_DELIVERY' : 'COMPLETE_DELIVERY';

    const res = await updateDeliveryStep(activeDeliveryOrder.id, stepName, {
      receiverName: receiverName.trim() || 'Shop Representative',
      receiverPhone: receiverPhone.trim() || undefined,
      acknowledgementPhoto: ackPhoto || undefined,
      receiverSignature: signatureDataUrl || undefined,
      deliveryOtp: useAdminOtpBypass || useEmergencyOverride ? undefined : otpInput.trim() || undefined,
      adminExceptionOtpBypass: useAdminOtpBypass || undefined,
      exceptionReason: useAdminOtpBypass ? exceptionReason.trim() : undefined,
      emergencyOtpOverride: useEmergencyOverride || undefined,
      overrideReason: useEmergencyOverride ? emergencyOverrideReason.trim() : undefined,
      gpsLocation: liveGpsLoc || undefined,
      packageVerified,
      reason: deliveryOutcome === 'PARTIALLY_DELIVERED' ? partialReason.trim() : undefined,
      returnedPackagesCount: deliveryOutcome === 'PARTIALLY_DELIVERED' ? returnedPackagesCount : 0,
      damagedPackagesCount: deliveryOutcome === 'PARTIALLY_DELIVERED' ? damagedPackagesCount : 0,
      hasDiscrepancy: deliveryOutcome === 'PARTIALLY_DELIVERED' || damagedPackagesCount > 0,
      disputeReason: deliveryOutcome === 'PARTIALLY_DELIVERED' ? partialReason.trim() : undefined,
      packageCountDelivered: deliveryOutcome === 'PARTIALLY_DELIVERED' ? deliveredPkgs : totalPackCount,
      itemDetails: itemDeliveries,
      payment:
        collectPayment && paymentAmount > 0
          ? {
              amount: paymentAmount,
              mode: paymentMode,
              upiTxnId: upiRefId,
              chequeNumber: chequeNo,
              chequeBank,
            }
          : undefined,
      returnEntry:
        hasReturnItem && returnQty > 0
          ? {
              productId: returnProductId,
              productName: returnProd?.name || 'Item',
              quantity: returnQty,
              reason: returnReason,
              creditAmount: returnCredit,
            }
          : undefined,
      deliveryNotes: `${deliveryNotes}${receiverName ? ` | Receiver: ${receiverName}` : ''}`,
    });

    setSubmitting(false);
    if (!res.success) {
      setDeliveryError(res.error || 'Delivery proof submission failed');
      return;
    }

    setActiveDeliveryOrder(null);
    notify(
      deliveryOutcome === 'PARTIALLY_DELIVERED'
        ? 'आंशिक डिलीवरी (Partial Delivery) और प्रूफ सफलतापूर्वक सेव हो गया!'
        : 'डिलीवरी प्रूफ व 6-अंकीय OTP सत्यापन के साथ ऑर्डर पूर्ण दर्ज हुआ!'
    );
  };

  const handleSubmitFailed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!failedModalOrder || !failedReason.trim()) return;
    setSubmitting(true);
    const res = await updateDeliveryStep(failedModalOrder.id, 'FAILED_DELIVERY', {
      subStatus: failedSubStatus,
      reason: failedReason.trim(),
      suggestedNextDate: suggestedNextDate || undefined,
    });
    setSubmitting(false);
    if (res.success) {
      setFailedModalOrder(null);
      setFailedReason('');
      notify('असफल डिलीवरी विवरण व अगली डिलीवरी तिथि अनुरोध दर्ज हो गया।');
    } else {
      setDeliveryError(res.error || 'Could not update failed status.');
    }
  };

  const handleSubmitDayClosing = async (e: React.FormEvent) => {
    e.preventDefault();
    setClosingSubmitting(true);
    const res = await submitDeliveryDayClosing({
      date: todayStr,
      depositStatus: closingDepositStatus,
      remarks: closingRemarks.trim() || undefined,
      notes: closingRemarks.trim() || undefined,
    });
    setClosingSubmitting(false);
    if (res.success) {
      setDayClosingOpen(false);
      setClosingRemarks('');
      notify('डे-क्लोजिंग रिपोर्ट Admin सत्यापन के लिए सबमिट हो गई!');
    } else {
      setDeliveryError(res.error || 'Day closing submit failed');
    }
  };

  const visibleOrders =
    activeTab === 'TODAY'
      ? grouped.today
      : activeTab === 'TOMORROW'
      ? grouped.tomorrow
      : activeTab === 'UPCOMING'
      ? grouped.upcoming
      : activeTab === 'UNASSIGNED'
      ? grouped.unassigned
      : activeTab === 'OUT_FOR_DELIVERY'
      ? grouped.outForDelivery
      : activeTab === 'PARTIALLY_DELIVERED'
      ? grouped.partiallyDelivered
      : activeTab === 'DELIVERED'
      ? grouped.delivered
      : grouped.failed;

  const tabs: { id: DeliveryFilterTab; label: string; count: number; adminOnly?: boolean; requiresDispatchSelection?: boolean }[] = [
    { id: 'TODAY', label: 'Active Today', count: grouped.today.length },
    { id: 'TOMORROW', label: "Tomorrow's", count: grouped.tomorrow.length },
    { id: 'UPCOMING', label: 'Upcoming', count: grouped.upcoming.length },
    { id: 'UNASSIGNED', label: 'Pending Assign', count: grouped.unassigned.length, adminOnly: true },
    { id: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', count: grouped.outForDelivery.length },
    { id: 'PARTIALLY_DELIVERED', label: 'Partial Delivery', count: grouped.partiallyDelivered.length },
    { id: 'DELIVERED', label: 'Delivered History', count: grouped.delivered.length },
    { id: 'FAILED', label: 'Failed / Returned', count: grouped.failed.length },
    { id: 'SELECT_SHOPS', label: 'Select Dispatch Shops', count: selectableOrders.length, requiresDispatchSelection: true },
    { id: 'MY_COLLECTION', label: 'My Payment Collection', count: myDeliveryCollections.length },
  ];

  const myExpenses = useMemo(
    () => staffExpenses.filter((e) => e.employeeId === currentUser.id || e.userId === currentUser.id),
    [staffExpenses, currentUser.id]
  );
  const todayExpenseTotal = useMemo(
    () =>
      myExpenses
        .filter((e) => (e.date || e.submittedAt?.slice(0, 10) || '') === todayStr && e.status !== 'DRAFT' && e.status !== 'REJECTED')
        .reduce((s, e) => s + e.amount, 0),
    [myExpenses, todayStr]
  );
  const pendingExpenseCount = useMemo(
    () => myExpenses.filter((e) => e.status === 'PENDING' || e.status === 'PENDING_APPROVAL' || e.status === 'REVISION_REQUIRED').length,
    [myExpenses]
  );

  const deliverySidebarMenus: SidebarMenuNode[] = useMemo(() => {
    const iconMap: Record<string, React.ReactNode> = {
      DB_DASHBOARD: <LayoutDashboard className="w-4 h-4" />,
      DB_DELIVERIES: <Truck className="w-4 h-4" />,
      DB_ACTIONS: <ShieldCheck className="w-4 h-4" />,
      DB_COLLECTION: <IndianRupee className="w-4 h-4" />,
      DB_EXPENSES: <WalletCards className="w-4 h-4" />,
      DB_HANDOVER: <PackageCheck className="w-4 h-4" />,
      DB_CLOSING: <ClipboardCheck className="w-4 h-4" />,
      DB_REPORTS: <BarChart3 className="w-4 h-4" />,
      DB_TEAM_CHAT: <MessageSquare className="w-4 h-4" />,
      DB_ACCOUNT: <UserCheck className="w-4 h-4" />,
    };
    return ROLE_MENU_REGISTRY.DELIVERY_BOY.map((m) => ({
      ...m,
      icon: iconMap[m.key],
      badgeCount:
        m.key === 'DB_DELIVERIES'
          ? activePending.length
          : m.key === 'DB_EXPENSES'
          ? pendingExpenseCount
          : m.key === 'DB_TEAM_CHAT'
          ? chatUnreadCount || undefined
          : undefined,
      subBadges: {
        DB_DEL_ASSIGNED: grouped.today.length,
        DB_DEL_TODAY: grouped.today.length,
        DB_DEL_PENDING: activePending.length,
        DB_DEL_COMPLETED: grouped.delivered.length,
        DB_DEL_FAILED: grouped.failed.length + grouped.partiallyDelivered.length,
        DB_ACT_OTP: grouped.outForDelivery.length,
        DB_ACT_EXCEPTIONS: grouped.failed.length + grouped.partiallyDelivered.length,
        DB_EXP_MY: pendingExpenseCount,
        DB_CLOSE_HISTORY: myRecentClosings.length,
      },
    }));
  }, [activePending.length, grouped.today.length, grouped.outForDelivery.length, grouped.delivered.length, grouped.failed.length, grouped.partiallyDelivered.length, pendingExpenseCount, myRecentClosings.length, chatUnreadCount]);

  const handleSelectMenu = (menuKey: string, subKey: string) => {
    setActiveMenuKey(menuKey);
    setActiveSubmenuKey(subKey);
    if (menuKey === 'DB_DELIVERIES') {
      if (subKey === 'DB_DEL_PENDING') setActiveTab('OUT_FOR_DELIVERY');
      else if (subKey === 'DB_DEL_COMPLETED') setActiveTab('DELIVERED');
      else if (subKey === 'DB_DEL_FAILED') setActiveTab('FAILED');
      else setActiveTab('TODAY');
    } else if (menuKey === 'DB_ACTIONS') {
      if (subKey === 'DB_ACT_EXCEPTIONS') setActiveTab('FAILED');
      else setActiveTab('OUT_FOR_DELIVERY');
    } else if (menuKey === 'DB_COLLECTION' || menuKey === 'DB_HANDOVER') {
      setActiveTab('MY_COLLECTION');
    }
  };

  const downloadCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const csv = [headers.join(','), ...rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <RoleSidebarLayout
      roleTitle="Delivery Rider"
      roleTitleHi="डिलीवरी बॉय डेस्क"
      menus={deliverySidebarMenus}
      activeMenuKey={activeMenuKey}
      activeSubmenuKey={activeSubmenuKey}
      onSelect={handleSelectMenu}
      headerActions={
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono text-xs tabular-nums">
          <span className="px-2.5 py-1 rounded-lg bg-[var(--erp-surface-2)] text-[var(--erp-text)] border border-[var(--erp-border)] font-semibold whitespace-nowrap">
            {currentUser.assignedVehicle || 'Tata Ace'}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[#13A89E]/12 text-[#0F8C84] dark:text-[#7EE6DE] border border-[#13A89E]/30 font-semibold whitespace-nowrap">
            ₹{totalCollectionAmount.toLocaleString('en-IN')}
          </span>
          <button
            type="button"
            onClick={() => handleSelectMenu('DB_CLOSING', 'DB_CLOSE_FORM')}
            className="px-3 py-1.5 rounded-lg bg-[#E5B86B] hover:bg-[#D9AC5F] text-[#142B3B] font-sans font-bold cursor-pointer whitespace-nowrap"
          >
            {language === 'hi' ? `डे क्लोज़िंग (${myRecentClosings.length})` : `Day Closing (${myRecentClosings.length})`}
          </button>
        </div>
      }
    >
      <div className="space-y-5 text-[var(--erp-text)] mi-animate-in">
      {stepNotice && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-[#21966F] dark:text-[#28B184] text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{stepNotice}</span>
        </div>
      )}

      {/* DASHBOARD VIEW — 9 KPI CARDS + START DELIVERY ROUTE */}
      {activeMenuKey === 'DB_DASHBOARD' && (() => {
        const preStartOrders = activePending.filter(
          (o) => o.status === 'DELIVERY_SCHEDULED' || o.status === 'BILLED_DISPATCHED'
        );
        const cashPendingHandoverAmt = myDeliveryCollections
          .filter(
            (c) =>
              c.verificationStatus !== 'REJECTED' &&
              c.verificationStatus !== 'REVERSED' &&
              c.method === 'CASH' &&
              (c.handoverStatus === 'PENDING' || !c.handoverStatus || c.handoverStatus === 'SUBMITTED')
          )
          .reduce((s, c) => s + c.amountCollected, 0);
        const onlineVerifiedAmt = myDeliveryCollections
          .filter(
            (c) =>
              c.verificationStatus === 'VERIFIED' &&
              ['UPI', 'GPAY', 'PHONEPE', 'PAYTM', 'NETBANKING', 'BANK_TRANSFER'].includes(c.method)
          )
          .reduce((s, c) => s + c.amountCollected, 0);
        const latestClosingStatus =
          myRecentClosings.find((d) => d.date === todayStr)?.closingStatus ||
          myRecentClosings.find((d) => d.date === todayStr)?.status ||
          'NOT_SUBMITTED';

        return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <SparkKpiCard
              tone="navy"
              title="Assigned Today"
              value={grouped.today.length}
              subtitle="आज की डिलीवरी"
              icon={<Truck className="w-4 h-4" />}
              onClick={() => { setActiveTab('TODAY'); handleSelectMenu('DB_DELIVERIES', 'DB_DEL_ASSIGNED'); }}
            />
            <SparkKpiCard
              tone="ocean"
              title="Out For Delivery"
              value={grouped.outForDelivery.length}
              subtitle="रवाना / ट्रांज़िट"
              icon={<Navigation className="w-4 h-4" />}
              onClick={() => { setActiveTab('OUT_FOR_DELIVERY'); handleSelectMenu('DB_DELIVERIES', 'DB_DEL_PENDING'); }}
            />
            <SparkKpiCard
              tone="teal"
              title="Delivered Today"
              value={grouped.deliveredToday.length}
              subtitle={`History: ${grouped.delivered.length}`}
              icon={<CheckCircle2 className="w-4 h-4" />}
              onClick={() => { setActiveTab('DELIVERED'); setActiveMenuKey('DB_ACTIONS'); }}
            />
            <SparkKpiCard
              tone="gold"
              title="Partial Deliveries"
              value={grouped.partiallyDelivered.length}
              subtitle="आंशिक डिलीवरी"
              icon={<PackageCheck className="w-4 h-4" />}
              onClick={() => { setActiveTab('PARTIALLY_DELIVERED'); setActiveMenuKey('DB_ACTIONS'); }}
            />
            <SparkKpiCard
              tone="surface"
              title="Pending Stops"
              value={preStartOrders.length}
              subtitle="रूट शुरू होना शेष"
              icon={<CalendarClock className="w-4 h-4" />}
              onClick={() => { setActiveTab('TODAY'); handleSelectMenu('DB_DELIVERIES', 'DB_DEL_ASSIGNED'); }}
            />
            <SparkKpiCard
              tone="gold"
              title="Failed / Returned"
              value={grouped.failed.length}
              subtitle="असफल / पुनः प्रयास"
              icon={<AlertTriangle className="w-4 h-4" />}
              onClick={() => { setActiveTab('FAILED'); setActiveMenuKey('DB_ACTIONS'); }}
            />
            <SparkKpiCard
              tone="surface"
              title="Cash (Pending Handover)"
              value={`₹${cashPendingHandoverAmt.toLocaleString('en-IN')}`}
              subtitle="काउंटर सत्यापन शेष"
              icon={<IndianRupee className="w-4 h-4" />}
              onClick={() => handleSelectMenu('DB_COLLECTION', 'DB_COL_ADD')}
            />
            <SparkKpiCard
              tone="teal"
              title="Online UPI Verified"
              value={`₹${onlineVerifiedAmt.toLocaleString('en-IN')}`}
              subtitle={`Exp: ₹${todayExpenseTotal.toLocaleString('en-IN')}`}
              icon={<QrCode className="w-4 h-4" />}
              onClick={() => handleSelectMenu('DB_COLLECTION', 'DB_COL_ADD')}
            />
            <SparkKpiCard
              tone="navy"
              title="Daily Closing Status"
              value={latestClosingStatus}
              subtitle={todayStr}
              icon={<ClipboardCheck className="w-4 h-4" />}
              onClick={() => handleSelectMenu('DB_CLOSING', 'DB_CLOSE_FORM')}
            />
          </div>

          {/* Pre-Start Duty Session + Sync Today Data + Start Delivery Route Action */}
          <div className="mi-card p-4 sm:p-5 border-2 border-[#13A89E]/40 bg-[#13A89E]/5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-2">
                    <Navigation className="w-4 h-4 text-[#13A89E]" />
                    <span>आज के आवंटित स्टॉप ({preStartOrders.length} Pre-Start · {grouped.outForDelivery.length} Out for Delivery)</span>
                  </h3>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                    daySession?.dutyStatus === 'ON_DUTY'
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : daySession?.dutyStatus === 'CLOSED'
                      ? 'bg-slate-500/20 text-[var(--erp-muted)]'
                      : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                  }`}>
                    {daySession?.dutyStatus === 'ON_DUTY'
                      ? `ON DUTY${daySession.dutyStartTime ? ` · ${new Date(daySession.dutyStartTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}`
                      : daySession?.dutyStatus === 'CLOSED'
                      ? 'DAY CLOSED'
                      : 'DUTY NOT STARTED'}
                  </span>
                </div>
                <p className="text-xs text-[var(--erp-muted)] mt-0.5">
                  ड्यूटी शुरू करें या दिन के बीच जोड़े गए नए स्टॉप सिंक करने के लिए Sync Today Data दबाएं।
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {daySession?.dutyStatus !== 'ON_DUTY' && !isTodayClosed && (
                  <button
                    type="button"
                    disabled={startDayLoading}
                    onClick={() => void handleStartDeliveryDay()}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs inline-flex items-center gap-1.5 min-h-[40px] cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{startDayLoading ? 'Starting...' : t(language, 'delivery.startDay')}</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={todaySyncLoading}
                  onClick={() => void handleSyncTodayData(false)}
                  className="mi-btn-outline px-3.5 py-2 text-xs inline-flex items-center gap-1.5 min-h-[40px]"
                >
                  <RefreshCw className={`w-4 h-4 text-[#13A89E] ${todaySyncLoading ? 'animate-spin' : ''}`} />
                  <span>{todaySyncLoading ? 'Syncing...' : t(language, 'delivery.syncTodayData')}</span>
                </button>
                {dispatchSelectionEnabled && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('SELECT_SHOPS');
                      setActiveMenuKey('DB_DELIVERIES');
                    }}
                    className="mi-btn-outline px-3.5 py-2 text-xs inline-flex items-center gap-1.5 min-h-[40px]"
                  >
                    <ListChecks className="w-4 h-4 text-[#13A89E]" />
                    <span>Select Dispatch Shops</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={startingRoute || preStartOrders.length === 0 || isTodayClosed}
                  onClick={async () => {
                    setStartingRoute(true);
                    const res = await startDeliveryRoute({
                      orderIds: preStartOrders.map((o) => o.id),
                      gpsLocation: liveGpsLoc || undefined,
                    });
                    setStartingRoute(false);
                    if (!res.success) setDeliveryError(res.error || 'Could not start route');
                    else notify(`${res.startedCount || preStartOrders.length} ऑर्डर्स अब Out for Delivery पर सक्रिय हैं!`);
                  }}
                  className="mi-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5 min-h-[40px] disabled:opacity-45"
                >
                  <Truck className="w-4 h-4" />
                  <span>{startingRoute ? 'Starting Route...' : `Start Delivery Route (${preStartOrders.length})`}</span>
                </button>
              </div>
            </div>
            {isTodayClosed && (
              <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/35 text-xs text-emerald-800 dark:text-emerald-300 font-semibold flex flex-wrap items-center justify-between gap-2">
                <span>
                  {t(language, 'delivery.closedTodaySummary')} ({daySession?.closedAt ? new Date(daySession.closedAt).toLocaleTimeString('en-IN') : todayStr})
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectMenu('DB_CLOSING', 'DB_CLOSE_HISTORY')}
                  className="underline font-bold cursor-pointer"
                >
                  {t(language, 'delivery.previousDayHistory')}
                </button>
              </div>
            )}
            {preStartOrders.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {[...preStartOrders]
                  .sort((a, b) => (a.deliverySequence ?? 9999) - (b.deliverySequence ?? 9999))
                  .slice(0, 6)
                  .map((ord) => (
                  <div key={ord.id} className="p-2.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] flex justify-between items-center text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-[var(--erp-text)] truncate flex items-center gap-1.5">
                        {ord.deliverySequence ? (
                          <span className="px-1.5 py-0.5 rounded bg-[#142B3B] text-white font-mono text-[10px]">
                            #{ord.deliverySequence}
                          </span>
                        ) : null}
                        <span className="truncate">{ord.retailerName}</span>
                      </div>
                      <div className="text-[11px] font-mono text-[var(--erp-muted)]">
                        {ord.orderNumber} · {ord.village} · {ord.totalNagCount || 1} Nag
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 font-bold text-[10px] shrink-0">
                      READY
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DutyGpsTrackerCard onLocationUpdate={(loc) => setLiveGpsLoc(loc)} />

          <div className="mi-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--erp-text)]">त्वरित रूट व खर्च एक्शन (Quick Actions)</h3>
              <p className="text-xs text-[var(--erp-muted)]">
                आज की डिलीवरी, पेमेंट संग्रह या रूट खर्च सीधे दर्ज करें · Pending Expense Approvals: {pendingExpenseCount}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <button
                type="button"
                onClick={() => handleSelectMenu('DB_DELIVERIES', 'DB_DEL_ASSIGNED')}
                className="mi-btn-primary px-3.5 py-2 text-xs"
              >
                Today Deliveries ({grouped.today.length})
              </button>
              <button
                type="button"
                onClick={() => handleSelectMenu('DB_COLLECTION', 'DB_COL_ADD')}
                className="mi-btn-outline px-3.5 py-2 text-xs"
              >
                Add Collection
              </button>
              <button
                type="button"
                onClick={() => handleSelectMenu('DB_EXPENSES', 'DB_EXP_SUBMIT')}
                className="mi-btn-secondary px-3.5 py-2 text-xs"
              >
                Add Route/Fuel Expense
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* ROUTE & ASSIGNED AREAS CARD IN DELIVERIES */}
      {activeMenuKey === 'DB_DELIVERIES' && (() => {
        const myAreas = areas.filter(
          (a) => a.assignedDeliveryBoyId === currentUser.id || (currentUser.assignedDeliveryAreaIds || []).includes(a.id)
        );
        return (
          <div className="mi-card p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <p className="font-bold text-[var(--erp-text)]">
                मेरा डिलीवरी रूट व क्षेत्र: {currentUser.assignedRoute || 'Primary Route'} ({currentUser.assignedVehicle || 'Delivery Van'})
              </p>
              <p className="text-[11px] text-[var(--erp-muted)]">
                Assigned Areas: {myAreas.length > 0 ? myAreas.map((a) => `${a.areaName} (${a.areaCode})`).join(', ') : 'Assigned via Dispatch Orders'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={todaySyncLoading}
                onClick={() => void handleSyncTodayData(false)}
                className="mi-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#13A89E] ${todaySyncLoading ? 'animate-spin' : ''}`} />
                <span>{t(language, 'delivery.syncTodayData')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectMenu('DB_CLOSING', 'DB_CLOSE_FORM')}
                className="mi-btn-primary px-3 py-1.5 text-xs whitespace-nowrap"
              >
                Open Daily Closing &amp; Collection Sheet
              </button>
            </div>
          </div>
        );
      })()}

      {/* SUB-FILTER TABS WHEN IN DELIVERIES OR ACTIONS */}
      {(activeMenuKey === 'DB_DELIVERIES' || activeMenuKey === 'DB_ACTIONS') && (
        <div className="flex flex-wrap gap-1.5 border-b border-[var(--erp-border)] pb-2 text-xs font-semibold">
          {tabs
            .filter((t) =>
              activeMenuKey === 'DB_ACTIONS'
                ? ['OUT_FOR_DELIVERY', 'PARTIALLY_DELIVERED', 'DELIVERED', 'FAILED'].includes(t.id)
                : ['TODAY', 'TOMORROW', 'UPCOMING', 'UNASSIGNED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED', 'SELECT_SHOPS'].includes(t.id)
            )
            .filter((t) => !t.adminOnly || isAdminRole(currentUser.role))
            .filter((t) => !t.requiresDispatchSelection || dispatchSelectionEnabled || isAdminRole(currentUser.role))
            .map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer transition font-mono tabular-nums ${
                  activeTab === t.id
                    ? 'bg-[var(--erp-primary)] text-white'
                    : 'bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)]'
                }`}
              >
                <span className="font-sans">{t.label}</span> ({t.count})
              </button>
            ))}
        </div>
      )}

      {/* EXPENSE MANAGEMENT */}
      {activeMenuKey === 'DB_EXPENSES' && (
        <ExpenseWorkspace
          key={activeSubmenuKey}
          initialTab={activeSubmenuKey === 'DB_EXP_SUBMIT' ? 'SUBMIT' : 'MY_EXPENSES'}
          allowedTabs={['SUBMIT', 'MY_EXPENSES']}
        />
      )}

      {/* STRUCTURED DAILY DELIVERY CLOSING & PRINTABLE STATEMENT (PARTS 5, 6 & 7) */}
      {activeMenuKey === 'DB_CLOSING' && (
        <div className="space-y-4">
          <StaffDailyClosingPanel role="DELIVERY_BOY" />
          <DailyDeliveryClosingWorkspace
            key={activeSubmenuKey}
            initialView={activeSubmenuKey === 'DB_CLOSE_HISTORY' ? 'HISTORY' : 'FORM'}
          />
        </div>
      )}

      {/* 6 DELIVERY BOY REPORTS */}
      {activeMenuKey === 'DB_REPORTS' && (
        <div className="space-y-4 text-xs">
          <div className="mi-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[var(--erp-text)]">डिलीवरी बॉय रिपोर्ट्स (6 Reports · CSV / Print)</h3>
                <p className="text-[var(--erp-muted)]">Assigned Deliveries, Outcome, Collection Mode, Cash Handover, Expenses & Reimbursements</p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="mi-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                {
                  title: '1. Assigned Delivery Report',
                  count: myOrders.length,
                  onExport: () =>
                    downloadCsv(
                      'delivery-assigned.csv',
                      ['OrderNo', 'Shopkeeper', 'Village', 'Status', 'ExpectedDate'],
                      myOrders.map((o) => [o.orderNumber, o.retailerName, o.village, o.status, o.expectedDeliveryDate || ''])
                    ),
                },
                {
                  title: '2. Delivered / Failed / Partial',
                  count: grouped.delivered.length + grouped.failed.length + grouped.partiallyDelivered.length,
                  onExport: () =>
                    downloadCsv(
                      'delivery-outcomes.csv',
                      ['OrderNo', 'Shopkeeper', 'Status', 'Reason', 'OTPVerified'],
                      [...grouped.delivered, ...grouped.failed, ...grouped.partiallyDelivered].map((o) => [
                        o.orderNumber,
                        o.retailerName,
                        o.status,
                        o.failedDeliveryReason || o.partialDeliveredReason || '',
                        o.deliveryOtpVerified ? 'YES' : 'NO',
                      ])
                    ),
                },
                {
                  title: '3. Payment Collection Mode-wise',
                  count: myDeliveryCollections.length,
                  onExport: () =>
                    downloadCsv(
                      'delivery-collections.csv',
                      ['Receipt', 'Shopkeeper', 'Mode', 'UTR', 'Amount', 'Status'],
                      myDeliveryCollections.map((c) => [
                        c.receiptNumber || c.id,
                        c.retailerName,
                        c.method,
                        c.utrRef || '',
                        c.amountCollected,
                        c.verificationStatus || 'PENDING',
                      ])
                    ),
                },
                {
                  title: '4. Cash Handover Report',
                  count: myHandoverRecords.length,
                  onExport: () =>
                    downloadCsv(
                      'delivery-handovers.csv',
                      ['HandoverNo', 'Date', 'Expected', 'Submitted', 'Status'],
                      myHandoverRecords.map((h) => [
                        h.handoverNumber,
                        h.handoverDate || h.date || '',
                        h.expectedCashAmount,
                        h.submittedCashAmount,
                        h.status,
                      ])
                    ),
                },
                {
                  title: '5. My Business Expense Report',
                  count: myExpenses.length,
                  onExport: () =>
                    downloadCsv(
                      'delivery-expenses.csv',
                      ['Date', 'Category', 'Description', 'Amount', 'Status'],
                      myExpenses.map((e) => [e.date || e.submittedAt?.slice(0, 10) || '', e.categoryLabel || e.category, e.description, e.amount, e.status])
                    ),
                },
                {
                  title: '6. Reimbursement Pending / Paid',
                  count: myExpenses.filter((e) => e.status === 'APPROVED' || e.status === 'PARTIALLY_APPROVED').length,
                  onExport: () =>
                    downloadCsv(
                      'delivery-reimbursements.csv',
                      ['Date', 'Description', 'Approved', 'Paid', 'Pending', 'ReimbStatus'],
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
              ].map((rep) => (
                <div key={rep.title} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-[var(--erp-text)]">{rep.title}</p>
                    <p className="text-[11px] font-mono tabular-nums text-[var(--erp-muted)]">{rep.count} records</p>
                  </div>
                  <button
                    type="button"
                    onClick={rep.onExport}
                    className="mi-btn-secondary px-2.5 py-1.5 inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" /> CSV
                  </button>
                </div>
              ))}
            </div>
          </div>
          <DeliveryDailyReportsPanel />
        </div>
      )}

      {/* MONIKA TEAM CHAT */}
      {activeMenuKey === 'DB_TEAM_CHAT' && <TeamChatModule />}

      {/* ACCOUNT CENTER */}
      {activeMenuKey === 'DB_ACCOUNT' && <AccountCenterPanel initialTab="PROFILE" />}

      {/* DELIVERED OR PARTIALLY DELIVERED LIST */}
      {(activeMenuKey === 'DB_DELIVERIES' || activeMenuKey === 'DB_ACTIONS' || activeMenuKey === 'DB_COLLECTION' || activeMenuKey === 'DB_HANDOVER') && (
      activeTab === 'DELIVERED' || activeTab === 'PARTIALLY_DELIVERED' ? (
        <div className="mi-card overflow-x-auto text-xs">
          {visibleOrders.length === 0 ? (
            <p className="text-center py-8 text-[var(--erp-muted)]">
              {activeTab === 'PARTIALLY_DELIVERED' ? 'कोई आंशिक डिलीवरी रिकॉर्ड नहीं' : 'कोई पूर्ण डिलीवरी नहीं'}
            </p>
          ) : (
            <div className="erp-table-wrap">
              <table className="mi-table w-full text-left">
                <thead>
                  <tr>
                    <th>बिल / ऑर्डर</th>
                    <th>दुकान व ग्राम</th>
                    <th>प्राप्तकर्ता (Receiver)</th>
                    <th className="text-right">पैकिंग / नग (Packages)</th>
                    <th className="text-right">प्रूफ / समय</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-[var(--erp-surface-2)]/60">
                      <td className="font-mono font-bold text-[var(--erp-text)]">
                        {order.busyInvoiceNumber || order.orderNumber}
                        {order.status === 'PARTIALLY_DELIVERED' && (
                          <span className="block text-[10px] font-sans text-[#E6A23C]">
                            Partial: {order.partialDeliveredReason || 'Items remaining'}
                          </span>
                        )}
                      </td>
                      <td>
                        <span className="font-semibold text-[var(--erp-text)]">{order.retailerName}</span>
                        <span className="text-[var(--erp-muted)] block">{order.village}</span>
                      </td>
                      <td className="text-[var(--erp-text)]">
                        {order.receiverName || '-'}
                        {order.deliveryOtpVerified && (
                          <span className="block text-[10px] font-bold text-[#21966F] dark:text-[#28B184]">OTP Verified</span>
                        )}
                      </td>
                      <td className="text-right font-mono font-bold tabular-nums text-[var(--erp-text)]">
                        {order.totalNagCount || order.packedBoxesCount || 1} नग
                      </td>
                      <td className="text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setProofViewerOrder(order)}
                          className="mi-btn-secondary px-2.5 py-1 inline-flex items-center gap-1"
                        >
                          <PackageCheck className="w-3 h-3" /> Proof
                        </button>
                        {order.status === 'PARTIALLY_DELIVERED' && (
                          <button
                            type="button"
                            onClick={() => startDeliveryWorkflow(order)}
                            className="px-2.5 py-1 rounded-lg bg-[#E5B86B] hover:bg-[#D9AC5F] text-[#142B3B] font-bold cursor-pointer"
                          >
                            Update POD
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : activeTab === 'FAILED' ? (
        <div className="mi-card p-4 space-y-2.5 text-xs">
          {visibleOrders.length === 0 ? (
            <p className="text-center py-8 text-[var(--erp-muted)]">कोई असफल डिलीवरी रिकॉर्ड नहीं</p>
          ) : (
            visibleOrders.map((order) => (
              <div
                key={order.id}
                className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <p className="font-bold text-[var(--erp-text)]">
                    {order.retailerName} ({order.orderNumber}) · {order.village}
                  </p>
                  <p className="text-[#D95757] font-semibold mt-0.5">
                    {order.deliverySubStatus ? `${order.deliverySubStatus.replace(/_/g, ' ')} · ` : ''}
                    कारण: {order.failedDeliveryReason || 'N/A'} · Exp: {order.expectedDeliveryDate || 'TBD'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setProofViewerOrder(order)}
                    className="mi-btn-outline px-3 py-1.5 text-xs"
                  >
                    History
                  </button>
                  <button
                    type="button"
                    onClick={() => startDeliveryWorkflow(order)}
                    className="mi-btn-primary px-3 py-1.5 text-xs"
                  >
                    पुनः प्रयास करें
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : activeTab === 'MY_COLLECTION' ? (() => {
        const activeCols = myDeliveryCollections.filter(
          (c) => c.verificationStatus !== 'REJECTED' && c.verificationStatus !== 'REVERSED'
        );
        const todayCash = activeCols
          .filter((c) => c.method === 'CASH' && (c.collectedAt || '').startsWith(todayStr))
          .reduce((s, c) => s + c.amountCollected, 0);
        const isDigital = (m: PaymentMode) =>
          ['UPI', 'GPAY', 'PHONEPE', 'PAYTM', 'NETBANKING', 'BANK_TRANSFER'].includes(m);
        const todayDigital = activeCols
          .filter((c) => isDigital(c.method) && (c.collectedAt || '').startsWith(todayStr))
          .reduce((s, c) => s + c.amountCollected, 0);
        const chequeSum = activeCols.filter((c) => c.method === 'CHEQUE').reduce((s, c) => s + c.amountCollected, 0);
        const unsettledCash = activeCols.filter(
          (c) => c.method === 'CASH' && (c.handoverStatus === 'PENDING' || !c.handoverStatus)
        );
        const pendingHandoverSum = activeCols
          .filter((c) => c.method === 'CASH' && (c.handoverStatus === 'PENDING' || !c.handoverStatus || c.handoverStatus === 'SUBMITTED'))
          .reduce((s, c) => s + c.amountCollected, 0);
        const verifiedSum = activeCols
          .filter((c) => c.verificationStatus === 'VERIFIED')
          .reduce((s, c) => s + c.amountCollected, 0);

        const effectiveDelCashIds = delSelectedCashIds ?? unsettledCash.map((c) => c.id);
        const expectedHandoverAmt = unsettledCash
          .filter((c) => effectiveDelCashIds.includes(c.id))
          .reduce((s, c) => s + c.amountCollected, 0);

        const collectionDisabled = currentUser.collectionEntryEnabled === false;

        return (
          <div className="space-y-4 text-xs">
            {collectionDisabled && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Admin द्वारा आपका Payment Collection अधिकार अस्थायी रूप से बंद है।</span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <SparkKpiCard tone="teal" title="Today Cash Collected" value={`₹${todayCash.toLocaleString('en-IN')}`} />
              <SparkKpiCard tone="ocean" title="Today Digital / UPI / Bank" value={`₹${todayDigital.toLocaleString('en-IN')}`} />
              <SparkKpiCard tone="gold" title="Cheque Collected" value={`₹${chequeSum.toLocaleString('en-IN')}`} />
              <SparkKpiCard tone="surface" title="Pending Cash Handover" value={`₹${pendingHandoverSum.toLocaleString('en-IN')}`} />
              <SparkKpiCard tone="navy" title="Office Verified Total" value={`₹${verifiedSum.toLocaleString('en-IN')}`} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Standalone Delivery Collection Form */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (delColAmount <= 0) {
                    setDeliveryError('कलेक्शन राशि ₹1 या अधिक दर्ज करें');
                    return;
                  }
                  if (['UPI', 'GPAY', 'PHONEPE_QR', 'PAYTM', 'BANK_TRANSFER'].includes(delColMode) && !delColUtr.trim()) {
                    setDeliveryError('डिजिटल/UPI भुगतान के लिए UTR / Reference अनिवार्य है');
                    return;
                  }
                  if (delColMode === 'CHEQUE' && (!delColChequeNo.trim() || !delColChequeBank.trim())) {
                    setDeliveryError('चेक नंबर व बैंक नाम अनिवार्य है');
                    return;
                  }
                  setDeliveryError(null);
                  setDelColSubmitting(true);
                  const res = await submitDeliveryCollection({
                    orderId: delColOrderId || undefined,
                    retailerId: delColRetailerId || undefined,
                    invoiceNumber: delColInvoiceNo.trim() || undefined,
                    amount: Number(delColAmount),
                    mode: delColMode,
                    utrRef: delColUtr.trim() || undefined,
                    chequeNumber: delColChequeNo.trim() || undefined,
                    chequeBank: delColChequeBank.trim() || undefined,
                    chequeDate: delColMode === 'CHEQUE' ? delColChequeDate : undefined,
                    proofUrl: delColProofUrl.trim() || undefined,
                    remarks: delColRemarks.trim() || undefined,
                  });
                  setDelColSubmitting(false);
                  if (!res.success) {
                    setDeliveryError(res.error || 'Delivery collection save failed');
                    return;
                  }
                  notify(`कलेक्शन रसीद ${res.entry?.receiptNumber || ''} सुरक्षित रिकॉर्ड हो गई!`);
                  setDelColAmount(0);
                  setDelColUtr('');
                  setDelColChequeNo('');
                  setDelColChequeBank('');
                  setDelColRemarks('');
                  setDelColProofUrl('');
                }}
                className="lg:col-span-7 mi-card p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-2">
                  <div>
                    <h2 className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-1.5">
                      <IndianRupee className="w-4 h-4 text-[#13A89E]" />
                      <span>My Payment Collection (डिलीवरी कलेक्शन प्रविष्टि)</span>
                    </h2>
                    <p className="text-[11px] text-[var(--erp-muted)]">
                      OTP सत्यापन से स्वतंत्र पेमेंट एंट्री · सबमिट के बाद Edit/Delete बंद (केवल Correction Request)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectMenu('DB_CLOSING', 'DB_CLOSE_FORM')}
                    className="px-3 py-1.5 rounded-lg bg-[#142B3B] text-white font-bold text-[11px] cursor-pointer"
                  >
                    Multi-Mode Split &amp; Credit Entry →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--erp-text)] mb-1">Assigned Order (Auto-fill)</label>
                    <select
                      value={delColOrderId}
                      onChange={(e) => {
                        const oid = e.target.value;
                        setDelColOrderId(oid);
                        const ord = myOrders.find((o) => o.id === oid);
                        if (ord) {
                          setDelColRetailerId(ord.retailerId);
                          setDelColInvoiceNo(ord.busyInvoiceNumber || ord.orderNumber);
                          setDelColAmount(ord.collectionTargetAmount || 0);
                        }
                      }}
                      className="mi-input w-full"
                    >
                      <option value="">-- Direct Shopkeeper Collection / Optional Order --</option>
                      {myOrders.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.busyInvoiceNumber || o.orderNumber} · {o.retailerName}
                          {o.collectionTargetAmount ? ` (Target ₹${o.collectionTargetAmount.toLocaleString('en-IN')})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--erp-text)] mb-1">Shopkeeper *</label>
                    <select
                      required
                      value={delColRetailerId || retailers[0]?.id || ''}
                      onChange={(e) => setDelColRetailerId(e.target.value)}
                      className="mi-input w-full font-semibold"
                    >
                      {retailers.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.shopName} · {r.village}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--erp-text)] mb-1">Invoice Number</label>
                    <input
                      type="text"
                      value={delColInvoiceNo}
                      onChange={(e) => setDelColInvoiceNo(e.target.value)}
                      placeholder="BUSY-INV-..."
                      className="mi-input w-full font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--erp-text)] mb-1">Collection Amount (₹) *</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={delColAmount || ''}
                      onChange={(e) => setDelColAmount(Number(e.target.value) || 0)}
                      className="mi-input w-full font-mono font-bold text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[var(--erp-text)] mb-1">Payment Mode *</label>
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
                        onClick={() => setDelColMode(m.id)}
                        className={`py-1.5 px-2 rounded-lg border font-bold text-[11px] cursor-pointer ${
                          delColMode === m.id
                            ? 'bg-[#142B3B] text-white border-[#13A89E]'
                            : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border-[var(--erp-border)]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {['UPI', 'GPAY', 'PHONEPE_QR', 'PAYTM', 'BANK_TRANSFER'].includes(delColMode) && (
                  <div>
                    <label className="block font-semibold text-[#13A89E] mb-1">UTR / Transaction Reference *</label>
                    <input
                      type="text"
                      required
                      value={delColUtr}
                      onChange={(e) => setDelColUtr(e.target.value)}
                      placeholder="UTR Reference (Unique)"
                      className="mi-input w-full font-mono font-bold"
                    />
                  </div>
                )}

                {delColMode === 'CHEQUE' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30">
                    <input
                      type="text"
                      required
                      placeholder="Cheque No *"
                      value={delColChequeNo}
                      onChange={(e) => setDelColChequeNo(e.target.value)}
                      className="mi-input font-mono"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Bank Name *"
                      value={delColChequeBank}
                      onChange={(e) => setDelColChequeBank(e.target.value)}
                      className="mi-input"
                    />
                    <input
                      type="date"
                      required
                      value={delColChequeDate}
                      onChange={(e) => setDelColChequeDate(e.target.value)}
                      className="mi-input"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Remarks / Part Payment Note..."
                    value={delColRemarks}
                    onChange={(e) => setDelColRemarks(e.target.value)}
                    className="mi-input"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Proof Photo URL (Optional)"
                      value={delColProofUrl}
                      onChange={(e) => setDelColProofUrl(e.target.value)}
                      className="mi-input flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => setDelColProofModalOpen(true)}
                      className="mi-btn-outline px-3 py-2"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {deliveryError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-[#D95757] font-semibold">
                    {deliveryError}
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={delColSubmitting || collectionDisabled}
                    className="mi-btn-primary px-4 py-2 text-xs"
                  >
                    {delColSubmitting ? 'Recording...' : 'Record Payment Collection'}
                  </button>
                </div>
              </form>

              {/* Delivery Boy Cash Handover Box (CASH ONLY) */}
              <div className="lg:col-span-5 mi-card p-4 space-y-3">
                <div className="border-b border-[var(--erp-border)] pb-2">
                  <h2 className="font-bold text-sm text-[var(--erp-text)]">ऑफिस कैश हैंडओवर (Cash Only)</h2>
                  <p className="text-[11px] text-[var(--erp-muted)]">केवल नकद (Cash) रसीदें ऑफिस में जमा करें (Digital शामिल नहीं होगा)</p>
                </div>

                {unsettledCash.length === 0 ? (
                  <p className="text-center py-4 text-[var(--erp-muted)] bg-[var(--erp-surface-2)] rounded-xl border border-dashed border-[var(--erp-border)]">
                    कोई लंबित कैश हैंडओवर शेष नहीं है।
                  </p>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (effectiveDelCashIds.length === 0) return;
                      const amt = delHandoverOverride.trim()
                        ? Number(delHandoverOverride)
                        : expectedHandoverAmt;
                      setDelHandoverSubmitting(true);
                      const res = await submitCashHandover({
                        collectionEntryIds: effectiveDelCashIds,
                        submittedCashAmount: amt,
                        handoverDate: delHandoverDate,
                        remarks: delHandoverRemarks.trim() || undefined,
                        employeeRole: 'DELIVERY_BOY',
                      });
                      setDelHandoverSubmitting(false);
                      if (!res.success) {
                        setDeliveryError(res.error || 'Cash handover failed');
                        return;
                      }
                      notify(`कैश हैंडओवर ${res.handover?.handoverNumber || ''} सबमिट हो गया!`);
                      setDelSelectedCashIds(null);
                      setDelHandoverOverride('');
                      setDelHandoverRemarks('');
                    }}
                    className="space-y-2.5"
                  >
                    <div className="max-h-36 overflow-y-auto space-y-1 border border-[var(--erp-border)] rounded-xl p-2 bg-[var(--erp-surface-2)]">
                      {unsettledCash.map((c) => {
                        const checked = effectiveDelCashIds.includes(c.id);
                        return (
                          <label key={c.id} className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] cursor-pointer">
                            <span className="flex items-center gap-1.5 truncate">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const base = delSelectedCashIds ?? unsettledCash.map((x) => x.id);
                                  setDelSelectedCashIds(
                                    e.target.checked ? [...base, c.id] : base.filter((id) => id !== c.id)
                                  );
                                }}
                              />
                              <span className="truncate font-semibold">{c.receiptNumber} · {c.retailerName}</span>
                            </span>
                            <span className="font-mono font-bold text-[#21966F] dark:text-[#28B184] shrink-0 tabular-nums">₹{c.amountCollected.toLocaleString('en-IN')}</span>
                          </label>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-semibold text-[var(--erp-text)] mb-1">
                          Cash (Exp ₹{expectedHandoverAmt.toLocaleString('en-IN')})
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={delHandoverOverride === '' ? expectedHandoverAmt : delHandoverOverride}
                          onChange={(e) => setDelHandoverOverride(e.target.value)}
                          className="mi-input w-full font-mono font-bold tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[var(--erp-text)] mb-1">Handover Date</label>
                        <input
                          type="date"
                          value={delHandoverDate}
                          onChange={(e) => setDelHandoverDate(e.target.value)}
                          className="mi-input w-full"
                        />
                      </div>
                    </div>

                    <input
                      type="text"
                      value={delHandoverRemarks}
                      onChange={(e) => setDelHandoverRemarks(e.target.value)}
                      placeholder="Handover note..."
                      className="mi-input w-full"
                    />

                    <button
                      type="submit"
                      disabled={delHandoverSubmitting}
                      className="mi-btn-secondary w-full py-2 text-xs"
                    >
                      {delHandoverSubmitting ? 'Submitting...' : `Submit Cash Handover (${effectiveDelCashIds.length})`}
                    </button>
                  </form>
                )}

                {myHandoverRecords.length > 0 && (
                  <div className="pt-2 border-t border-[var(--erp-border)] space-y-1 max-h-40 overflow-y-auto">
                    {myHandoverRecords.map((h) => (
                      <div key={h.id} className="p-2 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex justify-between items-center gap-2">
                        <div>
                          <div className="font-mono font-bold">{h.handoverNumber} · {h.date || h.handoverDate}</div>
                          <div className="text-[10px] text-[var(--erp-muted)]">Sub: ₹{h.submittedCashAmount}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-[#E5B86B]/25 text-[#C89B4D] dark:text-[#E5B86B] font-bold text-[10px]">{h.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Immutable Delivery Collection History */}
            <div className="mi-card p-4 space-y-3">
              <h3 className="font-bold text-sm text-[var(--erp-text)]">
                कलेक्शन इतिहास (Immutable Ledger — {myDeliveryCollections.length})
              </h3>
              {myDeliveryCollections.length === 0 ? (
                <p className="text-center py-6 text-[var(--erp-muted)]">कोई कलेक्शन रिकॉर्ड नहीं है।</p>
              ) : (
                <>
                  <div className="md:hidden space-y-2.5">
                    {myDeliveryCollections.map((d) => (
                      <div key={d.id} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/70 p-3 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono font-bold text-[var(--erp-text)]">{d.receiptNumber || d.id}</div>
                            <div className="font-bold text-[var(--erp-text)]">{d.retailerName}</div>
                            <div className="text-[11px] text-[var(--erp-muted)]">{d.busyInvoiceNumber || d.orderNumber} · {d.method}</div>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <div className="font-black text-[#21966F] dark:text-[#28B184] text-sm">₹{d.amountCollected.toLocaleString('en-IN')}</div>
                            <span className="inline-block px-2 py-0.5 rounded bg-[var(--erp-surface)] border border-[var(--erp-border)] font-bold text-[10px]">
                              {d.verificationStatus || 'PENDING'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--erp-border)]">
                          <span className="text-[10px] font-mono text-[var(--erp-muted)]">{new Date(d.collectedAt).toLocaleDateString('en-IN')}</span>
                          {d.verificationStatus !== 'REVERSED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setDelCorrTarget(d);
                                setDelCorrField('amount');
                                setDelCorrValue(String(d.amountCollected));
                                setDelCorrReason('');
                              }}
                              className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#E5B86B]/50 bg-[#E5B86B]/20 text-[var(--erp-text)] font-bold text-[11px] cursor-pointer"
                            >
                              Request Correction
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="hidden md:block erp-table-wrap">
                    <table className="mi-table w-full text-left">
                    <thead className="text-[11px]">
                      <tr>
                        <th>Receipt / Time</th>
                        <th>Shop & Order</th>
                        <th>Mode / Ref</th>
                        <th className="text-right">Amount</th>
                        <th>Status / Handover</th>
                        <th className="text-right">Correction</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myDeliveryCollections.map((d) => (
                        <tr key={d.id} className="hover:bg-[var(--erp-surface-2)]/60">
                          <td className="font-mono">
                            <div className="font-bold">{d.receiptNumber || d.id}</div>
                            <div className="text-[10px] text-[var(--erp-muted)]">{new Date(d.collectedAt).toLocaleString()}</div>
                          </td>
                          <td>
                            <div className="font-bold">{d.retailerName}</div>
                            <div className="text-[10px] text-[var(--erp-muted)]">{d.busyInvoiceNumber || d.orderNumber}</div>
                          </td>
                          <td>
                            <span className="font-bold">{d.method}</span>
                            {d.utrRef && <div className="font-mono text-[10px] text-[#13A89E]">UTR: {d.utrRef}</div>}
                            {d.chequeNumber && <div className="font-mono text-[10px] text-[#E6A23C]">Chq: {d.chequeNumber}</div>}
                          </td>
                          <td className="text-right font-mono font-bold text-[#21966F] dark:text-[#28B184] tabular-nums">
                            ₹{d.amountCollected.toLocaleString('en-IN')}
                          </td>
                          <td>
                            <span className="px-2 py-0.5 rounded bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-bold text-[10px]">
                              {d.verificationStatus || 'PENDING_VERIFICATION'}
                            </span>
                            {d.method === 'CASH' && (
                              <div className="text-[10px] text-[var(--erp-muted)]">Handover: {d.handoverStatus || 'PENDING'}</div>
                            )}
                          </td>
                          <td className="text-right">
                            {d.verificationStatus !== 'REVERSED' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDelCorrTarget(d);
                                  setDelCorrField('amount');
                                  setDelCorrValue(String(d.amountCollected));
                                  setDelCorrReason('');
                                }}
                                className="px-2.5 py-1 rounded-lg border border-[#E5B86B]/50 bg-[#E5B86B]/20 text-[var(--erp-text)] font-bold text-[11px] cursor-pointer"
                              >
                                Request Correction
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </>
              )}

              {myDeliveryCorrections.length > 0 && (
                <div className="pt-2 border-t border-[var(--erp-border)] space-y-1">
                  {myDeliveryCorrections.map((cr) => (
                    <div key={cr.id} className="p-2 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex justify-between">
                      <span>{cr.receiptNumber || cr.collectionEntryId} · {cr.fieldName}: {cr.originalValue} → <strong>{cr.newValue}</strong></span>
                      <span className="font-bold text-[#13A89E]">{cr.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })() : activeTab === 'SELECT_SHOPS' ? (
        <div className="space-y-4 text-xs">
          <div className="mi-card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-2">
                  <ListChecks className="w-4 h-4 text-[#13A89E]" />
                  <span>डिस्पैच के लिए तैयार दुकानें चुनें (Optional Dispatch Selection)</span>
                </h3>
                <p className="text-[11px] text-[var(--erp-muted)]">
                  केवल Billed & Packed ऑर्डर ही यहां दिखेंगे। आपका चयन Biller अनुमोदन के बाद ही Assign होगा।
                </p>
              </div>
              <button
                type="button"
                onClick={() => { void loadSelectableDispatch(); }}
                disabled={selectableLoading}
                className="mi-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${selectableLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {!dispatchSelectionEnabled && !isAdminRole(currentUser.role) ? (
              <div className="p-4 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-semibold">
                Admin द्वारा Delivery Boy Dispatch Shop Selection वर्तमान में बंद है।
              </div>
            ) : selectableLoading ? (
              <div className="py-8 text-center text-[var(--erp-muted)]">तैयार ऑर्डर्स लोड हो रहे हैं...</div>
            ) : selectableOrders.length === 0 ? (
              <div className="py-8 text-center text-[var(--erp-muted)]">
                वर्तमान में अनअसाइंड Billed & Packed ऑर्डर उपलब्ध नहीं हैं।
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {selectableOrders.map((ord) => {
                    const checked = selectedShopOrderIds.includes(ord.id);
                    return (
                      <label
                        key={ord.id}
                        className={`p-3 rounded-xl border cursor-pointer flex items-start gap-2.5 transition ${
                          checked
                            ? 'border-[#13A89E] bg-[#13A89E]/10'
                            : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)]/70'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedShopOrderIds((prev) =>
                              prev.includes(ord.id) ? prev.filter((x) => x !== ord.id) : [...prev, ord.id]
                            )
                          }
                          className="mt-0.5 w-4 h-4 rounded"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-[var(--erp-text)] truncate">{ord.retailerName}</span>
                            <span className="font-mono font-bold text-[#13A89E] shrink-0">
                              {ord.totalNagCount || 1} Nag
                            </span>
                          </div>
                          <div className="text-[11px] text-[var(--erp-muted)] font-mono">
                            {ord.busyInvoiceNumber || ord.orderNumber} · {ord.village}
                          </div>
                          <div className="text-[10px] text-[var(--erp-muted)] mt-0.5">
                            C:{ord.cartons ?? 0} · T:{ord.thailas ?? 0} · K:{ord.kattas ?? 0} · L:{ord.loose ?? 0} · Packed by: {ord.packedBy || 'Staff'}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--erp-border)]">
                  <input
                    type="text"
                    value={selectionNote}
                    onChange={(e) => setSelectionNote(e.target.value)}
                    placeholder="रूट / वाहन टिप्पणी (Note for Biller, optional)"
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                  <button
                    type="button"
                    disabled={selectionBusy || selectedShopOrderIds.length === 0}
                    onClick={async () => {
                      setSelectionBusy(true);
                      const r = await requestDispatchSelection({
                        orderIds: selectedShopOrderIds,
                        remarks: selectionNote.trim() || undefined,
                      });
                      setSelectionBusy(false);
                      if (!r.success) {
                        setDeliveryError(r.error || 'Dispatch selection request failed');
                      } else {
                        setSelectedShopOrderIds([]);
                        setSelectionNote('');
                        notify('डिस्पैच अनुरोध Biller को अनुमोदन के लिए भेज दिया गया है।');
                        void loadSelectableDispatch();
                      }
                    }}
                    className="mi-btn-primary px-4 py-2 text-xs disabled:opacity-45"
                  >
                    {selectionBusy ? 'Sending...' : `Request Biller Approval (${selectedShopOrderIds.length})`}
                  </button>
                </div>
              </>
            )}
          </div>

          {dispatchSelectionRequests.length > 0 && (
            <div className="mi-card p-4 space-y-2">
              <h4 className="font-bold text-xs text-[var(--erp-text)]">
                मेरे डिस्पैच चयन अनुरोध ({dispatchSelectionRequests.length})
              </h4>
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {dispatchSelectionRequests.map((reqItem) => (
                  <div
                    key={reqItem.id}
                    className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-[var(--erp-text)]">
                        {reqItem.orderIds.length} ऑर्डर · {reqItem.deliveryBoyName}
                      </div>
                      <div className="text-[11px] text-[var(--erp-muted)]">
                        {reqItem.remarks || 'No note'} · {new Date(reqItem.requestedAt).toLocaleString('en-IN')}
                        {reqItem.reviewReason ? ` · ${reqItem.reviewReason}` : ''}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        reqItem.status === 'APPROVED'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : reqItem.status === 'REJECTED'
                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {reqItem.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : visibleOrders.length === 0 ? (
        <div className="mi-card border-dashed p-10 text-center text-[var(--erp-muted)] text-xs">
          <CheckCircle2 className="w-8 h-8 text-[#21966F] mx-auto mb-2" />
          <p className="font-semibold text-sm text-[var(--erp-text)]">इस श्रेणी में कोई डिलीवरी निर्धारित नहीं है</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleOrders.map((order) => {
            const isStarted = order.status === 'OUT_FOR_DELIVERY';
            const reachedDone = Boolean(order.shopReachedAt);
            const hasCorrectionHold =
              order.status === 'PACKING_CORRECTION_PENDING' || order.postBillCorrectionPending;

            return (
              <div
                key={order.id}
                className="mi-card p-4 flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5 text-xs">
                    <span className="font-mono font-bold text-[var(--erp-text)] flex items-center gap-1.5">
                      {order.deliverySequence ? (
                        <span className="px-2 py-0.5 rounded bg-[#142B3B] text-white font-mono font-bold text-[10px]">
                          Stop #{order.deliverySequence}
                        </span>
                      ) : null}
                      <span>{order.busyInvoiceNumber || 'PENDING BILL'} · {order.orderNumber}</span>
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#13A89E] flex items-center gap-1">
                      <CalendarClock className="w-3.5 h-3.5" />
                      Exp: {order.expectedDeliveryDate || 'TBD'}
                    </span>
                  </div>

                  {hasCorrectionHold && (
                    <div className="mb-2 p-2 rounded-lg bg-amber-500/15 border border-amber-500/30 text-[var(--erp-text)] text-[11px] font-semibold">
                      पोस्ट-बिल पैकिंग सुधार पेंडिंग है — डिस्पैच से पहले Biller पुष्टि की प्रतीक्षा करें।
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm font-bold text-[var(--erp-text)]">{order.retailerName}</h3>
                      {order.assignedAt && order.assignedAt.startsWith(todayStr) && daySession?.dutyStartTime && order.assignedAt > daySession.dutyStartTime && (
                        <span className="px-2 py-0.5 rounded bg-[#13A89E]/20 text-[#0F8C84] dark:text-[#7EE6DE] font-bold text-[10px]">
                          New Mid-Day Stop{order.assignedByName ? ` · by ${order.assignedByName}` : ''}
                        </span>
                      )}
                    </div>
                    {order.deliveryPriority && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                          order.deliveryPriority === 'URGENT'
                            ? 'bg-rose-500/15 border-rose-500/30 text-[#D95757]'
                            : 'bg-[var(--erp-surface-2)] border-[var(--erp-border)] text-[var(--erp-muted)]'
                        }`}
                      >
                        {order.deliveryPriority}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--erp-muted)] flex flex-wrap items-center gap-1.5 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[#D95757] shrink-0" />
                    <span>
                      {(() => {
                        const r = retailers.find((ret) => ret.id === order.retailerId);
                        return r?.address ? `${r.address}, ${order.village}` : order.village;
                      })()}
                    </span>
                    <span>·</span>
                    <a
                      href={`tel:${order.retailerPhone}`}
                      className="text-[#13A89E] font-mono font-bold inline-flex items-center gap-1"
                    >
                      <Phone className="w-3 h-3" /> {order.retailerPhone}
                    </a>
                    <span>·</span>
                    <a
                      href={(() => {
                        const r = retailers.find((ret) => ret.id === order.retailerId);
                        const dest = r?.lat && r?.lng ? `${r.lat},${r.lng}` : `${order.retailerName} ${r?.address || ''} ${order.village}`;
                        return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
                      })()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#21966F] dark:text-[#28B184] font-semibold inline-flex items-center gap-1 hover:underline py-1"
                    >
                      <Navigation className="w-3.5 h-3.5" /> Directions
                    </a>
                  </p>

                  {order.deliveryOnHold && (
                    <div className="mt-2 p-2 rounded-lg bg-rose-500/15 border border-rose-500/30 text-[#D95757] text-[11px] font-semibold">
                      Delivery On Hold: {order.deliveryHoldReason || 'Admin Hold — संपर्क करें'}
                    </div>
                  )}

                  <div className="mt-2.5 p-3 bg-[var(--erp-surface-2)] rounded-xl border border-[var(--erp-border)] text-xs space-y-1 font-mono tabular-nums">
                    <div className="flex justify-between font-sans text-[var(--erp-muted)] gap-2 flex-wrap">
                      <span>पैकिंग / कुल पैकेज:</span>
                      <span className="font-bold text-[var(--erp-text)]">
                        {order.totalNagCount || order.packedBoxesCount || 1} Pkg (
                        {order.cartonPackageCount ?? order.packedBoxesCount ?? 0} Carton ·{' '}
                        {order.thailaPackageCount ?? order.packedTheliCount ?? 0} Thaila ·{' '}
                        {order.kattaPackageCount ?? order.packedKattaCount ?? 0} Katta ·{' '}
                        {order.loosePackageCount ?? order.otherPackageCount ?? 0} Loose)
                      </span>
                    </div>
                    {order.activePackingRefNumber && (
                      <div className="flex justify-between font-sans text-[var(--erp-muted)]">
                        <span>Packing Ref #:</span>
                        <span className="font-mono font-bold text-[#13A89E]">{order.activePackingRefNumber}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-sans text-[var(--erp-muted)]">
                      <span>पैकर / मोड:</span>
                      <span className="text-[var(--erp-text)]">
                        {order.workflowMode === 'DIRECT_SELF_PACKING'
                          ? `Biller Self-Pack (${order.selfPackingByName || order.billerName})`
                          : order.packerName || 'Warehouse'}
                      </span>
                    </div>
                    <div className="flex justify-between font-sans text-[var(--erp-muted)]">
                      <span>BUSY बिल संदर्भ (Ref Only):</span>
                      <span className="font-bold text-[#13A89E] text-sm font-mono">
                        {order.busyInvoiceNumber || 'Ref PDF'}
                      </span>
                    </div>
                    {order.collectionInstruction && (
                      <div className="flex justify-between font-sans text-[var(--erp-text)] pt-1 border-t border-[var(--erp-border)]">
                        <span>कलेक्शन निर्देश:</span>
                        <span className="font-bold text-[#C89B4D] dark:text-[#E5B86B]">
                          {order.collectionInstruction === 'COLLECT_SPECIFIC_AMOUNT'
                            ? `निर्धारित राशि लें: ₹${(order.collectionTargetAmount || 0).toLocaleString('en-IN')}`
                            : order.collectionInstruction === 'NO_COLLECTION_CREDIT'
                            ? 'कोई वसूली नहीं (Credit Order)'
                            : order.collectionInstruction === 'COLLECT_FULL'
                            ? `पूरा बिल वसूलें${order.collectionTargetAmount ? ` (₹${order.collectionTargetAmount.toLocaleString('en-IN')})` : ''}`
                            : order.collectionInstruction.replace(/_/g, ' ')}
                        </span>
                      </div>
                    )}
                    {(order.collectionInstructionNote || order.deliveryRemarks || order.deliveryNotes) && (
                      <p className="text-[11px] font-sans text-[#E6A23C] pt-1 border-t border-[var(--erp-border)]">
                        नोट: {order.collectionInstructionNote || order.deliveryRemarks || order.deliveryNotes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Delivery Execution Controls */}
                <div className="space-y-2 pt-2 border-t border-[var(--erp-border)] text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleStartDelivery(order)}
                      disabled={isStarted}
                      className={`py-2 rounded-xl font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        isStarted
                          ? 'bg-emerald-500/15 text-[#21966F] dark:text-[#28B184] border border-emerald-500/30'
                          : 'mi-btn-secondary'
                      }`}
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>{isStarted ? '1. रवाना हो चुके' : '1. Delivery Start'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleShopReached(order)}
                      disabled={reachedDone}
                      className={`py-2 rounded-xl font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        reachedDone
                          ? 'bg-emerald-500/15 text-[#21966F] dark:text-[#28B184] border border-emerald-500/30'
                          : 'mi-btn-outline'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{reachedDone ? '2. दुकान पर पहुंचे' : '2. Shop Reached'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {canViewBusyPdf && (
                      <button
                        type="button"
                        onClick={() => setViewingInvoiceOrder(order)}
                        className="mi-btn-outline px-3 py-2 flex items-center gap-1"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>BUSY PDF</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => startDeliveryWorkflow(order)}
                      className="mi-btn-primary flex-1 py-2 flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Delivery Proof व पूर्ण</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openOrderDiscussion(order.id)}
                      className="px-3 py-2 rounded-xl bg-[#13A89E]/15 hover:bg-[#13A89E]/25 text-[#0F8C84] dark:text-[#7EE6DE] border border-[#13A89E]/30 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Discuss</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setFailedModalOrder(order);
                        setFailedSubStatus('SHOP_CLOSED');
                        setFailedReason('');
                      }}
                      className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-[#D95757] border border-rose-500/30 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>असफल</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )
      )}

      {/* COMPLETE / PARTIAL DELIVERY PROOF MODAL */}
      {activeDeliveryOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/80 backdrop-blur-[2px] p-4 overflow-y-auto">
          <div className="w-full max-w-2xl my-6 mi-card overflow-hidden flex flex-col max-h-[92vh]">
            <div className="p-4 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between border-b border-white/10">
              <div>
                <h3 className="font-bold text-sm text-white">
                  Delivery Proof व पुष्टि: {activeDeliveryOrder.retailerName}
                </h3>
                <p className="text-xs text-[#C8D8E2]">
                  बिल सं: {activeDeliveryOrder.busyInvoiceNumber || activeDeliveryOrder.orderNumber} ·{' '}
                  {activeDeliveryOrder.village}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveDeliveryOrder(null)}
                className="text-[#C8D8E2] hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmDelivered} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              {/* Outcome Switch */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDeliveryOutcome('DELIVERED')}
                  className={`py-2 px-3 rounded-xl font-bold border cursor-pointer ${
                    deliveryOutcome === 'DELIVERED'
                      ? 'bg-[#13A89E] text-white border-[#13A89E]'
                      : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border-[var(--erp-border)]'
                  }`}
                >
                  Full Delivery (पूर्ण डिलीवरी)
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryOutcome('PARTIALLY_DELIVERED')}
                  className={`py-2 px-3 rounded-xl font-bold border cursor-pointer ${
                    deliveryOutcome === 'PARTIALLY_DELIVERED'
                      ? 'bg-[#E5B86B] text-[#142B3B] border-[#E5B86B]'
                      : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border-[var(--erp-border)]'
                  }`}
                >
                  Partial Delivery (आंशिक डिलीवरी)
                </button>
              </div>

              {/* Packing Summary Header (Zero Cost/Margin Exposure) */}
              <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[var(--erp-text)]">Packing Summary Verification</span>
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        activeDeliveryOrder.workflowMode === 'DIRECT_SELF_PACKING'
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          : 'bg-teal-500/15 text-teal-800 dark:text-teal-300'
                      }`}
                    >
                      {activeDeliveryOrder.workflowMode === 'DIRECT_SELF_PACKING'
                        ? `Self-Pack: ${activeDeliveryOrder.selfPackingByName || activeDeliveryOrder.billerName || 'Biller'}`
                        : `Warehouse Packer: ${activeDeliveryOrder.packerName || 'Warehouse'}`}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-[var(--erp-text)] tabular-nums">
                    Total {activeDeliveryOrder.totalNagCount || activeDeliveryOrder.packedBoxesCount || 1} Pkg
                    ({activeDeliveryOrder.cartonPackageCount ?? activeDeliveryOrder.packedBoxesCount ?? 0} Carton ·{' '}
                    {activeDeliveryOrder.thailaPackageCount ?? activeDeliveryOrder.packedTheliCount ?? 0} Thaila ·{' '}
                    {activeDeliveryOrder.kattaPackageCount ?? activeDeliveryOrder.packedKattaCount ?? 0} Katta ·{' '}
                    {activeDeliveryOrder.loosePackageCount ?? activeDeliveryOrder.otherPackageCount ?? 0} Loose)
                  </span>
                </div>
                {(activeDeliveryOrder.packingCompletedAt || activeDeliveryOrder.packedAt || activeDeliveryOrder.packingNotes || activeDeliveryOrder.selfPackingRemarks) && (
                  <div className="text-[11px] text-[var(--erp-muted)]">
                    Packed At: {new Date(activeDeliveryOrder.packingCompletedAt || activeDeliveryOrder.packedAt || activeDeliveryOrder.createdAt).toLocaleString('en-IN')}
                    {(activeDeliveryOrder.packingNotes || activeDeliveryOrder.selfPackingRemarks) && (
                      <> · Remarks: <strong>{activeDeliveryOrder.packingNotes || activeDeliveryOrder.selfPackingRemarks}</strong></>
                    )}
                  </div>
                )}
                {activeDeliveryOrder.items.length > 0 && (
                  <div className="max-h-28 overflow-y-auto divide-y divide-[var(--erp-border)] rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] px-2.5 text-[11px]">
                    {activeDeliveryOrder.items.map((it) => (
                      <div key={it.productId} className="py-1 flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--erp-text)] truncate">
                          {it.productName} {it.packerNotes ? `(${it.packerNotes})` : ''}
                        </span>
                        <span className="font-mono font-bold shrink-0">
                          {it.packedQuantity ?? it.quantity} {it.unit || 'Pcs'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <label className="flex items-center gap-2 font-semibold text-[var(--erp-text)] cursor-pointer pt-1 border-t border-[var(--erp-border)]">
                  <input
                    type="checkbox"
                    checked={packageVerified}
                    onChange={(e) => setPackageVerified(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span>
                    मैंने पैकिंग सारांश के अनुसार सभी कार्टन, कट्टा व पैकेट गिनकर दुकान पर मिला लिए हैं (Mandatory)
                  </span>
                </label>
              </div>

              {/* Mandatory Receiver Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--erp-text)] mb-1">
                    प्राप्तकर्ता का नाम (Receiver Name) *
                  </label>
                  <input
                    type="text"
                    required={!useAdminOtpBypass}
                    value={receiverName}
                    onChange={(e) => setReceiverName(e.target.value)}
                    placeholder="उदा. रमेश गुप्ता"
                    className="mi-input w-full font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-text)] mb-1">
                    Receiver Phone (Optional)
                  </label>
                  <input
                    type="tel"
                    value={receiverPhone}
                    onChange={(e) => setReceiverPhone(e.target.value)}
                    placeholder="10-digit phone"
                    className="mi-input w-full font-mono"
                  />
                </div>
              </div>

              {/* Mandatory 6-Digit SMS Delivery OTP + Supporting Photo & Digital Signature POD */}
              <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-3">
                <p className="font-bold text-[var(--erp-text)]">
                  Delivery OTP Verification (अनिवार्य 6-अंकीय Shopkeeper OTP) + Photo / Signature POD:
                </p>

                {/* Delivery OTP Verification */}
                <div className="p-3 rounded-xl bg-[var(--erp-surface)] border border-[#13A89E]/40 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[var(--erp-text)] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#13A89E]" />
                      <span>1. 6-Digit Shopkeeper Delivery OTP *</span>
                    </span>
                    <button
                      type="button"
                      disabled={otpCooldown > 0 || activeDeliveryOrder.deliveryOtpVerified}
                      onClick={handleRequestOtp}
                      className="mi-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>
                        {otpCooldown > 0
                          ? `Resend in ${otpCooldown}s`
                          : otpSmsRetry
                          ? 'Retry Sending OTP'
                          : activeDeliveryOrder.deliveryOtpSentAt
                          ? 'Resend 6-Digit OTP'
                          : 'Send 6-Digit SMS OTP'}
                      </span>
                    </button>
                  </div>
                  {otpHint && (
                    <p className="text-[11px] text-[#13A89E] bg-[#13A89E]/10 border border-[#13A89E]/30 px-2.5 py-1.5 rounded-lg font-semibold">
                      {otpHint}
                    </p>
                  )}
                  {!activeDeliveryOrder.deliveryOtpVerified && !useAdminOtpBypass && !useEmergencyOverride && (
                    <input
                      type="text"
                      maxLength={6}
                      inputMode="numeric"
                      placeholder="दुकानदार से मिला 6-अंकीय OTP दर्ज करें (उदा. 482910)..."
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="mi-input w-full font-mono text-sm tracking-widest font-bold"
                    />
                  )}
                  <p className="text-[11px] text-[var(--erp-muted)]">
                    सुरक्षा नियम: Daily 6-अंकीय OTP पूरे दिन (रात 12 बजे IST तक) मान्य रहता है और Resend करने पर वही सक्रिय OTP पुनः भेजा जाता है।
                  </p>
                  <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px] text-[#21966F] dark:text-[#28B184] font-semibold">
                    कानूनी व शिकायत सुरक्षा: Delivery OTP केवल भौतिक माल सौंपने (Physical Handover) की पुष्टि करता है — यह दुकानदार के वापसी (Return), कमी (Shortage) या शिकायत अधिकार को कभी समाप्त नहीं करता। (OTP confirms handover only and never waives complaint/return rights.)
                  </div>

                  {!activeDeliveryOrder.deliveryOtpVerified &&
                    !useAdminOtpBypass &&
                    canUseEmergencyOverride && (
                      <div className="pt-2 border-t border-[var(--erp-border)] space-y-2">
                        <label className="flex items-center gap-2 font-bold text-[#D95757] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={useEmergencyOverride}
                            onChange={(e) => setUseEmergencyOverride(e.target.checked)}
                          />
                          <span>Emergency OTP Override (दुकानदार OTP न मिलने पर वैकल्पिक पुष्टि)</span>
                        </label>
                        {useEmergencyOverride && (
                          <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-500/40 space-y-2">
                            <p className="text-[11px] font-bold text-[#C89B4D]">
                              अनिवार्य शर्तें: Override Reason + Receiver Name + Delivery Proof Photo (#2 नीचे) + Digital Signature (#3 नीचे)। यह ओवरराइड Admin & Biller रिपोर्ट में रिकॉर्ड होगा।
                            </p>
                            <input
                              type="text"
                              required
                              value={emergencyOverrideReason}
                              onChange={(e) => setEmergencyOverrideReason(e.target.value)}
                              placeholder="Emergency Override कारण लिखें (उदा. दुकानदार मोबाइल नेटवर्क से बाहर / मालिक अनुपस्थित) *"
                              className="mi-input w-full"
                            />
                          </div>
                        )}
                      </div>
                    )}

                  {canUseAdminOtpBypass && !activeDeliveryOrder.deliveryOtpVerified && (
                    <div className="pt-2 border-t border-[var(--erp-border)] space-y-2">
                      <label className="flex items-center gap-2 font-bold text-[#C89B4D] dark:text-[#E5B86B] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={useAdminOtpBypass}
                          onChange={(e) => {
                            setUseAdminOtpBypass(e.target.checked);
                            if (e.target.checked) setUseEmergencyOverride(false);
                          }}
                        />
                        <span>Admin / Authorized Biller Delivery OTP Exception Override</span>
                      </label>
                      {useAdminOtpBypass && (
                        <input
                          type="text"
                          required
                          value={exceptionReason}
                          onChange={(e) => setExceptionReason(e.target.value)}
                          placeholder="OTP Exception का अनिवार्य कारण लिखें (उदा. नेटवर्क समस्या / ग्राहक फोन बंद)..."
                          className="mi-input w-full"
                        />
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                  <div>
                    <span className="font-bold text-[var(--erp-text)] block">
                      2. Photo Proof {useEmergencyOverride ? '(अनिवार्य *)' : '(फोटो POD)'}
                    </span>
                    <span className="text-[11px] text-[var(--erp-muted)]">
                      {ackPhoto ? '✓ फोटो अटैच की गई' : 'दुकान / हस्ताक्षरित चालान फोटो'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPhotoModalOpen(true)}
                    className="mi-btn-secondary px-3 py-1.5 flex items-center gap-1"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{ackPhoto ? 'Retake Photo' : 'Capture Photo'}</span>
                  </button>
                </div>

                {/* Digital Signature Pad */}
                <div className="p-2.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[var(--erp-text)] flex items-center gap-1">
                      <PenTool className="w-3.5 h-3.5 text-[#13A89E]" />
                      <span>3. Digital Signature Pad (अंगुली/माउस से हस्ताक्षर)</span>
                    </span>
                    <button
                      type="button"
                      onClick={clearSignature}
                      className="text-[11px] font-semibold text-[#D95757] hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  <canvas
                    ref={sigCanvasRef}
                    width={460}
                    height={120}
                    onMouseDown={handleSigStart}
                    onMouseMove={handleSigMove}
                    onMouseUp={handleSigEnd}
                    onMouseLeave={handleSigEnd}
                    onTouchStart={handleSigStart}
                    onTouchMove={handleSigMove}
                    onTouchEnd={handleSigEnd}
                    className="w-full h-28 border border-dashed border-[var(--erp-border)] rounded-lg bg-slate-50 touch-none cursor-crosshair"
                  />
                  {signatureDataUrl && (
                    <span className="text-[11px] font-bold text-[#21966F] dark:text-[#28B184]">✓ Digital signature captured</span>
                  )}
                </div>
              </div>

              {/* Partial Delivery Specific Breakdown */}
              {deliveryOutcome === 'PARTIALLY_DELIVERED' && (
                <div className="p-3.5 rounded-xl border border-[#E5B86B]/50 bg-[#E5B86B]/12 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-bold text-[var(--erp-text)]">आंशिक / विवादित डिलीवरी विवरण (Partial / Discrepancy Breakdown)</h4>
                    <span className="text-[11px] font-semibold text-[#21966F] dark:text-[#28B184]">
                      ✓ Shopkeeper legal rights &amp; return claims preserved
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block font-bold text-[var(--erp-text)] mb-1">Partial / Dispute Reason *</label>
                      <input
                        type="text"
                        required
                        value={partialReason}
                        onChange={(e) => setPartialReason(e.target.value)}
                        placeholder="उदा. 2 नग कम / डैमेज माल वापसी"
                        className="mi-input w-full"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[var(--erp-text)] mb-1">Returned Packages (वापस नग)</label>
                      <input
                        type="number"
                        min={0}
                        value={returnedPackagesCount}
                        onChange={(e) => setReturnedPackagesCount(Math.max(0, Number(e.target.value)))}
                        className="mi-input w-full font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-[var(--erp-text)] mb-1">Damaged Packages (क्षतिग्रस्त नग)</label>
                      <input
                        type="number"
                        min={0}
                        value={damagedPackagesCount}
                        onChange={(e) => setDamagedPackagesCount(Math.max(0, Number(e.target.value)))}
                        className="mi-input w-full font-mono tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="divide-y divide-[var(--erp-border)] bg-[var(--erp-surface)] rounded-xl border border-[var(--erp-border)] px-3">
                    {itemDeliveries.map((item, idx) => (
                      <div key={item.productId} className="py-2 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[var(--erp-text)]">{item.productName}</span>
                          <span className="font-mono text-[var(--erp-muted)]">Ord: {item.orderedQty}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 items-center">
                          <label className="text-[11px]">
                            Delivered:
                            <input
                              type="number"
                              min={0}
                              max={item.orderedQty}
                              value={item.deliveredQty}
                              onChange={(e) => {
                                const del = Math.min(item.orderedQty, Math.max(0, Number(e.target.value)));
                                setItemDeliveries((prev) =>
                                  prev.map((row, rIdx) =>
                                    rIdx === idx
                                      ? { ...row, deliveredQty: del, remainingQty: item.orderedQty - del }
                                      : row
                                  )
                                );
                              }}
                              className="mi-input w-full px-2 py-1 font-mono font-bold tabular-nums"
                            />
                          </label>
                          <div className="text-[11px] font-mono">
                            Rem: <strong className="text-[#D95757]">{item.remainingQty}</strong>
                          </div>
                          <input
                            type="text"
                            placeholder="Item remark"
                            value={item.reason || ''}
                            onChange={(e) =>
                              setItemDeliveries((prev) =>
                                prev.map((row, rIdx) => (rIdx === idx ? { ...row, reason: e.target.value } : row))
                              )
                            }
                            className="mi-input px-2 py-1 text-[11px]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Doorstep Payment Collection — 3 Payment Modes */}
              <div className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 font-semibold text-[var(--erp-text)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={collectPayment}
                      onChange={(e) => setCollectPayment(e.target.checked)}
                      className="w-4 h-4"
                    />
                    <span>डोरस्टेप पेमेंट कलेक्शन दर्ज करें (3 Modes)</span>
                  </label>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--erp-text)] bg-[var(--erp-surface)] border border-[var(--erp-border)] px-2 py-0.5 rounded">
                    <Lock className="w-3 h-3 text-[#E5B86B]" /> Immutable Entry
                  </span>
                </div>

                {collectPayment && (
                  <div className="space-y-3 pt-2 border-t border-[var(--erp-border)]">
                    {activeDeliveryOrder.collectionInstruction && (
                      <div className="p-2 rounded-lg bg-[#13A89E]/15 border border-[#13A89E]/30 text-[var(--erp-text)] text-[11px] font-bold">
                        Biller Instruction: {activeDeliveryOrder.collectionInstruction.replace(/_/g, ' ')}
                        {activeDeliveryOrder.collectionTargetAmount
                          ? ` · Target ₹${activeDeliveryOrder.collectionTargetAmount.toLocaleString('en-IN')}`
                          : ''}
                        {activeDeliveryOrder.collectionInstructionNote ? ` — ${activeDeliveryOrder.collectionInstructionNote}` : ''}
                      </div>
                    )}

                    {/* 3-Mode Selector */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'CASH' as const, label: '1. Cash (Handover Req.)' },
                          { id: 'DYNAMIC_QR' as const, label: '2. Dynamic QR (Instant)' },
                          { id: 'EXTERNAL_UPI' as const, label: '3. Invoice/Ext UPI' },
                          { id: 'OTHER' as const, label: 'Bank / Cheque' },
                        ] as const
                      ).map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => {
                            setPaymentCategory(cat.id);
                            if (cat.id === 'CASH') setPaymentMode('CASH');
                            else if (cat.id === 'OTHER') setPaymentMode('BANK_TRANSFER');
                          }}
                          className={`py-2 px-2 rounded-lg font-bold border text-[11px] cursor-pointer ${
                            paymentCategory === cat.id
                              ? 'bg-[#142B3B] text-white border-[#13A89E]'
                              : 'bg-[var(--erp-surface)] text-[var(--erp-text)] border-[var(--erp-border)]'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>

                    {paymentCategory === 'CASH' && (
                      <div className="space-y-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35">
                        <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                          Status: Pending Physical Handover to Biller (Counter Verification Required — बकाया राशि काउंटर सत्यापन के बाद कम होगी)
                        </div>
                        <label className="block text-[var(--erp-muted)] font-semibold">नकद प्राप्त राशि (₹)</label>
                        <input
                          type="number"
                          min={0}
                          value={paymentAmount}
                          onChange={(e) => setPaymentAmount(Math.max(0, Number(e.target.value) || 0))}
                          className="mi-input w-full font-mono font-bold tabular-nums"
                        />
                      </div>
                    )}

                    {paymentCategory === 'DYNAMIC_QR' && (
                      <div className="space-y-2.5 p-3 rounded-xl bg-[var(--erp-surface)] border border-[#13A89E]/40">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            value={paymentAmount}
                            onChange={(e) => setPaymentAmount(Math.max(0, Number(e.target.value) || 0))}
                            placeholder="QR Amount (₹)"
                            className="mi-input flex-1 font-mono font-bold"
                          />
                          <button
                            type="button"
                            disabled={dynQrBusy || paymentAmount <= 0}
                            onClick={async () => {
                              setDynQrBusy(true);
                              setDynQrError(null);
                              const r = await createDeliveryDynamicQr({
                                orderId: activeDeliveryOrder.id,
                                retailerId: activeDeliveryOrder.retailerId,
                                amount: Number(paymentAmount),
                              });
                              if (!r.success || !r.intent?.qrPayload) {
                                setDynQrBusy(false);
                                setDynQrError(r.error || 'Payment gateway configured नहीं है — कृपया External/Invoice QR UPI का उपयोग करें।');
                                return;
                              }
                              const dataUrl = r.intent.qrImageUrl || await QRCode.toDataURL(r.intent.qrPayload, { width: 200, margin: 1 });
                              setDynQrTxnId(r.intent.id || null);
                              setDynQrDataUrl(dataUrl);
                              setDynQrStatus(r.intent.status || 'PENDING');
                              setDynQrBusy(false);
                            }}
                            className="mi-btn-primary px-3 py-1.5 disabled:opacity-50"
                          >
                            {dynQrBusy ? 'Generating...' : 'Generate Dynamic QR'}
                          </button>
                        </div>
                        {dynQrError && (
                          <div className="p-2 rounded-lg bg-rose-500/15 border border-rose-500/35 text-[#D95757] font-bold text-[11px]">
                            {dynQrError}
                          </div>
                        )}
                        {dynQrDataUrl && (
                          <div className="flex flex-wrap items-center gap-3 pt-1">
                            <img src={dynQrDataUrl} alt="Dynamic UPI QR" className="w-32 h-32 rounded-lg border border-[var(--erp-border)] bg-white p-1" />
                            <div className="space-y-1">
                              <div className="font-mono font-bold text-[var(--erp-text)]">Txn: {dynQrTxnId}</div>
                              <div className="font-bold text-[#13A89E]">Gateway Status: {dynQrStatus}</div>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!dynQrTxnId) return;
                                  const chk = await checkDeliveryDynamicQrStatus(dynQrTxnId);
                                  if (chk.status) setDynQrStatus(chk.status);
                                }}
                                className="mi-btn-outline px-2.5 py-1 text-[11px]"
                              >
                                Check Payment Status
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {paymentCategory === 'EXTERNAL_UPI' && (
                      <div className="space-y-2 p-3 rounded-xl bg-[var(--erp-surface)] border border-[#13A89E]/40">
                        <p className="text-[11px] font-bold text-[var(--erp-text)]">
                          Shopkeeper Paid via BUSY Invoice QR / Direct Company UPI (Biller Verification Pending):
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="number"
                            min={1}
                            value={extUpiAmount || ''}
                            onChange={(e) => setExtUpiAmount(Math.max(0, Number(e.target.value) || 0))}
                            placeholder="UPI Amount (₹) *"
                            className="mi-input font-mono font-bold"
                          />
                          <input
                            type="text"
                            value={extUpiUtr}
                            onChange={(e) => setExtUpiUtr(e.target.value)}
                            placeholder="12-digit UTR / Transaction Ref *"
                            className="mi-input font-mono font-bold"
                          />
                          <input
                            type="datetime-local"
                            value={extUpiTime}
                            onChange={(e) => setExtUpiTime(e.target.value)}
                            className="mi-input font-mono"
                          />
                          <select
                            value={extUpiSource}
                            onChange={(e) => setExtUpiSource(e.target.value as any)}
                            className="mi-input font-bold"
                          >
                            <option value="SHOPKEEPER_INVOICE_QR">Shopkeeper BUSY Invoice QR</option>
                            <option value="DIRECT_COMPANY_UPI">Direct Company UPI</option>
                          </select>
                        </div>
                        <div className="flex flex-wrap gap-2 items-center">
                          <input
                            type="text"
                            value={extUpiProofUrl}
                            onChange={(e) => setExtUpiProofUrl(e.target.value)}
                            placeholder="Screenshot Proof URL (Optional)"
                            className="mi-input flex-1"
                          />
                          <label className="mi-btn-outline px-3 py-1.5 cursor-pointer">
                            Upload Proof
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(ev) => {
                                const file = ev.target.files?.[0];
                                if (!file) return;
                                const reader = new FileReader();
                                reader.onload = async () => {
                                  const up = await uploadMediaFile(String(reader.result || ''), file.name, 'PAYMENT_PROOF');
                                  if (up.success && up.url) setExtUpiProofUrl(up.url);
                                };
                                reader.readAsDataURL(file);
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            disabled={extUpiBusy || extUpiAmount <= 0 || !extUpiUtr.trim()}
                            onClick={async () => {
                              setExtUpiBusy(true);
                              const r = await submitExternalUpi({
                                orderId: activeDeliveryOrder.id,
                                retailerId: activeDeliveryOrder.retailerId,
                                amount: Number(extUpiAmount),
                                utrNumber: extUpiUtr.trim(),
                                paidTimestamp: extUpiTime,
                                upiSource: extUpiSource,
                                proofUrl: extUpiProofUrl.trim() || undefined,
                                remarks: extUpiRemarks.trim() || undefined,
                              });
                              setExtUpiBusy(false);
                              if (!r.success) setDeliveryError(r.error || 'External UPI submit failed');
                              else {
                                notify(`External UPI (${extUpiUtr.trim()}) Biller सत्यापन के लिए दर्ज हो गया!`);
                                setCollectPayment(false);
                              }
                            }}
                            className="mi-btn-primary px-3 py-1.5 disabled:opacity-50"
                          >
                            {extUpiBusy ? 'Saving...' : 'Submit External UPI'}
                          </button>
                        </div>
                      </div>
                    )}

                    {paymentCategory === 'OTHER' && (
                      <div className="space-y-2 p-2.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {(
                            [
                              { id: 'BANK_TRANSFER', label: 'Bank Transfer' },
                              { id: 'CHEQUE', label: 'Cheque' },
                              { id: 'UPI', label: 'Manual UPI' },
                              { id: 'OTHER', label: 'Other' },
                            ] as { id: PaymentMode; label: string }[]
                          ).map((mode) => (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => setPaymentMode(mode.id)}
                              className={`py-1.5 rounded-lg font-semibold border text-[11px] cursor-pointer ${
                                paymentMode === mode.id
                                  ? 'bg-[#13A89E] text-white border-[#13A89E]'
                                  : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border-[var(--erp-border)]'
                              }`}
                            >
                              {mode.label}
                            </button>
                          ))}
                        </div>
                        <input
                          type="number"
                          value={paymentAmount}
                          onChange={(e) => setPaymentAmount(Number(e.target.value))}
                          placeholder="Amount (₹)"
                          className="mi-input w-full font-mono font-bold"
                        />
                        {['UPI', 'BANK_TRANSFER'].includes(paymentMode) && (
                          <input
                            type="text"
                            required
                            placeholder="UTR / Reference ID *"
                            value={upiRefId}
                            onChange={(e) => setUpiRefId(e.target.value)}
                            className="mi-input w-full font-mono"
                          />
                        )}
                        {paymentMode === 'CHEQUE' && (
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              required
                              placeholder="Cheque No. *"
                              value={chequeNo}
                              onChange={(e) => setChequeNo(e.target.value)}
                              className="mi-input font-mono"
                            />
                            <input
                              type="text"
                              required
                              placeholder="Bank Name *"
                              value={chequeBank}
                              onChange={(e) => setChequeBank(e.target.value)}
                              className="mi-input"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Optional Damage/Return Entry */}
              <div className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
                <label className="flex items-center gap-2 font-semibold text-[var(--erp-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasReturnItem}
                    onChange={(e) => setHasReturnItem(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span>डैमेज / वापसी माल दर्ज करें (यदि हो)</span>
                </label>
                {hasReturnItem && (
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--erp-border)]">
                    <select
                      value={returnProductId}
                      onChange={(e) => setReturnProductId(e.target.value)}
                      className="mi-input col-span-2"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={returnQty}
                      onChange={(e) => setReturnQty(Number(e.target.value))}
                      className="mi-input font-mono tabular-nums"
                    />
                    <select
                      value={returnReason}
                      onChange={(e) => setReturnReason(e.target.value as typeof returnReason)}
                      className="mi-input col-span-3"
                    >
                      <option value="SEAL_LEAK">सील लीकेज (Seal Leak)</option>
                      <option value="DAMAGE">कार्टन डैमेज (Damage)</option>
                      <option value="WRONG_ITEM">गलत आइटम (Wrong Item)</option>
                      <option value="EXPIRY">एक्सपायरी (Expiry)</option>
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">डिलीवरी नोट</label>
                <input
                  type="text"
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                  className="mi-input w-full"
                />
              </div>

              {deliveryError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-[#D95757] font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{deliveryError}</span>
                </div>
              )}

              <div className="pt-3 border-t border-[var(--erp-border)] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveDeliveryOrder(null)}
                  className="mi-btn-outline px-4 py-2 text-xs"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="mi-btn-primary px-5 py-2 text-xs flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {submitting
                      ? 'सेव हो रहा है...'
                      : deliveryOutcome === 'PARTIALLY_DELIVERED'
                      ? 'Partial Delivery दर्ज करें'
                      : 'Delivery Complete दर्ज करें'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FAILED DELIVERY REASON MODAL WITH 6 SUB-STATUS OPTIONS */}
      {failedModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/80 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white border-b border-white/10">
              <h3 className="font-bold text-sm text-white">डिलीवरी असफल विवरण (Mandatory Sub-Status & Reason)</h3>
              <p className="text-[#C8D8E2] mt-0.5">
                {failedModalOrder.retailerName} · {failedModalOrder.orderNumber}
              </p>
            </div>
            <form onSubmit={handleSubmitFailed} className="p-5 space-y-3">
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">Failure Sub-Status *</label>
                <select
                  value={failedSubStatus}
                  onChange={(e) => setFailedSubStatus(e.target.value as DeliverySubStatus)}
                  className="mi-input w-full font-semibold"
                >
                  {FAILED_SUB_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">Reason Note *</label>
                <textarea
                  rows={3}
                  required
                  value={failedReason}
                  onChange={(e) => setFailedReason(e.target.value)}
                  placeholder="उदा. दुकान बंद थी / मालिक बाहर गए थे / पेमेंट न होने से वापस..."
                  className="mi-input w-full"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">
                  Suggested Next Delivery Date (पुनः डिलीवरी सुझाव तिथि)
                </label>
                <input
                  type="date"
                  value={suggestedNextDate}
                  onChange={(e) => setSuggestedNextDate(e.target.value)}
                  className="mi-input w-full font-mono"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFailedModalOrder(null)}
                  className="mi-btn-outline px-4 py-2 text-xs"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="mi-btn-danger px-4 py-2 text-xs"
                >
                  असफल दर्ज करें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELIVERY DAY CLOSING MODAL */}
      {dayClosingOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/80 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between border-b border-white/10">
              <h3 className="font-bold text-sm text-white">
                Delivery Day Closing ({todayStr})
              </h3>
              <button
                type="button"
                onClick={() => setDayClosingOpen(false)}
                className="text-[#C8D8E2] hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-4">
            <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-mono tabular-nums">
              <div>
                <span className="text-[10px] text-[var(--erp-muted)] block font-sans">Delivered Today</span>
                <strong className="text-[#21966F] dark:text-[#28B184]">{grouped.deliveredToday.length}</strong>
              </div>
              <div>
                <span className="text-[10px] text-[var(--erp-muted)] block font-sans">Pending</span>
                <strong className="text-[#E6A23C]">{activePending.length}</strong>
              </div>
              <div>
                <span className="text-[10px] text-[var(--erp-muted)] block font-sans">Failed</span>
                <strong className="text-[#D95757]">{grouped.failed.length}</strong>
              </div>
            </div>
            <form onSubmit={handleSubmitDayClosing} className="space-y-3">
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">Cash / Cheque Deposit Status</label>
                <select
                  value={closingDepositStatus}
                  onChange={(e) =>
                    setClosingDepositStatus(e.target.value as NonNullable<DeliveryDayClosing['depositStatus']>)
                  }
                  className="mi-input w-full font-semibold"
                >
                  <option value="PENDING">PENDING (जमा करना शेष)</option>
                  <option value="DEPOSITED">DEPOSITED (ऑफिस में जमा कर दिया)</option>
                  <option value="VERIFIED">VERIFIED</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">Day Closing Remarks</label>
                <textarea
                  rows={2}
                  value={closingRemarks}
                  onChange={(e) => setClosingRemarks(e.target.value)}
                  placeholder="वापसी पैकेट, कैश हैंडओवर या रूट टिप्पणी..."
                  className="mi-input w-full"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDayClosingOpen(false)}
                  className="mi-btn-outline px-4 py-2 text-xs"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={closingSubmitting}
                  className="mi-btn-primary px-4 py-2 text-xs"
                >
                  {closingSubmitting ? 'Submitting...' : 'Submit Day Closing'}
                </button>
              </div>
            </form>
            {myRecentClosings.length > 0 && (
              <div className="pt-2 border-t border-[var(--erp-border)] space-y-1 max-h-32 overflow-y-auto">
                <p className="font-bold text-[var(--erp-text)]">Recent Submissions:</p>
                {myRecentClosings.slice(0, 4).map((dc) => (
                  <div key={dc.id} className="flex justify-between font-mono text-[11px] text-[var(--erp-muted)]">
                    <span>
                      {dc.date} · Del:{dc.deliveredOrdersCount} · Pend:{dc.pendingOrdersCount ?? 0}
                    </span>
                    <span className="font-bold text-[var(--erp-text)]">₹{dc.totalCollected.toLocaleString('en-IN')} ({dc.status})</span>
                  </div>
                ))}
              </div>
            )}
            </div>
          </div>
        </div>
      )}

      <InvoiceViewModal
        order={viewingInvoiceOrder}
        isOpen={!!viewingInvoiceOrder}
        onClose={() => setViewingInvoiceOrder(null)}
      />

      <DeliveryProofViewerModal
        order={proofViewerOrder}
        proof={proofViewerOrder ? deliveryProofs.find((p) => p.orderId === proofViewerOrder.id) || null : null}
        history={
          proofViewerOrder
            ? deliveryStatusHistory.filter((h) => h.orderId === proofViewerOrder.id)
            : []
        }
        isOpen={!!proofViewerOrder}
        onClose={() => setProofViewerOrder(null)}
      />

      <PhotoCaptureModal
        isOpen={photoModalOpen}
        onClose={() => setPhotoModalOpen(false)}
        onCapture={(url) => {
          setAckPhoto(url);
          setPhotoModalOpen(false);
        }}
        title="डिलीवरी पावती फोटो (Delivery Proof)"
        subtitle="हस्ताक्षर युक्त चालान या दुकान डिलीवरी फोटो"
      />

      <PhotoCaptureModal
        isOpen={delColProofModalOpen}
        onClose={() => setDelColProofModalOpen(false)}
        onCapture={(url) => {
          setDelColProofUrl(url);
          setDelColProofModalOpen(false);
        }}
        title="कलेक्शन प्रूफ / स्क्रीनशॉट"
        subtitle="UPI स्क्रीनशॉट या रसीद फोटो कैप्चर करें"
      />

      {delCorrTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/80 backdrop-blur-[2px] p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!delCorrReason.trim() || !delCorrValue.trim()) return;
              setDelCorrSubmitting(true);
              const res = await requestCollectionCorrection('DELIVERY', delCorrTarget.id, {
                fieldName: delCorrField,
                newValue: delCorrValue.trim(),
                reason: delCorrReason.trim(),
              });
              setDelCorrSubmitting(false);
              if (!res.success) {
                setDeliveryError(res.error || 'Correction request failed');
                return;
              }
              notify('कलेक्शन सुधार अनुरोध Biller/Admin को भेज दिया गया!');
              setDelCorrTarget(null);
            }}
            className="w-full max-w-md mi-card overflow-hidden text-xs"
          >
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white border-b border-white/10">
              <h3 className="font-bold text-sm text-white">
                कलेक्शन सुधार अनुरोध — {delCorrTarget.receiptNumber || delCorrTarget.id}
              </h3>
            </div>
            <div className="p-5 space-y-3">
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Field *</label>
              <select
                value={delCorrField}
                onChange={(e) => setDelCorrField(e.target.value as typeof delCorrField)}
                className="mi-input w-full font-bold"
              >
                <option value="amount">Amount (₹)</option>
                <option value="mode">Payment Mode</option>
                <option value="utrRef">UTR Reference</option>
                <option value="invoiceNumber">Invoice Number</option>
                <option value="remarks">Remarks</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Proposed New Value *</label>
              <input
                type="text"
                required
                value={delCorrValue}
                onChange={(e) => setDelCorrValue(e.target.value)}
                className="mi-input w-full font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Mandatory Reason *</label>
              <textarea
                rows={2}
                required
                value={delCorrReason}
                onChange={(e) => setDelCorrReason(e.target.value)}
                className="mi-input w-full"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDelCorrTarget(null)}
                className="mi-btn-outline px-4 py-2 text-xs"
              >
                रद्द
              </button>
              <button
                type="submit"
                disabled={delCorrSubmitting}
                className="px-4 py-2 rounded-xl bg-[#E5B86B] hover:bg-[#D9AC5F] text-[#142B3B] font-bold cursor-pointer disabled:opacity-50"
              >
                {delCorrSubmitting ? 'Submitting...' : 'अनुरोध भेजें'}
              </button>
            </div>
            </div>
          </form>
        </div>
      )}
      </div>
    </RoleSidebarLayout>
  );
};
