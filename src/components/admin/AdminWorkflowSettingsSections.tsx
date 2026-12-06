import React, { useEffect, useState } from 'react';
import {
  ShoppingCart,
  Package,
  Truck,
  WalletCards,
  CreditCard,
  Save,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type {
  OrderWorkflowSettings,
  BillingPackingSettings,
  DeliveryWorkflowSettings,
  CollectionClosingSettings,
  ShopkeeperCreditPolicySettings,
} from '../../types';
import { AdminChangeConfirmModal, ConfigDiffItem } from './AdminChangeConfirmModal';

type WorkflowMode = 'ORDER' | 'PACKING' | 'DELIVERY' | 'COLLECTION' | 'SHOPKEEPER_CREDIT';

const ORDER_CREATE_ROLES: OrderWorkflowSettings['whoCanCreateOrders'] = [
  'RETAILER',
  'SALESMAN',
  'BILLER',
  'ADMIN',
];
const ORDER_EDIT_ROLES: OrderWorkflowSettings['whoCanEditBeforeLock'] = [
  'SALESMAN',
  'BILLER',
  'ADMIN',
];
const ORDER_CORRECTION_ROLES: OrderWorkflowSettings['whoCanApproveCorrections'] = [
  'BILLER',
  'ADMIN',
  'SUPER_ADMIN',
];
const ORDER_UNLOCK_ROLES: OrderWorkflowSettings['whoCanUnlockOrders'] = ['ADMIN', 'SUPER_ADMIN'];
const COLLECTION_COLLECT_ROLES: CollectionClosingSettings['whoCanCollectPayments'] = [
  'SALESMAN',
  'DELIVERY_BOY',
  'BILLER',
  'ADMIN',
];
const REOPEN_ACCOUNT_ROLES: CollectionClosingSettings['reopenClosedAccountRoles'] = [
  'ADMIN',
  'SUPER_ADMIN',
  'BILLER',
];

const DEFAULT_ORDER_WF: OrderWorkflowSettings = {
  whoCanCreateOrders: ['RETAILER', 'SALESMAN', 'BILLER', 'ADMIN'],
  whoCanEditBeforeLock: ['SALESMAN', 'BILLER', 'ADMIN'],
  autoLockWhenBilled: true,
  autoLockWhenPackingStarts: true,
  lockAfterDelivered: true,
  whoCanApproveCorrections: ['BILLER', 'ADMIN', 'SUPER_ADMIN'],
  whoCanUnlockOrders: ['ADMIN', 'SUPER_ADMIN'],
  shopkeeperSelfOrderEnabled: true,
  salesmanOrderBookingEnabled: true,
  billerOrderCreationEnabled: true,
  minOrderValue: 2000,
  maxOrderValueWithoutApproval: 200000,
};

const DEFAULT_PACKING_WF: BillingPackingSettings = {
  packerMode: 'HYBRID_SELF_PACK_ALLOWED',
  selfPackingEnabled: true,
  allowedSelfPackingBillerIds: [],
  mandatoryPackingVerificationBeforeDispatch: false,
  billerCanReopenPacking: true,
  packingPhotoRequired: false,
  requireNagCount: true,
  requireBusyInvoiceBeforeDelivery: true,
};

const DEFAULT_DELIVERY_WF: DeliveryWorkflowSettings = {
  otpEnabled: true,
  otpExpiryMinutes: 5,
  otpRetryLimit: 5,
  otpResendCooldownSeconds: 60,
  photoProofRule: 'OPTIONAL',
  signatureRule: 'OPTIONAL',
  receiverNameRule: 'MANDATORY',
  gpsRule: 'OPTIONAL',
  partialDeliveryAllowed: true,
  rescheduleRequiresApproval: true,
  cashCollectionOnDeliveryAllowed: true,
  allowEmergencyOtpOverrideByDeliveryBoy: true,
  allowedOtpOverrideRoles: ['ADMIN', 'SUPER_ADMIN', 'BILLER'],
  allowedOtpOverrideUserIds: [],
  deliveryBoyCanSelectDispatchShops: false,
  liveTrackingEnabled: true,
  dutyStartHour: 8,
  dutyEndHour: 21,
};

const DEFAULT_COLLECTION_WF: CollectionClosingSettings = {
  whoCanCollectPayments: ['SALESMAN', 'DELIVERY_BOY', 'BILLER', 'ADMIN'],
  upiProofRequired: false,
  bankTransferProofRequired: false,
  chequePhotoRequired: false,
  dailyCashClosingRequired: true,
  billerVerificationRequired: true,
  reopenClosedAccountRoles: ['ADMIN', 'SUPER_ADMIN'],
};

const DEFAULT_SHOPKEEPER_CREDIT_WF: ShopkeeperCreditPolicySettings = {
  creditFacilityDefaultEnabled: true,
  defaultCreditDays: 15,
  showPaymentDueToShopkeeper: true,
  autoHoldOnOverdue: false,
  allowCashOnlyWhenOnCreditHold: true,
  creditTermsSummaryHi:
    'आधिकारिक लेज़र व अंतिम बकाया केवल BUSY बिलिंग रिकॉर्ड के अनुसार मान्य है।',
  creditTermsSummaryEn:
    'Official ledger and due balance follow verified BUSY ERP records.',
};

interface Props {
  mode: WorkflowMode;
}

export const AdminWorkflowSettingsSections: React.FC<Props> = ({ mode }) => {
  const { companySettings, users, saveWorkflowSettings } = useApp();

  const [orderDraft, setOrderDraft] = useState<OrderWorkflowSettings>({
    ...DEFAULT_ORDER_WF,
    ...(companySettings.orderWorkflowSettings || {}),
  });
  const [packingDraft, setPackingDraft] = useState<BillingPackingSettings>({
    ...DEFAULT_PACKING_WF,
    ...(companySettings.billingPackingSettings || {}),
  });
  const [deliveryDraft, setDeliveryDraft] = useState<DeliveryWorkflowSettings>({
    ...DEFAULT_DELIVERY_WF,
    ...(companySettings.deliverySettings || {}),
  });
  const [collectionDraft, setCollectionDraft] = useState<CollectionClosingSettings>({
    ...DEFAULT_COLLECTION_WF,
    ...(companySettings.collectionClosingSettings || {}),
  });
  const [creditDraft, setCreditDraft] = useState<ShopkeeperCreditPolicySettings>({
    ...DEFAULT_SHOPKEEPER_CREDIT_WF,
    ...(companySettings.shopkeeperCreditPolicy || {}),
  });

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingDiffs, setPendingDiffs] = useState<ConfigDiffItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  useEffect(() => {
    setOrderDraft({ ...DEFAULT_ORDER_WF, ...(companySettings.orderWorkflowSettings || {}) });
    setPackingDraft({ ...DEFAULT_PACKING_WF, ...(companySettings.billingPackingSettings || {}) });
    setDeliveryDraft({ ...DEFAULT_DELIVERY_WF, ...(companySettings.deliverySettings || {}) });
    setCollectionDraft({
      ...DEFAULT_COLLECTION_WF,
      ...(companySettings.collectionClosingSettings || {}),
    });
    setCreditDraft({
      ...DEFAULT_SHOPKEEPER_CREDIT_WF,
      ...(companySettings.shopkeeperCreditPolicy || {}),
    });
  }, [companySettings]);

  const billers = users.filter((u) => u.role === 'BILLER');

  const toggleRoleInList = <T extends string>(list: T[], val: T): T[] =>
    list.includes(val) ? list.filter((x) => x !== val) : [...list, val];

  const computeDiffs = (): ConfigDiffItem[] => {
    const out: ConfigDiffItem[] = [];
    const compare = (label: string, prevVal: unknown, nextVal: unknown) => {
      const a = Array.isArray(prevVal) ? prevVal.join(', ') : String(prevVal ?? '');
      const b = Array.isArray(nextVal) ? nextVal.join(', ') : String(nextVal ?? '');
      if (a !== b) out.push({ settingLabel: label, previousValue: a, newValue: b });
    };

    if (mode === 'ORDER') {
      const p = { ...DEFAULT_ORDER_WF, ...(companySettings.orderWorkflowSettings || {}) };
      compare('Shopkeeper Self Order', p.shopkeeperSelfOrderEnabled, orderDraft.shopkeeperSelfOrderEnabled);
      compare('Salesman Booking', p.salesmanOrderBookingEnabled, orderDraft.salesmanOrderBookingEnabled);
      compare('Biller Order Creation', p.billerOrderCreationEnabled, orderDraft.billerOrderCreationEnabled);
      compare('Auto-Lock on Billing', p.autoLockWhenBilled, orderDraft.autoLockWhenBilled);
      compare('Auto-Lock on Packing Start', p.autoLockWhenPackingStarts, orderDraft.autoLockWhenPackingStarts);
      compare('Lock After Delivered', p.lockAfterDelivered, orderDraft.lockAfterDelivered);
      compare('Minimum Order Value (₹)', p.minOrderValue, orderDraft.minOrderValue);
      compare('Max Order Without Approval (₹)', p.maxOrderValueWithoutApproval, orderDraft.maxOrderValueWithoutApproval);
      compare('Who Can Create Orders', p.whoCanCreateOrders, orderDraft.whoCanCreateOrders);
      compare('Who Can Edit Before Lock', p.whoCanEditBeforeLock, orderDraft.whoCanEditBeforeLock);
      compare('Who Can Approve Corrections', p.whoCanApproveCorrections, orderDraft.whoCanApproveCorrections);
      compare('Who Can Unlock Orders', p.whoCanUnlockOrders, orderDraft.whoCanUnlockOrders);
    } else if (mode === 'PACKING') {
      const p = { ...DEFAULT_PACKING_WF, ...(companySettings.billingPackingSettings || {}) };
      compare('Packer Workflow Mode', p.packerMode, packingDraft.packerMode);
      compare('Self-Packing Enabled', p.selfPackingEnabled, packingDraft.selfPackingEnabled);
      compare('Allowed Self-Pack Billers', p.allowedSelfPackingBillerIds, packingDraft.allowedSelfPackingBillerIds);
      compare('Mandatory Verification Before Dispatch', p.mandatoryPackingVerificationBeforeDispatch, packingDraft.mandatoryPackingVerificationBeforeDispatch);
      compare('Biller Can Reopen Packing', p.billerCanReopenPacking, packingDraft.billerCanReopenPacking);
      compare('Packing Photo Required', p.packingPhotoRequired, packingDraft.packingPhotoRequired);
      compare('Require Nag Count', p.requireNagCount, packingDraft.requireNagCount);
      compare('BUSY Invoice Required Before Delivery', p.requireBusyInvoiceBeforeDelivery, packingDraft.requireBusyInvoiceBeforeDelivery);
    } else if (mode === 'DELIVERY') {
      const p = { ...DEFAULT_DELIVERY_WF, ...(companySettings.deliverySettings || {}) };
      compare('OTP Delivery Required', p.otpEnabled, deliveryDraft.otpEnabled);
      compare('OTP Expiry (Minutes)', p.otpExpiryMinutes, deliveryDraft.otpExpiryMinutes);
      compare('OTP Max Retries', p.otpRetryLimit, deliveryDraft.otpRetryLimit);
      compare('OTP Resend Cooldown (s)', p.otpResendCooldownSeconds, deliveryDraft.otpResendCooldownSeconds);
      compare('Photo Proof Rule', p.photoProofRule, deliveryDraft.photoProofRule);
      compare('Signature Rule', p.signatureRule, deliveryDraft.signatureRule);
      compare('Receiver Name Rule', p.receiverNameRule, deliveryDraft.receiverNameRule);
      compare('GPS Proof Rule', p.gpsRule, deliveryDraft.gpsRule);
      compare('Partial Delivery Allowed', p.partialDeliveryAllowed, deliveryDraft.partialDeliveryAllowed);
      compare('Reschedule Requires Approval', p.rescheduleRequiresApproval, deliveryDraft.rescheduleRequiresApproval);
      compare('Cash Collection on Delivery', p.cashCollectionOnDeliveryAllowed, deliveryDraft.cashCollectionOnDeliveryAllowed);
      compare('Emergency OTP Override by Delivery Boy', p.allowEmergencyOtpOverrideByDeliveryBoy, deliveryDraft.allowEmergencyOtpOverrideByDeliveryBoy);
      compare('Allowed OTP Override Roles', p.allowedOtpOverrideRoles, deliveryDraft.allowedOtpOverrideRoles);
      compare('Allowed OTP Override Users', p.allowedOtpOverrideUserIds, deliveryDraft.allowedOtpOverrideUserIds);
      compare('Delivery Boy Dispatch Shop Selection', p.deliveryBoyCanSelectDispatchShops, deliveryDraft.deliveryBoyCanSelectDispatchShops);
      compare('Live GPS Tracking Enabled', p.liveTrackingEnabled, deliveryDraft.liveTrackingEnabled);
      compare('Duty Tracking Start Hour (IST)', p.dutyStartHour, deliveryDraft.dutyStartHour);
      compare('Duty Tracking End Hour (IST)', p.dutyEndHour, deliveryDraft.dutyEndHour);
    } else if (mode === 'COLLECTION') {
      const p = { ...DEFAULT_COLLECTION_WF, ...(companySettings.collectionClosingSettings || {}) };
      compare('Who Can Collect Payments', p.whoCanCollectPayments, collectionDraft.whoCanCollectPayments);
      compare('UPI Proof Required', p.upiProofRequired, collectionDraft.upiProofRequired);
      compare('Bank Transfer Proof Required', p.bankTransferProofRequired, collectionDraft.bankTransferProofRequired);
      compare('Cheque Photo Required', p.chequePhotoRequired, collectionDraft.chequePhotoRequired);
      compare('Daily Cash Closing Mandatory', p.dailyCashClosingRequired, collectionDraft.dailyCashClosingRequired);
      compare('Biller Verification Mandatory', p.billerVerificationRequired, collectionDraft.billerVerificationRequired);
      compare('Reopen Closed Account Roles', p.reopenClosedAccountRoles, collectionDraft.reopenClosedAccountRoles);
    } else if (mode === 'SHOPKEEPER_CREDIT') {
      const p = { ...DEFAULT_SHOPKEEPER_CREDIT_WF, ...(companySettings.shopkeeperCreditPolicy || {}) };
      compare('Credit Facility Default Enabled', p.creditFacilityDefaultEnabled, creditDraft.creditFacilityDefaultEnabled);
      compare('Default Credit Days', p.defaultCreditDays, creditDraft.defaultCreditDays);
      compare('Show Payment Due Terms', p.showPaymentDueToShopkeeper, creditDraft.showPaymentDueToShopkeeper);
      compare('Auto-Hold On Overdue', p.autoHoldOnOverdue, creditDraft.autoHoldOnOverdue);
      compare('Cash-Only When Credit Held', p.allowCashOnlyWhenOnCreditHold, creditDraft.allowCashOnlyWhenOnCreditHold);
      compare('Payment Terms Note (HI)', p.creditTermsSummaryHi, creditDraft.creditTermsSummaryHi);
      compare('Payment Terms Note (EN)', p.creditTermsSummaryEn, creditDraft.creditTermsSummaryEn);
    }
    return out;
  };

  const openSaveConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setPendingDiffs(computeDiffs());
    setConfirmOpen(true);
  };

  const handleConfirmSave = async (reason: string) => {
    setSaving(true);
    const res = await saveWorkflowSettings({
      section: mode,
      reason,
      orderWorkflowSettings: mode === 'ORDER' ? orderDraft : undefined,
      billingPackingSettings: mode === 'PACKING' ? packingDraft : undefined,
      deliverySettings: mode === 'DELIVERY' ? deliveryDraft : undefined,
      collectionClosingSettings: mode === 'COLLECTION' ? collectionDraft : undefined,
      shopkeeperCreditPolicy: mode === 'SHOPKEEPER_CREDIT' ? creditDraft : undefined,
    });
    setSaving(false);
    setConfirmOpen(false);
    if (res.success) {
      setFeedback({
        type: 'ok',
        msg: 'सेटिंग्स सर्वर पर सेव होकर तत्काल लागू कर दी गईं और ऑडिट लॉग में दर्ज हुईं।',
      });
    } else {
      setFeedback({ type: 'err', msg: res.error || 'Failed to update settings' });
    }
  };

  const meta = {
    ORDER: {
      title: 'Order & Workflow Settings (ऑर्डर व अनुमोदन नियम)',
      subtitle: 'कौन ऑर्डर बना, बदल, लॉक या अनलॉक कर सकता है — पूर्ण वर्कफ़्लो नियंत्रण',
      icon: ShoppingCart,
      roles: ['Shopkeeper', 'Salesman', 'Biller', 'Admin'],
      modules: ['Orders', 'Order Edit & Unlock', 'Approvals'],
    },
    PACKING: {
      title: 'Billing & Packing Settings (पैकर व बिलिंग नियम)',
      subtitle: 'पैकर कार्यप्रणाली, Biller Self-Packing नियम व डिस्पैच सत्यापन',
      icon: Package,
      roles: ['Packer', 'Biller', 'Admin'],
      modules: ['Warehouse Packing', 'BUSY Billing', 'Dispatch'],
    },
    DELIVERY: {
      title: 'Delivery Settings (OTP, फोटो, साइन व पार्शियल डिलीवरी)',
      subtitle: 'डिलीवरी सत्यापन, OTP समय सीमा, विफलता कारण व रिशेड्यूल नियम',
      icon: Truck,
      roles: ['Delivery Boy', 'Biller', 'Shopkeeper'],
      modules: ['Delivery OTP', 'Proof Capture', 'Discrepancies'],
    },
    COLLECTION: {
      title: 'Collection & Cash Closing Settings (वसूली व डे-क्लोजिंग नियम)',
      subtitle: 'कलेक्शन अनुमति, कैश हैंडओवर सत्यापन व बंद खाता पुनः खोलने के अधिकार',
      icon: WalletCards,
      roles: ['Salesman', 'Delivery Boy', 'Biller', 'Admin'],
      modules: ['Payments', 'Cash Closing', 'BUSY Reconciliation'],
    },
    SHOPKEEPER_CREDIT: {
      title: 'Shopkeeper Visibility & Internal Credit Governance',
      subtitle: 'दुकानदार को क्रेडिट लिमिट हमेशा छिपी रहती है — आंतरिक क्रेडिट नियम केवल Admin/Biller हेतु',
      icon: CreditCard,
      roles: ['Admin', 'Authorized Biller', 'Shopkeeper'],
      modules: ['Shopkeeper Portal', 'Credit Hold Rules', 'BUSY Ledger Display'],
    },
  }[mode];

  const Icon = meta.icon;

  return (
    <form
      onSubmit={openSaveConfirm}
      className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 space-y-5 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--erp-border)] pb-3">
        <div>
          <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-2">
            <Icon className="w-4 h-4 text-[var(--erp-primary)]" />
            <span>{meta.title}</span>
          </h3>
          <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">{meta.subtitle}</p>
        </div>
        <button
          type="submit"
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[var(--erp-primary)] hover:opacity-90 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Save className="w-4 h-4" />
          <span>Review &amp; Save Changes</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border font-semibold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* 1. ORDER & WORKFLOW SETTINGS */}
      {mode === 'ORDER' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(
              [
                {
                  key: 'shopkeeperSelfOrderEnabled',
                  label: 'Shopkeeper Self-Order Enabled',
                  desc: 'दुकानदार पोर्टल से सीधे नया ऑर्डर दे सकते हैं',
                },
                {
                  key: 'salesmanOrderBookingEnabled',
                  label: 'Salesman Order Booking Enabled',
                  desc: 'फील्ड सेल्समैन शॉप विज़िट से ऑर्डर बुक कर सकते हैं',
                },
                {
                  key: 'billerOrderCreationEnabled',
                  label: 'Biller Order Creation Enabled',
                  desc: 'फोन व काउंटर ऑर्डर्स सीधे बिलर दर्ज कर सकते हैं',
                },
                {
                  key: 'autoLockWhenPackingStarts',
                  label: 'Lock Editing When Packing Starts',
                  desc: 'पैकिंग शुरू होते ही सामान्य बदलाव लॉक हो जाते हैं',
                },
                {
                  key: 'autoLockWhenBilled',
                  label: 'Lock Editing When BUSY Billed',
                  desc: 'BUSY बिल बनते ही ऑर्डर एडिट लॉक हो जाता है',
                },
                {
                  key: 'lockAfterDelivered',
                  label: 'Lock After Delivered',
                  desc: 'डिलीवरी पूर्ण होने के बाद केवल Admin अनलॉक कर सकते हैं',
                },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-start gap-2.5 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(orderDraft[item.key])}
                  onChange={(e) =>
                    setOrderDraft((p) => ({ ...p, [item.key]: e.target.checked }))
                  }
                  className="mt-0.5 w-4 h-4 rounded"
                />
                <div>
                  <div className="font-bold text-[var(--erp-text)]">{item.label}</div>
                  <div className="text-[11px] text-[var(--erp-muted)]">{item.desc}</div>
                </div>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Minimum Order Value (₹)</label>
              <input
                type="number"
                min={0}
                value={orderDraft.minOrderValue}
                onChange={(e) =>
                  setOrderDraft((p) => ({ ...p, minOrderValue: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Max Order Without Approval (₹)</label>
              <input
                type="number"
                min={0}
                value={orderDraft.maxOrderValueWithoutApproval}
                onChange={(e) =>
                  setOrderDraft((p) => ({
                    ...p,
                    maxOrderValueWithoutApproval: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
              <div className="font-bold text-[var(--erp-text)]">Who Can Create Orders</div>
              <div className="flex flex-wrap gap-2">
                {ORDER_CREATE_ROLES.map((r) => {
                  const active = orderDraft.whoCanCreateOrders.includes(r);
                  return (
                    <label
                      key={r}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                          : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-muted)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={active}
                        onChange={() =>
                          setOrderDraft((p) => ({
                            ...p,
                            whoCanCreateOrders: toggleRoleInList(p.whoCanCreateOrders, r),
                          }))
                        }
                      />
                      <span>{r}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
              <div className="font-bold text-[var(--erp-text)]">Who Can Edit Orders (Before Lock)</div>
              <div className="flex flex-wrap gap-2">
                {ORDER_EDIT_ROLES.map((r) => {
                  const active = orderDraft.whoCanEditBeforeLock.includes(r);
                  return (
                    <label
                      key={r}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                          : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-muted)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={active}
                        onChange={() =>
                          setOrderDraft((p) => ({
                            ...p,
                            whoCanEditBeforeLock: toggleRoleInList(p.whoCanEditBeforeLock, r),
                          }))
                        }
                      />
                      <span>{r}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
              <div className="font-bold text-[var(--erp-text)]">Who Can Approve Order Corrections</div>
              <div className="flex flex-wrap gap-2">
                {ORDER_CORRECTION_ROLES.map((r) => {
                  const active = orderDraft.whoCanApproveCorrections.includes(r);
                  return (
                    <label
                      key={r}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                          : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-muted)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={active}
                        onChange={() =>
                          setOrderDraft((p) => ({
                            ...p,
                            whoCanApproveCorrections: toggleRoleInList(p.whoCanApproveCorrections, r),
                          }))
                        }
                      />
                      <span>{r}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
              <div className="font-bold text-[var(--erp-text)]">Who Can Unlock Locked Orders</div>
              <div className="flex flex-wrap gap-2">
                {ORDER_UNLOCK_ROLES.map((r) => {
                  const active = orderDraft.whoCanUnlockOrders.includes(r);
                  return (
                    <label
                      key={r}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                          : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-muted)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={active}
                        onChange={() =>
                          setOrderDraft((p) => ({
                            ...p,
                            whoCanUnlockOrders: toggleRoleInList(p.whoCanUnlockOrders, r),
                          }))
                        }
                      />
                      <span>{r}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. BILLING & PACKING SETTINGS */}
      {mode === 'PACKING' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
              <label className="block font-bold">Packer Assignment &amp; Workflow Mode</label>
              <select
                value={packingDraft.packerMode}
                onChange={(e) => {
                  const nextMode = e.target.value as BillingPackingSettings['packerMode'];
                  setPackingDraft((p) => ({
                    ...p,
                    packerMode: nextMode,
                    selfPackingEnabled: nextMode === 'PACKER_ONLY' ? false : p.selfPackingEnabled,
                  }));
                }}
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] font-semibold"
              >
                <option value="PACKER_ONLY">Packer-Only Mode (No Biller Self-Packing)</option>
                <option value="HYBRID_SELF_PACK_ALLOWED">
                  Hybrid Warehouse + Biller Self-Packing Allowed (Recommended)
                </option>
                <option value="DIRECT_BILLING_ONLY">Direct Billing Only</option>
              </select>
              <p className="text-[11px] text-[var(--erp-muted)]">
                जब ऑर्डर पैकर द्वारा पहले ही पैक हो चुका हो, तब Self-Packing विकल्प हमेशा छिपा रहेगा।
              </p>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
              <label className="block font-bold">
                Self-Packing Allowed Specific Billers (खाली = सभी अनुमत बिलर)
              </label>
              <div className="flex flex-wrap gap-2">
                {billers.map((b) => {
                  const selected = packingDraft.allowedSelfPackingBillerIds.includes(b.id);
                  return (
                    <label
                      key={b.id}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                          : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-muted)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={selected}
                        onChange={() =>
                          setPackingDraft((p) => ({
                            ...p,
                            allowedSelfPackingBillerIds: toggleRoleInList(
                              p.allowedSelfPackingBillerIds,
                              b.id
                            ),
                          }))
                        }
                      />
                      <span>{b.name}</span>
                    </label>
                  );
                })}
                {billers.length === 0 && (
                  <span className="text-[11px] text-[var(--erp-muted)]">No billers found</span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(
              [
                {
                  key: 'selfPackingEnabled',
                  label: 'Allow Biller Self-Packing Globally',
                  desc: 'बंद होने पर बिलर डेस्क से Option B: Direct Self-Pack हट जाएगा',
                },
                {
                  key: 'mandatoryPackingVerificationBeforeDispatch',
                  label: 'Mandatory Packing Verification Before Dispatch',
                  desc: 'डिलीवरी असाइनमेंट से पूर्व पैकिंग सत्यापन अनिवार्य',
                },
                {
                  key: 'packingPhotoRequired',
                  label: 'Packing Photo Mandatory',
                  desc: 'पैकिंग पूर्ण करते समय पैकेट फोटो अनिवार्य हो',
                },
                {
                  key: 'billerCanReopenPacking',
                  label: 'Biller Can Reopen Packing for Correction',
                  desc: 'त्रुटि पाए जाने पर बिलर पैकिंग पुनः खोल सकता है',
                },
                {
                  key: 'requireNagCount',
                  label: 'Require Nag / Cartoon Count',
                  desc: 'पैकिंग पूर्ण करने के लिए नग गिनती दर्ज करना आवश्यक',
                },
                {
                  key: 'requireBusyInvoiceBeforeDelivery',
                  label: 'BUSY Invoice Mandatory Before Dispatch',
                  desc: 'डिस्पैच व डिलीवरी असाइनमेंट से पहले BUSY बिल नं. आवश्यक',
                },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-start gap-2.5 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(packingDraft[item.key])}
                  disabled={
                    item.key === 'selfPackingEnabled' && packingDraft.packerMode === 'PACKER_ONLY'
                  }
                  onChange={(e) =>
                    setPackingDraft((p) => ({ ...p, [item.key]: e.target.checked }))
                  }
                  className="mt-0.5 w-4 h-4 rounded"
                />
                <div>
                  <div className="font-bold text-[var(--erp-text)]">{item.label}</div>
                  <div className="text-[11px] text-[var(--erp-muted)]">{item.desc}</div>
                </div>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* 3. DELIVERY SETTINGS */}
      {mode === 'DELIVERY' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold mb-1">OTP Expiry (Minutes)</label>
              <input
                type="number"
                min={1}
                max={240}
                value={deliveryDraft.otpExpiryMinutes}
                onChange={(e) =>
                  setDeliveryDraft((p) => ({ ...p, otpExpiryMinutes: Number(e.target.value) || 5 }))
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">OTP Max Retry Limit</label>
              <input
                type="number"
                min={1}
                max={15}
                value={deliveryDraft.otpRetryLimit}
                onChange={(e) =>
                  setDeliveryDraft((p) => ({ ...p, otpRetryLimit: Number(e.target.value) || 5 }))
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Resend Cooldown (Sec)</label>
              <input
                type="number"
                min={10}
                max={300}
                value={deliveryDraft.otpResendCooldownSeconds}
                onChange={(e) =>
                  setDeliveryDraft((p) => ({
                    ...p,
                    otpResendCooldownSeconds: Number(e.target.value) || 60,
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(
              [
                { key: 'photoProofRule', label: 'Photo Proof Rule' },
                { key: 'signatureRule', label: 'Customer Signature Rule' },
                { key: 'receiverNameRule', label: 'Receiver Name Rule' },
                { key: 'gpsRule', label: 'GPS Check Rule' },
              ] as const
            ).map((sel) => (
              <div key={sel.key}>
                <label className="block font-bold mb-1">{sel.label}</label>
                <select
                  value={deliveryDraft[sel.key]}
                  onChange={(e) =>
                    setDeliveryDraft((p) => ({
                      ...p,
                      [sel.key]: e.target.value as 'MANDATORY' | 'OPTIONAL' | 'DISABLED',
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-semibold"
                >
                  <option value="MANDATORY">Mandatory (अनिवार्य)</option>
                  <option value="OPTIONAL">Optional (वैकल्पिक)</option>
                  <option value="DISABLED">Disabled</option>
                </select>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(
              [
                { key: 'otpEnabled', label: 'Delivery OTP Verification Enabled' },
                { key: 'partialDeliveryAllowed', label: 'Allow Partial / Disputed Delivery' },
                { key: 'rescheduleRequiresApproval', label: 'Reschedule Requires Biller Approval' },
                { key: 'cashCollectionOnDeliveryAllowed', label: 'Allow Cash Collection on Delivery' },
                { key: 'allowEmergencyOtpOverrideByDeliveryBoy', label: 'Allow Emergency OTP Override (Signature + Photo)' },
                { key: 'deliveryBoyCanSelectDispatchShops', label: 'Allow Delivery Boy Dispatch Shop Selection (Biller Approval)' },
                { key: 'liveTrackingEnabled', label: 'Enable Live Field GPS Tracking (Consent + Duty ON)' },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center gap-2 cursor-pointer font-bold"
              >
                <input
                  type="checkbox"
                  checked={Boolean(deliveryDraft[item.key])}
                  onChange={(e) =>
                    setDeliveryDraft((p) => ({ ...p, [item.key]: e.target.checked }))
                  }
                  className="w-4 h-4 rounded"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
            <div>
              <label className="block font-bold mb-1">Live GPS Duty Start Hour (IST 0–23)</label>
              <input
                type="number"
                min={0}
                max={23}
                value={deliveryDraft.dutyStartHour ?? 8}
                onChange={(e) =>
                  setDeliveryDraft((p) => ({
                    ...p,
                    dutyStartHour: Math.max(0, Math.min(23, Number(e.target.value) || 0)),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Live GPS Duty End Hour (IST 1–23)</label>
              <input
                type="number"
                min={1}
                max={23}
                value={deliveryDraft.dutyEndHour ?? 21}
                onChange={(e) =>
                  setDeliveryDraft((p) => ({
                    ...p,
                    dutyEndHour: Math.max(1, Math.min(23, Number(e.target.value) || 21)),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[var(--erp-border)]">
            <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
              <label className="block font-bold">OTP Override Allowed Roles (आपात OTP बाईपास अधिकार)</label>
              <div className="flex flex-wrap gap-2">
                {(['ADMIN', 'SUPER_ADMIN', 'BILLER', 'DELIVERY_BOY'] as const).map((r) => {
                  const list = deliveryDraft.allowedOtpOverrideRoles || [];
                  const active = list.includes(r);
                  return (
                    <label
                      key={r}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                          : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-muted)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={active}
                        onChange={() =>
                          setDeliveryDraft((p) => ({
                            ...p,
                            allowedOtpOverrideRoles: toggleRoleInList(p.allowedOtpOverrideRoles || [], r),
                          }))
                        }
                      />
                      <span>{r}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
              <label className="block font-bold">
                OTP Override Specific Staff (खाली = चुनी गई भूमिका के सभी स्टाफ)
              </label>
              <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto">
                {users
                  .filter((u) => ['ADMIN', 'SUPER_ADMIN', 'BILLER', 'DELIVERY_BOY'].includes(u.role))
                  .map((u) => {
                    const list = deliveryDraft.allowedOtpOverrideUserIds || [];
                    const selected = list.includes(u.id);
                    return (
                      <label
                        key={u.id}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          selected
                            ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                            : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-muted)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={selected}
                          onChange={() =>
                            setDeliveryDraft((p) => ({
                              ...p,
                              allowedOtpOverrideUserIds: toggleRoleInList(p.allowedOtpOverrideUserIds || [], u.id),
                            }))
                          }
                        />
                        <span>{u.name} ({u.role})</span>
                      </label>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. COLLECTION & CASH CLOSING SETTINGS */}
      {mode === 'COLLECTION' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(
              [
                { key: 'upiProofRequired', label: 'UPI Reference / Proof Mandatory' },
                { key: 'bankTransferProofRequired', label: 'Bank Transfer / NEFT Proof Mandatory' },
                { key: 'chequePhotoRequired', label: 'Cheque Photo Upload Mandatory' },
                { key: 'dailyCashClosingRequired', label: 'End-of-Day Cash Closing Mandatory' },
                { key: 'billerVerificationRequired', label: 'Biller Handover Verification Mandatory' },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center gap-2 cursor-pointer font-bold"
              >
                <input
                  type="checkbox"
                  checked={Boolean(collectionDraft[item.key])}
                  onChange={(e) =>
                    setCollectionDraft((p) => ({ ...p, [item.key]: e.target.checked }))
                  }
                  className="w-4 h-4 rounded"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
              <label className="block font-bold">Who Can Collect Payments</label>
              <div className="flex flex-wrap gap-2">
                {COLLECTION_COLLECT_ROLES.map((r) => {
                  const active = collectionDraft.whoCanCollectPayments.includes(r);
                  return (
                    <label
                      key={r}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                          : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-muted)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={active}
                        onChange={() =>
                          setCollectionDraft((p) => ({
                            ...p,
                            whoCanCollectPayments: toggleRoleInList(p.whoCanCollectPayments, r),
                          }))
                        }
                      />
                      <span>{r}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
              <label className="block font-bold">Who Can Reopen Closed Daily Accounts</label>
              <div className="flex flex-wrap gap-2">
                {REOPEN_ACCOUNT_ROLES.map((r) => {
                  const active = collectionDraft.reopenClosedAccountRoles.includes(r);
                  return (
                    <label
                      key={r}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                          : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-muted)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={active}
                        onChange={() =>
                          setCollectionDraft((p) => ({
                            ...p,
                            reopenClosedAccountRoles: toggleRoleInList(
                              p.reopenClosedAccountRoles,
                              r
                            ),
                          }))
                        }
                      />
                      <span>{r}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. SHOPKEEPER & INTERNAL CREDIT SETTINGS */}
      {mode === 'SHOPKEEPER_CREDIT' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 font-semibold">
            सुरक्षा नियम: दुकानदार (Shopkeeper) पोर्टल व API से आंतरिक क्रेडिट लिमिट, उपलब्ध क्रेडिट व क्रेडिट उपयोग हमेशा छिपा रहता है।
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(
              [
                {
                  key: 'creditFacilityDefaultEnabled',
                  label: 'Credit Facility Default Enabled',
                  desc: 'नए स्वीकृत खातों के लिए डिफ़ॉल्ट क्रेडिट सुविधा',
                },
                {
                  key: 'showPaymentDueToShopkeeper',
                  label: 'Show Payment Due Days to Shopkeeper',
                  desc: 'बंद करने पर दुकानदार को केवल Payment Mode व BUSY Due दिखेगा',
                },
                {
                  key: 'showOpeningBalanceToShopkeeper',
                  label: 'Show Opening Balance to Shopkeeper',
                  desc: 'चालू करने पर दुकानदार पोर्टल पर भी Opening Balance दिखेगा',
                },
                {
                  key: 'autoHoldOnOverdue',
                  label: 'Auto Credit Hold on Overdue',
                  desc: 'निर्धारित दिनों से अधिक बकाया होने पर स्वतः क्रेडिट होल्ड',
                },
                {
                  key: 'allowCashOnlyWhenOnCreditHold',
                  label: 'Allow Cash / Prepaid on Credit Hold',
                  desc: 'क्रेडिट होल्ड पर नकद / प्रीपेड ऑर्डर स्वीकार करें',
                },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-start gap-2.5 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(creditDraft[item.key])}
                  onChange={(e) =>
                    setCreditDraft((p) => ({ ...p, [item.key]: e.target.checked }))
                  }
                  className="mt-0.5 w-4 h-4 rounded"
                />
                <div>
                  <div className="font-bold text-[var(--erp-text)]">{item.label}</div>
                  <div className="text-[11px] text-[var(--erp-muted)]">{item.desc}</div>
                </div>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold mb-1">Default Credit Days</label>
              <input
                type="number"
                min={0}
                value={creditDraft.defaultCreditDays}
                onChange={(e) =>
                  setCreditDraft((p) => ({
                    ...p,
                    defaultCreditDays: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Shopkeeper Payment Note (Hindi)</label>
              <input
                type="text"
                value={creditDraft.creditTermsSummaryHi || ''}
                onChange={(e) =>
                  setCreditDraft((p) => ({ ...p, creditTermsSummaryHi: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Shopkeeper Payment Note (English)</label>
              <input
                type="text"
                value={creditDraft.creditTermsSummaryEn || ''}
                onChange={(e) =>
                  setCreditDraft((p) => ({ ...p, creditTermsSummaryEn: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
              />
            </div>
          </div>
        </div>
      )}

      <AdminChangeConfirmModal
        isOpen={confirmOpen}
        title={`Confirm ${meta.title}`}
        subtitle="System Configuration Change (Type 2 Governance)"
        diffs={pendingDiffs}
        affectedRoles={meta.roles}
        affectedModules={meta.modules}
        busy={saving}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirmSave}
      />
    </form>
  );
};
