import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  ShieldAlert,
  FileText,
  PhoneCall,
  UserX,
  Truck,
  Plus,
  Eye,
  Trash2,
  CheckCircle2,
  XCircle,
  PauseCircle,
  PlayCircle,
  Download,
  ArrowUp,
  ArrowDown,
  Clock,
  RefreshCw,
  Send,
  X,
  Save,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  CompanyDisplaySetting,
  ContactSettings,
  FollowUpOutcome,
  ShopkeeperRightKey,
  SmartNotification,
  SmartNotificationAudience,
  SmartNotificationCategory,
  TermsTargetRole,
} from '../../types';
import { SafeImage } from '../common/SafeImage';
import { DeliveryProofViewerModal } from '../common/DeliveryProofViewerModal';

export interface NotificationControlPermissions {
  canNotifications?: boolean;
  canRights?: boolean;
  canTerms?: boolean;
  canContacts?: boolean;
  canInactiveAlerts?: boolean;
  canModSub?: boolean;
}

interface Props {
  permissions?: NotificationControlPermissions;
  initialSubTab?: ControlSubTab;
}

type ControlSubTab =
  | 'NOTIFICATIONS'
  | 'RIGHTS'
  | 'TERMS'
  | 'CONTACTS_COMPANIES'
  | 'INACTIVE_FOLLOWUPS'
  | 'OPERATIONS_AUDIT';

const CATEGORIES: { value: SmartNotificationCategory; label: string }[] = [
  { value: 'NEW_SCHEME', label: 'New Scheme Announcement' },
  { value: 'SPECIAL_DISCOUNT', label: 'Special Discount Offer' },
  { value: 'BOGO_OFFER', label: 'Buy 1 Get 1 Offer' },
  { value: 'LIMITED_STOCK', label: 'Limited Stock Alert' },
  { value: 'NEW_PRODUCT_LAUNCH', label: 'New Product Launch' },
  { value: 'COMPANY_SCHEME', label: 'Company-wise Scheme' },
  { value: 'FESTIVAL_OFFER', label: 'Festival Offer' },
  { value: 'ORDER_REMINDER', label: 'Order Booking Reminder' },
  { value: 'PAYMENT_REMINDER', label: 'Payment Reminder' },
  { value: 'DELIVERY_UPDATE', label: 'Delivery Update' },
  { value: 'BUSINESS_NOTICE', label: 'Important Business Notice' },
  { value: 'PRODUCT_UNAVAILABLE', label: 'Temporary Product Unavailability' },
  { value: 'ACCOUNT_NOTICE', label: 'Shopkeeper Account Notice' },
  { value: 'CUSTOM', label: 'Custom Announcement' },
];

const AUDIENCES: { value: SmartNotificationAudience; label: string }[] = [
  { value: 'ALL_SHOPKEEPERS', label: 'All Shopkeepers' },
  { value: 'SELECTED_SHOPKEEPERS', label: 'Selected Shopkeepers' },
  { value: 'COMPANY_WISE', label: 'Company-wise Shopkeepers' },
  { value: 'VILLAGE_WISE', label: 'Village-wise' },
  { value: 'BEAT_WISE', label: 'Beat-wise' },
  { value: 'SALESMAN_WISE', label: 'Salesman-wise Assigned Shops' },
  { value: 'PRODUCT_BUYERS', label: 'Buyers of Selected Product' },
  { value: 'INACTIVE_SHOPKEEPERS', label: 'Inactive Shopkeepers' },
  { value: 'PREVIOUS_SCHEME_BUYERS', label: 'Previous Scheme Buyers' },
];

const RIGHT_KEYS: { value: ShopkeeperRightKey; label: string }[] = [
  { value: 'ORDER_BOOKING', label: 'Order Booking Disabled' },
  { value: 'ONLINE_PAYMENT', label: 'Online Payment Disabled' },
  { value: 'SPECIFIC_COMPANY', label: 'Specific Company Order Disabled' },
  { value: 'SPECIFIC_PRODUCT', label: 'Specific Product Order Disabled' },
  { value: 'NEW_ORDER_TEMP', label: 'New Order Temporarily Stopped' },
  { value: 'ACCOUNT_RESTRICTED', label: 'Account Restricted' },
  { value: 'PROFILE_EDITING', label: 'Profile Editing Disabled' },
];

const CONTACT_FIELD_KEYS = [
  { key: 'companyPhone', label: 'Company Phone' },
  { key: 'whatsappNumber', label: 'WhatsApp Number' },
  { key: 'customerSupportPhone', label: 'Customer Support' },
  { key: 'orderBookingHelpPhone', label: 'Order Booking Help' },
  { key: 'paymentSupportPhone', label: 'Payment Support' },
  { key: 'complaintSupportPhone', label: 'Complaint Support' },
  { key: 'email', label: 'Email' },
  { key: 'officeAddress', label: 'Office Address' },
  { key: 'businessHours', label: 'Business Hours' },
  { key: 'googleMapsUrl', label: 'Google Maps Link' },
];

