import type { Express, Request, Response, NextFunction } from 'express';
import {
  db,
  loadState,
  saveState,
  listBillerCashHandoverRegister,
  listExternalUpiSubmissions,
  nextFinancialYearReceiptNumber,
  type DbState,
} from './db.ts';
import { upsertSavedReport } from './stockPnlDaybookRoutes.ts';
import type { StoredUser } from './seedData.ts';
import type {
  UserRole,
  AuditLogEntry,
  BillerPermissionKey,
  DailyDeliveryReportPayload,
  SavedReportRecord,
  SavedReportType,
} from '../src/types/index.ts';

export interface DeliveryReportsRouteContext {
  requireAuth: (req: Request & { authUser?: StoredUser }, res: Response, next: NextFunction) => void;
  requireRoles: (...roles: UserRole[]) => (req: Request & { authUser?: StoredUser }, res: Response, next: NextFunction) => void;
  hasBillerWorkPerm: (user: StoredUser, key: BillerPermissionKey) => { allowed: boolean; reason?: string };
  pushAudit: (
    state: DbState,
    actor: { id?: string; employeeId?: string; name: string; role: UserRole },
    actionType: AuditLogEntry['actionType'],
    targetTitle: string,
    description: string,
    extra?: Record<string, unknown>
  ) => void;
}

type AuthedRequest = Request & { authUser?: StoredUser };

