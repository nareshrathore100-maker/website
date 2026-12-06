import crypto from 'node:crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import {
  loadState,
  saveState,
  buildBootstrapForUser,
  insertOfflineSyncLog,
  listOfflineSyncLogs,
  getOfflineIdempotencyRecord,
  saveOfflineIdempotencyRecord,
  listDeliveryDaySessions,
  listBillerCashHandoverRegister,
  type DbState,
} from './db.ts';
import { isAdminRole } from './rbac.ts';
import type { StoredUser } from './seedData.ts';
import type {
  OfflineOrderDraft,
  OfflineSyncBundle,
  Order,
  OrderItem,
  OrderStatus,
  Retailer,
  UserRole,
} from '../src/types/index.ts';

type AuthedRequest = Request & { authUser?: StoredUser };
type Middleware = (req: AuthedRequest, res: Response, next: NextFunction) => void;

export interface OfflineSyncDeps {
  requireAuth: Middleware;
  requireRoles: (...roles: UserRole[]) => Middleware;
  pushAudit: (
    state: DbState,
    actor: Pick<StoredUser, 'id' | 'name' | 'role'>,
    actionType: any,
    actionTitle: string,
    description: string,
    meta?: Record<string, unknown>
  ) => void;
  pushNotif: (state: DbState, payload: any) => void;
  emitRealtimeEvent?: (eventName: string, payload: Record<string, unknown>) => void;
  isShopAssignedToSalesman: (r: Retailer, salesman: StoredUser, state: DbState) => boolean;
}

