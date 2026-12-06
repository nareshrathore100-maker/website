import React, { useState, useMemo } from 'react';
import {
  ShoppingBag,
  Package,
  Truck,
  CreditCard,
  ShoppingCart,
  Trash2,
  Heart,
  FileText,
  Sparkles,
  MessageSquare,
  Phone,
  User as UserIcon,
  LayoutDashboard,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
  Receipt,
  Bell,
  Clock,
  ShieldCheck,
  Edit3,
  PackageCheck,
  Check,
  X,
  Download,
  Lock,
  Camera,
  BookOpen,
  Video,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Product, Order, PaymentCollection, SmartNotification, ShopkeeperDeliveryQueryCategory } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { InvoiceViewModal } from '../common/InvoiceViewModal';
import { PaymentReceiptModal } from '../common/PaymentReceiptModal';
import { SmartCatalogExplorer } from '../common/SmartCatalogExplorer';
import { SmartReorderSection } from '../common/SmartReorderSection';
import { DeliveryProofViewerModal } from '../common/DeliveryProofViewerModal';
import { ShopkeeperProfileModal } from './ShopkeeperProfileModal';
import { RoleSidebarLayout, SidebarMenuNode } from '../layout/RoleSidebarLayout';
import { AccountCenterPanel } from '../common/AccountCenterPanel';
import { CatalogueViewerModal } from '../common/CatalogueViewerModal';
import { RetailerUpdatesFeedCard } from './RetailerUpdatesFeedCard';
import { OfflineOrdersWorkspace } from '../common/OfflineOrdersWorkspace';
import { ROLE_MENU_REGISTRY } from '../../utils/menuRegistry';
import { getProductFlags } from '../../utils/productVisibility';
import { getAccessiblePopupColors } from '../../utils/colorContrast';
import {
  RetailerPaymentsView,
  RetailerComplaintsView,
  RetailerSchemesAndContact,
} from './RetailerSupportPayments';
import {
  OrderEditBeforeLockModal,
  isOrderLockedForCreatorEdit,
} from '../common/OrderLockUtils';
import { t, tx } from '../../utils/i18n';

type PortalTab =
  | 'DASHBOARD'
  | 'CATALOG'
  | 'CATALOGUE'
  | 'CART'
  | 'REVIEW_ORDER'
  | 'ORDERS'
  | 'INVOICES'
  | 'PAYMENTS'
  | 'SCHEMES'
  | 'RETAILER_UPDATES'
  | 'COMPLAINTS'
  | 'CONTACT'
  | 'ACCOUNT';

interface CartLine {
  product: Product;
  cartons: number;
  pieces: number;
}