function r2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function buildDailyDeliveryReportPayload(
  state: DbState,
  actor: StoredUser,
  filtersInput: {
    date?: string;
    deliveryBoyId?: string;
    billerId?: string;
    village?: string;
    retailerId?: string;
    paymentMode?: string;
    deliveryStatus?: string;
  }
): DailyDeliveryReportPayload {
  const date = (filtersInput.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const deliveryBoyFilter =
    actor.role === 'DELIVERY_BOY'
      ? actor.id
      : filtersInput.deliveryBoyId?.trim() || '';
  const billerFilter = filtersInput.billerId?.trim() || '';
  const villageFilter = filtersInput.village?.trim().toLowerCase() || '';
  const retailerFilter = filtersInput.retailerId?.trim() || '';
  const paymentModeFilter = filtersInput.paymentMode?.trim().toUpperCase() || '';
  const statusFilter = filtersInput.deliveryStatus?.trim().toUpperCase() || '';

  const filters: Record<string, string> = {
    date,
    ...(deliveryBoyFilter ? { deliveryBoyId: deliveryBoyFilter } : {}),
    ...(billerFilter ? { billerId: billerFilter } : {}),
    ...(villageFilter ? { village: filtersInput.village!.trim() } : {}),
    ...(retailerFilter ? { retailerId: retailerFilter } : {}),
    ...(paymentModeFilter ? { paymentMode: paymentModeFilter } : {}),
    ...(statusFilter ? { deliveryStatus: statusFilter } : {}),
  };

  const allExternalUpi = listExternalUpiSubmissions(deliveryBoyFilter || undefined);
  const externalUpiByPaymentId = new Map<string, typeof allExternalUpi[number]>();
  const externalUpiByOrderId = new Map<string, typeof allExternalUpi>();
  allExternalUpi.forEach((eu) => {
    if (eu.linkedPaymentId) externalUpiByPaymentId.set(eu.linkedPaymentId, eu);
    if (eu.orderId) {
      const arr = externalUpiByOrderId.get(eu.orderId) || [];
      arr.push(eu);
      externalUpiByOrderId.set(eu.orderId, arr);
    }
  });

  // Candidate orders matching date / delivery boy / filters
  const candidateOrders = state.orders.filter((o) => {
    if (!o.deliveryBoyId) return false;
    if (deliveryBoyFilter && o.deliveryBoyId !== deliveryBoyFilter) return false;
    if (billerFilter && o.billerId !== billerFilter && o.selfPackingById !== billerFilter) return false;
    if (retailerFilter && o.retailerId !== retailerFilter) return false;
    if (villageFilter && !(o.village || '').toLowerCase().includes(villageFilter)) return false;

    const orderDate =
      (o.deliveredAt || '').slice(0, 10) ||
      (o.expectedDeliveryDate || '').slice(0, 10) ||
      (o.deliveryStartedAt || '').slice(0, 10) ||
      (o.billingCompletedAt || '').slice(0, 10) ||
      (o.createdAt || '').slice(0, 10);
    const hasCollectionToday = state.deliveryCollectionEntries.some(
      (dc) => dc.orderId === o.id && (dc.collectedAt || '').slice(0, 10) === date
    );
    const matchesDate =
      (o.deliveredAt || '').slice(0, 10) === date ||
      (o.expectedDeliveryDate || '').slice(0, 10) === date ||
      (o.deliveryStartedAt || '').slice(0, 10) === date ||
      orderDate === date ||
      hasCollectionToday;
    if (!matchesDate) return false;

    if (statusFilter && o.status.toUpperCase() !== statusFilter) return false;
    return true;
  });

  const deliveryBoysList = state.users.filter(
    (u) => u.role === 'DELIVERY_BOY' && (!deliveryBoyFilter || u.id === deliveryBoyFilter)
  );

  const reportA: DailyDeliveryReportPayload['reportA_DeliveryBoyDaily'] = [];
  const villageAgg = new Map<string, { village: string; ordersCount: number; deliveredCount: number; collectedAmount: number }>();

  let totalAssigned = 0;
  let totalDelivered = 0;
  let totalPartial = 0;
  let totalFailed = 0;
  let totalPending = 0;
  let totalDynamicQrVerified = 0;
  let totalExternalUpiVerified = 0;
  let totalExternalUpiPending = 0;
  let totalCheque = 0;
  let totalCashVerifiedFromPayments = 0;

  for (const boy of deliveryBoysList) {
    const boyOrders = candidateOrders.filter((o) => o.deliveryBoyId === boy.id);
    const boyClosings = state.deliveryDayClosings.find(
      (dc) => dc.deliveryBoyId === boy.id && dc.date === date
    );
    const boyCollectionsToday = state.deliveryCollectionEntries.filter((dc) => {
      if (dc.deliveryBoyId !== boy.id) return false;
      const dStr = (dc.collectedAt || '').slice(0, 10);
      const linkedOrd = dc.orderId ? boyOrders.find((bo) => bo.id === dc.orderId) : undefined;
      return dStr === date || Boolean(linkedOrd);
    });

    if (boyOrders.length === 0 && boyCollectionsToday.length === 0 && !boyClosings) {
      continue;
    }

    let boyCashCollected = 0;
    let boyCashPendingHandover = 0;
    let boyCashVerified = 0;
    let boyDynamicQrVerified = 0;
    let boyExternalUpiVerified = 0;
    let boyExternalUpiPending = 0;
    let boyCheque = 0;
    let boyDelivered = 0;
    let boyPartial = 0;
    let boyFailed = 0;
    let boyPending = 0;

    const shops: DailyDeliveryReportPayload['reportA_DeliveryBoyDaily'][number]['shops'] = [];

    for (const ord of boyOrders) {
      const ordCols = boyCollectionsToday.filter(
        (c) => c.orderId === ord.id || (!c.orderId && c.retailerId === ord.retailerId)
      );

      let shopCash = 0;
      let shopDynQr = 0;
      let shopExtUpi = 0;
      let shopCheque = 0;
      const verifStatuses = new Set<string>();

      for (const c of ordCols) {
        if (
          ['NO_COLLECTION_REQUIRED', 'CREDIT_NO_PAYMENT', 'PAYMENT_PENDING'].includes(c.paymentStatus || '')
        ) {
          continue;
        }
        const matchedExt = allExternalUpi.find(
          (eu) => eu.linkedDeliveryCollectionId === c.id || (eu.utrNumber && eu.utrNumber === c.utrRef && eu.retailerId === c.retailerId)
        );
        if (c.method === 'CASH') {
          if (paymentModeFilter && paymentModeFilter !== 'CASH') continue;
          shopCash += c.amountCollected;
          boyCashCollected += c.amountCollected;
          if (c.verificationStatus === 'VERIFIED' || c.handoverStatus === 'VERIFIED') {
            boyCashVerified += c.amountCollected;
            totalCashVerifiedFromPayments += c.amountCollected;
            verifStatuses.add('CASH_VERIFIED');
          } else {
            boyCashPendingHandover += c.amountCollected;
            verifStatuses.add('CASH_PENDING_HANDOVER');
          }
        } else if (c.method === 'CHEQUE') {
          if (paymentModeFilter && paymentModeFilter !== 'CHEQUE') continue;
          shopCheque += c.amountCollected;
          boyCheque += c.amountCollected;
          totalCheque += c.amountCollected;
          verifStatuses.add(c.verificationStatus || 'PENDING');
        } else if (matchedExt || (c.method === 'UPI' && !c.gatewayVerified && c.utrRef)) {
          if (paymentModeFilter && !['UPI', 'EXTERNAL_UPI'].includes(paymentModeFilter)) continue;
          shopExtUpi += c.amountCollected;
          const st = matchedExt?.verificationStatus || c.verificationStatus || 'PENDING_VERIFICATION';
          if (st === 'VERIFIED') {
            boyExternalUpiVerified += c.amountCollected;
            totalExternalUpiVerified += c.amountCollected;
            verifStatuses.add('EXT_UPI_VERIFIED');
          } else if (st !== 'REJECTED') {
            boyExternalUpiPending += c.amountCollected;
            totalExternalUpiPending += c.amountCollected;
            verifStatuses.add('EXT_UPI_PENDING');
          }
        } else if (['UPI', 'GPAY', 'PHONEPE', 'PHONEPE_QR', 'PAYTM', 'BANK_TRANSFER'].includes(c.method)) {
          if (paymentModeFilter && !['UPI', 'DYNAMIC_QR', c.method].includes(paymentModeFilter)) continue;
          shopDynQr += c.amountCollected;
          if (c.gatewayVerified || c.verificationStatus === 'VERIFIED') {
            boyDynamicQrVerified += c.amountCollected;
            totalDynamicQrVerified += c.amountCollected;
            verifStatuses.add('DYNAMIC_QR_VERIFIED');
          } else {
            verifStatuses.add('ONLINE_PENDING');
          }
        }
      }

      // If paymentModeFilter is active and no matching payments occurred on this order, still check if user explicitly filtered by mode
      if (paymentModeFilter && shopCash + shopDynQr + shopExtUpi + shopCheque === 0) {
        continue;
      }

      if (ord.status === 'DELIVERED') boyDelivered++;
      else if (ord.status === 'PARTIALLY_DELIVERED') boyPartial++;
      else if (['DELIVERY_FAILED', 'RETURNED', 'CANCELLED'].includes(ord.status)) boyFailed++;
      else boyPending++;

      const packingParts: string[] = [];
      const cartons = ord.cartonPackageCount ?? ord.packedBoxesCount ?? 0;
      const thailas = ord.thailaPackageCount ?? ord.packedTheliCount ?? 0;
      const kattas = ord.kattaPackageCount ?? ord.packedKattaCount ?? 0;
      const loose = ord.loosePackageCount ?? ord.otherPackageCount ?? 0;
      if (cartons > 0) packingParts.push(`${cartons} Carton`);
      if (thailas > 0) packingParts.push(`${thailas} Thaila`);
      if (kattas > 0) packingParts.push(`${kattas} Katta`);
      if (loose > 0) packingParts.push(`${loose} Loose`);
      if (packingParts.length === 0) packingParts.push(`${ord.totalNagCount || 1} Nag`);

      const packedByLabel =
        ord.packingType === 'SELF_PACK' || ord.workflowMode === 'DIRECT_SELF_PACKING'
          ? `${ord.selfPackingByName || ord.billerName || 'Biller'} (Self-Pack)`
          : `${ord.packerName || 'Packer'}`;

      const otpModeLabel = ord.emergencyOtpOverrideUsed
        ? 'ADMIN_OTP_OVERRIDE'
        : ord.deliveryOtpVerified
        ? 'OTP_VERIFIED'
        : 'PENDING';

      shops.push({
        orderId: ord.id,
        orderNumber: ord.orderNumber,
        invoiceNumber: ord.busyInvoiceNumber || '-',
        retailerId: ord.retailerId,
        shopName: ord.retailerName,
        village: ord.village || '-',
        deliveryStatus: ord.status,
        packedBy: packedByLabel,
        packingSummary: packingParts.join(', '),
        cashAmount: r2(shopCash),
        dynamicQrAmount: r2(shopDynQr),
        externalUpiAmount: r2(shopExtUpi),
        chequeAmount: r2(shopCheque),
        verificationStatus: Array.from(verifStatuses).join(' · ') || 'NO_PAYMENT_LOGGED',
        otpMode: otpModeLabel,
        deliveredAt: ord.deliveredAt,
      });

      const vName = (ord.village || 'Unassigned').trim();
      const vCur = villageAgg.get(vName) || { village: vName, ordersCount: 0, deliveredCount: 0, collectedAmount: 0 };
      vCur.ordersCount += 1;
      if (ord.status === 'DELIVERED' || ord.status === 'PARTIALLY_DELIVERED') vCur.deliveredCount += 1;
      vCur.collectedAmount = r2(vCur.collectedAmount + shopCash + shopDynQr + shopExtUpi + shopCheque);
      villageAgg.set(vName, vCur);
    }

    // Handle standalone collections on that day without a matching order row
    const orphanCols = boyCollectionsToday.filter((c) => !c.orderId || !boyOrders.some((o) => o.id === c.orderId));
    for (const c of orphanCols) {
      if (['NO_COLLECTION_REQUIRED', 'CREDIT_NO_PAYMENT', 'PAYMENT_PENDING'].includes(c.paymentStatus || '')) continue;
      if (c.method === 'CASH') {
        if (paymentModeFilter && paymentModeFilter !== 'CASH') continue;
        boyCashCollected += c.amountCollected;
        if (c.verificationStatus === 'VERIFIED' || c.handoverStatus === 'VERIFIED') {
          boyCashVerified += c.amountCollected;
          totalCashVerifiedFromPayments += c.amountCollected;
        } else {
          boyCashPendingHandover += c.amountCollected;
        }
      } else if (c.method === 'CHEQUE') {
        if (paymentModeFilter && paymentModeFilter !== 'CHEQUE') continue;
        boyCheque += c.amountCollected;
        totalCheque += c.amountCollected;
      } else {
        const matchedExt = allExternalUpi.find((eu) => eu.linkedDeliveryCollectionId === c.id);
        if (matchedExt || (!c.gatewayVerified && c.utrRef)) {
          if (paymentModeFilter && !['UPI', 'EXTERNAL_UPI'].includes(paymentModeFilter)) continue;
          const st = matchedExt?.verificationStatus || c.verificationStatus || 'PENDING_VERIFICATION';
          if (st === 'VERIFIED') {
            boyExternalUpiVerified += c.amountCollected;
            totalExternalUpiVerified += c.amountCollected;
          } else if (st !== 'REJECTED') {
            boyExternalUpiPending += c.amountCollected;
            totalExternalUpiPending += c.amountCollected;
          }
        } else {
          if (paymentModeFilter && !['UPI', 'DYNAMIC_QR', c.method].includes(paymentModeFilter)) continue;
          if (c.gatewayVerified || c.verificationStatus === 'VERIFIED') {
            boyDynamicQrVerified += c.amountCollected;
            totalDynamicQrVerified += c.amountCollected;
          }
        }
      }
    }

    const totalCollection = r2(
      boyCashCollected + boyDynamicQrVerified + boyExternalUpiVerified + boyExternalUpiPending + boyCheque
    );
    const pendingBalance =
      actor.role === 'DELIVERY_BOY'
        ? undefined
        : r2(
            shops.reduce((s, sh) => {
              const ord = boyOrders.find((o) => o.id === sh.orderId);
              if (!ord) return s;
              const paid = sh.cashAmount + sh.dynamicQrAmount + sh.externalUpiAmount + sh.chequeAmount;
              return s + Math.max(0, (ord.totalAmount || 0) - paid);
            }, 0)
          );

    totalAssigned += shops.length;
    totalDelivered += boyDelivered;
    totalPartial += boyPartial;
    totalFailed += boyFailed;
    totalPending += boyPending;

    reportA.push({
      deliveryBoyId: boy.id,
      deliveryBoyName: boy.name,
      deliveryBoyEmployeeId: boy.employeeId,
      assignedShops: shops.length,
      deliveredCount: boyDelivered,
      partialCount: boyPartial,
      failedCount: boyFailed,
      pendingCount: boyPending,
      cashCollected: r2(boyCashCollected),
      cashPendingHandover: r2(boyCashPendingHandover),
      verifiedCashHandedOver: r2(boyCashVerified),
      dynamicQrVerified: r2(boyDynamicQrVerified),
      externalUpiVerified: r2(boyExternalUpiVerified),
      externalUpiPending: r2(boyExternalUpiPending),
      chequeCollected: r2(boyCheque),
      totalCollection,
      ...(pendingBalance !== undefined ? { pendingBalance } : {}),
      closingStatus: boyClosings ? boyClosings.closingStatus || boyClosings.status : 'NOT_SUBMITTED',
      shops,
    });
  }

  // Report B: Biller Cash Verification Register (filtered)
  const reportB = listBillerCashHandoverRegister(deliveryBoyFilter || undefined, date).filter((entry) => {
    if (billerFilter && entry.billerId !== billerFilter) return false;
    return true;
  });

  const totalCashDeclared = r2(
    reportB.length > 0
      ? reportB.reduce((s, r) => s + r.declaredCash, 0)
      : reportA.reduce((s, r) => s + r.cashCollected, 0)
  );
  const totalCashCounted = r2(reportB.reduce((s, r) => s + r.physicallyCountedCash, 0));
  const totalCashDifference = r2(reportB.reduce((s, r) => s + r.differenceAmount, 0));
  const totalVerifiedCollection = r2(
    totalCashVerifiedFromPayments + totalDynamicQrVerified + totalExternalUpiVerified + totalCheque
  );

  return {
    date,
    filters,
    reportA_DeliveryBoyDaily: reportA,
    reportB_BillerCashVerification: reportB,
    reportC_Consolidated: {
      totalAssigned,
      totalDelivered,
      totalPartial,
      totalFailed,
      totalPending,
      totalCashDeclared,
      totalCashCounted,
      totalCashDifference,
      totalDynamicQrVerified: r2(totalDynamicQrVerified),
      totalExternalUpiVerified: r2(totalExternalUpiVerified),
      totalExternalUpiPending: r2(totalExternalUpiPending),
      totalCheque: r2(totalCheque),
      totalVerifiedCollection,
      villageWiseSummary: Array.from(villageAgg.values()).sort((a, b) => b.ordersCount - a.ordersCount),
    },
  };
}

function mapSavedRow(r: Record<string, unknown>): SavedReportRecord {
  return {
    id: String(r.id),
    reportNumber: String(r.report_number),
    reportType: String(r.report_type) as SavedReportType,
    title: String(r.title),
    businessName: String(r.business_name || 'Monika Industries'),
    reportDate: String(r.report_date),
    employeeId: r.employee_id ? String(r.employee_id) : undefined,
    employeeName: r.employee_name ? String(r.employee_name) : undefined,
    generatedById: String(r.generated_by_id),
    generatedByName: String(r.generated_by_name),
    generatedAt: String(r.generated_at),
    totalCash: Number(r.total_cash || 0),
    totalOnline: Number(r.total_online || 0),
    totalExpenses: Number(r.total_expenses || 0),
    closingBalance: Number(r.closing_balance || 0),
    verificationStatus: String(r.verification_status || 'SUBMITTED'),
    payload: JSON.parse(String(r.payload_json || '{}')),
    versionNumber: Number(r.version_number || 1),
    versionHistory: JSON.parse(String(r.version_history_json || '[]')),
    isLocked: Boolean(r.is_locked),
  };
}

export function registerDeliveryReportsRoutes(app: Express, ctx: DeliveryReportsRouteContext): void {
  const { requireAuth, requireRoles, hasBillerWorkPerm, pushAudit } = ctx;

  app.get('/api/reports/delivery-daily', requireAuth, requireRoles('ADMIN', 'BILLER', 'DELIVERY_BOY'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const pRep = hasBillerWorkPerm(actor, 'viewDeliveryPending');
      const pClose = hasBillerWorkPerm(actor, 'verifyCashHandover');
      if (!pRep.allowed && !pClose.allowed) {
        res.status(403).json({ error: pRep.reason || pClose.reason });
        return;
      }
    }
    const state = loadState();
    const payload = buildDailyDeliveryReportPayload(state, actor, {
      date: req.query.date ? String(req.query.date) : undefined,
      deliveryBoyId: req.query.deliveryBoyId ? String(req.query.deliveryBoyId) : undefined,
      billerId: req.query.billerId ? String(req.query.billerId) : undefined,
      village: req.query.village ? String(req.query.village) : undefined,
      retailerId: req.query.retailerId ? String(req.query.retailerId) : undefined,
      paymentMode: req.query.paymentMode ? String(req.query.paymentMode) : undefined,
      deliveryStatus: req.query.deliveryStatus ? String(req.query.deliveryStatus) : undefined,
    });
    res.json({ report: payload });
  });

  app.post('/api/reports/delivery-daily/archive', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const pExp = hasBillerWorkPerm(actor, 'exportDeliveryReports');
      const pCloseExp = hasBillerWorkPerm(actor, 'viewReportHistory');
      if (!pExp.allowed && !pCloseExp.allowed) {
        res.status(403).json({ error: pExp.reason || pCloseExp.reason });
        return;
      }
    }
    const state = loadState();
    const b = req.body || {};
    const reportType: SavedReportType =
      String(b.reportType || '').toUpperCase() === 'BILLER_CASH_VERIFICATION_REPORT'
        ? 'BILLER_CASH_VERIFICATION_REPORT'
        : 'CONSOLIDATED_DAILY_DELIVERY_REPORT';

    const payload = buildDailyDeliveryReportPayload(state, actor, {
      date: b.date ? String(b.date) : undefined,
      deliveryBoyId: b.deliveryBoyId ? String(b.deliveryBoyId) : undefined,
      billerId: b.billerId ? String(b.billerId) : undefined,
      village: b.village ? String(b.village) : undefined,
      retailerId: b.retailerId ? String(b.retailerId) : undefined,
      paymentMode: b.paymentMode ? String(b.paymentMode) : undefined,
      deliveryStatus: b.deliveryStatus ? String(b.deliveryStatus) : undefined,
    });

    const empUser = b.deliveryBoyId ? state.users.find((u) => u.id === String(b.deliveryBoyId)) : undefined;
    const saved = upsertSavedReport({
      reportNumber: b.reportNumber ? String(b.reportNumber) : nextFinancialYearReceiptNumber('MI/DLR'),
      reportType,
      title:
        reportType === 'BILLER_CASH_VERIFICATION_REPORT'
          ? `Biller Cash Handover Register (${payload.date})`
          : `Consolidated Daily Delivery Report (${payload.date})`,
      reportDate: payload.date,
      employeeId: empUser?.id,
      employeeName: empUser?.name,
      generatedById: actor.id,
      generatedByName: actor.name,
      totalCash: payload.reportC_Consolidated.totalCashCounted || payload.reportC_Consolidated.totalCashDeclared,
      totalOnline: r2(
        payload.reportC_Consolidated.totalDynamicQrVerified + payload.reportC_Consolidated.totalExternalUpiVerified
      ),
      totalExpenses: 0,
      closingBalance: payload.reportC_Consolidated.totalVerifiedCollection,
      verificationStatus:
        payload.reportB_BillerCashVerification.some((x) => x.status === 'DISCREPANCY')
          ? 'DISCREPANCY'
          : 'VERIFIED',
      payload: payload as unknown as Record<string, unknown>,
      isLocked: true,
      reopenReason: b.reopenReason ? String(b.reopenReason) : undefined,
    });

    pushAudit(
      state,
      actor,
      'DELIVERY_DAY_CLOSING',
      `Archived ${reportType}: ${saved.reportNumber}`,
      `${payload.date} · Assigned ${payload.reportC_Consolidated.totalAssigned} · Delivered ${payload.reportC_Consolidated.totalDelivered} · Verified ₹${payload.reportC_Consolidated.totalVerifiedCollection}`,
      { amount: payload.reportC_Consolidated.totalVerifiedCollection, relatedId: saved.id }
    );
    saveState(state);
    res.status(201).json({ savedReport: saved });
  });

  app.get('/api/reports/delivery-daily/history', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const pRep = hasBillerWorkPerm(actor, 'viewDeliveryPending');
      const pClose = hasBillerWorkPerm(actor, 'verifyCashHandover');
      if (!pRep.allowed && !pClose.allowed) {
        res.status(403).json({ error: pRep.reason || pClose.reason });
        return;
      }
    }
    const rows = db
      .prepare(
        `SELECT * FROM saved_reports
         WHERE report_type IN ('CONSOLIDATED_DAILY_DELIVERY_REPORT', 'BILLER_CASH_VERIFICATION_REPORT', 'DELIVERY_DAY_CLOSING')
         ORDER BY generated_at DESC LIMIT 200`
      )
      .all() as Array<Record<string, unknown>>;
    res.json({ reports: rows.map(mapSavedRow) });
  });
}
