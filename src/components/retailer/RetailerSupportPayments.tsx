import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  MessageSquare,
  Star,
  RotateCcw,
  Plus,
  Send,
  Sparkles,
  Phone,
  MapPin,
  ShieldCheck,
  Clock,
  Globe,
  ExternalLink,
  ShoppingBag,
  QrCode,
  Smartphone,
  Landmark,
  RefreshCw,
  ArrowLeft,
  XCircle,
  Loader2,
} from 'lucide-react';
import {
  Retailer,
  Order,
  PaymentCollection,
  PromoScheme,
  ComplaintEntry,
  ComplaintCategory,
  ReturnEntry,
  CompanySettings,
  ShopkeeperOutstandingSummary,
} from '../../types';
import { useApp } from '../../context/AppContext';
import { PaymentReceiptModal } from '../common/PaymentReceiptModal';
import { t, tx } from '../../utils/i18n';

type CheckoutStep = 'AMOUNT_ENTRY' | 'METHOD_SELECT' | 'QR_ACTIVE' | 'STATUS_POLLING';
type UpiAppChoice = 'PHONEPE' | 'GPAY' | 'PAYTM' | 'BHIM' | 'OTHER';

interface ActiveGatewaySession {
  paymentId: string;
  gatewayOrderId: string;
  receiptNumber: string;
  amount: number;
  channel: 'DYNAMIC_QR' | 'UPI_INTENT' | 'CARD' | 'NETBANKING';
  targetApp?: string;
  merchantName: string;
  provider?: string;
  mode?: 'TEST' | 'LIVE';
  qrImageUrl?: string;
  qrPayload?: string;
  intentUrl?: string;
  redirectUrl?: string;
  expiresAt?: string;
}

type PaymentResultState =
  | null
  | {
      state: 'PENDING' | 'FAILED' | 'EXPIRED' | 'SUCCESS_UNDER_VERIFICATION';
      paymentId?: string;
      receiptNumber?: string;
      gatewayOrderId?: string;
      reason?: string;
      payment?: PaymentCollection;
    };

