import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  MapPin,
  Phone,
  MessageSquare,
  IndianRupee,
  Clock,
  ShoppingBag,
  RotateCcw,
  PhoneCall,
  Camera,
  CheckCircle2,
  Search,
  Sparkles,
  Plus,
  Minus,
  QrCode,
  Tag,
  Building2,
  Calendar,
  StickyNote,
  MessageSquareWarning,
  RefreshCw,
  Upload,
  Lock,
  Play,
  Flag,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  Retailer,
  PaymentMode,
  VisitResultType,
  FollowUpMethod,
  FollowUpCompletionResult,
  FollowUpOutcome,
  Order,
  ComplaintCategory,
  PhotoOrderPage,
} from '../../types';
import { PhotoCaptureModal } from '../common/PhotoCaptureModal';
import { HandwrittenPhotoOrderCapture } from '../common/HandwrittenPhotoOrderCapture';
import { PhotoOrderViewerModal } from '../common/PhotoOrderViewerModal';
import { SafeImage } from '../common/SafeImage';
import { SmartCatalogExplorer } from '../common/SmartCatalogExplorer';
import { SmartReorderSection } from '../common/SmartReorderSection';
import { getProductFlags } from '../../utils/productVisibility';
import { t } from '../../utils/i18n';

interface SalesmanShopDetailViewProps {
  shop: Retailer;
  onBack: () => void;
  checkinInfo?: { photo: string; time: string };
  onCheckinSuccess: (photoUrl: string) => void;
  initialTab?: ShopProfileTab;
  inTodayBeat?: boolean;
}

export type ShopProfileTab =
  | 'OVERVIEW'
  | 'SALE_ORDER'
  | 'OUTSTANDING'
  | 'PAYMENT_COLLECTION'
  | 'ORDER_HISTORY'
  | 'PAYMENT_HISTORY'
  | 'VISIT_HISTORY'
  | 'FOLLOW_UPS'
  | 'RETURNS'
  | 'COMPLAINTS'
  | 'NOTES';

const VISIT_RESULT_OPTIONS: { value: VisitResultType; label: string }[] = [
  { value: 'ORDER_RECEIVED', label: 'Order Received (ऑर्डर मिला)' },
  { value: 'PAYMENT_COLLECTED', label: 'Payment Collected (वसूली प्राप्त)' },
  { value: 'ORDER_AND_PAYMENT', label: 'Order & Payment Collected (ऑर्डर व वसूली दोनों)' },
  { value: 'SHOP_CLOSED', label: 'Shop Closed (दुकान बंद)' },
  { value: 'OWNER_NOT_AVAILABLE', label: 'Owner Not Available (मालिक अनुपस्थित)' },
  { value: 'CUSTOMER_BUSY', label: 'Owner Busy (मालिक व्यस्त)' },
  { value: 'NO_STOCK_REQUIREMENT', label: 'Stock Already Available / No Requirement' },
  { value: 'PRODUCT_SCHEME_INQUIRY', label: 'Rate / Product Scheme Inquiry' },
  { value: 'CREDIT_REQUIRED', label: 'Credit Limit Issue / Required' },
  { value: 'OUTSTANDING_PAYMENT_ISSUE', label: 'Outstanding Payment Issue' },
  { value: 'WILL_GIVE_ORDER_LATER', label: 'Customer Asked to Order Later' },
  { value: 'CALL_BACK_REQUIRED', label: 'Asked for Call Back (कॉल करने को कहा)' },
  { value: 'ORDER_ON_PHONE_LATER', label: 'Will Send Order on Phone / WhatsApp' },
  { value: 'PURCHASED_FROM_OTHER', label: 'Competitor Stock Purchased (दूसरी कंपनी)' },
  { value: 'CUSTOMER_NOT_INTERESTED', label: 'Customer Not Interested' },
  { value: 'TEMPORARILY_CLOSED', label: 'Temporarily Closed (अस्थायी बंद)' },
  { value: 'SHOP_PERMANENTLY_CLOSED', label: 'Permanently Closed / Wrong Address' },
  { value: 'OTHER', label: 'Other (अन्य)' },
];

