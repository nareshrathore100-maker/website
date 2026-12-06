import crypto from 'node:crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import QRCode from 'qrcode';
import {
  loadState,
  saveState,
  buildBootstrapForUser,
  nextFinancialYearReceiptNumber,
  calculateShopkeeperOutstanding,
  syncRetailerOutstandingFromLedger,
  getDecryptedGatewaySecrets,
  getSafePaymentGatewayConfig,
  savePaymentGatewayConfig,
  insertPaymentGatewayLog,
  listPaymentGatewayLogs,
  saveDynamicQrIntent,
  invalidateOpenDynamicQrIntents,
  getDynamicQrIntent,
  listDynamicQrIntentsForViewer,
  recordEmployeeActivity,
  getDeliveryDaySession,
  upsertDeliveryDaySession,
  type DbState,
} from './db.ts';
import type { StoredUser } from './seedData.ts';
import { isAdminRole } from './rbac.ts';
import type {
  UserRole,
  AuditLogEntry,
  AppNotification,
  BillerPermissionKey,
  PaymentCollection,
  PaymentGatewayProvider,
  PaymentAllocationItem,
  DynamicQrIntent,
  SalesmanCollectionEntry,
  DeliveryCollectionEntry,
  Retailer,
} from '../src/types/index.ts';

type AuthedRequest = Request & { authUser?: StoredUser; rawBody?: string };

export interface PaymentGatewayRouteContext {
  requireAuth: (req: AuthedRequest, res: Response, next: NextFunction) => void;
  requireRoles: (...roles: UserRole[]) => (req: AuthedRequest, res: Response, next: NextFunction) => void;
  pushAudit: (
    state: DbState,
    actor: { id?: string; employeeId?: string; name: string; role: UserRole },
    actionType: AuditLogEntry['actionType'],
    targetTitle: string,
    description: string,
    extra?: Record<string, unknown>
  ) => void;
  pushNotif: (state: DbState, notif: Omit<AppNotification, 'id' | 'timestamp' | 'isRead'>) => void;
  hasBillerWorkPerm: (user: StoredUser, key: BillerPermissionKey) => { allowed: boolean; reason?: string };
  isShopAssignedToSalesman: (retailer: Retailer, user: StoredUser, state: DbState) => boolean;
}

const VALID_PROVIDERS: PaymentGatewayProvider[] = ['RAZORPAY', 'PHONEPE', 'CASHFREE', 'CUSTOM'];

function verifyHmacSignature(payload: string, providedSig: string, secret: string): boolean {
  if (!secret || !providedSig) return false;
  const expectedHex = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const expectedB64 = crypto.createHmac('sha256', secret).update(payload).digest('base64');
  const cleanSig = providedSig.trim();
  for (const expected of [expectedHex, expectedB64]) {
    if (cleanSig.length === expected.length) {
      try {
        if (crypto.timingSafeEqual(Buffer.from(cleanSig, 'utf8'), Buffer.from(expected, 'utf8'))) {
          return true;
        }
      } catch {
        // continue
      }
    }
  }
  return false;
}

function get24HourVerificationDueIso(fromDate = new Date()): string {
  return new Date(fromDate.getTime() + 24 * 60 * 60 * 1000).toISOString();
}

function getEffectiveGatewayRuntime(): {
  provider: PaymentGatewayProvider;
  mode: 'TEST' | 'LIVE';
  merchantId: string;
  merchantName: string;
  saltKey: string;
  saltIndex: string;
  webhookSecret: string;
  isLiveReady: boolean;
  webhookUrl: string;
  successUrl?: string;
  failureUrl?: string;
} {
  const cfg = getSafePaymentGatewayConfig();
  const secrets = getDecryptedGatewaySecrets();
  const envMerchant = (process.env.PHONEPE_MERCHANT_ID || '').trim();
  const envSalt = (process.env.PHONEPE_SALT_KEY || '').trim();
  const envSaltIndex = (process.env.PHONEPE_SALT_INDEX || '1').trim() || '1';
  const envMode = String(process.env.PHONEPE_ENV || 'TEST').toUpperCase() === 'LIVE' ? 'LIVE' : 'TEST';

  const useEnvPhonePe = !cfg.isLiveReady && Boolean(envMerchant && envSalt);
  const provider: PaymentGatewayProvider = useEnvPhonePe ? 'PHONEPE' : cfg.provider;
  const mode: 'TEST' | 'LIVE' = useEnvPhonePe ? envMode : cfg.mode;
  const merchantId = cfg.merchantId || envMerchant;
  const saltKey = secrets.apiSecret || envSalt;
  const saltIndex = cfg.keyId || envSaltIndex || '1';
  const webhookSecret = secrets.webhookSecret || saltKey;
  const isLiveReady = cfg.isLiveReady || useEnvPhonePe;

  return {
    provider,
    mode,
    merchantId,
    merchantName: cfg.merchantName || 'Monika Industries',
    saltKey,
    saltIndex,
    webhookSecret,
    isLiveReady,
    webhookUrl: cfg.webhookUrl || `/api/gateway/webhook/${provider.toLowerCase()}`,
    successUrl: cfg.successUrl,
    failureUrl: cfg.failureUrl,
  };
}

function getPhonePeBaseUrl(mode: 'TEST' | 'LIVE'): string {
  return mode === 'LIVE'
    ? 'https://api.phonepe.com/apis/pg'
    : 'https://api-preprod.phonepe.com/apis/pg-sandbox';
}

function signPhonePeXVerify(base64Payload: string, endpoint: string, saltKey: string, saltIndex: string): string {
  const hash = crypto.createHash('sha256').update(`${base64Payload}${endpoint}${saltKey}`).digest('hex');
  return `${hash}###${saltIndex || '1'}`;
}

function verifyPhonePeXVerify(
  base64Payload: string,
  providedHeader: string,
  saltKey: string,
  saltIndex: string,
  endpoint = ''
): boolean {
  if (!base64Payload || !providedHeader || !saltKey) return false;
  const cleanHeader = providedHeader.trim();
  const candidates = [
    `${crypto.createHash('sha256').update(`${base64Payload}${endpoint}${saltKey}`).digest('hex')}###${saltIndex || '1'}`,
    `${crypto.createHash('sha256').update(`${base64Payload}${saltKey}`).digest('hex')}###${saltIndex || '1'}`,
  ];
  for (const expected of candidates) {
    if (cleanHeader.length === expected.length) {
      try {
        if (crypto.timingSafeEqual(Buffer.from(cleanHeader, 'utf8'), Buffer.from(expected, 'utf8'))) {
          return true;
        }
      } catch {
        // continue
      }
    }
  }
  return false;
}

const UPI_APP_ANDROID_PACKAGES: Record<string, string> = {
  PHONEPE: 'com.phonepe.app',
  GPAY: 'com.google.android.apps.nbu.paisa.user',
  PAYTM: 'net.one97.paytm',
  BHIM: 'in.org.npci.upiapp',
};

