import type { Express, Request, Response, NextFunction } from 'express';
import {
  loadState,
  saveState,
  buildBootstrapForUser,
  sanitizeUser,
  sanitizeRetailerForViewer,
  revokeAllUserSessions,
  hashPassword,
  recordEmployeeActivity,
  nextFinancialYearReceiptNumber,
  calculateShopkeeperOutstanding,
  syncRetailerOutstandingFromLedger,
  saveExternalUpiSubmission,
  listExternalUpiSubmissions,
  getExternalUpiByUtr,
  saveBillerCashHandoverRegisterEntry,
  listBillerCashHandoverRegister,
  getDeliveryDaySession,
  upsertDeliveryDaySession,
  type DbState,
} from './db.ts';
import { isAdminRole } from './rbac.ts';
import type { StoredUser } from './seedData.ts';
import type {
  UserRole,
  AuditLogEntry,
  AppNotification,
  BillerPermissionKey,
  AreaRecord,
  SalesmanAreaAssignment,
  DeliveryCollectionEntry,
  DeliveryDayClosing,
  DeliveryClosingShopStatement,
  DeliveryPaymentStatusOption,
  PaymentCollection,
  PaymentMode,
  ShopVisitEntry,
  VisitResultType,
  ExternalUpiSubmission,
  BillerCashHandoverRegisterEntry,
} from '../src/types/index.ts';

export interface TerritoryRouteContext {
  requireAuth: (req: Request & { authUser?: StoredUser }, res: Response, next: NextFunction) => void;
  requireRoles: (...roles: UserRole[]) => (req: Request & { authUser?: StoredUser }, res: Response, next: NextFunction) => void;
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
  isUtrDuplicate: (state: DbState, utrRaw: string | undefined, excludeId?: string) => boolean;
}

type AuthedRequest = Request & { authUser?: StoredUser };

function buildClosingPreviewForDeliveryBoy(state: DbState, deliveryBoy: StoredUser, date: string) {
  const boyOrders = state.orders.filter((o) => {
    if (o.deliveryBoyId !== deliveryBoy.id) return false;
    const relevantDate =
      (o.deliveredAt || '').slice(0, 10) ||
      (o.expectedDeliveryDate || '').slice(0, 10) ||
      (o.createdAt || '').slice(0, 10);
    // Include orders scheduled/delivered on that date OR still open assigned to this delivery boy
    const isOpen = ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status);
    return relevantDate === date || isOpen;
  });

  const boyCollectionsToday = state.deliveryCollectionEntries.filter(
    (c) => c.deliveryBoyId === deliveryBoy.id && c.collectedAt.slice(0, 10) === date
  );

  const areaSet = new Set<string>();
  const beatSet = new Set<string>();
  const villageSet = new Set<string>();
  const beatById = new Map(state.beats.map((bt) => [bt.id, bt]));
  const retailerById = new Map(state.retailers.map((rt) => [rt.id, rt]));

  let cashCollected = 0;
  let upiCollected = 0;
  let verifiedOnlineAmount = 0;
  let pendingOnlineVerificationAmount = 0;
  let externalUpiPendingAmount = 0;
  let bankTransferCollected = 0;
  let chequeCollected = 0;
  let creditUnpaidAmount = 0;
  let pendingOutstandingAmount = 0;
  let noCollectionRequiredCount = 0;

  const externalUpiToday = listExternalUpiSubmissions(deliveryBoy.id).filter(
    (eu) => (eu.createdAt || eu.paymentTimestamp || '').slice(0, 10) === date && eu.verificationStatus === 'PENDING_VERIFICATION'
  );

  const shopStatements: DeliveryClosingShopStatement[] = boyOrders.map((ord, index) => {
    const ret = retailerById.get(ord.retailerId);
    const beat = ret?.beatId ? beatById.get(ret.beatId) : undefined;
    const villageRec = state.villages.find(
      (v) =>
        (ret && v.assignedShopIds.includes(ret.id)) ||
        v.name.toLowerCase() === ord.village.toLowerCase()
    );
    const areaName = ret?.areaName || beat?.areaName || villageRec?.areaName || deliveryBoy.assignedRoute || 'General Zone';
    const beatName = beat?.name || villageRec?.beatName || '-';
    const villageName = ord.village || ret?.village || '-';

    if (areaName) areaSet.add(areaName);
    if (beatName && beatName !== '-') beatSet.add(beatName);
    if (villageName) villageSet.add(villageName);

    const ordCols = boyCollectionsToday.filter(
      (c) => c.orderId === ord.id || (!c.orderId && c.retailerId === ord.retailerId)
    );

    let cashAmt = 0;
    let upiAmt = 0;
    let bankAmt = 0;
    let chequeAmt = 0;
    const refs: string[] = [];
    const remarksParts: string[] = [];
    const paymentStatuses = new Set<DeliveryPaymentStatusOption>();

    for (const c of ordCols) {
      if (c.paymentStatus === 'NO_COLLECTION_REQUIRED') {
        paymentStatuses.add('NO_COLLECTION_REQUIRED');
        if (c.notes) remarksParts.push(c.notes);
        continue;
      }
      if (c.paymentStatus === 'CREDIT_NO_PAYMENT') {
        paymentStatuses.add('CREDIT_NO_PAYMENT');
        if (c.notes) remarksParts.push(c.notes);
        continue;
      }
      if (c.paymentStatus === 'PAYMENT_PENDING') {
        paymentStatuses.add('PAYMENT_PENDING');
        if (c.notes) remarksParts.push(c.notes);
        continue;
      }

      if (c.method === 'CASH') cashAmt += c.amountCollected;
      else if (['UPI', 'GPAY', 'PHONEPE', 'PHONEPE_QR', 'PAYTM'].includes(c.method)) {
        upiAmt += c.amountCollected;
        if (c.gatewayVerified || c.verificationStatus === 'VERIFIED') verifiedOnlineAmount += c.amountCollected;
        else pendingOnlineVerificationAmount += c.amountCollected;
      } else if (c.method === 'BANK_TRANSFER') {
        bankAmt += c.amountCollected;
        if (c.verificationStatus === 'VERIFIED') verifiedOnlineAmount += c.amountCollected;
        else pendingOnlineVerificationAmount += c.amountCollected;
      } else if (c.method === 'CHEQUE') chequeAmt += c.amountCollected;

      if (c.utrRef) refs.push(c.utrRef);
      if (c.chequeNumber) refs.push(`CHQ:${c.chequeNumber}`);
      if (c.notes) remarksParts.push(c.notes);
    }

    const totalShopCollected = cashAmt + upiAmt + bankAmt + chequeAmt;
    const invoiceAmount = Number(ord.busyInvoiceAmount ?? ord.totalAmount ?? 0);
    const pendingBal = Math.max(0, Number((invoiceAmount - totalShopCollected).toFixed(2)));

    let paymentStatus: DeliveryPaymentStatusOption = 'PAYMENT_PENDING';
    if (paymentStatuses.has('NO_COLLECTION_REQUIRED') && totalShopCollected === 0) {
      paymentStatus = 'NO_COLLECTION_REQUIRED';
      noCollectionRequiredCount += 1;
    } else if (paymentStatuses.has('CREDIT_NO_PAYMENT') && totalShopCollected === 0) {
      paymentStatus = 'CREDIT_NO_PAYMENT';
      creditUnpaidAmount += invoiceAmount;
    } else if (totalShopCollected > 0 && pendingBal > 0.5) {
      paymentStatus = 'PARTIAL_PAYMENT';
      creditUnpaidAmount += pendingBal;
    } else if (totalShopCollected >= invoiceAmount - 0.5 && invoiceAmount > 0) {
      if (cashAmt > 0 && upiAmt === 0 && bankAmt === 0 && chequeAmt === 0) paymentStatus = 'CASH';
      else if (upiAmt > 0 && cashAmt === 0 && bankAmt === 0 && chequeAmt === 0) paymentStatus = 'UPI_ONLINE';
      else if (bankAmt > 0 && cashAmt === 0 && upiAmt === 0 && chequeAmt === 0) paymentStatus = 'BANK_TRANSFER';
      else if (chequeAmt > 0 && cashAmt === 0 && upiAmt === 0 && bankAmt === 0) paymentStatus = 'CHEQUE';
      else paymentStatus = 'PARTIAL_PAYMENT';
    } else if (ord.collectionInstruction === 'NO_COLLECTION_CREDIT') {
      paymentStatus = 'NO_COLLECTION_REQUIRED';
      noCollectionRequiredCount += 1;
    } else if (ord.status === 'FAILED_DELIVERY' || ord.rescheduleRequest?.status === 'APPROVED') {
      paymentStatus = 'NO_COLLECTION_REQUIRED';
    }

    cashCollected += cashAmt;
    upiCollected += upiAmt;
    bankTransferCollected += bankAmt;
    chequeCollected += chequeAmt;

    const deliveryStatusLabel = ord.rescheduleRequest?.status === 'APPROVED' || ord.rescheduleRequest?.status === 'PENDING'
      ? 'RESCHEDULED'
      : ord.status;

    const deliveryReason =
      ord.failedDeliveryReason ||
      ord.partialDeliveredReason ||
      ord.rescheduleRequest?.reason ||
      ord.deliveryRemarks ||
      (ord.status === 'DELIVERED' ? 'Delivered OK' : '');

    return {
      srNo: index + 1,
      orderId: ord.id,
      orderNumber: ord.orderNumber,
      busyInvoiceNumber: ord.busyInvoiceNumber || '-',
      retailerId: ord.retailerId,
      shopName: ord.retailerName,
      shopkeeperName: ret?.ownerName || ord.retailerName,
      areaName,
      beatName,
      villageName,
      deliveryStatus: deliveryStatusLabel,
      invoiceAmount,
      paymentStatus,
      cashCollected: Number(cashAmt.toFixed(2)),
      upiCollected: Number(upiAmt.toFixed(2)),
      bankTransferCollected: Number(bankAmt.toFixed(2)),
      chequeCollected: Number(chequeAmt.toFixed(2)),
      pendingBalance: pendingBal,
      referenceNo: refs.join(', ') || undefined,
      reasonRemarks: remarksParts.join(' | ') || deliveryReason || undefined,
    };
  });

  // Also include standalone collections logged today by this delivery boy without an order link
  const linkedOrderIds = new Set(boyOrders.map((o) => o.id));
  const standaloneCols = boyCollectionsToday.filter((c) => !c.orderId || !linkedOrderIds.has(c.orderId));
  standaloneCols.forEach((sc) => {
    if (sc.paymentStatus === 'NO_COLLECTION_REQUIRED') {
      noCollectionRequiredCount += 1;
      return;
    }
    if (sc.paymentStatus === 'CREDIT_NO_PAYMENT') return;
    if (sc.method === 'CASH') cashCollected += sc.amountCollected;
    else if (['UPI', 'GPAY', 'PHONEPE', 'PHONEPE_QR', 'PAYTM'].includes(sc.method)) upiCollected += sc.amountCollected;
    else if (sc.method === 'BANK_TRANSFER') bankTransferCollected += sc.amountCollected;
    else if (sc.method === 'CHEQUE') chequeCollected += sc.amountCollected;

    const ret = retailerById.get(sc.retailerId);
    shopStatements.push({
      srNo: shopStatements.length + 1,
      orderId: sc.orderId || sc.id,
      orderNumber: sc.orderNumber || sc.receiptNumber || sc.id,
      busyInvoiceNumber: sc.busyInvoiceNumber || sc.receiptNumber || '-',
      retailerId: sc.retailerId,
      shopName: sc.retailerName,
      shopkeeperName: ret?.ownerName || sc.retailerName,
      areaName: ret?.areaName || deliveryBoy.assignedRoute || 'General Zone',
      beatName: '-',
      villageName: sc.village,
      deliveryStatus: 'COLLECTION_ONLY',
      invoiceAmount: sc.amountCollected,
      paymentStatus:
        sc.paymentStatus ||
        (sc.method === 'CASH'
          ? 'CASH'
          : sc.method === 'BANK_TRANSFER'
          ? 'BANK_TRANSFER'
          : sc.method === 'CHEQUE'
          ? 'CHEQUE'
          : 'UPI_ONLINE'),
      cashCollected: sc.method === 'CASH' ? sc.amountCollected : 0,
      upiCollected: ['UPI', 'GPAY', 'PHONEPE', 'PHONEPE_QR', 'PAYTM'].includes(sc.method) ? sc.amountCollected : 0,
      bankTransferCollected: sc.method === 'BANK_TRANSFER' ? sc.amountCollected : 0,
      chequeCollected: sc.method === 'CHEQUE' ? sc.amountCollected : 0,
      pendingBalance: 0,
      referenceNo: sc.utrRef || sc.chequeNumber,
      reasonRemarks: sc.notes || 'Standalone Delivery Collection',
    });
  });

  const deliveredCount = boyOrders.filter((o) => o.status === 'DELIVERED').length;
  const partialCount = boyOrders.filter((o) => o.status === 'PARTIALLY_DELIVERED').length;
  const failedCount = boyOrders.filter((o) => o.status === 'FAILED_DELIVERY').length;
  const rescheduledCount = boyOrders.filter(
    (o) => o.rescheduleRequest?.status === 'APPROVED' || o.rescheduleRequest?.status === 'PENDING'
  ).length;
  const pendingCount = boyOrders.filter(
    (o) =>
      ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status) &&
      o.rescheduleRequest?.status !== 'APPROVED'
  ).length;

  const totalCollected = Number((cashCollected + upiCollected + bankTransferCollected + chequeCollected).toFixed(2));
  const chequeCount = boyCollectionsToday.filter((c) => c.method === 'CHEQUE').length;
  externalUpiPendingAmount = externalUpiToday.reduce((s, eu) => s + Number(eu.amount || 0), 0);
  pendingOutstandingAmount = shopStatements.reduce((s, st) => s + Number(st.pendingBalance || 0), 0);

  return {
    date,
    deliveryBoyId: deliveryBoy.id,
    deliveryBoyName: deliveryBoy.name,
    deliveryBoyEmployeeId: deliveryBoy.employeeId,
    vehicleNumber: deliveryBoy.assignedVehicle,
    assignedRoute: deliveryBoy.assignedRoute,
    areaNames: Array.from(areaSet),
    beatNames: Array.from(beatSet),
    villageNames: Array.from(villageSet),
    assignedOrdersCount: boyOrders.length,
    deliveredOrdersCount: deliveredCount,
    partialOrdersCount: partialCount,
    failedOrdersCount: failedCount,
    rescheduledOrdersCount: rescheduledCount,
    pendingOrdersCount: pendingCount,
    returnedPackagesCount: boyOrders
      .filter((o) => o.status === 'FAILED_DELIVERY' || o.status === 'PARTIALLY_DELIVERED')
      .reduce((sum, o) => sum + (o.totalNagCount || 1), 0),
    cashCollected: Number(cashCollected.toFixed(2)),
    upiCollected: Number(upiCollected.toFixed(2)),
    verifiedOnlineAmount: Number(verifiedOnlineAmount.toFixed(2)),
    pendingOnlineVerificationAmount: Number(pendingOnlineVerificationAmount.toFixed(2)),
    externalUpiPendingAmount: Number(externalUpiPendingAmount.toFixed(2)),
    bankTransferCollected: Number(bankTransferCollected.toFixed(2)),
    chequeCollected: Number(chequeCollected.toFixed(2)),
    totalCollected,
    creditUnpaidAmount: Number(creditUnpaidAmount.toFixed(2)),
    pendingOutstandingAmount: Number(pendingOutstandingAmount.toFixed(2)),
    noCollectionRequiredCount,
    chequeCount,
    shopStatements,
    unresolvedOrders: boyOrders
      .filter((o) => !['DELIVERED'].includes(o.status))
      .map((o) => ({
        orderId: o.id,
        orderNumber: o.orderNumber,
        shopName: o.retailerName,
        status: o.status,
        existingReason: o.failedDeliveryReason || o.partialDeliveredReason || o.rescheduleRequest?.reason || '',
      })),
  };
}