const TRACKING_STEPS = [
  { key: 'ORDER_PLACED', label: 'Order Placed' },
  { key: 'UNDER_REVIEW', label: 'Under Review' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'PACKING_STARTED', label: 'Packing Started' },
  { key: 'PACKING_COMPLETED', label: 'Packing Completed' },
  { key: 'INVOICE_GENERATED', label: 'Invoice Generated' },
  { key: 'DISPATCHED', label: 'Dispatched' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { key: 'DELIVERED', label: 'Delivered' },
];

export const RetailerPortal: React.FC = () => {
  const {
    currentUser,
    retailers,
    products,
    orders,
    payments,
    returns,
    complaints,
    schemes,
    shopkeeperNotices,
    targetedAnnouncements,
    cmsState,
    companySettings,
    contactSettings,
    smartNotifications,
    notifications,
    notificationReads,
    shopkeeperRestrictions,
    termsVersions,
    termsAcceptances,
    productViews,
    deliveryProofs,
    deliveryStatusHistory,
    orderModificationRequests,
    productSubstitutionRequests,
    creditAgreements,
    cmsPolicyDocuments,
    schemeTemplates,
    language,
    createOrder,
    markNoticeRead,
    markSmartNotificationRead,
    trackSmartNotificationAction,
    acceptTermsVersion,
    submitOrderModificationRequest,
    respondSubstitutionRequest,
    editLockedOrder,
    acknowledgeCreditAgreement,
    trackSchemeEvent,
    effectiveProductVisibility,
    cataloguePdfs,
    activeRetailerOtps,
    liveOtpPopup,
    dismissLiveOtpPopup,
    shopkeeperDeliveryQueries,
    submitDeliveryQuery,
    replyDeliveryQuery,
    outstandingSummary,
    cancelOrder,
    offlineSync,
  } = useApp();

  const isHindi = language === 'hi';
  const shopVisFlags = getProductFlags(effectiveProductVisibility);
  const accessibleCatalogues = useMemo(
    () =>
      (cataloguePdfs || []).filter(
        (c) =>
          c.isActive &&
          c.isPublished &&
          c.approvalStatus === 'PUBLISHED' &&
          (c.accessLevel === 'PUBLIC' ||
            c.accessLevel === 'LOGIN_REQUIRED' ||
            (c.accessLevel === 'SELECTED_ROLES' && (c.allowedRoles || []).includes('RETAILER')))
      ),
    [cataloguePdfs]
  );

  const currentRetailer =
    retailers.find((r) => r.id === currentUser.retailerId) || retailers[0];

  const [activeTab, setActiveTab] = useState<PortalTab>('DASHBOARD');
  const [activeMenuKey, setActiveMenuKey] = useState<string>('RT_DASHBOARD');
  const [activeSubmenuKey, setActiveSubmenuKey] = useState<string>('RT_DASH_HOME');
  const [catalogSubView, setCatalogSubView] = useState<'BROWSE' | 'REORDER'>('BROWSE');
  const [catalogInitCompany, setCatalogInitCompany] = useState('ALL');
  const [catalogInitSearch, setCatalogInitSearch] = useState('');
  const [catalogMountKey, setCatalogMountKey] = useState(0);

  const [profileOpen, setProfileOpen] = useState(false);
  const [catalogueViewerOpen, setCatalogueViewerOpen] = useState(false);
  const [catalogueViewerInitialId, setCatalogueViewerInitialId] = useState<string | undefined>(undefined);

  const selectPortalTab = (tab: PortalTab, subView?: 'BROWSE' | 'REORDER') => {
    setActiveTab(tab);
    if (tab === 'DASHBOARD') {
      setActiveMenuKey('RT_DASHBOARD');
      setActiveSubmenuKey('RT_DASH_HOME');
    } else if (tab === 'CATALOG') {
      setActiveMenuKey('RT_CATALOG');
      setActiveSubmenuKey('RT_CAT_BROWSE');
      if (subView) setCatalogSubView(subView);
    } else if (tab === 'CATALOGUE') {
      setActiveMenuKey('RT_CATALOGUE');
      setActiveSubmenuKey('RT_CATALOGUE_VIEW');
    } else if (tab === 'CART' || tab === 'REVIEW_ORDER') {
      setActiveMenuKey('RT_CATALOG');
      setActiveSubmenuKey('RT_CAT_CART');
    } else if (tab === 'ORDERS') {
      setActiveMenuKey('RT_ORDERS');
      setActiveSubmenuKey('RT_ORD_TRACK');
    } else if (tab === 'INVOICES') {
      setActiveMenuKey('RT_ORDERS');
      setActiveSubmenuKey('RT_ORD_INVOICES');
    } else if (tab === 'PAYMENTS') {
      setActiveMenuKey('RT_PAYMENTS');
      setActiveSubmenuKey('RT_PAY_LEDGER');
    } else if (tab === 'SCHEMES') {
      setActiveMenuKey('RT_PAYMENTS');
      setActiveSubmenuKey('RT_PAY_SCHEMES');
    } else if (tab === 'RETAILER_UPDATES') {
      setActiveMenuKey('RT_RETAILER_UPDATES');
      setActiveSubmenuKey('RT_UPDATES_FEED');
    } else if (tab === 'COMPLAINTS') {
      setActiveMenuKey('RT_SUPPORT');
      setActiveSubmenuKey('RT_SUP_COMPLAINTS');
    } else if (tab === 'CONTACT') {
      setActiveMenuKey('RT_SUPPORT');
      setActiveSubmenuKey('RT_SUP_CONTACT');
    } else if (tab === 'ACCOUNT') {
      setActiveMenuKey('RT_ACCOUNT');
      setActiveSubmenuKey('RT_ACC_PROFILE');
    }
  };

  React.useEffect(() => {
    const onGlobalNav = (ev: Event) => {
      const detail = (ev as CustomEvent<{ targetTab?: string }>).detail;
      if (!detail?.targetTab) return;
      if (detail.targetTab === 'orders') selectPortalTab('ORDERS');
      else if (detail.targetTab === 'finance') selectPortalTab('PAYMENTS');
      else if (detail.targetTab === 'schemes') selectPortalTab('SCHEMES');
      else if (detail.targetTab === 'support') selectPortalTab('COMPLAINTS');
      else if (detail.targetTab === 'catalog') selectPortalTab('CATALOG');
    };
    window.addEventListener('erp:navigate', onGlobalNav);
    return () => window.removeEventListener('erp:navigate', onGlobalNav);
  }, []);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [proofViewerOrder, setProofViewerOrder] = useState<Order | null>(null);

  // Notifications History & Popup controls
  const [notifHistoryOpen, setNotifHistoryOpen] = useState(false);
  const [sessionDismissedIds, setSessionDismissedIds] = useState<string[]>([]);
  const [popupLang, setPopupLang] = useState<'en' | 'hi'>(isHindi ? 'hi' : 'en');
  const [termsLang, setTermsLang] = useState<'en' | 'hi'>(isHindi ? 'hi' : 'en');
  const [termsAccepting, setTermsAccepting] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [termsModalDismissed, setTermsModalDismissed] = useState(false);

  // Modification Request Modal state
  const [modOrder, setModOrder] = useState<Order | null>(null);
  const [modQtyMap, setModQtyMap] = useState<Record<string, { cartons: number; pieces: number }>>({});
  const [modReason, setModReason] = useState('');
  const [modSubmitting, setModSubmitting] = useState(false);
  const [modError, setModError] = useState<string | null>(null);
  const [editOrderTarget, setEditOrderTarget] = useState<Order | null>(null);
  const [receiptPayment, setReceiptPayment] = useState<PaymentCollection | null>(null);
  const [cancelOrderTarget, setCancelOrderTarget] = useState<Order | null>(null);
  const [cancelReasonInput, setCancelReasonInput] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelFeedback, setCancelFeedback] = useState<string | null>(null);
  const [expandedDiffIds, setExpandedDiffIds] = useState<Record<string, boolean>>({});
  const [agreementBusyId, setAgreementBusyId] = useState<string | null>(null);
  const [agreementMsg, setAgreementMsg] = useState<string | null>(null);

  // Catalog Qty Inputs & Cart
  const [qtyInputs, setQtyInputs] = useState<Record<string, { cartons: number; pieces: number }>>({});
  const [cart, setCart] = useState<CartLine[]>([]);
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [orderPaymentType, setOrderPaymentType] = useState<'CASH' | 'CREDIT' | 'PARTIAL'>(() =>
    currentRetailer.creditFacilityEnabled === false || currentRetailer.temporaryCreditHold || currentRetailer.creditOrderPermission === false
      ? 'CASH'
      : currentRetailer.paymentType || 'CREDIT'
  );
  const [orderBanner, setOrderBanner] = useState<string | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [placingOrder, setPlacingOrder] = useState(false);

  // Orders date filtering
  const [dateRangeFilter, setDateRangeFilter] = useState<'ALL' | 'TODAY' | '7D' | '30D' | '90D' | 'CUSTOM'>('ALL');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  React.useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  // 48-Hour Delivery Query Modal State
  const [queryOrder, setQueryOrder] = useState<Order | null>(null);
  const [queryCategory, setQueryCategory] = useState<ShopkeeperDeliveryQueryCategory>('ITEM_QUANTITY_SHORT');
  const [queryProductId, setQueryProductId] = useState<string>('');
  const [queryExpectedQty, setQueryExpectedQty] = useState<number>(0);
  const [queryReceivedQty, setQueryReceivedQty] = useState<number>(0);
  const [queryShortageQty, setQueryShortageQty] = useState<number>(1);
  const [queryDescription, setQueryDescription] = useState<string>('');
  const [queryPhotos, setQueryPhotos] = useState<string[]>([]);
  const [queryVideos, setQueryVideos] = useState<string[]>([]);
  const [querySubmitting, setQuerySubmitting] = useState<boolean>(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [querySuccessMsg, setQuerySuccessMsg] = useState<string | null>(null);
  const [queryReplyMap, setQueryReplyMap] = useState<Record<string, string>>({});
  const [queryReplyBusyId, setQueryReplyBusyId] = useState<string | null>(null);

  const openDeliveryQueryModal = (order: Order) => {
    setQueryOrder(order);
    setQueryCategory('ITEM_QUANTITY_SHORT');
    const firstItem = order.items[0];
    setQueryProductId(firstItem?.productId || '');
    setQueryExpectedQty(firstItem?.quantity || 0);
    setQueryReceivedQty(Math.max(0, (firstItem?.quantity || 1) - 1));
    setQueryShortageQty(1);
    setQueryDescription('');
    setQueryPhotos([]);
    setQueryVideos([]);
    setQueryError(null);
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  const myOrders = useMemo(
    () => (currentRetailer ? orders.filter((o) => o.retailerId === currentRetailer.id) : []),
    [orders, currentRetailer]
  );

  const myPayments = useMemo(
    () => (currentRetailer ? payments.filter((p) => p.retailerId === currentRetailer.id) : []),
    [payments, currentRetailer]
  );

  const filteredOrders = useMemo(() => {
    const now = Date.now();
    return myOrders.filter((o) => {
      const ts = new Date(o.createdAt).getTime();
      if (dateRangeFilter === 'TODAY') return o.createdAt.slice(0, 10) === todayStr;
      if (dateRangeFilter === '7D') return now - ts <= 7 * 86400000;
      if (dateRangeFilter === '30D') return now - ts <= 30 * 86400000;
      if (dateRangeFilter === '90D') return now - ts <= 90 * 86400000;
      if (dateRangeFilter === 'CUSTOM') {
        const d = o.createdAt.slice(0, 10);
        if (customFrom && d < customFrom) return false;
        if (customTo && d > customTo) return false;
      }
      return true;
    });
  }, [myOrders, dateRangeFilter, customFrom, customTo, todayStr]);

  const getOrderOtp = (order: Order): string | null => {
    const liveCard = activeRetailerOtps.find(
      (c) => c.orderId === order.id && (!c.expiresAt || new Date(c.expiresAt).getTime() > Date.now())
    );
    if (liveCard && /^\d{6}$/.test(liveCard.otp)) {
      return liveCard.otp;
    }
    if (order.deliveryOtp && /^\d{6}$/.test(order.deliveryOtp)) {
      return order.deliveryOtp;
    }
    if (order.deliveryOtpVerified) return null;
    if (order.deliveryOtpExpiresAt && new Date(order.deliveryOtpExpiresAt).getTime() <= Date.now()) {
      return null;
    }
    const otpNotif = notifications.find(
      (n) =>
        n.relatedId === order.id &&
        n.type === 'DELIVERY' &&
        /OTP\s+(\d{6})/.test(n.message || '')
    );
    const match = otpNotif?.message ? /OTP\s+(\d{6})/.exec(otpNotif.message) : null;
    return match ? match[1] : null;
  };

  const myNotices = useMemo(() => {
    if (!currentRetailer) return [];
    return shopkeeperNotices.filter(
      (n) => n.retailerId === currentRetailer.id && (!n.expiryDate || n.expiryDate >= todayStr)
    );
  }, [shopkeeperNotices, currentRetailer, todayStr]);

  // Active Smart Notifications for this retailer
  const activeSmartNotifs = useMemo(() => {
    return smartNotifications.filter(
      (n) =>
        n.status === 'PUBLISHED' &&
        (!n.startDate || n.startDate <= todayStr) &&
        (!n.expiryDate || n.expiryDate >= todayStr)
    );
  }, [smartNotifications, todayStr]);

  const readMap = useMemo(() => {
    const m = new Map<string, { seenAt?: string; dismissedAt?: string }>();
    if (!currentRetailer) return m;
    notificationReads
      .filter((r) => r.retailerId === currentRetailer.id)
      .forEach((r) => m.set(r.notificationId, { seenAt: r.seenAt, dismissedAt: r.dismissedAt }));
    return m;
  }, [notificationReads, currentRetailer]);

  const unreadSmartCount = useMemo(
    () => activeSmartNotifs.filter((n) => !readMap.has(n.id)).length,
    [activeSmartNotifs, readMap]
  );

  // Highest-priority Popup Notification matching showFrequency
  const activePopupNotif = useMemo(() => {
    const candidates = activeSmartNotifs.filter((n) => {
      if (n.displayMode !== 'POPUP' && n.displayMode !== 'BOTH') return false;
      if (sessionDismissedIds.includes(n.id)) return false;
      const rec = readMap.get(n.id);
      if (n.showFrequency === 'FIRST_TIME_ONLY' && rec) return false;
      if (
        n.showFrequency === 'ONCE_PER_DAY' &&
        rec &&
        (rec.seenAt?.slice(0, 10) === todayStr || rec.dismissedAt?.slice(0, 10) === todayStr)
      ) {
        return false;
      }
      return true;
    });
    const priorityRank = { URGENT: 3, IMPORTANT: 2, NORMAL: 1 };
    candidates.sort((a, b) => (priorityRank[b.priority] || 1) - (priorityRank[a.priority] || 1));
    return candidates[0] || null;
  }, [activeSmartNotifs, sessionDismissedIds, readMap, todayStr]);

  const dashboardBannerNotifs = useMemo(
    () =>
      activeSmartNotifs.filter(
        (n) => n.displayMode === 'DASHBOARD_BANNER' || n.displayMode === 'BOTH'
      ),
    [activeSmartNotifs]
  );

  // Active Shopkeeper Restrictions (no internalNote shown)
  const myActiveRestrictions = useMemo(() => {
    if (!currentRetailer) return [];
    return shopkeeperRestrictions.filter(
      (r) => r.retailerId === currentRetailer.id && r.isActive && (!r.expiryDate || r.expiryDate >= todayStr)
    );
  }, [shopkeeperRestrictions, currentRetailer, todayStr]);

  const globalOrderRestriction = myActiveRestrictions.find((r) =>
    ['ORDER_BOOKING', 'NEW_ORDER_TEMP', 'ACCOUNT_RESTRICTED'].includes(r.rightKey)
  );

  // Latest Published Terms & Mandatory Acceptance check
  const latestPublishedTerms = useMemo(() => {
    if (!currentRetailer) return null;
    return (
      termsVersions
        .filter(
          (tv) =>
            tv.status === 'PUBLISHED' &&
            (tv.scope === 'ALL_SHOPKEEPERS' || tv.targetRetailerIds?.includes(currentRetailer.id))
        )
        .sort((a, b) => (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt))[0] ||
      null
    );
  }, [termsVersions, currentRetailer]);

  const hasAcceptedLatestTerms = useMemo(() => {
    if (!latestPublishedTerms || !currentRetailer) return true;
    return termsAcceptances.some(
      (a) => a.termsVersionId === latestPublishedTerms.id && a.retailerId === currentRetailer.id
    );
  }, [latestPublishedTerms, termsAcceptances, currentRetailer]);

  const mustAcceptTerms = Boolean(
    latestPublishedTerms &&
      latestPublishedTerms.requireAcceptanceBeforeOrder &&
      !hasAcceptedLatestTerms
  );

  // Recently viewed & New launches for Dashboard
  const newLaunchProducts = useMemo(
    () =>
      products
        .filter((p) => p.isNewLaunch && p.availability !== 'HIDDEN_FROM_SHOPKEEPER')
        .slice(0, 6),
    [products]
  );

  const recentlyViewedProducts = useMemo(() => {
    if (!currentRetailer) return [];
    const seenIds: string[] = [];
    productViews
      .filter((v) => v.retailerId === currentRetailer.id || v.userId === currentUser.id)
      .forEach((v) => {
        if (!seenIds.includes(v.productId)) seenIds.push(v.productId);
      });
    return seenIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is Product => Boolean(p && p.availability !== 'HIDDEN_FROM_SHOPKEEPER'))
      .slice(0, 6);
  }, [productViews, products, currentRetailer, currentUser.id]);

  // Expiring soon schemes (<= 3 days)
  const expiringSoonSchemes = useMemo(() => {
    return schemes.filter((s) => {
      if (!s.isActive || !s.endDate || s.endDate < todayStr) return false;
      const diff = Math.ceil((new Date(s.endDate).getTime() - Date.now()) / 86400000);
      return diff >= 0 && diff <= 3;
    });
  }, [schemes, todayStr]);

  const publishedCms = cmsState?.published;
  const activeBanners = useMemo(() => {
    return (publishedCms?.banners || []).filter(
      (b) => b.isActive && (!b.startDate || b.startDate <= todayStr) && (!b.expiryDate || b.expiryDate >= todayStr)
    );
  }, [publishedCms, todayStr]);

  const publishedSchemeShowcase = useMemo(() => {
    if (!currentRetailer) return [];
    return schemeTemplates.filter((s) => {
      if (s.status !== 'PUBLISHED') return false;
      if (s.startDate && s.startDate > todayStr) return false;
      if (s.endDate && s.endDate < todayStr) return false;
      if (s.targetMode === 'SELECTED_SHOPKEEPERS') {
        return Boolean(s.targetRetailerIds?.includes(currentRetailer.id));
      }
      if (s.targetMode === 'COMPANY_WISE') {
        const comp = (s.targetCompany || s.brandOrCompany || '').toLowerCase();
        return orders.some(
          (o) => o.retailerId === currentRetailer.id && o.items.some((it) => (it.company || '').toLowerCase().includes(comp))
        );
      }
      if (s.targetMode === 'PRODUCT_WISE') {
        const pid = s.targetProductId || s.productId;
        return Boolean(pid && orders.some((o) => o.retailerId === currentRetailer.id && o.items.some((it) => it.productId === pid)));
      }
      return true;
    });
  }, [schemeTemplates, currentRetailer, orders, todayStr]);

  const [dismissedPopupSchemeIds, setDismissedPopupSchemeIds] = useState<string[]>([]);
  const activePopupScheme = useMemo(() => {
    if (!currentRetailer || typeof window === 'undefined') return null;
    for (const s of publishedSchemeShowcase) {
      if (s.popupFrequency === 'BANNER_ONLY') continue;
      if (dismissedPopupSchemeIds.includes(s.id)) continue;
      const storageKey = `erp_scheme_popup_${currentRetailer.id}_${s.id}`;
      const seenVal = window.localStorage.getItem(storageKey);
      if (s.popupFrequency === 'FIRST_TIME_ONLY' && seenVal) continue;
      if (s.popupFrequency === 'ONCE_PER_DAY' && seenVal === todayStr) continue;
      return s;
    }
    return null;
  }, [publishedSchemeShowcase, currentRetailer, dismissedPopupSchemeIds, todayStr]);

  const handleClosePopupScheme = (schId: string, markClicked = false) => {
    if (currentRetailer && typeof window !== 'undefined') {
      window.localStorage.setItem(`erp_scheme_popup_${currentRetailer.id}_${schId}`, todayStr);
    }
    setDismissedPopupSchemeIds((p) => (p.includes(schId) ? p : [...p, schId]));
    void trackSchemeEvent(schId, markClicked ? 'click' : 'read');
  };

  const showPackageCount = companySettings.rolePermissions?.retailerShowPackageCount !== false;

  // Order Cut-off Time notice
  const cutOffTime = companySettings.orderCutOffTime || '17:00';
  const nowHhMm = new Date().toTimeString().slice(0, 5);
  const isAfterCutOff = nowHhMm > cutOffTime;

  if (!currentRetailer) {
    return (
      <div className="mi-card p-8 text-center text-sm text-[var(--erp-muted)]">
        No shop profile linked to this account.
      </div>
    );
  }

  const isManualHold = Boolean(currentRetailer.manualHold);
  const isOrderLocked = Boolean(currentRetailer.orderLocked) || isManualHold || Boolean(globalOrderRestriction);

  const showPaymentDueToShopkeeper =
    companySettings.shopkeeperCreditPolicy?.showPaymentDueToShopkeeper !== false;
  const shopkeeperPaymentModeLabel = currentRetailer.temporaryCreditHold
    ? isHindi
      ? 'केवल नकद / Cash Only (Credit Hold)'
      : 'Cash / Prepaid Only (Credit Hold)'
    : currentRetailer.creditFacilityEnabled === false || currentRetailer.paymentType === 'CASH'
    ? isHindi
      ? 'नकद भुगतान (Cash Payment)'
      : 'Cash Payment'
    : isHindi
    ? 'क्रेडिट भुगतान (Credit Payment)'
    : 'Credit Payment';
  const pendingOrdersCount = myOrders.filter((o) =>
    ['PENDING_APPROVAL', 'PENDING_PACKING', 'PACKING_IN_PROGRESS', 'PACKED'].includes(o.status)
  ).length;
  const approvedOrdersCount = myOrders.filter((o) => o.status === 'APPROVED').length;
  const outForDeliveryCount = myOrders.filter((o) =>
    ['BILLED_DISPATCHED', 'OUT_FOR_DELIVERY'].includes(o.status)
  ).length;
  const deliveredOrdersCount = myOrders.filter((o) =>
    ['DELIVERED', 'PARTIALLY_DELIVERED'].includes(o.status)
  ).length;
  const authoritativeOutstanding = outstandingSummary?.currentOutstanding ?? currentRetailer.currentDue;
  const pendingInvoicesCount =
    outstandingSummary?.totalPendingInvoicesCount ??
    myOrders.filter((o) => o.busyInvoiceNumber && o.status !== 'CANCELLED').length;
  const paymentUnderVerificationTotal =
    outstandingSummary?.pendingVerificationAmount ??
    myPayments
      .filter((p) =>
        ['PENDING', 'PENDING_APPROVAL', 'UNDER_VERIFICATION', 'SUCCESS_UNDER_VERIFICATION', 'PENDING_CLOSING'].includes(
          p.verificationStatus || p.status
        )
      )
      .reduce((s, p) => s + p.amount, 0);
  const totalVerifiedPayments =
    outstandingSummary?.verifiedPaymentsTotal ??
    myPayments
      .filter((p) => (p.verificationStatus || p.status) === 'VERIFIED')
      .reduce((s, p) => s + p.amount, 0);
  const lastVerifiedOrRecentPayment = myPayments[0];
  const lastPaymentDateDisplay =
    outstandingSummary?.lastVerifiedPaymentDate ||
    lastVerifiedOrRecentPayment?.paymentDate ||
    lastVerifiedOrRecentPayment?.timestamp?.slice(0, 10) ||
    '—';
  const lastPaymentAmountDisplay =
    outstandingSummary?.lastVerifiedPaymentAmount ?? lastVerifiedOrRecentPayment?.amount ?? 0;

  const setProductQtyInput = (productId: string, cartons: number, pieces: number) => {
    setQtyInputs((prev) => ({
      ...prev,
      [productId]: { cartons: Math.max(0, cartons), pieces: Math.max(0, pieces) },
    }));
  };

  const navigateToCatalog = (company = 'ALL', search = '', subView: 'BROWSE' | 'REORDER' = 'BROWSE') => {
    setCatalogInitCompany(company);
    setCatalogInitSearch(search);
    setCatalogSubView(subView);
    setCatalogMountKey((k) => k + 1);
    selectPortalTab('CATALOG', subView);
  };

  const handleSmartNotifCta = async (n: SmartNotification) => {
    await trackSmartNotificationAction(n.id, 'CTA_CLICK', n.ctaTargetType, n.ctaTargetValue);
    await markSmartNotificationRead(n.id, true);
    setSessionDismissedIds((prev) => [...prev, n.id]);
    setNotifHistoryOpen(false);

    if (n.ctaTargetType === 'COMPANY') {
      navigateToCatalog(n.ctaTargetValue || n.company || 'ALL');
    } else if (n.ctaTargetType === 'PRODUCT') {
      const prod = products.find((p) => p.id === n.ctaTargetValue || p.id === n.productId);
      navigateToCatalog(prod?.company || 'ALL', prod?.name || n.productName || n.ctaTargetValue || '');
    } else if (n.ctaTargetType === 'SCHEME') {
      selectPortalTab('SCHEMES');
    } else {
      const pageUpper = (n.ctaTargetValue || 'CATALOG').toUpperCase();
      if (['DASHBOARD', 'CATALOG', 'CART', 'ORDERS', 'INVOICES', 'PAYMENTS', 'SCHEMES', 'COMPLAINTS', 'CONTACT'].includes(pageUpper)) {
        selectPortalTab(pageUpper as PortalTab);
      } else {
        selectPortalTab('CATALOG');
      }
    }
  };

  const handleDismissPopup = async (n: SmartNotification) => {
    setSessionDismissedIds((prev) => [...prev, n.id]);
    await markSmartNotificationRead(n.id, true);
  };

  const handleAddToCart = (prod: Product) => {
    if (isOrderLocked) return;
    if (prod.availability && prod.availability !== 'AVAILABLE') return;
    const cur = qtyInputs[prod.id] || { cartons: 1, pieces: 0 };
    if (cur.cartons === 0 && cur.pieces === 0) return;

    setCart((prev) => {
      const idx = prev.findIndex((l) => l.product.id === prod.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = {
          product: prod,
          cartons: copy[idx].cartons + cur.cartons,
          pieces: copy[idx].pieces + cur.pieces,
        };
        return copy;
      }
      return [...prev, { product: prod, cartons: cur.cartons, pieces: cur.pieces }];
    });
    setQtyInputs((prev) => ({ ...prev, [prod.id]: { cartons: 0, pieces: 0 } }));
  };

  const handleLoadReorderItems = (items: Array<{ product: Product; cartons: number; pieces: number }>) => {
    if (isOrderLocked || items.length === 0) return;
    setCart((prev) => {
      const copy = [...prev];
      items.forEach((entry) => {
        const idx = copy.findIndex((l) => l.product.id === entry.product.id);
        if (idx >= 0) {
          copy[idx] = {
            product: entry.product,
            cartons: copy[idx].cartons + entry.cartons,
            pieces: copy[idx].pieces + entry.pieces,
          };
        } else {
          copy.push({ product: entry.product, cartons: entry.cartons, pieces: entry.pieces });
        }
      });
      return copy;
    });
    setActiveTab('CART');
  };

  const totalCartCartons = cart.reduce((s, c) => s + c.cartons, 0);
  const totalCartPieces = cart.reduce((s, c) => s + c.pieces, 0);
  const totalCartUnits = cart.reduce(
    (s, c) => s + c.cartons * (c.product.casePack || 1) + c.pieces,
    0
  );

  const handleConfirmOrder = async () => {
    if (cart.length === 0 || isOrderLocked) return;
    if (mustAcceptTerms) {
      setTermsModalDismissed(false);
      setOrderError(
        isHindi
          ? 'ऑर्डर सबमिट करने से पहले कृपया नियम एवं शर्तें (Terms & Conditions) स्वीकार करें।'
          : 'Please accept the published Terms & Conditions before placing an order.'
      );
      return;
    }

    setPlacingOrder(true);
    setOrderError(null);
    const itemsPayload = cart.map((l) => ({
      productId: l.product.id,
      productName: l.product.name,
      unit: l.product.unit,
      casePack: l.product.casePack || 1,
      cartons: l.cartons,
      pieces: l.pieces,
      quantity: l.cartons * (l.product.casePack || 1) + l.pieces,
      unitRate: 0,
      rate: 0,
      total: 0,
    }));
    const notesStr = [deliveryInstructions, orderNotes].filter(Boolean).join(' | ');

    if (!offlineSync.isOnline) {
      try {
        await offlineSync.saveOfflineDraft({
          retailerId: currentRetailer.id,
          retailerName: currentRetailer.shopName,
          village: currentRetailer.village,
          source: 'RETAILER_SELF',
          items: itemsPayload,
          estimatedTotal: 0,
          syncStatus: 'PENDING_SYNC',
          paymentType: orderPaymentType === 'CASH' ? 'CASH' : 'CREDIT',
          deliveryNotes: notesStr,
        });
        setCart([]);
        setDeliveryInstructions('');
        setOrderNotes('');
        setOrderBanner(t(language, 'offline.offlineOrderNotReceived'));
        selectPortalTab('DASHBOARD');
      } catch (err) {
        setOrderError(err instanceof Error ? err.message : 'Offline draft failed');
      } finally {
        setPlacingOrder(false);
      }
      return;
    }

    try {
      const created = await createOrder({
        retailerId: currentRetailer.id,
        retailerName: currentRetailer.shopName,
        retailerPhone: currentRetailer.phone,
        village: currentRetailer.village,
        beatId: '',
        salesmanId: currentUser.id,
        salesmanName: currentUser.name,
        placedByRole: 'RETAILER',
        items: itemsPayload,
        subtotal: 0,
        schemeDiscount: 0,
        taxAmount: 0,
        totalAmount: 0,
        paymentType: orderPaymentType,
        isEmergency: false,
        deliveryNotes: notesStr,
      });

      setCart([]);
      setDeliveryInstructions('');
      setOrderNotes('');
      setOrderBanner(
        isHindi
          ? `ऑर्डर सफलतापूर्वक दर्ज हो गया! Order ID: ${created?.orderNumber || ''}${created?.nextDayProcessing ? ' (Next-Day Processing after cut-off)' : ''}`
          : `Order confirmed! ID: ${created?.orderNumber || ''}${created?.nextDayProcessing ? ' (Scheduled for Next-Day Processing)' : ''}`
      );
      setActiveTab('ORDERS');
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Order failed');
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleRepeatOrder = (order: Order) => {
    if (isOrderLocked) return;
    const nextCart: CartLine[] = [];
    for (const it of order.items) {
      const prod = products.find((p) => p.id === it.productId);
      if (prod && (!prod.availability || prod.availability === 'AVAILABLE')) {
        nextCart.push({
          product: prod,
          cartons: it.cartons ?? Math.floor(it.quantity / (prod.casePack || 1)),
          pieces: it.pieces ?? it.quantity % (prod.casePack || 1),
        });
      }
    }
    setCart(nextCart);
    setActiveTab('CART');
  };

  const openModificationModal = (order: Order) => {
    const map: Record<string, { cartons: number; pieces: number }> = {};
    order.items.forEach((it) => {
      map[it.productId] = {
        cartons: it.cartons ?? Math.floor(it.quantity / (it.casePack || 1)),
        pieces: it.pieces ?? it.quantity % (it.casePack || 1),
      };
    });
    setModQtyMap(map);
    setModReason('');
    setModError(null);
    setModOrder(order);
  };

  const handleSubmitModification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modOrder || !modReason.trim()) return;
    setModSubmitting(true);
    setModError(null);
    const requestedItems = modOrder.items
      .map((it) => {
        const q = modQtyMap[it.productId] || { cartons: it.cartons || 0, pieces: it.pieces || 0 };
        const totalQ = q.cartons * (it.casePack || 1) + q.pieces;
        return {
          productId: it.productId,
          productName: it.productName,
          cartons: q.cartons,
          pieces: q.pieces,
          quantity: totalQ,
        };
      })
      .filter((x) => x.quantity > 0);

    if (requestedItems.length === 0) {
      setModError('At least one product with positive quantity is required.');
      setModSubmitting(false);
      return;
    }

    const res = await submitOrderModificationRequest(modOrder.id, {
      requestedItems,
      reason: modReason.trim(),
    });
    setModSubmitting(false);
    if (!res.success) {
      setModError(res.error || 'Modification request failed');
    } else {
      setModOrder(null);
      setOrderBanner(
        isHindi
          ? 'ऑर्डर बदलाव अनुरोध सफलतापूर्वक एडमिन/बिलर को भेज दिया गया।'
          : 'Order modification request submitted for Admin/Biller review.'
      );
    }
  };

  const paymentRestriction = myActiveRestrictions.find((r) =>
    ['ONLINE_PAYMENT', 'ACCOUNT_RESTRICTED'].includes(r.rightKey)
  );

  const quickActions: Array<{
    id: PortalTab | 'PROFILE' | 'REORDER' | 'PAYMENT_HISTORY';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    disabled?: boolean;
  }> = [
    { id: 'CATALOG', label: t(language, 'shop.placeNewOrder'), icon: ShoppingBag, disabled: isOrderLocked },
    { id: 'REORDER', label: t(language, 'shop.smartReorder'), icon: RefreshCw, disabled: isOrderLocked },
    { id: 'CATALOGUE', label: t(language, 'catalogue.title'), icon: BookOpen, badge: accessibleCatalogues.length > 0 ? accessibleCatalogues.length : undefined },
    { id: 'ORDERS', label: t(language, 'shop.myOrders'), icon: Package },
    { id: 'PAYMENTS', label: t(language, 'shop.paymentCentre'), icon: CreditCard, disabled: Boolean(paymentRestriction) },
    { id: 'RETAILER_UPDATES', label: t(language, 'updates.title'), icon: Bell },
    { id: 'INVOICES', label: t(language, 'shop.downloadInvoice'), icon: FileText },
    { id: 'SCHEMES', label: t(language, 'shop.schemesAndOffers'), icon: Sparkles },
    { id: 'COMPLAINTS', label: t(language, 'shop.complaintsSupport'), icon: MessageSquare },
    { id: 'CART', label: t(language, 'shop.viewCart'), icon: ShoppingCart, badge: cart.length > 0 ? cart.length : undefined },
  ];

  const pendingSubstitutionsForRetailer = productSubstitutionRequests.filter(
    (s) => s.retailerId === currentRetailer.id && s.shopkeeperConsent === 'PENDING'
  );

  const sidebarMenus: SidebarMenuNode[] = useMemo(
    () =>
      ROLE_MENU_REGISTRY.RETAILER.map((m) => ({
        ...m,
        badgeCount:
          m.key === 'RT_CATALOG' && cart.length > 0
            ? cart.length
            : m.key === 'RT_CATALOGUE' && accessibleCatalogues.length > 0
            ? accessibleCatalogues.length
            : m.key === 'RT_ORDERS' && pendingOrdersCount + outForDeliveryCount > 0
            ? pendingOrdersCount + outForDeliveryCount
            : m.key === 'RT_SUPPORT' && unreadSmartCount > 0
            ? unreadSmartCount
            : undefined,
        subBadges: {
          RT_CAT_CART: cart.length,
          RT_CATALOGUE_VIEW: accessibleCatalogues.length,
          RT_ORD_TRACK: myOrders.length,
          RT_ORD_INVOICES: myOrders.filter((o) => Boolean(o.busyInvoiceNumber)).length,
          RT_SUP_COMPLAINTS: complaints.filter((c) => c.retailerId === currentRetailer.id && c.status !== 'RESOLVED').length + unreadSmartCount,
        },
      })),
    [cart.length, accessibleCatalogues.length, pendingOrdersCount, outForDeliveryCount, unreadSmartCount, myOrders, complaints, currentRetailer.id]
  );

  const handleSelectSidebar = (menuKey: string, subKey: string) => {
    setActiveMenuKey(menuKey);
    setActiveSubmenuKey(subKey);
    if (menuKey === 'RT_DASHBOARD') setActiveTab('DASHBOARD');
    else if (menuKey === 'RT_CATALOG') {
      if (subKey === 'RT_CAT_CART') setActiveTab('CART');
      else {
        setCatalogSubView('BROWSE');
        setActiveTab('CATALOG');
      }
    } else if (menuKey === 'RT_CATALOGUE') {
      setActiveTab('CATALOGUE');
    } else if (menuKey === 'RT_RETAILER_UPDATES') {
      setActiveTab('RETAILER_UPDATES');
    } else if (menuKey === 'RT_ORDERS') {
      setActiveTab(subKey === 'RT_ORD_INVOICES' ? 'INVOICES' : 'ORDERS');
    } else if (menuKey === 'RT_PAYMENTS') {
      setActiveTab(subKey === 'RT_PAY_SCHEMES' ? 'SCHEMES' : 'PAYMENTS');
    } else if (menuKey === 'RT_SUPPORT') {
      setActiveTab(subKey === 'RT_SUP_CONTACT' ? 'CONTACT' : 'COMPLAINTS');
    } else if (menuKey === 'RT_ACCOUNT') {
      setActiveTab('ACCOUNT');
    }
  };

  return (
    <RoleSidebarLayout
      roleTitle={currentRetailer.shopName}
      roleTitleHi={currentRetailer.village}
      userName={currentUser.name}
      employeeId={currentRetailer.retailerCode || currentRetailer.id}
      menus={sidebarMenus}
      activeMenuKey={activeMenuKey}
      activeSubmenuKey={activeSubmenuKey}
      onSelect={handleSelectSidebar}
      bottomNavOverride={[
        {
          key: 'home',
          label: 'Home',
          hindi: 'होम',
          menuKey: 'RT_DASHBOARD',
          submenuKey: 'RT_DASH_HOME',
          icon: <LayoutDashboard className="w-4 h-4" />,
        },
        {
          key: 'catalog',
          label: 'Catalog',
          hindi: 'कैटलॉग',
          menuKey: 'RT_CATALOG',
          submenuKey: 'RT_CAT_BROWSE',
          icon: <ShoppingBag className="w-4 h-4" />,
        },
        {
          key: 'cart',
          label: 'Cart',
          hindi: 'कार्ट',
          menuKey: 'RT_CATALOG',
          submenuKey: 'RT_CAT_CART',
          icon: <ShoppingCart className="w-4 h-4" />,
          badgeCount: cart.length,
        },
        {
          key: 'orders',
          label: 'Orders',
          hindi: 'ऑर्डर',
          menuKey: 'RT_ORDERS',
          submenuKey: 'RT_ORD_TRACK',
          icon: <Package className="w-4 h-4" />,
          badgeCount: pendingOrdersCount,
        },
        {
          key: 'payments',
          label: 'Pay',
          hindi: 'भुगतान',
          menuKey: 'RT_PAYMENTS',
          submenuKey: 'RT_PAY_CENTRE',
          icon: <CreditCard className="w-4 h-4" />,
        },
      ]}
      headerActions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setNotifHistoryOpen(true)}
            className="relative mi-btn-outline p-2 rounded-xl"
            title={isHindi ? 'सूचना इतिहास' : 'Notifications'}
          >
            <Bell className="w-4 h-4" />
            {unreadSmartCount > 0 && (
              <span className="absolute -top-1 -right-1 px-1 min-w-[16px] h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadSmartCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => selectPortalTab('CART')}
            className="mi-btn-primary px-3 py-1.5 text-xs whitespace-nowrap shrink-0"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span className="tabular-nums">{isHindi ? 'कार्ट' : 'Cart'} ({cart.length})</span>
          </button>
        </div>
      }
    >
      {/* Main Content */}
      <div className="space-y-5 text-[var(--erp-text)]">
        {/* Mandatory Pending Terms Alert Banner */}
        {mustAcceptTerms && (
          <div className="mi-card p-4 bg-[#13A89E]/10 border-[#13A89E]/30 text-[var(--erp-text)] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="font-bold text-sm flex items-center gap-1.5 text-[#0F8C84] dark:text-[#7EE6DE]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  {isHindi
                    ? `नया व्यापार नियम संस्करण v${latestPublishedTerms?.versionNumber} स्वीकृति के लिए लंबित है`
                    : `Terms & Conditions v${latestPublishedTerms?.versionNumber} Requires Acceptance`}
                </span>
              </p>
              <p className="text-[var(--erp-muted)]">
                {isHindi
                  ? 'नया ऑर्डर सबमिट करने से पहले कृपया प्रकाशित शर्तें पढ़ें व स्वीकार करें।'
                  : 'Please review and accept the published terms before submitting a new order.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTermsModalDismissed(false)}
              className="mi-btn-primary px-4 py-2 text-xs shrink-0"
            >
              {isHindi ? 'पढ़ें व स्वीकार करें' : 'Review & Accept'}
            </button>
          </div>
        )}

        {/* Pending Substitution Request Alert */}
        {pendingSubstitutionsForRetailer.length > 0 && (
          <div className="mi-card p-4 bg-[#E5B86B]/16 border-[#E5B86B]/40 text-[var(--erp-text)] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="font-bold text-sm text-[#8E6114] dark:text-[#E5B86B]">
                {isHindi
                  ? `${pendingSubstitutionsForRetailer.length} उत्पाद प्रतिस्थापन (Substitution) आपकी सहमति के लिए लंबित है`
                  : `${pendingSubstitutionsForRetailer.length} Product Substitution Request(s) Need Your Consent`}
              </p>
              <p className="text-[var(--erp-muted)]">
                Please accept or decline in My Orders before dispatch.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('ORDERS')}
              className="mi-btn-secondary px-3.5 py-2 text-xs shrink-0"
            >
              View in Orders
            </button>
          </div>
        )}

        {/* Shopkeeper Rights Disabled & Account Hold Notices (Public Reason Only — Never internalNote) */}
        {(isOrderLocked || myActiveRestrictions.length > 0) && (
          <div className="mi-card p-4 bg-[#E5B86B]/14 border-[#E5B86B]/40 text-[var(--erp-text)] text-xs space-y-2.5">
            {isManualHold || currentRetailer.orderLocked ? (
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-bold text-sm text-[#8E6114] dark:text-[#E5B86B]">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <span>
                    {isManualHold
                      ? isHindi
                        ? 'अकाउंट मैनुअल होल्ड पर है (Manual Hold Active)'
                        : 'Manual Account Hold Active — New Orders Paused'
                      : isHindi
                      ? 'अस्थायी ऑर्डर लॉक सक्रिय (Temporary Order Lock Active)'
                      : 'Temporary Order Lock Active — New Orders Paused'}
                  </span>
                </div>
                <p className="font-semibold">
                  {isHindi ? 'कारण:' : 'Reason:'}{' '}
                  {isManualHold
                    ? currentRetailer.manualHoldReason || 'Admin manual hold'
                    : currentRetailer.orderLockReason || 'बकाया भुगतान लंबित / Account hold'}
                </p>
                {(currentRetailer.manualHoldReleaseCondition ||
                  currentRetailer.orderUnlockCondition ||
                  currentRetailer.unlockCondition) && (
                  <p className="text-[var(--erp-muted)]">
                    <strong>{isHindi ? 'अनलॉक शर्त:' : 'Unlock Condition:'}</strong>{' '}
                    {isManualHold
                      ? currentRetailer.manualHoldReleaseCondition
                      : currentRetailer.orderUnlockCondition || currentRetailer.unlockCondition}
                  </p>
                )}
              </div>
            ) : null}

            {myActiveRestrictions.map((rest) => (
              <div key={rest.id} className="p-2.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[#8E6114] dark:text-[#E5B86B]">
                    Disabled Right: {rest.rightKey.replace(/_/g, ' ')}
                    {rest.affectedCompanies?.length ? ` (${rest.affectedCompanies.join(', ')})` : ''}
                  </p>
                  <p className="text-[var(--erp-text)]">Reason: {rest.reason}</p>
                  {rest.expiryDate && (
                    <p className="text-[11px] text-[var(--erp-muted)] font-mono">
                      Valid till: {rest.expiryDate} ({rest.restrictionType})
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('CONTACT')}
                  className="mi-btn-secondary px-3 py-1.5 text-xs shrink-0"
                >
                  <Phone className="w-3 h-3" /> Contact Us
                </button>
              </div>
            ))}

            <p className="text-[11px] text-[var(--erp-muted)]">
              {isHindi
                ? 'आप अभी भी अपने पुराने ऑर्डर, बिल PDF, भुगतान इतिहास व खाता विवरण देख सकते हैं।'
                : 'Your Order History, Invoices, Payments & Ledger remain readable at all times.'}
            </p>
          </div>
        )}

        {(currentRetailer.allowCashOnlyOverride || currentRetailer.paymentType === 'CASH' || currentRetailer.creditFacilityEnabled === false) && (
          <div className="p-3 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/25 text-[#0F8C84] dark:text-[#7EE6DE] text-xs font-semibold">
            {isHindi
              ? 'भुगतान निर्देश: इस खाते के लिए इस समय केवल Prepaid / Cash ऑर्डर मान्य हैं।'
              : 'Payment Instruction: Prepaid / Cash orders are currently active for this account.'}
          </div>
        )}

        {orderBanner && (
          <div className="p-3.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-between">
            <span>{orderBanner}</span>
            <button type="button" onClick={() => setOrderBanner(null)} className="underline cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: DASHBOARD */}
        {activeTab === 'DASHBOARD' && (
          <div className="space-y-5">
            {/* Top Hero Row: Shop Identity + Prominent CURRENT OUTSTANDING Card */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
              <div className="xl:col-span-7 bg-gradient-to-r from-[#142B3B] to-[#203F52] border border-[#13A89E]/25 text-white rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-md">
                <div className="flex items-start gap-4">
                  <SafeImage
                    src={currentRetailer.photoUrl}
                    alt={currentRetailer.shopName}
                    company={currentRetailer.shopName}
                    className="w-14 h-14 rounded-xl object-cover border border-white/20 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-[#E5B86B] uppercase tracking-wider break-words">
                      {tx(language, 'Welcome', 'स्वागत है')}, {currentRetailer.ownerName || currentUser.name} · {currentRetailer.retailerCode || currentRetailer.id}
                    </p>
                    <h2 className="text-lg sm:text-xl font-extrabold text-white break-words leading-snug mt-0.5">
                      {currentRetailer.shopName}
                    </h2>
                    <p className="text-xs text-[#E2EEF4] font-medium mt-0.5">
                      {currentRetailer.village}
                      {currentRetailer.district ? `, ${currentRetailer.district}` : ''}
                      {currentRetailer.pincode ? ` · PIN: ${currentRetailer.pincode}` : ''}
                    </p>
                    <p className="text-[11px] text-[#C8D8E2] mt-0.5 break-words max-w-xl">
                      {currentRetailer.address}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isOrderLocked}
                    onClick={() => navigateToCatalog()}
                    className="mi-btn-primary px-4 py-2.5 text-xs disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{t(language, 'shop.placeNewOrder')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifHistoryOpen(true)}
                    className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <Bell className="w-4 h-4" />
                    <span>{t(language, 'common.notices')}</span>
                    {unreadSmartCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[10px] font-bold tabular-nums">
                        {unreadSmartCount}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* Prominent CURRENT OUTSTANDING Card */}
              <div
                className={`xl:col-span-5 mi-card p-5 flex flex-col justify-between gap-3 border-l-4 ${
                  !showPaymentDueToShopkeeper || !shopVisFlags.showCollectionAmount
                    ? 'border-l-[#13A89E]'
                    : authoritativeOutstanding > 0
                    ? 'border-l-red-600 dark:border-l-red-500'
                    : 'border-l-emerald-600 dark:border-l-emerald-500'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--erp-muted)]">
                      {t(language, 'shop.currentOutstanding')}
                    </p>
                    {!showPaymentDueToShopkeeper || !shopVisFlags.showCollectionAmount ? (
                      <p className="text-sm font-bold text-[var(--erp-muted)] pt-1">
                        {t(language, 'shop.outstandingHidden')}
                      </p>
                    ) : authoritativeOutstanding > 0 ? (
                      <p className="font-mono text-3xl sm:text-4xl font-extrabold text-red-600 dark:text-red-400 tabular-nums tracking-tight">
                        ₹{authoritativeOutstanding.toLocaleString('en-IN')}
                      </p>
                    ) : (
                      <p className="font-mono text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        ₹0 · {t(language, 'shop.allDuesCleared')}
                      </p>
                    )}
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)] text-[10px] font-bold text-[var(--erp-text)] shrink-0">
                    {pendingInvoicesCount} {t(language, 'shop.pendingInvoices')}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--erp-border)]">
                  <div className="text-[11px] text-[var(--erp-muted)] space-y-0.5">
                    <div>
                      {t(language, 'common.lastUpdated')}:{' '}
                      <strong className="text-[var(--erp-text)] tabular-nums">
                        {outstandingSummary?.lastUpdatedAt || currentRetailer.busyOutstandingUpdatedAt
                          ? new Date(
                              outstandingSummary?.lastUpdatedAt || currentRetailer.busyOutstandingUpdatedAt || ''
                            ).toLocaleString('en-IN')
                          : tx(language, 'Verified Ledger', 'सत्यापित लेज़र')}
                      </strong>
                    </div>
                    {shopVisFlags.showPaymentAmount && paymentUnderVerificationTotal > 0 && (
                      <div className="text-amber-700 dark:text-amber-300 font-semibold tabular-nums">
                        {t(language, 'shop.underVerification')}: ₹{paymentUnderVerificationTotal.toLocaleString('en-IN')}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(paymentRestriction)}
                    onClick={() => selectPortalTab('PAYMENTS')}
                    className="mi-btn-primary px-4 py-2 text-xs whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>{t(language, 'shop.payNow')}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Active Daily Delivery OTP Banner for Shopkeeper */}
            {myOrders
              .map((o) => ({ order: o, otp: getOrderOtp(o), card: activeRetailerOtps.find((c) => c.orderId === o.id) }))
              .filter(
                ({ order: o, otp }) =>
                  otp &&
                  !o.deliveryOtpVerified &&
                  ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status)
              )
              .map(({ order: o, otp, card }) => (
                <div
                  key={`otp-${o.id}`}
                  className="mi-card p-4 bg-[#13A89E]/12 border-[#13A89E]/40 text-[var(--erp-text)] flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-bold text-sm text-[#0F8C84] dark:text-[#7EE6DE]">
                      {isHindi
                        ? `आज का डिलीवरी OTP सक्रिय है (${o.orderNumber})`
                        : `Active Daily Delivery OTP (${o.orderNumber})`}
                    </p>
                    <p className="text-[11px] text-[var(--erp-muted)]">
                      {isHindi
                        ? 'डिलीवरी बॉय के दुकान पर माल सौंपते समय ही यह 6-अंकीय OTP बताएं। आज रात 12:00 बजे IST तक मान्य।'
                        : 'Share this 6-digit OTP only when inspecting & receiving delivered goods. Valid Today Until Midnight IST.'}
                    </p>
                    {(card?.deliveryBoyName || o.deliveryBoyName) && (
                      <p className="text-[11px] font-semibold text-[var(--erp-text)]">
                        Delivery Rider: {card?.deliveryBoyName || o.deliveryBoyName}
                        {card?.deliveryBoyPhone || o.deliveryBoyPhone ? ` (${card?.deliveryBoyPhone || o.deliveryBoyPhone})` : ''}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <span className="font-mono text-xl font-black tracking-widest px-4 py-1.5 bg-[var(--erp-surface)] border-2 border-[#13A89E] rounded-xl tabular-nums text-[var(--erp-text)]">
                      {otp}
                    </span>
                    {typeof Notification !== 'undefined' && Notification.permission === 'default' && (
                      <button
                        type="button"
                        onClick={() => void Notification.requestPermission()}
                        className="text-[10px] font-bold text-[#13A89E] hover:underline cursor-pointer"
                      >
                        Enable Instant Push Alerts
                      </button>
                    )}
                  </div>
                </div>
              ))}

            {querySuccessMsg && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-between">
                <span>{querySuccessMsg}</span>
                <button type="button" onClick={() => setQuerySuccessMsg(null)} className="cursor-pointer font-bold">
                  ✕
                </button>
              </div>
            )}

            {/* Clean Quick Action Grid (No Schemes Embedded Here) */}
            <div className="mi-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-[var(--erp-text)]">
                {t(language, 'shop.quickActions')}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {quickActions.map((qa) => (
                  <button
                    key={qa.id}
                    type="button"
                    disabled={qa.disabled}
                    onClick={() => {
                      if (qa.id === 'PROFILE') selectPortalTab('ACCOUNT');
                      else if (qa.id === 'REORDER') navigateToCatalog('ALL', '', 'REORDER');
                      else if (qa.id === 'CATALOG') navigateToCatalog('ALL', '', 'BROWSE');
                      else if (qa.id === 'PAYMENT_HISTORY') selectPortalTab('PAYMENTS');
                      else selectPortalTab(qa.id);
                    }}
                    className="relative p-3.5 rounded-xl bg-[var(--erp-surface-2)] hover:bg-[#142B3B] dark:hover:bg-[#13A89E] hover:text-white border border-[var(--erp-border)] text-left transition flex flex-col gap-2 cursor-pointer group disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <qa.icon className="w-4 h-4 text-[#13A89E] group-hover:text-[#E5B86B] dark:group-hover:text-white shrink-0" />
                      {qa.badge !== undefined && (
                        <span className="px-1.5 py-0.5 rounded-full bg-[#13A89E] text-white text-[10px] font-bold tabular-nums">
                          {qa.badge}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold leading-snug">{qa.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Dedicated Active Offers & Schemes Section BELOW Quick Actions */}
            <div className="mi-card p-5 space-y-3.5 text-xs">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-2.5">
                <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#E5B86B]" />
                  <span>{t(language, 'shop.activeOffersAndSchemes')}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => selectPortalTab('SCHEMES')}
                  className="font-bold text-[#13A89E] hover:underline cursor-pointer"
                >
                  {t(language, 'common.viewAll')} →
                </button>
              </div>

              {expiringSoonSchemes.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <p className="font-bold text-amber-900 dark:text-amber-200">
                    {isHindi
                      ? `${expiringSoonSchemes.length} स्कीम जल्द समाप्त होने वाली हैं`
                      : `${expiringSoonSchemes.length} Scheme(s) Expiring Within 3 Days`}
                    :{' '}
                    <span className="font-normal">
                      {expiringSoonSchemes.map((s) => `${s.title} (${s.endDate})`).join(' · ')}
                    </span>
                  </p>
                </div>
              )}

              {publishedSchemeShowcase.length > 0 || schemes.filter((s) => s.isActive && (!s.endDate || s.endDate >= todayStr)).length > 0 || activeBanners.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {publishedSchemeShowcase.slice(0, 3).map((sch) => (
                    <div
                      key={sch.id}
                      onMouseEnter={() => void trackSchemeEvent(sch.id, 'seen')}
                      className="rounded-xl border border-amber-500/40 bg-[var(--erp-surface-2)] p-4 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                          <span>{sch.brandOrCompany || sch.templateKey.replace(/_/g, ' ')}</span>
                          {sch.endDate && (
                            <span>
                              {t(language, 'shop.validTill')} {sch.endDate}
                            </span>
                          )}
                        </div>
                        <h4 className="text-sm font-bold text-[var(--erp-text)]">
                          {isHindi && sch.titleHi ? sch.titleHi : sch.titleEn}
                        </h4>
                        <p className="text-[var(--erp-muted)] leading-snug">
                          {isHindi && sch.descriptionHi ? sch.descriptionHi : sch.descriptionEn}
                        </p>
                        {sch.promoOfferText && (
                          <p className="font-bold text-emerald-700 dark:text-emerald-300">{sch.promoOfferText}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={isOrderLocked}
                        onClick={() => {
                          void trackSchemeEvent(sch.id, 'click');
                          navigateToCatalog('ALL', sch.productName || sch.brandOrCompany || '');
                        }}
                        className="mi-btn-primary w-full py-2 text-xs disabled:opacity-45"
                      >
                        {t(language, 'shop.orderEligibleItems')}
                      </button>
                    </div>
                  ))}

                  {schemes
                    .filter((s) => s.isActive && (!s.endDate || s.endDate >= todayStr))
                    .slice(0, Math.max(0, 3 - publishedSchemeShowcase.length))
                    .map((sch) => (
                      <div
                        key={sch.id}
                        className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-4 flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-[#13A89E]">
                            <span>{sch.company || sch.type.replace(/_/g, ' ')}</span>
                            <span>
                              {t(language, 'shop.validTill')} {sch.endDate}
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-[var(--erp-text)]">{sch.title}</h4>
                          <p className="text-[var(--erp-muted)] leading-snug">{sch.description}</p>
                        </div>
                        <button
                          type="button"
                          disabled={isOrderLocked}
                          onClick={() => navigateToCatalog(sch.company || 'ALL', '')}
                          className="mi-btn-primary w-full py-2 text-xs disabled:opacity-45"
                        >
                          {t(language, 'shop.orderEligibleItems')}
                        </button>
                      </div>
                    ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--erp-muted)] py-2">{t(language, 'shop.noActiveSchemes')}</p>
              )}
            </div>

            {/* Smart Dashboard Banners & Announcements */}
            {(dashboardBannerNotifs.length > 0 || targetedAnnouncements.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {dashboardBannerNotifs.map((n) => (
                  <div
                    key={n.id}
                    className={`mi-card p-4 flex flex-col justify-between gap-3 text-xs ${
                      n.priority === 'URGENT'
                        ? 'border-rose-500/45 bg-rose-500/8'
                        : n.priority === 'IMPORTANT'
                        ? 'border-amber-500/45 bg-amber-500/8'
                        : ''
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {n.bannerImageUrl && (
                        <SafeImage
                          src={n.bannerImageUrl}
                          alt={n.titleEn}
                          company={n.company}
                          className="w-16 h-16 rounded-lg object-cover border border-[var(--erp-border)] shrink-0"
                        />
                      )}
                      <div className="space-y-1 flex-1 min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--erp-muted)]">
                          {n.category.replace(/_/g, ' ')}
                          {n.company ? ` · ${n.company}` : ''}
                          {n.expiryDate ? ` · ${t(language, 'shop.validTill')} ${n.expiryDate}` : ''}
                        </p>
                        <h4 className="text-sm font-bold text-[var(--erp-text)]">
                          {isHindi && n.titleHi ? n.titleHi : n.titleEn}
                        </h4>
                        <p className="text-[var(--erp-muted)]">{isHindi && n.contentHi ? n.contentHi : n.contentEn}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button type="button" onClick={() => handleSmartNotifCta(n)} className="mi-btn-primary px-3 py-1.5 text-xs">
                        {isHindi && n.ctaTextHi ? n.ctaTextHi : n.ctaText || t(language, 'common.viewDetails')}
                      </button>
                    </div>
                  </div>
                ))}
                {targetedAnnouncements.map((ann) => (
                  <div key={ann.id} className="mi-card p-3.5 bg-amber-500/10 border-amber-500/35 text-xs">
                    <p className="font-bold text-[var(--erp-text)]">{ann.title}</p>
                    <p className="text-[var(--erp-muted)] mt-0.5">{ann.message}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Active Popup Scheme Modal (WCAG Contrast Safe) */}
            {activePopupScheme && (() => {
              const schemePalette = getAccessiblePopupColors({
                bgColor: activePopupScheme.bgColor,
                textColor: activePopupScheme.textColor,
                accentColor: activePopupScheme.accentColor,
              });
              return (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
                  <div
                    className="max-w-md w-full rounded-2xl border-2 p-5 shadow-2xl space-y-3"
                    style={{
                      backgroundColor: schemePalette.bg,
                      color: schemePalette.text,
                      borderColor: schemePalette.accentBg,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider">
                      <span style={{ color: schemePalette.badgeText }}>
                        {activePopupScheme.brandOrCompany} · {activePopupScheme.templateKey.replace(/_/g, ' ')}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleClosePopupScheme(activePopupScheme.id, false)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${schemePalette.closeBtnClass}`}
                      >
                        ✕
                      </button>
                    </div>
                    <h4 className="text-lg font-black leading-snug" style={{ color: schemePalette.text }}>
                      {isHindi && activePopupScheme.titleHi ? activePopupScheme.titleHi : activePopupScheme.titleEn}
                    </h4>
                    {activePopupScheme.promoOfferText && (
                      <div
                        className="inline-block px-3 py-1 rounded-lg text-xs font-black"
                        style={{
                          backgroundColor: schemePalette.accentBg,
                          color: schemePalette.accentText,
                        }}
                      >
                        {activePopupScheme.promoOfferText}
                      </div>
                    )}
                    <p className="text-xs leading-relaxed" style={{ color: schemePalette.mutedText }}>
                      {isHindi && activePopupScheme.descriptionHi ? activePopupScheme.descriptionHi : activePopupScheme.descriptionEn}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-2">
                      <span className="text-[11px] font-mono font-semibold" style={{ color: schemePalette.mutedText }}>
                        {t(language, 'shop.validTill')} {activePopupScheme.endDate}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          handleClosePopupScheme(activePopupScheme.id, true);
                          navigateToCatalog('ALL', activePopupScheme.productName || activePopupScheme.brandOrCompany || '');
                        }}
                        className="px-4 py-2 rounded-xl font-bold text-xs cursor-pointer shadow-sm"
                        style={{
                          backgroundColor: schemePalette.accentBg,
                          color: schemePalette.accentText,
                        }}
                      >
                        {t(language, 'shop.orderEligibleItems')}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Active Billing Desk / Admin Notices */}
            {myNotices.length > 0 && (
              <div className="mi-card p-4 border-indigo-500/30 space-y-2.5">
                <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-indigo-500" />
                  <span>
                    {isHindi ? `कंपनी / बिलिंग डेस्क नोटिस (${myNotices.length})` : `Company & Billing Notices (${myNotices.length})`}
                  </span>
                </h3>
                <div className="space-y-2">
                  {myNotices.map((n) => (
                    <div
                      key={n.id}
                      className={`p-3 rounded-lg border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        n.readByRetailer
                          ? 'bg-[var(--erp-surface-2)] border-[var(--erp-border)] text-[var(--erp-muted)]'
                          : 'bg-indigo-500/10 border-indigo-500/35 text-[var(--erp-text)]'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[10px] uppercase px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                            {n.category.replace(/_/g, ' ')}
                          </span>
                          <span className="font-bold">{n.title}</span>
                          {!n.readByRetailer && <span className="text-[10px] font-bold text-rose-500">· NEW</span>}
                        </div>
                        <p>{n.message}</p>
                        <p className="text-[10px] text-[var(--erp-muted)]">
                          From: {n.sentByName} ({n.sentByRole}) · {new Date(n.createdAt).toLocaleDateString('en-IN')}
                        </p>
                      </div>
                      {!n.readByRetailer && (
                        <button type="button" onClick={() => markNoticeRead(n.id)} className="mi-btn-primary px-3 py-1.5 text-[11px] shrink-0">
                          {tx(language, 'Mark as Read', 'पठित चिह्नित करें')}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Financial & Order KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
              {shopVisFlags.showPaymentAmount && (
                <div className="mi-card p-4 border-amber-500/30">
                  <p className="text-[var(--erp-muted)] font-semibold">{t(language, 'shop.underVerification')}</p>
                  <p className="text-lg font-bold font-mono text-amber-700 dark:text-amber-300 tabular-nums mt-1">
                    ₹{paymentUnderVerificationTotal.toLocaleString('en-IN')}
                  </p>
                </div>
              )}
              {shopVisFlags.showPaymentAmount && (
                <div className="mi-card p-4 border-emerald-500/30">
                  <p className="text-[var(--erp-muted)] font-semibold">{t(language, 'shop.totalVerifiedPaid')}</p>
                  <p className="text-lg font-bold font-mono text-emerald-700 dark:text-emerald-300 tabular-nums mt-1">
                    ₹{totalVerifiedPayments.toLocaleString('en-IN')}
                  </p>
                </div>
              )}
              <div className="mi-card p-4">
                <p className="text-[var(--erp-muted)] font-semibold">{t(language, 'shop.lastPayment')}</p>
                <p className="text-sm font-bold font-mono text-[var(--erp-text)] tabular-nums mt-1">
                  {shopVisFlags.showPaymentAmount ? `₹${lastPaymentAmountDisplay.toLocaleString('en-IN')}` : 'Verified'}
                </p>
                <p className="text-[10px] text-[var(--erp-muted)] mt-0.5 tabular-nums">{lastPaymentDateDisplay}</p>
              </div>
              <div className="mi-card p-4">
                <p className="text-[var(--erp-muted)] font-semibold">{t(language, 'shop.paymentMode')}</p>
                <p className="text-sm font-bold text-[var(--erp-text)] mt-1 leading-snug">{shopkeeperPaymentModeLabel}</p>
              </div>
              <div className="mi-card p-4">
                <p className="text-[var(--erp-muted)] font-semibold">{t(language, 'shop.activeOrders')}</p>
                <p className="text-lg font-bold font-mono text-[var(--erp-text)] tabular-nums mt-1">
                  {pendingOrdersCount + approvedOrdersCount}
                </p>
              </div>
              <div className="mi-card p-4">
                <p className="text-[var(--erp-muted)] font-semibold">{t(language, 'shop.outForDelivery')}</p>
                <p className="text-lg font-bold font-mono text-sky-700 dark:text-sky-300 tabular-nums mt-1">{outForDeliveryCount}</p>
              </div>
              <div className="mi-card p-4">
                <p className="text-[var(--erp-muted)] font-semibold">{t(language, 'shop.deliveredOrders')}</p>
                <p className="text-lg font-bold font-mono text-emerald-700 dark:text-emerald-300 tabular-nums mt-1">{deliveredOrdersCount}</p>
              </div>
              {companySettings.shopkeeperCreditPolicy?.showOpeningBalanceToShopkeeper &&
                currentRetailer.openingBalance !== undefined &&
                currentRetailer.openingBalance > 0 && (
                  <div className="mi-card p-4">
                    <p className="text-[var(--erp-muted)] font-semibold">{t(language, 'shop.openingBalance')}</p>
                    <p className="text-lg font-bold font-mono text-indigo-700 dark:text-indigo-300 tabular-nums mt-1">
                      ₹{currentRetailer.openingBalance.toLocaleString('en-IN')}{' '}
                      <span className="text-[10px] font-bold">({currentRetailer.openingBalanceType === 'CREDIT' ? 'CR' : 'DR'})</span>
                    </p>
                    {currentRetailer.openingBalanceAsOnDate && (
                      <p className="text-[10px] text-[var(--erp-muted)]">As on {currentRetailer.openingBalanceAsOnDate}</p>
                    )}
                  </div>
                )}
            </div>

            {/* Applicable Payment Instructions & Verified BUSY Ledger Reference */}
            <div className="mi-card p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#13A89E]" />
                  <span>{t(language, 'shop.busyLedgerStatus')}</span>
                </h3>
                <span
                  className={`text-[11px] font-bold ${
                    currentRetailer.temporaryCreditHold
                      ? 'text-rose-600 dark:text-rose-400'
                      : currentRetailer.creditFacilityEnabled === false
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {shopkeeperPaymentModeLabel}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 font-mono tabular-nums">
                {shopVisFlags.showCollectionAmount && (
                  <div>
                    <span className="text-[10px] font-sans text-[var(--erp-muted)] block">
                      {isHindi ? 'सत्यापित BUSY बकाया' : 'BUSY Reference Due'}
                    </span>
                    <strong className="text-red-600 dark:text-red-400">
                      ₹{(currentRetailer.busyOutstandingAmount ?? currentRetailer.currentDue).toLocaleString('en-IN')}
                    </strong>
                  </div>
                )}
                {showPaymentDueToShopkeeper && (
                  <div>
                    <span className="text-[10px] font-sans text-[var(--erp-muted)] block">
                      {isHindi ? 'भुगतान देय नियम' : 'Payment Due Schedule'}
                    </span>
                    <strong>
                      {currentRetailer.creditFacilityEnabled === false
                        ? 'Cash on Order / Delivery'
                        : `${currentRetailer.allowedCreditDays ?? 15} Days`}
                    </strong>
                  </div>
                )}
                <div>
                  <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Last BUSY Sync</span>
                  <strong className="text-[11px]">
                    {currentRetailer.busyOutstandingUpdatedAt
                      ? new Date(currentRetailer.busyOutstandingUpdatedAt).toLocaleDateString('en-IN')
                      : 'Verified Portal Ledger'}
                  </strong>
                </div>
              </div>
              {currentRetailer.temporaryCreditHold && currentRetailer.temporaryCreditHoldReason && (
                <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                  {isHindi ? 'भुगतान निर्देश:' : 'Payment Notice:'} {currentRetailer.temporaryCreditHoldReason}
                </p>
              )}
              {currentRetailer.specialCreditInstructions ? (
                <p className="text-[11px] text-[var(--erp-muted)]">
                  {isHindi ? 'पेमेंट निर्देश:' : 'Payment Instructions:'} {currentRetailer.specialCreditInstructions}
                </p>
              ) : (
                <p className="text-[11px] text-[var(--erp-muted)]">
                  {isHindi
                    ? companySettings.shopkeeperCreditPolicy?.creditTermsSummaryHi ||
                      'भुगतान की शर्तें एवं देय राशि केवल सत्यापित BUSY रिकॉर्ड के अनुसार मान्य होंगी।'
                    : companySettings.shopkeeperCreditPolicy?.creditTermsSummaryEn ||
                      'All outstanding dues and payment terms follow verified BUSY ledger records.'}
                </p>
              )}
            </div>

            {/* New Product Launches & Recently Viewed */}
            {(newLaunchProducts.length > 0 || recentlyViewedProducts.length > 0) && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                {newLaunchProducts.length > 0 && (
                  <div className="mi-card p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[var(--erp-text)]">
                        {isHindi ? 'नए उत्पाद लॉन्च' : 'New Product Launches'}
                      </h3>
                      <button type="button" onClick={() => navigateToCatalog()} className="text-[#13A89E] font-bold hover:underline cursor-pointer">
                        {tx(language, 'Browse All', 'सभी देखें')}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {newLaunchProducts.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => navigateToCatalog(p.company || 'ALL', p.name)}
                          className="p-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] hover:border-[#13A89E] text-left flex items-center gap-2 cursor-pointer"
                        >
                          <SafeImage src={p.imageUrl} alt={p.name} company={p.company} className="w-10 h-10 rounded object-cover shrink-0" />
                          <div className="min-w-0">
                            <p className="font-bold text-[var(--erp-text)] truncate">{p.name}</p>
                            <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">{p.company}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {recentlyViewedProducts.length > 0 && (
                  <div className="mi-card p-4 space-y-2.5">
                    <h3 className="text-sm font-bold text-[var(--erp-text)]">
                      {isHindi ? 'हाल ही में देखे गए उत्पाद' : 'Recently Viewed Products'}
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {recentlyViewedProducts.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => navigateToCatalog(p.company || 'ALL', p.name)}
                          className="p-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] hover:border-[#13A89E] text-left flex items-center gap-2 cursor-pointer"
                        >
                          <SafeImage src={p.imageUrl} alt={p.name} company={p.company} className="w-10 h-10 rounded object-cover shrink-0" />
                          <div className="min-w-0">
                            <p className="font-bold text-[var(--erp-text)] truncate">{p.name}</p>
                            <p className="text-[10px] text-[var(--erp-muted)]">{p.company}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Recent Payments & Contact Us Quick Card */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
              <div className="lg:col-span-7 mi-card p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--erp-text)]">
                    {tx(language, 'Recent Payments', 'हाल के भुगतान')}
                  </h3>
                  <button type="button" onClick={() => selectPortalTab('PAYMENTS')} className="text-xs font-bold text-[#13A89E] hover:underline cursor-pointer">
                    {t(language, 'common.viewAll')}
                  </button>
                </div>
                <div className="divide-y divide-[var(--erp-border)]">
                  {myPayments.slice(0, 4).map((p) => (
                    <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[var(--erp-text)]">{p.receiptNumber}</span>
                        <span className="text-[var(--erp-muted)] ml-2">{p.mode}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {shopVisFlags.showPaymentAmount ? `₹${p.amount.toLocaleString('en-IN')} ` : ''}(
                          {(p.verificationStatus || p.status).replace(/_/g, ' ')})
                        </span>
                        <button type="button" onClick={() => setReceiptPayment(p)} className="mi-btn-outline px-2 py-1 text-[11px]">
                          {tx(language, 'Receipt', 'रसीद')}
                        </button>
                      </div>
                    </div>
                  ))}
                  {myPayments.length === 0 && (
                    <p className="text-xs text-[var(--erp-muted)] py-2">{t(language, 'pay.noRecords')}</p>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 mi-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--erp-text)]">
                    {isHindi ? 'त्वरित सहायता संपर्क' : 'Quick Help & Support Desk'}
                  </h3>
                  <button type="button" onClick={() => selectPortalTab('CONTACT')} className="font-bold text-[#13A89E] hover:underline cursor-pointer">
                    {tx(language, 'Full Info', 'पूर्ण विवरण')}
                  </button>
                </div>
                <div className="space-y-1.5 text-[var(--erp-muted)]">
                  <p>
                    Office: <strong className="text-[var(--erp-text)]">{contactSettings.companyPhone}</strong>
                  </p>
                  <p>
                    Order Help: <strong className="text-[var(--erp-text)]">{contactSettings.orderBookingHelpPhone}</strong>
                  </p>
                  <p>
                    Hours: <strong className="text-[var(--erp-text)]">{isHindi ? contactSettings.businessHoursHi : contactSettings.businessHours}</strong>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={`tel:${contactSettings.callButtonNumber}`} className="mi-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" /> {tx(language, 'Call Desk', 'कॉल करें')}
                  </a>
                  <a
                    href={`https://wa.me/${contactSettings.whatsappButtonNumber.replace(/[^0-9]/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold inline-flex items-center gap-1"
                  >
                    WhatsApp
                  </a>
                </div>
              </div>
            </div>

            {/* Offline Order Sync + Monika Industries Retailer Updates Feed */}
            <OfflineOrdersWorkspace
              role="RETAILER"
              currentRetailer={currentRetailer}
              canViewRates={shopVisFlags.showSellingRate}
            />
            <RetailerUpdatesFeedCard compact />
          </div>
        )}

        {/* TAB: OFFICIAL CATALOGUE VIEWER */}
        {activeTab === 'CATALOGUE' && (
          <div className="space-y-4">
            <div className="mi-card p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-[var(--erp-text)] flex items-center gap-2">
                    <BookOpen className="w-5 h-5 text-[#13A89E]" />
                    <span>{t(language, 'catalogue.title')}</span>
                  </h3>
                  <p className="text-[var(--erp-muted)]">
                    {t(language, 'catalogue.subtitle')}
                  </p>
                </div>
                {accessibleCatalogues.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCatalogueViewerInitialId(accessibleCatalogues[0]?.id);
                      setCatalogueViewerOpen(true);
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
                          <img src={cat.coverImageUrl} alt={cat.title} className="w-16 h-20 rounded-lg object-cover border border-[var(--erp-border)] shrink-0" />
                        ) : (
                          <div className="w-16 h-20 rounded-lg bg-[#142B3B] text-white flex items-center justify-center shrink-0">
                            <BookOpen className="w-7 h-7 text-[#E5B86B]" />
                          </div>
                        )}
                        <div className="min-w-0 space-y-1">
                          <p className="text-sm font-bold text-[var(--erp-text)] break-words">{cat.title}</p>
                          <p className="text-[11px] text-[var(--erp-muted)]">{cat.brand || cat.category || 'Monika Industries'}</p>
                          {cat.description && (
                            <p className="text-[11px] text-[var(--erp-muted)] line-clamp-2">{cat.description}</p>
                          )}
                          <p className="text-[10px] font-mono text-[#13A89E] font-bold">v{cat.versionNumber || 1}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 pt-2 border-t border-[var(--erp-border)]">
                        <button
                          type="button"
                          onClick={() => {
                            setCatalogueViewerInitialId(cat.id);
                            setCatalogueViewerOpen(true);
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
                              // fallback: open viewer which checks IndexedDB cache
                              setCatalogueViewerInitialId(cat.id);
                              setCatalogueViewerOpen(true);
                            }
                          }}
                          className="mi-btn-outline px-3 py-2 text-xs min-h-[40px]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>{t(language, 'catalogue.downloadPdf')}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: MONIKA INDUSTRIES RETAILER UPDATES CHANNEL */}
        {activeTab === 'RETAILER_UPDATES' && (
          <RetailerUpdatesFeedCard />
        )}

        {/* TAB 2: SMART CATALOG & SMART REORDER */}
        {activeTab === 'CATALOG' && (
          <div className="space-y-4">
            <div className="mi-card p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCatalogSubView('BROWSE')}
                  className={`px-3.5 py-2 rounded-xl font-bold cursor-pointer transition ${
                    catalogSubView === 'BROWSE'
                      ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                      : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border border-[var(--erp-border)]'
                  }`}
                >
                  {isHindi ? 'उत्पाद कैटलॉग (ब्राउज़ व खोजें)' : 'Product Catalog & Quick Code'}
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogSubView('REORDER')}
                  className={`px-3.5 py-2 rounded-xl font-bold cursor-pointer flex items-center gap-1.5 transition ${
                    catalogSubView === 'REORDER'
                      ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                      : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border border-[var(--erp-border)]'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isHindi ? 'स्मार्ट रीऑर्डर सुझाव' : 'Smart Reorder Assistant'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => selectPortalTab('CART')}
                className="mi-btn-primary px-4 py-2 text-xs flex items-center gap-2"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>{tx(language, 'Cart', 'कार्ट')} ({cart.length}) — {totalCartUnits} {tx(language, 'Units', 'यूनिट')}</span>
              </button>
            </div>

            {catalogSubView === 'REORDER' ? (
              <SmartReorderSection
                retailer={currentRetailer}
                mode="RETAILER"
                canViewRates={shopVisFlags.showSellingRate}
                isOrderLocked={isOrderLocked}
                onAddReorderItems={handleLoadReorderItems}
              />
            ) : (
              <>
                {accessibleCatalogues.length > 0 && (
                  <div className="mi-card p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-bold text-[var(--erp-text)] flex items-center gap-1.5 text-sm">
                        <BookOpen className="w-4 h-4 text-[#13A89E]" />
                        <span>{t(language, 'catalogue.title')}</span>
                      </h4>
                      <button
                        type="button"
                        onClick={() => {
                          setCatalogueViewerInitialId(accessibleCatalogues[0]?.id);
                          setCatalogueViewerOpen(true);
                        }}
                        className="text-xs font-bold text-[#13A89E] hover:underline cursor-pointer"
                      >
                        {t(language, 'catalogue.openViewer')} ({accessibleCatalogues.length})
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {accessibleCatalogues.map((cat) => (
                        <div key={cat.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {cat.coverImageUrl ? (
                              <img src={cat.coverImageUrl} alt={cat.title} className="w-11 h-11 rounded-lg object-cover border border-[var(--erp-border)] shrink-0" />
                            ) : (
                              <div className="w-11 h-11 rounded-lg bg-[#142B3B] text-white flex items-center justify-center shrink-0">
                                <BookOpen className="w-5 h-5 text-[#E5B86B]" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-bold text-[var(--erp-text)] truncate">{cat.title}</p>
                              <p className="text-[11px] text-[var(--erp-muted)] truncate">{cat.brand || cat.category || 'Monika Industries'}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setCatalogueViewerInitialId(cat.id);
                                setCatalogueViewerOpen(true);
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#142B3B] hover:bg-[#203F52] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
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
                                  setCatalogueViewerInitialId(cat.id);
                                  setCatalogueViewerOpen(true);
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#13A89E] hover:bg-[#0f8c84] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" /> PDF
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <OfflineOrdersWorkspace
                  role="RETAILER"
                  currentRetailer={currentRetailer}
                  canViewRates={shopVisFlags.showSellingRate}
                />
                <SmartCatalogExplorer
                  key={catalogMountKey}
                  mode="RETAILER"
                  retailer={currentRetailer}
                  qtyInputs={qtyInputs}
                  onChangeQty={setProductQtyInput}
                  onAddSingleToCart={handleAddToCart}
                  canViewRates={shopVisFlags.showSellingRate}
                  isOrderLocked={isOrderLocked}
                  initialCompany={catalogInitCompany}
                  initialSearch={catalogInitSearch}
                />
              </>
            )}
          </div>
        )}

        {/* TAB 3: SHOPPING CART */}
        {activeTab === 'CART' && (
          <div className="mi-card p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-3">
              <h3 className="text-base font-bold text-[var(--erp-text)]">
                {isHindi ? 'शॉपिंग कार्ट' : 'Shopping Cart'} ({cart.length} {tx(language, 'Items', 'आइटम')})
              </h3>
              <button
                type="button"
                onClick={() => navigateToCatalog()}
                className="text-xs font-bold text-[#13A89E] hover:underline cursor-pointer"
              >
                + {tx(language, 'Add More Products', 'और उत्पाद जोड़ें')}
              </button>
            </div>

            {isAfterCutOff && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/50 text-amber-950 dark:text-amber-100 text-xs flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>
                  {isHindi
                    ? `दैनिक कट-ऑफ समय (${cutOffTime}) के बाद प्राप्त ऑर्डर अगले कार्यदिवस (Next-Day Processing) में प्रोसेस होंगे।`
                    : `Daily order cut-off (${cutOffTime}) has passed — new orders will be scheduled for Next-Day Processing.`}
                </span>
              </div>
            )}

            {cart.length === 0 ? (
              <div className="py-6 space-y-4 text-xs">
                <div className="text-center text-[var(--erp-muted)] space-y-2.5">
                  <p>
                    {isHindi
                      ? 'आपकी कार्ट खाली है। कैटलॉग देखें या एक क्लिक में पिछला ऑर्डर दोहराएं।'
                      : 'Your cart is empty. Browse the catalog or repeat a previous order in one click.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateToCatalog('ALL', '', 'REORDER')}
                    className="mi-btn-primary px-4 py-2 text-xs"
                  >
                    {tx(language, 'Open Smart Reorder Assistant', 'स्मार्ट रीऑर्डर असिस्टेंट खोलें')}
                  </button>
                </div>
                {myOrders.length > 0 && (
                  <div className="border-t border-[var(--erp-border)] pt-4 space-y-2">
                    <h4 className="font-bold text-[var(--erp-text)]">
                      {isHindi ? 'पिछले ऑर्डर दोहराएं' : 'Quick Repeat Previous Orders'}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {myOrders.slice(0, 4).map((o) => (
                        <div key={o.id} className="p-3 rounded-xl border border-[var(--erp-border)] flex items-center justify-between gap-2 bg-[var(--erp-surface-2)]">
                          <div className="min-w-0">
                            <p className="font-mono font-bold text-[var(--erp-text)]">{o.orderNumber}</p>
                            <p className="text-[11px] text-[var(--erp-muted)]">{new Date(o.createdAt).toLocaleDateString()} · {o.items.length} items</p>
                          </div>
                          <button
                            type="button"
                            disabled={isOrderLocked}
                            onClick={() => handleRepeatOrder(o)}
                            className="mi-btn-primary px-3 py-1.5 disabled:opacity-40 inline-flex items-center gap-1 shrink-0"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> {tx(language, 'Repeat', 'दोहराएं')}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="divide-y divide-[var(--erp-border)]">
                  {cart.map((line) => {
                    const totalQty = line.cartons * (line.product.casePack || 1) + line.pieces;
                    return (
                      <div key={line.product.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-3 min-w-0 flex-1 basis-52">
                          <SafeImage
                            src={line.product.imageUrl}
                            alt={line.product.name}
                            company={line.product.company}
                            className="w-12 h-12 rounded-lg object-cover border border-[var(--erp-border)]"
                          />
                          <div>
                            <p className="font-bold text-[var(--erp-text)]">{line.product.name}</p>
                            <p className="text-[var(--erp-muted)]">1 Carton = {line.product.casePack} {line.product.unit}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1">
                            <span className="text-[var(--erp-muted)]">Ctn:</span>
                            <input
                              type="number"
                              min={0}
                              value={line.cartons}
                              onChange={(e) => {
                                const v = Math.max(0, Number(e.target.value));
                                setCart((prev) =>
                                  prev.map((c) => (c.product.id === line.product.id ? { ...c, cartons: v } : c))
                                );
                              }}
                              className="mi-input !w-16 !px-2 !py-1 font-bold tabular-nums"
                            />
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="text-[var(--erp-muted)]">Loose:</span>
                            <input
                              type="number"
                              min={0}
                              value={line.pieces}
                              onChange={(e) => {
                                const v = Math.max(0, Number(e.target.value));
                                setCart((prev) =>
                                  prev.map((c) => (c.product.id === line.product.id ? { ...c, pieces: v } : c))
                                );
                              }}
                              className="mi-input !w-16 !px-2 !py-1 font-bold tabular-nums"
                            />
                          </div>
                          <span className="font-bold text-[var(--erp-text)] tabular-nums min-w-[75px] text-right">
                            Total: {totalQty}
                          </span>
                          <button
                            type="button"
                            onClick={() => setCart((prev) => prev.filter((c) => c.product.id !== line.product.id))}
                            className="p-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 rounded cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="p-4 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-bold text-[var(--erp-text)] tabular-nums">
                      Summary: {totalCartCartons} Cartons + {totalCartPieces} Loose = {totalCartUnits} Total Units
                    </p>
                    <p className="text-[var(--erp-muted)]">Proceed to Review Order before final submission.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectPortalTab('REVIEW_ORDER')}
                    className="mi-btn-primary px-5 py-2.5 flex items-center gap-2"
                  >
                    <span>{tx(language, 'Review Order', 'ऑर्डर समीक्षा करें')}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 4: REVIEW ORDER PAGE */}
        {activeTab === 'REVIEW_ORDER' && (
          <div className="mi-card p-5 space-y-4 text-xs">
            <h3 className="text-base font-bold text-[var(--erp-text)] border-b border-[var(--erp-border)] pb-3">
              {isHindi ? 'ऑर्डर समीक्षा (सबमिट करने से पहले जांचें)' : 'Review Your Order'}
            </h3>

            {isAfterCutOff && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/50 text-amber-950 dark:text-amber-100 font-semibold">
                Order Cut-off Notice ({cutOffTime}): This order will be tagged for Next-Day Processing.
              </div>
            )}

            {orderError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/50 text-rose-700 dark:text-rose-300 font-bold">
                {orderError}
              </div>
            )}

            <div className="divide-y divide-[var(--erp-border)] border border-[var(--erp-border)] rounded-xl px-4">
              {cart.map((line, i) => (
                <div key={line.product.id} className="py-2.5 flex items-center justify-between">
                  <span className="font-bold text-[var(--erp-text)]">
                    {i + 1}. {line.product.name}
                  </span>
                  <span className="font-semibold text-[var(--erp-muted)] tabular-nums">
                    {line.cartons} Carton + {line.pieces} {line.product.unit} (Total:{' '}
                    {line.cartons * (line.product.casePack || 1) + line.pieces})
                  </span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-bold text-[var(--erp-text)] tabular-nums">
              <div>Total Cartons: {totalCartCartons}</div>
              <div>Total Loose Pieces: {totalCartPieces}</div>
              <div>Total Combined Units: {totalCartUnits}</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">Delivery Instructions</label>
                <input
                  type="text"
                  value={deliveryInstructions}
                  onChange={(e) => setDeliveryInstructions(e.target.value)}
                  placeholder="उदा. सुबह 11 बजे से पहले भेजें"
                  className="mi-input"
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">Order Notes</label>
                <input
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="कोई विशेष निर्देश"
                  className="mi-input"
                />
              </div>
            </div>

            {/* Order Payment Mode Selector */}
            <div className="p-3.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-bold text-[var(--erp-text)]">
                  {isHindi ? 'भुगतान प्रकार (Payment Mode)' : 'Order Payment Mode'}
                </label>
                {(currentRetailer.creditFacilityEnabled === false ||
                  currentRetailer.creditOrderPermission === false ||
                  currentRetailer.temporaryCreditHold) && (
                  <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                    {currentRetailer.temporaryCreditHold
                      ? `Credit Hold: ${currentRetailer.temporaryCreditHoldReason || 'Temporary Credit Hold'} — केवल CASH ऑर्डर मान्य`
                      : 'केवल CASH ऑर्डर की अनुमति है (Credit Disabled)'}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {(['CASH', 'CREDIT', 'PARTIAL'] as const).map(mode => {
                  const creditDisabled =
                    mode !== 'CASH' &&
                    (currentRetailer.creditFacilityEnabled === false ||
                      currentRetailer.creditOrderPermission === false ||
                      Boolean(currentRetailer.temporaryCreditHold));
                  return (
                    <button
                      key={mode}
                      type="button"
                      disabled={creditDisabled}
                      onClick={() => setOrderPaymentType(mode)}
                      className={`px-3.5 py-1.5 rounded-xl font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition ${
                        orderPaymentType === mode
                          ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                          : 'bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-text)]'
                      }`}
                    >
                      {mode === 'CASH' ? 'CASH ON DELIVERY / ADVANCE' : mode === 'CREDIT' ? 'CREDIT (उधार खाता)' : 'PARTIAL PAYMENT'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => selectPortalTab('CART')}
                className="mi-btn-outline px-4 py-2 text-xs"
              >
                ← {tx(language, 'Back to Cart', 'कार्ट पर वापस जाएं')}
              </button>
              <button
                type="button"
                disabled={placingOrder || cart.length === 0 || isOrderLocked}
                onClick={handleConfirmOrder}
                className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-60"
              >
                {isOrderLocked ? 'Order Locked' : placingOrder ? 'Submitting...' : tx(language, 'Confirm Order', 'ऑर्डर कन्फर्म करें')}
              </button>
            </div>
          </div>
        )}

        {/* TAB 5 & 6: ORDERS + DELIVERY PROOF + MODIFICATION/SUBSTITUTION + INVOICES */}
        {(activeTab === 'ORDERS' || activeTab === 'INVOICES') && (
          <div className="space-y-4">
            <div className="mi-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <h3 className="text-sm font-bold text-[var(--erp-text)]">
                {activeTab === 'INVOICES'
                  ? isHindi
                    ? 'मेरे बिल / BUSY इनवॉइस (PDF)'
                    : 'My Tax Invoices'
                  : isHindi
                  ? 'मेरे ऑर्डर्स व लाइव डिलीवरी ट्रैकिंग'
                  : 'My Orders & Live Tracking'}
              </h3>

              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'TODAY', '7D', '30D', '90D', 'CUSTOM'] as const).map((df) => (
                  <button
                    key={df}
                    type="button"
                    onClick={() => setDateRangeFilter(df)}
                    className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition ${
                      dateRangeFilter === df
                        ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                        : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border border-[var(--erp-border)]'
                    }`}
                  >
                    {df}
                  </button>
                ))}
                {dateRangeFilter === 'CUSTOM' && (
                  <div className="flex items-center gap-1.5">
                    <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="mi-input !w-auto !px-2 !py-1" />
                    <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="mi-input !w-auto !px-2 !py-1" />
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              {filteredOrders
                .filter((o) => (activeTab === 'INVOICES' ? Boolean(o.busyInvoiceNumber) : true))
                .map((order) => {
                  const isDispatched = ['BILLED_DISPATCHED', 'OUT_FOR_DELIVERY', 'PARTIALLY_DELIVERED', 'DELIVERED'].includes(order.status);
                  const hasDeliveryProof = ['DELIVERED', 'PARTIALLY_DELIVERED', 'FAILED_DELIVERY'].includes(order.status) || deliveryProofs.some((p) => p.orderId === order.id);
                  const canModifyOrder = ['PENDING_APPROVAL', 'APPROVED', 'PENDING_PACKING'].includes(order.status);
                  const orderModReqs = orderModificationRequests.filter((m) => m.orderId === order.id);
                  const orderSubs = productSubstitutionRequests.filter((s) => s.orderId === order.id);
                  const isOpen = expandedOrderId === order.id;

                  return (
                    <div key={order.id} className="mi-card p-4 space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-sm text-[var(--erp-text)]">
                              {order.orderNumber}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                order.status === 'DELIVERED'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : order.status === 'PARTIALLY_DELIVERED'
                                  ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                  : order.status === 'FAILED_DELIVERY'
                                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                                  : 'bg-blue-50 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                              }`}
                            >
                              {order.status.replace(/_/g, ' ')}
                            </span>
                            {order.updatedDuringPacking && (
                              <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200 font-bold text-[10px]">
                                Updated During Packing
                              </span>
                            )}
                            {order.nextDayProcessing && (
                              <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                · Next-Day Processing
                              </span>
                            )}
                          </div>
                          <p className="text-[var(--erp-muted)] mt-0.5">
                            Order Date: {new Date(order.createdAt).toLocaleString()} · Items: {order.items.length}
                            {order.busyInvoiceNumber && ` · BUSY Invoice: ${order.busyInvoiceNumber}`}
                          </p>
                          {(order.packingStartedAt || isOrderLockedForCreatorEdit(order)) && order.status !== 'CANCELLED' && (
                            <p className="mt-1.5 text-[11px] font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 rounded-lg px-2.5 py-1.5">
                              आपका Order Packing में चला गया है। अब Order में बदलाव के लिए Biller/Admin से संपर्क करें।
                            </p>
                          )}
                          {order.busyInvoiceNumber && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] bg-[var(--erp-surface-2)] border border-[var(--erp-border)] rounded-lg px-2.5 py-1.5 font-mono tabular-nums">
                              <span>
                                Invoice: <strong className="text-[var(--erp-text)]">{order.busyInvoiceNumber}</strong>
                              </span>
                              <span>
                                Inv Date: <strong>{order.busyInvoiceDate || order.createdAt.slice(0, 10)}</strong>
                              </span>
                              {shopVisFlags.showBusyInvoiceAmountRef && order.busyInvoiceAmount ? (
                                <span>
                                  BUSY Ref: <strong className="text-emerald-700 dark:text-emerald-400">₹{order.busyInvoiceAmount.toLocaleString('en-IN')}</strong>
                                </span>
                              ) : null}
                              <span>
                                Exp Delivery: <strong>{order.expectedDeliveryDate || 'TBD'}</strong>
                              </span>
                              {(order.status === 'DELIVERED' || order.status === 'PARTIALLY_DELIVERED') && order.deliveredAt && (
                                <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                                  Delivered: {new Date(order.deliveredAt).toLocaleString()}
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {order.busyInvoiceNumber && (
                            <>
                              <button
                                type="button"
                                onClick={() => setInvoiceOrder(order)}
                                className="mi-btn-primary px-3 py-1.5 flex items-center gap-1"
                              >
                                <FileText className="w-3.5 h-3.5" /> Preview Invoice PDF
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    const token = localStorage.getItem('vyapar_token');
                                    const resp = await fetch(`/api/invoices/${order.id}/pdf`, {
                                      headers: token ? { Authorization: `Bearer ${token}` } : {},
                                    });
                                    if (!resp.ok) return;
                                    const blob = await resp.blob();
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement('a');
                                    a.href = url;
                                    a.download = `${order.busyInvoiceNumber || order.orderNumber}.pdf`;
                                    a.click();
                                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                                  } catch {
                                    setInvoiceOrder(order);
                                  }
                                }}
                                className="px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-900 font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" /> Download PDF
                              </button>
                            </>
                          )}
                          {hasDeliveryProof && (
                            <button
                              type="button"
                              onClick={() => setProofViewerOrder(order)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <PackageCheck className="w-3.5 h-3.5" /> View Delivery Proof
                            </button>
                          )}
                          {!isOrderLockedForCreatorEdit(order) && !isOrderLocked && order.status !== 'CANCELLED' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setEditOrderTarget(order)}
                                className="px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-300 dark:border-indigo-700 text-indigo-900 dark:text-indigo-200 hover:bg-indigo-100 font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" /> Edit Order
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCancelOrderTarget(order);
                                  setCancelReasonInput('');
                                  setCancelFeedback(null);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200 hover:bg-rose-100 font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" /> Cancel Order
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setEditOrderTarget(order)}
                              title="आपका Order Packing में चला गया है। अब Order में बदलाव के लिए Biller/Admin से संपर्क करें।"
                              className="mi-btn-outline px-3 py-1.5 flex items-center gap-1"
                            >
                              <Lock className="w-3.5 h-3.5" /> Locked
                            </button>
                          )}
                          {canModifyOrder && !isOrderLocked && !isOrderLockedForCreatorEdit(order) && (
                            <button
                              type="button"
                              onClick={() => openModificationModal(order)}
                              className="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:bg-amber-100 font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" /> Request Change
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isOrderLocked}
                            onClick={() => handleRepeatOrder(order)}
                            className="mi-btn-outline px-3 py-1.5 disabled:opacity-40 flex items-center gap-1"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Repeat Order
                          </button>
                          {order.updatedDuringPacking && (
                            <button
                              type="button"
                              onClick={() => setExpandedDiffIds((p) => ({ ...p, [order.id]: !p[order.id] }))}
                              className="px-3 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-700 text-indigo-800 dark:text-indigo-200 font-bold cursor-pointer"
                            >
                              {expandedDiffIds[order.id] ? 'Hide Packing Changes' : 'Packing Diff'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setExpandedOrderId(isOpen ? null : order.id)}
                            className="mi-btn-outline px-3 py-1.5"
                          >
                            {isOpen ? 'Hide Timeline' : 'Track Status'}
                          </button>
                        </div>
                      </div>

                      {/* Packer Modification Diff Comparison (Rates Never Exposed) */}
                      {expandedDiffIds[order.id] && order.updatedDuringPacking && (
                        <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800 space-y-2 text-[11px]">
                          <div className="font-bold text-indigo-950 dark:text-indigo-100 flex items-center justify-between">
                            <span>Packing Changes Comparison (Updated During Packing)</span>
                            {order.packerName && <span>Packer: {order.packerName}</span>}
                          </div>
                          {order.packingDiffSummary && (
                            <div className="bg-[var(--erp-surface)] p-2.5 rounded border border-indigo-200 dark:border-indigo-800 text-[var(--erp-text)] font-medium">
                              {order.packingDiffSummary}
                            </div>
                          )}
                          {order.removedItems && order.removedItems.length > 0 && (
                            <div className="space-y-1">
                              <div className="font-bold text-rose-800 dark:text-rose-300">Removed During Packing:</div>
                              {order.removedItems.map((rem) => (
                                <div key={rem.productId} className="bg-[var(--erp-surface)] px-2.5 py-1.5 rounded border border-rose-200 dark:border-rose-800 flex justify-between gap-2">
                                  <span className="text-[var(--erp-text)]">{rem.productName} (Ordered: {rem.originalQuantity ?? rem.quantity} {rem.unit})</span>
                                  <span className="text-rose-700 dark:text-rose-300 font-semibold">{rem.removedReason || 'Removed during packing'}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* 48-Hour Delivery Query Action Bar (Strictly on DELIVERED / PARTIALLY_DELIVERED orders) */}
                      {(order.status === 'DELIVERED' || order.status === 'PARTIALLY_DELIVERED') && order.deliveredAt && (() => {
                        const existingQueries = shopkeeperDeliveryQueries.filter((q) => q.orderId === order.id);
                        const baseDeadline = new Date(order.deliveredAt).getTime() + 48 * 3600 * 1000;
                        const extendedDeadline = existingQueries.reduce(
                          (mx, q) => (q.extendedUntil ? Math.max(mx, new Date(q.extendedUntil).getTime()) : mx),
                          0
                        );
                        const remMs = Math.max(baseDeadline, extendedDeadline) - nowMs;
                        const remHrs = Math.max(0, Math.floor(remMs / 3600000));
                        const remMins = Math.max(0, Math.floor((remMs % 3600000) / 60000));
                        return (
                          <div className="p-2.5 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="space-y-0.5">
                              {remMs > 0 ? (
                                <span className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                                  {isHindi
                                    ? `48-घंटे डिलीवरी क्वेरी के लिए ${remHrs}h ${remMins}m शेष`
                                    : `${remHrs}h ${remMins}m remaining to raise 48h Delivery Query`}
                                </span>
                              ) : (
                                <span className="font-semibold text-[var(--erp-muted)]">
                                  {t(language, 'query.windowClosed')}
                                </span>
                              )}
                              {existingQueries.length > 0 && (
                                <span className="block text-[11px] text-[var(--erp-text)] font-semibold">
                                  {isHindi ? 'दर्ज क्वेरी' : 'Queries raised'}: {existingQueries.length} · {t(language, 'common.status')}: {existingQueries[0].status}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={remMs <= 0}
                              onClick={() => openDeliveryQueryModal(order)}
                              className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:bg-[var(--erp-surface-2)] disabled:text-[var(--erp-muted)] text-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>{remMs > 0 ? t(language, 'query.raiseQuery') : t(language, 'query.windowClosed')}</span>
                            </button>
                          </div>
                        );
                      })()}

                      {/* Delivery OTP Share Box */}
                      {(() => {
                        const liveOtp = getOrderOtp(order);
                        if (!liveOtp || order.deliveryOtpVerified || !['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(order.status)) {
                          return null;
                        }
                        return (
                          <div className="p-2.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-950 dark:text-indigo-100 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-bold block">
                                {isHindi ? 'डिलीवरी कन्फर्मेशन OTP (डिलीवरी बॉय को बताएं):' : 'Daily Delivery Verification OTP (Share on arrival):'}
                              </span>
                              <span className="text-[10px] text-indigo-700 dark:text-indigo-300">Valid today until midnight IST</span>
                            </div>
                            <span className="font-mono text-base font-black tracking-widest px-3 py-1 bg-[var(--erp-surface)] text-[var(--erp-text)] border border-indigo-300 dark:border-indigo-700 rounded-lg">
                              {liveOtp}
                            </span>
                          </div>
                        );
                      })()}

                      {/* Product Substitution Consent Cards */}
                      {orderSubs.map((sub) => (
                        <div key={sub.id} className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-800 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-bold text-amber-950 dark:text-amber-100">
                              Product Substitution Proposal ({sub.shopkeeperConsent})
                            </p>
                            <span className="text-[11px] text-amber-800 dark:text-amber-300">By {sub.proposedByName}</span>
                          </div>
                          <p className="text-[var(--erp-text)]">
                            Original: <strong>{sub.originalProductName}</strong> ({sub.originalQty} units) →
                            Suggested: <strong>{sub.suggestedProductName || 'Alternative Variant'}</strong> ({sub.suggestedQty || sub.originalQty} units)
                          </p>
                          <p className="text-[var(--erp-muted)]">Reason: {sub.reason}</p>
                          {sub.shopkeeperConsent === 'PENDING' && (
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => respondSubstitutionRequest(sub.id, 'ACCEPTED', 'Approved by shopkeeper')}
                                className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" /> Accept Substitution
                              </button>
                              <button
                                type="button"
                                onClick={() => respondSubstitutionRequest(sub.id, 'DECLINED', 'Declined by shopkeeper')}
                                className="px-3 py-1.5 rounded-lg bg-rose-700 text-white font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" /> Decline
                              </button>
                            </div>
                          )}
                        </div>
                      ))}

                      {/* Modification Request Status */}
                      {orderModReqs.length > 0 && (
                        <div className="p-2.5 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-1">
                          {orderModReqs.map((mr) => (
                            <div key={mr.id} className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                              <span className="text-[var(--erp-text)]">
                                Modification Request: <strong>{mr.status}</strong> · {mr.reason}
                              </span>
                              {mr.reviewNote && <span className="text-[var(--erp-muted)]">Note: {mr.reviewNote}</span>}
                            </div>
                          ))}
                        </div>
                      )}

                      {isDispatched && order.deliveryBoyName && (
                        <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100 flex flex-wrap items-center justify-between gap-2">
                          <span>
                            Delivery Agent: <strong>{order.deliveryBoyName}</strong> ({order.assignedVehicle || 'Route Vehicle'})
                          </span>
                          {order.deliveryBoyPhone && (
                            <div className="flex items-center gap-2">
                              <a href={`tel:${order.deliveryBoyPhone}`} className="px-2.5 py-1 rounded bg-[var(--erp-surface)] text-[var(--erp-text)] border border-emerald-300 dark:border-emerald-700 font-bold">
                                Call: {order.deliveryBoyPhone}
                              </a>
                              <a
                                href={`https://wa.me/91${order.deliveryBoyPhone}`}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1 rounded bg-emerald-700 text-white font-bold"
                              >
                                WhatsApp
                              </a>
                            </div>
                          )}
                        </div>
                      )}

                      {isOpen && (
                        <div className="pt-3 border-t border-[var(--erp-border)] space-y-3">
                          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5">
                            {TRACKING_STEPS.map((st) => {
                              const hit = (order.statusTimeline || []).find((t) => t.step === st.key);
                              return (
                                <div
                                  key={st.key}
                                  className={`p-2 rounded-lg border text-[10px] ${
                                    hit
                                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 font-bold'
                                      : 'bg-[var(--erp-surface-2)] border-[var(--erp-border)] text-[var(--erp-muted)]'
                                  }`}
                                >
                                  <div>{st.label}</div>
                                  {hit && (
                                    <div className="text-[9px] font-normal mt-0.5 tabular-nums">
                                      {new Date(hit.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {showPackageCount && order.totalNagCount && (
                            <p className="text-[11px] text-[var(--erp-muted)] font-semibold">
                              Packing Nag: {order.totalNagCount} (Carton: {order.packedBoxesCount || 0}, Theli: {order.packedTheliCount || 0}, Katta: {order.packedKattaCount || 0}{order.otherPackageCount ? `, Other: ${order.otherPackageCount}` : ''})
                            </p>
                          )}
                          <div className="divide-y divide-[var(--erp-border)] border border-[var(--erp-border)] rounded-lg px-3">
                            {order.items.map((it, idx) => (
                              <div key={idx} className="py-2 flex items-center justify-between">
                                <span className="font-semibold text-[var(--erp-text)]">{it.productName}</span>
                                <span className="font-bold text-[var(--erp-muted)] tabular-nums">
                                  Ordered: {it.quantity} {it.unit}
                                  {it.packedQuantity !== undefined && ` · Packed: ${it.packedQuantity}`}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {activeTab === 'PAYMENTS' && (
          <div className="space-y-4">
            {creditAgreements.filter(a => a.retailerId === currentRetailer.id).length > 0 && (
              <div className="mi-card p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-sm text-[var(--erp-text)]">
                      {isHindi ? 'लिखित भुगतान अनुबंध व शर्तें' : 'Written Payment Terms Agreements'}
                    </h3>
                    <p className="text-[11px] text-[var(--erp-muted)]">
                      ऑफिशियल खाता मिलान केवल BUSY सॉफ्टवेयर के अनुसार होगा। यह लिखित अनुबंध आपकी स्वीकृत भुगतान शर्तों का रिकॉर्ड है।
                    </p>
                  </div>
                  {agreementMsg && (
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">{agreementMsg}</span>
                  )}
                </div>
                <div className="space-y-2.5">
                  {creditAgreements
                    .filter(a => a.retailerId === currentRetailer.id)
                    .map(ag => (
                      <div key={ag.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <strong className="font-mono text-[var(--erp-text)]">{ag.agreementNumber}</strong> · v{ag.versionNumber} · Date: {ag.agreementDate}
                            <div className="text-[11px] text-[var(--erp-muted)] mt-0.5">
                              {showPaymentDueToShopkeeper ? (
                                <>Payment Terms: <strong>{ag.allowedCreditDays} Days</strong></>
                              ) : (
                                <>Verified Payment Agreement</>
                              )}
                            </div>
                          </div>
                          {ag.digitalAcknowledged ? (
                            <span className="px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 font-bold text-[11px]">
                              ✓ Acknowledged ({ag.acknowledgedAt?.slice(0, 10) || 'Signed'})
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={agreementBusyId === ag.id}
                              onClick={async () => {
                                setAgreementBusyId(ag.id);
                                const res = await acknowledgeCreditAgreement(ag.id, {
                                  writtenConfirmationChecked: true,
                                  acknowledgedByName: currentRetailer.ownerName || currentUser.name,
                                });
                                setAgreementBusyId(null);
                                if (res.success) setAgreementMsg(`${ag.agreementNumber} स्वीकार किया गया!`);
                              }}
                              className="mi-btn-primary px-3.5 py-1.5 disabled:opacity-50"
                            >
                              {agreementBusyId === ag.id ? 'Saving...' : 'Acknowledge Credit Terms'}
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--erp-muted)]">{ag.dueTerms} · {ag.latePaymentTerms}</p>
                      </div>
                    ))}
                </div>
              </div>
            )}
            <RetailerPaymentsView
              retailer={currentRetailer}
              orders={myOrders}
              payments={myPayments}
              isHindi={isHindi}
              onOpenContact={() => selectPortalTab('CONTACT')}
            />
          </div>
        )}

        {activeTab === 'SCHEMES' && (
          <RetailerSchemesAndContact
            schemes={schemes}
            companySettings={companySettings}
            isHindi={isHindi}
            mode="SCHEMES"
            retailer={currentRetailer}
            onOrderScheme={(company, productId) => {
              const p = productId ? products.find((pr) => pr.id === productId) : undefined;
              navigateToCatalog(company || p?.company || 'ALL', p?.name || '');
            }}
          />
        )}

        {activeTab === 'COMPLAINTS' && (
          <div className="space-y-4">
            {/* My 48-Hour Delivery Queries Status & Office Discussion */}
            <div className="mi-card p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--erp-text)]">
                    {t(language, 'query.myQueries')} ({shopkeeperDeliveryQueries.length})
                  </h3>
                  <p className="text-[11px] text-[var(--erp-muted)]">
                    {isHindi
                      ? 'डिलीवरी के 48 घंटे के भीतर दर्ज मात्रा कमी, पैकिंग त्रुटि, गलत या क्षतिग्रस्त माल की रिपोर्ट व कार्यालय जवाब देखें।'
                      : 'Track resolution, credit note adjustments & office discussion for delivery or packing queries raised within 48 hours of delivery.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => selectPortalTab('ORDERS')}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                >
                  {isHindi ? 'डिलीवर किए गए ऑर्डर पर जाएं' : 'Go to Delivered Orders to Raise 48h Query'}
                </button>
              </div>
              {shopkeeperDeliveryQueries.length === 0 ? (
                <p className="text-[var(--erp-muted)] text-center py-3">
                  {isHindi ? 'अभी तक कोई 48-घंटे डिलीवरी क्वेरी दर्ज नहीं की गई है।' : 'No 48-hour delivery queries submitted yet.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {shopkeeperDeliveryQueries.map((q) => (
                    <div key={q.id} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[var(--erp-text)]">
                          {q.queryNumber} · Order {q.orderNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            q.status === 'RESOLVED'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : q.status === 'REJECTED' || q.status === 'EXPIRED'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                          }`}
                        >
                          {q.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="text-[var(--erp-text)] flex flex-wrap gap-2">
                        <strong>{q.category.replace(/_/g, ' ')}</strong>
                        {q.productName && <span>· {q.productName}</span>}
                        {(q.orderedQty ?? q.expectedQty ?? q.receivedQty) !== undefined && (
                          <span className="font-mono">
                            · Expected: {q.orderedQty ?? q.expectedQty ?? '—'}, Received: {q.receivedQty ?? '—'}
                          </span>
                        )}
                        {q.shortageQty ? <span className="font-mono text-rose-600 dark:text-rose-400 font-bold">· Short: {q.shortageQty}</span> : null}
                      </div>
                      <p className="text-[var(--erp-muted)]">{q.description}</p>
                      {q.extendedUntil && (
                        <p className="text-[11px] font-mono text-[#13A89E]">
                          {isHindi ? 'एडमिन द्वारा विस्तारित समय-सीमा' : 'Deadline extended until'}: {new Date(q.extendedUntil).toLocaleString('en-IN')}
                        </p>
                      )}
                      {q.creditNoteAmount ? (
                        <div className="p-2 rounded-lg bg-emerald-500/12 border border-emerald-500/35 text-emerald-800 dark:text-emerald-300 font-bold">
                          Credit Note Issued: ₹{q.creditNoteAmount.toLocaleString('en-IN')} {q.creditNoteId ? `(${q.creditNoteId})` : ''}
                        </div>
                      ) : null}
                      {q.resolutionRemarks && (
                        <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 font-semibold">
                          Resolution: {q.resolutionRemarks}
                        </div>
                      )}
                      {(q.replies || []).length > 0 && (
                        <div className="space-y-1 pt-1 border-t border-[var(--erp-border)]">
                          {(q.replies || []).map((rep) => (
                            <div key={rep.id} className="text-[11px] bg-[var(--erp-surface)] px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)]">
                              <strong className="text-[var(--erp-text)]">{rep.author}</strong>{' '}
                              <span className="text-[10px] text-[var(--erp-muted)]">({rep.role})</span>: {rep.text}
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={queryReplyMap[q.id] || ''}
                          onChange={(e) => setQueryReplyMap((m) => ({ ...m, [q.id]: e.target.value }))}
                          placeholder={isHindi ? 'ऑफिस सहायता को उत्तर भेजें...' : 'Send a follow-up message...'}
                          className="mi-input flex-1 text-xs"
                        />
                        <button
                          type="button"
                          disabled={queryReplyBusyId === q.id || !(queryReplyMap[q.id] || '').trim()}
                          onClick={async () => {
                            const msg = (queryReplyMap[q.id] || '').trim();
                            if (!msg) return;
                            setQueryReplyBusyId(q.id);
                            const r = await replyDeliveryQuery(q.id, msg);
                            setQueryReplyBusyId(null);
                            if (r.success) {
                              setQueryReplyMap((m) => ({ ...m, [q.id]: '' }));
                            }
                          }}
                          className="mi-btn-primary px-3 py-2 text-xs disabled:opacity-45"
                        >
                          {queryReplyBusyId === q.id ? '...' : isHindi ? 'भेजें' : 'Reply'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <RetailerComplaintsView
              retailer={currentRetailer}
              orders={myOrders}
              complaints={complaints}
              returns={returns}
              isHindi={isHindi}
            />
          </div>
        )}

        {activeTab === 'CONTACT' && (
          <div className="space-y-4">
            {contactSettings.status !== 'UNPUBLISHED' ? (
              <RetailerSchemesAndContact
                schemes={schemes}
                companySettings={companySettings}
                isHindi={isHindi}
                mode="CONTACT"
                retailer={currentRetailer}
              />
            ) : (
              <div className="mi-card p-5 text-xs text-[var(--erp-muted)]">
                कंपनी संपर्क विवरण वर्तमान में अपडेट / अनपब्लिश्ड है। कृपया अपने सेल्समैन से संपर्क करें।
              </div>
            )}
            {cmsPolicyDocuments.filter(d => d.visibleInShopkeeperPortal && d.status === 'PUBLISHED').length > 0 && (
              <div className="mi-card p-5 space-y-3 text-xs">
                <h3 className="font-bold text-sm text-[var(--erp-text)]">
                  {isHindi ? 'कंपनी नीतियाँ व सहायता दस्तावेज़' : 'Company Policies & Shopkeeper Guides'}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {cmsPolicyDocuments
                    .filter(d => d.visibleInShopkeeperPortal && d.status === 'PUBLISHED')
                    .map(doc => (
                      <div key={doc.key} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-1.5">
                        <div className="font-bold text-[var(--erp-text)]">{isHindi && doc.titleHi ? doc.titleHi : doc.title}</div>
                        <p className="text-[11px] text-[var(--erp-muted)] whitespace-pre-line">
                          {isHindi && doc.contentHi ? doc.contentHi : doc.content}
                        </p>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'ACCOUNT' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                className="mi-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span>{isHindi ? 'दुकान प्रोफ़ाइल व KYC अपडेट करें' : 'Open Shop KYC & Bank Profile'}</span>
              </button>
            </div>
            <AccountCenterPanel initialTab="PROFILE" />
          </div>
        )}
      </div>

      {/* Auto Popup Notification Modal */}
      {activePopupNotif && !mustAcceptTerms && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg mi-card overflow-hidden shadow-2xl text-xs">
            <div className="p-4 bg-[#142B3B] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  {activePopupNotif.category.replace(/_/g, ' ')} · {activePopupNotif.priority}
                </span>
                <h3 className="text-sm font-bold mt-0.5">
                  {popupLang === 'hi' && activePopupNotif.titleHi
                    ? activePopupNotif.titleHi
                    : activePopupNotif.titleEn}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex bg-[#203F52] rounded p-0.5 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setPopupLang('en')}
                    className={`px-2 py-0.5 rounded font-bold cursor-pointer ${popupLang === 'en' ? 'bg-white text-slate-900' : 'text-slate-300'}`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setPopupLang('hi')}
                    className={`px-2 py-0.5 rounded font-bold cursor-pointer ${popupLang === 'hi' ? 'bg-white text-slate-900' : 'text-slate-300'}`}
                  >
                    HI
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleDismissPopup(activePopupNotif)}
                  className="p-1 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-3">
              {activePopupNotif.bannerImageUrl && (
                <img
                  src={activePopupNotif.bannerImageUrl}
                  alt={activePopupNotif.titleEn}
                  referrerPolicy="no-referrer"
                  className="w-full h-44 object-cover rounded-xl border border-[var(--erp-border)]"
                />
              )}
              <p className="text-sm text-[var(--erp-text)] leading-relaxed">
                {popupLang === 'hi' && activePopupNotif.contentHi
                  ? activePopupNotif.contentHi
                  : activePopupNotif.contentEn}
              </p>
              {activePopupNotif.schemeDetails && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-100 font-semibold">
                  {activePopupNotif.schemeDetails}
                </div>
              )}
              <div className="text-[11px] text-[var(--erp-muted)] flex flex-wrap items-center justify-between gap-2">
                <span>
                  {activePopupNotif.company ? `Company: ${activePopupNotif.company}` : 'Monika Industries'}
                </span>
                <span>
                  Validity: {activePopupNotif.startDate} to {activePopupNotif.expiryDate}
                </span>
              </div>
            </div>

            <div className="p-4 bg-[var(--erp-surface-2)] border-t border-[var(--erp-border)] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleDismissPopup(activePopupNotif)}
                className="mi-btn-outline px-4 py-2 text-xs"
              >
                {t(language, 'common.close')}
              </button>
              <button
                type="button"
                onClick={() => handleSmartNotifCta(activePopupNotif)}
                className="mi-btn-primary px-5 py-2 text-xs"
              >
                {popupLang === 'hi' && activePopupNotif.ctaTextHi
                  ? activePopupNotif.ctaTextHi
                  : activePopupNotif.ctaText || 'View Details'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Terms & Conditions Acceptance Modal */}
      {mustAcceptTerms && !termsModalDismissed && latestPublishedTerms && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl mi-card overflow-hidden shadow-2xl text-xs">
            <div className="p-4 bg-[#142B3B] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="text-sm font-bold">
                    {termsLang === 'hi' && latestPublishedTerms.titleHi
                      ? latestPublishedTerms.titleHi
                      : latestPublishedTerms.title}
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Version {latestPublishedTerms.versionNumber} · Effective {latestPublishedTerms.effectiveDate}
                  </p>
                </div>
              </div>
              <div className="flex bg-[#203F52] rounded p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => setTermsLang('en')}
                  className={`px-2 py-0.5 rounded font-bold cursor-pointer ${termsLang === 'en' ? 'bg-white text-slate-900' : 'text-slate-300'}`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setTermsLang('hi')}
                  className={`px-2 py-0.5 rounded font-bold cursor-pointer ${termsLang === 'hi' ? 'bg-white text-slate-900' : 'text-slate-300'}`}
                >
                  HI
                </button>
              </div>
            </div>

            <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto">
              <p className="text-[var(--erp-muted)] font-semibold">
                {termsLang === 'hi'
                  ? 'नया ऑर्डर करने के लिए नीचे दिए गए व्यापार नियम एवं शर्तों को स्वीकार करना आवश्यक है:'
                  : 'Acceptance of these updated trade Terms & Conditions is required before placing new orders:'}
              </p>
              <ul className="space-y-2 list-disc pl-5 text-[var(--erp-text)]">
                {(termsLang === 'hi' && latestPublishedTerms.pointsHi?.length
                  ? latestPublishedTerms.pointsHi
                  : latestPublishedTerms.points
                ).map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
              {termsError && (
                <p className="p-2.5 rounded bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold">
                  {termsError}
                </p>
              )}
            </div>

            <div className="p-4 bg-[var(--erp-surface-2)] border-t border-[var(--erp-border)] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setTermsModalDismissed(true)}
                className="mi-btn-outline px-4 py-2 text-xs"
              >
                Read Later (Orders Paused)
              </button>
              <button
                type="button"
                disabled={termsAccepting}
                onClick={async () => {
                  setTermsAccepting(true);
                  setTermsError(null);
                  const res = await acceptTermsVersion(latestPublishedTerms.id);
                  setTermsAccepting(false);
                  if (!res.success) setTermsError(res.error || 'Acceptance failed');
                }}
                className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {termsAccepting
                  ? 'Saving Acceptance...'
                  : termsLang === 'hi'
                  ? 'मैं नियम एवं शर्तें स्वीकार करता हूँ'
                  : 'I Agree & Accept Terms'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notifications History Modal */}
      {notifHistoryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl mi-card overflow-hidden flex flex-col max-h-[85vh] text-xs">
            <div className="p-4 bg-[#142B3B] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-400" />
                <span>Notification History ({activeSmartNotifs.length})</span>
              </h3>
              <button type="button" onClick={() => setNotifHistoryOpen(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5">
              {activeSmartNotifs.map((n) => {
                const seen = readMap.has(n.id);
                return (
                  <div key={n.id} className={`p-3.5 rounded-xl border space-y-1.5 ${seen ? 'bg-[var(--erp-surface-2)] border-[var(--erp-border)]' : 'bg-blue-50/70 dark:bg-blue-950/35 border-blue-200 dark:border-blue-800'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase text-[var(--erp-muted)]">
                        {n.category.replace(/_/g, ' ')} {n.company ? `· ${n.company}` : ''}
                      </span>
                      <span className="text-[10px] font-bold text-[var(--erp-muted)]">
                        {seen ? 'Seen' : 'Unread'} · Till {n.expiryDate}
                      </span>
                    </div>
                    <h4 className="font-bold text-[var(--erp-text)]">{isHindi && n.titleHi ? n.titleHi : n.titleEn}</h4>
                    <p className="text-[var(--erp-muted)]">{isHindi && n.contentHi ? n.contentHi : n.contentEn}</p>
                    <div className="flex items-center justify-end gap-2 pt-1">
                      {!seen && (
                        <button
                          type="button"
                          onClick={() => markSmartNotificationRead(n.id, false)}
                          className="mi-btn-outline px-2.5 py-1 text-[11px]"
                        >
                          Mark Read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSmartNotifCta(n)}
                        className="mi-btn-primary px-3 py-1 text-[11px]"
                      >
                        {n.ctaText || 'Open'}
                      </button>
                    </div>
                  </div>
                );
              })}
              {activeSmartNotifs.length === 0 && (
                <p className="text-center py-8 text-[var(--erp-muted)]">No active notifications right now.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Order Modification Request Modal */}
      {modOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/75 p-4 backdrop-blur-xs">
          <form onSubmit={handleSubmitModification} className="w-full max-w-lg mi-card overflow-hidden text-xs">
            <div className="p-4 bg-[#142B3B] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Request Order Modification — {modOrder.orderNumber}</h3>
              <button type="button" onClick={() => setModOrder(null)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 max-h-[65vh] overflow-y-auto">
              {modError && <div className="p-2.5 rounded bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-bold">{modError}</div>}
              <div className="divide-y divide-[var(--erp-border)] border border-[var(--erp-border)] rounded-lg px-3">
                {modOrder.items.map((it) => {
                  const q = modQtyMap[it.productId] || { cartons: 0, pieces: 0 };
                  return (
                    <div key={it.productId} className="py-2 flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--erp-text)]">{it.productName}</span>
                      <div className="flex items-center gap-2">
                        <label className="text-[var(--erp-muted)]">
                          Ctn:
                          <input
                            type="number"
                            min={0}
                            value={q.cartons}
                            onChange={(e) =>
                              setModQtyMap((p) => ({
                                ...p,
                                [it.productId]: { ...q, cartons: Math.max(0, Number(e.target.value)) },
                              }))
                            }
                            className="mi-input !w-14 ml-1 !px-1.5 !py-1 font-bold tabular-nums"
                          />
                        </label>
                        <label className="text-[var(--erp-muted)]">
                          Pcs:
                          <input
                            type="number"
                            min={0}
                            value={q.pieces}
                            onChange={(e) =>
                              setModQtyMap((p) => ({
                                ...p,
                                [it.productId]: { ...q, pieces: Math.max(0, Number(e.target.value)) },
                              }))
                            }
                            className="mi-input !w-14 ml-1 !px-1.5 !py-1 font-bold tabular-nums"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">Modification Reason *</label>
                <input
                  type="text"
                  required
                  value={modReason}
                  onChange={(e) => setModReason(e.target.value)}
                  placeholder="Why do you want to modify this order?"
                  className="mi-input"
                />
              </div>
            </div>
            <div className="p-4 bg-[var(--erp-surface-2)] border-t border-[var(--erp-border)] flex justify-end gap-2">
              <button type="button" onClick={() => setModOrder(null)} className="mi-btn-outline px-4 py-2 text-xs">
                {t(language, 'common.cancel')}
              </button>
              <button type="submit" disabled={modSubmitting} className="mi-btn-primary px-4 py-2 text-xs">
                {modSubmitting ? 'Submitting...' : 'Send Modification Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ShopkeeperProfileModal
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
        retailer={currentRetailer}
      />

      <InvoiceViewModal
        order={invoiceOrder}
        isOpen={Boolean(invoiceOrder)}
        onClose={() => setInvoiceOrder(null)}
      />

      <DeliveryProofViewerModal
        order={proofViewerOrder}
        proof={proofViewerOrder ? deliveryProofs.find((p) => p.orderId === proofViewerOrder.id) || null : null}
        history={proofViewerOrder ? deliveryStatusHistory.filter((h) => h.orderId === proofViewerOrder.id) : []}
        isOpen={Boolean(proofViewerOrder)}
        onClose={() => setProofViewerOrder(null)}
      />

      {/* REAL-TIME DAILY DELIVERY OTP POPUP MODAL */}
      {liveOtpPopup && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0C1B26]/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md mi-card border-2 border-[#13A89E] shadow-2xl overflow-hidden text-xs">
            <div className="p-4 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#7EE6DE]" />
                <h3 className="text-sm font-black">Delivery Verification OTP</h3>
              </div>
              <button
                type="button"
                onClick={dismissLiveOtpPopup}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 text-center space-y-3">
              <p className="text-[var(--erp-muted)] font-semibold">
                Order <strong className="font-mono text-[var(--erp-text)]">{liveOtpPopup.orderNumber}</strong> is Out for Delivery!
              </p>
              {liveOtpPopup.deliveryBoyName && (
                <p className="text-[var(--erp-text)]">
                  Delivery Boy: <strong>{liveOtpPopup.deliveryBoyName}</strong>
                  {liveOtpPopup.deliveryBoyPhone ? ` · ${liveOtpPopup.deliveryBoyPhone}` : ''}
                </p>
              )}
              <div className="py-4 px-6 rounded-2xl bg-[#13A89E]/12 border-2 border-[#13A89E] inline-block">
                <div className="text-[10px] uppercase font-bold tracking-wider text-[#0F8C84] dark:text-[#7EE6DE] mb-1">
                  Share ONLY After Inspecting Goods
                </div>
                <div className="font-mono text-4xl font-black tracking-[0.25em] text-[var(--erp-text)] tabular-nums">
                  {liveOtpPopup.otp}
                </div>
              </div>
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                Valid Today Until Midnight IST
              </p>
              <button
                type="button"
                onClick={dismissLiveOtpPopup}
                className="w-full mi-btn-primary py-2.5 text-xs"
              >
                Got It (Keep on Dashboard)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 48-HOUR DELIVERY QUERY MODAL */}
      {queryOrder && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center bg-[#0C1B26]/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!queryDescription.trim()) {
                setQueryError(isHindi ? 'कृपया समस्या का विवरण दर्ज करें।' : 'Please describe the delivery issue.');
                return;
              }
              setQuerySubmitting(true);
              setQueryError(null);
              const prod = queryOrder.items.find((i) => i.productId === queryProductId);
              const computedShortage =
                queryShortageQty > 0
                  ? queryShortageQty
                  : queryExpectedQty > queryReceivedQty
                  ? queryExpectedQty - queryReceivedQty
                  : 0;
              const res = await submitDeliveryQuery({
                orderId: queryOrder.id,
                category: queryCategory,
                productId: queryProductId || undefined,
                productName: prod?.productName || undefined,
                expectedQty: queryExpectedQty > 0 ? queryExpectedQty : undefined,
                receivedQty: queryReceivedQty >= 0 ? queryReceivedQty : undefined,
                shortageQty: computedShortage,
                description: queryDescription.trim(),
                photoUrls: queryPhotos,
                videoUrls: queryVideos,
              });
              setQuerySubmitting(false);
              if (!res.success) {
                setQueryError(res.error || 'Could not submit 48-hour delivery query.');
                return;
              }
              setQuerySuccessMsg(
                isHindi
                  ? `48-घंटे डिलीवरी क्वेरी (${res.query?.queryNumber || 'दर्ज'}) ऑफिस सहायता टीम को भेज दी गई!`
                  : `48-hour Delivery Query (${res.query?.queryNumber || 'Submitted'}) logged & synced to Office Support!`
              );
              setQueryOrder(null);
            }}
            className="w-full max-w-lg mi-card shadow-2xl overflow-hidden text-xs"
          >
            <div className="p-4 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black">{t(language, 'query.raiseQuery')}</h3>
                <p className="text-[11px] text-slate-300 font-mono">
                  Order: {queryOrder.orderNumber} · Delivered {queryOrder.deliveredAt ? new Date(queryOrder.deliveredAt).toLocaleString('en-IN') : ''}
                </p>
              </div>
              <button type="button" onClick={() => setQueryOrder(null)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 max-h-[75vh] overflow-y-auto">
              <div className="p-2.5 rounded-lg bg-amber-500/12 border border-amber-500/35 text-amber-800 dark:text-amber-300 font-semibold text-[11px]">
                {t(language, 'query.immutableNotice')}
              </div>
              {queryError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-bold">{queryError}</div>
              )}
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">{isHindi ? 'क्वेरी श्रेणी *' : 'Query Category *'}</label>
                <select
                  value={queryCategory}
                  onChange={(e) => setQueryCategory(e.target.value as ShopkeeperDeliveryQueryCategory)}
                  className="mi-input font-semibold"
                >
                  <option value="ITEM_QUANTITY_SHORT">{t(language, 'query.itemShort')}</option>
                  <option value="ITEM_NOT_RECEIVED">{isHindi ? 'सामान प्राप्त नहीं हुआ' : 'Item Not Received'}</option>
                  <option value="WRONG_ITEM_RECEIVED">{t(language, 'query.wrongItem')}</option>
                  <option value="DAMAGED_ITEM">{t(language, 'query.damagedItem')}</option>
                  <option value="PACKING_ISSUE">{t(language, 'query.packingIssue')}</option>
                  <option value="OTHER_DELIVERY_PROBLEM">{isHindi ? 'अन्य डिलीवरी समस्या' : 'Other Delivery Problem'}</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">{isHindi ? 'ऑर्डर में उत्पाद' : 'Product in Order'}</label>
                <select
                  value={queryProductId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setQueryProductId(pid);
                    const found = queryOrder.items.find((i) => i.productId === pid);
                    if (found) setQueryExpectedQty(found.quantity);
                  }}
                  className="mi-input font-semibold"
                >
                  <option value="">-- {isHindi ? 'पूरा ऑर्डर / सामान्य' : 'Whole Order / General'} --</option>
                  {queryOrder.items.map((it) => (
                    <option key={it.productId} value={it.productId}>
                      {it.productName} (Ord: {it.quantity} {it.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">{t(language, 'query.expectedQty')}</label>
                  <input
                    type="number"
                    min={0}
                    value={queryExpectedQty}
                    onChange={(e) => {
                      const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                      setQueryExpectedQty(val);
                      setQueryShortageQty(Math.max(0, val - queryReceivedQty));
                    }}
                    className="mi-input font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">{t(language, 'query.receivedQty')}</label>
                  <input
                    type="number"
                    min={0}
                    value={queryReceivedQty}
                    onChange={(e) => {
                      const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                      setQueryReceivedQty(val);
                      setQueryShortageQty(Math.max(0, queryExpectedQty - val));
                    }}
                    className="mi-input font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">{isHindi ? 'कमी मात्रा' : 'Shortage Qty'}</label>
                  <input
                    type="number"
                    min={0}
                    value={queryShortageQty}
                    onChange={(e) => setQueryShortageQty(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="mi-input font-mono font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">{isHindi ? 'समस्या विवरण *' : 'Issue Description *'}</label>
                <textarea
                  rows={3}
                  required
                  value={queryDescription}
                  onChange={(e) => setQueryDescription(e.target.value)}
                  placeholder={isHindi ? 'गायब आइटम, पैकिंग समस्या या क्षति का विवरण लिखें...' : 'Describe missing items, shortage count, packing defect or damage details...'}
                  className="mi-input"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">{isHindi ? 'प्रमाण फ़ोटो (अधिकतम 6)' : 'Upload Proof Photos'}</label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] hover:opacity-90 font-bold cursor-pointer text-[var(--erp-text)]">
                    <Camera className="w-4 h-4" />
                    <span>{isHindi ? 'फ़ोटो चुनें' : 'Select Photos'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []);
                        files.forEach((file) => {
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              setQueryPhotos((prev) => [...prev, reader.result as string].slice(0, 6));
                            }
                          };
                          reader.readAsDataURL(file);
                        });
                      }}
                    />
                  </label>
                  {queryPhotos.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {queryPhotos.map((src, i) => (
                        <div key={i} className="relative w-12 h-12 rounded-lg overflow-hidden border border-[var(--erp-border)]">
                          <img src={src} alt={`Proof ${i + 1}`} className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() => setQueryPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                            className="absolute top-0 right-0 bg-slate-900/80 text-white text-[10px] px-1 cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-text)] mb-1">{isHindi ? 'प्रमाण वीडियो (वैकल्पिक)' : 'Upload Proof Video (Optional)'}</label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] hover:opacity-90 font-bold cursor-pointer text-[var(--erp-text)]">
                    <Video className="w-4 h-4" />
                    <span>{isHindi ? 'वीडियो चुनें' : 'Select Video'}</span>
                    <input
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 5 * 1024 * 1024) {
                          setQueryError(isHindi ? 'वीडियो फ़ाइल 5MB से कम होनी चाहिए।' : 'Video file must be under 5MB.');
                          return;
                        }
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            setQueryVideos((prev) => [...prev, reader.result as string].slice(0, 2));
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                  {queryVideos.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {queryVideos.map((_, i) => (
                        <span key={i} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#13A89E]/15 text-[#0F8C84] dark:text-[#7EE6DE] font-bold">
                          Video {i + 1}
                          <button
                            type="button"
                            onClick={() => setQueryVideos((prev) => prev.filter((_, idx) => idx !== i))}
                            className="text-rose-500 ml-1 cursor-pointer"
                          >
                            ✕
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="p-4 bg-[var(--erp-surface-2)] border-t border-[var(--erp-border)] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setQueryOrder(null)}
                className="mi-btn-outline px-4 py-2 text-xs"
              >
                {t(language, 'common.cancel')}
              </button>
              <button
                type="submit"
                disabled={querySubmitting}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {querySubmitting ? (isHindi ? 'सबमिट हो रहा है...' : 'Submitting...') : t(language, 'query.submitQuery')}
              </button>
            </div>
          </form>
        </div>
      )}

      {editOrderTarget && (
        <OrderEditBeforeLockModal
          order={editOrderTarget}
          products={products}
          onClose={() => setEditOrderTarget(null)}
          onSaveEdit={editLockedOrder}
          onOpenCorrectionRequest={() => {
            if (!isOrderLocked) openModificationModal(editOrderTarget);
          }}
        />
      )}

      {cancelOrderTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/70 p-4 backdrop-blur-xs">
          <div className="mi-card w-full max-w-md p-5 space-y-3 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2.5">
              <h3 className="font-bold text-sm text-[var(--erp-text)]">
                Cancel Order — {cancelOrderTarget.orderNumber}
              </h3>
              <button
                type="button"
                onClick={() => setCancelOrderTarget(null)}
                className="text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[var(--erp-muted)]">
              {isHindi
                ? 'पैकिंग शुरू होने से पहले ही आप अपना ऑर्डर रद्द कर सकते हैं। कृपया रद्द करने का कारण दर्ज करें:'
                : 'Orders can only be cancelled before packing starts. Please provide a brief reason:'}
            </p>
            <input
              type="text"
              value={cancelReasonInput}
              onChange={(e) => setCancelReasonInput(e.target.value)}
              placeholder="Cancellation reason..."
              className="mi-input"
            />
            {cancelFeedback && (
              <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold">
                {cancelFeedback}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCancelOrderTarget(null)}
                className="mi-btn-outline px-3.5 py-2 text-xs"
              >
                Keep Order
              </button>
              <button
                type="button"
                disabled={cancelSubmitting}
                onClick={async () => {
                  setCancelSubmitting(true);
                  const res = await cancelOrder(
                    cancelOrderTarget.id,
                    cancelReasonInput.trim() || 'Cancelled by shopkeeper before packing'
                  );
                  setCancelSubmitting(false);
                  if (!res.success) {
                    setCancelFeedback(
                      res.locked
                        ? 'आपका Order Packing में चला गया है। अब Order में बदलाव के लिए Biller/Admin से संपर्क करें।'
                        : res.error || 'Could not cancel order.'
                    );
                    return;
                  }
                  setCancelOrderTarget(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {cancelSubmitting ? 'Cancelling...' : 'Confirm Cancel Order'}
              </button>
            </div>
          </div>
        </div>
      )}

      {receiptPayment && (
        <PaymentReceiptModal
          payment={receiptPayment}
          onClose={() => setReceiptPayment(null)}
        />
      )}

      <CatalogueViewerModal
        isOpen={catalogueViewerOpen}
        onClose={() => setCatalogueViewerOpen(false)}
        catalogues={accessibleCatalogues}
        initialCatalogueId={catalogueViewerInitialId}
        language={language}
      />
    </RoleSidebarLayout>
  );
};
