import React, { useMemo, useState } from 'react';
import {
  Landmark,
  QrCode,
  Plus,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Camera,
  X,
  History,
  Lock,
  CreditCard,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { BankAccountConfig, PaymentGatewayProvider, UpiAccountConfig } from '../../types';
import { SafeImage } from '../common/SafeImage';
import { ImageUploadCropModal } from '../common/ImageUploadCropModal';
import { PaymentVerificationCentre } from '../common/PaymentVerificationCentre';

type BankingSubTab = 'BANKS' | 'UPI_QR' | 'GATEWAY' | 'RECONCILIATION' | 'HISTORY';

export const AdminBankingUpiTab: React.FC<{ initialTab?: BankingSubTab }> = ({ initialTab = 'BANKS' }) => {
  const {
    bankAccounts,
    upiAccounts,
    payments,
    bankingConfigHistory,
    paymentGatewayConfig,
    paymentGatewayLogs,
    createBankAccount,
    updateBankAccount,
    deleteBankAccount,
    createUpiAccount,
    updateUpiAccount,
    deleteUpiAccount,
    saveGatewayConfig,
    testGatewayConnectivity,
  } = useApp();

  const [tab, setTab] = useState<BankingSubTab>(initialTab);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [revealAcctIds, setRevealAcctIds] = useState<Record<string, boolean>>({});
  const [gwForm, setGwForm] = useState({
    provider: (paymentGatewayConfig?.provider || 'RAZORPAY') as PaymentGatewayProvider,
    mode: (paymentGatewayConfig?.mode || 'TEST') as 'TEST' | 'LIVE',
    merchantId: paymentGatewayConfig?.merchantId || '',
    merchantName: paymentGatewayConfig?.merchantName || 'Monika Industries',
    keyId: paymentGatewayConfig?.keyId || '',
    apiSecret: '',
    webhookSecret: '',
    webhookUrl: paymentGatewayConfig?.webhookUrl || `${typeof window !== 'undefined' ? window.location.origin : ''}/api/gateway/webhook`,
    successUrl: paymentGatewayConfig?.successUrl || '',
    failureUrl: paymentGatewayConfig?.failureUrl || '',
    isActive: paymentGatewayConfig?.isActive ?? false,
  });
  const [gwSaving, setGwSaving] = useState(false);
  const [gwTestResult, setGwTestResult] = useState<{ ok: boolean; message: string; checks?: Array<{ key: string; label: string; ok: boolean }> } | null>(null);

  React.useEffect(() => {
    if (!paymentGatewayConfig) return;
    setGwForm((prev) => ({
      ...prev,
      provider: paymentGatewayConfig.provider,
      mode: paymentGatewayConfig.mode,
      merchantId: paymentGatewayConfig.merchantId || '',
      merchantName: paymentGatewayConfig.merchantName || 'Monika Industries',
      keyId: paymentGatewayConfig.keyId || '',
      webhookUrl: paymentGatewayConfig.webhookUrl || prev.webhookUrl,
      successUrl: paymentGatewayConfig.successUrl || '',
      failureUrl: paymentGatewayConfig.failureUrl || '',
      isActive: paymentGatewayConfig.isActive,
    }));
  }, [paymentGatewayConfig]);

  // Bank Account Modal
  const [showBankModal, setShowBankModal] = useState(false);
  const [editingBank, setEditingBank] = useState<BankAccountConfig | null>(null);
  const [bankForm, setBankForm] = useState({
    bankName: '',
    accountHolderName: '',
    accountNumber: '',
    confirmAccountNumber: '',
    ifscCode: '',
    branchName: '',
    accountType: 'CURRENT' as BankAccountConfig['accountType'],
    displayName: '',
    paymentPurpose: 'Sales Invoice & Shopkeeper Collection',
    effectiveDate: new Date().toISOString().slice(0, 10),
    isPrimary: true,
    isActive: true,
    showToShopkeeper: true,
  });

  // UPI Account Modal
  const [showUpiModal, setShowUpiModal] = useState(false);
  const [editingUpi, setEditingUpi] = useState<UpiAccountConfig | null>(null);
  const [upiForm, setUpiForm] = useState({
    displayName: '',
    upiId: '',
    merchantName: 'Monika Industries',
    linkedBankAccountId: '',
    qrImageUrl: '',
    generateQr: true,
    description: 'Scan & Pay using any UPI app and submit UTR reference for verification',
    isPrimary: true,
    isActive: true,
    showToShopkeeper: true,
  });
  const [qrUploadOpen, setQrUploadOpen] = useState(false);

  const maskAcct = (num: string, reveal?: boolean) => {
    if (reveal) return num;
    const clean = num.replace(/\s+/g, '');
    if (clean.length <= 4) return clean;
    return `XXXX-XXXX-${clean.slice(-4)}`;
  };

  const openNewBank = () => {
    setEditingBank(null);
    setBankForm({
      bankName: '',
      accountHolderName: 'Monika Industries',
      accountNumber: '',
      confirmAccountNumber: '',
      ifscCode: '',
      branchName: '',
      accountType: 'CURRENT',
      displayName: '',
      paymentPurpose: 'Shopkeeper Collection & NEFT/RTGS',
      effectiveDate: new Date().toISOString().slice(0, 10),
      isPrimary: bankAccounts.length === 0,
      isActive: true,
      showToShopkeeper: true,
    });
    setShowBankModal(true);
  };

  const openEditBank = (b: BankAccountConfig) => {
    setEditingBank(b);
    setBankForm({
      bankName: b.bankName,
      accountHolderName: b.accountHolderName,
      accountNumber: b.accountNumber,
      confirmAccountNumber: b.accountNumber,
      ifscCode: b.ifscCode,
      branchName: b.branchName || '',
      accountType: b.accountType,
      displayName: b.displayName || '',
      paymentPurpose: b.paymentPurpose || '',
      effectiveDate: b.effectiveDate || new Date().toISOString().slice(0, 10),
      isPrimary: b.isPrimary,
      isActive: b.isActive,
      showToShopkeeper: b.showToShopkeeper,
    });
    setShowBankModal(true);
  };

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bankForm.accountNumber.trim() !== bankForm.confirmAccountNumber.trim()) {
      setStatusMsg({ type: 'err', text: 'Account Number और Confirm Account Number मेल नहीं खा रहे।' });
      return;
    }
    const res = editingBank
      ? await updateBankAccount(editingBank.id, bankForm)
      : await createBankAccount(bankForm);
    if (res.success) {
      setStatusMsg({ type: 'ok', text: `Bank Account "${bankForm.displayName || bankForm.bankName}" saved.` });
      setShowBankModal(false);
    } else {
      setStatusMsg({ type: 'err', text: res.error || 'Failed to save bank account' });
    }
  };

  const openNewUpi = () => {
    setEditingUpi(null);
    setUpiForm({
      displayName: 'Monika Industries Official UPI',
      upiId: '',
      merchantName: 'Monika Industries',
      linkedBankAccountId: bankAccounts[0]?.id || '',
      qrImageUrl: '',
      generateQr: true,
      description: 'Scan & Pay using PhonePe / GPay / Paytm & enter 12-digit UTR number',
      isPrimary: upiAccounts.length === 0,
      isActive: true,
      showToShopkeeper: true,
    });
    setShowUpiModal(true);
  };

  const openEditUpi = (u: UpiAccountConfig) => {
    setEditingUpi(u);
    setUpiForm({
      displayName: u.displayName,
      upiId: u.upiId,
      merchantName: u.merchantName,
      linkedBankAccountId: u.linkedBankAccountId || '',
      qrImageUrl: u.qrImageUrl || '',
      generateQr: !u.qrImageUrl,
      description: u.description || '',
      isPrimary: u.isPrimary,
      isActive: u.isActive,
      showToShopkeeper: u.showToShopkeeper,
    });
    setShowUpiModal(true);
  };

  const handleSaveUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = editingUpi
      ? await updateUpiAccount(editingUpi.id, upiForm)
      : await createUpiAccount(upiForm);
    if (res.success) {
      setStatusMsg({ type: 'ok', text: `UPI Account "${upiForm.upiId}" saved.` });
      setShowUpiModal(false);
    } else {
      setStatusMsg({ type: 'err', text: res.error || 'Failed to save UPI account' });
    }
  };

  const pendingVerificationCount = payments.filter((p) => {
    const st = p.verificationStatus || p.status;
    return st === 'PENDING_APPROVAL' || st === 'PENDING' || st === 'UNDER_VERIFICATION' || st === 'INFO_REQUESTED';
  }).length;

  return (
    <div className="space-y-5">
      <div className="mi-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold flex items-center gap-2 text-[var(--erp-text)]">
            <Landmark className="w-5 h-5 text-[#13A89E]" />
            <span>Banking, Official UPI QR & Payment Reconciliation Hub</span>
          </h3>
          <p className="text-xs text-[var(--erp-muted)] mt-1">
            आधिकारिक बैंक खाता व UPI QR कॉन्फ़िगर करें (पासवर्ड/OTP कभी स्टोर नहीं होते)। दुकानदार द्वारा भेजे गए UTR व पेमेंट प्रूफ यहीं से सत्यापित करें।
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setTab('BANKS')}
            className={`px-3.5 py-2 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'BANKS' ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            <Landmark className="w-3.5 h-3.5" /> Bank Accounts ({bankAccounts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('UPI_QR')}
            className={`px-3.5 py-2 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'UPI_QR' ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" /> UPI &amp; QR ({upiAccounts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('GATEWAY')}
            className={`px-3.5 py-2 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'GATEWAY' ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" /> Payment Gateway ({paymentGatewayConfig?.isLiveReady ? 'READY' : 'SETUP'})
          </button>
          <button
            type="button"
            onClick={() => setTab('RECONCILIATION')}
            className={`px-3.5 py-2 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'RECONCILIATION' ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Verification Queue ({pendingVerificationCount})
          </button>
          <button
            type="button"
            onClick={() => setTab('HISTORY')}
            className={`px-3.5 py-2 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'HISTORY' ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            <History className="w-3.5 h-3.5" /> Change History ({bankingConfigHistory.length})
          </button>
        </div>
      </div>

      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-100 flex items-center gap-2">
        <Lock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
        <span>
          <strong>Strict Credential Safety Policy:</strong> NEVER enter or store NetBanking Passwords, ATM PIN, UPI PIN, Debit Card PIN, CVV, or OTP anywhere in this system. Only public receiving Bank Account details &amp; VPA/QR are stored.
        </span>
      </div>

      {statusMsg && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {statusMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            {statusMsg.text}
          </span>
          <button type="button" onClick={() => setStatusMsg(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: BANK ACCOUNTS */}
      {tab === 'BANKS' && (
        <div className="mi-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h4 className="font-bold text-sm">Firm Bank Accounts (NEFT / IMPS / RTGS)</h4>
              <p className="text-[11px] text-[var(--erp-muted)]">No internet banking passwords, PINs, or OTPs are collected or stored.</p>
            </div>
            <button type="button" onClick={openNewBank} className="mi-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Add Bank Account
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bankAccounts.map((b) => {
              const revealed = Boolean(revealAcctIds[b.id]);
              return (
                <div key={b.id} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm text-[var(--erp-text)]">{b.displayName || b.bankName}</div>
                      <div className="text-[11px] text-[var(--erp-muted)]">
                        {b.bankName} · {b.branchName || 'Main Branch'} · {b.accountType}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-[10px] font-bold">
                      {b.isPrimary && <span className="text-[#E5B86B]">PRIMARY</span>}
                      <span className={b.isActive ? 'text-emerald-600' : 'text-rose-500'}>
                        {b.isActive ? '· ACTIVE' : '· INACTIVE'}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] space-y-1 font-mono">
                    <div className="flex items-center justify-between">
                      <span>Holder: <strong>{b.accountHolderName}</strong></span>
                      <button
                        type="button"
                        onClick={() => setRevealAcctIds((p) => ({ ...p, [b.id]: !p[b.id] }))}
                        className="text-[11px] font-sans font-semibold text-[#13A89E] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {revealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        {revealed ? 'Mask' : 'Reveal'}
                      </button>
                    </div>
                    <div>A/C No: <strong>{maskAcct(b.accountNumber, revealed)}</strong></div>
                    <div>IFSC: <strong>{b.ifscCode}</strong></div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[var(--erp-muted)]">
                    <span>Shopkeeper Portal: <strong>{b.showToShopkeeper ? 'Visible' : 'Hidden'}</strong></span>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => openEditBank(b)} className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 font-semibold cursor-pointer inline-flex items-center gap-1">
                        <Edit className="w-3 h-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await deleteBankAccount(b.id);
                          setStatusMsg(res.success ? { type: 'ok', text: 'Bank account deleted.' } : { type: 'err', text: res.error || 'Delete failed' });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-600 font-semibold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            {bankAccounts.length === 0 && (
              <div className="col-span-2 text-center py-8 text-xs text-[var(--erp-muted)] border border-dashed border-[var(--erp-border)] rounded-xl">
                कोई बैंक खाता कॉन्फ़िगर नहीं है। ऊपर "Add Bank Account" से जोड़ें।
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: UPI & QR */}
      {tab === 'UPI_QR' && (
        <div className="mi-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h4 className="font-bold text-sm">Official UPI IDs & Scannable QR Codes</h4>
              <p className="text-[11px] text-[var(--erp-muted)]">Auto-generate UPI QR from VPA or upload custom firm QR standee.</p>
            </div>
            <button type="button" onClick={openNewUpi} className="mi-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Add UPI / QR
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upiAccounts.map((u) => (
              <div key={u.id} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-4 flex flex-col sm:flex-row gap-4 text-xs">
                <div className="w-28 h-28 rounded-xl bg-white border border-[var(--erp-border)] p-1.5 flex items-center justify-center shrink-0">
                  {u.qrImageUrl ? (
                    <SafeImage src={u.qrImageUrl} alt={u.displayName} fallbackText="UPI QR" className="w-full h-full object-contain" />
                  ) : (
                    <QrCode className="w-12 h-12 text-slate-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-sm truncate">{u.displayName}</div>
                    <span className="text-[10px] font-bold text-[#13A89E]">
                      {u.isPrimary ? 'PRIMARY · ' : ''}
                      {u.isActive ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </div>
                  <div className="font-mono font-bold text-[#13A89E]">{u.upiId}</div>
                  <div className="text-[11px] text-[var(--erp-muted)]">Merchant: {u.merchantName}</div>
                  {u.description && <div className="text-[11px] text-[var(--erp-muted)]">{u.description}</div>}
                  <div className="pt-2 flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold">Shopkeeper: {u.showToShopkeeper ? 'Visible' : 'Hidden'}</span>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => openEditUpi(u)} className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 font-semibold cursor-pointer">
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await deleteUpiAccount(u.id);
                          setStatusMsg(res.success ? { type: 'ok', text: 'UPI account removed.' } : { type: 'err', text: res.error || 'Failed' });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-600 font-semibold cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2B: PAYMENT GATEWAY CONFIGURATION & LOGS */}
      {tab === 'GATEWAY' && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setGwSaving(true);
              setStatusMsg(null);
              const res = await saveGatewayConfig({
                provider: gwForm.provider,
                mode: gwForm.mode,
                merchantId: gwForm.merchantId.trim(),
                merchantName: gwForm.merchantName.trim() || 'Monika Industries',
                keyId: gwForm.keyId.trim(),
                apiSecret: gwForm.apiSecret.trim() || undefined,
                webhookSecret: gwForm.webhookSecret.trim() || undefined,
                webhookUrl: gwForm.webhookUrl.trim() || undefined,
                successUrl: gwForm.successUrl.trim() || undefined,
                failureUrl: gwForm.failureUrl.trim() || undefined,
                isActive: gwForm.isActive,
              });
              setGwSaving(false);
              if (res.success) {
                setGwForm((p) => ({ ...p, apiSecret: '', webhookSecret: '' }));
                setStatusMsg({ type: 'ok', text: res.config?.configurationMessage || 'Gateway configuration encrypted & saved.' });
              } else {
                setStatusMsg({ type: 'err', text: res.error || 'Failed to save gateway configuration.' });
              }
            }}
            className="mi-card p-5 space-y-4 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-3">
              <div>
                <h4 className="font-bold text-sm">Merchant Payment Gateway Setup (AES-256-GCM Encrypted Secrets)</h4>
                <p className="text-[11px] text-[var(--erp-muted)]">
                  Online Checkout व Salesman Dynamic QR केवल सक्रिय Gateway कॉन्फ़िगरेशन व HMAC-SHA256 Webhook सत्यापन से ही चलते हैं।
                </p>
              </div>
              <span className={`px-2.5 py-1 rounded-lg font-bold text-[11px] ${
                paymentGatewayConfig?.isLiveReady
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
              }`}>
                {paymentGatewayConfig?.isLiveReady ? `LIVE READY · ${paymentGatewayConfig.provider} (${paymentGatewayConfig.mode})` : 'UNCONFIGURED / NOT LIVE READY'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold mb-1">Provider *</label>
                <select
                  value={gwForm.provider}
                  onChange={(e) => {
                    const nextProv = e.target.value as PaymentGatewayProvider;
                    setGwForm((p) => ({
                      ...p,
                      provider: nextProv,
                      webhookUrl:
                        nextProv === 'PHONEPE' && (!p.webhookUrl || p.webhookUrl.endsWith('/api/gateway/webhook'))
                          ? `${typeof window !== 'undefined' ? window.location.origin : ''}/api/gateway/phonepe/webhook`
                          : nextProv !== 'PHONEPE' && p.webhookUrl?.endsWith('/api/gateway/phonepe/webhook')
                          ? `${typeof window !== 'undefined' ? window.location.origin : ''}/api/gateway/webhook`
                          : p.webhookUrl,
                    }));
                  }}
                  className="mi-input font-semibold"
                >
                  <option value="RAZORPAY">Razorpay</option>
                  <option value="PHONEPE">PhonePe Business PG</option>
                  <option value="CASHFREE">Cashfree</option>
                  <option value="CUSTOM">Custom Webhook Gateway</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Environment Mode *</label>
                <select
                  value={gwForm.mode}
                  onChange={(e) => setGwForm((p) => ({ ...p, mode: e.target.value as 'TEST' | 'LIVE' }))}
                  className="mi-input font-semibold"
                >
                  <option value="TEST">TEST / Sandbox</option>
                  <option value="LIVE">LIVE / Production</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Merchant Name *</label>
                <input
                  type="text"
                  required
                  value={gwForm.merchantName}
                  onChange={(e) => setGwForm((p) => ({ ...p, merchantName: e.target.value }))}
                  className="mi-input"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Merchant ID *</label>
                <input
                  type="text"
                  required
                  value={gwForm.merchantId}
                  onChange={(e) => setGwForm((p) => ({ ...p, merchantId: e.target.value }))}
                  placeholder={gwForm.provider === 'PHONEPE' ? 'PhonePe Merchant ID (e.g. PGTESTPAYUAT86)' : 'Merchant / MID'}
                  className="mi-input font-mono"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">
                  {gwForm.provider === 'PHONEPE' ? 'Salt Index *' : 'API Key ID *'}
                </label>
                <input
                  type="text"
                  required
                  value={gwForm.keyId}
                  onChange={(e) => setGwForm((p) => ({ ...p, keyId: e.target.value }))}
                  placeholder={gwForm.provider === 'PHONEPE' ? '1' : 'rzp_test_...'}
                  className="mi-input font-mono"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">
                  {gwForm.provider === 'PHONEPE' ? 'Salt Key' : 'API Secret'}{' '}
                  {paymentGatewayConfig?.hasApiSecret ? '(Stored · leave blank to keep)' : '*'}
                </label>
                <input
                  type="password"
                  value={gwForm.apiSecret}
                  onChange={(e) => setGwForm((p) => ({ ...p, apiSecret: e.target.value }))}
                  placeholder={
                    paymentGatewayConfig?.hasApiSecret
                      ? paymentGatewayConfig.apiSecretMasked || '••••••••'
                      : gwForm.provider === 'PHONEPE'
                      ? 'PhonePe Salt Key'
                      : 'Enter API Secret'
                  }
                  className="mi-input font-mono"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">
                  Webhook Secret {paymentGatewayConfig?.hasWebhookSecret ? '(Stored · leave blank to keep)' : '*'}
                </label>
                <input
                  type="password"
                  value={gwForm.webhookSecret}
                  onChange={(e) => setGwForm((p) => ({ ...p, webhookSecret: e.target.value }))}
                  placeholder={
                    paymentGatewayConfig?.hasWebhookSecret
                      ? paymentGatewayConfig.webhookSecretMasked || '••••••••'
                      : gwForm.provider === 'PHONEPE'
                      ? 'Optional (uses Salt Key X-VERIFY if same)'
                      : 'HMAC Webhook Signing Secret'
                  }
                  className="mi-input font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">
                  Webhook Callback URL {gwForm.provider === 'PHONEPE' ? '(Path: /api/gateway/phonepe/webhook)' : ''}
                </label>
                <input
                  type="url"
                  value={gwForm.webhookUrl}
                  onChange={(e) => setGwForm((p) => ({ ...p, webhookUrl: e.target.value }))}
                  className="mi-input font-mono"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Success Redirect URL (Optional)</label>
                <input
                  type="url"
                  value={gwForm.successUrl}
                  onChange={(e) => setGwForm((p) => ({ ...p, successUrl: e.target.value }))}
                  className="mi-input font-mono"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Failure Redirect URL (Optional)</label>
                <input
                  type="url"
                  value={gwForm.failureUrl}
                  onChange={(e) => setGwForm((p) => ({ ...p, failureUrl: e.target.value }))}
                  className="mi-input font-mono"
                />
              </div>
              <div className="flex items-end pb-1.5">
                <label className="flex items-center gap-2 font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gwForm.isActive}
                    onChange={(e) => setGwForm((p) => ({ ...p, isActive: e.target.checked }))}
                  />
                  <span>Activate Live Gateway &amp; Dynamic QR</span>
                </label>
              </div>
            </div>

            {gwTestResult && (
              <div className={`p-3 rounded-xl border space-y-1.5 ${
                gwTestResult.ok
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200'
              }`}>
                <div className="font-bold">{gwTestResult.message}</div>
                {gwTestResult.checks && (
                  <div className="flex flex-wrap gap-2">
                    {gwTestResult.checks.map((c) => (
                      <span key={c.key} className="px-2 py-0.5 rounded bg-[var(--erp-surface)] border border-[var(--erp-border)] font-mono text-[10px]">
                        {c.ok ? 'PASS' : 'FAIL'} · {c.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
              <button
                type="button"
                onClick={async () => {
                  const res = await testGatewayConnectivity();
                  setGwTestResult(res);
                }}
                className="mi-btn-outline px-4 py-2 text-xs inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Test Connectivity
              </button>
              <button
                type="submit"
                disabled={gwSaving}
                className="mi-btn-primary px-5 py-2 text-xs"
              >
                {gwSaving ? 'Encrypting & Saving...' : 'Save Gateway Config'}
              </button>
            </div>
          </form>

          <div className="mi-card p-5 space-y-3 text-xs">
            <h4 className="font-bold text-sm">Gateway Webhook &amp; Order Event Logs ({paymentGatewayLogs.length})</h4>
            {paymentGatewayLogs.length === 0 ? (
              <p className="text-[var(--erp-muted)] py-4 text-center">No gateway events logged yet.</p>
            ) : (
              <div className="erp-table-wrap border border-[var(--erp-border)] rounded-xl">
                <table className="mi-table w-full text-xs">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Provider &amp; Event</th>
                      <th>Order / QR Ref</th>
                      <th className="text-right">Amount</th>
                      <th>HMAC Sig</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paymentGatewayLogs.slice(0, 40).map((gl) => (
                      <tr key={gl.id}>
                        <td className="font-mono text-[11px]">{new Date(gl.createdAt).toLocaleString('en-IN')}</td>
                        <td>
                          <span className="font-bold">{gl.provider}</span> · <span className="font-mono text-[11px]">{gl.eventType}</span>
                        </td>
                        <td className="font-mono text-[11px]">{gl.gatewayOrderId || gl.dynamicQrId || gl.paymentId || '—'}</td>
                        <td className="text-right font-mono font-bold tabular-nums">₹{(gl.amount || 0).toLocaleString('en-IN')}</td>
                        <td>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${gl.signatureVerified ? 'bg-emerald-500/15 text-emerald-700' : 'bg-slate-500/15 text-slate-600'}`}>
                            {gl.signatureVerified ? 'VERIFIED' : 'UNSIGNED'}
                          </span>
                        </td>
                        <td className="font-bold">{gl.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PAYMENT VERIFICATION & INVOICE ALLOCATION CENTRE */}
      {tab === 'RECONCILIATION' && (
        <div className="mi-card p-5">
          <PaymentVerificationCentre />
        </div>
      )}

      {/* TAB 4: BANKING & UPI CONFIGURATION CHANGE HISTORY (IMMUTABLE) */}
      {tab === 'HISTORY' && (
        <div className="mi-card p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-3">
            <div>
              <h4 className="font-bold text-sm flex items-center gap-2">
                <History className="w-4 h-4 text-[#13A89E]" />
                <span>Banking &amp; UPI Permanent Change History</span>
              </h4>
              <p className="text-[11px] text-[var(--erp-muted)]">
                अपरिवर्तनीय इतिहास: किस एडमिन/अधिकृत बिलर ने कब कौन-सा बैंक खाता या UPI ID जोड़ा, बदला या सक्रिय/निष्क्रिय किया।
              </p>
            </div>
            <span className="font-mono font-bold text-[var(--erp-muted)]">{bankingConfigHistory.length} Entries</span>
          </div>

          {bankingConfigHistory.length === 0 ? (
            <div className="py-8 text-center text-[var(--erp-muted)] border border-dashed border-[var(--erp-border)] rounded-xl">
              अभी कोई बैंकिंग बदलाव लॉग उपलब्ध नहीं है।
            </div>
          ) : (
            <div className="erp-table-wrap border border-[var(--erp-border)] rounded-xl">
              <table className="w-full mi-table text-xs">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Type</th>
                    <th>Account / UPI Label</th>
                    <th>Action</th>
                    <th>Details</th>
                    <th>Actor</th>
                  </tr>
                </thead>
                <tbody>
                  {bankingConfigHistory.map((h) => (
                    <tr key={h.id}>
                      <td className="font-mono text-[11px] whitespace-nowrap">
                        {new Date(h.timestamp).toLocaleString('en-IN')}
                      </td>
                      <td className="font-bold">{h.configType}</td>
                      <td className="font-semibold">{h.label}</td>
                      <td>
                        <span className="px-2 py-0.5 rounded bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-bold text-[10px]">
                          {h.action}
                        </span>
                      </td>
                      <td className="text-[var(--erp-muted)]">{h.details}</td>
                      <td className="font-semibold whitespace-nowrap">
                        {h.actorName} <span className="text-[10px] text-[var(--erp-muted)]">({h.actorRole})</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Bank Account Modal */}
      {showBankModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-[var(--erp-surface)] rounded-2xl shadow-2xl border border-[var(--erp-border)] overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 bg-[#142B3B] text-white">
              <h3 className="font-bold text-sm text-white">{editingBank ? 'Edit Bank Account' : 'Add Official Bank Account'}</h3>
              <button type="button" onClick={() => setShowBankModal(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveBank} className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Bank Name *</label>
                  <input type="text" required value={bankForm.bankName} onChange={(e) => setBankForm((p) => ({ ...p, bankName: e.target.value }))} placeholder="State Bank of India" className="mi-input w-full" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Display Label</label>
                  <input type="text" value={bankForm.displayName} onChange={(e) => setBankForm((p) => ({ ...p, displayName: e.target.value }))} placeholder="SBI Main Current A/C" className="mi-input w-full" />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Account Holder Name *</label>
                <input type="text" required value={bankForm.accountHolderName} onChange={(e) => setBankForm((p) => ({ ...p, accountHolderName: e.target.value }))} className="mi-input w-full" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Account Number *</label>
                  <input type="text" required value={bankForm.accountNumber} onChange={(e) => setBankForm((p) => ({ ...p, accountNumber: e.target.value }))} className="mi-input w-full font-mono" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Confirm Account Number *</label>
                  <input type="text" required value={bankForm.confirmAccountNumber} onChange={(e) => setBankForm((p) => ({ ...p, confirmAccountNumber: e.target.value }))} className="mi-input w-full font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">IFSC Code *</label>
                  <input type="text" required value={bankForm.ifscCode} onChange={(e) => setBankForm((p) => ({ ...p, ifscCode: e.target.value.toUpperCase() }))} placeholder="SBIN0001234" className="mi-input w-full font-mono" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Branch Name</label>
                  <input type="text" value={bankForm.branchName} onChange={(e) => setBankForm((p) => ({ ...p, branchName: e.target.value }))} className="mi-input w-full" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Account Type</label>
                  <select value={bankForm.accountType} onChange={(e) => setBankForm((p) => ({ ...p, accountType: e.target.value as BankAccountConfig['accountType'] }))} className="mi-input w-full">
                    <option value="CURRENT">Current</option>
                    <option value="SAVINGS">Savings</option>
                    <option value="OD_CC">OD / CC</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Payment Purpose</label>
                  <input type="text" value={bankForm.paymentPurpose} onChange={(e) => setBankForm((p) => ({ ...p, paymentPurpose: e.target.value }))} placeholder="Sales Invoice & Collection" className="mi-input w-full" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Effective Date</label>
                  <input type="date" value={bankForm.effectiveDate} onChange={(e) => setBankForm((p) => ({ ...p, effectiveDate: e.target.value }))} className="mi-input w-full" />
                </div>
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={bankForm.isPrimary} onChange={(e) => setBankForm((p) => ({ ...p, isPrimary: e.target.checked }))} />
                  <span>Primary Account</span>
                </label>
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={bankForm.isActive} onChange={(e) => setBankForm((p) => ({ ...p, isActive: e.target.checked }))} />
                  <span>Active</span>
                </label>
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={bankForm.showToShopkeeper} onChange={(e) => setBankForm((p) => ({ ...p, showToShopkeeper: e.target.checked }))} />
                  <span>Show to Shopkeeper</span>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setShowBankModal(false)} className="mi-btn-outline px-4 py-2 text-xs">Cancel</button>
                <button type="submit" className="mi-btn-primary px-5 py-2 text-xs">Save Bank Account</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPI Modal */}
      {showUpiModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-[var(--erp-surface)] rounded-2xl shadow-2xl border border-[var(--erp-border)] overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 bg-[#142B3B] text-white">
              <h3 className="font-bold text-sm text-white">{editingUpi ? 'Edit UPI & QR Settings' : 'Add Official UPI & QR'}</h3>
              <button type="button" onClick={() => setShowUpiModal(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveUpi} className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Display Name *</label>
                  <input type="text" required value={upiForm.displayName} onChange={(e) => setUpiForm((p) => ({ ...p, displayName: e.target.value }))} className="mi-input w-full" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">UPI ID / VPA *</label>
                  <input type="text" required value={upiForm.upiId} onChange={(e) => setUpiForm((p) => ({ ...p, upiId: e.target.value }))} placeholder="monikaindustries@sbi" className="mi-input w-full font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Merchant Name *</label>
                  <input type="text" required value={upiForm.merchantName} onChange={(e) => setUpiForm((p) => ({ ...p, merchantName: e.target.value }))} className="mi-input w-full" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Linked Bank Account</label>
                  <select value={upiForm.linkedBankAccountId} onChange={(e) => setUpiForm((p) => ({ ...p, linkedBankAccountId: e.target.value }))} className="mi-input w-full">
                    <option value="">-- Optional --</option>
                    {bankAccounts.map((b) => (
                      <option key={b.id} value={b.id}>{b.displayName || b.bankName}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={upiForm.generateQr} onChange={(e) => setUpiForm((p) => ({ ...p, generateQr: e.target.checked }))} />
                  <span>Auto-generate Scannable UPI QR Code from VPA on Save</span>
                </label>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setQrUploadOpen(true)} className="mi-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1">
                    <Camera className="w-3.5 h-3.5" /> Or Upload Custom QR Image
                  </button>
                  {upiForm.qrImageUrl && <span className="text-[11px] text-emerald-600 font-semibold">Custom QR Attached</span>}
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Payment Instructions</label>
                <input type="text" value={upiForm.description} onChange={(e) => setUpiForm((p) => ({ ...p, description: e.target.value }))} className="mi-input w-full" />
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={upiForm.isPrimary} onChange={(e) => setUpiForm((p) => ({ ...p, isPrimary: e.target.checked }))} />
                  <span>Primary</span>
                </label>
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={upiForm.isActive} onChange={(e) => setUpiForm((p) => ({ ...p, isActive: e.target.checked }))} />
                  <span>Active</span>
                </label>
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input type="checkbox" checked={upiForm.showToShopkeeper} onChange={(e) => setUpiForm((p) => ({ ...p, showToShopkeeper: e.target.checked }))} />
                  <span>Show to Shopkeeper</span>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-[var(--erp-border)]">
                <button type="button" onClick={() => setShowUpiModal(false)} className="mi-btn-outline px-4 py-2 text-xs">Cancel</button>
                <button type="submit" className="mi-btn-primary px-5 py-2 text-xs">Save UPI & QR</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {qrUploadOpen && (
        <ImageUploadCropModal
          isOpen={true}
          onClose={() => setQrUploadOpen(false)}
          category="UPI_QR"
          title="Upload Official UPI QR Standee"
          defaultAspect="1:1"
          onUploaded={(url) => setUpiForm((p) => ({ ...p, qrImageUrl: url, generateQr: false }))}
        />
      )}
    </div>
  );
};