export function registerTerritoryDeliveryRoutes(app: Express, ctx: TerritoryRouteContext) {
  const { requireAuth, requireRoles, pushAudit, pushNotif, hasBillerWorkPerm, isUtrDuplicate } = ctx;

  // ============================================================================
  // PART 1: AREA MANAGEMENT (ADMIN + AUTHORISED BILLER)
  // ============================================================================
  app.get('/api/areas', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const areas = isAdminRole(actor.role) || actor.role === 'BILLER'
      ? state.areas
      : actor.role === 'SALESMAN'
      ? state.areas.filter((a) => a.isActive && (a.assignedSalesmanId === actor.id || a.backupSalesmanId === actor.id))
      : actor.role === 'DELIVERY_BOY'
      ? state.areas.filter((a) => a.isActive && (a.assignedDeliveryBoyId === actor.id || actor.assignedDeliveryAreaIds?.includes(a.id)))
      : [];
    res.json({ areas });
  });

  app.post('/api/areas', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageAreasBeatsVillages');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const b = req.body || {};
    const areaName = String(b.areaName || '').trim();
    const areaCode = String(b.areaCode || '').trim().toUpperCase() || `AREA-${Date.now().toString().slice(-4)}`;
    if (!areaName) {
      res.status(400).json({ error: 'Area Name अनिवार्य है।' });
      return;
    }
    if (state.areas.some((a) => a.areaName.toLowerCase() === areaName.toLowerCase() || a.areaCode.toLowerCase() === areaCode.toLowerCase())) {
      res.status(409).json({ error: `Area "${areaName}" या Code "${areaCode}" पहले से मौजूद है।` });
      return;
    }

    const salesman = b.assignedSalesmanId ? state.users.find((u) => u.id === String(b.assignedSalesmanId) && u.role === 'SALESMAN') : undefined;
    const backup = b.backupSalesmanId ? state.users.find((u) => u.id === String(b.backupSalesmanId) && u.role === 'SALESMAN') : undefined;
    const delBoy = b.assignedDeliveryBoyId ? state.users.find((u) => u.id === String(b.assignedDeliveryBoyId) && u.role === 'DELIVERY_BOY') : undefined;
    const now = new Date().toISOString();

    const newArea: AreaRecord = {
      id: `area-${Date.now()}`,
      areaName,
      areaCode,
      district: b.district ? String(b.district).trim() : 'Sitapur',
      cityTown: b.cityTown ? String(b.cityTown).trim() : '',
      description: b.description ? String(b.description).trim() : undefined,
      isActive: b.isActive !== false,
      assignedSalesmanId: salesman?.id,
      assignedSalesmanName: salesman?.name,
      backupSalesmanId: backup?.id,
      backupSalesmanName: backup?.name,
      assignedDeliveryBoyId: delBoy?.id,
      assignedDeliveryBoyName: delBoy?.name,
      deliveryRouteName: b.deliveryRouteName ? String(b.deliveryRouteName).trim() : delBoy?.assignedRoute,
      createdAt: now,
      updatedAt: now,
      createdBy: actor.name,
    };
    state.areas.unshift(newArea);

    if (salesman) {
      salesman.assignedAreaIds = Array.from(new Set([...(salesman.assignedAreaIds || []), newArea.id]));
    }
    if (delBoy) {
      delBoy.assignedDeliveryAreaIds = Array.from(new Set([...(delBoy.assignedDeliveryAreaIds || []), newArea.id]));
    }

    pushAudit(state, actor, 'AREA_MGMT', `Created Area: ${newArea.areaName} (${newArea.areaCode})`, `District: ${newArea.district} · Salesman: ${salesman?.name || 'Unassigned'} · Delivery: ${delBoy?.name || 'Unassigned'}`, {
      module: 'VILLAGES',
      relatedId: newArea.id,
    });
    saveState(state);
    res.status(201).json({ area: newArea, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/areas/:id', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageAreasBeatsVillages');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const area = state.areas.find((a) => a.id === req.params.id);
    if (!area) {
      res.status(404).json({ error: 'Area not found.' });
      return;
    }
    const b = req.body || {};
    if (b.areaName !== undefined) {
      const nextName = String(b.areaName).trim();
      if (!nextName) {
        res.status(400).json({ error: 'Area Name खाली नहीं हो सकता।' });
        return;
      }
      if (state.areas.some((a) => a.id !== area.id && a.areaName.toLowerCase() === nextName.toLowerCase())) {
        res.status(409).json({ error: `Area "${nextName}" पहले से मौजूद है।` });
        return;
      }
      area.areaName = nextName;
    }
    if (b.areaCode !== undefined) area.areaCode = String(b.areaCode).trim().toUpperCase();
    if (b.district !== undefined) area.district = String(b.district).trim();
    if (b.cityTown !== undefined) area.cityTown = String(b.cityTown).trim();
    if (b.description !== undefined) area.description = String(b.description).trim();
    if (typeof b.isActive === 'boolean') area.isActive = b.isActive;
    if (b.deliveryRouteName !== undefined) area.deliveryRouteName = String(b.deliveryRouteName).trim();

    if (b.assignedSalesmanId !== undefined) {
      const sm = b.assignedSalesmanId ? state.users.find((u) => u.id === String(b.assignedSalesmanId) && u.role === 'SALESMAN') : undefined;
      area.assignedSalesmanId = sm?.id;
      area.assignedSalesmanName = sm?.name;
      if (sm) sm.assignedAreaIds = Array.from(new Set([...(sm.assignedAreaIds || []), area.id]));
    }
    if (b.backupSalesmanId !== undefined) {
      const bsm = b.backupSalesmanId ? state.users.find((u) => u.id === String(b.backupSalesmanId) && u.role === 'SALESMAN') : undefined;
      area.backupSalesmanId = bsm?.id;
      area.backupSalesmanName = bsm?.name;
    }
    if (b.assignedDeliveryBoyId !== undefined) {
      const dbUser = b.assignedDeliveryBoyId ? state.users.find((u) => u.id === String(b.assignedDeliveryBoyId) && u.role === 'DELIVERY_BOY') : undefined;
      area.assignedDeliveryBoyId = dbUser?.id;
      area.assignedDeliveryBoyName = dbUser?.name;
      if (dbUser) dbUser.assignedDeliveryAreaIds = Array.from(new Set([...(dbUser.assignedDeliveryAreaIds || []), area.id]));
    }

    area.updatedAt = new Date().toISOString();

    // Sync areaName across linked beats, villages, retailers
    state.beats.forEach((bt) => {
      if (bt.areaId === area.id) bt.areaName = area.areaName;
    });
    state.villages.forEach((vl) => {
      if (vl.areaId === area.id) vl.areaName = area.areaName;
    });
    state.retailers.forEach((rt) => {
      if (rt.areaId === area.id) rt.areaName = area.areaName;
    });

    pushAudit(state, actor, 'AREA_MGMT', `Updated Area: ${area.areaName}`, `Salesman: ${area.assignedSalesmanName || 'Unassigned'} · Delivery: ${area.assignedDeliveryBoyName || 'Unassigned'} · Active: ${area.isActive}`, {
      module: 'VILLAGES',
      relatedId: area.id,
    });
    saveState(state);
    res.json({ area, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/areas/:id/status', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageAreasBeatsVillages');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const area = state.areas.find((a) => a.id === req.params.id);
    if (!area) {
      res.status(404).json({ error: 'Area not found.' });
      return;
    }
    area.isActive = typeof req.body?.isActive === 'boolean' ? req.body.isActive : !area.isActive;
    area.updatedAt = new Date().toISOString();
    pushAudit(state, actor, 'AREA_MGMT', `${area.isActive ? 'Activated' : 'Deactivated'} Area: ${area.areaName}`, `Status updated by ${actor.name}`, {
      module: 'VILLAGES',
      relatedId: area.id,
    });
    saveState(state);
    res.json({ area, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // ============================================================================
  // PART 2: SALESMAN AREA ASSIGNMENT & SHOP VISIT WORKFLOW
  // ============================================================================
  app.get('/api/salesman-assignments', requireAuth, requireRoles('ADMIN', 'BILLER', 'SALESMAN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const assignments = actor.role === 'SALESMAN'
      ? state.salesmanAreaAssignments.filter((a) => a.salesmanId === actor.id || a.backupSalesmanId === actor.id)
      : state.salesmanAreaAssignments;
    res.json({
      assignments,
      history: actor.role === 'SALESMAN' ? [] : state.salesmanAssignmentHistory,
    });
  });

  app.post('/api/salesman-assignments', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'assignSalesmanArea');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }

    const b = req.body || {};
    const salesmanId = String(b.salesmanId || '').trim();
    const salesman = state.users.find((u) => u.id === salesmanId && u.role === 'SALESMAN');
    if (!salesman) {
      res.status(404).json({ error: 'चयनित Salesman नहीं मिला।' });
      return;
    }

    const assignmentMode = b.assignmentMode === 'SELECTIVE' || (Array.isArray(b.villageIds) && b.villageIds.length > 0 && (!Array.isArray(b.areaIds) || b.areaIds.length === 0))
      ? 'SELECTIVE'
      : 'COMPLETE_AREA';
    let areaIds: string[] = Array.isArray(b.areaIds) ? Array.from(new Set<string>(b.areaIds.map((x: unknown) => String(x)))).filter(Boolean) : [];
    let beatIds: string[] = Array.isArray(b.beatIds) ? Array.from(new Set<string>(b.beatIds.map((x: unknown) => String(x)))).filter(Boolean) : [];
    let villageIds: string[] = Array.isArray(b.villageIds) ? Array.from(new Set<string>(b.villageIds.map((x: unknown) => String(x)))).filter(Boolean) : [];
    let shopIds: string[] = Array.isArray(b.shopIds) ? Array.from(new Set<string>(b.shopIds.map((x: unknown) => String(x)))).filter(Boolean) : [];
    const routeSequenceVillages: string[] = Array.isArray(b.routeSequenceVillages)
      ? b.routeSequenceVillages.map((x: unknown) => String(x))
      : villageIds;

    if (areaIds.length === 0 && villageIds.length === 0) {
      res.status(400).json({ error: 'कम से कम एक Area या Village चुनना अनिवार्य है।' });
      return;
    }

    if (assignmentMode === 'COMPLETE_AREA') {
      beatIds = state.beats.filter((bt) => bt.isActive !== false && bt.areaId && areaIds.includes(bt.areaId)).map((bt) => bt.id);
      villageIds = state.villages
        .filter((v) => v.isActive && ((v.areaId && areaIds.includes(v.areaId)) || (v.beatId && beatIds.includes(v.beatId))))
        .map((v) => v.id);
    } else if (villageIds.length > 0) {
      // Derive parent areaIds/beatIds automatically if user picked Villages directly without Area-first
      const selectedVils = state.villages.filter((v) => villageIds.includes(v.id));
      if (areaIds.length === 0) {
        areaIds = Array.from(new Set(selectedVils.map((v) => v.areaId).filter(Boolean) as string[]));
      }
      if (beatIds.length === 0) {
        beatIds = Array.from(new Set(selectedVils.map((v) => v.beatId).filter(Boolean) as string[]));
      }
    }

    if (assignmentMode === 'COMPLETE_AREA' || (villageIds.length > 0 && shopIds.length === 0)) {
      const selectedVils = state.villages.filter((v) => villageIds.includes(v.id));
      const villageIdSet = new Set(villageIds);
      const villageNameSet = new Set(selectedVils.map((v) => v.name.toLowerCase()));
      const villageShopIdSet = new Set(selectedVils.flatMap((v) => v.assignedShopIds || []));
      shopIds = state.retailers
        .filter(
          (r) =>
            r.status === 'APPROVED' &&
            ((r.villageId && villageIdSet.has(r.villageId)) ||
              villageShopIdSet.has(r.id) ||
              villageNameSet.has(r.village.toLowerCase()) ||
              (assignmentMode === 'COMPLETE_AREA' && ((r.areaId && areaIds.includes(r.areaId)) || (r.beatId && beatIds.includes(r.beatId)))))
        )
        .map((r) => r.id);
    }

    const effectiveDate = String(b.effectiveDate || b.assignmentDate || new Date().toISOString().slice(0, 10));
    const assignmentDate = String(b.assignmentDate || effectiveDate);

    const confirmOverride = Boolean(b.confirmOverride);
    if (!confirmOverride) {
      // Date-scoped conflict check: different dates can have different salesmen; same date overlapping villages/areas warns
      const conflictingOther = state.salesmanAreaAssignments.filter(
        (existing) =>
          existing.status === 'ACTIVE' &&
          existing.salesmanId !== salesman.id &&
          (existing.assignmentDate || existing.effectiveDate) === assignmentDate &&
          (existing.villageIds.some((vid) => villageIds.includes(vid)) ||
            (areaIds.length > 0 && existing.areaIds.some((aid) => areaIds.includes(aid))) ||
            existing.shopIds.some((sid) => shopIds.includes(sid)))
      );
      if (conflictingOther.length > 0) {
        res.status(409).json({
          error: `Duplicate Assignment Alert (${assignmentDate}): चयनित गाँव/Area पहले से ${conflictingOther.map((c) => c.salesmanName).join(', ')} को इस दिनांक पर असाइन हैं। Reassign करने के लिए Confirm Override चुनें।`,
          duplicateConflict: true,
        });
        return;
      }

      const duplicateSameSalesman = state.salesmanAreaAssignments.find(
        (existing) =>
          existing.status === 'ACTIVE' &&
          existing.salesmanId === salesman.id &&
          (existing.assignmentDate || existing.effectiveDate) === assignmentDate &&
          villageIds.every((vid) => existing.villageIds.includes(vid)) &&
          areaIds.every((aid) => existing.areaIds.includes(aid))
      );
      if (duplicateSameSalesman) {
        res.status(409).json({
          error: `यह गाँव/Area (${assignmentDate}) पहले से ${salesman.name} को सक्रिय रूप से असाइन हैं (Duplicate Blocked)।`,
          duplicateConflict: true,
        });
        return;
      }
    }

    const backupSalesman = b.backupSalesmanId
      ? state.users.find((u) => u.id === String(b.backupSalesmanId) && u.role === 'SALESMAN' && u.id !== salesman.id)
      : undefined;
    const visitFrequency = (b.visitFrequency || 'WEEKLY') as SalesmanAreaAssignment['visitFrequency'];
    const now = new Date().toISOString();

    const record: SalesmanAreaAssignment = {
      id: `saa-${Date.now()}`,
      salesmanId: salesman.id,
      salesmanName: salesman.name,
      salesmanEmployeeId: salesman.employeeId,
      backupSalesmanId: backupSalesman?.id,
      backupSalesmanName: backupSalesman?.name,
      assignmentMode,
      assignmentDate,
      areaIds,
      beatIds,
      villageIds,
      routeSequenceVillages,
      shopIds,
      visitFrequency,
      customDays: Array.isArray(b.customDays) ? b.customDays.map(String) : undefined,
      effectiveDate,
      status: 'ACTIVE',
      notes: b.notes ? String(b.notes).trim() : undefined,
      assignedById: actor.id,
      assignedByName: actor.name,
      assignedByRole: actor.role,
      createdAt: now,
      updatedAt: now,
    };

    // Sync underlying territories if COMPLETE_AREA or confirmOverride
    state.areas.forEach((ar) => {
      if (areaIds.includes(ar.id)) {
        ar.assignedSalesmanId = salesman.id;
        ar.assignedSalesmanName = salesman.name;
        if (backupSalesman) {
          ar.backupSalesmanId = backupSalesman.id;
          ar.backupSalesmanName = backupSalesman.name;
        }
        ar.updatedAt = now;
      }
    });
    state.beats.forEach((bt) => {
      if (beatIds.includes(bt.id)) {
        bt.assignedSalesmanId = salesman.id;
        bt.assignedSalesmanName = salesman.name;
        if (backupSalesman) {
          bt.backupSalesmanId = backupSalesman.id;
          bt.backupSalesmanName = backupSalesman.name;
        }
      }
    });
    state.villages.forEach((vl) => {
      if (villageIds.includes(vl.id)) {
        vl.assignedSalesmanId = salesman.id;
        vl.assignedSalesmanName = salesman.name;
        vl.assignedSalesmanEmployeeId = salesman.employeeId;
        vl.updatedAt = now;
      }
    });
    state.retailers.forEach((rt) => {
      if (shopIds.includes(rt.id)) {
        rt.assignedSalesmanId = salesman.id;
      }
    });

    salesman.assignedAreaIds = Array.from(new Set([...(salesman.assignedAreaIds || []), ...areaIds]));
    salesman.assignedShopIds = Array.from(new Set([...(salesman.assignedShopIds || []), ...shopIds]));
    const assignedVillageNames = state.villages.filter((v) => villageIds.includes(v.id)).map((v) => v.name);
    salesman.assignedVillages = Array.from(new Set([...(salesman.assignedVillages || []), ...assignedVillageNames]));
    if (beatIds[0] && !salesman.assignedBeat) salesman.assignedBeat = beatIds[0];

    state.salesmanAreaAssignments.unshift(record);
    state.salesmanAssignmentHistory.unshift({
      id: `sah-${Date.now()}`,
      assignmentId: record.id,
      action: confirmOverride ? 'REASSIGNED' : 'ASSIGNED',
      newSalesmanId: salesman.id,
      newSalesmanName: salesman.name,
      areaCount: areaIds.length,
      beatCount: beatIds.length,
      villageCount: villageIds.length,
      shopCount: shopIds.length,
      effectiveDate: assignmentDate,
      reason: String(b.reason || `${villageIds.length} Villages Daily Beat (${assignmentDate})`),
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: now,
    });

    pushNotif(state, {
      title: `Daily Beat Assigned (${villageIds.length} Villages · ${shopIds.length} Shops)`,
      message: `${actor.name} assigned ${villageIds.length} villages & ${shopIds.length} shops for ${assignmentDate}.`,
      hindiMessage: `आपको ${assignmentDate} के लिए ${villageIds.length} गाँव और ${shopIds.length} दुकानें असाइन की गई हैं।`,
      type: 'SYSTEM',
      targetRole: 'SALESMAN',
      targetUserId: salesman.id,
      relatedId: record.id,
    });
    pushAudit(
      state,
      actor,
      'SALESMAN_AREA_ASSIGN',
      `Assigned Beat/Territory to ${salesman.name}`,
      `${assignmentDate} | ${villageIds.length} Villages, ${areaIds.length} Areas, ${shopIds.length} Shops (${visitFrequency})`,
      { module: 'VILLAGES', relatedId: record.id }
    );
    saveState(state);
    res.status(201).json({ assignment: record, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Dedicated ALL SHOPS directory for Salesman (searches across all approved Village Master shops regardless of Today's Beat)
  app.get('/api/salesman/all-shops', requireAuth, requireRoles('SALESMAN', 'ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const q = String(req.query.search || '').trim().toLowerCase();
    const villageFilter = String(req.query.villageId || '').trim();
    const categoryFilter = String(req.query.category || '').trim().toUpperCase();
    const todayIso = new Date().toISOString().slice(0, 10);

    const activeSalesmanAssignments = (state.salesmanAreaAssignments || []).filter(
      (a) =>
        a.status === 'ACTIVE' &&
        (a.salesmanId === actor.id || a.backupSalesmanId === actor.id) &&
        (!a.assignmentDate || a.assignmentDate === todayIso)
    );
    const beatShopIds = new Set<string>(activeSalesmanAssignments.flatMap((a) => a.shopIds || []));
    const beatVillageIds = new Set<string>(activeSalesmanAssignments.flatMap((a) => a.villageIds || []));
    const beatAreaIds = new Set<string>(activeSalesmanAssignments.flatMap((a) => a.areaIds || []));

    const approvedShops = state.retailers.filter((r) => r.status === 'APPROVED');
    const result = approvedShops
      .filter((r) => {
        if (villageFilter && r.villageId !== villageFilter && r.village.toLowerCase() !== villageFilter.toLowerCase()) {
          return false;
        }
        if (categoryFilter && r.category !== categoryFilter) {
          return false;
        }
        if (q) {
          const hay = `${r.shopName} ${r.ownerName} ${r.phone} ${r.village} ${r.pincode || ''} ${r.retailerCode || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((r) => {
        const sanitized = sanitizeRetailerForViewer(r, actor.role, undefined, actor);
        const inTodayBeat =
          actor.role === 'SALESMAN'
            ? r.assignedSalesmanId === actor.id ||
              beatShopIds.has(r.id) ||
              (r.villageId ? beatVillageIds.has(r.villageId) : false) ||
              (r.areaId ? beatAreaIds.has(r.areaId) : false)
            : true;
        return {
          ...sanitized,
          inTodayBeat,
        };
      });

    res.json({ shops: result, total: result.length });
  });

  app.post('/api/salesman-assignments/:id/action', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'assignSalesmanArea');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }

    const assignment = state.salesmanAreaAssignments.find((a) => a.id === req.params.id);
    if (!assignment) {
      res.status(404).json({ error: 'Assignment record not found.' });
      return;
    }

    const b = req.body || {};
    const action = String(b.action || '').toUpperCase() as
      | 'CHANGE_SALESMAN'
      | 'REASSIGN'
      | 'UPDATE_BACKUP'
      | 'PAUSE'
      | 'RESUME'
      | 'END';
    const reason = String(b.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'Assignment में बदलाव के लिए कारण (Reason) अनिवार्य है।' });
      return;
    }
    const now = new Date().toISOString();
    const prevSalesmanId = assignment.salesmanId;
    const prevSalesmanName = assignment.salesmanName;

    if (action === 'CHANGE_SALESMAN' || action === 'REASSIGN') {
      const nextSalesman = state.users.find((u) => u.id === String(b.salesmanId || '') && u.role === 'SALESMAN');
      if (!nextSalesman) {
        res.status(404).json({ error: 'नया Salesman नहीं मिला।' });
        return;
      }
      assignment.salesmanId = nextSalesman.id;
      assignment.salesmanName = nextSalesman.name;
      assignment.salesmanEmployeeId = nextSalesman.employeeId;
      if (b.effectiveDate) assignment.effectiveDate = String(b.effectiveDate);
      if (b.visitFrequency) assignment.visitFrequency = b.visitFrequency;

      state.areas.forEach((ar) => {
        if (assignment.areaIds.includes(ar.id)) {
          ar.assignedSalesmanId = nextSalesman.id;
          ar.assignedSalesmanName = nextSalesman.name;
          ar.updatedAt = now;
        }
      });
      state.beats.forEach((bt) => {
        if (assignment.beatIds.includes(bt.id)) {
          bt.assignedSalesmanId = nextSalesman.id;
          bt.assignedSalesmanName = nextSalesman.name;
        }
      });
      state.villages.forEach((vl) => {
        if (assignment.villageIds.includes(vl.id)) {
          vl.assignedSalesmanId = nextSalesman.id;
          vl.assignedSalesmanName = nextSalesman.name;
          vl.assignedSalesmanEmployeeId = nextSalesman.employeeId;
          vl.updatedAt = now;
        }
      });
      state.retailers.forEach((rt) => {
        if (assignment.shopIds.includes(rt.id)) {
          rt.assignedSalesmanId = nextSalesman.id;
        }
      });
      nextSalesman.assignedAreaIds = Array.from(new Set([...(nextSalesman.assignedAreaIds || []), ...assignment.areaIds]));
      nextSalesman.assignedShopIds = Array.from(new Set([...(nextSalesman.assignedShopIds || []), ...assignment.shopIds]));
    } else if (action === 'UPDATE_BACKUP') {
      const backup = b.backupSalesmanId
        ? state.users.find((u) => u.id === String(b.backupSalesmanId) && u.role === 'SALESMAN')
        : undefined;
      assignment.backupSalesmanId = backup?.id;
      assignment.backupSalesmanName = backup?.name;
    } else if (action === 'PAUSE') {
      assignment.status = 'PAUSED';
      assignment.pausedReason = reason;
    } else if (action === 'RESUME') {
      assignment.status = 'ACTIVE';
      assignment.pausedReason = undefined;
    } else if (action === 'END') {
      assignment.status = 'ENDED';
    } else {
      res.status(400).json({ error: 'Unsupported assignment action.' });
      return;
    }

    assignment.updatedAt = now;
    state.salesmanAssignmentHistory.unshift({
      id: `sah-${Date.now()}`,
      assignmentId: assignment.id,
      action:
        action === 'PAUSE'
          ? 'PAUSED'
          : action === 'RESUME'
          ? 'RESUMED'
          : action === 'END'
          ? 'ENDED'
          : action === 'UPDATE_BACKUP'
          ? 'BACKUP_UPDATED'
          : 'REASSIGNED',
      previousSalesmanId: prevSalesmanId,
      previousSalesmanName: prevSalesmanName,
      newSalesmanId: assignment.salesmanId,
      newSalesmanName: assignment.salesmanName,
      areaCount: assignment.areaIds.length,
      beatCount: assignment.beatIds.length,
      villageCount: assignment.villageIds.length,
      shopCount: assignment.shopIds.length,
      effectiveDate: assignment.effectiveDate,
      reason,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: now,
    });

    pushAudit(
      state,
      actor,
      'SALESMAN_AREA_ASSIGN',
      `${action}: ${assignment.salesmanName}`,
      `${reason} (${assignment.areaIds.length} Areas · ${assignment.shopIds.length} Shops)`,
      { module: 'VILLAGES', relatedId: assignment.id }
    );
    saveState(state);
    res.json({ assignment, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Part 2: Complete Shop Visit Action Endpoint (Start Visit, Complete Visit, No Order, Closed, Not Available, Reschedule, Follow-up)
  app.post('/api/salesman/shop-visit-action', requireAuth, requireRoles('SALESMAN', 'ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const retailerId = String(b.retailerId || '').trim();
    const retailer = state.retailers.find((r) => r.id === retailerId);
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }

    const action = String(b.action || 'COMPLETE_VISIT').toUpperCase() as
      | 'START_VISIT'
      | 'COMPLETE_VISIT'
      | 'NO_ORDER'
      | 'SHOP_CLOSED'
      | 'SHOPKEEPER_NOT_AVAILABLE'
      | 'RESCHEDULE_VISIT'
      | 'FOLLOW_UP';

    const remarks = b.remarks ? String(b.remarks).trim() : '';
    if (['NO_ORDER', 'SHOP_CLOSED', 'SHOPKEEPER_NOT_AVAILABLE', 'RESCHEDULE_VISIT'].includes(action) && !remarks) {
      res.status(400).json({ error: 'विज़िट स्टेटस के लिए Remarks / Reason दर्ज करना अनिवार्य है।' });
      return;
    }

    const now = new Date().toISOString();
    const today = String(b.visitDate || now.slice(0, 10));

    let visitResult: VisitResultType = 'OTHER';
    if (action === 'SHOP_CLOSED') visitResult = 'SHOP_CLOSED';
    else if (action === 'SHOPKEEPER_NOT_AVAILABLE') visitResult = 'OWNER_NOT_AVAILABLE';
    else if (action === 'RESCHEDULE_VISIT') visitResult = 'WILL_GIVE_ORDER_LATER';
    else if (action === 'NO_ORDER') visitResult = 'NO_STOCK_REQUIREMENT';

    const targetSalesmanId = actor.role === 'SALESMAN' ? actor.id : String(b.salesmanId || retailer.assignedSalesmanId || actor.id);
    const activeBeatAssignments = (state.salesmanAreaAssignments || []).filter(
      (a) => a.status === 'ACTIVE' && (a.salesmanId === targetSalesmanId || a.backupSalesmanId === targetSalesmanId)
    );
    const isBeatAssigned =
      retailer.assignedSalesmanId === targetSalesmanId ||
      activeBeatAssignments.some(
        (a) =>
          a.shopIds.includes(retailer.id) ||
          (retailer.villageId ? a.villageIds.includes(retailer.villageId) : false) ||
          (retailer.areaId ? a.areaIds.includes(retailer.areaId) : false)
      );
    const visitType: ShopVisitEntry['visitType'] =
      b.visitType === 'OUTSIDE_BEAT' || !isBeatAssigned ? 'OUTSIDE_BEAT' : 'BEAT';

    const visitEntry: ShopVisitEntry = {
      id: `sv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      salesmanId: targetSalesmanId,
      salesmanName: actor.role === 'SALESMAN' ? actor.name : state.users.find((u) => u.id === retailer.assignedSalesmanId)?.name || actor.name,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      village: retailer.village,
      beatId: retailer.beatId || '',
      visitDate: today,
      visitType,
      orderNumber: b.orderNumber ? String(b.orderNumber).trim() : undefined,
      paymentRecordedAmount: b.paymentRecordedAmount !== undefined ? Number(b.paymentRecordedAmount) : undefined,
      startTime: now,
      endTime: action === 'START_VISIT' ? '' : now,
      result: visitResult,
      notes: remarks || (action === 'START_VISIT' ? 'Visit Started at Shop' : 'Visit Completed'),
      nextFollowUpDate: b.followUpDate ? String(b.followUpDate) : undefined,
      gpsLocation: {
        lat: b.lat ? Number(b.lat) : retailer.lat,
        lng: b.lng ? Number(b.lng) : retailer.lng,
      },
      photoUrl: b.photoUrl ? String(b.photoUrl) : undefined,
    };

    state.shopVisits.unshift(visitEntry);
    retailer.lastVisitDate = today;

    const targetSalesmanUser = state.users.find((u) => u.id === targetSalesmanId);
    if (targetSalesmanUser && targetSalesmanUser.role === 'SALESMAN') {
      const mappedAct =
        action === 'START_VISIT'
          ? 'SHOP_VISIT_STARTED'
          : action === 'SHOP_CLOSED'
          ? 'SHOP_CLOSED'
          : action === 'SHOPKEEPER_NOT_AVAILABLE'
          ? 'CUSTOMER_NOT_AVAILABLE'
          : 'VISIT_COMPLETED';
      recordEmployeeActivity(state, {
        employeeId: targetSalesmanUser.id,
        employeeCode: targetSalesmanUser.employeeId,
        employeeName: targetSalesmanUser.name,
        employeeRole: 'SALESMAN',
        activityType: mappedAct,
        lat: b.lat ? Number(b.lat) : targetSalesmanUser.currentLocation?.lat,
        lng: b.lng ? Number(b.lng) : targetSalesmanUser.currentLocation?.lng,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        shopName: retailer.shopName,
        village: retailer.village,
        beatId: retailer.beatId,
        orderNumber: visitEntry.orderNumber,
        collectionAmount: visitEntry.paymentRecordedAmount,
        status: action,
        remarks: visitEntry.notes,
        timestamp: now,
      });
    }

    if (b.followUpDate || action === 'RESCHEDULE_VISIT' || action === 'FOLLOW_UP') {
      const fDate = String(b.followUpDate || today);
      state.followUps.unshift({
        id: `fu-${Date.now()}`,
        salesmanId: visitEntry.salesmanId,
        salesmanName: visitEntry.salesmanName,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        contactPerson: retailer.ownerName,
        phone: retailer.phone,
        village: retailer.village,
        followUpDate: fDate,
        followUpTime: '11:00',
        method: action === 'RESCHEDULE_VISIT' ? 'PHYSICAL_VISIT' : 'PHONE_CALL',
        reason: remarks || 'Scheduled follow-up visit',
        priority: 'MEDIUM',
        notes: remarks || 'Scheduled follow-up visit',
        status: 'PENDING',
        createdAt: now,
      });
    }

    pushAudit(state, actor, 'VISIT_LOG', `${action}: ${retailer.shopName}`, `${retailer.village} · ${visitEntry.notes || ''}`, {
      module: 'SHOPKEEPERS',
      relatedId: visitEntry.id,
      village: retailer.village,
    });
    saveState(state);
    res.status(201).json({ visit: visitEntry, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // ============================================================================
  // PART 3: DELIVERY BOY MANAGEMENT (ADMIN + AUTHORISED BILLER)
  // ============================================================================
  app.post('/api/delivery-boys', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'assignDeliveryBoys');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const phone = String(b.phone || '').trim();
    const username = String(b.username || phone || '').trim().toLowerCase();
    const password = String(b.password || 'del123').trim();
    if (!name || !phone || !username) {
      res.status(400).json({ error: 'Delivery Boy Name, Mobile Number और Username अनिवार्य हैं।' });
      return;
    }
    if (state.users.some((u) => (u.username || '').toLowerCase() === username || u.phone === phone)) {
      res.status(409).json({ error: `Username "${username}" या Mobile "${phone}" पहले से किसी यूज़र के पास है।` });
      return;
    }

    const delCount = state.users.filter((u) => u.role === 'DELIVERY_BOY').length + 1;
    const areaIds: string[] = Array.isArray(b.assignedDeliveryAreaIds) ? b.assignedDeliveryAreaIds.map(String) : [];
    const newBoy: StoredUser = {
      id: `u-delivery-${Date.now()}`,
      employeeId: `EMP-DL-${String(delCount).padStart(3, '0')}`,
      name,
      phone,
      email: b.email ? String(b.email).trim() : undefined,
      username,
      passwordHash: hashPassword(password),
      role: 'DELIVERY_BOY',
      designation: 'Delivery Executive',
      department: 'Logistics & Delivery',
      joiningDate: new Date().toISOString().slice(0, 10),
      assignedVehicle: b.assignedVehicle ? String(b.assignedVehicle).trim() : undefined,
      assignedRoute: b.assignedRoute ? String(b.assignedRoute).trim() : undefined,
      assignedDeliveryAreaIds: areaIds,
      assignedWarehouseId: 'wh-main',
      assignedBranchId: 'br-hq',
      status: 'ACTIVE',
      employmentStatus: 'ACTIVE',
      isApproved: true,
      allowedLoginMethods: ['PASSWORD', 'EMAIL_OTP'],
      mustChangePassword: false,
      failedLoginAttempts: 0,
    };
    state.users.push(newBoy);

    if (areaIds.length > 0) {
      state.areas.forEach((ar) => {
        if (areaIds.includes(ar.id)) {
          ar.assignedDeliveryBoyId = newBoy.id;
          ar.assignedDeliveryBoyName = newBoy.name;
          if (newBoy.assignedRoute) ar.deliveryRouteName = newBoy.assignedRoute;
        }
      });
    }

    pushAudit(state, actor, 'DELIVERY_BOY_MGMT', `Added Delivery Boy: ${newBoy.name}`, `Route: ${newBoy.assignedRoute || 'Default'} · Vehicle: ${newBoy.assignedVehicle || 'N/A'}`, {
      module: 'DELIVERY',
      relatedId: newBoy.id,
    });
    saveState(state);
    res.status(201).json({ deliveryBoy: sanitizeUser(newBoy, actor.role, actor.id), bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/delivery-boys/:id', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'assignDeliveryBoys');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const boy = state.users.find((u) => u.id === req.params.id && u.role === 'DELIVERY_BOY');
    if (!boy) {
      res.status(404).json({ error: 'Delivery Boy not found.' });
      return;
    }
    const b = req.body || {};
    if (b.name !== undefined) boy.name = String(b.name).trim();
    if (b.phone !== undefined) boy.phone = String(b.phone).trim();
    if (b.email !== undefined) boy.email = String(b.email).trim();
    if (b.assignedVehicle !== undefined) boy.assignedVehicle = String(b.assignedVehicle).trim();
    if (b.assignedRoute !== undefined) boy.assignedRoute = String(b.assignedRoute).trim();
    if (Array.isArray(b.assignedDeliveryAreaIds)) {
      boy.assignedDeliveryAreaIds = b.assignedDeliveryAreaIds.map(String);
      state.areas.forEach((ar) => {
        if (boy.assignedDeliveryAreaIds?.includes(ar.id)) {
          ar.assignedDeliveryBoyId = boy.id;
          ar.assignedDeliveryBoyName = boy.name;
          if (boy.assignedRoute) ar.deliveryRouteName = boy.assignedRoute;
        } else if (ar.assignedDeliveryBoyId === boy.id) {
          ar.assignedDeliveryBoyId = undefined;
          ar.assignedDeliveryBoyName = undefined;
        }
      });
    }
    if (b.status !== undefined) {
      boy.status = b.status;
      boy.employmentStatus = b.status === 'ACTIVE' ? 'ACTIVE' : 'SUSPENDED';
      if (b.status !== 'ACTIVE') {
        boy.isBlocked = true;
        revokeAllUserSessions(boy.id);
      } else {
        boy.isBlocked = false;
      }
    }
    if (b.password && String(b.password).trim().length >= 4) {
      boy.passwordHash = hashPassword(String(b.password).trim());
    }

    pushAudit(state, actor, 'DELIVERY_BOY_MGMT', `Updated Delivery Boy: ${boy.name}`, `Status: ${boy.status} · Route: ${boy.assignedRoute || '-'}`, {
      module: 'DELIVERY',
      relatedId: boy.id,
    });
    saveState(state);
    res.json({ deliveryBoy: sanitizeUser(boy, actor.role, actor.id), bootstrap: buildBootstrapForUser(state, actor) });
  });

  // ============================================================================
  // PART 5: DELIVERY PAYMENT COLLECTION ENTRY (8 STATUSES + SPLIT MODE)
  // ============================================================================
  app.post('/api/delivery/collections-split', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'DELIVERY_BOY' && state.companySettings.rolePermissions?.deliveryCanCollectPayment === false) {
      res.status(403).json({ error: 'Delivery Boy पेमेंट कलेक्शन अधिकार Admin द्वारा बंद है।' });
      return;
    }

    const b = req.body || {};
    const order = b.orderId ? state.orders.find((o) => o.id === String(b.orderId)) : undefined;
    const retailer = state.retailers.find((r) => r.id === String(b.retailerId || order?.retailerId || ''));
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper / Order not found.' });
      return;
    }
    if (actor.role === 'DELIVERY_BOY' && order && order.deliveryBoyId && order.deliveryBoyId !== actor.id) {
      res.status(403).json({ error: 'यह ऑर्डर आपको असाइन नहीं है।' });
      return;
    }

    const paymentStatus = String(b.paymentStatus || 'CASH') as DeliveryPaymentStatusOption;
    const deliveryBoyUser = actor.role === 'DELIVERY_BOY'
      ? actor
      : state.users.find((u) => u.id === String(b.deliveryBoyId || order?.deliveryBoyId || actor.id)) || actor;
    const now = new Date().toISOString();
    const splitGroupId = `dsplit-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    // Non-collection statuses: Credit, No Collection Required, Payment Pending
    if (['CREDIT_NO_PAYMENT', 'NO_COLLECTION_REQUIRED', 'PAYMENT_PENDING'].includes(paymentStatus)) {
      const reason = String(b.notes || b.reason || '').trim();
      if (!reason) {
        res.status(400).json({ error: `${paymentStatus} के लिए कारण (Reason / Remarks) दर्ज करना अनिवार्य है।` });
        return;
      }
      const receiptNumber = `DC-NC-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
      const entry: DeliveryCollectionEntry = {
        id: `dcol-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        receiptNumber,
        orderId: order?.id,
        orderNumber: order?.orderNumber,
        busyInvoiceNumber: order?.busyInvoiceNumber,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        village: retailer.village,
        deliveryBoyId: deliveryBoyUser.id,
        deliveryBoyEmployeeId: deliveryBoyUser.employeeId,
        deliveryBoyName: deliveryBoyUser.name,
        instructionType: order?.collectionInstruction || 'COLLECT_AS_PER_INSTRUCTION',
        amountCollected: 0,
        method: 'CASH',
        paymentStatus,
        gatewayVerified: false,
        splitGroupId,
        notes: reason,
        verificationStatus: 'VERIFIED',
        busyReconciled: false,
        immutable: true,
        collectedAt: now,
      };
      state.deliveryCollectionEntries.unshift(entry);
      pushAudit(state, actor, 'DELIVERY_COLLECTION', `${paymentStatus}: ${retailer.shopName}`, `${order?.orderNumber || receiptNumber} · ₹0 · ${reason}`, {
        relatedId: entry.id,
      });
      saveState(state);
      res.status(201).json({ entries: [entry], totalCollectedNow: 0, bootstrap: buildBootstrapForUser(state, actor) });
      return;
    }

    // Paid / Partial Split lines
    const splitsIn: Array<{
      mode: PaymentMode;
      amount: number;
      utrRef?: string;
      upiApp?: string;
      bankName?: string;
      chequeNumber?: string;
      chequeBank?: string;
      chequeDate?: string;
      proofUrl?: string;
      remarks?: string;
    }> = Array.isArray(b.splits) && b.splits.length > 0
      ? b.splits
      : [
          {
            mode: (b.mode || (paymentStatus === 'UPI_ONLINE' ? 'UPI' : paymentStatus === 'BANK_TRANSFER' ? 'BANK_TRANSFER' : paymentStatus === 'CHEQUE' ? 'CHEQUE' : 'CASH')) as PaymentMode,
            amount: Number(b.amount || 0),
            utrRef: b.utrRef,
            upiApp: b.upiApp,
            bankName: b.bankName,
            chequeNumber: b.chequeNumber,
            chequeBank: b.chequeBank,
            chequeDate: b.chequeDate,
            proofUrl: b.proofUrl,
            remarks: b.notes || b.remarks,
          },
        ];

    const validSplits = splitsIn.filter((s) => Number(s.amount || 0) > 0);
    if (validSplits.length === 0) {
      res.status(400).json({ error: 'कम से कम ₹1 या उससे अधिक राशि दर्ज करें।' });
      return;
    }

    for (const sp of validSplits) {
      const isDigital = ['UPI', 'GPAY', 'PHONEPE', 'PHONEPE_QR', 'PAYTM', 'BANK_TRANSFER'].includes(sp.mode);
      if (isDigital && !String(sp.utrRef || '').trim()) {
        res.status(400).json({ error: `${sp.mode} के लिए UTR / Transaction Reference अनिवार्य है।` });
        return;
      }
      if (sp.utrRef && isUtrDuplicate(state, sp.utrRef)) {
        res.status(409).json({ error: `Duplicate UTR / Transaction Reference (${sp.utrRef}) अस्वीकृत।` });
        return;
      }
      if (sp.mode === 'CHEQUE' && (!String(sp.chequeNumber || '').trim() || !String(sp.chequeBank || '').trim() || !String(sp.chequeDate || '').trim())) {
        res.status(400).json({ error: 'Cheque के लिए Cheque Number, Bank Name और Cheque Date अनिवार्य हैं।' });
        return;
      }
    }

    const createdEntries: DeliveryCollectionEntry[] = [];
    let totalCollectedNow = 0;

    validSplits.forEach((sp, idx) => {
      const amount = Number(sp.amount);
      totalCollectedNow += amount;
      const receiptNumber = `DC-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}-${idx + 1}`;
      const utrClean = sp.utrRef ? String(sp.utrRef).trim() : undefined;
      const colEntry: DeliveryCollectionEntry = {
        id: `dcol-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
        receiptNumber,
        orderId: order?.id,
        orderNumber: order?.orderNumber,
        busyInvoiceNumber: order?.busyInvoiceNumber,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        village: retailer.village,
        deliveryBoyId: deliveryBoyUser.id,
        deliveryBoyEmployeeId: deliveryBoyUser.employeeId,
        deliveryBoyName: deliveryBoyUser.name,
        instructionType: order?.collectionInstruction || 'COLLECT_AS_PER_INSTRUCTION',
        amountCollected: amount,
        method: sp.mode,
        paymentStatus: validSplits.length > 1 ? 'PARTIAL_PAYMENT' : paymentStatus,
        gatewayVerified: false, // Upload proof / UTR entry does NOT mean gateway verified!
        splitGroupId,
        utrRef: utrClean || (sp.chequeNumber ? String(sp.chequeNumber).trim() : undefined),
        chequeNumber: sp.chequeNumber ? String(sp.chequeNumber).trim() : undefined,
        chequeBank: sp.chequeBank ? String(sp.chequeBank).trim() : undefined,
        chequeDate: sp.chequeDate ? String(sp.chequeDate).trim() : undefined,
        chequeStatus: sp.mode === 'CHEQUE' ? 'RECEIVED' : undefined,
        receiptPhotoUrl: sp.proofUrl ? String(sp.proofUrl) : b.proofUrl ? String(b.proofUrl) : undefined,
        notes: sp.remarks ? String(sp.remarks).trim() : b.notes ? String(b.notes).trim() : undefined,
        verificationStatus: 'PENDING_VERIFICATION',
        handoverStatus: sp.mode === 'CASH' ? 'PENDING' : undefined,
        busyReconciled: false,
        immutable: true,
        collectedAt: now,
      };
      state.deliveryCollectionEntries.unshift(colEntry);
      createdEntries.push(colEntry);

      const pay: PaymentCollection = {
        id: `pay-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        village: retailer.village,
        orderId: order?.id,
        invoiceNumber: order?.busyInvoiceNumber,
        paymentDate: now.slice(0, 10),
        amount,
        mode: sp.mode,
        collectedByRole: 'DELIVERY_BOY',
        collectorId: deliveryBoyUser.id,
        collectorName: deliveryBoyUser.name,
        upiTxnId: utrClean,
        chequeNumber: colEntry.chequeNumber,
        chequeBank: colEntry.chequeBank,
        chequeDate: colEntry.chequeDate,
        screenshotUrl: colEntry.receiptPhotoUrl,
        receiptNumber,
        timestamp: now,
        status: 'PENDING_APPROVAL',
        verificationStatus: sp.mode === 'CASH' ? 'PENDING_CLOSING' : 'PENDING_VERIFICATION',
        notes:
          sp.mode === 'CASH'
            ? `${colEntry.notes || `Delivery cash split (${sp.mode})`} — Pending Biller Physical Handover`
            : colEntry.notes || `Delivery payment split (${sp.mode})`,
      };
      state.payments.unshift(pay);
      // HARD PROHIBITION #2: Delivery Boy Cash & unverified UTR collections remain PENDING until Biller physical handover / UPI verification! Never decrement retailer.currentDue here.
    });

    if (deliveryBoyUser.role === 'DELIVERY_BOY') {
      recordEmployeeActivity(state, {
        employeeId: deliveryBoyUser.id,
        employeeCode: deliveryBoyUser.employeeId,
        employeeName: deliveryBoyUser.name,
        employeeRole: 'DELIVERY_BOY',
        activityType: 'CASH_ONLINE_COLLECTION',
        lat: deliveryBoyUser.currentLocation?.lat,
        lng: deliveryBoyUser.currentLocation?.lng,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        shopName: retailer.shopName,
        village: retailer.village,
        orderId: order?.id,
        orderNumber: order?.orderNumber,
        collectionAmount: totalCollectedNow,
        paymentMode: validSplits.map((s) => s.mode).join(' + '),
        status: paymentStatus,
        remarks: `${validSplits.map((s) => `${s.mode}: ₹${s.amount}`).join(' + ')}`,
        timestamp: now,
      });
    }

    pushAudit(
      state,
      actor,
      'DELIVERY_COLLECTION',
      `Delivery Split Collection: ${retailer.shopName}`,
      `${deliveryBoyUser.name} · ${validSplits.map((s) => `${s.mode}: ₹${s.amount}`).join(' + ')} = ₹${totalCollectedNow}`,
      { amount: totalCollectedNow, relatedId: splitGroupId }
    );
    saveState(state);
    res.status(201).json({ entries: createdEntries, totalCollectedNow, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // ============================================================================
  // PART 5B: EXTERNAL / STATIC / INVOICE QR UPI SUBMISSION & VERIFICATION
  // ============================================================================
  app.get('/api/delivery/external-upi', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const boyFilter = actor.role === 'DELIVERY_BOY' ? actor.id : req.query.deliveryBoyId ? String(req.query.deliveryBoyId) : undefined;
    const statusFilter = req.query.status ? String(req.query.status) : undefined;
    let rows = listExternalUpiSubmissions(boyFilter);
    if (statusFilter) rows = rows.filter((r) => r.verificationStatus === statusFilter);
    res.json({ submissions: rows });
  });

  app.post('/api/delivery/external-upi', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'DELIVERY_BOY' && state.companySettings.rolePermissions?.deliveryCanCollectPayment === false) {
      res.status(403).json({ error: 'Delivery Boy पेमेंट कलेक्शन अधिकार Admin द्वारा बंद है।' });
      return;
    }
    const b = req.body || {};
    const order = b.orderId ? state.orders.find((o) => o.id === String(b.orderId)) : undefined;
    const retailer = state.retailers.find((r) => r.id === String(b.retailerId || order?.retailerId || ''));
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper / Order not found.' });
      return;
    }
    if (actor.role === 'DELIVERY_BOY' && order && order.deliveryBoyId && order.deliveryBoyId !== actor.id) {
      res.status(403).json({ error: 'यह ऑर्डर आपको असाइन नहीं है।' });
      return;
    }
    const amount = Number(b.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'भुगतान राशि ₹0 से अधिक होनी चाहिए।' });
      return;
    }
    const utrNumber = String(b.utrNumber || b.utrRef || '').trim();
    if (!utrNumber || utrNumber.length < 4) {
      res.status(400).json({ error: 'External / Invoice QR UPI के लिए मान्य UTR / Transaction Reference अनिवार्य है।' });
      return;
    }
    if (getExternalUpiByUtr(utrNumber) || isUtrDuplicate(state, utrNumber)) {
      res.status(409).json({ error: `Duplicate UTR / Transaction Reference (${utrNumber}) पहले से दर्ज है।` });
      return;
    }

    const boy =
      actor.role === 'DELIVERY_BOY'
        ? actor
        : state.users.find((u) => u.id === String(b.deliveryBoyId || order?.deliveryBoyId || actor.id)) || actor;
    const now = new Date().toISOString();
    const receiptNumber = `EXTUPI-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
    const submissionId = `eupi-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const pay: PaymentCollection = {
      id: `pay-eu-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      village: retailer.village,
      orderId: order?.id,
      invoiceNumber: order?.busyInvoiceNumber,
      paymentDate: now.slice(0, 10),
      amount,
      mode: 'UPI',
      collectedByRole: 'DELIVERY_BOY',
      collectorId: boy.id,
      collectorName: boy.name,
      upiTxnId: utrNumber,
      screenshotUrl: b.proofUrl ? String(b.proofUrl) : undefined,
      receiptNumber,
      timestamp: now,
      status: 'PENDING_APPROVAL',
      verificationStatus: 'PENDING_VERIFICATION',
      notes: `External/Invoice QR UPI (${b.upiSource || 'INVOICE_QR'}) · UTR: ${utrNumber} · Pending Biller Verification`,
    };
    state.payments.unshift(pay);

    const colEntry: DeliveryCollectionEntry = {
      id: `dcol-eu-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      receiptNumber,
      orderId: order?.id,
      orderNumber: order?.orderNumber,
      busyInvoiceNumber: order?.busyInvoiceNumber,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      village: retailer.village,
      deliveryBoyId: boy.id,
      deliveryBoyEmployeeId: boy.employeeId,
      deliveryBoyName: boy.name,
      instructionType: order?.collectionInstruction || 'COLLECT_AS_PER_INSTRUCTION',
      amountCollected: amount,
      method: 'UPI',
      paymentStatus: 'UPI_ONLINE',
      gatewayVerified: false,
      utrRef: utrNumber,
      receiptPhotoUrl: b.proofUrl ? String(b.proofUrl) : undefined,
      notes: b.remarks ? String(b.remarks).trim() : pay.notes,
      verificationStatus: 'PENDING_VERIFICATION',
      busyReconciled: false,
      immutable: true,
      collectedAt: now,
    };
    state.deliveryCollectionEntries.unshift(colEntry);

    const subRec: ExternalUpiSubmission = {
      id: submissionId,
      receiptRef: receiptNumber,
      orderId: order?.id || '',
      orderNumber: order?.orderNumber || '-',
      invoiceNumber: order?.busyInvoiceNumber,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      deliveryBoyId: boy.id,
      deliveryBoyName: boy.name,
      deliveryBoyEmployeeId: boy.employeeId,
      amount,
      utrNumber,
      upiReference: b.upiSource ? String(b.upiSource) : 'INVOICE_QR',
      paymentTimestamp: b.paidTimestamp ? String(b.paidTimestamp) : now,
      screenshotUrl: b.proofUrl ? String(b.proofUrl) : undefined,
      remarks: b.remarks ? String(b.remarks).trim() : undefined,
      verificationStatus: 'PENDING_VERIFICATION',
      linkedPaymentId: pay.id,
      linkedDeliveryCollectionId: colEntry.id,
      createdAt: now,
    };
    saveExternalUpiSubmission(subRec);

    pushNotif(state, {
      title: `External UPI Pending Verification: ${retailer.shopName}`,
      message: `${boy.name} logged External UPI ₹${amount} (UTR: ${utrNumber}). Please verify before settlement.`,
      hindiMessage: `${boy.name} ने ${retailer.shopName} से ₹${amount} External UPI (UTR: ${utrNumber}) दर्ज किया — सत्यापन लंबित।`,
      type: 'PAYMENT',
      targetRole: 'BILLER',
      relatedId: submissionId,
    });
    pushAudit(state, actor, 'PAYMENT_COLLECT', `External UPI Pending Verification: ${retailer.shopName}`, `₹${amount} · UTR ${utrNumber} · Order ${order?.orderNumber || '-'}`, {
      amount,
      relatedId: submissionId,
      module: 'PAYMENTS',
    });
    saveState(state);
    res.status(201).json({ submission: subRec, payment: pay, collectionEntry: colEntry, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/delivery/external-upi/:id/verify', requireAuth, requireRoles('BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const pExt = hasBillerWorkPerm(actor, 'verifyExternalUpi');
      const pCol = hasBillerWorkPerm(actor, 'verifyCollections');
      if (!pExt.allowed && !pCol.allowed) {
        res.status(403).json({ error: pExt.reason || pCol.reason });
        return;
      }
    }
    const existing = listExternalUpiSubmissions().find((s) => s.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'External UPI submission not found.' });
      return;
    }
    if (existing.verificationStatus === 'VERIFIED') {
      res.status(409).json({ error: 'यह External UPI पहले ही Verify हो चुकी है।' });
      return;
    }

    const b = req.body || {};
    const action = String(b.action || '').toUpperCase() === 'REJECT' ? 'REJECT' : 'APPROVE';
    const note = String(b.note || b.reason || '').trim();
    if (action === 'REJECT' && !note) {
      res.status(400).json({ error: 'External UPI अस्वीकृत (Reject) करने के लिए कारण अनिवार्य है।' });
      return;
    }

    const now = new Date().toISOString();
    existing.verificationStatus = action === 'APPROVE' ? 'VERIFIED' : 'REJECTED';
    existing.verifiedById = actor.id;
    existing.verifiedByName = actor.name;
    existing.verifiedByRole = actor.role;
    existing.verifiedAt = now;
    existing.verificationNote = note || (action === 'APPROVE' ? 'UTR matched in bank statement' : undefined);
    saveExternalUpiSubmission(existing);

    const linkedPay = state.payments.find(
      (p) => p.id === existing.linkedPaymentId || (p.upiTxnId === existing.utrNumber && p.retailerId === existing.retailerId)
    );
    const linkedDc = state.deliveryCollectionEntries.find(
      (dc) => dc.utrRef === existing.utrNumber && dc.retailerId === existing.retailerId
    );

    if (action === 'APPROVE') {
      if (linkedPay) {
        const officialRcpt = nextFinancialYearReceiptNumber('MI/RCPT');
        const prevBal = calculateShopkeeperOutstanding(state, linkedPay.retailerId).currentOutstanding;
        linkedPay.previousOutstandingSnapshot = linkedPay.previousOutstandingSnapshot ?? prevBal;
        linkedPay.receiptNumber = officialRcpt;
        linkedPay.status = 'VERIFIED';
        linkedPay.verificationStatus = 'VERIFIED';
        linkedPay.verifiedById = actor.id;
        linkedPay.verifiedByName = actor.name;
        linkedPay.verifiedAt = now;
        const rem = syncRetailerOutstandingFromLedger(state, linkedPay.retailerId);
        linkedPay.remainingOutstandingSnapshot = rem;
        if (linkedDc) linkedDc.receiptNumber = officialRcpt;
      } else {
        syncRetailerOutstandingFromLedger(state, existing.retailerId);
      }
      if (linkedDc) {
        linkedDc.verificationStatus = 'VERIFIED';
        linkedDc.verifiedById = actor.id;
        linkedDc.verifiedByName = actor.name;
        linkedDc.verifiedAt = now;
      }
    } else {
      if (linkedPay) {
        linkedPay.status = 'REJECTED';
        linkedPay.verificationStatus = 'REJECTED';
        linkedPay.adminRemarks = note;
      }
      if (linkedDc) {
        linkedDc.verificationStatus = 'REJECTED';
        linkedDc.notes = note;
      }
      syncRetailerOutstandingFromLedger(state, existing.retailerId);
    }

    pushNotif(state, {
      title: `External UPI ${existing.verificationStatus}: ${existing.retailerName}`,
      message: `${actor.name} marked UTR ${existing.utrNumber} (₹${existing.amount}) as ${existing.verificationStatus}.`,
      hindiMessage: `External UPI UTR ${existing.utrNumber} (₹${existing.amount}) ${existing.verificationStatus} किया गया।`,
      type: 'PAYMENT',
      targetRole: 'DELIVERY_BOY',
      targetUserId: existing.deliveryBoyId,
      relatedId: existing.id,
    });
    pushAudit(state, actor, 'EXTERNAL_UPI_VERIFY', `External UPI ${existing.verificationStatus}: UTR ${existing.utrNumber}`, `${existing.retailerName} · ₹${existing.amount}${note ? ` · ${note}` : ''}`, {
      amount: existing.amount,
      relatedId: existing.id,
      module: 'PAYMENTS',
    });
    saveState(state);
    res.json({ submission: existing, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // ============================================================================
  // PART 6, 7 & 8: DELIVERY DAILY CLOSING PREVIEW, SUBMIT & MONITOR ACTIONS
  // ============================================================================
  app.get('/api/delivery/day-closing/preview', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const date = String(req.query.date || new Date().toISOString().slice(0, 10));
    const targetBoyId = actor.role === 'DELIVERY_BOY' ? actor.id : String(req.query.deliveryBoyId || '');
    const deliveryBoy = state.users.find((u) => u.id === targetBoyId && u.role === 'DELIVERY_BOY');
    if (!deliveryBoy) {
      res.status(404).json({ error: 'Delivery Boy not found.' });
      return;
    }
    const preview = buildClosingPreviewForDeliveryBoy(state, deliveryBoy, date);
    const existingClosing = state.deliveryDayClosings.find(
      (d) => d.deliveryBoyId === deliveryBoy.id && d.date === date
    );
    if (actor.role === 'DELIVERY_BOY') {
      const safePreview = {
        ...preview,
        creditUnpaidAmount: undefined,
        shopStatements: preview.shopStatements.map((s) => ({
          ...s,
          invoiceAmount: undefined,
          pendingBalance: undefined,
        })),
      };
      const safeClosing = existingClosing
        ? {
            ...existingClosing,
            creditUnpaidAmount: undefined,
            shopStatements: (existingClosing.shopStatements || []).map((s) => ({
              ...s,
              invoiceAmount: undefined,
              pendingBalance: undefined,
            })),
          }
        : undefined;
      res.json({ preview: safePreview, existingClosing: safeClosing });
      return;
    }
    res.json({ preview, existingClosing });
  });

  app.post('/api/delivery/day-closings', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const date = String(b.date || new Date().toISOString().slice(0, 10));
    const targetBoyId = actor.role === 'DELIVERY_BOY' ? actor.id : String(b.deliveryBoyId || '');
    const deliveryBoy = state.users.find((u) => u.id === targetBoyId && u.role === 'DELIVERY_BOY');
    if (!deliveryBoy) {
      res.status(404).json({ error: 'Delivery Boy not found.' });
      return;
    }

    const modeAction = b.action === 'DRAFT' ? 'DRAFT' : 'SUBMITTED';
    const existing = state.deliveryDayClosings.find(
      (d) => d.deliveryBoyId === deliveryBoy.id && d.date === date
    );
    if (
      existing &&
      !['DRAFT', 'REJECTED_CORRECTION_REQUIRED', 'REOPENED'].includes(existing.closingStatus || existing.status)
    ) {
      res.status(409).json({
        error: `${date} के लिए ${deliveryBoy.name} की Daily Closing (${existing.reportNumber || existing.id}) पहले ही सबमिट/सत्यापित हो चुकी है। बदलाव के लिए Admin/Biller से Reopen कराएं।`,
      });
      return;
    }

    const preview = buildClosingPreviewForDeliveryBoy(state, deliveryBoy, date);
    const cashDifferenceReasonsInput: Record<string, string> = b.pendingOrderReasons || {};

    // When SUBMITTING, validate unresolved orders have final reason & cash difference has explanation
    if (modeAction === 'SUBMITTED') {
      const missingReasons = preview.unresolvedOrders.filter(
        (uo) => !uo.existingReason && !String(cashDifferenceReasonsInput[uo.orderId] || '').trim()
      );
      if (missingReasons.length > 0) {
        res.status(400).json({
          error: `सबमिट करने से पहले सभी Pending/Failed/Partial ऑर्डर्स (${missingReasons.map((m) => m.orderNumber).join(', ')}) का अंतिम स्टेटस व कारण दर्ज करना अनिवार्य है।`,
          missingOrderIds: missingReasons.map((m) => m.orderId),
        });
        return;
      }
    }

    const expectedCash = Number(b.cashCollected ?? preview.cashCollected);
    const actualCashHandedOver = Number(b.actualCashHandedOver ?? expectedCash);
    const cashDifference = Number((actualCashHandedOver - expectedCash).toFixed(2));
    const cashDifferenceReason = b.cashDifferenceReason ? String(b.cashDifferenceReason).trim() : '';
    if (modeAction === 'SUBMITTED' && Math.abs(cashDifference) > 0.01 && !cashDifferenceReason) {
      res.status(400).json({
        error: `Cash Handover अंतर (₹${cashDifference}) के लिए स्पष्ट कारण (Difference Explanation) दर्ज करना अनिवार्य है।`,
      });
      return;
    }

    // Apply any inline pending order final reasons to statements & orders if provided
    const statements = preview.shopStatements.map((st) => {
      const overrideReason = String(cashDifferenceReasonsInput[st.orderId] || '').trim();
      return overrideReason ? { ...st, reasonRemarks: overrideReason } : st;
    });

    const now = new Date().toISOString();
    const reportNumber = existing?.reportNumber || `DC-RPT-${date.replace(/-/g, '')}-${String(state.deliveryDayClosings.length + 1).padStart(3, '0')}`;
    const handoverRefNumber = existing?.cashHandoverRefNumber || nextFinancialYearReceiptNumber('MI/HO');
    const handedOverToUser = b.handedOverToId
      ? state.users.find((u) => u.id === String(b.handedOverToId))
      : state.users.find((u) => u.role === 'BILLER' || isAdminRole(u.role));

    const cashHandover = {
      expectedCash,
      actualCashHandedOver,
      cashDifference,
      differenceReason: cashDifferenceReason || undefined,
      handedOverToId: handedOverToUser?.id,
      handedOverToName: b.handedOverToName ? String(b.handedOverToName) : handedOverToUser?.name,
      handedOverAt: now,
      chequeCount: Number(b.chequeCount ?? preview.chequeCount),
      chequeStatus: (b.chequeStatus || (preview.chequeCollected > 0 ? 'RECEIVED' : undefined)) as
        | 'RECEIVED'
        | 'DEPOSITED'
        | 'CLEARED'
        | undefined,
      verificationStatus: 'PENDING' as const,
    };

    const upiCollected = Number(b.upiCollected ?? preview.upiCollected);
    const bankTransferCollected = Number(b.bankTransferCollected ?? preview.bankTransferCollected);
    const chequeCollected = Number(b.chequeCollected ?? preview.chequeCollected);
    const totalCollected = Number((expectedCash + upiCollected + bankTransferCollected + chequeCollected).toFixed(2));

    const record: DeliveryDayClosing = {
      ...(existing || {}),
      id: existing?.id || `ddc-${Date.now()}`,
      reportNumber,
      cashHandoverRefNumber: handoverRefNumber,
      deliveryBoyId: deliveryBoy.id,
      deliveryBoyName: deliveryBoy.name,
      deliveryBoyEmployeeId: deliveryBoy.employeeId,
      vehicleNumber: deliveryBoy.assignedVehicle,
      assignedRoute: deliveryBoy.assignedRoute,
      areaNames: preview.areaNames,
      beatNames: preview.beatNames,
      villageNames: preview.villageNames,
      date,
      assignedOrdersCount: preview.assignedOrdersCount,
      deliveredOrdersCount: preview.deliveredOrdersCount,
      failedOrdersCount: preview.failedOrdersCount,
      partialOrdersCount: preview.partialOrdersCount,
      rescheduledOrdersCount: preview.rescheduledOrdersCount,
      pendingOrdersCount: preview.pendingOrdersCount,
      returnedPackagesCount: preview.returnedPackagesCount,
      cashCollected: expectedCash,
      upiCollected,
      verifiedOnlineAmount: preview.verifiedOnlineAmount,
      pendingOnlineVerificationAmount: preview.pendingOnlineVerificationAmount,
      externalUpiPendingAmount: preview.externalUpiPendingAmount,
      bankTransferCollected,
      chequeCollected,
      totalCollected,
      creditUnpaidAmount: preview.creditUnpaidAmount,
      pendingOutstandingAmount: preview.pendingOutstandingAmount,
      noCollectionRequiredCount: preview.noCollectionRequiredCount,
      depositStatus:
        cashHandover.cashDifference === 0 && actualCashHandedOver >= expectedCash && expectedCash > 0
          ? 'DEPOSITED'
          : expectedCash > 0
          ? 'PARTIALLY_DEPOSITED'
          : 'PENDING_DEPOSIT',
      cashHandover,
      shopStatements: statements,
      remarks: b.remarks ? String(b.remarks).trim() : undefined,
      notes: b.remarks ? String(b.remarks).trim() : undefined,
      submittedAt: now,
      status: 'SUBMITTED',
      closingStatus: modeAction,
      auditHistory: [
        ...(existing?.auditHistory || []),
        {
          id: `ddca-${Date.now()}`,
          action: modeAction === 'DRAFT' ? 'SAVED_DRAFT' : 'SUBMITTED_CLOSING',
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          timestamp: now,
          note: `${handoverRefNumber} · Total ₹${totalCollected} · Cash ₹${actualCashHandedOver}/${expectedCash}`,
        },
      ],
    };

    if (existing) {
      const idx = state.deliveryDayClosings.findIndex((d) => d.id === existing.id);
      if (idx >= 0) state.deliveryDayClosings[idx] = record;
    } else {
      state.deliveryDayClosings.unshift(record);
    }

    if (modeAction === 'SUBMITTED') {
      const sess = getDeliveryDaySession(deliveryBoy.id, date);
      upsertDeliveryDaySession({
        id: sess?.id || `dds-${deliveryBoy.id}-${date}`,
        deliveryBoyId: deliveryBoy.id,
        deliveryBoyName: deliveryBoy.name,
        date,
        dutyStatus: 'CLOSED',
        dutyStartTime: sess?.dutyStartTime,
        dutyEndTime: now,
        lastSyncedAt: sess?.lastSyncedAt || now,
        acknowledgedOrderIds: sess?.acknowledgedOrderIds || [],
        closingId: record.id,
        updatedAt: now,
      });
      pushNotif(state, {
        title: `Delivery Closing Submitted: ${deliveryBoy.name}`,
        message: `${reportNumber} (${handoverRefNumber}, ${date}) · Collected ₹${totalCollected} (Cash Handover ₹${actualCashHandedOver}). Ready for verification.`,
        hindiMessage: `${deliveryBoy.name} ने ${date} की डेली डिलीवरी क्लोज़िंग (${reportNumber} / ${handoverRefNumber}) सबमिट की: ₹${totalCollected}।`,
        type: 'DELIVERY',
        targetRole: 'BILLER',
        relatedId: record.id,
      });
      pushNotif(state, {
        title: `Delivery Closing Submitted: ${deliveryBoy.name}`,
        message: `${reportNumber} (${date}) · Collected ₹${totalCollected}.`,
        hindiMessage: `${deliveryBoy.name} ने ${date} की डिलीवरी क्लोज़िंग (${reportNumber}) सबमिट की।`,
        type: 'DELIVERY',
        targetRole: 'ADMIN',
        relatedId: record.id,
      });
    }

    pushAudit(
      state,
      actor,
      'DELIVERY_DAY_CLOSING',
      `${modeAction === 'DRAFT' ? 'Draft' : 'Submitted'} Daily Closing: ${deliveryBoy.name}`,
      `${reportNumber} (${handoverRefNumber}) · ${date} · Collected ₹${totalCollected} · Cash Handover ₹${actualCashHandedOver}/${expectedCash}`,
      { amount: totalCollected, relatedId: record.id }
    );
    saveState(state);
    const safeRecord =
      actor.role === 'DELIVERY_BOY'
        ? {
            ...record,
            creditUnpaidAmount: undefined,
            pendingOutstandingAmount: undefined,
            shopStatements: (record.shopStatements || []).map((s) => ({
              ...s,
              invoiceAmount: undefined,
              pendingBalance: undefined,
            })),
          }
        : record;
    res.status(existing ? 200 : 201).json({ dayClosing: safeRecord, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.get('/api/biller/cash-handover-register', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const boyFilter = actor.role === 'DELIVERY_BOY' ? actor.id : req.query.deliveryBoyId ? String(req.query.deliveryBoyId) : undefined;
    const dateFilter = req.query.date ? String(req.query.date) : undefined;
    const rows = listBillerCashHandoverRegister(boyFilter, dateFilter);
    res.json({ entries: rows });
  });

  app.post('/api/delivery/day-closings/:id/action', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const dc = state.deliveryDayClosings.find((d) => d.id === req.params.id);
    if (!dc) {
      res.status(404).json({ error: 'Delivery closing report not found.' });
      return;
    }

    const b = req.body || {};
    const rawAction = String(b.action || '').toUpperCase();
    const action = (
      rawAction === 'VERIFY_CASH_HANDOVER' ? 'VERIFY_CASH_HANDOVER' : rawAction
    ) as
      | 'START_REVIEW'
      | 'VERIFY'
      | 'VERIFY_CASH_HANDOVER'
      | 'MARK_DISCREPANCY'
      | 'REQUEST_CLARIFICATION'
      | 'REJECT'
      | 'REOPEN';
    const note = String(b.note || b.reason || '').trim();

    if (actor.role === 'BILLER') {
      if (action === 'REOPEN') {
        const p = hasBillerWorkPerm(actor, 'reopenClosedDayClosing');
        if (!p.allowed) {
          res.status(403).json({ error: p.reason });
          return;
        }
      } else {
        const pClose = hasBillerWorkPerm(actor, 'verifyDailyCollectionClosing');
        if (!pClose.allowed) {
          res.status(403).json({ error: pClose.reason });
          return;
        }
        if ((action === 'VERIFY' || action === 'VERIFY_CASH_HANDOVER') && (dc.cashCollected || 0) > 0) {
          const pCash = hasBillerWorkPerm(actor, 'verifyCashHandover');
          if (!pCash.allowed) {
            res.status(403).json({ error: pCash.reason });
            return;
          }
        }
      }
    }

    const declaredCash = Number(dc.cashHandover?.actualCashHandedOver ?? dc.cashCollected ?? 0);
    const physicallyCountedCash =
      b.physicallyCountedCash !== undefined
        ? Number(b.physicallyCountedCash)
        : b.receivedCashAmount !== undefined
        ? Number(b.receivedCashAmount)
        : declaredCash;
    if (!Number.isFinite(physicallyCountedCash) || physicallyCountedCash < 0) {
      res.status(400).json({ error: 'मान्य Physically Counted Cash राशि दर्ज करें।' });
      return;
    }
    const differenceAmount = Number((physicallyCountedCash - declaredCash).toFixed(2));

    if (
      ['REJECT', 'REOPEN', 'MARK_DISCREPANCY', 'REQUEST_CLARIFICATION'].includes(action) &&
      !note
    ) {
      res.status(400).json({ error: `${action} करने के लिए स्पष्ट कारण / टिप्पणी (Reason / Note) दर्ज करना अनिवार्य है।` });
      return;
    }
    if ((action === 'VERIFY' || action === 'VERIFY_CASH_HANDOVER') && Math.abs(differenceAmount) > 0.01 && !note) {
      res.status(400).json({
        error: `गिनती किए गए कैश (₹${physicallyCountedCash}) और घोषित कैश (₹${declaredCash}) में अंतर (₹${differenceAmount}) है — कारण दर्ज करना अनिवार्य है।`,
      });
      return;
    }

    const now = new Date().toISOString();
    const handoverRefNumber = dc.cashHandoverRefNumber || nextFinancialYearReceiptNumber('MI/HO');
    dc.cashHandoverRefNumber = handoverRefNumber;

    if (action === 'START_REVIEW') {
      dc.closingStatus = 'UNDER_VERIFICATION';
    } else if (action === 'VERIFY' || action === 'VERIFY_CASH_HANDOVER') {
      dc.status = 'VERIFIED_BY_ADMIN';
      dc.closingStatus = 'VERIFIED';
      dc.verifiedBy = actor.name;
      dc.verifiedById = actor.id;
      dc.verifiedByRole = actor.role;
      dc.verifiedAt = now;
      dc.verificationNote = note || 'Physically verified & matched';
      dc.depositStatus = 'DEPOSITED';
      if (dc.cashHandover) {
        dc.cashHandover.actualCashHandedOver = physicallyCountedCash;
        dc.cashHandover.cashDifference = Number((physicallyCountedCash - (dc.cashHandover.expectedCash ?? dc.cashCollected)).toFixed(2));
        dc.cashHandover.verificationStatus = 'VERIFIED';
        dc.cashHandover.verifiedById = actor.id;
        dc.cashHandover.verifiedByName = actor.name;
        dc.cashHandover.verifiedAt = now;
        if (b.chequeStatus) dc.cashHandover.chequeStatus = b.chequeStatus;
      }

      // Mark matching Delivery Boy Cash entries & PENDING_APPROVAL cash payments as VERIFIED (settles retailer ledger cleanly — ZERO double-counting!)
      const settledRetailerIds = new Set<string>();
      const matchedOrderIds = new Set((dc.shopStatements || []).map((s) => s.orderId));

      state.deliveryCollectionEntries.forEach((entry) => {
        const matchesBoy = entry.deliveryBoyId === dc.deliveryBoyId;
        const matchesDateOrOrder = entry.collectedAt.slice(0, 10) === dc.date || (entry.orderId && matchedOrderIds.has(entry.orderId));
        if (matchesBoy && matchesDateOrOrder) {
          if (entry.method === 'CASH') {
            entry.handoverStatus = 'VERIFIED';
            entry.verificationStatus = 'VERIFIED';
            entry.verifiedById = actor.id;
            entry.verifiedByName = actor.name;
            entry.verifiedAt = now;
          }
        }
      });

      state.payments.forEach((p) => {
        const isBoyCash =
          p.collectedByRole === 'DELIVERY_BOY' &&
          p.collectorId === dc.deliveryBoyId &&
          p.mode === 'CASH' &&
          p.status === 'PENDING_APPROVAL';
        const matchesDateOrOrder =
          (p.paymentDate || p.timestamp || '').slice(0, 10) === dc.date ||
          (p.orderId && matchedOrderIds.has(p.orderId));
        if (isBoyCash && matchesDateOrOrder) {
          const prevBal = calculateShopkeeperOutstanding(state, p.retailerId).currentOutstanding;
          p.previousOutstandingSnapshot = p.previousOutstandingSnapshot ?? prevBal;
          p.status = 'VERIFIED';
          p.verificationStatus = 'VERIFIED';
          p.verifiedById = actor.id;
          p.verifiedByName = actor.name;
          p.verifiedAt = now;
          settledRetailerIds.add(p.retailerId);
        }
      });

      settledRetailerIds.forEach((rid) => {
        const rem = syncRetailerOutstandingFromLedger(state, rid);
        state.payments.forEach((p) => {
          if (p.retailerId === rid && p.verifiedAt === now) {
            p.remainingOutstandingSnapshot = rem;
          }
        });
      });

      // Internal Cash Handover Register entry (never counted as customer payment!)
      const registerEntry: BillerCashHandoverRegisterEntry = {
        id: `bchr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        handoverRefNumber,
        closingId: dc.id,
        closingReportNumber: dc.reportNumber,
        date: dc.date,
        deliveryBoyId: dc.deliveryBoyId,
        deliveryBoyName: dc.deliveryBoyName,
        deliveryBoyEmployeeId: dc.deliveryBoyEmployeeId,
        billerId: actor.id,
        billerName: actor.name,
        billerRole: actor.role,
        declaredCash,
        physicallyCountedCash,
        differenceAmount,
        differenceReason: note || undefined,
        status: Math.abs(differenceAmount) > 0.01 ? 'DISCREPANCY' : 'VERIFIED',
        remarks: note || undefined,
        verifiedAt: now,
        createdAt: now,
      };
      saveBillerCashHandoverRegisterEntry(registerEntry);
    } else if (action === 'MARK_DISCREPANCY') {
      dc.status = 'SUBMITTED';
      dc.closingStatus = 'REJECTED_CORRECTION_REQUIRED';
      dc.rejectedReason = note;
      if (dc.cashHandover) dc.cashHandover.verificationStatus = 'DISPUTED';
      saveBillerCashHandoverRegisterEntry({
        id: `bchr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        handoverRefNumber,
        closingId: dc.id,
        closingReportNumber: dc.reportNumber,
        date: dc.date,
        deliveryBoyId: dc.deliveryBoyId,
        deliveryBoyName: dc.deliveryBoyName,
        deliveryBoyEmployeeId: dc.deliveryBoyEmployeeId,
        billerId: actor.id,
        billerName: actor.name,
        billerRole: actor.role,
        declaredCash,
        physicallyCountedCash,
        differenceAmount,
        differenceReason: note,
        status: 'DISCREPANCY',
        remarks: note,
        verifiedAt: now,
        createdAt: now,
      });
    } else if (action === 'REQUEST_CLARIFICATION') {
      dc.status = 'SUBMITTED';
      dc.closingStatus = 'UNDER_VERIFICATION';
      dc.verificationNote = `Clarification requested: ${note}`;
      if (dc.cashHandover) dc.cashHandover.verificationStatus = 'DISPUTED';
      saveBillerCashHandoverRegisterEntry({
        id: `bchr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        handoverRefNumber,
        closingId: dc.id,
        closingReportNumber: dc.reportNumber,
        date: dc.date,
        deliveryBoyId: dc.deliveryBoyId,
        deliveryBoyName: dc.deliveryBoyName,
        deliveryBoyEmployeeId: dc.deliveryBoyEmployeeId,
        billerId: actor.id,
        billerName: actor.name,
        billerRole: actor.role,
        declaredCash,
        physicallyCountedCash,
        differenceAmount,
        differenceReason: note,
        status: 'CLARIFICATION_REQUESTED',
        remarks: note,
        verifiedAt: now,
        createdAt: now,
      });
    } else if (action === 'REJECT') {
      dc.status = 'SUBMITTED';
      dc.closingStatus = 'REJECTED_CORRECTION_REQUIRED';
      dc.rejectedReason = note;
      if (dc.cashHandover) dc.cashHandover.verificationStatus = 'DISPUTED';
    } else if (action === 'REOPEN') {
      // Preserve previous version snapshot inside auditHistory before modifying status
      dc.status = 'SUBMITTED';
      dc.closingStatus = 'REOPENED';
      dc.reopenedReason = note;
      dc.reopenedAt = now;
      dc.reopenedBy = actor.name;
      const sess = getDeliveryDaySession(dc.deliveryBoyId, dc.date);
      if (sess) {
        upsertDeliveryDaySession({
          ...sess,
          dutyStatus: 'ON_DUTY',
          dutyEndTime: undefined,
          updatedAt: now,
        });
      }
      const existingRegs = listBillerCashHandoverRegister(dc.deliveryBoyId, dc.date).filter((x) => x.closingId === dc.id);
      for (const reg of existingRegs) {
        reg.status = 'REOPENED';
        reg.reopenedAt = now;
        reg.reopenedByName = actor.name;
        reg.reopenReason = note;
        saveBillerCashHandoverRegisterEntry(reg);
      }
    } else {
      res.status(400).json({ error: 'Unsupported closing action.' });
      return;
    }

    dc.auditHistory = [
      ...(dc.auditHistory || []),
      {
        id: `ddca-${Date.now()}`,
        action,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        timestamp: now,
        note: note ? `${note} (Counted: ₹${physicallyCountedCash}, Diff: ₹${differenceAmount})` : `Counted: ₹${physicallyCountedCash}`,
      },
    ];

    pushNotif(state, {
      title: `Daily Closing ${dc.closingStatus}: ${dc.reportNumber || dc.date}`,
      message: `${actor.name} updated closing ${dc.reportNumber || dc.date} to ${dc.closingStatus}${note ? ` (${note})` : ''}.`,
      hindiMessage: `आपकी ${dc.date} की क्लोज़िंग रिपोर्ट ${dc.closingStatus} की गई${note ? ` (${note})` : ''}।`,
      type: 'DELIVERY',
      targetRole: 'DELIVERY_BOY',
      targetUserId: dc.deliveryBoyId,
      relatedId: dc.id,
    });

    pushAudit(
      state,
      actor,
      action === 'VERIFY_CASH_HANDOVER' || action === 'MARK_DISCREPANCY' ? 'CASH_HANDOVER_VERIFY' : 'DELIVERY_DAY_CLOSING',
      `${action} Daily Closing: ${dc.deliveryBoyName}`,
      `${dc.reportNumber || dc.id} (${handoverRefNumber} · ${dc.date}) → ${dc.closingStatus} · Declared ₹${declaredCash}, Counted ₹${physicallyCountedCash}, Diff ₹${differenceAmount}${note ? ` · ${note}` : ''}`,
      { amount: physicallyCountedCash, relatedId: dc.id }
    );
    saveState(state);
    const handoverRegister = listBillerCashHandoverRegister(dc.deliveryBoyId, dc.date).filter((x) => x.closingId === dc.id);
    res.json({ dayClosing: dc, handoverRegister, bootstrap: buildBootstrapForUser(state, actor) });
  });
}