function downloadCsv(filename: string, headers: string[], rows: (string | number | undefined)[][]) {
  const escape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map(r => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const AdminNotificationsControlTab: React.FC<Props> = ({ permissions, initialSubTab }) => {
  const perms = {
    canNotifications: permissions?.canNotifications ?? true,
    canRights: permissions?.canRights ?? true,
    canTerms: permissions?.canTerms ?? true,
    canContacts: permissions?.canContacts ?? true,
    canInactiveAlerts: permissions?.canInactiveAlerts ?? true,
    canModSub: permissions?.canModSub ?? true,
  };

  const defaultTab: ControlSubTab = initialSubTab
    ? initialSubTab
    : perms.canNotifications
    ? 'NOTIFICATIONS'
    : perms.canRights
    ? 'RIGHTS'
    : perms.canTerms
    ? 'TERMS'
    : perms.canContacts
    ? 'CONTACTS_COMPANIES'
    : perms.canInactiveAlerts
    ? 'INACTIVE_FOLLOWUPS'
    : 'OPERATIONS_AUDIT';

  const {
    currentUser,
    products,
    retailers,
    users,
    beats,
    schemes,
    orders,
    companySettings,
    smartNotifications,
    notificationReads,
    notificationActions,
    shopkeeperRestrictions,
    termsVersions,
    termsAcceptances,
    contactSettings,
    companyDisplaySettings,
    followUpTasks,
    deliveryProofs,
    orderModificationRequests,
    productSubstitutionRequests,
    createSmartNotification,
    updateSmartNotification,
    deleteSmartNotification,
    createShopkeeperRestriction,
    reenableShopkeeperRestriction,
    createTermsVersion,
    publishTermsVersion,
    overrideEmployeeTerms,
    updateContactSettings,
    updateCompanyDisplaySettings,
    fetchInactiveShops,
    assignFollowUpTask,
    resolveOrderModificationRequest,
    createSubstitutionRequest,
    updateCompanySettings,
  } = useApp();

  const [subTab, setSubTab] = useState<ControlSubTab>(defaultTab);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  const flash = (text: string, type: 'ok' | 'err' = 'ok') => {
    setBannerMsg({ type, text });
    setTimeout(() => setBannerMsg(null), 4000);
  };

  const companies = useMemo(
    () => Array.from(new Set(products.map(p => p.company).filter((c): c is string => Boolean(c)))),
    [products]
  );
  const villages = useMemo(
    () => Array.from(new Set(retailers.map(r => r.village).filter(Boolean))),
    [retailers]
  );
  const salesmen = useMemo(() => users.filter(u => u.role === 'SALESMAN'), [users]);
  const isAdminActor = currentUser.role === 'ADMIN' || currentUser.role === 'SUPER_ADMIN';

  // =========================================================================
  // 1. SMART NOTIFICATIONS STATE
  // =========================================================================
  const todayStr = new Date().toISOString().slice(0, 10);
  const plus7Str = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const [notifEditingId, setNotifEditingId] = useState<string | null>(null);
  const [notifForm, setNotifForm] = useState<Partial<SmartNotification>>({
    category: 'NEW_SCHEME',
    titleEn: '',
    titleHi: '',
    contentEn: '',
    contentHi: '',
    bannerImageUrl: '',
    company: '',
    productId: '',
    schemeId: '',
    schemeDetails: '',
    startDate: todayStr,
    expiryDate: plus7Str,
    displayMode: 'BOTH',
    priority: 'IMPORTANT',
    showFrequency: 'ONCE_PER_DAY',
    ctaText: 'Order Now',
    ctaTextHi: 'अभी ऑर्डर करें',
    ctaTargetType: 'PAGE',
    ctaTargetValue: 'CATALOG',
    audienceType: 'ALL_SHOPKEEPERS',
    targetRetailerIds: [],
    targetCompany: '',
    targetVillage: '',
    targetBeatId: '',
    targetSalesmanId: '',
    targetProductId: '',
    inactiveDaysThreshold: 30,
    targetSchemeId: '',
  });
  const [previewNotifOpen, setPreviewNotifOpen] = useState(false);
  const [previewNotifLang, setPreviewNotifLang] = useState<'hi' | 'en'>('hi');

  const handleBannerUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setNotifForm(p => ({ ...p, bannerImageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const resetNotifForm = () => {
    setNotifEditingId(null);
    setNotifForm({
      category: 'NEW_SCHEME',
      titleEn: '',
      titleHi: '',
      contentEn: '',
      contentHi: '',
      bannerImageUrl: '',
      company: '',
      productId: '',
      schemeId: '',
      schemeDetails: '',
      startDate: todayStr,
      expiryDate: plus7Str,
      displayMode: 'BOTH',
      priority: 'IMPORTANT',
      showFrequency: 'ONCE_PER_DAY',
      ctaText: 'Order Now',
      ctaTextHi: 'अभी ऑर्डर करें',
      ctaTargetType: 'PAGE',
      ctaTargetValue: 'CATALOG',
      audienceType: 'ALL_SHOPKEEPERS',
      targetRetailerIds: [],
      targetCompany: '',
      targetVillage: '',
      targetBeatId: '',
      targetSalesmanId: '',
      targetProductId: '',
      inactiveDaysThreshold: 30,
      targetSchemeId: '',
    });
  };

  const handleSaveSmartNotif = async (status: SmartNotification['status']) => {
    if (!notifForm.titleEn?.trim() && !notifForm.titleHi?.trim()) {
      flash('Notification title (English or Hindi) is required.', 'err');
      return;
    }
    const chosenProd = products.find(p => p.id === notifForm.productId);
    const payload: Partial<SmartNotification> = {
      ...notifForm,
      titleEn: notifForm.titleEn?.trim() || notifForm.titleHi?.trim() || '',
      titleHi: notifForm.titleHi?.trim() || notifForm.titleEn?.trim() || '',
      contentEn: notifForm.contentEn?.trim() || notifForm.contentHi?.trim() || '',
      contentHi: notifForm.contentHi?.trim() || notifForm.contentEn?.trim() || '',
      productName: chosenProd?.name || notifForm.productName,
      status,
    };
    const res = notifEditingId
      ? await updateSmartNotification(notifEditingId, payload)
      : await createSmartNotification(payload);
    if (!res.success) {
      flash(res.error || 'Failed to save notification', 'err');
      return;
    }
    flash(notifEditingId ? 'Notification updated!' : `Notification saved (${status})!`);
    resetNotifForm();
  };

  // =========================================================================
  // 2. SHOPKEEPER RIGHTS RESTRICTION STATE
  // =========================================================================
  const [rightForm, setRightForm] = useState<{
    retailerId: string;
    rightKey: ShopkeeperRightKey;
    affectedCompanies: string[];
    affectedProductIds: string[];
    reason: string;
    internalNote: string;
    restrictionType: 'TEMPORARY' | 'PERMANENT';
    expiryDate: string;
  }>({
    retailerId: retailers[0]?.id || '',
    rightKey: 'ORDER_BOOKING',
    affectedCompanies: [],
    affectedProductIds: [],
    reason: '',
    internalNote: '',
    restrictionType: 'TEMPORARY',
    expiryDate: plus7Str,
  });
  const [reenableTargetId, setReenableTargetId] = useState<string | null>(null);
  const [reenableNote, setReenableNote] = useState('');

  const handleCreateRestriction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rightForm.retailerId || !rightForm.reason.trim()) {
      flash('Shopkeeper and public reason are mandatory.', 'err');
      return;
    }
    const res = await createShopkeeperRestriction({
      retailerId: rightForm.retailerId,
      rightKey: rightForm.rightKey,
      affectedCompanies: rightForm.rightKey === 'SPECIFIC_COMPANY' ? rightForm.affectedCompanies : undefined,
      affectedProductIds: rightForm.rightKey === 'SPECIFIC_PRODUCT' ? rightForm.affectedProductIds : undefined,
      reason: rightForm.reason.trim(),
      internalNote: rightForm.internalNote.trim() || undefined,
      restrictionType: rightForm.restrictionType,
      expiryDate: rightForm.restrictionType === 'TEMPORARY' ? rightForm.expiryDate : undefined,
    });
    if (!res.success) {
      flash(res.error || 'Failed to create restriction', 'err');
      return;
    }
    flash('Shopkeeper restriction applied and live notice updated.');
    setRightForm(p => ({ ...p, reason: '', internalNote: '', affectedCompanies: [], affectedProductIds: [] }));
  };

  // =========================================================================
  // 3. TERMS & CONDITIONS STATE
  // =========================================================================
  const [termsForm, setTermsForm] = useState({
    versionNumber: `v${(termsVersions.length + 1).toFixed(1)}`,
    title: 'Standard Wholesale Trade Terms & Credit Policy',
    titleHi: 'थोक व्यापार नियम, क्रेडिट सीमा एवं डिलीवरी शर्तें',
    pointsText:
      'All approved orders are billed via BUSY GST invoice.\nCredit period is strictly 15 days from invoice date.\nDamage or expiry claims must be recorded at delivery.',
    pointsHiText:
      'सभी स्वीकृत ऑर्डर BUSY GST बिल से जारी किए जाएंगे।\nभुगतान अवधि बिल दिनांक से अधिकतम 15 दिन मान्य होगी।\nडैमेज या एक्सपायरी क्लेम डिलीवरी के समय दर्ज करना अनिवार्य है।',
    effectiveDate: todayStr,
    scope: 'ALL_SHOPKEEPERS' as 'ALL_SHOPKEEPERS' | 'SELECTED_SHOPKEEPERS' | 'ROLE_BASED',
    targetRole: 'ALL_EMPLOYEES' as TermsTargetRole,
    targetRetailerIds: [] as string[],
    requireAcceptanceBeforeOrder: true,
    requireAcceptanceOnLogin: true,
  });
  const [termsPreviewOpen, setTermsPreviewOpen] = useState(false);
  const [overrideTarget, setOverrideTarget] = useState<{ userId: string; name: string; active: boolean } | null>(null);
  const [overrideReason, setOverrideReason] = useState('');
  const [overrideSaving, setOverrideSaving] = useState(false);

  const handleCreateTerms = async (publishNow: boolean) => {
    const points = termsForm.pointsText.split('\n').map(s => s.trim()).filter(Boolean);
    const pointsHi = termsForm.pointsHiText.split('\n').map(s => s.trim()).filter(Boolean);
    if (!termsForm.versionNumber.trim() || points.length === 0) {
      flash('Version number and at least one point are required.', 'err');
      return;
    }
    const res = await createTermsVersion({
      versionNumber: termsForm.versionNumber.trim(),
      title: termsForm.title.trim(),
      titleHi: termsForm.titleHi.trim(),
      points,
      pointsHi: pointsHi.length ? pointsHi : points,
      effectiveDate: termsForm.effectiveDate,
      scope: termsForm.scope,
      targetRole: termsForm.scope === 'ROLE_BASED' ? termsForm.targetRole : undefined,
      targetRetailerIds: termsForm.scope === 'SELECTED_SHOPKEEPERS' ? termsForm.targetRetailerIds : undefined,
      requireAcceptanceBeforeOrder: termsForm.requireAcceptanceBeforeOrder,
      requireAcceptanceOnLogin: termsForm.scope === 'ROLE_BASED' ? termsForm.requireAcceptanceOnLogin : false,
      publishNow,
    });
    if (!res.success) {
      flash(res.error || 'Failed to save terms version', 'err');
      return;
    }
    flash(publishNow ? 'New Terms version published!' : 'Terms draft saved.');
  };

  const handleSubmitOverride = async () => {
    if (!overrideTarget) return;
    if (!overrideReason.trim()) {
      flash('Override reason is required.', 'err');
      return;
    }
    setOverrideSaving(true);
    const res = await overrideEmployeeTerms(overrideTarget.userId, !overrideTarget.active, overrideReason.trim());
    setOverrideSaving(false);
    if (!res.success) {
      flash(res.error || 'Failed to update terms override', 'err');
      return;
    }
    flash(`${overrideTarget.name}: Terms Override ${!overrideTarget.active ? 'ENABLED' : 'CLEARED'}`);
    setOverrideTarget(null);
    setOverrideReason('');
  };

  // =========================================================================
  // 4. CONTACT US & COMPANY DISPLAY SETTINGS STATE
  // =========================================================================
  const [contactForm, setContactForm] = useState<ContactSettings>(contactSettings);
  const [companyDisplayForm, setCompanyDisplayForm] = useState<CompanyDisplaySetting[]>(companyDisplaySettings);

  useEffect(() => {
    setContactForm(contactSettings);
  }, [contactSettings]);

  useEffect(() => {
    setCompanyDisplayForm(
      [...companyDisplaySettings].sort((a, b) => a.displayOrder - b.displayOrder)
    );
  }, [companyDisplaySettings]);

  const toggleContactVisibility = (roleField: 'shopkeeperVisibleFields' | 'salesmanVisibleFields', fieldKey: string) => {
    setContactForm(prev => {
      const current = prev[roleField] || [];
      const next = current.includes(fieldKey)
        ? current.filter(k => k !== fieldKey)
        : [...current, fieldKey];
      return { ...prev, [roleField]: next };
    });
  };

  const moveCompanyRow = (idx: number, dir: -1 | 1) => {
    const next = [...companyDisplayForm];
    const swap = idx + dir;
    if (swap < 0 || swap >= next.length) return;
    [next[idx], next[swap]] = [next[swap], next[idx]];
    setCompanyDisplayForm(next.map((c, i) => ({ ...c, displayOrder: i + 1 })));
  };

  // =========================================================================
  // 5. INACTIVE SHOPS & FOLLOW-UP TASKS STATE
  // =========================================================================
  const [inactiveDays, setInactiveDays] = useState<15 | 30 | 45 | 60>(30);
  const [inactiveShops, setInactiveShops] = useState<Awaited<ReturnType<typeof fetchInactiveShops>>['shops']>([]);
  const [loadingInactive, setLoadingInactive] = useState(false);
  const [assignModalShop, setAssignModalShop] = useState<typeof inactiveShops[number] | null>(null);
  const [assignTaskForm, setAssignTaskForm] = useState({
    assignedSalesmanId: salesmen[0]?.id || '',
    outcome: 'CALL_REQUIRED' as FollowUpOutcome,
    notes: '',
    nextFollowUpDate: plus7Str,
  });

  const loadInactive = async (days: number) => {
    setLoadingInactive(true);
    const res = await fetchInactiveShops(days);
    setInactiveShops(res.shops);
    setLoadingInactive(false);
  };

  useEffect(() => {
    if (subTab === 'INACTIVE_FOLLOWUPS') {
      loadInactive(inactiveDays);
    }
  }, [subTab, inactiveDays]);

  // =========================================================================
  // 6. CUT-OFF TIME, MOD/SUB REQUESTS & DELIVERY PROOF AUDIT STATE
  // =========================================================================
  const [cutOffInput, setCutOffInput] = useState(companySettings.orderCutOffTime || '17:30');
  const [modReviewNoteMap, setModReviewNoteMap] = useState<Record<string, string>>({});
  const [subForm, setSubForm] = useState({
    orderId: orders.find(o => !['DELIVERED', 'CANCELLED'].includes(o.status))?.id || '',
    originalProductId: '',
    suggestedProductId: products[0]?.id || '',
    suggestedQty: 1,
    reason: '',
  });
  const [proofViewOrderId, setProofViewOrderId] = useState<string | null>(null);

  const activeOrdersForSub = useMemo(
    () => orders.filter(o => !['DELIVERED', 'CANCELLED', 'BILLED_DISPATCHED', 'OUT_FOR_DELIVERY'].includes(o.status)),
    [orders]
  );
  const selectedSubOrder = activeOrdersForSub.find(o => o.id === subForm.orderId);

  const tabs: { id: ControlSubTab; label: string; icon: React.ComponentType<{ className?: string }>; show: boolean }[] = [
    { id: 'NOTIFICATIONS', label: `Smart Notifications (${smartNotifications.length})`, icon: Bell, show: perms.canNotifications },
    { id: 'RIGHTS', label: `Rights & Notices (${shopkeeperRestrictions.filter(r => r.isActive).length})`, icon: ShieldAlert, show: perms.canRights },
    { id: 'TERMS', label: `Terms & Conditions (${termsVersions.length})`, icon: FileText, show: perms.canTerms },
    { id: 'CONTACTS_COMPANIES', label: 'Contact Us & Companies', icon: PhoneCall, show: perms.canContacts },
    { id: 'INACTIVE_FOLLOWUPS', label: `Inactive Shops (${followUpTasks.filter(t => t.status !== 'COMPLETED').length})`, icon: UserX, show: perms.canInactiveAlerts },
    { id: 'OPERATIONS_AUDIT', label: 'Cut-off, Mod/Sub & POD', icon: Truck, show: perms.canModSub },
  ];

  return (
    <div className="space-y-5 text-[var(--erp-text)]">
      {/* Header */}
      <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black flex items-center gap-2">
            <Bell className="w-5 h-5 text-[var(--erp-primary)]" />
            <span>स्मार्ट नोटिफिकेशन, अधिकार, नियम-शर्तें, संपर्क व डिलीवरी प्रूफ नियंत्रण केंद्र</span>
          </h2>
          <p className="text-xs text-[var(--erp-muted)] mt-0.5">
            Shopkeeper Popups, Granular Rights Locks, Versioned T&C, Contact Desk Sync, Inactive Follow-ups & Delivery POD Audit
          </p>
        </div>
      </div>

      {bannerMsg && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            bannerMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {bannerMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{bannerMsg.text}</span>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[var(--erp-border)] pb-2 text-xs font-bold">
        {tabs.filter(t => t.show).map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                subTab === t.id
                  ? 'bg-[var(--erp-primary)] text-white'
                  : 'bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* SUB-TAB 1: SMART NOTIFICATIONS MANAGER                              */}
      {/* =================================================================== */}
      {subTab === 'NOTIFICATIONS' && perms.canNotifications && (
        <div className="space-y-6">
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-black text-sm">
                {notifEditingId ? 'नोटिफिकेशन संपादित करें (Edit Smart Notification)' : 'नया स्मार्ट नोटिफिकेशन / पॉपअप बनाएं'}
              </h3>
              <div className="flex items-center gap-2">
                {notifEditingId && (
                  <button
                    type="button"
                    onClick={resetNotifForm}
                    className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] font-bold cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewNotifOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" /> Live Popup Preview
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold mb-1">1. Category (14 प्रकार)</label>
                <select
                  value={notifForm.category}
                  onChange={e => setNotifForm(p => ({ ...p, category: e.target.value as SmartNotificationCategory }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-semibold"
                >
                  {CATEGORIES.map(c => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">2. Title (English) *</label>
                <input
                  type="text"
                  value={notifForm.titleEn || ''}
                  onChange={e => setNotifForm(p => ({ ...p, titleEn: e.target.value }))}
                  placeholder="e.g. Festive Paper Cup Scheme"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">3. Title (हिंदी) *</label>
                <input
                  type="text"
                  value={notifForm.titleHi || ''}
                  onChange={e => setNotifForm(p => ({ ...p, titleHi: e.target.value }))}
                  placeholder="जैसे: त्योहारी पेपर कप विशेष स्कीम"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Content / Offer Details (English)</label>
                <textarea
                  rows={2}
                  value={notifForm.contentEn || ''}
                  onChange={e => setNotifForm(p => ({ ...p, contentEn: e.target.value }))}
                  placeholder="English description, discount details, minimum cases..."
                  className="w-full p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">विवरण / ऑफर जानकारी (हिंदी)</label>
                <textarea
                  rows={2}
                  value={notifForm.contentHi || ''}
                  onChange={e => setNotifForm(p => ({ ...p, contentHi: e.target.value }))}
                  placeholder="दुकानदार को दिखने वाला हिंदी संदेश..."
                  className="w-full p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold mb-1">Company Link</label>
                <select
                  value={notifForm.company || ''}
                  onChange={e => setNotifForm(p => ({ ...p, company: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                >
                  <option value="">-- Optional --</option>
                  {companies.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Product Link</label>
                <select
                  value={notifForm.productId || ''}
                  onChange={e => setNotifForm(p => ({ ...p, productId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                >
                  <option value="">-- Optional --</option>
                  {products.map(pr => <option key={pr.id} value={pr.id}>{pr.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Scheme Link</label>
                <select
                  value={notifForm.schemeId || ''}
                  onChange={e => setNotifForm(p => ({ ...p, schemeId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                >
                  <option value="">-- Optional --</option>
                  {schemes.map(sc => <option key={sc.id} value={sc.id}>{sc.title}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Scheme Highlight Note</label>
                <input
                  type="text"
                  value={notifForm.schemeDetails || ''}
                  onChange={e => setNotifForm(p => ({ ...p, schemeDetails: e.target.value }))}
                  placeholder="Buy 10 + 1 Free"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <div>
                <label className="block font-bold mb-1">Start Date</label>
                <input
                  type="date"
                  value={notifForm.startDate || todayStr}
                  onChange={e => setNotifForm(p => ({ ...p, startDate: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={notifForm.expiryDate || plus7Str}
                  onChange={e => setNotifForm(p => ({ ...p, expiryDate: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Display Mode</label>
                <select
                  value={notifForm.displayMode}
                  onChange={e => setNotifForm(p => ({ ...p, displayMode: e.target.value as SmartNotification['displayMode'] }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                >
                  <option value="BOTH">Popup + Dashboard Banner</option>
                  <option value="POPUP">Login Popup Only</option>
                  <option value="DASHBOARD_BANNER">Dashboard Banner Only</option>
                  <option value="SCHEME_CENTRE">Scheme Centre Highlight</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Priority</label>
                <select
                  value={notifForm.priority}
                  onChange={e => setNotifForm(p => ({ ...p, priority: e.target.value as SmartNotification['priority'] }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                >
                  <option value="NORMAL">Normal</option>
                  <option value="IMPORTANT">Important</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Popup Frequency</label>
                <select
                  value={notifForm.showFrequency}
                  onChange={e => setNotifForm(p => ({ ...p, showFrequency: e.target.value as SmartNotification['showFrequency'] }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                >
                  <option value="FIRST_TIME_ONLY">First Time Only</option>
                  <option value="ONCE_PER_DAY">Once Per Day</option>
                  <option value="EVERY_LOGIN">Every Login</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold mb-1">Banner Image URL or Upload</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={notifForm.bannerImageUrl || ''}
                    onChange={e => setNotifForm(p => ({ ...p, bannerImageUrl: e.target.value }))}
                    placeholder="https://..."
                    className="flex-1 px-2.5 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                  <label className="px-2.5 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-bold cursor-pointer shrink-0">
                    File
                    <input type="file" accept="image/*" className="hidden" onChange={e => handleBannerUpload(e.target.files?.[0])} />
                  </label>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">CTA Button Text (EN / HI)</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={notifForm.ctaText || ''}
                    onChange={e => setNotifForm(p => ({ ...p, ctaText: e.target.value }))}
                    placeholder="Order Now"
                    className="w-1/2 px-2.5 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                  <input
                    type="text"
                    value={notifForm.ctaTextHi || ''}
                    onChange={e => setNotifForm(p => ({ ...p, ctaTextHi: e.target.value }))}
                    placeholder="अभी ऑर्डर"
                    className="w-1/2 px-2.5 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">CTA Target Type</label>
                <select
                  value={notifForm.ctaTargetType}
                  onChange={e => setNotifForm(p => ({ ...p, ctaTargetType: e.target.value as SmartNotification['ctaTargetType'] }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                >
                  <option value="PAGE">Portal Page (CATALOG/SCHEMES/PAYMENTS/ORDERS/CONTACT)</option>
                  <option value="COMPANY">Open Company Filter</option>
                  <option value="PRODUCT">Open Product</option>
                  <option value="SCHEME">Open Scheme Centre</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">CTA Target Value</label>
                <input
                  type="text"
                  value={notifForm.ctaTargetValue || ''}
                  onChange={e => setNotifForm(p => ({ ...p, ctaTargetValue: e.target.value }))}
                  placeholder="CATALOG, SCHEMES, Company Name, or Product ID"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
            </div>

            {/* Target Audience */}
            <div className="p-3.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Target Audience (9 लक्षित समूह)</label>
                  <select
                    value={notifForm.audienceType}
                    onChange={e => setNotifForm(p => ({ ...p, audienceType: e.target.value as SmartNotificationAudience }))}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] font-bold"
                  >
                    {AUDIENCES.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                  </select>
                </div>

                {notifForm.audienceType === 'COMPANY_WISE' && (
                  <div>
                    <label className="block font-bold mb-1">Select Company Buyers</label>
                    <select
                      value={notifForm.targetCompany || ''}
                      onChange={e => setNotifForm(p => ({ ...p, targetCompany: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)]"
                    >
                      <option value="">-- Choose Company --</option>
                      {companies.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                )}

                {notifForm.audienceType === 'VILLAGE_WISE' && (
                  <div>
                    <label className="block font-bold mb-1">Select Village / City</label>
                    <select
                      value={notifForm.targetVillage || ''}
                      onChange={e => setNotifForm(p => ({ ...p, targetVillage: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)]"
                    >
                      <option value="">-- Choose Village --</option>
                      {villages.map(v => <option key={v} value={v}>{v}</option>)}
                    </select>
                  </div>
                )}

                {notifForm.audienceType === 'BEAT_WISE' && (
                  <div>
                    <label className="block font-bold mb-1">Select Beat / Route</label>
                    <select
                      value={notifForm.targetBeatId || ''}
                      onChange={e => setNotifForm(p => ({ ...p, targetBeatId: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)]"
                    >
                      <option value="">-- Choose Beat --</option>
                      {beats.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                )}

                {notifForm.audienceType === 'SALESMAN_WISE' && (
                  <div>
                    <label className="block font-bold mb-1">Select Salesman</label>
                    <select
                      value={notifForm.targetSalesmanId || ''}
                      onChange={e => setNotifForm(p => ({ ...p, targetSalesmanId: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)]"
                    >
                      <option value="">-- Choose Salesman --</option>
                      {salesmen.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  </div>
                )}

                {notifForm.audienceType === 'PRODUCT_BUYERS' && (
                  <div>
                    <label className="block font-bold mb-1">Select Product</label>
                    <select
                      value={notifForm.targetProductId || ''}
                      onChange={e => setNotifForm(p => ({ ...p, targetProductId: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)]"
                    >
                      <option value="">-- Choose Product --</option>
                      {products.map(pr => <option key={pr.id} value={pr.id}>{pr.name}</option>)}
                    </select>
                  </div>
                )}

                {notifForm.audienceType === 'INACTIVE_SHOPKEEPERS' && (
                  <div>
                    <label className="block font-bold mb-1">Inactive Threshold (Days)</label>
                    <select
                      value={notifForm.inactiveDaysThreshold || 30}
                      onChange={e => setNotifForm(p => ({ ...p, inactiveDaysThreshold: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)]"
                    >
                      {[15, 30, 45, 60].map(d => <option key={d} value={d}>{d} Days</option>)}
                    </select>
                  </div>
                )}

                {notifForm.audienceType === 'PREVIOUS_SCHEME_BUYERS' && (
                  <div>
                    <label className="block font-bold mb-1">Previous Scheme Filter</label>
                    <select
                      value={notifForm.targetSchemeId || ''}
                      onChange={e => setNotifForm(p => ({ ...p, targetSchemeId: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)]"
                    >
                      <option value="">Any Prior Scheme Order</option>
                      {schemes.map(sc => <option key={sc.id} value={sc.id}>{sc.title}</option>)}
                    </select>
                  </div>
                )}
              </div>

              {notifForm.audienceType === 'SELECTED_SHOPKEEPERS' && (
                <div>
                  <label className="block font-bold mb-1.5">Select Specific Shopkeepers</label>
                  <div className="max-h-32 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 p-2 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                    {retailers.filter(r => r.status === 'APPROVED').map(r => {
                      const checked = (notifForm.targetRetailerIds || []).includes(r.id);
                      return (
                        <label key={r.id} className="flex items-center gap-1.5 cursor-pointer truncate">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              const cur = notifForm.targetRetailerIds || [];
                              setNotifForm(p => ({
                                ...p,
                                targetRetailerIds: checked ? cur.filter(x => x !== r.id) : [...cur, r.id],
                              }));
                            }}
                          />
                          <span className="truncate">{r.shopName} ({r.village})</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleSaveSmartNotif('DRAFT')}
                className="px-4 py-2 rounded-xl border border-[var(--erp-border)] font-bold cursor-pointer"
              >
                Save as Draft
              </button>
              <button
                type="button"
                onClick={() => handleSaveSmartNotif('PUBLISHED')}
                className="px-5 py-2 rounded-xl bg-[var(--erp-primary)] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{notifEditingId ? 'Update & Publish' : 'Publish Notification'}</span>
              </button>
            </div>
          </div>

          {/* Notifications List & Read/Click Analytics */}
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-black text-sm">सभी स्मार्ट नोटिफिकेशन व रीड/क्लिक एनालिटिक्स ({smartNotifications.length})</h3>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    'smart-notifications-analytics.csv',
                    ['ID', 'Title', 'Category', 'Audience', 'Status', 'Views', 'CTA Clicks', 'Valid Till'],
                    smartNotifications.map(n => [
                      n.id,
                      n.titleEn,
                      n.category,
                      n.audienceType,
                      n.status,
                      notificationReads.filter(r => r.notificationId === n.id).length,
                      notificationActions.filter(a => a.notificationId === n.id && a.actionType === 'CTA_CLICK').length,
                      n.expiryDate,
                    ])
                  )
                }
                className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> CSV Analytics
              </button>
            </div>

            <div className="overflow-x-auto border border-[var(--erp-border)] rounded-xl">
              <table className="w-full text-left">
                <thead className="bg-[var(--erp-surface-2)] font-bold border-b border-[var(--erp-border)] text-[11px]">
                  <tr>
                    <th className="p-3">Title & Category</th>
                    <th className="p-3">Audience & Validity</th>
                    <th className="p-3 text-center">Mode / Priority</th>
                    <th className="p-3 text-center">Seen / Clicks</th>
                    <th className="p-3 text-center">Status</th>
                    <th className="p-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--erp-border)]">
                  {smartNotifications.map(n => {
                    const seenCount = notificationReads.filter(r => r.notificationId === n.id).length;
                    const clickCount = notificationActions.filter(a => a.notificationId === n.id && a.actionType === 'CTA_CLICK').length;
                    return (
                      <tr key={n.id} className="hover:bg-[var(--erp-surface-2)]/50">
                        <td className="p-3">
                          <div className="font-bold">{n.titleEn}</div>
                          <div className="text-[11px] text-[var(--erp-muted)]">{n.titleHi}</div>
                          <div className="text-[10px] font-mono text-[var(--erp-primary)] mt-0.5">{n.category}</div>
                        </td>
                        <td className="p-3">
                          <div className="font-semibold">{n.audienceType}</div>
                          <div className="text-[11px] text-[var(--erp-muted)] tabular-nums">{n.startDate} → {n.expiryDate}</div>
                        </td>
                        <td className="p-3 text-center">
                          <div className="font-semibold">{n.displayMode}</div>
                          <div className="text-[10px] font-bold text-amber-700">{n.priority} · {n.showFrequency}</div>
                        </td>
                        <td className="p-3 text-center font-mono font-bold tabular-nums">
                          {seenCount} seen · {clickCount} clicks
                        </td>
                        <td className="p-3 text-center font-bold">
                          <span className={n.status === 'PUBLISHED' ? 'text-emerald-600' : n.status === 'PAUSED' ? 'text-amber-600' : 'text-[var(--erp-muted)]'}>
                            {n.status}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setNotifEditingId(n.id);
                                setNotifForm({ ...n });
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => updateSmartNotification(n.id, { status: n.status === 'PUBLISHED' ? 'PAUSED' : 'PUBLISHED' })}
                              className="p-1.5 rounded bg-amber-50 text-amber-700 cursor-pointer"
                              title={n.status === 'PUBLISHED' ? 'Pause' : 'Publish'}
                            >
                              {n.status === 'PUBLISHED' ? <PauseCircle className="w-3.5 h-3.5" /> : <PlayCircle className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteSmartNotification(n.id).then(() => flash('Notification deleted'))}
                              className="p-1.5 rounded bg-rose-50 text-rose-600 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Live Popup Preview Modal */}
          {previewNotifOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
              <div className="w-full max-w-md bg-white text-slate-900 rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
                <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between text-xs">
                  <span className="font-bold">Shopkeeper Popup Preview</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewNotifLang(l => (l === 'hi' ? 'en' : 'hi'))}
                      className="px-2 py-0.5 rounded bg-white/15 font-bold cursor-pointer"
                    >
                      {previewNotifLang === 'hi' ? 'Switch to EN' : 'हिंदी में देखें'}
                    </button>
                    <button type="button" onClick={() => setPreviewNotifOpen(false)} className="cursor-pointer">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {notifForm.bannerImageUrl && (
                  <SafeImage
                    src={notifForm.bannerImageUrl}
                    alt="Popup Banner"
                    className="w-full h-44 object-cover"
                  />
                )}
                <div className="p-5 space-y-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    {notifForm.priority} · {notifForm.category?.replace(/_/g, ' ')}
                  </div>
                  <h4 className="text-lg font-black">
                    {previewNotifLang === 'hi' ? notifForm.titleHi || notifForm.titleEn : notifForm.titleEn || notifForm.titleHi}
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {previewNotifLang === 'hi' ? notifForm.contentHi || notifForm.contentEn : notifForm.contentEn || notifForm.contentHi}
                  </p>
                  {notifForm.schemeDetails && (
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">
                      {notifForm.schemeDetails}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-500">Valid: {notifForm.startDate} to {notifForm.expiryDate}</div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setPreviewNotifOpen(false)}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewNotifOpen(false)}
                      className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                    >
                      {previewNotifLang === 'hi' ? notifForm.ctaTextHi || notifForm.ctaText : notifForm.ctaText}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 2: SHOPKEEPER RIGHTS DISABLED NOTICE                        */}
      {/* =================================================================== */}
      {subTab === 'RIGHTS' && perms.canRights && (
        <div className="space-y-6">
          <form onSubmit={handleCreateRestriction} className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-4 text-xs">
            <h3 className="font-black text-sm">दुकानदार अधिकार प्रतिबंध व नोटिस (Shopkeeper Rights Disabled Notice)</h3>
            <p className="text-[var(--erp-muted)]">
              Order History, Invoices, Payment History & Ledger remain visible even when Order/Payment/Profile rights are paused.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold mb-1">Shopkeeper *</label>
                <select
                  value={rightForm.retailerId}
                  onChange={e => setRightForm(p => ({ ...p, retailerId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-semibold"
                >
                  {retailers.map(r => (
                    <option key={r.id} value={r.id}>{r.shopName} ({r.village} · Due ₹{r.currentDue})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Right to Disable (7 अधिकार) *</label>
                <select
                  value={rightForm.rightKey}
                  onChange={e => setRightForm(p => ({ ...p, rightKey: e.target.value as ShopkeeperRightKey }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-bold"
                >
                  {RIGHT_KEYS.map(rk => <option key={rk.value} value={rk.value}>{rk.label}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">Duration Type</label>
                  <select
                    value={rightForm.restrictionType}
                    onChange={e => setRightForm(p => ({ ...p, restrictionType: e.target.value as 'TEMPORARY' | 'PERMANENT' }))}
                    className="w-full px-2.5 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-bold"
                  >
                    <option value="TEMPORARY">Temporary</option>
                    <option value="PERMANENT">Permanent</option>
                  </select>
                </div>
                {rightForm.restrictionType === 'TEMPORARY' && (
                  <div>
                    <label className="block font-bold mb-1">Expiry Date</label>
                    <input
                      type="date"
                      value={rightForm.expiryDate}
                      onChange={e => setRightForm(p => ({ ...p, expiryDate: e.target.value }))}
                      className="w-full px-2.5 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                    />
                  </div>
                )}
              </div>
            </div>

            {rightForm.rightKey === 'SPECIFIC_COMPANY' && (
              <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <label className="block font-bold mb-1.5">Select Blocked Companies</label>
                <div className="flex flex-wrap gap-3">
                  {companies.map(co => {
                    const checked = rightForm.affectedCompanies.includes(co);
                    return (
                      <label key={co} className="flex items-center gap-1.5 cursor-pointer font-semibold">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setRightForm(p => ({
                              ...p,
                              affectedCompanies: checked ? p.affectedCompanies.filter(x => x !== co) : [...p.affectedCompanies, co],
                            }))
                          }
                        />
                        <span>{co}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {rightForm.rightKey === 'SPECIFIC_PRODUCT' && (
              <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <label className="block font-bold mb-1.5">Select Blocked Products</label>
                <div className="max-h-28 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                  {products.map(pr => {
                    const checked = rightForm.affectedProductIds.includes(pr.id);
                    return (
                      <label key={pr.id} className="flex items-center gap-1.5 cursor-pointer truncate">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setRightForm(p => ({
                              ...p,
                              affectedProductIds: checked ? p.affectedProductIds.filter(x => x !== pr.id) : [...p.affectedProductIds, pr.id],
                            }))
                          }
                        />
                        <span className="truncate">{pr.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Public Reason (Shown to Shopkeeper & Salesman) *</label>
                <input
                  type="text"
                  required
                  value={rightForm.reason}
                  onChange={e => setRightForm(p => ({ ...p, reason: e.target.value }))}
                  placeholder="e.g. Overdue balance ₹45,000 beyond 30 days credit cycle"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
              {isAdminActor && (
                <div>
                  <label className="block font-bold mb-1">Admin-only Internal Note (Hidden from Shopkeeper & Salesman)</label>
                  <input
                    type="text"
                    value={rightForm.internalNote}
                    onChange={e => setRightForm(p => ({ ...p, internalNote: e.target.value }))}
                    placeholder="Private office/credit remark..."
                    className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button type="submit" className="px-5 py-2 rounded-xl bg-rose-600 text-white font-bold cursor-pointer">
                Apply Restriction & Notice
              </button>
            </div>
          </form>

          {/* Restrictions History */}
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-3 text-xs">
            <h3 className="font-black text-sm">सक्रिय व पूर्व अधिकार प्रतिबंध रिकॉर्ड ({shopkeeperRestrictions.length})</h3>
            <div className="overflow-x-auto border border-[var(--erp-border)] rounded-xl">
              <table className="w-full text-left">
                <thead className="bg-[var(--erp-surface-2)] font-bold border-b border-[var(--erp-border)]">
                  <tr>
                    <th className="p-3">Shopkeeper</th>
                    <th className="p-3">Disabled Right & Scope</th>
                    <th className="p-3">Public Reason / Office Note</th>
                    <th className="p-3 text-center">Duration</th>
                    <th className="p-3 text-center">Status / Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--erp-border)]">
                  {shopkeeperRestrictions.map(r => (
                    <tr key={r.id}>
                      <td className="p-3 font-bold">{r.retailerName}</td>
                      <td className="p-3">
                        <div className="font-bold text-rose-700">{r.rightKey}</div>
                        {r.affectedCompanies?.length ? (
                          <div className="text-[11px] text-[var(--erp-muted)]">Companies: {r.affectedCompanies.join(', ')}</div>
                        ) : null}
                        {r.affectedProductIds?.length ? (
                          <div className="text-[11px] text-[var(--erp-muted)]">{r.affectedProductIds.length} products blocked</div>
                        ) : null}
                      </td>
                      <td className="p-3">
                        <div>{r.reason}</div>
                        {r.internalNote && isAdminActor && (
                          <div className="text-[10px] text-amber-700 font-semibold mt-0.5">Internal: {r.internalNote}</div>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <div className="font-semibold">{r.restrictionType}</div>
                        <div className="text-[10px] text-[var(--erp-muted)]">{r.expiryDate || 'Until re-enabled'}</div>
                      </td>
                      <td className="p-3 text-center">
                        {r.isActive ? (
                          <button
                            type="button"
                            onClick={() => {
                              setReenableTargetId(r.id);
                              setReenableNote('');
                            }}
                            className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" /> Re-enable
                          </button>
                        ) : (
                          <span className="text-emerald-700 font-bold">Re-enabled ({r.reenabledBy || 'Admin'})</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {reenableTargetId && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
              <div className="w-full max-w-md bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-3 text-xs">
                <h4 className="font-bold text-sm">Re-enable Shopkeeper Right</h4>
                <input
                  type="text"
                  value={reenableNote}
                  onChange={e => setReenableNote(e.target.value)}
                  placeholder="Optional remark (e.g. Payment settled)"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setReenableTargetId(null)} className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] font-bold cursor-pointer">
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await reenableShopkeeperRestriction(reenableTargetId, reenableNote || 'Re-enabled by office');
                      setReenableTargetId(null);
                      flash('Shopkeeper right re-enabled.');
                    }}
                    className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                  >
                    Confirm Re-enable
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 3: TERMS & CONDITIONS MANAGER                               */}
      {/* =================================================================== */}
      {subTab === 'TERMS' && perms.canTerms && (
        <div className="space-y-6">
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-black text-sm">नियम एवं शर्तें संस्करण प्रबंधन (Versioned Terms & Conditions)</h3>
              <button
                type="button"
                onClick={() => setTermsPreviewOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" /> Preview T&C
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold mb-1">Version Number *</label>
                <input
                  type="text"
                  value={termsForm.versionNumber}
                  onChange={e => setTermsForm(p => ({ ...p, versionNumber: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono font-bold"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Effective Date *</label>
                <input
                  type="date"
                  value={termsForm.effectiveDate}
                  onChange={e => setTermsForm(p => ({ ...p, effectiveDate: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Scope</label>
                <select
                  value={termsForm.scope}
                  onChange={e =>
                    setTermsForm(p => ({
                      ...p,
                      scope: e.target.value as 'ALL_SHOPKEEPERS' | 'SELECTED_SHOPKEEPERS' | 'ROLE_BASED',
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-bold"
                >
                  <option value="ALL_SHOPKEEPERS">All Shopkeepers</option>
                  <option value="SELECTED_SHOPKEEPERS">Selected Shopkeepers</option>
                  <option value="ROLE_BASED">Role-Based Employee Terms (Mandatory Gate)</option>
                </select>
              </div>
              {termsForm.scope === 'ROLE_BASED' ? (
                <div>
                  <label className="block font-bold mb-1">Target Employee Role *</label>
                  <select
                    value={termsForm.targetRole}
                    onChange={e => setTermsForm(p => ({ ...p, targetRole: e.target.value as TermsTargetRole }))}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-bold"
                  >
                    <option value="ALL_EMPLOYEES">ALL EMPLOYEES (Salesman, Biller, Packer, Delivery Boy)</option>
                    <option value="SALESMAN">SALESMAN</option>
                    <option value="BILLER">BILLER</option>
                    <option value="PACKER">PACKER</option>
                    <option value="DELIVERY_BOY">DELIVERY_BOY</option>
                  </select>
                </div>
              ) : (
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={termsForm.requireAcceptanceBeforeOrder}
                      onChange={e => setTermsForm(p => ({ ...p, requireAcceptanceBeforeOrder: e.target.checked }))}
                    />
                    <span>Require Accept Before Order</span>
                  </label>
                </div>
              )}
            </div>

            {termsForm.scope === 'ROLE_BASED' && (
              <div className="flex flex-wrap items-center gap-4 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-300/60">
                <label className="flex items-center gap-2 font-bold cursor-pointer text-amber-900 dark:text-amber-200">
                  <input
                    type="checkbox"
                    checked={termsForm.requireAcceptanceOnLogin}
                    onChange={e => setTermsForm(p => ({ ...p, requireAcceptanceOnLogin: e.target.checked }))}
                  />
                  <span>Block Portal Actions Until "I Agree &amp; Accept" (428 Gate + Mandatory Acceptance)</span>
                </label>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Title (English)</label>
                <input
                  type="text"
                  value={termsForm.title}
                  onChange={e => setTermsForm(p => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
                <label className="block font-bold mt-2 mb-1">Clauses / Points (One per line - EN)</label>
                <textarea
                  rows={4}
                  value={termsForm.pointsText}
                  onChange={e => setTermsForm(p => ({ ...p, pointsText: e.target.value }))}
                  className="w-full p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">शीर्षक (हिंदी)</label>
                <input
                  type="text"
                  value={termsForm.titleHi}
                  onChange={e => setTermsForm(p => ({ ...p, titleHi: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
                <label className="block font-bold mt-2 mb-1">शर्तें / नियम (प्रति पंक्ति एक बिंदु - हिंदी)</label>
                <textarea
                  rows={4}
                  value={termsForm.pointsHiText}
                  onChange={e => setTermsForm(p => ({ ...p, pointsHiText: e.target.value }))}
                  className="w-full p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleCreateTerms(false)}
                className="px-4 py-2 rounded-xl border border-[var(--erp-border)] font-bold cursor-pointer"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => handleCreateTerms(true)}
                className="px-5 py-2 rounded-xl bg-[var(--erp-primary)] text-white font-bold cursor-pointer"
              >
                Create & Publish Immediately
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-3">
              <h4 className="font-black text-sm">Terms Versions ({termsVersions.length})</h4>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {termsVersions.map(tv => (
                  <div key={tv.id} className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold">
                        {tv.versionNumber} · {tv.title}
                        {tv.scope === 'ROLE_BASED' && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-mono">
                            ROLE: {tv.targetRole || 'ALL_EMPLOYEES'}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--erp-muted)]">
                        {tv.effectiveDate} · {tv.scope === 'ROLE_BASED' ? (tv.requireAcceptanceOnLogin ? 'Blocking Gate' : 'Advisory') : (tv.requireAcceptanceBeforeOrder ? 'Mandatory before order' : 'Advisory')} · Status: {tv.status}
                      </div>
                    </div>
                    {tv.status !== 'PUBLISHED' && (
                      <button
                        type="button"
                        onClick={() => publishTermsVersion(tv.id, tv.requireAcceptanceBeforeOrder).then(() => flash(`Published ${tv.versionNumber}`))}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                      >
                        Publish
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-black text-sm">Acceptance History ({termsAcceptances.length})</h4>
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      'terms-acceptances.csv',
                      ['Version', 'Role', 'Party / Employee', 'Accepted By', 'Timestamp'],
                      termsAcceptances.map(a => [a.versionNumber, a.userRole || 'RETAILER', a.userName || a.retailerName, a.acceptedByName, a.acceptedAt])
                    )
                  }
                  className="px-2.5 py-1 rounded-lg border border-[var(--erp-border)] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[var(--erp-border)]">
                {termsAcceptances.length === 0 ? (
                  <p className="text-[var(--erp-muted)] py-6 text-center">No acceptances recorded yet.</p>
                ) : (
                  termsAcceptances.map(a => (
                    <div key={a.id} className="py-2 flex items-center justify-between">
                      <div>
                        <span className="font-bold">{a.userName || a.retailerName}</span> · <span className="font-mono">{a.versionNumber}</span>
                        {a.userRole && <span className="ml-1.5 text-[10px] font-mono text-indigo-700">({a.userRole})</span>}
                        <div className="text-[11px] text-[var(--erp-muted)]">By: {a.acceptedByName}</div>
                      </div>
                      <span className="text-[11px] font-mono text-[var(--erp-muted)] tabular-nums">
                        {new Date(a.acceptedAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Employee Terms Compliance Matrix */}
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-black text-sm">Employee Terms Compliance Matrix (Salesman, Biller, Packer, Delivery Boy)</h4>
                <p className="text-[11px] text-[var(--erp-muted)]">
                  Track role-based policy acceptance per staff member &amp; grant temporary Admin Override when needed.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto border border-[var(--erp-border)] rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--erp-surface-2)] text-[var(--erp-muted)] uppercase text-[10px] border-b border-[var(--erp-border)]">
                  <tr>
                    <th className="py-2.5 px-3">Employee</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Active Policy Version</th>
                    <th className="py-2.5 px-3">Acceptance Status</th>
                    <th className="py-2.5 px-3">Accepted At</th>
                    <th className="py-2.5 px-3 text-right">Admin Override</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--erp-border)]">
                  {users
                    .filter(u => ['SALESMAN', 'BILLER', 'PACKER', 'DELIVERY_BOY'].includes(u.role))
                    .map(u => {
                      const activePolicy = [...termsVersions]
                        .filter(
                          tv =>
                            tv.status === 'PUBLISHED' &&
                            tv.scope === 'ROLE_BASED' &&
                            (tv.targetRole === 'ALL_EMPLOYEES' || tv.targetRole === u.role)
                        )
                        .sort((a, b) => (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt))[0];
                      const acceptedForActive = activePolicy
                        ? termsAcceptances.find(a => a.termsVersionId === activePolicy.id && (a.userId === u.id || a.acceptedByUserId === u.id))
                        : null;
                      const overrideOn = Boolean(u.termsOverrideActive);
                      return (
                        <tr key={u.id} className="hover:bg-[var(--erp-surface-2)]">
                          <td className="py-2.5 px-3 font-bold">
                            {u.name}
                            <span className="block text-[10px] font-mono text-[var(--erp-muted)]">{u.employeeId || u.username}</span>
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold">{u.role}</td>
                          <td className="py-2.5 px-3 font-mono">{activePolicy ? activePolicy.versionNumber : 'No Role Policy'}</td>
                          <td className="py-2.5 px-3 font-bold">
                            {overrideOn ? (
                              <span className="text-indigo-700 dark:text-indigo-300">OVERRIDE ACTIVE</span>
                            ) : !activePolicy ? (
                              <span className="text-[var(--erp-muted)]">N/A</span>
                            ) : acceptedForActive ? (
                              <span className="text-emerald-700 dark:text-emerald-300">ACCEPTED ({acceptedForActive.versionNumber})</span>
                            ) : (
                              <span className="text-rose-700 dark:text-rose-300">PENDING ({activePolicy.versionNumber})</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] tabular-nums">
                            {acceptedForActive?.acceptedAt ? new Date(acceptedForActive.acceptedAt).toLocaleString('en-IN') : u.termsAcceptedAt ? new Date(u.termsAcceptedAt).toLocaleString('en-IN') : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setOverrideTarget({ userId: u.id, name: u.name, active: overrideOn });
                                setOverrideReason('');
                              }}
                              className={`px-2.5 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                                overrideOn
                                  ? 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                                  : 'bg-indigo-100 text-indigo-800 hover:bg-indigo-200'
                              }`}
                            >
                              {overrideOn ? 'Revoke Override' : 'Admin Override'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            {overrideTarget && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-300/70 flex flex-wrap items-center gap-2">
                <span className="font-bold">
                  {overrideTarget.active ? `Revoke Terms Override for ${overrideTarget.name}:` : `Grant Terms Override for ${overrideTarget.name}:`}
                </span>
                <input
                  type="text"
                  value={overrideReason}
                  onChange={e => setOverrideReason(e.target.value)}
                  placeholder="Enter mandatory audit reason..."
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] text-xs"
                />
                <button
                  type="button"
                  disabled={overrideSaving || !overrideReason.trim()}
                  onClick={handleSubmitOverride}
                  className="px-3 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {overrideSaving ? 'Saving...' : 'Confirm'}
                </button>
                <button
                  type="button"
                  onClick={() => { setOverrideTarget(null); setOverrideReason(''); }}
                  className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {termsPreviewOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
              <div className="w-full max-w-lg bg-white text-slate-900 rounded-2xl p-5 space-y-3 max-h-[85vh] overflow-y-auto text-xs">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h4 className="font-black text-sm">{termsForm.versionNumber} — {termsForm.titleHi}</h4>
                  <button type="button" onClick={() => setTermsPreviewOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
                </div>
                <ol className="list-decimal pl-5 space-y-1.5 text-slate-700">
                  {termsForm.pointsText.split('\n').filter(Boolean).map((pt, i) => <li key={i}>{pt}</li>)}
                </ol>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 4: CONTACT US & COMPANY DISPLAY SETTINGS                    */}
      {/* =================================================================== */}
      {subTab === 'CONTACTS_COMPANIES' && perms.canContacts && (
        <div className="space-y-6 text-xs">
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-4">
            <h3 className="font-black text-sm">केंद्रीकृत संपर्क व सहायता सेटिंग्स (Contact Us Master — Live Synced Across Portals)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { key: 'companyPhone', label: 'Company Main Phone' },
                { key: 'whatsappNumber', label: 'WhatsApp Number' },
                { key: 'whatsappButtonNumber', label: 'WhatsApp CTA Button' },
                { key: 'callButtonNumber', label: 'Call Button Number' },
                { key: 'customerSupportPhone', label: 'Customer Support' },
                { key: 'orderBookingHelpPhone', label: 'Order Booking Help' },
                { key: 'paymentSupportPhone', label: 'Payment Support' },
                { key: 'complaintSupportPhone', label: 'Complaint Support' },
                { key: 'email', label: 'Official Email' },
                { key: 'defaultSupportNumber', label: 'Default Support Fallback' },
                { key: 'businessHours', label: 'Business Hours (EN)' },
                { key: 'businessHoursHi', label: 'Business Hours (HI)' },
              ].map(f => (
                <div key={f.key}>
                  <label className="block font-bold mb-1">{f.label}</label>
                  <input
                    type="text"
                    value={String((contactForm as unknown as Record<string, unknown>)[f.key] || '')}
                    onChange={e => setContactForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
              ))}
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Office Address (EN)</label>
                <input
                  type="text"
                  value={contactForm.officeAddress}
                  onChange={e => setContactForm(prev => ({ ...prev, officeAddress: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">कार्यालय पता (हिंदी)</label>
                <input
                  type="text"
                  value={contactForm.officeAddressHi}
                  onChange={e => setContactForm(prev => ({ ...prev, officeAddressHi: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Google Maps Link</label>
                <input
                  type="url"
                  value={contactForm.googleMapsUrl || ''}
                  onChange={e => setContactForm(prev => ({ ...prev, googleMapsUrl: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Instagram / Website Link</label>
                <input
                  type="url"
                  value={contactForm.instagramUrl || ''}
                  onChange={e => setContactForm(prev => ({ ...prev, instagramUrl: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <p className="font-bold mb-2">Fields Visible to Shopkeepers:</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {CONTACT_FIELD_KEYS.map(cf => (
                    <label key={cf.key} className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={(contactForm.shopkeeperVisibleFields || []).includes(cf.key)}
                        onChange={() => toggleContactVisibility('shopkeeperVisibleFields', cf.key)}
                      />
                      <span>{cf.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <p className="font-bold mb-2">Fields Visible to Salesmen:</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {CONTACT_FIELD_KEYS.map(cf => (
                    <label key={cf.key} className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={(contactForm.salesmanVisibleFields || []).includes(cf.key)}
                        onChange={() => toggleContactVisibility('salesmanVisibleFields', cf.key)}
                      />
                      <span>{cf.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={async () => {
                  const res = await updateContactSettings(contactForm);
                  flash(res.success ? 'Contact settings saved across all portals!' : res.error || 'Failed', res.success ? 'ok' : 'err');
                }}
                className="px-5 py-2 rounded-xl bg-[var(--erp-primary)] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save Contact Settings
              </button>
            </div>
          </div>

          {/* Company Display Settings */}
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-black text-sm">Company Display Order, Logo & Visibility</h3>
                <p className="text-[var(--erp-muted)]">Controls sticky Company Nav tabs on Shopkeeper & Salesman screens.</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const res = await updateCompanyDisplaySettings(companyDisplayForm);
                  flash(res.success ? 'Company display order saved!' : res.error || 'Failed', res.success ? 'ok' : 'err');
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Save Company Layout
              </button>
            </div>

            <div className="overflow-x-auto border border-[var(--erp-border)] rounded-xl">
              <table className="w-full text-left">
                <thead className="bg-[var(--erp-surface-2)] font-bold border-b border-[var(--erp-border)]">
                  <tr>
                    <th className="p-3">Order</th>
                    <th className="p-3">Company / Display Name</th>
                    <th className="p-3">Hindi Name</th>
                    <th className="p-3">Logo Text / Accent</th>
                    <th className="p-3">Logo URL</th>
                    <th className="p-3 text-center">Visible</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--erp-border)]">
                  {companyDisplayForm.map((co, idx) => (
                    <tr key={co.id}>
                      <td className="p-3">
                        <div className="flex items-center gap-1">
                          <span className="font-mono font-bold w-5 tabular-nums">{co.displayOrder}</span>
                          <button type="button" onClick={() => moveCompanyRow(idx, -1)} className="p-1 rounded bg-[var(--erp-surface-2)] cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                          <button type="button" onClick={() => moveCompanyRow(idx, 1)} className="p-1 rounded bg-[var(--erp-surface-2)] cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
                        </div>
                      </td>
                      <td className="p-3 space-y-1">
                        <div className="text-[10px] text-[var(--erp-muted)] font-mono">{co.companyName}</div>
                        <input
                          type="text"
                          value={co.displayName}
                          onChange={e => setCompanyDisplayForm(prev => prev.map((x, i) => i === idx ? { ...x, displayName: e.target.value } : x))}
                          className="w-full px-2 py-1 rounded border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-bold"
                        />
                      </td>
                      <td className="p-3">
                        <input
                          type="text"
                          value={co.hindiName}
                          onChange={e => setCompanyDisplayForm(prev => prev.map((x, i) => i === idx ? { ...x, hindiName: e.target.value } : x))}
                          className="w-full px-2 py-1 rounded border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                        />
                      </td>
                      <td className="p-3 flex items-center gap-2">
                        <input
                          type="text"
                          value={co.logoText || ''}
                          onChange={e => setCompanyDisplayForm(prev => prev.map((x, i) => i === idx ? { ...x, logoText: e.target.value } : x))}
                          className="w-16 px-2 py-1 rounded border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
                        />
                        <input
                          type="color"
                          value={co.accentColor}
                          onChange={e => setCompanyDisplayForm(prev => prev.map((x, i) => i === idx ? { ...x, accentColor: e.target.value } : x))}
                          className="w-8 h-7 rounded cursor-pointer"
                        />
                      </td>
                      <td className="p-3">
                        <input
                          type="text"
                          value={co.logoUrl || ''}
                          onChange={e => setCompanyDisplayForm(prev => prev.map((x, i) => i === idx ? { ...x, logoUrl: e.target.value } : x))}
                          placeholder="https://..."
                          className="w-full px-2 py-1 rounded border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                        />
                      </td>
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          checked={co.isVisible}
                          onChange={e => setCompanyDisplayForm(prev => prev.map((x, i) => i === idx ? { ...x, isVisible: e.target.checked } : x))}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 5: INACTIVE SHOPS & FOLLOW-UP TASKS                         */}
      {/* =================================================================== */}
      {subTab === 'INACTIVE_FOLLOWUPS' && perms.canInactiveAlerts && (
        <div className="space-y-6 text-xs">
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-black text-sm">निष्क्रिय दुकानदार अलर्ट व सेल्समैन फॉलो-अप कार्य (Inactive Shop Alerts)</h3>
                <p className="text-[var(--erp-muted)]">Detect shops without orders for 15 / 30 / 45 / 60 days and assign Salesman follow-up.</p>
              </div>
              <div className="flex items-center gap-2">
                {([15, 30, 45, 60] as const).map(d => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setInactiveDays(d)}
                    className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                      inactiveDays === d ? 'bg-[var(--erp-primary)] text-white' : 'bg-[var(--erp-surface-2)] border border-[var(--erp-border)]'
                    }`}
                  >
                    {d}+ Days
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      `inactive-shops-${inactiveDays}d.csv`,
                      ['Shop Name', 'Village', 'Phone', 'Days Inactive', 'Last Order Date', 'Last Amount', 'Salesman'],
                      inactiveShops.map(s => [
                        s.shopName,
                        s.village,
                        s.phone,
                        s.inactiveDays,
                        s.lastOrderDate || 'Never',
                        s.lastOrderAmount || 0,
                        s.assignedSalesmanName || '-',
                      ])
                    )
                  }
                  className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> CSV
                </button>
              </div>
            </div>

            {loadingInactive ? (
              <div className="py-8 text-center text-[var(--erp-muted)]">Scanning inactive shops...</div>
            ) : inactiveShops.length === 0 ? (
              <div className="py-8 text-center text-emerald-700 font-bold">No shops inactive beyond {inactiveDays} days.</div>
            ) : (
              <div className="overflow-x-auto border border-[var(--erp-border)] rounded-xl">
                <table className="w-full text-left">
                  <thead className="bg-[var(--erp-surface-2)] font-bold border-b border-[var(--erp-border)]">
                    <tr>
                      <th className="p-3">Shop & Village</th>
                      <th className="p-3">Last Order & Company</th>
                      <th className="p-3 text-center">Inactive Days</th>
                      <th className="p-3 text-center">Prior Orders</th>
                      <th className="p-3">Active Task</th>
                      <th className="p-3 text-center">Assign Follow-up</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--erp-border)]">
                    {inactiveShops.map(sh => (
                      <tr key={sh.retailerId}>
                        <td className="p-3">
                          <div className="font-bold">{sh.shopName}</div>
                          <div className="text-[11px] text-[var(--erp-muted)]">{sh.village} · {sh.phone}</div>
                        </td>
                        <td className="p-3">
                          <div>{sh.lastOrderDate || 'No order'} · ₹{(sh.lastOrderAmount || 0).toLocaleString('en-IN')}</div>
                          <div className="text-[11px] text-[var(--erp-muted)]">{sh.lastPurchasedCompany || '-'}</div>
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-rose-600 tabular-nums">{sh.inactiveDays}d</td>
                        <td className="p-3 text-center font-mono tabular-nums">{sh.totalPreviousOrders}</td>
                        <td className="p-3">
                          {sh.activeFollowUpTask ? (
                            <div>
                              <span className="font-bold text-[var(--erp-primary)]">{sh.activeFollowUpTask.outcome}</span>
                              <div className="text-[10px] text-[var(--erp-muted)]">{sh.activeFollowUpTask.assignedSalesmanName}</div>
                            </div>
                          ) : (
                            <span className="text-[var(--erp-muted)]">Unassigned</span>
                          )}
                        </td>
                        <td className="p-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setAssignModalShop(sh);
                              setAssignTaskForm({
                                assignedSalesmanId: sh.assignedSalesmanId || salesmen[0]?.id || '',
                                outcome: 'CALL_REQUIRED',
                                notes: '',
                                nextFollowUpDate: plus7Str,
                              });
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-bold cursor-pointer"
                          >
                            Assign Task
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-3">
            <h4 className="font-black text-sm">Assigned Salesman Follow-up Tasks ({followUpTasks.length})</h4>
            <div className="divide-y divide-[var(--erp-border)]">
              {followUpTasks.map(ft => (
                <div key={ft.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold">{ft.retailerName}</span> ({ft.village}) · Assigned to: <strong>{ft.assignedSalesmanName}</strong>
                    <div className="text-[11px] text-[var(--erp-muted)]">
                      Outcome: {ft.outcome} · {ft.resultNote || ft.notes || 'Pending field update'} · Next: {ft.nextFollowUpDate || '-'}
                    </div>
                  </div>
                  <span className={`font-bold ${ft.status === 'COMPLETED' ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {ft.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {assignModalShop && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
              <div className="w-full max-w-md bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-3">
                <h4 className="font-bold text-sm">Assign Follow-up: {assignModalShop.shopName}</h4>
                <div>
                  <label className="block font-bold mb-1">Salesman</label>
                  <select
                    value={assignTaskForm.assignedSalesmanId}
                    onChange={e => setAssignTaskForm(p => ({ ...p, assignedSalesmanId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  >
                    {salesmen.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Initial Action Required</label>
                  <select
                    value={assignTaskForm.outcome}
                    onChange={e => setAssignTaskForm(p => ({ ...p, outcome: e.target.value as FollowUpOutcome }))}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  >
                    <option value="CALL_REQUIRED">Call Required</option>
                    <option value="VISIT_REQUIRED">Visit Required</option>
                    <option value="SCHEME_OFFER_SENT">Scheme Offer Sent</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Next Follow-up Date</label>
                  <input
                    type="date"
                    value={assignTaskForm.nextFollowUpDate}
                    onChange={e => setAssignTaskForm(p => ({ ...p, nextFollowUpDate: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <textarea
                  rows={2}
                  value={assignTaskForm.notes}
                  onChange={e => setAssignTaskForm(p => ({ ...p, notes: e.target.value }))}
                  placeholder="Instructions for salesman..."
                  className="w-full p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setAssignModalShop(null)} className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] font-bold cursor-pointer">
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await assignFollowUpTask({
                        retailerId: assignModalShop.retailerId,
                        assignedSalesmanId: assignTaskForm.assignedSalesmanId,
                        inactiveDays: assignModalShop.inactiveDays,
                        lastOrderDate: assignModalShop.lastOrderDate,
                        lastOrderAmount: assignModalShop.lastOrderAmount,
                        lastCompany: assignModalShop.lastPurchasedCompany,
                        totalPreviousOrders: assignModalShop.totalPreviousOrders,
                        outcome: assignTaskForm.outcome,
                        notes: assignTaskForm.notes,
                        nextFollowUpDate: assignTaskForm.nextFollowUpDate,
                      });
                      setAssignModalShop(null);
                      if (res.success) {
                        flash('Follow-up assigned to Salesman!');
                        loadInactive(inactiveDays);
                      } else {
                        flash(res.error || 'Failed to assign follow-up', 'err');
                      }
                    }}
                    className="px-4 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-bold cursor-pointer"
                  >
                    Assign Task
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* SUB-TAB 6: CUT-OFF TIME, MOD/SUB REQUESTS & DELIVERY PROOF AUDIT    */}
      {/* =================================================================== */}
      {subTab === 'OPERATIONS_AUDIT' && perms.canModSub && (
        <div className="space-y-6 text-xs">
          {/* Dispatch Cut-off Time */}
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-black text-sm flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--erp-primary)]" /> Same-Day Dispatch Cut-off Time
              </h3>
              <p className="text-[var(--erp-muted)]">Orders placed before cut-off time qualify for same-day dispatch indicator on Shopkeeper Cart.</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="time"
                value={cutOffInput}
                onChange={e => setCutOffInput(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono font-bold"
              />
              <button
                type="button"
                onClick={async () => {
                  await updateCompanySettings({ orderCutOffTime: cutOffInput });
                  flash(`Same-day dispatch cut-off updated to ${cutOffInput}`);
                }}
                className="px-4 py-2 rounded-xl bg-[var(--erp-primary)] text-white font-bold cursor-pointer"
              >
                Save Cut-off Time
              </button>
            </div>
          </div>

          {/* Pre-Billing Order Modification Requests */}
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-3">
            <h3 className="font-black text-sm">Pre-Billing Order Modification Requests ({orderModificationRequests.length})</h3>
            {orderModificationRequests.length === 0 ? (
              <p className="text-[var(--erp-muted)] py-4 text-center">No order modification requests yet.</p>
            ) : (
              <div className="space-y-2">
                {orderModificationRequests.map(req => (
                  <div key={req.id} className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold">{req.orderNumber}</span> · {req.retailerName} · By {req.requestedByName}
                        <div className="text-[11px] text-[var(--erp-muted)]">Reason: {req.reason}</div>
                      </div>
                      <span className="font-bold">{req.status}</span>
                    </div>
                    <div className="text-[11px] text-[var(--erp-muted)]">
                      Requested: {req.requestedItems.map(it => `${it.productName} (${it.quantity})`).join(', ')}
                    </div>
                    {req.status === 'PENDING' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={modReviewNoteMap[req.id] || ''}
                          onChange={e => setModReviewNoteMap(p => ({ ...p, [req.id]: e.target.value }))}
                          placeholder="Review note..."
                          className="flex-1 min-w-[180px] px-2.5 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)]"
                        />
                        <button
                          type="button"
                          onClick={() => resolveOrderModificationRequest(req.id, 'APPROVE', modReviewNoteMap[req.id]).then(() => flash('Modification approved!'))}
                          className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => resolveOrderModificationRequest(req.id, 'REJECT', modReviewNoteMap[req.id]).then(() => flash('Modification rejected'))}
                          className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Product Substitution Proposal + Status */}
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-3">
            <h3 className="font-black text-sm">Product Substitution Proposal (Shopkeeper Consent Flow)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
              <select
                value={subForm.orderId}
                onChange={e => setSubForm(p => ({ ...p, orderId: e.target.value, originalProductId: '' }))}
                className="px-2.5 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
              >
                <option value="">-- Select Order --</option>
                {activeOrdersForSub.map(o => <option key={o.id} value={o.id}>{o.orderNumber} · {o.retailerName}</option>)}
              </select>
              <select
                value={subForm.originalProductId}
                onChange={e => setSubForm(p => ({ ...p, originalProductId: e.target.value }))}
                className="px-2.5 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
              >
                <option value="">-- Original Item --</option>
                {(selectedSubOrder?.items || []).map(it => <option key={it.productId} value={it.productId}>{it.productName} ({it.quantity})</option>)}
              </select>
              <select
                value={subForm.suggestedProductId}
                onChange={e => setSubForm(p => ({ ...p, suggestedProductId: e.target.value }))}
                className="px-2.5 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
              >
                {products.filter(p => p.availability === 'AVAILABLE').map(pr => <option key={pr.id} value={pr.id}>{pr.name}</option>)}
              </select>
              <input
                type="text"
                value={subForm.reason}
                onChange={e => setSubForm(p => ({ ...p, reason: e.target.value }))}
                placeholder="Reason (e.g. Pack size shortage)"
                className="px-2.5 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!subForm.orderId || !subForm.originalProductId || !subForm.reason.trim()) {
                    flash('Order, original item and reason are required.', 'err');
                    return;
                  }
                  const res = await createSubstitutionRequest(subForm);
                  if (res.success) {
                    flash('Substitution proposal sent for Shopkeeper consent!');
                    setSubForm(p => ({ ...p, reason: '' }));
                  } else {
                    flash(res.error || 'Failed', 'err');
                  }
                }}
                className="px-3 py-2 rounded-xl bg-[var(--erp-primary)] text-white font-bold cursor-pointer"
              >
                Propose Substitution
              </button>
            </div>

            {productSubstitutionRequests.length > 0 && (
              <div className="divide-y divide-[var(--erp-border)] pt-2">
                {productSubstitutionRequests.map(sr => (
                  <div key={sr.id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold">{sr.orderNumber}</span> · {sr.originalProductName} → {sr.suggestedProductName || 'Alternative'} ({sr.reason})
                    </div>
                    <span className="font-bold">{sr.shopkeeperConsent} ({sr.status})</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Delivery Proofs Audit */}
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm">Delivery Proofs & Status History Audit ({deliveryProofs.length})</h3>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    'delivery-proofs-audit.csv',
                    ['Order Number', 'Shopkeeper', 'Status', 'Sub Status', 'Receiver', 'Delivered Packages', 'Returned', 'Submitted At'],
                    deliveryProofs.map(dp => [
                      dp.orderNumber,
                      dp.retailerName,
                      dp.status,
                      dp.subStatus || '-',
                      dp.receiverName,
                      dp.packageCountDelivered,
                      dp.packageCountReturned,
                      dp.submittedAt,
                    ])
                  )
                }
                className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> CSV Proof Log
              </button>
            </div>
            {deliveryProofs.length === 0 ? (
              <p className="text-[var(--erp-muted)] py-4 text-center">No delivery proofs captured yet.</p>
            ) : (
              <div className="divide-y divide-[var(--erp-border)]">
                {deliveryProofs.map(dp => (
                  <div key={dp.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold">{dp.orderNumber}</span> · {dp.retailerName} · Receiver: <strong>{dp.receiverName}</strong>
                      <div className="text-[11px] text-[var(--erp-muted)]">
                        {dp.status} {dp.subStatus ? `(${dp.subStatus})` : ''} · Pkg {dp.packageCountDelivered} delivered / {dp.packageCountReturned} returned · {new Date(dp.submittedAt).toLocaleString('en-IN')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setProofViewOrderId(dp.orderId)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Proof
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DeliveryProofViewerModal
            order={orders.find(o => o.id === proofViewOrderId) || null}
            isOpen={Boolean(proofViewOrderId)}
            onClose={() => setProofViewOrderId(null)}
          />
        </div>
      )}
    </div>
  );
};