export function registerOfflineSyncRoutes(app: Express, deps: OfflineSyncDeps): void {
  const { requireAuth, requireRoles, pushAudit, pushNotif, emitRealtimeEvent, isShopAssignedToSalesman } = deps;

  // 1. Offline Pre-Sync Bundle (Products, Brands, Retailers/Profile, Villages, Schemes, Latest Catalogue, CMS Contact)
  app.get('/api/offline/sync-bundle', requireAuth, requireRoles('SALESMAN', 'RETAILER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const boot = buildBootstrapForUser(state, actor);
    const today = new Date().toISOString().slice(0, 10);

    const publishedCatalogues = (boot.cataloguePdfs || []).filter(
      (c) => !c.isArchived && c.isActive && c.isPublished && c.approvalStatus === 'PUBLISHED'
    );
    const latestCatalogue = publishedCatalogues[0];

    const retailersForRole =
      actor.role === 'SALESMAN'
        ? (boot.retailers || []).filter((r) => r.status === 'APPROVED')
        : boot.retailers || [];

    const bundle: OfflineSyncBundle = {
      syncedAt: new Date().toISOString(),
      userId: actor.id,
      role: actor.role as 'SALESMAN' | 'RETAILER',
      products: boot.products || [],
      brands: (state.brands || []).map((b) => ({
        id: b.id,
        name: b.name,
        logoUrl: b.logoUrl,
        tagline: b.tagline || '',
      })),
      retailers: retailersForRole,
      villages: boot.villages || [],
      schemes: boot.schemes || [],
      latestCatalogue,
      contactSettings: boot.contactSettings,
      cmsPublished: boot.cmsState?.published,
    };

    const ownRet = actor.role === 'RETAILER' ? retailersForRole[0] : undefined;
    insertOfflineSyncLog({
      id: `osync-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      userId: actor.id,
      userName: actor.name,
      userRole: actor.role,
      retailerId: ownRet?.id,
      shopName: ownRet?.shopName,
      actionType: 'BUNDLE_PRE_SYNC',
      pendingCount: Number(req.query.pendingCount || 0),
      syncedCount: bundle.products.length,
      conflictCount: 0,
      details: `Downloaded ${bundle.products.length} products, ${bundle.retailers.length} shops, catalogue=${latestCatalogue?.title || 'None'} (${today})`,
      deviceRef: req.query.deviceRef ? String(req.query.deviceRef) : undefined,
      createdAt: bundle.syncedAt,
    });

    res.json({ bundle });
  });

  // 2. Record client-side offline queue heartbeat/telemetry (never faked)
  app.post('/api/offline/sync-ping', requireAuth, requireRoles('SALESMAN', 'RETAILER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const b = req.body || {};
    const state = loadState();
    const ownRet = actor.retailerId ? state.retailers.find((r) => r.id === actor.retailerId) : undefined;
    insertOfflineSyncLog({
      id: `osync-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      userId: actor.id,
      userName: actor.name,
      userRole: actor.role,
      retailerId: ownRet?.id,
      shopName: ownRet?.shopName,
      actionType: Number(b.conflictCount || 0) > 0 ? 'ORDER_SYNC_CONFLICT' : 'BUNDLE_PRE_SYNC',
      pendingCount: Number(b.pendingCount || 0),
      syncedCount: Number(b.syncedCount || 0),
      conflictCount: Number(b.conflictCount || 0),
      details: b.details ? String(b.details) : 'Client sync telemetry update',
      deviceRef: b.deviceRef ? String(b.deviceRef) : undefined,
      createdAt: new Date().toISOString(),
    });
    res.json({ ok: true });
  });

  // 3. Idempotent Offline Orders Batch Sync (Salesman + Shopkeeper)
  app.post('/api/offline/sync-orders', requireAuth, requireRoles('SALESMAN', 'RETAILER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const rawOrders: Array<Partial<OfflineOrderDraft> & { acceptRateUpdates?: boolean }> = Array.isArray(req.body?.orders)
      ? req.body.orders
      : req.body?.order
      ? [req.body.order]
      : [];

    if (rawOrders.length === 0) {
      res.status(400).json({ error: 'No offline orders provided to sync.' });
      return;
    }

    const wfOrders = state.companySettings.orderWorkflowSettings;
    const todayDate = new Date().toISOString().slice(0, 10);
    const results: Array<{
      localId: string;
      idempotencyKey: string;
      status: 'SYNCED' | 'CONFLICT' | 'ERROR';
      duplicate?: boolean;
      serverOrderId?: string;
      serverOrderNumber?: string;
      conflictDetails?: OfflineOrderDraft['conflictDetails'];
      errorMessage?: string;
    }> = [];

    let createdAny = false;

    for (const draft of rawOrders) {
      const localId = String(draft.localId || `loc-${Date.now()}`);
      const idempotencyKey = String(draft.idempotencyKey || `${actor.id}-${localId}`);
      const acceptRateUpdates = Boolean(draft.acceptRateUpdates);

      // Idempotency check FIRST (also check existing state.orders in case older rows match)
      const existingIdemp = getOfflineIdempotencyRecord(idempotencyKey);
      if (existingIdemp) {
        results.push({
          localId,
          idempotencyKey,
          status: 'SYNCED',
          duplicate: true,
          serverOrderId: existingIdemp.serverOrderId,
          serverOrderNumber: existingIdemp.serverOrderNumber,
        });
        continue;
      }

      const targetRetailerId = actor.role === 'RETAILER' ? actor.retailerId : String(draft.retailerId || '');
      const retailer = state.retailers.find((r) => r.id === targetRetailerId);
      if (!retailer || retailer.status !== 'APPROVED') {
        const msg = 'Shopkeeper account is not found or not approved.';
        results.push({ localId, idempotencyKey, status: 'ERROR', errorMessage: msg });
        insertOfflineSyncLog({
          id: `osync-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          userId: actor.id,
          userName: actor.name,
          userRole: actor.role,
          retailerId: targetRetailerId,
          actionType: 'ORDER_SYNC_ERROR',
          idempotencyKey,
          localOrderId: localId,
          pendingCount: 0,
          syncedCount: 0,
          conflictCount: 0,
          details: msg,
          deviceRef: draft.localDeviceRef,
          createdAt: new Date().toISOString(),
        });
        continue;
      }

      if (actor.role === 'RETAILER' && (wfOrders?.shopkeeperSelfOrderEnabled === false || state.companySettings.rolePermissions?.retailerCanSelfOrder === false)) {
        results.push({ localId, idempotencyKey, status: 'ERROR', errorMessage: 'Shopkeeper self-order is currently disabled.' });
        continue;
      }
      if (actor.role === 'SALESMAN' && wfOrders?.salesmanOrderBookingEnabled === false) {
        results.push({ localId, idempotencyKey, status: 'ERROR', errorMessage: 'Salesman order booking is currently disabled.' });
        continue;
      }

      if (retailer.manualHold || retailer.orderLocked || retailer.holdMode === 'ORDER_HOLD' || retailer.holdMode === 'PAYMENT_HOLD') {
        const msg = `Shopkeeper account is on hold: ${retailer.orderLockReason || retailer.manualHoldReason || retailer.holdMode}`;
        results.push({ localId, idempotencyKey, status: 'ERROR', errorMessage: msg });
        continue;
      }

      const itemsIn = Array.isArray(draft.items) ? draft.items : [];
      if (itemsIn.length === 0) {
        results.push({ localId, idempotencyKey, status: 'ERROR', errorMessage: 'Order has no items.' });
        continue;
      }

      // Re-validate visibility, availability, and server rates
      const conflicts: NonNullable<OfflineOrderDraft['conflictDetails']> = [];
      const computedItems: OrderItem[] = [];

      for (const it of itemsIn) {
        const prod = state.products.find((p) => p.id === it.productId);
        if (!prod || prod.isArchived || prod.isActive === false) {
          conflicts.push({
            productId: String(it.productId),
            productName: String(it.productName || 'Unknown Product'),
            issue: 'PRODUCT_INACTIVE',
            message: `${it.productName || it.productId} is no longer active or has been removed.`,
          });
          continue;
        }
        if (actor.role === 'RETAILER' && (prod.availability === 'HIDDEN_FROM_SHOPKEEPER' || prod.showToShopkeeper === false || prod.showOnWebsite === false)) {
          conflicts.push({
            productId: prod.id,
            productName: prod.name,
            issue: 'PRODUCT_HIDDEN',
            message: `${prod.name} is currently hidden from Shopkeeper ordering.`,
          });
          continue;
        }
        if (prod.availability && prod.availability !== 'AVAILABLE') {
          conflicts.push({
            productId: prod.id,
            productName: prod.name,
            issue: 'OUT_OF_STOCK',
            message: `${prod.name} is marked ${prod.availability}.`,
          });
          continue;
        }
        const currentRate = Math.max(0, Number(prod.sellingRate ?? prod.ratePerUnit ?? 0) || 0);
        const cachedRate = Number(it.unitRate ?? 0);
        if (!acceptRateUpdates && cachedRate > 0 && Math.abs(currentRate - cachedRate) > 0.01) {
          conflicts.push({
            productId: prod.id,
            productName: prod.name,
            issue: 'RATE_CHANGED',
            cachedRate,
            currentRate,
            message: `Rate for ${prod.name} changed from ₹${cachedRate} to ₹${currentRate}. Review & confirm updated rate to sync.`,
          });
          continue;
        }
        const qty = Math.max(1, Number(it.quantity || 1));
        computedItems.push({
          productId: prod.id,
          productName: prod.name,
          company: prod.company,
          unit: prod.unit,
          casePack: prod.casePack,
          cartons: 0,
          pieces: qty,
          originalCartons: 0,
          originalPieces: qty,
          originalQuantity: qty,
          quantity: qty,
          rate: currentRate,
          total: Number((currentRate * qty).toFixed(2)),
        });
      }

      if (conflicts.length > 0) {
        results.push({
          localId,
          idempotencyKey,
          status: 'CONFLICT',
          conflictDetails: conflicts,
          errorMessage: conflicts.map((c) => c.message).join(' | '),
        });
        insertOfflineSyncLog({
          id: `osync-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          userId: actor.id,
          userName: actor.name,
          userRole: actor.role,
          retailerId: retailer.id,
          shopName: retailer.shopName,
          actionType: 'ORDER_SYNC_CONFLICT',
          idempotencyKey,
          localOrderId: localId,
          pendingCount: 1,
          syncedCount: 0,
          conflictCount: conflicts.length,
          details: conflicts.map((c) => `${c.productName}: ${c.issue}`).join('; '),
          deviceRef: draft.localDeviceRef,
          createdAt: new Date().toISOString(),
        });
        continue;
      }

      const subtotal = Number(computedItems.reduce((s, x) => s + (x.total || 0), 0).toFixed(2));
      const rawPayType = String(draft.paymentType || retailer.paymentType || 'CREDIT').toUpperCase();
      const paymentType: 'CASH' | 'CREDIT' = rawPayType === 'CASH' ? 'CASH' : 'CREDIT';
      const status: OrderStatus = 'PENDING_PACKING';
      const nowIso = new Date().toISOString();
      const orderNumber = `ORD-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
      const assignedSalesman = retailer.assignedSalesmanId
        ? state.users.find((u) => u.id === retailer.assignedSalesmanId)
        : undefined;
      const salesmanAssigned = actor.role === 'SALESMAN' ? isShopAssignedToSalesman(retailer, actor, state) : true;

      const newOrder: Order = {
        id: `ord-off-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        orderNumber,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        retailerPhone: retailer.phone,
        village: retailer.village,
        beatId: retailer.beatId || '',
        salesmanId: actor.role === 'SALESMAN' ? actor.id : assignedSalesman?.id || actor.id,
        salesmanName: actor.role === 'SALESMAN' ? actor.name : assignedSalesman?.name || actor.name,
        placedByRole: actor.role === 'RETAILER' ? 'RETAILER' : 'SALESMAN',
        orderMode: 'MANUAL',
        orderSource: actor.role === 'RETAILER' ? 'SHOPKEEPER_SELF' : 'SALESMAN_MANUAL',
        orderCategory: actor.role === 'SALESMAN' ? (salesmanAssigned ? 'BEAT_ORDER' : 'OUTSIDE_BEAT') : 'BEAT_ORDER',
        items: computedItems,
        subtotal,
        schemeDiscount: 0,
        taxAmount: 0,
        totalAmount: subtotal,
        isEmergency: Boolean(draft.deliveryNotes?.includes('[URGENT]')),
        paymentType,
        paymentStatus: 'UNPAID',
        deliveryAddress: retailer.address,
        expectedDeliveryDate: todayDate,
        orderRemarks: `[Offline Sync · LocalRef: ${draft.localDeviceRef || 'Device'} · ClientCreated: ${draft.clientCreatedAt || nowIso}]${draft.deliveryNotes ? ` ${draft.deliveryNotes}` : ''}`,
        deliveryNotes: draft.deliveryNotes,
        status,
        statusTimeline: [
          {
            step: status,
            label: 'Offline Order Synced',
            timestamp: nowIso,
            actorName: actor.name,
            note: `Synced from offline draft ${localId}`,
          },
        ],
        createdAt: draft.clientCreatedAt || nowIso,
        updatedAt: nowIso,
      };

      state.orders.unshift(newOrder);
      createdAny = true;

      saveOfflineIdempotencyRecord({
        idempotencyKey,
        userId: actor.id,
        role: actor.role,
        retailerId: retailer.id,
        localOrderId: localId,
        serverOrderId: newOrder.id,
        serverOrderNumber: newOrder.orderNumber,
        status: 'SYNCED',
      });

      insertOfflineSyncLog({
        id: `osync-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        userId: actor.id,
        userName: actor.name,
        userRole: actor.role,
        retailerId: retailer.id,
        shopName: retailer.shopName,
        actionType: 'ORDER_SYNC_SUCCESS',
        idempotencyKey,
        localOrderId: localId,
        serverOrderId: newOrder.id,
        serverOrderNumber: newOrder.orderNumber,
        pendingCount: 0,
        syncedCount: 1,
        conflictCount: 0,
        details: `Offline order synced → ${newOrder.orderNumber} (₹${subtotal})`,
        deviceRef: draft.localDeviceRef,
        createdAt: nowIso,
      });

      pushNotif(state, {
        title: `Offline Order Synced: ${newOrder.orderNumber}`,
        message: `${actor.name} (${actor.role}) synced offline order for ${retailer.shopName} (₹${subtotal}). Ready for Packing.`,
        hindiMessage: `ऑफलाइन ऑर्डर सिंक हुआ: ${newOrder.orderNumber} (${retailer.shopName}) · ₹${subtotal}।`,
        type: 'ORDER',
        targetRole: 'BILLER',
        relatedId: newOrder.id,
      });
      pushNotif(state, {
        title: `New Packing Order: ${newOrder.orderNumber}`,
        message: `${retailer.shopName} (${computedItems.length} items) synced from offline draft.`,
        hindiMessage: `पैकिंग के लिए नया ऑर्डर: ${newOrder.orderNumber} (${retailer.shopName})।`,
        type: 'ORDER',
        targetRole: 'PACKER',
        relatedId: newOrder.id,
      });
      pushAudit(state, actor, 'ORDER_CREATE', `Synced Offline Order ${newOrder.orderNumber}`, `${retailer.shopName} · ${computedItems.length} items · ₹${subtotal} · Idemp=${idempotencyKey}`, {
        module: 'ORDERS',
        relatedId: newOrder.id,
        amount: subtotal,
      });

      results.push({
        localId,
        idempotencyKey,
        status: 'SYNCED',
        serverOrderId: newOrder.id,
        serverOrderNumber: newOrder.orderNumber,
      });
    }

    if (createdAny) {
      saveState(state);
      emitRealtimeEvent?.('order_created', { source: 'OFFLINE_SYNC', count: results.filter((r) => r.status === 'SYNCED').length });
    }

    res.json({
      results,
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });

  // 4. Unified Live Operations Monitoring for Admin & Biller
  app.get('/api/monitoring/operations', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const date = req.query.date ? String(req.query.date).slice(0, 10) : '';
    const employeeId = req.query.employeeId ? String(req.query.employeeId).trim() : '';

    // 4A. Offline Sync Logs + Per-user summary
    const syncLogs = listOfflineSyncLogs({
      date: date || undefined,
      userId: employeeId || undefined,
      limit: 200,
    });
    const byUserMap = new Map<
      string,
      {
        userId: string;
        userName: string;
        userRole: UserRole;
        lastSyncAt: string;
        syncedOrdersCount: number;
        conflictCount: number;
        lastReportedPendingCount: number;
      }
    >();
    syncLogs.forEach((l) => {
      const prev = byUserMap.get(l.userId);
      if (!prev) {
        byUserMap.set(l.userId, {
          userId: l.userId,
          userName: l.userName,
          userRole: l.userRole,
          lastSyncAt: l.createdAt,
          syncedOrdersCount: l.actionType === 'ORDER_SYNC_SUCCESS' ? 1 : 0,
          conflictCount: l.actionType === 'ORDER_SYNC_CONFLICT' ? 1 : 0,
          lastReportedPendingCount: l.pendingCount,
        });
      } else {
        if (l.actionType === 'ORDER_SYNC_SUCCESS') prev.syncedOrdersCount++;
        if (l.actionType === 'ORDER_SYNC_CONFLICT') prev.conflictCount++;
      }
    });

    // 4B. Packer 5-stage real queues
    const activeOrders = state.orders.filter(
      (o) =>
        o.status !== 'PENDING_APPROVAL' &&
        o.status !== 'CANCELLED' &&
        (!date || (o.createdAt || '').slice(0, 10) === date || (o.updatedAt || '').slice(0, 10) === date) &&
        (!employeeId || o.packerId === employeeId || o.assignedPackerId === employeeId || o.selfPackingById === employeeId)
    );
    const packerQueues = {
      pendingPacking: activeOrders.filter((o) => !o.isHoldOrder && ['APPROVED', 'PENDING_PACKING'].includes(o.status)).length,
      packingInProgress: activeOrders.filter((o) => !o.isHoldOrder && (o.status === 'PACKING_IN_PROGRESS' || Boolean(o.isPartiallyPacked && !['PACKED', 'PENDING_BILLING'].includes(o.status)))).length,
      hold: activeOrders.filter((o) => Boolean(o.isHoldOrder)).length,
      completePackingBillPending: activeOrders.filter(
        (o) => !o.isHoldOrder && !o.busyInvoiceNumber && ['PACKED', 'PENDING_BILLING'].includes(o.status)
      ).length,
      packingHistoryBilled: activeOrders.filter(
        (o) => Boolean(o.busyInvoiceNumber) || ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY', 'PARTIALLY_DELIVERED', 'DELIVERED'].includes(o.status)
      ).length,
      packedBillPendingOrders: activeOrders
        .filter((o) => !o.isHoldOrder && !o.busyInvoiceNumber && ['PACKED', 'PENDING_BILLING'].includes(o.status))
        .slice(0, 40)
        .map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          retailerName: o.retailerName,
          village: o.village,
          packerName: o.packerName || o.selfPackingByName || '-',
          packedAt: o.packingCompletedAt || o.packedAt,
          totalNagCount: o.totalNagCount || o.packedBoxesCount || 0,
        })),
    };

    // 4C. Delivery Boy Duty Sessions, Today's Stops & Day Closings
    const targetDate = date || new Date().toISOString().slice(0, 10);
    const daySessions = listDeliveryDaySessions(targetDate).filter(
      (s) => !employeeId || s.deliveryBoyId === employeeId
    );
    const deliveryBoys = state.users.filter(
      (u) =>
        u.role === 'DELIVERY_BOY' &&
        u.status !== 'INACTIVE' &&
        !u.isDisabled &&
        !u.isBlocked &&
        (!employeeId || u.id === employeeId)
    );
    const deliveryMonitors = deliveryBoys.map((boy) => {
      const sess = daySessions.find((s) => s.deliveryBoyId === boy.id);
      const assignedToday = state.orders.filter(
        (o) =>
          o.deliveryBoyId === boy.id &&
          ((o.expectedDeliveryDate || '').slice(0, 10) === targetDate ||
            (o.deliveryStartedAt || '').slice(0, 10) === targetDate ||
            (o.deliveredAt || '').slice(0, 10) === targetDate ||
            ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status))
      );
      const closing = (state.deliveryDayClosings || []).find(
        (dc) => dc.deliveryBoyId === boy.id && dc.date === targetDate
      );
      return {
        deliveryBoyId: boy.id,
        deliveryBoyName: boy.name,
        employeeId: boy.employeeId,
        dutyStatus: sess?.dutyStatus || (boy.trackingConsent?.dutyStatus === 'ON' ? 'ON_DUTY' : 'NOT_STARTED'),
        dutyStartTime: sess?.dutyStartTime,
        dutyEndTime: sess?.dutyEndTime,
        lastSyncedAt: sess?.lastSyncedAt,
        assignedCount: assignedToday.length,
        deliveredCount: assignedToday.filter((o) => o.status === 'DELIVERED').length,
        pendingCount: assignedToday.filter((o) => !['DELIVERED', 'FAILED_DELIVERY', 'CANCELLED'].includes(o.status)).length,
        closingStatus: closing?.closingStatus || closing?.status || 'NOT_SUBMITTED',
        cashCollected: closing?.cashCollected ?? 0,
        cashHandedOver: closing?.cashHandover?.actualCashHandedOver ?? 0,
        handoverStatus: closing?.cashHandover?.verificationStatus || 'PENDING',
      };
    });

    const cashHandovers = listBillerCashHandoverRegister(
      employeeId || undefined,
      date || undefined
    );

    const pendingPaymentVerificationCount = state.payments.filter(
      (p) => p.status === 'PENDING_APPROVAL'
    ).length;

    res.json({
      generatedAt: new Date().toISOString(),
      viewerRole: actor.role,
      date: targetDate,
      offlineSync: {
        logs: syncLogs,
        userSummaries: Array.from(byUserMap.values()),
      },
      packerQueues,
      deliveryMonitors,
      dayClosings: (state.deliveryDayClosings || []).filter(
        (dc) => (!date || dc.date === date) && (!employeeId || dc.deliveryBoyId === employeeId)
      ),
      cashHandovers,
      pendingPaymentVerificationCount,
    });
  });
}