export const RetailerPaymentsView: React.FC<{
  retailer: Retailer;
  orders: Order[];
  payments: PaymentCollection[];
  isHindi: boolean;
  onOpenContact?: () => void;
}> = ({ retailer, payments, isHindi, onOpenContact }) => {
  const lang = isHindi ? 'hi' : 'en';
  const {
    language,
    fetchRetailerOutstandingSummary,
    initiateShopkeeperGatewayPayment,
    refreshShopkeeperGatewayQr,
    checkShopkeeperGatewayStatus,
    effectiveProductVisibility,
    companySettings,
    shopkeeperRestrictions,
    outstandingSummary: contextSummary,
  } = useApp();
  const activeLang = language || lang;

  const [summaryData, setSummaryData] = useState<{
    hidden: boolean;
    summary: ShopkeeperOutstandingSummary;
  } | null>(null);

  const loadSummary = useCallback(async () => {
    const res = await fetchRetailerOutstandingSummary(retailer.id);
    if (res) setSummaryData(res);
  }, [fetchRetailerOutstandingSummary, retailer.id]);

  useEffect(() => {
    let active = true;
    void fetchRetailerOutstandingSummary(retailer.id).then((res) => {
      if (active && res) setSummaryData(res);
    });
    return () => {
      active = false;
    };
  }, [fetchRetailerOutstandingSummary, retailer.id]);

  const effectiveSummary = summaryData?.summary || contextSummary;
  const outstandingHidden =
    summaryData?.hidden ?? (companySettings.shopkeeperCreditPolicy?.showPaymentDueToShopkeeper === false);
  const showPaymentAmount =
    !outstandingHidden && (effectiveProductVisibility?.defaultFlags?.showPaymentAmount ?? true);

  const currentOutstanding = Math.max(0, Number(effectiveSummary?.currentOutstanding ?? retailer.currentDue ?? 0));
  const pendingVerificationAmount = Math.max(0, Number(effectiveSummary?.pendingVerificationAmount ?? 0));
  const allowAdvancePayment = Boolean(effectiveSummary?.allowAdvancePayment ?? retailer.allowAdvancePayment);
  const gatewayConfigured = Boolean(effectiveSummary?.gatewayConfigured);
  const lastUpdatedAt = effectiveSummary?.lastUpdatedAt || retailer.busyOutstandingUpdatedAt;

  const showOpeningBalance =
    Boolean(companySettings.shopkeeperCreditPolicy?.showOpeningBalanceToShopkeeper) &&
    showPaymentAmount &&
    typeof retailer.openingBalance === 'number' &&
    retailer.openingBalance > 0;

  const todayStr = new Date().toISOString().slice(0, 10);
  const paymentRestriction = useMemo(
    () =>
      shopkeeperRestrictions.find(
        (r) =>
          r.retailerId === retailer.id &&
          r.isActive &&
          (!r.expiryDate || r.expiryDate >= todayStr) &&
          (r.rightKey === 'ONLINE_PAYMENT' || r.rightKey === 'ACCOUNT_RESTRICTED')
      ),
    [shopkeeperRestrictions, retailer.id, todayStr]
  );

  // Payment Amount & Checkout Flow State
  const [amountInput, setAmountInput] = useState('');
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [step, setStep] = useState<CheckoutStep>('AMOUNT_ENTRY');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveGatewaySession | null>(null);
  const [statusResult, setStatusResult] = useState<PaymentResultState>(null);
  const [countdownSec, setCountdownSec] = useState<number>(0);
  const [receiptPayment, setReceiptPayment] = useState<PaymentCollection | null>(null);
  const pollingRef = useRef<number | null>(null);

  const parsedAmount = useMemo(() => {
    const cleaned = amountInput.replace(/[^\d.]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? Number(n.toFixed(2)) : 0;
  }, [amountInput]);

  // Live QR countdown timer
  useEffect(() => {
    if (!activeSession?.expiresAt || step !== 'QR_ACTIVE') {
      setCountdownSec(0);
      return;
    }
    const updateRemaining = () => {
      const diffMs = Date.parse(activeSession.expiresAt || '') - Date.now();
      setCountdownSec(Math.max(0, Math.ceil(diffMs / 1000)));
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [activeSession?.expiresAt, step]);

  const stopPolling = useCallback(() => {
    if (pollingRef.current !== null) {
      window.clearInterval(pollingRef.current);
      pollingRef.current = null;
    }
  }, []);

  const runStatusCheck = useCallback(
    async (paymentId: string) => {
      const res = await checkShopkeeperGatewayStatus(paymentId);
      if (res.state === 'SUCCESS_UNDER_VERIFICATION') {
        stopPolling();
        setStatusResult({
          state: 'SUCCESS_UNDER_VERIFICATION',
          paymentId: res.paymentId || paymentId,
          receiptNumber: res.receiptNumber || activeSession?.receiptNumber,
          gatewayOrderId: res.gatewayOrderId || activeSession?.gatewayOrderId,
          payment: res.payment,
        });
        setStep('STATUS_POLLING');
        await loadSummary();
        return;
      }
      if (res.state === 'FAILED') {
        stopPolling();
        setStatusResult({
          state: 'FAILED',
          paymentId: res.paymentId || paymentId,
          receiptNumber: res.receiptNumber || activeSession?.receiptNumber,
          gatewayOrderId: res.gatewayOrderId || activeSession?.gatewayOrderId,
          reason: res.reason,
          payment: res.payment,
        });
        setStep('STATUS_POLLING');
        return;
      }
      if (res.state === 'EXPIRED') {
        stopPolling();
        setStatusResult({
          state: 'EXPIRED',
          paymentId: res.paymentId || paymentId,
          receiptNumber: res.receiptNumber || activeSession?.receiptNumber,
          gatewayOrderId: res.gatewayOrderId || activeSession?.gatewayOrderId,
          reason: t(activeLang, 'pay.qrExpired'),
        });
        if (step === 'QR_ACTIVE') {
          setCountdownSec(0);
        } else {
          setStep('STATUS_POLLING');
        }
        return;
      }
      setStatusResult((prev) => ({
        state: 'PENDING',
        paymentId: res.paymentId || paymentId,
        receiptNumber: res.receiptNumber || prev?.receiptNumber || activeSession?.receiptNumber,
        gatewayOrderId: res.gatewayOrderId || prev?.gatewayOrderId || activeSession?.gatewayOrderId,
      }));
    },
    [
      checkShopkeeperGatewayStatus,
      stopPolling,
      activeSession?.receiptNumber,
      activeSession?.gatewayOrderId,
      loadSummary,
      activeLang,
      step,
    ]
  );

  // Automatic status polling while waiting for QR scan or UPI/PG confirmation
  useEffect(() => {
    stopPolling();
    const shouldPoll =
      Boolean(activeSession?.paymentId) &&
      (step === 'QR_ACTIVE' || (step === 'STATUS_POLLING' && statusResult?.state === 'PENDING'));

    if (!shouldPoll || !activeSession?.paymentId) return undefined;

    pollingRef.current = window.setInterval(() => {
      void runStatusCheck(activeSession.paymentId);
    }, 4000);

    return () => stopPolling();
  }, [activeSession?.paymentId, step, statusResult?.state, runStatusCheck, stopPolling]);

  const validateEnteredAmount = (val: number): string | null => {
    if (!Number.isFinite(val) || val <= 0) {
      return t(activeLang, 'pay.errInvalidAmount');
    }
    if (!allowAdvancePayment) {
      if (currentOutstanding <= 0) {
        return t(activeLang, 'pay.errZeroOutstanding');
      }
      if (val > currentOutstanding + 0.01) {
        return `${t(activeLang, 'pay.errExceedsOutstanding')} (₹${currentOutstanding.toLocaleString('en-IN')})`;
      }
    }
    return null;
  };

  const handlePayNowContinue = (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentRestriction) return;
    const err = validateEnteredAmount(parsedAmount);
    if (err) {
      setErrMsg(err);
      return;
    }
    setErrMsg(null);
    setStatusResult(null);
    setStep('METHOD_SELECT');
  };

  const handleLaunchMethod = async (
    channel: 'DYNAMIC_QR' | 'UPI_INTENT' | 'CARD' | 'NETBANKING',
    targetApp?: UpiAppChoice
  ) => {
    if (paymentRestriction) return;
    const err = validateEnteredAmount(parsedAmount);
    if (err) {
      setErrMsg(err);
      setStep('AMOUNT_ENTRY');
      return;
    }
    setErrMsg(null);
    setBusyAction(targetApp || channel);
    try {
      const res = await initiateShopkeeperGatewayPayment({
        retailerId: retailer.id,
        amount: parsedAmount,
        channel,
        targetApp,
      });

      if (!res.success || !res.paymentId) {
        setErrMsg(
          res.gatewayConfigured === false
            ? t(activeLang, 'pay.gatewayNotConfigured')
            : res.error || tx(activeLang, 'Could not initiate PhonePe payment session.', 'PhonePe भुगतान सत्र प्रारंभ नहीं हो सका।')
        );
        return;
      }

      const session: ActiveGatewaySession = {
        paymentId: res.paymentId,
        gatewayOrderId: res.gatewayOrderId || '',
        receiptNumber: res.receiptNumber || '',
        amount: res.amount || parsedAmount,
        channel: res.channel || channel,
        targetApp: res.targetApp || targetApp,
        merchantName: res.merchantName || companySettings.companyName || 'Monika Industries',
        provider: res.provider,
        mode: res.mode,
        qrImageUrl: res.qrImageUrl,
        qrPayload: res.qrPayload,
        intentUrl: res.intentUrl,
        redirectUrl: res.redirectUrl,
        expiresAt: res.expiresAt,
      };
      setActiveSession(session);
      setStatusResult({
        state: 'PENDING',
        paymentId: session.paymentId,
        receiptNumber: session.receiptNumber,
        gatewayOrderId: session.gatewayOrderId,
      });

      if (channel === 'DYNAMIC_QR') {
        setStep('QR_ACTIVE');
      } else {
        setStep('STATUS_POLLING');
        const launchHref = session.intentUrl || session.redirectUrl;
        if (launchHref) {
          const anchor = document.createElement('a');
          anchor.href = launchHref;
          if (
            !launchHref.startsWith('upi://') &&
            !launchHref.startsWith('phonepe://') &&
            !launchHref.startsWith('tez://') &&
            !launchHref.startsWith('paytmmp://')
          ) {
            anchor.target = '_blank';
            anchor.rel = 'noopener noreferrer';
          }
          document.body.appendChild(anchor);
          anchor.click();
          anchor.remove();
        }
      }
      await loadSummary();
    } finally {
      setBusyAction(null);
    }
  };

  const handleRefreshQr = async () => {
    if (!activeSession || busyAction) return;
    setBusyAction('REFRESH_QR');
    setErrMsg(null);
    try {
      const res = await refreshShopkeeperGatewayQr({
        retailerId: retailer.id,
        amount: activeSession.amount,
        previousPaymentId: activeSession.paymentId,
      });
      if (!res.success || !res.paymentId) {
        setErrMsg(res.error || tx(activeLang, 'Could not refresh Dynamic QR.', 'डायनामिक QR रीफ़्रेश नहीं हो सका।'));
        return;
      }
      const nextSession: ActiveGatewaySession = {
        paymentId: res.paymentId,
        gatewayOrderId: res.gatewayOrderId || '',
        receiptNumber: res.receiptNumber || '',
        amount: res.amount || activeSession.amount,
        channel: 'DYNAMIC_QR',
        merchantName: res.merchantName || companySettings.companyName || 'Monika Industries',
        provider: res.provider,
        mode: res.mode,
        qrImageUrl: res.qrImageUrl,
        qrPayload: res.qrPayload,
        expiresAt: res.expiresAt,
      };
      setActiveSession(nextSession);
      setStatusResult({
        state: 'PENDING',
        paymentId: nextSession.paymentId,
        receiptNumber: nextSession.receiptNumber,
        gatewayOrderId: nextSession.gatewayOrderId,
      });
      setStep('QR_ACTIVE');
    } finally {
      setBusyAction(null);
    }
  };

  const resetCheckout = () => {
    stopPolling();
    setStep('AMOUNT_ENTRY');
    setActiveSession(null);
    setStatusResult(null);
    setErrMsg(null);
  };

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const quickChips = [
    {
      id: 'FULL',
      label: t(activeLang, 'pay.quickFullOutstanding'),
      amount: currentOutstanding,
      disabled: currentOutstanding <= 0,
    },
    { id: '500', label: '₹500', amount: 500, disabled: !allowAdvancePayment && currentOutstanding < 500 },
    { id: '1000', label: '₹1,000', amount: 1000, disabled: !allowAdvancePayment && currentOutstanding < 1000 },
    { id: '5000', label: '₹5,000', amount: 5000, disabled: !allowAdvancePayment && currentOutstanding < 5000 },
  ];

  const upiApps: Array<{ id: UpiAppChoice; label: string; accent: string }> = [
    { id: 'PHONEPE', label: 'PhonePe', accent: 'border-purple-500/40 hover:border-purple-500' },
    { id: 'GPAY', label: 'Google Pay', accent: 'border-sky-500/40 hover:border-sky-500' },
    { id: 'PAYTM', label: 'Paytm', accent: 'border-cyan-500/40 hover:border-cyan-500' },
    { id: 'BHIM', label: 'BHIM', accent: 'border-orange-500/40 hover:border-orange-500' },
    { id: 'OTHER', label: tx(activeLang, 'Other UPI Apps', 'अन्य UPI ऐप'), accent: 'border-teal-500/40 hover:border-teal-500' },
  ];

  return (
    <div className="space-y-5">
      {paymentRestriction && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-bold text-sm text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
              <span>{t(activeLang, 'pay.disabledNotice')}</span>
            </div>
            <p className="font-semibold">
              {tx(activeLang, 'Reason:', 'कारण:')} {paymentRestriction.reason}
              {paymentRestriction.expiryDate ? ` · ${t(activeLang, 'shop.validTill')}: ${paymentRestriction.expiryDate}` : ''}
            </p>
          </div>
          {onOpenContact && (
            <button
              type="button"
              onClick={onOpenContact}
              className="px-3.5 py-2 rounded-lg bg-[#142B3B] text-white font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>{t(activeLang, 'common.contactUs')}</span>
            </button>
          )}
        </div>
      )}

      {/* Prominent Top Current Outstanding Banner */}
      <div className="mi-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 border-l-red-600 dark:border-l-red-500">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--erp-muted)]">
              {t(activeLang, 'pay.currentOutstandingLabel')}
            </span>
            {allowAdvancePayment && (
              <span className="px-2 py-0.5 rounded bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                {t(activeLang, 'pay.advanceAllowedBadge')}
              </span>
            )}
          </div>

          {outstandingHidden ? (
            <div className="text-base font-bold text-[var(--erp-muted)]">
              {t(activeLang, 'shop.outstandingHidden')}
            </div>
          ) : currentOutstanding > 0 ? (
            <div className="font-mono text-3xl sm:text-4xl font-extrabold text-red-600 dark:text-red-400 tabular-nums tracking-tight">
              ₹{currentOutstanding.toLocaleString('en-IN')}
            </div>
          ) : (
            <div className="font-mono text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
              ₹0 · {t(activeLang, 'shop.allDuesCleared')}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--erp-muted)]">
            <span>
              {retailer.shopName} ({retailer.village})
            </span>
            {lastUpdatedAt && (
              <span className="tabular-nums">
                {t(activeLang, 'common.lastUpdated')}: {new Date(lastUpdatedAt).toLocaleString('en-IN')}
              </span>
            )}
            {showPaymentAmount && pendingVerificationAmount > 0 && (
              <span className="font-semibold text-amber-700 dark:text-amber-300">
                {t(activeLang, 'shop.underVerification')}: ₹{pendingVerificationAmount.toLocaleString('en-IN')}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col items-start sm:items-end gap-1.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#0F8C84] dark:text-[#7EE6DE]">
            <ShieldCheck className="w-4 h-4" />
            <span>{gatewayConfigured ? 'PhonePe Business Gateway' : tx(activeLang, 'Gateway Status', 'गेटवे स्थिति')}</span>
          </span>
          {showOpeningBalance && (
            <span className="text-[11px] text-[var(--erp-muted)] font-mono">
              {t(activeLang, 'shop.openingBalance')}: ₹{retailer.openingBalance?.toLocaleString('en-IN')} (
              {retailer.openingBalanceType === 'CREDIT' ? 'CR' : 'DR'})
            </span>
          )}
        </div>
      </div>

      {/* Main Layout: PAY AMOUNT / Gateway Selection + Payment History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 mi-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-3">
            <div>
              <h3 className="text-base font-bold text-[var(--erp-text)] flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#13A89E]" />
                <span>{t(activeLang, 'pay.methodTitle')}</span>
              </h3>
              <p className="text-xs text-[var(--erp-muted)] mt-0.5">
                {t(activeLang, 'pay.centreSubtitle')}
              </p>
            </div>
            {step !== 'AMOUNT_ENTRY' && (
              <button
                type="button"
                onClick={resetCheckout}
                className="mi-btn-outline px-2.5 py-1.5 text-[11px] inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{tx(activeLang, 'Change Amount', 'राशि बदलें')}</span>
              </button>
            )}
          </div>

          {errMsg && (
            <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errMsg}</span>
            </div>
          )}

          {/* STEP 1: PAY AMOUNT ENTRY */}
          {step === 'AMOUNT_ENTRY' && (
            <form onSubmit={handlePayNowContinue} className="space-y-4 text-xs">
              <div>
                <label htmlFor="mi-pay-amount-input" className="block font-bold text-[var(--erp-text)] mb-1.5">
                  {t(activeLang, 'pay.enterAmountLabel')}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xl font-extrabold text-[var(--erp-muted)] font-mono">
                    ₹
                  </span>
                  <input
                    id="mi-pay-amount-input"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    max={!allowAdvancePayment && currentOutstanding > 0 ? currentOutstanding : undefined}
                    step="0.01"
                    required
                    disabled={Boolean(paymentRestriction)}
                    value={amountInput}
                    onChange={(e) => {
                      setAmountInput(e.target.value);
                      setErrMsg(null);
                    }}
                    placeholder={t(activeLang, 'pay.enterAmountPlaceholder')}
                    className="mi-input w-full pl-9 pr-4 py-3 text-xl font-mono font-extrabold tabular-nums"
                  />
                </div>
                {!allowAdvancePayment && (
                  <p className="text-[11px] text-[var(--erp-muted)] mt-1.5">
                    {t(activeLang, 'pay.cappedNotice')}
                  </p>
                )}
              </div>

              {/* Quick Amount Suggestion Chips */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-[var(--erp-muted)]">
                  {tx(activeLang, 'Quick Amount Suggestions', 'त्वरित राशि विकल्प')}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {quickChips.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      disabled={Boolean(paymentRestriction) || chip.disabled}
                      onClick={() => {
                        setAmountInput(String(Number(chip.amount.toFixed(2))));
                        setErrMsg(null);
                      }}
                      className={`py-2 px-2.5 rounded-xl border text-center font-bold font-mono tabular-nums transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        parsedAmount === chip.amount && parsedAmount > 0
                          ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white border-transparent'
                          : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border-[var(--erp-border)] hover:border-[#13A89E]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={Boolean(paymentRestriction) || (!allowAdvancePayment && currentOutstanding <= 0)}
                className="mi-btn-primary w-full py-3 text-sm font-bold disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <CreditCard className="w-4 h-4" />
                <span>{t(activeLang, 'shop.payNow')}</span>
              </button>
            </form>
          )}

          {/* STEP 2: GATEWAY PAYMENT METHOD SELECTION */}
          {step === 'METHOD_SELECT' && (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-[var(--erp-muted)]">{t(activeLang, 'pay.payingAmount')}</div>
                  <div className="font-mono text-2xl font-extrabold text-[var(--erp-text)] tabular-nums">
                    ₹{parsedAmount.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-[var(--erp-muted)]">{t(activeLang, 'pay.receiverLabel')}</div>
                  <div className="font-bold text-[#0F8C84] dark:text-[#7EE6DE]">
                    {companySettings.companyName || 'Monika Industries'}
                  </div>
                </div>
              </div>

              {!gatewayConfigured ? (
                <div className="p-4 rounded-xl bg-amber-500/12 border border-amber-500/35 text-amber-800 dark:text-amber-200 space-y-2">
                  <div className="flex items-start gap-2 font-bold">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{t(activeLang, 'pay.gatewayNotConfigured')}</span>
                  </div>
                  {onOpenContact && (
                    <button
                      type="button"
                      onClick={onOpenContact}
                      className="mi-btn-secondary px-3 py-1.5 text-xs mt-1"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{t(activeLang, 'common.contactUs')}</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3.5">
                  <h4 className="font-bold text-sm text-[var(--erp-text)]">
                    {t(activeLang, 'pay.selectMethodTitle')}
                  </h4>

                  {/* A. SCAN DYNAMIC UPI QR CODE */}
                  <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2.5">
                    <div>
                      <div className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-1.5">
                        <QrCode className="w-4 h-4 text-[#13A89E]" />
                        <span>{t(activeLang, 'pay.scanQrTitle')}</span>
                      </div>
                      <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
                        {t(activeLang, 'pay.scanQrDesc')}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleLaunchMethod('DYNAMIC_QR')}
                      className="mi-btn-primary w-full py-2.5 text-xs"
                    >
                      {busyAction === 'DYNAMIC_QR' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <QrCode className="w-4 h-4" />
                      )}
                      <span>{t(activeLang, 'pay.generateQrBtn')}</span>
                    </button>
                  </div>

                  {/* B. PAY DIRECTLY USING UPI APP */}
                  <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2.5">
                    <div>
                      <div className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-1.5">
                        <Smartphone className="w-4 h-4 text-[#13A89E]" />
                        <span>{t(activeLang, 'pay.upiAppTitle')}</span>
                      </div>
                      <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
                        {t(activeLang, 'pay.upiAppDesc')}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {upiApps.map((app) => (
                        <button
                          key={app.id}
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => void handleLaunchMethod('UPI_INTENT', app.id)}
                          className={`py-2.5 px-3 rounded-xl bg-[var(--erp-surface)] border ${app.accent} text-[var(--erp-text)] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-50`}
                        >
                          {busyAction === app.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ExternalLink className="w-3.5 h-3.5 text-[#13A89E]" />
                          )}
                          <span>{app.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* C. CARDS & NETBANKING */}
                  <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2.5">
                    <div>
                      <div className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-1.5">
                        <Landmark className="w-4 h-4 text-[#13A89E]" />
                        <span>{t(activeLang, 'pay.otherMethodsTitle')}</span>
                      </div>
                      <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
                        {t(activeLang, 'pay.otherMethodsDesc')}
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleLaunchMethod('CARD')}
                        className="py-2.5 px-3 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] hover:border-[#13A89E] text-[var(--erp-text)] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-50"
                      >
                        {busyAction === 'CARD' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CreditCard className="w-3.5 h-3.5 text-[#13A89E]" />
                        )}
                        <span>{t(activeLang, 'pay.debitCreditCard')}</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleLaunchMethod('NETBANKING')}
                        className="py-2.5 px-3 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] hover:border-[#13A89E] text-[var(--erp-text)] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-50"
                      >
                        {busyAction === 'NETBANKING' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Landmark className="w-3.5 h-3.5 text-[#13A89E]" />
                        )}
                        <span>{t(activeLang, 'pay.netBanking')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: DYNAMIC QR DISPLAY WITH COUNTDOWN & AUTO POLLING */}
          {step === 'QR_ACTIVE' && activeSession && (
            <div className="space-y-4 text-xs">
              <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <div className="mi-qr-surface w-48 h-48 flex items-center justify-center shrink-0">
                  {activeSession.qrImageUrl ? (
                    <img
                      src={activeSession.qrImageUrl}
                      alt="Dynamic UPI QR"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <QrCode className="w-16 h-16 text-slate-500" />
                  )}
                </div>

                <div className="flex-1 space-y-2 text-center sm:text-left">
                  <div>
                    <div className="text-[11px] font-semibold text-[var(--erp-muted)]">
                      {t(activeLang, 'pay.payingAmount')}
                    </div>
                    <div className="font-mono text-2xl font-extrabold text-[var(--erp-text)] tabular-nums">
                      ₹{activeSession.amount.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--erp-muted)]">{t(activeLang, 'pay.receiverLabel')}</div>
                    <div className="font-bold text-[#0F8C84] dark:text-[#7EE6DE]">
                      {activeSession.merchantName}
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-[var(--erp-muted)]">
                    Ref: {activeSession.gatewayOrderId}
                  </div>
                  <div className="pt-1">
                    {countdownSec > 0 ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 font-mono font-bold tabular-nums">
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          {t(activeLang, 'pay.qrExpiresIn')}: {formatCountdown(countdownSec)}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 font-bold">
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{t(activeLang, 'pay.qrExpired')}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {countdownSec === 0 ? (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleRefreshQr()}
                  className="mi-btn-primary w-full py-2.5 text-xs"
                >
                  {busyAction === 'REFRESH_QR' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  <span>{t(activeLang, 'pay.refreshQrBtn')}</span>
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="p-2.5 rounded-lg bg-[#13A89E]/10 border border-[#13A89E]/30 text-[#0F8C84] dark:text-[#7EE6DE] font-semibold flex items-center justify-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>{t(activeLang, 'pay.checkingStatus')}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void runStatusCheck(activeSession.paymentId)}
                      className="mi-btn-primary flex-1 py-2.5 text-xs"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{t(activeLang, 'pay.checkStatusNow')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep('METHOD_SELECT')}
                      className="mi-btn-outline px-3 py-2.5 text-xs"
                    >
                      {t(activeLang, 'common.cancel')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: LIVE STATUS SCREEN (PENDING / FAILED / SUCCESS_UNDER_VERIFICATION) */}
          {step === 'STATUS_POLLING' && statusResult && (
            <div className="space-y-4 text-xs">
              {statusResult.state === 'SUCCESS_UNDER_VERIFICATION' ? (
                <div className="p-4 rounded-xl bg-emerald-500/12 border border-emerald-500/35 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="font-bold text-sm text-emerald-800 dark:text-emerald-200">
                        {t(activeLang, 'pay.statusUnderVerificationTitle')}
                      </h4>
                      <p className="text-[var(--erp-text)] leading-relaxed">
                        {t(activeLang, 'pay.statusUnderVerificationDesc')}
                      </p>
                      {statusResult.receiptNumber && (
                        <p className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                          Receipt Ref: {statusResult.receiptNumber}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {statusResult.payment && (
                      <button
                        type="button"
                        onClick={() => setReceiptPayment(statusResult.payment || null)}
                        className="mi-btn-primary px-3.5 py-2 text-xs"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>{t(activeLang, 'pay.receiptPdf')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setAmountInput('');
                        resetCheckout();
                      }}
                      className="mi-btn-outline px-3.5 py-2 text-xs"
                    >
                      {tx(activeLang, 'Done / Make Another Payment', 'पूर्ण / नया भुगतान करें')}
                    </button>
                  </div>
                </div>
              ) : statusResult.state === 'FAILED' || statusResult.state === 'EXPIRED' ? (
                <div className="p-4 rounded-xl bg-rose-500/12 border border-rose-500/35 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="font-bold text-sm text-rose-800 dark:text-rose-200">
                        {t(activeLang, 'pay.statusFailedTitle')}
                      </h4>
                      <p className="text-[var(--erp-text)]">
                        {statusResult.reason || t(activeLang, 'pay.statusFailedDesc')}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setStep('METHOD_SELECT')}
                      className="mi-btn-primary px-4 py-2 text-xs"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{t(activeLang, 'common.tryAgain')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={resetCheckout}
                      className="mi-btn-outline px-3.5 py-2 text-xs"
                    >
                      {t(activeLang, 'common.cancel')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-amber-500/12 border border-amber-500/35 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <Loader2 className="w-5 h-5 text-amber-600 dark:text-amber-400 animate-spin shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="font-bold text-sm text-amber-900 dark:text-amber-200">
                        {t(activeLang, 'pay.statusProcessingTitle')}
                      </h4>
                      <p className="text-[var(--erp-text)] leading-relaxed">
                        {t(activeLang, 'pay.statusProcessingDesc')}
                      </p>
                      {activeSession?.gatewayOrderId && (
                        <p className="font-mono text-[11px] text-[var(--erp-muted)]">
                          Txn Ref: {activeSession.gatewayOrderId}
                        </p>
                      )}
                    </div>
                  </div>

                  {(activeSession?.intentUrl || activeSession?.redirectUrl) && (
                    <a
                      href={activeSession.intentUrl || activeSession.redirectUrl}
                      target={activeSession.intentUrl?.startsWith('upi://') ? undefined : '_blank'}
                      rel="noopener noreferrer"
                      className="mi-btn-secondary w-full py-2 text-xs text-center inline-flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{tx(activeLang, 'Re-open Payment / UPI App', 'UPI ऐप / भुगतान पृष्ठ पुनः खोलें')}</span>
                    </a>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {activeSession?.paymentId && (
                      <button
                        type="button"
                        onClick={() => void runStatusCheck(activeSession.paymentId)}
                        className="mi-btn-primary px-4 py-2 text-xs"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{t(activeLang, 'common.retryStatus')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setStep('METHOD_SELECT')}
                      className="mi-btn-outline px-3.5 py-2 text-xs"
                    >
                      {tx(activeLang, 'Choose Another Method', 'अन्य माध्यम चुनें')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Panel: Payment History & Verified Receipts */}
        <div className="lg:col-span-7 mi-card p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-3">
            <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#13A89E]" />
              <span>{t(activeLang, 'pay.historyTitle')}</span>
            </h3>
            <span className="text-xs text-[var(--erp-muted)] tabular-nums">{payments.length}</span>
          </div>

          <div className="erp-table-wrap">
            <table className="w-full mi-table text-xs">
              <thead>
                <tr>
                  <th>{tx(activeLang, 'Receipt / Ref', 'रसीद / संदर्भ')}</th>
                  <th>{tx(activeLang, 'Date & Mode', 'दिनांक व माध्यम')}</th>
                  {showPaymentAmount && <th className="text-right">{tx(activeLang, 'Amount', 'राशि')}</th>}
                  <th>{tx(activeLang, 'Status', 'स्थिति')}</th>
                  <th className="text-right">{tx(activeLang, 'Receipt', 'रसीद')}</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => {
                  const vStatus = String(p.verificationStatus || p.status || 'UNDER_VERIFICATION');
                  const isVerified = vStatus === 'VERIFIED';
                  const isFailed =
                    ['REJECTED', 'FAILED', 'REFUNDED', 'REVERSED'].includes(vStatus) || p.status === 'REVERSED';
                  return (
                    <tr key={p.id}>
                      <td className="font-mono font-bold">
                        <div>{p.receiptNumber}</div>
                        {(p.upiTxnId || p.gatewayOrderId) && (
                          <div className="text-[10px] text-[#13A89E] truncate max-w-[160px]">
                            {p.upiTxnId || p.gatewayOrderId}
                          </div>
                        )}
                      </td>
                      <td className="text-[var(--erp-muted)]">
                        {p.paymentDate || new Date(p.timestamp).toLocaleDateString('en-IN')} · {p.mode}
                      </td>
                      {showPaymentAmount && (
                        <td className="text-right font-bold font-mono tabular-nums">
                          ₹{(p.amount || 0).toLocaleString('en-IN')}
                        </td>
                      )}
                      <td>
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                            isVerified
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : isFailed
                              ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {vStatus.replace(/_/g, ' ')}
                        </span>
                        {(p.verificationRemarks || p.adminRemarks) && (
                          <div
                            className="text-[10px] text-[var(--erp-muted)] max-w-[160px] truncate mt-0.5"
                            title={p.verificationRemarks || p.adminRemarks}
                          >
                            {p.verificationRemarks || p.adminRemarks}
                          </div>
                        )}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          onClick={() => setReceiptPayment(p)}
                          className={`${
                            isVerified ? 'mi-btn-primary' : 'mi-btn-outline'
                          } inline-flex items-center gap-1 px-2.5 py-1 text-[11px]`}
                          title={isVerified ? t(activeLang, 'pay.receiptPdf') : t(activeLang, 'pay.receiptPendingNote')}
                        >
                          <Receipt className="w-3 h-3" />
                          <span>
                            {isVerified ? t(activeLang, 'pay.receiptPdf') : tx(activeLang, 'Provisional', 'अस्थायी रसीद')}
                          </span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {payments.length === 0 && (
                  <tr>
                    <td colSpan={showPaymentAmount ? 5 : 4} className="py-6 text-center text-[var(--erp-muted)]">
                      {t(activeLang, 'pay.noRecords')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {receiptPayment && (
        <PaymentReceiptModal
          payment={receiptPayment}
          retailer={retailer}
          onClose={() => setReceiptPayment(null)}
        />
      )}
    </div>
  );
};

export const RetailerComplaintsView: React.FC<{
  retailer: Retailer;
  orders: Order[];
  complaints: ComplaintEntry[];
  returns: ReturnEntry[];
  isHindi: boolean;
}> = ({ retailer, orders, complaints, returns, isHindi }) => {
  const { createComplaint, updateComplaint } = useApp();
  const [category, setCategory] = useState<ComplaintCategory>('PRODUCT_QUALITY');
  const [relatedOrderId, setRelatedOrderId] = useState('');
  const [productName, setProductName] = useState('');
  const [description, setDescription] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});
  const [submittedNo, setSubmittedNo] = useState<string | null>(null);

  const categories: { id: ComplaintCategory; label: string }[] = [
    { id: 'ORDER_RELATED', label: isHindi ? 'ऑर्डर संबंधी' : 'Order Related' },
    { id: 'PRODUCT_QUALITY', label: isHindi ? 'उत्पाद गुणवत्ता' : 'Product Quality Issue' },
    { id: 'SHORT_QUANTITY', label: isHindi ? 'कम मात्रा' : 'Short Quantity' },
    { id: 'WRONG_PRODUCT', label: isHindi ? 'गलत उत्पाद' : 'Wrong Product Delivered' },
    { id: 'DAMAGED_LEAKAGE', label: isHindi ? 'क्षतिग्रस्त / लीकेज' : 'Damaged / Leakage Product' },
    { id: 'BILLING_ISSUE', label: isHindi ? 'बिलिंग समस्या' : 'Billing Issue' },
    { id: 'PAYMENT_ISSUE', label: isHindi ? 'भुगतान समस्या' : 'Payment Issue' },
    { id: 'DELIVERY_DELAY', label: isHindi ? 'डिलीवरी देरी' : 'Delivery Delay' },
    { id: 'SCHEME_DISCOUNT', label: isHindi ? 'स्कीम / डिस्काउंट' : 'Scheme / Discount Issue' },
    { id: 'SALESMAN_BEHAVIOUR', label: isHindi ? 'सेल्समैन व्यवहार' : 'Salesman Behaviour' },
    { id: 'DELIVERY_STAFF', label: isHindi ? 'डिलीवरी स्टाफ समस्या' : 'Delivery Staff Issue' },
    { id: 'RETURN_REPLACEMENT', label: isHindi ? 'रिटर्न / रिप्लेसमेंट' : 'Return / Replacement Issue' },
    { id: 'OTHER', label: isHindi ? 'अन्य' : 'Other' },
  ];

  const handlePhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const r = new FileReader();
    r.onload = () => typeof r.result === 'string' && setPhotoUrl(r.result);
    r.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    const ord = orders.find((o) => o.id === relatedOrderId);
    const created = await createComplaint({
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      contactNumber: retailer.phone,
      category,
      relatedOrderId: ord?.id,
      relatedInvoiceNumber: ord?.busyInvoiceNumber,
      productName,
      description,
      photoUrl,
    });
    setDescription('');
    setProductName('');
    setPhotoUrl(undefined);
    if (created) setSubmittedNo(created.complaintNumber);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 mi-card p-5 space-y-4">
        <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-2 border-b border-[var(--erp-border)] pb-2.5">
          <Plus className="w-4 h-4 text-[#13A89E]" />
          <span>{isHindi ? 'नई शिकायत दर्ज करें' : 'Raise New Complaint'}</span>
        </h3>

        {submittedNo && (
          <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
            {isHindi ? `शिकायत दर्ज: ${submittedNo}` : `Complaint Logged: ${submittedNo}`}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-[var(--erp-text)] mb-1">
              {isHindi ? 'श्रेणी *' : 'Category *'}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
              className="mi-input w-full"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-[var(--erp-text)] mb-1">
              {isHindi ? 'संबंधित ऑर्डर / इनवॉइस' : 'Related Order / Invoice'}
            </label>
            <select
              value={relatedOrderId}
              onChange={(e) => setRelatedOrderId(e.target.value)}
              className="mi-input w-full"
            >
              <option value="">{isHindi ? '-- वैकल्पिक --' : '-- Optional --'}</option>
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.orderNumber} {o.busyInvoiceNumber ? `(${o.busyInvoiceNumber})` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-[var(--erp-text)] mb-1">
              {isHindi ? 'उत्पाद का नाम (यदि लागू हो)' : 'Product Name (if applicable)'}
            </label>
            <input
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              className="mi-input w-full"
            />
          </div>
          <div>
            <label className="block font-bold text-[var(--erp-text)] mb-1">
              {isHindi ? 'समस्या विवरण *' : 'Problem Description *'}
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mi-input w-full"
              placeholder={isHindi ? 'अपनी समस्या विस्तार से लिखें...' : 'Describe the issue in detail...'}
            />
          </div>
          <div>
            <label className="block font-bold text-[var(--erp-text)] mb-1">
              {isHindi ? 'फोटो प्रमाण (वैकल्पिक)' : 'Photo Proof (Optional)'}
            </label>
            <input type="file" accept="image/*" onChange={handlePhoto} className="text-[11px] text-[var(--erp-muted)]" />
          </div>
          <button type="submit" className="mi-btn-primary w-full py-2.5 text-xs">
            {isHindi ? 'शिकायत सबमिट करें' : 'Submit Complaint'}
          </button>
        </form>
      </div>

      <div className="lg:col-span-7 space-y-4">
        <div className="mi-card p-5 space-y-3">
          <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-2 border-b border-[var(--erp-border)] pb-2.5">
            <MessageSquare className="w-4 h-4 text-[#13A89E]" />
            <span>
              {isHindi ? 'मेरी शिकायतें' : 'My Complaints'} ({complaints.length})
            </span>
          </h3>

          <div className="space-y-3">
            {complaints.map((c) => (
              <div key={c.id} className="p-4 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[var(--erp-text)]">{c.complaintNumber}</span>
                  <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 font-bold text-[10px]">
                    {c.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="font-semibold text-[var(--erp-text)]">{c.category.replace(/_/g, ' ')}</p>
                <p className="text-[var(--erp-muted)]">{c.description}</p>
                {c.customerReplies.length > 0 && (
                  <div className="pt-2 border-t border-[var(--erp-border)] space-y-1">
                    {c.customerReplies.map((r) => (
                      <div key={r.id} className="p-2 rounded bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[11px]">
                        <span className="font-bold text-[var(--erp-text)]">{r.author}: </span>
                        <span className="text-[var(--erp-text)]">{r.text}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <input
                    type="text"
                    value={replyMap[c.id] || ''}
                    onChange={(e) => setReplyMap((p) => ({ ...p, [c.id]: e.target.value }))}
                    placeholder={isHindi ? 'उत्तर लिखें...' : 'Reply message...'}
                    className="mi-input flex-1 min-w-[160px] text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!replyMap[c.id]?.trim()) return;
                      await updateComplaint(c.id, { customerReply: replyMap[c.id] });
                      setReplyMap((p) => ({ ...p, [c.id]: '' }));
                    }}
                    className="mi-btn-primary px-3 py-1.5 text-xs"
                  >
                    <Send className="w-3 h-3" /> {isHindi ? 'भेजें' : 'Send'}
                  </button>
                  {c.status === 'RESOLVED' && (
                    <>
                      <button
                        type="button"
                        onClick={() => updateComplaint(c.id, { reopen: true })}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> {isHindi ? 'पुनः खोलें' : 'Reopen'}
                      </button>
                      {!c.rating && (
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => updateComplaint(c.id, { rating: st })}
                              className="p-1 text-amber-500 hover:scale-110 cursor-pointer"
                              title={`Rate ${st} stars`}
                            >
                              <Star className="w-3.5 h-3.5 fill-amber-400" />
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
            {complaints.length === 0 && (
              <p className="text-xs text-[var(--erp-muted)] text-center py-4">
                {isHindi ? 'अभी कोई शिकायत दर्ज नहीं है।' : 'No complaints logged.'}
              </p>
            )}
          </div>
        </div>

        <div className="mi-card p-5 space-y-2.5">
          <h3 className="text-sm font-bold text-[var(--erp-text)]">
            {isHindi ? 'रिप्लेसमेंट व रिटर्न स्थिति' : 'Return / Replacement Requests'} ({returns.length})
          </h3>
          {returns.map((r) => (
            <div key={r.id} className="p-3 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex items-center justify-between text-xs">
              <div>
                <p className="font-bold text-[var(--erp-text)]">{r.productName}</p>
                <p className="text-[var(--erp-muted)]">
                  Qty: {r.quantity} · Reason: {r.reason}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 font-bold text-[10px]">
                {r.status.replace(/_/g, ' ')}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const RetailerSchemesAndContact: React.FC<{
  schemes: PromoScheme[];
  companySettings: CompanySettings;
  isHindi: boolean;
  mode: 'SCHEMES' | 'CONTACT';
  retailer?: Retailer;
  onOrderScheme?: (company?: string, productId?: string) => void;
}> = ({ schemes, companySettings, isHindi, mode, retailer, onOrderScheme }) => {
  const {
    contactSettings,
    termsVersions,
    termsAcceptances,
    smartNotifications,
    schemeTemplates,
    trackSchemeEvent,
    acceptTermsVersion,
  } = useApp();
  const [schemeCompanyFilter, setSchemeCompanyFilter] = useState('ALL');
  const [termsLang, setTermsLang] = useState<'en' | 'hi'>(isHindi ? 'hi' : 'en');
  const [acceptingTerms, setAcceptingTerms] = useState(false);

  const today = new Date().toISOString().slice(0, 10);

  if (mode === 'SCHEMES') {
    const activeSchemes = schemes.filter((s) => s.isActive && (!s.endDate || s.endDate >= today));
    const publishedTemplates = schemeTemplates.filter((st) => st.status === 'PUBLISHED' && (!st.endDate || st.endDate >= today));
    const schemeNotifs = smartNotifications.filter(
      (n) =>
        n.status === 'PUBLISHED' &&
        (!n.startDate || n.startDate <= today) &&
        (!n.expiryDate || n.expiryDate >= today) &&
        (n.displayMode === 'SCHEME_CENTRE' ||
          ['NEW_SCHEME', 'SPECIAL_DISCOUNT', 'BOGO_OFFER', 'COMPANY_SCHEME', 'FESTIVAL_OFFER'].includes(n.category))
    );

    const companiesList = Array.from(
      new Set([
        ...(activeSchemes.map((s) => s.company).filter(Boolean) as string[]),
        ...(schemeNotifs.map((n) => n.company).filter(Boolean) as string[]),
      ])
    );

    const daysLeft = (endDate?: string) => {
      if (!endDate) return null;
      return Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000);
    };

    const visibleSchemes = activeSchemes.filter(
      (s) => schemeCompanyFilter === 'ALL' || s.company === schemeCompanyFilter
    );
    const visibleNotifs = schemeNotifs.filter(
      (n) => schemeCompanyFilter === 'ALL' || n.company === schemeCompanyFilter
    );

    return (
      <div className="space-y-4 text-xs">
        <div className="mi-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>{isHindi ? 'स्मार्ट स्कीम व ऑफर सेंटर' : 'Smart Scheme & Offer Centre'}</span>
            </h3>
            <p className="text-[var(--erp-muted)] mt-0.5">
              {isHindi
                ? 'कंपनी-वार लाइव स्कीम्स, विशेष डिस्काउंट और समाप्त होने वाले ऑफर्स'
                : 'Live company offers, slab discounts & expiring-soon schemes'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSchemeCompanyFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                schemeCompanyFilter === 'ALL'
                  ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white'
                  : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border border-[var(--erp-border)]'
              }`}
            >
              {isHindi ? 'सभी' : 'All'} ({activeSchemes.length + schemeNotifs.length})
            </button>
            {companiesList.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setSchemeCompanyFilter(c)}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  schemeCompanyFilter === c
                    ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white'
                    : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border border-[var(--erp-border)]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {visibleNotifs.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleNotifs.map((n) => {
              const dl = daysLeft(n.expiryDate);
              return (
                <div key={n.id} className="mi-card border-amber-500/40 p-4 space-y-2.5 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase text-amber-700 dark:text-amber-300">
                        {n.category.replace(/_/g, ' ')}
                        {n.company ? ` · ${n.company}` : ''}
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${
                          dl !== null && dl <= 3 ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {dl !== null && dl <= 3 ? `Expires in ${Math.max(0, dl)}d!` : `Valid till ${n.expiryDate}`}
                      </span>
                    </div>
                    {n.bannerImageUrl && (
                      <img
                        src={n.bannerImageUrl}
                        alt={n.titleEn}
                        referrerPolicy="no-referrer"
                        className="w-full h-32 object-cover rounded-lg border border-[var(--erp-border)]"
                      />
                    )}
                    <h4 className="font-bold text-sm text-[var(--erp-text)]">
                      {isHindi && n.titleHi ? n.titleHi : n.titleEn}
                    </h4>
                    <p className="text-[var(--erp-muted)]">{isHindi && n.contentHi ? n.contentHi : n.contentEn}</p>
                    {n.schemeDetails && (
                      <p className="p-2 rounded bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 font-semibold">
                        {n.schemeDetails}
                      </p>
                    )}
                  </div>
                  {onOrderScheme && (
                    <button type="button" onClick={() => onOrderScheme(n.company, n.productId)} className="mi-btn-primary w-full py-2 text-xs">
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>{n.ctaText || (isHindi ? 'अभी ऑर्डर करें' : 'Order Now')}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {publishedTemplates.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {publishedTemplates.map((st) => (
              <div
                key={st.id}
                onMouseEnter={() => void trackSchemeEvent(st.id, 'seen')}
                className="mi-card bg-amber-500/8 p-5 space-y-3 flex flex-col justify-between"
                style={{ borderColor: st.accentColor || '#f59e0b' }}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-900 dark:text-amber-200 font-bold">
                      {st.brandOrCompany || st.templateKey.replace(/_/g, ' ')}
                    </span>
                    {st.endDate && <span className="text-emerald-700 dark:text-emerald-300 font-bold">Till {st.endDate}</span>}
                  </div>
                  <h4 className="font-bold text-sm text-[var(--erp-text)]">
                    {isHindi && st.titleHi ? st.titleHi : st.titleEn}
                  </h4>
                  <p className="text-xs text-[var(--erp-muted)]">
                    {isHindi && st.descriptionHi ? st.descriptionHi : st.descriptionEn}
                  </p>
                  {st.promoOfferText && (
                    <div className="p-2 rounded bg-[var(--erp-surface)] border border-amber-500/30 font-bold text-emerald-700 dark:text-emerald-300">
                      {st.promoOfferText}
                    </div>
                  )}
                  {st.displayMrpText && (
                    <p className="text-[11px] text-[var(--erp-muted)]">{st.displayMrpText} (Promo Creative Display)</p>
                  )}
                </div>
                {onOrderScheme && (
                  <button
                    type="button"
                    onClick={() => {
                      void trackSchemeEvent(st.id, 'click');
                      onOrderScheme(st.brandOrCompany, st.targetProductId || st.productId);
                    }}
                    className="mi-btn-primary w-full py-2 text-xs"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{isHindi ? 'ऑफर पर ऑर्डर करें' : 'Order Eligible Items'}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleSchemes.map((s) => {
            const dl = daysLeft(s.endDate);
            const expiringSoon = dl !== null && dl <= 3 && dl >= 0;
            return (
              <div key={s.id} className="mi-card p-5 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 font-bold flex items-center gap-1">
                      <Sparkles className="w-3 h-3" /> {s.type.replace(/_/g, ' ')}
                    </span>
                    <span className={`font-bold tabular-nums ${expiringSoon ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-300'}`}>
                      {expiringSoon ? `Ends in ${dl} day${dl === 1 ? '' : 's'}!` : `Valid till ${s.endDate}`}
                    </span>
                  </div>
                  <h4 className="font-bold text-sm text-[var(--erp-text)]">{s.title}</h4>
                  <p className="text-xs text-[var(--erp-muted)]">{s.description}</p>
                  <div className="text-[11px] text-[var(--erp-muted)] space-y-0.5">
                    {s.company && (
                      <p>
                        Company: <strong className="text-[var(--erp-text)]">{s.company}</strong>
                      </p>
                    )}
                    {s.minQty && (
                      <p>
                        Min Qty: <strong className="text-[var(--erp-text)]">{s.minQty} Units</strong>
                      </p>
                    )}
                    {s.freeProductName && (
                      <p>
                        Offer: <strong className="text-emerald-600 dark:text-emerald-400">{s.freeQty || 1} {s.freeProductName} Free</strong>
                      </p>
                    )}
                  </div>
                </div>
                {onOrderScheme && (
                  <button
                    type="button"
                    onClick={() => onOrderScheme(s.company, s.productIds?.[0])}
                    className="mi-btn-primary w-full py-2 text-xs"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>{isHindi ? 'इस स्कीम में ऑर्डर करें' : 'Order Eligible Items'}</span>
                  </button>
                )}
              </div>
            );
          })}
          {visibleSchemes.length === 0 && visibleNotifs.length === 0 && publishedTemplates.length === 0 && (
            <div className="md:col-span-3 mi-card p-8 text-center text-[var(--erp-muted)]">
              {isHindi ? 'इस फ़िल्टर के लिए कोई सक्रिय स्कीम उपलब्ध नहीं है।' : 'No active schemes found for this filter.'}
            </div>
          )}
        </div>
      </div>
    );
  }

  // CONTACT & PUBLISHED TERMS VIEW
  const visible = new Set(contactSettings.shopkeeperVisibleFields || []);
  const latestPublishedTerms = termsVersions
    .filter(
      (tv) =>
        tv.status === 'PUBLISHED' &&
        (tv.scope === 'ALL_SHOPKEEPERS' || (retailer && tv.targetRetailerIds?.includes(retailer.id)))
    )
    .sort((a, b) => (b.publishedAt || b.createdAt).localeCompare(a.publishedAt || a.createdAt))[0];

  const acceptedRecord =
    latestPublishedTerms && retailer
      ? termsAcceptances.find((a) => a.termsVersionId === latestPublishedTerms.id && a.retailerId === retailer.id)
      : undefined;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
      <div className="mi-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2.5">
          <h3 className="text-sm font-bold text-[var(--erp-text)]">
            {isHindi ? 'कंपनी व सपोर्ट संपर्क' : 'Distributor & Support Contacts'}
          </h3>
          {contactSettings.callButtonNumber && (
            <a href={`tel:${contactSettings.callButtonNumber}`} className="mi-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5" /> {isHindi ? 'कॉल करें' : 'Quick Call'}
            </a>
          )}
        </div>

        <div className="space-y-2.5 text-[var(--erp-text)]">
          {visible.has('officeAddress') && (
            <p className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#13A89E] shrink-0 mt-0.5" />
              <span>
                {isHindi && contactSettings.officeAddressHi
                  ? contactSettings.officeAddressHi
                  : contactSettings.officeAddress || `${companySettings.address}, ${companySettings.cityStatePin}`}
              </span>
            </p>
          )}
          {visible.has('businessHours') && (
            <p className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#13A89E] shrink-0" />
              <span>
                {isHindi ? 'कार्य समय:' : 'Working Hours:'}{' '}
                <strong>
                  {isHindi && contactSettings.businessHoursHi ? contactSettings.businessHoursHi : contactSettings.businessHours}
                </strong>
              </span>
            </p>
          )}
          {visible.has('companyPhone') && contactSettings.companyPhone && (
            <p className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
              <span>{isHindi ? 'मुख्य कार्यालय' : 'Main Office / Company Desk'}</span>
              <a href={`tel:${contactSettings.companyPhone}`} className="font-bold text-[#13A89E] hover:underline font-mono">
                {contactSettings.companyPhone}
              </a>
            </p>
          )}
          {visible.has('orderBookingHelpPhone') && contactSettings.orderBookingHelpPhone && (
            <p className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
              <span>{isHindi ? 'ऑर्डर बुकिंग हेल्पडेस्क' : 'Order Booking Helpdesk'}</span>
              <a href={`tel:${contactSettings.orderBookingHelpPhone}`} className="font-bold text-[#13A89E] hover:underline font-mono">
                {contactSettings.orderBookingHelpPhone}
              </a>
            </p>
          )}
          {visible.has('paymentSupportPhone') && contactSettings.paymentSupportPhone && (
            <p className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
              <span>{isHindi ? 'बिलिंग व भुगतान सहायता' : 'Billing & Payment Support'}</span>
              <a href={`tel:${contactSettings.paymentSupportPhone}`} className="font-bold text-[#13A89E] hover:underline font-mono">
                {contactSettings.paymentSupportPhone}
              </a>
            </p>
          )}
          {visible.has('complaintSupportPhone') && contactSettings.complaintSupportPhone && (
            <p className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
              <span>{isHindi ? 'ग्राहक सेवा / शिकायतें' : 'Customer Care / Complaints'}</span>
              <a href={`tel:${contactSettings.complaintSupportPhone}`} className="font-bold text-[#13A89E] hover:underline font-mono">
                {contactSettings.complaintSupportPhone}
              </a>
            </p>
          )}
          {visible.has('whatsappNumber') && contactSettings.whatsappNumber && (
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-emerald-500/12 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200">
              <span>{isHindi ? 'आधिकारिक व्हाट्सएप सहायता' : 'Official WhatsApp Support'}</span>
              <a
                href={`https://wa.me/${contactSettings.whatsappButtonNumber.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1 rounded bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
              >
                WhatsApp {contactSettings.whatsappNumber}
              </a>
            </div>
          )}
          {visible.has('email') && contactSettings.email && (
            <p className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#13A89E] shrink-0" />
              <a href={`mailto:${contactSettings.email}`} className="text-[#13A89E] font-semibold hover:underline">
                {contactSettings.email}
              </a>
            </p>
          )}
          {visible.has('googleMapsUrl') && contactSettings.googleMapsUrl && (
            <a
              href={contactSettings.googleMapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[#13A89E] font-bold hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" /> {isHindi ? 'Google Maps पर लोकेशन खोलें' : 'Open Office Location on Google Maps'}
            </a>
          )}

          {(contactSettings.importantNoticeText || contactSettings.importantNoticeTextHi || contactSettings.importantNoticeBanner || contactSettings.importantNoticeBannerHi) && (
            <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-500/30 text-amber-900 dark:text-amber-200 space-y-1">
              <p className="font-bold text-[11px] uppercase tracking-wider">
                {isHindi ? 'महत्वपूर्ण सूचना' : 'Important Notice'}
              </p>
              <p className="whitespace-pre-line">
                {isHindi && (contactSettings.importantNoticeTextHi || contactSettings.importantNoticeBannerHi)
                  ? contactSettings.importantNoticeTextHi || contactSettings.importantNoticeBannerHi
                  : contactSettings.importantNoticeText || contactSettings.importantNoticeBanner}
              </p>
            </div>
          )}

          {(contactSettings.paymentInstructions || contactSettings.paymentInstructionsHi) && (
            <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-1">
              <p className="font-bold text-[var(--erp-text)]">
                {isHindi ? 'भुगतान निर्देश (Payment Instructions)' : 'Payment Instructions'}
              </p>
              <p className="text-[var(--erp-muted)] whitespace-pre-line">
                {isHindi && contactSettings.paymentInstructionsHi
                  ? contactSettings.paymentInstructionsHi
                  : contactSettings.paymentInstructions}
              </p>
            </div>
          )}

          {(contactSettings.deliveryInstructions || contactSettings.deliveryInstructionsHi) && (
            <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-1">
              <p className="font-bold text-[var(--erp-text)]">
                {isHindi ? 'डिलीवरी निर्देश (Delivery Instructions)' : 'Delivery Instructions'}
              </p>
              <p className="text-[var(--erp-muted)] whitespace-pre-line">
                {isHindi && contactSettings.deliveryInstructionsHi
                  ? contactSettings.deliveryInstructionsHi
                  : contactSettings.deliveryInstructions}
              </p>
            </div>
          )}

          {(contactSettings.supportHoursNote || contactSettings.customerSupportInfo || contactSettings.customerSupportInfoHi) && (
            <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-1">
              <p className="font-bold text-[var(--erp-text)]">
                {isHindi ? 'ग्राहक सहायता जानकारी' : 'Customer Support Information'}
              </p>
              <p className="text-[var(--erp-muted)] whitespace-pre-line">
                {isHindi && contactSettings.customerSupportInfoHi
                  ? contactSettings.customerSupportInfoHi
                  : contactSettings.supportHoursNote || contactSettings.customerSupportInfo}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="mi-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-2.5">
          <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#13A89E]" />
            <span>
              {latestPublishedTerms
                ? `${termsLang === 'hi' && latestPublishedTerms.titleHi ? latestPublishedTerms.titleHi : latestPublishedTerms.title} (v${latestPublishedTerms.versionNumber})`
                : isHindi
                ? 'व्यापार नियम व शर्तें'
                : 'Terms & Policies'}
            </span>
          </h3>
          {latestPublishedTerms && (
            <div className="flex items-center gap-1 bg-[var(--erp-surface-2)] p-0.5 rounded-lg border border-[var(--erp-border)]">
              <button
                type="button"
                onClick={() => setTermsLang('en')}
                className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                  termsLang === 'en' ? 'bg-[#13A89E] text-white' : 'text-[var(--erp-muted)]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setTermsLang('hi')}
                className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                  termsLang === 'hi' ? 'bg-[#13A89E] text-white' : 'text-[var(--erp-muted)]'
                }`}
              >
                HI
              </button>
            </div>
          )}
        </div>

        {latestPublishedTerms ? (
          <div className="space-y-3">
            <p className="text-[11px] text-[var(--erp-muted)]">
              Effective Date: <strong className="font-mono text-[var(--erp-text)]">{latestPublishedTerms.effectiveDate}</strong>
              {acceptedRecord ? ` · Accepted on ${new Date(acceptedRecord.acceptedAt).toLocaleString('en-IN')}` : ''}
            </p>
            <ul className="space-y-2 list-disc pl-4 text-[var(--erp-text)]">
              {(termsLang === 'hi' && latestPublishedTerms.pointsHi?.length ? latestPublishedTerms.pointsHi : latestPublishedTerms.points).map(
                (pt, i) => (
                  <li key={i}>{pt}</li>
                )
              )}
            </ul>
            {!acceptedRecord && retailer && (
              <button
                type="button"
                disabled={acceptingTerms}
                onClick={async () => {
                  setAcceptingTerms(true);
                  await acceptTermsVersion(latestPublishedTerms.id);
                  setAcceptingTerms(false);
                }}
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer"
              >
                {acceptingTerms ? 'Recording...' : isHindi ? 'मैं नियम एवं शर्तें स्वीकार करता हूँ' : 'I Agree & Accept Terms'}
              </button>
            )}
          </div>
        ) : (
          <ul className="space-y-1.5 list-disc pl-4 text-[var(--erp-muted)]">
            {companySettings.termsAndConditions.map((pt, i) => (
              <li key={i}>{pt}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