export const SalesmanShopDetailView: React.FC<SalesmanShopDetailViewProps> = ({
  shop,
  onBack,
  checkinInfo,
  onCheckinSuccess,
  initialTab = 'OVERVIEW',
  inTodayBeat = true,
}) => {
  const {
    currentUser,
    users,
    beats,
    products,
    schemes,
    orders,
    payments,
    returns,
    complaints,
    shopVisits,
    followUps,
    shopNotes,
    shopkeeperNotices,
    shopkeeperRestrictions,
    followUpTasks,
    companySettings,
    createOrder,
    recordPayment,
    recordReturn,
    createComplaint,
    recommendProfileEdit,
    recordShopVisit,
    createFollowUp,
    completeFollowUp,
    updateFollowUpTask,
    addShopNote,
    calculateAppliedSchemes,
    effectiveProductVisibility,
    openOrderDiscussion,
    offlineSync,
    language,
  } = useApp();

  const perms = companySettings.rolePermissions;
  const visFlags = getProductFlags(effectiveProductVisibility);
  const canViewRates = visFlags.showSellingRate;
  const canCollectCash = perms?.salesmanCanCollectCash ?? true;
  const canViewFinancials = (perms?.salesmanCanViewFinancialDetails ?? true) && visFlags.showCollectionAmount;
  const [photoOrderPages, setPhotoOrderPages] = useState<PhotoOrderPage[]>([]);
  const [photoOrderRemarks, setPhotoOrderRemarks] = useState('');

  const todayStr = new Date().toISOString().slice(0, 10);
  const shopOrderRestriction = useMemo(
    () =>
      shopkeeperRestrictions.find(
        (r) =>
          r.retailerId === shop.id &&
          r.isActive &&
          (!r.expiryDate || r.expiryDate >= todayStr) &&
          ['ORDER_BOOKING', 'NEW_ORDER_TEMP', 'ACCOUNT_RESTRICTED'].includes(r.rightKey)
      ),
    [shopkeeperRestrictions, shop.id, todayStr]
  );
  const isShopOrderLocked = Boolean(shop.orderLocked || shop.manualHold || shopOrderRestriction);

  const [activeTab, setActiveTab] = useState<ShopProfileTab>(initialTab);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showReorderAssistant, setShowReorderAssistant] = useState(false);

  const notify = (text: string, type: 'ok' | 'err' = 'ok') => {
    setBannerMsg({ type, text });
    setTimeout(() => setBannerMsg(null), 5000);
  };

  // Sale Order State (Manual vs Handwritten Photo Order)
  const [orderBookingMode, setOrderBookingMode] = useState<'MANUAL' | 'PHOTO'>('MANUAL');
  const [orderCategory, setOrderCategory] = useState<'BEAT_ORDER' | 'OUTSIDE_BEAT' | 'DIRECT_CALL'>(
    inTodayBeat ? 'BEAT_ORDER' : 'OUTSIDE_BEAT'
  );
  const [photoSubmitBusy, setPhotoSubmitBusy] = useState(false);
  const [viewingPhotoOrder, setViewingPhotoOrder] = useState<Order | null>(null);
  const [itemQuantities, setItemQuantities] = useState<
    Record<string, { cartons: number; pieces: number }>
  >({});
  const [isEmergency, setIsEmergency] = useState(false);
  const [deliveryNotes, setDeliveryNotes] = useState('');

  // Payment Collection State
  const [payAmount, setPayAmount] = useState<number>(Math.min(shop.currentDue || 2000, 50000));
  const [payMode, setPayMode] = useState<PaymentMode>('CASH');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [payChequeNo, setPayChequeNo] = useState('');
  const [payBank, setPayBank] = useState('');
  const [payUpiRef, setPayUpiRef] = useState('');
  const [payScreenshot, setPayScreenshot] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [selectedAllocInvoices, setSelectedAllocInvoices] = useState<Record<string, number>>({});

  // Order History Date Filter
  const [orderRange, setOrderRange] = useState<'7D' | '30D' | '3M' | '6M' | 'CUSTOM' | 'ALL'>('ALL');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  // Active Visit Tracking + Complete Modal
  const [activeVisitStartTime, setActiveVisitStartTime] = useState<string | null>(null);
  const [activeVisitGps, setActiveVisitGps] = useState<{ lat: number; lng: number } | null>(null);
  const [visitResult, setVisitResult] = useState<VisitResultType>('ORDER_RECEIVED');
  const [visitNotes, setVisitNotes] = useState('');
  const [visitFeedback, setVisitFeedback] = useState('');
  const [visitPhoto, setVisitPhoto] = useState('');
  const [visitFollowDate, setVisitFollowDate] = useState('');
  const [visitFollowTime, setVisitFollowTime] = useState('11:00 AM');
  const [visitFollowMethod, setVisitFollowMethod] = useState<FollowUpMethod>('PHONE_CALL');
  const [photoModalTarget, setPhotoModalTarget] = useState<'CHECKIN' | 'VISIT' | null>(null);

  // Follow-ups State
  const [newFollowDate, setNewFollowDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [newFollowTime, setNewFollowTime] = useState('11:30 AM');
  const [newFollowMethod, setNewFollowMethod] = useState<FollowUpMethod>('PHONE_CALL');
  const [newFollowReason, setNewFollowReason] = useState('');
  const [completingFollowId, setCompletingFollowId] = useState<string | null>(null);
  const [compResult, setCompResult] = useState<FollowUpCompletionResult>('CALL_AGAIN');
  const [compNote, setCompNote] = useState('');
  const [compNextDate, setCompNextDate] = useState('');

  // Returns, Complaints, Notes, Edit Recommend State
  const [returnProductId, setReturnProductId] = useState(products[0]?.id || '');
  const [returnQty, setReturnQty] = useState(2);
  const [returnReason, setReturnReason] = useState<
    'DAMAGE' | 'EXPIRY' | 'SEAL_LEAK' | 'WRONG_ITEM' | 'EXCESS_STOCK'
  >('SEAL_LEAK');
  const [complaintType, setComplaintType] = useState<ComplaintCategory>('DAMAGED_LEAKAGE');
  const [complaintDesc, setComplaintDesc] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [recNote, setRecNote] = useState('');

  // Derived data for this shop
  const shopBeatName = beats.find((b) => b.id === shop.beatId)?.name || shop.beatId;
  const assignedSalesmanName =
    users.find((u) => u.id === shop.assignedSalesmanId)?.name || currentUser.name;

  const shopOrders = useMemo(
    () =>
      orders
        .filter((o) => o.retailerId === shop.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [orders, shop.id]
  );

  const shopPayments = useMemo(
    () =>
      payments
        .filter((p) => p.retailerId === shop.id)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
    [payments, shop.id]
  );

  const shopVisitsList = useMemo(
    () =>
      shopVisits
        .filter((v) => v.retailerId === shop.id)
        .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()),
    [shopVisits, shop.id]
  );

  const shopFollowUps = useMemo(
    () =>
      followUps
        .filter((f) => f.retailerId === shop.id)
        .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate)),
    [followUps, shop.id]
  );

  const shopReturns = useMemo(
    () => returns.filter((r) => r.retailerId === shop.id),
    [returns, shop.id]
  );
  const shopComplaints = useMemo(
    () => complaints.filter((c) => c.retailerId === shop.id),
    [complaints, shop.id]
  );
  const myShopNotes = useMemo(
    () =>
      shopNotes
        .filter((n) => n.retailerId === shop.id)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
    [shopNotes, shop.id]
  );

  // Invoice-wise outstanding & Aging Buckets (linked strictly to BUSY reference invoices)
  const invoiceOutstandingData = useMemo(() => {
    const validOrders = shopOrders.filter((o) => o.status !== 'CANCELLED' && (o.busyInvoiceAmount || 0) > 0);
    const verifiedPaidTotal = shopPayments
      .filter((p) => p.status === 'VERIFIED')
      .reduce((s, p) => s + p.amount, 0);

    // Direct invoice allocation sum
    const allocatedByOrder: Record<string, number> = {};
    let unallocatedPaidPool = 0;
    shopPayments
      .filter((p) => p.status === 'VERIFIED')
      .forEach((p) => {
        if (p.allocatedInvoices && p.allocatedInvoices.length > 0) {
          p.allocatedInvoices.forEach((al) => {
            if (al.orderId) {
              allocatedByOrder[al.orderId] = (allocatedByOrder[al.orderId] || 0) + al.amount;
            }
          });
        } else {
          unallocatedPaidPool += p.amount;
        }
      });

    // Apply unallocated pool FIFO (oldest first)
    const oldestFirst = [...validOrders].reverse();
    let remainingPool = unallocatedPaidPool;
    type AgingBucket = '0-7 Days' | '8-15 Days' | '16-30 Days' | '30+ Days';
    const rows = oldestFirst.map((o) => {
      const invRefAmt = o.busyInvoiceAmount || 0;
      const directPaid = allocatedByOrder[o.id] || 0;
      const baseRem = Math.max(0, invRefAmt - directPaid);
      const fifoApplied = Math.min(baseRem, remainingPool);
      remainingPool = Math.max(0, remainingPool - fifoApplied);
      const totalPaidForOrder = directPaid + fifoApplied;
      const remaining = Math.max(0, invRefAmt - totalPaidForOrder);
      const dueDays = Math.max(
        0,
        Math.floor((Date.now() - new Date(o.createdAt).getTime()) / (1000 * 60 * 60 * 24))
      );
      const bucket: AgingBucket =
        dueDays <= 7
          ? '0-7 Days'
          : dueDays <= 15
          ? '8-15 Days'
          : dueDays <= 30
          ? '16-30 Days'
          : '30+ Days';
      return {
        order: o,
        invoiceNo: o.busyInvoiceNumber || o.orderNumber,
        invoiceAmount: invRefAmt,
        paidAmount: totalPaidForOrder,
        remaining,
        dueDays,
        bucket,
      };
    });

    const buckets: Record<AgingBucket, number> = {
      '0-7 Days': 0,
      '8-15 Days': 0,
      '16-30 Days': 0,
      '30+ Days': 0,
    };
    rows.forEach((r) => {
      buckets[r.bucket] += r.remaining;
    });

    const overdueAmount = rows
      .filter((r) => r.dueDays > 15 && r.remaining > 0)
      .reduce((s, r) => s + r.remaining, 0);

    return {
      rows: rows.reverse(),
      buckets,
      overdueAmount,
      totalBusyBilled: validOrders.reduce((s, o) => s + (o.busyInvoiceAmount || 0), 0),
      lastInvoice: validOrders[0],
      lastPayment: shopPayments[0],
      verifiedPaidTotal,
    };
  }, [shopOrders, shopPayments]);

  // Order History Filter & Purchased Products summary
  const filteredShopOrders = useMemo(() => {
    const now = Date.now();
    return shopOrders.filter((o) => {
      const ts = new Date(o.createdAt).getTime();
      if (orderRange === '7D') return now - ts <= 7 * 86400000;
      if (orderRange === '30D') return now - ts <= 30 * 86400000;
      if (orderRange === '3M') return now - ts <= 90 * 86400000;
      if (orderRange === '6M') return now - ts <= 180 * 86400000;
      if (orderRange === 'CUSTOM') {
        const dStr = o.createdAt.split('T')[0];
        if (customStartDate && dStr < customStartDate) return false;
        if (customEndDate && dStr > customEndDate) return false;
      }
      return true;
    });
  }, [shopOrders, orderRange, customStartDate, customEndDate]);

  const previouslyPurchasedProducts = useMemo(() => {
    const map = new Map<string, { name: string; totalQty: number; lastDate: string }>();
    shopOrders.forEach((o) => {
      o.items.forEach((it) => {
        const cur = map.get(it.productId);
        if (!cur) {
          map.set(it.productId, {
            name: it.productName,
            totalQty: it.quantity,
            lastDate: o.createdAt,
          });
        } else {
          cur.totalQty += it.quantity;
        }
      });
    });
    return Array.from(map.entries()).map(([productId, val]) => ({ productId, ...val }));
  }, [shopOrders]);

  const handleRepeatOrder = (o: Order) => {
    const nextQty: Record<string, { cartons: number; pieces: number }> = {};
    o.items.forEach((it) => {
      const prod = products.find((p) => p.id === it.productId);
      const pack = prod?.casePack || 12;
      const cartons = it.cartons ?? Math.floor(it.quantity / pack);
      const pieces = it.pieces ?? it.quantity % pack;
      if (cartons > 0 || pieces > 0) {
        nextQty[it.productId] = { cartons, pieces };
      }
    });
    setItemQuantities(nextQty);
    setActiveTab('SALE_ORDER');
    notify(`ऑर्डर ${o.orderNumber} के सभी उत्पाद Repeat Order के लिए लोड कर दिए गए!`);
  };

  const shopAssignedTasks = useMemo(
    () => followUpTasks.filter((t) => t.retailerId === shop.id),
    [followUpTasks, shop.id]
  );

  const [taskDrafts, setTaskDrafts] = useState<
    Record<string, { outcome: FollowUpOutcome; resultNote: string; nextFollowUpDate: string }>
  >({});

  const calculatedOrderItems = useMemo(() => {
    const list: { productId: string; quantity: number }[] = [];
    Object.entries(itemQuantities).forEach(([prodId, q]) => {
      const prod = products.find((p) => p.id === prodId);
      if (!prod) return;
      const totalUnits = (q.cartons || 0) * (prod.casePack || 1) + (q.pieces || 0);
      if (totalUnits > 0) list.push({ productId: prodId, quantity: totalUnits });
    });
    return list;
  }, [itemQuantities, products]);

  const appliedSchemes = useMemo(
    () => calculateAppliedSchemes(calculatedOrderItems, shop.category),
    [calculatedOrderItems, shop.category, calculateAppliedSchemes]
  );

  const handlePlaceSaleOrder = async () => {
    if (calculatedOrderItems.length === 0) return;
    try {
      const formattedItems = calculatedOrderItems.map((i) => {
        const p = products.find((prod) => prod.id === i.productId)!;
        const q = itemQuantities[p.id] || { cartons: 0, pieces: 0 };
        const freeItemMatch = appliedSchemes.freeItems.find((f) => f.productId === i.productId);
        return {
          productId: i.productId,
          productName: p.name,
          unit: p.unit,
          cartons: q.cartons,
          pieces: q.pieces,
          quantity: i.quantity,
          rate: 0,
          total: 0,
          freeQuantity: freeItemMatch ? freeItemMatch.quantity : 0,
          freeItemName: freeItemMatch ? freeItemMatch.name : undefined,
        };
      });

      if (!offlineSync.isOnline) {
        await offlineSync.saveOfflineDraft({
          retailerId: shop.id,
          retailerName: shop.shopName,
          village: shop.village,
          source: 'SALESMAN',
          paymentType: 'CREDIT',
          items: formattedItems.map((fi) => ({
            productId: fi.productId,
            productName: fi.productName,
            unit: fi.unit,
            quantity: fi.quantity,
            unitRate: fi.rate,
            total: fi.total,
          })),
          estimatedTotal: formattedItems.reduce((sum, fi) => sum + Number(fi.total || 0), 0),
          syncStatus: 'PENDING_SYNC',
          deliveryNotes: [isEmergency ? '[URGENT]' : '', deliveryNotes || ''].filter(Boolean).join(' ') || undefined,
        });
        notify(t(language, 'offline.offlineOrderNotReceived'));
        setItemQuantities({});
        setIsEmergency(false);
        setDeliveryNotes('');
        return;
      }

      await createOrder({
        retailerId: shop.id,
        retailerName: shop.shopName,
        retailerPhone: shop.phone,
        village: shop.village,
        beatId: shop.beatId || '',
        salesmanId: currentUser.id,
        salesmanName: currentUser.name,
        orderMode: 'MANUAL',
        orderSource: 'SALESMAN_MANUAL',
        orderCategory,
        items: formattedItems,
        subtotal: 0,
        schemeDiscount: 0,
        taxAmount: 0,
        totalAmount: 0,
        isEmergency,
        deliveryNotes: deliveryNotes || undefined,
      });

      notify(`${shop.shopName} का मैन्युअल ऑर्डर सफलतापूर्वक दर्ज हुआ!`);
      setItemQuantities({});
      setIsEmergency(false);
      setDeliveryNotes('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'सेल ऑर्डर दर्ज नहीं हो सका', 'err');
    }
  };

  function pCasePack(pid: string): number {
    return products.find((pr) => pr.id === pid)?.casePack || 1;
  }

  const handleSubmitPhotoOrder = async (pages: PhotoOrderPage[], remarks: string) => {
    if (pages.length === 0 || isShopOrderLocked) return;
    setPhotoSubmitBusy(true);
    try {
      const created = await createOrder({
        retailerId: shop.id,
        retailerName: shop.shopName,
        retailerPhone: shop.phone,
        village: shop.village,
        beatId: shop.beatId || '',
        salesmanId: currentUser.id,
        salesmanName: currentUser.name,
        orderMode: 'PHOTO',
        orderSource: 'SALESMAN_PHOTO',
        orderCategory,
        photoPages: pages,
        orderRemarks: remarks || undefined,
        items: [],
        subtotal: 0,
        schemeDiscount: 0,
        taxAmount: 0,
        totalAmount: 0,
        isEmergency,
        deliveryNotes: deliveryNotes || remarks || undefined,
      });
      notify(
        `${shop.shopName} का हस्तलिखित फोटो ऑर्डर (${created?.orderNumber || 'Order'}, ${pages.length} पेज) सफलतापूर्वक सबमिट हुआ!`
      );
      setIsEmergency(false);
      setDeliveryNotes('');
      setActiveTab('ORDER_HISTORY');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'फोटो ऑर्डर सबमिट नहीं हो सका', 'err');
      throw err;
    } finally {
      setPhotoSubmitBusy(false);
    }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (payAmount <= 0) return;
    try {
      const allocatedInvoices = Object.entries(selectedAllocInvoices)
        .filter(([, amt]) => amt > 0)
        .map(([orderId, amount]) => {
          const ord = shopOrders.find((o) => o.id === orderId);
          return {
            orderId,
            invoiceNumber: ord?.busyInvoiceNumber || ord?.orderNumber || orderId,
            amount,
          };
        });

      await recordPayment({
        retailerId: shop.id,
        retailerName: shop.shopName,
        village: shop.village,
        amount: payAmount,
        mode: payMode,
        paymentDate: payDate,
        allocatedInvoices: allocatedInvoices.length > 0 ? allocatedInvoices : undefined,
        collectedByRole: 'SALESMAN',
        collectorId: currentUser.id,
        collectorName: currentUser.name,
        chequeNumber: payMode === 'CHEQUE' ? payChequeNo : undefined,
        chequeBank: payMode === 'CHEQUE' ? payBank : undefined,
        upiTxnId:
          payMode === 'UPI' || payMode === 'PHONEPE_QR' || payMode === 'GPAY'
            ? payUpiRef || `TXN-${Date.now().toString().slice(-6)}`
            : undefined,
        screenshotUrl: payScreenshot || undefined,
        notes: payNotes || `Field collection by ${currentUser.name}`,
      });
      notify(`₹${payAmount.toLocaleString('en-IN')} का भुगतान दर्ज व डिजिटल रसीद जारी!`);
      setSelectedAllocInvoices({});
      setPayUpiRef('');
      setPayChequeNo('');
      setPayScreenshot('');
      setPayNotes('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'भुगतान दर्ज नहीं हो सका', 'err');
    }
  };

  // Visit Start & Complete
  const handleStartVisit = () => {
    const startTs = new Date().toISOString();
    setActiveVisitStartTime(startTs);
    setActiveTab('VISIT_HISTORY');
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setActiveVisitGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          notify('विज़िट शुरू हुई — GPS लोकेशन रिकॉर्ड की गई!');
        },
        () => {
          setActiveVisitGps({
            lat: shop.lat || 27.568,
            lng: shop.lng || 80.682,
          });
          notify('विज़िट शुरू हुई!');
        },
        { timeout: 4000 }
      );
    } else {
      setActiveVisitGps({
        lat: shop.lat || 27.568,
        lng: shop.lng || 80.682,
      });
      notify('विज़िट शुरू हुई!');
    }
  };

  const handleCompleteVisitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const gpsLat = activeVisitGps?.lat ?? shop.lat;
      const gpsLng = activeVisitGps?.lng ?? shop.lng;
      await recordShopVisit({
        retailerId: shop.id,
        retailerName: shop.shopName,
        village: shop.village,
        beatId: shop.beatId || '',
        visitDate: new Date().toISOString().split('T')[0],
        visitType: inTodayBeat ? 'BEAT' : 'OUTSIDE_BEAT',
        startTime: activeVisitStartTime || new Date(Date.now() - 5 * 60000).toISOString(),
        endTime: new Date().toISOString(),
        gpsLocation: gpsLat && gpsLng ? { lat: gpsLat, lng: gpsLng } : undefined,
        result: visitResult,
        notes: visitNotes,
        shopkeeperFeedback: visitFeedback || undefined,
        photoUrl: visitPhoto || undefined,
        nextFollowUpDate: visitFollowDate || undefined,
        nextFollowUpTime: visitFollowTime || undefined,
        followUpMethod: visitFollowMethod,
      });
      notify(`विज़िट (${visitResult.replace(/_/g, ' ')}) सफलतापूर्वक दर्ज हुई!`);
      setActiveVisitStartTime(null);
      setVisitNotes('');
      setVisitFeedback('');
      setVisitPhoto('');
      setVisitFollowDate('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'विज़िट सेव नहीं हो सकी', 'err');
    }
  };

  const handleScreenshotUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPayScreenshot(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const tabs: { key: ShopProfileTab; label: string }[] = [
    { key: 'OVERVIEW', label: 'Overview' },
    { key: 'SALE_ORDER', label: 'Sale Order' },
    { key: 'OUTSTANDING', label: 'Outstanding' },
    { key: 'PAYMENT_COLLECTION', label: 'Payment Collection' },
    { key: 'ORDER_HISTORY', label: `Order History (${shopOrders.length})` },
    { key: 'PAYMENT_HISTORY', label: `Payment History (${shopPayments.length})` },
    { key: 'VISIT_HISTORY', label: `Visit History (${shopVisitsList.length})` },
    { key: 'FOLLOW_UPS', label: `Follow-ups (${shopFollowUps.length})` },
    { key: 'RETURNS', label: 'Returns' },
    { key: 'COMPLAINTS', label: 'Complaints' },
    { key: 'NOTES', label: `Notes (${myShopNotes.length})` },
  ];

  return (
    <div className="space-y-4 text-[var(--erp-text)] mi-animate-in">
      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="mi-btn-outline min-h-[44px] px-4 py-2 text-xs flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>दुकान सूची पर वापस जाएं</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {!activeVisitStartTime ? (
            <button
              type="button"
              onClick={handleStartVisit}
              className="mi-btn-primary min-h-[44px] px-4 py-2 text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4" />
              <span>Start Visit</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('VISIT_HISTORY')}
              className="min-h-[44px] px-4 py-2 bg-[#21966F] hover:opacity-90 text-white rounded-[10px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Flag className="w-4 h-4" />
              <span>विज़िट चालू — Complete करें</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setPhotoModalTarget('CHECKIN')}
            className="mi-btn-secondary min-h-[44px] px-3.5 py-2 text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Camera className="w-4 h-4" />
            <span>{checkinInfo ? `Check-in (${checkinInfo.time})` : 'दुकान फोटो'}</span>
          </button>
        </div>
      </div>

      {/* Shop Profile Header Card */}
      <div className="mi-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <SafeImage
              src={checkinInfo?.photo || shop.photoUrl}
              alt={shop.shopName}
              fallbackText={shop.shopName}
              className="w-16 h-16 rounded-2xl object-cover ring-1 ring-[var(--erp-border)] shrink-0"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-[var(--erp-text)]">{shop.shopName}</h2>
                <span className="font-mono text-[11px] font-bold text-[#13A89E]">
                  {shop.retailerCode || shop.id}
                </span>
              </div>
              <p className="text-xs text-[var(--erp-text)] font-medium mt-0.5">
                मालिक: {shop.ownerName} · बीट: {shopBeatName} · सेल्समैन: {assignedSalesmanName}
              </p>
              <p className="text-xs text-[var(--erp-muted)] mt-0.5 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#D95757] shrink-0" />
                <span>
                  {shop.address}, {shop.village}
                </span>
              </p>
            </div>
          </div>

          {/* Call & WhatsApp Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`tel:${shop.phone}`}
              className="mi-btn-outline min-h-[44px] px-4 py-2 text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Phone className="w-4 h-4 text-[#13A89E]" />
              <span>Call ({shop.phone})</span>
            </a>
            <a
              href={`https://wa.me/91${(shop.whatsappNumber || shop.phone).replace(/\D/g, '')}`}
              target="_blank"
              rel="noreferrer"
              className="min-h-[44px] px-4 py-2 rounded-[10px] bg-emerald-500/10 hover:bg-emerald-500/18 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <MessageSquare className="w-4 h-4" />
              <span>WhatsApp</span>
            </a>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
                shop.lat && shop.lng ? `${shop.lat},${shop.lng}` : `${shop.shopName} ${shop.address} ${shop.village}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mi-btn-secondary min-h-[44px] px-4 py-2 text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <MapPin className="w-4 h-4" />
              <span>Maps Route</span>
            </a>
          </div>
        </div>

        {/* Operational & Collection KPIs (Permission Gated, BUSY Reference Only) */}
        {canViewFinancials ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-3 border-t border-[var(--erp-border)] text-xs font-mono tabular-nums">
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25">
              <span className="text-[10px] text-rose-700 dark:text-rose-300 font-sans block">कुल बकाया (BUSY Ledger)</span>
              <span className="font-bold text-sm text-rose-700 dark:text-rose-200">
                ₹{shop.currentDue.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
              <span className="text-[10px] text-[var(--erp-muted)] font-sans block">कुल ऑर्डर संख्या</span>
              <span className="font-bold text-sm text-[var(--erp-text)]">
                {shopOrders.filter((o) => o.status !== 'CANCELLED').length} Orders
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
              <span className="text-[10px] text-[var(--erp-muted)] font-sans block">आखिरी BUSY बिल संदर्भ</span>
              <span className="font-bold text-[#13A89E] truncate block">
                {invoiceOutstandingData.lastInvoice?.busyInvoiceNumber || 'Pending'}
                {invoiceOutstandingData.lastInvoice?.busyInvoiceAmount
                  ? ` (₹${invoiceOutstandingData.lastInvoice.busyInvoiceAmount.toLocaleString('en-IN')})`
                  : ''}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
              <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-sans block">आखिरी भुगतान</span>
              <span className="font-bold text-sm text-emerald-700 dark:text-emerald-200">
                ₹{(invoiceOutstandingData.lastPayment?.amount || 0).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-[#E5B86B]/18 border border-[#E5B86B]/40">
              <span className="text-[10px] text-[#8E6114] dark:text-[#E5B86B] font-sans block">ओवरड्यू (&gt;15d)</span>
              <span className="font-bold text-sm text-[#142B3B] dark:text-[#E5B86B]">
                ₹{invoiceOutstandingData.overdueAmount.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] text-xs text-[var(--erp-muted)] flex items-center gap-2">
            <Lock className="w-4 h-4 text-[var(--erp-muted)] shrink-0" />
            <span>दुकानदार की वित्तीय सीमा व बकाया विवरण एडमिन द्वारा गोपनीय रखा गया है।</span>
          </div>
        )}
        {(shop.orderLocked || shop.manualHold || shopOrderRestriction) && (
          <div className="p-3 rounded-xl bg-[#E5B86B]/18 border border-[#E5B86B]/45 text-[var(--erp-text)] text-xs space-y-0.5">
            <p className="font-bold text-[#8E6114] dark:text-[#E5B86B]">
              ऑर्डर लॉक / अधिकार प्रतिबंधित (Ordering Restricted):{' '}
              {shopOrderRestriction?.reason || shop.manualHoldReason || shop.orderLockReason || 'भुगतान लंबित'}
            </p>
            {(shop.manualHoldReleaseCondition || shop.orderUnlockCondition || shop.unlockCondition || shopOrderRestriction?.expiryDate) && (
              <p className="text-[11px] text-[var(--erp-muted)]">
                {shopOrderRestriction?.expiryDate ? `Valid till ${shopOrderRestriction.expiryDate}` : ''}
                {(shop.manualHoldReleaseCondition || shop.orderUnlockCondition || shop.unlockCondition)
                  ? ` · अनलॉक शर्त: ${shop.manualHoldReleaseCondition || shop.orderUnlockCondition || shop.unlockCondition}`
                  : ''}
              </p>
            )}
          </div>
        )}
      </div>

      {bannerMsg && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            bannerMsg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{bannerMsg.text}</span>
        </div>
      )}

      {/* 11-Tab Navigation Strip */}
      <div className="flex overflow-x-auto gap-1.5 pb-1 no-scrollbar">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActiveTab(t.key)}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition cursor-pointer ${
              activeTab === t.key
                ? 'bg-[#142B3B] text-white border-[#142B3B] dark:bg-[#13A89E] dark:border-[#13A89E] shadow-xs'
                : 'bg-[var(--erp-surface)] text-[var(--erp-muted)] border-[var(--erp-border)] hover:text-[var(--erp-text)] hover:border-[#13A89E]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. OVERVIEW TAB */}
      {activeTab === 'OVERVIEW' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="mi-card p-5 space-y-3">
            <h3 className="font-bold text-[var(--erp-text)] text-sm">दुकान व त्वरित कार्रवाई (Quick Actions)</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('SALE_ORDER')}
                className="mi-btn-primary min-h-[44px] p-3 text-xs flex items-center gap-2 whitespace-nowrap"
              >
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span>Create Sale Order</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('PAYMENT_COLLECTION')}
                className="min-h-[44px] p-3 rounded-[10px] bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <IndianRupee className="w-4 h-4 shrink-0" />
                <span>Collect Payment</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('FOLLOW_UPS')}
                className="min-h-[44px] p-3 rounded-[10px] bg-[#E5B86B]/20 hover:bg-[#E5B86B]/30 text-[#142B3B] dark:text-[#E5B86B] border border-[#E5B86B]/45 font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <PhoneCall className="w-4 h-4 shrink-0" />
                <span>Add Follow-up</span>
              </button>
              <button
                type="button"
                onClick={handleStartVisit}
                className="mi-btn-secondary min-h-[44px] p-3 text-xs flex items-center gap-2 whitespace-nowrap"
              >
                <Play className="w-4 h-4 shrink-0" />
                <span>Start Shop Visit</span>
              </button>
            </div>

            <div className="pt-3 border-t border-[var(--erp-border)] space-y-1.5 text-[var(--erp-text)]">
              <p>
                <strong>श्रेणी:</strong> {shop.category} · <strong>GST:</strong> {shop.gstNumber || 'Unregistered'}
              </p>
              <p>
                <strong>लोकेशन GPS:</strong>{' '}
                <span className="font-mono">{shop.lat && shop.lng ? `${shop.lat.toFixed(4)}, ${shop.lng.toFixed(4)}` : 'Not pinned'}</span>
              </p>
              <p>
                <strong>आखिरी विज़िट:</strong>{' '}
                {shopVisitsList[0] ? `${new Date(shopVisitsList[0].startTime).toLocaleDateString()} (${shopVisitsList[0].result})` : 'No recorded visit yet'}
              </p>
            </div>

            {shopkeeperNotices.filter(
              (n) =>
                n.retailerId === shop.id &&
                (!n.expiryDate || n.expiryDate >= new Date().toISOString().slice(0, 10))
            ).length > 0 && (
              <div className="pt-3 border-t border-[var(--erp-border)] space-y-2">
                <p className="font-bold text-[#13A89E]">सक्रिय कंपनी / बिलिंग नोटिस:</p>
                {shopkeeperNotices
                  .filter(
                    (n) =>
                      n.retailerId === shop.id &&
                      (!n.expiryDate || n.expiryDate >= new Date().toISOString().slice(0, 10))
                  )
                  .map((n) => (
                    <div key={n.id} className="p-2.5 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/25 space-y-0.5">
                      <p className="font-bold text-[var(--erp-text)]">
                        {n.title} ({n.category.replace(/_/g, ' ')})
                      </p>
                      <p className="text-[var(--erp-muted)]">{n.message}</p>
                    </div>
                  ))}
              </div>
            )}
          </div>

          <div className="mi-card p-5 space-y-3">
            <h3 className="font-bold text-[var(--erp-text)] text-sm">प्रोफाइल संशोधन अनुशंसा (Recommend Edit to Admin)</h3>
            <p className="text-[var(--erp-muted)]">
              दुकान का नाम, मालिक, फोन या पता बदलवाने के लिए एडमिन को अनुशंसा भेजें।
            </p>
            <textarea
              rows={3}
              value={recNote}
              onChange={(e) => setRecNote(e.target.value)}
              placeholder="उदा. ग्राहक ने नई दुकान पास के बाजार में शिफ्ट कर ली है, फोन भी अपडेट करें..."
              className="mi-input w-full"
            />
            <button
              type="button"
              onClick={async () => {
                if (!recNote.trim()) return;
                await recommendProfileEdit(shop.id, recNote.trim());
                setRecNote('');
                notify('संशोधन अनुशंसा एडमिन को भेज दी गई!');
              }}
              className="mi-btn-secondary min-h-[44px] px-4 py-2 text-xs whitespace-nowrap shrink-0"
            >
              एडमिन को भेजें
            </button>
          </div>
        </div>
      )}

      {/* 2. SALE ORDER TAB (MODE 1: MANUAL ENTRY | MODE 2: HANDWRITTEN PHOTO ORDER) */}
      {activeTab === 'SALE_ORDER' && (
        <div className="space-y-4 text-xs">
          {/* Booking Mode Selector */}
          <div className="mi-card p-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setOrderBookingMode('MANUAL')}
                className={`min-h-[44px] px-4 py-2 rounded-xl font-semibold cursor-pointer transition whitespace-nowrap shrink-0 ${
                  orderBookingMode === 'MANUAL'
                    ? 'bg-[#142B3B] text-white dark:bg-[#13A89E] shadow-xs'
                    : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                }`}
              >
                1. Manual Order Entry
              </button>
              <button
                type="button"
                onClick={() => setOrderBookingMode('PHOTO')}
                className={`min-h-[44px] px-4 py-2 rounded-xl font-bold cursor-pointer flex items-center gap-1.5 transition whitespace-nowrap shrink-0 ${
                  orderBookingMode === 'PHOTO'
                    ? 'bg-[#E5B86B] text-[#142B3B] shadow-xs ring-2 ring-[#E5B86B]/50'
                    : 'bg-[#E5B86B]/20 text-[#142B3B] dark:text-[#E5B86B] border border-[#E5B86B]/50 hover:bg-[#E5B86B]/30'
                }`}
              >
                <Camera className="w-4 h-4" />
                <span>2. Upload Handwritten Order Photo</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={orderCategory}
                onChange={(e) => setOrderCategory(e.target.value as 'BEAT_ORDER' | 'OUTSIDE_BEAT' | 'DIRECT_CALL')}
                className="mi-input font-semibold"
                title="Order Category"
              >
                <option value="BEAT_ORDER">Beat Order (आज की बीट)</option>
                <option value="OUTSIDE_BEAT">Outside Beat Order</option>
                <option value="DIRECT_CALL">Direct Call / Phone Order</option>
              </select>
              <label className="inline-flex items-center gap-2 font-bold text-[#D95757] cursor-pointer px-2">
                <input
                  type="checkbox"
                  checked={isEmergency}
                  onChange={(e) => setIsEmergency(e.target.checked)}
                />
                <span>Emergency / Priority Dispatch</span>
              </label>
            </div>
          </div>

          {orderBookingMode === 'PHOTO' ? (
            <div className="space-y-3">
              <HandwrittenPhotoOrderCapture
                pages={photoOrderPages}
                onChange={setPhotoOrderPages}
                remarks={photoOrderRemarks}
                onRemarksChange={setPhotoOrderRemarks}
                disabled={isShopOrderLocked || photoSubmitBusy}
              />
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  disabled={isShopOrderLocked || photoSubmitBusy || photoOrderPages.length === 0}
                  onClick={async () => {
                    await handleSubmitPhotoOrder(photoOrderPages, photoOrderRemarks);
                    setPhotoOrderPages([]);
                    setPhotoOrderRemarks('');
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E5B86B] hover:opacity-90 disabled:opacity-40 text-[#142B3B] font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  {photoSubmitBusy
                    ? 'Submitting Photo Order...'
                    : `Submit Photo Order (${photoOrderPages.length} Pages)`}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="mi-card p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowReorderAssistant(false)}
                    className={`min-h-[42px] px-3.5 py-2 rounded-xl font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                      !showReorderAssistant
                        ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                        : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                    }`}
                  >
                    Product Catalog & Quick Search
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowReorderAssistant(true)}
                    className={`min-h-[42px] px-3.5 py-2 rounded-xl font-semibold cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      showReorderAssistant
                        ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                        : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                    }`}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Smart Reorder Suggestions</span>
                  </button>
                </div>
                <span className="font-mono font-bold text-[var(--erp-text)] tabular-nums">
                  Selected: {calculatedOrderItems.length} item(s)
                </span>
              </div>

              {showReorderAssistant ? (
                <SmartReorderSection
                  retailer={shop}
                  mode="SALESMAN"
                  canViewRates={canViewRates}
                  isOrderLocked={isShopOrderLocked}
                  onAddReorderItems={(items) => {
                    setItemQuantities((prev) => {
                      const next = { ...prev };
                      items.forEach((it) => {
                        const cur = next[it.product.id] || { cartons: 0, pieces: 0 };
                        next[it.product.id] = {
                          cartons: cur.cartons + it.cartons,
                          pieces: cur.pieces + it.pieces,
                        };
                      });
                      return next;
                    });
                    setShowReorderAssistant(false);
                    notify(`${items.length} Smart Reorder आइटम्स ऑर्डर सूची में लोड हो गए!`);
                  }}
                />
              ) : (
                <SmartCatalogExplorer
                  mode="SALESMAN"
                  retailer={shop}
                  canViewRates={canViewRates}
                  isOrderLocked={isShopOrderLocked}
                  qtyInputs={itemQuantities}
                  onChangeQty={(prodId, cartons, pieces) => {
                    setItemQuantities((prev) => {
                      if (cartons <= 0 && pieces <= 0) {
                        const copy = { ...prev };
                        delete copy[prodId];
                        return copy;
                      }
                      return { ...prev, [prodId]: { cartons, pieces } };
                    });
                  }}
                />
              )}

              <div className="mi-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1.5 flex-1">
                  <input
                    type="text"
                    value={deliveryNotes}
                    onChange={(e) => setDeliveryNotes(e.target.value)}
                    placeholder="ऑर्डर / डिलीवरी निर्देश (Optional)..."
                    className="mi-input w-full min-h-[44px]"
                  />
                  {appliedSchemes.freeItems.length > 0 && (
                    <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      Eligible Free Items: {appliedSchemes.freeItems.map((f) => `${f.name} × ${f.quantity}`).join(', ')}
                    </p>
                  )}
                </div>

                <div className="bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white rounded-xl p-3.5 flex items-center justify-between gap-5">
                  <div>
                    <span className="text-[10px] text-[#C8D8E2] block">
                      {calculatedOrderItems.length} आइटम्स चयनित
                    </span>
                    <span className="font-mono font-bold text-sm text-[#E5B86B]">
                      Rate on BUSY Bill
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={calculatedOrderItems.length === 0 || isShopOrderLocked}
                    onClick={handlePlaceSaleOrder}
                    className="mi-btn-primary min-h-[44px] px-4 py-2 text-xs whitespace-nowrap shrink-0"
                  >
                    {isShopOrderLocked ? 'ऑर्डर प्रतिबंधित' : 'ऑर्डर कन्फर्म करें'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* 3. OUTSTANDING & INVOICE AGEING TAB */}
      {activeTab === 'OUTSTANDING' && (
        <div className="mi-card p-5 space-y-4 text-xs">
          {!canViewFinancials ? (
            <p className="text-[var(--erp-muted)]">एडमिन ने उधारी विवरण देखने की अनुमति बंद रखी है।</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-bold text-[var(--erp-text)] text-sm">
                  बिल-वार बकाया व एजिंग रिपोर्ट (Invoice-Wise Outstanding Ageing)
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('PAYMENT_COLLECTION')}
                  className="mi-btn-primary px-3.5 py-2 text-xs whitespace-nowrap shrink-0"
                >
                  + पेमेंट कलेक्शन दर्ज करें
                </button>
              </div>

              {/* 4 Ageing Buckets */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
                {(['0-7 Days', '8-15 Days', '16-30 Days', '30+ Days'] as const).map((bucket) => (
                  <div
                    key={bucket}
                    className={`p-3 rounded-xl border ${
                      bucket === '30+ Days'
                        ? 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
                        : bucket === '16-30 Days'
                        ? 'bg-[#E5B86B]/18 border-[#E5B86B]/40 text-[#8E6114] dark:text-[#E5B86B]'
                        : 'bg-[var(--erp-surface-2)] border-[var(--erp-border)] text-[var(--erp-text)]'
                    }`}
                  >
                    <span className="text-[11px] font-sans font-bold block">{bucket}</span>
                    <span className="text-base font-bold">
                      ₹{invoiceOutstandingData.buckets[bucket].toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>

              <div className="md:hidden space-y-2">
                {invoiceOutstandingData.rows.map((row) => (
                  <div key={row.order.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-1.5 font-mono tabular-nums">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[var(--erp-text)]">{row.invoiceNo}</span>
                      <span className="font-sans font-bold text-[var(--erp-muted)]">{row.bucket} ({row.dueDays}d)</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--erp-muted)]">
                      <span>BUSY Bill Ref: ₹{row.invoiceAmount.toLocaleString('en-IN')}</span>
                      <span className="text-emerald-700 dark:text-emerald-300">Paid: ₹{row.paidAmount.toLocaleString('en-IN')}</span>
                      <span className="font-bold text-rose-700 dark:text-rose-300">Due: ₹{row.remaining.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block erp-table-wrap border border-[var(--erp-border)] rounded-xl">
                <table className="mi-table w-full text-left">
                  <thead className="text-[11px]">
                    <tr>
                      <th>BUSY Invoice / Order No</th>
                      <th>तारीख</th>
                      <th className="text-right">BUSY बिल राशि</th>
                      <th className="text-right">जमा राशि</th>
                      <th className="text-right">बकाया (₹)</th>
                      <th className="text-center">Due Days</th>
                      <th>Ageing</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums">
                    {invoiceOutstandingData.rows.map((row) => (
                      <tr key={row.order.id} className="hover:bg-[var(--erp-surface-2)]/60">
                        <td className="font-bold text-[var(--erp-text)]">{row.invoiceNo}</td>
                        <td className="font-sans">
                          {new Date(row.order.createdAt).toLocaleDateString()}
                        </td>
                        <td className="text-right">
                          ₹{row.invoiceAmount.toLocaleString('en-IN')}
                        </td>
                        <td className="text-right text-emerald-700 dark:text-emerald-300">
                          ₹{row.paidAmount.toLocaleString('en-IN')}
                        </td>
                        <td className="text-right font-bold text-rose-700 dark:text-rose-300">
                          ₹{row.remaining.toLocaleString('en-IN')}
                        </td>
                        <td className="text-center">{row.dueDays}d</td>
                        <td className="font-sans font-bold">{row.bucket}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* 4. PAYMENT COLLECTION TAB */}
      {activeTab === 'PAYMENT_COLLECTION' && (
        <form
          onSubmit={handlePaymentSubmit}
          className="mi-card p-5 space-y-4 text-xs"
        >
          <div className="flex flex-wrap justify-between items-center gap-2 border-b border-[var(--erp-border)] pb-3">
            <h3 className="font-bold text-[var(--erp-text)] text-sm">
              भुगतान वसूली दर्ज करें (Cash / UPI / PhonePe / Google Pay / Bank / Cheque)
            </h3>
            <span className="text-[11px] font-semibold text-[var(--erp-muted)]">
              नोट: सेल्समैन रसीद सबमिट होने के बाद एडिट या डिलीट नहीं कर सकता
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">राशि (Amount ₹) *</label>
              <input
                type="number"
                required
                min={1}
                value={payAmount}
                onChange={(e) => setPayAmount(Number(e.target.value))}
                className="mi-input w-full font-mono font-bold text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">भुगतान माध्यम (Payment Mode) *</label>
              <select
                value={payMode}
                onChange={(e) => setPayMode(e.target.value as PaymentMode)}
                className="mi-input w-full font-semibold"
              >
                {canCollectCash && <option value="CASH">Cash (नकद)</option>}
                <option value="UPI">UPI</option>
                <option value="PHONEPE_QR">PhonePe</option>
                <option value="GPAY">Google Pay</option>
                <option value="NETBANKING">Bank Transfer (IMPS/NEFT)</option>
                <option value="CHEQUE">Cheque (चेक - Cleared होने तक लंबित रहेगा)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">तारीख (Payment Date)</label>
              <input
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="mi-input w-full"
              />
            </div>
          </div>

          {(payMode === 'UPI' || payMode === 'PHONEPE_QR' || payMode === 'GPAY' || payMode === 'NETBANKING') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#13A89E]/8 p-3.5 rounded-xl border border-[#13A89E]/25">
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">UTR / Transaction ID *</label>
                <input
                  type="text"
                  required
                  value={payUpiRef}
                  onChange={(e) => setPayUpiRef(e.target.value)}
                  placeholder="उदा. 419283719281"
                  className="mi-input w-full font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">पेमेंट स्क्रीनशॉट (Optional)</label>
                <label className="mi-btn-outline min-h-[40px] px-3 py-2 flex items-center gap-2">
                  <Upload className="w-4 h-4 text-[#13A89E]" />
                  <span>{payScreenshot ? 'स्क्रीनशॉट संलग्न ✓' : 'फोटो अपलोड करें'}</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleScreenshotUpload} />
                </label>
              </div>
            </div>
          )}

          {payMode === 'CHEQUE' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#E5B86B]/15 p-3.5 rounded-xl border border-[#E5B86B]/40">
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">चेक नंबर *</label>
                <input
                  type="text"
                  required
                  value={payChequeNo}
                  onChange={(e) => setPayChequeNo(e.target.value)}
                  className="mi-input w-full font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-text)] mb-1">बैंक का नाम *</label>
                <input
                  type="text"
                  required
                  value={payBank}
                  onChange={(e) => setPayBank(e.target.value)}
                  className="mi-input w-full"
                />
              </div>
            </div>
          )}

          {/* Optional Multi-Invoice Allocation */}
          {invoiceOutstandingData.rows.some((r) => r.remaining > 0) && (
            <div className="border border-[var(--erp-border)] rounded-xl p-3 space-y-2">
              <p className="font-bold text-[var(--erp-text)]">
                संबंधित बिल चुनें (Optional — एक या अधिक बकाया बिलों में राशि बांटें):
              </p>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {invoiceOutstandingData.rows
                  .filter((r) => r.remaining > 0)
                  .map((r) => {
                    const isChecked = selectedAllocInvoices[r.order.id] !== undefined;
                    return (
                      <div
                        key={r.order.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[var(--erp-surface-2)]"
                      >
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedAllocInvoices((p) => ({
                                  ...p,
                                  [r.order.id]: Math.min(r.remaining, payAmount),
                                }));
                              } else {
                                setSelectedAllocInvoices((p) => {
                                  const copy = { ...p };
                                  delete copy[r.order.id];
                                  return copy;
                                });
                              }
                            }}
                          />
                          <span className="font-mono font-bold">{r.invoiceNo}</span>
                          <span className="text-[var(--erp-muted)]">
                            (शेष: ₹{r.remaining.toLocaleString('en-IN')})
                          </span>
                        </label>
                        {isChecked && (
                          <input
                            type="number"
                            value={selectedAllocInvoices[r.order.id]}
                            onChange={(e) =>
                              setSelectedAllocInvoices((p) => ({
                                ...p,
                                [r.order.id]: Number(e.target.value),
                              }))
                            }
                            className="mi-input w-28 font-mono text-right"
                          />
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          <input
            type="text"
            value={payNotes}
            onChange={(e) => setPayNotes(e.target.value)}
            placeholder="भुगतान नोट्स (Optional)..."
            className="mi-input w-full"
          />

          <button
            type="submit"
            className="mi-btn-primary min-h-[44px] px-5 py-2.5 text-xs whitespace-nowrap shrink-0"
          >
            भुगतान रसीद जनरेट करें
          </button>
        </form>
      )}

      {/* 5. ORDER HISTORY + DATE FILTERS + REPEAT ORDER TAB */}
      {activeTab === 'ORDER_HISTORY' && (
        <div className="mi-card p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-extrabold text-[var(--erp-text)] text-sm">पिछले ऑर्डर इतिहास व Repeat Order</h3>
            <div className="flex flex-wrap gap-1.5">
              {(['ALL', '7D', '30D', '3M', '6M', 'CUSTOM'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setOrderRange(r)}
                  className={`px-3 py-1.5 rounded-xl font-bold border whitespace-nowrap shrink-0 cursor-pointer transition ${
                    orderRange === r
                      ? 'bg-[#142B3B] text-white border-[#142B3B] dark:bg-[#13A89E] dark:border-[#13A89E]'
                      : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border-[var(--erp-border)] hover:text-[var(--erp-text)]'
                  }`}
                >
                  {r === 'ALL' ? 'All Time' : r === 'CUSTOM' ? 'Custom Range' : `Last ${r}`}
                </button>
              ))}
            </div>
          </div>

          {orderRange === 'CUSTOM' && (
            <div className="flex flex-wrap items-center gap-2 bg-[var(--erp-surface-2)] border border-[var(--erp-border)] p-2.5 rounded-xl">
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="mi-input w-auto"
              />
              <span className="text-[var(--erp-muted)] font-semibold">से</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="mi-input w-auto"
              />
            </div>
          )}

          {/* Previously Purchased Products Quick Summary */}
          {previouslyPurchasedProducts.length > 0 && (
            <div className="p-3.5 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/25">
              <p className="font-bold text-[#0F8C84] dark:text-[#7EE6DE] mb-2">
                इस दुकान द्वारा पहले खरीदे गए प्रमुख उत्पाद (Regular Buying Items):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {previouslyPurchasedProducts.map((pp) => (
                  <button
                    key={pp.productId}
                    type="button"
                    onClick={() => {
                      setItemQuantities((prev) => ({
                        ...prev,
                        [pp.productId]: { cartons: 1, pieces: 0 },
                      }));
                      setActiveTab('SALE_ORDER');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--erp-surface)] border border-[#13A89E]/30 text-[var(--erp-text)] font-semibold hover:border-[#13A89E] cursor-pointer transition"
                  >
                    + {pp.name} (कुल {pp.totalQty} units)
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {filteredShopOrders.map((o) => {
              const isOpen = expandedOrderId === o.id;
              return (
                <div key={o.id} className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-black text-[var(--erp-text)]">{o.orderNumber}</span>
                      {o.busyInvoiceNumber && (
                        <span className="ml-2 font-mono text-[11px] text-[#0F8C84] dark:text-[#7EE6DE] font-bold">
                          Bill: {o.busyInvoiceNumber}
                        </span>
                      )}
                      <span className="ml-2 text-[var(--erp-muted)]">
                        {new Date(o.createdAt).toLocaleDateString()} · {o.status}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      {o.orderMode === 'PHOTO' ? (
                        <button
                          type="button"
                          onClick={() => setViewingPhotoOrder(o)}
                          className="min-h-[38px] px-3 py-1 rounded-xl bg-[#E5B86B] text-[#142B3B] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer shadow-xs hover:brightness-95 transition"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>Photo ({o.photoPages?.length || 0} Pages)</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRepeatOrder(o)}
                          className="mi-btn-primary min-h-[38px] px-3 py-1 text-xs whitespace-nowrap shrink-0"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Repeat Order</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openOrderDiscussion(o.id)}
                        className="min-h-[38px] px-2.5 py-1 rounded-xl bg-[#13A89E]/15 border border-[#13A89E]/30 text-[#0F8C84] dark:text-[#7EE6DE] font-semibold flex items-center gap-1 text-xs whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>Discuss</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedOrderId(isOpen ? null : o.id)}
                        className="mi-btn-outline min-h-[38px] px-2.5 py-1 text-xs whitespace-nowrap shrink-0"
                      >
                        {isOpen ? 'छुपाएं' : 'विवरण देखें'}
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="pt-2 border-t border-[var(--erp-border)] space-y-1">
                      {o.orderMode === 'PHOTO' ? (
                        <div className="text-[11px] text-[var(--erp-text)] space-y-1">
                          <p className="font-bold text-[#8E6114] dark:text-[#E5B86B]">
                            Handwritten Photo Order ({o.photoPages?.length || 0} pages)
                            {o.totalNagCount ? ` · Packed Nag: ${o.totalNagCount}` : ''}
                          </p>
                          {o.orderRemarks && <p>Remarks: {o.orderRemarks}</p>}
                          <p className="text-[10px] text-[var(--erp-muted)]">
                            Submitted handwritten order photos are read-only for Salesman.
                          </p>
                        </div>
                      ) : (
                        o.items.map((it) => {
                          const p = products.find((pr) => pr.id === it.productId);
                          return (
                            <div key={it.productId} className="flex justify-between text-[11px] text-[var(--erp-text)]">
                              <span>
                                {it.productName} {p?.company ? `(${p.company})` : ''}
                              </span>
                              <span className="font-mono tabular-nums text-[var(--erp-muted)]">
                                {it.cartons ? `${it.cartons} Ctn ` : ''}
                                {it.pieces ? `${it.pieces} Pcs ` : ''}(Total {it.quantity}) · Delivered:{' '}
                                {it.packedQuantity ?? it.quantity}
                              </span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {filteredShopOrders.length === 0 && (
              <p className="text-[var(--erp-muted)] text-center py-6">चयनित अवधि में कोई ऑर्डर नहीं मिला।</p>
            )}
          </div>
        </div>
      )}

      {/* 6. PAYMENT HISTORY TAB */}
      {activeTab === 'PAYMENT_HISTORY' && (
        <div className="mi-card p-5 space-y-3 text-xs">
          <h3 className="font-extrabold text-[var(--erp-text)] text-sm">दुकान की पिछली पेमेंट रसीदें</h3>
          <div className="space-y-2">
            {shopPayments.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono font-bold text-[var(--erp-text)]">{p.receiptNumber}</span> · <span className="text-[var(--erp-text)]">{p.mode}</span>{' '}
                  <span className="text-[var(--erp-muted)]">
                    ({p.paymentDate || new Date(p.timestamp).toLocaleDateString()})
                  </span>
                  {p.upiTxnId && <p className="font-mono text-[10px] text-[var(--erp-muted)]">Ref: {p.upiTxnId}</p>}
                  {p.allocatedInvoices && p.allocatedInvoices.length > 0 && (
                    <p className="text-[10px] text-[#0F8C84] dark:text-[#7EE6DE] font-semibold">
                      Invoices: {p.allocatedInvoices.map((i) => `${i.invoiceNumber} (₹${i.amount})`).join(', ')}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <span className="font-mono font-black text-emerald-700 dark:text-emerald-300 text-sm block tabular-nums">
                    ₹{p.amount.toLocaleString('en-IN')}
                  </span>
                  <span className="text-[10px] font-bold text-[var(--erp-muted)]">{p.status}</span>
                </div>
              </div>
            ))}
            {shopPayments.length === 0 && <p className="text-[var(--erp-muted)]">कोई भुगतान रिकॉर्ड नहीं मिला।</p>}
          </div>
        </div>
      )}

      {/* 7. VISIT HISTORY + COMPLETE VISIT FORM TAB */}
      {activeTab === 'VISIT_HISTORY' && (
        <div className="space-y-4 text-xs">
          <form
            onSubmit={handleCompleteVisitSubmit}
            className="mi-card p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-extrabold text-[var(--erp-text)] text-sm">
                विज़िट पूर्ण करें व परिणाम चुनें (18 Visit Result Options)
              </h3>
              {activeVisitStartTime ? (
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold text-[11px]">
                  Started: {new Date(activeVisitStartTime).toLocaleTimeString()}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleStartVisit}
                  className="px-3 py-1.5 rounded-lg bg-[#13A89E]/15 border border-[#13A89E]/30 text-[#0F8C84] dark:text-[#7EE6DE] font-bold cursor-pointer"
                >
                  Start Live Timer & GPS
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[var(--erp-muted)] mb-1">विज़िट परिणाम (Visit Result) *</label>
                <select
                  value={visitResult}
                  onChange={(e) => setVisitResult(e.target.value as VisitResultType)}
                  className="mi-input font-bold"
                >
                  {VISIT_RESULT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[var(--erp-muted)] mb-1">दुकानदार की प्रतिक्रिया (Feedback)</label>
                <input
                  type="text"
                  value={visitFeedback}
                  onChange={(e) => setVisitFeedback(e.target.value)}
                  placeholder="उदा. अगले सोमवार सुबह माल मंगवाएंगे..."
                  className="mi-input"
                />
              </div>
            </div>

            <textarea
              rows={2}
              value={visitNotes}
              onChange={(e) => setVisitNotes(e.target.value)}
              placeholder="विज़िट नोट्स / कारण (Optional)..."
              className="mi-input"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#E5B86B]/14 p-3 rounded-xl border border-[#E5B86B]/35">
              <div>
                <label className="block font-bold text-[#8E6114] dark:text-[#E5B86B] mb-1">
                  अगला फॉलो-अप तारीख (Auto-schedules Reminder)
                </label>
                <input
                  type="date"
                  value={visitFollowDate}
                  onChange={(e) => setVisitFollowDate(e.target.value)}
                  className="mi-input"
                />
              </div>
              <div>
                <label className="block font-bold text-[#8E6114] dark:text-[#E5B86B] mb-1">फॉलो-अप समय</label>
                <input
                  type="text"
                  value={visitFollowTime}
                  onChange={(e) => setVisitFollowTime(e.target.value)}
                  className="mi-input"
                />
              </div>
              <div>
                <label className="block font-bold text-[#8E6114] dark:text-[#E5B86B] mb-1">माध्यम (Method)</label>
                <select
                  value={visitFollowMethod}
                  onChange={(e) => setVisitFollowMethod(e.target.value as FollowUpMethod)}
                  className="mi-input font-bold"
                >
                  <option value="PHONE_CALL">Phone Call</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="PHYSICAL_VISIT">Next Shop Visit</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setPhotoModalTarget('VISIT')}
                className="mi-btn-outline min-h-[42px] px-3.5 py-2 text-xs whitespace-nowrap shrink-0"
              >
                <Camera className="w-4 h-4" />
                <span>{visitPhoto ? 'दुकान फोटो संलग्न ✓' : 'दुकान की फोटो खींचें'}</span>
              </button>
              <button
                type="submit"
                className="mi-btn-primary min-h-[44px] px-5 py-2.5 text-xs whitespace-nowrap shrink-0"
              >
                विज़िट रिकॉर्ड सबमिट करें
              </button>
            </div>
          </form>

          {/* Past Visits List */}
          <div className="mi-card p-5 space-y-2.5">
            <h4 className="font-extrabold text-[var(--erp-text)] text-sm">पिछली विज़िट्स ({shopVisitsList.length})</h4>
            {shopVisitsList.map((v) => (
              <div key={v.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#0F8C84] dark:text-[#7EE6DE]">{(v.result || 'OTHER').replace(/_/g, ' ')}</span>
                  <span className="text-[11px] font-mono tabular-nums text-[var(--erp-muted)]">
                    {new Date(v.startTime).toLocaleString()} ({v.durationMinutes || 0} min)
                  </span>
                </div>
                {v.notes && <p className="text-[var(--erp-text)]">{v.notes}</p>}
                {v.isProductive && (
                  <span className="inline-block text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    ✓ Productive Visit
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. FOLLOW-UPS TAB */}
      {activeTab === 'FOLLOW_UPS' && (
        <div className="space-y-4 text-xs">
          {shopAssignedTasks.length > 0 && (
            <div className="mi-card bg-[#E5B86B]/14 border-[#E5B86B]/40 p-5 space-y-3">
              <h3 className="font-extrabold text-[#8E6114] dark:text-[#E5B86B] text-sm">
                एडमिन द्वारा असाइन किए गए निष्क्रिय दुकान फॉलो-अप कार्य ({shopAssignedTasks.length})
              </h3>
              {shopAssignedTasks.map((t) => {
                const draft = taskDrafts[t.id] || {
                  outcome: t.outcome,
                  resultNote: t.resultNote || '',
                  nextFollowUpDate: t.nextFollowUpDate || '',
                };
                return (
                  <div key={t.id} className="p-3.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] space-y-2.5">
                    <div className="flex flex-wrap justify-between gap-2">
                      <div>
                        <p className="font-bold text-[var(--erp-text)]">
                          Inactive {t.inactiveDays} days · Prev Orders: {t.totalPreviousOrders}
                          {t.lastCompany ? ` · Last Co: ${t.lastCompany}` : ''}
                        </p>
                        {t.notes && <p className="text-[var(--erp-muted)] mt-0.5">Admin Note: {t.notes}</p>}
                      </div>
                      <span className="font-bold text-[11px] text-[#8E6114] dark:text-[#E5B86B]">{t.status}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={draft.outcome}
                        onChange={(e) =>
                          setTaskDrafts((p) => ({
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
                          setTaskDrafts((p) => ({
                            ...p,
                            [t.id]: { ...draft, nextFollowUpDate: e.target.value },
                          }))
                        }
                        className="mi-input"
                      />
                      <input
                        type="text"
                        placeholder="फॉलो-अप परिणाम टिप्पणी..."
                        value={draft.resultNote}
                        onChange={(e) =>
                          setTaskDrafts((p) => ({
                            ...p,
                            [t.id]: { ...draft, resultNote: e.target.value },
                          }))
                        }
                        className="mi-input"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await updateFollowUpTask(t.id, {
                          outcome: draft.outcome,
                          resultNote: draft.resultNote,
                          nextFollowUpDate: draft.nextFollowUpDate || undefined,
                          status: draft.outcome === 'FOLLOW_UP_COMPLETED' ? 'COMPLETED' : 'IN_PROGRESS',
                        });
                        if (res.success) notify('फॉलो-अप टास्क अपडेट सेव हो गया!');
                        else notify(res.error || 'अपडेट असफल', 'err');
                      }}
                      className="mi-btn-secondary px-3.5 py-1.5 text-xs whitespace-nowrap shrink-0"
                    >
                      Save Task Update
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await createFollowUp({
                retailerId: shop.id,
                retailerName: shop.shopName,
                contactPerson: shop.ownerName,
                village: shop.village,
                phone: shop.phone,
                followUpDate: newFollowDate,
                followUpTime: newFollowTime,
                method: newFollowMethod,
                priority: 'MEDIUM',
                reason: newFollowReason || 'Follow-up for next order / outstanding',
              });
              setNewFollowReason('');
              notify('फॉलो-अप रिमाइंडर सुरक्षित हो गया!');
            }}
            className="mi-card p-5 space-y-3"
          >
            <h3 className="font-extrabold text-[var(--erp-text)] text-sm">नया फॉलो-अप / कॉल रिमाइंडर सेट करें</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="date"
                required
                value={newFollowDate}
                onChange={(e) => setNewFollowDate(e.target.value)}
                className="mi-input"
              />
              <input
                type="text"
                required
                value={newFollowTime}
                onChange={(e) => setNewFollowTime(e.target.value)}
                placeholder="11:30 AM"
                className="mi-input"
              />
              <select
                value={newFollowMethod}
                onChange={(e) => setNewFollowMethod(e.target.value as FollowUpMethod)}
                className="mi-input font-bold"
              >
                <option value="PHONE_CALL">Phone Call</option>
                <option value="WHATSAPP">WhatsApp</option>
                <option value="PHYSICAL_VISIT">Next Shop Visit</option>
              </select>
            </div>
            <input
              type="text"
              required
              value={newFollowReason}
              onChange={(e) => setNewFollowReason(e.target.value)}
              placeholder="फॉलो-अप कारण (जैसे: मालिक ने सोमवार को ऑर्डर देने का वादा किया)..."
              className="mi-input"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#E5B86B] text-[#142B3B] font-bold hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0 transition"
            >
              फॉलो-अप शेड्यूल करें
            </button>
          </form>

          <div className="mi-card p-5 space-y-2.5">
            {shopFollowUps.map((f) => (
              <div key={f.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <span className="font-bold text-[var(--erp-text)]">
                      {f.followUpDate} · {f.followUpTime} ({f.method})
                    </span>
                    <p className="text-[var(--erp-muted)] mt-0.5">{f.reason}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                      f.status === 'PENDING'
                        ? 'bg-[#E5B86B]/20 text-[#8E6114] dark:text-[#E5B86B]'
                        : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {f.status}
                  </span>
                </div>
                {f.billerActionNote && (
                  <div className="p-2.5 rounded-lg bg-[#13A89E]/10 border border-[#13A89E]/25 text-[var(--erp-text)] text-[11px]">
                    <span className="font-bold text-[#0F8C84] dark:text-[#7EE6DE]">Biller / Office Callback Update:</span> {f.billerActionNote}
                    {f.billerActionBy && (
                      <span className="text-[var(--erp-muted)] ml-2">
                        — {f.billerActionBy} ({f.billerActionAt ? new Date(f.billerActionAt).toLocaleString() : ''})
                      </span>
                    )}
                  </div>
                )}

                {f.status === 'PENDING' && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setCompletingFollowId(completingFollowId === f.id ? null : f.id)}
                      className="mi-btn-secondary px-3 py-1 text-xs whitespace-nowrap shrink-0"
                    >
                      Complete / Reschedule
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('SALE_ORDER')}
                      className="mi-btn-primary px-3 py-1 text-xs whitespace-nowrap shrink-0"
                    >
                      Phone Order लें
                    </button>
                  </div>
                )}

                {completingFollowId === f.id && (
                  <div className="p-3 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] space-y-2">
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
                      <option value="RESCHEDULED">Rescheduled (Creates new entry)</option>
                    </select>
                    <input
                      type="text"
                      value={compNote}
                      onChange={(e) => setCompNote(e.target.value)}
                      placeholder="बातचीत का परिणाम..."
                      className="mi-input"
                    />
                    <input
                      type="date"
                      value={compNextDate}
                      onChange={(e) => setCompNextDate(e.target.value)}
                      placeholder="अगली तारीख (Optional)"
                      className="mi-input"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await completeFollowUp(f.id, {
                          completionResult: compResult,
                          completionNote: compNote,
                          nextFollowUpDate: compNextDate || undefined,
                        });
                        setCompletingFollowId(null);
                        setCompNote('');
                        setCompNextDate('');
                        notify('फॉलो-अप परिणाम सुरक्षित किया गया (पुराना रिकॉर्ड लॉग में रहेगा)');
                      }}
                      className="mi-btn-primary px-3 py-1.5 text-xs whitespace-nowrap shrink-0"
                    >
                      सेव करें
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 9. RETURNS TAB */}
      {activeTab === 'RETURNS' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const prod = products.find((p) => p.id === returnProductId);
            await recordReturn({
              retailerId: shop.id,
              retailerName: shop.shopName,
              village: shop.village,
              productId: returnProductId,
              productName: prod?.name || 'Item',
              quantity: returnQty,
              reason: returnReason,
              creditAmount: 0,
              reportedByRole: 'SALESMAN',
              reporterName: currentUser.name,
            });
            notify('माल वापसी अनुरोध दर्ज हुआ!');
          }}
          className="mi-card p-5 space-y-4 text-xs"
        >
          <h3 className="font-extrabold text-[var(--erp-text)] text-sm">माल वापसी / डैमेज क्लेम दर्ज करें</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={returnProductId}
              onChange={(e) => setReturnProductId(e.target.value)}
              className="mi-input font-bold"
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
              onChange={(e) => setReturnReason(e.target.value as any)}
              className="mi-input font-bold"
            >
              <option value="SEAL_LEAK">Seal Leak</option>
              <option value="DAMAGE">Transit Damage</option>
              <option value="EXPIRY">Near Expiry</option>
              <option value="WRONG_ITEM">Wrong Item</option>
              <option value="EXCESS_STOCK">Excess Stock</option>
            </select>
          </div>
          <button
            type="submit"
            className="mi-btn-danger min-h-[44px] px-4 py-2 text-xs whitespace-nowrap shrink-0"
          >
            वापसी अनुरोध भेजें
          </button>

          {shopReturns.length > 0 && (
            <div className="pt-3 border-t border-[var(--erp-border)] space-y-1.5">
              {shopReturns.map((r) => (
                <div key={r.id} className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex justify-between">
                  <span className="text-[var(--erp-text)]">
                    {r.productName} × {r.quantity} ({r.reason})
                  </span>
                  <span className="font-bold text-[var(--erp-muted)]">{r.status}</span>
                </div>
              ))}
            </div>
          )}
        </form>
      )}

      {/* 10. COMPLAINTS TAB */}
      {activeTab === 'COMPLAINTS' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!complaintDesc.trim()) return;
            await createComplaint({
              retailerId: shop.id,
              retailerName: shop.shopName,
              contactNumber: shop.phone,
              priority: 'MEDIUM',
              category: complaintType,
              description: complaintDesc.trim(),
            });
            setComplaintDesc('');
            notify('दुकानदार की शिकायत एडमिन डेस्क पर दर्ज हो गई!');
          }}
          className="mi-card p-5 space-y-3 text-xs"
        >
          <h3 className="font-extrabold text-[var(--erp-text)] text-sm">ग्राहक शिकायत दर्ज करें (Complaints)</h3>
          <select
            value={complaintType}
            onChange={(e) => setComplaintType(e.target.value as ComplaintCategory)}
            className="mi-input w-full sm:w-64 font-bold"
          >
            <option value="DAMAGED_LEAKAGE">Damaged / Leakage Goods</option>
            <option value="SHORT_QUANTITY">Short Supply</option>
            <option value="BILLING_ISSUE">Billing / Rate Issue</option>
            <option value="DELIVERY_DELAY">Late Delivery</option>
            <option value="PRODUCT_QUALITY">Product Quality</option>
            <option value="OTHER">Other</option>
          </select>
          <textarea
            rows={2}
            required
            value={complaintDesc}
            onChange={(e) => setComplaintDesc(e.target.value)}
            placeholder="शिकायत का विवरण लिखें..."
            className="mi-input"
          />
          <button
            type="submit"
            className="mi-btn-secondary min-h-[44px] px-4 py-2 text-xs whitespace-nowrap shrink-0"
          >
            शिकायत दर्ज करें
          </button>

          {shopComplaints.length > 0 && (
            <div className="pt-3 border-t border-[var(--erp-border)] space-y-1.5">
              {shopComplaints.map((c) => (
                <div key={c.id} className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex justify-between">
                  <span className="text-[var(--erp-text)]">
                    <strong>{c.category}:</strong> {c.description}
                  </span>
                  <span className="font-bold text-[#0F8C84] dark:text-[#7EE6DE]">{c.status}</span>
                </div>
              ))}
            </div>
          )}
        </form>
      )}

      {/* 11. NOTES TAB */}
      {activeTab === 'NOTES' && (
        <div className="mi-card p-5 space-y-4 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!noteInput.trim()) return;
              await addShopNote(shop.id, noteInput.trim());
              setNoteInput('');
              notify('दुकान नोट सुरक्षित हुआ!');
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              type="text"
              required
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="दुकान से जुड़ा कोई विशेष नोट लिखें (उदा. मालिक दोपहर 2-4 बंद रखते हैं)..."
              className="mi-input flex-1 min-h-[44px]"
            />
            <button
              type="submit"
              className="mi-btn-primary min-h-[44px] px-4 py-2 text-xs whitespace-nowrap shrink-0"
            >
              नोट जोड़ें
            </button>
          </form>

          <div className="space-y-2">
            {myShopNotes.map((n) => (
              <div key={n.id} className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex justify-between gap-2">
                <p className="text-[var(--erp-text)]">{n.note}</p>
                <span className="text-[10px] text-[var(--erp-muted)] font-mono shrink-0">
                  {n.salesmanName} · {new Date(n.timestamp).toLocaleDateString()}
                </span>
              </div>
            ))}
            {myShopNotes.length === 0 && <p className="text-[var(--erp-muted)]">अभी तक कोई नोट नहीं है।</p>}
          </div>
        </div>
      )}

      {/* Camera Photo Capture Modal */}
      <PhotoCaptureModal
        isOpen={photoModalTarget !== null}
        title={photoModalTarget === 'CHECKIN' ? 'दुकान चेक-इन लाइव फोटो' : 'विज़िट फोटो साक्ष्य'}
        subtitle={shop.shopName}
        onClose={() => setPhotoModalTarget(null)}
        onCapture={(url) => {
          if (photoModalTarget === 'CHECKIN') {
            onCheckinSuccess(url);
          } else {
            setVisitPhoto(url);
          }
          setPhotoModalTarget(null);
        }}
      />

      {/* Read-Only Handwritten Photo Order Viewer */}
      {viewingPhotoOrder && (
        <PhotoOrderViewerModal
          order={viewingPhotoOrder}
          onClose={() => setViewingPhotoOrder(null)}
        />
      )}
    </div>
  );
};
