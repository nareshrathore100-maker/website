import crypto from 'node:crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import {
  loadState,
  saveState,
  buildBootstrapForUser,
  buildEmployeeLiveLocations,
  syncCompanyRow,
  syncPackingSessionRow,
  syncDeliveryQueryRow,
  insertEmployeeLocationRow,
  recordEmployeeActivity,
  insertAccountAdjustmentRow,
  calculateShopkeeperOutstanding,
  syncRetailerOutstandingFromLedger,
  syncBillRegisterForState,
  nextFinancialYearReceiptNumber,
  type DbState,
} from './db.ts';
import { isAdminRole } from './rbac.ts';
import { isPackerAuthorizedForOrder, ensureOriginalOrderSnapshot } from './packingEnhancedRoutes.ts';
import type { StoredUser } from './seedData.ts';
import type {
  UserRole,
  AuditLogEntry,
  AppNotification,
  CompanyMasterRecord,
  PackingSessionProgress,
  ShopkeeperDeliveryQuery,
  ShopkeeperDeliveryQueryCategory,
  ComplaintEntry,
  ComplaintCategory,
  EmployeeLocationPing,
  ShortageComparisonRow,
  AccountAdjustmentRecord,
  CreditDebitNote,
} from '../src/types/index.ts';

export interface ErpUpgradeRouteContext {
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
  emitRealtimeEvent: (eventName: string, payload: Record<string, unknown>) => void;
}

type AuthedRequest = Request & { authUser?: StoredUser };

function getIstHour(): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      hour12: false,
    }).formatToParts(new Date());
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
    return Number.isFinite(h) ? h % 24 : 12;
  } catch {
    return new Date().getHours();
  }
}

function mapQueryCategoryToComplaint(cat: ShopkeeperDeliveryQueryCategory): ComplaintCategory {
  switch (cat) {
    case 'ITEM_QUANTITY_SHORT':
      return 'SHORT_QUANTITY';
    case 'ITEM_NOT_RECEIVED':
      return 'SHORT_QUANTITY';
    case 'WRONG_ITEM_RECEIVED':
      return 'WRONG_PRODUCT';
    case 'DAMAGED_ITEM':
      return 'DAMAGED_LEAKAGE';
    case 'PACKING_ISSUE':
      return 'DAMAGED_LEAKAGE';
    default:
      return 'DELIVERY_STAFF';
  }
}