async function callPhonePePayApi(opts: {
  mode: 'TEST' | 'LIVE';
  merchantId: string;
  saltKey: string;
  saltIndex: string;
  merchantTransactionId: string;
  merchantUserId: string;
  amountPaise: number;
  callbackUrl: string;
  redirectUrl: string;
  mobileNumber?: string;
  channel: 'DYNAMIC_QR' | 'UPI_INTENT' | 'CARD' | 'NETBANKING';
  targetApp?: string;
}): Promise<{
  ok: boolean;
  code?: string;
  message?: string;
  qrData?: string;
  intentUrl?: string;
  redirectUrl?: string;
}> {
  const baseUrl = getPhonePeBaseUrl(opts.mode);
  const endpoint = '/pg/v1/pay';
  let paymentInstrument: Record<string, unknown>;
  if (opts.channel === 'DYNAMIC_QR') {
    paymentInstrument = { type: 'UPI_QR' };
  } else if (opts.channel === 'UPI_INTENT') {
    const pkg = opts.targetApp ? UPI_APP_ANDROID_PACKAGES[opts.targetApp.toUpperCase()] : undefined;
    paymentInstrument = pkg ? { type: 'UPI_INTENT', targetApp: pkg } : { type: 'UPI_INTENT' };
  } else {
    paymentInstrument = { type: 'PAY_PAGE' };
  }

  const payloadObj: Record<string, unknown> = {
    merchantId: opts.merchantId,
    merchantTransactionId: opts.merchantTransactionId,
    merchantUserId: opts.merchantUserId,
    amount: opts.amountPaise,
    redirectUrl: opts.redirectUrl,
    redirectMode: 'REDIRECT',
    callbackUrl: opts.callbackUrl,
    mobileNumber: opts.mobileNumber || undefined,
    paymentInstrument,
  };
  const base64Payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64');
  const xVerify = signPhonePeXVerify(base64Payload, endpoint, opts.saltKey, opts.saltIndex);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const resp = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-VERIFY': xVerify,
        accept: 'application/json',
      },
      body: JSON.stringify({ request: base64Payload }),
      signal: controller.signal,
    });
    const json = (await resp.json().catch(() => ({}))) as {
      success?: boolean;
      code?: string;
      message?: string;
      data?: {
        instrumentResponse?: {
          qrData?: string;
          intentUrl?: string;
          redirectInfo?: { url?: string };
        };
      };
    };
    const inst = json?.data?.instrumentResponse;
    if (!resp.ok || !json?.success) {
      return {
        ok: false,
        code: json?.code || `HTTP_${resp.status}`,
        message: json?.message || `PhonePe API rejected request (${resp.status})`,
      };
    }
    return {
      ok: true,
      code: json.code,
      message: json.message,
      qrData: inst?.qrData,
      intentUrl: inst?.intentUrl,
      redirectUrl: inst?.redirectInfo?.url,
    };
  } catch (err) {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      message: err instanceof Error ? err.message : 'Unable to reach PhonePe Payment Gateway.',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function callPhonePeStatusApi(opts: {
  mode: 'TEST' | 'LIVE';
  merchantId: string;
  saltKey: string;
  saltIndex: string;
  merchantTransactionId: string;
}): Promise<{
  ok: boolean;
  code?: string;
  state?: 'SUCCESS' | 'PENDING' | 'FAILED';
  transactionId?: string;
  utr?: string;
  amountPaise?: number;
  merchantId?: string;
  message?: string;
}> {
  const baseUrl = getPhonePeBaseUrl(opts.mode);
  const endpoint = `/pg/v1/status/${encodeURIComponent(opts.merchantId)}/${encodeURIComponent(opts.merchantTransactionId)}`;
  const xVerify = signPhonePeXVerify('', endpoint, opts.saltKey, opts.saltIndex);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const resp = await fetch(`${baseUrl}${endpoint}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-VERIFY': xVerify,
        'X-MERCHANT-ID': opts.merchantId,
        accept: 'application/json',
      },
      signal: controller.signal,
    });
    const json = (await resp.json().catch(() => ({}))) as {
      success?: boolean;
      code?: string;
      message?: string;
      data?: {
        merchantId?: string;
        merchantTransactionId?: string;
        transactionId?: string;
        amount?: number;
        state?: string;
        paymentInstrument?: { utr?: string };
      };
    };
    const code = String(json?.code || '');
    const txState = String(json?.data?.state || '').toUpperCase();
    if (code === 'PAYMENT_SUCCESS' || txState === 'COMPLETED') {
      return {
        ok: true,
        code,
        state: 'SUCCESS',
        transactionId: json.data?.transactionId,
        utr: json.data?.paymentInstrument?.utr,
        amountPaise: json.data?.amount,
        merchantId: json.data?.merchantId,
        message: json.message,
      };
    }
    if (code === 'PAYMENT_PENDING' || txState === 'PENDING') {
      return {
        ok: true,
        code,
        state: 'PENDING',
        message: json.message || 'Payment pending confirmation.',
      };
    }
    if (['PAYMENT_ERROR', 'PAYMENT_DECLINED', 'TIMED_OUT', 'PAYMENT_CANCELLED'].includes(code) || txState === 'FAILED') {
      return {
        ok: true,
        code,
        state: 'FAILED',
        message: json.message || 'Payment failed or expired at PhonePe.',
      };
    }
    return {
      ok: false,
      code: code || `HTTP_${resp.status}`,
      message: json.message || 'Unable to verify PhonePe transaction status.',
    };
  } catch (err) {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      message: err instanceof Error ? err.message : 'Status check request failed.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export function registerPaymentGatewayAndClosingRoutes(
  app: Express,
  ctx: PaymentGatewayRouteContext
): void {
  const { requireAuth, requireRoles, pushAudit, pushNotif, hasBillerWorkPerm, isShopAssignedToSalesman } = ctx;

  // ============================================================================
  // 1. ADMIN PAYMENT GATEWAY CONFIGURATION & LOGS (AES-256-GCM Encrypted Secrets)
  // ============================================================================

  app.get('/api/admin/gateway/config', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'viewPaymentControlCentre');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    res.json({
      config: getSafePaymentGatewayConfig(),
      logs: listPaymentGatewayLogs(150),
    });
  });

  app.put('/api/admin/gateway/config', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const b = req.body || {};
    const provider = String(b.provider || 'RAZORPAY').toUpperCase() as PaymentGatewayProvider;
    if (!VALID_PROVIDERS.includes(provider)) {
      res.status(400).json({ error: 'Invalid Payment Gateway Provider.' });
      return;
    }
    const mode = String(b.mode || 'TEST').toUpperCase() === 'LIVE' ? 'LIVE' : 'TEST';
    const merchantId = String(b.merchantId || '').trim();
    const merchantName = String(b.merchantName || 'Monika Industries').trim();
    const keyId = String(b.keyId || '').trim();
    const isActive = Boolean(b.isActive);

    if (isActive && (!merchantId || !keyId)) {
      res.status(400).json({
        error: 'Gateway सक्रिय करने के लिए Merchant ID और API Key ID दर्ज करना अनिवार्य है।',
      });
      return;
    }

    const updated = savePaymentGatewayConfig({
      provider,
      mode,
      merchantId,
      merchantName,
      keyId,
      apiSecret: b.apiSecret ? String(b.apiSecret) : undefined,
      webhookSecret: b.webhookSecret ? String(b.webhookSecret) : undefined,
      webhookUrl: b.webhookUrl ? String(b.webhookUrl) : undefined,
      successUrl: b.successUrl ? String(b.successUrl) : undefined,
      failureUrl: b.failureUrl ? String(b.failureUrl) : undefined,
      isActive,
      updatedBy: actor.name,
    });

    const state = loadState();
    insertPaymentGatewayLog({
      provider,
      eventType: 'CONFIG_UPDATED',
      status: updated.isLiveReady ? 'READY' : 'CONFIG_INCOMPLETE',
      amount: 0,
      signatureVerified: true,
      payloadSummary: `Updated by ${actor.name} · Mode: ${mode} · Active: ${isActive}`,
    });
    pushAudit(
      state,
      actor,
      'ADMIN_APPROVAL',
      `Payment Gateway Configured (${provider} · ${mode})`,
      `Merchant ID: ${merchantId || 'Unset'} · Active: ${isActive ? 'YES' : 'NO'}`,
      { module: 'PAYMENTS', status: updated.isLiveReady ? 'READY' : 'INCOMPLETE' }
    );
    saveState(state);
    res.json({ config: updated, logs: listPaymentGatewayLogs(150), bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/admin/gateway/test-connectivity', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const cfg = getSafePaymentGatewayConfig();
    const secrets = getDecryptedGatewaySecrets();
    const checks = [
      { key: 'isActive', label: 'Gateway Enabled', ok: cfg.isActive },
      { key: 'merchantId', label: 'Merchant ID Configured', ok: Boolean(cfg.merchantId) },
      { key: 'keyId', label: 'API Key / Salt ID Configured', ok: Boolean(cfg.keyId) },
      { key: 'apiSecret', label: 'Encrypted API Secret Stored', ok: Boolean(cfg.hasApiSecret && secrets.apiSecret) },
      { key: 'webhookSecret', label: 'Encrypted Webhook Secret Stored', ok: Boolean(cfg.hasWebhookSecret && secrets.webhookSecret) },
    ];
    const allOk = checks.every((c) => c.ok);
    insertPaymentGatewayLog({
      provider: cfg.provider,
      eventType: 'CONFIG_CHECK',
      status: allOk ? 'CREDENTIALS_VERIFIED' : 'CREDENTIALS_MISSING',
      amount: 0,
      signatureVerified: allOk,
      payloadSummary: `${actor.name} ran credential check (${cfg.mode})`,
      errorMessage: allOk ? undefined : 'Incomplete merchant credentials or webhook secret.',
    });
    res.json({
      ok: allOk,
      mode: cfg.mode,
      provider: cfg.provider,
      checks,
      message: allOk
        ? `${cfg.provider} (${cfg.mode}) credentials and encrypted webhook secrets are configured cleanly.`
        : 'Gateway setup incomplete: Admin must fill Merchant ID, Key ID, API Secret, Webhook Secret & activate gateway.',
    });
  });

  app.get('/api/admin/gateway/logs', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER' && !hasBillerWorkPerm(actor, 'viewPaymentControlCentre').allowed) {
      res.status(403).json({ error: 'Access denied to Payment Gateway logs.' });
      return;
    }
    res.json({ logs: listPaymentGatewayLogs(250) });
  });

  // ============================================================================
  // 2. SHOPKEEPER GATEWAY PAYMENT INITIATION + SIGNED CALLBACK / WEBHOOK
  // ============================================================================

  app.post('/api/gateway/create-order', requireAuth, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const retailerId = actor.role === 'RETAILER' ? actor.retailerId : String(b.retailerId || '').trim();
    const retailer = state.retailers.find((r) => r.id === retailerId);
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    if (actor.role === 'RETAILER') {
      const todayIso = new Date().toISOString().slice(0, 10);
      const restricted = state.shopkeeperRestrictions.find(
        (r) =>
          r.retailerId === retailer.id &&
          r.isActive &&
          (r.rightKey === 'ONLINE_PAYMENT' || r.rightKey === 'ACCOUNT_RESTRICTED') &&
          (!r.expiryDate || r.expiryDate >= todayIso)
      );
      if (restricted) {
        res.status(403).json({ error: `ऑनलाइन पेमेंट अधिकार अस्थायी रूप से बंद है: ${restricted.reason}` });
        return;
      }
    }

    const amount = Number(b.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'भुगतान राशि ₹0 से अधिक होनी चाहिए।' });
      return;
    }

    const cfg = getSafePaymentGatewayConfig();
    if (!cfg.isLiveReady) {
      insertPaymentGatewayLog({
        provider: cfg.provider,
        eventType: 'ORDER_CREATE_BLOCKED',
        retailerId: retailer.id,
        amount,
        status: 'UNCONFIGURED',
        signatureVerified: false,
        errorMessage: 'Gateway merchant credentials not configured or inactive.',
      });
      res.status(412).json({
        gatewayConfigured: false,
        config: cfg,
        error: 'Payment Gateway अभी Admin द्वारा सक्रिय/कॉन्फ़िगर नहीं किया गया है। कृपया Direct UPI / QR या Bank Transfer से भुगतान कर UTR दर्ज करें।',
      });
      return;
    }

    // Validate allocation & overpayment rule
    const allocatedInvoices: PaymentAllocationItem[] | undefined = Array.isArray(b.allocatedInvoices)
      ? b.allocatedInvoices
          .map((ai: Record<string, unknown>) => ({
            orderId: String(ai.orderId || ''),
            invoiceNumber: ai.invoiceNumber ? String(ai.invoiceNumber) : undefined,
            orderNumber: ai.orderNumber ? String(ai.orderNumber) : undefined,
            amount: Number(ai.amount || 0),
          }))
          .filter((ai: PaymentAllocationItem) => ai.orderId && ai.amount > 0)
      : undefined;

    if (allocatedInvoices && allocatedInvoices.length > 0 && retailer.allowAdvancePayment !== true) {
      let totalRemaining = 0;
      for (const ai of allocatedInvoices) {
        const ord = state.orders.find((o) => o.id === ai.orderId && o.retailerId === retailer.id);
        if (!ord) continue;
        const billed = Number(ord.busyInvoiceAmount ?? ord.totalAmount ?? 0);
        let paid = 0;
        state.payments.forEach((p) => {
          if (p.status !== 'VERIFIED' || p.retailerId !== retailer.id) return;
          if (Array.isArray(p.allocatedInvoices) && p.allocatedInvoices.length > 0) {
            p.allocatedInvoices.forEach((x) => {
              if (x.orderId === ord.id) paid += Number(x.amount || 0);
            });
          } else if (p.orderId === ord.id || (ord.busyInvoiceNumber && p.invoiceNumber === ord.busyInvoiceNumber)) {
            paid += Number(p.amount || 0);
          }
        });
        totalRemaining += Math.max(0, billed - paid);
      }
      if (amount > totalRemaining + 0.01) {
        res.status(400).json({
          error: `भुगतान राशि चयनित बिलों के शेष (₹${totalRemaining.toFixed(2)}) से अधिक नहीं हो सकती।`,
        });
        return;
      }
    }

    const gatewayOrderId = `mi_${cfg.provider.toLowerCase()}_ord_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const receiptNumber = nextFinancialYearReceiptNumber('MI/RCPT');
    const nowIso = new Date().toISOString();

    const mode = (b.paymentChannel || b.mode || 'UPI') as PaymentCollection['mode'];
    const pendingPayment: PaymentCollection = {
      id: `pay-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      village: retailer.village,
      orderId: b.orderId ? String(b.orderId) : allocatedInvoices?.[0]?.orderId,
      invoiceNumber: b.invoiceNumber ? String(b.invoiceNumber) : allocatedInvoices?.[0]?.invoiceNumber,
      allocatedInvoices,
      paymentPurpose: allocatedInvoices?.length || b.orderId ? 'INVOICE_WISE' : 'MANUAL_ON_ACCOUNT',
      paymentMethodSnapshot: {
        modeLabel: `${cfg.provider} (${cfg.mode}) · ${mode}`,
      },
      paymentDate: nowIso.slice(0, 10),
      amount,
      mode,
      collectedByRole: actor.role === 'RETAILER' ? 'RETAILER' : isAdminRole(actor.role) ? 'ADMIN' : 'SALESMAN',
      collectorId: actor.id,
      collectorName: actor.name,
      gatewayProvider: cfg.provider,
      gatewayMode: cfg.mode,
      gatewayOrderId,
      gatewayVerified: false,
      submittedFromAlternatePhone: Boolean(b.submittedFromAlternatePhone),
      payerName: b.payerName ? String(b.payerName).trim() : undefined,
      payerPhone: b.payerPhone ? String(b.payerPhone).trim() : undefined,
      receiptNumber,
      timestamp: nowIso,
      status: 'PENDING_APPROVAL',
      verificationStatus: 'UNDER_VERIFICATION',
      verificationDueAt: get24HourVerificationDueIso(),
      previousOutstandingSnapshot: retailer.currentDue,
      notes: b.notes ? String(b.notes).trim() : `Gateway checkout initiated (${cfg.provider} · ${cfg.mode})`,
    };
    state.payments.unshift(pendingPayment);
    state.paymentVerificationHistory.unshift({
      id: `pvh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      paymentId: pendingPayment.id,
      receiptNumber,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      previousStatus: 'NONE',
      newStatus: 'UNDER_VERIFICATION',
      action: 'SUBMITTED',
      allocatedInvoices,
      remarks: `Gateway Order ${gatewayOrderId} initiated (${cfg.provider})`,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: nowIso,
    });

    insertPaymentGatewayLog({
      provider: cfg.provider,
      eventType: 'ORDER_CREATED',
      gatewayOrderId,
      paymentId: pendingPayment.id,
      retailerId: retailer.id,
      amount,
      status: 'INITIATED',
      signatureVerified: true,
      payloadSummary: `Channel: ${mode} · Receipt: ${receiptNumber}`,
    });
    saveState(state);

    res.status(201).json({
      gatewayConfigured: true,
      provider: cfg.provider,
      mode: cfg.mode,
      keyId: cfg.keyId,
      merchantId: cfg.merchantId,
      merchantName: cfg.merchantName,
      gatewayOrderId,
      paymentId: pendingPayment.id,
      receiptNumber,
      amount,
      currency: 'INR',
      successUrl: cfg.successUrl,
      failureUrl: cfg.failureUrl,
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });

  // Shared HMAC-SHA256 + PhonePe X-VERIFY verified webhook / gateway callback settlement handler
  function handleSignedGatewayWebhook(req: AuthedRequest, res: Response, expectedProvider?: string): void {
    const rt = getEffectiveGatewayRuntime();
    const cfg = getSafePaymentGatewayConfig();
    const secrets = getDecryptedGatewaySecrets();
    const secretToUse = rt.webhookSecret || rt.saltKey || secrets.webhookSecret || secrets.apiSecret;
    if (!rt.isLiveReady || !secretToUse) {
      res.status(412).json({
        error: 'Gateway credentials or webhook secret not configured on server.',
      });
      return;
    }
    if (expectedProvider && expectedProvider.toUpperCase() !== rt.provider) {
      insertPaymentGatewayLog({
        provider: expectedProvider.toUpperCase(),
        eventType: 'WEBHOOK_PROVIDER_MISMATCH',
        status: 'REJECTED',
        amount: 0,
        signatureVerified: false,
        errorMessage: `Webhook sent for ${expectedProvider} while configured provider is ${rt.provider}`,
      });
      res.status(400).json({ error: `Configured provider is ${rt.provider}, not ${expectedProvider}.` });
      return;
    }

    const headerSig =
      (req.headers['x-verify'] as string | undefined) ||
      (req.headers['x-razorpay-signature'] as string | undefined) ||
      (req.headers['x-webhook-signature'] as string | undefined) ||
      String(req.body?.signature || '');

    // Support PhonePe standard base64 payload callback: { response: "<base64>" } + X-VERIFY header
    let parsedBody: Record<string, unknown> = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    let phonePeVerified = false;
    if (typeof parsedBody.response === 'string' && parsedBody.response.trim()) {
      const b64 = parsedBody.response.trim();
      phonePeVerified = verifyPhonePeXVerify(b64, headerSig, rt.saltKey || secretToUse, rt.saltIndex);
      if (phonePeVerified) {
        try {
          const decoded = JSON.parse(Buffer.from(b64, 'base64').toString('utf8')) as {
            code?: string;
            message?: string;
            data?: {
              merchantId?: string;
              merchantTransactionId?: string;
              transactionId?: string;
              amount?: number;
              state?: string;
              paymentInstrument?: { utr?: string };
            };
          };
          const d = decoded.data || {};
          parsedBody = {
            ...parsedBody,
            merchantId: d.merchantId,
            gatewayOrderId: d.merchantTransactionId,
            gatewayPaymentId: d.transactionId,
            utr: d.paymentInstrument?.utr || d.transactionId,
            amountPaise: d.amount,
            status:
              decoded.code === 'PAYMENT_SUCCESS' || String(d.state || '').toUpperCase() === 'COMPLETED'
                ? 'SUCCESS'
                : decoded.code === 'PAYMENT_PENDING' || String(d.state || '').toUpperCase() === 'PENDING'
                ? 'PENDING'
                : 'FAILED',
            errorMessage: decoded.message,
          };
        } catch {
          phonePeVerified = false;
        }
      }
    }

    const gatewayOrderId = String(parsedBody?.gatewayOrderId || parsedBody?.orderId || '').trim();
    const gatewayPaymentId = String(parsedBody?.gatewayPaymentId || parsedBody?.paymentId || '').trim();
    const rawBodyStr = req.rawBody || JSON.stringify(req.body || {});
    const canonicalOrderPayStr = `${gatewayOrderId}|${gatewayPaymentId}`;

    const signatureValid =
      phonePeVerified ||
      verifyHmacSignature(rawBodyStr, headerSig, secrets.webhookSecret || rt.webhookSecret || secrets.apiSecret || rt.saltKey) ||
      (Boolean(gatewayOrderId && gatewayPaymentId) &&
        verifyHmacSignature(canonicalOrderPayStr, headerSig, secrets.apiSecret || rt.saltKey || secrets.webhookSecret || rt.webhookSecret));

    if (!signatureValid) {
      insertPaymentGatewayLog({
        provider: rt.provider,
        eventType: 'WEBHOOK_SIGNATURE_FAILED',
        gatewayOrderId: gatewayOrderId || undefined,
        gatewayPaymentId: gatewayPaymentId || undefined,
        status: 'UNAUTHORIZED',
        amount: Number(parsedBody?.amount || 0),
        signatureVerified: false,
        errorMessage: 'HMAC / X-VERIFY signature mismatch or missing.',
      });
      res.status(401).json({ error: 'Invalid payment gateway signature.' });
      return;
    }

    // Verify merchantId when provided
    if (parsedBody.merchantId && rt.merchantId && String(parsedBody.merchantId) !== rt.merchantId) {
      insertPaymentGatewayLog({
        provider: rt.provider,
        eventType: 'WEBHOOK_MERCHANT_MISMATCH',
        gatewayOrderId: gatewayOrderId || undefined,
        status: 'REJECTED',
        amount: 0,
        signatureVerified: true,
        errorMessage: `Merchant mismatch (${String(parsedBody.merchantId)} vs ${rt.merchantId})`,
      });
      res.status(400).json({ error: 'Merchant ID mismatch.' });
      return;
    }

    const state = loadState();
    const nowIso = new Date().toISOString();
    const gatewayStatus = String(parsedBody?.status || 'SUCCESS').toUpperCase();

    // Idempotency guard on duplicate gatewayPaymentId
    if (
      gatewayPaymentId &&
      state.payments.some((p) => p.gatewayPaymentId === gatewayPaymentId && p.verificationStatus !== 'UNDER_VERIFICATION' && p.verificationStatus !== 'INITIATED')
    ) {
      res.json({ ok: true, idempotent: true, message: 'Gateway payment already recorded.' });
      return;
    }

    // Check if this webhook belongs to a Salesman Dynamic QR Intent
    const qrIntent = gatewayOrderId ? getDynamicQrIntent(gatewayOrderId) : null;
    if (qrIntent) {
      if (qrIntent.status === 'PAID') {
        res.json({ ok: true, idempotent: true, qrIntent, message: 'Dynamic QR already settled.' });
        return;
      }
      if (qrIntent.status !== 'PENDING') {
        insertPaymentGatewayLog({
          provider: rt.provider,
          eventType: 'QR_INTENT_INACTIVE',
          gatewayOrderId,
          gatewayPaymentId,
          dynamicQrId: qrIntent.id,
          retailerId: qrIntent.retailerId,
          salesmanId: qrIntent.salesmanId,
          amount: qrIntent.amount,
          status: qrIntent.status,
          signatureVerified: true,
          errorMessage: `Ignored callback for ${qrIntent.status} QR (${qrIntent.invalidatedReason || ''})`,
        });
        res.status(409).json({
          error: `Dynamic QR ${qrIntent.intentCode} is ${qrIntent.status} and cannot accept settlement.`,
        });
        return;
      }

      if (gatewayStatus === 'FAILED') {
        qrIntent.status = 'FAILED';
        qrIntent.updatedAt = nowIso;
        saveDynamicQrIntent(qrIntent);
        insertPaymentGatewayLog({
          provider: rt.provider,
          eventType: 'QR_PAYMENT_FAILED',
          gatewayOrderId,
          gatewayPaymentId,
          dynamicQrId: qrIntent.id,
          retailerId: qrIntent.retailerId,
          salesmanId: qrIntent.salesmanId,
          amount: qrIntent.amount,
          status: 'FAILED',
          signatureVerified: true,
        });
        res.json({ ok: true, qrIntent });
        return;
      }

      const retailer = state.retailers.find((r) => r.id === qrIntent.retailerId);
      const salesman = state.users.find((u) => u.id === qrIntent.salesmanId);
      if (!retailer) {
        res.status(404).json({ error: 'Retailer linked to QR not found.' });
        return;
      }
      const prevOutstanding = calculateShopkeeperOutstanding(state, retailer.id).currentOutstanding;
      const officialRcpt = nextFinancialYearReceiptNumber('MI/RCPT');
      const scRcpt = nextFinancialYearReceiptNumber('MI/SC');

      const isDeliveryCollector = qrIntent.collectorRole === 'DELIVERY_BOY';
      const qrPay: PaymentCollection = {
        id: `pay-qr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        village: retailer.village,
        orderId: qrIntent.orderId || qrIntent.allocatedInvoices?.[0]?.orderId,
        invoiceNumber: qrIntent.allocatedInvoices?.[0]?.invoiceNumber,
        allocatedInvoices: qrIntent.allocatedInvoices,
        paymentPurpose: qrIntent.allocatedInvoices?.length || qrIntent.orderId ? 'INVOICE_WISE' : 'MANUAL_ON_ACCOUNT',
        paymentMethodSnapshot: {
          modeLabel: `Dynamic QR (${rt.provider} · ${rt.mode})`,
        },
        paymentDate: nowIso.slice(0, 10),
        amount: qrIntent.amount,
        mode: 'UPI',
        collectedByRole: isDeliveryCollector ? 'DELIVERY_BOY' : 'SALESMAN',
        collectorId: salesman?.id || qrIntent.salesmanId,
        collectorName: salesman?.name || qrIntent.salesmanName || (isDeliveryCollector ? 'Delivery Boy' : 'Salesman'),
        upiTxnId: gatewayPaymentId || String(parsedBody?.utr || qrIntent.intentCode),
        gatewayProvider: rt.provider,
        gatewayMode: rt.mode,
        gatewayOrderId: qrIntent.gatewayOrderId || qrIntent.intentCode,
        gatewayPaymentId: gatewayPaymentId || `gwpay-${Date.now()}`,
        gatewayVerified: true,
        dynamicQrIntentId: qrIntent.id,
        receiptSourceType: 'SYSTEM',
        systemCollectionReceiptNumber: scRcpt,
        receiptNumber: officialRcpt,
        previousOutstandingSnapshot: prevOutstanding,
        timestamp: nowIso,
        verifiedAt: nowIso,
        verifiedById: 'SYSTEM_GATEWAY',
        verifiedByName: `${rt.provider} Webhook Verified`,
        status: 'VERIFIED',
        verificationStatus: 'VERIFIED',
        notes: `Auto-verified via Salesman Dynamic QR (${qrIntent.intentCode})`,
      };
      state.payments.unshift(qrPay);
      const remainingAfter = syncRetailerOutstandingFromLedger(state, retailer.id);
      qrPay.remainingOutstandingSnapshot = remainingAfter;

      if (isDeliveryCollector) {
        const dcEntry: DeliveryCollectionEntry = {
          id: `dcol-qr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          receiptNumber: officialRcpt,
          orderId: qrPay.orderId,
          orderNumber: qrIntent.orderId ? state.orders.find((o) => o.id === qrIntent.orderId)?.orderNumber : undefined,
          busyInvoiceNumber: qrPay.invoiceNumber,
          retailerId: retailer.id,
          retailerName: retailer.shopName,
          village: retailer.village,
          deliveryBoyId: salesman?.id || qrIntent.salesmanId,
          deliveryBoyEmployeeId: salesman?.employeeId,
          deliveryBoyName: salesman?.name || qrIntent.salesmanName || 'Delivery Boy',
          instructionType: 'COLLECT_AS_PER_INSTRUCTION',
          amountCollected: qrIntent.amount,
          method: 'UPI',
          paymentStatus: 'UPI_ONLINE',
          gatewayVerified: true,
          utrRef: qrPay.upiTxnId,
          notes: `Gateway Verified Dynamic QR (${qrIntent.intentCode})`,
          verificationStatus: 'VERIFIED',
          verifiedById: 'SYSTEM_GATEWAY',
          verifiedByName: `${rt.provider} Webhook Verified`,
          verifiedAt: nowIso,
          busyReconciled: false,
          immutable: true,
          collectedAt: nowIso,
        };
        state.deliveryCollectionEntries.unshift(dcEntry);
      } else {
        const scEntry: SalesmanCollectionEntry = {
          id: `scol-qr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          receiptNumber: officialRcpt,
          systemCollectionReceiptNumber: scRcpt,
          receiptSourceType: 'SYSTEM',
          salesmanId: salesman?.id || qrIntent.salesmanId,
          salesmanEmployeeId: salesman?.employeeId,
          salesmanName: salesman?.name || qrIntent.salesmanName || 'Salesman',
          retailerId: retailer.id,
          retailerCode: retailer.retailerCode,
          retailerName: retailer.shopName,
          village: retailer.village,
          orderId: qrPay.orderId,
          invoiceNumber: qrPay.invoiceNumber,
          amount: qrIntent.amount,
          mode: 'UPI',
          utrRef: qrPay.upiTxnId,
          gatewayProvider: rt.provider,
          gatewayPaymentId: qrPay.gatewayPaymentId,
          dynamicQrIntentId: qrIntent.id,
          remarks: `Auto-verified Dynamic QR (${qrIntent.intentCode})`,
          collectedAt: nowIso,
          serverTimestamp: nowIso,
          collectionDate: nowIso.slice(0, 10),
          verificationStatus: 'VERIFIED',
          verifiedById: 'SYSTEM_GATEWAY',
          verifiedByName: `${rt.provider} Webhook Verified`,
          verifiedAt: nowIso,
          busyReconciled: false,
          allocatedInvoices: qrIntent.allocatedInvoices,
          immutable: true,
        };
        state.salesmanCollectionEntries.unshift(scEntry);
      }

      state.paymentVerificationHistory.unshift({
        id: `pvh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        paymentId: qrPay.id,
        receiptNumber: officialRcpt,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        previousStatus: 'PENDING_QR',
        newStatus: 'VERIFIED',
        action: 'VERIFY',
        allocatedInvoices: qrPay.allocatedInvoices,
        remarks: `Dynamic QR ${qrIntent.intentCode} webhook verified (${qrPay.gatewayPaymentId})`,
        actorId: salesman?.id || qrIntent.salesmanId,
        actorName: `${rt.provider} Webhook`,
        actorRole: 'ADMIN',
        timestamp: nowIso,
      });

      qrIntent.status = 'PAID';
      qrIntent.paidPaymentId = qrPay.id;
      qrIntent.finalReceiptNumber = officialRcpt;
      qrIntent.updatedAt = nowIso;
      saveDynamicQrIntent(qrIntent);

      if (salesman?.role === 'SALESMAN') {
        recordEmployeeActivity(state, {
          employeeId: salesman.id,
          employeeCode: salesman.employeeId,
          employeeName: salesman.name,
          employeeRole: 'SALESMAN',
          activityType: 'PAYMENT_COLLECTED',
          retailerId: retailer.id,
          retailerName: retailer.shopName,
          shopName: retailer.shopName,
          village: retailer.village,
          collectionAmount: qrIntent.amount,
          paymentMode: 'DYNAMIC_QR',
          status: 'VERIFIED',
          remarks: `${officialRcpt} · ₹${qrIntent.amount} (Auto-Verified Dynamic QR)`,
          timestamp: nowIso,
        });
      }

      pushNotif(state, {
        title: `Dynamic QR Paid ₹${qrIntent.amount}: ${officialRcpt}`,
        message: `${retailer.shopName} paid ₹${qrIntent.amount} via Dynamic QR (${qrIntent.intentCode}). Balance: ₹${remainingAfter}.`,
        hindiMessage: `${retailer.shopName} का ₹${qrIntent.amount} Dynamic QR भुगतान स्वतः सत्यापित हो गया (रसीद: ${officialRcpt})।`,
        type: 'PAYMENT',
        targetRole: 'RETAILER',
        targetUserId: state.users.find((u) => u.retailerId === retailer.id)?.id,
        relatedId: qrPay.id,
      });
      pushNotif(state, {
        title: `QR Payment Verified ₹${qrIntent.amount}`,
        message: `${retailer.shopName} Dynamic QR settled (${officialRcpt}).`,
        hindiMessage: `${retailer.shopName} से ₹${qrIntent.amount} QR पेमेंट प्राप्त व सत्यापित।`,
        type: 'PAYMENT',
        targetRole: 'SALESMAN',
        targetUserId: qrIntent.salesmanId,
        relatedId: qrPay.id,
      });
      pushAudit(
        state,
        { id: salesman?.id, name: `${rt.provider} Webhook`, role: 'ADMIN' },
        'PAYMENT_COLLECT',
        `Dynamic QR Verified ${officialRcpt}`,
        `${retailer.shopName} · ₹${qrIntent.amount} · QR ${qrIntent.intentCode} · Prev ₹${prevOutstanding} → Bal ₹${remainingAfter}`,
        { amount: qrIntent.amount, badge: 'VERIFIED', relatedId: qrPay.id }
      );
      insertPaymentGatewayLog({
        provider: rt.provider,
        eventType: 'QR_PAYMENT_VERIFIED',
        gatewayOrderId,
        gatewayPaymentId: qrPay.gatewayPaymentId,
        dynamicQrId: qrIntent.id,
        paymentId: qrPay.id,
        retailerId: retailer.id,
        salesmanId: qrIntent.salesmanId,
        amount: qrIntent.amount,
        status: 'VERIFIED',
        signatureVerified: true,
        payloadSummary: `Receipt: ${officialRcpt} · Remaining Outstanding: ₹${remainingAfter}`,
      });
      saveState(state);
      res.json({ ok: true, qrIntent, payment: qrPay });
      return;
    }

    // Otherwise settle Shopkeeper Gateway Order into SUCCESS_UNDER_VERIFICATION (never auto-deducts outstanding!)
    const pay = state.payments.find(
      (p) => (gatewayOrderId && p.gatewayOrderId === gatewayOrderId) || (parsedBody?.paymentId && p.id === String(parsedBody.paymentId))
    );
    if (!pay) {
      res.status(404).json({ error: 'Matching gateway payment order not found.' });
      return;
    }

    // Amount tamper check
    if (typeof parsedBody.amountPaise === 'number' && Math.abs(parsedBody.amountPaise - Math.round(pay.amount * 100)) > 1) {
      insertPaymentGatewayLog({
        provider: rt.provider,
        eventType: 'GATEWAY_AMOUNT_MISMATCH',
        gatewayOrderId: pay.gatewayOrderId,
        paymentId: pay.id,
        retailerId: pay.retailerId,
        amount: pay.amount,
        status: 'REJECTED',
        signatureVerified: true,
        errorMessage: `Amount mismatch: expected ${Math.round(pay.amount * 100)}p, received ${parsedBody.amountPaise}p`,
      });
      res.status(400).json({ error: 'Payment amount mismatch detected.' });
      return;
    }

    if (gatewayStatus === 'PENDING') {
      res.json({ ok: true, state: 'PENDING', payment: pay });
      return;
    }

    if (gatewayStatus === 'FAILED') {
      pay.status = 'FAILED';
      pay.verificationStatus = 'FAILED';
      pay.gatewayPaymentId = gatewayPaymentId || pay.gatewayPaymentId;
      pay.adminRemarks = String(parsedBody?.errorMessage || 'Payment failed at gateway');
      insertPaymentGatewayLog({
        provider: rt.provider,
        eventType: 'GATEWAY_PAYMENT_FAILED',
        gatewayOrderId: pay.gatewayOrderId,
        gatewayPaymentId: pay.gatewayPaymentId,
        paymentId: pay.id,
        retailerId: pay.retailerId,
        amount: pay.amount,
        status: 'FAILED',
        signatureVerified: true,
        errorMessage: pay.adminRemarks,
      });
      saveState(state);
      res.json({ ok: true, payment: pay });
      return;
    }

    if (pay.verificationStatus === 'VERIFIED' || pay.verificationStatus === 'SUCCESS_UNDER_VERIFICATION') {
      res.json({ ok: true, idempotent: true, payment: pay });
      return;
    }

    // Validated gateway callback -> STRICTLY SUCCESS_UNDER_VERIFICATION with 24h verification SLA (manual Biller/Admin verify required)
    const prevVerStatus = String(pay.verificationStatus || 'UNDER_VERIFICATION');
    pay.gatewayPaymentId = gatewayPaymentId || `gwpay-${Date.now()}`;
    pay.gatewayVerified = false;
    pay.upiTxnId = pay.upiTxnId || String(parsedBody?.utr || pay.gatewayPaymentId);
    pay.status = 'PENDING_APPROVAL';
    pay.verificationStatus = 'SUCCESS_UNDER_VERIFICATION';
    pay.verificationDueAt = get24HourVerificationDueIso();
    state.paymentVerificationHistory.unshift({
      id: `pvh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      paymentId: pay.id,
      receiptNumber: pay.receiptNumber,
      retailerId: pay.retailerId,
      retailerName: pay.retailerName,
      previousStatus: prevVerStatus,
      newStatus: 'SUCCESS_UNDER_VERIFICATION',
      action: 'SUBMITTED',
      remarks: `Gateway callback verified (${pay.gatewayPaymentId}). 24-hour Admin/Biller verification queue assigned.`,
      actorId: 'GATEWAY_WEBHOOK',
      actorName: `${rt.provider} Webhook`,
      actorRole: 'ADMIN',
      timestamp: nowIso,
    });
    pushNotif(state, {
      title: `Gateway Success – Verification Required (24h SLA): ${pay.receiptNumber}`,
      message: `${pay.retailerName} paid ₹${pay.amount} via ${rt.provider}. Please verify settlement within 24 hours.`,
      hindiMessage: `${pay.retailerName} का ₹${pay.amount} गेटवे भुगतान प्राप्त हुआ (सत्यापन लंबित - 24 घंटे SLA)।`,
      type: 'PAYMENT',
      targetRole: 'BILLER',
      relatedId: pay.id,
    });
    pushNotif(state, {
      title: `Gateway Payment Received – Under Verification`,
      message: `Your payment of ₹${pay.amount} (${pay.receiptNumber}) is received and under Admin/Biller verification.`,
      hindiMessage: `आपका ₹${pay.amount} भुगतान प्राप्त हो गया है और Admin/Biller सत्यापन के अधीन है (रसीद: ${pay.receiptNumber})।`,
      type: 'PAYMENT',
      targetRole: 'RETAILER',
      targetUserId: state.users.find((u) => u.retailerId === pay.retailerId)?.id,
      relatedId: pay.id,
    });
    insertPaymentGatewayLog({
      provider: rt.provider,
      eventType: 'GATEWAY_PAYMENT_SUCCESS_UNDER_VERIFICATION',
      gatewayOrderId: pay.gatewayOrderId,
      gatewayPaymentId: pay.gatewayPaymentId,
      paymentId: pay.id,
      retailerId: pay.retailerId,
      amount: pay.amount,
      status: 'SUCCESS_UNDER_VERIFICATION',
      signatureVerified: true,
      payloadSummary: `Receipt: ${pay.receiptNumber} · Verification Due: ${pay.verificationDueAt}`,
    });
    saveState(state);
    res.json({ ok: true, payment: pay });
  }

  app.post('/api/gateway/verify-callback', requireAuth, (req: AuthedRequest, res: Response) => {
    handleSignedGatewayWebhook(req, res);
  });

  app.post('/api/gateway/webhook', (req: AuthedRequest, res: Response) => {
    handleSignedGatewayWebhook(req, res);
  });

  app.post('/api/gateway/webhook/:provider', (req: AuthedRequest, res: Response) => {
    handleSignedGatewayWebhook(req, res, String(req.params.provider || ''));
  });

  app.post('/api/gateway/phonepe/webhook', (req: AuthedRequest, res: Response) => {
    handleSignedGatewayWebhook(req, res, 'PHONEPE');
  });

  // ============================================================================
  // 2B. SHOPKEEPER PAY-AMOUNT PHONEPE PG INITIATION, QR REFRESH & STATUS POLLING
  // ============================================================================

  async function issueShopkeeperPhonePePayment(req: AuthedRequest, res: Response, forcedPreviousPaymentId?: string) {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const retailerId = actor.role === 'RETAILER' ? actor.retailerId : String(b.retailerId || '').trim();
    const retailer = state.retailers.find((r) => r.id === retailerId);
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }

    if (actor.role === 'RETAILER') {
      const todayIso = new Date().toISOString().slice(0, 10);
      const restricted = state.shopkeeperRestrictions.find(
        (r) =>
          r.retailerId === retailer.id &&
          r.isActive &&
          (r.rightKey === 'ONLINE_PAYMENT' || r.rightKey === 'ACCOUNT_RESTRICTED') &&
          (!r.expiryDate || r.expiryDate >= todayIso)
      );
      if (restricted) {
        res.status(403).json({ error: `ऑनलाइन पेमेंट अधिकार अस्थायी रूप से बंद है: ${restricted.reason}` });
        return;
      }
    }

    const rawAmount = Number(b.amount || 0);
    if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
      res.status(400).json({ error: 'भुगतान राशि ₹0 से अधिक होनी चाहिए।' });
      return;
    }
    const amount = Number(rawAmount.toFixed(2));
    const summary = calculateShopkeeperOutstanding(state, retailer.id);
    if (!retailer.allowAdvancePayment) {
      if (summary.currentOutstanding <= 0) {
        res.status(400).json({
          error: 'आपका वर्तमान बकाया ₹0 है। एडवांस भुगतान की अनुमति के लिए Admin से संपर्क करें।',
        });
        return;
      }
      if (amount > summary.currentOutstanding + 0.01) {
        res.status(400).json({
          error: `भुगतान राशि वर्तमान बकाया (₹${summary.currentOutstanding.toLocaleString('en-IN')}) से अधिक नहीं हो सकती।`,
        });
        return;
      }
    }

    const rt = getEffectiveGatewayRuntime();
    if (!rt.isLiveReady) {
      insertPaymentGatewayLog({
        provider: rt.provider,
        eventType: 'SHOPKEEPER_PAY_BLOCKED',
        retailerId: retailer.id,
        amount,
        status: 'UNCONFIGURED',
        signatureVerified: false,
        errorMessage: 'Online payment gateway merchant credentials are not configured by Admin.',
      });
      res.status(412).json({
        gatewayConfigured: false,
        provider: rt.provider,
        error: 'ऑनलाइन भुगतान गेटवे (PhonePe) अभी Admin द्वारा सक्रिय नहीं किया गया है।',
      });
      return;
    }

    // Supersede any expired / previous pending QR attempt if requested (Refresh QR)
    const nowIso = new Date().toISOString();
    if (forcedPreviousPaymentId) {
      const prev = state.payments.find(
        (p) => p.id === forcedPreviousPaymentId && p.retailerId === retailer.id && p.verificationStatus === 'INITIATED'
      );
      if (prev) {
        prev.status = 'FAILED';
        prev.verificationStatus = 'FAILED';
        prev.adminRemarks = 'Superseded by refreshed Dynamic QR';
      }
    }

    const channel = (['DYNAMIC_QR', 'UPI_INTENT', 'CARD', 'NETBANKING'].includes(String(b.channel || '').toUpperCase())
      ? String(b.channel).toUpperCase()
      : 'DYNAMIC_QR') as 'DYNAMIC_QR' | 'UPI_INTENT' | 'CARD' | 'NETBANKING';
    const targetApp = b.targetApp ? String(b.targetApp).toUpperCase() : undefined;

    const merchantTransactionId = `MI_PG_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const appOrigin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const callbackUrl = `${appOrigin}/api/gateway/phonepe/webhook`;
    const redirectUrl = rt.successUrl || `${appOrigin}/?pgTxn=${encodeURIComponent(merchantTransactionId)}`;

    // Execute live / sandbox PhonePe API request when PhonePe is the configured gateway
    let qrPayload = '';
    let qrImageUrl = '';
    let intentUrl = '';
    let redirectLaunchUrl = '';

    if (rt.provider === 'PHONEPE') {
      const apiRes = await callPhonePePayApi({
        mode: rt.mode,
        merchantId: rt.merchantId,
        saltKey: rt.saltKey,
        saltIndex: rt.saltIndex,
        merchantTransactionId,
        merchantUserId: retailer.id,
        amountPaise: Math.round(amount * 100),
        callbackUrl,
        redirectUrl,
        mobileNumber: retailer.phone ? retailer.phone.replace(/\D/g, '').slice(-10) : undefined,
        channel,
        targetApp,
      });

      if (!apiRes.ok) {
        insertPaymentGatewayLog({
          provider: 'PHONEPE',
          eventType: 'PHONEPE_INITIATE_FAILED',
          gatewayOrderId: merchantTransactionId,
          retailerId: retailer.id,
          amount,
          status: apiRes.code || 'API_ERROR',
          signatureVerified: true,
          errorMessage: apiRes.message,
        });
        res.status(502).json({
          gatewayConfigured: true,
          provider: 'PHONEPE',
          error: apiRes.message || 'PhonePe gateway failed to generate payment session. Please verify PhonePe merchant credentials.',
        });
        return;
      }

      qrPayload = apiRes.qrData || apiRes.intentUrl || '';
      intentUrl = apiRes.intentUrl || (apiRes.qrData?.startsWith('upi://') ? apiRes.qrData : '');
      redirectLaunchUrl = apiRes.redirectUrl || '';
      if (channel === 'DYNAMIC_QR' && qrPayload) {
        qrImageUrl = await QRCode.toDataURL(qrPayload, { width: 320, margin: 2 });
      }
    } else {
      // Other configured gateway providers: produce dynamic transaction order ref (still never static QR or auto-success)
      redirectLaunchUrl = redirectUrl;
      if (channel === 'DYNAMIC_QR') {
        const primaryUpi = state.upiAccounts.find((u) => u.isActive && u.isPrimary) || state.upiAccounts.find((u) => u.isActive);
        const pa = primaryUpi?.upiId || `${rt.merchantId}@${rt.provider.toLowerCase()}`;
        qrPayload = `upi://pay?pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(rt.merchantName)}&tr=${encodeURIComponent(merchantTransactionId)}&tn=${encodeURIComponent(`Pay Monika Industries`)}&am=${amount.toFixed(2)}&cu=INR`;
        qrImageUrl = await QRCode.toDataURL(qrPayload, { width: 320, margin: 2 });
      }
    }

    const receiptNumber = nextFinancialYearReceiptNumber('MI/RCPT');
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    const mappedMode: PaymentCollection['mode'] =
      channel === 'CARD'
        ? 'CARD'
        : channel === 'NETBANKING'
        ? 'NETBANKING'
        : targetApp === 'GPAY'
        ? 'GPAY'
        : targetApp === 'PAYTM'
        ? 'PAYTM'
        : targetApp === 'PHONEPE' || channel === 'DYNAMIC_QR'
        ? 'PHONEPE_QR'
        : 'UPI';

    const pendingPayment: PaymentCollection = {
      id: `pay-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      village: retailer.village,
      paymentPurpose: 'MANUAL_ON_ACCOUNT',
      paymentMethodSnapshot: {
        modeLabel: `${rt.provider} (${rt.mode}) · ${channel}${targetApp ? ` (${targetApp})` : ''}`,
      },
      paymentDate: nowIso.slice(0, 10),
      amount,
      mode: mappedMode,
      collectedByRole: actor.role === 'RETAILER' ? 'RETAILER' : isAdminRole(actor.role) ? 'ADMIN' : 'SALESMAN',
      collectorId: actor.id,
      collectorName: actor.name,
      gatewayProvider: rt.provider,
      gatewayMode: rt.mode,
      gatewayOrderId: merchantTransactionId,
      gatewayVerified: false,
      receiptNumber,
      timestamp: nowIso,
      status: 'PENDING_APPROVAL',
      verificationStatus: 'INITIATED',
      verificationDueAt: expiresAt,
      previousOutstandingSnapshot: summary.currentOutstanding,
      notes: `Shopkeeper Pay Amount (${channel}${targetApp ? `/${targetApp}` : ''}) via ${rt.provider}`,
    };
    state.payments.unshift(pendingPayment);
    state.paymentVerificationHistory.unshift({
      id: `pvh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      paymentId: pendingPayment.id,
      receiptNumber,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      previousStatus: 'NONE',
      newStatus: 'INITIATED',
      action: 'SUBMITTED',
      remarks: `${rt.provider} session ${merchantTransactionId} created (${channel})`,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: nowIso,
    });
    insertPaymentGatewayLog({
      provider: rt.provider,
      eventType: 'SHOPKEEPER_PG_INITIATED',
      gatewayOrderId: merchantTransactionId,
      paymentId: pendingPayment.id,
      retailerId: retailer.id,
      amount,
      status: 'INITIATED',
      signatureVerified: true,
      payloadSummary: `Channel: ${channel}${targetApp ? ` (${targetApp})` : ''} · Expires: ${expiresAt}`,
    });
    saveState(state);

    res.status(201).json({
      gatewayConfigured: true,
      provider: rt.provider,
      mode: rt.mode,
      merchantName: rt.merchantName,
      paymentId: pendingPayment.id,
      gatewayOrderId: merchantTransactionId,
      receiptNumber,
      amount,
      currency: 'INR',
      channel,
      targetApp,
      qrImageUrl: qrImageUrl || undefined,
      qrPayload: qrPayload || undefined,
      intentUrl: intentUrl || undefined,
      redirectUrl: redirectLaunchUrl || undefined,
      expiresAt,
      status: 'INITIATED',
      bootstrap: buildBootstrapForUser(state, actor),
    });
  }

  app.post('/api/gateway/shopkeeper/initiate', requireAuth, async (req: AuthedRequest, res: Response) => {
    await issueShopkeeperPhonePePayment(req, res);
  });

  app.post('/api/gateway/shopkeeper/refresh-qr', requireAuth, async (req: AuthedRequest, res: Response) => {
    const previousPaymentId = req.body?.previousPaymentId ? String(req.body.previousPaymentId) : undefined;
    req.body = { ...(req.body || {}), channel: 'DYNAMIC_QR' };
    await issueShopkeeperPhonePePayment(req, res, previousPaymentId);
  });

  app.get('/api/gateway/shopkeeper/status/:paymentId', requireAuth, async (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const pay = state.payments.find((p) => p.id === req.params.paymentId || p.gatewayOrderId === req.params.paymentId);
    if (!pay) {
      res.status(404).json({ error: 'Payment session not found.' });
      return;
    }
    if (actor.role === 'RETAILER' && pay.retailerId !== actor.retailerId) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }

    const vStatus = pay.verificationStatus || pay.status;
    if (['SUCCESS_UNDER_VERIFICATION', 'UNDER_VERIFICATION', 'VERIFIED'].includes(vStatus)) {
      res.json({
        paymentId: pay.id,
        gatewayOrderId: pay.gatewayOrderId,
        receiptNumber: pay.receiptNumber,
        state: 'SUCCESS_UNDER_VERIFICATION',
        verificationStatus: vStatus,
        payment: pay,
        bootstrap: buildBootstrapForUser(state, actor),
      });
      return;
    }
    if (['FAILED', 'REJECTED', 'REVERSED', 'REFUNDED'].includes(vStatus)) {
      res.json({
        paymentId: pay.id,
        gatewayOrderId: pay.gatewayOrderId,
        receiptNumber: pay.receiptNumber,
        state: 'FAILED',
        verificationStatus: vStatus,
        reason: pay.adminRemarks || pay.voidReason || 'Payment failed or expired.',
        payment: pay,
      });
      return;
    }

    // Active INITIATED / PENDING session: query PhonePe Status API server-to-server when configured
    const rt = getEffectiveGatewayRuntime();
    if (rt.provider === 'PHONEPE' && rt.isLiveReady && pay.gatewayOrderId) {
      const check = await callPhonePeStatusApi({
        mode: rt.mode,
        merchantId: rt.merchantId,
        saltKey: rt.saltKey,
        saltIndex: rt.saltIndex,
        merchantTransactionId: pay.gatewayOrderId,
      });

      if (check.state === 'SUCCESS') {
        if (typeof check.amountPaise === 'number' && Math.abs(check.amountPaise - Math.round(pay.amount * 100)) > 1) {
          pay.status = 'FAILED';
          pay.verificationStatus = 'FAILED';
          pay.adminRemarks = 'Gateway amount mismatch';
          saveState(state);
          res.json({ paymentId: pay.id, state: 'FAILED', reason: pay.adminRemarks, payment: pay });
          return;
        }
        const nowIso = new Date().toISOString();
        pay.gatewayPaymentId = check.transactionId || `pp_${Date.now()}`;
        pay.gatewayVerified = false;
        pay.upiTxnId = pay.upiTxnId || check.utr || pay.gatewayPaymentId;
        pay.status = 'PENDING_APPROVAL';
        pay.verificationStatus = 'SUCCESS_UNDER_VERIFICATION';
        pay.verificationDueAt = get24HourVerificationDueIso();
        state.paymentVerificationHistory.unshift({
          id: `pvh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          paymentId: pay.id,
          receiptNumber: pay.receiptNumber,
          retailerId: pay.retailerId,
          retailerName: pay.retailerName,
          previousStatus: 'INITIATED',
          newStatus: 'SUCCESS_UNDER_VERIFICATION',
          action: 'SUBMITTED',
          remarks: `PhonePe server status verified (${pay.gatewayPaymentId}). Queued for 24h Biller/Admin verification.`,
          actorId: 'PHONEPE_STATUS_API',
          actorName: 'PhonePe Status Check',
          actorRole: 'ADMIN',
          timestamp: nowIso,
        });
        pushNotif(state, {
          title: `Gateway Success – Verification Required (24h SLA): ${pay.receiptNumber}`,
          message: `${pay.retailerName} paid ₹${pay.amount} via PhonePe. Verify settlement within 24 hours.`,
          hindiMessage: `${pay.retailerName} का ₹${pay.amount} PhonePe भुगतान प्राप्त हुआ (सत्यापन लंबित)।`,
          type: 'PAYMENT',
          targetRole: 'BILLER',
          relatedId: pay.id,
        });
        pushNotif(state, {
          title: 'Payment Received – Under Verification',
          message: `Your payment of ₹${pay.amount} (${pay.receiptNumber}) is under Admin/Biller verification.`,
          hindiMessage: `आपका ₹${pay.amount} भुगतान प्राप्त हुआ और Admin/Biller सत्यापन के अधीन है (रसीद: ${pay.receiptNumber})।`,
          type: 'PAYMENT',
          targetRole: 'RETAILER',
          targetUserId: state.users.find((u) => u.retailerId === pay.retailerId)?.id,
          relatedId: pay.id,
        });
        insertPaymentGatewayLog({
          provider: 'PHONEPE',
          eventType: 'PHONEPE_STATUS_VERIFIED',
          gatewayOrderId: pay.gatewayOrderId,
          gatewayPaymentId: pay.gatewayPaymentId,
          paymentId: pay.id,
          retailerId: pay.retailerId,
          amount: pay.amount,
          status: 'SUCCESS_UNDER_VERIFICATION',
          signatureVerified: true,
          payloadSummary: `UTR: ${pay.upiTxnId || 'N/A'} · Receipt: ${pay.receiptNumber}`,
        });
        saveState(state);
        res.json({
          paymentId: pay.id,
          gatewayOrderId: pay.gatewayOrderId,
          receiptNumber: pay.receiptNumber,
          state: 'SUCCESS_UNDER_VERIFICATION',
          verificationStatus: 'SUCCESS_UNDER_VERIFICATION',
          payment: pay,
          bootstrap: buildBootstrapForUser(state, actor),
        });
        return;
      }

      if (check.state === 'FAILED') {
        pay.status = 'FAILED';
        pay.verificationStatus = 'FAILED';
        pay.adminRemarks = check.message || 'Payment failed or cancelled at PhonePe.';
        insertPaymentGatewayLog({
          provider: 'PHONEPE',
          eventType: 'PHONEPE_STATUS_FAILED',
          gatewayOrderId: pay.gatewayOrderId,
          paymentId: pay.id,
          retailerId: pay.retailerId,
          amount: pay.amount,
          status: 'FAILED',
          signatureVerified: true,
          errorMessage: pay.adminRemarks,
        });
        saveState(state);
        res.json({
          paymentId: pay.id,
          gatewayOrderId: pay.gatewayOrderId,
          receiptNumber: pay.receiptNumber,
          state: 'FAILED',
          reason: pay.adminRemarks,
          payment: pay,
        });
        return;
      }
    }

    // Check QR expiry if no confirmation arrived after verificationDueAt (5m window for INITIATED)
    if (pay.verificationDueAt && Date.now() > Date.parse(pay.verificationDueAt)) {
      res.json({
        paymentId: pay.id,
        gatewayOrderId: pay.gatewayOrderId,
        receiptNumber: pay.receiptNumber,
        state: 'EXPIRED',
        verificationStatus: 'INITIATED',
        payment: pay,
      });
      return;
    }

    res.json({
      paymentId: pay.id,
      gatewayOrderId: pay.gatewayOrderId,
      receiptNumber: pay.receiptNumber,
      state: 'PENDING',
      verificationStatus: vStatus,
      payment: pay,
    });
  });

  // ============================================================================
  // 3. SALESMAN DYNAMIC QR INTENT CREATION & AMOUNT-CHANGE AUTO-INVALIDATION
  // ============================================================================

  app.post('/api/salesman/dynamic-qr', requireAuth, requireRoles('SALESMAN', 'BILLER', 'ADMIN'), async (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const retailerId = String(b.retailerId || '').trim();
    const retailer = state.retailers.find((r) => r.id === retailerId);
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    if (actor.role === 'SALESMAN' && !isShopAssignedToSalesman(retailer, actor, state)) {
      res.status(403).json({
        error: `आप केवल अपने Authorized Shopkeepers के लिए ही Dynamic QR बना सकते हैं (${retailer.shopName} असाइन नहीं है)।`,
      });
      return;
    }

    const amount = Number(b.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Dynamic QR राशि ₹0 से अधिक होनी चाहिए।' });
      return;
    }

    const cfg = getSafePaymentGatewayConfig();
    if (!cfg.isLiveReady) {
      res.status(412).json({
        gatewayConfigured: false,
        config: cfg,
        error: 'Payment Gateway अभी Admin द्वारा सक्रिय/कॉन्फ़िगर नहीं किया गया है। बिना मर्चेंट गेटवे के Live Auto-Verified Dynamic QR जारी नहीं किया जा सकता — कृपया Shopkeeper के लिए Manual UPI + UTR दर्ज करें या Admin से Gateway चालू करवाएं।',
      });
      return;
    }

    const allocatedInvoices: PaymentAllocationItem[] | undefined = Array.isArray(b.allocatedInvoices)
      ? b.allocatedInvoices
          .map((ai: Record<string, unknown>) => ({
            orderId: String(ai.orderId || ''),
            invoiceNumber: ai.invoiceNumber ? String(ai.invoiceNumber) : undefined,
            orderNumber: ai.orderNumber ? String(ai.orderNumber) : undefined,
            amount: Number(ai.amount || 0),
          }))
          .filter((ai: PaymentAllocationItem) => ai.orderId && ai.amount > 0)
      : undefined;

    if (allocatedInvoices && allocatedInvoices.length > 0 && retailer.allowAdvancePayment !== true) {
      let totalRemaining = 0;
      for (const ai of allocatedInvoices) {
        const ord = state.orders.find((o) => o.id === ai.orderId && o.retailerId === retailer.id);
        if (!ord) continue;
        const billed = Number(ord.busyInvoiceAmount ?? ord.totalAmount ?? 0);
        let paid = 0;
        state.payments.forEach((p) => {
          if (p.status !== 'VERIFIED' || p.retailerId !== retailer.id) return;
          if (Array.isArray(p.allocatedInvoices) && p.allocatedInvoices.length > 0) {
            p.allocatedInvoices.forEach((x) => {
              if (x.orderId === ord.id) paid += Number(x.amount || 0);
            });
          } else if (p.orderId === ord.id || (ord.busyInvoiceNumber && p.invoiceNumber === ord.busyInvoiceNumber)) {
            paid += Number(p.amount || 0);
          }
        });
        totalRemaining += Math.max(0, billed - paid);
      }
      if (amount > totalRemaining + 0.01) {
        res.status(400).json({
          error: `चयनित बिल शेष (₹${totalRemaining.toFixed(2)}) से अधिक QR राशि की अनुमति नहीं है।`,
        });
        return;
      }
    }

    const targetSalesman =
      actor.role === 'SALESMAN'
        ? actor
        : state.users.find((u) => u.id === String(b.salesmanId || retailer.assignedSalesmanId || actor.id)) || actor;

    // Automatically invalidate older PENDING Dynamic QRs for this salesman + shopkeeper when amount changes or new QR generated
    const invalidatedCount = invalidateOpenDynamicQrIntents(
      targetSalesman.id,
      retailer.id,
      `Replaced by new QR intent for ₹${amount}`
    );

    const now = new Date();
    const nowIso = now.toISOString();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();
    const intentCode = `MIQR-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const gatewayOrderId = `qr_ord_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const gatewayQrId = `qr_${cfg.provider.toLowerCase()}_${crypto.randomBytes(4).toString('hex')}`;

    const primaryUpi = state.upiAccounts.find((u) => u.isActive && u.isPrimary) || state.upiAccounts.find((u) => u.isActive);
    const pa = primaryUpi?.upiId || `${cfg.merchantId}@${cfg.provider.toLowerCase()}`;
    const qrPayload = `upi://pay?pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(cfg.merchantName || 'Monika Industries')}&tr=${encodeURIComponent(gatewayOrderId)}&tn=${encodeURIComponent(`${intentCode} ${retailer.shopName}`)}&am=${amount.toFixed(2)}&cu=INR`;
    const qrImageUrl = await QRCode.toDataURL(qrPayload, { width: 320, margin: 2 });

    const intent: DynamicQrIntent = {
      id: `dqr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      intentCode,
      salesmanId: targetSalesman.id,
      salesmanName: targetSalesman.name,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      amount,
      provider: cfg.provider,
      mode: cfg.mode,
      gatewayOrderId,
      gatewayQrId,
      qrPayload,
      qrImageUrl,
      status: 'PENDING',
      allocatedInvoices,
      expiresAt,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    saveDynamicQrIntent(intent);
    insertPaymentGatewayLog({
      provider: cfg.provider,
      eventType: 'DYNAMIC_QR_GENERATED',
      gatewayOrderId,
      dynamicQrId: intent.id,
      retailerId: retailer.id,
      salesmanId: targetSalesman.id,
      amount,
      status: 'PENDING',
      signatureVerified: true,
      payloadSummary: `Intent: ${intentCode} · Invalidated prior pending QRs: ${invalidatedCount}`,
    });

    res.status(201).json({
      gatewayConfigured: true,
      intent,
      invalidatedPreviousCount: invalidatedCount,
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });

  app.get('/api/salesman/dynamic-qr/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const intent = getDynamicQrIntent(req.params.id);
    if (!intent) {
      res.status(404).json({ error: 'Dynamic QR intent not found.' });
      return;
    }
    if (actor.role === 'SALESMAN' && intent.salesmanId !== actor.id) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    res.json({ intent });
  });

  app.post('/api/salesman/dynamic-qr/:id/invalidate', requireAuth, requireRoles('SALESMAN', 'BILLER', 'ADMIN'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const intent = getDynamicQrIntent(req.params.id);
    if (!intent) {
      res.status(404).json({ error: 'Dynamic QR intent not found.' });
      return;
    }
    if (actor.role === 'SALESMAN' && intent.salesmanId !== actor.id) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (intent.status !== 'PENDING') {
      res.status(409).json({ error: `QR is already ${intent.status}.` });
      return;
    }
    intent.status = 'INVALIDATED';
    intent.invalidatedReason = String(req.body?.reason || `Cancelled by ${actor.name}`);
    intent.updatedAt = new Date().toISOString();
    saveDynamicQrIntent(intent);
    const state = loadState();
    res.json({ intent, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.get('/api/salesman/dynamic-qr', requireAuth, requireRoles('SALESMAN', 'BILLER', 'ADMIN'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const intents = listDynamicQrIntentsForViewer(actor.role === 'SALESMAN' ? actor.id : undefined);
    res.json({ intents });
  });

  // 3B. DELIVERY BOY DYNAMIC QR GENERATION & GATEWAY STATUS CHECK (NO FAKE SUCCESS)
  app.post('/api/delivery/dynamic-qr', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), async (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'DELIVERY_BOY' && state.companySettings.rolePermissions?.deliveryCanCollectPayment === false) {
      res.status(403).json({ error: 'Delivery Boy पेमेंट कलेक्शन अधिकार Admin द्वारा बंद है।' });
      return;
    }
    const b = req.body || {};
    const order = b.orderId ? state.orders.find((o) => o.id === String(b.orderId)) : undefined;
    const retailerId = String(b.retailerId || order?.retailerId || '').trim();
    const retailer = state.retailers.find((r) => r.id === retailerId);
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    if (actor.role === 'DELIVERY_BOY' && order && order.deliveryBoyId && order.deliveryBoyId !== actor.id) {
      res.status(403).json({ error: 'यह ऑर्डर आपको असाइन नहीं है।' });
      return;
    }
    const amount = Number(b.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Dynamic QR राशि ₹0 से अधिक होनी चाहिए।' });
      return;
    }

    const rt = getEffectiveGatewayRuntime();
    if (!rt.isLiveReady) {
      res.status(412).json({
        gatewayConfigured: false,
        error: 'Payment Gateway अभी सक्रिय/कॉन्फ़िगर नहीं है — लाइव Dynamic QR जनरेट नहीं हो सकता। कृपया External UPI + UTR विकल्प का उपयोग करें।',
      });
      return;
    }

    const targetBoy =
      actor.role === 'DELIVERY_BOY'
        ? actor
        : state.users.find((u) => u.id === String(b.deliveryBoyId || order?.deliveryBoyId || actor.id)) || actor;

    const invalidatedCount = invalidateOpenDynamicQrIntents(
      targetBoy.id,
      retailer.id,
      `Replaced by Delivery QR intent for ₹${amount}`
    );

    const now = new Date();
    const nowIso = now.toISOString();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();
    const intentCode = `MIDQR-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const gatewayOrderId = `dlv_qr_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const gatewayQrId = `qr_${rt.provider.toLowerCase()}_${crypto.randomBytes(4).toString('hex')}`;

    let qrPayload = '';
    if (rt.provider === 'PHONEPE' && rt.saltKey && rt.merchantId) {
      const origin = `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
      const payResp = await callPhonePePayApi({
        mode: rt.mode,
        merchantId: rt.merchantId,
        saltKey: rt.saltKey,
        saltIndex: rt.saltIndex,
        merchantTransactionId: gatewayOrderId,
        merchantUserId: retailer.id,
        amountPaise: Math.round(amount * 100),
        callbackUrl: `${origin}/api/gateway/webhook/phonepe`,
        redirectUrl: rt.successUrl || `${origin}/`,
        mobileNumber: retailer.phone,
        channel: 'DYNAMIC_QR',
      });
      if (!payResp.ok || (!payResp.qrData && !payResp.intentUrl)) {
        insertPaymentGatewayLog({
          provider: rt.provider,
          eventType: 'DELIVERY_QR_API_ERROR',
          gatewayOrderId,
          retailerId: retailer.id,
          amount,
          status: 'FAILED',
          signatureVerified: false,
          errorMessage: payResp.message || 'Gateway rejected Dynamic QR generation.',
        });
        res.status(502).json({
          gatewayConfigured: true,
          error: payResp.message || 'Gateway से Dynamic QR प्राप्त नहीं हो सका। कृपया External UPI + UTR दर्ज करें।',
        });
        return;
      }
      qrPayload = payResp.qrData || payResp.intentUrl || '';
    } else {
      const primaryUpi = state.upiAccounts.find((u) => u.isActive && u.isPrimary) || state.upiAccounts.find((u) => u.isActive);
      const pa = primaryUpi?.upiId || `${rt.merchantId}@${rt.provider.toLowerCase()}`;
      qrPayload = `upi://pay?pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(rt.merchantName)}&tr=${encodeURIComponent(gatewayOrderId)}&tn=${encodeURIComponent(`${intentCode} ${retailer.shopName}`)}&am=${amount.toFixed(2)}&cu=INR`;
    }

    const qrImageUrl = await QRCode.toDataURL(qrPayload, { width: 320, margin: 2 });
    const intent: DynamicQrIntent = {
      id: `dqr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      intentCode,
      salesmanId: targetBoy.id,
      salesmanName: targetBoy.name,
      collectorRole: 'DELIVERY_BOY',
      orderId: order?.id,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      amount,
      provider: rt.provider,
      mode: rt.mode,
      gatewayOrderId,
      gatewayQrId,
      qrPayload,
      qrImageUrl,
      status: 'PENDING',
      allocatedInvoices: order ? [{ orderId: order.id, invoiceNumber: order.busyInvoiceNumber || order.orderNumber, orderNumber: order.orderNumber, amount }] : undefined,
      expiresAt,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    saveDynamicQrIntent(intent);
    insertPaymentGatewayLog({
      provider: rt.provider,
      eventType: 'DELIVERY_DYNAMIC_QR_CREATED',
      gatewayOrderId,
      dynamicQrId: intent.id,
      retailerId: retailer.id,
      salesmanId: targetBoy.id,
      amount,
      status: 'PENDING',
      signatureVerified: true,
      payloadSummary: `Intent ${intentCode} · Invalidated ${invalidatedCount}`,
    });

    res.status(201).json({
      gatewayConfigured: true,
      intent,
      invalidatedPreviousCount: invalidatedCount,
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });

  app.get('/api/delivery/dynamic-qr', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const intents = listDynamicQrIntentsForViewer(actor.role === 'DELIVERY_BOY' ? actor.id : undefined)
      .filter((i) => !actor.role || actor.role !== 'DELIVERY_BOY' || i.salesmanId === actor.id);
    res.json({ intents });
  });

  app.get('/api/delivery/dynamic-qr/:id/status', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), async (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const intent = getDynamicQrIntent(req.params.id);
    if (!intent) {
      res.status(404).json({ error: 'Dynamic QR intent not found.' });
      return;
    }
    if (actor.role === 'DELIVERY_BOY' && intent.salesmanId !== actor.id) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }

    if (intent.status === 'PENDING' && intent.expiresAt && Date.parse(intent.expiresAt) < Date.now()) {
      intent.status = 'EXPIRED';
      intent.updatedAt = new Date().toISOString();
      saveDynamicQrIntent(intent);
    }

    if (intent.status === 'PENDING') {
      const rt = getEffectiveGatewayRuntime();
      if (rt.provider === 'PHONEPE' && rt.isLiveReady && rt.merchantId && rt.saltKey) {
        const stResp = await callPhonePeStatusApi({
          mode: rt.mode,
          merchantId: rt.merchantId,
          saltKey: rt.saltKey,
          saltIndex: rt.saltIndex,
          merchantTransactionId: intent.gatewayOrderId || intent.id,
        });
        if (stResp.ok && stResp.state === 'SUCCESS') {
          const state = loadState();
          const retailer = state.retailers.find((r) => r.id === intent.retailerId);
          const boy = state.users.find((u) => u.id === intent.salesmanId);
          if (retailer) {
            const nowIso = new Date().toISOString();
            const officialRcpt = nextFinancialYearReceiptNumber('MI/RCPT');
            const prevOutstanding = calculateShopkeeperOutstanding(state, retailer.id).currentOutstanding;
            const qrPay: PaymentCollection = {
              id: `pay-qr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
              retailerId: retailer.id,
              retailerName: retailer.shopName,
              village: retailer.village,
              orderId: intent.orderId || intent.allocatedInvoices?.[0]?.orderId,
              invoiceNumber: intent.allocatedInvoices?.[0]?.invoiceNumber,
              allocatedInvoices: intent.allocatedInvoices,
              paymentPurpose: intent.orderId ? 'INVOICE_WISE' : 'MANUAL_ON_ACCOUNT',
              paymentMethodSnapshot: { modeLabel: `Dynamic QR (${rt.provider} · ${rt.mode})` },
              paymentDate: nowIso.slice(0, 10),
              amount: intent.amount,
              mode: 'UPI',
              collectedByRole: 'DELIVERY_BOY',
              collectorId: boy?.id || intent.salesmanId,
              collectorName: boy?.name || intent.salesmanName || 'Delivery Boy',
              upiTxnId: stResp.utr || stResp.transactionId || intent.intentCode,
              gatewayProvider: rt.provider,
              gatewayMode: rt.mode,
              gatewayOrderId: intent.gatewayOrderId,
              gatewayPaymentId: stResp.transactionId || `gwpay-${Date.now()}`,
              gatewayVerified: true,
              dynamicQrIntentId: intent.id,
              receiptNumber: officialRcpt,
              previousOutstandingSnapshot: prevOutstanding,
              timestamp: nowIso,
              verifiedAt: nowIso,
              verifiedById: 'SYSTEM_GATEWAY',
              verifiedByName: `${rt.provider} Status Verified`,
              status: 'VERIFIED',
              verificationStatus: 'VERIFIED',
              notes: `Auto-verified via Delivery Dynamic QR (${intent.intentCode})`,
            };
            state.payments.unshift(qrPay);
            const remainingAfter = syncRetailerOutstandingFromLedger(state, retailer.id);
            qrPay.remainingOutstandingSnapshot = remainingAfter;
            state.deliveryCollectionEntries.unshift({
              id: `dcol-qr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
              receiptNumber: officialRcpt,
              orderId: qrPay.orderId,
              busyInvoiceNumber: qrPay.invoiceNumber,
              retailerId: retailer.id,
              retailerName: retailer.shopName,
              village: retailer.village,
              deliveryBoyId: boy?.id || intent.salesmanId,
              deliveryBoyEmployeeId: boy?.employeeId,
              deliveryBoyName: boy?.name || intent.salesmanName || 'Delivery Boy',
              instructionType: 'COLLECT_AS_PER_INSTRUCTION',
              amountCollected: intent.amount,
              method: 'UPI',
              paymentStatus: 'UPI_ONLINE',
              gatewayVerified: true,
              utrRef: qrPay.upiTxnId,
              notes: `Gateway Verified Dynamic QR (${intent.intentCode})`,
              verificationStatus: 'VERIFIED',
              verifiedById: 'SYSTEM_GATEWAY',
              verifiedByName: `${rt.provider} Status Verified`,
              verifiedAt: nowIso,
              busyReconciled: false,
              immutable: true,
              collectedAt: nowIso,
            });
            intent.status = 'PAID';
            intent.paidPaymentId = qrPay.id;
            intent.finalReceiptNumber = officialRcpt;
            intent.updatedAt = nowIso;
            saveDynamicQrIntent(intent);
            saveState(state);
          }
        } else if (stResp.ok && stResp.state === 'FAILED') {
          intent.status = 'FAILED';
          intent.updatedAt = new Date().toISOString();
          saveDynamicQrIntent(intent);
        }
      }
    }

    res.json({ intent, state: intent.status });
  });

  // ============================================================================
  // 4. OVERDUE (>24H) VERIFICATION QUEUE, ALLOCATION, RECEIPT # EDIT & OUTSTANDING
  // ============================================================================

  app.get('/api/payments/overdue-verification', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER' && !hasBillerWorkPerm(actor, 'viewPaymentControlCentre').allowed) {
      res.status(403).json({ error: 'Permission denied.' });
      return;
    }
    const state = loadState();
    const nowMs = Date.now();
    const overdue = state.payments
      .filter((p) => {
        if (p.status !== 'PENDING_APPROVAL') return false;
        const dueMs = p.verificationDueAt
          ? Date.parse(p.verificationDueAt)
          : Date.parse(p.timestamp) + 24 * 60 * 60 * 1000;
        return Number.isFinite(dueMs) && nowMs > dueMs;
      })
      .map((p) => {
        const dueMs = p.verificationDueAt
          ? Date.parse(p.verificationDueAt)
          : Date.parse(p.timestamp) + 24 * 60 * 60 * 1000;
        return {
          ...p,
          hoursOverdue: Math.max(1, Math.round((nowMs - dueMs) / (60 * 60 * 1000))),
        };
      });
    res.json({ overduePayments: overdue });
  });

  app.post('/api/payments/:id/allocate', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER' && !hasBillerWorkPerm(actor, 'allocatePayments').allowed) {
      res.status(403).json({ error: 'Multi-invoice allocation permission disabled.' });
      return;
    }
    const pay = state.payments.find((p) => p.id === req.params.id);
    if (!pay) {
      res.status(404).json({ error: 'Payment not found.' });
      return;
    }
    const rawAlloc = Array.isArray(req.body?.allocatedInvoices) ? req.body.allocatedInvoices : [];
    const allocatedInvoices: PaymentAllocationItem[] = rawAlloc
      .map((ai: Record<string, unknown>) => ({
        orderId: String(ai.orderId || ''),
        invoiceNumber: ai.invoiceNumber ? String(ai.invoiceNumber) : undefined,
        orderNumber: ai.orderNumber ? String(ai.orderNumber) : undefined,
        amount: Number(ai.amount || 0),
      }))
      .filter((ai: PaymentAllocationItem) => ai.orderId && ai.amount > 0);

    const allocSum = allocatedInvoices.reduce((s, a) => s + a.amount, 0);
    if (allocSum > pay.amount + 0.01) {
      res.status(400).json({ error: `Allocation total (₹${allocSum.toFixed(2)}) cannot exceed payment amount (₹${pay.amount.toFixed(2)}).` });
      return;
    }
    pay.allocatedInvoices = allocatedInvoices;
    if (allocatedInvoices.length > 0) {
      pay.paymentPurpose = 'INVOICE_WISE';
      pay.orderId = allocatedInvoices[0].orderId;
      pay.invoiceNumber = allocatedInvoices[0].invoiceNumber || pay.invoiceNumber;
    }
    const nowIso = new Date().toISOString();
    state.paymentVerificationHistory.unshift({
      id: `pvh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      paymentId: pay.id,
      receiptNumber: pay.receiptNumber,
      retailerId: pay.retailerId,
      retailerName: pay.retailerName,
      previousStatus: String(pay.verificationStatus || pay.status),
      newStatus: String(pay.verificationStatus || pay.status),
      action: 'ALLOCATED',
      allocatedInvoices,
      remarks: String(req.body?.remarks || `Allocated across ${allocatedInvoices.length} invoice(s)`),
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: nowIso,
    });
    pushAudit(state, actor, 'PAYMENT_COLLECT', `Allocated Invoices: ${pay.receiptNumber}`, `${pay.retailerName} · ${allocatedInvoices.length} invoice(s)`, {
      relatedId: pay.id,
      amount: pay.amount,
    });
    saveState(state);
    res.json({ payment: pay, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/payments/:id/receipt-number', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const pay = state.payments.find((p) => p.id === req.params.id);
    if (!pay) {
      res.status(404).json({ error: 'Payment not found.' });
      return;
    }
    const nextNum = String(req.body?.receiptNumber || '').trim();
    const reason = String(req.body?.reason || '').trim();
    if (!nextNum || !reason) {
      res.status(400).json({ error: 'New Receipt Number and audited edit Reason are both required.' });
      return;
    }
    const duplicate = state.payments.some((p) => p.id !== pay.id && p.receiptNumber.toLowerCase() === nextNum.toLowerCase());
    if (duplicate) {
      res.status(409).json({ error: `Receipt Number ${nextNum} is already assigned to another payment.` });
      return;
    }
    const prevNum = pay.receiptNumber;
    const nowIso = new Date().toISOString();
    pay.receiptEditHistory = [
      ...(pay.receiptEditHistory || []),
      {
        id: `rcpt-edit-${Date.now()}`,
        previousReceiptNumber: prevNum,
        newReceiptNumber: nextNum,
        reason,
        actorId: actor.id,
        actorName: actor.name,
        timestamp: nowIso,
      },
    ];
    pay.receiptNumber = nextNum;
    const sc = state.salesmanCollectionEntries.find((e) => e.receiptNumber === prevNum);
    if (sc) sc.receiptNumber = nextNum;
    pushAudit(state, actor, 'ADMIN_APPROVAL', `Edited Receipt Number: ${prevNum} → ${nextNum}`, reason, {
      module: 'PAYMENTS',
      relatedId: pay.id,
      oldValue: prevNum,
      newValue: nextNum,
      reason,
      changeType: 'RESTRICTED_CORRECTION',
    });
    saveState(state);
    res.json({ payment: pay, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.get('/api/retailer/outstanding-summary', requireAuth, (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const targetRetailerId = actor.role === 'RETAILER' ? actor.retailerId! : String(req.query.retailerId || '').trim();
    if (!targetRetailerId) {
      res.status(400).json({ error: 'retailerId is required.' });
      return;
    }
    const retailer = state.retailers.find((r) => r.id === targetRetailerId);
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    const baseSummary = calculateShopkeeperOutstanding(state, retailer.id);
    const rt = getEffectiveGatewayRuntime();
    const latestTimestamps = [
      retailer.busyOutstandingUpdatedAt,
      baseSummary.lastVerifiedPaymentDate,
      ...state.payments.filter((p) => p.retailerId === retailer.id).slice(0, 3).map((p) => p.verifiedAt || p.timestamp),
      ...state.orders.filter((o) => o.retailerId === retailer.id && o.busyInvoiceDate).slice(0, 3).map((o) => o.busyInvoiceDate),
    ]
      .filter((t): t is string => Boolean(t))
      .sort((a, b) => Date.parse(b) - Date.parse(a));
    const summary = {
      ...baseSummary,
      lastUpdatedAt: latestTimestamps[0] || new Date().toISOString(),
      allowAdvancePayment: Boolean(retailer.allowAdvancePayment),
      gatewayConfigured: rt.isLiveReady,
      gatewayProvider: rt.provider,
      gatewayMode: rt.mode,
      supportedMethods: {
        dynamicQr: rt.isLiveReady,
        upiApps: rt.isLiveReady,
        cards: rt.isLiveReady,
        netbanking: rt.isLiveReady,
      },
    };
    const creditPolicy = state.companySettings.shopkeeperCreditPolicy;
    if (actor.role === 'RETAILER' && creditPolicy?.showPaymentDueToShopkeeper === false) {
      res.json({
        retailerId: retailer.id,
        hidden: true,
        summary: {
          ...summary,
          openingBalance: 0,
          verifiedInvoiceDues: 0,
          verifiedPaymentsTotal: 0,
          approvedAdjustmentsNet: 0,
          pendingVerificationAmount: 0,
          currentOutstanding: 0,
          lastVerifiedPaymentAmount: undefined,
        },
      });
      return;
    }
    res.json({ retailerId: retailer.id, hidden: false, summary });
  });

  // ============================================================================
  // 5. PAYMENT & COLLECTION CONTROL CENTRE ANALYTICS + 10 EXPORTABLE REPORTS
  // ============================================================================

  app.get('/api/reports/collection-control', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER' && !hasBillerWorkPerm(actor, 'viewPaymentControlCentre').allowed) {
      res.status(403).json({ error: 'Payment & Collection Control Centre की अनुमति आपके पास नहीं है।' });
      return;
    }
    const state = loadState();
    const fromDate = String(req.query.fromDate || '');
    const toDate = String(req.query.toDate || '');
    const retailerId = String(req.query.retailerId || '');
    const salesmanId = String(req.query.salesmanId || '');
    const mode = String(req.query.mode || '');
    const statusFilter = String(req.query.status || '');
    const receiptSourceType = String(req.query.receiptSourceType || '');
    const alternatePhoneOnly = String(req.query.alternatePhoneOnly || '') === 'true';

    const nowMs = Date.now();
    const inDate = (iso?: string) => {
      if (!iso) return true;
      const d = iso.slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    };

    const isOverdue24 = (p: PaymentCollection) => {
      if (p.status !== 'PENDING_APPROVAL') return false;
      const dueMs = p.verificationDueAt ? Date.parse(p.verificationDueAt) : Date.parse(p.timestamp) + 24 * 60 * 60 * 1000;
      return Number.isFinite(dueMs) && nowMs > dueMs;
    };

    const payments = state.payments.filter((p) => {
      if (!inDate(p.paymentDate || p.timestamp)) return false;
      if (retailerId && p.retailerId !== retailerId) return false;
      if (salesmanId && p.collectorId !== salesmanId) return false;
      if (mode && p.mode !== mode) return false;
      if (receiptSourceType && p.receiptSourceType !== receiptSourceType) return false;
      if (alternatePhoneOnly && !p.submittedFromAlternatePhone) return false;
      if (statusFilter) {
        if (statusFilter === 'OVERDUE_24H') return isOverdue24(p);
        if (statusFilter === 'DYNAMIC_QR') return Boolean(p.dynamicQrIntentId);
        if (statusFilter === 'PARTIAL_ALLOCATED') return Boolean(p.allocatedInvoices && p.allocatedInvoices.length > 1);
        if (p.verificationStatus !== statusFilter && p.status !== statusFilter) return false;
      }
      return true;
    });

    const salesmanEntries = state.salesmanCollectionEntries.filter((sc) => {
      if (!inDate(sc.collectionDate || sc.collectedAt)) return false;
      if (retailerId && sc.retailerId !== retailerId) return false;
      if (salesmanId && sc.salesmanId !== salesmanId) return false;
      if (mode && sc.mode !== mode) return false;
      if (receiptSourceType && sc.receiptSourceType !== receiptSourceType) return false;
      if (alternatePhoneOnly && !sc.submittedFromAlternatePhone) return false;
      return true;
    });

    const closings = state.employeeCollectionClosings.filter(
      (c) => inDate(c.closingDate) && (!salesmanId || c.employeeId === salesmanId)
    );

    const kpis = {
      totalSubmittedPayments: payments.length,
      totalSubmittedAmount: payments.reduce((s, p) => s + Number(p.amount || 0), 0),
      verifiedAmount: payments.filter((p) => p.status === 'VERIFIED').reduce((s, p) => s + Number(p.amount || 0), 0),
      verifiedCount: payments.filter((p) => p.status === 'VERIFIED').length,
      underVerificationAmount: payments.filter((p) => p.verificationStatus === 'UNDER_VERIFICATION').reduce((s, p) => s + Number(p.amount || 0), 0),
      gatewaySuccessUnderVerificationAmount: payments.filter((p) => p.verificationStatus === 'SUCCESS_UNDER_VERIFICATION').reduce((s, p) => s + Number(p.amount || 0), 0),
      overdue24hCount: payments.filter(isOverdue24).length,
      overdue24hAmount: payments.filter(isOverdue24).reduce((s, p) => s + Number(p.amount || 0), 0),
      cashPendingClosingAmount: payments.filter((p) => p.verificationStatus === 'PENDING_CLOSING').reduce((s, p) => s + Number(p.amount || 0), 0),
      hardCopyReceiptCount: payments.filter((p) => p.receiptSourceType === 'HARD_COPY').length,
      systemReceiptCount: payments.filter((p) => p.receiptSourceType === 'SYSTEM').length,
      dynamicQrVerifiedAmount: payments.filter((p) => Boolean(p.dynamicQrIntentId) && p.status === 'VERIFIED').reduce((s, p) => s + Number(p.amount || 0), 0),
      alternatePhonePaymentsCount: payments.filter((p) => Boolean(p.submittedFromAlternatePhone)).length,
      rejectedFailedReversedAmount: payments.filter((p) => ['REJECTED', 'FAILED', 'REVERSED'].includes(p.status)).reduce((s, p) => s + Number(p.amount || 0), 0),
      pendingClosingsCount: closings.filter((c) => c.status === 'PENDING_BILLER_VERIFICATION' || c.status === 'DISCREPANCY_FOUND').length,
      totalActiveRetailerOutstanding: state.retailers.reduce((s, r) => s + Number(r.currentDue || 0), 0),
    };

    const reports = {
      shopkeeperWiseOutstanding: state.retailers
        .filter((r) => !retailerId || r.id === retailerId)
        .map((r) => ({
          ...calculateShopkeeperOutstanding(state, r.id),
          retailerId: r.id,
          retailerCode: r.retailerCode,
          shopName: r.shopName,
          village: r.village,
        })),
      pendingVerificationPayments: payments.filter((p) => p.status === 'PENDING_APPROVAL'),
      overdue24HourVerification: payments.filter(isOverdue24),
      verifiedPaymentReceipts: payments.filter((p) => p.status === 'VERIFIED'),
      salesmanDailyCashClosing: closings,
      salesmanDynamicQrCollections: salesmanEntries.filter((sc) => Boolean(sc.dynamicQrIntentId)),
      hardCopyReceiptRegister: payments.filter((p) => p.receiptSourceType === 'HARD_COPY'),
      alternatePhonePaymentLog: payments.filter((p) => Boolean(p.submittedFromAlternatePhone)),
      gatewayPaymentLog: listPaymentGatewayLogs(250).filter((l) => inDate(l.createdAt)),
      disputedRejectedFailedPayments: payments.filter((p) => ['REJECTED', 'FAILED', 'REVERSED'].includes(p.status) || Boolean(p.duplicateHardReceiptWarning)),
    };

    res.json({
      generatedAt: new Date().toISOString(),
      kpis,
      payments,
      salesmanEntries,
      closings,
      reports,
    });
  });

  // ============================================================================
  // 6. DELIVERY BOY TODAY SYNC, START DAY / ON DUTY & PREVIOUS DAY HISTORY
  // ============================================================================

  app.get('/api/delivery/today-sync', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const targetBoyId = actor.role === 'DELIVERY_BOY' ? actor.id : String(req.query.deliveryBoyId || actor.id);
    const deliveryBoy = state.users.find((u) => u.id === targetBoyId);
    if (!deliveryBoy) {
      res.status(404).json({ error: 'Delivery boy not found.' });
      return;
    }
    const today = String(req.query.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const nowIso = new Date().toISOString();

    let session = getDeliveryDaySession(targetBoyId, today);
    const prevAcknowledged = new Set(session?.acknowledgedOrderIds || []);

    // All orders assigned to this Delivery Boy for today or active pending delivery routes
    const activeStatuses = new Set([
      'BILLED_DISPATCHED',
      'DELIVERY_SCHEDULED',
      'OUT_FOR_DELIVERY',
      'PARTIALLY_DELIVERED',
      'DELIVERED',
      'FAILED_DELIVERY',
      'RETURNED',
    ]);
    const assignedOrders = state.orders
      .filter((o) => {
        if (o.deliveryBoyId !== targetBoyId || !activeStatuses.has(o.status)) return false;
        const dDate =
          (o.expectedDeliveryDate || '').slice(0, 10) ||
          (o.deliveryStartedAt || '').slice(0, 10) ||
          (o.deliveredAt || '').slice(0, 10) ||
          (o.billingCompletedAt || '').slice(0, 10) ||
          (o.createdAt || '').slice(0, 10);
        // Active undelivered stops stay visible on today's route; completed/failed only show for their date
        const isStillOpen = ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status);
        return dDate === today || (today === new Date().toISOString().slice(0, 10) && isStillOpen);
      })
      .sort((a, b) => (a.deliverySequence ?? 999) - (b.deliverySequence ?? 999));

    const existingClosing = (state.deliveryDayClosings || []).find(
      (dc) => dc.deliveryBoyId === targetBoyId && dc.date === today
    );
    const isDayClosed =
      Boolean(existingClosing) &&
      ['SUBMITTED', 'UNDER_VERIFICATION', 'VERIFIED'].includes(existingClosing!.closingStatus || existingClosing!.status || '');

    // Identify mid-day newly assigned stops not previously seen in acknowledgedOrderIds
    const newlyAssignedOrders = assignedOrders
      .filter((o) => !prevAcknowledged.has(o.id))
      .map((o) => {
        const assignRec = (state.deliveryAssignments || []).find((da) => da.orderId === o.id);
        return {
          orderId: o.id,
          orderNumber: o.orderNumber,
          shopName: o.retailerName,
          assignedAt: assignRec?.assignedAt || o.updatedAt || o.createdAt,
          assignedByName: assignRec?.assignedByName || o.billerName || 'Office / Biller',
        };
      });

    const nextAcknowledged = Array.from(new Set([...prevAcknowledged, ...assignedOrders.map((o) => o.id)]));
    session = upsertDeliveryDaySession({
      id: session?.id || `dds-${targetBoyId}-${today}`,
      deliveryBoyId: targetBoyId,
      deliveryBoyName: deliveryBoy.name,
      date: today,
      dutyStatus: isDayClosed ? 'CLOSED' : session?.dutyStatus || (deliveryBoy.trackingConsent?.dutyStatus === 'ON' ? 'ON_DUTY' : 'NOT_STARTED'),
      dutyStartTime: session?.dutyStartTime,
      dutyEndTime: isDayClosed ? existingClosing?.submittedAt || session?.dutyEndTime : session?.dutyEndTime,
      lastSyncedAt: nowIso,
      acknowledgedOrderIds: nextAcknowledged,
      closingId: existingClosing?.id || session?.closingId,
      updatedAt: nowIso,
    });

    const stops = assignedOrders.map((o, idx) => {
      const ret = state.retailers.find((r) => r.id === o.retailerId);
      const assignRec = (state.deliveryAssignments || []).find((da) => da.orderId === o.id);
      const cartons = o.cartonPackageCount ?? o.packedBoxesCount ?? 0;
      const thailas = o.thailaPackageCount ?? o.packedTheliCount ?? 0;
      const kattas = o.kattaPackageCount ?? o.packedKattaCount ?? 0;
      const loose = o.loosePackageCount ?? o.otherPackageCount ?? 0;
      return {
        orderId: o.id,
        orderNumber: o.orderNumber,
        busyInvoiceNumber: o.busyInvoiceNumber || 'PENDING',
        sequence: o.deliverySequence ?? idx + 1,
        retailerId: o.retailerId,
        shopName: o.retailerName,
        ownerName: ret?.ownerName || '',
        phone: o.retailerPhone || ret?.phone || '',
        address: o.deliveryAddress || ret?.address || '',
        village: o.village || ret?.village || '',
        lat: ret?.lat,
        lng: ret?.lng,
        status: o.status,
        paymentRequirement: o.paymentCollectionMode || o.paymentType || 'CREDIT',
        packingSummary: `${cartons}C / ${thailas}T / ${kattas}K / ${loose}L (Total ${o.totalNagCount || cartons + thailas + kattas + loose || 1} Nag)`,
        totalItemsQty: (o.items || []).reduce((s, it) => s + Number(it.quantity || 0), 0),
        itemCount: (o.items || []).length,
        assignedAt: assignRec?.assignedAt || o.updatedAt,
        assignedByName: assignRec?.assignedByName || o.billerName || 'Office',
        isNewlyAddedToday: newlyAssignedOrders.some((n) => n.orderId === o.id),
      };
    });

    res.json({
      date: today,
      session,
      isDayClosed,
      closing: existingClosing || null,
      stops,
      newlyAssignedOrders,
      syncedAt: nowIso,
    });
  });

  app.post('/api/delivery/start-day', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const targetBoyId = actor.role === 'DELIVERY_BOY' ? actor.id : String(req.body?.deliveryBoyId || actor.id);
    const boy = state.users.find((u) => u.id === targetBoyId);
    if (!boy) {
      res.status(404).json({ error: 'Delivery boy not found.' });
      return;
    }
    const today = String(req.body?.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const nowIso = new Date().toISOString();
    const existingClosing = (state.deliveryDayClosings || []).find(
      (dc) => dc.deliveryBoyId === targetBoyId && dc.date === today
    );
    if (
      existingClosing &&
      ['SUBMITTED', 'UNDER_VERIFICATION', 'VERIFIED'].includes(existingClosing.closingStatus || existingClosing.status || '')
    ) {
      res.status(409).json({ error: `${today} का दिन पहले ही Close हो चुका है। नया कार्य शुरू करने के लिए Admin/Biller से Reopen कराएं।` });
      return;
    }

    const existingSession = getDeliveryDaySession(targetBoyId, today);
    const session = upsertDeliveryDaySession({
      id: existingSession?.id || `dds-${targetBoyId}-${today}`,
      deliveryBoyId: targetBoyId,
      deliveryBoyName: boy.name,
      date: today,
      dutyStatus: 'ON_DUTY',
      dutyStartTime: existingSession?.dutyStartTime || nowIso,
      dutyEndTime: undefined,
      lastSyncedAt: existingSession?.lastSyncedAt || nowIso,
      acknowledgedOrderIds: existingSession?.acknowledgedOrderIds || [],
      closingId: existingClosing?.id,
      updatedAt: nowIso,
    });

    boy.trackingConsent = {
      consentGiven: true,
      consentAt: boy.trackingConsent?.consentAt || nowIso,
      dutyStatus: 'ON',
      dutyToggledAt: nowIso,
    };

    recordEmployeeActivity(state, {
      employeeId: boy.id,
      employeeCode: boy.employeeId,
      employeeName: boy.name,
      employeeRole: 'DELIVERY_BOY',
      activityType: 'DUTY_STARTED',
      status: 'ON_DUTY',
      remarks: `Delivery Boy Started Day (${today}) — On Duty at ${new Date(nowIso).toLocaleTimeString('en-IN')}`,
    });
    pushAudit(state, actor, 'DELIVERY_DISPATCH', `Start Day / On Duty: ${boy.name}`, `Date ${today} started at ${nowIso}`, {
      module: 'DELIVERY',
      relatedId: session.id,
    });
    saveState(state);
    res.json({ session, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.get('/api/delivery/closing-history', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const boyFilter = actor.role === 'DELIVERY_BOY' ? actor.id : req.query.deliveryBoyId ? String(req.query.deliveryBoyId) : '';
    const dateFilter = req.query.date ? String(req.query.date).slice(0, 10) : '';

    const closings = (state.deliveryDayClosings || [])
      .filter((dc) => (!boyFilter || dc.deliveryBoyId === boyFilter) && (!dateFilter || dc.date === dateFilter))
      .sort((a, b) => b.date.localeCompare(a.date) || Date.parse(b.submittedAt || '') - Date.parse(a.submittedAt || ''))
      .map((dc) => {
        const sess = getDeliveryDaySession(dc.deliveryBoyId, dc.date);
        const onlineTotal = Number(dc.upiCollected || 0) + Number(dc.bankTransferCollected || 0);
        const mapped = {
          ...dc,
          dutyStartTime: sess?.dutyStartTime,
          dutyEndTime: sess?.dutyEndTime || dc.submittedAt,
          onlineCollected: onlineTotal,
          handoverStatus: dc.cashHandover?.verificationStatus || 'PENDING',
        };
        if (actor.role === 'DELIVERY_BOY') {
          return {
            ...mapped,
            creditUnpaidAmount: undefined,
            pendingOutstandingAmount: undefined,
            shopStatements: (dc.shopStatements || []).map((s) => ({
              ...s,
              invoiceAmount: undefined,
              pendingBalance: undefined,
            })),
          };
        }
        return mapped;
      });

    res.json({ closings });
  });
}