export function registerErpUpgradeRoutes(app: Express, ctx: ErpUpgradeRouteContext): void {
  const { requireAuth, requireRoles, pushAudit, pushNotif, emitRealtimeEvent } = ctx;

  // =========================================================================
  // 1. COMPANY MASTER MANAGEMENT (ADMIN & AUTHORISED BILLER)
  // =========================================================================

  app.get('/api/companies', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const state = loadState();
    const list = (state.companies || []).map((c) => ({
      ...c,
      linkedProductsCount: state.products.filter(
        (p) => !p.isArchived && (p.company || p.brand || '').trim().toLowerCase() === c.name.trim().toLowerCase()
      ).length,
    }));
    const filtered =
      isAdminRole(user.role) || user.role === 'BILLER'
        ? list
        : list.filter((c) => c.status === 'ACTIVE');
    res.json({ companies: filtered });
  });

  app.post('/api/companies', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const state = loadState();
    if (
      user.role === 'BILLER' &&
      (user.billerPermissions?.manageCompanies === false ||
        (user.billerPermissions?.manageCompanies === undefined && state.companySettings.rolePermissions?.billerCanManageProducts === false))
    ) {
      res.status(403).json({ error: 'Biller को कंपनी मास्टर जोड़ने की अनुमति नहीं है।' });
      return;
    }
    const name = String(req.body?.name || '').trim();
    if (!name || name.length < 2) {
      res.status(400).json({ error: 'कंपनी का नाम (कम से कम 2 अक्षर) अनिवार्य है।' });
      return;
    }
    const duplicate = (state.companies || []).find(
      (c) => c.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (duplicate) {
      res.status(409).json({
        error: `"${duplicate.name}" कंपनी पहले से मौजूद है (Duplicate Company Name Not Allowed)।`,
      });
      return;
    }
    const now = new Date().toISOString();
    const rawCode = String(req.body?.code || '').trim().toUpperCase();
    const autoCode =
      rawCode ||
      `${name.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4) || 'CMP'}-${String((state.companies?.length || 0) + 1).padStart(2, '0')}`;
    const newComp: CompanyMasterRecord = {
      id: `comp-${Date.now()}-${Math.floor(Math.random() * 100)}`,
      name,
      code: autoCode,
      hindiName: req.body?.hindiName ? String(req.body.hindiName).trim() : undefined,
      description: req.body?.description ? String(req.body.description).trim() : undefined,
      logoUrl: req.body?.logoUrl ? String(req.body.logoUrl).trim() : undefined,
      displayOrder:
        req.body?.displayOrder !== undefined && Number.isFinite(Number(req.body.displayOrder))
          ? Number(req.body.displayOrder)
          : (state.companies?.length || 0) + 1,
      status: req.body?.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      linkedProductsCount: 0,
      createdAt: now,
      updatedAt: now,
      createdBy: user.name,
      updatedBy: user.name,
    };
    state.companies = [newComp, ...(state.companies || [])];
    if (!state.companyDisplaySettings.some((d) => d.companyName.trim().toLowerCase() === name.toLowerCase())) {
      state.companyDisplaySettings.push({
        id: `cds-${Date.now()}`,
        companyName: name,
        displayName: name,
        hindiName: newComp.hindiName || name,
        accentColor: '#13A89E',
        displayOrder: state.companyDisplaySettings.length + 1,
        isVisible: newComp.status === 'ACTIVE',
      });
    }
    syncCompanyRow(newComp);
    pushAudit(state, user, 'PRODUCT_MASTER', `Created Company: ${newComp.name}`, `Code: ${newComp.code}`, {
      module: 'COMPANY_MASTER',
      relatedId: newComp.id,
    });
    saveState(state);
    res.status(201).json({ company: newComp, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.patch('/api/companies/:id', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const state = loadState();
    if (
      user.role === 'BILLER' &&
      (user.billerPermissions?.manageCompanies === false ||
        (user.billerPermissions?.manageCompanies === undefined && state.companySettings.rolePermissions?.billerCanManageProducts === false))
    ) {
      res.status(403).json({ error: 'Biller को कंपनी मास्टर संपादित करने की अनुमति नहीं है।' });
      return;
    }
    const comp = (state.companies || []).find((c) => c.id === req.params.id);
    if (!comp) {
      res.status(404).json({ error: 'Company not found.' });
      return;
    }
    const nextName = req.body?.name !== undefined ? String(req.body.name).trim() : comp.name;
    if (!nextName || nextName.length < 2) {
      res.status(400).json({ error: 'कंपनी का वैध नाम दर्ज करें।' });
      return;
    }
    const duplicate = (state.companies || []).find(
      (c) => c.id !== comp.id && c.name.trim().toLowerCase() === nextName.toLowerCase()
    );
    if (duplicate) {
      res.status(409).json({
        error: `"${duplicate.name}" कंपनी पहले से मौजूद है (Duplicate Company Name Not Allowed)।`,
      });
      return;
    }
    const oldName = comp.name;
    const now = new Date().toISOString();
    comp.name = nextName;
    if (req.body?.code !== undefined) comp.code = String(req.body.code).trim().toUpperCase() || comp.code;
    if (req.body?.hindiName !== undefined) comp.hindiName = String(req.body.hindiName).trim() || undefined;
    if (req.body?.description !== undefined) comp.description = String(req.body.description).trim() || undefined;
    if (req.body?.logoUrl !== undefined) comp.logoUrl = String(req.body.logoUrl).trim() || undefined;
    if (req.body?.displayOrder !== undefined && Number.isFinite(Number(req.body.displayOrder))) {
      comp.displayOrder = Number(req.body.displayOrder);
    }
    if (req.body?.status === 'ACTIVE' || req.body?.status === 'INACTIVE') comp.status = req.body.status;
    comp.updatedAt = now;
    comp.updatedBy = user.name;

    // Safely propagate rename to linked products, brands & display config WITHOUT mutating historical order/invoice items
    if (oldName.trim().toLowerCase() !== nextName.toLowerCase()) {
      const oldLower = oldName.trim().toLowerCase();
      state.products.forEach((p) => {
        if ((p.company || '').trim().toLowerCase() === oldLower) p.company = nextName;
        if ((p.brand || '').trim().toLowerCase() === oldLower) p.brand = nextName;
      });
      state.brands.forEach((b) => {
        if ((b.companyName || '').trim().toLowerCase() === oldLower) b.companyName = nextName;
        if (b.name.trim().toLowerCase() === oldLower) b.name = nextName;
      });
      state.companyDisplaySettings.forEach((cd) => {
        if (cd.companyName.trim().toLowerCase() === oldLower) cd.companyName = nextName;
      });
    }

    syncCompanyRow(comp);
    pushAudit(state, user, 'PRODUCT_MASTER', `Updated Company: ${oldName} -> ${nextName}`, `Status: ${comp.status} (historical orders preserved)`, {
      module: 'COMPANY_MASTER',
      relatedId: comp.id,
      oldValue: oldName,
      newValue: nextName,
    });
    saveState(state);
    res.json({ company: comp, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.post('/api/companies/:id/status', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const state = loadState();
    if (
      user.role === 'BILLER' &&
      (user.billerPermissions?.manageCompanies === false ||
        (user.billerPermissions?.manageCompanies === undefined && state.companySettings.rolePermissions?.billerCanManageProducts === false))
    ) {
      res.status(403).json({ error: 'Biller को कंपनी स्थिति बदलने की अनुमति नहीं है।' });
      return;
    }
    const comp = (state.companies || []).find((c) => c.id === req.params.id);
    if (!comp) {
      res.status(404).json({ error: 'Company not found.' });
      return;
    }
    const nextStatus: 'ACTIVE' | 'INACTIVE' =
      req.body?.status === 'ACTIVE' || req.body?.status === 'INACTIVE'
        ? req.body.status
        : comp.status === 'ACTIVE'
        ? 'INACTIVE'
        : 'ACTIVE';
    comp.status = nextStatus;
    comp.updatedAt = new Date().toISOString();
    comp.updatedBy = user.name;
    state.companyDisplaySettings.forEach((cd) => {
      if (cd.companyName.trim().toLowerCase() === comp.name.trim().toLowerCase()) {
        cd.isVisible = nextStatus === 'ACTIVE';
      }
    });
    syncCompanyRow(comp);
    pushAudit(state, user, 'PRODUCT_MASTER', `Company ${nextStatus}: ${comp.name}`, `Status changed to ${nextStatus}`, {
      module: 'COMPANY_MASTER',
      relatedId: comp.id,
    });
    saveState(state);
    res.json({ company: comp, bootstrap: buildBootstrapForUser(state, user) });
  });

  // =========================================================================
  // 2. PACKER STEP-BY-STEP AUTO-SAVE PROGRESS (NEVER AUTO-COMPLETES ORDER)
  // =========================================================================

  app.post('/api/orders/:id/packing-progress', requireAuth, requireRoles('PACKER', 'BILLER', 'ADMIN'), (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (!isPackerAuthorizedForOrder(user, order, state)) {
      if (user.role === 'PACKER' && (order.packerId || order.assignedPackerId)) {
        res.status(409).json({
          error: `यह ऑर्डर पहले से ${order.packerName || order.assignedPackerName || 'अन्य पैकर'} द्वारा लॉक/क्लेम किया जा चुका है।`,
          lockedById: order.packerId || order.assignedPackerId,
          lockedByName: order.packerName || order.assignedPackerName,
        });
        return;
      }
      res.status(403).json({ error: 'केवल अधिकृत पैकर या Self-Packing Biller ही इस ऑर्डर की पैकिंग सेव कर सकते हैं।' });
      return;
    }
    ensureOriginalOrderSnapshot(order);
    const now = new Date().toISOString();
    if (!order.packingStartedAt) order.packingStartedAt = now;
    if (order.status === 'PENDING_PACKING' || order.status === 'APPROVED') {
      order.status = 'PACKING_IN_PROGRESS';
    }
    if (!order.packerId) {
      order.packerId = user.id;
      order.packerName = user.name;
      order.packerEmployeeId = user.employeeId;
    }

    const b = req.body || {};
    const boxesCount = Math.max(0, Number(b.boxesCount ?? b.cartonPackageCount ?? 0));
    const theliCount = Math.max(0, Number(b.theliCount ?? b.thailaPackageCount ?? 0));
    const kattaCount = Math.max(0, Number(b.kattaCount ?? b.kattaPackageCount ?? 0));
    const otherCount = Math.max(0, Number(b.otherCount ?? b.loosePackageCount ?? 0));
    const draft: PackingSessionProgress = {
      orderId: order.id,
      currentItemIndex: Math.max(0, Number(b.currentItemIndex || 0)),
      startedAt: order.packingStartedAt,
      lastSavedAt: now,
      itemsDraft: Array.isArray(b.itemsDraft) ? b.itemsDraft : [],
      boxesCount,
      theliCount,
      kattaCount,
      otherCount,
      packingNotes: b.packingNotes ? String(b.packingNotes) : undefined,
    };
    order.packingProgressDraft = draft;
    order.cartonPackageCount = boxesCount;
    order.thailaPackageCount = theliCount;
    order.kattaPackageCount = kattaCount;
    order.loosePackageCount = otherCount;
    syncPackingSessionRow(order.id, user.id, draft);
    saveState(state);
    res.json({ progress: draft, bootstrap: buildBootstrapForUser(state, user) });
  });

  // =========================================================================
  // 3. EMERGENCY DELIVERY OVERRIDE REPORT & REVIEW
  // =========================================================================

  app.get('/api/delivery-overrides', requireAuth, requireRoles('ADMIN', 'BILLER', 'DELIVERY_BOY'), (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const state = loadState();
    const list =
      user.role === 'DELIVERY_BOY'
        ? (state.emergencyDeliveryOverrides || []).filter((ov) => ov.deliveryBoyId === user.id)
        : state.emergencyDeliveryOverrides || [];
    res.json({ overrides: list });
  });

  app.post('/api/delivery-overrides/:id/review', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const state = loadState();
    const ov = (state.emergencyDeliveryOverrides || []).find((x) => x.id === req.params.id);
    if (!ov) {
      res.status(404).json({ error: 'Emergency override record not found.' });
      return;
    }
    const status = req.body?.reviewStatus === 'FLAGGED' ? 'FLAGGED' : 'REVIEWED';
    ov.reviewStatus = status;
    ov.reviewedById = user.id;
    ov.reviewedByName = user.name;
    ov.reviewedAt = new Date().toISOString();
    ov.reviewNote = req.body?.reviewNote ? String(req.body.reviewNote).trim() : undefined;
    pushAudit(state, user, 'DELIVERY_OTP', `Override ${status}: ${ov.orderNumber}`, ov.reviewNote || ov.overrideReason, {
      module: 'DELIVERY',
      relatedId: ov.orderId,
    });
    saveState(state);
    res.json({ override: ov, bootstrap: buildBootstrapForUser(state, user) });
  });

  // =========================================================================
  // 4. SHOPKEEPER 48-HOUR DELIVERY QUERY SYSTEM
  // =========================================================================

  app.get('/api/delivery-queries', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const state = loadState();
    const canBillerView = user.role === 'BILLER' && user.billerPermissions?.manageDeliveryQueries !== false;
    const list =
      user.role === 'RETAILER'
        ? (state.shopkeeperDeliveryQueries || []).filter((q) => q.retailerId === user.retailerId)
        : isAdminRole(user.role) || canBillerView
        ? state.shopkeeperDeliveryQueries || []
        : [];
    res.json({ queries: list });
  });

  app.post('/api/delivery-queries', requireAuth, requireRoles('RETAILER', 'ADMIN'), (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const orderId = String(b.orderId || '').trim();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'ऑर्डर रिकॉर्ड नहीं मिला। Order record not found.' });
      return;
    }
    if (user.role === 'RETAILER' && order.retailerId !== user.retailerId) {
      res.status(403).json({ error: 'आप केवल अपने ही डिलीवर हुए ऑर्डर पर क्वेरी दर्ज कर सकते हैं।' });
      return;
    }
    if (!['DELIVERED', 'PARTIALLY_DELIVERED'].includes(order.status)) {
      res.status(400).json({ error: 'डिलीवरी क्वेरी केवल DELIVERED या PARTIALLY DELIVERED ऑर्डर पर ही दर्ज की जा सकती है।' });
      return;
    }
    const deliveredAtIso = order.deliveredAt || order.deliveryProofCompletedAt;
    if (!deliveredAtIso) {
      res.status(400).json({ error: 'डिलीवरी समय उपलब्ध नहीं है।' });
      return;
    }
    const deliveredMs = Date.parse(deliveredAtIso);
    const expiresMs = deliveredMs + 48 * 60 * 60 * 1000;
    const nowMs = Date.now();
    // Check if Admin already granted an extension for this order on an earlier query or on query metadata
    const activeExtensionMs = Math.max(
      0,
      ...(state.shopkeeperDeliveryQueries || [])
        .filter((q) => q.orderId === order.id && q.extendedUntil)
        .map((q) => Date.parse(q.extendedUntil!))
        .filter(Number.isFinite)
    );
    const effectiveDeadlineMs = Math.max(expiresMs, activeExtensionMs);

    if (Number.isFinite(deliveredMs) && nowMs > effectiveDeadlineMs && !isAdminRole(user.role)) {
      res.status(400).json({
        error: 'डिलीवरी के 48 घंटे पूरे हो चुके हैं — अब इस ऑर्डर पर 48-Hour Delivery Query दर्ज नहीं की जा सकती (Admin द्वारा समय विस्तार के बिना)।',
        expired: true,
        windowHours: 48,
      });
      return;
    }
    const category = String(b.category || '') as ShopkeeperDeliveryQueryCategory;
    const validCategories: ShopkeeperDeliveryQueryCategory[] = [
      'ITEM_QUANTITY_SHORT',
      'ITEM_NOT_RECEIVED',
      'WRONG_ITEM_RECEIVED',
      'DAMAGED_ITEM',
      'PACKING_ISSUE',
      'OTHER_DELIVERY_PROBLEM',
    ];
    if (!validCategories.includes(category)) {
      res.status(400).json({ error: 'कृपया सही डिलीवरी समस्या श्रेणी (Category) चुनें।' });
      return;
    }
    const description = String(b.description || '').trim();
    if (!description) {
      res.status(400).json({ error: 'समस्या का विवरण (Description) लिखना अनिवार्य है।' });
      return;
    }
    const productId = b.productId ? String(b.productId).trim() : undefined;
    const matchedItem = productId ? order.items.find((it) => it.productId === productId) : undefined;
    const productName = b.productName ? String(b.productName).trim() : matchedItem?.productName;
    const orderedQty = b.orderedQty !== undefined ? Math.max(0, Number(b.orderedQty)) : matchedItem ? (matchedItem.originalQuantity ?? matchedItem.quantity) : undefined;
    const receivedQty = b.receivedQty !== undefined ? Math.max(0, Number(b.receivedQty)) : undefined;
    const computedShortage =
      b.shortageQty !== undefined
        ? Math.max(0, Number(b.shortageQty || 0))
        : orderedQty !== undefined && receivedQty !== undefined
        ? Math.max(0, orderedQty - receivedQty)
        : 0;
    const rawPhotos: string[] = Array.isArray(b.photoUrls)
      ? b.photoUrls.filter((x: unknown) => typeof x === 'string' && x.trim().length > 0).slice(0, 6)
      : b.photoUrl
      ? [String(b.photoUrl)]
      : [];
    const rawVideos: string[] = Array.isArray(b.videoUrls)
      ? b.videoUrls.filter((x: unknown) => typeof x === 'string' && x.trim().length > 0).slice(0, 3)
      : b.videoUrl
      ? [String(b.videoUrl)]
      : [];

    const proof = state.deliveryProofs.find((dp) => dp.orderId === order.id);
    const deliveryProofPhotoUrls = [
      ...(proof?.photoUrl ? [proof.photoUrl] : []),
      ...(((proof as { photoUrls?: string[] } | undefined)?.photoUrls) || []),
    ].filter((u, idx, arr) => Boolean(u) && arr.indexOf(u) === idx);
    const packingPhotoUrls = [
      ...(order.packingPhotoUrl ? [order.packingPhotoUrl] : []),
      ...((order as { packingPhotoUrls?: string[] }).packingPhotoUrls || []),
    ].filter((u, idx, arr) => Boolean(u) && arr.indexOf(u) === idx);

    const now = new Date(nowMs).toISOString();
    const queryId = `dq-${nowMs}-${Math.floor(Math.random() * 900 + 100)}`;
    const queryNumber = `DQ-${new Date().getFullYear()}-${String((state.shopkeeperDeliveryQueries?.length || 0) + 101)}`;
    const cmpId = `cmp-${nowMs}-${Math.floor(Math.random() * 900 + 100)}`;
    const cmpNum = `CMP-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

    const retailer = state.retailers.find((r) => r.id === order.retailerId);

    const newQuery: ShopkeeperDeliveryQuery = {
      id: queryId,
      queryNumber,
      orderId: order.id,
      orderNumber: order.orderNumber,
      busyInvoiceNumber: order.busyInvoiceNumber,
      deliveredAt: deliveredAtIso,
      retailerId: order.retailerId,
      retailerName: order.retailerName,
      category,
      productId,
      productName,
      orderedQty,
      receivedQty,
      shortageQty: computedShortage,
      description,
      photoUrls: rawPhotos,
      videoUrls: rawVideos,
      status: 'PENDING',
      linkedComplaintId: cmpId,
      replies: [],
      packerId: order.packerId || order.assignedPackerId || order.selfPackingById,
      packerName: order.packerName || order.selfPackingByName,
      packingPhotoUrls,
      deliveryProofPhotoUrls,
      createdAt: now,
      expiresAt: new Date(effectiveDeadlineMs).toISOString(),
    };

    const newComplaint: ComplaintEntry = {
      id: cmpId,
      complaintNumber: cmpNum,
      retailerId: order.retailerId,
      retailerName: order.retailerName,
      contactNumber: retailer?.phone || order.retailerPhone || user.phone,
      category: mapQueryCategoryToComplaint(category),
      relatedOrderId: order.id,
      relatedInvoiceNumber: order.busyInvoiceNumber,
      productId,
      productName,
      shortageQty: computedShortage,
      description: `[48h Delivery Query ${queryNumber} · ${category.replace(/_/g, ' ')}] ${description}`,
      photoUrl: rawPhotos[0],
      photoUrls: rawPhotos,
      deliveryQueryId: queryId,
      priority: category === 'ITEM_NOT_RECEIVED' || category === 'DAMAGED_ITEM' || category === 'PACKING_ISSUE' ? 'HIGH' : 'MEDIUM',
      status: 'SUBMITTED',
      internalNotes: [],
      customerReplies: [],
      createdAt: now,
    };

    state.shopkeeperDeliveryQueries = [newQuery, ...(state.shopkeeperDeliveryQueries || [])];
    state.complaints.unshift(newComplaint);
    syncDeliveryQueryRow(newQuery);

    pushNotif(state, {
      title: `48h Delivery Query ${queryNumber} (${order.orderNumber})`,
      message: `${order.retailerName} raised ${category.replace(/_/g, ' ')}${productName ? ` on ${productName}` : ''}${computedShortage > 0 ? ` (Short: ${computedShortage})` : ''}.`,
      hindiMessage: `नई 48-घंटे डिलीवरी क्वेरी ${queryNumber}: ${order.retailerName} (ऑर्डर ${order.orderNumber})।`,
      type: 'COMPLAINT',
      targetRole: 'ADMIN',
      relatedId: cmpId,
    });
    pushNotif(state, {
      title: `48h Delivery Query ${queryNumber} (${order.orderNumber})`,
      message: `${order.retailerName} raised ${category.replace(/_/g, ' ')}.`,
      hindiMessage: `नई 48-घंटे डिलीवरी क्वेरी ${queryNumber}: ${order.retailerName}।`,
      type: 'COMPLAINT',
      targetRole: 'BILLER',
      relatedId: cmpId,
    });
    pushAudit(state, user, 'COMPLAINT_UPDATE', `48h Delivery Query ${queryNumber}`, `${order.orderNumber} · ${category} · Short: ${computedShortage}`, {
      module: 'COMPLAINTS',
      relatedId: cmpId,
      shopkeeperName: order.retailerName,
    });
    saveState(state);
    emitRealtimeEvent('delivery_query', {
      targetRoles: ['ADMIN', 'SUPER_ADMIN', 'BILLER'],
      queryId,
      complaintId: cmpId,
      orderNumber: order.orderNumber,
      retailerName: order.retailerName,
    });
    res.status(201).json({ query: newQuery, complaint: newComplaint, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.post('/api/delivery-queries/:id/reply', requireAuth, requireRoles('RETAILER', 'ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const state = loadState();
    const query = (state.shopkeeperDeliveryQueries || []).find((q) => q.id === req.params.id);
    if (!query) {
      res.status(404).json({ error: 'Delivery query not found.' });
      return;
    }
    if (user.role === 'RETAILER' && query.retailerId !== user.retailerId) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (user.role === 'BILLER' && user.billerPermissions?.manageDeliveryQueries === false) {
      res.status(403).json({ error: 'Delivery Query reply permission disabled.' });
      return;
    }
    const text = String(req.body?.text || '').trim();
    if (!text) {
      res.status(400).json({ error: 'Reply message text is required.' });
      return;
    }
    const now = new Date().toISOString();
    const replyRole: 'ADMIN' | 'SUPER_ADMIN' | 'BILLER' | 'RETAILER' =
      user.role === 'SUPER_ADMIN' || user.role === 'ADMIN' || user.role === 'BILLER' || user.role === 'RETAILER'
        ? user.role
        : 'ADMIN';
    query.replies = [
      ...(query.replies || []),
      {
        id: `dqr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        author: user.name,
        role: replyRole,
        text,
        timestamp: now,
      },
    ];
    if (user.role !== 'RETAILER' && query.status === 'PENDING') {
      query.status = 'UNDER_REVIEW';
    } else if (user.role === 'RETAILER' && query.status === 'WAITING_FOR_SHOPKEEPER') {
      query.status = 'UNDER_REVIEW';
    }

    if (query.linkedComplaintId) {
      const cmp = state.complaints.find((c) => c.id === query.linkedComplaintId);
      if (cmp) {
        const cmpRole: 'ADMIN' | 'BILLER' | 'RETAILER' =
          replyRole === 'SUPER_ADMIN' ? 'ADMIN' : replyRole;
        cmp.customerReplies = [
          ...(cmp.customerReplies || []),
          { id: `cmpr-${Date.now()}`, author: user.name, role: cmpRole, text, timestamp: now },
        ];
      }
    }

    syncDeliveryQueryRow(query);
    if (user.role === 'RETAILER') {
      pushNotif(state, {
        title: `Reply on Delivery Query ${query.queryNumber}`,
        message: `${query.retailerName}: ${text.slice(0, 120)}`,
        hindiMessage: `${query.queryNumber} पर दुकानदार का जवाब: ${text.slice(0, 100)}`,
        type: 'COMPLAINT',
        targetRole: 'ADMIN',
        relatedId: query.id,
      });
    } else {
      const shopUser = state.users.find((u) => u.role === 'RETAILER' && u.retailerId === query.retailerId);
      if (shopUser) {
        pushNotif(state, {
          title: `Update on Delivery Query ${query.queryNumber}`,
          message: `${user.name}: ${text.slice(0, 120)}`,
          hindiMessage: `क्वेरी ${query.queryNumber} पर कार्यालय जवाब: ${text.slice(0, 100)}`,
          type: 'COMPLAINT',
          targetRole: 'RETAILER',
          targetUserId: shopUser.id,
          relatedId: query.id,
        });
      }
    }
    pushAudit(state, user, 'COMPLAINT_UPDATE', `Delivery Query Reply ${query.queryNumber}`, text.slice(0, 180), {
      module: 'COMPLAINTS',
      relatedId: query.id,
    });
    saveState(state);
    res.json({ query, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.post('/api/delivery-queries/:id/extend-deadline', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    const state = loadState();
    const query = (state.shopkeeperDeliveryQueries || []).find((q) => q.id === req.params.id);
    if (!query) {
      res.status(404).json({ error: 'Delivery query not found.' });
      return;
    }
    const reason = String(req.body?.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'Deadline extension reason is mandatory.' });
      return;
    }
    const extendHours = Number(req.body?.extendHours || 0);
    const explicitUntil = req.body?.extendedUntil ? String(req.body.extendedUntil) : '';
    const baseMs = Math.max(Date.now(), Date.parse(query.extendedUntil || query.expiresAt) || Date.now());
    const nextIso = explicitUntil && Number.isFinite(Date.parse(explicitUntil))
      ? new Date(Date.parse(explicitUntil)).toISOString()
      : new Date(baseMs + Math.max(12, extendHours || 24) * 60 * 60 * 1000).toISOString();

    const prevIso = query.extendedUntil || query.expiresAt;
    const now = new Date().toISOString();
    query.extendedUntil = nextIso;
    query.expiresAt = nextIso;
    query.extensionHistory = [
      ...(query.extensionHistory || []),
      {
        id: `dqext-${Date.now()}`,
        previousExpiresAt: prevIso,
        newExpiresAt: nextIso,
        reason,
        extendedById: user.id,
        extendedByName: user.name,
        extendedAt: now,
      },
    ];
    syncDeliveryQueryRow(query);
    const shopUser = state.users.find((u) => u.role === 'RETAILER' && u.retailerId === query.retailerId);
    if (shopUser) {
      pushNotif(state, {
        title: `Query Window Extended: ${query.queryNumber}`,
        message: `Admin extended deadline until ${new Date(nextIso).toLocaleString('en-IN')}. Reason: ${reason}`,
        hindiMessage: `एडमिन ने क्वेरी ${query.queryNumber} की समय सीमा बढ़ा दी है। कारण: ${reason}`,
        type: 'COMPLAINT',
        targetRole: 'RETAILER',
        targetUserId: shopUser.id,
        relatedId: query.id,
      });
    }
    pushAudit(state, user, 'ADMIN_APPROVAL', `Extended 48h Query Window: ${query.queryNumber}`, `${prevIso} → ${nextIso} | ${reason}`, {
      module: 'COMPLAINTS',
      relatedId: query.id,
    });
    saveState(state);
    res.json({ query, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.post('/api/delivery-queries/:id/review', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const user = req.authUser!;
    if (user.role === 'BILLER' && user.billerPermissions?.manageDeliveryQueries === false) {
      res.status(403).json({ error: 'Delivery Query verification permission disabled.' });
      return;
    }
    const state = loadState();
    const query = (state.shopkeeperDeliveryQueries || []).find((q) => q.id === req.params.id);
    if (!query) {
      res.status(404).json({ error: 'Delivery query not found.' });
      return;
    }
    const b = req.body || {};
    const nextStatus = String(b.status || query.status) as ShopkeeperDeliveryQuery['status'];
    if (!['PENDING', 'UNDER_REVIEW', 'WAITING_FOR_SHOPKEEPER', 'RESOLVED', 'REJECTED'].includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid query status.' });
      return;
    }
    if ((nextStatus === 'RESOLVED' || nextStatus === 'REJECTED') && !String(b.resolutionRemarks || b.resolutionReason || '').trim()) {
      res.status(400).json({ error: 'Resolution/rejection reason is mandatory.' });
      return;
    }
    const now = new Date().toISOString();
    query.status = nextStatus;
    if (b.responsibleEmployeeId) {
      const emp = state.users.find((u) => u.id === String(b.responsibleEmployeeId));
      if (emp) {
        query.responsibleEmployeeId = emp.id;
        query.responsibleEmployeeName = emp.name;
        query.responsibleEmployeeRole = emp.role;
      }
    }
    if (b.resolutionDecision) query.resolutionDecision = b.resolutionDecision;
    if (b.resolutionRemarks !== undefined) query.resolutionRemarks = String(b.resolutionRemarks).trim();
    if (nextStatus === 'RESOLVED' || nextStatus === 'REJECTED') {
      query.resolvedByName = user.name;
      query.resolvedAt = now;
    }

    let createdAdjustment: AccountAdjustmentRecord | undefined;
    const creditNoteAmount = Number(b.creditNoteAmount || 0);
    if (nextStatus === 'RESOLVED' && creditNoteAmount > 0) {
      const retailer = state.retailers.find((r) => r.id === query.retailerId);
      if (retailer) {
        const prevOut = calculateShopkeeperOutstanding(state, retailer.id).currentOutstanding;
        const limit = Number(state.companySettings.accountAdjustmentApprovalLimit ?? 2000);
        const needsAdminApproval = !isAdminRole(user.role) && creditNoteAmount > limit;
        const adjNum = nextFinancialYearReceiptNumber('MI/CRN');
        const reasonText = String(b.creditNoteReason || query.resolutionRemarks || `Credit Note for Delivery Query ${query.queryNumber}`).trim();
        const adjRecord: AccountAdjustmentRecord = {
          id: `aadj-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          adjustmentNumber: adjNum,
          idempotencyKey: `dq-crn-${query.id}`,
          retailerId: retailer.id,
          shopName: retailer.shopName,
          adjustmentType: 'CREDIT_NOTE',
          amount: creditNoteAmount,
          previousOutstanding: prevOut,
          newOutstanding: needsAdminApproval ? prevOut : Math.max(0, Number((prevOut - creditNoteAmount).toFixed(2))),
          reason: reasonText,
          referenceInvoice: query.busyInvoiceNumber || query.orderNumber,
          approvalStatus: needsAdminApproval ? 'PENDING_ADMIN_APPROVAL' : 'AUTO_APPLIED',
          createdById: user.id,
          createdByName: user.name,
          createdByRole: user.role,
          createdAt: now,
        };
        if (!needsAdminApproval) {
          const note: CreditDebitNote = {
            id: `cdn-${adjRecord.id}`,
            noteNumber: adjNum,
            type: 'CREDIT_NOTE',
            noteType: 'CREDIT_NOTE',
            retailerId: retailer.id,
            retailerName: retailer.shopName,
            invoiceNumber: query.busyInvoiceNumber || query.orderNumber,
            amount: creditNoteAmount,
            reason: `[${query.queryNumber}] ${reasonText}`,
            status: 'APPLIED',
            createdBy: user.name,
            createdById: user.id,
            createdByName: user.name,
            approvedBy: user.name,
            approvedAt: now,
            createdAt: now,
          };
          state.creditDebitNotes.unshift(note);
          adjRecord.newOutstanding = syncRetailerOutstandingFromLedger(state, retailer.id);
          syncBillRegisterForState(state);
        }
        insertAccountAdjustmentRow(adjRecord);
        query.linkedAdjustmentId = adjRecord.id;
        query.resolutionDecision = 'CREDIT_NOTE_ISSUED';
        createdAdjustment = adjRecord;
      }
    }

    if (query.linkedComplaintId) {
      const cmp = state.complaints.find((c) => c.id === query.linkedComplaintId);
      if (cmp) {
        cmp.status =
          nextStatus === 'RESOLVED'
            ? 'RESOLVED'
            : nextStatus === 'REJECTED'
            ? 'REJECTED'
            : 'UNDER_INVESTIGATION';
        if (query.resolutionRemarks) cmp.resolutionRemarks = query.resolutionRemarks;
        if (nextStatus === 'RESOLVED' || nextStatus === 'REJECTED') {
          cmp.resolvedAt = now;
          cmp.assignedToName = cmp.assignedToName || user.name;
        }
      }
    }

    syncDeliveryQueryRow(query);
    const shopUser = state.users.find((u) => u.role === 'RETAILER' && u.retailerId === query.retailerId);
    if (shopUser) {
      pushNotif(state, {
        title: `Delivery Query ${query.queryNumber}: ${query.status}`,
        message: `${query.resolutionRemarks || `Status updated by ${user.name}`}${createdAdjustment ? ` · Credit Note ${createdAdjustment.adjustmentNumber} (₹${createdAdjustment.amount})` : ''}`,
        hindiMessage: `क्वेरी ${query.queryNumber} की स्थिति ${query.status} हुई।`,
        type: 'COMPLAINT',
        targetRole: 'RETAILER',
        targetUserId: shopUser.id,
        relatedId: query.id,
      });
    }
    pushAudit(state, user, 'COMPLAINT_UPDATE', `Reviewed Query ${query.queryNumber}`, `Status=${query.status} | Decision=${query.resolutionDecision || 'NONE'}${query.responsibleEmployeeName ? ` | Resp=${query.responsibleEmployeeName}` : ''}`, {
      module: 'COMPLAINTS',
      relatedId: query.id,
    });
    saveState(state);
    res.json({ query, createdAdjustment, bootstrap: buildBootstrapForUser(state, user) });
  });

  // =========================================================================
  // 5. FIELD STAFF LIVE GPS TRACKING (CONSENT + DUTY ON + WORKING HOURS)
  // =========================================================================

  app.post('/api/tracking/duty-toggle', requireAuth, requireRoles('SALESMAN', 'DELIVERY_BOY'), (req: AuthedRequest, res: Response) => {
    const authUser = req.authUser!;
    const state = loadState();
    const user = state.users.find((u) => u.id === authUser.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const dSet = state.companySettings.deliverySettings;
    if (dSet?.liveTrackingEnabled === false) {
      res.status(403).json({ error: 'Admin ने लाइव लोकेशन ट्रैकिंग अस्थायी रूप से बंद की हुई है।' });
      return;
    }
    const nextDuty: 'ON' | 'OFF' = req.body?.dutyStatus === 'ON' ? 'ON' : 'OFF';
    const consentGiven = req.body?.consentGiven !== undefined ? Boolean(req.body.consentGiven) : Boolean(user.gpsConsentGiven);
    if (nextDuty === 'ON' && !consentGiven) {
      res.status(400).json({ error: 'ड्यूटी ON और लाइव लोकेशन ट्रैकिंग चालू करने से पहले स्पष्ट सहमति (GPS Consent) अनिवार्य है।' });
      return;
    }
    const now = new Date().toISOString();
    user.gpsConsentGiven = consentGiven;
    if (consentGiven && !user.gpsConsentAt) user.gpsConsentAt = now;
    user.dutyStatus = nextDuty;
    user.dutyUpdatedAt = now;
    if (user.role === 'SALESMAN' || user.role === 'DELIVERY_BOY') {
      recordEmployeeActivity(state, {
        employeeId: user.id,
        employeeCode: user.employeeId,
        employeeName: user.name,
        employeeRole: user.role,
        activityType: nextDuty === 'ON' ? 'DUTY_STARTED' : 'DUTY_COMPLETED',
        lat: user.currentLocation?.lat,
        lng: user.currentLocation?.lng,
        address: user.currentLocation?.address,
        status: nextDuty,
        remarks: `Duty ${nextDuty} (${consentGiven ? 'GPS Consent Active' : 'No Consent'})`,
        timestamp: now,
      });
    }
    pushAudit(state, authUser, 'STAFF_UPDATE', `Duty ${nextDuty}: ${user.name}`, `Consent=${consentGiven}`, {
      module: 'LIVE_TRACKING',
      relatedId: user.id,
    });
    saveState(state);
    emitRealtimeEvent('location', {
      targetRoles: ['ADMIN', 'SUPER_ADMIN', 'BILLER'],
      userId: user.id,
      dutyStatus: nextDuty,
      timestamp: now,
    });
    emitRealtimeEvent('employee_activity', {
      targetRoles: ['ADMIN', 'SUPER_ADMIN', 'BILLER'],
      userId: user.id,
      activityType: nextDuty === 'ON' ? 'DUTY_STARTED' : 'DUTY_COMPLETED',
      timestamp: now,
    });
    res.json({
      dutyStatus: user.dutyStatus,
      gpsConsentGiven: user.gpsConsentGiven,
      bootstrap: buildBootstrapForUser(state, user),
    });
  });

  app.post('/api/tracking/ping', requireAuth, requireRoles('SALESMAN', 'DELIVERY_BOY'), (req: AuthedRequest, res: Response) => {
    const authUser = req.authUser!;
    const state = loadState();
    const user = state.users.find((u) => u.id === authUser.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const dSet = state.companySettings.deliverySettings;
    if (dSet?.liveTrackingEnabled === false) {
      res.status(403).json({ error: 'Live tracking is disabled by Admin.' });
      return;
    }
    if (!user.gpsConsentGiven) {
      res.status(403).json({ error: 'GPS tracking consent not granted.' });
      return;
    }
    if (user.dutyStatus !== 'ON') {
      res.status(403).json({ error: 'ड्यूटी OFF है — लाइव लोकेशन केवल Duty ON के दौरान रिकॉर्ड होती है।' });
      return;
    }
    const startH = Number.isFinite(Number(dSet?.dutyStartHour)) ? Number(dSet?.dutyStartHour) : 0;
    const endH = Number.isFinite(Number(dSet?.dutyEndHour)) ? Number(dSet?.dutyEndHour) : 24;
    const istHour = getIstHour();
    const withinHours = startH <= endH ? istHour >= startH && istHour < endH : istHour >= startH || istHour < endH;
    if (!withinHours && !req.body?.allowOutsideWindow) {
      res.status(403).json({
        error: `अनुमत कार्य समय (${startH}:00 - ${endH}:00 IST) के बाहर लोकेशन ट्रैकिंग बंद है।`,
      });
      return;
    }

    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180 ||
      (lat === 0 && lng === 0)
    ) {
      res.status(400).json({ error: 'अमान्य GPS निर्देशांक (Invalid GPS Coordinates).' });
      return;
    }

    const now = new Date().toISOString();
    const accuracy = req.body?.accuracy !== undefined ? Number(req.body.accuracy) : undefined;
    const address = req.body?.address
      ? String(req.body.address).trim()
      : `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

    const ping: EmployeeLocationPing = {
      id: `loc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: user.id,
      userName: user.name,
      employeeId: user.employeeId,
      role: user.role as 'SALESMAN' | 'DELIVERY_BOY',
      dutyStatus: 'ON',
      lat,
      lng,
      accuracy,
      address,
      timestamp: now,
      orderId: req.body?.orderId ? String(req.body.orderId) : undefined,
      retailerId: req.body?.retailerId ? String(req.body.retailerId) : undefined,
    };

    user.currentLocation = {
      lat,
      lng,
      address,
      updatedAt: now,
      accuracy,
    };
    state.employeeLocationPings = [ping, ...(state.employeeLocationPings || [])].slice(0, 2000);
    insertEmployeeLocationRow(ping);
    saveState(state);

    emitRealtimeEvent('location', {
      targetRoles: ['ADMIN', 'SUPER_ADMIN', 'BILLER'],
      ping,
    });
    res.json({ success: true, ping });
  });

  app.get('/api/tracking/live', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const viewer = req.authUser!;
    const state = loadState();
    if (
      viewer.role === 'BILLER' &&
      (state.companySettings.rolePermissions?.billerCanViewLiveTracking === false ||
        viewer.billerPermissions?.viewLiveTracking === false)
    ) {
      res.status(403).json({ error: 'Live tracking view is disabled for this Biller account.' });
      return;
    }
    res.json({ employees: buildEmployeeLiveLocations(state), updatedAt: new Date().toISOString() });
  });

  app.get('/api/tracking/history/:userId', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const viewer = req.authUser!;
    const state = loadState();
    if (
      viewer.role === 'BILLER' &&
      (state.companySettings.rolePermissions?.billerCanViewLiveTracking === false ||
        viewer.billerPermissions?.viewLiveTracking === false)
    ) {
      res.status(403).json({ error: 'Live tracking view is disabled for this Biller account.' });
      return;
    }
    const userId = req.params.userId;
    const date = String(req.query.date || new Date().toISOString().slice(0, 10));
    const emp = state.users.find((u) => u.id === userId);
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const pings = (state.employeeLocationPings || [])
      .filter((p) => p.userId === userId && (!date || p.timestamp.slice(0, 10) === date))
      .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

    const visitedRetailers =
      emp.role === 'SALESMAN'
        ? state.shopVisits
            .filter((v) => v.salesmanId === userId && (!date || v.visitDate === date))
            .map((v) => {
              const ret = state.retailers.find((r) => r.id === v.retailerId);
              return {
                retailerId: v.retailerId,
                shopName: v.retailerName,
                village: v.village,
                time: v.endTime || v.startTime,
                result: v.result,
                lat: v.gpsLocation?.lat ?? ret?.lat,
                lng: v.gpsLocation?.lng ?? ret?.lng,
              };
            })
        : state.orders
            .filter(
              (o) =>
                o.deliveryBoyId === userId &&
                (!date || (o.deliveredAt || o.deliveryStartedAt || o.createdAt).slice(0, 10) === date)
            )
            .map((o) => {
              const ret = state.retailers.find((r) => r.id === o.retailerId);
              return {
                retailerId: o.retailerId,
                shopName: o.retailerName,
                village: o.village,
                time: o.deliveredAt || o.deliveryStartedAt || o.createdAt,
                result: o.status,
                lat: ret?.lat,
                lng: ret?.lng,
              };
            });

    res.json({
      employee: {
        userId: emp.id,
        userName: emp.name,
        employeeId: emp.employeeId,
        role: emp.role,
        dutyStatus: emp.dutyStatus || 'OFF',
        consentGiven: Boolean(emp.gpsConsentGiven),
        currentLocation: emp.currentLocation,
      },
      date,
      pings,
      visitedRetailers,
    });
  });

  // =========================================================================
  // 6. AUTOMATIC 5-STAGE SHORTAGE COMPARISON REPORT (ORDERED -> PACKED -> INVOICED -> DELIVERED -> 24H QUERY)
  // =========================================================================

  app.get('/api/reports/shortage-comparison', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const state = loadState();
    const fromDate = String(req.query.fromDate || '');
    const toDate = String(req.query.toDate || '');
    const retailerId = String(req.query.retailerId || '');
    const varianceOnly = String(req.query.varianceOnly || '') === 'true';

    const rows: ShortageComparisonRow[] = [];

    for (const order of state.orders) {
      if (order.status === 'CANCELLED') continue;
      const ordDate = order.createdAt.slice(0, 10);
      if (fromDate && ordDate < fromDate) continue;
      if (toDate && ordDate > toDate) continue;
      if (retailerId && order.retailerId !== retailerId) continue;

      const orderQueries = (state.shopkeeperDeliveryQueries || []).filter(
        (q) => q.orderId === order.id && q.status !== 'REJECTED'
      );
      const orderDiscrepancies = (state.deliveryDiscrepancies || []).filter((d) => d.orderId === order.id);

      for (const item of order.items || []) {
        const orderedQty = Number(item.originalQuantity ?? item.quantity ?? 0);
        const packedQty =
          item.packedQuantity !== undefined
            ? Number(item.packedQuantity)
            : order.packedAt || order.packingCompletedAt
            ? Number(item.quantity)
            : orderedQty;
        const invoicedQty = order.busyInvoiceNumber ? packedQty : 0;

        const deliveryItemDetail = order.itemDeliveryDetails?.find((d) => d.productId === item.productId);
        const discQty = orderDiscrepancies.reduce((sum, d) => {
          const found = d.items.find((di) => di.productId === item.productId);
          return found ? sum + Number(found.missingQty || 0) : sum;
        }, 0);

        let deliveredQty = 0;
        if (deliveryItemDetail) {
          deliveredQty = Number(deliveryItemDetail.deliveredQty);
        } else if (['DELIVERED', 'PARTIALLY_DELIVERED'].includes(order.status)) {
          deliveredQty = Math.max(0, packedQty - discQty);
        }

        const queryShortQty = orderQueries
          .filter((q) => q.productId === item.productId || (!q.productId && order.items.length === 1))
          .reduce((sum, q) => sum + Number(q.shortageQty || 0), 0);

        const packingVariance = Math.max(0, orderedQty - packedQty);
        const deliveryVariance =
          ['DELIVERED', 'PARTIALLY_DELIVERED'].includes(order.status)
            ? Math.max(0, (order.busyInvoiceNumber ? invoicedQty : packedQty) - deliveredQty)
            : 0;
        const queryVariance = queryShortQty;

        const stagesHit: string[] = [];
        if (packingVariance > 0) stagesHit.push('PACKING_SHORTAGE');
        if (order.busyInvoiceNumber && invoicedQty !== packedQty) stagesHit.push('BILLING_VARIANCE');
        if (deliveryVariance > 0) stagesHit.push('DELIVERY_SHORTAGE');
        if (queryVariance > 0) stagesHit.push('SHOPKEEPER_QUERY');

        const varianceStage: ShortageComparisonRow['varianceStage'] =
          stagesHit.length === 0
            ? 'NONE'
            : stagesHit.length > 1
            ? 'MULTI_STAGE'
            : (stagesHit[0] as ShortageComparisonRow['varianceStage']);

        if (varianceOnly && varianceStage === 'NONE') continue;

        rows.push({
          id: `scmp-${order.id}-${item.productId}`,
          orderId: order.id,
          orderNumber: order.orderNumber,
          busyInvoiceNumber: order.busyInvoiceNumber,
          orderDate: ordDate,
          retailerId: order.retailerId,
          retailerName: order.retailerName,
          village: order.village,
          productId: item.productId,
          productName: item.productName,
          company: item.company,
          orderedQty,
          packedQty,
          invoicedQty,
          deliveredQty,
          queryShortQty,
          packingVariance,
          deliveryVariance,
          queryVariance,
          varianceStage,
          remarks: item.quantityChangeReason || item.packerNotes || undefined,
        });
      }
    }

    res.json({
      rows,
      summary: {
        totalRows: rows.length,
        varianceRows: rows.filter((r) => r.varianceStage !== 'NONE').length,
        totalPackingShortage: rows.reduce((s, r) => s + r.packingVariance, 0),
        totalDeliveryShortage: rows.reduce((s, r) => s + r.deliveryVariance, 0),
        totalQueryShortage: rows.reduce((s, r) => s + r.queryVariance, 0),
      },
    });
  });
}
