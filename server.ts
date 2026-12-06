import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import express, { type Request, type Response, type NextFunction } from 'express';
import {
  loadState,
  saveState,
  resetStateToSeed,
  createSession,
  getSessionUser,
  getSessionImpersonation,
  deleteSession,
  listActiveSessions,
  revokeSessionById,
  revokeAllUserSessions,
  isUserAccountBlocked,
  checkLoginLockout,
  recordFailedLoginAttempt,
  clearLoginAttempts,
  storeOtp,
  getOtpCooldownRemaining,
  verifyOtpCode,
  createPasswordResetToken,
  peekPasswordResetToken,
  consumePasswordResetToken,
  createDatabaseBackup,
  getBackupFilePath,
  restoreDatabaseBackup,
  getDbHealthStats,
  saveInvoicePdfFile,
  getInvoicePdfRecord,
  buildPublicCatalog,
  buildBootstrapForUser,
  sanitizeUser,
  sanitizeRetailerForViewer,
  resolveProductVisibilityForRoleKey,
  sanitizeProductByVisibility,
  getVisibilityRoleKey,
  hashPassword,
  verifyPassword,
  syncCompanyRow,
  syncPackingSessionRow,
  syncDeliveryOtpRow,
  syncEmergencyOverrideRow,
  syncDeliveryQueryRow,
  saveEncryptedKycDoc,
  listKycDocSummariesForRetailer,
  recordEmployeeActivity,
  nextFinancialYearReceiptNumber,
  calculateShopkeeperOutstanding,
  syncRetailerOutstandingFromLedger,
  getSafePaymentGatewayConfig,
  insertPackingRecordRow,
  insertDispatchAssignmentRow,
  saveDispatchSelectionRequest,
  listDispatchSelectionRequests,
  insertOutForDeliveryRecordRow,
  insertDeliveryConfirmationRow,
  insertDeliveryPendingItemRow,
  resolveCanonicalOrderSourceLabel,
  upsertBillRegisterFromOrder,
  syncRetailerAnnouncementMembership,
  type DbState,
} from './server/db.ts';
import { registerDeliveryReportsRoutes } from './server/deliveryReportsRoutes.ts';
import { registerBillerWorkflowRoutes } from './server/billerWorkflowRoutes.ts';
import {
  appendWorkflowHistory,
  classifyOrderPrimaryWorkflowStage,
} from './server/billerOrderWorkflowEngine.ts';
import {
  isAdminRole,
  resolveEffectivePermissions,
  hasModulePermission,
  hasMenuPermission,
  canViewField,
  canEditField,
  ROLE_TEMPLATES,
  PERMISSION_MODULES,
  PERMISSION_ACTIONS,
  SENSITIVE_FIELDS,
} from './server/rbac.ts';
import { ROLE_MENU_REGISTRY } from './src/utils/menuRegistry.ts';
import type {
  UserRole,
  CompanySettings,
  EmploymentStatus,
  Retailer,
  Order,
  OrderItem,
  OrderStatus,
  PaymentCollection,
  PromoScheme,
  AuditLogEntry,
  AppNotification,
  ShopVisitEntry,
  FollowUpEntry,
  MissedVisitEntry,
  ShopNoteEntry,
  VisitResultType,
  PackingModificationRequest,
  PackingShortageReport,
  WarehouseDamageReport,
  WarehouseDamageIssueType,
  PackingCorrectionRecord,
  ShopkeeperNotice,
  NoticeCategory,
  BillCorrectionRecord,
  PaymentCorrectionRecord,
  ProductChangeRequest,
  PermissionModule,
  PermissionAction,
  PermissionTemplateKey,
  EffectivePermissionSummary,
  TemporaryPermissionGrant,
  SystemAlert,
  CreditDebitNote,
  LeaveRequest,
  TargetedAnnouncement,
  Warehouse,
  StockTransfer,
  Branch,
  SecurityPolicy,
  CmsContentSnapshot,
  CmsPublishedVersion,
  CompanyHoliday,
  AttendanceRulePolicy,
  SalaryAdvance,
  PayrollAdjustment,
  PayrollRecord,
  CustomerEnquiry,
  ComplaintEntry,
  ThemeSettings,
  ThemeId,
  AttendanceStatus,
  IntegrationSettings,
  StaffWorkAssignment,
  DayClosingReport,
  DeliveryDayClosing,
  GlobalSearchResult,
  StaffExpenseEntry,
  SmartNotification,
  TermsVersion,
  ContactSettings,
  CompanyDisplaySetting,
  ShopkeeperRestriction,
  ShopkeeperRightKey,
  ReorderSuggestionItem,
  InactiveShopAlertSummary,
  ShopFollowUpTask,
  DeliveryProofRecord,
  DeliverySubStatus,
  OrderItemDeliveryDetail,
  OrderModificationRequest,
  ProductSubstitutionRequest,
  BillerPermissionKey,
  BillerWorkPermissionProfile,
  PackingActivityLog,
  DeliveryAssignmentRecord,
  DeliveryAssignmentHistoryEntry,
  DeliveryOtpAttempt,
  CreditApprovalRequest,
  DeliveryCollectionEntry,
  BillerPermissionAuditEntry,
  VisibilityRoleKey,
  VisibilityRoleFlags,
  ProductVisibilitySettings,
  PaymentMode,
  SalesmanCollectionEntry,
  CashHandoverRecord,
  CollectionCorrectionRequest,
  BusyReconciliationRecord,
  InvoiceUpdateHistoryEntry,
  ExpenseCategoryConfig,
  ExpensePolicySettings,
  ExpenseCorrectionRequest,
  MenuPermissionSettings,
  ExpenseStatus,
  VillageRecord,
  VillageAssignmentHistoryEntry,
  EmployeeCollectionClosing,
  CollectionClosingStatus,
  DeliveryDiscrepancyRecord,
  CreditAgreementRecord,
  PaymentReminderRecord,
  OverdueTierKey,
  ContactSettingsVersion,
  CmsPolicyKey,
  ExplicitVisitStatus,
  PhotoOrderPage,
  DesignManagerPermissionProfile,
  SchemeTemplateRecord,
  SchemeTemplateStatus,
  ShopkeeperProfileUpdateRequest,
  WebsiteBannerItem,
  ImportHistoryRecord,
  OpeningBalanceHistoryEntry,
  PaymentVerificationHistoryEntry,
  EmergencyDeliveryOverride,
  KycDocType,
  TermsTargetRole,
  ImpersonationSessionInfo,
  PackingVersionRecord,
  PackingSessionProgress,
  DispatchSelectionRequest,
} from './src/types/index.ts';
import {
  createDefaultBillerPermissions,
  createDefaultDesignManagerPermissions,
  SEED_PRODUCT_VISIBILITY_SETTINGS,
  type StoredUser,
} from './server/seedData.ts';
import { registerEnterpriseRoutes } from './server/enterpriseRoutes.ts';
import { registerTerritoryDeliveryRoutes } from './server/territoryDeliveryRoutes.ts';
import { registerErpUpgradeRoutes } from './server/erpUpgradeRoutes.ts';
import {
  registerKycAndTrackingRoutes,
  parseAndValidateKycFileDataUrl,
  issueAndSendShopkeeperWelcomeEmail,
} from './server/kycAndTrackingRoutes.ts';
import {
  isSmtpConfigured,
  resolvePublicPortalUrl,
  sendEmailOtpEmail,
  sendPasswordResetLinkEmail,
} from './server/emailService.ts';
import { registerPaymentGatewayAndClosingRoutes } from './server/paymentGatewayAndClosingRoutes.ts';
import {
  registerEmployeeKycAndTermsRoutes,
  requireAcceptedEmployeeTerms,
} from './server/employeeKycAndTermsRoutes.ts';
import {
  registerStockPnlDaybookRoutes,
  syncApprovedCashExpenseToDayBook,
  recalcProductStockFields,
} from './server/stockPnlDaybookRoutes.ts';
import {
  ensureOriginalOrderSnapshot,
  isPackerAuthorizedForOrder,
  registerPackingEnhancedRoutes,
} from './server/packingEnhancedRoutes.ts';
import {
  initTeamChatWsServer,
  broadcastToUsers,
  computeUserTotalChatUnread,
  registerTeamChatRoutes,
} from './server/teamChatRoutes.ts';
import { registerRetailerAnnouncementsRoutes } from './server/retailerAnnouncementsRoutes.ts';
import { registerOfflineSyncRoutes } from './server/offlineSyncRoutes.ts';

const erpEvents = new EventEmitter();
erpEvents.setMaxListeners(100);

function emitRealtimeEvent(eventName: string, payload: Record<string, unknown>): void {
  erpEvents.emit('realtime', { eventName, payload });
}

function getTodayIstDate(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function nextPackingRefNumber(state: DbState): string {
  const ymd = getTodayIstDate().replace(/-/g, '');
  const prefix = `MI/PACK/${ymd}-`;
  let maxSeq = 0;
  for (const o of state.orders) {
    for (const pv of o.packingVersions || []) {
      const pRef = pv.packingRefNumber;
      if (pRef && pRef.startsWith(prefix)) {
        const n = parseInt(pRef.slice(prefix.length), 10);
        if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
      }
    }
    if (o.activePackingRefNumber && o.activePackingRefNumber.startsWith(prefix)) {
      const n = parseInt(o.activePackingRefNumber.slice(prefix.length), 10);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

function buildUserBootstrap(
  state: DbState,
  user: StoredUser,
  tokenOrImp?: string | ImpersonationSessionInfo | null
) {
  const imp =
    tokenOrImp === null
      ? null
      : typeof tokenOrImp === 'string'
      ? getSessionImpersonation(tokenOrImp, state)
      : tokenOrImp || null;
  return {
    ...buildBootstrapForUser(state, user, imp),
    chatUnreadCount: computeUserTotalChatUnread(user, state),
  };
}

function getEndOfIstDayIso(dateStr: string): string {
  const parsed = Date.parse(`${dateStr}T23:59:59+05:30`);
  if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
  return new Date(Date.now() + 18 * 60 * 60 * 1000).toISOString();
}

function scrubSensitiveAuditText(text: string): string {
  return String(text || '')
    .replace(/password\s*[:=]\s*\S+/gi, 'password: [REDACTED]')
    .replace(/(delivery\s*otp|otp\s*(?:is|code|:|=))\s*\d{4,8}/gi, '$1 [REDACTED]');
}

function isOrderLockedForCreatorEdit(order: Order, wf?: CompanySettings['orderWorkflowSettings']): boolean {
  const lockWhenBilled = wf?.autoLockWhenBilled !== false;
  const lockWhenPackingStarts = wf?.autoLockWhenPackingStarts !== false;
  const lockAfterDelivered = wf?.lockAfterDelivered !== false;

  if (lockWhenBilled && (order.busyInvoiceNumber || order.billingCompletedAt)) return true;
  if (lockWhenPackingStarts && (order.packingStartedAt || order.packedAt || order.packingCompletedAt)) return true;
  if (lockAfterDelivered && ['DELIVERED', 'PARTIALLY_DELIVERED'].includes(order.status)) return true;

  const blockedStatuses: OrderStatus[] = ['CANCELLED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'];
  if (lockWhenPackingStarts) {
    blockedStatuses.push('PACKING_IN_PROGRESS', 'PACKED', 'PACKING_CORRECTION_PENDING');
  }
  if (lockWhenBilled) {
    blockedStatuses.push('PENDING_BILLING', 'BILLED_DISPATCHED');
  }
  return blockedStatuses.includes(order.status);
}

function computeOverdueTier(overdueDays: number): OverdueTierKey {
  if (overdueDays < 0) return 'DUE_SOON';
  if (overdueDays === 0) return 'DUE_TODAY';
  if (overdueDays <= 7) return 'OVERDUE_1_7';
  if (overdueDays <= 15) return 'OVERDUE_8_15';
  if (overdueDays <= 30) return 'OVERDUE_16_30';
  return 'OVERDUE_30_PLUS';
}

const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function computeSalesmanMarketPlan(state: DbState, salesman: StoredUser, targetDate: string) {
  const dayShort = DAY_NAMES_SHORT[new Date(`${targetDate}T00:00:00Z`).getUTCDay()] || 'Mon';
  const activeAssignments = (state.salesmanAreaAssignments || []).filter(
    (a) => a.status === 'ACTIVE' && (a.salesmanId === salesman.id || a.backupSalesmanId === salesman.id)
  );
  const assignedAreaIdSet = new Set([
    ...(salesman.assignedAreaIds || []),
    ...activeAssignments.flatMap((a) => a.areaIds),
  ]);
  const assignedBeatIdSet = new Set([
    ...(salesman.assignedBeat ? [salesman.assignedBeat] : []),
    ...activeAssignments.flatMap((a) => a.beatIds),
  ]);
  const assignedVillageIdSet = new Set(activeAssignments.flatMap((a) => a.villageIds));
  const assignedShopIdSet = new Set([
    ...(salesman.assignedShopIds || []),
    ...activeAssignments.flatMap((a) => a.shopIds),
  ]);

  const allActiveVillages = state.villages.filter(
    (v) =>
      v.isActive &&
      (v.assignedSalesmanId === salesman.id ||
        assignedVillageIdSet.has(v.id) ||
        (v.beatId && assignedBeatIdSet.has(v.beatId)) ||
        (v.areaId && assignedAreaIdSet.has(v.areaId)))
  );
  const todaysVillages = allActiveVillages.filter((v) => {
    if (v.scheduleType === 'DAILY') return true;
    if (Array.isArray(v.visitDays) && v.visitDays.length > 0) {
      return v.visitDays.some((d) => d.toLowerCase().startsWith(dayShort.toLowerCase()));
    }
    return true;
  });

  const villageByName = new Map<string, VillageRecord>();
  allActiveVillages.forEach((v) => villageByName.set(v.name.toLowerCase(), v));
  const todayVillageShopSet = new Set<string>();
  todaysVillages.forEach((v) => (v.assignedShopIds || []).forEach((sid) => todayVillageShopSet.add(sid)));

  const assignedShops = state.retailers.filter((r) => {
    if (r.assignedSalesmanId === salesman.id) return true;
    if (assignedShopIdSet.has(r.id)) return true;
    if (todayVillageShopSet.has(r.id)) return true;
    if (r.beatId && assignedBeatIdSet.has(r.beatId)) return true;
    if (r.areaId && assignedAreaIdSet.has(r.areaId)) return true;
    return allActiveVillages.some(
      (v) =>
        r.village.toLowerCase().includes(v.name.toLowerCase()) ||
        v.name.toLowerCase().includes(r.village.toLowerCase())
    );
  });

  const todaysOrders = state.orders.filter(
    (o) => o.createdAt.slice(0, 10) === targetDate && o.status !== 'CANCELLED'
  );
  const todaysVisits = state.shopVisits.filter(
    (v) => v.salesmanId === salesman.id && v.visitDate === targetDate
  );

  const shopPlanList = assignedShops.map((shop) => {
    const shopOrdersToday = todaysOrders.filter((o) => o.retailerId === shop.id);
    const shopVisitsToday = todaysVisits.filter((v) => v.retailerId === shop.id);
    const allShopOrders = state.orders
      .filter((o) => o.retailerId === shop.id && o.status !== 'CANCELLED')
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    let visitStatus: ExplicitVisitStatus = 'PENDING';
    if (shopOrdersToday.length > 0 || shopVisitsToday.some((v) => v.result === 'ORDER_RECEIVED' || v.result === 'ORDER_AND_PAYMENT')) {
      visitStatus = 'ORDER_RECEIVED';
    } else if (shopVisitsToday.some((v) => v.result === 'SHOP_CLOSED' || v.result === 'TEMPORARILY_CLOSED' || v.result === 'SHOP_PERMANENTLY_CLOSED')) {
      visitStatus = 'SHOP_CLOSED';
    } else if (shopVisitsToday.some((v) => v.result === 'OWNER_NOT_AVAILABLE')) {
      visitStatus = 'SHOPKEEPER_NOT_AVAILABLE';
    } else if (shopVisitsToday.some((v) => v.result === 'CALL_BACK_REQUIRED' || v.result === 'WILL_GIVE_ORDER_LATER' || v.result === 'ORDER_ON_PHONE_LATER' || Boolean(v.nextFollowUpDate))) {
      visitStatus = 'VISIT_RESCHEDULED';
    } else if (shopVisitsToday.some((v) => v.result === 'NO_STOCK_REQUIREMENT' || v.result === 'PURCHASED_FROM_OTHER' || v.result === 'OUTSTANDING_PAYMENT_ISSUE' || v.result === 'CUSTOMER_NOT_INTERESTED' || v.result === 'OTHER')) {
      visitStatus = 'NO_ORDER';
    } else if (shopVisitsToday.length > 0) {
      visitStatus = 'VISITED';
    }

    const matchedVillage = todaysVillages.find(
      (v) =>
        (v.assignedShopIds || []).includes(shop.id) ||
        shop.village.toLowerCase().includes(v.name.toLowerCase()) ||
        v.name.toLowerCase().includes(shop.village.toLowerCase())
    );

    return {
      retailerId: shop.id,
      shopName: shop.shopName,
      ownerName: shop.ownerName,
      village: shop.village,
      phone: shop.phone,
      currentDue: shop.busyOutstandingAmount ?? shop.currentDue ?? 0,
      creditLimit: shop.creditLimit ?? 0,
      creditFacilityEnabled: Boolean(shop.creditFacilityEnabled || shop.paymentType === 'CREDIT'),
      lastOrderDate: allShopOrders[0]?.createdAt.slice(0, 10),
      lastVisitDate: shop.lastVisitDate,
      priority: matchedVillage?.routePriority || 2,
      visitStatus,
      ordersTodayCount: shopOrdersToday.length,
      lat: shop.lat,
      lng: shop.lng,
    };
  });

  const shopsVisited = shopPlanList.filter((s) => s.visitStatus !== 'PENDING' && (s.visitStatus as ExplicitVisitStatus) !== 'NOT_VISITED').length;
  const shopsRemaining = Math.max(0, shopPlanList.length - shopsVisited);
  const progressPercent = shopPlanList.length > 0 ? Math.round((shopsVisited / shopPlanList.length) * 100) : 0;

  return {
    date: targetDate,
    salesmanId: salesman.id,
    salesmanName: salesman.name,
    salesmanEmployeeId: salesman.employeeId,
    todaysVillages,
    allAssignedVillages: allActiveVillages,
    shops: shopPlanList,
    counters: {
      assignedVillagesToday: todaysVillages.length,
      assignedShopsToday: shopPlanList.length,
      shopsVisited,
      shopsRemaining,
      ordersReceived: shopPlanList.filter((s) => s.visitStatus === 'ORDER_RECEIVED').length,
      noOrderVisits: shopPlanList.filter((s) => s.visitStatus === 'NO_ORDER').length,
      shopClosed: shopPlanList.filter((s) => s.visitStatus === 'SHOP_CLOSED' || s.visitStatus === 'SHOPKEEPER_NOT_AVAILABLE').length,
      rescheduled: shopPlanList.filter((s) => s.visitStatus === 'VISIT_RESCHEDULED').length,
      pendingVisit: shopPlanList.filter((s) => s.visitStatus === 'PENDING').length,
      progressPercent,
    },
  };
}

const BILLER_PERM_LABELS: Record<BillerPermissionKey, string> = {
  createBusyInvoiceRef: 'Create BUSY Invoice Reference',
  uploadBusyPdf: 'Upload BUSY Invoice PDF',
  directBilling: 'Direct Billing',
  selfPacking: 'Self Packing',
  submitPackingDetails: 'Packing Details Submit',
  packingCorrectionRequest: 'Packing Correction Request',
  deliveryAssignment: 'Delivery Assignment',
  deliveryReassignment: 'Delivery Boy Reassignment',
  creditOrderHandling: 'Credit Customer Order Handling',
  paymentCollectionEntry: 'Payment Collection Entry',
  viewDeliveryPending: 'Delivery Pending Orders View',
  paymentCollectionInstructions: 'Payment Collection Instructions',
  deliveryDateModification: 'Delivery Date Modification',
  deliveryExceptionApproval: 'Delivery Exception Approval',
  viewCentralCollections: 'Central Collection Management View',
  viewSalesmanOrdersMonitor: 'Salesman Orders & Monitoring View',
  viewProductStock: 'View Product Stock Quantities',
  viewProductRates: 'View Product Rates & MRP',
  allocatePayments: 'Multi-Invoice Payment Allocation',
  verifyCollections: 'Verify UPI/Bank/Cheque & Cash Handover',
  takeOverPacking: 'Take Over In-Progress Packing',
  verifyDailyCollectionClosing: 'Verify Salesman Daily Collection Closing',
  reopenClosedDayClosing: 'Reopen Closed Daily Collection Closing',
  manageAreasBeatsVillages: 'Manage Areas, Beats & Villages',
  assignSalesmanArea: 'Assign Salesman Areas, Beats & Shops',
  assignDeliveryBoys: 'Manage Delivery Boys & Bulk Routes',
  verifyCashHandover: 'Verify Delivery Boy Cash Handover',
  bulkShopImport: 'Bulk Shopkeeper Import',
  bulkItemImport: 'Bulk Item Import',
  openingBalanceManage: 'Opening Balance Management',
  manageRetailerApprovals: 'Verify & Approve Shopkeeper KYC / Village',
  manageBankingUpi: 'Manage Company Bank Accounts & UPI QR',
  verifyShopkeeperPayments: 'Verify Shopkeeper Payments',
  viewLiveTracking: 'Live Tracking & Employee Activity Monitoring',
  resetShopkeeperPasswords: 'Reset Shopkeeper Passwords & Account Access',
  viewPaymentControlCentre: 'Payment & Collection Control Centre & 24h Verification Queue',
  manageEmployeeKyc: 'View & Verify Employee KYC Documents',
  manageEmployeeTerms: 'View & Manage Employee Terms Acceptances',
  manageStockInward: 'Stock Inward / Purchase Rate Entry',
  editStockInwardDateTime: 'Edit Stock Inward Entry Date & Time',
  viewProfitAndLoss: 'View Profit & Loss & Stock Valuation',
  manageDayBook: 'Manage Biller Day Book & Cash Ledger',
  submitOfficeClosing: 'Submit Daily Consolidated Office Closing',
  viewReportHistory: 'View Permanent Saved Report History',
  verifyExternalUpi: 'Verify External / Invoice QR UPI Payments',
  exportDeliveryReports: 'Export Daily Delivery & Handover Reports',
  addProduct: 'Add New Products in Product Master',
  editProduct: 'Edit Product Details in Product Master',
  toggleProductVisibility: 'Hide / Show Products (Role Visibility)',
  markOutOfStock: 'Mark Product Available / Out of Stock',
  manageCompanies: 'Create / Edit Companies & Brands',
  adjustStock: 'Manual Stock Add / Less Adjustment',
  overrideSortLock: 'Override Company & Product Sort Lock',
  createAccountAdjustment: 'Shopkeeper Account / Outstanding Adjustment',
  reassignStuckPacking: 'Reassign Held / Stuck Packing Orders',
  manageCatalogues: 'Manage & Publish Product Catalogues',
  manageDeliveryQueries: 'Manage 48h Shopkeeper Delivery Queries',
  manageRetailerUpdatesChat: 'Post & Moderate Retailer Updates Channel',
};

function getEffectiveBillerPerms(user: StoredUser): BillerWorkPermissionProfile {
  return {
    ...createDefaultBillerPermissions(user.id === 'u-biller-1' ? 'STANDARD' : 'RESTRICTED'),
    ...(user.billerPermissions || {}),
  };
}

function hasBillerWorkPerm(
  user: StoredUser,
  key: BillerPermissionKey
): { allowed: boolean; reason?: string } {
  if (isAdminRole(user.role)) return { allowed: true };
  if (user.role !== 'BILLER') return { allowed: true };
  const bp = getEffectiveBillerPerms(user);
  if (bp[key]) return { allowed: true };
  const reason =
    bp.disabledReasons?.[key] ||
    bp.disabledReason ||
    `Admin has disabled "${BILLER_PERM_LABELS[key]}" permission for your Biller account (${user.employeeId || user.name}).`;
  return { allowed: false, reason };
}

function isShopAssignedToSalesmanServer(retailer: Retailer, user: StoredUser, state: DbState): boolean {
  if (user.role !== 'SALESMAN') return true;
  if (state.companySettings.rolePermissions?.salesmanCanViewAllShops) return true;
  if (retailer.assignedSalesmanId === user.id) return true;
  if (user.assignedShopIds?.includes(retailer.id)) return true;
  if (user.assignedBeat && retailer.beatId === user.assignedBeat) return true;
  if (retailer.areaId && user.assignedAreaIds?.includes(retailer.areaId)) return true;
  const activeAssignments = (state.salesmanAreaAssignments || []).filter(
    (a) => a.status === 'ACTIVE' && (a.salesmanId === user.id || a.backupSalesmanId === user.id)
  );
  if (
    activeAssignments.some(
      (a) =>
        a.shopIds.includes(retailer.id) ||
        (retailer.beatId && a.beatIds.includes(retailer.beatId)) ||
        (retailer.areaId && a.areaIds.includes(retailer.areaId)) ||
        state.villages.some(
          (v) =>
            a.villageIds.includes(v.id) &&
            (v.assignedShopIds.includes(retailer.id) || v.name.toLowerCase() === retailer.village.toLowerCase())
        )
    )
  ) {
    return true;
  }
  if (
    user.assignedVillages?.some(
      (v) =>
        retailer.village.toLowerCase().includes(v.toLowerCase()) ||
        v.toLowerCase().includes(retailer.village.toLowerCase())
    )
  ) {
    return true;
  }
  return false;
}

function isUtrDuplicate(state: DbState, utrRaw: string | undefined, excludeId?: string): boolean {
  const clean = String(utrRaw || '').trim().toUpperCase();
  if (!clean) return false;
  if (
    state.payments.some(
      (p) =>
        p.id !== excludeId &&
        p.status !== 'REVERSED' &&
        p.status !== 'REJECTED' &&
        String(p.upiTxnId || '').trim().toUpperCase() === clean
    )
  ) {
    return true;
  }
  if (
    state.salesmanCollectionEntries.some(
      (sc) =>
        sc.id !== excludeId &&
        sc.verificationStatus !== 'REVERSED' &&
        sc.verificationStatus !== 'REJECTED' &&
        String(sc.utrRef || '').trim().toUpperCase() === clean
    )
  ) {
    return true;
  }
  if (
    state.deliveryCollectionEntries.some(
      (dc) =>
        dc.id !== excludeId &&
        dc.verificationStatus !== 'REVERSED' &&
        dc.verificationStatus !== 'REJECTED' &&
        String(dc.utrRef || '').trim().toUpperCase() === clean
    )
  ) {
    return true;
  }
  return false;
}

function appendInvoiceUpdateHistory(
  state: DbState,
  actor: StoredUser,
  order: Order,
  action: InvoiceUpdateHistoryEntry['action'],
  note: string,
  prev?: { busyInvoiceNumber?: string; busyInvoiceAmount?: number }
) {
  state.invoiceUpdateHistory.unshift({
    id: `invh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    orderId: order.id,
    orderNumber: order.orderNumber,
    busyInvoiceNumber: order.busyInvoiceNumber || '',
    action,
    previousInvoiceNumber: prev?.busyInvoiceNumber,
    previousAmount: prev?.busyInvoiceAmount,
    newAmount: order.busyInvoiceAmount ?? order.totalAmount,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    note,
    timestamp: new Date().toISOString(),
  });
}

function checkOverdueCreditDays(retailer: Retailer, state: DbState): { exceeded: boolean; oldestDays: number } {
  const maxDays = Number(retailer.allowedCreditDays || 0);
  if (!maxDays || (retailer.busyOutstandingAmount ?? retailer.currentDue) <= 0) {
    return { exceeded: false, oldestDays: 0 };
  }
  const nowMs = Date.now();
  const unpaidOrders = state.orders.filter(
    (o) =>
      o.retailerId === retailer.id &&
      o.status !== 'CANCELLED' &&
      (o.paymentType || 'CREDIT') !== 'CASH' &&
      Boolean(o.busyInvoiceNumber || o.billingCompletedAt || o.busyInvoiceDate)
  );
  let oldestDays = 0;
  for (const o of unpaidOrders) {
    const dt = o.busyInvoiceDate || o.busyBilledDate || o.createdAt;
    const days = Math.floor((nowMs - new Date(dt).getTime()) / (1000 * 60 * 60 * 24));
    if (days > oldestDays) oldestDays = days;
  }
  return { exceeded: oldestDays > maxDays, oldestDays };
}

function recalculateOrderTotalsServer(_order: Order, _state: DbState, _usePackedQty = false) {
  // Operational ERP policy: Monika Industries uses BUSY Enterprises 21 for rates, GST, and financial totals.
  return {
    subtotal: 0,
    schemeDiscount: 0,
    taxAmount: 0,
    totalAmount: 0,
  };
}

function applyPackingRequestApproval(
  state: DbState,
  pr: PackingModificationRequest,
  actor: StoredUser,
  reviewNote?: string
): { error?: string; status?: number } {
  const order = state.orders.find((o) => o.id === pr.orderId);
  if (!order) return { error: 'Order not found.', status: 404 };
  const now = new Date().toISOString();

  if (pr.requestType === 'REPLACE_ITEM') {
    if (!pr.shopkeeperConsent && !isAdminRole(actor.role) && !reviewNote?.trim()) {
      return {
        error: 'रिप्लेसमेंट के लिए दुकानदार की सहमति (Shopkeeper Consent) या एडमिन अनुमोदन टिप्पणी आवश्यक है।',
        status: 400,
      };
    }
    const repProd = state.products.find((p) => p.id === pr.replacementProductId);
    if (!repProd) return { error: 'Replacement product not found.', status: 404 };
    const usableCases = Math.max(0, (repProd.stockCases || 0) - (repProd.quarantineCases || 0));
    const repQty = Math.max(1, Number(pr.replacementQty || pr.requestedQty || 1));
    const reqCases = Math.ceil(repQty / (repProd.casePack || 1));
    if (reqCases > usableCases) {
      return {
        error: `${repProd.name} में पर्याप्त स्टॉक नहीं है (उपलब्ध: ${usableCases} पेटी)।`,
        status: 400,
      };
    }

    const idx = order.items.findIndex((i) => i.productId === pr.productId);
    if (idx === -1) return { error: 'Original order item not found.', status: 404 };
    const origItem = order.items[idx];
    const origProd = state.products.find((p) => p.id === origItem.productId);
    if (origProd) {
      const releaseCases = Math.ceil(origItem.quantity / (origProd.casePack || 1));
      origProd.reservedCases = Math.max(0, (origProd.reservedCases || 0) - releaseCases);
    }
    repProd.reservedCases = (repProd.reservedCases || 0) + reqCases;

    const rate = repProd.ratePerUnit || 0;
    const cartons = pr.replacementCartons ?? Math.floor(repQty / (repProd.casePack || 1));
    const pieces = pr.replacementPieces ?? repQty % (repProd.casePack || 1);
    order.items[idx] = {
      ...origItem,
      productId: repProd.id,
      productName: repProd.name,
      company: repProd.company,
      unit: repProd.unit,
      casePack: repProd.casePack,
      originalQuantity: origItem.originalQuantity ?? origItem.quantity,
      originalCartons: origItem.originalCartons ?? origItem.cartons,
      originalPieces: origItem.originalPieces ?? origItem.pieces,
      cartons,
      pieces,
      quantity: repQty,
      packedCartons: cartons,
      packedPieces: pieces,
      packedQuantity: repQty,
      rate,
      total: Number((rate * repQty).toFixed(2)),
      packingStatus: 'REPLACED',
      replacedFromProductId: origItem.productId,
      replacedFromProductName: origItem.productName,
      replacementReason: pr.reason,
      replacementApprovedBy: actor.name,
      quantityChangedBy: pr.requestedByName,
      quantityChangedAt: now,
    };
  } else if (pr.requestType === 'ADD_ITEM') {
    const prod = state.products.find((p) => p.id === pr.productId);
    if (!prod) return { error: 'Product not found.', status: 404 };
    const usableCases = Math.max(0, (prod.stockCases || 0) - (prod.quarantineCases || 0));
    const addQty = Math.max(1, Number(pr.requestedQty || 1));
    const reqCases = Math.ceil(addQty / (prod.casePack || 1));
    if (reqCases > usableCases) {
      return { error: `${prod.name} का पर्याप्त स्टॉक उपलब्ध नहीं (${usableCases} पेटी)।`, status: 400 };
    }
    prod.reservedCases = (prod.reservedCases || 0) + reqCases;
    const rate = prod.ratePerUnit || 0;
    const cartons = pr.requestedCartons ?? Math.floor(addQty / (prod.casePack || 1));
    const pieces = pr.requestedPieces ?? addQty % (prod.casePack || 1);

    const existing = order.items.find((i) => i.productId === prod.id);
    if (existing) {
      existing.originalQuantity = existing.originalQuantity ?? existing.quantity;
      existing.quantity += addQty;
      existing.packedQuantity = (existing.packedQuantity ?? existing.quantity - addQty) + addQty;
      existing.packedCartons = Math.floor(existing.packedQuantity / (prod.casePack || 1));
      existing.packedPieces = existing.packedQuantity % (prod.casePack || 1);
      existing.total = Number((existing.quantity * existing.rate).toFixed(2));
      existing.addedDuringPacking = true;
      existing.addedBy = pr.requestedByName;
      existing.addedByRole = 'PACKER';
      existing.addedReason = pr.reason;
      existing.addedAt = now;
    } else {
      order.items.push({
        productId: prod.id,
        productName: prod.name,
        company: prod.company,
        unit: prod.unit,
        casePack: prod.casePack,
        originalQuantity: 0,
        originalCartons: 0,
        originalPieces: 0,
        cartons,
        pieces,
        quantity: addQty,
        packedCartons: cartons,
        packedPieces: pieces,
        packedQuantity: addQty,
        rate,
        total: Number((rate * addQty).toFixed(2)),
        packingStatus: 'PACKED',
        addedDuringPacking: true,
        addedBy: pr.requestedByName,
        addedByRole: 'PACKER',
        addedReason: pr.reason,
        addedAt: now,
      });
    }
  } else if (pr.requestType === 'INCREASE_QTY') {
    const item = order.items.find((i) => i.productId === pr.productId);
    if (!item) return { error: 'Order item not found.', status: 404 };
    const prod = state.products.find((p) => p.id === pr.productId);
    if (!prod) return { error: 'Product not found.', status: 404 };
    const newQty = Math.max(item.quantity, Number(pr.requestedQty || item.quantity));
    const deltaUnits = newQty - item.quantity;
    const deltaCases = Math.ceil(deltaUnits / (prod.casePack || 1));
    const usableCases = Math.max(0, (prod.stockCases || 0) - (prod.quarantineCases || 0));
    if (Math.ceil(newQty / (prod.casePack || 1)) > usableCases) {
      return { error: `${prod.name} का स्टॉक बढ़ाने के लिए पर्याप्त माल उपलब्ध नहीं है।`, status: 400 };
    }
    prod.reservedCases = (prod.reservedCases || 0) + deltaCases;
    item.originalQuantity = item.originalQuantity ?? item.quantity;
    item.originalCartons = item.originalCartons ?? item.cartons;
    item.originalPieces = item.originalPieces ?? item.pieces;
    item.quantity = newQty;
    item.cartons = pr.requestedCartons ?? Math.floor(newQty / (prod.casePack || 1));
    item.pieces = pr.requestedPieces ?? newQty % (prod.casePack || 1);
    item.packedQuantity = newQty;
    item.packedCartons = item.cartons;
    item.packedPieces = item.pieces;
    item.total = Number((newQty * item.rate).toFixed(2));
    item.quantityChangeReason = pr.reason;
    item.quantityChangedBy = `${pr.requestedByName} (Approved: ${actor.name})`;
    item.quantityChangedAt = now;
  } else if (pr.requestType === 'REMOVE_ITEM') {
    if (
      state.companySettings.rolePermissions?.packerCanRemoveItemsDuringPacking === false &&
      !isAdminRole(actor.role)
    ) {
      return { error: 'Admin ने पैकिंग के दौरान आइटम हटाने की अनुमति बंद की हुई है।', status: 403 };
    }
    const idx = order.items.findIndex((i) => i.productId === pr.productId);
    if (idx === -1) return { error: 'Order item not found.', status: 404 };
    const remItem = order.items[idx];
    const prod = state.products.find((p) => p.id === remItem.productId);
    if (prod) {
      const relCases = Math.ceil((remItem.quantity || 0) / (prod.casePack || 1));
      prod.reservedCases = Math.max(0, (prod.reservedCases || 0) - relCases);
    }
    const removedCopy: OrderItem = {
      ...remItem,
      packedQuantity: 0,
      packedCartons: 0,
      packedPieces: 0,
      shortQuantity: remItem.originalQuantity ?? remItem.quantity,
      packingStatus: 'REMOVED',
      removedDuringPacking: true,
      removedBy: `${pr.requestedByName} (${actor.name})`,
      removedReason: pr.reason,
      removedAt: now,
    };
    order.removedItems = [...(order.removedItems || []), removedCopy];
    order.items.splice(idx, 1);
    order.updatedDuringPacking = true;
    order.packingDiffSummary = `${order.packingDiffSummary ? order.packingDiffSummary + ' | ' : ''}Removed ${remItem.productName} (${pr.reason})`;
  } else if (pr.requestType === 'CORRECTION') {
    const prevNag = order.totalNagCount || 1;
    const item = order.items.find((i) => i.productId === pr.productId);
    let summary = pr.reason;
    if (item && pr.requestedQty >= 0) {
      const oldPacked = item.packedQuantity ?? item.quantity;
      const diff = pr.requestedQty - oldPacked;
      const prod = state.products.find((p) => p.id === item.productId);
      if (prod && diff !== 0) {
        const deltaCases = Math.ceil(Math.abs(diff) / (prod.casePack || 1)) * (diff > 0 ? 1 : -1);
        prod.reservedCases = Math.max(0, (prod.reservedCases || 0) + deltaCases);
        state.stockLedger.unshift({
          id: `sl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          productId: prod.id,
          productName: prod.name,
          changeType: 'ADJUSTMENT',
          deltaCases: -deltaCases,
          balanceAfterCases: prod.stockCases || 0,
          godown: prod.godownLocation || 'Main Godown',
          referenceId: order.orderNumber,
          actorName: actor.name,
          reason: `Packing Mistake Correction (${pr.reason})`,
          timestamp: now,
        });
      }
      item.packedQuantity = pr.requestedQty;
      item.packedCartons = pr.requestedCartons ?? Math.floor(pr.requestedQty / (item.casePack || 1));
      item.packedPieces = pr.requestedPieces ?? pr.requestedQty % (item.casePack || 1);
      item.shortQuantity = Math.max(0, item.quantity - pr.requestedQty);
      item.total = Number((pr.requestedQty * item.rate).toFixed(2));
      item.quantityChangeReason = `Correction: ${pr.reason}`;
      item.quantityChangedBy = `${pr.requestedByName} → ${actor.name}`;
      item.quantityChangedAt = now;
      summary = `${item.productName}: ${oldPacked} → ${pr.requestedQty} (${pr.reason})`;
    }
    if (pr.correctedNagCounts) {
      const otherNag = Number(pr.correctedNagCounts.other ?? order.otherPackageCount ?? 0);
      order.packedBoxesCount = pr.correctedNagCounts.cartons;
      order.packedTheliCount = pr.correctedNagCounts.theli;
      order.packedKattaCount = pr.correctedNagCounts.katta;
      order.otherPackageCount = otherNag;
      order.totalNagCount = Math.max(
        1,
        pr.correctedNagCounts.cartons + pr.correctedNagCounts.theli + pr.correctedNagCounts.katta + otherNag
      );
    }
    const corrRec: PackingCorrectionRecord = {
      id: `pcor-${Date.now()}`,
      orderId: order.id,
      requestedBy: pr.requestedByName,
      approvedBy: actor.name,
      reason: pr.reason,
      previousTotalNag: prevNag,
      correctedTotalNag: order.totalNagCount || prevNag,
      itemChangesSummary: summary,
      timestamp: now,
    };
    order.packingCorrections = [...(order.packingCorrections || []), corrRec];
  }

  pr.status = 'APPROVED';
  pr.reviewedByName = actor.name;
  pr.reviewedByRole = actor.role;
  pr.reviewedAt = now;
  pr.reviewNote = reviewNote;

  const isBilledOrder = Boolean(order.busyInvoiceNumber);
  const isAlreadyPacked =
    isBilledOrder ||
    ['PACKED', 'PENDING_BILLING', 'BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY', 'PACKING_CORRECTION_PENDING'].includes(
      order.status
    );
  const oldTotal = order.totalAmount;
  const totals = recalculateOrderTotalsServer(order, state, isAlreadyPacked);
  order.originalTotalAmount = order.originalTotalAmount ?? order.totalAmount;
  order.subtotal = totals.subtotal;
  order.schemeDiscount = totals.schemeDiscount;
  order.taxAmount = totals.taxAmount;
  order.totalAmount = totals.totalAmount;

  if (isBilledOrder) {
    order.invoiceStatus = 'AMENDMENT_REQUIRED';
    order.busyAdjustmentStatus = 'PENDING_BUSY_AMENDMENT';
    order.postBillCorrectionPending = false;
    if (order.status === 'PACKING_CORRECTION_PENDING') {
      order.status = order.deliveryStartedAt
        ? 'OUT_FOR_DELIVERY'
        : order.expectedDeliveryDate && order.deliveryBoyId
        ? 'DELIVERY_SCHEDULED'
        : 'BILLED_DISPATCHED';
    }
    const ret = state.retailers.find((r) => r.id === order.retailerId);
    if (ret) {
      const diff = Number((totals.totalAmount - oldTotal).toFixed(2));
      ret.currentDue = Math.max(0, Number((ret.currentDue + diff).toFixed(2)));
    }
  }

  if (['ADD_ITEM', 'INCREASE_QTY', 'REPLACE_ITEM'].includes(pr.requestType)) {
    order.updatedDuringPacking = true;
    order.packingDiffSummary = `${order.packingDiffSummary ? order.packingDiffSummary + ' | ' : ''}${pr.requestType}: ${pr.productName} (${pr.reason})`;
  }

  order.statusTimeline = [
    ...(order.statusTimeline || []),
    {
      step: `PACKING_${pr.requestType}`,
      label: `Packing ${pr.requestType.replace(/_/g, ' ')} Approved${isBilledOrder ? ' (BUSY Amendment Pending)' : ''}`,
      timestamp: now,
      actorName: actor.name,
      note: `${pr.productName} (${pr.reason})`,
    },
  ];
  return {};
}

interface AuthedRequest extends Request {
  authUser?: StoredUser;
  authToken?: string;
  effectivePermissions?: EffectivePermissionSummary;
}

const PORT = Number(process.env.PORT || 3000);
const COOKIE_NAME = 'vyapar_session';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) out[key] = val;
  });
  return out;
}

function getTokenFromReq(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[COOKIE_NAME];
}

const authRateLimitBuckets = new Map<string, number[]>();

function checkAuthRateLimit(
  bucket: string,
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const mapKey = `${bucket}:${key}`;
  const recent = (authRateLimitBuckets.get(mapKey) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= maxRequests) {
    const oldest = recent[0] || now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    authRateLimitBuckets.set(mapKey, recent);
    return { allowed: false, retryAfterSeconds };
  }
  recent.push(now);
  authRateLimitBuckets.set(mapKey, recent);
  return { allowed: true, retryAfterSeconds: 0 };
}

function setSessionCookie(res: Response, token: string, rememberMe = false): void {
  const maxAgeSeconds = rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 12;
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = getTokenFromReq(req);
  const user = getSessionUser(token);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }
  const state = loadState();
  req.authUser = user;
  req.authToken = token;
  req.effectivePermissions = resolveEffectivePermissions(
    user,
    state.temporaryPermissions,
    state.companySettings.rolePermissions,
    Date.now(),
    state.menuPermissionSettings,
    Boolean(state.expensePolicySettings?.packerExpenseEnabled)
  );
  next();
}

function getRoleMenuKey(role: UserRole, keysByRole: Partial<Record<UserRole, string>>): string | undefined {
  return keysByRole[role];
}

function isMenuAllowedForRequest(
  req: AuthedRequest,
  keysByRole: Partial<Record<UserRole, string>>,
  submenuKey?: string,
  action?: PermissionAction
): { allowed: boolean; menuKey?: string } {
  const actor = req.authUser;
  const eff = req.effectivePermissions;
  if (!actor || !eff) return { allowed: false };
  if (actor.role === 'SUPER_ADMIN') return { allowed: true };
  const menuKey = getRoleMenuKey(actor.role, keysByRole);
  if (!menuKey) return { allowed: true };
  const ok = hasMenuPermission(eff, actor.role, menuKey, submenuKey, action);
  return { allowed: ok, menuKey };
}

function requireMenuAccess(
  keysByRole: Partial<Record<UserRole, string>>,
  submenuKey?: string,
  action?: PermissionAction
) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const check = isMenuAllowedForRequest(req, keysByRole, submenuKey, action);
    if (!check.allowed) {
      res.status(403).json({
        error: `Access denied: Menu "${check.menuKey || 'FEATURE'}"${action ? ` (${action})` : ''} has been disabled by Admin.`,
      });
      return;
    }
    next();
  };
}

function requireRoles(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const role = req.authUser.role;
    const allowed =
      roles.includes(role) ||
      (roles.includes('ADMIN') && isAdminRole(role));
    if (!allowed) {
      res.status(403).json({ error: `Access denied for role ${role}.` });
      return;
    }
    next();
  };
}

function requirePermission(
  module: PermissionModule,
  action: PermissionAction,
  legacyAllowedRoles: UserRole[] = []
) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser || !req.effectivePermissions) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const role = req.authUser.role;
    if (role === 'SUPER_ADMIN') {
      next();
      return;
    }
    const shopId = req.body?.retailerId || req.params?.retailerId;
    if (hasModulePermission(req.effectivePermissions, module, action, shopId)) {
      next();
      return;
    }
    if (legacyAllowedRoles.includes(role) && hasModulePermission(req.effectivePermissions, module, action, shopId)) {
      next();
      return;
    }
    res.status(403).json({
      error: `Permission denied: ${module} -> ${action} required.`,
    });
  };
}

function validatePasswordAgainstPolicy(password: string, policy?: SecurityPolicy): string | null {
  const minLen = Math.max(6, policy?.minPasswordLength || 6);
  if (password.length < minLen) {
    return `Password must be at least ${minLen} characters.`;
  }
  if (policy?.requireUppercase && !/[A-Z]/.test(password)) {
    return 'Password must contain at least 1 uppercase letter (A-Z).';
  }
  if (policy?.requireNumber && !/[0-9]/.test(password)) {
    return 'Password must contain at least 1 numeric digit (0-9).';
  }
  if (policy?.requireSpecialChar && !/[^a-zA-Z0-9]/.test(password)) {
    return 'Password must contain at least 1 special character (!@#$...).';
  }
  return null;
}

function pushAudit(
  state: DbState,
  actor: { id?: string; employeeId?: string; name: string; role: UserRole },
  actionType: AuditLogEntry['actionType'],
  targetTitle: string,
  description: string,
  extra?: {
    badge?: string;
    amount?: number;
    module?: string;
    oldValue?: string;
    newValue?: string;
    reason?: string;
    relatedId?: string;
    recordId?: string;
    village?: string;
    shopkeeperName?: string;
    status?: string;
    approvalRef?: string;
    deviceInfo?: string;
    approvalDetails?: string;
    changeType?: AuditLogEntry['changeType'];
  }
): void {
  const nowIso = new Date().toISOString();
  const empId = actor.employeeId || (actor.id ? state.users.find((u) => u.id === actor.id)?.employeeId : undefined);
  const entry: AuditLogEntry = {
    id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    serverTime: nowIso,
    actorRole: actor.role,
    actorName: actor.name,
    actorId: actor.id,
    actorEmployeeId: empId,
    deviceInfo: extra?.deviceInfo,
    recordId: extra?.recordId || extra?.relatedId,
    village: extra?.village,
    shopkeeperName: extra?.shopkeeperName,
    status: extra?.status,
    approvalRef: extra?.approvalRef,
    changeType: extra?.changeType,
    module: extra?.module,
    actionType,
    targetTitle: scrubSensitiveAuditText(targetTitle),
    description: scrubSensitiveAuditText(description),
    badge: extra?.badge,
    amount: extra?.amount,
    oldValue: extra?.oldValue ? scrubSensitiveAuditText(extra.oldValue) : undefined,
    newValue: extra?.newValue ? scrubSensitiveAuditText(extra.newValue) : undefined,
    reason: extra?.reason ? scrubSensitiveAuditText(extra.reason) : undefined,
    relatedId: extra?.relatedId,
    approvalDetails: extra?.approvalDetails,
  };
  state.auditLogs.unshift(entry);
  if (state.auditLogs.length > 800) state.auditLogs.length = 800;
  erpEvents.emit('activity', entry);
}

function pushAlert(
  state: DbState,
  alert: Omit<SystemAlert, 'id' | 'createdAt' | 'status'> & { status?: SystemAlert['status'] }
): void {
  state.systemAlerts.unshift({
    ...alert,
    id: `alt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    status: alert.status || 'OPEN',
    createdAt: new Date().toISOString(),
  });
  if (state.systemAlerts.length > 300) state.systemAlerts.length = 300;
}

function pushNotif(
  state: DbState,
  notif: Omit<AppNotification, 'id' | 'timestamp' | 'isRead'>
): void {
  state.notifications.unshift({
    ...notif,
    id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    isRead: false,
  });
  if (state.notifications.length > 250) state.notifications.length = 250;
}

function calculateSchemesServer(
  items: { productId: string; quantity: number; cartons?: number; pieces?: number }[],
  retailerCategory: string,
  retailerId: string,
  state: DbState
) {
  let schemeDiscounts = 0;
  const freeItems: { productId: string; name: string; quantity: number }[] = [];
  const eligibleGifts: string[] = [];

  const subtotal = items.reduce((sum, item) => {
    const p = state.products.find((pr) => pr.id === item.productId);
    return sum + (p?.ratePerUnit || 0) * item.quantity;
  }, 0);

  const activeSchemes = state.schemes
    .filter((s) => s.isActive)
    .sort((a, b) => (a.priority || 10) - (b.priority || 10));

  for (const scheme of activeSchemes) {
    if (
      scheme.eligibleCategories.length > 0 &&
      !scheme.eligibleCategories.includes(retailerCategory as Retailer['category'])
    ) {
      continue;
    }
    if (
      scheme.eligibleRetailerIds &&
      scheme.eligibleRetailerIds.length > 0 &&
      !scheme.eligibleRetailerIds.includes(retailerId)
    ) {
      continue;
    }

    if ((scheme.type === 'BUY_X_GET_Y' || scheme.type === 'BUY_ONE_GET_ONE') && scheme.productIds?.length) {
      const buyQty = scheme.type === 'BUY_ONE_GET_ONE' ? 1 : scheme.buyQty || 1;
      const freeQty = scheme.type === 'BUY_ONE_GET_ONE' ? 1 : scheme.freeQty || 1;
      for (const item of items) {
        if (scheme.productIds.includes(item.productId)) {
          const basisQty =
            scheme.qtyBasis === 'CARTON' ? item.cartons || 0 : item.quantity;
          if (basisQty >= buyQty) {
            const mult = Math.floor(basisQty / buyQty);
            const totalFree = mult * freeQty;
            const fp = state.products.find((pr) => pr.id === (scheme.freeProductId || item.productId));
            freeItems.push({
              productId: fp?.id || item.productId,
              name: scheme.freeProductName || fp?.name || 'Free Item',
              quantity: totalFree,
            });
            schemeDiscounts += totalFree * (fp?.ratePerUnit || 0);
          }
        }
      }
    } else if (
      (scheme.type === 'PERCENT_DISCOUNT' || scheme.type === 'CARTON_BASED') &&
      scheme.discountPercent
    ) {
      if (scheme.productIds?.length) {
        let matchedSubtotal = 0;
        let matchedCartons = 0;
        for (const item of items) {
          if (scheme.productIds.includes(item.productId)) {
            const p = state.products.find((pr) => pr.id === item.productId);
            matchedSubtotal += (p?.ratePerUnit || 0) * item.quantity;
            matchedCartons += item.cartons || Math.floor(item.quantity / (p?.casePack || 1));
          }
        }
        const meetsMin = !scheme.minQty || matchedCartons >= scheme.minQty;
        if (matchedSubtotal > 0 && meetsMin) {
          const disc = (matchedSubtotal * scheme.discountPercent) / 100;
          schemeDiscounts += scheme.maxBenefitAmount ? Math.min(disc, scheme.maxBenefitAmount) : disc;
        }
      } else if (!scheme.minOrderValue || subtotal >= scheme.minOrderValue) {
        const disc = (subtotal * scheme.discountPercent) / 100;
        schemeDiscounts += scheme.maxBenefitAmount ? Math.min(disc, scheme.maxBenefitAmount) : disc;
      }
    } else if (
      (scheme.type === 'FLAT_SLAB_CASHBACK' ||
        scheme.type === 'FIXED_DISCOUNT' ||
        scheme.type === 'FESTIVAL_SCHEME') &&
      scheme.flatDiscountAmount
    ) {
      let relevantVal = subtotal;
      if (scheme.category) {
        relevantVal = items.reduce((sum, item) => {
          const p = state.products.find((pr) => pr.id === item.productId);
          return p && p.category === scheme.category ? sum + (p.ratePerUnit || 0) * item.quantity : sum;
        }, 0);
      }
      if (!scheme.minOrderValue || relevantVal >= scheme.minOrderValue) {
        schemeDiscounts += scheme.flatDiscountAmount;
      }
    } else if (scheme.type === 'TARGET_GIFT' && scheme.productIds?.length && scheme.targetCases) {
      for (const item of items) {
        if (scheme.productIds.includes(item.productId)) {
          const p = state.products.find((pr) => pr.id === item.productId);
          const cases = item.cartons || Math.floor(item.quantity / (p?.casePack || 1));
          if (cases >= scheme.targetCases && scheme.targetGiftName) {
            eligibleGifts.push(scheme.targetGiftName);
          }
        }
      }
    }
  }

  return {
    schemeDiscounts: Number(schemeDiscounts.toFixed(2)),
    freeItems,
    eligibleGifts,
  };
}

// Generate a valid minimal binary PDF document for stored/proxied BUSY invoices
function buildMinimalPdfBuffer(lines: string[]): Buffer {
  const esc = (s: string) =>
    s
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');

  let content = 'BT\n/F1 13 Tf\n48 760 Td\n18 TL\n';
  lines.forEach((line, idx) => {
    if (idx === 1) content += '/F1 10 Tf\n15 TL\n';
    content += `(${esc(line)}) Tj\nT*\n`;
  });
  content += 'ET\n';

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(content, 'utf8')} >>\nstream\n${content}endstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

async function startServer() {
  const app = express();
  app.use(
    express.json({
      limit: '30mb',
      verify: (req, _res, buf) => {
        (req as AuthedRequest & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );

  // Strict Financial & Operational Isolation Guard for DESIGN_MANAGER
  app.use((req, res, next) => {
    const token = getTokenFromReq(req);
    if (!token) {
      next();
      return;
    }
    const actor = getSessionUser(token);
    if (!actor || actor.role !== 'DESIGN_MANAGER') {
      next();
      return;
    }
    const blockedPrefixes = [
      '/api/orders',
      '/api/invoices',
      '/api/payments',
      '/api/collections',
      '/api/salesman-collections',
      '/api/cash-handover',
      '/api/expenses',
      '/api/payroll',
      '/api/credit',
      '/api/security-policy',
      '/api/admin',
      '/api/schemes',
      '/api/packing',
      '/api/delivery',
      '/api/villages',
      '/api/salesman',
      '/api/retailers',
      '/api/users',
      '/api/sessions',
      '/api/backups',
      '/api/settings',
    ];
    const designAllowedAdminPaths = ['/api/admin/categories', '/api/admin/brands'];
    if (
      !designAllowedAdminPaths.some((ap) => req.path.startsWith(ap)) &&
      blockedPrefixes.some((pfx) => req.path.startsWith(pfx))
    ) {
      res.status(403).json({
        error: 'Access Denied: Website & Design Manager accounts are strictly isolated from ERP billing, BUSY invoices, financial ledgers, credit limits, and Admin controls.',
      });
      return;
    }
    next();
  });

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'Monika Industries ERP', time: new Date().toISOString() });
  });

  // Public Catalog (strictly no sensitive rates, no stock, no passwords)
  app.get('/api/public/catalog', (_req, res) => {
    const state = loadState();
    res.json(buildPublicCatalog(state));
  });

  // Public Active Village Master list (strictly sanitized — zero Beat/Salesman/Area exposure)
  app.get('/api/public/villages', (_req, res) => {
    const state = loadState();
    const cat = buildPublicCatalog(state);
    res.json({ villages: cat.activeVillages || [] });
  });

  // Public Customer / Bulk Trade Enquiry Capture
  app.post('/api/public/enquiry', (req, res) => {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const phone = String(b.phone || '').replace(/\D/g, '').slice(-10);
    const message = String(b.message || '').trim();
    if (!name || phone.length < 10 || !message) {
      res.status(400).json({ error: 'Name, 10-digit Mobile Number, and Enquiry Message are required.' });
      return;
    }
    const state = loadState();
    const enq: CustomerEnquiry = {
      id: `enq-${Date.now()}`,
      name,
      shopName: b.shopName ? String(b.shopName).trim() : undefined,
      phone,
      city: b.city ? String(b.city).trim() : undefined,
      message,
      source: b.source === 'CATALOGUE' ? 'CATALOGUE' : 'LANDING_PAGE',
      status: 'NEW',
      createdAt: new Date().toISOString(),
    };
    state.customerEnquiries.unshift(enq);
    pushNotif(state, {
      title: 'New Website Trade Enquiry',
      message: `${enq.name}${enq.shopName ? ` (${enq.shopName})` : ''} submitted an enquiry (${enq.phone}).`,
      hindiMessage: `नई व्यापारिक पूछताछ: ${enq.name} (${enq.phone}) ने वेबसाइट पर संदेश भेजा है।`,
      type: 'ORDER',
      targetRole: 'ADMIN',
      relatedId: enq.id,
    });
    saveState(state);
    res.status(201).json({ success: true, enquiry: enq });
  });

  // Public Self Registration for New Shopkeeper (Always PENDING_APPROVAL, Compulsory Village Master + Encrypted KYC)
  app.post('/api/public/register-shopkeeper', (req, res) => {
    const ipKey = String(req.ip || 'unknown');
    const regLimit = checkAuthRateLimit('public_register', ipKey, 10, 30 * 60 * 1000);
    if (!regLimit.allowed) {
      res.status(429).json({
        error: `Too many registration requests. Please try again in ${Math.ceil(regLimit.retryAfterSeconds / 60)} minute(s).`,
      });
      return;
    }
    const body = req.body || {};
    const phone = String(body.phone || '').replace(/\D/g, '').slice(-10);
    const alternatePhone = body.alternatePhone ? String(body.alternatePhone).replace(/\D/g, '').slice(-10) : undefined;
    const gst = String(body.gstNumber || '').trim().toUpperCase();
    const pan = body.panCard || body.panNumber ? String(body.panCard || body.panNumber).trim().toUpperCase() : undefined;
    const email = body.email ? String(body.email).trim().toLowerCase() : undefined;
    const rawPassword = typeof body.password === 'string' ? body.password : '';
    if (!body.shopName || !body.ownerName || phone.length < 10 || !body.address) {
      res.status(400).json({ error: 'Shop Name, Shopkeeper Name, 10-digit Mobile, and Full Address are required.' });
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'मान्य Email Address दर्ज करना अनिवार्य है (Welcome Email व Account Recovery के लिए)।' });
      return;
    }
    if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
      res.status(400).json({ error: 'मान्य PAN Number दर्ज करें (e.g. ABCDE1234F)।' });
      return;
    }

    const state = loadState();
    let pendingPasswordHash: string | undefined;
    if (rawPassword) {
      const policyErr = validatePasswordAgainstPolicy(rawPassword, state.securityPolicy);
      if (policyErr) {
        res.status(400).json({ error: policyErr });
        return;
      }
      pendingPasswordHash = hashPassword(rawPassword);
    }
    const villageId = String(body.villageId || '').trim();
    if (!villageId) {
      res.status(400).json({ error: 'कृपया Village Master सूची से गाँव चुनना अनिवार्य है। कस्टम गाँव बनाने की अनुमति नहीं है।' });
      return;
    }
    const villageRec = state.villages.find((v) => v.id === villageId && v.isActive !== false);
    if (!villageRec) {
      res.status(400).json({ error: 'चयनित गाँव सक्रिय Village Master में नहीं मिला। केवल Admin/Biller द्वारा बनाया गया गाँव चुनें।' });
      return;
    }
    const pincode = String(body.pincode || villageRec.pincode || '').replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(pincode)) {
      res.status(400).json({ error: '6-अंकीय मान्य PIN Code अनिवार्य है।' });
      return;
    }
    const photoUrlRaw = body.photoUrl ? String(body.photoUrl).trim() : undefined;
    if (
      photoUrlRaw &&
      !/^(https?:\/\/|\/api\/media\/|\/assets\/|data:image\/(?:png|jpeg|jpg|webp);base64,)/i.test(photoUrlRaw)
    ) {
      res.status(400).json({ error: 'Invalid shop photo URL/format.' });
      return;
    }

    const rawKycUploads: Array<{ docType: KycDocType; dataUrl: string; originalName?: string }> = [];
    const incomingFiles = body.kycFiles || {};
    const docTypesList: KycDocType[] = ['SHOP_PHOTO', 'OWNER_PHOTO', 'AADHAAR_FRONT', 'AADHAAR_BACK', 'PAN_CARD', 'GST_CERTIFICATE'];
    for (const dt of docTypesList) {
      const entry = incomingFiles[dt];
      if (entry && entry.dataUrl) {
        rawKycUploads.push({ docType: dt, dataUrl: String(entry.dataUrl), originalName: entry.originalName });
      }
    }
    if (Array.isArray(body.kycDocumentsUpload)) {
      for (const item of body.kycDocumentsUpload) {
        if (item?.docType && docTypesList.includes(item.docType) && item?.dataUrl) {
          rawKycUploads.push({ docType: item.docType, dataUrl: String(item.dataUrl), originalName: item.originalName });
        }
      }
    }

    const kycConsentGiven = Boolean(body.kycConsentGiven);
    if (rawKycUploads.length > 0 && !kycConsentGiven) {
      res.status(400).json({ error: 'KYC दस्तावेज सबमिट करने से पहले स्पष्ट सहमति (KYC & Privacy Consent) देना अनिवार्य है।' });
      return;
    }

    const parsedDocs: Array<{ docType: KycDocType; mimeType: string; buffer: Buffer; originalName: string }> = [];
    for (const up of rawKycUploads) {
      const parsed = parseAndValidateKycFileDataUrl(
        up.dataUrl,
        up.originalName,
        up.docType !== 'SHOP_PHOTO' && up.docType !== 'OWNER_PHOTO'
      );
      if ('error' in parsed) {
        res.status(400).json({ error: `${up.docType}: ${parsed.error}` });
        return;
      }
      parsedDocs.push({ docType: up.docType, ...parsed });
    }

    const dupPhone = state.retailers.find((r) => r.phone.replace(/\D/g, '').slice(-10) === phone);
    if (dupPhone) {
      res.status(409).json({ error: 'यह मोबाइल नंबर पहले से पंजीकृत है (Duplicate Mobile Number).' });
      return;
    }
    if (gst) {
      const dupGst = state.retailers.find((r) => (r.gstNumber || '').toUpperCase() === gst);
      if (dupGst) {
        res.status(409).json({ error: 'यह GST नंबर पहले से किसी अन्य दुकान पर दर्ज है (Duplicate GST).' });
        return;
      }
    }

    const now = new Date().toISOString();
    const nextNum = state.retailers.length + 1;
    const retailerId = `ret-${Date.now()}`;
    const savedDocSummaries = parsedDocs.map((pd) =>
      saveEncryptedKycDoc({
        retailerId,
        docType: pd.docType,
        originalName: pd.originalName,
        mimeType: pd.mimeType,
        buffer: pd.buffer,
      })
    );

    const hasAllCoreKyc =
      savedDocSummaries.some((d) => d.docType === 'SHOP_PHOTO') &&
      savedDocSummaries.some((d) => d.docType === 'OWNER_PHOTO') &&
      savedDocSummaries.some((d) => d.docType === 'AADHAAR_FRONT') &&
      savedDocSummaries.some((d) => d.docType === 'AADHAAR_BACK') &&
      savedDocSummaries.some((d) => d.docType === 'PAN_CARD');

    const newRet: Retailer = {
      id: retailerId,
      retailerCode: `MI-RET-${String(nextNum).padStart(4, '0')}`,
      shopName: String(body.shopName).trim(),
      ownerName: String(body.ownerName).trim(),
      phone,
      whatsappNumber: String(body.whatsappNumber || phone).replace(/\D/g, '').slice(-10),
      alternatePhone: alternatePhone && alternatePhone.length >= 10 ? alternatePhone : undefined,
      email,
      gstNumber: gst || undefined,
      gstRegistrationType: body.gstRegistrationType || (gst ? 'REGULAR' : 'UNREGISTERED'),
      panCard: pan,
      panNumber: pan,
      aadharCard: body.aadharCard ? String(body.aadharCard).replace(/\s+/g, '') : undefined,
      aadharNumber: body.aadharCard ? String(body.aadharCard).replace(/\s+/g, '') : undefined,
      businessType: String(body.businessType || 'Retail Kirana Store').trim(),
      billingName: body.billingName || String(body.shopName).trim(),
      billingAddress: body.billingAddress || String(body.address).trim(),
      deliveryAddress: body.deliveryAddress || String(body.address).trim(),
      address: String(body.address).trim(),
      village: villageRec.name,
      villageId: villageRec.id,
      tehsil: villageRec.tehsil || (body.tehsil ? String(body.tehsil).trim() : undefined),
      district: villageRec.district || (body.district ? String(body.district).trim() : undefined),
      state: body.state || 'Rajasthan',
      pincode,
      remarks: body.remarks ? String(body.remarks).trim() : undefined,
      beatId: '',
      assignedSalesmanId: undefined,
      category: body.category || 'RETAILER',
      creditLimit: 0,
      requestedCreditLimit: Number(body.requestedCreditLimit || body.creditLimit || 25000),
      currentDue: 0,
      loyaltyPoints: 0,
      lat: Number(body.lat || 28.6139),
      lng: Number(body.lng || 77.209),
      photoUrl: photoUrlRaw,
      kycDocs: body.kycDocs,
      kycStatus: hasAllCoreKyc ? 'PENDING_KYC' : 'NEW_REGISTRATION',
      kycConsentGiven: kycConsentGiven,
      kycConsentAt: kycConsentGiven ? now : undefined,
      kycDocuments: savedDocSummaries.length > 0 ? savedDocSummaries : listKycDocSummariesForRetailer(retailerId),
      kycHistory: [
        {
          id: `kych-${Date.now()}`,
          action: 'SUBMITTED',
          actorId: 'public-self',
          actorName: String(body.ownerName).trim(),
          actorRole: 'PUBLIC',
          remarks: `Submitted ${savedDocSummaries.length} encrypted KYC document(s) via Registration Form`,
          timestamp: now,
        },
      ],
      welcomeEmailStatus: 'NOT_SENT',
      createdAt: now,
      applicationStatus: 'PENDING',
      status: 'PENDING_APPROVAL',
      pendingPasswordHash,
      registrationSource: 'SELF_WEB',
      approvalHistory: [
        {
          id: `ah-${Date.now()}`,
          action: 'SUBMITTED',
          villageId: villageRec.id,
          villageName: villageRec.name,
          note: `Submitted via Shopkeeper Registration Form (Village Master + ${savedDocSummaries.length} Encrypted KYC Docs)`,
          actorId: 'public-self',
          actorName: String(body.ownerName).trim(),
          actorRole: 'RETAILER',
          timestamp: now,
        },
      ],
    };

    state.retailers.unshift(newRet);
    if (!villageRec.assignedShopIds.includes(newRet.id)) {
      villageRec.assignedShopIds.push(newRet.id);
    }
    pushNotif(state, {
      title: 'New Shopkeeper Application + KYC',
      message: `${newRet.shopName} (${villageRec.name} · ${pincode} · ${newRet.phone}) applied with ${savedDocSummaries.length} KYC doc(s).`,
      hindiMessage: `नया दुकानदार आवेदन + KYC: ${newRet.shopName} (${villageRec.name}) सत्यापन हेतु लंबित।`,
      type: 'ORDER',
      targetRole: 'ADMIN',
      relatedId: newRet.id,
    });
    const permittedBillers = state.users.filter(
      (u) =>
        u.role === 'BILLER' &&
        u.status === 'ACTIVE' &&
        (getEffectiveBillerPerms(u).manageRetailerApprovals !== false ||
          state.companySettings.rolePermissions?.billerCanApproveRetailers)
    );
    permittedBillers.forEach((bUser) => {
      pushNotif(state, {
        title: 'New Shopkeeper Application + KYC',
        message: `${newRet.shopName} (${villageRec.name}) pending KYC verification & approval.`,
        hindiMessage: `नया दुकानदार आवेदन (${newRet.shopName}, गाँव ${villageRec.name}) KYC सत्यापन हेतु लंबित।`,
        type: 'ORDER',
        targetRole: 'BILLER',
        targetUserId: bUser.id,
        relatedId: newRet.id,
      });
    });
    pushAudit(
      state,
      { name: newRet.ownerName, role: 'RETAILER' },
      'SHOPKEEPER_APPROVE',
      `New Self Registration: ${newRet.shopName}`,
      `मोबाइल ${phone} | गाँव ${villageRec.name} (${pincode}) | KYC Docs: ${savedDocSummaries.length}`,
      { badge: 'Pending KYC', village: villageRec.name, shopkeeperName: newRet.shopName }
    );
    saveState(state);
    res.status(201).json({
      success: true,
      retailerId: newRet.id,
      retailerCode: newRet.retailerCode,
      status: 'PENDING_APPROVAL',
      kycStatus: newRet.kycStatus,
      kycDocsUploaded: savedDocSummaries.length,
    });
  });

  // Public Shopkeeper Application Status Lookup (Requires both Application Code + Registered Mobile)
  app.post('/api/public/registration-status', (req, res) => {
    const ipKey = String(req.ip || 'unknown');
    const lim = checkAuthRateLimit('reg_status', ipKey, 15, 15 * 60 * 1000);
    if (!lim.allowed) {
      res.status(429).json({
        error: `Too many status checks. Please try again in ${lim.retryAfterSeconds}s.`,
      });
      return;
    }
    const code = String(req.body?.retailerCode || '').trim().toUpperCase();
    const phone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
    if (!code || phone.length < 10) {
      res.status(400).json({ error: 'Application Code (e.g. MI-RET-0001) and 10-digit Mobile Number are required.' });
      return;
    }
    const state = loadState();
    const ret = state.retailers.find(
      (r) =>
        (r.retailerCode || '').toUpperCase() === code &&
        r.phone.replace(/\D/g, '').slice(-10) === phone
    );
    if (!ret) {
      res.status(404).json({ error: 'No matching shopkeeper application found for the provided Code and Mobile Number.' });
      return;
    }
    const effectiveStatus =
      ret.applicationStatus === 'REJECTED' || ret.kycStatus === 'REJECTED'
        ? 'REJECTED'
        : ret.status === 'APPROVED'
        ? 'APPROVED'
        : ret.status === 'BLOCKED'
        ? 'BLOCKED'
        : 'PENDING_APPROVAL';
    res.json({
      retailerCode: ret.retailerCode,
      shopName: ret.shopName,
      village: ret.village,
      status: effectiveStatus,
      applicationStatus: ret.applicationStatus || (ret.status === 'APPROVED' ? 'APPROVED' : 'PENDING'),
      kycStatus: ret.kycStatus || 'NEW_REGISTRATION',
      rejectionReason:
        effectiveStatus === 'REJECTED' ? ret.kycRejectionReason || ret.reviewNote || 'Application was not approved.' : undefined,
      missingDocumentsRequested: ret.missingDocumentsRequested || [],
      loginId: effectiveStatus === 'APPROVED' ? ret.loginId : undefined,
    });
  });

  // Public Auth Configuration (Non-sensitive flags for Email OTP & Password Policy)
  app.get('/api/auth/config', (_req, res) => {
    const state = loadState();
    const smtpReady = isSmtpConfigured();
    res.json({
      emailOtpEnabled: smtpReady,
      passwordResetEmailEnabled: smtpReady,
      passwordPolicy: {
        minLength: Math.max(6, state.securityPolicy?.minPasswordLength || 6),
        requireUppercase: Boolean(state.securityPolicy?.requireUppercase),
        requireNumber: Boolean(state.securityPolicy?.requireNumber),
        requireSpecial: Boolean(state.securityPolicy?.requireSpecialChar),
      },
    });
  });

  // Read-only Password Reset / Setup Token Verification (never consumes token)
  app.get('/api/auth/verify-reset-token', (req, res) => {
    const token = String(req.query?.token || '').trim();
    if (!token) {
      res.status(400).json({ valid: false, message: 'Reset token is missing.' });
      return;
    }
    const status = peekPasswordResetToken(token);
    if (!status.valid) {
      res.json({
        valid: false,
        expired: Boolean(status.expired),
        message: status.expired
          ? 'This password reset link has expired. Please request a new reset link.'
          : 'This password reset link is invalid or has already been used.',
      });
      return;
    }
    res.json({ valid: true });
  });

  // Auth Routes
  app.post('/api/auth/login', (req, res) => {
    const ipKey = String(req.ip || 'unknown');
    const ipLimit = checkAuthRateLimit('login_ip', ipKey, 40, 15 * 60 * 1000);
    if (!ipLimit.allowed) {
      res.status(429).json({
        error: `Too many login attempts from this network. Try again in ${Math.ceil(ipLimit.retryAfterSeconds / 60)} minute(s).`,
      });
      return;
    }
    const idOrPhone = String(req.body?.idOrPhone || '').trim();
    const password = String(req.body?.password || '');
    const rememberMe = Boolean(req.body?.rememberMe);
    if (!idOrPhone || !password) {
      res.status(400).json({ error: 'Login ID / Employee ID / Email / Phone and Password are required.' });
      return;
    }

    const lock = checkLoginLockout(idOrPhone);
    if (lock.locked) {
      res.status(429).json({
        error: `Too many failed login attempts. Try again in ${Math.ceil(lock.remainingSeconds / 60)} minutes.`,
      });
      return;
    }

    const state = loadState();
    const norm = idOrPhone.toLowerCase();
    const digits = idOrPhone.replace(/\D/g, '').slice(-10);

    const user = state.users.find(
      (u) =>
        (u.username || '').toLowerCase() === norm ||
        (u.employeeId || '').toLowerCase() === norm ||
        (u.email || '').toLowerCase() === norm ||
        u.id.toLowerCase() === norm ||
        (digits.length >= 10 && u.phone.replace(/\D/g, '').slice(-10) === digits)
    );

    if (!user) {
      // Check if a newly self-registered shopkeeper with verified password is still awaiting approval
      const pendingRet = state.retailers.find(
        (r) =>
          r.status !== 'APPROVED' &&
          r.pendingPasswordHash &&
          (((r.email || '').toLowerCase() === norm) ||
            (digits.length >= 10 && r.phone.replace(/\D/g, '').slice(-10) === digits) ||
            (r.retailerCode || '').toLowerCase() === norm)
      );
      if (pendingRet && pendingRet.pendingPasswordHash && verifyPassword(password, pendingRet.pendingPasswordHash)) {
        if (pendingRet.applicationStatus === 'REJECTED' || pendingRet.kycStatus === 'REJECTED') {
          res.status(403).json({
            error: pendingRet.kycRejectionReason
              ? `आपका दुकानदार आवेदन अस्वीकृत किया गया है: ${pendingRet.kycRejectionReason}`
              : 'आपका दुकानदार आवेदन अस्वीकृत किया गया है। कृपया सहायता डेस्क से संपर्क करें।',
          });
          return;
        }
        res.status(403).json({
          error: 'आपका दुकानदार पंजीकरण अभी Admin / Biller Approval के लिए लंबित है। स्वीकृति के बाद आप लॉगिन कर सकेंगे।',
        });
        return;
      }
    }

    if (!user || !verifyPassword(password, user.passwordHash)) {
      const attempt = recordFailedLoginAttempt(idOrPhone);
      if (attempt.locked) {
        pushAlert(state, {
          type: 'FAILED_LOGIN_ATTEMPTS',
          severity: 'HIGH',
          title: `Account Lockout Triggered: ${idOrPhone}`,
          description: `${attempt.attempts} consecutive failed password login attempts detected from IP ${req.ip || 'unknown'}.`,
          relatedId: user?.id,
        });
        pushAudit(
          state,
          { id: user?.id, name: user?.name || idOrPhone, role: user?.role || 'RETAILER' },
          'SECURITY_EVENT',
          `Failed Login Lockout: ${idOrPhone}`,
          `Locked after ${attempt.attempts} failed attempts`,
          { module: 'SECURITY' }
        );
        saveState(state);
      }
      res.status(401).json({
        error: attempt.locked
          ? `${attempt.attempts} गलत प्रयासों के कारण खाता अस्थायी रूप से लॉक किया गया है।`
          : `गलत Login ID या पासवर्ड। शेष प्रयास: ${attempt.attemptsLeft}`,
      });
      return;
    }

    if (user.role === 'SALESMAN' && user.isApproved === false) {
      res.status(403).json({ error: 'नया सेल्समैन खाता अभी Admin Approval के लिए लंबित है।' });
      return;
    }

    if (isUserAccountBlocked(user, state)) {
      res.status(403).json({
        error: user.blockReason
          ? `खाता अवरुद्ध है (${user.blockReason})। एडमिन से संपर्क करें।`
          : `आपका खाता सक्रिय नहीं है (${user.employmentStatus || user.status})। एडमिन से संपर्क करें।`,
      });
      return;
    }

    if (
      user.role === 'SALESMAN' &&
      Array.isArray(user.allowedLoginMethods) &&
      !user.allowedLoginMethods.includes('PASSWORD')
    ) {
      res.status(403).json({
        error: 'आपके खाते के लिए ID/Password लॉगिन बंद है। कृपया Registered Email OTP से लॉगिन करें।',
      });
      return;
    }

    if (user.role === 'RETAILER' && user.retailerId) {
      const ret = state.retailers.find((r) => r.id === user.retailerId);
      if (
        ret &&
        (ret.fullLoginLocked ||
          ret.status === 'BLOCKED' ||
          ret.holdMode === 'LOGIN_BLOCK' ||
          ret.holdMode === 'INACTIVE_CLOSED')
      ) {
        res.status(403).json({
          error: ret.fullLockReason || ret.orderLockReason
            ? `खाता पूरी तरह लॉक/निष्क्रिय है: ${ret.fullLockReason || ret.orderLockReason}`
            : 'आपका दुकानदार खाता ब्लॉक/लॉक है। कृपया बिलिंग डेस्क या एडमिन से संपर्क करें।',
        });
        return;
      }
      if (ret && ret.status !== 'APPROVED') {
        res.status(403).json({
          error: 'आपका आवेदन अभी Admin Approval के लिए लंबित है।',
        });
        return;
      }
      if (ret) {
        ret.lastLoginAt = new Date().toISOString();
      }
    }

    if (
      user.mustChangePassword &&
      user.tempPasswordExpiresAt &&
      Date.now() > Date.parse(user.tempPasswordExpiresAt)
    ) {
      res.status(403).json({
        error: 'आपका अस्थायी पासवर्ड (Temporary Password) समाप्त हो चुका है। कृपया नया Password Reset Link या पासवर्ड अनुरोध भेजें।',
      });
      return;
    }

    clearLoginAttempts(idOrPhone);
    const nowIso = new Date().toISOString();
    const deviceInfo = String(req.headers['user-agent'] || 'Web Browser').slice(0, 100);
    user.lastLoginAt = nowIso;
    user.lastActivityAt = nowIso;
    user.currentTaskLabel = 'Logged in';
    user.loginHistory = [
      {
        timestamp: nowIso,
        method: 'PASSWORD' as const,
        device: deviceInfo.slice(0, 75),
        ip: req.ip,
      },
      ...(user.loginHistory || []),
    ].slice(0, 20);
    pushAudit(state, user, 'SECURITY_EVENT', `User Login: ${user.name}`, `${user.role} logged in via Password`, {
      module: 'AUTH',
      deviceInfo: deviceInfo.slice(0, 80),
      status: 'LOGIN_SUCCESS',
    });
    saveState(state);

    const token = createSession(user, {
      deviceInfo,
      ipAddress: req.ip || '127.0.0.1',
      loginMethod: 'PASSWORD',
      expiryHours: rememberMe ? 24 * 30 : 12,
    });
    setSessionCookie(res, token, rememberMe);
    res.json({
      token,
      user: sanitizeUser(user, user.role, user.id),
      bootstrap: buildUserBootstrap(state, user, null),
    });
  });

  app.post('/api/auth/request-otp', async (req, res) => {
    const ipKey = String(req.ip || 'unknown');
    const ipLim = checkAuthRateLimit('otp_req_ip', ipKey, 15, 15 * 60 * 1000);
    if (!ipLim.allowed) {
      res.status(429).json({
        error: `Too many OTP requests. Please wait ${ipLim.retryAfterSeconds} seconds.`,
        retryAfterSeconds: ipLim.retryAfterSeconds,
      });
      return;
    }

    if (!isSmtpConfigured()) {
      res.status(503).json({
        error: 'Email OTP login is currently unavailable because SMTP email delivery is not configured on the server. Please sign in using Password Login.',
        smtpConfigured: false,
      });
      return;
    }

    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const purpose = req.body?.purpose === 'RESET' ? 'RESET' : 'LOGIN';
    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      res.status(400).json({ error: 'Please enter a valid registered email address.' });
      return;
    }

    const cooldown = getOtpCooldownRemaining(rawEmail, 60);
    if (cooldown > 0) {
      res.status(429).json({
        error: `Please wait ${cooldown} seconds before requesting another OTP.`,
        retryAfterSeconds: cooldown,
      });
      return;
    }

    const emailLim = checkAuthRateLimit('otp_req_email', rawEmail, 5, 15 * 60 * 1000);
    if (!emailLim.allowed) {
      res.status(429).json({
        error: `Too many OTP requests for this email. Please try again in ${Math.ceil(emailLim.retryAfterSeconds / 60)} minute(s).`,
        retryAfterSeconds: emailLim.retryAfterSeconds,
      });
      return;
    }

    const state = loadState();
    const user = state.users.find((u) => (u.email || '').trim().toLowerCase() === rawEmail);
    const eligible =
      Boolean(user) &&
      !(user!.role === 'SALESMAN' && user!.isApproved === false) &&
      !isUserAccountBlocked(user!, state) &&
      !(
        purpose === 'LOGIN' &&
        Array.isArray(user!.allowedLoginMethods) &&
        !user!.allowedLoginMethods.includes('EMAIL_OTP')
      );

    if (eligible && user) {
      const otp = storeOtp(rawEmail, purpose);
      await sendEmailOtpEmail({
        toEmail: rawEmail,
        recipientName: user.name,
        otp,
        expiryMinutes: 10,
        purpose,
      });
      pushAudit(
        state,
        { id: user.id, name: user.name, role: user.role },
        'SECURITY_EVENT',
        `Email OTP Dispatched (${purpose})`,
        `Verification code sent to registered email`,
        { module: 'AUTH' }
      );
      saveState(state);
    }

    // Non-enumerating generic response so unregistered emails are never revealed
    res.json({
      success: true,
      smtpConfigured: true,
      cooldownSeconds: 60,
      message:
        'If this email address is registered and eligible, a 6-digit verification OTP has been sent to your inbox.',
    });
  });

  app.post('/api/auth/login-otp', (req, res) => {
    const ipKey = String(req.ip || 'unknown');
    const ipLim = checkAuthRateLimit('otp_verify_ip', ipKey, 20, 15 * 60 * 1000);
    if (!ipLim.allowed) {
      res.status(429).json({
        error: `Too many OTP verification attempts. Please wait ${ipLim.retryAfterSeconds} seconds.`,
      });
      return;
    }
    if (!isSmtpConfigured()) {
      res.status(503).json({
        error: 'Email OTP login is currently unavailable because SMTP email delivery is not configured on the server.',
      });
      return;
    }
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const otp = String(req.body?.otp || '').trim();
    const rememberMe = Boolean(req.body?.rememberMe);
    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) || !/^\d{6}$/.test(otp)) {
      res.status(400).json({ error: 'Valid registered Email Address and 6-digit OTP are required.' });
      return;
    }
    const valid = verifyOtpCode(rawEmail, otp, 'LOGIN');
    if (!valid) {
      res.status(401).json({ error: 'Invalid or expired OTP. Please check the code or request a new OTP.' });
      return;
    }
    const state = loadState();
    const user = state.users.find((u) => (u.email || '').trim().toLowerCase() === rawEmail);

    if (
      !user ||
      isUserAccountBlocked(user, state) ||
      (user.role === 'SALESMAN' && user.isApproved === false)
    ) {
      res.status(403).json({ error: 'खाता सक्रिय, स्वीकृत या अनब्लॉक नहीं है।' });
      return;
    }
    if (user.role === 'RETAILER' && user.retailerId) {
      const ret = state.retailers.find((r) => r.id === user.retailerId);
      if (
        ret &&
        (ret.fullLoginLocked ||
          ret.status === 'BLOCKED' ||
          ret.holdMode === 'LOGIN_BLOCK' ||
          ret.holdMode === 'INACTIVE_CLOSED')
      ) {
        res.status(403).json({
          error: ret.fullLockReason || ret.orderLockReason
            ? `खाता पूरी तरह लॉक है: ${ret.fullLockReason || ret.orderLockReason}`
            : 'आपका दुकानदार खाता पूरी तरह लॉक है।',
        });
        return;
      }
      if (ret && ret.status !== 'APPROVED') {
        res.status(403).json({ error: 'दुकानदार खाता स्वीकृत या सक्रिय नहीं है।' });
        return;
      }
      if (ret) {
        ret.lastLoginAt = new Date().toISOString();
      }
    }
    const nowIso = new Date().toISOString();
    const deviceInfo = String(req.headers['user-agent'] || 'Web Browser').slice(0, 100);
    user.lastLoginAt = nowIso;
    user.lastActivityAt = nowIso;
    user.currentTaskLabel = 'Logged in via Email OTP';
    user.loginHistory = [
      {
        timestamp: nowIso,
        method: 'EMAIL_OTP' as const,
        device: deviceInfo.slice(0, 75),
        ip: req.ip,
      },
      ...(user.loginHistory || []),
    ].slice(0, 20);
    pushAudit(state, user, 'SECURITY_EVENT', `User Login: ${user.name}`, `${user.role} logged in via Email OTP`, {
      module: 'AUTH',
      deviceInfo: deviceInfo.slice(0, 80),
      status: 'LOGIN_SUCCESS',
    });
    saveState(state);
    const token = createSession(user, {
      deviceInfo,
      ipAddress: req.ip || '127.0.0.1',
      loginMethod: 'EMAIL_OTP',
      expiryHours: rememberMe ? 24 * 30 : 12,
    });
    setSessionCookie(res, token, rememberMe);
    res.json({
      token,
      user: sanitizeUser(user, user.role, user.id),
      bootstrap: buildUserBootstrap(state, user, null),
    });
  });

  app.post('/api/auth/request-reset-link', async (req, res) => {
    const ipKey = String(req.ip || 'unknown');
    const ipLim = checkAuthRateLimit('reset_req_ip', ipKey, 10, 15 * 60 * 1000);
    if (!ipLim.allowed) {
      res.status(429).json({
        error: `Too many password reset requests. Please try again in ${Math.ceil(ipLim.retryAfterSeconds / 60)} minute(s).`,
        retryAfterSeconds: ipLim.retryAfterSeconds,
      });
      return;
    }

    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid registered email address.' });
      return;
    }

    if (!isSmtpConfigured()) {
      res.status(503).json({
        error: 'Automatic password reset emails are currently unavailable because the email service is not configured. Please submit a reset request to Admin / Billing Desk or contact support.',
        smtpConfigured: false,
      });
      return;
    }

    const emailLim = checkAuthRateLimit('reset_req_email', email, 4, 15 * 60 * 1000);
    if (!emailLim.allowed) {
      res.status(429).json({
        error: `Please wait before requesting another password reset email.`,
        retryAfterSeconds: emailLim.retryAfterSeconds,
      });
      return;
    }

    const state = loadState();
    const user = state.users.find((u) => (u.email || '').trim().toLowerCase() === email);
    if (user && !isUserAccountBlocked(user, state)) {
      const { token, expiresAt } = createPasswordResetToken(user.id, user.email, user.name);
      const portalBase = resolvePublicPortalUrl(req.headers.origin as string | undefined);
      const resetUrl = `${portalBase}/?resetToken=${encodeURIComponent(token)}`;
      await sendPasswordResetLinkEmail({
        toEmail: email,
        recipientName: user.name,
        loginId: user.username || user.employeeId,
        resetUrl,
        expiryMinutes: 60,
      });
      pushAudit(
        state,
        { id: user.id, name: user.name, role: user.role },
        'SECURITY_EVENT',
        `Password Reset Link Sent: ${user.name}`,
        `One-time reset link emailed (valid until ${new Date(expiresAt).toLocaleString()})`,
        { module: 'SECURITY' }
      );
      saveState(state);
    }

    // Never expose reset token/URL or whether an email exists in the public response
    res.json({
      success: true,
      smtpConfigured: true,
      cooldownSeconds: 60,
      message:
        'If an account matches this email address, a one-time password reset link has been sent to your inbox.',
    });
  });

  app.post('/api/auth/reset-by-token', (req, res) => {
    const token = String(req.body?.token || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (!token || !newPassword) {
      res.status(400).json({ error: 'Reset token and newPassword are required.' });
      return;
    }
    const state = loadState();
    const policyErr = validatePasswordAgainstPolicy(newPassword, state.securityPolicy);
    if (policyErr) {
      res.status(400).json({ error: policyErr });
      return;
    }
    const verified = consumePasswordResetToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Invalid or expired password reset link.' });
      return;
    }
    const user = state.users.find((u) => u.id === verified.userId);
    if (!user) {
      res.status(404).json({ error: 'User account no longer exists.' });
      return;
    }
    user.passwordHash = hashPassword(newPassword);
    user.mustChangePassword = false;
    user.passwordLastChangedAt = new Date().toISOString();
    revokeAllUserSessions(user.id);
    clearLoginAttempts(user.username || user.phone);
    if (user.email) clearLoginAttempts(user.email);
    pushAudit(state, user, 'SECURITY_EVENT', `Password Reset via Token: ${user.name}`, 'User completed reset link flow', { module: 'SECURITY' });
    saveState(state);
    res.json({ success: true, message: 'Password updated cleanly. Please log in with your new password.' });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').replace(/\D/g, '').slice(-10);
    const otp = String(req.body?.otp || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if ((!rawEmail && phone.length < 10) || !otp || !newPassword) {
      res.status(400).json({ error: 'Email/Phone, OTP, and New Password are required.' });
      return;
    }
    const state = loadState();
    const policyErr = validatePasswordAgainstPolicy(newPassword, state.securityPolicy);
    if (policyErr) {
      res.status(400).json({ error: policyErr });
      return;
    }
    const targetKey = rawEmail || phone;
    if (!verifyOtpCode(targetKey, otp, 'RESET')) {
      res.status(401).json({ error: 'अमान्य या समय-समाप्त OTP।' });
      return;
    }
    const user = rawEmail
      ? state.users.find((u) => (u.email || '').trim().toLowerCase() === rawEmail)
      : state.users.find((u) => u.phone.replace(/\D/g, '').slice(-10) === phone);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    user.passwordHash = hashPassword(newPassword);
    user.mustChangePassword = false;
    user.passwordLastChangedAt = new Date().toISOString();
    clearLoginAttempts(targetKey);
    saveState(state);
    res.json({ success: true, message: 'पासवर्ड सफलतापूर्वक बदल दिया गया है। अब लॉगिन करें।' });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    const state = loadState();
    const policyErr = validatePasswordAgainstPolicy(newPassword, state.securityPolicy);
    if (policyErr) {
      res.status(400).json({ error: policyErr });
      return;
    }
    const user = state.users.find((u) => u.id === req.authUser!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (!user.mustChangePassword && !verifyPassword(currentPassword, user.passwordHash)) {
      res.status(400).json({ error: 'वर्तमान पासवर्ड गलत है।' });
      return;
    }
    user.passwordHash = hashPassword(newPassword);
    user.mustChangePassword = false;
    user.passwordLastChangedAt = new Date().toISOString();
    saveState(state);
    res.json({ success: true, user: sanitizeUser(user, user.role, user.id) });
  });

  app.post('/api/auth/logout', (req, res) => {
    deleteSession(getTokenFromReq(req));
    clearSessionCookie(res);
    res.json({ success: true });
  });

  // Admin Role Simulation Switch (Strictly backed by SQLite session impersonation metadata)
  app.post('/api/auth/switch-role', requireAuth, (req: AuthedRequest, res) => {
    const targetRole = String(req.body?.role || '') as UserRole;
    const targetUserId = req.body?.userId ? String(req.body.userId) : undefined;
    const state = loadState();
    const currentImp = getSessionImpersonation(req.authToken, state);
    if (!isAdminRole(req.authUser!.role) && !currentImp) {
      res.status(403).json({ error: 'Only Super Admin / Admin can simulate other role desks.' });
      return;
    }
    const requesterOriginalRole = currentImp?.originalRole || req.authUser!.role;
    if (targetRole === 'SUPER_ADMIN' && requesterOriginalRole !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Only an authenticated Super Admin session can return to Super Admin.' });
      return;
    }

    const returningToOriginal =
      Boolean(currentImp) &&
      !targetUserId &&
      (targetRole === currentImp!.originalRole ||
        (targetRole === 'ADMIN' && isAdminRole(currentImp!.originalRole)));

    const targetUser = returningToOriginal
      ? state.users.find((u) => u.id === currentImp!.impersonatedById)
      : targetUserId
      ? state.users.find((u) => u.id === targetUserId)
      : targetRole === 'ADMIN'
      ? state.users.find((u) => isAdminRole(u.role) && u.role !== 'SUPER_ADMIN') || state.users.find((u) => isAdminRole(u.role))
      : state.users.find((u) => u.role === targetRole);

    if (!targetUser) {
      res.status(404).json({ error: 'Target role user not found.' });
      return;
    }

    const nextImpMeta =
      returningToOriginal || (targetUser.id === req.authUser!.id && !currentImp)
        ? null
        : currentImp
        ? {
            id: currentImp.impersonatedById,
            name: currentImp.impersonatedByName,
            role: currentImp.impersonatedByRole,
            startedAt: currentImp.startedAt,
          }
        : {
            id: req.authUser!.id,
            name: req.authUser!.name,
            role: req.authUser!.role,
            startedAt: new Date().toISOString(),
          };

    const newToken = createSession(targetUser, {
      deviceInfo: String(req.headers['user-agent'] || 'Admin Role Switch').slice(0, 100),
      ipAddress: req.ip || '127.0.0.1',
      loginMethod: 'ROLE_SWITCH',
      impersonatedBy: nextImpMeta,
    });

    const nextImpSession: ImpersonationSessionInfo | null = nextImpMeta
      ? {
          impersonatedById: nextImpMeta.id,
          impersonatedByName: nextImpMeta.name,
          impersonatedByRole: nextImpMeta.role,
          originalRole: nextImpMeta.role,
          startedAt: nextImpMeta.startedAt,
        }
      : null;

    res.setHeader('Set-Cookie', [
      `${COOKIE_NAME}=${encodeURIComponent(newToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`,
      'vyapar_admin_origin=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0',
    ]);
    res.json({
      token: newToken,
      bootstrap: buildUserBootstrap(state, targetUser, nextImpSession),
    });
  });

  // Session Management & Force Logout
  app.get('/api/sessions', requireAuth, requirePermission('USERS', 'VIEW'), (_req, res) => {
    const state = loadState();
    res.json({ sessions: listActiveSessions(state) });
  });

  app.post('/api/sessions/:id/revoke', requireAuth, requirePermission('USERS', 'MANAGE_ACCESS'), (req: AuthedRequest, res) => {
    const state = loadState();
    const ok = revokeSessionById(String(req.params.id));
    if (!ok) {
      res.status(404).json({ error: 'Session not found or already expired.' });
      return;
    }
    pushAudit(state, req.authUser!, 'SECURITY_EVENT', `Session Revoked`, `Session ID ${req.params.id} terminated by ${req.authUser!.name}`, { module: 'SECURITY' });
    saveState(state);
    res.json({ success: true, sessions: listActiveSessions(state), bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/users/:id/force-logout', requireAuth, requirePermission('USERS', 'MANAGE_ACCESS'), (req: AuthedRequest, res) => {
    const state = loadState();
    const target = state.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.role === 'SUPER_ADMIN' && req.authUser!.role !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Only Super Admin can revoke Super Admin sessions.' });
      return;
    }
    const revokedCount = revokeAllUserSessions(target.id);
    pushAudit(state, req.authUser!, 'SECURITY_EVENT', `Force Logout: ${target.name}`, `Revoked ${revokedCount} active session(s)`, { module: 'USERS', relatedId: target.id });
    saveState(state);
    res.json({ revokedCount, sessions: listActiveSessions(state), bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  // Bootstrap Endpoint
  app.get('/api/bootstrap', requireAuth, (req: AuthedRequest, res) => {
    const state = loadState();
    const freshUser = state.users.find((u) => u.id === req.authUser!.id);
    if (!freshUser) {
      res.status(401).json({ error: 'Session invalid.' });
      return;
    }
    res.json(buildUserBootstrap(state, freshUser, req.authToken));
  });

  app.patch('/api/users/me/preferences', requireAuth, (req: AuthedRequest, res) => {
    const state = loadState();
    const target = state.users.find((u) => u.id === req.authUser!.id);
    if (!target) {
      res.status(401).json({ error: 'Session invalid.' });
      return;
    }
    const lang = req.body?.preferredLanguage;
    const theme = req.body?.preferredTheme;
    if (lang === 'en' || lang === 'hi') {
      target.preferredLanguage = lang;
    }
    if (theme === 'LIGHT' || theme === 'DARK' || theme === 'SYSTEM') {
      target.preferredTheme = theme;
    }
    saveState(state);
    res.json({
      preferredLanguage: target.preferredLanguage,
      preferredTheme: target.preferredTheme,
      bootstrap: buildBootstrapForUser(state, target),
    });
  });

  // Invoice PDF Streamer / Proxy / Server Generator (Auth + Ownership Protected)
  app.get('/api/invoices/:orderId/pdf', requireAuth, async (req: AuthedRequest, res) => {
    const state = loadState();
    const orderId = String(req.params.orderId);
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (req.authUser!.role === 'RETAILER' && order.retailerId !== req.authUser!.retailerId) {
      res.status(403).json({ error: 'Access denied for this invoice.' });
      return;
    }

    const stored = getInvoicePdfRecord(order.id);
    if (stored) {
      res.setHeader('Content-Type', stored.mimeType || 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${stored.filename}"`);
      res.send(stored.buffer);
      return;
    }

    const lines = [
      `${state.companySettings.companyName} - BUSY 21 INVOICE REFERENCE`,
      `BUSY Invoice No: ${order.busyInvoiceNumber || 'PENDING'}   |   Order No: ${order.orderNumber}`,
      `Billed Date: ${order.busyInvoiceDate || order.busyBilledDate || order.createdAt.slice(0, 10)}   |   GSTIN: ${state.companySettings.gstNumber}`,
      `Buyer: ${order.retailerName} (${order.village})   |   Phone: ${order.retailerPhone}`,
      '--------------------------------------------------------------------------',
      ...(order.orderMode === 'PHOTO' && order.items.length === 0
        ? [`Handwritten Photo Order (${order.photoPages?.length || 0} page(s)) - Packed Nag: ${order.totalNagCount || 0}`]
        : order.items.map(
            (it, idx) => `${idx + 1}. ${it.productName} | Qty: ${it.packedQuantity ?? it.quantity} ${it.unit}`
          )),
      '--------------------------------------------------------------------------',
      `Reference Invoice Amount (BUSY 21): ${order.busyInvoiceAmount ? `Rs.${order.busyInvoiceAmount.toFixed(2)}` : 'See Original BUSY PDF'}`,
      `Dispatch Vehicle: ${order.assignedVehicle || 'N/A'}   |   Expected Delivery: ${order.expectedDeliveryDate || 'TBD'}`,
      `Official GST billing & accounting is maintained strictly in BUSY Enterprises 21.`,
    ];

    const buffer = buildMinimalPdfBuffer(lines);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${order.busyInvoiceNumber || order.orderNumber}.pdf"`
    );
    res.send(buffer);
  });

  app.get('/api/invoices/:orderId/pdf/meta', requireAuth, (req: AuthedRequest, res) => {
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (req.authUser!.role === 'RETAILER' && order.retailerId !== req.authUser!.retailerId) {
      res.status(403).json({ error: 'Access denied for this invoice.' });
      return;
    }
    const stored = getInvoicePdfRecord(order.id);
    res.json({
      orderId: order.id,
      busyInvoiceNumber: order.busyInvoiceNumber,
      hasUploadedPdf: Boolean(stored),
      filename: stored?.filename || `${order.busyInvoiceNumber || order.orderNumber}.pdf`,
    });
  });

  // ---------- RETAILERS & KYC & PROFILE APPROVALS ----------
  app.post('/api/retailers', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const body = req.body || {};
    if (!isAdminRole(user.role) && !['BILLER', 'SALESMAN'].includes(user.role) && !hasModulePermission(req.effectivePermissions!, 'SHOPKEEPERS', 'ADD')) {
      res.status(403).json({ error: 'Unauthorized to add retailer.' });
      return;
    }
    const phone = String(body.phone || '').replace(/\D/g, '').slice(-10);
    const gst = String(body.gstNumber || '').trim().toUpperCase();
    if (!body.shopName || !body.ownerName || phone.length < 10 || !body.address) {
      res.status(400).json({ error: 'Shop Name, Shopkeeper Name, 10-digit Mobile, and Address are required.' });
      return;
    }

    const state = loadState();
    const reqVillageId = String(body.villageId || '').trim();
    const villageRec = reqVillageId
      ? state.villages.find((v) => v.id === reqVillageId && v.isActive !== false)
      : state.villages.find((v) => v.name.toLowerCase() === String(body.village || '').trim().toLowerCase() && v.isActive !== false);
    if (!villageRec) {
      res.status(400).json({ error: 'Village Master से वैध एवं सक्रिय गाँव चुनना अनिवार्य है। नया गाँव केवल Admin या अधिकृत Biller बना सकते हैं।' });
      return;
    }
    const pincode = String(body.pincode || villageRec.pincode || '').replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(pincode)) {
      res.status(400).json({ error: '6-अंकीय मान्य PIN Code अनिवार्य है।' });
      return;
    }

    if (state.retailers.some((r) => r.phone.replace(/\D/g, '').slice(-10) === phone)) {
      res.status(409).json({ error: 'Duplicate Mobile Number already exists.' });
      return;
    }
    if (gst && state.retailers.some((r) => (r.gstNumber || '').toUpperCase() === gst)) {
      res.status(409).json({ error: 'Duplicate GST Number already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const isAutoApproved = isAdminRole(user.role);
    const nextNum = state.retailers.length + 1;
    const { beatId: _ignoredBeat, ...restBody } = body;
    const newRet: Retailer = {
      ...restBody,
      id: `ret-${Date.now()}`,
      retailerCode: `MI-RET-${String(nextNum).padStart(4, '0')}`,
      shopName: String(body.shopName).trim(),
      ownerName: String(body.ownerName).trim(),
      phone,
      alternatePhone: body.alternatePhone ? String(body.alternatePhone).replace(/\D/g, '').slice(-10) : undefined,
      email: body.email ? String(body.email).trim() : undefined,
      address: String(body.address).trim(),
      village: villageRec.name,
      villageId: villageRec.id,
      district: villageRec.district || (body.district ? String(body.district).trim() : undefined),
      tehsil: villageRec.tehsil || (body.tehsil ? String(body.tehsil).trim() : undefined),
      pincode,
      remarks: body.remarks ? String(body.remarks).trim() : undefined,
      beatId: isAdminRole(user.role) || user.role === 'BILLER' ? String(_ignoredBeat || '') : '',
      gstNumber: gst || undefined,
      currentDue: Number(body.currentDue || 0),
      creditLimit: isAutoApproved ? Number(body.creditLimit || 50000) : 0,
      requestedCreditLimit: Number(body.requestedCreditLimit || body.creditLimit || 35000),
      status: isAutoApproved ? 'APPROVED' : 'PENDING_APPROVAL',
      applicationStatus: isAutoApproved ? 'APPROVED' : 'PENDING',
      registrationSource: user.role === 'SALESMAN' ? 'SALESMAN' : user.role === 'BILLER' ? 'BILLER' : 'ADMIN',
      assignedSalesmanId: user.role === 'SALESMAN' ? user.id : body.assignedSalesmanId,
      registeredBySalesmanId: user.role === 'SALESMAN' ? user.id : body.registeredBySalesmanId,
      loyaltyPoints: 0,
      approvalHistory: [
        {
          id: `ah-${Date.now()}-1`,
          action: 'SUBMITTED',
          villageId: villageRec.id,
          villageName: villageRec.name,
          note: `Registered by ${user.name} (${user.role})`,
          actorId: user.id,
          actorName: user.name,
          actorRole: user.role,
          timestamp: now,
        },
        ...(isAutoApproved
          ? [
              {
                id: `ah-${Date.now()}-2`,
                action: 'APPROVED' as const,
                villageId: villageRec.id,
                villageName: villageRec.name,
                note: 'Auto-approved on creation by Admin',
                actorId: user.id,
                actorName: user.name,
                actorRole: user.role,
                timestamp: now,
              },
            ]
          : []),
      ],
    };

    state.retailers.unshift(newRet);
    if (!villageRec.assignedShopIds.includes(newRet.id)) {
      villageRec.assignedShopIds.push(newRet.id);
    }
    if (!isAutoApproved) {
      pushNotif(state, {
        title: `New Shop Registration: ${newRet.shopName}`,
        message: `${user.name} submitted ${newRet.shopName} (${villageRec.name} · ${pincode}) for KYC & Credit approval.`,
        hindiMessage: `नई दुकान आवेदन (${newRet.retailerCode}): ${user.name} ने ${newRet.shopName} (${villageRec.name}) जोड़ी है।`,
        type: 'ORDER',
        targetRole: 'ADMIN',
        relatedId: newRet.id,
      });
      state.users
        .filter(
          (u) =>
            u.role === 'BILLER' &&
            u.status === 'ACTIVE' &&
            (getEffectiveBillerPerms(u).manageRetailerApprovals !== false ||
              state.companySettings.rolePermissions?.billerCanApproveRetailers)
        )
        .forEach((bUser) => {
          pushNotif(state, {
            title: `New Shop Registration: ${newRet.shopName}`,
            message: `${user.name} submitted ${newRet.shopName} (${villageRec.name}) for verification.`,
            hindiMessage: `नई दुकान आवेदन (${newRet.shopName}, ${villageRec.name}) सत्यापन हेतु लंबित।`,
            type: 'ORDER',
            targetRole: 'BILLER',
            targetUserId: bUser.id,
            relatedId: newRet.id,
          });
        });
    }
    pushAudit(
      state,
      user,
      'SHOPKEEPER_APPROVE',
      `Added Shopkeeper: ${newRet.shopName}`,
      isAutoApproved
        ? `Admin added and activated ${newRet.shopName} (${villageRec.name})`
        : `${user.name} submitted ${newRet.shopName} (${villageRec.name}) for approval.`,
      { village: villageRec.name, shopkeeperName: newRet.shopName }
    );
    if (isAutoApproved) {
      syncRetailerAnnouncementMembership(state);
    }
    saveState(state);
    res.status(201).json({ bootstrap: buildBootstrapForUser(state, user), retailer: sanitizeRetailerForViewer(newRet, user.role, undefined, user) });
  });

  app.post('/api/retailers/:id/approve', requireAuth, requirePermission('SHOPKEEPERS', 'APPROVE'), async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const hasBillerApprovePerm =
      hasBillerWorkPerm(user, 'manageRetailerApprovals').allowed ||
      Boolean(state.companySettings.rolePermissions?.billerCanApproveRetailers);
    if (user.role === 'BILLER' && !hasBillerApprovePerm) {
      res.status(403).json({ error: 'Biller does not have permission to approve shopkeepers.' });
      return;
    }
    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Retailer not found.' });
      return;
    }

    const wasApprovedBefore = ret.status === 'APPROVED';
    const { assignedBeatId, approvedCreditLimit, tempPassword, loginId, assignedSalesmanId, villageId, reviewNote } = req.body || {};
    const now = new Date().toISOString();
    if (!Array.isArray(ret.approvalHistory)) ret.approvalHistory = [];

    if (villageId && String(villageId).trim() !== ret.villageId) {
      const nextVillage = state.villages.find((v) => v.id === String(villageId).trim() && v.isActive !== false);
      if (!nextVillage) {
        res.status(400).json({ error: 'Selected Village Master record not found or inactive.' });
        return;
      }
      const prevVilName = ret.village;
      ret.villageId = nextVillage.id;
      ret.village = nextVillage.name;
      if (nextVillage.district) ret.district = nextVillage.district;
      if (nextVillage.tehsil) ret.tehsil = nextVillage.tehsil;
      if (nextVillage.pincode && !ret.pincode) ret.pincode = nextVillage.pincode;
      if (!nextVillage.assignedShopIds.includes(ret.id)) nextVillage.assignedShopIds.push(ret.id);
      ret.approvalHistory.unshift({
        id: `ah-${Date.now()}-vil`,
        action: 'VILLAGE_UPDATED',
        villageId: nextVillage.id,
        villageName: nextVillage.name,
        note: `Village verified/updated during approval: ${prevVilName || '-'} → ${nextVillage.name}`,
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        timestamp: now,
      });
    }

    const finalBeat = assignedBeatId !== undefined ? String(assignedBeatId) : ret.beatId || '';
    const finalCredit =
      isAdminRole(user.role)
        ? Number(approvedCreditLimit ?? ret.requestedCreditLimit ?? ret.creditLimit ?? 50000)
        : Number(ret.creditLimit || 30000);
    const generatedLoginId = (loginId || `ret_${ret.phone.slice(-6)}`).trim().toLowerCase();

    if (
      state.users.some(
        (u) => u.username?.toLowerCase() === generatedLoginId && u.retailerId !== ret.id
      )
    ) {
      res.status(409).json({ error: 'Login ID already in use. Choose another Login ID.' });
      return;
    }

    const explicitTempPass = typeof tempPassword === 'string' && tempPassword.trim() && tempPassword.trim() !== 'monika123'
      ? tempPassword.trim()
      : '';
    const useSelfRegisteredPassword = Boolean(ret.pendingPasswordHash && !explicitTempPass);
    const plainPass = String(explicitTempPass || `Mi@${crypto.randomBytes(3).toString('hex')}9`);
    const resolvedPasswordHash = useSelfRegisteredPassword ? ret.pendingPasswordHash! : hashPassword(plainPass);
    ret.status = 'APPROVED';
    ret.kycStatus = 'APPROVED';
    ret.applicationStatus = 'APPROVED';
    if (reviewNote) ret.reviewNote = String(reviewNote).trim();
    ret.beatId = finalBeat;
    ret.creditLimit = finalCredit;
    if (assignedSalesmanId) ret.assignedSalesmanId = assignedSalesmanId;
    ret.loginId = generatedLoginId;
    ret.mustChangePassword = !useSelfRegisteredPassword;
    ret.pendingPasswordHash = undefined;
    ret.retailerCode = ret.retailerCode || `MI-RET-${String(state.retailers.indexOf(ret) + 1).padStart(4, '0')}`;
    ret.approvalHistory.unshift({
      id: `ah-${Date.now()}-app`,
      action: 'APPROVED',
      villageId: ret.villageId,
      villageName: ret.village,
      note: reviewNote ? String(reviewNote).trim() : `Approved with Credit Limit ₹${finalCredit.toLocaleString()} (Village verified: ${ret.village})`,
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      timestamp: now,
    });

    let retUser = state.users.find(
      (u) => u.retailerId === ret.id || u.phone === ret.phone
    );
    if (retUser) {
      retUser.username = generatedLoginId;
      retUser.email = ret.email || retUser.email;
      retUser.passwordHash = resolvedPasswordHash;
      retUser.mustChangePassword = !useSelfRegisteredPassword;
      retUser.status = 'ACTIVE';
      retUser.isDisabled = false;
      retUser.retailerId = ret.id;
      retUser.assignedBeat = undefined;
    } else {
      retUser = {
        id: `u-ret-${Date.now()}`,
        name: `${ret.ownerName} (${ret.shopName})`,
        phone: ret.phone,
        email: ret.email,
        username: generatedLoginId,
        passwordHash: resolvedPasswordHash,
        role: 'RETAILER',
        retailerId: ret.id,
        mustChangePassword: !useSelfRegisteredPassword,
        status: 'ACTIVE',
      };
      state.users.push(retUser);
    }

    const alreadySentOnce = (state.welcomeEmailLogs || []).some(
      (l) => l.retailerId === ret.id && !l.isResend && (l.status === 'SENT' || l.status === 'PENDING')
    );
    let welcomeEmailLog = undefined;
    if (!wasApprovedBefore || !alreadySentOnce) {
      welcomeEmailLog = await issueAndSendShopkeeperWelcomeEmail({
        state,
        retailer: ret,
        retUser,
        actor: user,
        originHeader: req.headers.origin as string | undefined,
        isResend: false,
        pushAudit,
      });
    }

    pushNotif(state, {
      title: 'Welcome to Monika Industries Portal!',
      message: `${ret.shopName} approved (${ret.village}). Login ID: ${generatedLoginId}`,
      hindiMessage: `बधाई हो! ${ret.shopName} का खाता स्वीकृत हो गया है। Login ID: ${generatedLoginId}`,
      type: 'ORDER',
      targetRole: 'RETAILER',
      targetUserId: retUser.id,
      relatedId: ret.id,
    });
    if (ret.registeredBySalesmanId || ret.assignedSalesmanId) {
      pushNotif(state, {
        title: `New Shop Approved: ${ret.shopName}`,
        message: `${ret.shopName} (${ret.retailerCode} · ${ret.village}) approved with Credit Limit ₹${finalCredit.toLocaleString()}.`,
        hindiMessage: `नई दुकान स्वीकृत: ${ret.shopName} (${ret.retailerCode}) अब सक्रिय है।`,
        type: 'ORDER',
        targetRole: 'SALESMAN',
        targetUserId: ret.registeredBySalesmanId || ret.assignedSalesmanId,
        relatedId: ret.id,
      });
    }
    pushAudit(
      state,
      user,
      'SHOPKEEPER_APPROVE',
      `Approved ${ret.shopName}`,
      `Login ID ${generatedLoginId} | Village: ${ret.village} | Credit Limit ₹${finalCredit.toLocaleString()}`,
      { amount: finalCredit, badge: 'APPROVED', village: ret.village, shopkeeperName: ret.shopName }
    );
    syncRetailerAnnouncementMembership(state);
    saveState(state);

    res.json({
      credentials: {
        phone: ret.phone,
        username: generatedLoginId,
        password: useSelfRegisteredPassword ? '(Chosen by Shopkeeper at Registration)' : plainPass,
        shopName: ret.shopName,
        ownerName: ret.ownerName,
      },
      welcomeEmailLog,
      bootstrap: buildBootstrapForUser(state, user),
    });
  });

  app.post('/api/retailers/:id/status', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const hasBillerApprovePerm =
      hasBillerWorkPerm(user, 'manageRetailerApprovals').allowed ||
      Boolean(state.companySettings.rolePermissions?.billerCanApproveRetailers);
    if (user.role === 'BILLER' && !hasBillerApprovePerm) {
      res.status(403).json({ error: 'Biller does not have permission to update shopkeeper approval status.' });
      return;
    }
    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Retailer not found.' });
      return;
    }
    const { applicationStatus, reviewNote, status, villageId } = req.body || {};
    const cleanNote = reviewNote !== undefined ? String(reviewNote).trim() : '';
    if ((applicationStatus === 'REJECTED' || applicationStatus === 'MORE_INFO_REQUIRED') && !cleanNote) {
      res.status(400).json({ error: 'अस्वीकृत (Reject) या अतिरिक्त जानकारी मांगने के लिए कारण दर्ज करना अनिवार्य है।' });
      return;
    }
    const now = new Date().toISOString();
    if (!Array.isArray(ret.approvalHistory)) ret.approvalHistory = [];
    if (villageId && String(villageId).trim() !== ret.villageId) {
      const nextVillage = state.villages.find((v) => v.id === String(villageId).trim() && v.isActive !== false);
      if (!nextVillage) {
        res.status(400).json({ error: 'Selected Village Master record not found or inactive.' });
        return;
      }
      ret.villageId = nextVillage.id;
      ret.village = nextVillage.name;
      if (nextVillage.district) ret.district = nextVillage.district;
      if (nextVillage.tehsil) ret.tehsil = nextVillage.tehsil;
      if (!nextVillage.assignedShopIds.includes(ret.id)) nextVillage.assignedShopIds.push(ret.id);
      ret.approvalHistory.unshift({
        id: `ah-${Date.now()}-vil`,
        action: 'VILLAGE_UPDATED',
        villageId: nextVillage.id,
        villageName: nextVillage.name,
        note: `Village assigned/updated: ${nextVillage.name}`,
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        timestamp: now,
      });
    }
    if (applicationStatus) ret.applicationStatus = applicationStatus;
    if (reviewNote !== undefined) ret.reviewNote = cleanNote;
    if (status) ret.status = status;
    if (applicationStatus === 'REJECTED') {
      ret.status = 'BLOCKED';
    }
    ret.approvalHistory.unshift({
      id: `ah-${Date.now()}`,
      action:
        applicationStatus === 'REJECTED'
          ? 'REJECTED'
          : applicationStatus === 'MORE_INFO_REQUIRED'
          ? 'MORE_INFO_REQUIRED'
          : 'STATUS_CHANGED',
      villageId: ret.villageId,
      villageName: ret.village,
      note: cleanNote || `Status set to ${ret.applicationStatus || ret.status}`,
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      timestamp: now,
    });
    if (ret.registeredBySalesmanId || ret.assignedSalesmanId) {
      pushNotif(state, {
        title: `Application ${ret.applicationStatus || ret.status}: ${ret.shopName}`,
        message: `${ret.shopName} (${ret.village}): ${cleanNote || ret.applicationStatus}`,
        hindiMessage: `दुकान आवेदन (${ret.shopName}) स्थिति: ${ret.applicationStatus}${cleanNote ? ` — ${cleanNote}` : ''}`,
        type: 'ORDER',
        targetRole: 'SALESMAN',
        targetUserId: ret.registeredBySalesmanId || ret.assignedSalesmanId,
        relatedId: ret.id,
      });
    }
    pushAudit(
      state,
      user,
      'SHOPKEEPER_APPROVE',
      `Status Update: ${ret.shopName}`,
      `Application status set to ${ret.applicationStatus || ret.status}. ${cleanNote}`,
      { village: ret.village, shopkeeperName: ret.shopName, reason: cleanNote || undefined }
    );
    syncRetailerAnnouncementMembership(state);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, user) });
  });

  app.patch('/api/retailers/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Retailer not found.' });
      return;
    }
    // Shopkeeper can only toggle favouriteProductIds directly; other edits go via edit-request
    if (user.role === 'RETAILER') {
      if (user.retailerId !== ret.id) {
        res.status(403).json({ error: 'Forbidden.' });
        return;
      }
      if (Array.isArray(req.body?.favouriteProductIds)) {
        ret.favouriteProductIds = req.body.favouriteProductIds;
        saveState(state);
        res.json({ bootstrap: buildBootstrapForUser(state, user) });
        return;
      }
      res.status(403).json({ error: 'Shopkeeper must submit a Profile Edit Request for details.' });
      return;
    }

    if (!isAdminRole(user.role) && user.role !== 'BILLER' && !hasModulePermission(req.effectivePermissions!, 'SHOPKEEPERS', 'EDIT')) {
      res.status(403).json({ error: 'Unauthorized.' });
      return;
    }

    const updates = { ...(req.body || {}) };
    if (updates.villageId) {
      const vRec = state.villages.find((v) => v.id === String(updates.villageId) && v.isActive !== false);
      if (!vRec) {
        res.status(400).json({ error: 'Selected Village Master record not found or inactive.' });
        return;
      }
      updates.village = vRec.name;
      if (vRec.district && !updates.district) updates.district = vRec.district;
      if (vRec.tehsil && !updates.tehsil) updates.tehsil = vRec.tehsil;
      if (!vRec.assignedShopIds.includes(ret.id)) vRec.assignedShopIds.push(ret.id);
    }
    // Only Admin or field-permitted user can change creditLimit or currentDue directly
    if (!isAdminRole(user.role) && !canEditField(req.effectivePermissions!, 'creditLimit')) {
      delete updates.creditLimit;
    }
    if (!isAdminRole(user.role) && !canEditField(req.effectivePermissions!, 'outstanding')) {
      delete updates.currentDue;
    }
    Object.assign(ret, updates);
    pushAudit(state, user, 'SHOPKEEPER_EDIT', `Updated ${ret.shopName}`, 'Profile updated', {
      village: ret.village,
      shopkeeperName: ret.shopName,
    });
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, user) });
  });

  app.get('/api/retailers/opening-balance-history', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const perm = hasBillerWorkPerm(actor, 'openingBalanceManage');
      if (!perm.allowed) {
        res.status(403).json({ error: perm.reason });
        return;
      }
    }
    const state = loadState();
    const retailerId = req.query.retailerId ? String(req.query.retailerId) : undefined;
    const history = retailerId
      ? (state.openingBalanceHistory || []).filter((h) => h.retailerId === retailerId)
      : state.openingBalanceHistory || [];
    res.json({ history });
  });

  app.post('/api/retailers/:id/opening-balance', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const perm = hasBillerWorkPerm(actor, 'openingBalanceManage');
      if (!perm.allowed) {
        res.status(403).json({ error: perm.reason });
        return;
      }
    }
    const state = loadState();
    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    const b = req.body || {};
    const newBal = Math.max(0, Number(b.openingBalance ?? 0));
    if (!Number.isFinite(newBal)) {
      res.status(400).json({ error: 'Invalid opening balance numeric value.' });
      return;
    }
    const rawType = String(b.openingBalanceType || (newBal > 0 ? 'DEBIT' : 'NONE')).toUpperCase();
    const newType: 'DEBIT' | 'CREDIT' | 'NONE' =
      rawType === 'CREDIT' ? 'CREDIT' : rawType === 'DEBIT' ? 'DEBIT' : 'NONE';
    if (newBal > 0 && newType === 'NONE') {
      res.status(400).json({ error: 'Opening Balance Type (DEBIT / CREDIT) is required when Opening Balance > 0.' });
      return;
    }
    const now = new Date().toISOString();
    const prevBal = Number(ret.openingBalance ?? 0);
    const prevType: 'DEBIT' | 'CREDIT' | 'NONE' = ret.openingBalanceType || 'NONE';

    ret.openingBalance = newBal;
    ret.openingBalanceType = newType;
    ret.openingBalanceAsOnDate = b.asOnDate ? String(b.asOnDate).trim() : now.slice(0, 10);
    ret.openingBalanceRemarks = b.remarks ? String(b.remarks).trim() : undefined;

    const histEntry: OpeningBalanceHistoryEntry = {
      id: `obh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      retailerId: ret.id,
      retailerName: ret.shopName,
      retailerCode: ret.retailerCode,
      previousBalance: prevBal,
      previousType: prevType,
      newBalance: newBal,
      newType,
      asOnDate: ret.openingBalanceAsOnDate,
      remarks: ret.openingBalanceRemarks,
      source: 'MANUAL',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: now,
    };
    state.openingBalanceHistory.unshift(histEntry);
    pushAudit(
      state,
      actor,
      'BALANCE_ADJUST',
      `Opening Balance: ${ret.shopName}`,
      `${prevType} ₹${prevBal} → ${newType} ₹${newBal} (As on ${ret.openingBalanceAsOnDate})`,
      {
        module: 'SHOPKEEPERS',
        relatedId: ret.id,
        shopkeeperName: ret.shopName,
        oldValue: `${prevType} ₹${prevBal}`,
        newValue: `${newType} ₹${newBal}`,
        reason: ret.openingBalanceRemarks,
        amount: newBal,
      }
    );
    saveState(state);
    res.json({ retailer: sanitizeRetailerForViewer(ret, actor.role, undefined, actor), historyEntry: histEntry, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/retailers/bulk-import', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const perm = hasBillerWorkPerm(actor, 'bulkShopImport');
      if (!perm.allowed) {
        res.status(403).json({ error: perm.reason });
        return;
      }
    }
    const b = req.body || {};
    const rows = Array.isArray(b.rows) ? b.rows : [];
    const updateExisting = Boolean(b.updateExisting);
    const filename = b.filename ? String(b.filename) : undefined;
    if (rows.length === 0) {
      res.status(400).json({ error: 'Provide a non-empty rows array for Bulk Shopkeeper Import.' });
      return;
    }

    const state = loadState();
    const now = new Date().toISOString();
    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: Array<{ row: number; identifier?: string; error: string }> = [];
    const seenPhonesInBatch = new Set<string>();

    rows.forEach((raw: Record<string, unknown>, idx: number) => {
      const rowNum = idx + 1;
      const shopName = String(raw.shopName || '').trim();
      const ownerName = String(raw.ownerName || '').trim();
      const phone = String(raw.phone || '').replace(/\D/g, '').slice(-10);
      const address = String(raw.address || '').trim();
      const gst = raw.gstNumber ? String(raw.gstNumber).trim().toUpperCase() : undefined;

      if (!shopName || !ownerName || phone.length < 10 || !address) {
        errors.push({ row: rowNum, identifier: shopName || phone, error: 'Shop Name, Owner Name, 10-digit Mobile, and Address are required.' });
        return;
      }
      if (seenPhonesInBatch.has(phone)) {
        skipped += 1;
        errors.push({ row: rowNum, identifier: phone, error: 'Duplicate Mobile Number within uploaded file.' });
        return;
      }
      seenPhonesInBatch.add(phone);

      const vIdRaw = String(raw.villageId || '').trim();
      const vCodeRaw = String(raw.villageCode || '').trim().toLowerCase();
      const vNameRaw = String(raw.village || '').trim().toLowerCase();
      const villageRec =
        (vIdRaw && state.villages.find((v) => v.id === vIdRaw && v.isActive !== false)) ||
        (vCodeRaw && state.villages.find((v) => (v.villageCode || '').toLowerCase() === vCodeRaw && v.isActive !== false)) ||
        (vNameRaw && state.villages.find((v) => v.name.toLowerCase() === vNameRaw && v.isActive !== false));
      if (!villageRec) {
        errors.push({
          row: rowNum,
          identifier: shopName,
          error: `Village "${raw.village || raw.villageCode || ''}" not found in active Village Master.`,
        });
        return;
      }

      const pincode = String(raw.pincode || villageRec.pincode || '').replace(/\D/g, '').slice(0, 6);
      if (!/^\d{6}$/.test(pincode)) {
        errors.push({ row: rowNum, identifier: shopName, error: 'Valid 6-digit PIN Code is required.' });
        return;
      }

      const obNum = raw.openingBalance !== undefined && raw.openingBalance !== '' ? Number(raw.openingBalance) : 0;
      if (!Number.isFinite(obNum) || obNum < 0) {
        errors.push({ row: rowNum, identifier: shopName, error: 'Opening Balance must be a valid non-negative number.' });
        return;
      }
      const rawObType = String(raw.openingBalanceType || (obNum > 0 ? 'DEBIT' : 'NONE')).toUpperCase();
      const obType: 'DEBIT' | 'CREDIT' | 'NONE' =
        rawObType === 'CREDIT' ? 'CREDIT' : rawObType === 'DEBIT' ? 'DEBIT' : 'NONE';
      if (obNum > 0 && obType === 'NONE') {
        errors.push({ row: rowNum, identifier: shopName, error: 'Opening Balance Type (DEBIT/CREDIT) required when balance > 0.' });
        return;
      }
      const obDate = raw.openingBalanceAsOnDate ? String(raw.openingBalanceAsOnDate).trim() : now.slice(0, 10);
      const obRemarks = raw.openingBalanceRemarks ? String(raw.openingBalanceRemarks).trim() : 'Bulk Shop Import';

      const existing = state.retailers.find((r) => r.phone.replace(/\D/g, '').slice(-10) === phone);
      if (existing) {
        if (!updateExisting) {
          skipped += 1;
          errors.push({
            row: rowNum,
            identifier: `${shopName} (${phone})`,
            error: 'Duplicate Mobile Number already exists (skipped to prevent silent overwrite).',
          });
          return;
        }
        existing.shopName = shopName;
        existing.ownerName = ownerName;
        existing.address = address;
        existing.village = villageRec.name;
        existing.villageId = villageRec.id;
        existing.district = villageRec.district || (raw.district ? String(raw.district).trim() : existing.district);
        existing.tehsil = villageRec.tehsil || (raw.tehsil ? String(raw.tehsil).trim() : existing.tehsil);
        existing.pincode = pincode;
        if (raw.alternatePhone) existing.alternatePhone = String(raw.alternatePhone).replace(/\D/g, '').slice(-10);
        if (raw.email) existing.email = String(raw.email).trim();
        if (raw.businessType) existing.businessType = String(raw.businessType).trim();
        if (gst) existing.gstNumber = gst;
        if (raw.remarks) existing.remarks = String(raw.remarks).trim();
        if (obNum > 0 || raw.openingBalance !== undefined) {
          const prevBal = Number(existing.openingBalance ?? 0);
          const prevType = existing.openingBalanceType || 'NONE';
          existing.openingBalance = obNum;
          existing.openingBalanceType = obType;
          existing.openingBalanceAsOnDate = obDate;
          existing.openingBalanceRemarks = obRemarks;
          state.openingBalanceHistory.unshift({
            id: `obh-${Date.now()}-${rowNum}`,
            retailerId: existing.id,
            retailerName: existing.shopName,
            retailerCode: existing.retailerCode,
            previousBalance: prevBal,
            previousType: prevType,
            newBalance: obNum,
            newType: obType,
            asOnDate: obDate,
            remarks: obRemarks,
            source: 'BULK_IMPORT',
            actorId: actor.id,
            actorName: actor.name,
            actorRole: actor.role,
            timestamp: now,
          });
        }
        updated += 1;
        return;
      }

      if (gst && state.retailers.some((r) => (r.gstNumber || '').toUpperCase() === gst)) {
        errors.push({ row: rowNum, identifier: `${shopName} (${gst})`, error: 'Duplicate GST Number already exists.' });
        return;
      }

      const nextNum = state.retailers.length + created + 1;
      const isAutoApproved = isAdminRole(actor.role);
      const newRet: Retailer = {
        id: `ret-${Date.now()}-${rowNum}`,
        retailerCode: raw.retailerCode ? String(raw.retailerCode).trim() : `MI-RET-${String(nextNum).padStart(4, '0')}`,
        shopName,
        ownerName,
        phone,
        whatsappNumber: phone,
        alternatePhone: raw.alternatePhone ? String(raw.alternatePhone).replace(/\D/g, '').slice(-10) : undefined,
        email: raw.email ? String(raw.email).trim() : undefined,
        address,
        billingAddress: address,
        deliveryAddress: address,
        village: villageRec.name,
        villageId: villageRec.id,
        district: villageRec.district || (raw.district ? String(raw.district).trim() : undefined),
        tehsil: villageRec.tehsil || (raw.tehsil ? String(raw.tehsil).trim() : undefined),
        state: raw.state ? String(raw.state).trim() : 'Uttar Pradesh',
        pincode,
        businessType: raw.businessType ? String(raw.businessType).trim() : 'Retail Kirana Store',
        gstNumber: gst || undefined,
        gstRegistrationType: gst ? 'REGULAR' : 'UNREGISTERED',
        remarks: raw.remarks ? String(raw.remarks).trim() : undefined,
        beatId: '',
        category: (raw.category as Retailer['category']) || 'RETAILER',
        creditLimit: isAutoApproved ? Number(raw.creditLimit || 25000) : 0,
        requestedCreditLimit: Number(raw.creditLimit || 25000),
        currentDue: 0,
        openingBalance: obNum > 0 || raw.openingBalance !== undefined ? obNum : 0,
        openingBalanceType: obNum > 0 || raw.openingBalance !== undefined ? obType : 'NONE',
        openingBalanceAsOnDate: obNum > 0 ? obDate : undefined,
        openingBalanceRemarks: obNum > 0 ? obRemarks : undefined,
        loyaltyPoints: 0,
        lat: 28.6139,
        lng: 77.209,
        status: isAutoApproved ? 'APPROVED' : 'PENDING_APPROVAL',
        applicationStatus: isAutoApproved ? 'APPROVED' : 'PENDING',
        registrationSource: 'BULK_IMPORT',
        approvalHistory: [
          {
            id: `ah-${Date.now()}-${rowNum}`,
            action: isAutoApproved ? 'APPROVED' : 'SUBMITTED',
            villageId: villageRec.id,
            villageName: villageRec.name,
            note: `Bulk Shop Import (${filename || 'sheet'})`,
            actorId: actor.id,
            actorName: actor.name,
            actorRole: actor.role,
            timestamp: now,
          },
        ],
      };
      state.retailers.unshift(newRet);
      if (!villageRec.assignedShopIds.includes(newRet.id)) {
        villageRec.assignedShopIds.push(newRet.id);
      }
      if (obNum > 0) {
        state.openingBalanceHistory.unshift({
          id: `obh-${Date.now()}-${rowNum}`,
          retailerId: newRet.id,
          retailerName: newRet.shopName,
          retailerCode: newRet.retailerCode,
          previousBalance: 0,
          previousType: 'NONE',
          newBalance: obNum,
          newType: obType,
          asOnDate: obDate,
          remarks: obRemarks,
          source: 'BULK_IMPORT',
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          timestamp: now,
        });
      }
      created += 1;
    });

    const importLog: ImportHistoryRecord = {
      id: `imp-${Date.now()}`,
      importType: 'SHOPS',
      filename,
      totalRows: rows.length,
      createdCount: created,
      updatedCount: updated,
      skippedCount: skipped,
      failedCount: errors.length,
      errorsSummary: errors.slice(0, 50),
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: now,
    };
    state.importHistoryLogs.unshift(importLog);
    pushAudit(
      state,
      actor,
      'BULK_ACTION',
      `Bulk Shop Import (${created} created, ${updated} updated)`,
      `Total ${rows.length} rows | Skipped: ${skipped} | Failed: ${errors.length}`,
      { module: 'SHOPKEEPERS', relatedId: importLog.id }
    );
    saveState(state);
    res.json({
      created,
      updated,
      skipped,
      failed: errors.length,
      errors,
      importLog,
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });

  app.post('/api/retailers/:id/reset-password', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    if (user.role === 'BILLER' && !state.companySettings.rolePermissions?.billerCanManagePasswords) {
      res.status(403).json({ error: 'Biller is not permitted to reset passwords.' });
      return;
    }
    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Retailer not found.' });
      return;
    }
    const targetUser = state.users.find((u) => u.retailerId === ret.id || u.phone === ret.phone);
    if (!targetUser) {
      res.status(404).json({ error: 'Login user account not yet generated for this shop.' });
      return;
    }
    const tempPass = String(req.body?.tempPassword || `Reset@${Math.floor(1000 + Math.random() * 9000)}`);
    if (req.body?.loginId && isAdminRole(user.role)) {
      const nextId = String(req.body.loginId).trim().toLowerCase();
      if (state.users.some((u) => u.id !== targetUser.id && u.username?.toLowerCase() === nextId)) {
        res.status(409).json({ error: 'Duplicate Login ID.' });
        return;
      }
      targetUser.username = nextId;
      ret.loginId = nextId;
    }
    targetUser.passwordHash = hashPassword(tempPass);
    targetUser.mustChangePassword = true;
    clearLoginAttempts(targetUser.phone);
    if (targetUser.username) clearLoginAttempts(targetUser.username);
    pushAudit(
      state,
      user,
      'ADMIN_APPROVAL',
      `Password Reset: ${ret.shopName}`,
      `Temporary password issued (must change on next login).`
    );
    saveState(state);
    res.json({ tempPassword: tempPass, loginId: targetUser.username, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.post('/api/retailers/:id/edit-request', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Retailer not found.' });
      return;
    }
    if (user.role === 'RETAILER' && user.retailerId !== ret.id) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const todayIso = new Date().toISOString().slice(0, 10);
    if (user.role === 'RETAILER') {
      const editRestriction = state.shopkeeperRestrictions.find(
        (r) =>
          r.retailerId === ret.id &&
          r.isActive &&
          r.rightKey === 'PROFILE_EDITING' &&
          (!r.expiryDate || r.expiryDate >= todayIso)
      );
      if (editRestriction) {
        res.status(403).json({
          error: `प्रोफाइल एडिट अधिकार अस्थायी रूप से बंद है: ${editRestriction.reason}`,
        });
        return;
      }
    }
    ret.pendingEditRequest = {
      ...req.body,
      requestedAt: new Date().toISOString(),
    };
    pushNotif(state, {
      title: 'Profile Edit Request',
      message: `${ret.shopName} requested profile details update.`,
      hindiMessage: `${ret.shopName} ने प्रोफाइल बदलने का अनुरोध भेजा है।`,
      type: 'ORDER',
      targetRole: 'ADMIN',
      relatedId: ret.id,
    });
    pushAudit(state, user, 'SHOPKEEPER_EDIT', `Edit Request: ${ret.shopName}`, req.body?.reason || 'Profile update request');
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, user) });
  });

  app.post('/api/retailers/:id/edit-request/recommend', requireAuth, requireRoles('SALESMAN'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret || !ret.pendingEditRequest) {
      res.status(404).json({ error: 'No pending edit request found.' });
      return;
    }
    ret.pendingEditRequest.salesmanRecommendation = `${user.name}: ${req.body?.note || 'Verified on field visit'}`;
    pushAudit(state, user, 'SHOPKEEPER_EDIT', `Salesman Recommended: ${ret.shopName}`, ret.pendingEditRequest.salesmanRecommendation);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, user) });
  });

  app.post('/api/retailers/:id/edit-request/resolve', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret || !ret.pendingEditRequest) {
      res.status(404).json({ error: 'No pending edit request found.' });
      return;
    }
    const action = req.body?.action === 'REJECT' ? 'REJECT' : 'APPROVE';
    const ed = ret.pendingEditRequest;
    const isSensitiveChange =
      (ed.gstNumber && ed.gstNumber !== ret.gstNumber) ||
      (ed.panCard && ed.panCard !== ret.panCard) ||
      (ed.phone && ed.phone !== ret.phone);
    if (action === 'APPROVE' && isSensitiveChange && !isAdminRole(user.role)) {
      res.status(403).json({ error: 'GST, PAN, or Mobile Number changes require Admin final approval.' });
      return;
    }

    if (action === 'APPROVE') {
      if (ed.shopName) ret.shopName = ed.shopName;
      if (ed.ownerName) ret.ownerName = ed.ownerName;
      if (ed.phone) ret.phone = ed.phone;
      if (ed.whatsappNumber) ret.whatsappNumber = ed.whatsappNumber;
      if (ed.alternatePhone) ret.alternatePhone = ed.alternatePhone;
      if (ed.email) ret.email = ed.email;
      if (ed.address) ret.address = ed.address;
      if (ed.city) ret.city = ed.city;
      if (ed.tehsil) ret.tehsil = ed.tehsil;
      if (ed.district) ret.district = ed.district;
      if (ed.state) ret.state = ed.state;
      if (ed.pincode) ret.pincode = ed.pincode;
      if (ed.village) ret.village = ed.village;
      if (ed.gstNumber) ret.gstNumber = ed.gstNumber;
      if (ed.gstRegistrationType) ret.gstRegistrationType = ed.gstRegistrationType;
      if (ed.businessType) ret.businessType = ed.businessType;
      if (ed.billingName) ret.billingName = ed.billingName;
      if (ed.billingAddress) ret.billingAddress = ed.billingAddress;
      if (ed.deliveryAddress) ret.deliveryAddress = ed.deliveryAddress;
      if (ed.panCard) {
        ret.panCard = ed.panCard;
        ret.panNumber = ed.panCard;
      }
      if (ed.aadharCard) {
        ret.aadharCard = ed.aadharCard;
        ret.aadharNumber = ed.aadharCard;
      }
      if (ed.upiId) ret.upiId = ed.upiId;
      if (ed.fssaiNumber) ret.fssaiNumber = ed.fssaiNumber;
      if (ed.category) ret.category = ed.category;
      if (ed.photoUrl) ret.photoUrl = ed.photoUrl;
    }
    ret.pendingEditRequest = undefined;
    pushAudit(
      state,
      user,
      'SHOPKEEPER_EDIT',
      `Profile Edit ${action}: ${ret.shopName}`,
      `${action === 'APPROVE' ? 'Approved' : 'Rejected'} shopkeeper profile edit request.`
    );
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, user) });
  });

  app.post('/api/retailers/:id/adjust-due', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Retailer not found.' });
      return;
    }
    const oldDue = ret.currentDue;
    const newDue = Math.max(0, Number(req.body?.newDue ?? oldDue));
    ret.currentDue = newDue;
    pushAudit(
      state,
      user,
      'BALANCE_ADJUST',
      `Due Adjusted: ${ret.shopName}`,
      `₹${oldDue} → ₹${newDue} (${req.body?.reason || 'Admin adjustment'})`,
      { amount: newDue }
    );
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, user) });
  });

  app.delete('/api/retailers/:id', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    state.retailers = state.retailers.filter((r) => r.id !== req.params.id);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  // ---------- PRODUCTS & AVAILABILITY (Master Control) ----------
  app.post('/api/products', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    if (user.role === 'BILLER') {
      const addPerm = hasBillerWorkPerm(user, 'addProduct');
      if (!addPerm.allowed || state.companySettings.rolePermissions?.billerCanManageProducts === false) {
        res.status(403).json({ error: addPerm.allowed ? 'Biller को नया उत्पाद जोड़ने की अनुमति नहीं है।' : addPerm.reason });
        return;
      }
    }
    const cleanBody = { ...(req.body || {}) };
    const sellingRateVal = isAdminRole(user.role)
      ? Math.max(0, Number(cleanBody.sellingRate ?? cleanBody.ratePerUnit ?? 0) || 0)
      : 0;
    const mrpVal = isAdminRole(user.role) ? Math.max(0, Number(cleanBody.mrp ?? 0) || 0) : 0;
    delete cleanBody.purchaseRate;
    delete cleanBody.ratePerUnit;
    delete cleanBody.sellingRate;
    delete cleanBody.mrp;
    delete cleanBody.gstRate;
    delete cleanBody.gstPercent;
    const companyRaw = String(cleanBody.company || cleanBody.brand || '').trim();
    if (companyRaw) {
      const existingComp = (state.companies || []).find(
        (c) => c.name.trim().toLowerCase() === companyRaw.toLowerCase()
      );
      if (existingComp) {
        cleanBody.company = existingComp.name;
        cleanBody.brand = existingComp.name;
      } else {
        const nowIso = new Date().toISOString();
        const newComp = {
          id: `comp-${Date.now()}`,
          name: companyRaw,
          code: `${companyRaw.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4) || 'CMP'}-${String((state.companies?.length || 0) + 1).padStart(2, '0')}`,
          status: 'ACTIVE' as const,
          createdAt: nowIso,
          updatedAt: nowIso,
          createdBy: user.name,
        };
        state.companies = [newComp, ...(state.companies || [])];
        syncCompanyRow(newComp);
      }
    }
    const newProd = {
      ...cleanBody,
      id: `prod-${Date.now()}`,
      purchaseRate: 0,
      ratePerUnit: sellingRateVal,
      sellingRate: sellingRateVal,
      mrp: mrpVal,
      gstRate: 0,
      additionalImages: Array.isArray(cleanBody.additionalImages) ? cleanBody.additionalImages : [],
      packingSize: cleanBody.packingSize ? String(cleanBody.packingSize) : cleanBody.packingDetails,
      looseUnit: cleanBody.looseUnit ? String(cleanBody.looseUnit) : 'Piece',
      availability: cleanBody.availability || 'AVAILABLE',
      isActive: cleanBody.isActive !== undefined ? Boolean(cleanBody.isActive) : true,
      isArchived: Boolean(cleanBody.isArchived),
      showOnWebsite: cleanBody.showOnWebsite !== false,
      showToShopkeeper: cleanBody.showToShopkeeper !== false,
      showToSalesman: cleanBody.showToSalesman !== false,
      showToPacker: cleanBody.showToPacker !== false,
      displayOrder: cleanBody.displayOrder !== undefined ? Number(cleanBody.displayOrder) : state.products.length + 1,
    };
    state.products.unshift(newProd);
    pushAudit(state, user, 'PRODUCT_MASTER', `Added Product: ${newProd.name}`, `Pack: ${newProd.packingSize || newProd.packingDetails || '-'} · Case: ${newProd.casePack || 1} ${newProd.unit || ''}`, {
      module: 'PRODUCT_MASTER',
      relatedId: newProd.id,
    });
    saveState(state);
    const canSeeCost = isAdminRole(user.role) || (user.role === 'BILLER' && user.billerPermissions?.viewProfitAndLoss === true);
    const safeProd = canSeeCost ? newProd : { ...newProd, purchaseRate: 0 };
    res.status(201).json({ product: safeProd, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.patch('/api/products/:id', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const prod = state.products.find((p) => p.id === req.params.id);
    if (!prod) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const perms = state.companySettings.rolePermissions;
    const updates = { ...(req.body || {}) };
    const requestedSelling = updates.sellingRate !== undefined ? Number(updates.sellingRate) : updates.ratePerUnit !== undefined ? Number(updates.ratePerUnit) : undefined;
    const requestedMrp = updates.mrp !== undefined ? Number(updates.mrp) : undefined;

    delete updates.purchaseRate;
    delete updates.ratePerUnit;
    delete updates.sellingRate;
    delete updates.mrp;
    delete updates.gstRate;
    delete updates.gstPercent;

    let queuedForAdmin = false;
    let queuedReq: ProductChangeRequest | undefined;

    if (user.role === 'BILLER') {
      const visKeys = new Set(['showToShopkeeper', 'showToSalesman', 'showToPacker', 'showOnWebsite', 'isActive']);
      const stockAvailKeys = new Set(['availability', 'unavailableReason']);
      const touchVis = Object.keys(updates).some((k) => visKeys.has(k));
      const touchAvail = updates.availability !== undefined && updates.availability !== prod.availability;
      const touchDetails = Object.keys(updates).some((k) => !visKeys.has(k) && !stockAvailKeys.has(k) && !['changeReason', 'stockCases'].includes(k));

      if (touchVis && !hasBillerWorkPerm(user, 'toggleProductVisibility').allowed) {
        res.status(403).json({ error: hasBillerWorkPerm(user, 'toggleProductVisibility').reason });
        return;
      }
      if (touchAvail && (!hasBillerWorkPerm(user, 'markOutOfStock').allowed || perms?.billerCanChangeProductAvailability === false)) {
        res.status(403).json({ error: hasBillerWorkPerm(user, 'markOutOfStock').reason });
        return;
      }
      if (touchDetails && (!hasBillerWorkPerm(user, 'editProduct').allowed || perms?.billerCanManageProducts === false)) {
        res.status(403).json({ error: hasBillerWorkPerm(user, 'editProduct').reason });
        return;
      }

      const proposedChanges: Partial<typeof updates> & { ratePerUnit?: number; mrp?: number } = {};
      if (updates.stockCases !== undefined && Number(updates.stockCases) !== Number(prod.stockCases)) {
        proposedChanges.stockCases = Number(updates.stockCases);
      }
      if (requestedSelling !== undefined && requestedSelling !== (prod.sellingRate ?? prod.ratePerUnit)) {
        proposedChanges.ratePerUnit = requestedSelling;
      }
      if (requestedMrp !== undefined && requestedMrp !== prod.mrp) {
        proposedChanges.mrp = requestedMrp;
      }

      const sensitiveKeys = Object.keys(proposedChanges);
      if (sensitiveKeys.length > 0 && perms?.billerRequireAdminApprovalForPriceChange !== false) {
        queuedForAdmin = true;
        queuedReq = {
          id: `pcr-${Date.now()}`,
          productId: prod.id,
          productName: prod.name,
          requestedUpdates: proposedChanges,
          reason: String(updates.changeReason || 'Biller requested product stock/rate update'),
          requestedById: user.id,
          requestedByName: user.name,
          requestedByRole: user.role,
          status: 'PENDING',
          createdAt: new Date().toISOString(),
        };
        state.productChangeRequests.unshift(queuedReq);
        pushNotif(state, {
          title: `Product Approval Needed: ${prod.name}`,
          message: `${user.name} requested update on ${prod.name}`,
          hindiMessage: `${user.name} ने ${prod.name} के अपडेट का अनुरोध भेजा है।`,
          type: 'ORDER',
          targetRole: 'ADMIN',
          relatedId: queuedReq.id,
        });
        pushAudit(state, user, 'PRODUCT_AVAILABILITY', `Queued Product Change: ${prod.name}`, queuedReq.reason, { badge: 'PENDING' });
        delete updates.stockCases;
      }
      delete updates.changeReason;
    } else if (isAdminRole(user.role)) {
      if (requestedSelling !== undefined && Number.isFinite(requestedSelling) && requestedSelling >= 0) {
        const prevRate = prod.sellingRate ?? prod.ratePerUnit ?? 0;
        if (prevRate !== requestedSelling) {
          pushAudit(state, user, 'PRICE_CHANGE', `Selling Rate Updated: ${prod.name}`, `₹${prevRate} → ₹${requestedSelling}`, {
            module: 'PRODUCT_MASTER',
            relatedId: prod.id,
            oldValue: String(prevRate),
            newValue: String(requestedSelling),
          });
        }
        prod.sellingRate = requestedSelling;
        prod.ratePerUnit = requestedSelling;
      }
      if (requestedMrp !== undefined && Number.isFinite(requestedMrp) && requestedMrp >= 0) {
        prod.mrp = requestedMrp;
      }
    }

    if (updates.availability && updates.availability !== prod.availability) {
      updates.unavailableBy = user.name;
      updates.unavailableAt = new Date().toISOString();
      pushAudit(
        state,
        user,
        'PRODUCT_AVAILABILITY',
        `Availability: ${prod.name}`,
        `Changed from ${prod.availability || 'AVAILABLE'} to ${updates.availability}. Reason: ${updates.unavailableReason || 'N/A'}`
      );
    }
    Object.assign(prod, updates);
    if (updates.packingSize && !updates.packingDetails) {
      prod.packingDetails = String(updates.packingSize);
    }
    pushAudit(state, user, 'PRODUCT_MASTER', `Updated Product: ${prod.name}`, `SKU: ${prod.productCode || '-'} · Active: ${prod.isActive !== false}`, {
      module: 'PRODUCT_MASTER',
      relatedId: prod.id,
    });
    saveState(state);
    const canSeeCost = isAdminRole(user.role) || (user.role === 'BILLER' && user.billerPermissions?.viewProfitAndLoss === true);
    const safeProd = canSeeCost
      ? prod
      : { ...prod, purchaseRate: 0, weightedAvgPurchaseRate: undefined, lastPurchaseRate: undefined, stockValuation: undefined };
    res.json({ product: safeProd, queuedForAdmin, productChangeRequest: queuedReq, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.post('/api/product-change-requests/:id/resolve', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const pcr = state.productChangeRequests.find((r) => r.id === req.params.id);
    if (!pcr) {
      res.status(404).json({ error: 'Product change request not found.' });
      return;
    }
    if (pcr.status !== 'PENDING') {
      res.status(400).json({ error: `Request already ${pcr.status}.` });
      return;
    }
    const action = req.body?.action === 'REJECT' ? 'REJECT' : 'APPROVE';
    const note = req.body?.reviewNote ? String(req.body.reviewNote) : undefined;
    pcr.status = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    pcr.reviewedByName = actor.name;
    pcr.reviewedAt = new Date().toISOString();
    pcr.reviewNote = note;

    if (action === 'APPROVE') {
      const prod = state.products.find((p) => p.id === pcr.productId);
      if (prod) {
        const cleanReqUpdates = { ...(pcr.requestedUpdates || {}) } as Record<string, unknown>;
        delete cleanReqUpdates.ratePerUnit;
        delete cleanReqUpdates.purchaseRate;
        delete cleanReqUpdates.mrp;
        delete cleanReqUpdates.gstRate;
        Object.assign(prod, cleanReqUpdates);
      }
    }
    pushNotif(state, {
      title: `Product Change ${action}ED: ${pcr.productName}`,
      message: `${pcr.productName} stock request ${action.toLowerCase()}ed by ${actor.name}.`,
      hindiMessage: `उत्पाद परिवर्तन अनुरोध (${pcr.productName}) ${action === 'APPROVE' ? 'स्वीकृत' : 'अस्वीकृत'} हुआ।`,
      type: 'BILLING',
      targetRole: 'BILLER',
      targetUserId: pcr.requestedById,
      relatedId: pcr.id,
    });
    pushAudit(state, actor, 'PRODUCT_AVAILABILITY', `Product Change ${action}: ${pcr.productName}`, note || pcr.reason);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.delete('/api/products/:id', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    state.products = state.products.filter((p) => p.id !== req.params.id);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  // ---------- ORDERS WORKFLOW (Place -> Approve -> Pack -> Biller BUSY -> Delivery -> Complete/Fail) ----------
  app.post('/api/orders', requireAuth, requireAcceptedEmployeeTerms, requireMenuAccess({ SALESMAN: 'SM_ORDERS', RETAILER: 'RT_CATALOG', BILLER: 'BL_ORDERS', ADMIN: 'AD_ORDERS' }, undefined, 'ADD'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const body = req.body || {};
    const retailerId = user.role === 'RETAILER' ? user.retailerId! : String(body.retailerId || '');
    const retailer = state.retailers.find((r) => r.id === retailerId);
    if (!retailer) {
      res.status(404).json({ error: 'Retailer not found.' });
      return;
    }
    if (
      retailer.fullLoginLocked ||
      retailer.status === 'BLOCKED' ||
      retailer.holdMode === 'LOGIN_BLOCK' ||
      retailer.holdMode === 'INACTIVE_CLOSED'
    ) {
      res.status(403).json({
        error: retailer.fullLockReason || retailer.orderLockReason || 'दुकानदार खाता पूरी तरह लॉक/निष्क्रिय है।',
      });
      return;
    }
    if (retailer.status !== 'APPROVED') {
      res.status(403).json({ error: 'Shopkeeper account is not approved.' });
      return;
    }
    const todayDate = new Date().toISOString().slice(0, 10);
    const isTempHoldActive =
      retailer.holdMode === 'TEMPORARY_HOLD' &&
      (!retailer.holdStartDate || todayDate >= retailer.holdStartDate) &&
      (!retailer.holdEndDate || todayDate <= retailer.holdEndDate);

    if (
      (retailer.holdMode === 'ORDER_HOLD' || isTempHoldActive) &&
      !(isAdminRole(user.role) && body.overrideOrderLock)
    ) {
      res.status(403).json({
        error: `${retailer.holdMode === 'TEMPORARY_HOLD' ? 'अस्थायी होल्ड' : 'ऑर्डर होल्ड'} सक्रिय है: ${retailer.orderLockReason || retailer.manualHoldReason || 'Admin द्वारा अस्थायी रोक'}${retailer.holdEndDate ? ` (दिनांक ${retailer.holdEndDate} तक)` : ''}`,
        orderLocked: true,
        orderLockReason: retailer.orderLockReason || retailer.manualHoldReason || 'Order Hold active',
        unlockCondition: retailer.orderUnlockCondition || retailer.manualHoldReleaseCondition || 'Admin approval required',
      });
      return;
    }
    if (retailer.holdMode === 'PAYMENT_HOLD' && !(isAdminRole(user.role) && body.overrideOrderLock)) {
      res.status(403).json({
        error: `पेमेंट होल्ड सक्रिय है: ${retailer.orderLockReason || 'पुराना भुगतान बकाया है'}। अनलॉक शर्त: ${retailer.orderUnlockCondition || 'बकाया भुगतान जमा करें'}`,
        orderLocked: true,
        orderLockReason: retailer.orderLockReason || 'Payment Hold active',
        unlockCondition: retailer.orderUnlockCondition || 'Clear overdue payment',
      });
      return;
    }
    if (
      retailer.holdMode === 'CREDIT_HOLD' &&
      !(retailer.allowCashOnlyOverride && body.paymentMode === 'PREPAID') &&
      !(isAdminRole(user.role) && body.overrideOrderLock)
    ) {
      res.status(403).json({
        error: retailer.allowCashOnlyOverride
          ? 'क्रेडिट होल्ड सक्रिय है — केवल प्रीपेड / कैश (Prepaid) ऑर्डर की अनुमति है।'
          : `क्रेडिट होल्ड सक्रिय है: ${retailer.orderLockReason || 'कृपया बिलिंग डेस्क से संपर्क करें'}।`,
        orderLocked: true,
        orderLockReason: retailer.orderLockReason || 'Credit Hold active',
        unlockCondition: retailer.allowCashOnlyOverride ? 'Place order in PREPAID / CASH mode' : (retailer.orderUnlockCondition || 'Clear overdue dues'),
      });
      return;
    }
    if (retailer.manualHold && !(isAdminRole(user.role) && body.overrideOrderLock)) {
      res.status(403).json({
        error: `दुकान मैनुअल होल्ड पर है: ${retailer.manualHoldReason || 'एडमिन द्वारा अस्थायी रोक'}. अनहोल्ड शर्त: ${retailer.manualHoldReleaseCondition || 'एडमिन/बिलिंग से संपर्क करें'}`,
        orderLocked: true,
        orderLockReason: retailer.manualHoldReason || 'Manual Hold active',
        unlockCondition: retailer.manualHoldReleaseCondition || 'Admin approval required',
      });
      return;
    }
    if (retailer.orderLocked && !(isAdminRole(user.role) && body.overrideOrderLock)) {
      res.status(403).json({
        error: `ऑर्डर लॉक सक्रिय है: ${retailer.orderLockReason || 'बकाया/भुगतान लंबित'}. अनलॉक शर्त: ${retailer.orderUnlockCondition || 'बिलिंग डेस्क से संपर्क करें'}`,
        orderLocked: true,
        orderLockReason: retailer.orderLockReason || 'Temporary order lock active',
        unlockCondition: retailer.orderUnlockCondition || 'Clear overdue bills or contact Billing Desk',
      });
      return;
    }
    const wfOrders = state.companySettings.orderWorkflowSettings;
    if (user.role === 'RETAILER' && (wfOrders?.shopkeeperSelfOrderEnabled === false || state.companySettings.rolePermissions?.retailerCanSelfOrder === false)) {
      res.status(403).json({ error: 'Shopkeeper self-order is currently disabled by Admin.' });
      return;
    }
    if (user.role === 'SALESMAN' && wfOrders?.salesmanOrderBookingEnabled === false) {
      res.status(403).json({ error: 'Salesman order booking is currently disabled by Admin.' });
      return;
    }
    if (
      user.role === 'BILLER' &&
      (wfOrders?.billerOrderCreationEnabled === false || state.companySettings.rolePermissions?.billerCanCreatePhoneOrder === false)
    ) {
      res.status(403).json({ error: 'Biller को फोन ऑर्डर बनाने की अनुमति बंद है।' });
      return;
    }
    if (
      !isAdminRole(user.role) &&
      Array.isArray(wfOrders?.whoCanCreateOrders) &&
      !wfOrders.whoCanCreateOrders.includes(user.role as 'RETAILER' | 'SALESMAN' | 'BILLER' | 'ADMIN')
    ) {
      res.status(403).json({ error: `Role ${user.role} is not allowed to create orders under current Order Workflow settings.` });
      return;
    }

    // Enforce granular Shopkeeper Right Restrictions
    const activeRestrictions = state.shopkeeperRestrictions.filter(
      (r) => r.retailerId === retailer.id && r.isActive && (!r.expiryDate || r.expiryDate >= todayDate)
    );
    const fullOrderBlock = activeRestrictions.find((r) =>
      r.rightKey === 'ORDER_BOOKING' || r.rightKey === 'NEW_ORDER_TEMP' || r.rightKey === 'ACCOUNT_RESTRICTED'
    );
    if (fullOrderBlock && !(isAdminRole(user.role) && body.overrideOrderLock)) {
      res.status(403).json({
        error: `ऑर्डर बुकिंग अधिकार बंद है: ${fullOrderBlock.reason}`,
        restrictionRight: fullOrderBlock.rightKey,
      });
      return;
    }

    // Enforce Terms & Conditions acceptance when Admin enables requireAcceptanceBeforeOrder
    if (user.role === 'RETAILER') {
      const applicableMandatoryTerms = state.termsVersions.filter(
        (tv) =>
          tv.status === 'PUBLISHED' &&
          tv.requireAcceptanceBeforeOrder &&
          (tv.scope === 'ALL_SHOPKEEPERS' || tv.targetRetailerIds?.includes(retailer.id))
      );
      const unaccepted = applicableMandatoryTerms.find(
        (tv) => !state.termsAcceptances.some((ta) => ta.termsVersionId === tv.id && ta.retailerId === retailer.id)
      );
      if (unaccepted) {
        res.status(403).json({
          error: `कृपया ऑर्डर करने से पहले नियम एवं शर्तें (${unaccepted.versionNumber}) स्वीकार करें।`,
          termsAcceptanceRequired: true,
          termsVersionId: unaccepted.id,
        });
        return;
      }
    }

    const orderMode: 'MANUAL' | 'PHOTO' = body.orderMode === 'PHOTO' ? 'PHOTO' : 'MANUAL';
    const rawItems = Array.isArray(body.items) ? body.items : [];
    const rawPhotos = Array.isArray(body.photoPages) ? body.photoPages : [];

    // Strict Module 1 Photo Order Validation (ZERO AI / ZERO OCR / No manual product list required)
    const validatedPhotoPages: PhotoOrderPage[] = [];
    if (orderMode === 'PHOTO') {
      if (rawPhotos.length === 0) {
        res.status(400).json({ error: 'हस्तलिखित ऑर्डर की कम से कम 1 फोटो अपलोड करना अनिवार्य है।' });
        return;
      }
      for (let idx = 0; idx < rawPhotos.length; idx++) {
        const pg = rawPhotos[idx] || {};
        const dataUrl = String(pg.imageDataUrl || '');
        if (!dataUrl.startsWith('data:image/') || dataUrl.startsWith('data:image/svg')) {
          res.status(400).json({ error: `Page ${idx + 1}: Invalid handwritten order image format. Only PNG/JPEG/WEBP photos are accepted.` });
          return;
        }
        validatedPhotoPages.push({
          id: String(pg.id || `pg-${Date.now()}-${idx + 1}`),
          pageNumber: Number(pg.pageNumber || idx + 1),
          imageDataUrl: dataUrl,
          caption: pg.caption ? String(pg.caption).trim() : undefined,
          capturedAt: String(pg.capturedAt || new Date().toISOString()),
        });
      }
    } else if (rawItems.length === 0) {
      res.status(400).json({ error: 'Order must contain at least one product.' });
      return;
    }

    const computedItems: OrderItem[] = [];
    for (const ri of rawItems) {
      const prod = state.products.find((p) => p.id === ri.productId);
      if (!prod) {
        res.status(400).json({ error: `Invalid product: ${ri.productId}` });
        return;
      }
      if ((prod.availability && prod.availability !== 'AVAILABLE') || prod.isActive === false) {
        res.status(400).json({ error: `${prod.name} वर्तमान में उपलब्ध नहीं है (Currently Unavailable)।` });
        return;
      }
      if (!(isAdminRole(user.role) && body.overrideOrderLock)) {
        const companyBlock = activeRestrictions.find(
          (r) =>
            r.rightKey === 'SPECIFIC_COMPANY' &&
            r.affectedCompanies?.some((c) => c.toLowerCase() === (prod.company || '').toLowerCase())
        );
        if (companyBlock) {
          res.status(403).json({
            error: `${prod.company || 'कंपनी'} के उत्पादों का ऑर्डर बंद है: ${companyBlock.reason}`,
            restrictionRight: 'SPECIFIC_COMPANY',
          });
          return;
        }
        const productBlock = activeRestrictions.find(
          (r) => r.rightKey === 'SPECIFIC_PRODUCT' && r.affectedProductIds?.includes(prod.id)
        );
        if (productBlock) {
          res.status(403).json({
            error: `${prod.name} का ऑर्डर बंद है: ${productBlock.reason}`,
            restrictionRight: 'SPECIFIC_PRODUCT',
          });
          return;
        }
      }
      const cartons = Math.max(0, Number(ri.cartons || 0));
      const pieces = Math.max(0, Number(ri.pieces || 0));
      const qty = cartons > 0 || pieces > 0 ? cartons * (prod.casePack || 1) + pieces : Math.max(1, Number(ri.quantity || 1));
      const itemRate = orderMode === 'MANUAL' ? Math.max(0, Number(prod.sellingRate ?? prod.ratePerUnit ?? 0) || 0) : 0;
      const itemTotal = Number((itemRate * qty).toFixed(2));
      computedItems.push({
        productId: prod.id,
        productName: prod.name,
        company: prod.company,
        unit: prod.unit,
        casePack: prod.casePack,
        cartons,
        pieces,
        originalCartons: cartons,
        originalPieces: pieces,
        originalQuantity: qty,
        quantity: qty,
        rate: itemRate,
        total: itemTotal,
      });
    }

    const subtotal =
      orderMode === 'MANUAL'
        ? Number(computedItems.reduce((s, it) => s + (it.total || 0), 0).toFixed(2))
        : 0;
    const taxAmount = 0;
    const totalAmount = subtotal;

    const rawPayType = String(body.paymentType || (body.paymentMode === 'PREPAID' ? 'CASH' : retailer.paymentType || 'CREDIT')).toUpperCase();
    const orderPaymentType: 'CASH' | 'CREDIT' | 'PARTIAL' =
      rawPayType === 'CASH' || rawPayType === 'PARTIAL' ? rawPayType : 'CREDIT';

    if (orderPaymentType !== 'CASH' && !(isAdminRole(user.role) && body.overrideOrderLock)) {
      if (retailer.creditFacilityEnabled === false || retailer.creditOrderPermission === false) {
        res.status(403).json({
          error: 'इस दुकानदार के लिए क्रेडिट (उधार) सुविधा बंद है — केवल CASH ऑर्डर की अनुमति है।',
          creditBlocked: true,
        });
        return;
      }
      if (retailer.temporaryCreditHold) {
        res.status(403).json({
          error: `क्रेडिट ऑर्डर अस्थायी रूप से होल्ड पर है: ${retailer.temporaryCreditHoldReason || 'बकाया समीक्षा लंबित'}। आप अभी भी CASH ऑर्डर कर सकते हैं।`,
          creditBlocked: true,
        });
        return;
      }
    }

    const activeDue = retailer.busyOutstandingAmount ?? retailer.currentDue;
    const overdueDaysInfo =
      orderPaymentType !== 'CASH' ? checkOverdueCreditDays(retailer, state) : { exceeded: false, oldestDays: 0 };

    const needsCreditApproval = orderPaymentType !== 'CASH' && overdueDaysInfo.exceeded;
    const needsAdminApproval =
      needsCreditApproval || (Boolean(body.isEmergency) && !isAdminRole(user.role) && user.role !== 'BILLER');
    const status: OrderStatus = needsAdminApproval ? 'PENDING_APPROVAL' : 'PENDING_PACKING';
    const now = new Date().toISOString();
    const orderNum = `ORD-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const placedByRole: Order['placedByRole'] =
      body.placedByRole === 'REORDER'
        ? 'REORDER'
        : user.role === 'BILLER'
        ? 'BILLER'
        : user.role === 'RETAILER'
        ? 'RETAILER'
        : isAdminRole(user.role)
        ? 'ADMIN'
        : 'SALESMAN';

    const orderSource: Order['orderSource'] =
      orderMode === 'PHOTO'
        ? 'SALESMAN_PHOTO'
        : placedByRole === 'BILLER'
        ? 'BILLER_DIRECT'
        : placedByRole === 'RETAILER' || placedByRole === 'REORDER'
        ? 'SHOPKEEPER_SELF'
        : placedByRole === 'ADMIN'
        ? 'ADMIN'
        : 'SALESMAN_MANUAL';

    const assignedSalesman = retailer.assignedSalesmanId
      ? state.users.find((u) => u.id === retailer.assignedSalesmanId)
      : undefined;

    const cutOffStr = state.companySettings.orderCutOffTime || '17:00';
    const nowDateObj = new Date();
    const nowHHMM = `${String(nowDateObj.getHours()).padStart(2, '0')}:${String(nowDateObj.getMinutes()).padStart(2, '0')}`;
    const isAfterCutOff = Boolean(cutOffStr && nowHHMM > cutOffStr);

    const salesmanAssignedForOrder =
      user.role === 'SALESMAN' ? isShopAssignedToSalesmanServer(retailer, user, state) : true;
    const requestedOrderCategory = String(body.orderCategory || '').toUpperCase();
    const orderCategory: Order['orderCategory'] =
      requestedOrderCategory === 'DIRECT_CALL' &&
      (user.role === 'SALESMAN' || user.role === 'BILLER' || isAdminRole(user.role))
        ? 'DIRECT_CALL'
        : user.role === 'SALESMAN'
        ? salesmanAssignedForOrder
          ? 'BEAT_ORDER'
          : 'OUTSIDE_BEAT'
        : placedByRole === 'BILLER'
        ? 'DIRECT_CALL'
        : 'BEAT_ORDER';

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber: orderNum,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      retailerPhone: retailer.phone,
      village: retailer.village,
      beatId: retailer.beatId || '',
      salesmanId: user.role === 'SALESMAN' ? user.id : assignedSalesman?.id || user.id,
      salesmanName: user.role === 'SALESMAN' ? user.name : assignedSalesman?.name || user.name,
      billerId: user.role === 'BILLER' ? user.id : undefined,
      billerName: user.role === 'BILLER' ? user.name : undefined,
      placedByRole,
      orderMode,
      orderSource,
      orderSourceLabel: resolveCanonicalOrderSourceLabel({ placedByRole, orderSource } as Order),
      orderCategory,
      photoPages: orderMode === 'PHOTO' ? validatedPhotoPages : undefined,
      orderRemarks: body.orderRemarks ? String(body.orderRemarks).trim() : body.deliveryNotes ? String(body.deliveryNotes).trim() : undefined,
      items: computedItems,
      subtotal,
      schemeDiscount: 0,
      taxAmount,
      totalAmount,
      paymentType: orderPaymentType,
      creditApprovalStatus: needsCreditApproval ? 'PENDING' : 'NOT_REQUIRED',
      isEmergency: Boolean(body.isEmergency),
      packingPriority: body.isEmergency ? 'URGENT' : 'NORMAL',
      currentOrderVersion: 1,
      requiresAdminApproval: needsAdminApproval,
      nextDayProcessing: isAfterCutOff,
      status,
      createdAt: now,
      deliveryNotes: body.deliveryNotes ? String(body.deliveryNotes) : undefined,
      statusTimeline: [
        {
          step: 'ORDER_PLACED',
          label:
            orderMode === 'PHOTO'
              ? `Handwritten Photo Order (${validatedPhotoPages.length} page${validatedPhotoPages.length > 1 ? 's' : ''}) by ${user.name}`
              : placedByRole === 'BILLER'
              ? `Phone Order Entered by Biller (${user.name})`
              : user.role === 'RETAILER'
              ? 'Order Placed (Shopkeeper Portal)'
              : 'Order Placed',
          timestamp: now,
          actorName: user.name,
          note: `${needsAdminApproval ? 'Sent for Admin Approval (Credit/Emergency)' : 'Ready for Packer Assignment / Packing'}${isAfterCutOff ? ` · After ${cutOffStr} cut-off (Next-day processing)` : ''}`,
        },
      ],
    };

    if (needsCreditApproval) {
      state.creditApprovalRequests.unshift({
        id: `cred-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        orderId: newOrder.id,
        orderNumber: orderNum,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        requestedAmount: 0,
        creditLimit: retailer.creditLimit,
        currentDue: activeDue,
        projectedDue: activeDue,
        allowedCreditDays: retailer.allowedCreditDays,
        reason: `Credit days exceeded: ${overdueDaysInfo.oldestDays} days > Allowed ${retailer.allowedCreditDays || 0} days`,
        status: 'PENDING',
        createdAt: now,
      });
    }

    // Reserve stock in cases for manual digital orders
    for (const ci of computedItems) {
      const prod = state.products.find((p) => p.id === ci.productId);
      if (prod) {
        const casesUsed = Math.ceil(ci.quantity / (prod.casePack || 1));
        prod.reservedCases = (prod.reservedCases || 0) + casesUsed;
      }
    }

    ensureOriginalOrderSnapshot(newOrder, user.name);
    state.orders.unshift(newOrder);
    if (user.role === 'SALESMAN') {
      recordEmployeeActivity(state, {
        employeeId: user.id,
        employeeCode: user.employeeId,
        employeeName: user.name,
        employeeRole: 'SALESMAN',
        activityType: needsAdminApproval ? 'ORDER_CREATED' : 'ORDER_SUBMITTED',
        lat: user.currentLocation?.lat,
        lng: user.currentLocation?.lng,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        shopName: retailer.shopName,
        village: retailer.village,
        beatId: retailer.beatId,
        orderId: newOrder.id,
        orderNumber: orderNum,
        orderDetails:
          orderMode === 'PHOTO'
            ? `Photo Order (${validatedPhotoPages.length} pg)`
            : `${computedItems.length} items · ₹${totalAmount.toLocaleString('en-IN')}`,
        status,
        remarks: `${orderMode === 'PHOTO' ? 'Photo' : 'Manual'} Order Booked`,
        timestamp: now,
      });
    }
    pushNotif(state, {
      title:
        orderMode === 'PHOTO'
          ? `Photo Order ${orderNum} (${validatedPhotoPages.length} Pg)`
          : newOrder.isEmergency
          ? `Emergency Order ${orderNum}`
          : `New Order ${orderNum}`,
      message: `${retailer.shopName} placed ${orderMode === 'PHOTO' ? 'handwritten photo order' : 'order'} ${orderNum} (${status}).`,
      hindiMessage: `${retailer.shopName} का नया ${orderMode === 'PHOTO' ? 'हस्तलिखित फोटो ' : ''}ऑर्डर ${orderNum} दर्ज हुआ।`,
      type: newOrder.isEmergency ? 'EMERGENCY' : 'ORDER',
      targetRole: needsAdminApproval ? 'ADMIN' : 'BILLER',
      relatedId: newOrder.id,
    });
    if (status === 'PENDING_PACKING') {
      pushNotif(state, {
        title: `${newOrder.isEmergency ? 'URGENT Packing Order' : 'New Order for Packing'}: ${orderNum}`,
        message: `${retailer.shopName} (${retailer.village}) · Source: ${orderSource} ready in Packing Inbox.`,
        hindiMessage: `${newOrder.isEmergency ? 'आपातकालीन: ' : ''}${retailer.shopName} का ऑर्डर ${orderNum} पैकिंग इनबॉक्स में प्राप्त हुआ।`,
        type: newOrder.isEmergency ? 'EMERGENCY' : 'ORDER',
        targetRole: 'PACKER',
        relatedId: newOrder.id,
      });
      const packerIds = state.users.filter((u) => u.role === 'PACKER' && !isUserAccountBlocked(u, state)).map((u) => u.id);
      if (packerIds.length > 0) {
        broadcastToUsers(packerIds, 'packing:new_order', {
          orderId: newOrder.id,
          orderNumber: orderNum,
          retailerName: retailer.shopName,
          isEmergency: newOrder.isEmergency,
          orderSource,
        });
      }
    }
    if (orderMode === 'PHOTO') {
      pushNotif(state, {
        title: `Photo Order for Packing: ${orderNum}`,
        message: `${retailer.shopName} handwritten photo order (${validatedPhotoPages.length} pages) ready for Packing Inbox.`,
        hindiMessage: `${retailer.shopName} की हस्तलिखित ऑर्डर फोटो (${validatedPhotoPages.length} पेज) पैकिंग के लिए उपलब्ध है।`,
        type: 'ORDER',
        targetRole: 'BILLER',
        relatedId: newOrder.id,
      });
    }
    pushAudit(
      state,
      user,
      orderMode === 'PHOTO' ? 'PHOTO_ORDER_BOOKED' : 'ORDER_CREATE',
      `${orderMode === 'PHOTO' ? 'Photo Order' : 'New Order'} ${orderNum}`,
      `${retailer.shopName} | ${orderMode === 'PHOTO' ? `${validatedPhotoPages.length} Handwritten Photo Page(s) (No AI/OCR)` : `Items: ${computedItems.length}`} | Status: ${status}`,
      { badge: orderNum, relatedId: newOrder.id }
    );
    saveState(state);

    res.status(201).json({
      order: newOrder,
      bootstrap: buildUserBootstrap(state, user, req.authToken),
    });
  });

  app.post('/api/orders/:id/approve', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const now = new Date().toISOString();
    ensureOriginalOrderSnapshot(order);
    order.status = 'PENDING_PACKING';
    if (order.isEmergency) {
      order.packingPriority = 'URGENT';
    }
    order.approvedAt = now;
    order.approvedBy = req.authUser!.name;
    if (order.creditApprovalStatus === 'PENDING') {
      order.creditApprovalStatus = 'APPROVED';
      const credReq = state.creditApprovalRequests.find((c) => c.orderId === order.id && c.status === 'PENDING');
      if (credReq) {
        credReq.status = 'APPROVED';
        credReq.reviewedById = req.authUser!.id;
        credReq.reviewedByName = req.authUser!.name;
        credReq.reviewedAt = now;
      }
    }
    order.statusTimeline = [
      ...(order.statusTimeline || []),
      { step: 'APPROVED', label: 'Approved by Admin → Sent to Packing', timestamp: now, actorName: req.authUser!.name },
    ];
    pushNotif(state, {
      title: `${order.isEmergency ? 'URGENT ' : ''}Order Ready for Packing: ${order.orderNumber}`,
      message: `${order.retailerName} (${order.village}) approved & added to Centralized Packing Inbox.`,
      hindiMessage: `ऑर्डर ${order.orderNumber} स्वीकृत होकर पैकिंग इनबॉक्स में आ गया है।`,
      type: order.isEmergency ? 'EMERGENCY' : 'ORDER',
      targetRole: 'PACKER',
      relatedId: order.id,
    });
    const packerIds = state.users.filter((u) => u.role === 'PACKER' && !isUserAccountBlocked(u, state)).map((u) => u.id);
    if (packerIds.length > 0) {
      broadcastToUsers(packerIds, 'packing:new_order', {
        orderId: order.id,
        orderNumber: order.orderNumber,
        retailerName: order.retailerName,
        isEmergency: order.isEmergency,
      });
    }
    pushAudit(state, req.authUser!, 'ADMIN_APPROVAL', `Order Approved: ${order.orderNumber}`, `${order.retailerName} → Packing Queue`);
    saveState(state);
    res.json({ bootstrap: buildUserBootstrap(state, req.authUser!, req.authToken) });
  });

  app.post('/api/orders/:id/reject', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    if (user.role === 'BILLER' && !state.companySettings.rolePermissions?.billerCanCancelOrder) {
      res.status(403).json({ error: 'Biller cannot cancel orders.' });
      return;
    }
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    order.status = 'CANCELLED';
    const reason = String(req.body?.reason || 'Cancelled');
    order.deliveryNotes = reason;
    order.statusTimeline = [
      ...(order.statusTimeline || []),
      { step: 'CANCELLED', label: `Cancelled (${reason})`, timestamp: new Date().toISOString(), actorName: user.name },
    ];
    pushAudit(state, user, 'ADMIN_APPROVAL', `Order Cancelled: ${order.orderNumber}`, reason);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, user) });
  });

  // Assign Packer to Order (Restricted ONLY to Held/Stuck orders with mandatory reason — never manual assignment for normal inbox orders)
  app.post('/api/orders/:id/assign-packer', requireAuth, requireRoles('BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const pReassign = hasBillerWorkPerm(actor, 'reassignStuckPacking');
      if (!pReassign.allowed) {
        res.status(403).json({ error: pReassign.reason });
        return;
      }
    }
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const isHeldOrStuck = order.packingPriority === 'HOLD' || order.status === 'PACKING_IN_PROGRESS' || Boolean(order.packerId);
    if (!isHeldOrStuck) {
      res.status(400).json({
        error: 'सामान्य ऑर्डर अपने आप Packer Inbox में जाते हैं — मैन्युअल Packer Assignment बंद है। केवल Hold या Stuck पैकिंग ही री-असाइन की जा सकती है।',
      });
      return;
    }
    const reason = String(req.body?.reason || req.body?.note || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'Held/Stuck ऑर्डर पर Packer री-असाइन करने के लिए कारण (Reason) अनिवार्य है।' });
      return;
    }
    const packerId = String(req.body?.packerId || '').trim();
    const packer = state.users.find((u) => u.id === packerId && u.role === 'PACKER' && !isUserAccountBlocked(u, state));
    if (!packer) {
      res.status(404).json({ error: 'Valid active Packer user is required.' });
      return;
    }
    const now = new Date().toISOString();
    order.assignedPackerId = packer.id;
    order.assignedPackerName = packer.name;
    order.packerId = packer.id;
    order.packerName = packer.name;
    order.packerEmployeeId = packer.employeeId;
    order.packerLoginId = packer.username;
    if (order.status === 'APPROVED' || order.status === 'PENDING_APPROVAL') {
      order.status = 'PENDING_PACKING';
    }
    order.statusTimeline = [
      ...(order.statusTimeline || []),
      {
        step: 'PACKER_ASSIGNED',
        label: `Reassigned to Packer: ${packer.name} (${packer.employeeId || ''})`,
        timestamp: now,
        actorName: actor.name,
        note: reason,
      },
    ];
    pushNotif(state, {
      title: `Packing Assigned: ${order.orderNumber}`,
      message: `${order.retailerName} (${order.orderMode === 'PHOTO' ? `${order.photoPages?.length || 0} photo pages` : `${order.items.length} items`}) reassigned by ${actor.name}: ${reason}`,
      hindiMessage: `ऑर्डर ${order.orderNumber} (${order.retailerName}) की पैकिंग आपको री-असाइन की गई है।`,
      type: 'ORDER',
      targetRole: 'PACKER',
      targetUserId: packer.id,
      relatedId: order.id,
    });
    pushAudit(state, actor, 'PACKER_ASSIGNED', `Reassigned Packer for ${order.orderNumber}`, `${packer.name} (${packer.employeeId || packer.id}) · ${reason}`, {
      module: 'PACKING',
      relatedId: order.id,
      shopkeeperName: order.retailerName,
      reason,
    });
    saveState(state);
    res.json({ order, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/orders/:id/packing-start', requireAuth, requireAcceptedEmployeeTerms, requireRoles('PACKER', 'BILLER', 'ADMIN'), requireMenuAccess({ PACKER: 'PK_PACKING', BILLER: 'BL_PACKING', ADMIN: 'AD_ORDERS' }, undefined, 'VIEW'), (req: AuthedRequest, res) => {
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
          error: `यह ऑर्डर पहले से ${order.packerName || order.assignedPackerName || 'अन्य पैकर'} द्वारा पैकिंग में लॉक है (Concurrent Lock)।`,
          lockedById: order.packerId || order.assignedPackerId,
          lockedByName: order.packerName || order.assignedPackerName,
        });
        return;
      }
      res.status(403).json({ error: 'यह ऑर्डर आपके लिए उपलब्ध नहीं है (Order already claimed or self-packing disabled).' });
      return;
    }
    ensureOriginalOrderSnapshot(order);
    const now = new Date().toISOString();
    const isFreshStart = !order.packingStartedAt;
    if (isFreshStart) {
      order.packingStartedAt = now;
    }
    if (!order.packerId && user.role === 'PACKER') {
      order.packerId = user.id;
      order.packerName = user.name;
      order.packerEmployeeId = user.employeeId;
      order.packerLoginId = user.username;
    }
    if (user.role === 'BILLER' && !order.billerPackingStartedAt) {
      order.billerPackingStartedAt = now;
    }
    const prevStageBeforePackStart = classifyOrderPrimaryWorkflowStage(order);
    if (order.status === 'PENDING_PACKING' || order.status === 'APPROVED') {
      order.status = 'PACKING_IN_PROGRESS';
    }
    if (isFreshStart) {
      appendWorkflowHistory(order, {
        fromStage: prevStageBeforePackStart,
        toStage: 'PACKING_IN_PROGRESS',
        action: 'PACKING_STARTED',
        actorId: user.id,
        actorName: user.name,
        actorRole: user.role,
        note: `Packing started by ${user.name}`,
        timestamp: now,
      });
    } else {
      order.updatedAt = now;
    }
    if (isFreshStart || !(order.statusTimeline || []).some((t) => t.step === 'PACKING_STARTED')) {
      order.statusTimeline = [
        ...(order.statusTimeline || []),
        {
          step: 'PACKING_STARTED',
          label: `Packing Started by ${user.name} (Shopkeeper Edit/Cancel Locked)`,
          timestamp: now,
          actorName: user.name,
        },
      ];
      pushNotif(state, {
        title: `Packing Started: ${order.orderNumber}`,
        message: `Your order ${order.orderNumber} is now in Packing. Edit/Cancel is now locked.`,
        hindiMessage: `आपका Order #${order.orderNumber} अब Packing में चला गया है। अब Order में बदलाव के लिए Biller/Admin से संपर्क करें।`,
        type: 'ORDER',
        targetRole: 'RETAILER',
        targetUserId: state.users.find((u) => u.retailerId === order.retailerId)?.id,
        relatedId: order.id,
      });
    }
    saveState(state);
    res.json({ packingStartedAt: order.packingStartedAt, lockedForEdit: true, bootstrap: buildUserBootstrap(state, user, req.authToken) });
  });

  app.post('/api/orders/:id/pack', requireAuth, requireAcceptedEmployeeTerms, requireRoles('PACKER', 'ADMIN'), requireMenuAccess({ PACKER: 'PK_PACKING', ADMIN: 'AD_ORDERS' }, undefined, 'SUBMIT'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (!isPackerAuthorizedForOrder(user, order)) {
      if (user.role === 'PACKER' && (order.packerId || order.assignedPackerId)) {
        res.status(409).json({
          error: `यह ऑर्डर किसी अन्य पैकर (${order.packerName || order.assignedPackerName || 'Packer'}) द्वारा लॉक है।`,
          lockedById: order.packerId || order.assignedPackerId,
          lockedByName: order.packerName || order.assignedPackerName,
        });
        return;
      }
      res.status(403).json({ error: 'यह ऑर्डर किसी अन्य पैकर को असाइन है (Only authorized Packer can submit packing).' });
      return;
    }
    ensureOriginalOrderSnapshot(order);

    const perms = state.companySettings.rolePermissions;
    const dispatchMode = (req.body?.dispatchMode || 'FULL') as 'FULL' | 'PARTIAL_DISPATCH' | 'HOLD';
    const holdReason = String(req.body?.holdReason || '').trim();
    const now = new Date().toISOString();

    if (dispatchMode !== 'HOLD' && (order.packingClarifications || []).some((c) => c.status === 'OPEN')) {
      res.status(400).json({
        error: 'इस ऑर्डर पर बिलर स्पष्टीकरण (Biller Clarification) लंबित है। जब तक बिलर उत्तर न दें, पैकिंग पूर्ण नहीं की जा सकती।',
      });
      return;
    }

    const packedItemsInput: Array<{
      productId: string;
      packedQuantity: number;
      packedCartons?: number;
      packedPieces?: number;
      damagedQuantity?: number;
      extraQuantity?: number;
      removedDuringPacking?: boolean;
      removedReason?: string;
      packingStatus: 'PENDING' | 'PACKED' | 'SHORT' | 'OUT_OF_STOCK' | 'HOLD' | 'REMOVED';
      packerNotes?: string;
      quantityChangeReason?: string;
      barcodeVerified?: boolean;
      packedChecked?: boolean;
    }> = Array.isArray(req.body?.packedItems) ? req.body.packedItems : [];

    const boxes = Math.max(0, Number(req.body?.cartonPackageCount ?? req.body?.packedBoxesCount ?? 0));
    const thelis = Math.max(0, Number(req.body?.thailaPackageCount ?? req.body?.packedTheliCount ?? 0));
    const kattas = Math.max(0, Number(req.body?.kattaPackageCount ?? req.body?.packedKattaCount ?? 0));
    const otherPackages = Math.max(0, Number(req.body?.loosePackageCount ?? req.body?.otherPackageCount ?? 0));
    const rawNag = boxes + thelis + kattas + otherPackages;
    const totalNag = Math.max(rawNag, Number(req.body?.totalNagCount || rawNag || 0));
    const isDirectPhotoPacking =
      order.orderMode === 'PHOTO' &&
      (req.body?.packingMethod === 'PHOTO_DIRECT' || (order.items.length === 0 && packedItemsInput.length === 0));

    // CRITICAL POST-BILLING PROTECTION (Part B): If BUSY invoice is already generated, Packer cannot directly finalize changes
    if (Boolean(order.busyInvoiceNumber) && !isAdminRole(user.role)) {
      const firstChanged = packedItemsInput.find((pi) => {
        const it = order.items.find((x) => x.productId === pi.productId);
        return it && Number(pi.packedQuantity) !== (it.packedQuantity ?? it.quantity);
      });
      const targetItem = firstChanged
        ? order.items.find((x) => x.productId === firstChanged.productId)
        : order.items[0];
      const corrReason =
        String(req.body?.packingNotes || firstChanged?.quantityChangeReason || firstChanged?.packerNotes || '').trim() ||
        'Post-billing packing correction submitted by Packer';

      const corrReq: PackingModificationRequest = {
        id: `preq-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        retailerId: order.retailerId,
        retailerName: order.retailerName,
        requestType: 'CORRECTION',
        productId: targetItem?.productId || '',
        productName: targetItem?.productName || 'Post-Bill Nag/Qty Correction',
        company: targetItem?.company,
        originalQty: targetItem?.packedQuantity ?? targetItem?.quantity ?? 0,
        requestedCartons: firstChanged?.packedCartons ?? 0,
        requestedPieces: firstChanged?.packedPieces ?? 0,
        requestedQty: firstChanged ? Number(firstChanged.packedQuantity) : (targetItem?.packedQuantity ?? targetItem?.quantity ?? 0),
        correctedNagCounts: { cartons: boxes, theli: thelis, katta: kattas, other: otherPackages },
        reason: corrReason,
        requestedById: user.id,
        requestedByName: user.name,
        requestedAt: now,
        status: 'PENDING',
      };
      state.packingRequests.unshift(corrReq);
      order.status = 'PACKING_CORRECTION_PENDING';
      order.postBillCorrectionPending = true;
      order.statusTimeline = [
        ...(order.statusTimeline || []),
        {
          step: 'PACKING_CORRECTION_PENDING',
          label: `Post-Bill Correction Requested by ${user.name} (Bill ${order.busyInvoiceNumber} Unchanged)`,
          timestamp: now,
          actorName: user.name,
          note: corrReason,
        },
      ];
      pushNotif(state, {
        title: `Post-Bill Correction Approval Needed: ${order.orderNumber}`,
        message: `${user.name} submitted packing correction on billed order ${order.busyInvoiceNumber} (${corrReason}). Original bill preserved until approved.`,
        hindiMessage: `आपात सूचना: बिल ${order.busyInvoiceNumber} के बाद पैकिंग सुधार अनुरोध (${corrReason}) स्वीकृति हेतु लंबित है।`,
        type: 'EMERGENCY',
        targetRole: 'BILLER',
        relatedId: order.id,
      });
      pushNotif(state, {
        title: `Post-Bill Correction Approval Needed: ${order.orderNumber}`,
        message: `${user.name} submitted post-bill correction on ${order.busyInvoiceNumber}.`,
        hindiMessage: `आपात सूचना: बिल ${order.busyInvoiceNumber} में पैकर सुधार अनुरोध लंबित है।`,
        type: 'EMERGENCY',
        targetRole: 'ADMIN',
        relatedId: order.id,
      });
      pushAudit(state, user, 'PACKING_CORRECTION', `Post-Bill Correction Pending: ${order.orderNumber}`, corrReason, {
        badge: 'PENDING_BILLER',
      });
      saveState(state);
      res.json({ postBillCorrectionPending: true, request: corrReq, bootstrap: buildBootstrapForUser(state, user) });
      return;
    }

    // Strict Guard: Prevent packing above usable godown stock, unauthorized qty increases, or unauthorized item removal
    for (const pi of packedItemsInput) {
      const item = order.items.find((i) => i.productId === pi.productId);
      if (!item) continue;
      if ((pi.packingStatus === 'REMOVED' || pi.removedDuringPacking) && perms?.packerCanRemoveItemsDuringPacking === false && !isAdminRole(user.role)) {
        res.status(403).json({ error: `${item.productName}: Admin ने पैकिंग के दौरान आइटम हटाने की अनुमति बंद की हुई है।` });
        return;
      }
      if ((pi.packingStatus === 'REMOVED' || pi.removedDuringPacking) && !(pi.removedReason || pi.quantityChangeReason || pi.packerNotes || '').trim()) {
        res.status(400).json({ error: `${item.productName}: आइटम हटाने का कारण दर्ज करना अनिवार्य है।` });
        return;
      }

      const pQty = pi.packingStatus === 'REMOVED' || pi.removedDuringPacking ? 0 : Math.max(0, Number(pi.packedQuantity));
      const prod = state.products.find((p) => p.id === item.productId);
      if (prod && pQty > 0) {
        const usableCases = Math.max(0, (prod.stockCases || 0) - (prod.quarantineCases || 0));
        const usableUnits = usableCases * (prod.casePack || 1);
        if (pQty > usableUnits) {
          res.status(400).json({
            error: `${prod.name}: उपलब्ध गोदाम स्टॉक (${usableCases} पेटी / ${usableUnits} ${prod.unit}) से अधिक पैकिंग संभव नहीं है।`,
          });
          return;
        }
      }

      if (pQty > item.quantity && !isAdminRole(user.role)) {
        const hasApprovedInc = state.packingRequests.some(
          (r) =>
            r.orderId === order.id &&
            r.productId === item.productId &&
            (r.requestType === 'INCREASE_QTY' || r.requestType === 'ADD_ITEM') &&
            r.status === 'APPROVED'
        );
        if (!hasApprovedInc && perms?.packerRequireApprovalForIncrease !== false) {
          res.status(403).json({
            error: `${item.productName}: बिना Admin/Biller अप्रूवल के ऑर्डर मात्रा से अधिक पैक नहीं कर सकते। कृपया Increase Qty Request भेजें।`,
          });
          return;
        }
      }

      if (dispatchMode !== 'HOLD' && pQty < item.quantity && pi.packingStatus !== 'REMOVED' && !pi.removedDuringPacking) {
        const rsn = (pi.quantityChangeReason || pi.packerNotes || '').trim();
        if (!rsn) {
          res.status(400).json({
            error: `${item.productName}: मात्रा कम करने या Out-of-Stock करने का कारण दर्ज करना अनिवार्य है।`,
          });
          return;
        }
      }
    }

    if (dispatchMode !== 'HOLD') {
      if (perms?.packerRequireNagCount !== false && rawNag <= 0) {
        res.status(400).json({ error: 'कम से कम 1 कार्टन, थैली, कट्टा या अन्य पैकेज (कुल नग) दर्ज करना अनिवार्य है।' });
        return;
      }
      if (req.body?.packingChecklist) {
        const ck = req.body.packingChecklist;
        if (
          !ck.allAvailableChecked ||
          !ck.quantityVerified ||
          !ck.missingChecked ||
          !ck.extraItemApproved ||
          !ck.nagCountEntered
        ) {
          res.status(400).json({
            error: 'कृपया पैकिंग पुष्टि के सभी चेकलिस्ट बिंदु सत्यापित करें (Checklist Incomplete)।',
          });
          return;
        }
      }
    }

    const modifiedActors = new Set<string>();
    const addedActors = new Set<string>();
    const diffSummaries: string[] = [];
    const newlyRemoved: OrderItem[] = [];
    const updatedItems = order.items.map((item) => {
      if (item.addedBy) addedActors.add(item.addedBy);
      if (item.addedDuringPacking) diffSummaries.push(`Added ${item.productName}`);
      const pi = packedItemsInput.find((x) => x.productId === item.productId);
      if (!pi) return item;

      const isRemoved = pi.packingStatus === 'REMOVED' || Boolean(pi.removedDuringPacking);
      const pQty = isRemoved ? 0 : Math.max(0, Number(pi.packedQuantity));
      const origQty = item.originalQuantity ?? item.quantity;
      const origCartons = item.originalCartons ?? item.cartons ?? Math.floor(origQty / (item.casePack || 1));
      const origPieces = item.originalPieces ?? item.pieces ?? (origQty % (item.casePack || 1));
      const isReduced = pQty < origQty;
      const isExtra = pQty > origQty;
      const changeReason = (pi.removedReason || pi.quantityChangeReason || pi.packerNotes || item.quantityChangeReason || '').trim();
      if (isReduced || isRemoved || isExtra) modifiedActors.add(user.name);
      if (item.quantityChangedBy) modifiedActors.add(item.quantityChangedBy);

      if (isRemoved) {
        diffSummaries.push(`Removed ${item.productName} (${changeReason})`);
      } else if (pQty !== origQty) {
        diffSummaries.push(`${item.productName}: ${origQty} → ${pQty}`);
      }

      const nextItem: OrderItem = {
        ...item,
        originalQuantity: origQty,
        originalCartons: origCartons,
        originalPieces: origPieces,
        packedQuantity: pQty,
        packedCartons: pi.packedCartons ?? Math.floor(pQty / (item.casePack || 1)),
        packedPieces: pi.packedPieces ?? (pQty % (item.casePack || 1)),
        shortQuantity: isRemoved ? origQty : Math.max(0, origQty - pQty),
        extraQuantity: Math.max(0, pQty - origQty, Number(pi.extraQuantity || 0)),
        damagedQuantity: Number(pi.damagedQuantity || item.damagedQuantity || 0) || undefined,
        packingStatus: dispatchMode === 'HOLD' ? ('HOLD' as const) : isRemoved ? ('REMOVED' as const) : pi.packingStatus,
        packerNotes: pi.packerNotes ?? item.packerNotes,
        quantityChangeReason: isReduced || isRemoved ? changeReason : item.quantityChangeReason,
        quantityChangedBy: isReduced || isRemoved || isExtra ? user.name : item.quantityChangedBy,
        quantityChangedAt: isReduced || isRemoved || isExtra ? now : item.quantityChangedAt,
        removedDuringPacking: isRemoved || item.removedDuringPacking,
        removedBy: isRemoved ? user.name : item.removedBy,
        removedReason: isRemoved ? changeReason : item.removedReason,
        removedAt: isRemoved ? now : item.removedAt,
        barcodeVerified: pi.barcodeVerified ?? item.barcodeVerified,
        packedChecked: pi.packedChecked !== undefined ? Boolean(pi.packedChecked) : pi.packingStatus !== 'PENDING',
        rate: 0,
        total: 0,
      };
      if (isRemoved) newlyRemoved.push(nextItem);
      return nextItem;
    });
    if (newlyRemoved.length > 0) {
      order.removedItems = [
        ...(order.removedItems || []).filter((r) => !newlyRemoved.some((nr) => nr.productId === r.productId)),
        ...newlyRemoved,
      ];
    }
    if (diffSummaries.length > 0 || updatedItems.some((i) => i.addedDuringPacking || i.removedDuringPacking || (i.packedQuantity ?? i.quantity) !== (i.originalQuantity ?? i.quantity))) {
      order.updatedDuringPacking = true;
      order.packingDiffSummary = Array.from(new Set(diffSummaries)).join(' | ') || 'Quantities/items adjusted during packing';
    }

    // If Hold Order selected
    if (dispatchMode === 'HOLD') {
      if (!holdReason) {
        res.status(400).json({ error: 'ऑर्डर होल्ड करने का कारण (Hold Reason) दर्ज करना अनिवार्य है।' });
        return;
      }
      order.items = updatedItems;
      order.status = 'PACKING_IN_PROGRESS';
      order.packingPriority = 'HOLD';
      order.holdReason = holdReason;
      order.packingNotes = req.body?.packingNotes || holdReason;
      order.statusTimeline = [
        ...(order.statusTimeline || []),
        {
          step: 'PACKING_HOLD',
          label: `Packing Put On Hold (${holdReason})`,
          timestamp: now,
          actorName: user.name,
        },
      ];
      pushNotif(state, {
        title: `Order On Hold: ${order.orderNumber}`,
        message: `${order.retailerName} held by ${user.name}: ${holdReason}`,
        hindiMessage: `ऑर्डर ${order.orderNumber} होल्ड पर रखा गया: ${holdReason}`,
        type: 'ORDER',
        targetRole: 'ADMIN',
        relatedId: order.id,
      });
      pushAudit(state, user, 'PACKING_HOLD', `Order Hold ${order.orderNumber}`, holdReason, { badge: 'HOLD' });
      saveState(state);
      res.json({ bootstrap: buildBootstrapForUser(state, user) });
      return;
    }

    // Record Shortage Reports for reduced/OOS items
    updatedItems.forEach((it) => {
      const pQty = it.packedQuantity ?? it.quantity;
      const origQty = it.originalQuantity ?? it.quantity;
      if (pQty < origQty) {
        const prod = state.products.find((p) => p.id === it.productId);
        const availUnits = prod
          ? Math.max(0, (prod.stockCases || 0) - (prod.quarantineCases || 0)) * (prod.casePack || 1)
          : 0;
        // Replace existing report for same order+product if re-packed
        state.shortageReports = state.shortageReports.filter(
          (sr) => !(sr.orderId === order.id && sr.productId === it.productId)
        );
        const rep: PackingShortageReport = {
          id: `sr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          orderId: order.id,
          orderNumber: order.orderNumber,
          retailerId: order.retailerId,
          retailerName: order.retailerName,
          productId: it.productId,
          productName: it.productName,
          company: it.company || prod?.company,
          orderedQty: origQty,
          availableStockUnits: availUnits,
          packedQty: pQty,
          shortQty: origQty - pQty,
          reason: it.quantityChangeReason || it.packerNotes || 'Stock shortage during packing',
          packerId: user.id,
          packerName: user.name,
          timestamp: now,
        };
        state.shortageReports.unshift(rep);
      }
    });

    order.originalTotalAmount = order.originalTotalAmount ?? order.totalAmount;
    order.items = updatedItems;
    const recalc = recalculateOrderTotalsServer(order, state, true);
    const unpackedCount = updatedItems.filter(
      (i) => i.packingStatus === 'OUT_OF_STOCK' || (i.packedQuantity ?? 0) === 0
    ).length;

    const approvedReviews = Array.from(
      new Set(
        state.packingRequests
          .filter((r) => r.orderId === order.id && r.status === 'APPROVED' && r.reviewedByName)
          .map((r) => r.reviewedByName!)
      )
    );

    const packingStartedAt = req.body?.packingStartedAt
      ? String(req.body.packingStartedAt)
      : order.packingStartedAt || now;
    const packingCompletedAt = req.body?.packingCompletedAt ? String(req.body.packingCompletedAt) : now;
    const packingDurationSeconds = Math.max(
      1,
      Math.round((new Date(packingCompletedAt).getTime() - new Date(packingStartedAt).getTime()) / 1000)
    );

    order.subtotal = recalc.subtotal;
    order.schemeDiscount = recalc.schemeDiscount;
    order.taxAmount = recalc.taxAmount;
    order.totalAmount = recalc.totalAmount;
    order.status = 'PACKED';
    if (order.packingPriority === 'HOLD') order.packingPriority = 'NORMAL';
    order.holdReason = undefined;
    order.packingProgressDraft = undefined;
    syncPackingSessionRow(order.id, user.id, undefined);
    order.packingStartedAt = packingStartedAt;
    order.packingCompletedAt = packingCompletedAt;
    order.packingDurationSeconds = packingDurationSeconds;
    order.packerId = user.id;
    order.packerName = user.name;
    order.packerEmployeeId = user.employeeId;
    order.packerLoginId = user.username;
    order.packedAt = packingCompletedAt;
    order.packedBoxesCount = boxes;
    order.packedTheliCount = thelis;
    order.packedKattaCount = kattas;
    order.otherPackageCount = otherPackages;
    order.cartonPackageCount = boxes;
    order.thailaPackageCount = thelis;
    order.kattaPackageCount = kattas;
    order.loosePackageCount = otherPackages;
    order.packingMethod = isDirectPhotoPacking ? 'PHOTO_DIRECT' : 'DIGITAL_ITEMS';
    if (req.body?.outerCartonCount !== undefined) order.outerCartonCount = Number(req.body.outerCartonCount || 0);
    if (req.body?.loosePiecesCount !== undefined) {
      order.packingNotes = `${req.body?.packingNotes ? String(req.body.packingNotes) + ' | ' : ''}Loose Pieces: ${Number(req.body.loosePiecesCount || 0)}`;
    } else {
      order.packingNotes = req.body?.packingNotes;
    }
    if (req.body?.shortageNotes || req.body?.damageNotes || req.body?.unavailableNotes) {
      const extraNotes = [
        req.body?.shortageNotes ? `Shortage: ${String(req.body.shortageNotes).trim()}` : '',
        req.body?.damageNotes ? `Damage: ${String(req.body.damageNotes).trim()}` : '',
        req.body?.unavailableNotes ? `Unavailable: ${String(req.body.unavailableNotes).trim()}` : '',
      ].filter(Boolean).join(' · ');
      order.packingNotes = [order.packingNotes, extraNotes].filter(Boolean).join(' | ');
    }
    order.totalNagCount = totalNag;
    order.packingChecklist = req.body?.packingChecklist;
    order.isPartiallyPacked =
      dispatchMode === 'PARTIAL_DISPATCH' ||
      updatedItems.some((i) => (i.packedQuantity ?? i.quantity) < (i.originalQuantity ?? i.quantity));
    order.unpackedItemsCount = unpackedCount;

    const refNumber = nextPackingRefNumber(state);
    const nextPackingVersionNum = (order.packingVersions?.length || 0) + 1;
    const versionRecord: PackingVersionRecord = {
      versionNumber: nextPackingVersionNum,
      packingRefNumber: refNumber,
      orderVersionPacked: order.currentOrderVersion || 1,
      packerId: user.id,
      packerName: user.name,
      startedAt: packingStartedAt,
      completedAt: packingCompletedAt,
      packingMethod: isDirectPhotoPacking ? 'PHOTO_DIRECT' : 'DIGITAL_ITEMS',
      materials: {
        carton: boxes,
        thaila: thelis,
        katta: kattas,
        loose: otherPackages,
        totalPackages: totalNag,
        remarks: order.packingNotes,
      },
      itemsSnapshot: updatedItems.map((it) => ({
        productId: it.productId,
        productName: it.productName,
        orderedQty: it.originalQuantity ?? it.quantity,
        packedQty: it.packedQuantity ?? it.quantity,
        unit: it.unit,
        status: it.packingStatus || 'PACKED',
      })),
    };
    order.activePackingRefNumber = refNumber;
    order.packingType = 'PACKER';
    order.packingVersions = [...(order.packingVersions || []), versionRecord];
    insertPackingRecordRow({
      id: `pkr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      packingRefNumber: refNumber,
      orderId: order.id,
      orderNumber: order.orderNumber,
      retailerId: order.retailerId,
      retailerName: order.retailerName,
      packingType: 'PACKER',
      packingMethod: isDirectPhotoPacking ? 'PHOTO_DIRECT' : 'DIGITAL_ITEMS',
      packedById: user.id,
      packedByName: user.name,
      packedByRole: user.role,
      orderVersionPacked: order.currentOrderVersion || 1,
      cartonCount: boxes,
      thailaCount: thelis,
      kattaCount: kattas,
      looseCount: otherPackages,
      totalPackages: totalNag,
      remarks: order.packingNotes,
      photoUrl: order.packingPhotoUrl,
      itemsSnapshot: versionRecord.itemsSnapshot,
      startedAt: packingStartedAt,
      completedAt: packingCompletedAt,
    });

    order.packingAccountability = {
      originalBookedBy: order.salesmanName,
      orderSource: order.placedByRole || 'SALESMAN',
      packedBy: user.name,
      quantityModifiedBy: Array.from(modifiedActors),
      itemsAddedBy: Array.from(addedActors),
      approvedBy: approvedReviews,
      completedAt: now,
      cartonsCount: boxes,
      theliCount: thelis,
      kattaCount: kattas,
      otherPackageCount: otherPackages,
      totalNagCount: totalNag,
    };
    order.statusTimeline = [
      ...(order.statusTimeline || []),
      {
        step: dispatchMode === 'PARTIAL_DISPATCH' ? 'PARTIAL_PACKING_COMPLETED' : 'PACKING_COMPLETED',
        label: `Packing Completed [${refNumber} v${nextPackingVersionNum}] (${boxes} Carton, ${thelis} Thaila, ${kattas} Katta, ${otherPackages} Loose = ${totalNag} Packages)`,
        timestamp: now,
        actorName: user.name,
        note: order.packingNotes,
      },
    ];
    if (order.updatedDuringPacking) {
      pushNotif(state, {
        title: `Order Updated During Packing: ${order.orderNumber}`,
        message: `${order.packingDiffSummary || 'Items/quantities updated during packing.'}`,
        hindiMessage: `आपके Order #${order.orderNumber} में Packing के दौरान मात्रा/आइटम अपडेट हुए हैं (${order.packingDiffSummary || 'देखें'})।`,
        type: 'ORDER',
        targetRole: 'RETAILER',
        targetUserId: state.users.find((u) => u.retailerId === order.retailerId)?.id,
        relatedId: order.id,
      });
    }

    // Partial Dispatch Backorder Generation (Linked Pending Backorder for remaining short qty)
    if (dispatchMode === 'PARTIAL_DISPATCH' && req.body?.createBackorder !== false && !order.splitBackorderId) {
      const remainingItems: OrderItem[] = [];
      for (const it of updatedItems) {
        const orig = it.originalQuantity ?? it.quantity;
        const packed = it.packedQuantity ?? orig;
        const diff = orig - packed;
        if (diff > 0) {
          const cp = it.casePack || 1;
          remainingItems.push({
            productId: it.productId,
            productName: it.productName,
            company: it.company,
            unit: it.unit,
            casePack: cp,
            cartons: Math.floor(diff / cp),
            pieces: diff % cp,
            originalCartons: Math.floor(diff / cp),
            originalPieces: diff % cp,
            originalQuantity: diff,
            quantity: diff,
            rate: it.rate,
            total: Number((diff * it.rate).toFixed(2)),
          });
        }
      }
      if (remainingItems.length > 0) {
        const backOrderId = `ord-bo-${Date.now()}`;
        const backOrder: Order = {
          id: backOrderId,
          orderNumber: `${order.orderNumber}-BO`,
          retailerId: order.retailerId,
          retailerName: order.retailerName,
          retailerPhone: order.retailerPhone,
          village: order.village,
          beatId: order.beatId,
          salesmanId: order.salesmanId,
          salesmanName: order.salesmanName,
          placedByRole: order.placedByRole,
          items: remainingItems,
          subtotal: 0,
          schemeDiscount: 0,
          taxAmount: 0,
          totalAmount: 0,
          isEmergency: order.isEmergency,
          status: 'PENDING_PACKING',
          packingPriority: 'NORMAL',
          parentOrderId: order.id,
          createdAt: now,
          deliveryNotes: `Backorder created from partial packing of ${order.orderNumber}`,
          statusTimeline: [
            {
              step: 'BACKORDER_CREATED',
              label: `Pending Backorder Created from ${order.orderNumber}`,
              timestamp: now,
              actorName: user.name,
            },
          ],
        };
        const boTotals = recalculateOrderTotalsServer(backOrder, state, false);
        backOrder.subtotal = boTotals.subtotal;
        backOrder.schemeDiscount = boTotals.schemeDiscount;
        backOrder.taxAmount = boTotals.taxAmount;
        backOrder.totalAmount = boTotals.totalAmount;
        order.splitBackorderId = backOrderId;
        state.orders.unshift(backOrder);
      }
    }

    state.packingActivityLogs.unshift({
      id: `plog-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      workflowMode: 'NORMAL',
      action: 'PACKER_PACK_SUBMIT',
      actorId: user.id,
      actorName: user.name,
      actorEmployeeId: user.employeeId,
      actorRole: user.role,
      orderedTotalQty: order.items.reduce((s, it) => s + (it.originalQuantity ?? it.quantity), 0),
      packedTotalQty: order.items.reduce((s, it) => s + (it.packedQuantity ?? it.quantity), 0),
      shortTotalQty: order.items.reduce((s, it) => s + (it.shortQuantity || 0), 0),
      totalPackages: totalNag,
      details: `${boxes} Carton + ${thelis} Theli + ${kattas} Katta = ${totalNag} Nag (${dispatchMode})`,
      timestamp: now,
    });
    pushNotif(state, {
      title: `Ready for Billing: ${order.orderNumber}`,
      message: `${order.retailerName} packed (${totalNag} Nag). Ready for BUSY bill.`,
      hindiMessage: `पैकिंग पूर्ण: ${order.orderNumber} (${totalNag} नग)। अब बिलिंग के लिए तैयार।`,
      type: 'BILLING',
      targetRole: 'BILLER',
      relatedId: order.id,
    });
    pushAudit(
      state,
      user,
      'PACKING_COMPLETE',
      `Packed ${order.orderNumber}`,
      `${boxes} Carton + ${thelis} Theli + ${kattas} Katta = ${totalNag} Nag (${dispatchMode})`,
      { amount: order.totalAmount, badge: `${totalNag} Nag` }
    );
    saveState(state);
    res.json({ packingRefNumber: refNumber, versionNumber: nextPackingVersionNum, bootstrap: buildUserBootstrap(state, user, req.authToken) });
  });

  // Set Packing Priority / Hold
  app.post('/api/orders/:id/packing-priority', requireAuth, requireRoles('ADMIN', 'BILLER', 'PACKER'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const priority = req.body?.packingPriority as 'URGENT' | 'TODAY_DELIVERY' | 'NORMAL' | 'HOLD';
    const holdReason = req.body?.holdReason ? String(req.body.holdReason).trim() : undefined;
    if (priority === 'HOLD' && !holdReason) {
      res.status(400).json({ error: 'होल्ड करने का कारण अनिवार्य है।' });
      return;
    }
    order.packingPriority = priority || 'NORMAL';
    if (priority === 'URGENT') order.isEmergency = true;
    order.holdReason = priority === 'HOLD' ? holdReason : undefined;
    if (priority === 'HOLD' && order.status === 'PENDING_PACKING') {
      order.status = 'PACKING_IN_PROGRESS';
    } else if (priority !== 'HOLD' && order.status === 'PACKING_IN_PROGRESS' && !order.packedAt) {
      order.status = 'PENDING_PACKING';
    }
    pushAudit(state, user, priority === 'HOLD' ? 'PACKING_HOLD' : 'PACKING_MODIFICATION', `Priority ${order.orderNumber}`, `Set to ${priority}${holdReason ? ` (${holdReason})` : ''}`);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, user) });
  });

  // Packing Modification / Add Item / Qty Increase / Replace / Mistake Correction Requests
  app.post('/api/orders/:id/packing-requests', requireAuth, requireRoles('PACKER', 'ADMIN'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const perms = state.companySettings.rolePermissions;
    const b = req.body || {};
    const requestType = String(b.requestType || '') as PackingModificationRequest['requestType'];
    const reason = String(b.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'बदलाव का कारण (Reason) दर्ज करना अनिवार्य है।' });
      return;
    }

    const product = state.products.find((p) => p.id === b.productId);
    if (!product && requestType !== 'CORRECTION') {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    if (requestType === 'ADD_ITEM' && perms?.packerCanAddItems === false && !isAdminRole(user.role)) {
      res.status(403).json({ error: 'Admin ने पैकर द्वारा नया आइटम जोड़ने की अनुमति बंद की हुई है।' });
      return;
    }

    if (
      requestType === 'CORRECTION' &&
      !['PACKED', 'PENDING_BILLING', 'BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(order.status)
    ) {
      res.status(400).json({ error: 'Mistake Correction केवल PACKED, PENDING_BILLING या BILLED/DISPATCHED ऑर्डर पर लागू है।' });
      return;
    }

    const targetItem = order.items.find((i) => i.productId === b.productId);
    const reqCartons = Number(b.requestedCartons || 0);
    const reqPieces = Number(b.requestedPieces || 0);
    const cp = product?.casePack || targetItem?.casePack || 1;
    const requestedQty =
      b.requestedQty !== undefined
        ? Number(b.requestedQty)
        : reqCartons * cp + reqPieces;

    if (product && ['ADD_ITEM', 'INCREASE_QTY'].includes(requestType)) {
      const usableCases = Math.max(0, (product.stockCases || 0) - (product.quarantineCases || 0));
      const neededCases = Math.ceil(Math.max(1, requestedQty) / cp);
      if (neededCases > usableCases) {
        res.status(400).json({
          error: `${product.name}: गोदाम में उपलब्ध स्टॉक (${usableCases} पेटी) पर्याप्त नहीं है।`,
        });
        return;
      }
    }

    let repProd = b.replacementProductId
      ? state.products.find((p) => p.id === b.replacementProductId)
      : undefined;
    let priceDifference: number | undefined;
    let schemeDifference: string | undefined;
    let replacementQty = Number(b.replacementQty || 0);

    if (requestType === 'REPLACE_ITEM') {
      if (!repProd) {
        res.status(400).json({ error: 'कृपया वैकल्पिक (Replacement) उत्पाद चुनें।' });
        return;
      }
      const repCp = repProd.casePack || 1;
      const repCartons = Number(b.replacementCartons || 0);
      const repPieces = Number(b.replacementPieces || 0);
      if (!replacementQty) replacementQty = repCartons * repCp + repPieces;
      if (replacementQty <= 0) {
        res.status(400).json({ error: 'वैकल्पिक उत्पाद की मात्रा 0 से अधिक होनी चाहिए।' });
        return;
      }
      const usableCases = Math.max(0, (repProd.stockCases || 0) - (repProd.quarantineCases || 0));
      if (Math.ceil(replacementQty / repCp) > usableCases) {
        res.status(400).json({
          error: `${repProd.name}: उपलब्ध स्टॉक (${usableCases} पेटी) पर्याप्त नहीं है।`,
        });
        return;
      }
      const oldTotal = (targetItem?.quantity || 0) * (product?.ratePerUnit || targetItem?.rate || 0);
      const newTotal = replacementQty * (repProd.ratePerUnit || 0);
      priceDifference = Number((newTotal - oldTotal).toFixed(2));
      const hasRepScheme = state.schemes.some((s) => s.isActive && s.productIds?.includes(repProd!.id));
      schemeDifference = hasRepScheme
        ? `${repProd.name} पर सक्रिय स्कीम स्वतः लागू होगी`
        : 'मूल आइटम के स्थान पर वैकल्पिक दर लागू';
    }

    const now = new Date().toISOString();
    const newReq: PackingModificationRequest = {
      id: `preq-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      retailerId: order.retailerId,
      retailerName: order.retailerName,
      requestType,
      productId: product?.id || targetItem?.productId || '',
      productName: product?.name || targetItem?.productName || 'Order Nag Correction',
      company: product?.company || targetItem?.company,
      productCode: product?.productCode,
      originalQty: targetItem?.originalQuantity ?? targetItem?.quantity ?? 0,
      requestedCartons: reqCartons,
      requestedPieces: reqPieces,
      requestedQty,
      replacementProductId: repProd?.id,
      replacementProductName: repProd?.name,
      replacementCartons: b.replacementCartons !== undefined ? Number(b.replacementCartons) : undefined,
      replacementPieces: b.replacementPieces !== undefined ? Number(b.replacementPieces) : undefined,
      replacementQty: repProd ? replacementQty : undefined,
      priceDifference,
      schemeDifference,
      shopkeeperConsent: Boolean(b.shopkeeperConsent),
      consentNote: b.consentNote ? String(b.consentNote) : undefined,
      correctedNagCounts: b.correctedNagCounts,
      reason,
      requestedById: user.id,
      requestedByName: user.name,
      requestedAt: now,
      status: 'PENDING',
    };

    const isBilledOrder = Boolean(order.busyInvoiceNumber);

    // Immediate Decrease Handling (A. Decrease Qty doesn't wait for Admin approval UNLESS order is already billed!)
    if (requestType === 'DECREASE_QTY' && targetItem && !isBilledOrder) {
      newReq.status = 'APPROVED';
      newReq.reviewedByName = user.name;
      newReq.reviewedByRole = user.role;
      newReq.reviewedAt = now;
      targetItem.originalQuantity = targetItem.originalQuantity ?? targetItem.quantity;
      targetItem.packedQuantity = requestedQty;
      targetItem.packedCartons = Math.floor(requestedQty / cp);
      targetItem.packedPieces = requestedQty % cp;
      targetItem.shortQuantity = Math.max(0, targetItem.originalQuantity - requestedQty);
      targetItem.quantityChangeReason = reason;
      targetItem.quantityChangedBy = user.name;
      targetItem.quantityChangedAt = now;
      targetItem.packingStatus = requestedQty === 0 ? 'OUT_OF_STOCK' : 'SHORT';

      state.packingRequests.unshift(newReq);
      pushNotif(state, {
        title: `Qty Decreased: ${order.orderNumber}`,
        message: `${product?.name || targetItem.productName} reduced to ${requestedQty} (${reason}).`,
        hindiMessage: `मात्रा कम: ${order.orderNumber} में ${targetItem.productName} की मात्रा ${requestedQty} की गई।`,
        type: 'BILLING',
        targetRole: 'BILLER',
        relatedId: order.id,
      });
      pushAudit(state, user, 'PACKING_MODIFICATION', `Qty Reduced: ${order.orderNumber}`, `${targetItem.productName} → ${requestedQty} (${reason})`);
      saveState(state);
      res.status(201).json({ request: newReq, bootstrap: buildBootstrapForUser(state, user) });
      return;
    }

    const shouldAutoApprove =
      !isBilledOrder &&
      (isAdminRole(user.role) ||
        (requestType === 'ADD_ITEM' && perms?.packerRequireApprovalForAdd === false) ||
        (requestType === 'INCREASE_QTY' && perms?.packerRequireApprovalForIncrease === false) ||
        (requestType === 'REPLACE_ITEM' && perms?.packerRequireApprovalForReplacement === false && newReq.shopkeeperConsent));

    state.packingRequests.unshift(newReq);

    if (shouldAutoApprove) {
      const errRes = applyPackingRequestApproval(state, newReq, user, 'Auto-approved per policy');
      if (errRes.error) {
        state.packingRequests = state.packingRequests.filter((r) => r.id !== newReq.id);
        res.status(errRes.status || 400).json({ error: errRes.error });
        return;
      }
      pushNotif(state, {
        title: `Packing Update Added: ${order.orderNumber}`,
        message: `${user.name} applied ${requestType} for ${newReq.productName} (${reason}).`,
        hindiMessage: `${order.orderNumber} में पैकिंग अपडेट (${newReq.productName}) स्वतः शामिल हो गया।`,
        type: 'BILLING',
        targetRole: 'BILLER',
        relatedId: order.id,
      });
    } else {
      if (isBilledOrder && !isAdminRole(user.role)) {
        order.status = 'PACKING_CORRECTION_PENDING';
        order.postBillCorrectionPending = true;
      }
      pushNotif(state, {
        title: isBilledOrder ? `URGENT Post-Bill Packing Change: ${order.orderNumber}` : `Packing Approval Needed: ${order.orderNumber}`,
        message: `${user.name} requested ${requestType} for ${newReq.productName} (${reason}).`,
        hindiMessage: `पैकर ${user.name} ने ${order.orderNumber} में ${requestType} की स्वीकृति मांगी है।`,
        type: isBilledOrder ? 'EMERGENCY' : 'ORDER',
        targetRole: 'ADMIN',
        relatedId: order.id,
      });
      if (perms?.billerCanApprovePackingChanges !== false) {
        pushNotif(state, {
          title: isBilledOrder ? `URGENT Post-Bill Packing Change: ${order.orderNumber}` : `Packing Approval Needed: ${order.orderNumber}`,
          message: `${user.name} requested ${requestType} for ${newReq.productName}.`,
          hindiMessage: `पैकर ${user.name} ने ${order.orderNumber} में ${requestType} की स्वीकृति मांगी है।`,
          type: isBilledOrder ? 'EMERGENCY' : 'BILLING',
          targetRole: 'BILLER',
          relatedId: order.id,
        });
      }
    }

    pushAudit(
      state,
      user,
      requestType === 'CORRECTION' ? 'PACKING_CORRECTION' : 'PACKING_MODIFICATION',
      `${requestType}: ${order.orderNumber}`,
      `${newReq.productName} | Qty: ${requestedQty} | ${reason}`,
      { badge: newReq.status }
    );
    saveState(state);
    res.status(201).json({
      request: user.role === 'PACKER' ? { ...newReq, priceDifference: undefined } : newReq,
      bootstrap: buildBootstrapForUser(state, user),
    });
  });

  // Resolve Packing Modification / Correction Request (Admin or Authorized Biller)
  app.post('/api/packing-requests/:reqId/resolve', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      if (state.companySettings.rolePermissions?.billerCanApprovePackingChanges === false) {
        res.status(403).json({ error: 'Biller को पैकिंग बदलाव स्वीकृत करने की अनुमति नहीं है।' });
        return;
      }
      const pCheck = hasBillerWorkPerm(actor, 'packingCorrectionRequest');
      if (!pCheck.allowed) {
        res.status(403).json({ error: pCheck.reason });
        return;
      }
    }
    const pr = state.packingRequests.find((r) => r.id === req.params.reqId);
    if (!pr) {
      res.status(404).json({ error: 'Packing request not found.' });
      return;
    }
    if (pr.status !== 'PENDING') {
      res.status(400).json({ error: `Request already ${pr.status}.` });
      return;
    }
    const action = req.body?.action === 'REJECT' ? 'REJECT' : 'APPROVE';
    const reviewNote = req.body?.reviewNote ? String(req.body.reviewNote) : undefined;
    if (req.body?.shopkeeperConsent !== undefined) {
      pr.shopkeeperConsent = Boolean(req.body.shopkeeperConsent);
    }
    const order = state.orders.find((o) => o.id === pr.orderId);

    if (action === 'APPROVE') {
      const errRes = applyPackingRequestApproval(state, pr, actor, reviewNote);
      if (errRes.error) {
        res.status(errRes.status || 400).json({ error: errRes.error });
        return;
      }
      pushNotif(state, {
        title: `Request Approved: ${pr.orderNumber}`,
        message: `${pr.requestType} for ${pr.productName} approved by ${actor.name}.`,
        hindiMessage: `पैकिंग अनुरोध स्वीकृत: ${pr.orderNumber} (${pr.productName})।`,
        type: 'ORDER',
        targetRole: 'PACKER',
        relatedId: pr.orderId,
      });
      if (order?.busyInvoiceNumber) {
        if (order.salesmanId) {
          pushNotif(state, {
            title: `Order Amended: ${order.orderNumber}`,
            message: `Post-bill packing change approved for ${order.busyInvoiceNumber}. BUSY bill amendment marked required.`,
            hindiMessage: `${order.orderNumber} में पोस्ट-बिल सुधार स्वीकृत (BUSY बिल संशोधन लंबित)।`,
            type: 'BILLING',
            targetRole: 'SALESMAN',
            targetUserId: order.salesmanId,
            relatedId: order.id,
          });
        }
        if (order.deliveryBoyId) {
          pushNotif(state, {
            title: `Packing Updated for Delivery: ${order.orderNumber}`,
            message: `Final nag/items updated for ${order.busyInvoiceNumber} (${order.totalNagCount || 1} Nag).`,
            hindiMessage: `डिलीवरी ऑर्डर ${order.orderNumber} के अंतिम नग अपडेट हुए (${order.totalNagCount || 1} नग)।`,
            type: 'DELIVERY',
            targetRole: 'DELIVERY_BOY',
            targetUserId: order.deliveryBoyId,
            relatedId: order.id,
          });
        }
      }
    } else {
      if (!reviewNote?.trim() && order?.status === 'PACKING_CORRECTION_PENDING') {
        res.status(400).json({ error: 'पोस्ट-बिल सुधार अस्वीकार करने के लिए कारण (Reason) अनिवार्य है।' });
        return;
      }
      pr.status = 'REJECTED';
      pr.reviewedByName = actor.name;
      pr.reviewedByRole = actor.role;
      pr.reviewedAt = new Date().toISOString();
      pr.reviewNote = reviewNote || 'Rejected';
      if (order) {
        order.postBillCorrectionPending = false;
        if (order.status === 'PACKING_CORRECTION_PENDING') {
          order.status = order.busyInvoiceNumber
            ? order.deliveryStartedAt
              ? 'OUT_FOR_DELIVERY'
              : order.expectedDeliveryDate && order.deliveryBoyId
              ? 'DELIVERY_SCHEDULED'
              : 'BILLED_DISPATCHED'
            : 'PACKED';
        }
        order.statusTimeline = [
          ...(order.statusTimeline || []),
          {
            step: 'PACKING_CORRECTION_REJECTED',
            label: `Correction Rejected (${pr.reviewNote}) — Original Bill Kept Intact`,
            timestamp: pr.reviewedAt,
            actorName: actor.name,
          },
        ];
      }
      pushNotif(state, {
        title: `Request Rejected: ${pr.orderNumber}`,
        message: `${pr.requestType} for ${pr.productName} rejected: ${pr.reviewNote}`,
        hindiMessage: `पैकिंग अनुरोध अस्वीकृत: ${pr.orderNumber} (${pr.reviewNote})।`,
        type: 'ORDER',
        targetRole: 'PACKER',
        relatedId: pr.orderId,
      });
    }

    pushAudit(
      state,
      actor,
      pr.requestType === 'CORRECTION' ? 'PACKING_CORRECTION' : 'PACKING_MODIFICATION',
      `${pr.requestType} ${action}: ${pr.orderNumber}`,
      `${pr.productName} (${reviewNote || pr.reason})`
    );
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Damaged / Expired / Wrong Product Quarantine Report (Packer / Admin / Biller)
  app.post('/api/warehouse-damage', requireAuth, requireRoles('PACKER', 'ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const prod = state.products.find((p) => p.id === b.productId);
    if (!prod) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const reason = String(b.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'क्षतिग्रस्त / एक्सपायरी का कारण लिखना अनिवार्य है।' });
      return;
    }
    const casesCount = Math.max(0, Number(b.casesCount || 0));
    const piecesCount = Math.max(0, Number(b.piecesCount || 0));
    const cp = prod.casePack || 1;
    const totalUnits = casesCount * cp + piecesCount;
    if (totalUnits <= 0) {
      res.status(400).json({ error: 'कम से कम 1 कार्टन या पीस दर्ज करें।' });
      return;
    }
    const quarantineCasesDelta = Math.max(1, casesCount || Math.ceil(piecesCount / cp));
    const now = new Date().toISOString();

    prod.damagedWastageUnits = (prod.damagedWastageUnits || 0) + totalUnits;
    Object.assign(prod, recalcProductStockFields(prod));
    prod.quarantineCases = (prod.quarantineCases || 0) + quarantineCasesDelta;
    prod.damagedCases = (prod.damagedCases || 0) + quarantineCasesDelta;

    const order = b.orderId ? state.orders.find((o) => o.id === b.orderId) : undefined;
    const report: WarehouseDamageReport = {
      id: `wd-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      orderId: order?.id,
      orderNumber: order?.orderNumber,
      productId: prod.id,
      productName: prod.name,
      company: prod.company,
      issueType: (b.issueType || 'DAMAGED') as WarehouseDamageIssueType,
      casesCount: quarantineCasesDelta,
      piecesCount,
      totalUnits,
      reason,
      notes: b.notes ? String(b.notes) : undefined,
      photoUrl: b.photoUrl ? String(b.photoUrl) : undefined,
      reportedById: user.id,
      reportedByName: user.name,
      timestamp: now,
      quarantineStatus: 'QUARANTINED',
    };

    state.warehouseDamageReports.unshift(report);
    state.stockLedger.unshift({
      id: `sl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      productId: prod.id,
      productName: prod.name,
      changeType: 'DAMAGE',
      deltaCases: -quarantineCasesDelta,
      balanceAfterCases: Number(prod.stockCases ?? 0),
      godown: prod.godownLocation || 'Quarantine Bay',
      referenceId: report.id,
      actorName: user.name,
      reason: `${report.issueType}: ${reason}`,
      timestamp: now,
    });

    pushNotif(state, {
      title: `Damage Quarantine Hold: ${prod.name}`,
      message: `${quarantineCasesDelta} cases quarantined (${report.issueType}) by ${user.name}.`,
      hindiMessage: `डैमेज अलर्ट: ${prod.name} की ${quarantineCasesDelta} पेटी Quarantine में डाली गईं (${report.issueType})।`,
      type: 'RETURN',
      targetRole: 'ADMIN',
      relatedId: report.id,
    });
    pushAudit(
      state,
      user,
      'WAREHOUSE_DAMAGE',
      `Quarantined ${prod.name}`,
      `${quarantineCasesDelta} Cases (${report.issueType}): ${reason}`,
      { badge: 'QUARANTINED' }
    );
    saveState(state);
    res.status(201).json({ report, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.post('/api/warehouse-damage/:id/resolve', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    const rep = state.warehouseDamageReports.find((r) => r.id === req.params.id);
    if (!rep) {
      res.status(404).json({ error: 'Damage report not found.' });
      return;
    }
    const status = req.body?.status as 'RETURNED_TO_SUPPLIER' | 'WRITTEN_OFF' | 'RESTORED_TO_STOCK';
    const prod = state.products.find((p) => p.id === rep.productId);
    const now = new Date().toISOString();

    if (rep.quarantineStatus === 'QUARANTINED' && prod) {
      prod.quarantineCases = Math.max(0, (prod.quarantineCases || 0) - rep.casesCount);
      if (status === 'RESTORED_TO_STOCK') {
        const restoredUnits = Math.max(1, Number(rep.totalUnits || rep.casesCount * (prod.casePack || 1)));
        prod.damagedWastageUnits = Math.max(0, (prod.damagedWastageUnits || 0) - restoredUnits);
        Object.assign(prod, recalcProductStockFields(prod));
        prod.damagedCases = Math.max(0, (prod.damagedCases || 0) - rep.casesCount);
        state.stockLedger.unshift({
          id: `sl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          productId: prod.id,
          productName: prod.name,
          changeType: 'ADJUSTMENT',
          deltaCases: rep.casesCount,
          balanceAfterCases: Number(prod.stockCases ?? 0),
          godown: prod.godownLocation || 'Main Godown',
          referenceId: rep.id,
          actorName: req.authUser!.name,
          reason: `Quarantine Restored to Usable Stock (${rep.reason})`,
          timestamp: now,
        });
      }
    }

    rep.quarantineStatus = status;
    rep.resolvedBy = req.authUser!.name;
    rep.resolvedAt = now;
    pushAudit(state, req.authUser!, 'WAREHOUSE_DAMAGE', `Resolved Quarantine: ${rep.productName}`, `Status: ${status}`);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/orders/:id/link-busy', requireAuth, requireRoles('BILLER', 'ADMIN'), requireMenuAccess({ BILLER: 'BL_BILLING', ADMIN: 'AD_ORDERS' }, undefined, 'ADD'), async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const refPerm = hasBillerWorkPerm(user, 'createBusyInvoiceRef');
    if (!refPerm.allowed) {
      res.status(403).json({ error: refPerm.reason });
      return;
    }
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const busyInvoiceNumber = String(req.body?.busyInvoiceNumber || '').trim();
    const busyInvoiceLink = String(req.body?.busyInvoiceLink || '').trim();
    const expectedDeliveryDate = String(req.body?.expectedDeliveryDate || '').trim();
    const expectedDispatchDate = req.body?.expectedDispatchDate ? String(req.body.expectedDispatchDate).trim() : undefined;
    const deliveryBoyId = String(req.body?.deliveryBoyId || '').trim();
    const parsedRefAmt = req.body?.busyInvoiceAmount !== undefined && req.body?.busyInvoiceAmount !== '' ? Number(req.body.busyInvoiceAmount) : undefined;
    const invoiceAmount = parsedRefAmt !== undefined && Number.isFinite(parsedRefAmt) ? parsedRefAmt : undefined;
    const busyInvoiceDate = String(req.body?.busyInvoiceDate || new Date().toISOString().slice(0, 10)).trim();
    const busyGstDetails = req.body?.busyGstDetails ? String(req.body.busyGstDetails).trim() : undefined;
    const paymentTerms = req.body?.paymentTerms ? String(req.body.paymentTerms).trim() : undefined;
    const busyBillingRemarks = req.body?.busyBillingRemarks ? String(req.body.busyBillingRemarks).trim() : undefined;
    const billRemarks = busyBillingRemarks || (req.body?.billRemarks ? String(req.body.billRemarks).trim() : undefined);
    const deliveryRemarks = req.body?.deliveryRemarks ? String(req.body.deliveryRemarks).trim() : undefined;
    const busySupportingDocUrl = req.body?.busySupportingDocUrl ? String(req.body.busySupportingDocUrl).trim() : undefined;
    const busySupportingDocName = req.body?.busySupportingDocName ? String(req.body.busySupportingDocName).trim() : undefined;
    const invoiceStatus = (req.body?.invoiceStatus || 'GENERATED') as Order['invoiceStatus'];
    const isDirectBilling = Boolean(req.body?.directBilling);

    if (
      !isDirectBilling &&
      !order.packedAt &&
      !order.packingCompletedAt &&
      order.status !== 'PACKED' &&
      order.status !== 'PENDING_BILLING' &&
      order.status !== 'BILLING_IN_PROGRESS' &&
      !order.busyInvoiceNumber
    ) {
      res.status(400).json({ error: 'BUSY इनवॉइस अपलोड करने से पहले पैकिंग पूर्ण होना आवश्यक है (Complete packing first or use Direct Billing).' });
      return;
    }

    if (isDirectBilling) {
      const dirPerm = hasBillerWorkPerm(user, 'directBilling');
      if (!dirPerm.allowed) {
        res.status(403).json({ error: dirPerm.reason });
        return;
      }
    }

    if ((req.body?.pdfBase64 || (busyInvoiceLink && (busyInvoiceLink.startsWith('http://') || busyInvoiceLink.startsWith('https://'))))) {
      const pdfPerm = hasBillerWorkPerm(user, 'uploadBusyPdf');
      if (!pdfPerm.allowed) {
        res.status(403).json({ error: pdfPerm.reason });
        return;
      }
    }

    if (deliveryBoyId && deliveryBoyId !== 'UNASSIGNED') {
      const assignPerm = hasBillerWorkPerm(user, 'deliveryAssignment');
      if (!assignPerm.allowed) {
        res.status(403).json({ error: assignPerm.reason });
        return;
      }
    }

    if (!busyInvoiceNumber || !expectedDeliveryDate) {
      res.status(400).json({ error: 'BUSY Invoice Number और Expected Delivery Date अनिवार्य हैं।' });
      return;
    }

    // Lock finalized bill values against silent edits (unless PDF/URL upload only or explicit Admin/Authorized Bill Correction)
    if (order.busyInvoiceNumber && !req.body?.pdfBase64 && !isAdminRole(user.role)) {
      const amountChanged = invoiceAmount !== undefined && order.busyInvoiceAmount !== undefined && Math.abs(invoiceAmount - order.busyInvoiceAmount) > 0.01;
      const numberChanged = busyInvoiceNumber.toLowerCase() !== order.busyInvoiceNumber.toLowerCase();
      if (amountChanged || numberChanged) {
        res.status(409).json({
          error: `Finalized Bill ${order.busyInvoiceNumber} (₹${order.busyInvoiceAmount ?? order.totalAmount}) को चुपचाप बदला नहीं जा सकता — बिल सुधार हेतु Bill Correction Workflow या Admin स्वीकृति का उपयोग करें।`,
        });
        return;
      }
    }

    // Duplicate BUSY Invoice Number check
    const dupInv = state.orders.find(
      (o) => o.id !== order.id && (o.busyInvoiceNumber || '').toLowerCase() === busyInvoiceNumber.toLowerCase()
    );
    if (dupInv) {
      res.status(409).json({
        error: `BUSY इनवॉइस नंबर ${busyInvoiceNumber} पहले से ऑर्डर ${dupInv.orderNumber} में दर्ज है (Duplicate Blocked)।`,
      });
      return;
    }

    // Validate & store PDF from URL or Base64 upload
    if (req.body?.pdfBase64) {
      const raw = String(req.body.pdfBase64);
      const b64 = raw.includes(',') ? raw.split(',')[1] : raw;
      const buf = Buffer.from(b64, 'base64');
      saveInvoicePdfFile({
        orderId: order.id,
        invoiceNumber: busyInvoiceNumber,
        filename: req.body?.pdfFilename || `${busyInvoiceNumber}.pdf`,
        mimeType: 'application/pdf',
        buffer: buf,
        uploadedBy: user.name,
      });
    } else if (busyInvoiceLink && (busyInvoiceLink.startsWith('http://') || busyInvoiceLink.startsWith('https://'))) {
      try {
        const resp = await fetch(busyInvoiceLink, { signal: AbortSignal.timeout(8000) });
        if (!resp.ok) {
          res.status(400).json({
            error: `दिया गया BUSY PDF URL उपलब्ध नहीं है (HTTP ${resp.status})। कृपया सही लिंक दें या PDF अपलोड करें।`,
          });
          return;
        }
        const ab = await resp.arrayBuffer();
        const buf = Buffer.from(ab);
        if (buf.subarray(0, 5).toString('ascii') !== '%PDF-') {
          res.status(400).json({
            error: 'दिया गया URL एक वैध PDF फ़ाइल (%PDF-) नहीं लौटाता है। कृपया सीधे PDF लिंक दें या फ़ाइल अपलोड करें।',
          });
          return;
        }
        saveInvoicePdfFile({
          orderId: order.id,
          invoiceNumber: busyInvoiceNumber,
          filename: `${busyInvoiceNumber}.pdf`,
          mimeType: 'application/pdf',
          buffer: buf,
          uploadedBy: user.name,
        });
      } catch {
        res.status(400).json({
          error: 'दिए गए BUSY PDF URL से PDF डाउनलोड नहीं हो सकी। कृपया वैध URL दें या PDF फ़ाइल अपलोड करें।',
        });
        return;
      }
    }

    const delBoy =
      deliveryBoyId && deliveryBoyId !== 'UNASSIGNED'
        ? state.users.find((u) => u.id === deliveryBoyId)
        : undefined;
    const now = new Date().toISOString();
    const wasAlreadyBilled = Boolean(order.busyInvoiceNumber);

    // Deduct sold stock cases from godown only once on first billing
    if (!wasAlreadyBilled) {
      for (const it of order.items) {
        const qtyPacked = it.packedQuantity ?? it.quantity;
        if (qtyPacked <= 0) continue;
        const prod = state.products.find((p) => p.id === it.productId);
        if (prod) {
          const soldCases = Math.ceil(qtyPacked / (prod.casePack || 1));
          prod.soldUnits = (prod.soldUnits || 0) + qtyPacked;
          Object.assign(prod, recalcProductStockFields(prod));
          prod.reservedCases = Math.max(0, (prod.reservedCases || 0) - soldCases);
          state.stockLedger.unshift({
            id: `sl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            productId: prod.id,
            productName: prod.name,
            changeType: 'SALE',
            deltaCases: -soldCases,
            balanceAfterCases: Number(prod.stockCases ?? 0),
            godown: prod.godownLocation || 'Main Godown',
            referenceId: busyInvoiceNumber,
            actorName: user.name,
            reason: `Billed & Dispatched for ${order.retailerName}`,
            timestamp: now,
          });
        }
      }
    }

    const prevInvNumber = order.busyInvoiceNumber;
    const prevInvAmount = order.busyInvoiceAmount;
    order.busyInvoiceNumber = busyInvoiceNumber;
    order.busyInvoiceLink = busyInvoiceLink || `/api/invoices/${order.id}/pdf`;
    order.busyInvoiceAmount = invoiceAmount;
    order.gstAmount = undefined;
    order.busyInvoiceDate = busyInvoiceDate;
    order.busyGstDetails = busyGstDetails;
    order.paymentTerms = paymentTerms;
    order.billRemarks = billRemarks;
    order.busyBillingRemarks = busyBillingRemarks || billRemarks;
    if (busySupportingDocUrl) order.busySupportingDocUrl = busySupportingDocUrl;
    if (busySupportingDocName) order.busySupportingDocName = busySupportingDocName;
    order.invoiceStatus = invoiceStatus || 'GENERATED';
    order.busyAdjustmentStatus = 'NONE';
    order.invoicePdfUrl = `/api/invoices/${order.id}/pdf`;
    order.busyBilledDate = busyInvoiceDate;
    order.expectedDispatchDate = expectedDispatchDate;
    order.expectedDeliveryDate = expectedDeliveryDate;
    order.deliveryRemarks = deliveryRemarks;
    order.actualDispatchDate = now;
    const prevStageBeforeBilling = classifyOrderPrimaryWorkflowStage(order);
    order.billerId = user.id;
    order.billerName = user.name;
    order.billerEmployeeId = user.employeeId;
    order.billingCompletedAt = now;
    order.billingInProgressAt = undefined;
    order.billingStartedById = undefined;
    order.billingStartedByName = undefined;
    appendInvoiceUpdateHistory(
      state,
      user,
      order,
      req.body?.pdfBase64 ? 'PDF_UPLOADED' : wasAlreadyBilled ? 'UPDATED' : 'CREATED',
      wasAlreadyBilled
        ? `Updated BUSY Invoice Ref ${busyInvoiceNumber}${invoiceAmount !== undefined ? ` (Ref ₹${invoiceAmount})` : ''}${billRemarks ? ` — ${billRemarks}` : ''}`
        : `Linked BUSY Invoice Ref ${busyInvoiceNumber}${invoiceAmount !== undefined ? ` (Ref ₹${invoiceAmount})` : ''}`,
      { busyInvoiceNumber: prevInvNumber, busyInvoiceAmount: prevInvAmount }
    );
    if (isDirectBilling) {
      order.workflowMode = 'DIRECT_SELF_PACKING';
    } else if (!order.workflowMode) {
      order.workflowMode = 'NORMAL';
    }
    if (delBoy) {
      order.deliveryBoyId = delBoy.id;
      order.deliveryBoyName = delBoy.name;
      order.deliveryBoyPhone = delBoy.phone;
      order.assignedVehicle = delBoy.assignedVehicle;
      order.assignedAt = now;
      order.assignedByName = user.name;
      order.status = 'DELIVERY_SCHEDULED';
      state.deliveryAssignments.unshift({
        id: `da-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        busyInvoiceNumber,
        retailerId: order.retailerId,
        retailerName: order.retailerName,
        village: order.village,
        deliveryBoyId: delBoy.id,
        deliveryBoyName: delBoy.name,
        deliveryBoyEmployeeId: delBoy.employeeId,
        assignedById: user.id,
        assignedByName: user.name,
        assignedByEmployeeId: user.employeeId,
        assignedByRole: user.role,
        expectedDeliveryDate,
        priority: order.deliveryPriority || 'NORMAL',
        collectionInstruction: order.collectionInstruction || 'COLLECT_AS_PER_INSTRUCTION',
        collectionTargetAmount: order.collectionTargetAmount,
        status: 'ACTIVE',
        assignedAt: now,
      });
    } else {
      order.status = 'BILLED_DISPATCHED';
    }
    appendWorkflowHistory(order, {
      fromStage: prevStageBeforeBilling,
      toStage: classifyOrderPrimaryWorkflowStage(order),
      action: delBoy ? 'BILL_GENERATED_AND_DELIVERY_ASSIGNED' : 'BILL_GENERATED',
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      note: `BUSY Invoice ${busyInvoiceNumber}${delBoy ? ` → Assigned to ${delBoy.name}` : ' (Ready for Delivery Assignment)'}`,
      timestamp: now,
    });
    order.deliveryDateHistory = [
      ...(order.deliveryDateHistory || []),
      {
        newDate: expectedDeliveryDate,
        reason: deliveryRemarks || 'Initial expected delivery date set at BUSY invoice reference upload',
        changedBy: user.name,
        changedByRole: user.role,
        changedAt: now,
      },
    ];
    order.statusTimeline = [
      ...(order.statusTimeline || []),
      {
        step: 'INVOICE_GENERATED',
        label: `BUSY Invoice Reference Uploaded (${busyInvoiceNumber})`,
        timestamp: now,
        actorName: user.name,
        note: `Exp Delivery: ${expectedDeliveryDate}${billRemarks ? ` | ${billRemarks}` : ''}`,
      },
      {
        step: 'DISPATCHED',
        label: delBoy ? `Assigned to ${delBoy.name} (Exp: ${expectedDeliveryDate})` : `Billed in BUSY (Delivery Assignment Pending · Exp: ${expectedDeliveryDate})`,
        timestamp: now,
        actorName: user.name,
      },
    ];

    if (!wasAlreadyBilled) {
      const ret = state.retailers.find((r) => r.id === order.retailerId);
      if (ret) {
        if (invoiceAmount && invoiceAmount > 0) {
          ret.lastOrderAmount = invoiceAmount;
        }
        ret.lastVisitDate = now.slice(0, 10);
      }
    }

    pushNotif(state, {
      title: `BUSY Invoice ${busyInvoiceNumber} Uploaded`,
      message: `Your order ${order.orderNumber} BUSY invoice is ready (Exp Delivery: ${expectedDeliveryDate}${delBoy ? ` via ${delBoy.name}` : ''}).`,
      hindiMessage: `आपका BUSY बिल ${busyInvoiceNumber} अपलोड हो गया है। अनुमानित डिलीवरी: ${expectedDeliveryDate}।`,
      type: 'BILLING',
      targetRole: 'RETAILER',
      relatedId: order.id,
    });
    if (order.salesmanId) {
      pushNotif(state, {
        title: `Order Billed: ${order.orderNumber}`,
        message: `${order.retailerName} billed as ${busyInvoiceNumber} (Exp Delivery: ${expectedDeliveryDate}).`,
        hindiMessage: `${order.retailerName} का बिल ${busyInvoiceNumber} बन गया है (डिलीवरी: ${expectedDeliveryDate})।`,
        type: 'BILLING',
        targetRole: 'SALESMAN',
        targetUserId: order.salesmanId,
        relatedId: order.id,
      });
    }
    if (delBoy) {
      pushNotif(state, {
        title: `New Delivery Assigned: ${order.orderNumber}`,
        message: `${order.retailerName} (${order.village}) — Invoice ${busyInvoiceNumber}, Exp: ${expectedDeliveryDate}.`,
        hindiMessage: `नई डिलीवरी मिली: ${order.retailerName} (${order.village}) | बिल ${busyInvoiceNumber}`,
        type: 'DELIVERY',
        targetRole: 'DELIVERY_BOY',
        targetUserId: delBoy.id,
        relatedId: order.id,
      });
    }
    pushAudit(
      state,
      user,
      'BILLING_SYNC',
      `BUSY Invoice ${busyInvoiceNumber}`,
      `Order ${order.orderNumber} → ${delBoy?.name || 'Unassigned'} (Exp: ${expectedDeliveryDate})`,
      { amount: invoiceAmount, badge: busyInvoiceNumber }
    );
    upsertBillRegisterFromOrder(order, state);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, user) });
  });

  async function dispatchDailyDeliveryOtpForOrder(
    state: DbState,
    order: Order,
    actor: StoredUser,
    options?: { simulateSmsFailure?: boolean }
  ): Promise<{
    ok: boolean;
    error?: string;
    canRetry?: boolean;
    channel?: 'SMS' | 'IN_APP_FALLBACK';
    expiresAt?: string;
    reusedSameOtp?: boolean;
    maskedPhone?: string;
  }> {
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const todayStr = getTodayIstDate();
    const retailer = state.retailers.find((r) => r.id === order.retailerId);
    const shopPhone = retailer?.phone || order.retailerPhone;
    const shopkeeperUser = state.users.find((u) => u.role === 'RETAILER' && u.retailerId === order.retailerId);

    const hasValidDailyOtp = Boolean(
      order.deliveryOtp &&
      order.deliveryOtpDate === todayStr &&
      !order.deliveryOtpVerified &&
      (!order.deliveryOtpExpiresAt || Date.parse(order.deliveryOtpExpiresAt) > nowMs)
    );
    const otp = hasValidDailyOtp ? order.deliveryOtp! : String(crypto.randomInt(100000, 1000000));
    const expiresAt = hasValidDailyOtp && order.deliveryOtpExpiresAt
      ? order.deliveryOtpExpiresAt
      : getEndOfIstDayIso(todayStr);

    let smsChannel: 'SMS' | 'IN_APP_FALLBACK' = 'IN_APP_FALLBACK';
    let smsFailedReason: string | undefined;

    if (options?.simulateSmsFailure) {
      smsFailedReason = 'SMS Gateway timed out or unavailable (Retry required).';
    } else if (process.env.SMS_WEBHOOK_URL) {
      try {
        const smsResp = await fetch(process.env.SMS_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: shopPhone,
            message: `Monika Industries Delivery OTP for Order ${order.orderNumber}: ${otp}. Valid today until delivery completes.`,
          }),
          signal: AbortSignal.timeout(7000),
        });
        if (!smsResp.ok) smsFailedReason = `SMS Gateway returned HTTP ${smsResp.status}`;
        else smsChannel = 'SMS';
      } catch (err) {
        smsFailedReason = err instanceof Error ? err.message : 'SMS Gateway connection error';
      }
    }

    if (process.env.FCM_WEBHOOK_URL) {
      fetch(process.env.FCM_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: shopkeeperUser?.id,
          retailerId: order.retailerId,
          title: `Delivery OTP: ${order.orderNumber}`,
          body: `Your delivery OTP is ${otp}. Share only after verifying items.`,
        }),
        signal: AbortSignal.timeout(4000),
      }).catch(() => {});
    }

    if (smsFailedReason) {
      state.deliveryOtpAttempts.unshift({
        id: `dopt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        retailerId: order.retailerId,
        retailerName: order.retailerName,
        retailerPhone: shopPhone,
        attemptNumber: 0,
        status: 'SMS_FAILED',
        channel: 'SMS',
        requestedById: actor.id,
        requestedByName: actor.name,
        requestedByEmployeeId: actor.employeeId,
        reason: smsFailedReason,
        timestamp: now,
      });
      pushAudit(state, actor, 'DELIVERY_OTP', `SMS OTP Failed: ${order.orderNumber}`, smsFailedReason, { relatedId: order.id });
      return { ok: false, error: `SMS Gateway विफल: ${smsFailedReason} — कृपया पुनः प्रयास करें।`, canRetry: true };
    }

    order.deliveryOtp = otp;
    order.deliveryOtpDate = todayStr;
    order.deliveryOtpSentAt = now;
    order.deliveryOtpExpiresAt = expiresAt;
    if (!hasValidDailyOtp) {
      order.deliveryOtpAttemptCount = 0;
      order.deliveryOtpLockedUntil = undefined;
    }
    order.deliveryOtpVerified = false;
    order.deliveryOtpLastChannel = smsChannel;

    syncDeliveryOtpRow({
      orderId: order.id,
      retailerId: order.retailerId,
      otpDate: todayStr,
      otpCode: otp,
      status: 'ACTIVE',
      expiresAt,
    });

    state.deliveryOtpAttempts.unshift({
      id: `dopt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      retailerId: order.retailerId,
      retailerName: order.retailerName,
      retailerPhone: shopPhone,
      attemptNumber: 0,
      status: 'SENT',
      channel: smsChannel,
      requestedById: actor.id,
      requestedByName: actor.name,
      requestedByEmployeeId: actor.employeeId,
      reason: hasValidDailyOtp ? 'Resent existing daily OTP' : 'Auto-generated daily delivery OTP',
      timestamp: now,
    });

    // Delivery OTP sent ONLY to Shopkeeper (NEVER returned to Delivery Boy)
    pushNotif(state, {
      title: `Delivery OTP for ${order.orderNumber}`,
      message: `Share Delivery OTP ${otp} with delivery staff ${order.deliveryBoyName || actor.name} only after verifying your cartons. Valid today until delivery completes.`,
      hindiMessage: `ऑर्डर ${order.orderNumber} का डिलीवरी OTP ${otp} है (आज डिलीवरी पूर्ण होने तक वैध)। माल व नग गिनने के बाद ही डिलीवरी बॉय को बताएं।`,
      type: 'DELIVERY',
      targetRole: 'RETAILER',
      targetUserId: shopkeeperUser?.id,
      relatedId: order.id,
    });

    emitRealtimeEvent('otp', {
      targetRole: 'RETAILER',
      targetUserId: shopkeeperUser?.id,
      retailerId: order.retailerId,
      orderId: order.id,
      orderNumber: order.orderNumber,
      otp,
      date: todayStr,
      expiresAt,
      sentAt: now,
      deliveryBoyName: order.deliveryBoyName || actor.name,
      reusedSameOtp: hasValidDailyOtp,
    });

    pushAudit(state, actor, 'DELIVERY_OTP', `${hasValidDailyOtp ? 'Resent Same' : 'Generated'} Delivery OTP ${order.orderNumber}`, `Sent to Shopkeeper ${shopPhone} (${smsChannel}) · Valid today (${todayStr})`, { relatedId: order.id });
    return {
      ok: true,
      channel: smsChannel,
      expiresAt,
      reusedSameOtp: hasValidDailyOtp,
      maskedPhone: shopPhone ? `******${shopPhone.slice(-4)}` : 'Shopkeeper Mobile',
    };
  }

  app.post('/api/orders/:id/delivery-otp', requireAuth, requireRoles('DELIVERY_BOY', 'ADMIN', 'BILLER'), async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (user.role === 'DELIVERY_BOY' && order.deliveryBoyId !== user.id) {
      res.status(403).json({ error: 'केवल इस ऑर्डर पर असाइन डिलीवरी बॉय ही डिलीवरी OTP भेज सकता है।' });
      return;
    }
    const nowMs = Date.now();
    if (order.deliveryOtpLockedUntil && new Date(order.deliveryOtpLockedUntil).getTime() > nowMs) {
      const lockRem = Math.ceil((new Date(order.deliveryOtpLockedUntil).getTime() - nowMs) / 1000);
      res.status(423).json({
        error: `गलत OTP प्रयासों के कारण OTP ${lockRem} सेकंड के लिए लॉक है। कृपया प्रतीक्षा करें या Emergency Override उपयोग करें।`,
        lockedRemainingSeconds: lockRem,
      });
      return;
    }

    const dSet = state.companySettings.deliverySettings;
    if (dSet && dSet.otpEnabled === false) {
      res.status(400).json({ error: 'Delivery OTP verification is disabled in Admin Delivery Settings. You may complete delivery directly.' });
      return;
    }
    const resendCooldown = Math.max(15, Number(dSet?.otpResendCooldownSeconds ?? 45));
    if (order.deliveryOtpSentAt) {
      const elapsedSec = Math.floor((nowMs - new Date(order.deliveryOtpSentAt).getTime()) / 1000);
      if (elapsedSec < resendCooldown) {
        const waitSec = resendCooldown - elapsedSec;
        res.status(429).json({
          error: `कृपया पुनः OTP भेजने से पहले ${waitSec} सेकंड प्रतीक्षा करें (${resendCooldown}s Resend Cooldown)।`,
          cooldownRemaining: waitSec,
        });
        return;
      }
    }

    const result = await dispatchDailyDeliveryOtpForOrder(state, order, user, {
      simulateSmsFailure: Boolean(req.body?.simulateSmsFailure),
    });
    if (result.ok && order.deliveryBoyId) {
      const delBoy = state.users.find((u) => u.id === order.deliveryBoyId);
      if (delBoy) {
        recordEmployeeActivity(state, {
          employeeId: delBoy.id,
          employeeCode: delBoy.employeeId,
          employeeName: delBoy.name,
          employeeRole: 'DELIVERY_BOY',
          activityType: 'OTP_VERIFICATION_PENDING',
          lat: delBoy.currentLocation?.lat,
          lng: delBoy.currentLocation?.lng,
          retailerId: order.retailerId,
          retailerName: order.retailerName,
          shopName: order.retailerName,
          village: order.village,
          orderId: order.id,
          orderNumber: order.orderNumber,
          otpVerified: false,
          status: 'OTP_SENT',
          remarks: `Daily OTP sent (${result.channel}) — awaiting shopkeeper OTP`,
        });
      }
    }
    saveState(state);
    if (!result.ok) {
      res.status(502).json({ error: result.error, canRetry: result.canRetry });
      return;
    }
    res.json({
      success: true,
      channel: result.channel,
      expiresAt: result.expiresAt,
      reusedSameOtp: result.reusedSameOtp,
      cooldownSeconds: resendCooldown,
      maskedPhone: result.maskedPhone,
      bootstrap: buildBootstrapForUser(state, user),
    });
  });

  app.post('/api/orders/:id/delivery-step', requireAuth, requireAcceptedEmployeeTerms, requireRoles('DELIVERY_BOY', 'ADMIN', 'BILLER'), requireMenuAccess({ DELIVERY_BOY: 'DB_ACTIONS', BILLER: 'BL_DELIVERY', ADMIN: 'AD_ORDERS' }, undefined, 'SUBMIT'), async (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (user.role === 'DELIVERY_BOY' && order.deliveryBoyId !== user.id) {
      res.status(403).json({ error: 'यह ऑर्डर आपको असाइन नहीं है। आप केवल अपने असाइन ऑर्डर ही देख और अपडेट कर सकते हैं।' });
      return;
    }
    if (order.deliveryOnHold && !isAdminRole(user.role)) {
      res.status(403).json({ error: `यह डिलीवरी होल्ड पर है: ${order.deliveryHoldReason || 'Admin Hold'}` });
      return;
    }
    if (order.status === 'DELIVERED' && !isAdminRole(user.role)) {
      res.status(403).json({ error: 'डिलीवर हो चुके ऑर्डर में बदलाव केवल एडमिन अनुमोदन से ही संभव है।' });
      return;
    }

    const step = String(req.body?.step || '');
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();

    const recordDeliveryHistory = (statusVal: OrderStatus, subStatusVal?: DeliverySubStatus, noteVal?: string) => {
      state.deliveryStatusHistory.unshift({
        id: `dsh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        orderId: order.id,
        status: statusVal,
        subStatus: subStatusVal,
        actorId: user.id,
        actorName: user.name,
        note: noteVal,
        timestamp: now,
      });
    };

    if (step === 'ASSIGNED') {
      order.status = 'DELIVERY_SCHEDULED';
      recordDeliveryHistory('DELIVERY_SCHEDULED', undefined, 'Assigned for delivery');
    } else if (step === 'START_DELIVERY') {
      order.status = 'OUT_FOR_DELIVERY';
      order.deliveryStartedAt = now;
      order.statusTimeline = [
        ...(order.statusTimeline || []),
        { step: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', timestamp: now, actorName: user.name },
      ];
      recordDeliveryHistory('OUT_FOR_DELIVERY', undefined, 'Out for delivery');
      if (state.companySettings.deliverySettings?.otpEnabled !== false) {
        await dispatchDailyDeliveryOtpForOrder(state, order, user);
      }
      if (order.deliveryBoyId) {
        const dbUser = state.users.find((u) => u.id === order.deliveryBoyId);
        if (dbUser) {
          recordEmployeeActivity(state, {
            employeeId: dbUser.id,
            employeeCode: dbUser.employeeId,
            employeeName: dbUser.name,
            employeeRole: 'DELIVERY_BOY',
            activityType: 'OUT_FOR_DELIVERY',
            lat: req.body?.gpsLocation?.lat ?? dbUser.currentLocation?.lat,
            lng: req.body?.gpsLocation?.lng ?? dbUser.currentLocation?.lng,
            retailerId: order.retailerId,
            retailerName: order.retailerName,
            shopName: order.retailerName,
            village: order.village,
            orderId: order.id,
            orderNumber: order.orderNumber,
            deliveryStartTime: now,
            status: 'OUT_FOR_DELIVERY',
            remarks: 'Delivery started — Out for Delivery',
            timestamp: now,
          });
        }
      }
    } else if (step === 'SHOP_REACHED') {
      order.shopReachedAt = now;
      order.statusTimeline = [
        ...(order.statusTimeline || []),
        { step: 'SHOP_REACHED', label: 'Reached Shop Location', timestamp: now, actorName: user.name },
      ];
      recordDeliveryHistory(order.status, undefined, 'Reached shop location');
      if (order.deliveryBoyId) {
        const dbUser = state.users.find((u) => u.id === order.deliveryBoyId);
        if (dbUser) {
          recordEmployeeActivity(state, {
            employeeId: dbUser.id,
            employeeCode: dbUser.employeeId,
            employeeName: dbUser.name,
            employeeRole: 'DELIVERY_BOY',
            activityType: order.deliveryOtpVerified ? 'REACHED_SHOP' : 'OTP_VERIFICATION_PENDING',
            lat: req.body?.gpsLocation?.lat ?? dbUser.currentLocation?.lat,
            lng: req.body?.gpsLocation?.lng ?? dbUser.currentLocation?.lng,
            retailerId: order.retailerId,
            retailerName: order.retailerName,
            shopName: order.retailerName,
            village: order.village,
            orderId: order.id,
            orderNumber: order.orderNumber,
            otpVerified: Boolean(order.deliveryOtpVerified),
            deliveryStartTime: order.deliveryStartedAt,
            status: 'REACHED_SHOP',
            remarks: order.deliveryOtpVerified ? 'Reached shop' : 'Reached shop — OTP verification pending',
            timestamp: now,
          });
        }
      }
    } else if (step === 'FAILED_DELIVERY') {
      const reason = String(req.body?.reason || '').trim();
      const subStatus = req.body?.subStatus ? (String(req.body.subStatus) as DeliverySubStatus) : undefined;
      const suggestedNextDate = req.body?.suggestedNextDate ? String(req.body.suggestedNextDate).trim() : undefined;
      if (!reason) {
        res.status(400).json({ error: 'Failed Delivery Reason अनिवार्य है (Mandatory).' });
        return;
      }
      order.status = 'FAILED_DELIVERY';
      order.deliverySubStatus = subStatus;
      order.failedDeliveryReason = reason;
      if (suggestedNextDate) {
        order.rescheduleRequest = {
          requestedDate: suggestedNextDate,
          reason,
          requestedById: user.id,
          requestedByName: user.name,
          requestedAt: now,
          status: 'PENDING',
        };
      }
      order.statusTimeline = [
        ...(order.statusTimeline || []),
        { step: 'FAILED_DELIVERY', label: `Delivery Failed (${subStatus || 'REASON'}): ${reason}${suggestedNextDate ? ` · Reschedule Req: ${suggestedNextDate}` : ''}`, timestamp: now, actorName: user.name },
      ];
      const proof: DeliveryProofRecord = {
        id: `dp-${Date.now()}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        retailerId: order.retailerId,
        retailerName: order.retailerName,
        deliveryBoyId: user.id,
        deliveryBoyName: user.name,
        status: 'FAILED_DELIVERY',
        subStatus,
        receiverName: String(req.body?.receiverName || 'N/A'),
        receiverPhone: req.body?.receiverPhone ? String(req.body.receiverPhone) : undefined,
        packageCountDelivered: 0,
        packageCountReturned: order.totalNagCount || 1,
        photoUrl: req.body?.acknowledgementPhoto ? String(req.body.acknowledgementPhoto) : undefined,
        remarks: reason,
        gpsLocation: req.body?.gpsLocation,
        submittedAt: now,
      };
      state.deliveryProofs.unshift(proof);
      recordDeliveryHistory('FAILED_DELIVERY', subStatus, reason);
      if (order.deliveryBoyId) {
        const dbUser = state.users.find((u) => u.id === order.deliveryBoyId);
        if (dbUser) {
          const failAct =
            subStatus === 'SHOP_CLOSED'
              ? 'SHOP_CLOSED'
              : subStatus === 'CUSTOMER_NOT_AVAILABLE'
              ? 'CUSTOMER_NOT_AVAILABLE'
              : 'DELIVERY_FAILED';
          recordEmployeeActivity(state, {
            employeeId: dbUser.id,
            employeeCode: dbUser.employeeId,
            employeeName: dbUser.name,
            employeeRole: 'DELIVERY_BOY',
            activityType: failAct,
            lat: req.body?.gpsLocation?.lat ?? dbUser.currentLocation?.lat,
            lng: req.body?.gpsLocation?.lng ?? dbUser.currentLocation?.lng,
            retailerId: order.retailerId,
            retailerName: order.retailerName,
            shopName: order.retailerName,
            village: order.village,
            orderId: order.id,
            orderNumber: order.orderNumber,
            deliveryStartTime: order.deliveryStartedAt,
            status: 'FAILED_DELIVERY',
            remarks: reason,
            timestamp: now,
          });
        }
      }
      pushAudit(state, user, 'DELIVERY_PROOF', `Failed Delivery ${order.orderNumber}`, `${subStatus || ''} · ${reason}`, { relatedId: order.id });
    } else if (step === 'COMPLETE_DELIVERY' || step === 'PARTIAL_DELIVERY') {
      const isPartial = step === 'PARTIAL_DELIVERY';
      const receiverName = String(req.body?.receiverName || '').trim();
      const receiverPhone = req.body?.receiverPhone ? String(req.body.receiverPhone).trim() : undefined;
      const photoUrl = req.body?.acknowledgementPhoto ? String(req.body.acknowledgementPhoto) : undefined;
      const sigUrl = req.body?.receiverSignature ? String(req.body.receiverSignature) : undefined;
      const enteredOtp = req.body?.deliveryOtp ? String(req.body.deliveryOtp).trim() : '';
      const isAdminExceptionBypass = Boolean(req.body?.adminExceptionOtpBypass || req.body?.adminForceOverride);
      const exceptionReason = String(req.body?.exceptionReason || req.body?.reason || '').trim();

      const dSet = state.companySettings.deliverySettings;
      const otpRequired = dSet ? dSet.otpEnabled !== false : true;
      const otpRetryLimit = Math.max(1, Number(dSet?.otpRetryLimit ?? 5));
      const otpExpiryMins = Math.max(1, Number(dSet?.otpExpiryMinutes ?? 5));

      if (isPartial && dSet && dSet.partialDeliveryAllowed === false && !isAdminRole(user.role)) {
        res.status(403).json({ error: 'Partial delivery is disabled under current Admin Delivery Settings.' });
        return;
      }

      const isDeliveryBoyEmergencyOverride = Boolean(req.body?.emergencyOtpOverride);
      const overrideReason = String(req.body?.overrideReason || exceptionReason || '').trim();
      const goodsPhotoCheck = req.body?.deliveryGoodsPhoto ? String(req.body.deliveryGoodsPhoto) : undefined;
      const cartonPhotoCheck = req.body?.deliveryCartonPhoto ? String(req.body.deliveryCartonPhoto) : undefined;
      const shopPhotoCheck = req.body?.deliveryShopPhoto ? String(req.body.deliveryShopPhoto) : undefined;
      const anyPhotoCheck = photoUrl || goodsPhotoCheck || cartonPhotoCheck || shopPhotoCheck;

      if (!otpRequired) {
        order.deliveryOtpVerified = true;
      } else if (isAdminExceptionBypass) {
        const canApproveException =
          isAdminRole(user.role) || (user.role === 'BILLER' && hasBillerWorkPerm(user, 'deliveryExceptionApproval').allowed);
        if (!canApproveException) {
          res.status(403).json({ error: 'Delivery OTP Exception केवल Admin या अधिकृत Biller ही दे सकते हैं।' });
          return;
        }
        if (!exceptionReason) {
          res.status(400).json({ error: 'Admin Delivery OTP Exception के लिए कारण (Exception Reason) अनिवार्य है।' });
          return;
        }
        order.deliveryOtp = undefined;
        order.deliveryOtpExpiresAt = undefined;
        order.deliveryOtpVerified = true;
        order.emergencyOtpOverrideUsed = true;
        syncDeliveryOtpRow({
          orderId: order.id,
          retailerId: order.retailerId,
          otpDate: order.deliveryOtpDate || getTodayIstDate(),
          otpCode: 'OVERRIDDEN',
          status: 'OVERRIDDEN',
        });
        state.deliveryOtpAttempts.unshift({
          id: `dopt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          orderId: order.id,
          orderNumber: order.orderNumber,
          retailerId: order.retailerId,
          retailerName: order.retailerName,
          retailerPhone: order.retailerPhone,
          attemptNumber: (order.deliveryOtpAttemptCount || 0) + 1,
          status: 'ADMIN_EXCEPTION',
          channel: 'ADMIN_OVERRIDE',
          requestedById: order.deliveryBoyId || user.id,
          requestedByName: order.deliveryBoyName || user.name,
          verifiedById: user.id,
          verifiedByName: user.name,
          reason: exceptionReason,
          timestamp: now,
        });
        pushAudit(state, user, 'DELIVERY_OTP', `Admin OTP Exception: ${order.orderNumber}`, exceptionReason, { relatedId: order.id });
      } else if (isDeliveryBoyEmergencyOverride) {
        const overrideRoles = dSet?.allowedOtpOverrideRoles;
        const overrideUserIds = dSet?.allowedOtpOverrideUserIds;
        const isExplicitUserAllowed = Array.isArray(overrideUserIds) && overrideUserIds.includes(user.id);
        const roleAllowed =
          !Array.isArray(overrideRoles) ||
          overrideRoles.length === 0 ||
          overrideRoles.includes(user.role);
        if (dSet?.allowEmergencyOtpOverrideByDeliveryBoy === false && !isExplicitUserAllowed) {
          res.status(403).json({ error: 'Admin द्वारा Emergency OTP Override अनुमति वर्तमान में बंद है।' });
          return;
        }
        if (Array.isArray(overrideUserIds) && overrideUserIds.length > 0 && !isExplicitUserAllowed) {
          res.status(403).json({ error: 'आपको Admin द्वारा Emergency OTP Override के लिए अधिकृत नहीं किया गया है।' });
          return;
        }
        if (!roleAllowed && !isExplicitUserAllowed) {
          res.status(403).json({ error: `Role ${user.role} को Emergency OTP Override की अनुमति नहीं है।` });
          return;
        }
        if (!overrideReason || overrideReason.length < 5) {
          res.status(400).json({ error: 'Emergency OTP Override के लिए स्पष्ट कारण (Override Reason, कम से कम 5 अक्षर) अनिवार्य है।' });
          return;
        }
        if (!receiverName) {
          res.status(400).json({ error: 'Emergency Override के लिए प्राप्तकर्ता का नाम (Receiver Name) अनिवार्य है।' });
          return;
        }
        if (!sigUrl) {
          res.status(400).json({ error: 'Emergency OTP Override के लिए दुकानदार के डिजिटल हस्ताक्षर (Signature) अनिवार्य हैं।' });
          return;
        }
        if (!anyPhotoCheck) {
          res.status(400).json({ error: 'Emergency OTP Override के लिए डिलीवरी प्रमाण फोटो (Delivery Proof Photo) अनिवार्य है।' });
          return;
        }

        const ovId = `ov-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const ovRec: EmergencyDeliveryOverride = {
          id: ovId,
          orderId: order.id,
          orderNumber: order.orderNumber,
          busyInvoiceNumber: order.busyInvoiceNumber,
          retailerId: order.retailerId,
          retailerName: order.retailerName,
          village: order.village,
          deliveryBoyId: user.id,
          deliveryBoyName: user.name,
          deliveryBoyEmployeeId: user.employeeId,
          receiverName,
          receiverPhone,
          overrideReason,
          signatureDataUrl: sigUrl,
          proofPhotoUrl: anyPhotoCheck,
          gpsLocation: req.body?.gpsLocation,
          overriddenAt: now,
          reviewStatus: 'PENDING_REVIEW',
        };
        state.emergencyDeliveryOverrides = [ovRec, ...(state.emergencyDeliveryOverrides || [])];
        syncEmergencyOverrideRow(ovRec);

        order.deliveryOtp = undefined;
        order.deliveryOtpExpiresAt = undefined;
        order.deliveryOtpVerified = true;
        order.emergencyOtpOverrideUsed = true;
        order.emergencyOverrideId = ovId;

        syncDeliveryOtpRow({
          orderId: order.id,
          retailerId: order.retailerId,
          otpDate: order.deliveryOtpDate || getTodayIstDate(),
          otpCode: 'OVERRIDDEN',
          status: 'OVERRIDDEN',
        });

        state.deliveryOtpAttempts.unshift({
          id: `dopt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          orderId: order.id,
          orderNumber: order.orderNumber,
          retailerId: order.retailerId,
          retailerName: order.retailerName,
          retailerPhone: order.retailerPhone,
          attemptNumber: (order.deliveryOtpAttemptCount || 0) + 1,
          status: 'ADMIN_EXCEPTION',
          channel: 'ADMIN_OVERRIDE',
          requestedById: user.id,
          requestedByName: user.name,
          requestedByEmployeeId: user.employeeId,
          reason: `Emergency Override by Delivery Boy: ${overrideReason}`,
          timestamp: now,
        });

        pushNotif(state, {
          title: `Emergency OTP Override: ${order.orderNumber}`,
          message: `${user.name} completed delivery for ${order.retailerName} without OTP. Reason: ${overrideReason}`,
          hindiMessage: `आपातकालीन OTP ओवरराइड: ${user.name} ने ${order.orderNumber} (${order.retailerName}) की डिलीवरी हस्ताक्षर व फोटो के साथ पूर्ण की। कारण: ${overrideReason}`,
          type: 'EMERGENCY',
          targetRole: 'ADMIN',
          relatedId: order.id,
        });
        pushNotif(state, {
          title: `Emergency OTP Override: ${order.orderNumber}`,
          message: `${user.name} completed delivery without OTP (${overrideReason}).`,
          hindiMessage: `आपातकालीन OTP ओवरराइड: ${order.orderNumber} (${order.retailerName}) — बिलर जांच आवश्यक।`,
          type: 'EMERGENCY',
          targetRole: 'BILLER',
          relatedId: order.id,
        });
        pushAudit(state, user, 'DELIVERY_OTP', `Emergency OTP Override: ${order.orderNumber}`, `${user.name} · Rec: ${receiverName} · ${overrideReason}`, {
          module: 'DELIVERY',
          relatedId: order.id,
          shopkeeperName: order.retailerName,
        });
        emitRealtimeEvent('delivery_override', {
          targetRoles: ['ADMIN', 'SUPER_ADMIN', 'BILLER'],
          overrideId: ovId,
          orderId: order.id,
          orderNumber: order.orderNumber,
          deliveryBoyName: user.name,
        });
      } else {
        if (!order.deliveryOtpVerified) {
          if (order.deliveryOtpLockedUntil && new Date(order.deliveryOtpLockedUntil).getTime() > nowMs) {
            const lockRem = Math.ceil((new Date(order.deliveryOtpLockedUntil).getTime() - nowMs) / 1000);
            res.status(423).json({ error: `${otpRetryLimit} गलत प्रयासों के कारण OTP ${lockRem} सेकंड के लिए लॉक है।` });
            return;
          }
          if (!order.deliveryOtp) {
            res.status(400).json({ error: 'Delivery OTP अनिवार्य है। पहले Shopkeeper को OTP भेजें या Emergency Override उपयोग करें।' });
            return;
          }
          if (!enteredOtp) {
            res.status(400).json({ error: 'Shopkeeper से प्राप्त 6-अंकीय Delivery OTP दर्ज किए बिना डिलीवरी पूरी नहीं हो सकती।' });
            return;
          }
          if (order.deliveryOtpExpiresAt && nowMs > new Date(order.deliveryOtpExpiresAt).getTime()) {
            order.deliveryOtp = undefined;
            order.deliveryOtpExpiresAt = undefined;
            syncDeliveryOtpRow({
              orderId: order.id,
              retailerId: order.retailerId,
              otpDate: order.deliveryOtpDate || getTodayIstDate(),
              otpCode: 'EXPIRED',
              status: 'EXPIRED',
            });
            state.deliveryOtpAttempts.unshift({
              id: `dopt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              orderId: order.id,
              orderNumber: order.orderNumber,
              retailerId: order.retailerId,
              retailerName: order.retailerName,
              retailerPhone: order.retailerPhone,
              attemptNumber: (order.deliveryOtpAttemptCount || 0) + 1,
              status: 'EXPIRED',
              channel: order.deliveryOtpLastChannel || 'IN_APP_FALLBACK',
              requestedById: user.id,
              requestedByName: user.name,
              reason: 'Daily OTP expired',
              timestamp: now,
            });
            saveState(state);
            res.status(400).json({ error: 'Delivery OTP की वैधता समाप्त हो चुकी है। कृपया नया OTP भेजें।' });
            return;
          }
          if (enteredOtp !== order.deliveryOtp) {
            order.deliveryOtpAttemptCount = (order.deliveryOtpAttemptCount || 0) + 1;
            const locked = order.deliveryOtpAttemptCount >= otpRetryLimit;
            if (locked) {
              order.deliveryOtpLockedUntil = new Date(nowMs + 5 * 60 * 1000).toISOString();
              order.deliveryOtp = undefined;
            }
            state.deliveryOtpAttempts.unshift({
              id: `dopt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              orderId: order.id,
              orderNumber: order.orderNumber,
              retailerId: order.retailerId,
              retailerName: order.retailerName,
              retailerPhone: order.retailerPhone,
              attemptNumber: order.deliveryOtpAttemptCount,
              status: locked ? 'LOCKED' : 'FAILED_WRONG_OTP',
              channel: order.deliveryOtpLastChannel || 'IN_APP_FALLBACK',
              requestedById: user.id,
              requestedByName: user.name,
              reason: locked ? `Max ${otpRetryLimit} wrong attempts exceeded (Locked 5m)` : 'Incorrect OTP entered',
              timestamp: now,
            });
            saveState(state);
            res.status(locked ? 423 : 400).json({
              error: locked
                ? `${otpRetryLimit} गलत OTP प्रयास! सुरक्षा कारणों से यह ऑर्डर 5 मिनट के लिए लॉक किया गया है।`
                : `दर्ज किया गया डिलीवरी OTP गलत है। शेष प्रयास: ${Math.max(0, otpRetryLimit - order.deliveryOtpAttemptCount)}`,
            });
            return;
          }

          // Valid OTP verified & invalidated immediately after use
          order.deliveryOtp = undefined;
          order.deliveryOtpExpiresAt = undefined;
          order.deliveryOtpAttemptCount = 0;
          order.deliveryOtpVerified = true;
          syncDeliveryOtpRow({
            orderId: order.id,
            retailerId: order.retailerId,
            otpDate: order.deliveryOtpDate || getTodayIstDate(),
            otpCode: 'USED',
            status: 'VERIFIED',
          });
          state.deliveryOtpAttempts.unshift({
            id: `dopt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            orderId: order.id,
            orderNumber: order.orderNumber,
            retailerId: order.retailerId,
            retailerName: order.retailerName,
            retailerPhone: order.retailerPhone,
            attemptNumber: (order.deliveryOtpAttemptCount || 0) + 1,
            status: 'VERIFIED',
            channel: order.deliveryOtpLastChannel || 'IN_APP_FALLBACK',
            requestedById: user.id,
            requestedByName: user.name,
            verifiedById: user.id,
            verifiedByName: user.name,
            timestamp: now,
          });
          pushAudit(state, user, 'DELIVERY_OTP', `Delivery OTP Verified: ${order.orderNumber}`, `Verified at delivery by ${user.name}`, { relatedId: order.id });
        }
      }

      const receiverMandatory = dSet ? dSet.receiverNameRule === 'MANDATORY' : true;
      if (receiverMandatory && !receiverName && !isAdminExceptionBypass) {
        res.status(400).json({ error: 'Receiver Name (प्राप्तकर्ता का नाम) अनिवार्य है।' });
        return;
      }

      const goodsPhoto = req.body?.deliveryGoodsPhoto ? String(req.body.deliveryGoodsPhoto) : undefined;
      const cartonPhoto = req.body?.deliveryCartonPhoto ? String(req.body.deliveryCartonPhoto) : undefined;
      const shopPhoto = req.body?.deliveryShopPhoto ? String(req.body.deliveryShopPhoto) : undefined;
      const anyPhoto = photoUrl || goodsPhoto || cartonPhoto || shopPhoto;
      const requirePhoto = dSet ? dSet.photoProofRule === 'MANDATORY' : Boolean(state.companySettings.rolePermissions?.deliveryRequirePhotoProof);
      const requireSig = dSet ? dSet.signatureRule === 'MANDATORY' : Boolean(state.companySettings.rolePermissions?.deliveryRequireSignature);
      if (requirePhoto && !anyPhoto && !isAdminExceptionBypass) {
        res.status(400).json({ error: 'Delivery Photo Proof अनिवार्य है (Admin Rule Active)। कृपया Goods / Shop Photo अपलोड करें।' });
        return;
      }
      if (requireSig && !sigUrl && !isAdminExceptionBypass) {
        res.status(400).json({ error: 'Shopkeeper Digital Signature अनिवार्य है (Admin Rule Active)।' });
        return;
      }

      const reason = String(req.body?.reason || '').trim();
      if (isPartial && !reason) {
        res.status(400).json({ error: 'आंशिक डिलीवरी का कारण (Partial Delivery Reason) अनिवार्य है।' });
        return;
      }

      const itemDetails: OrderItemDeliveryDetail[] | undefined = Array.isArray(req.body?.itemDetails)
        ? req.body.itemDetails.map((it: Partial<OrderItemDeliveryDetail>) => {
            const ordQty = Number(it.orderedQty || 0);
            const delQty = Math.min(ordQty, Math.max(0, Number(it.deliveredQty || 0)));
            return {
              productId: String(it.productId || ''),
              productName: String(it.productName || ''),
              orderedQty: ordQty,
              deliveredQty: delQty,
              remainingQty: Math.max(0, ordQty - delQty),
              reason: it.reason ? String(it.reason) : undefined,
            };
          })
        : undefined;

      const returnedPackages = Math.max(0, Number(req.body?.returnedPackagesCount || 0));
      const deliveredPackages = Math.max(
        0,
        Number(req.body?.packageCountDelivered ?? Math.max(0, (order.totalNagCount || 1) - returnedPackages))
      );

      order.status = isPartial ? 'PARTIALLY_DELIVERED' : 'DELIVERED';
      order.deliveredAt = now;
      order.deliveryProofCompletedAt = now;
      order.packageVerifiedByDelivery = Boolean(req.body?.packageVerified ?? true);
      order.receiverName = receiverName || order.receiverName || 'Verified Shop Receiver';
      if (receiverPhone) order.receiverPhone = receiverPhone;
      if (sigUrl) order.receiverSignature = sigUrl;
      if (anyPhoto) order.acknowledgementPhoto = anyPhoto;
      if (goodsPhoto) order.deliveryGoodsPhoto = goodsPhoto;
      if (cartonPhoto) order.deliveryCartonPhoto = cartonPhoto;
      if (shopPhoto) order.deliveryShopPhoto = shopPhoto;
      if (isPartial) {
        order.partialDeliveredReason = reason;
        order.returnedPackagesCount = returnedPackages;
      }
      if (itemDetails) order.itemDeliveryDetails = itemDetails;
      if (req.body?.deliveryNotes) order.deliveryNotes = String(req.body.deliveryNotes);

      // Partial / Disputed Delivery Discrepancy Generation (Never auto-confirm full delivery or waive Shopkeeper rights)
      const damagedPackagesCount = Math.max(0, Number(req.body?.damagedPackagesCount || 0));
      const discrepancyItems = Array.isArray(req.body?.discrepancyItems)
        ? req.body.discrepancyItems
        : (itemDetails || [])
            .filter((d) => d.remainingQty > 0)
            .map((d) => ({
              productId: d.productId,
              productName: d.productName,
              orderedQty: d.orderedQty,
              deliveredQty: d.deliveredQty,
              missingQty: d.remainingQty,
              damagedQty: 0,
              reason: d.reason || reason || 'Short delivery reported',
            }));
      if (isPartial || req.body?.hasDiscrepancy || discrepancyItems.length > 0 || damagedPackagesCount > 0) {
        const disc: DeliveryDiscrepancyRecord = {
          id: `ddisc-${Date.now()}`,
          orderId: order.id,
          orderNumber: order.orderNumber,
          busyInvoiceNumber: order.busyInvoiceNumber,
          retailerId: order.retailerId,
          retailerName: order.retailerName,
          village: order.village,
          deliveryBoyId: user.id,
          deliveryBoyName: user.name,
          deliveryBoyEmployeeId: user.employeeId,
          items: discrepancyItems,
          missingPackagesCount: returnedPackages,
          damagedPackagesCount,
          photoUrl: anyPhoto,
          remarks: reason || String(req.body?.deliveryNotes || 'Partial / Disputed Delivery Discrepancy'),
          legalRightsPreserved: true,
          status: 'OPEN',
          createdAt: now,
        };
        state.deliveryDiscrepancies.unshift(disc);
        order.deliveryDiscrepancyId = disc.id;
        pushNotif(state, {
          title: `Delivery Discrepancy: ${order.orderNumber}`,
          message: `${order.retailerName}: ${returnedPackages} missing / ${damagedPackagesCount} damaged pkg reported by ${user.name}.`,
          hindiMessage: `${order.retailerName} ऑर्डर ${order.orderNumber} में आंशिक/नुकसान डिलीवरी विसंगति दर्ज हुई (${disc.remarks})।`,
          type: 'EMERGENCY',
          targetRole: 'BILLER',
          relatedId: order.id,
        });
        pushNotif(state, {
          title: `Delivery Discrepancy: ${order.orderNumber}`,
          message: `${order.retailerName}: Partial/Disputed delivery (${disc.remarks})`,
          hindiMessage: `ऑर्डर ${order.orderNumber} में डिलीवरी विसंगति दर्ज — जांच आवश्यक।`,
          type: 'EMERGENCY',
          targetRole: 'ADMIN',
          relatedId: order.id,
        });
        pushAudit(state, user, 'DELIVERY_DISCREPANCY', `Delivery Discrepancy: ${order.orderNumber}`, disc.remarks, {
          module: 'DELIVERY',
          relatedId: disc.id,
          village: order.village,
          shopkeeperName: order.retailerName,
          status: 'OPEN',
        });
      }

      state.deliveryAssignments.forEach((da) => {
        if (da.orderId === order.id && da.status === 'ACTIVE') {
          da.status = isPartial ? 'ACTIVE' : 'COMPLETED';
        }
      });

      const proof: DeliveryProofRecord = {
        id: `dp-${Date.now()}`,
        orderId: order.id,
        orderNumber: order.orderNumber,
        retailerId: order.retailerId,
        retailerName: order.retailerName,
        deliveryBoyId: user.id,
        deliveryBoyName: user.name,
        status: isPartial ? 'PARTIALLY_DELIVERED' : 'DELIVERED',
        receiverName: order.receiverName,
        receiverPhone,
        packageCountDelivered: deliveredPackages,
        packageCountReturned: returnedPackages,
        itemDetails,
        photoUrl: anyPhoto,
        signatureDataUrl: sigUrl,
        otpVerified: Boolean(order.deliveryOtpVerified),
        remarks: isPartial ? reason : req.body?.deliveryNotes ? String(req.body.deliveryNotes) : undefined,
        gpsLocation: req.body?.gpsLocation,
        submittedAt: now,
      };
      state.deliveryProofs.unshift(proof);
      const confId = `dconf-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      insertDeliveryConfirmationRow({
        id: confId,
        orderId: order.id,
        orderNumber: order.orderNumber,
        retailerId: order.retailerId,
        retailerName: order.retailerName,
        deliveryBoyId: user.id,
        deliveryBoyName: user.name,
        deliveryStatus: order.status,
        otpVerified: Boolean(order.deliveryOtpVerified),
        otpOverrideUsed: Boolean(order.emergencyOtpOverrideUsed),
        otpOverrideReason: overrideReason || exceptionReason || undefined,
        receiverName: order.receiverName,
        receiverPhone,
        proofPhotoUrl: anyPhoto,
        remarks: isPartial ? reason : req.body?.deliveryNotes ? String(req.body.deliveryNotes) : undefined,
        deliveredItems: itemDetails || [],
        lat: req.body?.gpsLocation?.lat,
        lng: req.body?.gpsLocation?.lng,
        confirmedAt: now,
      });
      if (isPartial || (itemDetails && itemDetails.some((d) => d.remainingQty > 0))) {
        (itemDetails || []).forEach((d) => {
          if (d.remainingQty > 0) {
            const matchedOrderItem = order.items.find((oi) => oi.productId === d.productId);
            insertDeliveryPendingItemRow({
              id: `dpi-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
              confirmationId: confId,
              orderId: order.id,
              orderNumber: order.orderNumber,
              retailerId: order.retailerId,
              productId: d.productId,
              productName: d.productName,
              packedQty: d.orderedQty,
              deliveredQty: d.deliveredQty,
              pendingQty: d.remainingQty,
              unit: matchedOrderItem?.unit,
              reason: d.reason || reason || 'Partial delivery',
              createdAt: now,
            });
          }
        });
      }

      if (order.deliveryBoyId) {
        const dbUser = state.users.find((u) => u.id === order.deliveryBoyId);
        if (dbUser) {
          recordEmployeeActivity(state, {
            employeeId: dbUser.id,
            employeeCode: dbUser.employeeId,
            employeeName: dbUser.name,
            employeeRole: 'DELIVERY_BOY',
            activityType: 'DELIVERY_COMPLETED',
            lat: req.body?.gpsLocation?.lat ?? dbUser.currentLocation?.lat,
            lng: req.body?.gpsLocation?.lng ?? dbUser.currentLocation?.lng,
            retailerId: order.retailerId,
            retailerName: order.retailerName,
            shopName: order.retailerName,
            village: order.village,
            orderId: order.id,
            orderNumber: order.orderNumber,
            otpVerified: Boolean(order.deliveryOtpVerified),
            deliveryStartTime: order.deliveryStartedAt,
            deliveryCompletionTime: now,
            status: order.status,
            remarks: isPartial ? `Partial delivery: ${reason}` : `Delivered to ${order.receiverName}`,
            timestamp: now,
          });
        }
      }

      order.statusTimeline = [
        ...(order.statusTimeline || []),
        {
          step: isPartial ? 'PARTIAL_DELIVERY' : 'DELIVERED',
          label: isPartial
            ? `Partially Delivered (${deliveredPackages} nag · ${reason})`
            : `Delivered Successfully (Rec: ${order.receiverName} · ${isAdminExceptionBypass ? 'Admin OTP Override' : 'OTP Verified'})`,
          timestamp: now,
          actorName: user.name,
          note: req.body?.deliveryNotes ? String(req.body.deliveryNotes) : reason || undefined,
        },
      ];
      recordDeliveryHistory(order.status, undefined, order.statusTimeline[order.statusTimeline.length - 1].label);

      if (req.body?.payment && Number(req.body.payment.amount) > 0) {
        const payAmt = Number(req.body.payment.amount);
        const mode = (req.body.payment.mode || 'CASH') as PaymentCollection['mode'];
        const txnRef = req.body.payment.upiTxnId ? String(req.body.payment.upiTxnId).trim() : undefined;
        if (['UPI', 'GPAY', 'PHONEPE', 'PAYTM', 'BANK_TRANSFER'].includes(mode) && !txnRef) {
          res.status(400).json({ error: `${mode} भुगतान के लिए UTR / Transaction Reference अनिवार्य है।` });
          return;
        }
        if (txnRef && isUtrDuplicate(state, txnRef)) {
          res.status(409).json({ error: `Duplicate UTR / Reference (${txnRef}) पहले से दर्ज है।` });
          return;
        }
        const receiptNumber = `RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const pay: PaymentCollection = {
          id: `pay-${Date.now()}`,
          retailerId: order.retailerId,
          retailerName: order.retailerName,
          village: order.village,
          orderId: order.id,
          invoiceNumber: order.busyInvoiceNumber,
          amount: payAmt,
          mode,
          collectedByRole: 'DELIVERY_BOY',
          collectorId: user.id,
          collectorName: user.name,
          upiTxnId: txnRef,
          chequeNumber: req.body.payment.chequeNumber,
          chequeBank: req.body.payment.chequeBank,
          chequeDate: req.body.payment.chequeDate,
          receiptNumber,
          timestamp: now,
          status: 'PENDING_APPROVAL',
          verificationStatus: mode === 'CASH' ? 'PENDING_CLOSING' : 'PENDING_VERIFICATION',
          notes:
            mode === 'CASH'
              ? `Cash collected at delivery (${order.busyInvoiceNumber || order.orderNumber}) — Pending Biller Physical Handover`
              : `Collected during delivery of ${order.busyInvoiceNumber || order.orderNumber}`,
        };
        state.payments.unshift(pay);
        const colEntry: DeliveryCollectionEntry = {
          id: `dcol-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          receiptNumber,
          orderId: order.id,
          orderNumber: order.orderNumber,
          busyInvoiceNumber: order.busyInvoiceNumber,
          retailerId: order.retailerId,
          retailerName: order.retailerName,
          village: order.village,
          deliveryBoyId: user.id,
          deliveryBoyEmployeeId: user.employeeId,
          deliveryBoyName: user.name,
          instructionType: order.collectionInstruction || 'COLLECT_AS_PER_INSTRUCTION',
          amountCollected: payAmt,
          method: mode,
          gatewayVerified: false,
          utrRef: txnRef || req.body.payment.chequeNumber,
          chequeNumber: req.body.payment.chequeNumber,
          chequeBank: req.body.payment.chequeBank,
          chequeDate: req.body.payment.chequeDate,
          chequeStatus: mode === 'CHEQUE' ? 'PENDING' : undefined,
          receiptPhotoUrl: photoUrl,
          notes: req.body.payment.notes ? String(req.body.payment.notes) : pay.notes,
          verificationStatus: 'PENDING_VERIFICATION',
          handoverStatus: mode === 'CASH' ? 'PENDING' : undefined,
          busyReconciled: false,
          immutable: true,
          collectedAt: now,
        };
        state.deliveryCollectionEntries.unshift(colEntry);
        // HARD PROHIBITION #2: Delivery Boy Cash & unverified UTR collections remain PENDING until Biller physical cash handover / UPI verification! Never decrement retailer.currentDue here.
        pushAudit(state, user, 'DELIVERY_COLLECTION', `Delivery Collection ₹${payAmt} (Pending Verification)`, `${order.orderNumber} (${mode}) — Pending Biller verification/handover`, { amount: payAmt, relatedId: colEntry.id });
      }

      if (req.body?.returnEntry && Number(req.body.returnEntry.quantity) > 0) {
        const rIn = req.body.returnEntry;
        state.returns.unshift({
          id: `ret-ent-${Date.now()}`,
          retailerId: order.retailerId,
          retailerName: order.retailerName,
          village: order.village,
          orderId: order.id,
          invoiceNumber: order.busyInvoiceNumber,
          productId: rIn.productId,
          productName: rIn.productName,
          quantity: Number(rIn.quantity),
          reason: rIn.reason || 'DAMAGE',
          creditAmount: Number(rIn.creditAmount || 0),
          reportedByRole: 'DELIVERY_BOY',
          reporterName: user.name,
          status: 'PENDING_APPROVAL',
          timestamp: now,
        });
      }

      if (isPartial) {
        state.notifications.unshift({
          id: `not-pd-${Date.now()}`,
          title: `Partial Delivery Logged: ${order.orderNumber}`,
          message: `${user.name} marked partial delivery for ${order.retailerName}: ${reason}`,
          hindiMessage: `${order.retailerName} का ऑर्डर ${order.orderNumber} आंशिक रूप से डिलीवर (${reason})।`,
          type: 'DELIVERY',
          targetRole: 'ADMIN',
          timestamp: now,
          isRead: false,
          relatedId: order.id,
        });
      }
      pushAudit(
        state,
        user,
        'DELIVERY_PROOF',
        `${isPartial ? 'Partial' : 'Completed'} Delivery ${order.orderNumber}`,
        `Rec: ${order.receiverName} | Delivered Nag: ${deliveredPackages} | Returned Nag: ${returnedPackages}`,
        { amount: order.totalAmount, badge: order.status, relatedId: order.id }
      );
    } else if (step === 'RETURN_TO_WAREHOUSE') {
      const reason = String(req.body?.reason || '').trim();
      if (!reason) {
        res.status(400).json({ error: 'Return-to-warehouse reason is required.' });
        return;
      }
      const returnedPackages = Math.max(1, Number(req.body?.returnedPackagesCount || order.totalNagCount || 1));
      order.status = 'FAILED_DELIVERY';
      order.failedDeliveryReason = reason;
      order.returnedPackagesCount = returnedPackages;
      order.statusTimeline = [
        ...(order.statusTimeline || []),
        {
          step: 'RETURN_TO_WAREHOUSE',
          label: `Returned to Warehouse (${returnedPackages} Nag): ${reason}`,
          timestamp: now,
          actorName: user.name,
        },
      ];
      recordDeliveryHistory('FAILED_DELIVERY', 'OTHER_REASON', `Returned to warehouse: ${reason}`);
      pushAudit(state, user, 'DELIVERY_CONFIRM', `Returned to Warehouse ${order.orderNumber}`, `${returnedPackages} nag · ${reason}`, { relatedId: order.id });
    }

    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, user) });
  });

  app.patch('/api/orders/:id', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    Object.assign(order, req.body);
    pushAudit(state, req.authUser!, 'ADMIN_APPROVAL', `Edited Order ${order.orderNumber}`, 'Admin updated order fields');
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.delete('/api/orders/:id', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    state.orders = state.orders.filter((o) => o.id !== req.params.id);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  // ---------- PAYMENTS (Online Razorpay/UPI Simulated Verified + Manual UTR Screenshot + Reversal) ----------
  app.post('/api/payments', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const body = req.body || {};
    const retailerId = user.role === 'RETAILER' ? user.retailerId! : String(body.retailerId || '');
    const retailer = state.retailers.find((r) => r.id === retailerId);
    if (!retailer) {
      res.status(404).json({ error: 'Retailer not found.' });
      return;
    }
    if (user.role === 'SALESMAN') {
      if (state.companySettings.rolePermissions?.salesmanCanCollectCash === false) {
        res.status(403).json({ error: 'Salesman पेमेंट कलेक्शन अधिकार Admin द्वारा बंद है।' });
        return;
      }
      if (!isShopAssignedToSalesmanServer(retailer, user, state)) {
        res.status(403).json({ error: `आप केवल अपने Authorized Shopkeepers से ही Collection Entry कर सकते हैं (${retailer.shopName} असाइन नहीं है)।` });
        return;
      }
    }
    if (user.role === 'DELIVERY_BOY' && state.companySettings.rolePermissions?.deliveryCanCollectPayment === false) {
      res.status(403).json({ error: 'Delivery Boy पेमेंट कलेक्शन अधिकार Admin द्वारा बंद है।' });
      return;
    }
    const todayIso = new Date().toISOString().slice(0, 10);
    if (user.role === 'RETAILER') {
      const payRestriction = state.shopkeeperRestrictions.find(
        (r) =>
          r.retailerId === retailer.id &&
          r.isActive &&
          (r.rightKey === 'ONLINE_PAYMENT' || r.rightKey === 'ACCOUNT_RESTRICTED') &&
          (!r.expiryDate || r.expiryDate >= todayIso)
      );
      if (payRestriction) {
        res.status(403).json({
          error: `ऑनलाइन पेमेंट अधिकार अस्थायी रूप से बंद है: ${payRestriction.reason}`,
        });
        return;
      }
      // Shopkeepers can ONLY pay online via official Payment Gateway — never Cash, Cheque, or manual UTR/self-declared receipt
      res.status(403).json({
        error: 'दुकानदार खाते के लिए नकद (Cash), चेक या मैनुअल UTR प्रविष्टि बंद है। कृपया "Pay Now" से ऑनलाइन पेमेंट गेटवे द्वारा भुगतान करें।',
      });
      return;
    }
    const amount = Number(body.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Payment amount must be greater than ₹0.' });
      return;
    }

    const mode = (body.mode || 'UPI') as PaymentMode;
    const upiTxnId = body.upiTxnId ? String(body.upiTxnId).trim() : undefined;
    const isDigitalMode = ['UPI', 'GPAY', 'PHONEPE', 'PAYTM', 'BANK_TRANSFER'].includes(mode);
    if (isDigitalMode && !body.gatewayVerified && !upiTxnId) {
      res.status(400).json({ error: `${mode} भुगतान के लिए UTR / Transaction Reference दर्ज करना अनिवार्य है।` });
      return;
    }
    if (upiTxnId && isUtrDuplicate(state, upiTxnId)) {
      res.status(409).json({ error: `Duplicate UTR / Transaction Reference (${upiTxnId}) अस्वीकृत — यह UTR पहले से दर्ज है।` });
      return;
    }

    // Idempotency guard for online gateway orders
    if (
      body.gatewayOrderId &&
      state.payments.some((p) => p.gatewayOrderId && p.gatewayOrderId === body.gatewayOrderId)
    ) {
      res.status(409).json({ error: 'Duplicate payment transaction rejected.' });
      return;
    }

    const paymentPurpose: PaymentCollection['paymentPurpose'] =
      body.paymentPurpose === 'MANUAL_ON_ACCOUNT'
        ? 'MANUAL_ON_ACCOUNT'
        : body.orderId || body.invoiceNumber || (Array.isArray(body.allocatedInvoices) && body.allocatedInvoices.length > 0)
        ? 'INVOICE_WISE'
        : 'MANUAL_ON_ACCOUNT';

    const allocatedInvoices = Array.isArray(body.allocatedInvoices) ? body.allocatedInvoices : undefined;

    if (paymentPurpose === 'INVOICE_WISE' && (body.orderId || body.invoiceNumber || (allocatedInvoices && allocatedInvoices.length > 0))) {
      const targetOrderIds = new Set<string>();
      if (body.orderId) targetOrderIds.add(String(body.orderId));
      if (allocatedInvoices) {
        allocatedInvoices.forEach((ai: { orderId?: string }) => {
          if (ai?.orderId) targetOrderIds.add(String(ai.orderId));
        });
      }
      if (targetOrderIds.size === 0 && body.invoiceNumber) {
        const matched = state.orders.find(
          (o) => o.retailerId === retailer.id && (o.busyInvoiceNumber === String(body.invoiceNumber) || o.orderNumber === String(body.invoiceNumber))
        );
        if (matched) targetOrderIds.add(matched.id);
      }

      if (targetOrderIds.size > 0) {
        let totalRemaining = 0;
        targetOrderIds.forEach((oid) => {
          const ord = state.orders.find((o) => o.id === oid && o.retailerId === retailer.id);
          if (!ord) return;
          const billedAmt = Number(ord.busyInvoiceAmount ?? ord.totalAmount ?? 0);
          let alreadyPaid = 0;
          state.payments.forEach((p) => {
            if (p.status !== 'VERIFIED' || p.retailerId !== retailer.id) return;
            if (Array.isArray(p.allocatedInvoices) && p.allocatedInvoices.length > 0) {
              p.allocatedInvoices.forEach((ai) => {
                if (ai.orderId === ord.id) alreadyPaid += Number(ai.amount || 0);
              });
            } else if (p.orderId === ord.id || (ord.busyInvoiceNumber && p.invoiceNumber === ord.busyInvoiceNumber)) {
              alreadyPaid += Number(p.amount || 0);
            }
          });
          totalRemaining += Math.max(0, Number((billedAmt - alreadyPaid).toFixed(2)));
        });
        if (amount > totalRemaining + 0.01 && retailer.allowAdvancePayment !== true) {
          res.status(400).json({
            error: `भुगतान राशि लंबित बिल शेष (₹${totalRemaining.toFixed(2)}) से अधिक नहीं हो सकती। एडवांस भुगतान के लिए Admin की अनुमति आवश्यक है।`,
          });
          return;
        }
      }
    }

    let paymentMethodSnapshot: PaymentCollection['paymentMethodSnapshot'];
    const matchedUpi = body.upiAccountId ? state.upiAccounts.find((u) => u.id === String(body.upiAccountId)) : undefined;
    const matchedBank = body.bankAccountId ? state.bankAccounts.find((ba) => ba.id === String(body.bankAccountId)) : undefined;
    if (matchedUpi) {
      paymentMethodSnapshot = {
        modeLabel: `${mode} (${matchedUpi.displayName})`,
        upiId: matchedUpi.upiId,
      };
    } else if (matchedBank) {
      paymentMethodSnapshot = {
        modeLabel: `${mode} (${matchedBank.displayName})`,
        bankName: matchedBank.bankName,
        accountNumberMasked: matchedBank.accountNumberMasked,
        accountHolderName: matchedBank.accountHolderName,
        ifscCode: matchedBank.ifscCode,
      };
    } else {
      paymentMethodSnapshot = { modeLabel: mode };
    }

    // Never trust client-claimed gatewayVerified without authenticated server webhook verification
    const isGatewayAutoVerified = false;
    const status: PaymentCollection['status'] =
      isAdminRole(user.role) && mode !== 'CHEQUE'
        ? 'VERIFIED'
        : mode === 'CHEQUE' || body.isManualUtr || isDigitalMode
        ? 'PENDING_APPROVAL'
        : 'VERIFIED';

    const verificationStatus: PaymentCollection['verificationStatus'] =
      status === 'VERIFIED' ? 'VERIFIED' : isDigitalMode ? 'UNDER_VERIFICATION' : 'PENDING';

    const receiptNumber = nextFinancialYearReceiptNumber('MI/RCPT');
    const now = new Date().toISOString();
    const prevBal = calculateShopkeeperOutstanding(state, retailer.id).currentOutstanding;
    const verificationDueAt =
      status === 'PENDING_APPROVAL' ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() : undefined;
    const pay: PaymentCollection = {
      id: `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      village: retailer.village,
      orderId: body.orderId,
      invoiceNumber: body.invoiceNumber,
      allocatedInvoices,
      paymentPurpose,
      paymentMethodSnapshot,
      paymentDate: body.paymentDate || now.slice(0, 10),
      amount,
      mode,
      collectedByRole: isAdminRole(user.role) ? 'ADMIN' : user.role === 'DELIVERY_BOY' ? 'DELIVERY_BOY' : 'SALESMAN',
      collectorId: user.id,
      collectorName: user.name,
      chequeNumber: body.chequeNumber,
      chequeBank: body.chequeBank,
      chequeDate: body.chequeDate,
      upiTxnId,
      bankAccountId: matchedBank?.id || (body.bankAccountId ? String(body.bankAccountId) : undefined),
      upiAccountId: matchedUpi?.id || (body.upiAccountId ? String(body.upiAccountId) : undefined),
      gatewayOrderId: body.gatewayOrderId,
      gatewayPaymentId: body.gatewayPaymentId,
      gatewayVerified: isGatewayAutoVerified,
      submittedFromAlternatePhone: Boolean(body.submittedFromAlternatePhone),
      payerName: body.payerName ? String(body.payerName).trim() : undefined,
      payerPhone: body.payerPhone ? String(body.payerPhone).trim() : undefined,
      receiptSourceType: 'SYSTEM',
      previousOutstandingSnapshot: prevBal,
      verificationDueAt,
      screenshotUrl: body.screenshotUrl,
      receiptNumber,
      timestamp: now,
      verifiedAt: status === 'VERIFIED' ? now : undefined,
      verifiedById: status === 'VERIFIED' ? user.id : undefined,
      verifiedByName: status === 'VERIFIED' ? user.name : undefined,
      status,
      verificationStatus,
      notes: body.notes,
    };

    state.payments.unshift(pay);
    state.paymentVerificationHistory.unshift({
      id: `pvh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      paymentId: pay.id,
      receiptNumber: pay.receiptNumber,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      previousStatus: 'INITIATED',
      newStatus: verificationStatus || status,
      action: 'SUBMITTED',
      allocatedInvoices,
      remarks: `${paymentPurpose} | ${mode}${upiTxnId ? ` | UTR: ${upiTxnId}` : ''}`,
      actorId: user.id,
      actorName: user.name,
      actorRole: user.role,
      timestamp: now,
    });
    if (user.role === 'SALESMAN') {
      const scEntry: SalesmanCollectionEntry = {
        id: `scol-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        receiptNumber,
        salesmanId: user.id,
        salesmanEmployeeId: user.employeeId,
        salesmanName: user.name,
        retailerId: retailer.id,
        retailerCode: retailer.retailerCode,
        retailerName: retailer.shopName,
        village: retailer.village,
        orderId: body.orderId,
        invoiceNumber: body.invoiceNumber,
        amount,
        mode,
        utrRef: upiTxnId,
        chequeNumber: body.chequeNumber,
        chequeBank: body.chequeBank,
        chequeDate: body.chequeDate,
        chequeStatus: mode === 'CHEQUE' ? 'PENDING' : undefined,
        proofUrl: body.screenshotUrl,
        remarks: body.notes,
        collectedAt: now,
        serverTimestamp: now,
        collectionDate: body.paymentDate || now.slice(0, 10),
        verificationStatus: 'PENDING_VERIFICATION',
        handoverStatus: mode === 'CASH' ? 'PENDING' : undefined,
        busyReconciled: false,
        allocatedInvoices,
        immutable: true,
      };
      state.salesmanCollectionEntries.unshift(scEntry);
    }

    if (status === 'VERIFIED') {
      pay.remainingOutstandingSnapshot = syncRetailerOutstandingFromLedger(state, retailer.id);
    }

    pushNotif(state, {
      title: status === 'VERIFIED' ? `Payment Verified ₹${amount}` : `Payment Pending Verification ₹${amount}`,
      message: `${retailer.shopName} paid ₹${amount} via ${mode} (${pay.receiptNumber} · ${paymentPurpose}).`,
      hindiMessage: `${retailer.shopName} से ₹${amount} भुगतान दर्ज (${pay.receiptNumber})।`,
      type: 'PAYMENT',
      targetRole: status === 'PENDING_APPROVAL' ? 'ADMIN' : 'RETAILER',
      relatedId: pay.id,
    });
    if (status === 'PENDING_APPROVAL') {
      state.users
        .filter(
          (u) =>
            u.role === 'BILLER' &&
            u.status === 'ACTIVE' &&
            getEffectiveBillerPerms(u).verifyShopkeeperPayments !== false &&
            getEffectiveBillerPerms(u).verifyCollections !== false
        )
        .forEach((bUser) => {
          pushNotif(state, {
            title: `Payment Verification Needed: ${pay.receiptNumber}`,
            message: `${retailer.shopName} submitted ₹${amount} (${mode}).`,
            hindiMessage: `${retailer.shopName} से ₹${amount} भुगतान सत्यापन लंबित।`,
            type: 'PAYMENT',
            targetRole: 'BILLER',
            targetUserId: bUser.id,
            relatedId: pay.id,
          });
        });
    }
    pushAudit(
      state,
      user,
      'PAYMENT_COLLECT',
      `Payment ${pay.receiptNumber}`,
      `${retailer.shopName} | ${mode} | ${paymentPurpose} | ${status}`,
      { amount, badge: status, shopkeeperName: retailer.shopName }
    );
    saveState(state);
    res.status(201).json({ payment: pay, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.delete('/api/payments/:id', requireAuth, (_req, res) => {
    res.status(403).json({
      error: 'पेमेंट कलेक्शन रिकॉर्ड लॉक (Immutable) हैं — इन्हें डिलीट नहीं किया जा सकता। केवल Admin Reversal या Correction Request का उपयोग करें।',
    });
  });

  app.post('/api/payments/:id/resolve', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const perms = state.companySettings.rolePermissions;
    if (actor.role === 'BILLER' && perms?.billerCanApprovePayments === false) {
      res.status(403).json({ error: 'Biller को भुगतान सत्यापन की अनुमति नहीं है।' });
      return;
    }
    const pay = state.payments.find((p) => p.id === req.params.id);
    if (!pay) {
      res.status(404).json({ error: 'Payment not found.' });
      return;
    }
    const action = req.body?.action as 'VERIFY' | 'REJECT' | 'REVERSE';
    const threshold = perms?.billerPaymentApprovalThreshold ?? 10000;
    if (
      actor.role === 'BILLER' &&
      action === 'VERIFY' &&
      perms?.billerRequireAdminApprovalForLargePayment !== false &&
      pay.amount > threshold
    ) {
      res.status(403).json({
        error: `₹${threshold.toLocaleString()} से अधिक के भुगतान (₹${pay.amount.toLocaleString()}) के लिए अंतिम स्वीकृति केवल Admin दे सकते हैं।`,
      });
      return;
    }
    if (actor.role === 'BILLER' && action === 'REVERSE') {
      res.status(403).json({ error: 'भुगतान रिवर्स करने का अधिकार केवल Admin के पास है।' });
      return;
    }
    const ret = state.retailers.find((r) => r.id === pay.retailerId);
    const nowIso = new Date().toISOString();

    if (action === 'VERIFY' && pay.status === 'PENDING_APPROVAL') {
      if (pay.previousOutstandingSnapshot === undefined) {
        pay.previousOutstandingSnapshot = calculateShopkeeperOutstanding(state, pay.retailerId).currentOutstanding;
      }
      if (!pay.receiptNumber.startsWith('MI/RCPT/')) {
        pay.receiptNumber = nextFinancialYearReceiptNumber('MI/RCPT');
      }
      pay.status = 'VERIFIED';
      pay.verificationStatus = 'VERIFIED';
      pay.verifiedById = actor.id;
      pay.verifiedByName = actor.name;
      pay.verifiedAt = nowIso;
      if (ret) {
        pay.remainingOutstandingSnapshot = syncRetailerOutstandingFromLedger(state, ret.id);
      }
      pushAudit(state, actor, 'ADMIN_APPROVAL', `Payment Verified ${pay.receiptNumber}`, `${pay.retailerName} ₹${pay.amount}`, { amount: pay.amount });
    } else if (action === 'REJECT') {
      const rsn = String(req.body?.reason || 'Not received in bank');
      pay.status = 'REJECTED';
      pay.verificationStatus = 'REJECTED';
      pay.voidedAt = nowIso;
      pay.voidedBy = actor.name;
      pay.voidReason = rsn;
      pay.verifiedById = actor.id;
      pay.verifiedByName = actor.name;
      pay.verifiedAt = nowIso;
      if (ret) syncRetailerOutstandingFromLedger(state, ret.id);
      pushAudit(state, actor, 'ADMIN_APPROVAL', `Payment Rejected ${pay.receiptNumber}`, rsn);
    } else if (action === 'REVERSE' && pay.status === 'VERIFIED') {
      const reasonStr = String(req.body?.reason || 'Reversed by Admin');
      pay.status = 'REVERSED';
      pay.verificationStatus = 'REVERSED';
      pay.reversedReason = reasonStr;
      pay.voidedAt = nowIso;
      pay.voidedBy = actor.name;
      pay.voidReason = reasonStr;
      if (ret) syncRetailerOutstandingFromLedger(state, ret.id);
      pushAudit(state, actor, 'PAYMENT_REVERSAL', `Payment Reversed ${pay.receiptNumber}`, reasonStr, { amount: pay.amount });
    }
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  // ---------- RETURNS WORKFLOW (8 Stages) ----------
  app.post('/api/returns', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const body = req.body || {};
    const retailerId = user.role === 'RETAILER' ? user.retailerId! : body.retailerId;
    const ret = state.retailers.find((r) => r.id === retailerId);
    if (!ret) {
      res.status(404).json({ error: 'Retailer not found.' });
      return;
    }
    const newRetEntry = {
      ...body,
      id: `ret-ent-${Date.now()}`,
      retailerId: ret.id,
      retailerName: ret.shopName,
      village: ret.village,
      reportedByRole: user.role === 'RETAILER' ? 'RETAILER' : user.role === 'DELIVERY_BOY' ? 'DELIVERY_BOY' : 'SALESMAN',
      reporterName: user.name,
      status: 'PENDING_APPROVAL' as const,
      timestamp: new Date().toISOString(),
    };
    state.returns.unshift(newRetEntry);
    pushAudit(state, user, 'ADMIN_APPROVAL', `Return Logged: ${ret.shopName}`, `${newRetEntry.productName} x ${newRetEntry.quantity}`);
    saveState(state);
    res.status(201).json({ bootstrap: buildBootstrapForUser(state, user) });
  });

  app.post('/api/returns/:id/status', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const state = loadState();
    const entry = state.returns.find((r) => r.id === req.params.id);
    if (!entry) {
      res.status(404).json({ error: 'Return entry not found.' });
      return;
    }
    const nextStatus = req.body?.status;
    const prevStatus = entry.status;
    entry.status = nextStatus;
    entry.reviewedBy = req.authUser!.name;

    if (nextStatus === 'CREDIT_NOTE_COMPLETED' && prevStatus !== 'CREDIT_NOTE_COMPLETED') {
      const retailer = state.retailers.find((r) => r.id === entry.retailerId);
      if (retailer && entry.creditAmount > 0) {
        retailer.currentDue = Math.max(0, Number((retailer.currentDue - entry.creditAmount).toFixed(2)));
      }
      const prod = state.products.find((p) => p.id === entry.productId);
      if (prod) {
        prod.damagedCases = (prod.damagedCases || 0) + Math.ceil(entry.quantity / (prod.casePack || 1));
        prod.returnedUnits = (prod.returnedUnits || 0) + Number(entry.quantity || 0);
        prod.damagedWastageUnits = (prod.damagedWastageUnits || 0) + Number(entry.quantity || 0);
        Object.assign(prod, recalcProductStockFields(prod));
      }
    }
    pushAudit(state, req.authUser!, 'ADMIN_APPROVAL', `Return ${nextStatus}`, `${entry.retailerName} - ${entry.productName}`);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  // ---------- COMPLAINTS & SUPPORT ----------
  app.post('/api/complaints', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const body = req.body || {};
    const retailerId = user.role === 'RETAILER' ? user.retailerId! : body.retailerId;
    const ret = state.retailers.find((r) => r.id === retailerId);
    const photoUrlsList: string[] = Array.isArray(body.photoUrls)
      ? body.photoUrls.filter((x: unknown) => typeof x === 'string' && x.trim().length > 0)
      : body.photoUrl
      ? [String(body.photoUrl)]
      : [];
    const cmp: ComplaintEntry = {
      id: `cmp-${Date.now()}`,
      complaintNumber: `CMP-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
      retailerId: ret?.id || user.id,
      retailerName: ret?.shopName || body.retailerName || user.name,
      contactNumber: body.contactNumber || ret?.phone || user.phone,
      category: body.category || 'OTHER',
      relatedOrderId: body.relatedOrderId,
      relatedInvoiceNumber: body.relatedInvoiceNumber,
      productId: body.productId,
      productName: body.productName,
      shortageQty: body.shortageQty !== undefined ? Number(body.shortageQty) : undefined,
      description: String(body.description || ''),
      photoUrl: body.photoUrl || photoUrlsList[0],
      photoUrls: photoUrlsList,
      priority: body.priority || 'MEDIUM',
      status: 'SUBMITTED' as const,
      internalNotes: [],
      customerReplies: [],
      createdAt: new Date().toISOString(),
    };
    state.complaints.unshift(cmp);
    pushNotif(state, {
      title: `New Complaint ${cmp.complaintNumber}`,
      message: `${cmp.retailerName}: ${cmp.category}`,
      hindiMessage: `नई शिकायत ${cmp.complaintNumber}: ${cmp.retailerName}`,
      type: 'COMPLAINT',
      targetRole: 'ADMIN',
      relatedId: cmp.id,
    });
    pushNotif(state, {
      title: `New Complaint ${cmp.complaintNumber}`,
      message: `${cmp.retailerName}: ${cmp.category}`,
      hindiMessage: `नई शिकायत ${cmp.complaintNumber}: ${cmp.retailerName}`,
      type: 'COMPLAINT',
      targetRole: 'BILLER',
      relatedId: cmp.id,
    });
    pushAudit(state, user, 'COMPLAINT_UPDATE', `New Complaint ${cmp.complaintNumber}`, cmp.description.slice(0, 80));
    saveState(state);
    emitRealtimeEvent('complaint_update', {
      targetRoles: ['ADMIN', 'SUPER_ADMIN', 'BILLER'],
      complaintId: cmp.id,
      complaintNumber: cmp.complaintNumber,
    });
    res.status(201).json({ complaint: cmp, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.patch('/api/complaints/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const cmp = state.complaints.find((c) => c.id === req.params.id);
    if (!cmp) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }
    const body = req.body || {};
    const now = new Date().toISOString();
    if (user.role === 'RETAILER') {
      if (cmp.retailerId !== user.retailerId) {
        res.status(403).json({ error: 'Forbidden.' });
        return;
      }
      if (body.customerReply) {
        cmp.customerReplies.push({
          id: `cr-${Date.now()}`,
          author: user.name,
          role: 'RETAILER',
          text: String(body.customerReply),
          timestamp: now,
        });
      }
      if (body.reopen) cmp.status = 'REOPENED';
      if (body.rating) cmp.rating = Number(body.rating);
      if (body.feedback) cmp.feedback = String(body.feedback);
    } else {
      if (user.role === 'BILLER' && state.companySettings.rolePermissions?.billerCanManageComplaints === false) {
        res.status(403).json({ error: 'Biller को शिकायत प्रबंधन की अनुमति नहीं है।' });
        return;
      }
      if (body.status) {
        cmp.status = body.status;
        if (['RESOLVED', 'CLOSED', 'REJECTED'].includes(body.status)) {
          cmp.resolvedAt = now;
          const shopUser = state.users.find((u) => u.role === 'RETAILER' && u.retailerId === cmp.retailerId);
          pushNotif(state, {
            title: `Complaint ${body.status}: ${cmp.complaintNumber}`,
            message: `Your complaint ${cmp.complaintNumber} has been marked ${body.status} by ${user.name}.${body.resolutionRemarks ? ` Remarks: ${body.resolutionRemarks}` : ''}`,
            hindiMessage: `आपकी शिकायत ${cmp.complaintNumber} की स्थिति अब ${body.status} है।`,
            type: 'COMPLAINT',
            targetRole: 'RETAILER',
            targetUserId: shopUser?.id,
            relatedId: cmp.id,
          });
        }
      }
      if (body.resolutionRemarks !== undefined) cmp.resolutionRemarks = String(body.resolutionRemarks);
      if (body.priority) cmp.priority = body.priority;
      if (body.assignedToUserId !== undefined) {
        const assignee = state.users.find((u) => u.id === body.assignedToUserId);
        cmp.assignedToUserId = assignee?.id;
        cmp.assignedToName = assignee?.name;
        cmp.assignedRole = assignee?.role;
      }
      if (body.internalNote) {
        cmp.internalNotes.push({
          id: `in-${Date.now()}`,
          author: user.name,
          text: String(body.internalNote),
          timestamp: now,
        });
      }
      if (body.customerReply) {
        cmp.customerReplies.push({
          id: `cr-${Date.now()}`,
          author: user.name,
          role: user.role === 'BILLER' ? 'BILLER' : 'ADMIN',
          text: String(body.customerReply),
          timestamp: now,
        });
      }
    }

    // Bidirectional Sync with linked 24-Hour ShopkeeperDeliveryQuery
    if (cmp.deliveryQueryId) {
      const linkedQ = (state.shopkeeperDeliveryQueries || []).find((q) => q.id === cmp.deliveryQueryId);
      if (linkedQ) {
        if (cmp.status === 'RESOLVED' || cmp.status === 'CLOSED') linkedQ.status = 'RESOLVED';
        else if (cmp.status === 'REJECTED') linkedQ.status = 'REJECTED';
        else if (['PENDING_REVIEW', 'ASSIGNED', 'UNDER_INVESTIGATION', 'IN_PROGRESS', 'AWAITING_INFORMATION'].includes(cmp.status)) {
          linkedQ.status = 'UNDER_REVIEW';
        } else {
          linkedQ.status = 'PENDING';
        }
        linkedQ.replies = [...cmp.customerReplies];
        if (cmp.resolutionRemarks !== undefined) linkedQ.resolutionRemarks = cmp.resolutionRemarks;
        if (linkedQ.status === 'RESOLVED' || linkedQ.status === 'REJECTED') {
          linkedQ.resolvedByName = user.name;
          linkedQ.resolvedAt = cmp.resolvedAt || now;
        }
        syncDeliveryQueryRow(linkedQ);
      }
    }

    pushAudit(state, user, 'COMPLAINT_UPDATE', `Updated ${cmp.complaintNumber}`, `Status: ${cmp.status}`);
    saveState(state);
    emitRealtimeEvent('complaint_update', {
      targetRole: 'RETAILER',
      retailerId: cmp.retailerId,
      targetRoles: ['ADMIN', 'SUPER_ADMIN', 'BILLER'],
      complaintId: cmp.id,
      status: cmp.status,
    });
    res.json({ bootstrap: buildBootstrapForUser(state, user) });
  });

  // ---------- BILLER ENTERPRISE COMMAND CENTER EXTENSIONS ----------

  // 1. Authorized Bill Correction & Admin Approval Queue
  app.post('/api/orders/:id/bill-correction', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const perms = state.companySettings.rolePermissions;
    if (actor.role === 'BILLER' && perms?.billerCanEditBills === false) {
      res.status(403).json({ error: 'Biller को बिल सुधार करने की अनुमति बंद है।' });
      return;
    }
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (!order.busyInvoiceNumber) {
      res.status(400).json({ error: 'केवल BUSY बिल बन चुके ऑर्डर पर ही Bill Correction लागू है।' });
      return;
    }
    const b = req.body || {};
    const reason = String(b.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'बिल संशोधन का कारण (Mandatory Reason) दर्ज करें।' });
      return;
    }

    const oldAmount = order.busyInvoiceAmount ?? order.totalAmount;
    const newAmount = Number(b.newAmount ?? oldAmount);
    const needAdminApproval = actor.role === 'BILLER' && perms?.billerRequireAdminApprovalForBillEdit === true;
    const now = new Date().toISOString();

    const newInv = b.newBusyInvoiceNumber
      ? String(b.newBusyInvoiceNumber).trim()
      : b.newInvoiceNumber
      ? String(b.newInvoiceNumber).trim()
      : order.busyInvoiceNumber;

    const record: BillCorrectionRecord = {
      id: `bc-${Date.now()}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      retailerId: order.retailerId,
      retailerName: order.retailerName,
      previousInvoiceNumber: order.busyInvoiceNumber,
      previousAmount: oldAmount,
      newInvoiceNumber: newInv,
      newAmount,
      newBusyInvoiceDate: b.busyInvoiceDate ? String(b.busyInvoiceDate) : undefined,
      newPaymentTerms: b.paymentTerms !== undefined ? String(b.paymentTerms) : undefined,
      newBillRemarks: b.billRemarks !== undefined ? String(b.billRemarks) : undefined,
      busyAdjustmentRef: b.busyAdjustmentRef ? String(b.busyAdjustmentRef).trim() : undefined,
      reason,
      requestedById: actor.id,
      requestedByName: actor.name,
      requestedByRole: actor.role,
      status: needAdminApproval ? 'PENDING' : 'APPROVED',
      reviewedByName: needAdminApproval ? undefined : actor.name,
      reviewedAt: needAdminApproval ? undefined : now,
      createdAt: now,
    };

    state.billCorrections.unshift(record);

    if (!needAdminApproval) {
      if (record.newInvoiceNumber && record.newInvoiceNumber !== order.busyInvoiceNumber) {
        const dup = state.orders.find(
          (o) => o.id !== order.id && (o.busyInvoiceNumber || '').toLowerCase() === record.newInvoiceNumber.toLowerCase()
        );
        if (dup) {
          state.billCorrections = state.billCorrections.filter((x) => x.id !== record.id);
          res.status(409).json({ error: `BUSY Invoice ${record.newInvoiceNumber} पहले से उपयोग में है।` });
          return;
        }
        order.busyInvoiceNumber = record.newInvoiceNumber;
      }
      if (b.busyInvoiceLink) {
        order.busyInvoiceLink = String(b.busyInvoiceLink);
      }
      if (record.newBusyInvoiceDate) {
        order.busyInvoiceDate = record.newBusyInvoiceDate;
        order.busyBilledDate = record.newBusyInvoiceDate;
      }
      if (record.newPaymentTerms !== undefined) order.paymentTerms = record.newPaymentTerms;
      if (record.newBillRemarks !== undefined) order.billRemarks = record.newBillRemarks;
      if (record.busyAdjustmentRef) order.busyAdjustmentRef = record.busyAdjustmentRef;
      order.busyAdjustmentStatus = b.busyAdjustmentStatus || 'ADJUSTED';
      order.invoiceStatus = 'AMENDED';

      const diff = Number((newAmount - oldAmount).toFixed(2));
      order.busyInvoiceAmount = newAmount;
      order.totalAmount = newAmount;
      const ret = state.retailers.find((r) => r.id === order.retailerId);
      if (ret && diff !== 0) {
        ret.currentDue = Math.max(0, Number((ret.currentDue + diff).toFixed(2)));
      }
      if (b.pdfBase64) {
        const raw = String(b.pdfBase64);
        const b64 = raw.includes(',') ? raw.split(',')[1] : raw;
        saveInvoicePdfFile({
          orderId: order.id,
          invoiceNumber: order.busyInvoiceNumber,
          filename: `${order.busyInvoiceNumber}-revised.pdf`,
          mimeType: 'application/pdf',
          buffer: Buffer.from(b64, 'base64'),
          uploadedBy: actor.name,
        });
      }
      order.statusTimeline = [
        ...(order.statusTimeline || []),
        {
          step: 'BILL_CORRECTED',
          label: `Bill Corrected (${order.busyInvoiceNumber}: ₹${oldAmount} → ₹${newAmount})`,
          timestamp: now,
          actorName: actor.name,
          note: reason,
        },
      ];
      appendInvoiceUpdateHistory(
        state,
        actor,
        order,
        'AMENDED',
        `Bill Correction: ${record.previousInvoiceNumber} → ${order.busyInvoiceNumber} | ₹${oldAmount} → ₹${newAmount} (${reason})`,
        { busyInvoiceNumber: record.previousInvoiceNumber, busyInvoiceAmount: oldAmount }
      );
      pushNotif(state, {
        title: `Bill Revised: ${order.busyInvoiceNumber}`,
        message: `Bill ${order.busyInvoiceNumber} updated to ₹${newAmount} (${reason}).`,
        hindiMessage: `आपका बिल ${order.busyInvoiceNumber} संशोधित होकर ₹${newAmount} किया गया (${reason})।`,
        type: 'BILLING',
        targetRole: 'RETAILER',
        relatedId: order.id,
      });
    } else {
      pushNotif(state, {
        title: `Bill Correction Approval Needed: ${order.busyInvoiceNumber}`,
        message: `${actor.name} requested bill edit (₹${oldAmount} → ₹${newAmount}): ${reason}`,
        hindiMessage: `${actor.name} ने बिल ${order.busyInvoiceNumber} सुधार की अनुमति मांगी है।`,
        type: 'BILLING',
        targetRole: 'ADMIN',
        relatedId: record.id,
      });
    }

    pushAudit(
      state,
      actor,
      'BILL_CORRECTION',
      `Bill Correction ${order.orderNumber}`,
      `${order.busyInvoiceNumber}: ₹${oldAmount} → ₹${newAmount} (${reason}) [${record.status}]`,
      { amount: newAmount, badge: record.status }
    );
    saveState(state);
    res.status(201).json({ billCorrection: record, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/bill-corrections/:id/resolve', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const rec = state.billCorrections.find((c) => c.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Bill correction record not found.' });
      return;
    }
    if (rec.status !== 'PENDING') {
      res.status(400).json({ error: `Already ${rec.status}.` });
      return;
    }
    const action = req.body?.action === 'REJECT' ? 'REJECT' : 'APPROVE';
    const note = req.body?.reviewNote ? String(req.body.reviewNote) : undefined;
    const now = new Date().toISOString();
    rec.status = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    rec.reviewedByName = actor.name;
    rec.reviewedAt = now;
    rec.reviewNote = note;

    const order = state.orders.find((o) => o.id === rec.orderId);
    if (action === 'APPROVE' && order) {
      const prevAmt = order.busyInvoiceAmount ?? order.totalAmount;
      if (rec.newInvoiceNumber) order.busyInvoiceNumber = rec.newInvoiceNumber;
      if (rec.newBusyInvoiceDate) {
        order.busyInvoiceDate = rec.newBusyInvoiceDate;
        order.busyBilledDate = rec.newBusyInvoiceDate;
      }
      if (rec.newPaymentTerms !== undefined) order.paymentTerms = rec.newPaymentTerms;
      if (rec.newBillRemarks !== undefined) order.billRemarks = rec.newBillRemarks;
      if (rec.busyAdjustmentRef) order.busyAdjustmentRef = rec.busyAdjustmentRef;
      order.busyInvoiceAmount = rec.newAmount;
      order.totalAmount = rec.newAmount;
      order.invoiceStatus = 'AMENDED';
      order.busyAdjustmentStatus = 'ADJUSTED';
      const diff = Number((rec.newAmount - prevAmt).toFixed(2));
      const ret = state.retailers.find((r) => r.id === order.retailerId);
      if (ret && diff !== 0) {
        ret.currentDue = Math.max(0, Number((ret.currentDue + diff).toFixed(2)));
      }
      order.statusTimeline = [
        ...(order.statusTimeline || []),
        {
          step: 'BILL_CORRECTED',
          label: `Bill Correction Approved (₹${prevAmt} → ₹${rec.newAmount})`,
          timestamp: now,
          actorName: actor.name,
          note: rec.reason,
        },
      ];
      pushNotif(state, {
        title: `Bill Revised: ${order.busyInvoiceNumber}`,
        message: `Bill correction approved: ₹${rec.newAmount} (${rec.reason}).`,
        hindiMessage: `बिल ${order.busyInvoiceNumber} का संशोधन स्वीकृत (₹${rec.newAmount})।`,
        type: 'BILLING',
        targetRole: 'RETAILER',
        relatedId: order.id,
      });
    }
    pushAudit(state, actor, 'BILL_CORRECTION', `Bill Correction ${action}: ${rec.orderNumber}`, note || rec.reason);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 2. Delivery Scheduling & Rescheduling (Mandatory Reason when changing existing expected date)
  app.post('/api/orders/:id/delivery-schedule', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const b = req.body || {};
    if (actor.role === 'BILLER') {
      if (state.companySettings.rolePermissions?.billerCanAssignDelivery === false) {
        res.status(403).json({ error: 'Biller को डिलीवरी शेड्यूल करने की अनुमति बंद है।' });
        return;
      }
      const isReassign = Boolean(order.deliveryBoyId && b.deliveryBoyId && b.deliveryBoyId !== order.deliveryBoyId && b.deliveryBoyId !== 'UNASSIGNED');
      if (isReassign) {
        const rPerm = hasBillerWorkPerm(actor, 'deliveryReassignment');
        if (!rPerm.allowed) {
          res.status(403).json({ error: rPerm.reason });
          return;
        }
      } else if (b.deliveryBoyId && b.deliveryBoyId !== 'UNASSIGNED') {
        const aPerm = hasBillerWorkPerm(actor, 'deliveryAssignment');
        if (!aPerm.allowed) {
          res.status(403).json({ error: aPerm.reason });
          return;
        }
      }
      if (order.expectedDeliveryDate && b.expectedDeliveryDate && order.expectedDeliveryDate !== b.expectedDeliveryDate) {
        const dPerm = hasBillerWorkPerm(actor, 'deliveryDateModification');
        if (!dPerm.allowed) {
          res.status(403).json({ error: dPerm.reason });
          return;
        }
      }
    }
    const correctionReason = String(b.correctionReason || '').trim();
    if (order.status === 'DELIVERED' && !isAdminRole(actor.role) && !correctionReason) {
      res.status(403).json({ error: 'डिलीवर हो चुके ऑर्डर को केवल Admin या वैध Correction Reason के साथ बदला जा सकता है।' });
      return;
    }

    const newExpectedDate = String(b.expectedDeliveryDate || order.expectedDeliveryDate || '').trim();
    if (!newExpectedDate) {
      res.status(400).json({ error: 'Expected Delivery Date अनिवार्य है।' });
      return;
    }
    const dateChanged = Boolean(order.expectedDeliveryDate && order.expectedDeliveryDate !== newExpectedDate);
    const reason = String(b.reason || correctionReason || '').trim();
    if (dateChanged && !reason) {
      res.status(400).json({ error: 'Expected Delivery Date बदलने पर कारण (Reason) दर्ज करना अनिवार्य है।' });
      return;
    }

    const now = new Date().toISOString();
    const oldDate = order.expectedDeliveryDate;
    order.expectedDeliveryDate = newExpectedDate;
    if (b.expectedDispatchDate !== undefined) {
      order.expectedDispatchDate = b.expectedDispatchDate ? String(b.expectedDispatchDate) : undefined;
    }
    if (b.deliveryRemarks !== undefined) {
      order.deliveryRemarks = String(b.deliveryRemarks);
    }

    let delBoy: StoredUser | undefined;
    if (b.deliveryBoyId && b.deliveryBoyId !== 'UNASSIGNED') {
      delBoy = state.users.find((u) => u.id === b.deliveryBoyId && u.role === 'DELIVERY_BOY');
      if (!delBoy) {
        res.status(404).json({ error: 'Selected Delivery Boy not found.' });
        return;
      }
      order.deliveryBoyId = delBoy.id;
      order.deliveryBoyName = delBoy.name;
      order.deliveryBoyPhone = delBoy.phone;
      order.assignedVehicle = delBoy.assignedVehicle;
      if (['BILLED_DISPATCHED', 'FAILED_DELIVERY'].includes(order.status)) {
        order.status = 'DELIVERY_SCHEDULED';
      }
    }

    if (dateChanged || !oldDate) {
      order.deliveryDateHistory = [
        ...(order.deliveryDateHistory || []),
        {
          previousDate: oldDate,
          newDate: newExpectedDate,
          reason: reason || 'Delivery schedule set',
          changedBy: actor.name,
          changedByRole: actor.role,
          changedAt: now,
        },
      ];
    }

    order.statusTimeline = [
      ...(order.statusTimeline || []),
      {
        step: 'DELIVERY_SCHEDULED',
        label: `Delivery Scheduled (${newExpectedDate}${order.deliveryBoyName ? ` · ${order.deliveryBoyName}` : ''})`,
        timestamp: now,
        actorName: actor.name,
        note: reason || order.deliveryRemarks,
      },
    ];

    pushNotif(state, {
      title: `Delivery Date Updated: ${order.orderNumber}`,
      message: `Expected delivery ${newExpectedDate}${order.deliveryBoyName ? ` via ${order.deliveryBoyName}` : ''}${reason ? ` (${reason})` : ''}.`,
      hindiMessage: `ऑर्डर ${order.orderNumber} की अनुमानित डिलीवरी तिथि: ${newExpectedDate} (${order.deliveryBoyName || 'Pending Boy'})।`,
      type: 'DELIVERY',
      targetRole: 'RETAILER',
      relatedId: order.id,
    });
    if (order.salesmanId) {
      pushNotif(state, {
        title: `Delivery Scheduled: ${order.orderNumber}`,
        message: `${order.retailerName}: Exp ${newExpectedDate} via ${order.deliveryBoyName || 'TBD'}.`,
        hindiMessage: `${order.retailerName} (${order.orderNumber}) डिलीवरी: ${newExpectedDate}`,
        type: 'DELIVERY',
        targetRole: 'SALESMAN',
        targetUserId: order.salesmanId,
        relatedId: order.id,
      });
    }
    if (order.deliveryBoyId) {
      pushNotif(state, {
        title: `Delivery Schedule Update: ${order.orderNumber}`,
        message: `${order.retailerName} (${order.village}) scheduled for ${newExpectedDate}.`,
        hindiMessage: `डिलीवरी शेड्यूल: ${order.retailerName} (${order.village}) — तिथि ${newExpectedDate}`,
        type: 'DELIVERY',
        targetRole: 'DELIVERY_BOY',
        targetUserId: order.deliveryBoyId,
        relatedId: order.id,
      });
    }

    pushAudit(
      state,
      actor,
      'DELIVERY_SCHEDULE',
      `Delivery Schedule: ${order.orderNumber}`,
      `${oldDate || 'None'} → ${newExpectedDate} | Boy: ${order.deliveryBoyName || 'Unassigned'}${reason ? ` | ${reason}` : ''}`,
      { badge: newExpectedDate }
    );
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 3. Separate Dual Lock Controls (ORDER_LOCK vs FULL_LOCK)
  app.post('/api/retailers/:id/lock', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const perms = state.companySettings.rolePermissions;
    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Retailer not found.' });
      return;
    }

    const lockType = String(req.body?.lockType || '').toUpperCase() as
      | 'ORDER_LOCK'
      | 'ORDER_UNLOCK'
      | 'FULL_LOCK'
      | 'FULL_UNLOCK';
    const reason = String(req.body?.reason || '').trim();
    const unlockCondition = req.body?.unlockCondition ? String(req.body.unlockCondition).trim() : undefined;
    const now = new Date().toISOString();

    if ((lockType === 'ORDER_LOCK' || lockType === 'ORDER_UNLOCK') && actor.role === 'BILLER' && perms?.billerCanTempLockOrders === false) {
      res.status(403).json({ error: 'Biller को अस्थायी ऑर्डर लॉक लगाने/हटाने की अनुमति नहीं है।' });
      return;
    }
    if ((lockType === 'FULL_LOCK' || lockType === 'FULL_UNLOCK') && actor.role === 'BILLER' && !perms?.billerCanFullLockAccounts) {
      res.status(403).json({ error: 'पूर्ण लॉगिन लॉक (Full Account Lock) केवल Admin या अधिकृत Biller ही लगा सकते हैं।' });
      return;
    }
    if ((lockType === 'ORDER_LOCK' || lockType === 'FULL_LOCK') && !reason) {
      res.status(400).json({ error: 'लॉक लगाने का कारण (Mandatory Reason) दर्ज करना आवश्यक है।' });
      return;
    }

    if (lockType === 'ORDER_LOCK') {
      ret.orderLocked = true;
      ret.orderLockReason = reason;
      ret.orderUnlockCondition = unlockCondition || 'Pay overdue bills or contact Billing Desk';
      ret.orderLockedBy = actor.name;
      ret.orderLockedAt = now;
      pushNotif(state, {
        title: 'Temporary Order Lock Applied',
        message: `New orders are temporarily paused: ${reason}. Condition: ${ret.orderUnlockCondition}`,
        hindiMessage: `अस्थायी ऑर्डर लॉक: नए ऑर्डर अस्थायी रूप से रोके गए हैं (${reason})।`,
        type: 'BILLING',
        targetRole: 'RETAILER',
        relatedId: ret.id,
      });
    } else if (lockType === 'ORDER_UNLOCK') {
      ret.orderLocked = false;
      ret.orderLockReason = undefined;
      ret.orderUnlockCondition = undefined;
      pushNotif(state, {
        title: 'Order Lock Removed',
        message: `You can now place new orders normally.`,
        hindiMessage: `आपका ऑर्डर लॉक हटा दिया गया है। अब आप नए ऑर्डर दे सकते हैं।`,
        type: 'BILLING',
        targetRole: 'RETAILER',
        relatedId: ret.id,
      });
    } else if (lockType === 'FULL_LOCK') {
      ret.fullLoginLocked = true;
      ret.fullLockReason = reason;
      ret.fullLockedBy = actor.name;
      ret.fullLockedAt = now;
      ret.status = 'BLOCKED';
    } else if (lockType === 'FULL_UNLOCK') {
      ret.fullLoginLocked = false;
      ret.fullLockReason = undefined;
      if (ret.status === 'BLOCKED') ret.status = 'APPROVED';
    } else {
      res.status(400).json({ error: 'Invalid lockType. Use ORDER_LOCK, ORDER_UNLOCK, FULL_LOCK, or FULL_UNLOCK.' });
      return;
    }

    pushAudit(
      state,
      actor,
      'RETAILER_LOCK',
      `${lockType}: ${ret.shopName}`,
      reason || 'Unlocked',
      { badge: lockType }
    );
    saveState(state);
    res.json({ retailer: ret, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 4. Shopkeeper Notices System
  app.post('/api/notices', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER' && state.companySettings.rolePermissions?.billerCanSendNotices === false) {
      res.status(403).json({ error: 'Biller को दुकानदार नोटिस भेजने की अनुमति नहीं है।' });
      return;
    }
    const b = req.body || {};
    const title = String(b.title || '').trim();
    const message = String(b.message || '').trim();
    const category = (b.category || 'GENERAL_NOTICE') as NoticeCategory;
    const expiryDate = b.expiryDate ? String(b.expiryDate).trim() : undefined;
    const targetIds: string[] = Array.isArray(b.retailerIds)
      ? b.retailerIds.map(String)
      : b.retailerId
      ? [String(b.retailerId)]
      : [];

    if (!title || !message || targetIds.length === 0) {
      res.status(400).json({ error: 'कम से कम 1 दुकानदार, शीर्षक (Title) और संदेश (Message) आवश्यक है।' });
      return;
    }

    const now = new Date().toISOString();
    const createdNotices: ShopkeeperNotice[] = [];

    for (const rid of targetIds) {
      const ret = state.retailers.find((r) => r.id === rid);
      if (!ret) continue;
      const notice: ShopkeeperNotice = {
        id: `ntc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        retailerId: ret.id,
        retailerName: ret.shopName,
        category,
        title,
        message,
        expiryDate,
        sentById: actor.id,
        sentByName: actor.name,
        sentByRole: actor.role,
        createdAt: now,
        readByRetailer: false,
      };
      state.shopkeeperNotices.unshift(notice);
      createdNotices.push(notice);
      pushNotif(state, {
        title: `Notice: ${title}`,
        message,
        hindiMessage: `नोटिस (${category}): ${title} — ${message}`,
        type: 'SCHEME',
        targetRole: 'RETAILER',
        relatedId: notice.id,
      });
    }

    pushAudit(
      state,
      actor,
      'NOTICE_SENT',
      `Notice (${category}): ${title}`,
      `Sent to ${createdNotices.length} shop(s)`
    );
    saveState(state);
    res.status(201).json({ notices: createdNotices, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/notices/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const notice = state.shopkeeperNotices.find((n) => n.id === req.params.id);
    if (!notice) {
      res.status(404).json({ error: 'Notice not found.' });
      return;
    }
    if (user.role === 'RETAILER' && notice.retailerId !== user.retailerId) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    notice.readByRetailer = true;
    notice.readAt = new Date().toISOString();
    saveState(state);
    res.json({ notice, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.delete('/api/notices/:id', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    state.shopkeeperNotices = state.shopkeeperNotices.filter((n) => n.id !== req.params.id);
    pushAudit(state, actor, 'NOTICE_SENT', 'Deleted Shopkeeper Notice', req.params.id);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 5. Payment Correction & Admin Approval Threshold
  app.post('/api/payments/:id/correct', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const perms = state.companySettings.rolePermissions;
    const pay = state.payments.find((p) => p.id === req.params.id);
    if (!pay) {
      res.status(404).json({ error: 'Payment not found.' });
      return;
    }
    const b = req.body || {};
    const reason = String(b.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'भुगतान संशोधन का कारण (Mandatory Reason) दर्ज करें।' });
      return;
    }
    const newAmount = Number(b.newAmount ?? pay.amount);
    const newMode = (b.newMode || pay.mode) as PaymentCollection['mode'];
    const threshold = perms?.billerPaymentApprovalThreshold ?? 10000;
    const needAdmin =
      actor.role === 'BILLER' &&
      perms?.billerRequireAdminApprovalForLargePayment !== false &&
      (Math.abs(newAmount - pay.amount) > threshold || newAmount > threshold);

    const now = new Date().toISOString();
    const record: PaymentCorrectionRecord = {
      id: `pcorr-${Date.now()}`,
      paymentId: pay.id,
      receiptNumber: pay.receiptNumber,
      retailerId: pay.retailerId,
      retailerName: pay.retailerName,
      previousAmount: pay.amount,
      newAmount,
      previousMode: pay.mode,
      newMode,
      reason,
      requestedById: actor.id,
      requestedByName: actor.name,
      requestedByRole: actor.role,
      status: needAdmin ? 'PENDING' : 'APPROVED',
      reviewedByName: needAdmin ? undefined : actor.name,
      reviewedAt: needAdmin ? undefined : now,
      createdAt: now,
    };

    state.paymentCorrections.unshift(record);

    if (!needAdmin) {
      const oldAmount = pay.amount;
      pay.amount = newAmount;
      pay.mode = newMode;
      if (b.notes) pay.notes = `${pay.notes ? `${pay.notes} | ` : ''}Corrected: ${b.notes}`;
      if (pay.status === 'VERIFIED') {
        const ret = state.retailers.find((r) => r.id === pay.retailerId);
        if (ret) {
          const delta = Number((oldAmount - newAmount).toFixed(2));
          ret.currentDue = Math.max(0, Number((ret.currentDue + delta).toFixed(2)));
        }
      }
    } else {
      pushNotif(state, {
        title: `Payment Correction Approval Needed: ${pay.receiptNumber}`,
        message: `${actor.name} requested edit on ${pay.receiptNumber} (₹${pay.amount} → ₹${newAmount})`,
        hindiMessage: `${actor.name} ने रसीद ${pay.receiptNumber} संशोधन की अनुमति मांगी है।`,
        type: 'PAYMENT',
        targetRole: 'ADMIN',
        relatedId: record.id,
      });
    }

    pushAudit(
      state,
      actor,
      'PAYMENT_CORRECTION',
      `Payment Correction ${pay.receiptNumber}`,
      `₹${record.previousAmount} → ₹${newAmount} (${reason}) [${record.status}]`,
      { amount: newAmount, badge: record.status }
    );
    saveState(state);
    res.status(201).json({ paymentCorrection: record, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/payment-corrections/:id/resolve', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const rec = state.paymentCorrections.find((c) => c.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Payment correction record not found.' });
      return;
    }
    if (rec.status !== 'PENDING') {
      res.status(400).json({ error: `Already ${rec.status}.` });
      return;
    }
    const action = req.body?.action === 'REJECT' ? 'REJECT' : 'APPROVE';
    const now = new Date().toISOString();
    rec.status = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    rec.reviewedByName = actor.name;
    rec.reviewedAt = now;

    if (action === 'APPROVE') {
      const pay = state.payments.find((p) => p.id === rec.paymentId);
      if (pay) {
        const oldAmount = pay.amount;
        pay.amount = rec.newAmount;
        pay.mode = rec.newMode as PaymentCollection['mode'];
        if (pay.status === 'VERIFIED') {
          const ret = state.retailers.find((r) => r.id === pay.retailerId);
          if (ret) {
            const delta = Number((oldAmount - rec.newAmount).toFixed(2));
            ret.currentDue = Math.max(0, Number((ret.currentDue + delta).toFixed(2)));
          }
        }
      }
    }
    pushAudit(state, actor, 'PAYMENT_CORRECTION', `Payment Correction ${action}: ${rec.receiptNumber}`, rec.reason);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 6. Biller Callback / Follow-up Action (Preserves Salesman Visit History)
  app.post('/api/followups/:id/biller-action', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER' && state.companySettings.rolePermissions?.billerCanViewSalesmanMonitor === false) {
      res.status(403).json({ error: 'Biller को Salesman फॉलो-अप एक्शन की अनुमति नहीं है।' });
      return;
    }
    const fu = state.followUps.find((f) => f.id === req.params.id);
    if (!fu) {
      res.status(404).json({ error: 'Follow-up not found.' });
      return;
    }
    const actionNote = String(req.body?.billerActionNote || '').trim();
    if (!actionNote) {
      res.status(400).json({ error: 'Biller Callback / Action Note दर्ज करना अनिवार्य है।' });
      return;
    }
    const now = new Date().toISOString();
    fu.billerActionNote = actionNote;
    fu.billerActionBy = actor.name;
    fu.billerActionAt = now;
    if (req.body?.markCompleted) {
      fu.status = 'COMPLETED';
      fu.completionResult = req.body?.completionResult || 'PAYMENT_PROMISED';
      fu.completionNote = actionNote;
      fu.completedAt = now;
    }
    pushNotif(state, {
      title: `Follow-up Action Logged: ${fu.retailerName}`,
      message: `${actor.name} updated follow-up (${actionNote}).`,
      hindiMessage: `${actor.name} ने ${fu.retailerName} के फॉलो-अप पर कॉल अपडेट दर्ज किया।`,
      type: 'ORDER',
      targetRole: 'SALESMAN',
      targetUserId: fu.salesmanId,
      relatedId: fu.id,
    });
    pushAudit(state, actor, 'FOLLOWUP_LOG', `Biller Callback: ${fu.retailerName}`, actionNote);
    saveState(state);
    res.json({ followUp: fu, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // ---------- SCHEMES ----------
  app.post('/api/schemes', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    const newScheme: PromoScheme = { ...req.body, id: `sch-${Date.now()}` };
    state.schemes.unshift(newScheme);
    pushAudit(state, req.authUser!, 'ADMIN_APPROVAL', `Created Scheme: ${newScheme.title}`, newScheme.description);
    saveState(state);
    res.status(201).json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.patch('/api/schemes/:id', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    const sch = state.schemes.find((s) => s.id === req.params.id);
    if (!sch) {
      res.status(404).json({ error: 'Scheme not found.' });
      return;
    }
    Object.assign(sch, req.body);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.delete('/api/schemes/:id', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    state.schemes = state.schemes.filter((s) => s.id !== req.params.id);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  // ---------- PURCHASE, SUPPLIERS, INVENTORY LEDGER, MANUFACTURING, HR ----------
  app.post('/api/suppliers', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    state.suppliers.unshift({ ...req.body, id: `sup-${Date.now()}` });
    saveState(state);
    res.status(201).json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/purchases', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    const body = req.body || {};
    const supplier = state.suppliers.find((s) => s.id === body.supplierId);
    const items = Array.isArray(body.items) ? body.items : [];
    const totalAmount = Number(body.totalAmount || items.reduce((s: number, i: { total: number }) => s + Number(i.total), 0));
    const paidAmount = Number(body.paidAmount || 0);
    const type: 'PURCHASE' | 'PURCHASE_RETURN' = body.type === 'PURCHASE_RETURN' ? 'PURCHASE_RETURN' : 'PURCHASE';
    const purNum = `${type === 'PURCHASE_RETURN' ? 'PRET' : 'PUR'}-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;

    const entry = {
      id: `pur-${Date.now()}`,
      purchaseNumber: purNum,
      supplierId: supplier?.id || '',
      supplierName: supplier?.name || body.supplierName || 'Supplier',
      invoiceNumber: String(body.invoiceNumber || purNum),
      invoiceDate: String(body.invoiceDate || new Date().toISOString().slice(0, 10)),
      items,
      totalAmount,
      paidAmount,
      type,
      createdAt: new Date().toISOString(),
    };
    state.purchases.unshift(entry);
    if (supplier) {
      const balanceDelta = totalAmount - paidAmount;
      supplier.outstandingPayable = Math.max(
        0,
        type === 'PURCHASE' ? supplier.outstandingPayable + balanceDelta : supplier.outstandingPayable - balanceDelta
      );
    }

    for (const it of items) {
      const prod = state.products.find((p) => p.id === it.productId);
      if (prod) {
        const cases = Number(it.cases || 0);
        const delta = type === 'PURCHASE' ? cases : -cases;
        const unitDelta = delta * (prod.casePack || 1);
        if (unitDelta >= 0) {
          prod.stockReceivedUnits = (prod.stockReceivedUnits || 0) + unitDelta;
        } else {
          prod.adjustedUnits = (prod.adjustedUnits || 0) + Math.abs(unitDelta);
        }
        if (type === 'PURCHASE' && Number(it.ratePerCase) > 0 && prod.casePack > 0) {
          prod.purchaseRate = Number((Number(it.ratePerCase) / prod.casePack).toFixed(2));
          prod.lastPurchaseRate = prod.purchaseRate;
        }
        Object.assign(prod, recalcProductStockFields(prod));
        state.stockLedger.unshift({
          id: `sl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          productId: prod.id,
          productName: prod.name,
          changeType: 'PURCHASE',
          deltaCases: delta,
          balanceAfterCases: Number(prod.stockCases ?? 0),
          godown: prod.godownLocation || 'Main Godown',
          referenceId: purNum,
          actorName: req.authUser!.name,
          reason: `${type} (${entry.invoiceNumber})`,
          timestamp: new Date().toISOString(),
        });
      }
    }

    pushAudit(state, req.authUser!, 'PURCHASE_ENTRY', `${purNum} (${entry.supplierName})`, `Total ₹${totalAmount}`, { amount: totalAmount });
    saveState(state);
    res.status(201).json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/inventory/adjust', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    const { productId, deltaCases, changeType, godown, reason } = req.body || {};
    const prod = state.products.find((p) => p.id === productId);
    if (!prod) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const delta = Number(deltaCases || 0);
    const deltaUnits = delta * (prod.casePack || 1);
    if (changeType === 'DAMAGE' && delta < 0) {
      prod.damagedCases = (prod.damagedCases || 0) + Math.abs(delta);
      prod.damagedWastageUnits = (prod.damagedWastageUnits || 0) + Math.abs(deltaUnits);
    } else {
      prod.adjustedUnits = (prod.adjustedUnits || 0) - deltaUnits;
    }
    Object.assign(prod, recalcProductStockFields(prod));
    if (godown && changeType === 'TRANSFER') {
      prod.godownLocation = String(godown);
    }
    state.stockLedger.unshift({
      id: `sl-${Date.now()}`,
      productId: prod.id,
      productName: prod.name,
      changeType: changeType || 'ADJUSTMENT',
      deltaCases: delta,
      balanceAfterCases: Number(prod.stockCases ?? 0),
      godown: prod.godownLocation || 'Main Godown',
      actorName: req.authUser!.name,
      reason: String(reason || 'Manual stock adjustment'),
      timestamp: new Date().toISOString(),
    });
    pushAudit(state, req.authUser!, 'STOCK_ADJUST', `Stock Adjusted: ${prod.name}`, `Delta ${delta} cases (${reason})`);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/manufacturing/materials', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    const { id, deltaQty, name, unit, costPerUnit, minStockQty } = req.body || {};
    if (id) {
      const mat = state.mfgMaterials.find((m) => m.id === id);
      if (mat) {
        mat.stockQty = Math.max(0, mat.stockQty + Number(deltaQty || 0));
      }
    } else {
      state.mfgMaterials.push({
        id: `mat-${Date.now()}`,
        name: String(name),
        unit: unit || 'KG',
        stockQty: Number(deltaQty || 0),
        minStockQty: Number(minStockQty || 100),
        costPerUnit: Number(costPerUnit || 100),
      });
    }
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/manufacturing/batches', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    const b = req.body || {};
    const totalCost =
      Number(b.rawMaterialCost || 0) +
      Number(b.labourCost || 0) +
      Number(b.electricityCost || 0) +
      Number(b.packingCost || 0) +
      Number(b.otherCost || 0);
    const batch = {
      ...b,
      id: `mfg-${Date.now()}`,
      batchNumber: b.batchNumber || `CUP-BATCH-${Math.floor(1100 + Math.random() * 900)}`,
      totalBatchCost: totalCost,
      status: b.status || 'COMPLETED',
    };
    state.mfgBatches.unshift(batch);

    // Deduct paper & bottom roll materials automatically
    const paperMat = state.mfgMaterials.find((m) => m.unit === 'KG');
    if (paperMat && Number(b.paperUsedKg) > 0) {
      paperMat.stockQty = Math.max(0, paperMat.stockQty - Number(b.paperUsedKg));
    }
    const bottomMat = state.mfgMaterials.find((m) => m.unit === 'ROLL');
    if (bottomMat && Number(b.bottomRollUsedKg) > 0) {
      bottomMat.stockQty = Math.max(0, bottomMat.stockQty - Math.ceil(Number(b.bottomRollUsedKg) / 25));
    }
    pushAudit(
      state,
      req.authUser!,
      'MANUFACTURING_ENTRY',
      `Cup Batch ${batch.batchNumber}`,
      `${batch.cupSize} — Produced ${batch.producedCups} cups (${batch.packedCartons} cartons)`,
      { amount: totalCost }
    );
    saveState(state);
    res.status(201).json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/hr/attendance', requireAuth, requirePermission('MONITORING', 'EDIT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const body = req.body || {};
    const staff = state.users.find((u) => u.id === body.userId);
    if (!staff) {
      res.status(404).json({ error: 'Staff member not found.' });
      return;
    }
    const date = String(body.date || new Date().toISOString().slice(0, 10));
    const existing = state.attendance.find((a) => a.userId === staff.id && a.date === date);
    const nowIso = new Date().toISOString();
    const nextStatus = (body.status || 'PRESENT') as AttendanceStatus;

    if (existing) {
      const oldStatus = existing.status;
      if (oldStatus !== nextStatus && !String(body.modificationReason || body.note || '').trim() && !isAdminRole(actor.role)) {
        res.status(400).json({ error: 'Attendance change reason is required when modifying an existing entry.' });
        return;
      }
      existing.status = nextStatus;
      if (body.checkInTime !== undefined) existing.checkInTime = body.checkInTime;
      if (body.checkOutTime !== undefined) existing.checkOutTime = body.checkOutTime;
      if (body.lateMinutes !== undefined) existing.lateMinutes = Math.max(0, Number(body.lateMinutes || 0));
      if (body.earlyLeavingMinutes !== undefined) existing.earlyLeavingMinutes = Math.max(0, Number(body.earlyLeavingMinutes || 0));
      if (body.overtimeMinutes !== undefined) existing.overtimeMinutes = Math.max(0, Number(body.overtimeMinutes || 0));
      if (body.note !== undefined) existing.note = body.note;
      if (body.modificationReason) existing.modificationReason = String(body.modificationReason);
      if (body.correctionStatus) existing.correctionStatus = body.correctionStatus;
      if (body.exceptionApproved !== undefined) existing.exceptionApproved = Boolean(body.exceptionApproved);
      if (body.exceptionNote !== undefined) existing.exceptionNote = String(body.exceptionNote);
      existing.modifiedBy = actor.name;
      existing.modifiedAt = nowIso;
      pushAudit(state, actor, 'ATTENDANCE_UPDATE', `Updated Attendance: ${staff.name} (${date})`, `${oldStatus} → ${nextStatus}`, {
        module: 'MONITORING',
        reason: String(body.modificationReason || body.note || 'Manual attendance update'),
        relatedId: existing.id,
      });
    } else {
      const createdId = `att-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      state.attendance.unshift({
        id: createdId,
        userId: staff.id,
        userName: staff.name,
        role: staff.role,
        date,
        status: nextStatus,
        checkInTime: body.checkInTime || new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        checkOutTime: body.checkOutTime,
        lateMinutes: body.lateMinutes ? Math.max(0, Number(body.lateMinutes)) : 0,
        earlyLeavingMinutes: body.earlyLeavingMinutes ? Math.max(0, Number(body.earlyLeavingMinutes)) : 0,
        overtimeMinutes: body.overtimeMinutes ? Math.max(0, Number(body.overtimeMinutes)) : 0,
        note: body.note,
        modificationReason: body.modificationReason,
        modifiedBy: actor.name,
        modifiedAt: nowIso,
        correctionStatus: body.correctionStatus || 'APPROVED',
        exceptionApproved: Boolean(body.exceptionApproved),
        exceptionNote: body.exceptionNote,
      });
      pushAudit(state, actor, 'ATTENDANCE_UPDATE', `Marked Attendance: ${staff.name} (${date})`, `Status: ${nextStatus}`, {
        module: 'MONITORING',
        relatedId: createdId,
      });
    }
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/hr/attendance/bulk', requireAuth, requirePermission('MONITORING', 'EDIT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const date = String(req.body?.date || new Date().toISOString().slice(0, 10));
    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
    if (entries.length === 0) {
      res.status(400).json({ error: 'At least one staff entry is required for bulk attendance.' });
      return;
    }
    const nowIso = new Date().toISOString();
    let count = 0;
    for (const item of entries) {
      const staff = state.users.find((u) => u.id === item.userId && u.role !== 'RETAILER');
      if (!staff) continue;
      const existing = state.attendance.find((a) => a.userId === staff.id && a.date === date);
      const nextStatus = (item.status || 'PRESENT') as AttendanceStatus;
      if (existing) {
        existing.status = nextStatus;
        if (item.checkInTime !== undefined) existing.checkInTime = item.checkInTime;
        if (item.checkOutTime !== undefined) existing.checkOutTime = item.checkOutTime;
        if (item.lateMinutes !== undefined) existing.lateMinutes = Math.max(0, Number(item.lateMinutes || 0));
        if (item.note !== undefined) existing.note = item.note;
        existing.modificationReason = String(item.modificationReason || 'Bulk sheet update');
        existing.modifiedBy = actor.name;
        existing.modifiedAt = nowIso;
      } else {
        state.attendance.unshift({
          id: `att-${Date.now()}-${count}-${Math.floor(Math.random() * 1000)}`,
          userId: staff.id,
          userName: staff.name,
          role: staff.role,
          date,
          status: nextStatus,
          checkInTime: item.checkInTime || state.attendancePolicy.shiftStartTime,
          checkOutTime: item.checkOutTime,
          lateMinutes: Math.max(0, Number(item.lateMinutes || 0)),
          note: item.note,
          modifiedBy: actor.name,
          modifiedAt: nowIso,
          correctionStatus: 'APPROVED',
        });
      }
      count++;
    }
    pushAudit(state, actor, 'ATTENDANCE_UPDATE', `Bulk Attendance Saved (${date})`, `${count} staff records updated`, { module: 'MONITORING' });
    saveState(state);
    res.json({ updatedCount: count, bootstrap: buildBootstrapForUser(state, actor) });
  });

  function canViewerSeeExpense(state: DbState, viewer: StoredUser, eff: EffectivePermissionSummary, exp: StaffExpenseEntry): boolean {
    if (isAdminRole(viewer.role)) return true;
    if (exp.userId === viewer.id) return true;
    if (viewer.role === 'BILLER') {
      const expApprovalEnabled =
        state.expensePolicySettings?.billerCanApproveSalesmanDelivery !== false &&
        eff.menuAccess?.menus?.BL_EXPENSE_APPROVALS !== false;
      const canApprovePacker =
        expApprovalEnabled &&
        Boolean(state.expensePolicySettings?.packerExpenseEnabled) &&
        state.expensePolicySettings?.billerCanApprovePacker !== false;
      if (!expApprovalEnabled) return false;
      if (exp.role === 'SALESMAN' || exp.role === 'DELIVERY_BOY') return true;
      if (exp.role === 'PACKER' && canApprovePacker) return true;
    }
    return false;
  }

  function createOrSubmitExpenseCore(
    req: AuthedRequest,
    res: Response,
    overrideSaveAs?: 'DRAFT' | 'SUBMIT'
  ) {
    const actor = req.authUser!;
    if (actor.role === 'RETAILER') {
      res.status(403).json({ error: 'Shopkeepers cannot submit employee expenses.' });
      return;
    }
    const state = loadState();
    const eff = req.effectivePermissions!;
    const menuCheck = isMenuAllowedForRequest(
      req,
      {
        SALESMAN: 'SM_EXPENSES',
        DELIVERY_BOY: 'DB_EXPENSES',
        PACKER: 'PK_EXPENSES',
        BILLER: 'BL_EXPENSES',
        ADMIN: 'AD_EXPENSES',
      },
      undefined,
      overrideSaveAs === 'DRAFT' ? 'ADD' : 'SUBMIT'
    );
    if (!menuCheck.allowed) {
      res.status(403).json({ error: `Expense submission permission (${menuCheck.menuKey}) is disabled for your account.` });
      return;
    }
    if (actor.role === 'PACKER' && !state.expensePolicySettings?.packerExpenseEnabled) {
      res.status(403).json({ error: 'Packer expense submission is currently disabled by Admin.' });
      return;
    }

    const b = req.body || {};
    const saveMode: 'DRAFT' | 'SUBMIT' = overrideSaveAs || (b.saveAs === 'DRAFT' ? 'DRAFT' : 'SUBMIT');
    const amount = Number(b.amount || 0);
    const description = String(b.description || '').trim();
    const date = String(b.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const categoryInput = String(b.category || 'FUEL').trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Valid positive expense amount is required.' });
      return;
    }
    if (!description) {
      res.status(400).json({ error: 'Expense description / reason is required.' });
      return;
    }

    const matchedCat = state.expenseCategories.find(
      (c) => c.code === categoryInput || c.id === categoryInput || c.nameEn === categoryInput
    );
    if (matchedCat && !matchedCat.isActive) {
      res.status(400).json({ error: `Expense category "${matchedCat.nameEn}" is currently inactive.` });
      return;
    }

    const receiptPhotoUrl = b.receiptPhotoUrl ? String(b.receiptPhotoUrl) : undefined;
    const attachmentUrl = b.attachmentUrl ? String(b.attachmentUrl) : undefined;
    if (saveMode === 'SUBMIT' && matchedCat?.requireReceipt && !isAdminRole(actor.role) && !receiptPhotoUrl && !attachmentUrl) {
      res.status(400).json({ error: `Receipt / bill upload is mandatory for "${matchedCat.nameEn}".` });
      return;
    }

    if (saveMode === 'SUBMIT' && !isAdminRole(actor.role) && matchedCat && matchedCat.maxLimitPerClaim > 0 && amount > matchedCat.maxLimitPerClaim) {
      res.status(400).json({
        error: `Amount ₹${amount} exceeds maximum limit of ₹${matchedCat.maxLimitPerClaim} for "${matchedCat.nameEn}".`,
      });
      return;
    }

    // Check employee / role daily, weekly, monthly limits
    if (saveMode === 'SUBMIT' && !isAdminRole(actor.role)) {
      const roleLim = state.expensePolicySettings?.roleLimits?.[actor.role];
      const empLim = state.expensePolicySettings?.employeeLimits?.[actor.id];
      const dailyLimit = empLim?.dailyLimit ?? roleLim?.dailyLimit ?? 0;
      const weeklyLimit = empLim?.weeklyLimit ?? roleLim?.weeklyLimit ?? 0;
      const monthlyLimit = empLim?.monthlyLimit ?? roleLim?.monthlyLimit ?? 0;

      const userActiveExpenses = state.staffExpenses.filter(
        (e) => e.userId === actor.id && !['REJECTED', 'DRAFT'].includes(e.status)
      );
      if (dailyLimit > 0) {
        const dayTotal = userActiveExpenses
          .filter((e) => e.date === date)
          .reduce((s, e) => s + (e.amount || 0), 0);
        if (dayTotal + amount > dailyLimit) {
          res.status(400).json({
            error: `Daily expense limit exceeded (Used ₹${dayTotal} + ₹${amount} > Daily Limit ₹${dailyLimit}).`,
          });
          return;
        }
      }
      if (weeklyLimit > 0) {
        const dMs = new Date(date).getTime();
        const weekTotal = userActiveExpenses
          .filter((e) => Math.abs(dMs - new Date(e.date).getTime()) <= 7 * 86400000)
          .reduce((s, e) => s + (e.amount || 0), 0);
        if (weekTotal + amount > weeklyLimit) {
          res.status(400).json({
            error: `Weekly expense limit exceeded (Used ₹${weekTotal} + ₹${amount} > Weekly Limit ₹${weeklyLimit}).`,
          });
          return;
        }
      }
      if (monthlyLimit > 0) {
        const monthPrefix = date.slice(0, 7);
        const monthTotal = userActiveExpenses
          .filter((e) => e.date.startsWith(monthPrefix))
          .reduce((s, e) => s + (e.amount || 0), 0);
        if (monthTotal + amount > monthlyLimit) {
          res.status(400).json({
            error: `Monthly expense limit exceeded (Used ₹${monthTotal} + ₹${amount} > Monthly Limit ₹${monthlyLimit}).`,
          });
          return;
        }
      }
    }

    const isDuplicateWarning = Boolean(
      state.expensePolicySettings?.duplicateCheckEnabled &&
        state.staffExpenses.some(
          (e) =>
            e.userId === actor.id &&
            e.date === date &&
            Number(e.amount) === amount &&
            e.category === (matchedCat?.code || categoryInput) &&
            e.status !== 'REJECTED'
        )
    );

    const nowIso = new Date().toISOString();
    const seq = state.staffExpenses.length + 1;
    const expenseNumber = `EXP-${new Date().getFullYear()}-${String(seq).padStart(4, '0')}`;
    const hasSuperAdmin = state.users.some((u) => u.role === 'SUPER_ADMIN' && u.id !== actor.id && u.status === 'ACTIVE');

    let initialStatus: ExpenseStatus = 'PENDING_APPROVAL';
    let reimbursementStatus: StaffExpenseEntry['reimbursementStatus'] = 'PENDING';
    let approvedAmount: number | undefined;
    let approverId: string | undefined;
    let approverName: string | undefined;
    let approverRole: UserRole | undefined;
    let approvedAt: string | undefined;
    let pendingAmount = 0;

    if (saveMode === 'DRAFT') {
      initialStatus = 'DRAFT';
      reimbursementStatus = 'NOT_REQUIRED';
    } else if (actor.role === 'SUPER_ADMIN') {
      initialStatus = 'APPROVED';
      approvedAmount = amount;
      approverId = actor.id;
      approverName = actor.name;
      approverRole = actor.role;
      approvedAt = nowIso;
      reimbursementStatus = 'NOT_REQUIRED';
    } else if (actor.role === 'ADMIN') {
      if (state.expensePolicySettings?.requireSuperAdminForAdminExpense !== false && hasSuperAdmin && !b.isDirectAdminEntry) {
        initialStatus = 'PENDING_APPROVAL';
        reimbursementStatus = 'PENDING';
      } else {
        initialStatus = 'APPROVED';
        approvedAmount = amount;
        approverId = actor.id;
        approverName = actor.name;
        approverRole = actor.role;
        approvedAt = nowIso;
        reimbursementStatus = b.paidDirectly ? 'PAID' : 'NOT_REQUIRED';
      }
    }

    const isDirectAdminEntry = Boolean(isAdminRole(actor.role) && b.isDirectAdminEntry);
    const newEntry: StaffExpenseEntry = {
      id: `exp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      expenseNumber,
      userId: actor.id,
      employeeId: actor.employeeId,
      userName: actor.name,
      role: actor.role,
      date,
      category: matchedCat?.code || categoryInput,
      categoryLabel: matchedCat?.nameEn || categoryInput,
      subCategory: b.subCategory ? String(b.subCategory) : undefined,
      kmDriven: b.kmDriven ? Number(b.kmDriven) : undefined,
      fuelLitres: b.fuelLitres ? Number(b.fuelLitres) : undefined,
      fuelRatePerLitre: b.fuelRatePerLitre ? Number(b.fuelRatePerLitre) : undefined,
      vehicleNumber: b.vehicleNumber ? String(b.vehicleNumber).trim().toUpperCase() : actor.assignedVehicle,
      routeOrShopName: b.routeOrShopName ? String(b.routeOrShopName).trim() : undefined,
      deliveryOrderRef: b.deliveryOrderRef ? String(b.deliveryOrderRef).trim() : undefined,
      paidTo: b.paidTo ? String(b.paidTo).trim() : undefined,
      paymentMode: b.paymentMode ? String(b.paymentMode) : undefined,
      referenceNumber: b.referenceNumber ? String(b.referenceNumber).trim() : undefined,
      receiptPhotoUrl,
      attachmentUrl,
      notes: b.notes ? String(b.notes).trim() : undefined,
      deviceInfo: String(req.headers['user-agent'] || 'ERP Web Client').slice(0, 140),
      ipAddress: String(req.ip || '127.0.0.1'),
      amount,
      description,
      status: initialStatus,
      submittedAt: saveMode === 'SUBMIT' ? nowIso : undefined,
      approvedAmount,
      approverId,
      approverName,
      approverRole,
      approvedAt,
      reimbursementStatus,
      paidAmount: b.paidDirectly && initialStatus === 'APPROVED' ? amount : 0,
      pendingAmount,
      isDuplicateWarning,
      isDirectAdminEntry,
      auditTrail: [
        {
          id: `ea-${Date.now()}`,
          timestamp: nowIso,
          actorId: actor.id,
          actorEmployeeId: actor.employeeId,
          actorName: actor.name,
          actorRole: actor.role,
          action: saveMode === 'DRAFT' ? 'DRAFT_SAVED' : 'SUBMITTED',
          newStatus: initialStatus,
          amount,
          remarks: isDuplicateWarning ? 'Duplicate claim warning flagged on submission.' : b.notes,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.staffExpenses.unshift(newEntry);

    if (saveMode === 'SUBMIT' && initialStatus === 'PENDING_APPROVAL') {
      if (actor.role === 'ADMIN') {
        pushNotif(state, {
          title: 'Admin Expense Review Pending',
          message: `${actor.name} (${actor.employeeId || 'ADMIN'}) submitted ${expenseNumber} for ₹${amount} (${newEntry.categoryLabel}).`,
          hindiMessage: `एडमिन खर्च अनुमोदन: ${actor.name} ने ₹${amount} का खर्च ${expenseNumber} सबमिट किया है।`,
          type: 'EXPENSE',
          targetRole: 'SUPER_ADMIN',
          relatedId: newEntry.id,
        });
      } else if (actor.role === 'BILLER') {
        pushNotif(state, {
          title: 'Biller Expense Approval Pending',
          message: `Biller ${actor.name} submitted ${expenseNumber} for ₹${amount} (${newEntry.categoryLabel}).`,
          hindiMessage: `बिलर खर्च लंबित: ${actor.name} ने ₹${amount} का खर्च ${expenseNumber} सबमिट किया है।`,
          type: 'EXPENSE',
          targetRole: 'ADMIN',
          relatedId: newEntry.id,
        });
        pushNotif(state, {
          title: 'Biller Expense Approval Pending',
          message: `Biller ${actor.name} submitted ${expenseNumber} for ₹${amount}.`,
          hindiMessage: `बिलर ${actor.name} का ₹${amount} खर्च अनुमोदन के लिए लंबित है।`,
          type: 'EXPENSE',
          targetRole: 'SUPER_ADMIN',
          relatedId: newEntry.id,
        });
      } else {
        pushNotif(state, {
          title: 'New Employee Expense Submitted',
          message: `${actor.name} (${actor.role}) submitted ${expenseNumber} for ₹${amount} (${newEntry.categoryLabel}).`,
          hindiMessage: `नया कर्मचारी खर्च: ${actor.name} ने ₹${amount} का खर्च ${expenseNumber} भेजा है।`,
          type: 'EXPENSE',
          targetRole: 'BILLER',
          relatedId: newEntry.id,
        });
        pushNotif(state, {
          title: 'Employee Expense Approval Pending',
          message: `${actor.name} (${actor.role}) submitted ${expenseNumber} for ₹${amount}.`,
          hindiMessage: `${actor.name} ने ₹${amount} का खर्च ${expenseNumber} सबमिट किया है।`,
          type: 'EXPENSE',
          targetRole: 'ADMIN',
          relatedId: newEntry.id,
        });
      }
      pushNotif(state, {
        title: 'Expense Submitted for Approval',
        message: `Your expense ${expenseNumber} (₹${amount}) is pending approval.`,
        hindiMessage: `आपका खर्च ${expenseNumber} (₹${amount}) अनुमोदन के लिए लंबित है।`,
        type: 'EXPENSE',
        targetUserId: actor.id,
        relatedId: newEntry.id,
      });
    }

    pushAudit(
      state,
      actor,
      'EXPENSE_SUBMIT',
      `${expenseNumber} · ₹${amount} (${newEntry.categoryLabel})`,
      `${actor.name} (${actor.employeeId || actor.role}) ${saveMode === 'DRAFT' ? 'saved draft' : 'submitted'} expense: ${description}`,
      { amount, relatedId: newEntry.id, module: 'FINANCE' }
    );
    saveState(state);
    res.status(201).json({
      expense: newEntry,
      duplicateWarning: isDuplicateWarning,
      bootstrap: buildBootstrapForUser(state, actor),
    });
  }

  function resolveExpenseCore(req: AuthedRequest, res: Response) {
    const actor = req.authUser!;
    const state = loadState();
    const exp = state.staffExpenses.find((e) => e.id === req.params.id);
    if (!exp) {
      res.status(404).json({ error: 'Expense record not found.' });
      return;
    }

    // 1. Strict Self-Approval Prohibition
    if (exp.userId === actor.id) {
      res.status(403).json({
        error: 'Self-approval is strictly prohibited. Employees, Billers, and Admins cannot approve or reject their own expenses.',
      });
      return;
    }

    // 2. Role Hierarchy & Permission Validation
    if (!isAdminRole(actor.role) && actor.role !== 'BILLER') {
      res.status(403).json({ error: `Role ${actor.role} is not authorized to approve or reject expenses.` });
      return;
    }

    const eff = req.effectivePermissions!;
    const b = req.body || {};
    const rawAction = String(b.action || b.status || '').toUpperCase();
    const normalizedAction: 'APPROVE' | 'PARTIAL_APPROVE' | 'REJECT' | 'REQUEST_REVISION' | null =
      rawAction === 'APPROVED' || rawAction === 'APPROVE'
        ? 'APPROVE'
        : rawAction === 'PARTIAL_APPROVE' || rawAction === 'PARTIALLY_APPROVED'
        ? 'PARTIAL_APPROVE'
        : rawAction === 'REJECTED' || rawAction === 'REJECT'
        ? 'REJECT'
        : rawAction === 'REQUEST_REVISION' || rawAction === 'REVISION_REQUIRED'
        ? 'REQUEST_REVISION'
        : null;

    if (!normalizedAction) {
      res.status(400).json({ error: 'Valid action (APPROVE, PARTIAL_APPROVE, REJECT, REQUEST_REVISION) is required.' });
      return;
    }

    if (actor.role === 'BILLER') {
      const approvalMenuOk =
        eff.menuAccess?.menus?.BL_EXPENSE_APPROVALS !== false &&
        eff.menuAccess?.actions?.BL_EXPENSE_APPROVALS?.[normalizedAction === 'REJECT' ? 'REJECT' : 'APPROVE'] !== false;
      if (!approvalMenuOk || state.expensePolicySettings?.billerCanApproveSalesmanDelivery === false) {
        res.status(403).json({ error: 'Expense approval permission for Biller is currently disabled by Admin.' });
        return;
      }
      if (exp.role === 'BILLER' || exp.role === 'ADMIN' || exp.role === 'SUPER_ADMIN') {
        res.status(403).json({
          error: `Hierarchy violation: Biller cannot approve or reject ${exp.role} expenses. Must be reviewed by Admin / Super Admin.`,
        });
        return;
      }
      if (exp.role === 'PACKER' && state.expensePolicySettings?.billerCanApprovePacker === false) {
        res.status(403).json({ error: 'Biller is not configured to approve Packer expenses.' });
        return;
      }
    } else if (actor.role === 'ADMIN') {
      if (
        (exp.role === 'ADMIN' || exp.role === 'SUPER_ADMIN') &&
        state.expensePolicySettings?.requireSuperAdminForAdminExpense !== false
      ) {
        res.status(403).json({
          error: 'Hierarchy violation: Admin expenses must be reviewed and approved by Super Admin.',
        });
        return;
      }
    }

    if (!['PENDING', 'SUBMITTED', 'PENDING_APPROVAL', 'REVISION_REQUIRED'].includes(exp.status)) {
      res.status(400).json({
        error: `Expense is already "${exp.status}". Use Correction Request to revise finalized records.`,
      });
      return;
    }

    const remarks = String(b.remarks || b.reason || b.rejectionReason || '').trim();
    if ((normalizedAction === 'REJECT' || normalizedAction === 'REQUEST_REVISION') && !remarks) {
      res.status(400).json({ error: 'Reason / remarks is mandatory when rejecting or requesting revision.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const oldStatus = exp.status;

    if (normalizedAction === 'REJECT') {
      exp.status = 'REJECTED';
      exp.rejectionReason = remarks;
      exp.approvalRemarks = remarks;
      exp.approvedAmount = 0;
      exp.reimbursementStatus = 'NOT_REQUIRED';
      exp.pendingAmount = 0;
      exp.approverId = actor.id;
      exp.approverEmployeeId = actor.employeeId;
      exp.approverName = actor.name;
      exp.approverRole = actor.role;
      exp.approvedAt = nowIso;
    } else if (normalizedAction === 'REQUEST_REVISION') {
      exp.status = 'REVISION_REQUIRED';
      exp.revisionNote = remarks;
      exp.approvalRemarks = remarks;
      exp.approverId = actor.id;
      exp.approverEmployeeId = actor.employeeId;
      exp.approverName = actor.name;
      exp.approverRole = actor.role;
    } else {
      const appAmt =
        b.approvedAmount !== undefined && b.approvedAmount !== ''
          ? Number(b.approvedAmount)
          : exp.amount;
      if (!Number.isFinite(appAmt) || appAmt <= 0 || appAmt > exp.amount) {
        res.status(400).json({ error: `Approved amount must be between ₹1 and ₹${exp.amount}.` });
        return;
      }
      if (appAmt < exp.amount && state.expensePolicySettings?.allowPartialApproval === false) {
        res.status(400).json({ error: 'Partial approval is disabled by Admin policy.' });
        return;
      }
      exp.approvedAmount = appAmt;
      exp.status = appAmt < exp.amount || normalizedAction === 'PARTIAL_APPROVE' ? 'PARTIALLY_APPROVED' : 'APPROVED';
      exp.approvalRemarks = remarks || 'Approved';
      exp.approverId = actor.id;
      exp.approverEmployeeId = actor.employeeId;
      exp.approverName = actor.name;
      exp.approverRole = actor.role;
      exp.approvedAt = nowIso;
      // Crucial separation: Approval != Payment! Move reimbursementStatus to PENDING
      const paidSoFar = Number(exp.paidAmount || 0);
      exp.reimbursementStatus = paidSoFar >= appAmt ? 'PAID' : 'PENDING';
      exp.pendingAmount = Math.max(0, Number((appAmt - paidSoFar).toFixed(2)));
    }
    exp.updatedAt = nowIso;
    exp.auditTrail = [
      ...(exp.auditTrail || []),
      {
        id: `ea-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: nowIso,
        actorId: actor.id,
        actorEmployeeId: actor.employeeId,
        actorName: actor.name,
        actorRole: actor.role,
        action: normalizedAction,
        oldStatus,
        newStatus: exp.status,
        amount: exp.approvedAmount,
        remarks,
      },
    ];

    pushNotif(state, {
      title:
        normalizedAction === 'REJECT'
          ? 'Expense Rejected'
          : normalizedAction === 'REQUEST_REVISION'
          ? 'Expense Revision Requested'
          : 'Expense Approved',
      message:
        normalizedAction === 'REJECT'
          ? `Your expense ${exp.expenseNumber || exp.id} (₹${exp.amount}) was rejected by ${actor.name}: ${remarks}`
          : normalizedAction === 'REQUEST_REVISION'
          ? `Revision requested for ${exp.expenseNumber || exp.id} by ${actor.name}: ${remarks}`
          : `Your ${exp.categoryLabel || exp.category} expense ${exp.expenseNumber || exp.id} was approved for ₹${exp.approvedAmount} by ${actor.name}. Reimbursement pending.`,
      hindiMessage:
        normalizedAction === 'REJECT'
          ? `आपका खर्च ${exp.expenseNumber || exp.id} (₹${exp.amount}) अस्वीकृत किया गया। कारण: ${remarks}`
          : normalizedAction === 'REQUEST_REVISION'
          ? `खर्च ${exp.expenseNumber || exp.id} में सुधार आवश्यक है: ${remarks}`
          : `आपका ₹${exp.approvedAmount} का खर्च (${exp.expenseNumber || exp.id}) ${actor.name} द्वारा स्वीकृत हो गया है। भुगतान लंबित है।`,
      type: 'EXPENSE',
      targetUserId: exp.userId,
      relatedId: exp.id,
    });

    pushAudit(
      state,
      actor,
      'EXPENSE_APPROVAL',
      `${exp.expenseNumber || exp.id} -> ${exp.status}`,
      `${actor.name} (${actor.employeeId || actor.role}) ${normalizedAction} ${exp.userName}'s expense ₹${exp.amount}${exp.approvedAmount !== undefined ? ` (Approved: ₹${exp.approvedAmount})` : ''}${remarks ? ` · ${remarks}` : ''}`,
      { amount: exp.approvedAmount ?? exp.amount, oldValue: oldStatus, newValue: exp.status, reason: remarks, relatedId: exp.id, module: 'FINANCE' }
    );

    if (normalizedAction === 'APPROVE' || normalizedAction === 'PARTIAL_APPROVE') {
      syncApprovedCashExpenseToDayBook(exp, actor);
    }

    saveState(state);
    res.json({ expense: exp, bootstrap: buildBootstrapForUser(state, actor) });
  }

  // Backward-compatible HR expense aliases & full operational Expense endpoints
  app.get('/api/expenses', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (actor.role === 'RETAILER') {
      res.status(403).json({ error: 'Access denied: Shopkeepers cannot access employee expense modules.' });
      return;
    }
    const state = loadState();
    const eff = req.effectivePermissions!;
    const list = state.staffExpenses.filter((e) => canViewerSeeExpense(state, actor, eff, e));
    res.json({ expenses: list });
  });

  app.get('/api/expenses/:id', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (actor.role === 'RETAILER') {
      res.status(403).json({ error: 'Access denied: Shopkeepers cannot access employee expense records.' });
      return;
    }
    const state = loadState();
    const eff = req.effectivePermissions!;
    const exp = state.staffExpenses.find((e) => e.id === req.params.id);
    if (!exp) {
      res.status(404).json({ error: 'Expense record not found.' });
      return;
    }
    if (!canViewerSeeExpense(state, actor, eff, exp)) {
      res.status(403).json({ error: 'Access denied: You are not authorized to view another employee private expense.' });
      return;
    }
    res.json({ expense: exp });
  });

  app.post('/api/hr/expenses', requireAuth, (req: AuthedRequest, res) => {
    createOrSubmitExpenseCore(req, res);
  });

  app.post('/api/expenses', requireAuth, (req: AuthedRequest, res) => {
    createOrSubmitExpenseCore(req, res);
  });

  app.post('/api/expenses/:id/submit', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const exp = state.staffExpenses.find((e) => e.id === req.params.id);
    if (!exp) {
      res.status(404).json({ error: 'Expense not found.' });
      return;
    }
    if (exp.userId !== actor.id && !isAdminRole(actor.role)) {
      res.status(403).json({ error: 'You can only submit your own expense.' });
      return;
    }
    if (exp.status !== 'DRAFT' && exp.status !== 'REVISION_REQUIRED') {
      res.status(400).json({ error: `Cannot submit expense in status "${exp.status}".` });
      return;
    }
    const b = req.body || {};
    if (b.amount !== undefined) exp.amount = Number(b.amount);
    if (b.description !== undefined) exp.description = String(b.description).trim();
    if (b.receiptPhotoUrl !== undefined) exp.receiptPhotoUrl = b.receiptPhotoUrl;
    if (b.notes !== undefined) exp.notes = String(b.notes).trim();
    const nowIso = new Date().toISOString();
    const oldStatus = exp.status;
    exp.status = actor.role === 'SUPER_ADMIN' ? 'APPROVED' : 'PENDING_APPROVAL';
    exp.submittedAt = nowIso;
    exp.reimbursementStatus = actor.role === 'SUPER_ADMIN' ? 'NOT_REQUIRED' : 'PENDING';
    exp.updatedAt = nowIso;
    exp.auditTrail = [
      ...(exp.auditTrail || []),
      {
        id: `ea-${Date.now()}`,
        timestamp: nowIso,
        actorId: actor.id,
        actorEmployeeId: actor.employeeId,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'RESUBMITTED',
        oldStatus,
        newStatus: exp.status,
        amount: exp.amount,
      },
    ];
    pushAudit(state, actor, 'EXPENSE_SUBMIT', `${exp.expenseNumber || exp.id} Submitted`, `Resubmitted ₹${exp.amount}`, { amount: exp.amount, relatedId: exp.id, module: 'FINANCE' });
    saveState(state);
    res.json({ expense: exp, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/expenses/:id', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const exp = state.staffExpenses.find((e) => e.id === req.params.id);
    if (!exp) {
      res.status(404).json({ error: 'Expense not found.' });
      return;
    }
    if (!isAdminRole(actor.role)) {
      if (exp.userId !== actor.id) {
        res.status(403).json({ error: 'Access denied.' });
        return;
      }
      if (!['DRAFT', 'REVISION_REQUIRED'].includes(exp.status)) {
        res.status(403).json({
          error: 'Submitted or approved expenses cannot be modified directly. Submit a Correction Request instead.',
        });
        return;
      }
    } else if (!String(req.body?.reason || '').trim() && !['DRAFT', 'PENDING', 'PENDING_APPROVAL'].includes(exp.status)) {
      res.status(400).json({ error: 'Audit reason is required when Admin edits an approved or paid expense.' });
      return;
    }
    const b = req.body || {};
    const oldVal = `₹${exp.amount} · ${exp.category} · ${exp.description}`;
    if (b.amount !== undefined && Number(b.amount) > 0) exp.amount = Number(b.amount);
    if (b.description !== undefined) exp.description = String(b.description).trim();
    if (b.category !== undefined) exp.category = String(b.category);
    if (b.categoryLabel !== undefined) exp.categoryLabel = String(b.categoryLabel);
    if (b.vehicleNumber !== undefined) exp.vehicleNumber = String(b.vehicleNumber).toUpperCase();
    if (b.kmDriven !== undefined) exp.kmDriven = Number(b.kmDriven);
    if (b.fuelLitres !== undefined) exp.fuelLitres = Number(b.fuelLitres);
    if (b.fuelRatePerLitre !== undefined) exp.fuelRatePerLitre = Number(b.fuelRatePerLitre);
    if (b.receiptPhotoUrl !== undefined) exp.receiptPhotoUrl = b.receiptPhotoUrl;
    if (b.notes !== undefined) exp.notes = String(b.notes);
    exp.updatedAt = new Date().toISOString();
    exp.auditTrail = [
      ...(exp.auditTrail || []),
      {
        id: `ea-${Date.now()}`,
        timestamp: exp.updatedAt,
        actorId: actor.id,
        actorEmployeeId: actor.employeeId,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'EDITED',
        remarks: b.reason || 'Updated record',
        amount: exp.amount,
      },
    ];
    pushAudit(state, actor, 'EXPENSE_CORRECTION', `Edited ${exp.expenseNumber || exp.id}`, `${oldVal} -> ₹${exp.amount}`, { relatedId: exp.id, reason: b.reason, module: 'FINANCE' });
    saveState(state);
    res.json({ expense: exp, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.delete('/api/expenses/:id', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const idx = state.staffExpenses.findIndex((e) => e.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Expense not found.' });
      return;
    }
    const exp = state.staffExpenses[idx];
    if (!isAdminRole(actor.role)) {
      if (exp.userId !== actor.id || exp.status !== 'DRAFT') {
        res.status(403).json({
          error: 'Only draft expenses owned by you can be deleted. Submitted/approved records are locked.',
        });
        return;
      }
    } else if (['APPROVED', 'PARTIALLY_APPROVED', 'PAID', 'CLOSED'].includes(exp.status)) {
      res.status(403).json({
        error: 'Approved or reimbursed expenses cannot be deleted silently. Use Correction Request / Rejection audit process.',
      });
      return;
    }
    state.staffExpenses.splice(idx, 1);
    pushAudit(state, actor, 'EXPENSE_CORRECTION', `Deleted ${exp.expenseNumber || exp.id}`, `Deleted draft/unapproved expense ₹${exp.amount}`, { relatedId: exp.id, module: 'FINANCE' });
    saveState(state);
    res.json({ success: true, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/hr/expenses/:id', requireAuth, (req: AuthedRequest, res) => {
    resolveExpenseCore(req, res);
  });

  app.post('/api/expenses/:id/resolve', requireAuth, (req: AuthedRequest, res) => {
    resolveExpenseCore(req, res);
  });

  app.post('/api/expenses/:id/reimburse', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const exp = state.staffExpenses.find((e) => e.id === req.params.id);
    if (!exp) {
      res.status(404).json({ error: 'Expense record not found.' });
      return;
    }
    if (!isAdminRole(actor.role) && actor.role !== 'BILLER') {
      res.status(403).json({ error: 'Only Admin, Super Admin, or authorized Biller can record reimbursements.' });
      return;
    }
    if (actor.role === 'BILLER' && state.expensePolicySettings?.billerCanRecordReimbursement === false) {
      res.status(403).json({ error: 'Reimbursement recording is restricted to Admin by policy.' });
      return;
    }
    if (exp.userId === actor.id && !isAdminRole(actor.role)) {
      res.status(403).json({ error: 'Self-reimbursement recording is not allowed for employees/billers.' });
      return;
    }
    if (!['APPROVED', 'PARTIALLY_APPROVED', 'REIMBURSEMENT_PENDING', 'PAID'].includes(exp.status)) {
      res.status(400).json({ error: 'Expense must be Approved before recording reimbursement payment.' });
      return;
    }
    const maxPayable = exp.pendingAmount ?? Math.max(0, (exp.approvedAmount ?? exp.amount) - (exp.paidAmount || 0));
    const payAmt = Number(req.body?.paidAmount ?? maxPayable);
    if (!Number.isFinite(payAmt) || payAmt <= 0 || payAmt > maxPayable) {
      res.status(400).json({ error: `Reimbursement payment must be between ₹1 and pending ₹${maxPayable}.` });
      return;
    }

    const nowIso = new Date().toISOString();
    const newPaid = Number(((exp.paidAmount || 0) + payAmt).toFixed(2));
    const approvedTotal = exp.approvedAmount ?? exp.amount;
    const newPending = Math.max(0, Number((approvedTotal - newPaid).toFixed(2)));
    const mode = String(req.body?.paymentMode || 'CASH');
    const ref = req.body?.paymentReference ? String(req.body.paymentReference).trim() : undefined;
    const payDate = String(req.body?.paymentDate || nowIso.slice(0, 10)).slice(0, 10);
    const remarks = req.body?.remarks ? String(req.body.remarks).trim() : undefined;

    exp.paidAmount = newPaid;
    exp.pendingAmount = newPending;
    exp.reimbursementMode = mode;
    exp.reimbursementRef = ref;
    exp.reimbursementDate = payDate;
    exp.reimbursementRemarks = remarks;
    exp.reimbursedById = actor.id;
    exp.reimbursedByName = actor.name;
    exp.reimbursementStatus = newPending <= 0 ? (req.body?.closeExpense ? 'CLOSED' : 'PAID') : 'PARTIAL';
    exp.status = newPending <= 0 ? (req.body?.closeExpense ? 'CLOSED' : 'PAID') : 'REIMBURSEMENT_PENDING';
    exp.updatedAt = nowIso;
    exp.auditTrail = [
      ...(exp.auditTrail || []),
      {
        id: `ea-${Date.now()}`,
        timestamp: nowIso,
        actorId: actor.id,
        actorEmployeeId: actor.employeeId,
        actorName: actor.name,
        actorRole: actor.role,
        action: 'REIMBURSEMENT_RECORDED',
        newStatus: exp.status,
        amount: payAmt,
        remarks: `${mode}${ref ? ` (${ref})` : ''}${remarks ? ` · ${remarks}` : ''}`,
      },
    ];

    pushNotif(state, {
      title: 'Expense Reimbursement Paid',
      message: `₹${payAmt} reimbursed for ${exp.expenseNumber || exp.id} via ${mode} on ${payDate}. Pending: ₹${newPending}.`,
      hindiMessage: `${exp.expenseNumber || exp.id} के विरुद्ध ₹${payAmt} का भुगतान (${mode}) दर्ज हो गया है। शेष: ₹${newPending}।`,
      type: 'EXPENSE',
      targetUserId: exp.userId,
      relatedId: exp.id,
    });
    pushAudit(
      state,
      actor,
      'EXPENSE_REIMBURSE',
      `${exp.expenseNumber || exp.id} Reimbursed ₹${payAmt}`,
      `${actor.name} paid ₹${payAmt} (${mode}) to ${exp.userName} · Pending ₹${newPending}`,
      { amount: payAmt, relatedId: exp.id, module: 'FINANCE' }
    );
    if (mode.toUpperCase() === 'CASH') {
      syncApprovedCashExpenseToDayBook(exp, actor);
    }
    saveState(state);
    res.json({ expense: exp, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/expenses/:id/correction-request', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const exp = state.staffExpenses.find((e) => e.id === req.params.id);
    if (!exp) {
      res.status(404).json({ error: 'Expense not found.' });
      return;
    }
    if (exp.userId !== actor.id && !isAdminRole(actor.role)) {
      res.status(403).json({ error: 'You can only request corrections for your own expense.' });
      return;
    }
    const reason = String(req.body?.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'Reason for correction request is required.' });
      return;
    }
    const corr: ExpenseCorrectionRequest = {
      id: `ecorr-${Date.now()}`,
      expenseId: exp.id,
      expenseNumber: exp.expenseNumber,
      requestedById: actor.id,
      requestedByName: actor.name,
      requestedByRole: actor.role,
      reason,
      requestedAmount: req.body?.requestedAmount ? Number(req.body.requestedAmount) : undefined,
      requestedDescription: req.body?.requestedDescription ? String(req.body.requestedDescription).trim() : undefined,
      requestedCategory: req.body?.requestedCategory ? String(req.body.requestedCategory) : undefined,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };
    state.expenseCorrectionRequests.unshift(corr);
    pushNotif(state, {
      title: 'Expense Correction Request',
      message: `${actor.name} requested correction on ${exp.expenseNumber || exp.id}: ${reason}`,
      hindiMessage: `खर्च सुधार अनुरोध: ${actor.name} ने ${exp.expenseNumber || exp.id} में संशोधन मांगा है।`,
      type: 'EXPENSE',
      targetRole: actor.role === 'BILLER' ? 'ADMIN' : 'BILLER',
      relatedId: corr.id,
    });
    pushAudit(state, actor, 'EXPENSE_CORRECTION', `Correction Requested (${exp.expenseNumber || exp.id})`, reason, { relatedId: exp.id, module: 'FINANCE' });
    saveState(state);
    res.status(201).json({ correctionRequest: corr, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/expense-corrections/:id/resolve', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (!isAdminRole(actor.role) && actor.role !== 'BILLER') {
      res.status(403).json({ error: 'Only Biller or Admin can resolve expense correction requests.' });
      return;
    }
    const state = loadState();
    const corr = state.expenseCorrectionRequests.find((c) => c.id === req.params.id);
    if (!corr) {
      res.status(404).json({ error: 'Correction request not found.' });
      return;
    }
    if (corr.requestedById === actor.id) {
      res.status(403).json({ error: 'Self-approval of correction request is prohibited.' });
      return;
    }
    if (actor.role === 'BILLER' && (corr.requestedByRole === 'BILLER' || isAdminRole(corr.requestedByRole))) {
      res.status(403).json({ error: 'Biller cannot resolve Biller or Admin correction requests.' });
      return;
    }
    const action = req.body?.action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    const remarks = String(req.body?.remarks || '').trim();
    const nowIso = new Date().toISOString();
    corr.status = action;
    corr.reviewedById = actor.id;
    corr.reviewedByName = actor.name;
    corr.reviewRemarks = remarks;
    corr.reviewedAt = nowIso;

    if (action === 'APPROVED') {
      const exp = state.staffExpenses.find((e) => e.id === corr.expenseId);
      if (exp) {
        if (corr.requestedAmount && corr.requestedAmount > 0) exp.amount = corr.requestedAmount;
        if (corr.requestedDescription) exp.description = corr.requestedDescription;
        if (corr.requestedCategory) exp.category = corr.requestedCategory;
        exp.status = 'REVISION_REQUIRED';
        exp.revisionNote = `Correction approved by ${actor.name}${remarks ? `: ${remarks}` : ''}. Resubmit when ready.`;
        exp.updatedAt = nowIso;
        exp.auditTrail = [
          ...(exp.auditTrail || []),
          {
            id: `ea-${Date.now()}`,
            timestamp: nowIso,
            actorId: actor.id,
            actorName: actor.name,
            actorRole: actor.role,
            action: 'CORRECTION_APPROVED',
            newStatus: 'REVISION_REQUIRED',
            remarks,
          },
        ];
      }
    }
    pushNotif(state, {
      title: `Expense Correction ${action}`,
      message: `Your correction request for ${corr.expenseNumber || corr.expenseId} was ${action.toLowerCase()} by ${actor.name}.`,
      hindiMessage: `आपका खर्च सुधार अनुरोध ${action === 'APPROVED' ? 'स्वीकृत' : 'अस्वीकृत'} किया गया।`,
      type: 'EXPENSE',
      targetUserId: corr.requestedById,
      relatedId: corr.id,
    });
    pushAudit(state, actor, 'EXPENSE_CORRECTION', `Correction ${action} (${corr.expenseNumber || corr.expenseId})`, remarks || action, { relatedId: corr.expenseId, module: 'FINANCE' });
    saveState(state);
    res.json({ correctionRequest: corr, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.put('/api/admin/expense-categories', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const cats = Array.isArray(req.body?.categories) ? (req.body.categories as ExpenseCategoryConfig[]) : null;
    if (cats) {
      state.expenseCategories = cats;
    } else if (req.body?.category) {
      const incoming = req.body.category as ExpenseCategoryConfig;
      const idx = state.expenseCategories.findIndex((c) => c.id === incoming.id || c.code === incoming.code);
      if (idx >= 0) state.expenseCategories[idx] = { ...state.expenseCategories[idx], ...incoming };
      else state.expenseCategories.push({ ...incoming, id: incoming.id || `ec-${Date.now()}` });
    } else {
      res.status(400).json({ error: 'Provide categories array or single category object.' });
      return;
    }
    pushAudit(state, actor, 'EXPENSE_CONFIG', 'Expense Categories Updated', `Updated by ${actor.name}`, { module: 'SETTINGS' });
    saveState(state);
    res.json({ expenseCategories: state.expenseCategories, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.put('/api/admin/expense-settings', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    if (
      (b.requireSuperAdminForAdminExpense !== undefined || b.billerCanApproveSalesmanDelivery !== undefined) &&
      actor.role !== 'SUPER_ADMIN' &&
      b.superAdminOnlyHierarchyChange
    ) {
      res.status(403).json({ error: 'Only Super Admin can change global approval hierarchy rules.' });
      return;
    }
    state.expensePolicySettings = {
      ...state.expensePolicySettings,
      ...b,
      roleLimits: {
        ...state.expensePolicySettings.roleLimits,
        ...(b.roleLimits || {}),
      },
      employeeLimits: {
        ...state.expensePolicySettings.employeeLimits,
        ...(b.employeeLimits || {}),
      },
      updatedAt: new Date().toISOString(),
      updatedBy: actor.name,
    };
    pushAudit(state, actor, 'EXPENSE_CONFIG', 'Expense Policy & Limits Updated', `Packer Expense: ${state.expensePolicySettings.packerExpenseEnabled}, Biller Approval: ${state.expensePolicySettings.billerCanApproveSalesmanDelivery}`, { module: 'SETTINGS' });
    saveState(state);
    res.json({ expensePolicySettings: state.expensePolicySettings, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.get('/api/admin/menu-permissions', requireAuth, requireRoles('ADMIN'), (_req: AuthedRequest, res) => {
    const state = loadState();
    res.json({
      menuPermissionSettings: state.menuPermissionSettings,
      registry: ROLE_MENU_REGISTRY,
    });
  });

  app.put('/api/admin/menu-permissions', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const targetType = b.targetType === 'USER' ? 'USER' : 'ROLE';
    const targetId = String(b.targetId || '').trim();
    const action = b.action === 'RESET_TO_DEFAULT' ? 'RESET_TO_DEFAULT' : 'SAVE';
    const reason = String(b.reason || 'Admin Menu Permission Configuration').trim();
    const map = b.menuMap || {};
    if (!targetId) {
      res.status(400).json({ error: 'targetId (role key or user id) is required.' });
      return;
    }
    if (targetType === 'ROLE' && targetId === 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Super Admin menus cannot be restricted.' });
      return;
    }
    if (targetType === 'ROLE' && targetId === 'ADMIN' && actor.role !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Only Super Admin can modify Admin role menus.' });
      return;
    }

    let prevSummary = 'Role Default';
    let nextSummary = 'Updated';

    if (targetType === 'USER') {
      const targetUser = state.users.find((u) => u.id === targetId);
      if (!targetUser) {
        res.status(404).json({ error: 'Target employee not found.' });
        return;
      }
      if (targetUser.role === 'SUPER_ADMIN' || (targetUser.role === 'ADMIN' && actor.role !== 'SUPER_ADMIN')) {
        res.status(403).json({ error: 'Only Super Admin can modify Admin employee permissions.' });
        return;
      }
      const existingOverride = state.menuPermissionSettings.userOverrides[targetId];
      prevSummary = existingOverride ? `${Object.keys(existingOverride).length} custom menu overrides` : 'Inherited from Role Default';

      if (action === 'RESET_TO_DEFAULT') {
        delete state.menuPermissionSettings.userOverrides[targetId];
        if (targetUser.permissionProfile) {
          delete targetUser.permissionProfile.menuPermissions;
          targetUser.permissionProfile.updatedAt = new Date().toISOString();
          targetUser.permissionProfile.updatedBy = actor.name;
        }
        nextSummary = `Reset to ${targetUser.role} Role Default`;
      } else {
        state.menuPermissionSettings.userOverrides[targetId] = map;
        targetUser.permissionProfile = {
          templateKey: targetUser.permissionProfile?.templateKey || 'CUSTOM_ROLE',
          ...(targetUser.permissionProfile || {}),
          menuPermissions: map,
          updatedAt: new Date().toISOString(),
          updatedBy: actor.name,
        };
        nextSummary = `${Object.keys(map).length} individual override menus saved`;
      }
    } else {
      const existingRoleMap = state.menuPermissionSettings.roleDefaults[targetId as UserRole];
      prevSummary = existingRoleMap ? `${Object.keys(existingRoleMap).length} role menu rules` : 'Default registry';
      state.menuPermissionSettings.roleDefaults[targetId as UserRole] = map;
      nextSummary = `${Object.keys(map).length} role menu rules saved`;
    }
    state.menuPermissionSettings.updatedAt = new Date().toISOString();
    state.menuPermissionSettings.updatedBy = actor.name;

    pushAudit(
      state,
      actor,
      'PERMISSION_UPDATE',
      action === 'RESET_TO_DEFAULT' ? `Reset Menu Permissions to Default (${targetId})` : `Menu Permissions Updated (${targetType}: ${targetId})`,
      `${actor.name}: ${prevSummary} → ${nextSummary}`,
      { relatedId: targetId, module: 'ROLES', oldValue: prevSummary, newValue: nextSummary, reason, changeType: 'CONFIG_CHANGE' }
    );
    pushAlert(state, {
      alertType: 'PERMISSION_CHANGED',
      title: `Menu Permissions Changed (${targetId})`,
      description: `${actor.name} modified menu/submenu access for ${targetType} ${targetId} (${reason}).`,
      priority: 'MEDIUM',
      relatedUserId: targetType === 'USER' ? targetId : undefined,
    });
    saveState(state);
    res.json({ menuPermissionSettings: state.menuPermissionSettings, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.put('/api/admin/workflow-settings', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const section = String(b.section || 'GENERAL').toUpperCase();
    const reason = String(b.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'System configuration changes require a mandatory Audit Reason.' });
      return;
    }

    const oldSnap = JSON.stringify({
      orderWorkflowSettings: state.companySettings.orderWorkflowSettings,
      billingPackingSettings: state.companySettings.billingPackingSettings,
      deliverySettings: state.companySettings.deliverySettings,
      collectionClosingSettings: state.companySettings.collectionClosingSettings,
      shopkeeperCreditPolicy: state.companySettings.shopkeeperCreditPolicy,
    });

    if (b.orderWorkflowSettings && typeof b.orderWorkflowSettings === 'object') {
      const incoming = b.orderWorkflowSettings;
      state.companySettings.orderWorkflowSettings = {
        ...(state.companySettings.orderWorkflowSettings || {}),
        ...incoming,
      };
      if (state.companySettings.rolePermissions) {
        if (typeof incoming.shopkeeperSelfOrderEnabled === 'boolean') {
          state.companySettings.rolePermissions.retailerCanSelfOrder = incoming.shopkeeperSelfOrderEnabled;
        }
        if (typeof incoming.billerOrderCreationEnabled === 'boolean') {
          state.companySettings.rolePermissions.billerCanCreatePhoneOrder = incoming.billerOrderCreationEnabled;
        }
      }
      if (incoming.minOrderValue !== undefined) {
        state.companySettings.minOrderValue = Math.max(0, Number(incoming.minOrderValue) || 0);
      }
    }

    if (b.billingPackingSettings && typeof b.billingPackingSettings === 'object') {
      const incoming = b.billingPackingSettings;
      state.companySettings.billingPackingSettings = {
        ...(state.companySettings.billingPackingSettings || {}),
        ...incoming,
      };
      if (state.companySettings.rolePermissions && typeof incoming.requireNagCount === 'boolean') {
        state.companySettings.rolePermissions.packerRequireNagCount = incoming.requireNagCount;
      }
    }

    const incomingDelivery = b.deliverySettings || b.deliveryWorkflowSettings;
    if (incomingDelivery && typeof incomingDelivery === 'object') {
      const incoming = incomingDelivery;
      state.companySettings.deliverySettings = {
        ...(state.companySettings.deliverySettings || {}),
        ...incoming,
      };
      if (state.companySettings.rolePermissions) {
        if (incoming.photoProofRule !== undefined) {
          state.companySettings.rolePermissions.deliveryRequirePhotoProof = incoming.photoProofRule === 'MANDATORY';
        }
        if (incoming.signatureRule !== undefined) {
          state.companySettings.rolePermissions.deliveryRequireSignature = incoming.signatureRule === 'MANDATORY';
        }
        if (typeof incoming.cashCollectionOnDeliveryAllowed === 'boolean') {
          state.companySettings.rolePermissions.deliveryCanCollectPayment = incoming.cashCollectionOnDeliveryAllowed;
        }
        if (typeof incoming.deliveryBoyCanSelectDispatchShops === 'boolean') {
          state.companySettings.rolePermissions.deliveryBoyCanSelectDispatchShops = incoming.deliveryBoyCanSelectDispatchShops;
        }
      }
    }

    if (b.collectionClosingSettings && typeof b.collectionClosingSettings === 'object') {
      state.companySettings.collectionClosingSettings = {
        ...(state.companySettings.collectionClosingSettings || {}),
        ...b.collectionClosingSettings,
      };
    }

    if (b.shopkeeperCreditPolicy && typeof b.shopkeeperCreditPolicy === 'object') {
      state.companySettings.shopkeeperCreditPolicy = {
        ...(state.companySettings.shopkeeperCreditPolicy || {}),
        ...b.shopkeeperCreditPolicy,
      };
    }

    const newSnap = JSON.stringify({
      orderWorkflowSettings: state.companySettings.orderWorkflowSettings,
      billingPackingSettings: state.companySettings.billingPackingSettings,
      deliverySettings: state.companySettings.deliverySettings,
      collectionClosingSettings: state.companySettings.collectionClosingSettings,
      shopkeeperCreditPolicy: state.companySettings.shopkeeperCreditPolicy,
    });

    pushAudit(
      state,
      actor,
      'FRONT_PAGE_UPDATE',
      `Admin Workflow Config Updated (${section})`,
      `${actor.name} updated ${section} workflow rules (${reason})`,
      {
        module: 'SETTINGS',
        oldValue: oldSnap.slice(0, 420),
        newValue: newSnap.slice(0, 420),
        reason,
        changeType: 'CONFIG_CHANGE',
      }
    );
    saveState(state);
    res.json({ companySettings: state.companySettings, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/super-admin/admins', requireAuth, requireRoles('SUPER_ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const phone = String(b.phone || '').replace(/\D/g, '').slice(-10);
    const email = b.email ? String(b.email).trim().toLowerCase() : undefined;
    const username = String(b.username || '').trim().toLowerCase();
    const password = String(b.password || 'admin123');
    if (!name || phone.length < 10 || !username) {
      res.status(400).json({ error: 'Admin Name, 10-digit Mobile, and Username are required.' });
      return;
    }
    if (state.users.some((u) => u.phone === phone || (u.username || '').toLowerCase() === username)) {
      res.status(409).json({ error: 'Mobile or Username already exists.' });
      return;
    }
    const seq = state.users.filter((u) => u.role === 'ADMIN' || u.role === 'SUPER_ADMIN').length + 1;
    const newAdmin: StoredUser = {
      id: `u-admin-${Date.now()}`,
      employeeId: `EMP-AD-${String(seq).padStart(3, '0')}`,
      name,
      phone,
      email,
      username,
      passwordHash: hashPassword(password),
      role: 'ADMIN',
      designation: String(b.designation || 'Operations Admin'),
      department: 'Administration',
      joiningDate: new Date().toISOString().slice(0, 10),
      assignedWarehouseId: 'wh-main',
      assignedBranchId: 'br-hq',
      status: 'ACTIVE',
      employmentStatus: 'ACTIVE',
      isApproved: true,
      allowedLoginMethods: ['PASSWORD', 'EMAIL_OTP'],
      salary: Number(b.salary || 35000),
      mustChangePassword: false,
      failedLoginAttempts: 0,
    };
    state.users.push(newAdmin);
    pushAudit(state, actor, 'ADMIN_MGMT', `Created Admin Account: ${name}`, `Username: ${username}, Employee ID: ${newAdmin.employeeId}`, { relatedId: newAdmin.id, module: 'USERS' });
    saveState(state);
    res.status(201).json({ user: sanitizeUser(newAdmin, actor.role, actor.id), bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/super-admin/admins/:id', requireAuth, requireRoles('SUPER_ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const target = state.users.find((u) => u.id === req.params.id && u.role === 'ADMIN');
    if (!target) {
      res.status(404).json({ error: 'Admin account not found.' });
      return;
    }
    const b = req.body || {};
    if (b.status) target.status = b.status;
    if (b.employmentStatus) target.employmentStatus = b.employmentStatus;
    if (typeof b.isBlocked === 'boolean') target.isBlocked = b.isBlocked;
    if (b.designation) target.designation = String(b.designation);
    if (b.resetPassword) target.passwordHash = hashPassword(String(b.resetPassword));
    pushAudit(state, actor, 'ADMIN_MGMT', `Updated Admin Account: ${target.name}`, `Status: ${target.status}, Blocked: ${Boolean(target.isBlocked)}`, { relatedId: target.id, module: 'USERS' });
    saveState(state);
    res.json({ user: sanitizeUser(target, actor.role, actor.id), bootstrap: buildBootstrapForUser(state, actor) });
  });

  // ---------- STAFF, BEATS, SETTINGS, FIELD REPORTS, ADMIN BULK ACTIONS ----------
  app.get('/api/users', requireAuth, requirePermission('USERS', 'VIEW'), (req: AuthedRequest, res) => {
    const state = loadState();
    res.json({
      users: state.users.map((u) => sanitizeUser(u, req.authUser!.role, req.authUser!.id, req.effectivePermissions)),
    });
  });

  app.post('/api/users', requireAuth, requirePermission('USERS', 'ADD'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const phone = String(b.phone || '').replace(/\D/g, '').slice(-10);
    const email = b.email ? String(b.email).trim().toLowerCase() : undefined;
    const role = (b.role || 'SALESMAN') as UserRole;
    if (phone.length < 10 || !b.name) {
      res.status(400).json({ error: 'Full Name and 10-digit Mobile Number are required.' });
      return;
    }
    const rolePrefix =
      role === 'SALESMAN'
        ? 'SL'
        : role === 'BILLER'
        ? 'BL'
        : role === 'PACKER'
        ? 'PK'
        : role === 'DELIVERY_BOY'
        ? 'DL'
        : role === 'DESIGN_MANAGER'
        ? 'DM'
        : role === 'ADMIN' || role === 'SUPER_ADMIN'
        ? 'AD'
        : 'CE';
    const seq = state.users.filter((u) => u.role === role).length + 1;
    const employeeId = String(b.employeeId || `EMP-${rolePrefix}-${String(seq).padStart(3, '0')}`).trim().toUpperCase();
    const username = b.username ? String(b.username).trim().toLowerCase() : employeeId.toLowerCase();

    if (
      state.users.some(
        (u) =>
          (u.phone && u.phone === phone) ||
          (email && (u.email || '').toLowerCase() === email) ||
          (username && (u.username || '').toLowerCase() === username) ||
          (u.employeeId || '').toUpperCase() === employeeId
      )
    ) {
      res.status(409).json({ error: 'Duplicate Phone, Email, Login ID, or Employee ID already exists.' });
      return;
    }

    const issueResetLink = Boolean(b.issueResetLink);
    const tempPassword = issueResetLink
      ? crypto.randomBytes(12).toString('hex')
      : String(b.password || `Mi@${Math.floor(100000 + Math.random() * 900000)}`);
    if (!issueResetLink) {
      const policyErr = validatePasswordAgainstPolicy(tempPassword, state.securityPolicy);
      if (policyErr) {
        res.status(400).json({ error: policyErr });
        return;
      }
    }

    const empStatus: EmploymentStatus = (b.employmentStatus || 'ACTIVE') as EmploymentStatus;
    const defaultTpl = (b.templateKey || (ROLE_TEMPLATES[role as PermissionTemplateKey] ? role : role === 'ADMIN' ? 'LIMITED_ADMIN' : role === 'CUSTOM_EMPLOYEE' ? 'CUSTOM_ROLE' : role)) as PermissionTemplateKey;

    const newUser: StoredUser = {
      id: `u-${Date.now()}`,
      employeeId,
      name: String(b.name).trim(),
      fatherName: b.fatherName ? String(b.fatherName) : undefined,
      phone,
      alternatePhone: b.alternatePhone,
      email,
      dob: b.dob,
      address: b.address,
      village: b.village,
      tehsil: b.tehsil,
      district: b.district,
      state: b.state || 'Uttar Pradesh',
      pincode: b.pincode,
      panCard: b.panCard ? String(b.panCard).toUpperCase() : undefined,
      aadharCard: b.aadharCard,
      joiningDate: b.joiningDate || new Date().toISOString().slice(0, 10),
      designation: b.designation,
      department: b.department,
      reportingManagerId: b.reportingManagerId,
      reportingManagerName: b.reportingManagerName,
      assignedWarehouseId: b.assignedWarehouseId || 'wh-main',
      assignedBranchId: b.assignedBranchId || 'br-hq',
      role,
      username,
      passwordHash: hashPassword(tempPassword),
      mustChangePassword: true,
      passwordLastChangedAt: new Date().toISOString(),
      isApproved: b.isApproved !== undefined ? Boolean(b.isApproved) : true,
      allowedLoginMethods: Array.isArray(b.allowedLoginMethods) ? b.allowedLoginMethods : ['PASSWORD', 'EMAIL_OTP'],
      assignedBeat: b.assignedBeat,
      assignedVehicle: b.assignedVehicle,
      assignedVillages: Array.isArray(b.assignedVillages) ? b.assignedVillages : [],
      assignedShopIds: Array.isArray(b.assignedShopIds) ? b.assignedShopIds : [],
      salary: Number(b.salary || 0),
      monthlyTarget: Number(b.monthlyTarget || 0),
      status: empStatus === 'ACTIVE' ? 'ACTIVE' : empStatus === 'ON_LEAVE' ? 'ON_LEAVE' : 'INACTIVE',
      employmentStatus: empStatus,
      isBlocked: false,
      isDisabled: false,
      loginHistory: [],
      editHistory: [],
      permissionProfile: {
        templateKey: ROLE_TEMPLATES[defaultTpl] ? defaultTpl : 'CUSTOM_ROLE',
        updatedAt: new Date().toISOString(),
        updatedBy: actor.name,
      },
      designPermissions:
        role === 'DESIGN_MANAGER'
          ? {
              ...createDefaultDesignManagerPermissions(),
              ...(b.designPermissions || {}),
              updatedAt: new Date().toISOString(),
              updatedBy: actor.name,
            }
          : undefined,
    };
    state.users.push(newUser);

    let resetToken: string | undefined;
    let resetUrl: string | undefined;
    if (issueResetLink) {
      const tok = createPasswordResetToken(newUser.id, newUser.email, actor.name);
      resetToken = tok.token;
      resetUrl = `/?resetToken=${tok.token}`;
    }

    pushAudit(state, actor, 'STAFF_UPDATE', `Created User: ${newUser.name} (${employeeId})`, `Role: ${newUser.role} | Login ID: ${username}`, {
      module: 'USERS',
      relatedId: newUser.id,
      newValue: `${newUser.role} (${empStatus})`,
    });
    saveState(state);
    res.status(201).json({
      user: sanitizeUser(newUser, actor.role, actor.id, req.effectivePermissions),
      tempPassword: issueResetLink ? undefined : tempPassword,
      resetToken,
      resetUrl,
      smtpConfigured: state.securityPolicy.smtpConfigured,
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });

  app.patch('/api/users/:id', requireAuth, requirePermission('USERS', 'EDIT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const target = state.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Super Admin accounts cannot be edited by ordinary Admin.' });
      return;
    }
    const updates = { ...(req.body || {}) };
    if (updates.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Only Super Admin can assign SUPER_ADMIN role.' });
      return;
    }
    const canEditSalary = actor.role === 'SUPER_ADMIN' || canEditField(req.effectivePermissions!, 'salary') || isAdminRole(actor.role);
    if (!canEditSalary) {
      delete updates.salary;
      delete updates.salaryType;
      delete updates.bankName;
      delete updates.bankAccountNumber;
      delete updates.bankIfsc;
      delete updates.bankBranch;
      delete updates.upiId;
    }
    const now = new Date().toISOString();
    if (updates.password) {
      const policyErr = validatePasswordAgainstPolicy(String(updates.password), state.securityPolicy);
      if (policyErr) {
        res.status(400).json({ error: policyErr });
        return;
      }
      target.passwordHash = hashPassword(String(updates.password));
      target.passwordLastChangedAt = now;
      target.mustChangePassword = updates.mustChangePassword ?? true;
      delete updates.password;
    }
    const reason = updates.editReason ? String(updates.editReason) : 'Admin profile update';
    delete updates.editReason;

    const trackedKeys = ['name', 'phone', 'email', 'role', 'designation', 'department', 'assignedBeat', 'assignedVehicle', 'assignedWarehouseId', 'assignedBranchId', 'salary', 'salaryType', 'bankName', 'bankIfsc', 'monthlyTarget', 'employmentStatus', 'status', 'username'];
    const newEditEntries: NonNullable<StoredUser['editHistory']> = [];
    for (const k of trackedKeys) {
      if (updates[k] !== undefined && String((target as unknown as Record<string, unknown>)[k] ?? '') !== String(updates[k] ?? '')) {
        newEditEntries.push({
          id: `ued-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          editedBy: actor.name,
          editedByRole: actor.role,
          field: k,
          oldValue: String((target as unknown as Record<string, unknown>)[k] ?? ''),
          newValue: String(updates[k] ?? ''),
          reason,
          timestamp: now,
        });
      }
    }

    if (updates.employmentStatus) {
      const es = updates.employmentStatus as EmploymentStatus;
      updates.status = es === 'ACTIVE' ? 'ACTIVE' : es === 'ON_LEAVE' ? 'ON_LEAVE' : 'INACTIVE';
    }
    Object.assign(target, updates);
    if (newEditEntries.length > 0) {
      target.editHistory = [...newEditEntries, ...(target.editHistory || [])].slice(0, 60);
    }

    if (isUserAccountBlocked(target, state)) {
      revokeAllUserSessions(target.id);
    }

    pushAudit(
      state,
      actor,
      'STAFF_UPDATE',
      `Updated Staff: ${target.name}`,
      newEditEntries.map((e) => `${e.field}: ${e.oldValue}→${e.newValue}`).join(', ') || 'Profile updated',
      { module: 'USERS', reason, relatedId: target.id }
    );
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.delete('/api/users/:id', requireAuth, requirePermission('USERS', 'DELETE'), (req: AuthedRequest, res) => {
    const state = loadState();
    if (req.params.id === req.authUser!.id) {
      res.status(400).json({ error: 'Cannot delete currently active admin account.' });
      return;
    }
    const target = state.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.role === 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Primary SUPER_ADMIN account cannot be deleted.' });
      return;
    }
    // Preserve history by archiving/disabling if orders/visits exist, otherwise remove
    revokeAllUserSessions(target.id);
    const hasHistory =
      state.orders.some((o) => o.salesmanId === target.id || o.billerId === target.id || o.packerId === target.id || o.deliveryBoyId === target.id) ||
      state.shopVisits.some((v) => v.salesmanId === target.id);
    if (hasHistory) {
      target.isDisabled = true;
      target.status = 'INACTIVE';
      target.employmentStatus = 'RESIGNED';
      target.blockReason = 'Archived (History preserved)';
    } else {
      state.users = state.users.filter((u) => u.id !== req.params.id);
    }
    pushAudit(state, req.authUser!, 'STAFF_UPDATE', `Removed/Archived User: ${target.name}`, hasHistory ? 'Archived with order/visit history preserved' : 'Deleted user with no transactional history', { module: 'USERS', relatedId: target.id });
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/beats', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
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
    const area = b.areaId ? state.areas.find((a) => a.id === String(b.areaId)) : undefined;
    const sm = b.assignedSalesmanId ? state.users.find((u) => u.id === String(b.assignedSalesmanId)) : undefined;
    const bsm = b.backupSalesmanId ? state.users.find((u) => u.id === String(b.backupSalesmanId)) : undefined;
    const beatObj = {
      ...b,
      id: `beat-${Date.now()}`,
      beatCode: b.beatCode ? String(b.beatCode).trim().toUpperCase() : `BT-${String(state.beats.length + 1).padStart(2, '0')}`,
      areaId: area?.id || b.areaId,
      areaName: area?.areaName || b.areaName,
      assignedSalesmanName: sm?.name || b.assignedSalesmanName,
      backupSalesmanId: bsm?.id || b.backupSalesmanId,
      backupSalesmanName: bsm?.name || b.backupSalesmanName,
      visitFrequency: b.visitFrequency || 'WEEKLY',
      routeSequence: Number(b.routeSequence || state.beats.length + 1),
      villageList: Array.isArray(b.villageList) ? b.villageList : [],
      totalShops: Number(b.totalShops || 0),
      isActive: b.isActive !== false,
    };
    state.beats.push(beatObj);
    pushAudit(state, actor, 'AREA_MGMT', `Created Beat: ${beatObj.name}`, `Area: ${beatObj.areaName || 'Unlinked'} · Salesman: ${beatObj.assignedSalesmanName || 'Unassigned'}`, {
      module: 'VILLAGES',
      relatedId: beatObj.id,
    });
    saveState(state);
    res.status(201).json({ beat: beatObj, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/beats/:id', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageAreasBeatsVillages');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const beat = state.beats.find((b) => b.id === req.params.id);
    if (!beat) {
      res.status(404).json({ error: 'Beat not found.' });
      return;
    }
    const b = req.body || {};
    if (b.areaId !== undefined) {
      const area = state.areas.find((a) => a.id === String(b.areaId));
      beat.areaId = area?.id || (b.areaId ? String(b.areaId) : undefined);
      beat.areaName = area?.areaName;
    }
    if (b.assignedSalesmanId !== undefined) {
      const sm = state.users.find((u) => u.id === String(b.assignedSalesmanId));
      beat.assignedSalesmanId = sm?.id || String(b.assignedSalesmanId || '');
      beat.assignedSalesmanName = sm?.name;
    }
    if (b.backupSalesmanId !== undefined) {
      const bsm = state.users.find((u) => u.id === String(b.backupSalesmanId));
      beat.backupSalesmanId = bsm?.id;
      beat.backupSalesmanName = bsm?.name;
    }
    Object.assign(beat, {
      ...(b.name !== undefined ? { name: String(b.name).trim() } : {}),
      ...(b.beatCode !== undefined ? { beatCode: String(b.beatCode).trim().toUpperCase() } : {}),
      ...(b.dayOfWeek !== undefined ? { dayOfWeek: String(b.dayOfWeek) } : {}),
      ...(b.visitFrequency !== undefined ? { visitFrequency: b.visitFrequency } : {}),
      ...(b.routeSequence !== undefined ? { routeSequence: Number(b.routeSequence) } : {}),
      ...(Array.isArray(b.villageList) ? { villageList: b.villageList } : {}),
      ...(typeof b.isActive === 'boolean' ? { isActive: b.isActive } : {}),
    });
    state.villages.forEach((v) => {
      if (v.beatId === beat.id) {
        v.beatName = beat.name;
        if (beat.areaId) {
          v.areaId = beat.areaId;
          v.areaName = beat.areaName;
        }
      }
    });
    pushAudit(state, actor, 'AREA_MGMT', `Updated Beat: ${beat.name}`, `Area: ${beat.areaName || '-'} · Active: ${beat.isActive !== false}`, {
      module: 'VILLAGES',
      relatedId: beat.id,
    });
    saveState(state);
    res.json({ beat, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.delete('/api/beats/:id', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageAreasBeatsVillages');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const beat = state.beats.find((b) => b.id === req.params.id);
    if (beat) {
      beat.isActive = false;
      pushAudit(state, actor, 'AREA_MGMT', `Deactivated Beat: ${beat.name}`, 'Deactivated while preserving shop & visit history', {
        module: 'VILLAGES',
        relatedId: beat.id,
      });
    }
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/settings', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    state.companySettings = { ...state.companySettings, ...req.body };
    pushAudit(state, req.authUser!, 'FRONT_PAGE_UPDATE', 'Settings / CMS Updated', 'Company settings or Role rights updated.');
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/nil-visits', requireAuth, (req: AuthedRequest, res) => {
    const state = loadState();
    state.nilVisits.unshift({
      ...req.body,
      id: `nil-${Date.now()}`,
      timestamp: new Date().toISOString(),
    });
    saveState(state);
    res.status(201).json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/callbacks', requireAuth, (req: AuthedRequest, res) => {
    const state = loadState();
    state.callbacks.unshift({ ...req.body, id: `cb-${Date.now()}`, isDone: false });
    saveState(state);
    res.status(201).json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/callbacks/:id/toggle', requireAuth, (req: AuthedRequest, res) => {
    const state = loadState();
    const cb = state.callbacks.find((c) => c.id === req.params.id);
    if (cb) cb.isDone = !cb.isDone;
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/day-closings', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const todayDate = String(req.body?.date || new Date().toISOString().slice(0, 10));
    const plan = user.role === 'SALESMAN' ? computeSalesmanMarketPlan(state, user, todayDate) : null;
    const unvisitedCount = plan ? plan.counters.pendingVisit : 0;
    const unvisitedReasons = Array.isArray(req.body?.unvisitedReasons) ? req.body.unvisitedReasons : [];
    const fallbackReason = String(req.body?.unvisitedReason || req.body?.notes || '').trim();
    const nextFollowUpDate = String(req.body?.nextFollowUpDate || '').trim();

    if (user.role === 'SALESMAN' && unvisitedCount > 0 && unvisitedReasons.length === 0 && (!fallbackReason || !nextFollowUpDate)) {
      res.status(400).json({
        error: `आज ${unvisitedCount} असाइन दुकानें अभी बाकी हैं — कृपया दिन बंद करने से पहले अनविज़िटेड कारण और अगली विज़िट तिथि दर्ज करें।`,
        pendingShops: plan?.shops.filter((s) => s.visitStatus === 'PENDING') || [],
      });
      return;
    }

    const closing: DayClosingReport = {
      ...req.body,
      id: `dc-${Date.now()}`,
      salesmanId: req.body?.salesmanId || user.id,
      salesmanName: req.body?.salesmanName || user.name,
      date: todayDate,
      submittedAt: new Date().toISOString(),
      status: 'SUBMITTED',
    };
    state.dayClosings.unshift(closing);

    if (user.role === 'SALESMAN' && unvisitedCount > 0) {
      pushAlert(state, {
        alertType: 'INCOMPLETE_MARKET_VISIT',
        title: `Incomplete Market Visit Report: ${user.name} (${todayDate})`,
        description: `${unvisitedCount} assigned shops were not visited. Reason: ${fallbackReason || `${unvisitedReasons.length} shop reasons logged`}`,
        severity: 'MEDIUM',
        relatedId: closing.id,
      });
      pushNotif(state, {
        title: `Incomplete Visit Day Closing: ${user.name}`,
        message: `${user.name} closed day with ${unvisitedCount} unvisited shops on ${todayDate}.`,
        hindiMessage: `सेल्समैन ${user.name} ने ${todayDate} को ${unvisitedCount} शेष दुकानों के साथ दिन बंद किया।`,
        type: 'SYSTEM',
        targetRole: 'ADMIN',
        relatedId: closing.id,
      });
    }

    pushAudit(state, user, 'VISIT_LOG', `Salesman Day Closing (${todayDate})`, `Visited: ${closing.visitedShops}/${closing.totalAssignedShops} · Unvisited: ${unvisitedCount}`, {
      module: 'VISITS',
      relatedId: closing.id,
      status: closing.status,
    });
    saveState(state);
    res.status(201).json({ closing, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.post('/api/day-closings/:id/verify', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    const dc = state.dayClosings.find((d) => d.id === req.params.id);
    if (dc) {
      dc.status = 'VERIFIED_BY_ADMIN';
      dc.approvedBy = req.authUser!.name;
    }
    pushAudit(state, req.authUser!, 'ADMIN_APPROVAL', `Verified Day Closing ${dc?.date || ''}`, `${dc?.salesmanName || 'Salesman'}`);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  // ---------- SALESMAN MANAGEMENT, VISITS, FOLLOW-UPS, MISSED VISITS & NOTES (Parts 1-19) ----------
  app.post('/api/salesmen', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const phone = String(b.phone || '').replace(/\D/g, '').slice(-10);
    const email = b.email ? String(b.email).trim().toLowerCase() : undefined;
    const username = b.username ? String(b.username).trim().toLowerCase() : undefined;
    const empCount = state.users.filter((u) => u.role === 'SALESMAN').length + 1;
    const employeeId = String(b.employeeId || `EMP-SL-${String(empCount).padStart(3, '0')}`).trim().toUpperCase();

    if (!b.name || !phone || phone.length < 10) {
      res.status(400).json({ error: 'Full Name and 10-digit Mobile Number are required.' });
      return;
    }
    if (
      state.users.some(
        (u) =>
          u.phone === phone ||
          (email && (u.email || '').toLowerCase() === email) ||
          (username && (u.username || '').toLowerCase() === username) ||
          (u.employeeId || '').toUpperCase() === employeeId
      )
    ) {
      res.status(409).json({ error: 'Duplicate Phone, Email, Username, or Employee ID already exists.' });
      return;
    }

    const isAdmin = isAdminRole(actor.role);
    const empStatus: EmploymentStatus = isAdmin ? (b.employmentStatus || 'ACTIVE') : 'INACTIVE';
    const newSalesman: StoredUser = {
      id: `u-sl-${Date.now()}`,
      employeeId,
      name: String(b.name).trim(),
      fatherName: b.fatherName,
      phone,
      alternatePhone: b.alternatePhone,
      email,
      dob: b.dob,
      address: b.address,
      village: b.village,
      tehsil: b.tehsil,
      district: b.district,
      state: b.state || 'Uttar Pradesh',
      pincode: b.pincode,
      panCard: b.panCard ? String(b.panCard).toUpperCase() : undefined,
      aadharCard: b.aadharCard,
      panDocUrl: b.panDocUrl,
      aadharDocUrl: b.aadharDocUrl,
      joiningDate: b.joiningDate || new Date().toISOString().slice(0, 10),
      designation: b.designation || 'Field Sales Executive',
      role: 'SALESMAN',
      avatar: b.avatar,
      username: username || employeeId.toLowerCase(),
      passwordHash: hashPassword(String(b.password || `Sales@${Math.floor(1000 + Math.random() * 9000)}`)),
      mustChangePassword: true,
      isApproved: isAdmin,
      allowedLoginMethods: Array.isArray(b.allowedLoginMethods) ? b.allowedLoginMethods : ['PASSWORD', 'EMAIL_OTP'],
      assignedBeat: b.assignedBeat,
      assignedVillages: Array.isArray(b.assignedVillages) ? b.assignedVillages : [],
      assignedShopIds: Array.isArray(b.assignedShopIds) ? b.assignedShopIds : [],
      villageFrequencies: b.villageFrequencies || {},
      salary: Number(b.salary || 0),
      dailyVisitTarget: Number(b.dailyVisitTarget || 10),
      dailySalesTarget: Number(b.dailySalesTarget || 15000),
      weeklySalesTarget: Number(b.weeklySalesTarget || 90000),
      monthlyTarget: Number(b.monthlyTarget || 350000),
      dailyCollectionTarget: Number(b.dailyCollectionTarget || 10000),
      monthlyCollectionTarget: Number(b.monthlyCollectionTarget || 250000),
      newRetailerTarget: Number(b.newRetailerTarget || 5),
      status: empStatus === 'ACTIVE' ? 'ACTIVE' : empStatus === 'ON_LEAVE' ? 'ON_LEAVE' : 'INACTIVE',
      employmentStatus: empStatus,
      loginHistory: [],
    };

    state.users.push(newSalesman);
    // Sync shop ownership if assignedShopIds specified
    if (newSalesman.assignedShopIds?.length) {
      state.retailers.forEach((r) => {
        if (newSalesman.assignedShopIds!.includes(r.id)) {
          r.assignedSalesmanId = newSalesman.id;
        }
      });
    }
    pushAudit(
      state,
      actor,
      'SALESMAN_MGMT',
      `Created Salesman ${newSalesman.name} (${employeeId})`,
      isAdmin ? 'Approved & Activated' : 'Pending Admin Approval'
    );
    saveState(state);
    res.status(201).json({ salesman: sanitizeUser(newSalesman, actor.role, actor.id), bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/salesmen/:id', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const target = state.users.find((u) => u.id === req.params.id && u.role === 'SALESMAN');
    if (!target) {
      res.status(404).json({ error: 'Salesman not found.' });
      return;
    }

    // Salesman requesting personal profile change -> goes to Admin Approval!
    if (actor.role === 'SALESMAN') {
      if (actor.id !== target.id) {
        res.status(403).json({ error: 'Cannot edit another salesman profile.' });
        return;
      }
      target.pendingProfileEdit = {
        changes: req.body?.changes || req.body || {},
        reason: String(req.body?.reason || 'Profile update request'),
        requestedAt: new Date().toISOString(),
      };
      pushNotif(state, {
        title: `Profile Edit Request: ${target.name}`,
        message: `${target.name} requested personal profile changes. Approval required.`,
        hindiMessage: `सेल्समैन ${target.name} ने प्रोफाइल अपडेट का अनुरोध भेजा है।`,
        type: 'ORDER',
        targetRole: 'ADMIN',
        relatedId: target.id,
      });
      saveState(state);
      res.json({ bootstrap: buildBootstrapForUser(state, actor) });
      return;
    }

    if (!isAdminRole(actor.role)) {
      res.status(403).json({ error: 'Only Admin can edit Salesman profile directly.' });
      return;
    }

    const updates = { ...(req.body || {}) };
    if (updates.password) {
      target.passwordHash = hashPassword(String(updates.password));
      delete updates.password;
    }
    if (updates.employmentStatus) {
      const es = updates.employmentStatus as EmploymentStatus;
      updates.status = es === 'ACTIVE' ? 'ACTIVE' : es === 'ON_LEAVE' ? 'ON_LEAVE' : 'INACTIVE';
    }
    Object.assign(target, updates);

    if (Array.isArray(updates.assignedShopIds)) {
      const shopSet = new Set<string>(updates.assignedShopIds);
      state.retailers.forEach((r) => {
        if (shopSet.has(r.id)) r.assignedSalesmanId = target.id;
      });
    }

    pushAudit(state, actor, 'SALESMAN_MGMT', `Updated Salesman: ${target.name}`, `Status: ${target.employmentStatus || target.status}`);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/salesmen/:id/approve', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    const target = state.users.find((u) => u.id === req.params.id && u.role === 'SALESMAN');
    if (!target) {
      res.status(404).json({ error: 'Salesman not found.' });
      return;
    }
    const mode = req.body?.mode || 'ACCOUNT';
    if (mode === 'PROFILE_EDIT' && target.pendingProfileEdit) {
      if (req.body?.reject) {
        target.pendingProfileEdit = undefined;
      } else {
        Object.assign(target, target.pendingProfileEdit.changes);
        target.pendingProfileEdit = undefined;
      }
      pushAudit(state, req.authUser!, 'ADMIN_APPROVAL', `Salesman Profile Edit: ${target.name}`, req.body?.reject ? 'Rejected' : 'Approved');
    } else {
      target.isApproved = true;
      target.status = 'ACTIVE';
      target.employmentStatus = 'ACTIVE';
      pushAudit(state, req.authUser!, 'ADMIN_APPROVAL', `Activated Salesman Account: ${target.name}`, `Employee ID ${target.employeeId}`);
    }
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/salesmen/:id/reset-password', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    const target = state.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.role === 'SUPER_ADMIN' && req.authUser!.role !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Super Admin password can only be reset by Super Admin.' });
      return;
    }
    const tempPassword = String(req.body?.tempPassword || `Sales@${Math.floor(1000 + Math.random() * 9000)}`);
    target.passwordHash = hashPassword(tempPassword);
    target.mustChangePassword = true;
    clearLoginAttempts(target.username || target.phone);
    if (target.email) clearLoginAttempts(target.email);
    pushAudit(state, req.authUser!, 'SALESMAN_MGMT', `Reset Password: ${target.name}`, 'Temporary password issued by Admin');
    saveState(state);
    res.json({ tempPassword, bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/salesmen/:id/transfer-shops', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    const fromSalesman = state.users.find((u) => u.id === req.params.id && u.role === 'SALESMAN');
    const toSalesmanId = String(req.body?.targetSalesmanId || '');
    const toSalesman = state.users.find((u) => u.id === toSalesmanId && u.role === 'SALESMAN');
    if (!fromSalesman || !toSalesman) {
      res.status(404).json({ error: 'Source or target salesman not found.' });
      return;
    }
    const shopIds: string[] = Array.isArray(req.body?.shopIds) && req.body.shopIds.length > 0
      ? req.body.shopIds
      : state.retailers.filter((r) => r.assignedSalesmanId === fromSalesman.id).map((r) => r.id);

    let movedCount = 0;
    const movedSet = new Set(shopIds);
    state.retailers.forEach((r) => {
      if (movedSet.has(r.id)) {
        r.assignedSalesmanId = toSalesman.id;
        movedCount++;
      }
    });
    fromSalesman.assignedShopIds = (fromSalesman.assignedShopIds || []).filter((sid) => !movedSet.has(sid));
    toSalesman.assignedShopIds = Array.from(new Set([...(toSalesman.assignedShopIds || []), ...shopIds]));

    // NOTE: Old orders, visits, payments, and reports retain original salesmanId for audit history!
    pushNotif(state, {
      title: `Shops Assigned (${movedCount})`,
      message: `${movedCount} shops transferred to you from ${fromSalesman.name}.`,
      hindiMessage: `${fromSalesman.name} से ${movedCount} दुकानें आपको असाइन की गई हैं।`,
      type: 'ORDER',
      targetRole: 'SALESMAN',
      targetUserId: toSalesman.id,
    });
    pushAudit(
      state,
      req.authUser!,
      'SHOP_TRANSFER',
      `Transferred ${movedCount} shops`,
      `From ${fromSalesman.name} → ${toSalesman.name} (Old visit/sales history preserved)`
    );
    saveState(state);
    res.json({ movedCount, bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/visits', requireAuth, requireMenuAccess({ SALESMAN: 'SM_VISITS', ADMIN: 'AD_EMPLOYEES' }, undefined, 'ADD'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const retailer = state.retailers.find((r) => r.id === b.retailerId);
    if (!retailer) {
      res.status(404).json({ error: 'Shop not found.' });
      return;
    }
    const result = b.result as VisitResultType;
    if (!result) {
      res.status(400).json({ error: 'Visit Result चुनना अनिवार्य है।' });
      return;
    }

    // Enforce optional GPS / Photo controls set by Admin
    const gpsRequired = Boolean(state.companySettings.rolePermissions?.salesmanVisitRequireGps);
    const photoRequired = Boolean(state.companySettings.rolePermissions?.salesmanVisitRequirePhoto);

    // Genuine GPS validation (Part 19): reject blatantly invalid/0,0 coordinates if GPS payload supplied
    let gpsVerified = false;
    if (b.gpsLocation && b.gpsLocation.lat !== undefined && b.gpsLocation.lng !== undefined) {
      const lat = Number(b.gpsLocation.lat);
      const lng = Number(b.gpsLocation.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
        res.status(400).json({ error: 'Invalid GPS coordinates detected. Genuine location check-in required.' });
        return;
      }
      gpsVerified = true;
    }
    if (gpsRequired && !gpsVerified && user.role === 'SALESMAN') {
      res.status(400).json({ error: 'Admin policy requires GPS Check-In to record this shop visit.' });
      return;
    }
    if (photoRequired && !b.photoUrl && user.role === 'SALESMAN') {
      res.status(400).json({ error: 'Admin policy requires a Shop Visit Photo to complete check-in.' });
      return;
    }

    // Rule: Prevent marking a shop Visited without real activity (order, payment, no-order reason, or check-in note/photo)
    const hasRealActivity =
      Boolean(b.orderId) ||
      Boolean(b.paymentId) ||
      Boolean(String(b.reason || '').trim()) ||
      Boolean(String(b.notes || '').trim()) ||
      Boolean(b.photoUrl) ||
      result === 'ORDER_RECEIVED' ||
      result === 'PAYMENT_COLLECTED' ||
      result === 'ORDER_AND_PAYMENT';
    if (!hasRealActivity) {
      res.status(400).json({
        error: 'दुकान को बिना वास्तविक गतिविधि (ऑर्डर, पेमेंट, नो-ऑर्डर कारण, फोटो या विज़िट रिमार्क) के Visited चिह्नित नहीं किया जा सकता।',
      });
      return;
    }

    const startTime = String(b.startTime || new Date().toISOString());
    const endTime = String(b.endTime || new Date().toISOString());
    const durationMinutes = Math.max(
      1,
      Math.round((new Date(endTime).getTime() - new Date(startTime).getTime()) / 60000) || 1
    );
    const prodRule = state.companySettings.rolePermissions?.productiveVisitRule || 'ORDER_OR_PAYMENT';
    const isProductive =
      prodRule === 'ORDER_ONLY'
        ? result === 'ORDER_RECEIVED' || result === 'ORDER_AND_PAYMENT'
        : prodRule === 'ORDER_AND_PAYMENT'
        ? result === 'ORDER_AND_PAYMENT'
        : result === 'ORDER_RECEIVED' || result === 'PAYMENT_COLLECTED' || result === 'ORDER_AND_PAYMENT';

    const visit: ShopVisitEntry = {
      id: `vis-${Date.now()}`,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      village: retailer.village,
      beatId: retailer.beatId || '',
      salesmanId: user.id,
      salesmanName: user.name,
      visitDate: String(b.visitDate || new Date().toISOString().slice(0, 10)),
      startTime,
      endTime,
      durationMinutes,
      result,
      reason: b.reason,
      notes: b.notes,
      shopkeeperFeedback: b.shopkeeperFeedback,
      nextFollowUpDate: b.nextFollowUpDate,
      nextFollowUpTime: b.nextFollowUpTime,
      followUpMethod: b.followUpMethod,
      photoUrl: b.photoUrl,
      gpsLocation: b.gpsLocation,
      gpsVerified,
      orderId: b.orderId,
      paymentId: b.paymentId,
      isProductive,
    };

    state.shopVisits.unshift(visit);
    retailer.lastVisitDate = visit.visitDate;

    // Auto-create Nil Visit entry if non-order visit
    if (!isProductive && b.result !== 'PAYMENT_COLLECTED') {
      const nilMap: Record<string, 'DUKAAN_BAND' | 'OWNER_ABSENT' | 'SUFFICIENT_STOCK' | 'PAYMENT_DISPUTE' | 'CALL_LATER'> = {
        SHOP_CLOSED: 'DUKAAN_BAND',
        SHOP_PERMANENTLY_CLOSED: 'DUKAAN_BAND',
        TEMPORARILY_CLOSED: 'DUKAAN_BAND',
        OWNER_NOT_AVAILABLE: 'OWNER_ABSENT',
        NO_STOCK_REQUIREMENT: 'SUFFICIENT_STOCK',
        OUTSTANDING_PAYMENT_ISSUE: 'PAYMENT_DISPUTE',
      };
      state.nilVisits.unshift({
        id: `nil-${Date.now()}`,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        village: retailer.village,
        salesmanId: user.id,
        salesmanName: user.name,
        reason: nilMap[result] || 'CALL_LATER',
        photoProofUrl: b.photoUrl,
        notes: [b.reason, b.notes].filter(Boolean).join(' — '),
        gpsLocation: b.gpsLocation,
        timestamp: new Date().toISOString(),
      });
    }

    // Auto-create FollowUp if scheduled during Visit Completion
    if (b.nextFollowUpDate) {
      state.followUps.unshift({
        id: `fu-${Date.now()}`,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        contactPerson: retailer.ownerName,
        phone: retailer.phone,
        village: retailer.village,
        salesmanId: user.id,
        salesmanName: user.name,
        previousVisitDate: visit.visitDate,
        followUpDate: String(b.nextFollowUpDate),
        followUpTime: String(b.nextFollowUpTime || '11:00'),
        method: b.followUpMethod || 'PHONE_CALL',
        reason: b.reason || result,
        notes: b.notes,
        priority: 'MEDIUM',
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      });
    }

    if (user.role === 'SALESMAN') {
      const visitAct =
        result === 'SHOP_CLOSED' || result === 'SHOP_PERMANENTLY_CLOSED' || result === 'TEMPORARILY_CLOSED'
          ? 'SHOP_CLOSED'
          : result === 'OWNER_NOT_AVAILABLE'
          ? 'CUSTOMER_NOT_AVAILABLE'
          : result === 'PAYMENT_COLLECTED'
          ? 'PAYMENT_COLLECTED'
          : 'VISIT_COMPLETED';
      recordEmployeeActivity(state, {
        employeeId: user.id,
        employeeCode: user.employeeId,
        employeeName: user.name,
        employeeRole: 'SALESMAN',
        activityType: visitAct,
        lat: b.gpsLocation?.lat ?? user.currentLocation?.lat,
        lng: b.gpsLocation?.lng ?? user.currentLocation?.lng,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        shopName: retailer.shopName,
        village: retailer.village,
        beatId: retailer.beatId,
        visitDurationSeconds: Math.max(60, durationMinutes * 60),
        status: result,
        remarks: b.reason || b.notes || result,
        timestamp: endTime,
      });
    }

    pushAudit(state, user, 'VISIT_LOG', `Visit: ${retailer.shopName}`, `${result}${b.reason ? ` (${b.reason})` : ''}`);
    saveState(state);
    res.status(201).json({ visit, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.post('/api/followups', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const retailer = state.retailers.find((r) => r.id === b.retailerId);
    const fu: FollowUpEntry = {
      id: `fu-${Date.now()}`,
      retailerId: retailer?.id || String(b.retailerId || ''),
      retailerName: retailer?.shopName || String(b.retailerName || 'Shop'),
      contactPerson: b.contactPerson || retailer?.ownerName || '',
      phone: b.phone || retailer?.phone || '',
      village: b.village || retailer?.village || '',
      salesmanId: user.id,
      salesmanName: user.name,
      previousVisitDate: b.previousVisitDate,
      followUpDate: String(b.followUpDate || new Date().toISOString().slice(0, 10)),
      followUpTime: String(b.followUpTime || '11:00'),
      method: b.method || 'PHONE_CALL',
      reason: String(b.reason || 'Follow-up required'),
      notes: b.notes,
      priority: b.priority || 'MEDIUM',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };
    state.followUps.unshift(fu);
    pushAudit(state, user, 'FOLLOWUP_LOG', `New Follow-up: ${fu.retailerName}`, `${fu.followUpDate} ${fu.followUpTime} (${fu.method})`);
    saveState(state);
    res.status(201).json({ followUp: fu, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.patch('/api/followups/:id', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const fu = state.followUps.find((f) => f.id === req.params.id);
    if (!fu) {
      res.status(404).json({ error: 'Follow-up not found.' });
      return;
    }
    const b = req.body || {};
    const nowIso = new Date().toISOString();

    if (b.completionResult) {
      // Preserve existing follow-up history & optionally schedule a NEW record if rescheduled!
      fu.status = 'COMPLETED';
      fu.completionResult = b.completionResult;
      fu.completionNote = b.completionNote;
      fu.completedAt = nowIso;
      if (b.relatedOrderId) fu.relatedOrderId = b.relatedOrderId;

      if (b.nextFollowUpDate) {
        state.followUps.unshift({
          id: `fu-${Date.now()}`,
          retailerId: fu.retailerId,
          retailerName: fu.retailerName,
          contactPerson: fu.contactPerson,
          phone: fu.phone,
          village: fu.village,
          salesmanId: fu.salesmanId,
          salesmanName: fu.salesmanName,
          previousVisitDate: nowIso.slice(0, 10),
          followUpDate: String(b.nextFollowUpDate),
          followUpTime: String(b.nextFollowUpTime || '11:00'),
          method: b.nextMethod || fu.method,
          reason: b.nextReason || fu.reason,
          notes: b.completionNote,
          priority: fu.priority,
          status: 'PENDING',
          createdAt: nowIso,
        });
      }
      pushAudit(state, user, 'FOLLOWUP_LOG', `Completed Follow-up: ${fu.retailerName}`, `${b.completionResult}`);
    } else {
      Object.assign(fu, b);
    }
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, user) });
  });

  app.delete('/api/followups/:id', requireAuth, (req: AuthedRequest, res) => {
    const reason = String(req.body?.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'कोई भी Follow-up बिना कारण के Delete नहीं किया जा सकता (Reason Mandatory)।' });
      return;
    }
    const state = loadState();
    const fu = state.followUps.find((f) => f.id === req.params.id);
    if (!fu) {
      res.status(404).json({ error: 'Follow-up not found.' });
      return;
    }
    if (fu.status === 'PENDING' && !isAdminRole(req.authUser!.role)) {
      res.status(403).json({ error: 'Pending follow-up को केवल Complete या Reschedule करें।' });
      return;
    }
    state.followUps = state.followUps.filter((f) => f.id !== req.params.id);
    pushAudit(state, req.authUser!, 'FOLLOWUP_LOG', `Removed Follow-up ${fu.retailerName}`, `Reason: ${reason}`);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/missed-visits', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    if (!b.retailerId || !b.reason) {
      res.status(400).json({ error: 'Shop and Missed Visit Reason are required.' });
      return;
    }
    const retailer = state.retailers.find((r) => r.id === b.retailerId);
    const mv: MissedVisitEntry = {
      id: `mv-${Date.now()}`,
      retailerId: retailer?.id || String(b.retailerId),
      retailerName: retailer?.shopName || String(b.retailerName || 'Shop'),
      village: retailer?.village || String(b.village || ''),
      salesmanId: user.id,
      salesmanName: user.name,
      date: String(b.date || new Date().toISOString().slice(0, 10)),
      reason: b.reason,
      notes: b.notes,
      timestamp: new Date().toISOString(),
    };
    state.missedVisits.unshift(mv);
    pushAudit(state, user, 'VISIT_LOG', `Missed Visit: ${mv.retailerName}`, `${mv.reason}${mv.notes ? ` - ${mv.notes}` : ''}`);
    saveState(state);
    res.status(201).json({ missedVisit: mv, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.post('/api/shop-notes', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const { retailerId, note } = req.body || {};
    if (!retailerId || !String(note || '').trim()) {
      res.status(400).json({ error: 'Shop ID and Note are required.' });
      return;
    }
    const entry: ShopNoteEntry = {
      id: `sn-${Date.now()}`,
      retailerId: String(retailerId),
      salesmanId: user.id,
      salesmanName: user.name,
      note: String(note).trim(),
      timestamp: new Date().toISOString(),
    };
    state.shopNotes.unshift(entry);
    saveState(state);
    res.status(201).json({ note: entry, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.post('/api/notifications/read', requireAuth, (req: AuthedRequest, res) => {
    const state = loadState();
    if (req.body?.all) {
      state.notifications.forEach((n) => (n.isRead = true));
    } else if (req.body?.id) {
      const n = state.notifications.find((x) => x.id === req.body.id);
      if (n) n.isRead = true;
    }
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  // Bulk Admin Tools + Broadcast + Legacy Backup + Reset
  app.post('/api/admin/bulk', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const { action } = req.body || {};
    let count = 0;

    if (action === 'APPROVE_ALL_RETAILERS') {
      state.retailers.forEach((r) => {
        if (r.status === 'PENDING_APPROVAL') {
          r.status = 'APPROVED';
          r.applicationStatus = 'APPROVED';
          r.creditLimit = r.requestedCreditLimit || r.creditLimit || 35000;
          count++;
        }
      });
    } else if (action === 'ADJUST_PRICES') {
      const delta = Number(req.body?.percentDelta || 0);
      const cat = req.body?.category;
      state.products.forEach((p) => {
        if (!cat || cat === 'ALL' || p.category === cat) {
          p.ratePerUnit = Number(((p.ratePerUnit || 0) * (1 + delta / 100)).toFixed(2));
          count++;
        }
      });
    } else if (action === 'REFILL_STOCK') {
      const th = Number(req.body?.thresholdCases ?? 90);
      const add = Number(req.body?.addCases ?? 100);
      state.products.forEach((p) => {
        if ((p.stockCases || 0) <= th) {
          p.stockCases = (p.stockCases || 0) + add;
          count++;
        }
      });
    } else if (action === 'ADJUST_CREDIT_LIMITS') {
      const delta = Number(req.body?.amountDelta || 0);
      state.retailers.forEach((r) => {
        if (r.status === 'APPROVED') {
          r.creditLimit = Math.max(5000, r.creditLimit + delta);
          count++;
        }
      });
    } else if (action === 'FREEZE_OVERDUE') {
      state.retailers.forEach((r) => {
        if (r.status === 'APPROVED' && r.currentDue > r.creditLimit) {
          r.status = 'BLOCKED';
          count++;
        }
      });
    } else if (action === 'ADVANCE_ORDERS') {
      const from = req.body?.fromStatus;
      const to = req.body?.toStatus;
      state.orders.forEach((o) => {
        if (o.status === from) {
          o.status = to;
          count++;
        }
      });
    } else if (action === 'BROADCAST') {
      pushNotif(state, {
        title: String(req.body?.title || 'Admin Broadcast'),
        message: String(req.body?.message || ''),
        hindiMessage: String(req.body?.message || ''),
        type: 'SCHEME',
        targetRole: 'ALL',
      });
      count = 1;
    }

    pushAudit(state, user, 'BULK_ACTION', `Admin Bulk: ${action}`, `Affected records: ${count}`);
    saveState(state);
    res.json({ count, bootstrap: buildBootstrapForUser(state, user) });
  });

  app.get('/api/admin/backup', requireAuth, requirePermission('SETTINGS', 'EXPORT'), (_req, res) => {
    const state = loadState();
    const safeUsers = state.users.map((u) => sanitizeUser(u, 'SUPER_ADMIN'));
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="monika-erp-backup-${new Date().toISOString().slice(0, 10)}.json"`);
    res.send(JSON.stringify({ ...state, users: safeUsers }, null, 2));
  });

  app.post('/api/admin/reset', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const fresh = resetStateToSeed();
    const admin = fresh.users.find((u) => isAdminRole(u.role))!;
    res.json({ bootstrap: buildBootstrapForUser(fresh, admin) });
  });

  // ==================== ENTERPRISE SUPER ADMIN ROUTES (SECTIONS 1–31) ====================

  // 1. Audit & Permanent History Immutability Protection
  app.delete('/api/audit-logs*', requireAuth, (_req, res) => {
    res.status(403).json({ error: 'Audit logs are strictly immutable and cannot be deleted.' });
  });
  app.patch('/api/audit-logs*', requireAuth, (_req, res) => {
    res.status(403).json({ error: 'Audit logs are strictly immutable and cannot be modified.' });
  });
  app.delete('/api/*-history*', requireAuth, (_req, res) => {
    res.status(403).json({ error: 'Permanent history & audit records cannot be deleted.' });
  });
  app.patch('/api/*-history*', requireAuth, (_req, res) => {
    res.status(403).json({ error: 'Permanent history & audit records cannot be modified.' });
  });

  // 2. Employee Account Lifecycle (Block / Disable / Suspend / Leave / Reactivate / Assign Role / Login ID)
  app.post('/api/users/:id/lifecycle', requireAuth, requirePermission('USERS', 'HOLD'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const target = state.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Only Super Admin can manage another Super Admin account.' });
      return;
    }
    if (target.role === 'SUPER_ADMIN' && req.body?.action !== 'CHANGE_LOGIN_ID') {
      res.status(403).json({ error: 'Primary SUPER_ADMIN account cannot be blocked, disabled, or suspended.' });
      return;
    }
    if (target.id === actor.id && ['TEMP_BLOCK', 'PERM_DISABLE', 'SUSPEND', 'DEACTIVATE', 'DISABLE_LOGIN'].includes(req.body?.action)) {
      res.status(400).json({ error: 'You cannot block or disable your own active session.' });
      return;
    }

    const action = String(req.body?.action || '').toUpperCase();
    const reason = String(req.body?.reason || '').trim();
    const now = new Date().toISOString();
    if (['TEMP_BLOCK', 'PERM_DISABLE', 'SUSPEND', 'DEACTIVATE', 'DISABLE_LOGIN'].includes(action) && !reason) {
      res.status(400).json({ error: 'A clear reason is mandatory for blocking, disabling, or suspending an account.' });
      return;
    }

    const oldStatus = `${target.status}/${target.employmentStatus || target.status}/blocked=${Boolean(target.isBlocked)}`;

    if (action === 'ACTIVATE' || action === 'REACTIVATE') {
      target.isBlocked = false;
      target.isDisabled = false;
      target.blockReason = undefined;
      target.status = 'ACTIVE';
      target.employmentStatus = 'ACTIVE';
      target.isApproved = true;
    } else if (action === 'DEACTIVATE') {
      target.status = 'INACTIVE';
      target.employmentStatus = 'INACTIVE';
      target.blockReason = reason;
      target.blockedBy = actor.name;
      target.blockedAt = now;
      revokeAllUserSessions(target.id);
    } else if (action === 'TEMP_BLOCK') {
      target.isBlocked = true;
      target.status = 'INACTIVE';
      target.blockReason = reason;
      target.blockedBy = actor.name;
      target.blockedAt = now;
      revokeAllUserSessions(target.id);
      pushAlert(state, {
        type: 'SUSPICIOUS_ACTIVITY',
        severity: 'MEDIUM',
        title: `User Temporarily Blocked: ${target.name}`,
        description: reason,
        relatedId: target.id,
      });
    } else if (action === 'PERM_DISABLE') {
      target.isDisabled = true;
      target.isBlocked = true;
      target.status = 'INACTIVE';
      target.employmentStatus = 'RESIGNED';
      target.blockReason = reason;
      target.blockedBy = actor.name;
      target.blockedAt = now;
      revokeAllUserSessions(target.id);
    } else if (action === 'SUSPEND') {
      target.employmentStatus = 'SUSPENDED';
      target.status = 'INACTIVE';
      target.isBlocked = true;
      target.blockReason = reason;
      target.blockedBy = actor.name;
      target.blockedAt = now;
      revokeAllUserSessions(target.id);
    } else if (action === 'PUT_LEAVE') {
      target.employmentStatus = 'ON_LEAVE';
      target.status = 'ON_LEAVE';
      target.blockReason = reason || 'On Approved Leave';
    } else if (action === 'DISABLE_LOGIN') {
      target.allowedLoginMethods = [];
      target.blockReason = reason;
      revokeAllUserSessions(target.id);
    } else if (action === 'ENABLE_LOGIN') {
      target.allowedLoginMethods = ['PASSWORD', 'EMAIL_OTP'];
      target.isBlocked = false;
      target.isDisabled = false;
      target.status = 'ACTIVE';
      target.employmentStatus = 'ACTIVE';
    } else if (action === 'ASSIGN_ROLE') {
      const nextRole = req.body?.role as UserRole;
      if (!nextRole) {
        res.status(400).json({ error: 'Target role is required.' });
        return;
      }
      if (nextRole === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
        res.status(403).json({ error: 'Only SUPER_ADMIN can promote to SUPER_ADMIN.' });
        return;
      }
      target.role = nextRole;
      if (req.body?.templateKey && ROLE_TEMPLATES[req.body.templateKey as PermissionTemplateKey]) {
        target.permissionProfile = {
          ...(target.permissionProfile || { templateKey: req.body.templateKey as PermissionTemplateKey }),
          templateKey: req.body.templateKey as PermissionTemplateKey,
          updatedAt: now,
          updatedBy: actor.name,
        };
      }
    } else if (action === 'CHANGE_LOGIN_ID') {
      const nextUsername = String(req.body?.username || '').trim().toLowerCase();
      if (!nextUsername) {
        res.status(400).json({ error: 'New Login ID is required.' });
        return;
      }
      if (state.users.some((u) => u.id !== target.id && (u.username || '').toLowerCase() === nextUsername)) {
        res.status(409).json({ error: 'Login ID already in use.' });
        return;
      }
      target.username = nextUsername;
    } else {
      res.status(400).json({ error: `Unsupported lifecycle action: ${action}` });
      return;
    }

    const newStatus = `${target.status}/${target.employmentStatus || target.status}/blocked=${Boolean(target.isBlocked)}`;
    pushAudit(state, actor, 'SECURITY_EVENT', `Account ${action}: ${target.name}`, reason || `Changed to ${newStatus}`, {
      module: 'USERS',
      oldValue: oldStatus,
      newValue: newStatus,
      reason,
      relatedId: target.id,
    });
    saveState(state);
    res.json({ user: sanitizeUser(target, actor.role, actor.id, req.effectivePermissions), bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 3. Employee Password Reset (One-Time Temp Password OR Secure Reset Link — ZERO plaintext storage)
  app.post('/api/users/:id/reset-password', requireAuth, requirePermission('USERS', 'EDIT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const target = state.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Super Admin password cannot be reset by ordinary Admin.' });
      return;
    }
    const mode = req.body?.mode === 'RESET_LINK' ? 'RESET_LINK' : 'TEMP_PASSWORD';
    const now = new Date().toISOString();

    if (mode === 'RESET_LINK') {
      const { token, expiresAt } = createPasswordResetToken(target.id, target.email, actor.name);
      target.mustChangePassword = true;
      pushAudit(state, actor, 'SECURITY_EVENT', `Issued Reset Link: ${target.name}`, `Valid until ${new Date(expiresAt).toLocaleString()}`, { module: 'USERS', relatedId: target.id });
      saveState(state);
      res.json({
        mode: 'RESET_LINK',
        resetToken: token,
        resetUrl: `/?resetToken=${token}`,
        expiresAt,
        smtpConfigured: state.securityPolicy.smtpConfigured,
        bootstrap: buildBootstrapForUser(state, actor),
      });
      return;
    }

    const tempPassword = String(req.body?.tempPassword || `Mi@${Math.floor(100000 + Math.random() * 900000)}`);
    const policyErr = validatePasswordAgainstPolicy(tempPassword, state.securityPolicy);
    if (policyErr) {
      res.status(400).json({ error: policyErr });
      return;
    }
    target.passwordHash = hashPassword(tempPassword);
    target.mustChangePassword = true;
    target.passwordLastChangedAt = now;
    revokeAllUserSessions(target.id);
    clearLoginAttempts(target.username || target.phone);
    if (target.email) clearLoginAttempts(target.email);

    pushAudit(state, actor, 'SECURITY_EVENT', `Issued Temp Password: ${target.name}`, 'Temporary password generated & existing sessions revoked', { module: 'USERS', relatedId: target.id });
    saveState(state);
    res.json({
      mode: 'TEMP_PASSWORD',
      tempPassword,
      loginId: target.username || target.employeeId,
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });

  // 4. Central Granular RBAC & Permissions APIs
  app.get('/api/permissions/templates', requireAuth, (_req, res) => {
    res.json({
      templates: ROLE_TEMPLATES,
      modules: PERMISSION_MODULES,
      actions: PERMISSION_ACTIONS,
      sensitiveFields: SENSITIVE_FIELDS,
    });
  });

  app.get('/api/permissions/preview/:userId', requireAuth, requirePermission('ROLES', 'VIEW'), (req: AuthedRequest, res) => {
    const state = loadState();
    const target = state.users.find((u) => u.id === req.params.userId);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const summary = resolveEffectivePermissions(target, state.temporaryPermissions, state.companySettings.rolePermissions);
    res.json({ user: sanitizeUser(target, req.authUser!.role, req.authUser!.id), effectivePermissions: summary });
  });

  app.put('/api/users/:id/permissions', requireAuth, requirePermission('ROLES', 'MANAGE_ACCESS'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const target = state.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (target.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Super Admin permissions cannot be modified by ordinary Admin.' });
      return;
    }
    const { templateKey, modules, fields, reason } = req.body || {};
    const now = new Date().toISOString();
    const oldTpl = target.permissionProfile?.templateKey || 'DEFAULT';

    target.permissionProfile = {
      templateKey: (templateKey || target.permissionProfile?.templateKey || 'CUSTOM_ROLE') as PermissionTemplateKey,
      modules: modules !== undefined ? modules : target.permissionProfile?.modules,
      fields: fields !== undefined ? fields : target.permissionProfile?.fields,
      updatedAt: now,
      updatedBy: actor.name,
    };

    state.accessHistory.unshift({
      id: `ach-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: target.id,
      userName: target.name,
      action: 'MATRIX_UPDATED',
      summary: `Template: ${target.permissionProfile.templateKey} · Custom Module/Field rules updated`,
      changedBy: actor.name,
      timestamp: now,
      reason: reason ? String(reason) : undefined,
    });
    if (state.accessHistory.length > 400) state.accessHistory.length = 400;

    pushAlert(state, {
      type: 'PERMISSION_CHANGE',
      severity: 'MEDIUM',
      title: `Permissions Updated: ${target.name}`,
      description: `${actor.name} updated access profile (${oldTpl} → ${target.permissionProfile.templateKey}).`,
      relatedId: target.id,
    });
    pushAudit(state, actor, 'PERMISSION_UPDATE', `RBAC Updated: ${target.name}`, `${oldTpl} → ${target.permissionProfile.templateKey}`, {
      module: 'ROLES',
      oldValue: oldTpl,
      newValue: target.permissionProfile.templateKey,
      reason: reason ? String(reason) : 'Granular matrix updated',
      relatedId: target.id,
    });
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/permissions/copy', requireAuth, requirePermission('ROLES', 'MANAGE_ACCESS'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const { sourceUserId, targetUserId, reason } = req.body || {};
    const src = state.users.find((u) => u.id === sourceUserId);
    const dst = state.users.find((u) => u.id === targetUserId);
    if (!src || !dst) {
      res.status(404).json({ error: 'Source or Target user not found.' });
      return;
    }
    if (dst.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Super Admin permissions cannot be overwritten by ordinary Admin.' });
      return;
    }
    const srcEffective = resolveEffectivePermissions(src, state.temporaryPermissions, state.companySettings.rolePermissions);
    const now = new Date().toISOString();
    dst.permissionProfile = {
      templateKey: srcEffective.templateKey,
      modules: structuredClone(srcEffective.modules),
      fields: structuredClone(srcEffective.fields),
      copiedFromUserId: src.id,
      updatedAt: now,
      updatedBy: actor.name,
    };
    state.accessHistory.unshift({
      id: `ach-${Date.now()}`,
      userId: dst.id,
      userName: dst.name,
      action: 'COPIED_FROM_USER',
      summary: `Copied full module & field permissions from ${src.name} (${src.role})`,
      changedBy: actor.name,
      timestamp: now,
      reason: reason ? String(reason) : undefined,
    });
    pushAudit(state, actor, 'PERMISSION_UPDATE', `Copied Permissions: ${src.name} → ${dst.name}`, reason || 'Cloned RBAC profile', { module: 'ROLES', relatedId: dst.id });
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/permissions/temporary', requireAuth, requirePermission('ROLES', 'MANAGE_ACCESS'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const { userId, module, actions, durationHours, expiresAt, shopId, reason } = req.body || {};
    const target = state.users.find((u) => u.id === userId);
    if (!target || !module || !Array.isArray(actions) || actions.length === 0 || !reason) {
      res.status(400).json({ error: 'User, module, at least one action, and reason are required.' });
      return;
    }
    const now = new Date();
    const expIso = expiresAt
      ? new Date(String(expiresAt)).toISOString()
      : new Date(now.getTime() + Math.max(1, Number(durationHours || 24)) * 3600 * 1000).toISOString();
    const shop = shopId ? state.retailers.find((r) => r.id === shopId) : undefined;
    const grant: TemporaryPermissionGrant = {
      id: `tpg-${Date.now()}`,
      userId: target.id,
      userName: target.name,
      module: module as PermissionModule,
      actions: actions as PermissionAction[],
      shopId: shop?.id,
      shopName: shop?.shopName,
      reason: String(reason),
      grantedBy: actor.name,
      grantedAt: now.toISOString(),
      expiresAt: expIso,
      revoked: false,
    };
    state.temporaryPermissions.unshift(grant);
    state.accessHistory.unshift({
      id: `ach-${Date.now() + 1}`,
      userId: target.id,
      userName: target.name,
      action: 'TEMP_GRANTED',
      summary: `Temporary ${module} [${actions.join(', ')}] until ${new Date(expIso).toLocaleString()}${shop ? ` (Shop: ${shop.shopName})` : ''}`,
      changedBy: actor.name,
      timestamp: now.toISOString(),
      reason: String(reason),
    });
    pushNotif(state, {
      title: `Temporary Access Granted (${module})`,
      message: `${actor.name} granted temporary ${actions.join(', ')} on ${module} until ${new Date(expIso).toLocaleString()}.`,
      hindiMessage: `आपको अस्थायी अनुमति (${module}) दी गई है।`,
      type: 'ORDER',
      targetRole: target.role,
      targetUserId: target.id,
    });
    pushAudit(state, actor, 'PERMISSION_UPDATE', `Temp Grant: ${target.name}`, `${module} [${actions.join(',')}] expires ${expIso}`, { module: 'ROLES', relatedId: grant.id });
    saveState(state);
    res.status(201).json({ grant, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/permissions/temporary/:id/revoke', requireAuth, requirePermission('ROLES', 'MANAGE_ACCESS'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const grant = state.temporaryPermissions.find((g) => g.id === req.params.id);
    if (!grant) {
      res.status(404).json({ error: 'Temporary permission grant not found.' });
      return;
    }
    const now = new Date().toISOString();
    grant.revoked = true;
    grant.revokedAt = now;
    grant.revokedBy = actor.name;
    state.accessHistory.unshift({
      id: `ach-${Date.now()}`,
      userId: grant.userId,
      userName: grant.userName,
      action: 'TEMP_REVOKED',
      summary: `Revoked temporary ${grant.module} [${grant.actions.join(', ')}]`,
      changedBy: actor.name,
      timestamp: now,
    });
    pushAudit(state, actor, 'PERMISSION_UPDATE', `Temp Access Revoked: ${grant.userName}`, `${grant.module} [${grant.actions.join(',')}]`, { module: 'ROLES', relatedId: grant.id });
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 5. Work Reassignment (Orders, Shops, Follow-ups, Complaints) without wiping history
  app.post('/api/admin/reassign-work', requireAuth, requirePermission('MONITORING', 'REASSIGN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const { fromUserId, toUserId, targetType, itemIds, reason } = req.body || {};
    const toUser = state.users.find((u) => u.id === toUserId);
    const fromUser = fromUserId ? state.users.find((u) => u.id === fromUserId) : undefined;
    if (!toUser) {
      res.status(404).json({ error: 'Target assignee user not found.' });
      return;
    }
    const idSet = Array.isArray(itemIds) && itemIds.length > 0 ? new Set<string>(itemIds) : null;
    let movedCount = 0;

    if (targetType === 'SHOPS' || targetType === 'ALL') {
      state.retailers.forEach((r) => {
        if ((idSet && idSet.has(r.id)) || (!idSet && fromUser && r.assignedSalesmanId === fromUser.id)) {
          r.assignedSalesmanId = toUser.id;
          movedCount++;
        }
      });
    }
    if (targetType === 'ORDERS' || targetType === 'ALL') {
      state.orders.forEach((o) => {
        if (['DELIVERED', 'CANCELLED'].includes(o.status)) return;
        const match = idSet
          ? idSet.has(o.id)
          : fromUser && (o.salesmanId === fromUser.id || o.packerId === fromUser.id || o.billerId === fromUser.id || o.deliveryBoyId === fromUser.id);
        if (!match) return;
        if (toUser.role === 'PACKER') {
          o.packerId = toUser.id;
          o.packerName = toUser.name;
        } else if (toUser.role === 'BILLER') {
          o.billerId = toUser.id;
          o.billerName = toUser.name;
        } else if (toUser.role === 'DELIVERY_BOY') {
          o.deliveryBoyId = toUser.id;
          o.deliveryBoyName = toUser.name;
          o.deliveryBoyPhone = toUser.phone;
          o.assignedVehicle = toUser.assignedVehicle;
        } else {
          o.salesmanId = toUser.id;
          o.salesmanName = toUser.name;
        }
        movedCount++;
      });
    }
    if (targetType === 'FOLLOWUPS' || targetType === 'ALL') {
      state.followUps.forEach((f) => {
        if (f.status !== 'PENDING') return;
        if ((idSet && idSet.has(f.id)) || (!idSet && fromUser && f.salesmanId === fromUser.id)) {
          f.salesmanId = toUser.id;
          f.salesmanName = toUser.name;
          movedCount++;
        }
      });
    }
    if (targetType === 'COMPLAINTS' || targetType === 'ALL') {
      state.complaints.forEach((c) => {
        if (['RESOLVED', 'CLOSED'].includes(c.status)) return;
        if ((idSet && idSet.has(c.id)) || (!idSet && fromUser && c.assignedToUserId === fromUser.id)) {
          c.assignedToUserId = toUser.id;
          c.assignedToName = toUser.name;
          c.assignedRole = toUser.role;
          movedCount++;
        }
      });
    }

    pushNotif(state, {
      title: `Work Reassigned (${movedCount} items)`,
      message: `${actor.name} assigned ${movedCount} ${targetType || 'pending'} item(s) to ${toUser.name}.`,
      hindiMessage: `कार्य हस्तांतरण: ${movedCount} लंबित कार्य ${toUser.name} को सौंपे गए।`,
      type: 'ORDER',
      targetRole: toUser.role,
      targetUserId: toUser.id,
    });
    pushAudit(state, actor, 'WORK_REASSIGN', `Reassigned ${movedCount} ${targetType || 'items'} → ${toUser.name}`, reason || 'Workload balancing', {
      module: 'MONITORING',
      oldValue: fromUser?.name || 'Pool',
      newValue: toUser.name,
      reason: String(reason || 'Admin reassignment'),
    });
    saveState(state);
    res.json({ movedCount, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 6. Complete Admin Order Editor (Items, Qty, Priority, Assignees, Delivery Date — Strict Post-Bill & Post-Dispatch Lock)
  app.post('/api/admin/orders/:id/edit-full', requireAuth, requirePermission('ORDERS', 'EDIT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const reason = String(req.body?.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'Mandatory Edit Reason is required for order modification.' });
      return;
    }

    const oldTotal = order.totalAmount;
    const oldSummary = `${order.items.length} items | ₹${oldTotal} | Status: ${order.status}`;
    const b = req.body || {};
    const now = new Date().toISOString();
    const hasItemPayload = Array.isArray(b.items) && b.items.length > 0;

    // Strict Post-Invoice & Post-Dispatch Protection
    if (hasItemPayload && Boolean(order.busyInvoiceNumber)) {
      res.status(400).json({
        error: `BUSY Invoice (${order.busyInvoiceNumber}) जारी होने के बाद ऑर्डर आइटम/मात्रा/दर सीधे नहीं बदले जा सकते। कृपया Bill Correction या Credit/Debit Note का उपयोग करें।`,
      });
      return;
    }
    if (hasItemPayload && (order.status === 'OUT_FOR_DELIVERY' || order.status === 'DELIVERED')) {
      res.status(400).json({
        error: `ऑर्डर ${order.status} हो चुका है — डिस्पैच या डिलीवरी के बाद आइटम/मात्रा संशोधित नहीं की जा सकती। कृपया Return/Replacement या Credit Note दर्ज करें।`,
      });
      return;
    }

    if (hasItemPayload) {
      const updatedItems: OrderItem[] = [];
      for (const ri of b.items) {
        const prod = state.products.find((p) => p.id === ri.productId);
        if (!prod) continue;
        const existing = order.items.find((x) => x.productId === ri.productId);
        const cp = prod.casePack || 1;
        const cartons = Math.max(0, Number(ri.cartons ?? existing?.cartons ?? 0));
        const pieces = Math.max(0, Number(ri.pieces ?? existing?.pieces ?? 0));
        const qty = ri.quantity !== undefined ? Math.max(0, Number(ri.quantity)) : cartons * cp + pieces;
        const rate = Number(ri.rate ?? existing?.rate ?? prod.ratePerUnit ?? 0);
        updatedItems.push({
          productId: prod.id,
          productName: prod.name,
          company: prod.company,
          unit: prod.unit,
          casePack: cp,
          cartons: Math.floor(qty / cp),
          pieces: qty % cp,
          originalCartons: existing?.originalCartons ?? existing?.cartons ?? Math.floor(qty / cp),
          originalPieces: existing?.originalPieces ?? existing?.pieces ?? (qty % cp),
          originalQuantity: existing?.originalQuantity ?? existing?.quantity ?? qty,
          quantity: qty,
          packedCartons: existing?.packedQuantity !== undefined ? Math.floor(qty / cp) : undefined,
          packedPieces: existing?.packedQuantity !== undefined ? (qty % cp) : undefined,
          packedQuantity: existing?.packedQuantity !== undefined ? qty : undefined,
          rate,
          total: Number((rate * qty).toFixed(2)),
          quantityChangeReason: existing && existing.quantity !== qty ? reason : existing?.quantityChangeReason,
          quantityChangedBy: existing && existing.quantity !== qty ? actor.name : existing?.quantityChangedBy,
          quantityChangedAt: existing && existing.quantity !== qty ? now : existing?.quantityChangedAt,
        });
      }
      order.originalTotalAmount = order.originalTotalAmount ?? order.totalAmount;
      order.items = updatedItems;
      const totals = recalculateOrderTotalsServer(order, state, false);
      order.subtotal = totals.subtotal;
      order.schemeDiscount = totals.schemeDiscount;
      order.taxAmount = totals.taxAmount;
      order.totalAmount = totals.totalAmount;
    }

    if (b.packingPriority) {
      order.packingPriority = b.packingPriority;
      order.isEmergency = b.packingPriority === 'URGENT';
    }
    if (b.expectedDeliveryDate) {
      order.expectedDeliveryDate = String(b.expectedDeliveryDate);
    }
    if (b.deliveryNotes !== undefined) {
      order.deliveryNotes = String(b.deliveryNotes);
    }
    if (b.packerId !== undefined) {
      const p = state.users.find((u) => u.id === b.packerId);
      order.packerId = p?.id;
      order.packerName = p?.name;
    }
    if (b.billerId !== undefined) {
      const bl = state.users.find((u) => u.id === b.billerId);
      order.billerId = bl?.id;
      order.billerName = bl?.name;
    }
    if (b.deliveryBoyId !== undefined) {
      const db = state.users.find((u) => u.id === b.deliveryBoyId);
      order.deliveryBoyId = db?.id;
      order.deliveryBoyName = db?.name;
      order.deliveryBoyPhone = db?.phone;
      order.assignedVehicle = db?.assignedVehicle;
    }

    // Invoice immutability protection: never silently overwrite issued BUSY bill
    const isBilled = Boolean(order.busyInvoiceNumber);
    if (isBilled && order.totalAmount !== oldTotal) {
      order.invoiceStatus = 'AMENDMENT_REQUIRED';
      order.busyAdjustmentStatus = 'PENDING_BUSY_AMENDMENT';
      const ret = state.retailers.find((r) => r.id === order.retailerId);
      if (ret) {
        const diff = Number((order.totalAmount - oldTotal).toFixed(2));
        ret.currentDue = Math.max(0, Number((ret.currentDue + diff).toFixed(2)));
      }
      pushAlert(state, {
        type: 'BILL_CORRECTION',
        severity: 'HIGH',
        title: `Billed Order Edited: ${order.busyInvoiceNumber}`,
        description: `Admin modified billed order ${order.orderNumber} (₹${oldTotal} → ₹${order.totalAmount}). Update BUSY invoice or issue Credit/Debit note.`,
        relatedId: order.id,
      });
    }

    order.statusTimeline = [
      ...(order.statusTimeline || []),
      {
        step: 'ADMIN_ORDER_EDIT',
        label: `Edited by ${actor.name}${isBilled ? ' (BUSY Amendment Flagged)' : ''}`,
        timestamp: now,
        actorName: actor.name,
        note: reason,
      },
    ];
    pushAudit(state, actor, 'ADMIN_APPROVAL', `Edited Order ${order.orderNumber}`, reason, {
      module: 'ORDERS',
      oldValue: oldSummary,
      newValue: `${order.items.length} items | ₹${order.totalAmount} | Priority: ${order.packingPriority || 'NORMAL'}`,
      reason,
      relatedId: order.id,
      amount: order.totalAmount,
    });
    saveState(state);
    res.json({ order, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 7. Credit / Debit Notes & Financial Reconciliation
  app.post('/api/admin/credit-debit-notes', requireAuth, requirePermission('FINANCE', 'ADD'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const ret = state.retailers.find((r) => r.id === b.retailerId);
    const amount = Number(b.amount || 0);
    const reason = String(b.reason || '').trim();
    if (!ret || !Number.isFinite(amount) || amount <= 0 || !reason) {
      res.status(400).json({ error: 'Shopkeeper, positive amount, and reason are required.' });
      return;
    }
    const type = b.type === 'DEBIT_NOTE' ? 'DEBIT_NOTE' : 'CREDIT_NOTE';
    const order = b.orderId ? state.orders.find((o) => o.id === b.orderId) : undefined;
    const prefix = type === 'CREDIT_NOTE' ? 'CN' : 'DN';
    const now = new Date().toISOString();
    const applyNow = b.applyImmediately !== false;
    const note: CreditDebitNote = {
      id: `cdn-${Date.now()}`,
      noteNumber: `${prefix}-${new Date().getFullYear()}-${String(state.creditDebitNotes.length + 1).padStart(4, '0')}`,
      type,
      retailerId: ret.id,
      retailerName: ret.shopName,
      orderId: order?.id,
      orderNumber: order?.orderNumber,
      invoiceNumber: order?.busyInvoiceNumber || b.invoiceNumber,
      amount,
      reason,
      status: applyNow ? 'APPLIED' : 'OPEN',
      createdBy: actor.name,
      createdAt: now,
      approvedBy: applyNow ? actor.name : undefined,
      approvedAt: applyNow ? now : undefined,
    };
    state.creditDebitNotes.unshift(note);
    if (applyNow) {
      ret.currentDue =
        type === 'CREDIT_NOTE'
          ? Math.max(0, Number((ret.currentDue - amount).toFixed(2)))
          : Number((ret.currentDue + amount).toFixed(2));
    }
    pushAudit(state, actor, 'CREDIT_DEBIT_NOTE', `${note.noteNumber} (${type})`, `${ret.shopName}: ₹${amount} (${reason})`, {
      module: 'FINANCE',
      amount,
      reason,
      relatedId: note.id,
    });
    saveState(state);
    res.status(201).json({ note, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/admin/credit-debit-notes/:id', requireAuth, requirePermission('FINANCE', 'APPROVE'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const note = state.creditDebitNotes.find((n) => n.id === req.params.id);
    if (!note) {
      res.status(404).json({ error: 'Credit/Debit note not found.' });
      return;
    }
    const nextStatus = req.body?.status as CreditDebitNote['status'];
    if (nextStatus === 'APPLIED' && note.status === 'OPEN') {
      const ret = state.retailers.find((r) => r.id === note.retailerId);
      if (ret) {
        ret.currentDue =
          note.type === 'CREDIT_NOTE'
            ? Math.max(0, Number((ret.currentDue - note.amount).toFixed(2)))
            : Number((ret.currentDue + note.amount).toFixed(2));
      }
      note.status = 'APPLIED';
      note.approvedBy = actor.name;
      note.approvedAt = new Date().toISOString();
    } else if (nextStatus === 'CANCELLED' && note.status === 'OPEN') {
      note.status = 'CANCELLED';
    }
    pushAudit(state, actor, 'CREDIT_DEBIT_NOTE', `Note ${note.noteNumber} → ${note.status}`, note.reason, { module: 'FINANCE', relatedId: note.id });
    saveState(state);
    res.json({ note, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.get('/api/admin/financial-reconciliation', requireAuth, requirePermission('FINANCE', 'VIEW'), (_req, res) => {
    const state = loadState();
    const billedOrders = state.orders.filter((o) => Boolean(o.busyInvoiceNumber));
    const erpBilledTotal = billedOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const busyBilledTotal = billedOrders.reduce((s, o) => s + (o.busyInvoiceAmount ?? o.totalAmount ?? 0), 0);
    const mismatches = billedOrders
      .filter((o) => Math.abs((o.busyInvoiceAmount ?? o.totalAmount) - o.totalAmount) > 0.5 || o.busyAdjustmentStatus === 'PENDING_BUSY_AMENDMENT')
      .map((o) => ({
        orderId: o.id,
        orderNumber: o.orderNumber,
        retailerName: o.retailerName,
        busyInvoiceNumber: o.busyInvoiceNumber,
        erpAmount: o.totalAmount,
        busyAmount: o.busyInvoiceAmount ?? o.totalAmount,
        difference: Number(((o.busyInvoiceAmount ?? o.totalAmount) - o.totalAmount).toFixed(2)),
        adjustmentStatus: o.busyAdjustmentStatus || 'NONE',
      }));
    const unbilledPacked = state.orders.filter((o) => ['PACKED', 'PENDING_BILLING'].includes(o.status) && !o.busyInvoiceNumber);
    const verifiedPaymentsTotal = state.payments.filter((p) => p.status === 'VERIFIED').reduce((s, p) => s + p.amount, 0);
    const pendingPaymentsTotal = state.payments.filter((p) => p.status === 'PENDING_APPROVAL').reduce((s, p) => s + p.amount, 0);
    const reversedPaymentsTotal = state.payments.filter((p) => p.status === 'REVERSED').reduce((s, p) => s + p.amount, 0);
    const appliedCredits = state.creditDebitNotes.filter((n) => n.status === 'APPLIED' && n.type === 'CREDIT_NOTE').reduce((s, n) => s + n.amount, 0);
    const appliedDebits = state.creditDebitNotes.filter((n) => n.status === 'APPLIED' && n.type === 'DEBIT_NOTE').reduce((s, n) => s + n.amount, 0);
    const totalOutstanding = state.retailers.reduce((s, r) => s + (r.currentDue || 0), 0);

    res.json({
      erpBilledTotal: Number(erpBilledTotal.toFixed(2)),
      busyBilledTotal: Number(busyBilledTotal.toFixed(2)),
      billingVariance: Number((busyBilledTotal - erpBilledTotal).toFixed(2)),
      verifiedPaymentsTotal: Number(verifiedPaymentsTotal.toFixed(2)),
      pendingPaymentsTotal: Number(pendingPaymentsTotal.toFixed(2)),
      reversedPaymentsTotal: Number(reversedPaymentsTotal.toFixed(2)),
      appliedCredits: Number(appliedCredits.toFixed(2)),
      appliedDebits: Number(appliedDebits.toFixed(2)),
      totalOutstanding: Number(totalOutstanding.toFixed(2)),
      mismatches,
      unbilledPackedCount: unbilledPacked.length,
      busyIntegrationNote: 'Local BUSY Invoice Reconciliation active; live external BUSY API auto-sync requires BUSY API server URL/credentials.',
    });
  });

  // 8. Shopkeeper 7-Mode Hold & Restriction Controls
  app.post('/api/retailers/:id/restriction', requireAuth, requirePermission('SHOPKEEPERS', 'HOLD'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    const {
      mode,
      active,
      reason,
      releaseCondition,
      creditLimitMode,
      creditLimit,
      holdStartDate,
      holdEndDate,
      allowCashOnlyOverride,
    } = req.body || {};
    const now = new Date().toISOString();
    const trimmedReason = String(reason || '').trim();
    const nextHistoryEntry = (entryMode: string, isOn: boolean) => {
      ret.holdHistory = [
        {
          id: `hh-${Date.now()}`,
          mode: entryMode,
          active: isOn,
          reason: trimmedReason || 'Updated access control',
          startDate: holdStartDate ? String(holdStartDate) : undefined,
          endDate: holdEndDate ? String(holdEndDate) : undefined,
          actorName: actor.name,
          timestamp: now,
        },
        ...(ret.holdHistory || []),
      ].slice(0, 40);
    };

    const sevenModes = new Set([
      'ACTIVE',
      'ORDER_HOLD',
      'TEMPORARY_HOLD',
      'PAYMENT_HOLD',
      'CREDIT_HOLD',
      'LOGIN_BLOCK',
      'INACTIVE_CLOSED',
    ]);

    if (sevenModes.has(String(mode))) {
      const m = String(mode) as NonNullable<Retailer['holdMode']>;
      if (m !== 'ACTIVE' && !trimmedReason) {
        res.status(400).json({ error: `${m} के लिए कारण (Mandatory Reason) दर्ज करना आवश्यक है।` });
        return;
      }
      if (m === 'TEMPORARY_HOLD' && holdStartDate && holdEndDate && String(holdEndDate) < String(holdStartDate)) {
        res.status(400).json({ error: 'Hold End Date cannot be earlier than Start Date.' });
        return;
      }
      ret.holdMode = m;
      ret.holdStartDate = m === 'TEMPORARY_HOLD' && holdStartDate ? String(holdStartDate) : undefined;
      ret.holdEndDate = m === 'TEMPORARY_HOLD' && holdEndDate ? String(holdEndDate) : undefined;
      ret.allowCashOnlyOverride = m === 'CREDIT_HOLD' ? Boolean(allowCashOnlyOverride) : false;

      if (m === 'ACTIVE') {
        ret.orderLocked = false;
        ret.orderLockReason = undefined;
        ret.orderUnlockCondition = undefined;
        ret.manualHold = false;
        ret.manualHoldReason = undefined;
        ret.fullLoginLocked = false;
        ret.fullLockReason = undefined;
        ret.creditLimitMode = 'ALLOW_ABOVE';
        if (ret.status === 'BLOCKED') ret.status = 'APPROVED';
      } else if (m === 'LOGIN_BLOCK' || m === 'INACTIVE_CLOSED') {
        ret.fullLoginLocked = true;
        ret.fullLockReason = trimmedReason;
        ret.fullLockedBy = actor.name;
        ret.fullLockedAt = now;
        ret.orderLocked = true;
        ret.orderLockReason = trimmedReason;
        ret.status = 'BLOCKED';
        const retUser = state.users.find((u) => u.retailerId === ret.id);
        if (retUser) revokeAllUserSessions(retUser.id);
      } else if (m === 'CREDIT_HOLD') {
        ret.fullLoginLocked = false;
        if (ret.status === 'BLOCKED') ret.status = 'APPROVED';
        ret.orderLocked = !ret.allowCashOnlyOverride;
        ret.orderLockReason = trimmedReason;
        ret.orderUnlockCondition = String(releaseCondition || 'Clear overdue balance or use Prepaid mode');
        ret.creditLimitMode = ret.allowCashOnlyOverride ? 'BLOCK_CREDIT_ALLOW_PREPAID' : 'BLOCK_ALL_ABOVE';
      } else {
        // ORDER_HOLD, TEMPORARY_HOLD, PAYMENT_HOLD
        ret.fullLoginLocked = false;
        if (ret.status === 'BLOCKED') ret.status = 'APPROVED';
        ret.orderLocked = true;
        ret.orderLockReason = trimmedReason;
        ret.orderUnlockCondition = String(releaseCondition || (m === 'PAYMENT_HOLD' ? 'Clear overdue payment' : 'Admin approval required'));
        ret.orderLockedBy = actor.name;
        ret.orderLockedAt = now;
        ret.manualHold = m === 'ORDER_HOLD';
        ret.manualHoldReason = m === 'ORDER_HOLD' ? trimmedReason : undefined;
      }
      nextHistoryEntry(m, m !== 'ACTIVE');
    } else if (mode === 'MANUAL_HOLD') {
      if (active) {
        if (!trimmedReason) {
          res.status(400).json({ error: 'Manual Hold Reason is mandatory.' });
          return;
        }
        ret.holdMode = 'ORDER_HOLD';
        ret.manualHold = true;
        ret.manualHoldReason = trimmedReason;
        ret.manualHoldReleaseCondition = String(releaseCondition || 'Admin approval required').trim();
        ret.manualHoldBy = actor.name;
        ret.manualHoldAt = now;
        nextHistoryEntry('ORDER_HOLD', true);
      } else {
        ret.holdMode = 'ACTIVE';
        ret.manualHold = false;
        ret.manualHoldReason = undefined;
        ret.manualHoldReleaseCondition = undefined;
        nextHistoryEntry('ACTIVE', false);
      }
    } else if (mode === 'CREDIT_LIMIT_MODE') {
      if (creditLimit !== undefined && Number.isFinite(Number(creditLimit))) {
        ret.creditLimit = Math.max(0, Number(creditLimit));
      }
      ret.creditLimitMode = creditLimitMode || 'BLOCK_ALL_ABOVE';
      if (ret.creditLimitMode !== 'ALLOW_ABOVE') {
        ret.holdMode = 'CREDIT_HOLD';
        ret.allowCashOnlyOverride = ret.creditLimitMode === 'BLOCK_CREDIT_ALLOW_PREPAID';
      }
      nextHistoryEntry(ret.holdMode || 'CREDIT_LIMIT_MODE', ret.creditLimitMode !== 'ALLOW_ABOVE');
    } else if (mode === 'TEMP_ORDER_HOLD') {
      if (active) {
        if (!trimmedReason) {
          res.status(400).json({ error: 'Order Hold Reason is mandatory.' });
          return;
        }
        ret.holdMode = 'TEMPORARY_HOLD';
        ret.orderLocked = true;
        ret.orderLockReason = trimmedReason;
        ret.orderUnlockCondition = String(releaseCondition || 'Clear overdue bills');
        ret.orderLockedBy = actor.name;
        ret.orderLockedAt = now;
        nextHistoryEntry('TEMPORARY_HOLD', true);
      } else {
        ret.holdMode = 'ACTIVE';
        ret.orderLocked = false;
        ret.orderLockReason = undefined;
        ret.orderUnlockCondition = undefined;
        nextHistoryEntry('ACTIVE', false);
      }
    } else if (mode === 'FULL_LOCK') {
      if (active) {
        if (!trimmedReason) {
          res.status(400).json({ error: 'Full Lock Reason is mandatory.' });
          return;
        }
        ret.holdMode = 'LOGIN_BLOCK';
        ret.fullLoginLocked = true;
        ret.fullLockReason = trimmedReason;
        ret.fullLockedBy = actor.name;
        ret.fullLockedAt = now;
        ret.status = 'BLOCKED';
        const retUser = state.users.find((u) => u.retailerId === ret.id);
        if (retUser) revokeAllUserSessions(retUser.id);
        nextHistoryEntry('LOGIN_BLOCK', true);
      } else {
        ret.holdMode = 'ACTIVE';
        ret.fullLoginLocked = false;
        ret.fullLockReason = undefined;
        if (ret.status === 'BLOCKED') ret.status = 'APPROVED';
        nextHistoryEntry('ACTIVE', false);
      }
    } else {
      res.status(400).json({ error: 'Invalid restriction mode.' });
      return;
    }

    pushAudit(state, actor, 'RETAILER_LOCK', `${mode} (${active === false || mode === 'ACTIVE' ? 'ACTIVE' : 'HOLD'}): ${ret.shopName}`, String(reason || creditLimitMode || 'Updated restriction'), {
      module: 'SHOPKEEPERS',
      relatedId: ret.id,
      reason: trimmedReason,
    });
    saveState(state);
    res.json({ retailer: ret, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 9. Central Approvals Unified Action (Approve / Reject / Ask Info / Forward) + System Alerts CRUD
  app.post('/api/approvals/action', requireAuth, requirePermission('ORDERS', 'APPROVE'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const { itemType, itemId, action, note, forwardToRole, forwardToUserId } = req.body || {};
    if (!itemType || !itemId || !action) {
      res.status(400).json({ error: 'itemType, itemId, and action are required.' });
      return;
    }

    if (action === 'ASK_INFO') {
      pushNotif(state, {
        title: `Info Requested (${itemType})`,
        message: `${actor.name} requested clarification on ${itemType} (${itemId}): ${note || 'Please provide details'}`,
        hindiMessage: `${actor.name} ने ${itemType} (${itemId}) के लिए अतिरिक्त जानकारी मांगी है: ${note || ''}`,
        type: 'ORDER',
        targetRole: (forwardToRole as UserRole) || 'BILLER',
        targetUserId: forwardToUserId,
        relatedId: itemId,
      });
      pushAudit(state, actor, 'ADMIN_APPROVAL', `Ask More Info: ${itemType} ${itemId}`, note || 'Clarification requested', { module: 'APPROVALS', relatedId: itemId });
      saveState(state);
      res.json({ bootstrap: buildBootstrapForUser(state, actor) });
      return;
    }

    if (action === 'FORWARD') {
      const targetUsr = forwardToUserId ? state.users.find((u) => u.id === forwardToUserId) : undefined;
      pushNotif(state, {
        title: `Approval Forwarded (${itemType})`,
        message: `${actor.name} forwarded ${itemType} (${itemId}) to ${targetUsr?.name || forwardToRole || 'Admin'}. ${note || ''}`,
        hindiMessage: `${itemType} (${itemId}) आगे समीक्षा हेतु भेजा गया।`,
        type: 'ORDER',
        targetRole: targetUsr?.role || (forwardToRole as UserRole) || 'ADMIN',
        targetUserId: targetUsr?.id,
        relatedId: itemId,
      });
      pushAudit(state, actor, 'ADMIN_APPROVAL', `Forwarded ${itemType} ${itemId}`, `To: ${targetUsr?.name || forwardToRole || 'Reviewer'} | ${note || ''}`, { module: 'APPROVALS', relatedId: itemId });
      saveState(state);
      res.json({ bootstrap: buildBootstrapForUser(state, actor) });
      return;
    }

    const isApprove = action === 'APPROVE';
    const now = new Date().toISOString();

    if (itemType === 'ORDER') {
      const o = state.orders.find((x) => x.id === itemId);
      if (!o) { res.status(404).json({ error: 'Order not found.' }); return; }
      o.status = isApprove ? 'PENDING_PACKING' : 'CANCELLED';
      if (isApprove) {
        o.approvedAt = now;
        o.approvedBy = actor.name;
      } else {
        o.deliveryNotes = note || 'Rejected by Admin';
      }
      o.statusTimeline = [...(o.statusTimeline || []), { step: isApprove ? 'APPROVED' : 'CANCELLED', label: `${isApprove ? 'Approved' : 'Rejected'} (${actor.name})`, timestamp: now, actorName: actor.name, note }];
    } else if (itemType === 'PACKING_REQUEST') {
      const pr = state.packingRequests.find((x) => x.id === itemId);
      if (!pr) { res.status(404).json({ error: 'Packing request not found.' }); return; }
      if (isApprove) {
        const errRes = applyPackingRequestApproval(state, pr, actor, note);
        if (errRes.error) { res.status(errRes.status || 400).json({ error: errRes.error }); return; }
      } else {
        pr.status = 'REJECTED';
        pr.reviewedByName = actor.name;
        pr.reviewedAt = now;
        pr.reviewNote = note || 'Rejected';
      }
    } else if (itemType === 'BILL_CORRECTION') {
      const bc = state.billCorrections.find((x) => x.id === itemId);
      if (!bc) { res.status(404).json({ error: 'Bill correction not found.' }); return; }
      bc.status = isApprove ? 'APPROVED' : 'REJECTED';
      bc.reviewedByName = actor.name;
      bc.reviewedAt = now;
      bc.reviewNote = note;
      if (isApprove) {
        const order = state.orders.find((o) => o.id === bc.orderId);
        if (order) {
          const prevAmt = order.busyInvoiceAmount ?? order.totalAmount;
          order.busyInvoiceAmount = bc.newAmount;
          order.totalAmount = bc.newAmount;
          order.invoiceStatus = 'AMENDED';
          order.busyAdjustmentStatus = 'ADJUSTED';
          const ret = state.retailers.find((r) => r.id === order.retailerId);
          if (ret) ret.currentDue = Math.max(0, Number((ret.currentDue + (bc.newAmount - prevAmt)).toFixed(2)));
        }
      }
    } else if (itemType === 'PAYMENT') {
      const p = state.payments.find((x) => x.id === itemId);
      if (!p) { res.status(404).json({ error: 'Payment not found.' }); return; }
      if (isApprove && p.status === 'PENDING_APPROVAL') {
        p.status = 'VERIFIED';
        const ret = state.retailers.find((r) => r.id === p.retailerId);
        if (ret) ret.currentDue = Math.max(0, Number((ret.currentDue - p.amount).toFixed(2)));
      } else if (!isApprove) {
        p.status = 'REJECTED';
      }
    } else if (itemType === 'PAYMENT_CORRECTION') {
      const pc = state.paymentCorrections.find((x) => x.id === itemId);
      if (!pc) { res.status(404).json({ error: 'Payment correction not found.' }); return; }
      pc.status = isApprove ? 'APPROVED' : 'REJECTED';
      pc.reviewedByName = actor.name;
      pc.reviewedAt = now;
      if (isApprove) {
        const pay = state.payments.find((p) => p.id === pc.paymentId);
        if (pay) {
          const oldAmt = pay.amount;
          pay.amount = pc.newAmount;
          pay.mode = pc.newMode as PaymentCollection['mode'];
          if (pay.status === 'VERIFIED') {
            const ret = state.retailers.find((r) => r.id === pay.retailerId);
            if (ret) ret.currentDue = Math.max(0, Number((ret.currentDue + (oldAmt - pc.newAmount)).toFixed(2)));
          }
        }
      }
    } else if (itemType === 'PRODUCT_CHANGE') {
      const pcr = state.productChangeRequests.find((x) => x.id === itemId);
      if (!pcr) { res.status(404).json({ error: 'Product change request not found.' }); return; }
      pcr.status = isApprove ? 'APPROVED' : 'REJECTED';
      pcr.reviewedByName = actor.name;
      pcr.reviewedAt = now;
      pcr.reviewNote = note;
      if (isApprove) {
        const prod = state.products.find((p) => p.id === pcr.productId);
        if (prod) Object.assign(prod, pcr.requestedUpdates);
      }
    } else if (itemType === 'EXPENSE') {
      const exp = state.staffExpenses.find((x) => x.id === itemId);
      if (!exp) { res.status(404).json({ error: 'Expense not found.' }); return; }
      exp.status = isApprove ? 'APPROVED' : 'REJECTED';
    } else if (itemType === 'LEAVE') {
      const lv = state.leaveRequests.find((x) => x.id === itemId);
      if (!lv) { res.status(404).json({ error: 'Leave request not found.' }); return; }
      lv.status = isApprove ? 'APPROVED' : 'REJECTED';
      lv.reviewedBy = actor.name;
      lv.reviewedAt = now;
      lv.reviewNote = note;
    }

    pushAudit(state, actor, 'ADMIN_APPROVAL', `Central Approval ${action}: ${itemType} ${itemId}`, note || action, { module: 'APPROVALS', relatedId: itemId });
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/alerts/:id', requireAuth, requirePermission('MONITORING', 'EDIT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const alert = state.systemAlerts.find((a) => a.id === req.params.id);
    if (!alert) {
      res.status(404).json({ error: 'System alert not found.' });
      return;
    }
    const { status, assignedToUserId, resolutionNote } = req.body || {};
    const now = new Date().toISOString();
    if (assignedToUserId) {
      const assignee = state.users.find((u) => u.id === assignedToUserId);
      alert.assignedToUserId = assignee?.id;
      alert.assignedToName = assignee?.name;
      if (!status) alert.status = 'ASSIGNED';
    }
    if (status) alert.status = status;
    if (resolutionNote !== undefined) alert.resolutionNote = String(resolutionNote);
    if (status === 'RESOLVED' || status === 'CLOSED') {
      alert.resolvedBy = actor.name;
      alert.resolvedAt = now;
    }
    pushAudit(state, actor, 'SECURITY_EVENT', `Alert ${alert.status}: ${alert.title}`, resolutionNote || `Assigned: ${alert.assignedToName || 'None'}`, { module: 'ALERTS', relatedId: alert.id });
    saveState(state);
    res.json({ alert, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 10. HR Leave Requests
  app.post('/api/hr/leaves', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const targetUser = b.userId ? state.users.find((u) => u.id === b.userId) : actor;
    if (!targetUser || !b.fromDate || !b.toDate || !b.reason) {
      res.status(400).json({ error: 'Employee, fromDate, toDate, and reason are required.' });
      return;
    }
    const lv: LeaveRequest = {
      id: `lv-${Date.now()}`,
      userId: targetUser.id,
      userName: targetUser.name,
      role: targetUser.role,
      fromDate: String(b.fromDate),
      toDate: String(b.toDate),
      leaveType: b.leaveType || 'CASUAL',
      reason: String(b.reason),
      status: isAdminRole(actor.role) && b.autoApprove ? 'APPROVED' : 'PENDING',
      createdAt: new Date().toISOString(),
      reviewedBy: isAdminRole(actor.role) && b.autoApprove ? actor.name : undefined,
      reviewedAt: isAdminRole(actor.role) && b.autoApprove ? new Date().toISOString() : undefined,
    };
    state.leaveRequests.unshift(lv);
    saveState(state);
    res.status(201).json({ leaveRequest: lv, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/hr/leaves/:id', requireAuth, requirePermission('MONITORING', 'APPROVE'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const lv = state.leaveRequests.find((l) => l.id === req.params.id);
    if (!lv) {
      res.status(404).json({ error: 'Leave request not found.' });
      return;
    }
    const reqAction = String(req.body?.action || 'APPROVE').toUpperCase();
    const reviewNote = String(req.body?.reviewNote || '').trim();
    if ((reqAction === 'REJECT' || reqAction === 'MODIFY_CONVERT') && !reviewNote) {
      res.status(400).json({ error: 'Reason / review note is mandatory when rejecting or modifying leave.' });
      return;
    }

    const fromDate = req.body?.fromDate ? String(req.body.fromDate) : lv.fromDate;
    const toDate = req.body?.toDate ? String(req.body.toDate) : lv.toDate;
    if (toDate < fromDate) {
      res.status(400).json({ error: 'Leave end date cannot be before start date.' });
      return;
    }

    if (reqAction === 'MODIFY_CONVERT') {
      lv.adminAdjustedDates = { fromDate, toDate };
      lv.fromDate = fromDate;
      lv.toDate = toDate;
      lv.convertedLeaveType = (req.body?.convertedLeaveType || 'PAID_LEAVE') as LeaveRequest['convertedLeaveType'];
      lv.status = 'APPROVED';
    } else {
      lv.status = reqAction === 'REJECT' ? 'REJECTED' : 'APPROVED';
      if (req.body?.convertedLeaveType) {
        lv.convertedLeaveType = req.body.convertedLeaveType;
      }
    }

    const d1 = new Date(`${lv.fromDate}T00:00:00Z`);
    const d2 = new Date(`${lv.toDate}T00:00:00Z`);
    lv.daysCount = Math.max(1, Math.round((d2.getTime() - d1.getTime()) / 86400000) + 1);
    lv.reviewedBy = actor.name;
    lv.reviewedByName = actor.name;
    lv.reviewedAt = new Date().toISOString();
    lv.reviewNote = reviewNote || lv.reviewNote;

    if (lv.status === 'APPROVED') {
      const emp = state.users.find((u) => u.id === lv.userId);
      const today = new Date().toISOString().slice(0, 10);
      if (emp && lv.fromDate <= today && lv.toDate >= today) {
        emp.employmentStatus = 'ON_LEAVE';
        emp.status = 'ON_LEAVE';
      }
      // Sync leave dates into attendance register (skipping paid holidays cleanly)
      const mappedStatus: AttendanceStatus =
        lv.convertedLeaveType === 'HALF_DAY'
          ? 'HALF_DAY'
          : lv.convertedLeaveType === 'UNPAID_LEAVE' || lv.leaveType === 'UNPAID'
          ? 'UNPAID_LEAVE'
          : lv.leaveType === 'EMERGENCY'
          ? 'EMERGENCY_LEAVE'
          : 'PAID_LEAVE';
      const cursor = new Date(`${lv.fromDate}T00:00:00Z`);
      const endCursor = new Date(`${lv.toDate}T00:00:00Z`);
      while (cursor <= endCursor) {
        const isoDay = cursor.toISOString().slice(0, 10);
        const isHoliday = state.companyHolidays.some((h) => h.date === isoDay && h.paid !== false);
        if (!isHoliday && emp) {
          const att = state.attendance.find((a) => a.userId === emp.id && a.date === isoDay);
          if (att) {
            att.status = mappedStatus;
            att.modificationReason = `Leave ${reqAction}: ${reviewNote || lv.reason}`;
            att.modifiedBy = actor.name;
            att.modifiedAt = new Date().toISOString();
          } else {
            state.attendance.unshift({
              id: `att-lv-${Date.now()}-${isoDay}`,
              userId: emp.id,
              userName: emp.name,
              role: emp.role,
              date: isoDay,
              status: mappedStatus,
              note: `Approved Leave (${lv.leaveType})`,
              modifiedBy: actor.name,
              modifiedAt: new Date().toISOString(),
              correctionStatus: 'APPROVED',
            });
          }
        }
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
    }

    pushAudit(state, actor, 'STAFF_UPDATE', `Leave ${lv.status}: ${lv.userName}`, `${lv.fromDate} to ${lv.toDate} (${lv.convertedLeaveType || lv.leaveType})`, { module: 'HR', reason: reviewNote || lv.reason, relatedId: lv.id });
    saveState(state);
    res.json({ leaveRequest: lv, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 10B. Company Paid Holidays, Attendance Rules, Salary Advances & Payroll Engine
  app.post('/api/hr/holidays', requireAuth, requirePermission('MONITORING', 'EDIT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const date = String(b.date || '').trim();
    const name = String(b.name || '').trim();
    if (!date || !name) {
      res.status(400).json({ error: 'Holiday date and name are required.' });
      return;
    }
    const existing = state.companyHolidays.find((h) => h.date === date);
    if (existing) {
      existing.name = name;
      existing.type = b.type || existing.type;
      existing.paid = b.paid !== undefined ? Boolean(b.paid) : existing.paid;
      existing.optionalForFieldStaff = Boolean(b.optionalForFieldStaff);
      existing.note = b.note ? String(b.note) : existing.note;
    } else {
      state.companyHolidays.unshift({
        id: `hol-${Date.now()}`,
        date,
        name,
        type: b.type || 'FESTIVAL',
        paid: b.paid !== false,
        optionalForFieldStaff: Boolean(b.optionalForFieldStaff),
        note: b.note ? String(b.note) : undefined,
        createdBy: actor.name,
        createdAt: new Date().toISOString(),
      });
    }
    pushAudit(state, actor, 'HOLIDAY_POLICY', `Holiday Saved: ${name} (${date})`, `Paid=${b.paid !== false}`, { module: 'MONITORING' });
    saveState(state);
    res.status(201).json({ companyHolidays: state.companyHolidays, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.delete('/api/hr/holidays/:id', requireAuth, requirePermission('MONITORING', 'DELETE'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const target = state.companyHolidays.find((h) => h.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Holiday not found.' });
      return;
    }
    state.companyHolidays = state.companyHolidays.filter((h) => h.id !== req.params.id);
    pushAudit(state, actor, 'HOLIDAY_POLICY', `Deleted Holiday: ${target.name}`, target.date, { module: 'MONITORING' });
    saveState(state);
    res.json({ companyHolidays: state.companyHolidays, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.put('/api/hr/policies', requireAuth, requirePermission('SETTINGS', 'EDIT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    state.attendancePolicy = {
      ...state.attendancePolicy,
      shiftStartTime: b.shiftStartTime ? String(b.shiftStartTime) : state.attendancePolicy.shiftStartTime,
      shiftEndTime: b.shiftEndTime ? String(b.shiftEndTime) : state.attendancePolicy.shiftEndTime,
      officeGraceMinutes: Math.max(0, Number(b.officeGraceMinutes ?? state.attendancePolicy.officeGraceMinutes)),
      fieldGraceMinutes: Math.max(0, Number(b.fieldGraceMinutes ?? state.attendancePolicy.fieldGraceMinutes)),
      halfDayThresholdMinutes: Math.max(15, Number(b.halfDayThresholdMinutes ?? state.attendancePolicy.halfDayThresholdMinutes)),
      earlyLeavingThresholdMinutes: Math.max(5, Number(b.earlyLeavingThresholdMinutes ?? state.attendancePolicy.earlyLeavingThresholdMinutes)),
      maxFreeLatePerMonth: Math.max(0, Number(b.maxFreeLatePerMonth ?? state.attendancePolicy.maxFreeLatePerMonth)),
      lateDeductionType: b.lateDeductionType || state.attendancePolicy.lateDeductionType,
      fixedLatePenaltyAmount: Math.max(0, Number(b.fixedLatePenaltyAmount ?? state.attendancePolicy.fixedLatePenaltyAmount)),
      perMinutePenaltyAmount: Math.max(0, Number(b.perMinutePenaltyAmount ?? state.attendancePolicy.perMinutePenaltyAmount)),
      defaultWeeklyOffDay: Math.min(6, Math.max(0, Number(b.defaultWeeklyOffDay ?? state.attendancePolicy.defaultWeeklyOffDay))),
      defaultPaidLeavesPerMonth: Math.max(0, Number(b.defaultPaidLeavesPerMonth ?? state.attendancePolicy.defaultPaidLeavesPerMonth)),
      defaultPaidLeavesPerYear: Math.max(0, Number(b.defaultPaidLeavesPerYear ?? state.attendancePolicy.defaultPaidLeavesPerYear)),
      carryForwardEnabled: b.carryForwardEnabled !== undefined ? Boolean(b.carryForwardEnabled) : state.attendancePolicy.carryForwardEnabled,
      payrollDivisorMode: b.payrollDivisorMode || state.attendancePolicy.payrollDivisorMode,
      overtimeRatePerHour: Math.max(0, Number(b.overtimeRatePerHour ?? state.attendancePolicy.overtimeRatePerHour)),
      updatedAt: new Date().toISOString(),
      updatedBy: actor.name,
    };
    pushAudit(state, actor, 'HOLIDAY_POLICY', 'Attendance & Payroll Rules Updated', `LateType=${state.attendancePolicy.lateDeductionType}, FreeLates=${state.attendancePolicy.maxFreeLatePerMonth}`, { module: 'SETTINGS' });
    saveState(state);
    res.json({ attendancePolicy: state.attendancePolicy, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/hr/advances', requireAuth, requirePermission('FINANCE', 'ADD'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const emp = state.users.find((u) => u.id === b.userId && u.role !== 'RETAILER');
    const amount = Math.max(0, Number(b.amount || 0));
    const monthlyRecoveryAmount = Math.max(0, Number(b.monthlyRecoveryAmount || amount));
    const reason = String(b.reason || '').trim();
    if (!emp || amount <= 0 || !reason) {
      res.status(400).json({ error: 'Employee, positive advance amount, and reason are required.' });
      return;
    }
    const adv: SalaryAdvance = {
      id: `adv-${Date.now()}`,
      userId: emp.id,
      userName: emp.name,
      role: emp.role,
      date: String(b.date || new Date().toISOString().slice(0, 10)),
      amount,
      monthlyRecoveryAmount: Math.min(amount, monthlyRecoveryAmount || amount),
      recoveredAmount: 0,
      balanceAmount: amount,
      reason,
      status: 'ACTIVE',
      approvedBy: actor.name,
      createdAt: new Date().toISOString(),
    };
    state.salaryAdvances.unshift(adv);
    pushAudit(state, actor, 'ADVANCE_UPDATE', `Salary Advance Issued: ${emp.name}`, `₹${amount} (EMI ₹${adv.monthlyRecoveryAmount}/mo)`, { module: 'FINANCE', amount, reason, relatedId: adv.id });
    saveState(state);
    res.status(201).json({ advance: adv, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/hr/advances/:id', requireAuth, requirePermission('FINANCE', 'EDIT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const adv = state.salaryAdvances.find((a) => a.id === req.params.id);
    if (!adv) {
      res.status(404).json({ error: 'Salary advance record not found.' });
      return;
    }
    const b = req.body || {};
    if (b.monthlyRecoveryAmount !== undefined) {
      adv.monthlyRecoveryAmount = Math.max(0, Math.min(adv.balanceAmount, Number(b.monthlyRecoveryAmount)));
    }
    if (b.manualRecoverAmount !== undefined && Number(b.manualRecoverAmount) > 0) {
      const applied = Math.min(adv.balanceAmount, Number(b.manualRecoverAmount));
      adv.recoveredAmount = Number((adv.recoveredAmount + applied).toFixed(2));
      adv.balanceAmount = Math.max(0, Number((adv.balanceAmount - applied).toFixed(2)));
      if (adv.balanceAmount <= 0) adv.status = 'SETTLED';
    }
    if (b.status === 'SETTLED') {
      adv.recoveredAmount = adv.amount;
      adv.balanceAmount = 0;
      adv.status = 'SETTLED';
    } else if (b.status === 'CANCELLED' && adv.recoveredAmount === 0) {
      adv.balanceAmount = 0;
      adv.status = 'CANCELLED';
    }
    pushAudit(state, actor, 'ADVANCE_UPDATE', `Updated Advance: ${adv.userName}`, `Balance ₹${adv.balanceAmount} (${adv.status})`, { module: 'FINANCE', relatedId: adv.id });
    saveState(state);
    res.json({ advance: adv, bootstrap: buildBootstrapForUser(state, actor) });
  });

  function computeMonthlyPayrollPreview(state: DbState, month: string, actorName: string, targetUserIds?: string[]): PayrollRecord[] {
    const [yrStr, moStr] = month.split('-');
    const year = Number(yrStr);
    const mon = Number(moStr);
    const totalMonthDays = new Date(year, mon, 0).getDate();
    const policy = state.attendancePolicy;
    const monthHolidays = new Map(
      state.companyHolidays
        .filter((h) => h.date.startsWith(month))
        .map((h) => [h.date, h])
    );

    const staffUsers = state.users.filter(
      (u) =>
        u.role !== 'RETAILER' &&
        u.status !== 'INACTIVE' &&
        u.employmentStatus !== 'RESIGNED' &&
        (!targetUserIds || targetUserIds.length === 0 || targetUserIds.includes(u.id))
    );

    return staffUsers.map((emp) => {
      const salaryType: PayrollRecord['salaryType'] = emp.salaryType || 'FIXED_MONTHLY';
      const baseSalary = Number(emp.salary || 0);
      const weeklyOffDay = emp.weeklyOffDay ?? policy.defaultWeeklyOffDay ?? 0;

      let presentDays = 0;
      let halfDays = 0;
      let weeklyOffDays = 0;
      let paidHolidayDays = 0;
      let paidLeaveDays = 0;
      let unpaidLeaveDays = 0;
      let absentDays = 0;
      let lateCount = 0;
      let overtimeMinutesTotal = 0;
      const lateExceedMinutesList: number[] = [];

      for (let d = 1; d <= totalMonthDays; d++) {
        const dateStr = `${month}-${String(d).padStart(2, '0')}`;
        const holiday = monthHolidays.get(dateStr);
        const dayOfWeek = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
        const att = state.attendance.find((a) => a.userId === emp.id && a.date === dateStr);
        const approvedLeave = state.leaveRequests.find(
          (lv) => lv.userId === emp.id && lv.status === 'APPROVED' && lv.fromDate <= dateStr && lv.toDate >= dateStr
        );

        // Precedence guard: Paid holiday > Weekly Off > Attendance > Leave (prevents double-deduction/double-count)
        if (holiday && holiday.paid !== false) {
          paidHolidayDays++;
          if (att?.overtimeMinutes) overtimeMinutesTotal += att.overtimeMinutes;
          continue;
        }
        if (dayOfWeek === weeklyOffDay && (!att || att.status === 'WEEKLY_OFF' || att.status === 'ABSENT' || att.status === 'PAID_LEAVE' || att.status === 'UNPAID_LEAVE')) {
          weeklyOffDays++;
          continue;
        }

        if (att) {
          if (att.overtimeMinutes) overtimeMinutesTotal += att.overtimeMinutes;
          switch (att.status) {
            case 'COMPANY_HOLIDAY':
              paidHolidayDays++;
              break;
            case 'WEEKLY_OFF':
              weeklyOffDays++;
              break;
            case 'PAID_LEAVE':
            case 'EMERGENCY_LEAVE':
            case 'LEAVE':
              paidLeaveDays++;
              break;
            case 'UNPAID_LEAVE':
              unpaidLeaveDays++;
              break;
            case 'ABSENT':
              absentDays++;
              break;
            case 'HALF_DAY':
              halfDays++;
              break;
            case 'LATE':
              presentDays++;
              if (!att.exceptionApproved) {
                lateCount++;
                const grace = emp.role === 'SALESMAN' || emp.role === 'DELIVERY_BOY' ? policy.fieldGraceMinutes : policy.officeGraceMinutes;
                lateExceedMinutesList.push(Math.max(1, Number(att.lateMinutes || 15) - grace));
              }
              break;
            case 'EARLY_LEAVING':
              presentDays++;
              if (!att.exceptionApproved && Number(att.earlyLeavingMinutes || 0) >= policy.earlyLeavingThresholdMinutes) {
                lateCount++;
                lateExceedMinutesList.push(Number(att.earlyLeavingMinutes || policy.earlyLeavingThresholdMinutes));
              }
              break;
            case 'PRESENT':
            case 'WFH':
            default:
              presentDays++;
              break;
          }
        } else if (approvedLeave) {
          if (approvedLeave.convertedLeaveType === 'HALF_DAY') halfDays++;
          else if (approvedLeave.convertedLeaveType === 'UNPAID_LEAVE' || approvedLeave.leaveType === 'UNPAID') unpaidLeaveDays++;
          else paidLeaveDays++;
        } else {
          // Unmarked active workday defaults to present for Fixed Monthly; non-worked for Daily Wage unless no attendance has been tracked yet
          if (salaryType === 'FIXED_MONTHLY') presentDays++;
        }
      }

      const workingDaysDenominator = Math.max(1, totalMonthDays - weeklyOffDays - paidHolidayDays);
      const divisor =
        policy.payrollDivisorMode === 'FIXED_30'
          ? 30
          : policy.payrollDivisorMode === 'WORKING_DAYS'
          ? workingDaysDenominator
          : totalMonthDays;
      const perDayRate = salaryType === 'DAILY_WAGE' && baseSalary < 3000 ? baseSalary : baseSalary / divisor;

      const deductibleLateCount = Math.max(0, lateCount - policy.maxFreeLatePerMonth);
      let lateDeductionAmount = 0;
      if (deductibleLateCount > 0) {
        if (policy.lateDeductionType === 'FIXED_PER_LATE') {
          lateDeductionAmount = deductibleLateCount * policy.fixedLatePenaltyAmount;
        } else if (policy.lateDeductionType === 'HALF_DAY_AFTER_LIMIT') {
          lateDeductionAmount = deductibleLateCount * (perDayRate * 0.5);
        } else if (policy.lateDeductionType === 'FULL_DAY_AFTER_LIMIT') {
          lateDeductionAmount = deductibleLateCount * perDayRate;
        } else if (policy.lateDeductionType === 'PER_MINUTE_DEDUCTION') {
          const chargeableMins = lateExceedMinutesList
            .slice(policy.maxFreeLatePerMonth)
            .reduce((s, m) => s + Math.max(0, m), 0);
          lateDeductionAmount = chargeableMins * policy.perMinutePenaltyAmount;
        }
      }
      lateDeductionAmount = Number(lateDeductionAmount.toFixed(2));

      const unpaidDayEquivalent = unpaidLeaveDays + absentDays + halfDays * 0.5;
      const unpaidLeaveDeduction =
        salaryType === 'FIXED_MONTHLY' ? Number((unpaidDayEquivalent * perDayRate).toFixed(2)) : 0;

      const overtimeHours = Number((overtimeMinutesTotal / 60).toFixed(2));
      const overtimeAmount = Number((overtimeHours * policy.overtimeRatePerHour).toFixed(2));

      // Salesman / staff approved incentive or achievement
      let incentiveAmount = 0;
      if (salaryType === 'PER_DAY_PLUS_INCENTIVE' && emp.role === 'SALESMAN') {
        const monthOrdersVal = state.orders
          .filter((o) => o.salesmanId === emp.id && o.status !== 'CANCELLED' && o.createdAt.startsWith(month))
          .reduce((s, o) => s + o.totalAmount, 0);
        if (emp.monthlyTarget && monthOrdersVal >= emp.monthlyTarget) {
          incentiveAmount = Number((monthOrdersVal * 0.01).toFixed(2));
        }
      }

      const activeAdvances = state.salaryAdvances.filter(
        (sa) => sa.userId === emp.id && sa.status === 'ACTIVE' && sa.balanceAmount > 0
      );
      const rawAdvanceRecovery = activeAdvances.reduce(
        (s, sa) => s + Math.min(sa.monthlyRecoveryAmount || 0, sa.balanceAmount),
        0
      );

      const grossEarned =
        salaryType === 'FIXED_MONTHLY'
          ? baseSalary
          : Number(((presentDays + halfDays * 0.5 + weeklyOffDays + paidHolidayDays + paidLeaveDays) * perDayRate).toFixed(2));

      const grossPayable = Number(Math.max(0, grossEarned + overtimeAmount + incentiveAmount - unpaidLeaveDeduction - lateDeductionAmount).toFixed(2));
      const advanceRecoveryAmount = Number(Math.min(grossPayable, rawAdvanceRecovery).toFixed(2));
      const netPayable = Number(Math.max(0, grossPayable - advanceRecoveryAmount).toFixed(2));

      return {
        id: `pay-${month}-${emp.id}`,
        userId: emp.id,
        employeeId: emp.employeeId,
        userName: emp.name,
        role: emp.role,
        month,
        salaryType,
        baseSalary,
        totalMonthDays,
        presentDays,
        halfDays,
        weeklyOffDays,
        paidHolidayDays,
        paidLeaveDays,
        unpaidLeaveDays,
        absentDays,
        lateCount,
        deductibleLateCount,
        lateDeductionAmount,
        unpaidLeaveDeduction,
        overtimeHours,
        overtimeAmount,
        incentiveAmount,
        bonusAmount: 0,
        advanceRecoveryAmount,
        grossPayable,
        netPayable,
        status: 'DRAFT',
        adjustments: [],
        generatedAt: new Date().toISOString(),
        generatedBy: actorName,
      };
    });
  }

  app.post('/api/hr/payroll/preview', requireAuth, requirePermission('FINANCE', 'VIEW'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const month = String(req.body?.month || new Date().toISOString().slice(0, 7));
    if (!/^\d{4}-\d{2}$/.test(month)) {
      res.status(400).json({ error: 'Valid month (YYYY-MM) is required.' });
      return;
    }
    const userIds = Array.isArray(req.body?.userIds) ? req.body.userIds.map(String) : undefined;
    const preview = computeMonthlyPayrollPreview(state, month, actor.name, userIds);
    res.json({ month, records: preview });
  });

  app.post('/api/hr/payroll/generate', requireAuth, requirePermission('FINANCE', 'ADD'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const month = String(req.body?.month || new Date().toISOString().slice(0, 7));
    if (!/^\d{4}-\d{2}$/.test(month)) {
      res.status(400).json({ error: 'Valid month (YYYY-MM) is required.' });
      return;
    }
    const userIds = Array.isArray(req.body?.userIds) ? req.body.userIds.map(String) : undefined;
    const computed = computeMonthlyPayrollPreview(state, month, actor.name, userIds);
    let createdCount = 0;
    let skippedLockedCount = 0;

    for (const rec of computed) {
      const existing = state.payrollRecords.find((p) => p.userId === rec.userId && p.month === month);
      if (existing) {
        if (existing.status === 'APPROVED' || existing.status === 'PAID') {
          skippedLockedCount++;
          continue;
        }
        Object.assign(existing, { ...rec, id: existing.id, adjustments: existing.adjustments || [] });
        createdCount++;
      } else {
        state.payrollRecords.unshift(rec);
        createdCount++;
      }
    }
    pushAudit(state, actor, 'PAYROLL_RUN', `Generated Monthly Payroll (${month})`, `Generated/Updated: ${createdCount}, Skipped locked: ${skippedLockedCount}`, { module: 'FINANCE' });
    saveState(state);
    res.status(201).json({ createdCount, skippedLockedCount, payrollRecords: state.payrollRecords, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/hr/payroll/:id/action', requireAuth, requirePermission('FINANCE', 'APPROVE'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const rec = state.payrollRecords.find((p) => p.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Payroll record not found.' });
      return;
    }
    const action = String(req.body?.action || '').toUpperCase();
    const now = new Date().toISOString();

    if (action === 'APPROVE') {
      if (rec.status === 'PAID') {
        res.status(400).json({ error: 'Paid payroll is already finalized.' });
        return;
      }
      rec.status = 'APPROVED';
      rec.lockedAt = now;
      rec.lockedBy = actor.name;
    } else if (action === 'MARK_PAID') {
      if (rec.status === 'PAID') {
        res.status(400).json({ error: 'Payroll is already marked PAID.' });
        return;
      }
      // Atomic Salary Advance deduction capped strictly at remaining balanceAmount
      if (rec.advanceRecoveryAmount > 0) {
        let remainingToApply = rec.advanceRecoveryAmount;
        const activeAdvs = state.salaryAdvances.filter(
          (sa) => sa.userId === rec.userId && sa.status === 'ACTIVE' && sa.balanceAmount > 0
        );
        for (const adv of activeAdvs) {
          if (remainingToApply <= 0) break;
          const cap = Math.min(adv.balanceAmount, adv.monthlyRecoveryAmount || adv.balanceAmount, remainingToApply);
          if (cap > 0) {
            adv.recoveredAmount = Number((adv.recoveredAmount + cap).toFixed(2));
            adv.balanceAmount = Math.max(0, Number((adv.balanceAmount - cap).toFixed(2)));
            if (adv.balanceAmount <= 0) adv.status = 'SETTLED';
            remainingToApply = Number((remainingToApply - cap).toFixed(2));
          }
        }
      }
      rec.status = 'PAID';
      rec.paymentMode = req.body?.paymentMode || 'BANK_TRANSFER';
      rec.paymentReference = req.body?.paymentReference ? String(req.body.paymentReference) : `PAY-${rec.month}-${Date.now().toString().slice(-4)}`;
      rec.paidAt = now;
      rec.lockedAt = rec.lockedAt || now;
      rec.lockedBy = rec.lockedBy || actor.name;
    } else if (action === 'ADD_ADJUSTMENT') {
      if (rec.status === 'PAID') {
        res.status(400).json({ error: 'Cannot adjust an already PAID salary slip. Record next month arrear instead.' });
        return;
      }
      const adjAmount = Number(req.body?.amount || 0);
      const adjReason = String(req.body?.reason || '').trim();
      const adjType = (req.body?.type || 'BONUS') as PayrollAdjustment['type'];
      if (!Number.isFinite(adjAmount) || adjAmount <= 0 || !adjReason) {
        res.status(400).json({ error: 'Positive adjustment amount and reason are required.' });
        return;
      }
      const adj: PayrollAdjustment = {
        id: `padj-${Date.now()}`,
        type: adjType,
        amount: adjAmount,
        reason: adjReason,
        addedBy: actor.name,
        addedAt: now,
      };
      rec.adjustments = [...(rec.adjustments || []), adj];
      const delta = adjType === 'DEDUCTION' ? -adjAmount : adjAmount;
      if (adjType === 'BONUS' || adjType === 'ARREAR') rec.bonusAmount = Number((rec.bonusAmount + adjAmount).toFixed(2));
      if (adjType === 'INCENTIVE') rec.incentiveAmount = Number((rec.incentiveAmount + adjAmount).toFixed(2));
      rec.grossPayable = Number(Math.max(0, rec.grossPayable + delta).toFixed(2));
      rec.netPayable = Number(Math.max(0, rec.grossPayable - rec.advanceRecoveryAmount).toFixed(2));
    } else {
      res.status(400).json({ error: `Unsupported payroll action: ${action}` });
      return;
    }

    pushAudit(state, actor, 'PAYROLL_RUN', `Payroll ${action}: ${rec.userName} (${rec.month})`, `Net ₹${rec.netPayable} · Status ${rec.status}`, { module: 'FINANCE', amount: rec.netPayable, relatedId: rec.id });
    saveState(state);
    res.json({ payrollRecord: rec, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 11. Targeted Announcements
  app.post('/api/announcements', requireAuth, requireRoles('ADMIN', 'BILLER'), requirePermission('CMS', 'EDIT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (
      actor.role === 'BILLER' &&
      state.companySettings.rolePermissions?.billerCanManageNotifications === false &&
      state.companySettings.rolePermissions?.billerCanSendNotices === false
    ) {
      res.status(403).json({ error: 'Company announcements cannot be sent by Biller without Admin Notification approval.' });
      return;
    }
    const b = req.body || {};
    if (!b.title || !b.message || !b.audience) {
      res.status(400).json({ error: 'Title, message, and target audience are required.' });
      return;
    }
    const ann: TargetedAnnouncement = {
      id: `ann-${Date.now()}`,
      title: String(b.title),
      message: String(b.message),
      audience: b.audience,
      targetIds: Array.isArray(b.targetIds) ? b.targetIds : undefined,
      targetRoles: Array.isArray(b.targetRoles) ? b.targetRoles : undefined,
      targetVillage: b.targetVillage,
      targetBeatId: b.targetBeatId,
      priority: b.priority || 'INFO',
      startDate: b.startDate,
      expiryDate: b.expiryDate,
      createdBy: actor.name,
      createdAt: new Date().toISOString(),
    };
    state.targetedAnnouncements.unshift(ann);
    pushAudit(state, actor, 'FRONT_PAGE_UPDATE', `Targeted Announcement: ${ann.title}`, `Audience: ${ann.audience}`, { module: 'CMS', relatedId: ann.id });
    saveState(state);
    res.status(201).json({ announcement: ann, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 12. Strict Sandboxed Website CMS Draft, Publish, History Restore, Enquiries & Unified Theme
  function sanitizeCmsPayload(raw: Record<string, unknown>, prev: CmsContentSnapshot): CmsContentSnapshot {
    const forbiddenKeys = ['password', 'passwordHash', 'permissionProfile', 'securityPolicy', 'rolePermissions', 'busyInvoiceNumber'];
    for (const fk of forbiddenKeys) {
      if (fk in raw) {
        throw new Error(`Security rejection: CMS cannot modify protected field "${fk}".`);
      }
    }
    return {
      templateId: raw.templateId !== undefined ? (String(raw.templateId) as CmsContentSnapshot['templateId']) : prev.templateId,
      primaryColor: raw.primaryColor !== undefined ? String(raw.primaryColor) : prev.primaryColor,
      accentColor: raw.accentColor !== undefined ? String(raw.accentColor) : prev.accentColor,
      fontFamily: raw.fontFamily !== undefined ? (String(raw.fontFamily) as CmsContentSnapshot['fontFamily']) : prev.fontFamily,
      logoUrl: raw.logoUrl !== undefined ? String(raw.logoUrl) : prev.logoUrl,
      heroBannerUrl: raw.heroBannerUrl !== undefined ? String(raw.heroBannerUrl) : prev.heroBannerUrl,
      frontPageHeadline: raw.frontPageHeadline !== undefined ? String(raw.frontPageHeadline) : prev.frontPageHeadline,
      frontPageHeadlineHi: raw.frontPageHeadlineHi !== undefined ? String(raw.frontPageHeadlineHi) : prev.frontPageHeadlineHi,
      frontPageSubheading: raw.frontPageSubheading !== undefined ? String(raw.frontPageSubheading) : prev.frontPageSubheading,
      frontPageSubheadingHi: raw.frontPageSubheadingHi !== undefined ? String(raw.frontPageSubheadingHi) : prev.frontPageSubheadingHi,
      frontPageAnnouncement: raw.frontPageAnnouncement !== undefined ? String(raw.frontPageAnnouncement) : prev.frontPageAnnouncement,
      frontPageAnnouncementHi: raw.frontPageAnnouncementHi !== undefined ? String(raw.frontPageAnnouncementHi) : prev.frontPageAnnouncementHi,
      showAnnouncementBanner: raw.showAnnouncementBanner !== undefined ? Boolean(raw.showAnnouncementBanner) : prev.showAnnouncementBanner,
      announcementBadgeText: raw.announcementBadgeText !== undefined ? String(raw.announcementBadgeText) : prev.announcementBadgeText,
      aboutTitle: raw.aboutTitle !== undefined ? String(raw.aboutTitle) : prev.aboutTitle,
      aboutTitleHi: raw.aboutTitleHi !== undefined ? String(raw.aboutTitleHi) : prev.aboutTitleHi,
      aboutUsText: raw.aboutUsText !== undefined ? String(raw.aboutUsText) : prev.aboutUsText,
      aboutUsTextHi: raw.aboutUsTextHi !== undefined ? String(raw.aboutUsTextHi) : prev.aboutUsTextHi,
      services: Array.isArray(raw.services) ? raw.services : prev.services,
      featuredBrands: Array.isArray(raw.featuredBrands) ? raw.featuredBrands : prev.featuredBrands,
      categoryShowcase: Array.isArray(raw.categoryShowcase) ? raw.categoryShowcase : prev.categoryShowcase,
      showSchemesOnWebsite: raw.showSchemesOnWebsite !== undefined ? Boolean(raw.showSchemesOnWebsite) : prev.showSchemesOnWebsite,
      whatsappNumber: raw.whatsappNumber !== undefined ? String(raw.whatsappNumber) : prev.whatsappNumber,
      enquiryEnabled: raw.enquiryEnabled !== undefined ? Boolean(raw.enquiryEnabled) : prev.enquiryEnabled,
      sections: Array.isArray(raw.sections) ? raw.sections : prev.sections,
      customSections: Array.isArray(raw.customSections) ? raw.customSections : prev.customSections,
      contactPhone: raw.contactPhone !== undefined ? String(raw.contactPhone) : prev.contactPhone,
      contactEmail: raw.contactEmail !== undefined ? String(raw.contactEmail) : prev.contactEmail,
      contactAddress: raw.contactAddress !== undefined ? String(raw.contactAddress) : prev.contactAddress,
      footerText: raw.footerText !== undefined ? String(raw.footerText) : prev.footerText,
      footerTextHi: raw.footerTextHi !== undefined ? String(raw.footerTextHi) : prev.footerTextHi,
      paymentInstructions: raw.paymentInstructions !== undefined ? String(raw.paymentInstructions) : prev.paymentInstructions,
      paymentInstructionsHi: raw.paymentInstructionsHi !== undefined ? String(raw.paymentInstructionsHi) : prev.paymentInstructionsHi,
      deliveryInstructions: raw.deliveryInstructions !== undefined ? String(raw.deliveryInstructions) : prev.deliveryInstructions,
      deliveryInstructionsHi: raw.deliveryInstructionsHi !== undefined ? String(raw.deliveryInstructionsHi) : prev.deliveryInstructionsHi,
      customerSupportInfo: raw.customerSupportInfo !== undefined ? String(raw.customerSupportInfo) : prev.customerSupportInfo,
      customerSupportInfoHi: raw.customerSupportInfoHi !== undefined ? String(raw.customerSupportInfoHi) : prev.customerSupportInfoHi,
      importantNoticeBanner: raw.importantNoticeBanner !== undefined ? String(raw.importantNoticeBanner) : prev.importantNoticeBanner,
      importantNoticeBannerHi: raw.importantNoticeBannerHi !== undefined ? String(raw.importantNoticeBannerHi) : prev.importantNoticeBannerHi,
      privacyPolicy: raw.privacyPolicy !== undefined ? String(raw.privacyPolicy) : prev.privacyPolicy,
      termsAndConditions: Array.isArray(raw.termsAndConditions) ? raw.termsAndConditions.map(String) : prev.termsAndConditions,
      highlightCategory: raw.highlightCategory !== undefined ? String(raw.highlightCategory) : prev.highlightCategory,
      minOrderValue: raw.minOrderValue !== undefined ? Number(raw.minOrderValue) : prev.minOrderValue,
      banners: Array.isArray(raw.banners) ? raw.banners : prev.banners,
      productDisplayOrder: Array.isArray(raw.productDisplayOrder) ? raw.productDisplayOrder.map(String) : prev.productDisplayOrder,
      featuredProductIds: Array.isArray(raw.featuredProductIds) ? raw.featuredProductIds.map(String) : prev.featuredProductIds,
      hiddenFromShopkeeperIds: Array.isArray(raw.hiddenFromShopkeeperIds) ? raw.hiddenFromShopkeeperIds.map(String) : prev.hiddenFromShopkeeperIds,
      featuredCategories: Array.isArray(raw.featuredCategories) ? raw.featuredCategories.map(String) : prev.featuredCategories,
      featuredCompanies: Array.isArray(raw.featuredCompanies) ? raw.featuredCompanies.map(String) : prev.featuredCompanies,
      seoTitle: raw.seoTitle !== undefined ? String(raw.seoTitle) : prev.seoTitle,
      seoDescription: raw.seoDescription !== undefined ? String(raw.seoDescription) : prev.seoDescription,
      ogImageUrl: raw.ogImageUrl !== undefined ? String(raw.ogImageUrl) : prev.ogImageUrl,
      galleryImages: Array.isArray(raw.galleryImages) ? raw.galleryImages : prev.galleryImages,
      highlightColor: raw.highlightColor !== undefined ? String(raw.highlightColor) : prev.highlightColor,
      themePresetName: raw.themePresetName !== undefined ? String(raw.themePresetName) : prev.themePresetName,
      headerMenuItems: Array.isArray(raw.headerMenuItems) ? raw.headerMenuItems : prev.headerMenuItems,
      footerQuickLinks: Array.isArray(raw.footerQuickLinks) ? raw.footerQuickLinks : prev.footerQuickLinks,
      productDisplayPattern:
        raw.productDisplayPattern && typeof raw.productDisplayPattern === 'object'
          ? (raw.productDisplayPattern as CmsContentSnapshot['productDisplayPattern'])
          : prev.productDisplayPattern,
      updatedAt: new Date().toISOString(),
    };
  }

  app.put('/api/cms/draft', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const allowed =
      isAdminRole(actor.role) ||
      hasModulePermission(req.effectivePermissions!, 'CMS', 'EDIT') ||
      (actor.role === 'DESIGN_MANAGER' && Boolean(actor.designPermissions?.editWebsiteLayout || actor.designPermissions?.editContactFooterInfo || actor.designPermissions?.manageBanners));
    if (!allowed) {
      res.status(403).json({ error: 'CMS Draft संपादित करने की अनुमति नहीं है।' });
      return;
    }
    const state = loadState();
    try {
      const nextDraft = sanitizeCmsPayload(req.body || {}, state.cmsState.draft);
      nextDraft.updatedBy = actor.name;
      state.cmsState.draft = nextDraft;
      pushAudit(state, actor, 'FRONT_PAGE_UPDATE', 'Saved CMS Draft', `Template: ${nextDraft.templateId || 'FMCG_DISTRIBUTOR'} · Banners: ${nextDraft.banners.length}`, { module: 'CMS' });
      saveState(state);
      res.json({ cmsState: state.cmsState, bootstrap: buildBootstrapForUser(state, actor) });
    } catch (err: unknown) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/cms/publish', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const allowed =
      isAdminRole(actor.role) ||
      hasModulePermission(req.effectivePermissions!, 'CMS', 'APPROVE') ||
      (actor.role === 'DESIGN_MANAGER' && actor.designPermissions?.publishContent !== false);
    if (!allowed) {
      res.status(403).json({ error: 'CMS लाइव पब्लिश करने की अनुमति केवल Admin या Publish-अधिकृत Designer को है।' });
      return;
    }
    const state = loadState();
    try {
      const draft = req.body?.draft ? sanitizeCmsPayload(req.body.draft, state.cmsState.draft) : state.cmsState.draft;
      // Save previous live snapshot into version history with diffSummary
      if (state.cmsState.published) {
        const prevPub = state.cmsState.published;
        const diffSummary: string[] = [];
        if (prevPub.frontPageHeadline !== draft.frontPageHeadline) diffSummary.push('Headline updated');
        if (prevPub.frontPageAnnouncement !== draft.frontPageAnnouncement) diffSummary.push('Announcement updated');
        if (prevPub.privacyPolicy !== draft.privacyPolicy) diffSummary.push('Privacy Policy updated');
        if (JSON.stringify(prevPub.termsAndConditions) !== JSON.stringify(draft.termsAndConditions)) diffSummary.push('Terms & Conditions updated');
        if (prevPub.paymentInstructions !== draft.paymentInstructions) diffSummary.push('Payment Instructions updated');
        if (prevPub.deliveryInstructions !== draft.deliveryInstructions) diffSummary.push('Delivery Instructions updated');
        if (prevPub.contactPhone !== draft.contactPhone || prevPub.contactAddress !== draft.contactAddress) diffSummary.push('Contact details updated');
        if ((prevPub.banners?.length || 0) !== (draft.banners?.length || 0)) diffSummary.push(`Banners count ${prevPub.banners?.length || 0} → ${draft.banners?.length || 0}`);
        if (prevPub.primaryColor !== draft.primaryColor || prevPub.accentColor !== draft.accentColor) diffSummary.push('Theme colors updated');
        if (diffSummary.length === 0) diffSummary.push('Layout / content published');

        const ver: CmsPublishedVersion = {
          versionId: `cms-v-${Date.now()}`,
          versionLabel: `v${(state.cmsState.publishedHistory?.length || 0) + 1}.0`,
          publishedAt: state.cmsState.lastPublishedAt || new Date().toISOString(),
          publishedBy: state.cmsState.lastPublishedBy || actor.name,
          note: req.body?.note ? String(req.body.note) : 'Pre-publish archive',
          diffSummary,
          snapshot: structuredClone(prevPub),
        };
        state.cmsState.publishedHistory = [ver, ...(state.cmsState.publishedHistory || [])].slice(0, 25);
      }

      draft.updatedBy = actor.name;
      state.cmsState.draft = draft;
      state.cmsState.published = structuredClone(draft);
      state.cmsState.lastPublishedAt = new Date().toISOString();
      state.cmsState.lastPublishedBy = actor.name;

      // Sync safe CMS fields onto companySettings
      state.companySettings.frontPageHeadline = draft.frontPageHeadline;
      state.companySettings.frontPageSubheading = draft.frontPageSubheading;
      state.companySettings.frontPageAnnouncement = draft.frontPageAnnouncement;
      state.companySettings.showAnnouncementBanner = draft.showAnnouncementBanner;
      state.companySettings.announcementBadgeText = draft.announcementBadgeText;
      state.companySettings.privacyPolicy = draft.privacyPolicy;
      state.companySettings.termsAndConditions = draft.termsAndConditions;
      state.companySettings.highlightCategory = draft.highlightCategory;
      state.companySettings.minOrderValue = draft.minOrderValue;

      if (Array.isArray(draft.hiddenFromShopkeeperIds)) {
        const hideSet = new Set(draft.hiddenFromShopkeeperIds);
        state.products.forEach((p) => {
          if (hideSet.has(p.id)) p.availability = 'HIDDEN_FROM_SHOPKEEPER';
          else if (p.availability === 'HIDDEN_FROM_SHOPKEEPER') p.availability = 'AVAILABLE';
        });
      }

      pushAudit(state, actor, 'CMS_PUBLISH', 'Published Website CMS Live', `Template: ${draft.templateId || 'FMCG_DISTRIBUTOR'} · ${draft.banners.length} banner(s)`, { module: 'CMS' });
      saveState(state);
      res.json({ cmsState: state.cmsState, bootstrap: buildBootstrapForUser(state, actor) });
    } catch (err: unknown) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/cms/restore', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const allowed =
      isAdminRole(actor.role) ||
      hasModulePermission(req.effectivePermissions!, 'CMS', 'APPROVE') ||
      (actor.role === 'DESIGN_MANAGER' && actor.designPermissions?.publishContent !== false);
    if (!allowed) {
      res.status(403).json({ error: 'CMS संस्करण रिस्टोर करने की अनुमति नहीं है।' });
      return;
    }
    const state = loadState();
    const versionId = String(req.body?.versionId || '');
    const target = (state.cmsState.publishedHistory || []).find((v) => v.versionId === versionId);
    if (!target) {
      res.status(404).json({ error: 'CMS published version not found.' });
      return;
    }
    const archive: CmsPublishedVersion = {
      versionId: `cms-v-${Date.now()}`,
      publishedAt: state.cmsState.lastPublishedAt || new Date().toISOString(),
      publishedBy: state.cmsState.lastPublishedBy || actor.name,
      note: 'Backup before version restore',
      snapshot: structuredClone(state.cmsState.published),
    };
    state.cmsState.publishedHistory = [archive, ...(state.cmsState.publishedHistory || [])].slice(0, 20);
    state.cmsState.draft = structuredClone(target.snapshot);
    state.cmsState.published = structuredClone(target.snapshot);
    state.cmsState.lastPublishedAt = new Date().toISOString();
    state.cmsState.lastPublishedBy = actor.name;
    pushAudit(state, actor, 'CMS_PUBLISH', `Restored CMS Version ${versionId}`, `Originally published ${target.publishedAt}`, { module: 'CMS' });
    saveState(state);
    res.json({ cmsState: state.cmsState, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/enquiries/:id', requireAuth, requirePermission('CMS', 'EDIT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const enq = state.customerEnquiries.find((e) => e.id === req.params.id);
    if (!enq) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    if (req.body?.status) enq.status = req.body.status;
    if (req.body?.adminNote !== undefined) enq.adminNote = String(req.body.adminNote);
    pushAudit(state, actor, 'ENQUIRY_UPDATE', `Enquiry ${enq.status}: ${enq.name}`, enq.adminNote || enq.phone, { module: 'CMS', relatedId: enq.id });
    saveState(state);
    res.json({ enquiry: enq, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 13. Website & Design Manager Portal Routes (Module 7 & 8)
  app.put('/api/admin/users/:id/design-permissions', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const target = state.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const base = target.designPermissions || createDefaultDesignManagerPermissions();
    const incoming = req.body?.designPermissions || req.body || {};
    const nextPerms: DesignManagerPermissionProfile = {
      editWebsiteLayout: incoming.editWebsiteLayout !== undefined ? Boolean(incoming.editWebsiteLayout) : base.editWebsiteLayout,
      manageBanners: incoming.manageBanners !== undefined ? Boolean(incoming.manageBanners) : base.manageBanners,
      createSchemeTemplates: incoming.createSchemeTemplates !== undefined ? Boolean(incoming.createSchemeTemplates) : base.createSchemeTemplates,
      editSchemeTemplates: incoming.editSchemeTemplates !== undefined ? Boolean(incoming.editSchemeTemplates) : base.editSchemeTemplates,
      submitSchemesForApproval: incoming.submitSchemesForApproval !== undefined ? Boolean(incoming.submitSchemesForApproval) : base.submitSchemesForApproval,
      uploadWebsiteMedia: incoming.uploadWebsiteMedia !== undefined ? Boolean(incoming.uploadWebsiteMedia) : base.uploadWebsiteMedia,
      editShopkeeperProfileInfo: incoming.editShopkeeperProfileInfo !== undefined ? Boolean(incoming.editShopkeeperProfileInfo) : base.editShopkeeperProfileInfo,
      createPromoContent: incoming.createPromoContent !== undefined ? Boolean(incoming.createPromoContent) : base.createPromoContent,
      viewContentAnalytics: incoming.viewContentAnalytics !== undefined ? Boolean(incoming.viewContentAnalytics) : base.viewContentAnalytics,
      manageCategoriesShowcase: incoming.manageCategoriesShowcase !== undefined ? Boolean(incoming.manageCategoriesShowcase) : base.manageCategoriesShowcase,
      publishContent: incoming.publishContent !== undefined ? Boolean(incoming.publishContent) : base.publishContent,
      editContactFooterInfo: incoming.editContactFooterInfo !== undefined ? Boolean(incoming.editContactFooterInfo) : base.editContactFooterInfo,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.name,
    };
    target.designPermissions = nextPerms;
    pushAudit(state, actor, 'PERMISSION_UPDATE', `Design Manager Permissions: ${target.name}`, `publishContent=${nextPerms.publishContent}, banners=${nextPerms.manageBanners}, schemes=${nextPerms.createSchemeTemplates}`, {
      module: 'PERMISSIONS',
      relatedId: target.id,
    });
    saveState(state);
    res.json({ user: sanitizeUser(target, actor.role, actor.id), bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.put('/api/design/website-studio', requireAuth, requireRoles('DESIGN_MANAGER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const dp = actor.designPermissions || createDefaultDesignManagerPermissions();
    if (!isAdminRole(actor.role) && !dp.editWebsiteLayout && !dp.manageBanners && !dp.editContactFooterInfo && !dp.manageCategoriesShowcase) {
      res.status(403).json({ error: 'आपको Website Design Studio संपादित करने की अनुमति नहीं है।' });
      return;
    }
    const body = req.body || {};
    const publishNow = Boolean(body.publishNow);
    if (publishNow && !isAdminRole(actor.role) && !dp.publishContent) {
      res.status(403).json({ error: 'सीधे वेबसाइट लाइव पब्लिश करने की अनुमति केवल Admin या Publish-प्राप्त Design Manager को है।' });
      return;
    }
    try {
      if (body.draft && typeof body.draft === 'object') {
        const nextDraft = sanitizeCmsPayload(body.draft as Record<string, unknown>, state.cmsState.draft);
        nextDraft.updatedBy = actor.name;
        state.cmsState.draft = nextDraft;
        if (publishNow) {
          if (state.cmsState.published) {
            state.cmsState.publishedHistory = [
              {
                versionId: `cms-v-${Date.now()}`,
                publishedAt: state.cmsState.lastPublishedAt || new Date().toISOString(),
                publishedBy: state.cmsState.lastPublishedBy || actor.name,
                note: 'Studio update archive',
                snapshot: structuredClone(state.cmsState.published),
              },
              ...(state.cmsState.publishedHistory || []),
            ].slice(0, 20);
          }
          state.cmsState.published = structuredClone(nextDraft);
          state.cmsState.lastPublishedAt = new Date().toISOString();
          state.cmsState.lastPublishedBy = actor.name;
          state.companySettings.frontPageHeadline = nextDraft.frontPageHeadline;
          state.companySettings.frontPageSubheading = nextDraft.frontPageSubheading;
          state.companySettings.frontPageAnnouncement = nextDraft.frontPageAnnouncement;
          state.companySettings.showAnnouncementBanner = nextDraft.showAnnouncementBanner;
          state.companySettings.announcementBadgeText = nextDraft.announcementBadgeText;
        }
      }
      if (Array.isArray(body.websiteBanners)) {
        if (!isAdminRole(actor.role) && !dp.manageBanners) {
          res.status(403).json({ error: 'बैनर प्रबंधन अनुमति बंद है।' });
          return;
        }
        state.websiteBanners = (body.websiteBanners as WebsiteBannerItem[]).map((wb) => ({
          ...wb,
          approvalStatus:
            isAdminRole(actor.role) || dp.publishContent
              ? wb.approvalStatus || 'PUBLISHED'
              : wb.approvalStatus === 'PUBLISHED' && !dp.publishContent
              ? 'PENDING_APPROVAL'
              : wb.approvalStatus || 'PENDING_APPROVAL',
          createdById: wb.createdById || actor.id,
          createdByName: wb.createdByName || actor.name,
          createdAt: wb.createdAt || new Date().toISOString(),
        }));
      }
      pushAudit(state, actor, 'DESIGN_STUDIO_UPDATE', publishNow ? 'Published Website Design Studio' : 'Saved Website Design Draft', `By ${actor.name} · Banners: ${state.websiteBanners.length}`, { module: 'CMS' });
      saveState(state);
      res.json({ cmsState: state.cmsState, websiteBanners: state.websiteBanners, bootstrap: buildBootstrapForUser(state, actor) });
    } catch (err: unknown) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/design/banners/:id/review', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const banner = state.websiteBanners.find((b) => b.id === req.params.id);
    if (!banner) {
      res.status(404).json({ error: 'Website banner not found.' });
      return;
    }
    const action = String(req.body?.action || 'PUBLISH').toUpperCase();
    const now = new Date().toISOString();
    if (action === 'REJECT') {
      banner.approvalStatus = 'REJECTED';
      banner.isActive = false;
    } else if (action === 'APPROVE') {
      banner.approvalStatus = 'APPROVED';
    } else if (action === 'UNPUBLISH') {
      banner.approvalStatus = 'DRAFT';
      banner.isActive = false;
    } else {
      banner.approvalStatus = 'PUBLISHED';
      banner.isActive = true;
    }
    banner.reviewedByName = actor.name;
    banner.reviewedAt = now;
    banner.reviewNote = req.body?.reviewNote ? String(req.body.reviewNote).trim() : undefined;
    pushAudit(state, actor, 'DESIGN_STUDIO_UPDATE', `Banner ${action}: ${banner.titleEn}`, banner.reviewNote || banner.titleHi, { module: 'CMS', relatedId: banner.id });
    saveState(state);
    res.json({ banner, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.get('/api/design/scheme-templates', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (isAdminRole(actor.role) || actor.role === 'BILLER' || actor.role === 'DESIGN_MANAGER') {
      res.json({ schemeTemplates: state.schemeTemplates });
      return;
    }
    res.json({
      schemeTemplates: state.schemeTemplates.filter((st) => st.status === 'PUBLISHED' || st.status === 'APPROVED'),
    });
  });

  app.post('/api/design/scheme-templates', requireAuth, requireRoles('DESIGN_MANAGER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const dp = actor.designPermissions || createDefaultDesignManagerPermissions();
    if (!isAdminRole(actor.role) && !dp.createSchemeTemplates) {
      res.status(403).json({ error: 'स्कीम टेम्पलेट बनाने की अनुमति नहीं है।' });
      return;
    }
    const b = req.body || {};
    if (!b.titleEn || !b.brandOrCompany) {
      res.status(400).json({ error: 'Scheme Title (English) and Company / Brand Name are required.' });
      return;
    }
    const now = new Date().toISOString();
    const submitForApproval = Boolean(b.submitForApproval);
    if (submitForApproval && !isAdminRole(actor.role) && !dp.submitSchemesForApproval) {
      res.status(403).json({ error: 'अप्रूवल के लिए स्कीम सबमिट करने की अनुमति बंद है।' });
      return;
    }
    const initialStatus: SchemeTemplateStatus =
      isAdminRole(actor.role) && b.publishImmediately
        ? 'PUBLISHED'
        : submitForApproval
        ? 'PENDING_APPROVAL'
        : 'DRAFT';

    const rec: SchemeTemplateRecord = {
      id: `stpl-${Date.now()}`,
      templateKey: (b.templateKey || 'COMPANY_SCHEME') as SchemeTemplateRecord['templateKey'],
      titleEn: String(b.titleEn).trim(),
      titleHi: String(b.titleHi || b.titleEn).trim(),
      brandOrCompany: String(b.brandOrCompany).trim(),
      productName: b.productName ? String(b.productName).trim() : undefined,
      productId: b.productId ? String(b.productId).trim() : undefined,
      logoUrl: b.logoUrl ? String(b.logoUrl) : undefined,
      productImageUrl: b.productImageUrl ? String(b.productImageUrl) : undefined,
      promoOfferText: b.promoOfferText ? String(b.promoOfferText).trim() : undefined,
      displayMrpText: b.displayMrpText ? String(b.displayMrpText).trim() : undefined,
      descriptionEn: String(b.descriptionEn || ''),
      descriptionHi: String(b.descriptionHi || b.descriptionEn || ''),
      minOrderQtyText: b.minOrderQtyText ? String(b.minOrderQtyText).trim() : undefined,
      termsAndConditions: b.termsAndConditions ? String(b.termsAndConditions).trim() : undefined,
      bgColor: String(b.bgColor || '#0f172a'),
      accentColor: String(b.accentColor || '#f59e0b'),
      textColor: String(b.textColor || '#ffffff'),
      fontStyle: (b.fontStyle || 'MODERN') as SchemeTemplateRecord['fontStyle'],
      startDate: String(b.startDate || now.slice(0, 10)),
      endDate: String(b.endDate || '2026-12-31'),
      status: initialStatus,
      publishToWebsite: Boolean(b.publishToWebsite),
      targetMode: (b.targetMode || 'ALL_SHOPKEEPERS') as SchemeTemplateRecord['targetMode'],
      targetRetailerIds: Array.isArray(b.targetRetailerIds) ? b.targetRetailerIds.map(String) : undefined,
      targetCompany: b.targetCompany ? String(b.targetCompany) : undefined,
      targetProductId: b.targetProductId ? String(b.targetProductId) : undefined,
      popupFrequency: (b.popupFrequency || 'ONCE_PER_DAY') as SchemeTemplateRecord['popupFrequency'],
      createdById: actor.id,
      createdByName: actor.name,
      createdAt: now,
      submittedAt: submitForApproval ? now : undefined,
      publishedAt: initialStatus === 'PUBLISHED' ? now : undefined,
      seenCount: 0,
      readCount: 0,
      clickCount: 0,
    };
    state.schemeTemplates.unshift(rec);
    if (initialStatus === 'PENDING_APPROVAL') {
      pushNotif(state, {
        title: `Scheme Approval Pending: ${rec.titleEn}`,
        message: `${actor.name} submitted "${rec.titleEn}" (${rec.brandOrCompany}) for Admin/Biller review.`,
        hindiMessage: `${actor.name} ने नई स्कीम "${rec.titleHi}" अप्रूवल के लिए भेजी है।`,
        type: 'SCHEME',
        targetRole: 'ADMIN',
        relatedId: rec.id,
      });
    }
    pushAudit(state, actor, 'SCHEME_TEMPLATE_ACTION', `Created Scheme Template (${initialStatus}): ${rec.titleEn}`, `Brand: ${rec.brandOrCompany}`, { module: 'SCHEMES', relatedId: rec.id });
    saveState(state);
    res.status(201).json({ schemeTemplate: rec, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.put('/api/design/scheme-templates/:id', requireAuth, requireRoles('DESIGN_MANAGER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const dp = actor.designPermissions || createDefaultDesignManagerPermissions();
    if (!isAdminRole(actor.role) && !dp.editSchemeTemplates) {
      res.status(403).json({ error: 'स्कीम टेम्पलेट संपादित करने की अनुमति नहीं है।' });
      return;
    }
    const rec = state.schemeTemplates.find((s) => s.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Scheme template not found.' });
      return;
    }
    const b = { ...(req.body || {}) };
    delete b.id;
    delete b.createdById;
    delete b.createdByName;
    delete b.createdAt;
    if (!isAdminRole(actor.role) && !dp.publishContent) {
      delete b.status;
      delete b.publishedAt;
      if (rec.status === 'PUBLISHED' || rec.status === 'APPROVED') {
        rec.status = 'PENDING_APPROVAL';
      }
    }
    Object.assign(rec, b, { updatedAt: new Date().toISOString() });
    pushAudit(state, actor, 'SCHEME_TEMPLATE_ACTION', `Updated Scheme Template: ${rec.titleEn}`, `Status: ${rec.status}`, { module: 'SCHEMES', relatedId: rec.id });
    saveState(state);
    res.json({ schemeTemplate: rec, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/design/scheme-templates/:id/submit', requireAuth, requireRoles('DESIGN_MANAGER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const dp = actor.designPermissions || createDefaultDesignManagerPermissions();
    if (!isAdminRole(actor.role) && !dp.submitSchemesForApproval) {
      res.status(403).json({ error: 'स्कीम अप्रूवल के लिए भेजने की अनुमति बंद है।' });
      return;
    }
    const rec = state.schemeTemplates.find((s) => s.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Scheme template not found.' });
      return;
    }
    const now = new Date().toISOString();
    rec.status = 'PENDING_APPROVAL';
    rec.submittedAt = now;
    rec.updatedAt = now;
    pushNotif(state, {
      title: `Scheme Review Required: ${rec.titleEn}`,
      message: `${actor.name} submitted promotional scheme "${rec.titleEn}" for approval.`,
      hindiMessage: `प्रमोशनल स्कीम "${rec.titleHi}" (${rec.brandOrCompany}) स्वीकृति हेतु लंबित है।`,
      type: 'SCHEME',
      targetRole: 'ADMIN',
      relatedId: rec.id,
    });
    pushNotif(state, {
      title: `Scheme Review Required: ${rec.titleEn}`,
      message: `${actor.name} submitted "${rec.titleEn}" for Biller/Admin approval.`,
      hindiMessage: `नई स्कीम "${rec.titleHi}" अनुमोदन के लिए आई है।`,
      type: 'SCHEME',
      targetRole: 'BILLER',
      relatedId: rec.id,
    });
    pushAudit(state, actor, 'SCHEME_TEMPLATE_ACTION', `Submitted Scheme for Approval: ${rec.titleEn}`, rec.brandOrCompany, { module: 'SCHEMES', relatedId: rec.id });
    saveState(state);
    res.json({ schemeTemplate: rec, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/design/scheme-templates/:id/review', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const rec = state.schemeTemplates.find((s) => s.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Scheme template not found.' });
      return;
    }
    const action = String(req.body?.action || 'APPROVE').toUpperCase();
    const now = new Date().toISOString();
    const b = req.body || {};
    if (b.targetMode) rec.targetMode = b.targetMode;
    if (Array.isArray(b.targetRetailerIds)) rec.targetRetailerIds = b.targetRetailerIds.map(String);
    if (b.targetCompany !== undefined) rec.targetCompany = b.targetCompany ? String(b.targetCompany) : undefined;
    if (b.targetProductId !== undefined) rec.targetProductId = b.targetProductId ? String(b.targetProductId) : undefined;
    if (b.popupFrequency) rec.popupFrequency = b.popupFrequency;
    if (typeof b.publishToWebsite === 'boolean') rec.publishToWebsite = b.publishToWebsite;
    if (b.startDate) rec.startDate = String(b.startDate);
    if (b.endDate) rec.endDate = String(b.endDate);

    if (action === 'REJECT') {
      rec.status = 'REJECTED';
    } else if (action === 'PUBLISH') {
      rec.status = 'PUBLISHED';
      rec.publishedAt = now;
    } else if (action === 'UNPUBLISH') {
      rec.status = 'APPROVED';
    } else {
      rec.status = 'APPROVED';
    }
    rec.reviewedById = actor.id;
    rec.reviewedByName = actor.name;
    rec.reviewedAt = now;
    rec.reviewNote = b.reviewNote ? String(b.reviewNote).trim() : undefined;
    rec.updatedAt = now;

    pushNotif(state, {
      title: `Scheme ${rec.status}: ${rec.titleEn}`,
      message: `${actor.name} updated "${rec.titleEn}" to ${rec.status}${rec.reviewNote ? ` (${rec.reviewNote})` : ''}.`,
      hindiMessage: `स्कीम "${rec.titleHi}" की स्थिति ${rec.status} की गई।`,
      type: 'SCHEME',
      targetRole: 'DESIGN_MANAGER',
      targetUserId: rec.createdById,
      relatedId: rec.id,
    });
    if (rec.status === 'PUBLISHED') {
      pushNotif(state, {
        title: `New Offer: ${rec.titleEn}`,
        message: `${rec.titleHi} — ${rec.promoOfferText || rec.descriptionEn}`,
        hindiMessage: `नया ऑफर: ${rec.titleHi} (${rec.promoOfferText || ''})`,
        type: 'SCHEME',
        targetRole: 'RETAILER',
        relatedId: rec.id,
      });
    }
    pushAudit(state, actor, 'SCHEME_TEMPLATE_ACTION', `Scheme ${action}: ${rec.titleEn}`, `Target: ${rec.targetMode} · Freq: ${rec.popupFrequency}${rec.reviewNote ? ` · ${rec.reviewNote}` : ''}`, {
      module: 'SCHEMES',
      relatedId: rec.id,
    });
    saveState(state);
    res.json({ schemeTemplate: rec, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/design/scheme-templates/:id/track', requireAuth, (req: AuthedRequest, res) => {
    const state = loadState();
    const rec = state.schemeTemplates.find((s) => s.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Scheme template not found.' });
      return;
    }
    const evt = String(req.body?.event || 'seen').toLowerCase();
    if (evt === 'read') rec.readCount = (rec.readCount || 0) + 1;
    else if (evt === 'click') rec.clickCount = (rec.clickCount || 0) + 1;
    else rec.seenCount = (rec.seenCount || 0) + 1;
    saveState(state);
    res.json({ seenCount: rec.seenCount, readCount: rec.readCount, clickCount: rec.clickCount });
  });

  app.post('/api/design/shopkeeper-profile-requests', requireAuth, requireRoles('DESIGN_MANAGER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const dp = actor.designPermissions || createDefaultDesignManagerPermissions();
    if (!isAdminRole(actor.role) && !dp.editShopkeeperProfileInfo) {
      res.status(403).json({ error: 'दुकानदार प्रोफ़ाइल विवरण अपडेट करने की अनुमति नहीं है।' });
      return;
    }
    const b = req.body || {};
    const retailer = state.retailers.find((r) => r.id === String(b.retailerId || ''));
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    const allowedFields = ['shopName', 'ownerName', 'address', 'village', 'category', 'photoUrl', 'businessType', 'phone', 'email', 'gstNumber'] as const;
    const sensitiveList = ['phone', 'email', 'gstNumber'];
    const incoming = (b.proposedValues || {}) as Record<string, unknown>;
    const oldValues: Record<string, unknown> = {};
    const proposedValues: Record<string, unknown> = {};
    const sensitiveFieldsTouched: string[] = [];

    for (const k of allowedFields) {
      if (incoming[k] !== undefined && String(incoming[k]) !== String((retailer as unknown as Record<string, unknown>)[k] ?? '')) {
        oldValues[k] = (retailer as unknown as Record<string, unknown>)[k];
        proposedValues[k] = String(incoming[k]).trim();
        if (sensitiveList.includes(k)) sensitiveFieldsTouched.push(k);
      }
    }
    if (Object.keys(proposedValues).length === 0) {
      res.status(400).json({ error: 'कम से कम एक बदलाव (field update) दर्ज करें।' });
      return;
    }

    const now = new Date().toISOString();
    const reqRecord: ShopkeeperProfileUpdateRequest = {
      id: `spr-${Date.now()}`,
      retailerId: retailer.id,
      retailerCode: retailer.retailerCode,
      shopName: retailer.shopName,
      requestedById: actor.id,
      requestedByName: actor.name,
      requestedByRole: actor.role,
      oldValues: oldValues as ShopkeeperProfileUpdateRequest['oldValues'],
      proposedValues: proposedValues as ShopkeeperProfileUpdateRequest['proposedValues'],
      descriptionNote: b.descriptionNote ? String(b.descriptionNote).trim() : undefined,
      requiresAdminApproval: true,
      sensitiveFieldsTouched,
      status: isAdminRole(actor.role) && b.applyImmediately ? 'APPROVED' : 'PENDING',
      notifyShopkeeperOnApprove: b.notifyShopkeeperOnApprove !== false,
      createdAt: now,
    };
    if (reqRecord.status === 'APPROVED') {
      Object.assign(retailer, proposedValues);
      reqRecord.reviewedById = actor.id;
      reqRecord.reviewedByName = actor.name;
      reqRecord.reviewedAt = now;
    } else {
      pushNotif(state, {
        title: `Shop Profile Edit Request: ${retailer.shopName}`,
        message: `${actor.name} requested profile updates on ${retailer.shopName} (${Object.keys(proposedValues).join(', ')}).`,
        hindiMessage: `${actor.name} ने ${retailer.shopName} की प्रोफ़ाइल में सुधार का अनुरोध भेजा है।`,
        type: 'SHOPKEEPER_REQUEST',
        targetRole: 'ADMIN',
        relatedId: reqRecord.id,
      });
    }
    state.profileUpdateRequests.unshift(reqRecord);
    pushAudit(state, actor, 'PROFILE_REQUEST_REVIEW', `Shop Profile Request (${reqRecord.status}): ${retailer.shopName}`, Object.keys(proposedValues).join(', '), {
      module: 'SHOPKEEPERS',
      relatedId: reqRecord.id,
      shopkeeperName: retailer.shopName,
    });
    saveState(state);
    res.status(201).json({ request: reqRecord, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/design/shopkeeper-profile-requests/:id/review', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const reqRec = state.profileUpdateRequests.find((r) => r.id === req.params.id);
    if (!reqRec) {
      res.status(404).json({ error: 'Profile update request not found.' });
      return;
    }
    if (reqRec.status !== 'PENDING') {
      res.status(400).json({ error: `Request already ${reqRec.status}.` });
      return;
    }
    const action = req.body?.action === 'REJECT' ? 'REJECT' : 'APPROVE';
    const now = new Date().toISOString();
    reqRec.status = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    reqRec.reviewedById = actor.id;
    reqRec.reviewedByName = actor.name;
    reqRec.reviewedAt = now;
    reqRec.reviewNote = req.body?.reviewNote ? String(req.body.reviewNote).trim() : undefined;

    if (action === 'APPROVE') {
      const retailer = state.retailers.find((r) => r.id === reqRec.retailerId);
      if (retailer) {
        Object.assign(retailer, reqRec.proposedValues);
        if (reqRec.notifyShopkeeperOnApprove) {
          pushNotif(state, {
            title: 'Shop Profile Updated',
            message: `Your shop details (${Object.keys(reqRec.proposedValues).join(', ')}) have been verified and updated.`,
            hindiMessage: `आपकी दुकान का विवरण सत्यापन के बाद अपडेट कर दिया गया है।`,
            type: 'SHOPKEEPER_REQUEST',
            targetRole: 'RETAILER',
            relatedId: retailer.id,
          });
        }
      }
    }
    pushNotif(state, {
      title: `Shop Profile Request ${reqRec.status}: ${reqRec.shopName}`,
      message: `${actor.name} ${reqRec.status.toLowerCase()}ed your profile edit request for ${reqRec.shopName}.`,
      hindiMessage: `${reqRec.shopName} का प्रोफ़ाइल सुधार अनुरोध ${action === 'APPROVE' ? 'स्वीकृत' : 'अस्वीकृत'} हुआ।`,
      type: 'SHOPKEEPER_REQUEST',
      targetRole: 'DESIGN_MANAGER',
      targetUserId: reqRec.requestedById,
      relatedId: reqRec.id,
    });
    const diffSummary = Object.keys(reqRec.proposedValues)
      .map((k) => `${k}: "${String((reqRec.oldValues as Record<string, unknown>)[k] ?? '-')}" -> "${String((reqRec.proposedValues as Record<string, unknown>)[k] ?? '-')}"`)
      .join(' | ');
    pushAudit(state, actor, 'PROFILE_REQUEST_REVIEW', `Profile Request ${action}: ${reqRec.shopName}`, diffSummary, {
      module: 'SHOPKEEPERS',
      relatedId: reqRec.id,
      shopkeeperName: reqRec.shopName,
    });
    saveState(state);
    res.json({ request: reqRec, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/design/promo-notifications', requireAuth, requireRoles('DESIGN_MANAGER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const dp = actor.designPermissions || createDefaultDesignManagerPermissions();
    if (!isAdminRole(actor.role) && !dp.createPromoContent) {
      res.status(403).json({ error: 'प्रमोशनल कंटेंट / सूचना बनाने की अनुमति नहीं है।' });
      return;
    }
    const b = req.body || {};
    if (!b.title || !b.message) {
      res.status(400).json({ error: 'Title and message are required.' });
      return;
    }
    const status: TargetedAnnouncement['approvalStatus'] =
      isAdminRole(actor.role) || (b.publishNow && dp.publishContent)
        ? 'PUBLISHED'
        : b.submitForApproval !== false
        ? 'PENDING_APPROVAL'
        : 'DRAFT';
    const ann: TargetedAnnouncement = {
      id: `ann-${Date.now()}`,
      title: String(b.title).trim(),
      message: String(b.message).trim(),
      priority: b.priority || 'INFO',
      category: b.category || 'NEW_SCHEME',
      audience: b.audience || 'ALL_SHOPKEEPERS',
      targetIds: Array.isArray(b.targetIds) ? b.targetIds : undefined,
      startDate: b.startDate || new Date().toISOString().slice(0, 10),
      expiryDate: b.expiryDate,
      popupEnabled: Boolean(b.popupEnabled),
      approvalStatus: status,
      createdBy: actor.name,
      createdById: actor.id,
      createdByName: actor.name,
      createdAt: new Date().toISOString(),
    };
    state.targetedAnnouncements.unshift(ann);
    if (status === 'PENDING_APPROVAL') {
      pushNotif(state, {
        title: `Promo Approval Needed: ${ann.title}`,
        message: `${actor.name} created a promotional notice for approval.`,
        hindiMessage: `${actor.name} ने नया प्रचार संदेश स्वीकृति के लिए भेजा है।`,
        type: 'SCHEME',
        targetRole: 'ADMIN',
        relatedId: ann.id,
      });
    }
    pushAudit(state, actor, 'PROMO_NOTIFICATION_ACTION', `Promo Content (${status}): ${ann.title}`, ann.message, { module: 'CMS', relatedId: ann.id });
    saveState(state);
    res.status(201).json({ announcement: ann, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/design/promo-notifications/:id/review-publish', requireAuth, requireRoles('ADMIN', 'DESIGN_MANAGER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const dp = actor.designPermissions || createDefaultDesignManagerPermissions();
    const action = String(req.body?.action || 'PUBLISH').toUpperCase();
    if (!isAdminRole(actor.role) && !(action === 'PUBLISH' && dp.publishContent)) {
      res.status(403).json({ error: 'Only Admin (or authorized Design Manager) can approve/publish promotions.' });
      return;
    }
    const ann = state.targetedAnnouncements.find((a) => a.id === req.params.id);
    if (!ann) {
      res.status(404).json({ error: 'Promotional notice not found.' });
      return;
    }
    ann.approvalStatus = action === 'REJECT' ? 'REJECTED' : action === 'APPROVE' ? 'APPROVED' : 'PUBLISHED';
    ann.reviewedByName = actor.name;
    ann.reviewedAt = new Date().toISOString();
    ann.reviewNote = req.body?.reviewNote ? String(req.body.reviewNote).trim() : undefined;
    if (ann.approvalStatus === 'PUBLISHED') {
      pushNotif(state, {
        title: ann.title,
        message: ann.message,
        hindiMessage: ann.message,
        type: 'SCHEME',
        targetRole: 'RETAILER',
        relatedId: ann.id,
      });
    }
    pushAudit(state, actor, 'PROMO_NOTIFICATION_ACTION', `Promo ${action}: ${ann.title}`, ann.reviewNote || ann.message, { module: 'CMS', relatedId: ann.id });
    saveState(state);
    res.json({ announcement: ann, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.put('/api/settings/theme', requireAuth, requirePermission('SETTINGS', 'EDIT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const validThemes: ThemeId[] = ['LIGHT', 'MODERN_BLUE', 'NAVY_GREY', 'GREEN_WHITE', 'DARK_PRO', 'CUSTOM'];
    const activeTheme: ThemeId = validThemes.includes(b.activeTheme) ? b.activeTheme : state.themeSettings.activeTheme;
    state.themeSettings = {
      activeTheme,
      customPrimaryColor: b.customPrimaryColor ? String(b.customPrimaryColor) : state.themeSettings.customPrimaryColor,
      customAccentColor: b.customAccentColor ? String(b.customAccentColor) : state.themeSettings.customAccentColor,
      sidebarStyle: b.sidebarStyle || state.themeSettings.sidebarStyle,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.name,
    };
    pushAudit(state, actor, 'THEME_UPDATE', `Updated Global ERP Theme: ${activeTheme}`, `Primary ${state.themeSettings.customPrimaryColor}`, { module: 'SETTINGS' });
    saveState(state);
    res.json({ themeSettings: state.themeSettings, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 13. Warehouses, Stock Transfers, Branches & Manufacturing Toggle
  app.post('/api/warehouses', requireAuth, requirePermission('WAREHOUSE', 'ADD'), (req: AuthedRequest, res) => {
    const state = loadState();
    const b = req.body || {};
    if (!b.name || !b.code) {
      res.status(400).json({ error: 'Warehouse name and code are required.' });
      return;
    }
    const wh: Warehouse = {
      id: `wh-${Date.now()}`,
      name: String(b.name),
      code: String(b.code).toUpperCase(),
      location: String(b.location || 'Sitapur'),
      inchargeUserId: b.inchargeUserId,
      inchargeName: b.inchargeName,
      isPrimary: Boolean(b.isPrimary),
      status: b.status || 'ACTIVE',
    };
    state.warehouses.push(wh);
    pushAudit(state, req.authUser!, 'STAFF_UPDATE', `Added Warehouse: ${wh.name}`, `${wh.code} (${wh.location})`, { module: 'WAREHOUSE', relatedId: wh.id });
    saveState(state);
    res.status(201).json({ warehouse: wh, bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.patch('/api/warehouses/:id', requireAuth, requirePermission('WAREHOUSE', 'EDIT'), (req: AuthedRequest, res) => {
    const state = loadState();
    const wh = state.warehouses.find((w) => w.id === req.params.id);
    if (!wh) { res.status(404).json({ error: 'Warehouse not found.' }); return; }
    Object.assign(wh, req.body);
    saveState(state);
    res.json({ warehouse: wh, bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/warehouse-transfers', requireAuth, requirePermission('WAREHOUSE', 'EDIT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const fromWh = state.warehouses.find((w) => w.id === b.fromWarehouseId);
    const toWh = state.warehouses.find((w) => w.id === b.toWarehouseId);
    const prod = state.products.find((p) => p.id === b.productId);
    const qtyCases = Math.max(1, Number(b.quantityCases || 0));
    if (!fromWh || !toWh || !prod || fromWh.id === toWh.id) {
      res.status(400).json({ error: 'Valid source warehouse, destination warehouse, product, and quantity are required.' });
      return;
    }
    const now = new Date().toISOString();
    const tr: StockTransfer = {
      id: `st-${Date.now()}`,
      transferNumber: `TRF-${new Date().getFullYear()}-${String(state.stockTransfers.length + 1).padStart(4, '0')}`,
      fromWarehouseId: fromWh.id,
      fromWarehouseName: fromWh.name,
      toWarehouseId: toWh.id,
      toWarehouseName: toWh.name,
      productId: prod.id,
      productName: prod.name,
      quantityCases: qtyCases,
      reason: String(b.reason || 'Godown Stock Transfer'),
      transferredBy: actor.name,
      timestamp: now,
    };
    state.stockTransfers.unshift(tr);
    state.stockLedger.unshift({
      id: `sl-${Date.now()}`,
      productId: prod.id,
      productName: prod.name,
      changeType: 'ADJUSTMENT',
      deltaCases: 0,
      balanceAfterCases: prod.stockCases || 0,
      godown: `${fromWh.name} → ${toWh.name}`,
      referenceId: tr.transferNumber,
      actorName: actor.name,
      reason: `Transfer ${qtyCases} cases: ${tr.reason}`,
      timestamp: now,
    });
    pushAudit(state, actor, 'INVENTORY_ADJUST', `Warehouse Transfer ${tr.transferNumber}`, `${prod.name} (${qtyCases} cases): ${fromWh.name} → ${toWh.name}`, { module: 'WAREHOUSE', relatedId: tr.id });
    saveState(state);
    res.status(201).json({ transfer: tr, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/branches', requireAuth, requirePermission('BRANCHES', 'ADD'), (req: AuthedRequest, res) => {
    const state = loadState();
    const b = req.body || {};
    if (!b.name || !b.code) {
      res.status(400).json({ error: 'Branch name and code are required.' });
      return;
    }
    const br: Branch = {
      id: `br-${Date.now()}`,
      name: String(b.name),
      code: String(b.code).toUpperCase(),
      city: String(b.city || ''),
      managerName: b.managerName,
      phone: b.phone,
      gstNumber: b.gstNumber,
      status: b.status || 'ACTIVE',
    };
    state.branches.push(br);
    pushAudit(state, req.authUser!, 'STAFF_UPDATE', `Added Branch: ${br.name}`, br.code, { module: 'BRANCHES', relatedId: br.id });
    saveState(state);
    res.status(201).json({ branch: br, bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.patch('/api/branches/:id', requireAuth, requirePermission('BRANCHES', 'EDIT'), (req: AuthedRequest, res) => {
    const state = loadState();
    const br = state.branches.find((x) => x.id === req.params.id);
    if (!br) { res.status(404).json({ error: 'Branch not found.' }); return; }
    Object.assign(br, req.body);
    saveState(state);
    res.json({ branch: br, bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/admin/manufacturing-toggle', requireAuth, requirePermission('MANUFACTURING', 'EDIT'), (req: AuthedRequest, res) => {
    const state = loadState();
    const enabled = Boolean(req.body?.enabled);
    state.companySettings.manufacturingEnabled = enabled;
    pushAudit(state, req.authUser!, 'ADMIN_APPROVAL', `Manufacturing Module ${enabled ? 'Enabled' : 'Disabled'}`, `Toggled by ${req.authUser!.name}`, { module: 'MANUFACTURING' });
    saveState(state);
    res.json({ manufacturingEnabled: enabled, bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  // 14. Security Policy, Real SQLite Backups, Restore & DB Health
  app.put('/api/admin/security-settings', requireAuth, requirePermission('SETTINGS', 'EDIT'), (req: AuthedRequest, res) => {
    const state = loadState();
    const b = req.body || {};
    state.securityPolicy = {
      ...state.securityPolicy,
      minPasswordLength: Math.max(6, Number(b.minPasswordLength ?? state.securityPolicy.minPasswordLength)),
      requireUppercase: b.requireUppercase !== undefined ? Boolean(b.requireUppercase) : state.securityPolicy.requireUppercase,
      requireNumber: b.requireNumber !== undefined ? Boolean(b.requireNumber) : state.securityPolicy.requireNumber,
      requireSpecialChar: b.requireSpecialChar !== undefined ? Boolean(b.requireSpecialChar) : state.securityPolicy.requireSpecialChar,
      maxLoginAttempts: Math.max(2, Number(b.maxLoginAttempts ?? state.securityPolicy.maxLoginAttempts)),
      lockoutMinutes: Math.max(1, Number(b.lockoutMinutes ?? state.securityPolicy.lockoutMinutes)),
      sessionExpiryHours: Math.max(1, Number(b.sessionExpiryHours ?? state.securityPolicy.sessionExpiryHours)),
      passwordExpiryDays: Math.max(0, Number(b.passwordExpiryDays ?? state.securityPolicy.passwordExpiryDays)),
      require2FaForAdmins: b.require2FaForAdmins !== undefined ? Boolean(b.require2FaForAdmins) : state.securityPolicy.require2FaForAdmins,
    };
    pushAudit(state, req.authUser!, 'SECURITY_EVENT', 'Security Policy Updated', `MinLen=${state.securityPolicy.minPasswordLength}, MaxAttempts=${state.securityPolicy.maxLoginAttempts}, Expiry=${state.securityPolicy.sessionExpiryHours}h`, { module: 'SETTINGS' });
    saveState(state);
    res.json({ securityPolicy: state.securityPolicy, bootstrap: buildBootstrapForUser(state, req.authUser!) });
  });

  app.post('/api/admin/backups', requireAuth, requirePermission('SETTINGS', 'EXPORT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const record = createDatabaseBackup(actor.name, 'MANUAL', req.body?.note ? String(req.body.note) : undefined);
    state.backups.unshift(record);
    pushAudit(state, actor, 'BACKUP_RESTORE', `SQLite Backup Created: ${record.filename}`, `Size: ${(record.sizeBytes / 1024).toFixed(1)} KB`, { module: 'SETTINGS', relatedId: record.id });
    saveState(state);
    res.status(201).json({ backup: record, dbHealth: getDbHealthStats(state), bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.get('/api/admin/backups/:filename/download', requireAuth, requirePermission('SETTINGS', 'EXPORT'), (req, res) => {
    const filePath = getBackupFilePath(String(req.params.filename));
    if (!filePath) {
      res.status(404).json({ error: 'Backup file not found on disk.' });
      return;
    }
    res.download(filePath, path.basename(filePath));
  });

  app.post('/api/admin/backups/:id/restore', requireAuth, requirePermission('SETTINGS', 'MANAGE_ACCESS'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (String(req.body?.confirmPhrase || '').trim() !== 'RESTORE DATABASE') {
      res.status(400).json({ error: 'Confirmation phrase "RESTORE DATABASE" is required.' });
      return;
    }
    try {
      const result = restoreDatabaseBackup(String(req.params.id), actor.name);
      const state = loadState();
      pushAudit(state, actor, 'BACKUP_RESTORE', `Database Restored from Backup ${req.params.id}`, `Safety snapshot taken: ${result.safetyBackup.filename}`, { module: 'SETTINGS', relatedId: result.safetyBackup.id });
      saveState(state);
      res.json({ ...result, bootstrap: buildBootstrapForUser(state, actor) });
    } catch (err: unknown) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.get('/api/admin/db-health', requireAuth, requirePermission('SETTINGS', 'VIEW'), (_req, res) => {
    const state = loadState();
    res.json({ dbHealth: getDbHealthStats(state), sessions: listActiveSessions(state) });
  });

  // 15. RBAC-Strict Global Search
  app.get('/api/search', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const q = String(req.query.q || '').trim().toLowerCase();
    if (!q) {
      res.json({ results: [] });
      return;
    }
    const results: GlobalSearchResult[] = [];
    const role = actor.role;
    const isAdmin = isAdminRole(role);
    const boot = buildBootstrapForUser(state, actor);

    // Search permitted products (already sanitized per role)
    boot.products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.hindiName || '').toLowerCase().includes(q) ||
          (p.company || '').toLowerCase().includes(q) ||
          (p.productCode || '').toLowerCase().includes(q) ||
          (p.barcode || '').toLowerCase().includes(q)
      )
      .slice(0, 8)
      .forEach((p) => {
        results.push({
          id: `sr-prod-${p.id}`,
          type: 'PRODUCT',
          title: p.name,
          subtitle: `${p.company || 'Monika'} · ${p.category}`,
          meta: role === 'RETAILER' || role === 'PACKER' ? `Pack: ${p.casePack} ${p.unit}` : `₹${p.ratePerUnit || 0}/${p.unit}`,
          status: p.availability || 'AVAILABLE',
          targetTab: role === 'RETAILER' ? 'catalog' : role === 'SALESMAN' ? 'order' : role === 'PACKER' ? 'queue' : 'inventory',
          entityId: p.id,
        });
      });

    // Search permitted orders (already role-filtered & redacted)
    boot.orders
      .filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          o.retailerName.toLowerCase().includes(q) ||
          (o.busyInvoiceNumber || '').toLowerCase().includes(q) ||
          o.village.toLowerCase().includes(q)
      )
      .slice(0, 8)
      .forEach((o) => {
        results.push({
          id: `sr-ord-${o.id}`,
          type: 'ORDER',
          title: `${o.orderNumber}${o.busyInvoiceNumber ? ` · ${o.busyInvoiceNumber}` : ''}`,
          subtitle: `${o.retailerName} (${o.village})`,
          meta: role === 'PACKER' || role === 'RETAILER' ? `${o.items.length} items` : `₹${Math.round(o.totalAmount).toLocaleString('en-IN')}`,
          status: o.status,
          targetTab: role === 'RETAILER' ? 'orders' : role === 'BILLER' ? 'billing' : role === 'PACKER' ? 'queue' : role === 'DELIVERY_BOY' ? 'deliveries' : 'orders',
          entityId: o.id,
        });
      });

    // Search permitted shopkeepers
    boot.retailers
      .filter(
        (r) =>
          r.shopName.toLowerCase().includes(q) ||
          r.ownerName.toLowerCase().includes(q) ||
          r.village.toLowerCase().includes(q) ||
          r.phone.toLowerCase().includes(q) ||
          (r.retailerCode || '').toLowerCase().includes(q)
      )
      .slice(0, 8)
      .forEach((r) => {
        results.push({
          id: `sr-ret-${r.id}`,
          type: 'RETAILER',
          title: r.shopName,
          subtitle: `${r.ownerName} · ${r.village}`,
          meta: r.phone,
          status: r.status,
          targetTab: role === 'SALESMAN' ? 'shops' : role === 'BILLER' ? 'shopkeepers' : 'retailers',
          entityId: r.id,
        });
      });

    // Search permitted staff/employees (Admins only)
    if (isAdmin) {
      boot.users
        .filter(
          (u) =>
            u.role !== 'RETAILER' &&
            (u.name.toLowerCase().includes(q) ||
              (u.employeeId || '').toLowerCase().includes(q) ||
              u.phone.toLowerCase().includes(q) ||
              u.role.toLowerCase().includes(q))
        )
        .slice(0, 6)
        .forEach((u) => {
          results.push({
            id: `sr-usr-${u.id}`,
            type: 'USER',
            title: u.name,
            subtitle: `${u.role} · ${u.employeeId || u.id}`,
            meta: u.phone,
            status: u.employmentStatus || u.status,
            targetTab: u.role === 'SALESMAN' ? 'salesmen' : 'users',
            entityId: u.id,
          });
        });

      boot.suppliers
        .filter((s) => s.name.toLowerCase().includes(q) || s.companyName.toLowerCase().includes(q))
        .slice(0, 4)
        .forEach((s) => {
          results.push({
            id: `sr-sup-${s.id}`,
            type: 'SUPPLIER',
            title: s.companyName,
            subtitle: s.name,
            meta: s.phone,
            targetTab: 'purchases',
            entityId: s.id,
          });
        });
    }

    // Payments (role-permitted)
    boot.payments
      .filter(
        (p) =>
          p.receiptNumber.toLowerCase().includes(q) ||
          p.retailerName.toLowerCase().includes(q) ||
          (p.invoiceNumber || '').toLowerCase().includes(q)
      )
      .slice(0, 5)
      .forEach((p) => {
        results.push({
          id: `sr-pay-${p.id}`,
          type: 'PAYMENT',
          title: `${p.receiptNumber} · ₹${p.amount.toLocaleString('en-IN')}`,
          subtitle: `${p.retailerName} (${p.mode})`,
          status: p.status,
          targetTab: role === 'BILLER' ? 'payments' : role === 'RETAILER' ? 'ledger' : 'finance',
          entityId: p.id,
        });
      });

    // Expenses (strictly RBAC-filtered in boot.staffExpenses!)
    boot.staffExpenses
      .filter(
        (e) =>
          (e.expenseNumber || '').toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          (e.categoryLabel || e.category).toLowerCase().includes(q) ||
          e.userName.toLowerCase().includes(q) ||
          (e.vehicleNumber || '').toLowerCase().includes(q)
      )
      .slice(0, 6)
      .forEach((e) => {
        results.push({
          id: `sr-exp-${e.id}`,
          type: 'EXPENSE',
          title: `${e.expenseNumber || e.id} · ₹${e.amount.toLocaleString('en-IN')}`,
          subtitle: `${e.userName} (${e.categoryLabel || e.category})`,
          meta: e.date,
          status: e.status,
          targetTab: isAdmin
            ? 'hr_expenses'
            : role === 'BILLER'
            ? e.userId === actor.id
              ? 'my_expenses'
              : 'expense_approvals'
            : 'expenses',
          entityId: e.id,
        });
      });

    // Collections (strictly scoped)
    [
      ...boot.salesmanCollectionEntries.map((sc) => ({
        id: sc.id,
        ref: sc.receiptNumber,
        shop: sc.retailerName,
        amount: sc.amount,
        mode: sc.mode,
        status: sc.verificationStatus,
        by: sc.salesmanName,
      })),
      ...boot.deliveryCollectionEntries.map((dc) => ({
        id: dc.id,
        ref: dc.receiptNumber || dc.orderNumber || dc.id,
        shop: dc.retailerName,
        amount: dc.amountCollected,
        mode: dc.method,
        status: dc.verificationStatus || 'VERIFIED',
        by: dc.deliveryBoyName,
      })),
    ]
      .filter(
        (c) =>
          c.ref.toLowerCase().includes(q) ||
          c.shop.toLowerCase().includes(q) ||
          c.by.toLowerCase().includes(q)
      )
      .slice(0, 5)
      .forEach((c) => {
        results.push({
          id: `sr-col-${c.id}`,
          type: 'COLLECTION',
          title: `${c.ref} · ₹${c.amount.toLocaleString('en-IN')}`,
          subtitle: `${c.shop} (${c.by} · ${c.mode})`,
          status: c.status,
          targetTab: role === 'BILLER' ? 'collections' : role === 'SALESMAN' ? 'collection' : role === 'DELIVERY_BOY' ? 'collection' : 'finance',
          entityId: c.id,
        });
      });

    // Delivery Assignments (strictly scoped)
    boot.deliveryAssignments
      .filter(
        (da) =>
          da.id.toLowerCase().includes(q) ||
          da.orderNumber.toLowerCase().includes(q) ||
          da.retailerName.toLowerCase().includes(q) ||
          da.deliveryBoyName.toLowerCase().includes(q) ||
          (da.busyInvoiceNumber || '').toLowerCase().includes(q)
      )
      .slice(0, 5)
      .forEach((da) => {
        results.push({
          id: `sr-del-${da.id}`,
          type: 'DELIVERY',
          title: `${da.orderNumber} · ${da.deliveryBoyName}`,
          subtitle: `${da.retailerName} (${da.village})`,
          meta: da.expectedDeliveryDate,
          status: da.status,
          targetTab: role === 'DELIVERY_BOY' ? 'deliveries' : role === 'BILLER' ? 'delivery' : 'orders',
          entityId: da.orderId,
        });
      });

    // Holidays & Staff Self Records
    boot.companyHolidays
      .filter((h) => h.name.toLowerCase().includes(q) || h.date.includes(q))
      .slice(0, 3)
      .forEach((h) => {
        results.push({
          id: `sr-hol-${h.id}`,
          type: 'HOLIDAY',
          title: h.name,
          subtitle: `${h.date} · ${h.type}`,
          targetTab: isAdmin ? 'leaves' : 'staff_portal',
          entityId: h.id,
        });
      });

    res.json({ results: results.slice(0, 25) });
  });

  // 16. Employee / Staff Self-Service Portal APIs (strictly scoped to req.authUser.id)
  app.get('/api/hr/my-summary', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const year = String(req.query.year || new Date().toISOString().slice(0, 4));
    const month = String(req.query.month || new Date().toISOString().slice(0, 7));

    const myAttendance = state.attendance.filter((a) => a.userId === actor.id);
    const myLeaves = state.leaveRequests.filter((l) => l.userId === actor.id);
    const myPayroll = state.payrollRecords.filter((p) => p.userId === actor.id);
    const myAdvances = state.salaryAdvances.filter((a) => a.userId === actor.id);
    const myExpenses = state.staffExpenses.filter((e) => e.userId === actor.id);
    const myTasks = state.workAssignments.filter((w) => w.userId === actor.id);

    const paidMonthly = actor.allowedPaidLeavesPerMonth ?? state.attendancePolicy.defaultPaidLeavesPerMonth ?? 1.5;
    const paidYearly = actor.allowedPaidLeavesPerYear ?? state.attendancePolicy.defaultPaidLeavesPerYear ?? 18;
    const approvedPaidUsedThisYear = myLeaves
      .filter((l) => l.status === 'APPROVED' && l.fromDate.startsWith(year) && l.leaveType !== 'UNPAID' && l.convertedLeaveType !== 'UNPAID_LEAVE')
      .reduce((acc, l) => acc + (l.daysCount || 1), 0);

    const today = new Date().toISOString().slice(0, 10);
    const todayAttendance = myAttendance.find((a) => a.date === today) || null;

    res.json({
      profile: sanitizeUser(actor, actor.role, actor.id),
      today,
      todayAttendance,
      attendance: myAttendance.filter((a) => a.date.startsWith(month)),
      allAttendance: myAttendance,
      leaveRequests: myLeaves,
      leaveBalance: {
        allowedMonthly: paidMonthly,
        allowedYearly: paidYearly,
        usedYearly: approvedPaidUsedThisYear,
        remainingYearly: Math.max(0, Number((paidYearly - approvedPaidUsedThisYear).toFixed(1))),
      },
      companyHolidays: state.companyHolidays,
      attendancePolicy: state.attendancePolicy,
      payrollRecords: myPayroll,
      salaryAdvances: myAdvances,
      staffExpenses: myExpenses,
      workAssignments: myTasks,
    });
  });

  app.post('/api/hr/my-checkin', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (actor.role === 'RETAILER') {
      res.status(403).json({ error: 'Shopkeepers cannot check in as staff.' });
      return;
    }
    const state = loadState();
    const today = new Date().toISOString().slice(0, 10);
    const existing = state.attendance.find((a) => a.userId === actor.id && a.date === today);
    if (existing && existing.checkInTime) {
      res.status(409).json({ error: `Already checked in today at ${existing.checkInTime}.` });
      return;
    }
    const nowTime = new Date().toTimeString().slice(0, 5);
    const policy = state.attendancePolicy;
    const [sH, sM] = (policy.shiftStartTime || '09:30').split(':').map(Number);
    const [nH, nM] = nowTime.split(':').map(Number);
    const grace = actor.role === 'SALESMAN' || actor.role === 'DELIVERY_BOY' ? policy.fieldGraceMinutes : policy.officeGraceMinutes;
    const lateMins = Math.max(0, (nH * 60 + nM) - (sH * 60 + sM + grace));
    const status: AttendanceStatus = lateMins >= policy.halfDayThresholdMinutes ? 'HALF_DAY' : lateMins > 0 ? 'LATE' : 'PRESENT';

    if (existing) {
      existing.checkInTime = nowTime;
      existing.lateMinutes = lateMins;
      existing.status = status;
      existing.note = req.body?.note ? String(req.body.note) : existing.note;
    } else {
      state.attendance.unshift({
        id: `att-${Date.now()}`,
        userId: actor.id,
        userName: actor.name,
        role: actor.role,
        date: today,
        status,
        checkInTime: nowTime,
        lateMinutes: lateMins,
        note: req.body?.note ? String(req.body.note) : 'Self Check-in',
        correctionStatus: 'APPROVED',
      });
    }
    pushAudit(state, actor, 'ATTENDANCE_UPDATE', `Staff Self Check-In: ${actor.name}`, `${today} ${nowTime} (${status})`, { module: 'HR', relatedId: actor.id });
    saveState(state);
    res.status(201).json({ status, checkInTime: nowTime, lateMinutes: lateMins, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/hr/my-checkout', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (actor.role === 'RETAILER') {
      res.status(403).json({ error: 'Unauthorized.' });
      return;
    }
    const state = loadState();
    const today = new Date().toISOString().slice(0, 10);
    const existing = state.attendance.find((a) => a.userId === actor.id && a.date === today);
    if (!existing) {
      res.status(400).json({ error: 'Please check in first before checking out.' });
      return;
    }
    const nowTime = new Date().toTimeString().slice(0, 5);
    const policy = state.attendancePolicy;
    const [eH, eM] = (policy.shiftEndTime || '18:30').split(':').map(Number);
    const [nH, nM] = nowTime.split(':').map(Number);
    const diff = (nH * 60 + nM) - (eH * 60 + eM);
    existing.checkOutTime = nowTime;
    if (diff < -policy.earlyLeavingThresholdMinutes) {
      existing.earlyLeavingMinutes = Math.abs(diff);
    } else if (diff > 30) {
      existing.overtimeMinutes = diff;
    }
    pushAudit(state, actor, 'ATTENDANCE_UPDATE', `Staff Self Check-Out: ${actor.name}`, `${today} ${nowTime}`, { module: 'HR', relatedId: actor.id });
    saveState(state);
    res.json({ checkOutTime: nowTime, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/hr/my-advance-request', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (actor.role === 'RETAILER') {
      res.status(403).json({ error: 'Only employees can request salary advance.' });
      return;
    }
    const state = loadState();
    const amount = Math.max(0, Number(req.body?.amount || 0));
    const reason = String(req.body?.reason || '').trim();
    if (amount <= 0 || !reason) {
      res.status(400).json({ error: 'Advance amount and reason are required.' });
      return;
    }
    const exp: StaffExpenseEntry = {
      id: `exp-adv-${Date.now()}`,
      userId: actor.id,
      userName: actor.name,
      role: actor.role,
      date: new Date().toISOString().slice(0, 10),
      category: 'SALARY_ADVANCE',
      amount,
      description: `Salary Advance Request: ${reason}`,
      status: 'PENDING',
    };
    state.staffExpenses.unshift(exp);
    state.notifications.unshift({
      id: `not-adv-${Date.now()}`,
      title: `Salary Advance Request: ${actor.name}`,
      message: `${actor.name} requested salary advance of ₹${amount.toLocaleString('en-IN')} (${reason})`,
      hindiMessage: `${actor.name} ने ₹${amount.toLocaleString('en-IN')} वेतन अग्रिम (Advance) का अनुरोध किया।`,
      type: 'PAYMENT',
      targetRole: 'ADMIN',
      timestamp: new Date().toISOString(),
      isRead: false,
      relatedId: exp.id,
    });
    saveState(state);
    res.status(201).json({ request: exp, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 17. Staff Work Assignments
  app.post('/api/staff/work-assign', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const emp = state.users.find((u) => u.id === b.userId && u.role !== 'RETAILER');
    if (!emp || !b.title) {
      res.status(400).json({ error: 'Employee and task title are required.' });
      return;
    }
    const task: StaffWorkAssignment = {
      id: `wrk-${Date.now()}`,
      userId: emp.id,
      userName: emp.name,
      title: String(b.title).trim(),
      description: String(b.description || '').trim(),
      priority: b.priority || 'MEDIUM',
      dueDate: b.dueDate ? String(b.dueDate) : new Date().toISOString().slice(0, 10),
      status: 'ASSIGNED',
      assignedBy: actor.name,
      createdAt: new Date().toISOString(),
    };
    state.workAssignments.unshift(task);
    pushAudit(state, actor, 'WORK_ASSIGNMENT', `Assigned Work: ${task.title}`, `To: ${emp.name}`, { module: 'USERS', relatedId: task.id });
    saveState(state);
    res.status(201).json({ task, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/staff/work-assign/:id', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const task = state.workAssignments.find((w) => w.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    if (!isAdminRole(actor.role) && task.userId !== actor.id) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (req.body?.status) {
      task.status = req.body.status;
      if (task.status === 'COMPLETED') task.completedAt = new Date().toISOString();
    }
    saveState(state);
    res.json({ task, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 18. Biller BUSY Structured Export & Delivery Day Closing & Integrations
  app.get('/api/biller/busy-export', requireAuth, requireRoles('BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    const format = String(req.query.format || 'csv').toLowerCase();
    const billed = state.orders.filter((o) => Boolean(o.busyInvoiceNumber));
    if (format === 'json') {
      res.json({
        exportedAt: new Date().toISOString(),
        companyCode: state.integrationSettings.busyCompanyCode || 'MONIKA-SOJAT',
        count: billed.length,
        invoices: billed.map((o) => ({
          orderNumber: o.orderNumber,
          busyInvoiceNumber: o.busyInvoiceNumber,
          busyBilledDate: o.busyBilledDate || o.createdAt.slice(0, 10),
          retailerName: o.retailerName,
          village: o.village,
          subtotal: o.subtotal,
          schemeDiscount: o.schemeDiscount,
          taxAmount: o.taxAmount,
          totalAmount: o.totalAmount,
          busyInvoiceAmount: o.busyInvoiceAmount || o.totalAmount,
          invoiceStatus: o.invoiceStatus || 'GENERATED',
        })),
      });
      return;
    }
    const headers = ['Order Number', 'BUSY Invoice No', 'Billed Date', 'Shopkeeper', 'Village', 'Subtotal', 'Discount', 'Tax', 'ERP Total', 'BUSY Amount', 'Status'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = billed.map((o) =>
      [o.orderNumber, o.busyInvoiceNumber, o.busyBilledDate || o.createdAt.slice(0, 10), o.retailerName, o.village, o.subtotal, o.schemeDiscount, o.taxAmount, o.totalAmount, o.busyInvoiceAmount || o.totalAmount, o.invoiceStatus || 'GENERATED']
        .map(esc)
        .join(',')
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="monika_busy_invoices_export.csv"');
    res.send([headers.join(','), ...rows].join('\n'));
  });

  app.post('/api/delivery/day-closing', requireAuth, requireRoles('DELIVERY_BOY', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const today = String(b.date || new Date().toISOString().slice(0, 10));
    const myOrders = state.orders.filter((o) => o.deliveryBoyId === actor.id || isAdminRole(actor.role));
    const myPaymentsToday = state.payments.filter((p) => p.collectorId === actor.id && p.timestamp.startsWith(today) && p.status !== 'REVERSED' && p.status !== 'REJECTED');
    const cash = b.cashCollected !== undefined ? Number(b.cashCollected) : myPaymentsToday.filter((p) => p.mode === 'CASH').reduce((s, p) => s + p.amount, 0);
    const upi = b.upiCollected !== undefined ? Number(b.upiCollected) : myPaymentsToday.filter((p) => ['UPI', 'PHONEPE_QR', 'GPAY', 'PAYTM'].includes(p.mode)).reduce((s, p) => s + p.amount, 0);
    const cheque = b.chequeCollected !== undefined ? Number(b.chequeCollected) : myPaymentsToday.filter((p) => p.mode === 'CHEQUE').reduce((s, p) => s + p.amount, 0);

    const dc: DeliveryDayClosing = {
      id: `ddc-${Date.now()}`,
      deliveryBoyId: actor.id,
      deliveryBoyName: actor.name,
      date: today,
      assignedOrdersCount: Number(b.assignedOrdersCount ?? myOrders.length),
      deliveredOrdersCount: Number(b.deliveredOrdersCount ?? myOrders.filter((o) => o.status === 'DELIVERED' && (o.deliveredAt || '').startsWith(today)).length),
      failedOrdersCount: Number(b.failedOrdersCount ?? myOrders.filter((o) => o.status === 'FAILED_DELIVERY').length),
      partialOrdersCount: Number(b.partialOrdersCount ?? myOrders.filter((o) => o.status === 'PARTIALLY_DELIVERED' || Boolean(o.partialDeliveredReason)).length),
      pendingOrdersCount: Number(b.pendingOrdersCount ?? myOrders.filter((o) => ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status)).length),
      returnedPackagesCount: Number(b.returnedPackagesCount ?? 0),
      cashCollected: cash,
      upiCollected: upi,
      chequeCollected: cheque,
      totalCollected: cash + upi + cheque,
      depositStatus: (b.depositStatus || 'PENDING_DEPOSIT') as DeliveryDayClosing['depositStatus'],
      remarks: b.remarks ? String(b.remarks) : b.notes ? String(b.notes) : undefined,
      notes: b.notes ? String(b.notes) : undefined,
      submittedAt: new Date().toISOString(),
      status: 'SUBMITTED',
    };
    state.deliveryDayClosings.unshift(dc);
    pushAudit(state, actor, 'DELIVERY_DAY_CLOSING', `Delivery Day Closing: ${actor.name}`, `${today} · Total ₹${dc.totalCollected}`, { amount: dc.totalCollected, relatedId: dc.id });
    saveState(state);
    res.status(201).json({ dayClosing: dc, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/delivery/day-closing/:id/verify', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const dc = state.deliveryDayClosings.find((d) => d.id === req.params.id);
    if (!dc) {
      res.status(404).json({ error: 'Delivery day closing not found.' });
      return;
    }
    dc.status = 'VERIFIED_BY_ADMIN';
    dc.verifiedBy = actor.name;
    pushAudit(state, actor, 'DELIVERY_DAY_CLOSING', `Verified Delivery Closing: ${dc.deliveryBoyName}`, `${dc.date} · ₹${dc.totalCollected}`, { relatedId: dc.id });
    saveState(state);
    res.json({ dayClosing: dc, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.put('/api/admin/integrations', requireAuth, requirePermission('SETTINGS', 'EDIT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    state.integrationSettings = {
      busyIntegrationMode: b.busyIntegrationMode || state.integrationSettings.busyIntegrationMode,
      busyCompanyCode: b.busyCompanyCode !== undefined ? String(b.busyCompanyCode) : state.integrationSettings.busyCompanyCode,
      busyApiEndpoint: b.busyApiEndpoint !== undefined ? String(b.busyApiEndpoint) : state.integrationSettings.busyApiEndpoint,
      whatsappRelayMode: b.whatsappRelayMode || state.integrationSettings.whatsappRelayMode,
      smsGatewayMode: b.smsGatewayMode || state.integrationSettings.smsGatewayMode,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.name,
    };
    pushAudit(state, actor, 'INTEGRATION_UPDATE', 'Integration Settings Updated', `BUSY=${state.integrationSettings.busyIntegrationMode}`, { module: 'SETTINGS' });
    saveState(state);
    res.json({ integrationSettings: state.integrationSettings, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // ============================================================================
  // ADVANCED SHOPKEEPER, SMART NOTIFICATIONS, RIGHTS, TERMS, REORDER & FOLLOW-UPS
  // ============================================================================

  // 1. Smart Popup & Banner Notifications
  app.post('/api/smart-notifications', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const perms = state.companySettings.rolePermissions;
    const allowed =
      isAdminRole(actor.role) ||
      (actor.role === 'BILLER' && Boolean(perms?.billerCanManageNotifications || perms?.billerCanSendNotices));
    if (!allowed) {
      res.status(403).json({ error: 'आपको स्मार्ट नोटिफिकेशन बनाने की अनुमति नहीं है।' });
      return;
    }
    const b = req.body || {};
    const titleEn = String(b.titleEn || b.titleHi || '').trim();
    const titleHi = String(b.titleHi || b.titleEn || '').trim();
    if (!titleEn) {
      res.status(400).json({ error: 'Notification title is required.' });
      return;
    }
    const now = new Date().toISOString();
    const notif: SmartNotification = {
      id: `snot-${Date.now()}`,
      category: b.category || 'CUSTOM',
      titleEn,
      titleHi,
      contentEn: String(b.contentEn || b.contentHi || '').trim(),
      contentHi: String(b.contentHi || b.contentEn || '').trim(),
      bannerImageUrl: b.bannerImageUrl ? String(b.bannerImageUrl) : undefined,
      company: b.company ? String(b.company) : undefined,
      productId: b.productId ? String(b.productId) : undefined,
      productName: b.productName ? String(b.productName) : undefined,
      schemeId: b.schemeId ? String(b.schemeId) : undefined,
      schemeDetails: b.schemeDetails ? String(b.schemeDetails) : undefined,
      startDate: String(b.startDate || now.slice(0, 10)),
      expiryDate: String(b.expiryDate || '2099-12-31'),
      displayMode: b.displayMode || 'BOTH',
      priority: b.priority || 'NORMAL',
      showFrequency: b.showFrequency || 'FIRST_TIME_ONLY',
      ctaText: String(b.ctaText || 'View Details').trim(),
      ctaTextHi: b.ctaTextHi ? String(b.ctaTextHi).trim() : undefined,
      ctaTargetType: b.ctaTargetType || 'PAGE',
      ctaTargetValue: String(b.ctaTargetValue || 'schemes'),
      audienceType: b.audienceType || 'ALL_SHOPKEEPERS',
      targetRetailerIds: Array.isArray(b.targetRetailerIds) ? b.targetRetailerIds.map(String) : undefined,
      targetCompany: b.targetCompany ? String(b.targetCompany) : undefined,
      targetVillage: b.targetVillage ? String(b.targetVillage) : undefined,
      targetBeatId: b.targetBeatId ? String(b.targetBeatId) : undefined,
      targetSalesmanId: b.targetSalesmanId ? String(b.targetSalesmanId) : undefined,
      targetProductId: b.targetProductId ? String(b.targetProductId) : undefined,
      inactiveDaysThreshold: b.inactiveDaysThreshold ? Number(b.inactiveDaysThreshold) : undefined,
      targetSchemeId: b.targetSchemeId ? String(b.targetSchemeId) : undefined,
      status: b.status || 'PUBLISHED',
      createdById: actor.id,
      createdByName: actor.name,
      createdByRole: actor.role,
      createdAt: now,
    };
    state.smartNotifications.unshift(notif);
    pushAudit(state, actor, 'SMART_NOTIFICATION', `Created Notification: ${notif.titleEn}`, `${notif.category} · ${notif.audienceType} · ${notif.status}`, { relatedId: notif.id });
    saveState(state);
    res.status(201).json({ notification: notif, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/smart-notifications/:id', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const perms = state.companySettings.rolePermissions;
    const allowed =
      isAdminRole(actor.role) ||
      (actor.role === 'BILLER' && Boolean(perms?.billerCanManageNotifications || perms?.billerCanSendNotices));
    if (!allowed) {
      res.status(403).json({ error: 'Permission denied.' });
      return;
    }
    const notif = state.smartNotifications.find((n) => n.id === req.params.id);
    if (!notif) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    Object.assign(notif, req.body, { updatedAt: new Date().toISOString() });
    pushAudit(state, actor, 'SMART_NOTIFICATION', `Updated Notification: ${notif.titleEn}`, `Status: ${notif.status}`, { relatedId: notif.id });
    saveState(state);
    res.json({ notification: notif, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.delete('/api/smart-notifications/:id', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const perms = state.companySettings.rolePermissions;
    const allowed =
      isAdminRole(actor.role) ||
      (actor.role === 'BILLER' && Boolean(perms?.billerCanManageNotifications || perms?.billerCanSendNotices));
    if (!allowed) {
      res.status(403).json({ error: 'Permission denied.' });
      return;
    }
    state.smartNotifications = state.smartNotifications.filter((n) => n.id !== req.params.id);
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/smart-notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const retailerId = actor.role === 'RETAILER' ? actor.retailerId! : String(req.body?.retailerId || '');
    const retailer = state.retailers.find((r) => r.id === retailerId);
    if (!retailer) {
      res.status(400).json({ error: 'Retailer context required.' });
      return;
    }
    const now = new Date().toISOString();
    const existing = state.notificationReads.find(
      (r) => r.notificationId === req.params.id && r.retailerId === retailer.id
    );
    if (existing) {
      existing.seenAt = now;
      if (req.body?.dismissed) existing.dismissedAt = now;
    } else {
      state.notificationReads.unshift({
        id: `nread-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        notificationId: req.params.id,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        seenAt: now,
        dismissedAt: req.body?.dismissed ? now : undefined,
      });
    }
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/smart-notifications/:id/action', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const retailerId = actor.role === 'RETAILER' ? actor.retailerId! : String(req.body?.retailerId || '');
    const retailer = state.retailers.find((r) => r.id === retailerId);
    if (!retailer) {
      res.status(400).json({ error: 'Retailer context required.' });
      return;
    }
    const now = new Date().toISOString();
    state.notificationActions.unshift({
      id: `nact-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      notificationId: req.params.id,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      actionType: req.body?.actionType || 'CTA_CLICK',
      ctaTargetType: req.body?.ctaTargetType ? String(req.body.ctaTargetType) : undefined,
      ctaTargetValue: req.body?.ctaTargetValue ? String(req.body.ctaTargetValue) : undefined,
      clickedAt: now,
    });
    const existingRead = state.notificationReads.find(
      (r) => r.notificationId === req.params.id && r.retailerId === retailer.id
    );
    if (!existingRead) {
      state.notificationReads.unshift({
        id: `nread-${Date.now()}`,
        notificationId: req.params.id,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        seenAt: now,
      });
    }
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 2. Shopkeeper Granular Rights Disabled Notices
  app.post('/api/rights-restrictions', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const retailer = state.retailers.find((r) => r.id === String(b.retailerId || ''));
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    const reason = String(b.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'अधिकार बंद करने का कारण (Mandatory Reason) दर्ज करें।' });
      return;
    }
    const rightKey = String(b.rightKey || 'ORDER_BOOKING') as ShopkeeperRightKey;
    const now = new Date().toISOString();
    const entry: ShopkeeperRestriction = {
      id: `restr-${Date.now()}`,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      rightKey,
      affectedCompanies: Array.isArray(b.affectedCompanies) ? b.affectedCompanies.map(String) : undefined,
      affectedProductIds: Array.isArray(b.affectedProductIds) ? b.affectedProductIds.map(String) : undefined,
      reason,
      internalNote: b.internalNote ? String(b.internalNote).trim() : undefined,
      restrictionType: b.restrictionType === 'TEMPORARY' ? 'TEMPORARY' : 'PERMANENT',
      expiryDate: b.restrictionType === 'TEMPORARY' && b.expiryDate ? String(b.expiryDate) : undefined,
      isActive: true,
      createdById: actor.id,
      createdByName: actor.name,
      createdByRole: actor.role,
      createdAt: now,
    };
    state.shopkeeperRestrictions.unshift(entry);
    pushNotif(state, {
      title: `Account Notice: ${rightKey.replace(/_/g, ' ')}`,
      message: `${retailer.shopName}: ${reason}`,
      hindiMessage: `${retailer.shopName}: सूचना - ${reason}`,
      type: 'COMPLAINT',
      targetRole: 'RETAILER',
      relatedId: entry.id,
    });
    pushAudit(state, actor, 'RIGHTS_RESTRICTION', `Disabled ${rightKey} for ${retailer.shopName}`, reason, { relatedId: entry.id });
    saveState(state);
    res.status(201).json({ restriction: entry, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/rights-restrictions/:id/reenable', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const entry = state.shopkeeperRestrictions.find((r) => r.id === req.params.id);
    if (!entry) {
      res.status(404).json({ error: 'Restriction record not found.' });
      return;
    }
    entry.isActive = false;
    entry.reenabledAt = new Date().toISOString();
    entry.reenabledBy = actor.name;
    entry.reenabledReason = req.body?.reason ? String(req.body.reason) : 'Re-enabled by Admin';
    pushAudit(state, actor, 'RIGHTS_RESTRICTION', `Re-enabled ${entry.rightKey} for ${entry.retailerName}`, entry.reenabledReason, { relatedId: entry.id });
    saveState(state);
    res.json({ restriction: entry, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 3. Admin Controlled Terms & Conditions Manager
  app.post('/api/terms-versions', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const allowed =
      isAdminRole(actor.role) ||
      (actor.role === 'BILLER' && Boolean(state.companySettings.rolePermissions?.billerCanManageTerms));
    if (!allowed) {
      res.status(403).json({ error: 'नियम व शर्तें बदलने की अनुमति केवल एडमिन को है।' });
      return;
    }
    const b = req.body || {};
    const now = new Date().toISOString();
    const status = b.publishNow ? 'PUBLISHED' : (b.status || 'DRAFT');
    const scope: TermsVersion['scope'] =
      b.scope === 'ROLE_BASED'
        ? 'ROLE_BASED'
        : b.scope === 'SELECTED_SHOPKEEPERS'
        ? 'SELECTED_SHOPKEEPERS'
        : 'ALL_SHOPKEEPERS';
    const targetRole = b.targetRole ? (String(b.targetRole) as TermsTargetRole) : undefined;
    const ver: TermsVersion = {
      id: `terms-${Date.now()}`,
      versionNumber: String(b.versionNumber || `v${state.termsVersions.length + 1}.0`),
      title: String(b.title || 'Trade Terms & Conditions').trim(),
      titleHi: String(b.titleHi || b.title || 'व्यापार नियम एवं शर्तें').trim(),
      points: Array.isArray(b.points) ? b.points.map(String).filter(Boolean) : [],
      pointsHi: Array.isArray(b.pointsHi) ? b.pointsHi.map(String).filter(Boolean) : [],
      content: b.content ? String(b.content) : undefined,
      contentHi: b.contentHi ? String(b.contentHi) : undefined,
      effectiveDate: String(b.effectiveDate || now.slice(0, 10)),
      scope,
      targetRole,
      targetRetailerIds: Array.isArray(b.targetRetailerIds) ? b.targetRetailerIds.map(String) : undefined,
      requireAcceptanceBeforeOrder: Boolean(b.requireAcceptanceBeforeOrder),
      requireAcceptanceOnLogin: b.requireAcceptanceOnLogin !== undefined ? Boolean(b.requireAcceptanceOnLogin) : scope === 'ROLE_BASED',
      status,
      publishedAt: status === 'PUBLISHED' ? now : undefined,
      publishedBy: status === 'PUBLISHED' ? actor.name : undefined,
      createdAt: now,
    };
    if (status === 'PUBLISHED' && ver.scope === 'ALL_SHOPKEEPERS') {
      state.termsVersions.forEach((tv) => {
        if (tv.scope === 'ALL_SHOPKEEPERS' && tv.status === 'PUBLISHED') tv.status = 'ARCHIVED';
      });
    } else if (status === 'PUBLISHED' && ver.scope === 'ROLE_BASED' && ver.targetRole) {
      state.termsVersions.forEach((tv) => {
        if (tv.scope === 'ROLE_BASED' && tv.targetRole === ver.targetRole && tv.status === 'PUBLISHED') {
          tv.status = 'ARCHIVED';
        }
      });
    }
    state.termsVersions.unshift(ver);
    if (ver.pointsHi.length > 0 && status === 'PUBLISHED' && ver.scope !== 'ROLE_BASED') {
      state.companySettings.termsAndConditions = ver.pointsHi;
    }
    pushAudit(state, actor, 'TERMS_UPDATE', `Created Terms ${ver.versionNumber}`, `Scope: ${ver.scope}${ver.targetRole ? ` (${ver.targetRole})` : ''} · Status: ${ver.status}`, { relatedId: ver.id });
    saveState(state);
    res.status(201).json({ termsVersion: ver, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/terms-versions/:id/publish', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const allowed =
      isAdminRole(actor.role) ||
      (actor.role === 'BILLER' && Boolean(state.companySettings.rolePermissions?.billerCanManageTerms));
    if (!allowed) {
      res.status(403).json({ error: 'Permission denied.' });
      return;
    }
    const ver = state.termsVersions.find((tv) => tv.id === req.params.id);
    if (!ver) {
      res.status(404).json({ error: 'Terms version not found.' });
      return;
    }
    if (ver.scope === 'ALL_SHOPKEEPERS') {
      state.termsVersions.forEach((tv) => {
        if (tv.id !== ver.id && tv.scope === 'ALL_SHOPKEEPERS' && tv.status === 'PUBLISHED') tv.status = 'ARCHIVED';
      });
    } else if (ver.scope === 'ROLE_BASED' && ver.targetRole) {
      state.termsVersions.forEach((tv) => {
        if (tv.id !== ver.id && tv.scope === 'ROLE_BASED' && tv.targetRole === ver.targetRole && tv.status === 'PUBLISHED') {
          tv.status = 'ARCHIVED';
        }
      });
    }
    ver.status = 'PUBLISHED';
    ver.publishedAt = new Date().toISOString();
    ver.publishedBy = actor.name;
    if (typeof req.body?.requireAcceptanceBeforeOrder === 'boolean') {
      ver.requireAcceptanceBeforeOrder = req.body.requireAcceptanceBeforeOrder;
    }
    if (typeof req.body?.requireAcceptanceOnLogin === 'boolean') {
      ver.requireAcceptanceOnLogin = req.body.requireAcceptanceOnLogin;
    }
    if (ver.pointsHi.length > 0 && ver.scope !== 'ROLE_BASED') {
      state.companySettings.termsAndConditions = ver.pointsHi;
    }
    const notifTargetRole: UserRole =
      ver.scope === 'ROLE_BASED' && ver.targetRole && ver.targetRole !== 'ALL_EMPLOYEES' && ver.targetRole !== 'RETAILER'
        ? (ver.targetRole as UserRole)
        : ver.targetRole === 'ALL_EMPLOYEES'
        ? 'SALESMAN'
        : 'RETAILER';
    if (ver.scope === 'ROLE_BASED' && ver.targetRole === 'ALL_EMPLOYEES') {
      (['SALESMAN', 'BILLER', 'PACKER', 'DELIVERY_BOY'] as UserRole[]).forEach((r) => {
        pushNotif(state, {
          title: `Mandatory Employee Terms (${ver.versionNumber})`,
          message: `${ver.title} published effective ${ver.effectiveDate}. Acceptance required.`,
          hindiMessage: `नए कर्मचारी नियम व शर्तें (${ver.versionNumber}) लागू हो गए हैं। कृपया पढ़कर स्वीकार करें।`,
          type: 'SYSTEM',
          targetRole: r,
          relatedId: ver.id,
        });
      });
    } else {
      pushNotif(state, {
        title: `Updated Terms & Conditions (${ver.versionNumber})`,
        message: `${ver.title} published effective ${ver.effectiveDate}. Please review and accept.`,
        hindiMessage: `नए नियम एवं शर्तें (${ver.versionNumber}) प्रकाशित हो चुके हैं। कृपया समीक्षा कर स्वीकार करें।`,
        type: 'SYSTEM',
        targetRole: notifTargetRole,
        relatedId: ver.id,
      });
    }
    pushAudit(state, actor, 'TERMS_UPDATE', `Published Terms ${ver.versionNumber}`, `${ver.title} (${ver.scope}${ver.targetRole ? ` · ${ver.targetRole}` : ''})`, {
      module: 'CMS',
      relatedId: ver.id,
      status: 'PUBLISHED',
    });
    saveState(state);
    res.json({ termsVersion: ver, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/terms-versions/:id', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const allowed =
      isAdminRole(actor.role) ||
      (actor.role === 'BILLER' && Boolean(state.companySettings.rolePermissions?.billerCanManageTerms));
    if (!allowed) {
      res.status(403).json({ error: 'Permission denied.' });
      return;
    }
    const ver = state.termsVersions.find((tv) => tv.id === req.params.id);
    if (!ver) {
      res.status(404).json({ error: 'Terms version not found.' });
      return;
    }
    Object.assign(ver, req.body);
    if (ver.status === 'PUBLISHED' && ver.pointsHi.length > 0 && ver.scope !== 'ROLE_BASED') {
      state.companySettings.termsAndConditions = ver.pointsHi;
    }
    pushAudit(state, actor, 'TERMS_UPDATE', `Updated Terms ${ver.versionNumber}`, `Status: ${ver.status}`, { relatedId: ver.id });
    saveState(state);
    res.json({ termsVersion: ver, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/terms/accept', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const termsId = String(req.body?.termsVersionId || '');
    const ver = state.termsVersions.find((tv) => tv.id === termsId && tv.status === 'PUBLISHED');
    if (!ver) {
      res.status(404).json({ error: 'Published Terms version not found.' });
      return;
    }
    const retailerId = actor.role === 'RETAILER' ? actor.retailerId! : String(req.body?.retailerId || '');
    const retailer = retailerId ? state.retailers.find((r) => r.id === retailerId) : undefined;
    if (ver.scope !== 'ROLE_BASED' && !retailer) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const already = state.termsAcceptances.find(
      (ta) =>
        ta.termsVersionId === ver.id &&
        ((retailer && ta.retailerId === retailer.id) || ta.userId === actor.id || ta.acceptedByUserId === actor.id)
    );
    if (!already) {
      state.termsAcceptances.unshift({
        id: `tacc-${Date.now()}`,
        termsVersionId: ver.id,
        versionNumber: ver.versionNumber,
        retailerId: retailer?.id || '',
        retailerName: retailer?.shopName || actor.name,
        userId: actor.id,
        userName: actor.name,
        userRole: actor.role,
        acceptedByUserId: actor.id,
        acceptedByName: actor.name,
        acceptedAt: nowIso,
        ipAddress: req.ip,
        deviceInfo: req.headers['user-agent'] ? String(req.headers['user-agent']).slice(0, 180) : undefined,
      });
      const targetUser = state.users.find((u) => u.id === actor.id);
      if (targetUser) {
        targetUser.termsAcceptedVersionId = ver.id;
        targetUser.termsAcceptedVersionNumber = ver.versionNumber;
        targetUser.termsAcceptedAt = nowIso;
      }
      pushAudit(state, actor, 'TERMS_ACCEPT', `${retailer?.shopName || actor.name} Accepted ${ver.versionNumber}`, `Terms & Conditions agreed by ${actor.name} (${actor.role})`, { relatedId: ver.id });
      saveState(state);
    }
    res.json({ success: true, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 4. Contact Us Manager & Company Display Settings (Preview / Publish / Unpublish / Restore Version)
  app.put('/api/contact-settings', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const allowed =
      isAdminRole(actor.role) ||
      (actor.role === 'BILLER' && Boolean(state.companySettings.rolePermissions?.billerCanManageContacts)) ||
      (actor.role === 'DESIGN_MANAGER' && actor.designPermissions?.editContactFooterInfo !== false);
    if (!allowed) {
      res.status(403).json({ error: 'Contact Us सेटिंग्स बदलने की अनुमति नहीं है।' });
      return;
    }
    const b = req.body || {};
    const action = String(b.action || 'PUBLISH') as 'SAVE_DRAFT' | 'PUBLISH' | 'UNPUBLISH' | 'RESTORE_VERSION';
    const now = new Date().toISOString();

    if (action === 'RESTORE_VERSION' && b.versionId) {
      const ver = state.contactSettingsHistory.find((v) => v.id === String(b.versionId));
      if (!ver) {
        res.status(404).json({ error: 'Previous contact settings version not found.' });
        return;
      }
      state.contactSettings = {
        ...ver.snapshot,
        status: 'PUBLISHED',
        publishedAt: now,
        publishedBy: actor.name,
        updatedAt: now,
        updatedBy: actor.name,
      };
      state.contactSettingsHistory.unshift({
        id: `csver-${Date.now()}`,
        versionLabel: `v${state.contactSettingsHistory.length + 1}.0`,
        snapshot: { ...state.contactSettings },
        action: 'RESTORED',
        actorId: actor.id,
        actorName: actor.name,
        timestamp: now,
      });
    } else {
      const { action: _act, versionId: _vid, ...fields } = b;
      const nextStatus =
        action === 'UNPUBLISH'
          ? 'UNPUBLISHED'
          : action === 'SAVE_DRAFT'
          ? 'DRAFT'
          : 'PUBLISHED';
      const prevContact = { ...state.contactSettings };
      state.contactSettings = {
        ...state.contactSettings,
        ...fields,
        status: nextStatus,
        publishedAt: nextStatus === 'PUBLISHED' ? now : state.contactSettings.publishedAt,
        publishedBy: nextStatus === 'PUBLISHED' ? actor.name : state.contactSettings.publishedBy,
        updatedAt: now,
        updatedBy: actor.name,
      };
      const trackedContactKeys: Array<keyof typeof state.contactSettings> = [
        'companyPhone',
        'whatsappNumber',
        'callButtonNumber',
        'whatsappButtonNumber',
        'customerSupportPhone',
        'orderBookingHelpPhone',
        'paymentSupportPhone',
        'email',
        'businessHours',
        'businessHoursHi',
        'officeAddress',
        'officeAddressHi',
        'supportHoursNote',
        'importantNoticeText',
        'importantNoticeTextHi',
        'paymentInstructions',
        'paymentInstructionsHi',
        'deliveryInstructions',
        'deliveryInstructionsHi',
        'status',
      ];
      const diffSummary = trackedContactKeys
        .filter((k) => String(prevContact[k] ?? '') !== String(state.contactSettings[k] ?? ''))
        .map((k) => `${String(k)}: "${String(prevContact[k] ?? '—').slice(0, 40)}" → "${String(state.contactSettings[k] ?? '—').slice(0, 40)}"`);
      state.contactSettingsHistory.unshift({
        id: `csver-${Date.now()}`,
        versionLabel: `v${state.contactSettingsHistory.length + 1}.0`,
        snapshot: { ...state.contactSettings },
        action: action === 'UNPUBLISH' ? 'UNPUBLISHED' : action === 'SAVE_DRAFT' ? 'SAVED_DRAFT' : 'PUBLISHED',
        actorId: actor.id,
        actorName: actor.name,
        timestamp: now,
        diffSummary,
      });
    }

    if (state.contactSettings.status !== 'UNPUBLISHED') {
      state.companySettings.adminPhone = state.contactSettings.companyPhone;
      state.companySettings.whatsappSupportNumber = state.contactSettings.whatsappNumber;
      state.companySettings.billerPhone = state.contactSettings.orderBookingHelpPhone;
      state.companySettings.instagramUrl = state.contactSettings.instagramUrl || state.companySettings.instagramUrl;
      state.companySettings.address = state.contactSettings.officeAddress;
      if (state.cmsState?.published) {
        state.cmsState.published.contactPhone = state.contactSettings.companyPhone;
        state.cmsState.published.whatsappNumber = state.contactSettings.whatsappNumber;
        state.cmsState.published.contactEmail = state.contactSettings.email;
        state.cmsState.published.contactAddress = state.contactSettings.officeAddress;
      }
    }
    pushAudit(state, actor, 'CONTACT_UPDATE', `Contact Us (${action})`, `Phone: ${state.contactSettings.companyPhone} · Status: ${state.contactSettings.status}`, {
      module: 'CMS',
      status: state.contactSettings.status,
    });
    saveState(state);
    res.json({
      contactSettings: state.contactSettings,
      contactSettingsHistory: state.contactSettingsHistory,
      bootstrap: buildBootstrapForUser(state, actor),
    });
  });

  app.put('/api/company-display-settings', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const list = Array.isArray(req.body?.companies) ? req.body.companies : [];
    if (list.length === 0) {
      res.status(400).json({ error: 'Companies array is required.' });
      return;
    }
    state.companyDisplaySettings = list.map((c: Partial<CompanyDisplaySetting>, idx: number) => ({
      id: String(c.id || `cmp-disp-${idx + 1}`),
      companyName: String(c.companyName || ''),
      displayName: String(c.displayName || c.companyName || ''),
      hindiName: String(c.hindiName || c.displayName || c.companyName || ''),
      logoText: c.logoText ? String(c.logoText).slice(0, 3).toUpperCase() : undefined,
      accentColor: String(c.accentColor || '#1d4ed8'),
      logoUrl: c.logoUrl ? String(c.logoUrl) : undefined,
      displayOrder: Number(c.displayOrder ?? idx + 1),
      isVisible: c.isVisible !== false,
      tagline: c.tagline ? String(c.tagline) : undefined,
      taglineHi: c.taglineHi ? String(c.taglineHi) : undefined,
    }));
    pushAudit(state, actor, 'CONTACT_UPDATE', 'Updated Company Display Settings', `${state.companyDisplaySettings.length} companies arranged`);
    saveState(state);
    res.json({ companyDisplaySettings: state.companyDisplaySettings, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 5. Product View Tracking & Smart Reorder Suggestions
  app.post('/api/products/:id/view', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const pid = req.params.id;
    const now = new Date().toISOString();
    state.productViews = [
      {
        id: `pv-${Date.now()}`,
        userId: actor.id,
        retailerId: actor.retailerId || (req.body?.retailerId ? String(req.body.retailerId) : undefined),
        productId: pid,
        viewedAt: now,
      },
      ...state.productViews.filter(
        (v) => !(v.userId === actor.id && v.productId === pid)
      ),
    ].slice(0, 400);
    saveState(state);
    res.json({ success: true });
  });

  app.get('/api/reorder-suggestions/:retailerId', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const targetRetailerId = actor.role === 'RETAILER' ? actor.retailerId! : req.params.retailerId;
    if (actor.role === 'RETAILER' && targetRetailerId !== actor.retailerId) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const retailer = state.retailers.find((r) => r.id === targetRetailerId);
    if (!retailer) {
      res.status(404).json({ error: 'Retailer not found.' });
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const nowMs = Date.now();
    const shopOrders = state.orders
      .filter((o) => o.retailerId === retailer.id && o.status !== 'CANCELLED')
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    const lastOrderId = shopOrders[0]?.id;
    const lastOrderProductIds = new Set(shopOrders[0]?.items.map((i) => i.productId) || []);

    type ProdStats = {
      productId: string;
      totalQty: number;
      orderCount: number;
      lastQty: number;
      lastCartons: number;
      lastPieces: number;
      lastOrderDate: string;
      lastOrderMs: number;
      inLastOrder: boolean;
    };
    const statsMap = new Map<string, ProdStats>();
    for (const o of shopOrders) {
      const oMs = Date.parse(o.createdAt);
      for (const it of o.items) {
        const existing = statsMap.get(it.productId);
        if (!existing) {
          statsMap.set(it.productId, {
            productId: it.productId,
            totalQty: it.quantity,
            orderCount: 1,
            lastQty: it.quantity,
            lastCartons: it.cartons ?? 0,
            lastPieces: it.pieces ?? 0,
            lastOrderDate: o.createdAt.slice(0, 10),
            lastOrderMs: oMs,
            inLastOrder: o.id === lastOrderId,
          });
        } else {
          existing.totalQty += it.quantity;
          existing.orderCount += 1;
        }
      }
    }

    const activeSchemes = state.schemes.filter(
      (s) =>
        s.isActive &&
        s.showBenefitToRetailer !== false &&
        (!s.startDate || s.startDate <= today) &&
        (!s.endDate || s.endDate >= today) &&
        s.eligibleCategories.includes(retailer.category)
    );

    const isRetailerViewer = actor.role === 'RETAILER';
    const suggestions: ReorderSuggestionItem[] = [];

    for (const st of statsMap.values()) {
      const prod = state.products.find((p) => p.id === st.productId);
      if (!prod) continue;
      if (prod.availability && prod.availability !== 'AVAILABLE') continue;

      const avgQty = Math.round(st.totalQty / st.orderCount);
      const daysSince = Math.max(0, Math.floor((nowMs - st.lastOrderMs) / 86400000));
      let category: ReorderSuggestionItem['category'] = 'LAST_30_DAYS';
      let reasonEn = `Ordered ${st.orderCount} time(s), last qty ${st.lastQty} ${prod.unit}`;
      let reasonHi = `आपने पिछली बार ${prod.name} की ${st.lastCartons > 0 ? `${st.lastCartons} कार्टन` : `${st.lastQty} ${prod.unit}`} मंगाए थे। क्या फिर से Order करना चाहेंगे?`;

      if (st.orderCount >= 2 && !lastOrderProductIds.has(prod.id)) {
        category = 'MISSED_REGULAR_ITEM';
        reasonEn = `Regular item missed in last order (${daysSince}d ago)`;
        reasonHi = `आपका नियमित आइटम पिछली बिलिंग में छूट गया था (अंतिम ऑर्डर ${daysSince} दिन पहले)।`;
      } else if (st.orderCount >= 2 && st.lastQty < avgQty * 0.75) {
        category = 'REDUCED_QUANTITY';
        reasonEn = `Last order qty (${st.lastQty}) was below your usual avg (${avgQty})`;
        reasonHi = `पिछले ऑर्डर में मात्रा (${st.lastQty}) आपके औसत (${avgQty}) से कम थी — पुनः स्टॉक भरें।`;
      } else if (daysSince >= 20) {
        category = 'LONG_TIME_NOT_ORDERED';
        reasonEn = `Not ordered in the last ${daysSince} days`;
        reasonHi = `${daysSince} दिनों से यह आइटम ऑर्डर नहीं हुआ है (${st.lastOrderDate})।`;
      } else if (st.orderCount >= 2) {
        category = 'FREQUENTLY_ORDERED';
        reasonEn = `Ordered ${st.orderCount} times · Avg ${avgQty} ${prod.unit}`;
        reasonHi = `नियमित पसंद (${st.orderCount} बार ऑर्डर) — पिछली मात्रा ${st.lastQty} ${prod.unit}।`;
      } else if (daysSince <= 7) {
        category = 'LAST_7_DAYS';
      } else if (daysSince <= 15) {
        category = 'LAST_15_DAYS';
      }

      const matchingScheme = activeSchemes.find(
        (sc) =>
          sc.productIds?.includes(prod.id) ||
          (sc.company && prod.company && sc.company.toLowerCase() === prod.company.toLowerCase())
      );

      suggestions.push({
        productId: prod.id,
        productName: prod.name,
        hindiName: prod.hindiName,
        company: prod.company || 'Monika Industries',
        unit: prod.unit,
        casePack: prod.casePack || 1,
        lastOrderedQty: st.lastQty,
        lastCartons: st.lastCartons,
        lastPieces: st.lastPieces,
        lastOrderDate: st.lastOrderDate,
        historicalAvgQty: avgQty,
        orderCount: st.orderCount,
        daysSinceLastOrder: daysSince,
        category,
        reasonEn,
        reasonHi,
        currentRate: isRetailerViewer ? undefined : prod.ratePerUnit,
        activeSchemeTitle: matchingScheme?.title,
        imageUrl: prod.imageUrl,
      });
    }

    suggestions.sort((a, b) => b.orderCount - a.orderCount || a.daysSinceLastOrder - b.daysSinceLastOrder);
    res.json({ suggestions });
  });

  // 6. Inactive Shop Alerts & Salesman Follow-up Tasks
  app.get('/api/admin/inactive-shops', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const state = loadState();
    const threshold = Math.max(1, Number(req.query.days || 30));
    const nowMs = Date.now();
    const results: InactiveShopAlertSummary[] = [];

    for (const r of state.retailers) {
      if (r.status !== 'APPROVED') continue;
      const shopOrders = state.orders
        .filter((o) => o.retailerId === r.id && o.status !== 'CANCELLED')
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      const lastOrd = shopOrders[0];
      const lastDateMs = lastOrd ? Date.parse(lastOrd.createdAt) : Date.parse(r.lastVisitDate || '2026-09-01');
      const inactiveDays = Math.max(0, Math.floor((nowMs - lastDateMs) / 86400000));
      if (inactiveDays >= threshold || shopOrders.length === 0) {
        const salesman = state.users.find((u) => u.id === r.assignedSalesmanId);
        const activeTask = state.followUpTasks.find(
          (t) => t.retailerId === r.id && t.status !== 'COMPLETED'
        );
        results.push({
          retailerId: r.id,
          shopName: r.shopName,
          ownerName: r.ownerName,
          phone: r.phone,
          village: r.village,
          assignedSalesmanId: r.assignedSalesmanId,
          assignedSalesmanName: salesman?.name,
          lastOrderDate: lastOrd ? lastOrd.createdAt.slice(0, 10) : r.lastVisitDate,
          lastOrderAmount: lastOrd?.totalAmount ?? r.lastOrderAmount,
          lastPurchasedCompany: lastOrd?.items[0]?.company,
          totalPreviousOrders: shopOrders.length,
          inactiveDays: shopOrders.length === 0 ? Math.max(threshold, inactiveDays) : inactiveDays,
          wasRegularBuyer: shopOrders.length >= 2,
          activeFollowUpTask: activeTask,
        });
      }
    }

    results.sort((a, b) => b.inactiveDays - a.inactiveDays);
    res.json({ thresholdDays: threshold, shops: results });
  });

  app.post('/api/follow-up-tasks', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const retailer = state.retailers.find((r) => r.id === String(b.retailerId || ''));
    const salesman = state.users.find(
      (u) => u.id === String(b.assignedSalesmanId || retailer?.assignedSalesmanId || '')
    );
    if (!retailer || !salesman) {
      res.status(400).json({ error: 'Valid Shopkeeper and Salesman are required.' });
      return;
    }
    const now = new Date().toISOString();
    const task: ShopFollowUpTask = {
      id: `ftask-${Date.now()}`,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      ownerName: retailer.ownerName,
      phone: retailer.phone,
      village: retailer.village,
      assignedSalesmanId: salesman.id,
      assignedSalesmanName: salesman.name,
      inactiveDays: Number(b.inactiveDays || 30),
      lastOrderDate: b.lastOrderDate ? String(b.lastOrderDate) : undefined,
      lastOrderAmount: b.lastOrderAmount ? Number(b.lastOrderAmount) : undefined,
      lastCompany: b.lastCompany ? String(b.lastCompany) : undefined,
      totalPreviousOrders: Number(b.totalPreviousOrders || 0),
      outcome: b.outcome || 'CALL_REQUIRED',
      status: 'OPEN',
      notes: b.notes ? String(b.notes) : undefined,
      nextFollowUpDate: b.nextFollowUpDate ? String(b.nextFollowUpDate) : undefined,
      assignedBy: actor.name,
      createdAt: now,
      updatedAt: now,
    };
    state.followUpTasks.unshift(task);
    pushNotif(state, {
      title: `Inactive Shop Follow-up: ${retailer.shopName}`,
      message: `${actor.name} assigned inactive shop follow-up (${task.inactiveDays}d inactive).`,
      hindiMessage: `${retailer.shopName} (${task.inactiveDays} दिन से निष्क्रिय) का फॉलो-अप कार्य ${salesman.name} को सौंपा गया।`,
      type: 'ORDER',
      targetRole: 'SALESMAN',
      targetUserId: salesman.id,
      relatedId: task.id,
    });
    pushAudit(state, actor, 'FOLLOWUP_TASK', `Assigned Inactive Follow-up: ${retailer.shopName}`, `To: ${salesman.name} · Outcome: ${task.outcome}`, { relatedId: task.id });
    saveState(state);
    res.status(201).json({ task, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/follow-up-tasks/:id', requireAuth, requireRoles('ADMIN', 'BILLER', 'SALESMAN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const task = state.followUpTasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Follow-up task not found.' });
      return;
    }
    if (actor.role === 'SALESMAN' && task.assignedSalesmanId !== actor.id) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    const b = req.body || {};
    if (b.outcome) task.outcome = b.outcome;
    if (b.status) task.status = b.status;
    if (b.resultNote !== undefined) task.resultNote = String(b.resultNote);
    if (b.nextFollowUpDate !== undefined) task.nextFollowUpDate = String(b.nextFollowUpDate);
    task.updatedAt = new Date().toISOString();
    pushAudit(state, actor, 'FOLLOWUP_TASK', `Updated Follow-up: ${task.retailerName}`, `Outcome: ${task.outcome} · Status: ${task.status}`, { relatedId: task.id });
    saveState(state);
    res.json({ task, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 7. Order Modification Requests & Product Substitution Requests
  app.post('/api/orders/:id/modification-request', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (actor.role === 'RETAILER' && order.retailerId !== actor.retailerId) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY', 'PARTIALLY_DELIVERED', 'DELIVERED', 'CANCELLED'].includes(order.status)) {
      res.status(400).json({ error: 'बिलिंग / डिस्पैच के बाद ऑर्डर संशोधन अनुरोध संभव नहीं है।' });
      return;
    }
    const b = req.body || {};
    const reason = String(b.reason || '').trim();
    if (!reason || !Array.isArray(b.requestedItems) || b.requestedItems.length === 0) {
      res.status(400).json({ error: 'Modified items and reason are required.' });
      return;
    }
    const modReq: OrderModificationRequest = {
      id: `omod-${Date.now()}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      retailerId: order.retailerId,
      retailerName: order.retailerName,
      requestedById: actor.id,
      requestedByName: actor.name,
      requestedByRole: actor.role,
      requestedItems: b.requestedItems.map((it: Partial<{ productId: string; productName: string; cartons: number; pieces: number; quantity: number }>) => ({
        productId: String(it.productId || ''),
        productName: String(it.productName || ''),
        cartons: Number(it.cartons || 0),
        pieces: Number(it.pieces || 0),
        quantity: Number(it.quantity || 1),
      })),
      reason,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };
    state.orderModificationRequests.unshift(modReq);
    pushNotif(state, {
      title: `Order Modification Request: ${order.orderNumber}`,
      message: `${actor.name} requested item modification on ${order.orderNumber}: ${reason}`,
      hindiMessage: `${order.retailerName} (${order.orderNumber}) के ऑर्डर में संशोधन अनुरोध: ${reason}`,
      type: 'ORDER',
      targetRole: 'ADMIN',
      relatedId: modReq.id,
    });
    pushAudit(state, actor, 'ORDER_MOD_REQUEST', `Order Mod Request ${order.orderNumber}`, reason, { relatedId: modReq.id });
    saveState(state);
    res.status(201).json({ request: modReq, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/order-modifications/:id/resolve', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const modReq = state.orderModificationRequests.find((m) => m.id === req.params.id);
    if (!modReq) {
      res.status(404).json({ error: 'Modification request not found.' });
      return;
    }
    const action = req.body?.action === 'APPROVE' ? 'APPROVE' : 'REJECT';
    const order = state.orders.find((o) => o.id === modReq.orderId);
    const now = new Date().toISOString();

    if (action === 'APPROVE' && order) {
      const nextItems: OrderItem[] = [];
      for (const ri of modReq.requestedItems) {
        const prod = state.products.find((p) => p.id === ri.productId);
        if (!prod) continue;
        const rate = prod.ratePerUnit || 0;
        const qty = Math.max(1, ri.quantity || (ri.cartons * (prod.casePack || 1) + ri.pieces));
        nextItems.push({
          productId: prod.id,
          productName: prod.name,
          company: prod.company,
          unit: prod.unit,
          casePack: prod.casePack,
          cartons: ri.cartons,
          pieces: ri.pieces,
          quantity: qty,
          rate,
          total: Number((qty * rate).toFixed(2)),
        });
      }
      if (nextItems.length > 0) {
        order.items = nextItems;
        const totals = recalculateOrderTotalsServer(order, state, false);
        order.subtotal = totals.subtotal;
        order.schemeDiscount = totals.schemeDiscount;
        order.taxAmount = totals.taxAmount;
        order.totalAmount = totals.totalAmount;
        order.statusTimeline = [
          ...(order.statusTimeline || []),
          { step: 'ORDER_MODIFIED', label: `Order Modified (Approved by ${actor.name})`, timestamp: now, actorName: actor.name, note: modReq.reason },
        ];
      }
      modReq.status = 'APPROVED';
    } else {
      modReq.status = 'REJECTED';
    }
    modReq.reviewedByName = actor.name;
    modReq.reviewedAt = now;
    modReq.reviewNote = req.body?.reviewNote ? String(req.body.reviewNote) : undefined;
    pushAudit(state, actor, 'ORDER_MOD_REQUEST', `${modReq.status} Mod Request ${modReq.orderNumber}`, modReq.reviewNote || modReq.reason, { relatedId: modReq.id });
    saveState(state);
    res.json({ request: modReq, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/substitution-requests', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const order = state.orders.find((o) => o.id === String(b.orderId || ''));
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const origProd = state.products.find((p) => p.id === String(b.originalProductId || ''));
    const sugProd = b.suggestedProductId ? state.products.find((p) => p.id === String(b.suggestedProductId)) : undefined;
    const origItem = order.items.find((it) => it.productId === String(b.originalProductId || ''));
    const now = new Date().toISOString();

    const subReq: ProductSubstitutionRequest = {
      id: `subr-${Date.now()}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      retailerId: order.retailerId,
      retailerName: order.retailerName,
      originalProductId: origProd?.id || String(b.originalProductId || ''),
      originalProductName: origProd?.name || origItem?.productName || 'Item',
      originalQty: Number(b.originalQty ?? origItem?.quantity ?? 1),
      suggestedProductId: sugProd?.id,
      suggestedProductName: sugProd?.name || (b.suggestedProductName ? String(b.suggestedProductName) : undefined),
      suggestedQty: b.suggestedQty ? Number(b.suggestedQty) : Number(b.originalQty ?? origItem?.quantity ?? 1),
      reason: String(b.reason || 'Product temporarily unavailable'),
      proposedByRole: actor.role,
      proposedByName: actor.name,
      shopkeeperConsent: actor.role === 'RETAILER' ? 'ACCEPTED' : 'PENDING',
      status: 'PENDING_SHOPKEEPER',
      createdAt: now,
    };
    state.productSubstitutionRequests.unshift(subReq);
    pushNotif(state, {
      title: `Product Substitution Proposal: ${order.orderNumber}`,
      message: `${subReq.originalProductName} -> ${subReq.suggestedProductName || 'Alternative requested'}. Consent required before replacement.`,
      hindiMessage: `${order.orderNumber} में अनुपलब्ध उत्पाद (${subReq.originalProductName}) के स्थान पर विकल्प प्रस्तावित — कृपया सहमति दें।`,
      type: 'ORDER',
      targetRole: actor.role === 'RETAILER' ? 'ADMIN' : 'RETAILER',
      relatedId: subReq.id,
    });
    pushAudit(state, actor, 'SUBSTITUTION_REQUEST', `Substitution Proposal ${order.orderNumber}`, `${subReq.originalProductName} -> ${subReq.suggestedProductName || 'Pending'}`, { relatedId: subReq.id });
    saveState(state);
    res.status(201).json({ request: subReq, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/substitution-requests/:id/respond', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const subReq = state.productSubstitutionRequests.find((s) => s.id === req.params.id);
    if (!subReq) {
      res.status(404).json({ error: 'Substitution request not found.' });
      return;
    }
    if (actor.role === 'RETAILER' && subReq.retailerId !== actor.retailerId) {
      res.status(403).json({ error: 'Forbidden.' });
      return;
    }
    if (!isAdminRole(actor.role) && actor.role !== 'BILLER' && actor.role !== 'RETAILER') {
      res.status(403).json({ error: 'Shopkeeper or Admin approval required.' });
      return;
    }
    const accept = req.body?.consent === 'ACCEPTED' || req.body?.action === 'APPROVE';
    const order = state.orders.find((o) => o.id === subReq.orderId);
    const now = new Date().toISOString();

    if (accept && subReq.suggestedProductId && order) {
      const sugProd = state.products.find((p) => p.id === subReq.suggestedProductId);
      if (sugProd) {
        const qty = subReq.suggestedQty || subReq.originalQty;
        const rate = sugProd.ratePerUnit || 0;
        order.items = order.items.map((it) =>
          it.productId === subReq.originalProductId
            ? {
                ...it,
                productId: sugProd.id,
                productName: sugProd.name,
                company: sugProd.company,
                unit: sugProd.unit,
                casePack: sugProd.casePack,
                quantity: qty,
                cartons: Math.floor(qty / (sugProd.casePack || 1)),
                pieces: qty % (sugProd.casePack || 1),
                rate,
                total: Number((qty * rate).toFixed(2)),
                replacedFromProductId: subReq.originalProductId,
                replacedFromProductName: subReq.originalProductName,
                replacementReason: subReq.reason,
                replacementApprovedBy: actor.name,
              }
            : it
        );
        const totals = recalculateOrderTotalsServer(order, state, false);
        order.subtotal = totals.subtotal;
        order.schemeDiscount = totals.schemeDiscount;
        order.taxAmount = totals.taxAmount;
        order.totalAmount = totals.totalAmount;
        order.statusTimeline = [
          ...(order.statusTimeline || []),
          {
            step: 'PRODUCT_SUBSTITUTED',
            label: `Substituted ${subReq.originalProductName} -> ${sugProd.name} (Consent: ${actor.name})`,
            timestamp: now,
            actorName: actor.name,
          },
        ];
      }
      subReq.shopkeeperConsent = 'ACCEPTED';
      subReq.status = 'APPROVED_APPLIED';
    } else {
      subReq.shopkeeperConsent = 'DECLINED';
      subReq.status = 'DECLINED';
    }
    subReq.consentNote = req.body?.note ? String(req.body.note) : undefined;
    subReq.respondedAt = now;
    pushAudit(state, actor, 'SUBSTITUTION_REQUEST', `${subReq.status} Substitution ${subReq.orderNumber}`, subReq.consentNote || subReq.reason, { relatedId: subReq.id });
    saveState(state);
    res.json({ request: subReq, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 8. Bulk Product Image Manager (mapped strictly by explicit productId)
  app.post('/api/products/bulk-images', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const updates = Array.isArray(req.body?.updates) ? req.body.updates : [];
    if (updates.length === 0) {
      res.status(400).json({ error: 'Updates list is required.' });
      return;
    }
    let updatedCount = 0;
    for (const u of updates) {
      const prod = state.products.find((p) => p.id === String(u.productId || ''));
      if (!prod) continue;
      if (u.imageUrl !== undefined) prod.imageUrl = String(u.imageUrl).trim() || undefined;
      if (u.isNewLaunch !== undefined) prod.isNewLaunch = Boolean(u.isNewLaunch);
      updatedCount += 1;
    }
    pushAudit(state, actor, 'BULK_IMAGE_UPDATE', 'Bulk Product Images Updated', `Updated ${updatedCount} product image mappings`);
    saveState(state);
    res.json({ updatedCount, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // ============================================================================
  // DIRECT BILLING + SELF PACKING, PER-BILLER PERMISSIONS, DELIVERY CONTROL & CREDIT
  // ============================================================================

  // 1. Admin: Per-Biller Granular Work Permissions (isolated strictly to target userId)
  app.put('/api/admin/biller-permissions/:userId', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const target = state.users.find((u) => u.id === req.params.userId && u.role === 'BILLER');
    if (!target) {
      res.status(404).json({ error: 'Target Biller user not found.' });
      return;
    }
    const b = req.body || {};
    const reason = String(b.reason || 'Admin updated Biller work permissions').trim();
    const prev = getEffectiveBillerPerms(target);
    const nextPerms: BillerWorkPermissionProfile = {
      ...prev,
      updatedById: actor.id,
      updatedBy: actor.name,
      updatedAt: new Date().toISOString(),
    };
    if (b.disabledReason !== undefined) {
      nextPerms.disabledReason = String(b.disabledReason || '').trim() || undefined;
    }
    if (b.disabledReasons && typeof b.disabledReasons === 'object') {
      nextPerms.disabledReasons = { ...(prev.disabledReasons || {}), ...b.disabledReasons };
    }

    const keys = Object.keys(BILLER_PERM_LABELS) as BillerPermissionKey[];
    const changesSummary: string[] = [];
    const now = new Date().toISOString();
    for (const k of keys) {
      if (b.permissions && typeof b.permissions[k] === 'boolean') {
        const newVal = b.permissions[k] as boolean;
        if (prev[k] !== newVal) {
          nextPerms[k] = newVal;
          changesSummary.push(`${BILLER_PERM_LABELS[k]}: ${prev[k] ? 'ON' : 'OFF'} → ${newVal ? 'ON' : 'OFF'}`);
          state.billerPermissionAudits.unshift({
            id: `bpa-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            billerId: target.id,
            billerName: target.name,
            billerEmployeeId: target.employeeId,
            permissionKey: k,
            previousValue: prev[k],
            newValue: newVal,
            reason,
            actorId: actor.id,
            actorName: actor.name,
            timestamp: now,
          });
        }
      } else if (typeof b[k] === 'boolean') {
        const newVal = b[k] as boolean;
        if (prev[k] !== newVal) {
          nextPerms[k] = newVal;
          changesSummary.push(`${BILLER_PERM_LABELS[k]}: ${prev[k] ? 'ON' : 'OFF'} → ${newVal ? 'ON' : 'OFF'}`);
          state.billerPermissionAudits.unshift({
            id: `bpa-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            billerId: target.id,
            billerName: target.name,
            billerEmployeeId: target.employeeId,
            permissionKey: k,
            previousValue: prev[k],
            newValue: newVal,
            reason,
            actorId: actor.id,
            actorName: actor.name,
            timestamp: now,
          });
        }
      }
    }
    target.billerPermissions = nextPerms;
    pushAudit(
      state,
      actor,
      'BILLER_PERMISSION',
      `Biller Permissions Updated: ${target.name}`,
      changesSummary.length > 0 ? `${changesSummary.join(', ')} (${reason})` : `Updated notes/reasons (${reason})`,
      { module: 'ROLES', relatedId: target.id, reason }
    );
    saveState(state);
    res.json({ biller: sanitizeUser(target, actor.role, actor.id), bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 2. Biller Direct Billing + Self Packing (Option B — Full Packer Parity)
  app.post('/api/orders/:id/self-pack', requireAuth, requireRoles('BILLER', 'ADMIN'), requireMenuAccess({ BILLER: 'BL_PACKING', ADMIN: 'AD_ORDERS' }, 'BL_PACK_SELF', 'SUBMIT'), (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const bpSet = state.companySettings.billingPackingSettings;
    if (bpSet && (bpSet.packerMode === 'PACKER_ONLY' || bpSet.selfPackingEnabled === false)) {
      res.status(403).json({ error: 'Self-Packing वर्तमान में Admin द्वारा बंद है (Packer-Only Mode सक्रिय)।' });
      return;
    }
    if (
      bpSet &&
      Array.isArray(bpSet.allowedSelfPackingBillerIds) &&
      bpSet.allowedSelfPackingBillerIds.length > 0 &&
      !isAdminRole(user.role) &&
      !bpSet.allowedSelfPackingBillerIds.includes(user.id)
    ) {
      res.status(403).json({ error: 'इस Biller को Self-Packing की अनुमति नहीं है।' });
      return;
    }
    if (bpSet?.packingPhotoRequired && !req.body?.photoUrl && req.body?.dispatchMode !== 'HOLD') {
      res.status(400).json({ error: 'Packing Photo अनिवार्य है (Admin Billing & Packing Rule).' });
      return;
    }

    // Section 1B/1D: Automatic Packer Status Detection — NEVER allow Self-Packing if already packed!
    if (order.packedAt || order.packingCompletedAt || order.status === 'PACKED' || order.status === 'PENDING_BILLING') {
      res.status(409).json({
        error: `यह ऑर्डर पहले ही ${order.packerName || order.selfPackingByName || 'Warehouse'} द्वारा पैक किया जा चुका है। कृपया Billing / Verification का उपयोग करें; Self-Packing संभव नहीं है।`,
        alreadyPacked: true,
        packerName: order.packerName || order.selfPackingByName,
        packerEmployeeId: order.packerEmployeeId || order.selfPackingByEmployeeId,
      });
      return;
    }

    // Section 1D: Packing In Progress takeover gate (when Packer started it)
    if (order.status === 'PACKING_IN_PROGRESS' && order.packerId && order.packerId !== user.id && order.billerPackingStartedAt === undefined) {
      const pTake = isAdminRole(user.role) || hasBillerWorkPerm(user, 'takeOverPacking').allowed;
      if (!pTake) {
        res.status(403).json({
          error: `पैकिंग वर्तमान में ${order.packerName || 'Packer'} (Emp: ${order.packerEmployeeId || 'N/A'}) द्वारा जारी है। बिना Admin Takeover Permission के कार्य अपने हाथ में नहीं ले सकते।`,
        });
        return;
      }
      const takeoverReason = String(req.body?.takeoverReason || '').trim();
      if (!takeoverReason) {
        res.status(400).json({ error: 'Packing In Progress Takeover के लिए स्पष्ट कारण (Takeover Reason) दर्ज करना अनिवार्य है।' });
        return;
      }
      order.packingTakeoverFromName = order.packerName || 'Packer';
      order.packingTakeoverReason = takeoverReason;
      order.packingTakeoverAt = new Date().toISOString();
    }

    const pSelf = hasBillerWorkPerm(user, 'selfPacking');
    if (!pSelf.allowed) {
      res.status(403).json({ error: pSelf.reason });
      return;
    }
    const pSub = hasBillerWorkPerm(user, 'submitPackingDetails');
    if (!pSub.allowed) {
      res.status(403).json({ error: pSub.reason });
      return;
    }

    ensureOriginalOrderSnapshot(order);
    const b = req.body || {};
    const now = b.completedAt ? String(b.completedAt) : new Date().toISOString();
    const startedAt = order.billerPackingStartedAt || order.packingStartedAt || String(b.startedAt || now);
    order.billerPackingStartedAt = startedAt;
    order.packingStartedAt = order.packingStartedAt || startedAt;

    const dispatchMode = String(b.dispatchMode || 'FULL').toUpperCase() as 'FULL' | 'PARTIAL_DISPATCH' | 'HOLD';
    const holdReason = String(b.holdReason || '').trim();
    const packingMethod = (
      b.packingMethod ||
      (order.orderMode === 'PHOTO' && order.items.length === 0 && !(Array.isArray(b.addItems) && b.addItems.length > 0)
        ? 'PHOTO_DIRECT'
        : 'DIGITAL_ITEMS')
    ) as 'DIGITAL_ITEMS' | 'PHOTO_DIRECT' | 'HYBRID';

    const busyInvoiceNumber = b.busyInvoiceNumber ? String(b.busyInvoiceNumber).trim() : order.busyInvoiceNumber;
    const busyInvoiceDate = b.busyInvoiceDate ? String(b.busyInvoiceDate).trim() : order.busyInvoiceDate || new Date().toISOString().slice(0, 10);
    const expectedDeliveryDate = b.expectedDeliveryDate ? String(b.expectedDeliveryDate).trim() : order.expectedDeliveryDate;
    const wasAlreadyBilled = Boolean(order.busyInvoiceNumber);

    if (!wasAlreadyBilled && busyInvoiceNumber && dispatchMode !== 'HOLD') {
      const pDir = hasBillerWorkPerm(user, 'directBilling');
      if (!pDir.allowed) {
        res.status(403).json({ error: pDir.reason });
        return;
      }
      const pRef = hasBillerWorkPerm(user, 'createBusyInvoiceRef');
      if (!pRef.allowed) {
        res.status(403).json({ error: pRef.reason });
        return;
      }
      const dupInv = state.orders.find(
        (o) => o.id !== order.id && (o.busyInvoiceNumber || '').toLowerCase() === busyInvoiceNumber.toLowerCase()
      );
      if (dupInv) {
        res.status(409).json({
          error: `BUSY इनवॉइस नंबर ${busyInvoiceNumber} पहले से ऑर्डर ${dupInv.orderNumber} में दर्ज है (Duplicate Blocked)।`,
        });
        return;
      }
    }

    // Add newly added items requested during Self-Packing (for manual or handwritten photo orders)
    const addItemsIn: Array<{ productId: string; quantity: number; reason?: string; packerNotes?: string }> = Array.isArray(b.addItems)
      ? b.addItems
      : [];
    const addedActors = new Set<string>();
    const diffSummaries: string[] = [];

    for (const addItem of addItemsIn) {
      const pid = String(addItem.productId || '').trim();
      const qty = Math.max(0, Number(addItem.quantity || 0));
      if (!pid || qty <= 0) continue;
      const prod = state.products.find((p) => p.id === pid);
      if (!prod) {
        res.status(400).json({ error: `Added product not found: ${pid}` });
        return;
      }
      const usableCases = Math.max(0, (prod.stockCases || 0) - (prod.quarantineCases || 0));
      const usableUnits = usableCases * (prod.casePack || 1);
      if (usableUnits > 0 && qty > usableUnits) {
        res.status(400).json({ error: `${prod.name}: उपलब्ध स्टॉक (${usableUnits} ${prod.unit}) से अधिक मात्रा नहीं जोड़ सकते।` });
        return;
      }
      const existingIt = order.items.find((x) => x.productId === pid);
      if (existingIt) {
        existingIt.quantity = (existingIt.packedQuantity ?? existingIt.quantity) + qty;
        existingIt.packedQuantity = existingIt.quantity;
        existingIt.packerNotes = addItem.packerNotes || existingIt.packerNotes;
        existingIt.quantityChangeReason = addItem.reason || 'Quantity increased during Self-Packing';
        existingIt.quantityChangedBy = user.name;
        existingIt.quantityChangedAt = now;
        diffSummaries.push(`${prod.name}: +${qty}`);
      } else {
        const cp = prod.casePack || 1;
        order.items.push({
          productId: prod.id,
          productName: prod.name,
          company: prod.company,
          unit: prod.unit,
          casePack: cp,
          cartons: Math.floor(qty / cp),
          pieces: qty % cp,
          originalCartons: 0,
          originalPieces: 0,
          originalQuantity: 0,
          quantity: qty,
          packedQuantity: qty,
          packedCartons: Math.floor(qty / cp),
          packedPieces: qty % cp,
          extraQuantity: qty,
          packingStatus: 'PACKED',
          packedChecked: true,
          addedDuringPacking: true,
          addedBy: user.name,
          addedReason: addItem.reason || 'Added during Self-Packing',
          addedAt: now,
          packerNotes: addItem.packerNotes,
          rate: prod.sellingRate ?? prod.ratePerUnit ?? 0,
          total: Number((qty * (prod.sellingRate ?? prod.ratePerUnit ?? 0)).toFixed(2)),
        });
        addedActors.add(user.name);
        diffSummaries.push(`Added ${prod.name} (${qty})`);
      }
    }

    const itemsIn: Array<{
      productId: string;
      packedQuantity: number;
      packedCartons?: number;
      packedPieces?: number;
      removedDuringPacking?: boolean;
      removedReason?: string;
      shortageReason?: string;
      quantityChangeReason?: string;
      packerNotes?: string;
      packedChecked?: boolean;
    }> = Array.isArray(b.items)
      ? b.items
      : Array.isArray(b.packedItems)
      ? b.packedItems
      : order.items.map((it) => ({ productId: it.productId, packedQuantity: it.packedQuantity ?? it.quantity, packedChecked: true }));

    let totalOrdered = 0;
    let totalPacked = 0;
    let totalShort = 0;
    let totalExtra = 0;
    const shortageReasons: string[] = [];
    const modifiedActors = new Set<string>();
    const newlyRemoved: OrderItem[] = [];

    for (const oi of order.items) {
      const origQty = oi.originalQuantity ?? oi.quantity;
      totalOrdered += origQty;
      const incoming = itemsIn.find((x) => x.productId === oi.productId);
      const isRemoved = Boolean(incoming?.removedDuringPacking);
      const pQty = isRemoved
        ? 0
        : incoming
        ? Number(incoming.packedQuantity)
        : (oi.packedQuantity ?? origQty);
      if (!Number.isFinite(pQty) || pQty < 0) {
        res.status(400).json({ error: `${oi.productName}: Packed Quantity 0 या उससे अधिक होनी चाहिए।` });
        return;
      }

      const prod = state.products.find((p) => p.id === oi.productId);
      if (prod && pQty > 0 && (prod.stockCases || 0) > 0) {
        const usableCases = Math.max(0, (prod.stockCases || 0) - (prod.quarantineCases || 0));
        const usableUnits = usableCases * (prod.casePack || 1);
        if (pQty > usableUnits) {
          res.status(400).json({
            error: `${prod.name}: उपलब्ध गोदाम स्टॉक (${usableCases} पेटी / ${usableUnits} ${prod.unit}) से अधिक पैकिंग संभव नहीं है।`,
          });
          return;
        }
      }

      const itemReason = String(
        incoming?.removedReason || incoming?.shortageReason || incoming?.quantityChangeReason || b.shortageReason || ''
      ).trim();

      if (isRemoved && !itemReason && dispatchMode !== 'HOLD') {
        res.status(400).json({ error: `${oi.productName}: आइटम हटाने का कारण दर्ज करना अनिवार्य है।` });
        return;
      }

      const shortQty = Math.max(0, origQty - pQty);
      const extraQty = Math.max(0, pQty - origQty);
      if (dispatchMode !== 'HOLD' && shortQty > 0 && !isRemoved && !itemReason) {
        res.status(400).json({
          error: `${oi.productName} में ${shortQty} यूनिट कम (Short) हैं — Shortage Reason दर्ज करना अनिवार्य है।`,
        });
        return;
      }
      if (dispatchMode !== 'HOLD' && extraQty > 0 && origQty > 0 && !itemReason && !oi.addedDuringPacking) {
        res.status(400).json({
          error: `${oi.productName} की मात्रा बढ़ाने (${origQty} → ${pQty}) का कारण दर्ज करें।`,
        });
        return;
      }

      if (shortQty > 0 && itemReason) shortageReasons.push(`${oi.productName}: ${itemReason}`);
      if (pQty !== origQty || isRemoved) modifiedActors.add(user.name);
      if (isRemoved) diffSummaries.push(`Removed ${oi.productName} (${itemReason})`);
      else if (pQty !== origQty && !oi.addedDuringPacking) diffSummaries.push(`${oi.productName}: ${origQty} → ${pQty}`);

      const cp = oi.casePack || 1;
      oi.originalQuantity = origQty;
      oi.originalCartons = oi.originalCartons ?? oi.cartons ?? Math.floor(origQty / cp);
      oi.originalPieces = oi.originalPieces ?? oi.pieces ?? (origQty % cp);
      oi.packedQuantity = pQty;
      oi.packedCartons = incoming?.packedCartons ?? Math.floor(pQty / cp);
      oi.packedPieces = incoming?.packedPieces ?? (pQty % cp);
      oi.shortQuantity = isRemoved ? origQty : shortQty;
      oi.extraQuantity = extraQty > 0 ? extraQty : undefined;
      oi.packingStatus =
        dispatchMode === 'HOLD'
          ? 'HOLD'
          : isRemoved
          ? 'REMOVED'
          : pQty === 0
          ? 'OUT_OF_STOCK'
          : shortQty > 0
          ? 'SHORT'
          : 'PACKED';
      oi.packedChecked = incoming?.packedChecked !== undefined ? Boolean(incoming.packedChecked) : true;
      if (itemReason) oi.quantityChangeReason = itemReason;
      if (pQty !== origQty || isRemoved) {
        oi.quantityChangedBy = user.name;
        oi.quantityChangedAt = now;
      }
      if (isRemoved) {
        oi.removedDuringPacking = true;
        oi.removedBy = user.name;
        oi.removedReason = itemReason;
        oi.removedAt = now;
        newlyRemoved.push({ ...oi });
      }
      if (incoming?.packerNotes !== undefined) oi.packerNotes = String(incoming.packerNotes);
      totalPacked += pQty;
      totalShort += oi.shortQuantity || 0;
      totalExtra += extraQty;
    }

    if (newlyRemoved.length > 0) {
      order.removedItems = [
        ...(order.removedItems || []).filter((r) => !newlyRemoved.some((nr) => nr.productId === r.productId)),
        ...newlyRemoved,
      ];
    }

    const boxes = Math.max(0, Number(b.cartonsCount ?? b.cartonPackageCount ?? b.packedBoxesCount ?? 0));
    const outerCartons = Math.max(0, Number(b.outerCartonCount ?? 0));
    const thelis = Math.max(0, Number(b.bagPacketCount ?? b.thailaPackageCount ?? b.packedTheliCount ?? 0));
    const kattas = Math.max(0, Number(b.kattaCount ?? b.kattaPackageCount ?? b.packedKattaCount ?? 0));
    const loosePieces = Math.max(0, Number(b.loosePiecesCount ?? b.loosePackageCount ?? b.otherPackageCount ?? 0));
    const computedPackages = boxes + outerCartons + thelis + kattas + loosePieces;
    const totalPackages = Math.max(computedPackages, Number(b.totalPackages ?? b.totalNagCount ?? 0));

    // Support Draft / Hold save inside Self-Packing
    if (dispatchMode === 'HOLD') {
      if (!holdReason) {
        res.status(400).json({ error: 'ऑर्डर होल्ड करने का कारण (Hold Reason) दर्ज करना अनिवार्य है।' });
        return;
      }
      const draft: PackingSessionProgress = {
        orderId: order.id,
        currentItemIndex: Math.max(0, Number(b.currentItemIndex || 0)),
        startedAt,
        lastSavedAt: now,
        itemsDraft: order.items.map((it) => {
          const pQty = it.packedQuantity ?? it.quantity;
          const cp = it.casePack || 1;
          return {
            productId: it.productId,
            packedQuantity: pQty,
            packedCartons: it.packedCartons ?? Math.floor(pQty / cp),
            packedPieces: it.packedPieces ?? (pQty % cp),
            packingStatus: 'HOLD' as const,
            packedChecked: Boolean(it.packedChecked),
            packerNotes: it.packerNotes,
            quantityChangeReason: it.quantityChangeReason,
          };
        }),
        boxesCount: boxes + outerCartons,
        theliCount: thelis,
        kattaCount: kattas,
        otherCount: loosePieces,
        packingNotes: b.remarks ? String(b.remarks).trim() : holdReason,
      };
      order.packingProgressDraft = draft;
      order.packingPriority = 'HOLD';
      order.holdReason = holdReason;
      order.status = 'PACKING_IN_PROGRESS';
      order.cartonPackageCount = boxes + outerCartons;
      order.thailaPackageCount = thelis;
      order.kattaPackageCount = kattas;
      order.loosePackageCount = loosePieces;
      syncPackingSessionRow(order.id, user.id, draft);
      pushAudit(state, user, 'PACKING_HOLD', `Self-Pack On Hold: ${order.orderNumber}`, holdReason, { badge: 'HOLD', relatedId: order.id });
      saveState(state);
      res.json({ order, draft, bootstrap: buildBootstrapForUser(state, user) });
      return;
    }

    if (totalPackages <= 0 && (totalPacked > 0 || packingMethod === 'PHOTO_DIRECT')) {
      res.status(400).json({ error: 'कम से कम 1 पैकेज (Carton / Thaila / Katta / Loose) गिनती दर्ज करना अनिवार्य है।' });
      return;
    }

    if (diffSummaries.length > 0 || totalShort > 0 || totalExtra > 0 || newlyRemoved.length > 0) {
      order.updatedDuringPacking = true;
      order.packingDiffSummary = Array.from(new Set(diffSummaries)).join(' | ') || 'Quantities/items adjusted during Self-Packing';
      order.billerModifications = [
        {
          id: `bmod-sp-${Date.now()}`,
          orderVersion: (order.currentOrderVersion || 1) + 1,
          billerId: user.id,
          billerName: user.name,
          billerRole: user.role,
          changedAt: now,
          reason: shortageReasons.join('; ') || order.packingDiffSummary,
          changes: order.items
            .filter((oi) => (oi.packedQuantity ?? oi.quantity) !== (oi.originalQuantity ?? oi.quantity) || oi.removedDuringPacking || oi.addedDuringPacking)
            .map((oi) => ({
              productId: oi.productId,
              productName: oi.productName,
              originalQty: oi.originalQuantity ?? oi.quantity,
              newQty: oi.packedQuantity ?? 0,
              unit: oi.unit || 'Pcs',
              changeType: oi.removedDuringPacking ? 'REMOVED' : oi.addedDuringPacking ? 'ADDED' : 'MODIFIED',
            })),
        },
        ...(order.billerModifications || []),
      ];
      order.currentOrderVersion = (order.currentOrderVersion || 1) + 1;
    }

    const billAlreadyExistsAndQtyDiffers = wasAlreadyBilled && (totalShort > 0 || totalExtra > 0 || newlyRemoved.length > 0);
    const oldTotal = order.totalAmount;
    const totalBoxes = boxes + outerCartons;

    order.workflowMode = 'DIRECT_SELF_PACKING';
    order.packingType = 'SELF_PACK';
    order.packingMethod = packingMethod;
    order.billerId = order.billerId || user.id;
    order.billerName = order.billerName || user.name;
    order.billerEmployeeId = order.billerEmployeeId || user.employeeId;
    order.selfPackingById = user.id;
    order.selfPackingByName = user.name;
    order.selfPackingByEmployeeId = user.employeeId;
    order.packedAt = now;
    order.packingCompletedAt = now;
    order.packingDurationSeconds = Math.max(1, Math.round((new Date(now).getTime() - new Date(startedAt).getTime()) / 1000));
    order.packedBoxesCount = totalBoxes;
    order.outerCartonCount = outerCartons;
    order.packedTheliCount = thelis;
    order.packedKattaCount = kattas;
    order.otherPackageCount = loosePieces;
    order.cartonPackageCount = totalBoxes;
    order.thailaPackageCount = thelis;
    order.kattaPackageCount = kattas;
    order.loosePackageCount = loosePieces;
    order.totalNagCount = totalPackages;
    order.selfPackingRemarks = b.remarks ? String(b.remarks).trim() : undefined;
    order.packingNotes = b.remarks ? String(b.remarks).trim() : undefined;
    if (b.photoUrl) order.selfPackingPhoto = String(b.photoUrl);
    order.packingChecklist = b.packingChecklist;
    order.isPartiallyPacked = dispatchMode === 'PARTIAL_DISPATCH' || totalShort > 0;
    order.packingProgressDraft = undefined;
    if (order.packingPriority === 'HOLD') order.packingPriority = 'NORMAL';
    order.holdReason = undefined;
    syncPackingSessionRow(order.id, user.id, undefined);

    const refNumber = nextPackingRefNumber(state);
    const nextPackingVersionNum = (order.packingVersions?.length || 0) + 1;
    const versionRecord: PackingVersionRecord = {
      versionNumber: nextPackingVersionNum,
      packingRefNumber: refNumber,
      orderVersionPacked: order.currentOrderVersion || 1,
      packerId: user.id,
      packerName: `${user.name} (Self-Pack)`,
      startedAt,
      completedAt: now,
      packingMethod,
      materials: {
        carton: totalBoxes,
        thaila: thelis,
        katta: kattas,
        loose: loosePieces,
        totalPackages,
        remarks: order.packingNotes,
      },
      itemsSnapshot: order.items.map((it) => ({
        productId: it.productId,
        productName: it.productName,
        orderedQty: it.originalQuantity ?? it.quantity,
        packedQty: it.packedQuantity ?? it.quantity,
        unit: it.unit,
        status: it.packingStatus || 'PACKED',
      })),
    };
    order.activePackingRefNumber = refNumber;
    order.packingVersions = [...(order.packingVersions || []), versionRecord];
    order.packingAccountability = {
      originalBookedBy: order.salesmanName,
      orderSource: order.placedByRole || 'SALESMAN',
      packedBy: `${user.name} (Biller Self-Pack)`,
      quantityModifiedBy: Array.from(modifiedActors),
      itemsAddedBy: Array.from(addedActors),
      approvedBy: [user.name],
      completedAt: now,
      cartonsCount: totalBoxes,
      theliCount: thelis,
      kattaCount: kattas,
      otherPackageCount: loosePieces,
      totalNagCount: totalPackages,
    };

    insertPackingRecordRow({
      id: `pkr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      packingRefNumber: refNumber,
      orderId: order.id,
      orderNumber: order.orderNumber,
      retailerId: order.retailerId,
      retailerName: order.retailerName,
      packingType: 'SELF_PACK',
      packingMethod,
      packedById: user.id,
      packedByName: user.name,
      packedByRole: user.role,
      orderVersionPacked: order.currentOrderVersion || 1,
      cartonCount: totalBoxes,
      thailaCount: thelis,
      kattaCount: kattas,
      looseCount: loosePieces,
      totalPackages,
      remarks: order.packingNotes,
      photoUrl: order.selfPackingPhoto || order.packingPhotoUrl,
      itemsSnapshot: versionRecord.itemsSnapshot,
      startedAt,
      completedAt: now,
    });

    if (!wasAlreadyBilled && busyInvoiceNumber) {
      for (const oi of order.items) {
        const qtyPacked = oi.packedQuantity ?? oi.quantity;
        if (qtyPacked <= 0) continue;
        const prod = state.products.find((p) => p.id === oi.productId);
        if (prod) {
          const soldCases = Math.ceil(qtyPacked / (prod.casePack || 1));
          prod.soldUnits = (prod.soldUnits || 0) + qtyPacked;
          Object.assign(prod, recalcProductStockFields(prod));
          prod.reservedCases = Math.max(0, (prod.reservedCases || 0) - soldCases);
          state.stockLedger.unshift({
            id: `sl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            productId: prod.id,
            productName: prod.name,
            changeType: 'SALE',
            deltaCases: -soldCases,
            balanceAfterCases: Number(prod.stockCases ?? 0),
            godown: prod.godownLocation || 'Main Godown',
            referenceId: busyInvoiceNumber,
            actorName: user.name,
            reason: `Direct Billed + Self Packed for ${order.retailerName}`,
            timestamp: now,
          });
        }
      }
      const totals = recalculateOrderTotalsServer(order, state, true);
      order.originalTotalAmount = oldTotal;
      order.subtotal = totals.subtotal;
      order.schemeDiscount = totals.schemeDiscount;
      order.taxAmount = totals.taxAmount;
      order.totalAmount = totals.totalAmount;
      order.busyInvoiceNumber = busyInvoiceNumber;
      order.busyInvoiceDate = busyInvoiceDate;
      order.busyBilledDate = busyInvoiceDate;
      order.busyInvoiceAmount = Number(b.busyInvoiceAmount || totals.totalAmount);
      order.invoiceStatus = 'GENERATED';
      order.busyAdjustmentStatus = 'NONE';
      order.billingCompletedAt = now;
      if (expectedDeliveryDate) order.expectedDeliveryDate = expectedDeliveryDate;
      order.status = 'BILLED_DISPATCHED';

      const ret = state.retailers.find((r) => r.id === order.retailerId);
      if (ret) {
        ret.currentDue = Number((ret.currentDue + order.totalAmount).toFixed(2));
        ret.lastOrderAmount = order.totalAmount;
        ret.lastVisitDate = now.slice(0, 10);
      }
    } else if (billAlreadyExistsAndQtyDiffers) {
      order.invoiceStatus = 'AMENDMENT_REQUIRED';
      order.busyAdjustmentStatus = 'PENDING_BUSY_AMENDMENT';
      order.postBillCorrectionPending = true;
      pushAlert(state, {
        alertType: 'BILL_CORRECTION_PENDING',
        title: `BUSY Amendment Required: ${order.busyInvoiceNumber}`,
        description: `Self-packing qty diff on ${order.orderNumber} (${shortageReasons.join('; ') || order.packingDiffSummary}). Issue BUSY Amendment / Credit Note without overwriting original invoice.`,
        severity: 'HIGH',
        relatedOrderId: order.id,
        relatedOrderNumber: order.orderNumber,
        relatedRetailerId: order.retailerId,
      });
    } else {
      order.status = order.busyInvoiceNumber ? 'BILLED_DISPATCHED' : 'PACKED';
    }

    if (totalShort > 0) {
      for (const oi of order.items) {
        if ((oi.shortQuantity || 0) > 0) {
          state.shortageReports.unshift({
            id: `sr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            orderId: order.id,
            orderNumber: order.orderNumber,
            retailerId: order.retailerId,
            retailerName: order.retailerName,
            productId: oi.productId,
            productName: oi.productName,
            orderedQty: oi.originalQuantity ?? oi.quantity,
            availableStockUnits: 0,
            packedQty: oi.packedQuantity ?? 0,
            shortQty: oi.shortQuantity || 0,
            reason: oi.quantityChangeReason || String(b.shortageReason || 'Shortage during Self-Packing'),
            packerId: user.id,
            packerName: `${user.name} (Biller Self-Pack)`,
            timestamp: now,
          });
        }
      }
    }

    state.packingActivityLogs.unshift({
      id: `plog-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      workflowMode: 'DIRECT_SELF_PACKING',
      action: billAlreadyExistsAndQtyDiffers ? 'BUSY_AMENDMENT_REQUIRED' : 'SELF_PACK_SUBMIT',
      actorId: user.id,
      actorName: user.name,
      actorEmployeeId: user.employeeId,
      actorRole: user.role,
      orderedTotalQty: totalOrdered,
      packedTotalQty: totalPacked,
      shortTotalQty: totalShort,
      totalPackages,
      details: `[${refNumber}] Self-Packing (${totalBoxes} Carton, ${thelis} Thaila, ${kattas} Katta, ${loosePieces} Loose = ${totalPackages} Pkg)`,
      shortageReason: shortageReasons.join('; ') || undefined,
      timestamp: now,
    });

    order.statusTimeline = [
      ...(order.statusTimeline || []),
      {
        step: 'SELF_PACKING_COMPLETED',
        label: `Biller Self-Packing Completed [${refNumber} v${nextPackingVersionNum}] (${totalBoxes} Carton, ${thelis} Thaila, ${kattas} Katta, ${loosePieces} Loose = ${totalPackages} Pkg)`,
        timestamp: now,
        actorName: user.name,
        note: billAlreadyExistsAndQtyDiffers
          ? 'BUSY Amendment / Credit-Debit Note Required (Original invoice preserved)'
          : b.remarks
          ? String(b.remarks)
          : undefined,
      },
    ];

    pushAudit(
      state,
      user,
      'SELF_PACKING',
      `Self Packing ${order.orderNumber} (${refNumber})`,
      `Billed by ${order.billerEmployeeId || order.billerName || user.name} | Self-Packed by ${user.employeeId || user.name} | ${totalPacked}/${totalOrdered} units | ${totalPackages} pkg`,
      { badge: order.busyInvoiceNumber || refNumber, relatedId: order.id }
    );
    upsertBillRegisterFromOrder(order, state);
    saveState(state);
    res.json({ order, packingRefNumber: refNumber, bootstrap: buildBootstrapForUser(state, user) });
  });

  function assignOrderToDeliveryBoyHelper(
    state: DbState,
    order: Order,
    delBoy: StoredUser,
    actor: StoredUser,
    opts: {
      expectedDeliveryDate: string;
      priority?: Order['deliveryPriority'];
      collectionInstruction?: Order['collectionInstruction'];
      collectionTargetAmount?: number;
      collectionInstructionNote?: string;
      deliveryRemarks?: string;
      reason?: string;
      allowPartialDeliveryAssignment?: boolean;
      forceUpdate?: boolean;
      routeSequence?: number;
      isBulk?: boolean;
      sourceType?: string;
      selectionRequestId?: string;
    }
  ): { ok: boolean; statusCode?: number; error?: string; assignment?: DeliveryAssignmentRecord; overloadCount?: number } {
    if (!order.busyInvoiceNumber) {
      return {
        ok: false,
        statusCode: 400,
        error: `ऑर्डर ${order.orderNumber} का BUSY Bill अभी पूरा नहीं हुआ है — बिल पूरा होने के बाद ही डिलीवरी असाइन की जा सकती है।`,
      };
    }
    if (!order.packedAt && !order.packingCompletedAt) {
      return {
        ok: false,
        statusCode: 400,
        error: `ऑर्डर ${order.orderNumber} की पैकिंग अभी पूरी नहीं हुई है। पैकिंग के बिना डिलीवरी असाइन नहीं की जा सकती।`,
      };
    }
    if (
      state.companySettings.billingPackingSettings?.mandatoryPackingVerificationBeforeDispatch &&
      order.packingVerificationStatus !== 'VERIFIED'
    ) {
      return {
        ok: false,
        statusCode: 400,
        error: `ऑर्डर ${order.orderNumber} की पैकिंग अभी Verify नहीं हुई है (Mandatory Packing Verification सक्रिय)।`,
      };
    }
    if (order.isPartiallyPacked && !order.allowPartialDeliveryAssignment && !opts.allowPartialDeliveryAssignment) {
      return {
        ok: false,
        statusCode: 400,
        error: `ऑर्डर ${order.orderNumber} की पैकिंग अधूरी (Partial) है — बिना Admin Partial Approval के असाइन नहीं किया जा सकता।`,
      };
    }
    const isReassign = Boolean(order.deliveryBoyId && order.deliveryBoyId !== delBoy.id);
    if (order.deliveryBoyId === delBoy.id && !opts.forceUpdate) {
      return {
        ok: false,
        statusCode: 409,
        error: `ऑर्डर ${order.orderNumber} पहले से ${delBoy.name} को असाइन है। बदलने के लिए Reassign विकल्प का उपयोग करें।`,
      };
    }
    const reason = (opts.reason || '').trim();
    if (isReassign && !reason) {
      return {
        ok: false,
        statusCode: 400,
        error: 'Delivery Boy बदलने (Reassignment) के लिए कारण (Reason) दर्ज करना अनिवार्य है।',
      };
    }

    const now = new Date().toISOString();
    const prevBoyId = order.deliveryBoyId;
    const prevBoyName = order.deliveryBoyName;

    if (opts.allowPartialDeliveryAssignment && isAdminRole(actor.role)) {
      order.allowPartialDeliveryAssignment = true;
    }

    order.deliveryBoyId = delBoy.id;
    order.deliveryBoyName = delBoy.name;
    order.deliveryBoyPhone = delBoy.phone;
    order.assignedVehicle = delBoy.assignedVehicle;
    order.expectedDeliveryDate = opts.expectedDeliveryDate;
    order.deliveryPriority = opts.priority || order.deliveryPriority || 'NORMAL';
    order.collectionInstruction = opts.collectionInstruction || order.collectionInstruction || 'COLLECT_AS_PER_INSTRUCTION';
    if (opts.collectionTargetAmount !== undefined) order.collectionTargetAmount = opts.collectionTargetAmount;
    if (opts.collectionInstructionNote !== undefined) order.collectionInstructionNote = opts.collectionInstructionNote;
    if (opts.deliveryRemarks !== undefined) order.deliveryRemarks = opts.deliveryRemarks;
    if (opts.routeSequence !== undefined && Number.isFinite(opts.routeSequence)) {
      order.deliverySequence = Number(opts.routeSequence);
    }
    order.status = 'DELIVERY_SCHEDULED';

    state.deliveryAssignments.forEach((da) => {
      if (da.orderId === order.id && da.status === 'ACTIVE') {
        da.status = 'REASSIGNED';
      }
    });
    const prevStageBeforeAssign = classifyOrderPrimaryWorkflowStage(order);
    order.assignedAt = now;
    order.assignedByName = actor.name;
    appendWorkflowHistory(order, {
      fromStage: prevStageBeforeAssign,
      toStage: 'DELIVERY_ASSIGNED',
      action: isReassign ? 'DELIVERY_REASSIGNED' : 'DELIVERY_ASSIGNED',
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      note: `Assigned to ${delBoy.name} (Exp: ${opts.expectedDeliveryDate})`,
      timestamp: now,
    });

    const assignRec: DeliveryAssignmentRecord = {
      id: `da-${Date.now()}-${opts.routeSequence ?? 0}-${Math.floor(Math.random() * 1000)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      busyInvoiceNumber: order.busyInvoiceNumber,
      retailerId: order.retailerId,
      retailerName: order.retailerName,
      village: order.village,
      deliveryBoyId: delBoy.id,
      deliveryBoyName: delBoy.name,
      deliveryBoyEmployeeId: delBoy.employeeId,
      assignedById: actor.id,
      assignedByName: actor.name,
      assignedByEmployeeId: actor.employeeId,
      assignedByRole: actor.role,
      expectedDeliveryDate: opts.expectedDeliveryDate,
      priority: order.deliveryPriority || 'NORMAL',
      collectionInstruction: order.collectionInstruction || 'COLLECT_AS_PER_INSTRUCTION',
      collectionTargetAmount: order.collectionTargetAmount,
      routeSequence: opts.routeSequence,
      status: 'ACTIVE',
      assignedAt: now,
    };
    state.deliveryAssignments.unshift(assignRec);
    insertDispatchAssignmentRow({
      id: assignRec.id,
      date: opts.expectedDeliveryDate,
      orderId: order.id,
      orderNumber: order.orderNumber,
      invoiceNumber: order.busyInvoiceNumber || '',
      retailerId: order.retailerId,
      retailerName: order.retailerName,
      deliveryBoyId: delBoy.id,
      deliveryBoyName: delBoy.name,
      assignedById: actor.id,
      assignedByName: actor.name,
      assignedByRole: actor.role,
      sourceType: opts.sourceType || 'BILLER_ASSIGNED',
      selectionRequestId: opts.selectionRequestId,
      vehicleNumber: delBoy.assignedVehicle,
      remarks: opts.reason || opts.deliveryRemarks,
      isReassignment: isReassign,
      reassignReason: isReassign ? reason : undefined,
      assignedAt: now,
    });

    state.deliveryAssignmentHistory.unshift({
      id: `dah-${Date.now()}-${opts.routeSequence ?? 0}-${Math.floor(Math.random() * 1000)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      previousDeliveryBoyId: prevBoyId,
      previousDeliveryBoyName: prevBoyName,
      newDeliveryBoyId: delBoy.id,
      newDeliveryBoyName: delBoy.name,
      action: isReassign ? 'REASSIGN' : opts.isBulk ? 'BULK_ASSIGN' : 'ASSIGN',
      reason: reason || `Assigned to ${delBoy.name} (${order.collectionInstruction})`,
      actorId: actor.id,
      actorName: actor.name,
      actorEmployeeId: actor.employeeId,
      actorRole: actor.role,
      timestamp: now,
    });
    order.statusTimeline = [
      ...(order.statusTimeline || []),
      {
        step: isReassign ? 'DELIVERY_REASSIGNED' : 'DELIVERY_ASSIGNED',
        label: isReassign
          ? `Delivery Reassigned: ${prevBoyName} → ${delBoy.name}`
          : `Delivery Assigned to ${delBoy.name} (Exp: ${opts.expectedDeliveryDate})`,
        timestamp: now,
        actorName: actor.name,
        note: reason || order.collectionInstruction,
      },
    ];

    const pendingForBoy = state.orders.filter(
      (o) => o.deliveryBoyId === delBoy.id && ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status)
    ).length;
    if (pendingForBoy >= 8) {
      pushAlert(state, {
        alertType: 'DELIVERY_DELAY',
        title: `Delivery Overload Alert: ${delBoy.name}`,
        description: `${delBoy.name} now has ${pendingForBoy} active/pending deliveries assigned.`,
        severity: 'MEDIUM',
        relatedUserId: delBoy.id,
        relatedUserName: delBoy.name,
      });
    }

    const shopkeeperUser = state.users.find((u) => u.role === 'RETAILER' && u.retailerId === order.retailerId);
    if (!opts.isBulk) {
      pushNotif(state, {
        title: isReassign ? `Delivery Reassigned: ${order.orderNumber}` : `New Delivery Assigned: ${order.orderNumber}`,
        message: `${order.retailerName} (${order.village}) — Invoice ${order.busyInvoiceNumber}, ${order.totalNagCount || 1} Nag.`,
        hindiMessage: `${isReassign ? 'डिलीवरी री-असाइन' : 'नई डिलीवरी असाइन'}: ${order.retailerName} (${order.village}) · बिल ${order.busyInvoiceNumber}`,
        type: 'DELIVERY',
        targetRole: 'DELIVERY_BOY',
        targetUserId: delBoy.id,
        relatedId: order.id,
      });
    }
    pushNotif(state, {
      title: `Delivery Scheduled: ${order.orderNumber}`,
      message: `Delivery Boy ${delBoy.name} (${delBoy.phone}) assigned. Expected: ${opts.expectedDeliveryDate}.`,
      hindiMessage: `आपके ऑर्डर ${order.orderNumber} के लिए डिलीवरी बॉय ${delBoy.name} (${delBoy.phone}) नियुक्त किए गए हैं। अनुमानित तिथि: ${opts.expectedDeliveryDate}।`,
      type: 'DELIVERY',
      targetRole: 'RETAILER',
      targetUserId: shopkeeperUser?.id,
      relatedId: order.id,
    });
    recordEmployeeActivity(state, {
      employeeId: delBoy.id,
      employeeCode: delBoy.employeeId,
      employeeName: delBoy.name,
      employeeRole: 'DELIVERY_BOY',
      activityType: 'ORDER_ASSIGNED',
      lat: delBoy.currentLocation?.lat,
      lng: delBoy.currentLocation?.lng,
      retailerId: order.retailerId,
      retailerName: order.retailerName,
      shopName: order.retailerName,
      village: order.village,
      orderId: order.id,
      orderNumber: order.orderNumber,
      orderDetails: `${order.totalNagCount || 1} Nag · Exp: ${opts.expectedDeliveryDate}`,
      status: 'DELIVERY_SCHEDULED',
      remarks: reason || `Assigned by ${actor.name}`,
      timestamp: now,
    });
    if (!opts.isBulk) {
      pushAudit(
        state,
        actor,
        'DELIVERY_ASSIGNMENT',
        `${isReassign ? 'Reassigned' : 'Assigned'} ${order.orderNumber}`,
        `${prevBoyName ? `${prevBoyName} → ` : ''}${delBoy.name} (${delBoy.employeeId || delBoy.id}) | Exp: ${opts.expectedDeliveryDate}`,
        { relatedId: order.id, reason: reason || undefined }
      );
    }

    upsertBillRegisterFromOrder(order, state);
    return { ok: true, assignment: assignRec, overloadCount: pendingForBoy >= 8 ? pendingForBoy : undefined };
  }

  // 3. Biller / Admin Delivery Management Assignment & Multi-Shop Bulk Assignment
  app.post('/api/orders/:id/assign-delivery', requireAuth, requireRoles('BILLER', 'ADMIN'), requireMenuAccess({ BILLER: 'BL_DELIVERY', ADMIN: 'AD_ORDERS' }, 'BL_DEL_ASSIGN', 'ASSIGN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const b = req.body || {};
    const deliveryBoyId = String(b.deliveryBoyId || '').trim();
    const expectedDeliveryDate = String(b.expectedDeliveryDate || order.expectedDeliveryDate || new Date().toISOString().slice(0, 10)).trim();
    const isReassign = Boolean(order.deliveryBoyId && order.deliveryBoyId !== deliveryBoyId);
    const reason = String(b.reason || '').trim();

    if (actor.role === 'BILLER') {
      const perm = hasBillerWorkPerm(actor, isReassign ? 'deliveryReassignment' : 'deliveryAssignment');
      if (!perm.allowed) {
        res.status(403).json({ error: perm.reason });
        return;
      }
      if (b.collectionInstruction) {
        const cPerm = hasBillerWorkPerm(actor, 'paymentCollectionInstructions');
        if (!cPerm.allowed) {
          res.status(403).json({ error: cPerm.reason });
          return;
        }
      }
    }

    if (!deliveryBoyId) {
      res.status(400).json({ error: 'कृपया एक सक्रिय Delivery Boy चुनें।' });
      return;
    }
    const delBoy = state.users.find((u) => u.id === deliveryBoyId && u.role === 'DELIVERY_BOY');
    if (!delBoy || delBoy.status !== 'ACTIVE' || delBoy.isBlocked) {
      res.status(400).json({ error: 'चयनित Delivery Boy सक्रिय नहीं है या उपलब्ध नहीं है।' });
      return;
    }

    const result = assignOrderToDeliveryBoyHelper(state, order, delBoy, actor, {
      expectedDeliveryDate,
      priority: b.priority,
      collectionInstruction: b.collectionInstruction,
      collectionTargetAmount: b.collectionTargetAmount !== undefined ? Number(b.collectionTargetAmount) : undefined,
      collectionInstructionNote: b.collectionInstructionNote !== undefined ? String(b.collectionInstructionNote) : undefined,
      deliveryRemarks: b.deliveryRemarks !== undefined ? String(b.deliveryRemarks) : undefined,
      reason,
      allowPartialDeliveryAssignment: Boolean(b.allowPartialDeliveryAssignment),
      forceUpdate: Boolean(b.forceUpdate),
      routeSequence:
        b.deliverySequence !== undefined
          ? Number(b.deliverySequence)
          : b.routeSequence !== undefined
          ? Number(b.routeSequence)
          : undefined,
    });
    if (!result.ok) {
      res.status(result.statusCode || 400).json({ error: result.error });
      return;
    }

    saveState(state);
    res.json({ assignment: result.assignment, overloadWarning: result.overloadCount, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/orders/bulk-assign-delivery', requireAuth, requireRoles('BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const orderIds: string[] = Array.isArray(b.orderIds) ? b.orderIds.map(String) : [];
    const deliveryBoyId = String(b.deliveryBoyId || '').trim();
    const expectedDeliveryDate = String(b.expectedDeliveryDate || new Date().toISOString().slice(0, 10)).trim();
    const reason = String(b.reason || 'Bulk route assignment').trim();

    if (orderIds.length === 0 || !deliveryBoyId) {
      res.status(400).json({ error: 'कम से कम 1 ऑर्डर और Delivery Boy चुनना अनिवार्य है।' });
      return;
    }
    if (actor.role === 'BILLER') {
      const permAssign = hasBillerWorkPerm(actor, 'deliveryAssignment');
      const permBoys = hasBillerWorkPerm(actor, 'assignDeliveryBoys');
      if (!permAssign.allowed && !permBoys.allowed) {
        res.status(403).json({ error: permAssign.reason || permBoys.reason });
        return;
      }
    }
    const delBoy = state.users.find((u) => u.id === deliveryBoyId && u.role === 'DELIVERY_BOY');
    if (!delBoy || delBoy.status !== 'ACTIVE' || delBoy.isBlocked) {
      res.status(400).json({ error: 'चयनित Delivery Boy सक्रिय नहीं है।' });
      return;
    }

    let assignedCount = 0;
    const skipped: string[] = [];

    const seqMap = new Map<string, number>();
    if (Array.isArray(b.sequences)) {
      b.sequences.forEach((s: { orderId?: string; sequence?: number }, i: number) => {
        if (s?.orderId) seqMap.set(String(s.orderId), Number(s.sequence ?? i + 1));
      });
    }

    for (let idx = 0; idx < orderIds.length; idx++) {
      const ord = state.orders.find((o) => o.id === orderIds[idx]);
      if (!ord) continue;
      if (ord.deliveryBoyId && ord.deliveryBoyId !== delBoy.id && !b.allowReassign) {
        skipped.push(`${ord.orderNumber} (Already assigned to ${ord.deliveryBoyName})`);
        continue;
      }
      const seqNum = seqMap.get(ord.id) ?? idx + 1;
      const r = assignOrderToDeliveryBoyHelper(state, ord, delBoy, actor, {
        expectedDeliveryDate,
        priority: b.priority,
        collectionInstruction: b.collectionInstruction,
        collectionInstructionNote: b.collectionInstructionNote ? String(b.collectionInstructionNote) : undefined,
        reason,
        allowPartialDeliveryAssignment: isAdminRole(actor.role),
        forceUpdate: true,
        routeSequence: seqNum,
        isBulk: true,
      });
      if (!r.ok) {
        skipped.push(`${ord.orderNumber} (${r.error})`);
        continue;
      }
      assignedCount++;
    }

    if (assignedCount === 0) {
      res.status(400).json({ error: `कोई ऑर्डर असाइन नहीं हो सका: ${skipped.join(', ')}` });
      return;
    }

    pushNotif(state, {
      title: `Bulk Delivery Assigned (${assignedCount} Orders)`,
      message: `${assignedCount} shop deliveries assigned to you for ${expectedDeliveryDate}.`,
      hindiMessage: `आपको ${assignedCount} दुकानों की डिलीवरी असाइन की गई है (${expectedDeliveryDate})।`,
      type: 'DELIVERY',
      targetRole: 'DELIVERY_BOY',
      targetUserId: delBoy.id,
    });
    pushAudit(state, actor, 'DELIVERY_ASSIGNMENT', `Bulk Assigned ${assignedCount} Orders`, `Assigned to ${delBoy.name} (${expectedDeliveryDate})`, { badge: `${assignedCount} Orders` });
    saveState(state);
    res.json({ assignedCount, skipped, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 3B. Optional Admin-Gated Delivery Boy Dispatch Self-Selection Requests & Route Start
  app.get('/api/delivery/selectable-dispatch-orders', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const enabled =
      state.companySettings.deliverySettings?.deliveryBoyCanSelectDispatchShops ||
      state.companySettings.rolePermissions?.deliveryBoyCanSelectDispatchShops;
    if (actor.role === 'DELIVERY_BOY' && !enabled) {
      res.status(403).json({ error: 'Delivery Boy Dispatch Shop Selection वर्तमान में Admin द्वारा बंद है।' });
      return;
    }
    const readyOrders = state.orders
      .filter(
        (o) =>
          Boolean(o.busyInvoiceNumber) &&
          Boolean(o.packedAt || o.packingCompletedAt) &&
          !o.deliveryBoyId &&
          !['DELIVERED', 'PARTIALLY_DELIVERED', 'CANCELLED', 'OUT_FOR_DELIVERY'].includes(o.status)
      )
      .map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        busyInvoiceNumber: o.busyInvoiceNumber,
        retailerId: o.retailerId,
        retailerName: o.retailerName,
        village: o.village,
        totalNagCount: o.totalNagCount || 1,
        cartons: o.cartonPackageCount ?? o.packedBoxesCount ?? 0,
        thailas: o.thailaPackageCount ?? o.packedTheliCount ?? 0,
        kattas: o.kattaPackageCount ?? o.packedKattaCount ?? 0,
        loose: o.loosePackageCount ?? o.otherPackageCount ?? 0,
        packedBy: o.selfPackingByName || o.packerName,
        packedAt: o.packingCompletedAt || o.packedAt,
        packingNotes: o.packingNotes || o.selfPackingRemarks,
      }));
    res.json({ enabled: Boolean(enabled), orders: readyOrders });
  });

  app.get('/api/delivery/dispatch-selection-requests', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const all = listDispatchSelectionRequests();
    const filtered = actor.role === 'DELIVERY_BOY' ? all.filter((r) => r.deliveryBoyId === actor.id) : all;
    res.json({ requests: filtered });
  });

  app.post('/api/delivery/dispatch-selection-request', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const enabled =
      state.companySettings.deliverySettings?.deliveryBoyCanSelectDispatchShops ||
      state.companySettings.rolePermissions?.deliveryBoyCanSelectDispatchShops;
    if (actor.role === 'DELIVERY_BOY' && !enabled) {
      res.status(403).json({ error: 'Delivery Boy Dispatch Shop Selection वर्तमान में Admin द्वारा बंद है।' });
      return;
    }

    const b = req.body || {};
    const orderIds: string[] = Array.isArray(b.orderIds) ? b.orderIds.map(String).filter(Boolean) : [];
    if (orderIds.length === 0) {
      res.status(400).json({ error: 'कम से कम 1 तैयार (Packed & Billed) ऑर्डर चुनें।' });
      return;
    }
    const targetBoy =
      actor.role === 'DELIVERY_BOY'
        ? actor
        : state.users.find((u) => u.id === String(b.deliveryBoyId || '') && u.role === 'DELIVERY_BOY');
    if (!targetBoy) {
      res.status(404).json({ error: 'Delivery Boy not found.' });
      return;
    }

    const orders = state.orders.filter((o) => orderIds.includes(o.id));
    if (orders.length === 0) {
      res.status(404).json({ error: 'Selected orders not found.' });
      return;
    }
    for (const o of orders) {
      if (!o.busyInvoiceNumber || (!o.packedAt && !o.packingCompletedAt)) {
        res.status(400).json({ error: `ऑर्डर ${o.orderNumber} अभी बिल और पैक दोनों पूर्ण नहीं है।` });
        return;
      }
      if (o.deliveryBoyId) {
        res.status(409).json({ error: `ऑर्डर ${o.orderNumber} पहले से ${o.deliveryBoyName} को असाइन है।` });
        return;
      }
    }

    const now = new Date().toISOString();
    const requestRec: DispatchSelectionRequest = {
      id: `dsr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      date: String(b.date || now.slice(0, 10)),
      deliveryBoyId: targetBoy.id,
      deliveryBoyName: targetBoy.name,
      deliveryBoyEmployeeId: targetBoy.employeeId,
      orderIds: orders.map((o) => o.id),
      orderNumbers: orders.map((o) => o.orderNumber),
      remarks: b.remarks ? String(b.remarks).trim() : b.notes ? String(b.notes).trim() : undefined,
      status: 'PENDING_BILLER_APPROVAL',
      requestedAt: now,
    };
    saveDispatchSelectionRequest(requestRec);

    pushNotif(state, {
      title: `Dispatch Selection Request: ${targetBoy.name}`,
      message: `${targetBoy.name} selected ${orders.length} shop order(s) for dispatch (${orders.map((o) => o.orderNumber).join(', ')}).`,
      hindiMessage: `${targetBoy.name} ने ${orders.length} ऑर्डर डिस्पैच हेतु चुने हैं — कृपया स्वीकृत करें।`,
      type: 'DELIVERY',
      targetRole: 'BILLER',
      relatedId: requestRec.id,
    });
    pushNotif(state, {
      title: `Dispatch Selection Request: ${targetBoy.name}`,
      message: `${targetBoy.name} requested dispatch assignment for ${orders.length} shop(s).`,
      hindiMessage: `${targetBoy.name} ने डिस्पैच असाइनमेंट अनुरोध भेजा है।`,
      type: 'DELIVERY',
      targetRole: 'ADMIN',
      relatedId: requestRec.id,
    });
    pushAudit(state, actor, 'DISPATCH_SELECTION', `Dispatch Selection Request (${orders.length} Orders)`, `${targetBoy.name}: ${orders.map((o) => o.orderNumber).join(', ')}`, {
      module: 'DELIVERY',
      relatedId: requestRec.id,
    });
    saveState(state);
    res.status(201).json({ request: requestRec, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/delivery/dispatch-selection-requests/:id/resolve', requireAuth, requireRoles('BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const all = listDispatchSelectionRequests();
    const requestRec = all.find((r) => r.id === req.params.id);
    if (!requestRec) {
      res.status(404).json({ error: 'Dispatch selection request not found.' });
      return;
    }
    if (requestRec.status !== 'PENDING_BILLER_APPROVAL') {
      res.status(409).json({ error: `Request already ${requestRec.status}.` });
      return;
    }
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'deliveryAssignment');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }

    const b = req.body || {};
    const action = String(b.action || '').toUpperCase() === 'REJECT' ? 'REJECT' : 'APPROVE';
    const note = String(b.note || b.reason || '').trim();
    const now = new Date().toISOString();

    if (action === 'REJECT') {
      if (!note) {
        res.status(400).json({ error: 'अनुरोध अस्वीकृत (Reject) करने के लिए कारण अनिवार्य है।' });
        return;
      }
      requestRec.status = 'REJECTED';
      requestRec.reviewedById = actor.id;
      requestRec.reviewedByName = actor.name;
      requestRec.reviewedByRole = actor.role;
      requestRec.reviewedAt = now;
      requestRec.reviewReason = note;
      saveDispatchSelectionRequest(requestRec);
      pushNotif(state, {
        title: `Dispatch Request Rejected`,
        message: `${actor.name} rejected your dispatch selection request: ${note}`,
        hindiMessage: `आपका डिस्पैच चयन अनुरोध अस्वीकृत: ${note}`,
        type: 'DELIVERY',
        targetRole: 'DELIVERY_BOY',
        targetUserId: requestRec.deliveryBoyId,
        relatedId: requestRec.id,
      });
      pushAudit(state, actor, 'DISPATCH_SELECTION', `Rejected Dispatch Selection (${requestRec.deliveryBoyName})`, note, { relatedId: requestRec.id });
      saveState(state);
      res.json({ request: requestRec, bootstrap: buildBootstrapForUser(state, actor) });
      return;
    }

    const delBoy = state.users.find((u) => u.id === requestRec.deliveryBoyId && u.role === 'DELIVERY_BOY');
    if (!delBoy || delBoy.status !== 'ACTIVE' || delBoy.isBlocked) {
      res.status(400).json({ error: 'Delivery Boy सक्रिय नहीं है।' });
      return;
    }

    const expectedDeliveryDate = String(b.expectedDeliveryDate || now.slice(0, 10));
    let assigned = 0;
    const errors: string[] = [];
    requestRec.orderIds.forEach((oid, idx) => {
      const ord = state.orders.find((o) => o.id === oid);
      if (!ord) {
        errors.push(`${oid} not found`);
        return;
      }
      const r = assignOrderToDeliveryBoyHelper(state, ord, delBoy, actor, {
        expectedDeliveryDate,
        reason: note || `Approved Delivery Boy selection request ${requestRec.id}`,
        routeSequence: idx + 1,
        isBulk: true,
        sourceType: 'DELIVERY_BOY_SELECTED',
        selectionRequestId: requestRec.id,
      });
      if (r.ok) assigned++;
      else errors.push(`${ord.orderNumber}: ${r.error}`);
    });

    if (assigned === 0) {
      res.status(400).json({ error: `कोई भी ऑर्डर असाइन नहीं हो सका: ${errors.join(' | ')}` });
      return;
    }

    requestRec.status = 'APPROVED';
    requestRec.reviewedById = actor.id;
    requestRec.reviewedByName = actor.name;
    requestRec.reviewedByRole = actor.role;
    requestRec.reviewedAt = now;
    requestRec.reviewReason = note || `Approved (${assigned} orders assigned)`;
    saveDispatchSelectionRequest(requestRec);

    pushNotif(state, {
      title: `Dispatch Selection Approved (${assigned} Orders)`,
      message: `${actor.name} approved your selected ${assigned} order(s) for delivery.`,
      hindiMessage: `आपके चुने गए ${assigned} ऑर्डर डिलीवरी हेतु स्वीकृत हो गए हैं।`,
      type: 'DELIVERY',
      targetRole: 'DELIVERY_BOY',
      targetUserId: delBoy.id,
      relatedId: requestRec.id,
    });
    pushAudit(state, actor, 'DISPATCH_SELECTION', `Approved Dispatch Selection (${delBoy.name})`, `${assigned} orders assigned (${requestRec.orderNumbers.join(', ')})`, {
      module: 'DELIVERY',
      relatedId: requestRec.id,
    });
    saveState(state);
    res.json({ request: requestRec, assignedCount: assigned, errors, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/delivery/start-route', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const targetBoy =
      actor.role === 'DELIVERY_BOY'
        ? actor
        : state.users.find((u) => u.id === String(b.deliveryBoyId || '') && u.role === 'DELIVERY_BOY');
    if (!targetBoy) {
      res.status(404).json({ error: 'Delivery Boy not found.' });
      return;
    }

    const requestedIds: string[] | null = Array.isArray(b.orderIds) && b.orderIds.length > 0 ? b.orderIds.map(String) : null;
    const candidateOrders = state.orders.filter(
      (o) =>
        o.deliveryBoyId === targetBoy.id &&
        ['DELIVERY_SCHEDULED', 'BILLED_DISPATCHED'].includes(o.status) &&
        (!requestedIds || requestedIds.includes(o.id))
    );

    if (candidateOrders.length === 0) {
      res.status(400).json({ error: 'Start Delivery के लिए कोई असाइन किया हुआ सक्रिय ऑर्डर उपलब्ध नहीं है।' });
      return;
    }

    for (const o of candidateOrders) {
      if (!o.busyInvoiceNumber || (!o.packedAt && !o.packingCompletedAt)) {
        res.status(400).json({ error: `ऑर्डर ${o.orderNumber} का बिल/पैकिंग अधूरा है — Start Delivery संभव नहीं।` });
        return;
      }
    }

    const now = new Date().toISOString();
    const gpsLat = typeof b.gpsLocation?.lat === 'number' ? b.gpsLocation.lat : targetBoy.currentLocation?.lat;
    const gpsLng = typeof b.gpsLocation?.lng === 'number' ? b.gpsLocation.lng : targetBoy.currentLocation?.lng;

    if (gpsLat !== undefined && gpsLng !== undefined) {
      targetBoy.currentLocation = {
        lat: gpsLat,
        lng: gpsLng,
        address: b.gpsLocation?.locationName || targetBoy.currentLocation?.address || 'Route Started',
        updatedAt: now,
      };
    }

    const routeBatchId = `rt-${Date.now()}`;
    for (const ord of candidateOrders) {
      ord.status = 'OUT_FOR_DELIVERY';
      ord.deliveryStartedAt = ord.deliveryStartedAt || now;
      ord.statusTimeline = [
        ...(ord.statusTimeline || []),
        {
          step: 'OUT_FOR_DELIVERY',
          label: `Out for Delivery · Route Started by ${targetBoy.name}`,
          timestamp: now,
          actorName: targetBoy.name,
        },
      ];
      insertOutForDeliveryRecordRow({
        id: `ofd-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
        routeBatchId,
        date: now.slice(0, 10),
        orderId: ord.id,
        orderNumber: ord.orderNumber,
        deliveryBoyId: targetBoy.id,
        deliveryBoyName: targetBoy.name,
        startedAt: now,
        lat: gpsLat,
        lng: gpsLng,
        locationLabel: targetBoy.currentLocation?.address,
      });

      const shopkeeperUser = state.users.find((u) => u.role === 'RETAILER' && u.retailerId === ord.retailerId);
      pushNotif(state, {
        title: `Out for Delivery: ${ord.orderNumber}`,
        message: `${targetBoy.name} (${targetBoy.phone}) has left for delivery of your order ${ord.orderNumber}.`,
        hindiMessage: `आपका ऑर्डर ${ord.orderNumber} डिलीवरी के लिए निकल चुका है (${targetBoy.name}: ${targetBoy.phone})।`,
        type: 'DELIVERY',
        targetRole: 'RETAILER',
        targetUserId: shopkeeperUser?.id,
        relatedId: ord.id,
      });
    }

    recordEmployeeActivity(state, {
      employeeId: targetBoy.id,
      employeeCode: targetBoy.employeeId,
      employeeName: targetBoy.name,
      employeeRole: 'DELIVERY_BOY',
      activityType: 'OUT_FOR_DELIVERY',
      lat: gpsLat,
      lng: gpsLng,
      orderDetails: `${candidateOrders.length} orders started`,
      deliveryStartTime: now,
      status: 'OUT_FOR_DELIVERY',
      remarks: `Route started for ${candidateOrders.length} shop(s)`,
      timestamp: now,
    });

    pushNotif(state, {
      title: `Delivery Route Started: ${targetBoy.name}`,
      message: `${targetBoy.name} started delivery for ${candidateOrders.length} order(s).`,
      hindiMessage: `${targetBoy.name} ने ${candidateOrders.length} ऑर्डर के साथ डिलीवरी रूट शुरू कर दिया है।`,
      type: 'DELIVERY',
      targetRole: 'BILLER',
    });
    pushAudit(
      state,
      actor,
      'DELIVERY_ROUTE_START',
      `Start Delivery Route: ${targetBoy.name}`,
      `${candidateOrders.length} orders → OUT_FOR_DELIVERY (${candidateOrders.map((o) => o.orderNumber).join(', ')})`,
      { module: 'DELIVERY', badge: `${candidateOrders.length} Orders` }
    );
    saveState(state);
    res.json({ startedCount: candidateOrders.length, orderIds: candidateOrders.map((o) => o.id), startedAt: now, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 4. Reschedule Approval & Admin/Authorized Delivery Control
  app.post('/api/orders/:id/delivery-reschedule/resolve', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order || !order.rescheduleRequest) {
      res.status(404).json({ error: 'Pending reschedule request not found.' });
      return;
    }
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'deliveryDateModification');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const action = req.body?.action === 'REJECT' ? 'REJECT' : 'APPROVE';
    const note = req.body?.reviewNote ? String(req.body.reviewNote).trim() : undefined;
    const now = new Date().toISOString();
    order.rescheduleRequest.status = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    order.rescheduleRequest.reviewedByName = actor.name;
    order.rescheduleRequest.reviewedAt = now;
    order.rescheduleRequest.reviewNote = note;

    if (action === 'APPROVE') {
      const prevDate = order.expectedDeliveryDate;
      order.expectedDeliveryDate = req.body?.approvedDate ? String(req.body.approvedDate) : order.rescheduleRequest.requestedDate;
      order.status = 'DELIVERY_SCHEDULED';
      order.deliveryDateHistory = [
        ...(order.deliveryDateHistory || []),
        {
          previousDate: prevDate,
          newDate: order.expectedDeliveryDate,
          reason: note || order.rescheduleRequest.reason,
          changedBy: actor.name,
          changedByRole: actor.role,
          changedAt: now,
        },
      ];
    }
    state.deliveryAssignmentHistory.unshift({
      id: `dah-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      action: action === 'APPROVE' ? 'RESCHEDULE_APPROVE' : 'RESCHEDULE_REJECT',
      reason: note || order.rescheduleRequest.reason,
      actorId: actor.id,
      actorName: actor.name,
      actorEmployeeId: actor.employeeId,
      actorRole: actor.role,
      timestamp: now,
    });
    pushAudit(state, actor, 'DELIVERY_SCHEDULE', `Reschedule ${action}: ${order.orderNumber}`, `${order.rescheduleRequest.requestedDate} (${note || order.rescheduleRequest.reason})`, { relatedId: order.id });
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/orders/:id/delivery-control', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const b = req.body || {};
    const action = String(b.action || '').toUpperCase();
    const reason = String(b.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'Delivery control action के लिए कारण (Reason) अनिवार्य है।' });
      return;
    }
    if (actor.role === 'BILLER') {
      const key: BillerPermissionKey = action === 'DATE_CHANGE' ? 'deliveryDateModification' : 'deliveryExceptionApproval';
      const perm = hasBillerWorkPerm(actor, key);
      if (!perm.allowed) {
        res.status(403).json({ error: perm.reason });
        return;
      }
    }

    const now = new Date().toISOString();
    let histAction: DeliveryAssignmentHistoryEntry['action'] = 'HOLD';
    if (action === 'HOLD') {
      order.deliveryOnHold = true;
      order.deliveryHoldReason = reason;
      histAction = 'HOLD';
    } else if (action === 'RELEASE_HOLD') {
      order.deliveryOnHold = false;
      order.deliveryHoldReason = undefined;
      histAction = 'RELEASE_HOLD';
    } else if (action === 'CANCEL_DELIVERY') {
      order.status = 'CANCELLED';
      order.deliveryNotes = reason;
      histAction = 'CANCEL';
    } else if (action === 'PRIORITY_CHANGE') {
      order.deliveryPriority = (b.priority || 'URGENT') as Order['deliveryPriority'];
      histAction = 'PRIORITY_CHANGE';
    } else if (action === 'DATE_CHANGE' && b.expectedDeliveryDate) {
      const prev = order.expectedDeliveryDate;
      order.expectedDeliveryDate = String(b.expectedDeliveryDate);
      order.deliveryDateHistory = [
        ...(order.deliveryDateHistory || []),
        { previousDate: prev, newDate: order.expectedDeliveryDate, reason, changedBy: actor.name, changedByRole: actor.role, changedAt: now },
      ];
      histAction = 'DATE_CHANGE';
    } else if (action === 'ALLOW_PARTIAL') {
      order.allowPartialDeliveryAssignment = true;
      histAction = 'PARTIAL_ALLOW';
    }

    state.deliveryAssignmentHistory.unshift({
      id: `dah-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      action: histAction,
      reason,
      actorId: actor.id,
      actorName: actor.name,
      actorEmployeeId: actor.employeeId,
      actorRole: actor.role,
      timestamp: now,
    });
    pushAudit(state, actor, 'DELIVERY_ASSIGNMENT', `Delivery Control (${action}): ${order.orderNumber}`, reason, { relatedId: order.id });
    saveState(state);
    res.json({ order, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 5. Credit Customer Profile, Manual BUSY Outstanding Sync & Credit Approval Queue
  app.put('/api/retailers/:id/credit-settings', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'creditOrderHandling');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    const b = req.body || {};
    if (b.paymentType !== undefined) ret.paymentType = b.paymentType;
    if (b.creditFacilityEnabled !== undefined) ret.creditFacilityEnabled = Boolean(b.creditFacilityEnabled);
    if (b.creditLimit !== undefined && (isAdminRole(actor.role) || hasBillerWorkPerm(actor, 'creditOrderHandling').allowed)) {
      ret.creditLimit = Math.max(0, Number(b.creditLimit));
    }
    if (b.allowedCreditDays !== undefined) ret.allowedCreditDays = Math.max(0, Number(b.allowedCreditDays));
    if (b.creditOrderPermission !== undefined) ret.creditOrderPermission = Boolean(b.creditOrderPermission);
    if (b.creditStartDate !== undefined) ret.creditStartDate = b.creditStartDate ? String(b.creditStartDate) : undefined;
    if (b.creditReviewDate !== undefined) ret.creditReviewDate = b.creditReviewDate ? String(b.creditReviewDate) : undefined;
    if (b.specialCreditInstructions !== undefined) ret.specialCreditInstructions = String(b.specialCreditInstructions);
    if (b.temporaryCreditHold !== undefined) ret.temporaryCreditHold = Boolean(b.temporaryCreditHold);
    if (b.temporaryCreditHoldReason !== undefined) ret.temporaryCreditHoldReason = String(b.temporaryCreditHoldReason);
    if (b.creditLimitMode !== undefined) ret.creditLimitMode = b.creditLimitMode;

    pushAudit(
      state,
      actor,
      'CREDIT_CONTROL',
      `Credit Profile Updated: ${ret.shopName}`,
      `Type: ${ret.paymentType || 'CREDIT'} | Limit ₹${ret.creditLimit} | Days: ${ret.allowedCreditDays || 15} | Facility: ${ret.creditFacilityEnabled !== false ? 'ENABLED' : 'DISABLED'}`,
      { amount: ret.creditLimit, relatedId: ret.id }
    );
    saveState(state);
    res.json({ retailer: ret, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/retailers/:id/busy-outstanding', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'creditOrderHandling');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const ret = state.retailers.find((r) => r.id === req.params.id);
    if (!ret) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    const amt = Number(req.body?.busyOutstandingAmount);
    if (!Number.isFinite(amt) || amt < 0) {
      res.status(400).json({ error: 'Valid BUSY Outstanding Amount (>= 0) is required.' });
      return;
    }
    const oldVal = ret.busyOutstandingAmount ?? ret.currentDue;
    const now = new Date().toISOString();
    ret.busyOutstandingAmount = Number(amt.toFixed(2));
    ret.currentDue = Number(amt.toFixed(2));
    ret.busyOutstandingUpdatedAt = now;
    ret.busyOutstandingUpdatedBy = `${actor.name} (${actor.employeeId || actor.role})`;
    pushAudit(
      state,
      actor,
      'CREDIT_CONTROL',
      `BUSY Outstanding Updated: ${ret.shopName}`,
      `Manual BUSY sync by ${actor.name}: ₹${oldVal} → ₹${ret.busyOutstandingAmount} (${req.body?.note || 'Verified from BUSY ledger'})`,
      { amount: ret.busyOutstandingAmount, oldValue: String(oldVal), newValue: String(ret.busyOutstandingAmount), relatedId: ret.id }
    );
    saveState(state);
    res.json({ retailer: ret, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/credit-approvals/:id/resolve', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'creditOrderHandling');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const credReq = state.creditApprovalRequests.find((c) => c.id === req.params.id);
    if (!credReq) {
      res.status(404).json({ error: 'Credit approval request not found.' });
      return;
    }
    const action = req.body?.action === 'REJECT' ? 'REJECT' : 'APPROVE';
    const note = req.body?.reviewNote ? String(req.body.reviewNote).trim() : undefined;
    const now = new Date().toISOString();
    credReq.status = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    credReq.reviewedById = actor.id;
    credReq.reviewedByName = actor.name;
    credReq.reviewNote = note;
    credReq.reviewedAt = now;

    const order = state.orders.find((o) => o.id === credReq.orderId);
    if (order) {
      order.creditApprovalStatus = credReq.status;
      if (action === 'APPROVE') {
        order.status = 'PENDING_PACKING';
        order.approvedAt = now;
        order.approvedBy = actor.name;
      } else {
        order.status = 'CANCELLED';
      }
      order.statusTimeline = [
        ...(order.statusTimeline || []),
        {
          step: action === 'APPROVE' ? 'CREDIT_APPROVED' : 'CREDIT_REJECTED',
          label: action === 'APPROVE' ? `Credit Approval Granted by ${actor.name} → Sent to Packing` : `Credit Order Rejected (${note || 'Limit exceeded'})`,
          timestamp: now,
          actorName: actor.name,
        },
      ];
    }
    pushAudit(state, actor, 'ADMIN_APPROVAL', `Credit Order ${action}: ${credReq.orderNumber}`, `${credReq.retailerName} ₹${credReq.requestedAmount} (${note || credReq.reason})`, { amount: credReq.requestedAmount, relatedId: credReq.orderId });
    saveState(state);
    res.json({ creditRequest: credReq, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // 6. Delivery Collection Immutability & BUSY Voucher Reconciliation + OTP Audit Report
  app.post('/api/delivery/collections/:id/reconcile', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'paymentCollectionEntry');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const entry = state.deliveryCollectionEntries.find((c) => c.id === req.params.id);
    if (!entry) {
      res.status(404).json({ error: 'Delivery collection entry not found.' });
      return;
    }
    const now = new Date().toISOString();
    entry.busyReconciled = true;
    entry.busyReconciledBy = `${actor.name} (${actor.employeeId || actor.role})`;
    entry.busyReconciledAt = now;
    entry.busyVoucherRef = req.body?.busyVoucherRef ? String(req.body.busyVoucherRef).trim() : `BUSY-RCP-${entry.orderNumber}`;
    pushAudit(state, actor, 'DELIVERY_COLLECTION', `Reconciled in BUSY: ${entry.orderNumber}`, `Ref: ${entry.busyVoucherRef} · ₹${entry.amountCollected}`, { amount: entry.amountCollected, relatedId: entry.id });
    saveState(state);
    res.json({ entry, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.all('/api/delivery/collections/:id', requireAuth, (req, res) => {
    if (['DELETE', 'PUT', 'PATCH'].includes(req.method)) {
      res.status(403).json({ error: 'डिलीवरी पेमेंट कलेक्शन रिकॉर्ड लॉक (Immutable) हैं — इन्हें बदला या हटाया नहीं जा सकता।' });
      return;
    }
    res.status(405).json({ error: 'Method not allowed.' });
  });

  app.get('/api/delivery/otp-report', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const state = loadState();
    res.json({ attempts: state.deliveryOtpAttempts });
  });

  // ============================================================================
  // STOCK & RATE VISIBILITY, SALESMAN & DELIVERY COLLECTION, HANDOVER & RECONCILIATION
  // ============================================================================

  app.get('/api/admin/product-visibility', requireAuth, requireRoles('ADMIN'), (_req: AuthedRequest, res) => {
    const state = loadState();
    res.json({ settings: state.productVisibilitySettings || SEED_PRODUCT_VISIBILITY_SETTINGS });
  });

  app.put('/api/admin/product-visibility', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const prev = state.productVisibilitySettings || structuredClone(SEED_PRODUCT_VISIBILITY_SETTINGS);
    const nextRoleDefaults = {
      ...prev.roleDefaults,
      ...(b.roleDefaults || {}),
    };
    // Enforce hard invariant even on stored RETAILER defaults
    if (nextRoleDefaults.RETAILER) {
      nextRoleDefaults.RETAILER = {
        ...nextRoleDefaults.RETAILER,
        showStock: false,
        showPurchaseRate: false,
        showAvailableQuantity: false,
      };
    }
    const nextSettings: ProductVisibilitySettings = {
      roleDefaults: nextRoleDefaults,
      productOverrides: b.productOverrides !== undefined ? b.productOverrides : prev.productOverrides,
      companyOverrides: b.companyOverrides !== undefined ? b.companyOverrides : prev.companyOverrides,
      updatedAt: new Date().toISOString(),
      updatedBy: actor.name,
    };
    state.productVisibilitySettings = nextSettings;
    pushAudit(
      state,
      actor,
      'VISIBILITY_SETTINGS',
      'Updated Product & Stock Visibility Matrix',
      `Updated role defaults & overrides by ${actor.name}`
    );
    saveState(state);
    res.json({ settings: nextSettings, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.get('/api/admin/product-visibility/preview', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const state = loadState();
    const rawRole = String(req.query.role || 'RETAILER').toUpperCase();
    const roleKey = getVisibilityRoleKey(rawRole as UserRole);
    const settings = state.productVisibilitySettings || SEED_PRODUCT_VISIBILITY_SETTINGS;
    const defaultFlags = resolveProductVisibilityForRoleKey(settings, roleKey, undefined, undefined, state);
    const flagsByProduct: Record<string, VisibilityRoleFlags> = {};
    const previewProducts = state.products
      .filter((p) => !(roleKey === 'RETAILER' && p.availability === 'HIDDEN_FROM_SHOPKEEPER'))
      .map((p) => {
        const flags = resolveProductVisibilityForRoleKey(settings, roleKey, p, undefined, state);
        flagsByProduct[p.id] = flags;
        return sanitizeProductByVisibility(p, flags, roleKey);
      });
    res.json({
      roleKey,
      defaultFlags,
      flagsByProduct,
      products: previewProducts,
    });
  });

  // Salesman Collection Entry (Immutable)
  app.post('/api/salesman/collections', requireAuth, requireAcceptedEmployeeTerms, requireRoles('SALESMAN', 'BILLER', 'ADMIN'), requireMenuAccess({ SALESMAN: 'SM_COLLECTION', BILLER: 'BL_COLLECTION', ADMIN: 'AD_FINANCE' }, undefined, 'ADD'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const retailerId = String(b.retailerId || '').trim();
    const retailer = state.retailers.find((r) => r.id === retailerId);
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    if (actor.role === 'SALESMAN') {
      if (state.companySettings.rolePermissions?.salesmanCanCollectCash === false) {
        res.status(403).json({ error: 'Salesman पेमेंट कलेक्शन अधिकार Admin द्वारा बंद है।' });
        return;
      }
      if (!isShopAssignedToSalesmanServer(retailer, actor, state)) {
        res.status(403).json({
          error: `आप केवल अपने Authorized Shopkeepers से ही Collection Entry कर सकते हैं (${retailer.shopName} असाइन नहीं है)।`,
        });
        return;
      }
    }
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'paymentCollectionEntry');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }

    const amount = Number(b.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Collection Amount ₹0 से अधिक होना अनिवार्य है।' });
      return;
    }

    const mode = (b.mode || 'CASH') as PaymentMode;
    const utrRef = b.utrRef ? String(b.utrRef).trim() : b.upiTxnId ? String(b.upiTxnId).trim() : undefined;
    const isDigital = ['UPI', 'GPAY', 'PHONEPE', 'PAYTM', 'BANK_TRANSFER'].includes(mode);
    if (isDigital && !utrRef) {
      res.status(400).json({ error: `${mode} भुगतान के लिए UTR / Transaction Reference नंबर दर्ज करना अनिवार्य है।` });
      return;
    }
    if (utrRef && isUtrDuplicate(state, utrRef)) {
      res.status(409).json({ error: `Duplicate UTR / Transaction Reference (${utrRef}) अस्वीकृत — यह UTR पहले से सिस्टम में दर्ज है।` });
      return;
    }
    if (mode === 'CHEQUE' && (!String(b.chequeNumber || '').trim() || !String(b.chequeBank || '').trim() || !String(b.chequeDate || '').trim())) {
      res.status(400).json({ error: 'Cheque के लिए Cheque Number, Bank Name और Cheque Date अनिवार्य हैं।' });
      return;
    }

    const receiptSourceType: 'HARD_COPY' | 'SYSTEM' =
      mode === 'CASH' && b.receiptSourceType === 'HARD_COPY' ? 'HARD_COPY' : 'SYSTEM';
    const hardReceiptNumber = b.hardReceiptNumber ? String(b.hardReceiptNumber).trim() : undefined;
    const receiptBookNumber = b.receiptBookNumber ? String(b.receiptBookNumber).trim() : undefined;
    const hardReceiptPhotoUrl = b.hardReceiptPhotoUrl ? String(b.hardReceiptPhotoUrl).trim() : undefined;
    if (receiptSourceType === 'HARD_COPY' && !hardReceiptNumber) {
      res.status(400).json({ error: 'Hard Copy Manual Receipt चुनने पर Manual Receipt Number दर्ज करना अनिवार्य है।' });
      return;
    }

    const duplicateHardReceiptWarning = Boolean(
      hardReceiptNumber &&
        (state.salesmanCollectionEntries.some(
          (e) => e.hardReceiptNumber && e.hardReceiptNumber.toLowerCase() === hardReceiptNumber.toLowerCase()
        ) ||
          state.payments.some(
            (p) => p.hardReceiptNumber && p.hardReceiptNumber.toLowerCase() === hardReceiptNumber.toLowerCase()
          ))
    );

    const targetSalesman =
      actor.role === 'SALESMAN'
        ? actor
        : state.users.find((u) => u.id === (b.salesmanId || retailer.assignedSalesmanId)) || actor;

    const now = new Date().toISOString();
    const systemScNumber = nextFinancialYearReceiptNumber('MI/SC');
    const provisionalReceiptNumber =
      receiptSourceType === 'HARD_COPY' ? `HC-${hardReceiptNumber}` : systemScNumber;
    const prevBal = calculateShopkeeperOutstanding(state, retailer.id).currentOutstanding;

    const allocatedInvoices = Array.isArray(b.allocatedInvoices) ? b.allocatedInvoices : undefined;

    // CRITICAL §7.1: Cash collection collected by Salesman NEVER reduces Shopkeeper Current Outstanding until Daily Cash Handover/Closing verification!
    const scEntry: SalesmanCollectionEntry = {
      id: `scol-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      receiptNumber: provisionalReceiptNumber,
      systemCollectionReceiptNumber: systemScNumber,
      receiptSourceType,
      hardReceiptNumber,
      receiptBookNumber,
      hardReceiptPhotoUrl,
      duplicateHardReceiptWarning,
      salesmanId: targetSalesman.id,
      salesmanEmployeeId: targetSalesman.employeeId,
      salesmanName: targetSalesman.name,
      retailerId: retailer.id,
      retailerCode: retailer.retailerCode,
      retailerName: retailer.shopName,
      village: retailer.village,
      orderId: b.orderId ? String(b.orderId) : undefined,
      invoiceNumber: b.invoiceNumber ? String(b.invoiceNumber).trim() : undefined,
      amount,
      mode,
      utrRef,
      chequeNumber: b.chequeNumber ? String(b.chequeNumber).trim() : undefined,
      chequeBank: b.chequeBank ? String(b.chequeBank).trim() : undefined,
      chequeDate: b.chequeDate ? String(b.chequeDate).trim() : undefined,
      chequeStatus: mode === 'CHEQUE' ? 'PENDING' : undefined,
      proofUrl: b.proofUrl ? String(b.proofUrl) : undefined,
      submittedFromAlternatePhone: Boolean(b.submittedFromAlternatePhone),
      payerName: b.payerName ? String(b.payerName).trim() : undefined,
      payerPhone: b.payerPhone ? String(b.payerPhone).trim() : undefined,
      remarks: b.remarks ? String(b.remarks).trim() : undefined,
      collectedAt: now,
      serverTimestamp: now,
      collectionDate: b.collectionDate ? String(b.collectionDate) : now.slice(0, 10),
      verificationStatus: mode === 'CASH' ? 'PENDING_CLOSING' : 'PENDING_VERIFICATION',
      handoverStatus: mode === 'CASH' ? 'PENDING' : undefined,
      busyReconciled: false,
      allocatedInvoices,
      immutable: true,
    };
    state.salesmanCollectionEntries.unshift(scEntry);

    const pay: PaymentCollection = {
      id: `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      village: retailer.village,
      orderId: scEntry.orderId,
      invoiceNumber: scEntry.invoiceNumber,
      allocatedInvoices,
      paymentPurpose: scEntry.orderId || scEntry.invoiceNumber || (allocatedInvoices && allocatedInvoices.length > 0) ? 'INVOICE_WISE' : 'MANUAL_ON_ACCOUNT',
      paymentDate: scEntry.collectionDate,
      amount,
      mode,
      collectedByRole: 'SALESMAN',
      collectorId: targetSalesman.id,
      collectorName: targetSalesman.name,
      upiTxnId: utrRef,
      chequeNumber: scEntry.chequeNumber,
      chequeBank: scEntry.chequeBank,
      chequeDate: scEntry.chequeDate,
      screenshotUrl: scEntry.proofUrl || hardReceiptPhotoUrl,
      receiptNumber: provisionalReceiptNumber,
      receiptSourceType,
      hardReceiptNumber,
      receiptBookNumber,
      hardReceiptPhotoUrl,
      duplicateHardReceiptWarning,
      systemCollectionReceiptNumber: systemScNumber,
      submittedFromAlternatePhone: Boolean(b.submittedFromAlternatePhone),
      payerName: b.payerName ? String(b.payerName).trim() : undefined,
      payerPhone: b.payerPhone ? String(b.payerPhone).trim() : undefined,
      previousOutstandingSnapshot: prevBal,
      verificationDueAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      timestamp: now,
      status: 'PENDING_APPROVAL',
      verificationStatus: mode === 'CASH' ? 'PENDING_CLOSING' : 'UNDER_VERIFICATION',
      notes: scEntry.remarks || `Salesman collection (${provisionalReceiptNumber})`,
    };
    state.payments.unshift(pay);
    state.paymentVerificationHistory.unshift({
      id: `pvh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      paymentId: pay.id,
      receiptNumber: provisionalReceiptNumber,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      previousStatus: 'NONE',
      newStatus: pay.verificationStatus || 'PENDING_CLOSING',
      action: 'SUBMITTED',
      allocatedInvoices,
      remarks: `Salesman Cash/Mode Entry (${receiptSourceType})${duplicateHardReceiptWarning ? ' [DUPLICATE HARD RECEIPT WARNING]' : ''}`,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: now,
    });

    if (duplicateHardReceiptWarning) {
      pushAlert(state, {
        alertType: 'PAYMENT_DISPUTE',
        title: `Duplicate Hard Copy Receipt Warning: ${hardReceiptNumber}`,
        description: `${targetSalesman.name} reused Hard Receipt #${hardReceiptNumber} for ${retailer.shopName} (₹${amount}).`,
        severity: 'HIGH',
        relatedId: pay.id,
        relatedRetailerId: retailer.id,
      });
    }

    pushNotif(state, {
      title: `Salesman Collection Logged (${pay.verificationStatus}): ${provisionalReceiptNumber}`,
      message: `${targetSalesman.name} collected ₹${amount} (${mode}) from ${retailer.shopName}. Pending ${mode === 'CASH' ? 'Daily Cash Closing Verification' : 'Bank Verification'}.`,
      hindiMessage: `${targetSalesman.name} ने ${retailer.shopName} से ₹${amount} (${mode}) प्राप्त किए (${mode === 'CASH' ? 'Daily Closing सत्यापन लंबित' : 'बैंक सत्यापन लंबित'})।`,
      type: 'PAYMENT',
      targetRole: 'BILLER',
      relatedId: scEntry.id,
    });
    if (targetSalesman.role === 'SALESMAN') {
      recordEmployeeActivity(state, {
        employeeId: targetSalesman.id,
        employeeCode: targetSalesman.employeeId,
        employeeName: targetSalesman.name,
        employeeRole: 'SALESMAN',
        activityType: b.isOutstanding || b.collectionType === 'OUTSTANDING' ? 'OUTSTANDING_COLLECTION' : 'PAYMENT_COLLECTED',
        lat: targetSalesman.currentLocation?.lat,
        lng: targetSalesman.currentLocation?.lng,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        shopName: retailer.shopName,
        village: retailer.village,
        beatId: retailer.beatId,
        orderId: scEntry.orderId,
        collectionAmount: amount,
        paymentMode: mode,
        status: pay.status,
        remarks: `${provisionalReceiptNumber} · ₹${amount} (${mode})`,
        timestamp: now,
      });
    }
    pushAudit(
      state,
      actor,
      'SALESMAN_COLLECTION',
      `Salesman Collection ${provisionalReceiptNumber}`,
      `${targetSalesman.name} · ${retailer.shopName} (${retailer.village}) · ${mode} · ₹${amount}${utrRef ? ` · UTR: ${utrRef}` : ''}`,
      { amount, relatedId: scEntry.id }
    );
    saveState(state);
    res.status(201).json({ entry: scEntry, payment: pay, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.all('/api/salesman/collections/:id', requireAuth, (req, res) => {
    if (['DELETE', 'PUT', 'PATCH'].includes(req.method)) {
      res.status(403).json({
        error: 'Salesman Collection रिकॉर्ड लॉक (Immutable) हैं — इन्हें डिलीट या सीधे एडिट नहीं किया जा सकता। बदलाव हेतु Correction Request भेजें।',
      });
      return;
    }
    res.status(405).json({ error: 'Method not allowed.' });
  });

  // Delivery Boy Standalone / Order-linked Payment Collection Entry
  app.post('/api/delivery/collections', requireAuth, requireRoles('DELIVERY_BOY', 'BILLER', 'ADMIN'), requireMenuAccess({ DELIVERY_BOY: 'DB_COLLECTION', BILLER: 'BL_COLLECTION', ADMIN: 'AD_FINANCE' }, undefined, 'ADD'), (req: AuthedRequest, res) => {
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
      res.status(400).json({ error: 'Collected Amount ₹0 से अधिक होना अनिवार्य है।' });
      return;
    }
    const mode = (b.mode || 'CASH') as PaymentMode;
    const utrRef = b.utrRef ? String(b.utrRef).trim() : b.upiTxnId ? String(b.upiTxnId).trim() : undefined;
    const isDigital = ['UPI', 'GPAY', 'PHONEPE', 'PAYTM', 'BANK_TRANSFER'].includes(mode);
    if (isDigital && !utrRef) {
      res.status(400).json({ error: `${mode} भुगतान के लिए UTR / Transaction Reference अनिवार्य है।` });
      return;
    }
    if (utrRef && isUtrDuplicate(state, utrRef)) {
      res.status(409).json({ error: `Duplicate UTR / Transaction Reference (${utrRef}) अस्वीकृत — यह UTR पहले से दर्ज है।` });
      return;
    }
    if (mode === 'CHEQUE' && (!String(b.chequeNumber || '').trim() || !String(b.chequeBank || '').trim() || !String(b.chequeDate || '').trim())) {
      res.status(400).json({ error: 'Cheque के लिए Cheque Number, Bank Name और Cheque Date अनिवार्य हैं।' });
      return;
    }

    const now = new Date().toISOString();
    const receiptNumber = `DC-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
    const colEntry: DeliveryCollectionEntry = {
      id: `dcol-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      receiptNumber,
      orderId: order?.id,
      orderNumber: order?.orderNumber || (b.orderNumber ? String(b.orderNumber) : undefined),
      busyInvoiceNumber: order?.busyInvoiceNumber || (b.invoiceNumber ? String(b.invoiceNumber) : undefined),
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      village: retailer.village,
      deliveryBoyId: actor.role === 'DELIVERY_BOY' ? actor.id : String(b.deliveryBoyId || order?.deliveryBoyId || actor.id),
      deliveryBoyEmployeeId: actor.role === 'DELIVERY_BOY' ? actor.employeeId : undefined,
      deliveryBoyName:
        actor.role === 'DELIVERY_BOY'
          ? actor.name
          : state.users.find((u) => u.id === String(b.deliveryBoyId || order?.deliveryBoyId))?.name || actor.name,
      instructionType: order?.collectionInstruction || 'COLLECT_AS_PER_INSTRUCTION',
      amountCollected: amount,
      method: mode,
      utrRef: utrRef || (b.chequeNumber ? String(b.chequeNumber).trim() : undefined),
      chequeNumber: b.chequeNumber ? String(b.chequeNumber).trim() : undefined,
      chequeBank: b.chequeBank ? String(b.chequeBank).trim() : undefined,
      chequeDate: b.chequeDate ? String(b.chequeDate).trim() : undefined,
      chequeStatus: mode === 'CHEQUE' ? 'PENDING' : undefined,
      receiptPhotoUrl: b.proofUrl ? String(b.proofUrl) : undefined,
      notes: b.remarks ? String(b.remarks).trim() : undefined,
      verificationStatus: 'PENDING_VERIFICATION',
      handoverStatus: mode === 'CASH' ? 'PENDING' : undefined,
      busyReconciled: false,
      immutable: true,
      collectedAt: now,
    };
    state.deliveryCollectionEntries.unshift(colEntry);

    const pay: PaymentCollection = {
      id: `pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      retailerId: retailer.id,
      retailerName: retailer.shopName,
      village: retailer.village,
      orderId: order?.id,
      invoiceNumber: colEntry.busyInvoiceNumber,
      paymentDate: now.slice(0, 10),
      amount,
      mode,
      collectedByRole: 'DELIVERY_BOY',
      collectorId: colEntry.deliveryBoyId,
      collectorName: colEntry.deliveryBoyName,
      upiTxnId: utrRef,
      chequeNumber: colEntry.chequeNumber,
      chequeBank: colEntry.chequeBank,
      chequeDate: colEntry.chequeDate,
      screenshotUrl: colEntry.receiptPhotoUrl,
      receiptNumber,
      timestamp: now,
      status: 'PENDING_APPROVAL',
      verificationStatus: mode === 'CASH' ? 'PENDING_CLOSING' : 'PENDING_VERIFICATION',
      notes:
        mode === 'CASH'
          ? `${colEntry.notes || `Cash collection (${receiptNumber})`} — Pending Biller Physical Handover`
          : colEntry.notes || `Delivery collection (${receiptNumber})`,
    };
    state.payments.unshift(pay);
    // HARD PROHIBITION #2: Delivery Boy Cash & unverified UTR collections stay PENDING until physical handover / Biller verification! Never decrement retailer.currentDue here.
    const dBoyForAct = state.users.find((u) => u.id === colEntry.deliveryBoyId);
    if (dBoyForAct && dBoyForAct.role === 'DELIVERY_BOY') {
      recordEmployeeActivity(state, {
        employeeId: dBoyForAct.id,
        employeeCode: dBoyForAct.employeeId,
        employeeName: dBoyForAct.name,
        employeeRole: 'DELIVERY_BOY',
        activityType: 'PAYMENT_COLLECTED',
        lat: dBoyForAct.currentLocation?.lat,
        lng: dBoyForAct.currentLocation?.lng,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        shopName: retailer.shopName,
        village: retailer.village,
        orderId: order?.id,
        orderNumber: order?.orderNumber,
        collectionAmount: amount,
        paymentMode: mode,
        status: pay.status,
        remarks: `${receiptNumber} · ₹${amount} (${mode})`,
        timestamp: now,
      });
    }
    pushAudit(
      state,
      actor,
      'DELIVERY_COLLECTION',
      `Delivery Collection ${receiptNumber}`,
      `${colEntry.deliveryBoyName} · ${retailer.shopName} · ${mode} · ₹${amount}`,
      { amount, relatedId: colEntry.id }
    );
    saveState(state);
    res.status(201).json({ entry: colEntry, payment: pay, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Verify / Reject / Clear Cheque / Bounce Cheque on Collection Entry
  app.post('/api/collections/:sourceType/:id/verify', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'verifyCollections');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const sourceType = String(req.params.sourceType).toUpperCase();
    const id = req.params.id;
    const action = String(req.body?.action || 'VERIFY').toUpperCase() as
      | 'VERIFY'
      | 'REJECT'
      | 'CLEAR_CHEQUE'
      | 'BOUNCE_CHEQUE';
    const note = req.body?.note ? String(req.body.note).trim() : undefined;
    const now = new Date().toISOString();

    let foundReceipt: string | undefined;
    let foundAmount = 0;
    let foundRetailerId = '';

    if (sourceType === 'SALESMAN') {
      const sc = state.salesmanCollectionEntries.find((x) => x.id === id);
      if (!sc) {
        res.status(404).json({ error: 'Salesman collection entry not found.' });
        return;
      }
      if (sc.verificationStatus === 'REVERSED') {
        res.status(400).json({ error: 'Reversed collection entry cannot be modified.' });
        return;
      }
      foundReceipt = sc.receiptNumber;
      foundAmount = sc.amount;
      foundRetailerId = sc.retailerId;
      if (action === 'VERIFY' || action === 'CLEAR_CHEQUE') {
        sc.verificationStatus = 'VERIFIED';
        if (sc.mode === 'CHEQUE') sc.chequeStatus = 'CLEARED';
      } else if (action === 'REJECT' || action === 'BOUNCE_CHEQUE') {
        sc.verificationStatus = 'REJECTED';
        if (sc.mode === 'CHEQUE') sc.chequeStatus = 'BOUNCED';
      }
      sc.verifiedById = actor.id;
      sc.verifiedByName = actor.name;
      sc.verifiedAt = now;
      sc.verificationNote = note;
    } else if (sourceType === 'DELIVERY') {
      const dc = state.deliveryCollectionEntries.find((x) => x.id === id);
      if (!dc) {
        res.status(404).json({ error: 'Delivery collection entry not found.' });
        return;
      }
      if (dc.verificationStatus === 'REVERSED') {
        res.status(400).json({ error: 'Reversed collection entry cannot be modified.' });
        return;
      }
      foundReceipt = dc.receiptNumber;
      foundAmount = dc.amountCollected;
      foundRetailerId = dc.retailerId;
      if (action === 'VERIFY' || action === 'CLEAR_CHEQUE') {
        dc.verificationStatus = 'VERIFIED';
        if (dc.method === 'CHEQUE') dc.chequeStatus = 'CLEARED';
      } else if (action === 'REJECT' || action === 'BOUNCE_CHEQUE') {
        dc.verificationStatus = 'REJECTED';
        if (dc.method === 'CHEQUE') dc.chequeStatus = 'BOUNCED';
      }
      dc.verifiedById = actor.id;
      dc.verifiedByName = actor.name;
      dc.verifiedAt = now;
      dc.verificationNote = note;
    } else {
      res.status(400).json({ error: 'Invalid collection sourceType (use SALESMAN or DELIVERY).' });
      return;
    }

    // Sync corresponding PaymentCollection row if present
    const linkedPay = foundReceipt ? state.payments.find((p) => p.receiptNumber === foundReceipt) : undefined;
    if (linkedPay) {
      const prevStatus = linkedPay.status;
      if (action === 'VERIFY' || action === 'CLEAR_CHEQUE') {
        linkedPay.status = 'VERIFIED';
        if (prevStatus !== 'VERIFIED') {
          const ret = state.retailers.find((r) => r.id === foundRetailerId);
          if (ret) ret.currentDue = Math.max(0, Number((ret.currentDue - foundAmount).toFixed(2)));
        }
      } else if (action === 'REJECT' || action === 'BOUNCE_CHEQUE') {
        linkedPay.status = 'REJECTED';
        if (prevStatus === 'VERIFIED') {
          const ret = state.retailers.find((r) => r.id === foundRetailerId);
          if (ret) ret.currentDue = Number((ret.currentDue + foundAmount).toFixed(2));
        }
      }
    }

    pushAudit(
      state,
      actor,
      'ADMIN_APPROVAL',
      `Collection ${action}: ${foundReceipt || id}`,
      `${note || action} · ₹${foundAmount}`,
      { amount: foundAmount, relatedId: id }
    );
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Admin Only: Reverse Collection Entry (Never silent delete; keeps immutable row & adjusts due)
  app.post('/api/collections/:sourceType/:id/reverse', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const reason = String(req.body?.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'Collection Reversal के लिए Mandatory Reason दर्ज करना आवश्यक है।' });
      return;
    }
    const sourceType = String(req.params.sourceType).toUpperCase();
    const id = req.params.id;
    const now = new Date().toISOString();
    let receiptNumber: string | undefined;
    let amount = 0;
    let retailerId = '';

    if (sourceType === 'SALESMAN') {
      const sc = state.salesmanCollectionEntries.find((x) => x.id === id);
      if (!sc) {
        res.status(404).json({ error: 'Salesman collection entry not found.' });
        return;
      }
      if (sc.verificationStatus === 'REVERSED') {
        res.status(400).json({ error: 'Already reversed.' });
        return;
      }
      sc.verificationStatus = 'REVERSED';
      sc.reversedReason = reason;
      sc.verifiedById = actor.id;
      sc.verifiedByName = actor.name;
      sc.verifiedAt = now;
      receiptNumber = sc.receiptNumber;
      amount = sc.amount;
      retailerId = sc.retailerId;
    } else if (sourceType === 'DELIVERY') {
      const dc = state.deliveryCollectionEntries.find((x) => x.id === id);
      if (!dc) {
        res.status(404).json({ error: 'Delivery collection entry not found.' });
        return;
      }
      if (dc.verificationStatus === 'REVERSED') {
        res.status(400).json({ error: 'Already reversed.' });
        return;
      }
      dc.verificationStatus = 'REVERSED';
      dc.reversedReason = reason;
      dc.verifiedById = actor.id;
      dc.verifiedByName = actor.name;
      dc.verifiedAt = now;
      receiptNumber = dc.receiptNumber;
      amount = dc.amountCollected;
      retailerId = dc.retailerId;
    } else {
      res.status(400).json({ error: 'Invalid sourceType.' });
      return;
    }

    const linkedPay = receiptNumber ? state.payments.find((p) => p.receiptNumber === receiptNumber) : undefined;
    if (linkedPay && linkedPay.status === 'VERIFIED') {
      linkedPay.status = 'REVERSED';
      linkedPay.reversedReason = reason;
      const ret = state.retailers.find((r) => r.id === retailerId);
      if (ret) ret.currentDue = Number((ret.currentDue + amount).toFixed(2));
    } else if (linkedPay) {
      linkedPay.status = 'REVERSED';
      linkedPay.reversedReason = reason;
    }

    pushAudit(
      state,
      actor,
      'PAYMENT_REVERSAL',
      `Collection Reversed ${receiptNumber || id}`,
      reason,
      { amount, relatedId: id }
    );
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Collection Correction Request & Resolution
  app.post('/api/collections/:sourceType/:id/correction-request', requireAuth, requireRoles('SALESMAN', 'DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const sourceType = String(req.params.sourceType).toUpperCase() as 'SALESMAN' | 'DELIVERY' | 'PAYMENT';
    const id = req.params.id;
    const b = req.body || {};
    const fieldName = String(b.fieldName || 'amount');
    const newValue = String(b.newValue || '').trim();
    const reason = String(b.reason || '').trim();
    if (!newValue || !reason) {
      res.status(400).json({ error: 'Correction के लिए नया मान और स्पष्ट कारण (Mandatory Reason) दोनों अनिवार्य हैं।' });
      return;
    }

    let receiptNumber: string | undefined;
    let originalValue = '';
    if (sourceType === 'SALESMAN') {
      const sc = state.salesmanCollectionEntries.find((x) => x.id === id);
      if (!sc) {
        res.status(404).json({ error: 'Salesman collection entry not found.' });
        return;
      }
      receiptNumber = sc.receiptNumber;
      originalValue = String((sc as unknown as Record<string, unknown>)[fieldName] ?? sc.amount);
    } else if (sourceType === 'DELIVERY') {
      const dc = state.deliveryCollectionEntries.find((x) => x.id === id);
      if (!dc) {
        res.status(404).json({ error: 'Delivery collection entry not found.' });
        return;
      }
      receiptNumber = dc.receiptNumber;
      originalValue = String((dc as unknown as Record<string, unknown>)[fieldName] ?? dc.amountCollected);
    } else {
      const p = state.payments.find((x) => x.id === id);
      if (!p) {
        res.status(404).json({ error: 'Payment record not found.' });
        return;
      }
      receiptNumber = p.receiptNumber;
      originalValue = String((p as unknown as Record<string, unknown>)[fieldName] ?? p.amount);
    }

    const reqEntry: CollectionCorrectionRequest = {
      id: `ccreq-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      sourceType,
      collectionEntryId: id,
      receiptNumber,
      requestedById: actor.id,
      requestedByName: actor.name,
      requestedByRole: actor.role,
      fieldName,
      originalValue,
      newValue,
      reason,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };
    state.collectionCorrectionRequests.unshift(reqEntry);
    pushAudit(
      state,
      actor,
      'COLLECTION_CORRECTION',
      `Correction Requested: ${receiptNumber || id}`,
      `${fieldName}: ${originalValue} → ${newValue} (${reason})`,
      { oldValue: originalValue, newValue, relatedId: reqEntry.id }
    );
    saveState(state);
    res.status(201).json({ request: reqEntry, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/collection-corrections/:id/resolve', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const rec = state.collectionCorrectionRequests.find((r) => r.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Correction request not found.' });
      return;
    }
    if (rec.status !== 'PENDING') {
      res.status(400).json({ error: `Request already ${rec.status}.` });
      return;
    }
    const action = req.body?.action === 'REJECT' ? 'REJECT' : 'APPROVE';
    const note = req.body?.reviewNote ? String(req.body.reviewNote).trim() : undefined;
    const now = new Date().toISOString();
    rec.status = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    rec.reviewedById = actor.id;
    rec.reviewedByName = actor.name;
    rec.reviewNote = note;
    rec.reviewedAt = now;

    if (action === 'APPROVE') {
      if (rec.sourceType === 'SALESMAN') {
        const sc = state.salesmanCollectionEntries.find((x) => x.id === rec.collectionEntryId);
        if (sc) {
          if (rec.fieldName === 'amount') {
            const newAmt = Number(rec.newValue);
            if (Number.isFinite(newAmt) && newAmt > 0) {
              const linked = sc.receiptNumber ? state.payments.find((p) => p.receiptNumber === sc.receiptNumber) : undefined;
              if (linked && linked.status === 'VERIFIED') {
                const ret = state.retailers.find((r) => r.id === sc.retailerId);
                if (ret) ret.currentDue = Math.max(0, Number((ret.currentDue + sc.amount - newAmt).toFixed(2)));
                linked.amount = newAmt;
              }
              sc.amount = newAmt;
            }
          } else if (rec.fieldName === 'mode') {
            sc.mode = rec.newValue as PaymentMode;
            sc.handoverStatus = sc.mode === 'CASH' ? 'PENDING' : undefined;
          } else if (rec.fieldName === 'utrRef') {
            sc.utrRef = rec.newValue;
          } else if (rec.fieldName === 'invoiceNumber') {
            sc.invoiceNumber = rec.newValue;
          } else if (rec.fieldName === 'remarks') {
            sc.remarks = rec.newValue;
          }
        }
      } else if (rec.sourceType === 'DELIVERY') {
        const dc = state.deliveryCollectionEntries.find((x) => x.id === rec.collectionEntryId);
        if (dc) {
          if (rec.fieldName === 'amount' || rec.fieldName === 'amountCollected') {
            const newAmt = Number(rec.newValue);
            if (Number.isFinite(newAmt) && newAmt > 0) {
              const linked = dc.receiptNumber ? state.payments.find((p) => p.receiptNumber === dc.receiptNumber) : undefined;
              if (linked && linked.status === 'VERIFIED') {
                const ret = state.retailers.find((r) => r.id === dc.retailerId);
                if (ret) ret.currentDue = Math.max(0, Number((ret.currentDue + dc.amountCollected - newAmt).toFixed(2)));
                linked.amount = newAmt;
              }
              dc.amountCollected = newAmt;
            }
          } else if (rec.fieldName === 'utrRef') {
            dc.utrRef = rec.newValue;
          } else if (rec.fieldName === 'notes' || rec.fieldName === 'remarks') {
            dc.notes = rec.newValue;
          }
        }
      }
    }

    pushAudit(
      state,
      actor,
      'COLLECTION_CORRECTION',
      `Correction ${rec.status}: ${rec.receiptNumber || rec.collectionEntryId}`,
      `${rec.fieldName}: ${rec.originalValue} → ${rec.newValue}${note ? ` (${note})` : ''}`,
      { oldValue: rec.originalValue, newValue: rec.newValue, relatedId: rec.id }
    );
    saveState(state);
    res.json({ request: rec, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Multi-Invoice Payment Allocation (Restricted to Authorized Biller / Admin)
  app.post('/api/collections/:sourceType/:id/allocate', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'allocatePayments');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const sourceType = String(req.params.sourceType).toUpperCase();
    const id = req.params.id;
    const rawAllocations = Array.isArray(req.body?.allocations) ? req.body.allocations : [];
    const cleaned = rawAllocations
      .map((a: { orderId?: string; invoiceNumber?: string; amount?: number }) => ({
        orderId: String(a.orderId || ''),
        invoiceNumber: String(a.invoiceNumber || ''),
        amount: Number(a.amount || 0),
      }))
      .filter((a: { invoiceNumber: string; amount: number }) => a.invoiceNumber && a.amount > 0);
    if (cleaned.length === 0) {
      res.status(400).json({ error: 'कम से कम एक Invoice Allocation राशि दर्ज करें।' });
      return;
    }
    const totalAlloc = cleaned.reduce((s: number, a: { amount: number }) => s + a.amount, 0);

    let receiptNumber: string | undefined;
    if (sourceType === 'SALESMAN') {
      const sc = state.salesmanCollectionEntries.find((x) => x.id === id);
      if (!sc) {
        res.status(404).json({ error: 'Salesman collection entry not found.' });
        return;
      }
      if (totalAlloc > sc.amount + 0.01) {
        res.status(400).json({ error: `कुल Allocation (₹${totalAlloc}) Collection राशि (₹${sc.amount}) से अधिक नहीं हो सकता।` });
        return;
      }
      sc.allocatedInvoices = cleaned;
      sc.invoiceNumber = cleaned.map((c: { invoiceNumber: string }) => c.invoiceNumber).join(', ');
      receiptNumber = sc.receiptNumber;
    } else if (sourceType === 'DELIVERY') {
      const dc = state.deliveryCollectionEntries.find((x) => x.id === id);
      if (!dc) {
        res.status(404).json({ error: 'Delivery collection entry not found.' });
        return;
      }
      if (totalAlloc > dc.amountCollected + 0.01) {
        res.status(400).json({ error: `कुल Allocation (₹${totalAlloc}) Collection राशि (₹${dc.amountCollected}) से अधिक नहीं हो सकता।` });
        return;
      }
      dc.allocatedInvoices = cleaned;
      dc.busyInvoiceNumber = cleaned.map((c: { invoiceNumber: string }) => c.invoiceNumber).join(', ');
      receiptNumber = dc.receiptNumber;
    } else if (sourceType === 'PAYMENT') {
      const pay = state.payments.find((x) => x.id === id);
      if (!pay) {
        res.status(404).json({ error: 'Payment not found.' });
        return;
      }
      if (totalAlloc > pay.amount + 0.01) {
        res.status(400).json({ error: `कुल Allocation (₹${totalAlloc}) Payment राशि (₹${pay.amount}) से अधिक नहीं हो सकता।` });
        return;
      }
      pay.allocatedInvoices = cleaned;
      pay.invoiceNumber = cleaned.map((c: { invoiceNumber: string }) => c.invoiceNumber).join(', ');
      receiptNumber = pay.receiptNumber;
    } else {
      res.status(400).json({ error: 'Invalid sourceType.' });
      return;
    }

    pushAudit(
      state,
      actor,
      'PAYMENT_ALLOCATION',
      `Multi-Invoice Allocated: ${receiptNumber || id}`,
      cleaned.map((c: { invoiceNumber: string; amount: number }) => `${c.invoiceNumber}: ₹${c.amount}`).join(' | '),
      { amount: totalAlloc, relatedId: id }
    );
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Cash Handover Submission (Cash ONLY — Digital payments excluded!)
  app.post('/api/cash-handovers', requireAuth, requireRoles('SALESMAN', 'DELIVERY_BOY', 'ADMIN', 'BILLER'), requireMenuAccess({ SALESMAN: 'SM_COLLECTION', DELIVERY_BOY: 'DB_HANDOVER', BILLER: 'BL_COLLECTION', ADMIN: 'AD_FINANCE' }, undefined, 'SUBMIT'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const roleScope: 'SALESMAN' | 'DELIVERY_BOY' =
      actor.role === 'DELIVERY_BOY' || b.employeeRole === 'DELIVERY_BOY' ? 'DELIVERY_BOY' : 'SALESMAN';
    const targetEmpId =
      actor.role === 'SALESMAN' || actor.role === 'DELIVERY_BOY'
        ? actor.id
        : String(b.employeeId || '');
    const targetEmp = state.users.find((u) => u.id === targetEmpId);
    if (!targetEmp) {
      res.status(404).json({ error: 'Target employee not found.' });
      return;
    }
    const ids = Array.isArray(b.collectionEntryIds) ? b.collectionEntryIds.map(String) : [];
    const submittedCashAmount = Number(b.submittedCashAmount || 0);
    if (submittedCashAmount <= 0 && ids.length === 0) {
      res.status(400).json({ error: 'Cash Handover के लिए नकद एंट्री या मान्य Cash Amount अनिवार्य है।' });
      return;
    }

    let expectedCash = 0;
    const validIds: string[] = [];
    if (roleScope === 'SALESMAN') {
      const targetEntries =
        ids.length > 0
          ? state.salesmanCollectionEntries.filter((e) => ids.includes(e.id) && e.salesmanId === targetEmp.id)
          : state.salesmanCollectionEntries.filter(
              (e) =>
                e.salesmanId === targetEmp.id &&
                e.mode === 'CASH' &&
                e.verificationStatus !== 'REVERSED' &&
                e.verificationStatus !== 'REJECTED' &&
                (!e.handoverStatus || e.handoverStatus === 'PENDING')
            );
      const nonCash = targetEntries.find((e) => e.mode !== 'CASH');
      if (nonCash) {
        res.status(400).json({
          error: `केवल CASH कलेक्शन का ही Cash Handover किया जा सकता है। (${nonCash.receiptNumber} ${nonCash.mode} में है)`,
        });
        return;
      }
      expectedCash = targetEntries.reduce((s, e) => s + e.amount, 0);
      targetEntries.forEach((e) => validIds.push(e.id));
    } else {
      const targetEntries =
        ids.length > 0
          ? state.deliveryCollectionEntries.filter((e) => ids.includes(e.id) && e.deliveryBoyId === targetEmp.id)
          : state.deliveryCollectionEntries.filter(
              (e) =>
                e.deliveryBoyId === targetEmp.id &&
                e.method === 'CASH' &&
                e.verificationStatus !== 'REVERSED' &&
                e.verificationStatus !== 'REJECTED' &&
                (!e.handoverStatus || e.handoverStatus === 'PENDING')
            );
      const nonCash = targetEntries.find((e) => e.method !== 'CASH');
      if (nonCash) {
        res.status(400).json({
          error: `केवल CASH कलेक्शन का ही Cash Handover किया जा सकता है। (${nonCash.method} डिजिटल पेमेंट में शामिल है)`,
        });
        return;
      }
      expectedCash = targetEntries.reduce((s, e) => s + e.amountCollected, 0);
      targetEntries.forEach((e) => validIds.push(e.id));
    }

    if (validIds.length === 0) {
      res.status(400).json({ error: 'Handover करने के लिए कोई लंबित (Pending) Cash Collection एंट्री नहीं मिली।' });
      return;
    }

    const now = new Date().toISOString();
    const handoverNumber = `HO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const record: CashHandoverRecord = {
      id: `ho-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      handoverNumber,
      employeeId: targetEmp.id,
      employeeCode: targetEmp.employeeId,
      employeeName: targetEmp.name,
      employeeRole: roleScope,
      date: b.handoverDate ? String(b.handoverDate) : now.slice(0, 10),
      handoverDate: b.handoverDate ? String(b.handoverDate) : now.slice(0, 10),
      collectionEntryIds: validIds,
      expectedCashAmount: Number(expectedCash.toFixed(2)),
      submittedCashAmount: Number((submittedCashAmount || expectedCash).toFixed(2)),
      discrepancyAmount: 0,
      remarks: b.remarks ? String(b.remarks).trim() : undefined,
      status: 'SUBMITTED',
      submittedAt: now,
    };
    state.cashHandoverRecords.unshift(record);

    if (roleScope === 'SALESMAN') {
      state.salesmanCollectionEntries.forEach((sc) => {
        if (validIds.includes(sc.id)) {
          sc.handoverStatus = 'SUBMITTED';
          sc.handoverId = record.id;
        }
      });
    } else {
      state.deliveryCollectionEntries.forEach((dc) => {
        if (validIds.includes(dc.id)) {
          dc.handoverStatus = 'SUBMITTED';
          dc.handoverId = record.id;
        }
      });
    }

    pushAudit(
      state,
      actor,
      'CASH_HANDOVER',
      `Cash Handover Submitted: ${handoverNumber}`,
      `${targetEmp.name} (${roleScope}) · Expected ₹${record.expectedCashAmount} · Submitted ₹${record.submittedCashAmount}`,
      { amount: record.submittedCashAmount, relatedId: record.id }
    );
    saveState(state);
    res.status(201).json({ handover: record, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/cash-handovers/:id/verify', requireAuth, requireRoles('ADMIN', 'BILLER'), requireMenuAccess({ BILLER: 'BL_COLLECTION', ADMIN: 'AD_FINANCE' }, undefined, 'VERIFY'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'verifyCollections');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const ho = state.cashHandoverRecords.find((h) => h.id === req.params.id);
    if (!ho) {
      res.status(404).json({ error: 'Cash handover record not found.' });
      return;
    }
    const b = req.body || {};
    const receivedCashAmount = Number(b.receivedCashAmount ?? ho.submittedCashAmount);
    if (!Number.isFinite(receivedCashAmount) || receivedCashAmount < 0) {
      res.status(400).json({ error: 'Valid Received Cash Amount is required.' });
      return;
    }
    const discrepancy = Number((ho.expectedCashAmount - receivedCashAmount).toFixed(2));
    const discrepancyReason = b.discrepancyReason ? String(b.discrepancyReason).trim() : undefined;
    if (Math.abs(discrepancy) > 0.01 && !discrepancyReason && !b.status) {
      res.status(400).json({
        error: `Cash अंतर (₹${discrepancy}) पाए जाने पर Discrepancy Reason दर्ज करना अनिवार्य है।`,
      });
      return;
    }

    const now = new Date().toISOString();
    ho.receivedCashAmount = receivedCashAmount;
    ho.discrepancyAmount = discrepancy;
    if (discrepancyReason) ho.discrepancyReason = discrepancyReason;
    ho.receivedById = actor.id;
    ho.receivedByName = actor.name;
    ho.receivedAt = now;

    const requestedStatus = b.status as CashHandoverRecord['status'] | undefined;
    const nextStatus: CashHandoverRecord['status'] =
      requestedStatus ||
      (Math.abs(discrepancy) > 0.01 ? 'DIFFERENCE_FOUND' : 'VERIFIED');
    ho.status = nextStatus;
    if (nextStatus === 'VERIFIED' || nextStatus === 'CLOSED') {
      ho.verifiedById = actor.id;
      ho.verifiedByName = actor.name;
      ho.verifiedAt = now;
    }

    if (ho.employeeRole === 'SALESMAN') {
      const verifiedRetailerIds = new Set<string>();
      state.salesmanCollectionEntries.forEach((sc) => {
        if (ho.collectionEntryIds.includes(sc.id)) {
          sc.handoverStatus = nextStatus;
          if (nextStatus === 'VERIFIED' || nextStatus === 'CLOSED') {
            sc.verificationStatus = 'VERIFIED';
            sc.verifiedById = actor.id;
            sc.verifiedByName = actor.name;
            sc.verifiedAt = now;
            const linkedPay = state.payments.find(
              (p) =>
                p.receiptNumber === sc.receiptNumber ||
                (sc.systemCollectionReceiptNumber && p.systemCollectionReceiptNumber === sc.systemCollectionReceiptNumber)
            );
            if (linkedPay && linkedPay.status !== 'VERIFIED') {
              const prevBal = calculateShopkeeperOutstanding(state, linkedPay.retailerId).currentOutstanding;
              if (linkedPay.previousOutstandingSnapshot === undefined) linkedPay.previousOutstandingSnapshot = prevBal;
              const officialRcpt = nextFinancialYearReceiptNumber('MI/RCPT');
              linkedPay.receiptNumber = officialRcpt;
              sc.receiptNumber = officialRcpt;
              linkedPay.status = 'VERIFIED';
              linkedPay.verificationStatus = 'VERIFIED';
              linkedPay.verifiedById = actor.id;
              linkedPay.verifiedByName = actor.name;
              linkedPay.verifiedAt = now;
              verifiedRetailerIds.add(linkedPay.retailerId);
            }
          }
        }
      });
      verifiedRetailerIds.forEach((rid) => {
        const rem = syncRetailerOutstandingFromLedger(state, rid);
        state.payments.forEach((p) => {
          if (p.retailerId === rid && p.verifiedAt === now) {
            p.remainingOutstandingSnapshot = rem;
            pushNotif(state, {
              title: `Payment Verified ${p.receiptNumber}`,
              message: `Your cash payment of ₹${p.amount} has been verified after closing (${p.receiptNumber}). Balance: ₹${rem}.`,
              hindiMessage: `आपका ₹${p.amount} नकद भुगतान क्लोजिंग सत्यापन के बाद स्वीकृत हो गया (रसीद: ${p.receiptNumber})।`,
              type: 'PAYMENT',
              targetRole: 'RETAILER',
              targetUserId: state.users.find((u) => u.retailerId === rid)?.id,
              relatedId: p.id,
            });
          }
        });
      });
    } else {
      const verifiedRetailerIds = new Set<string>();
      state.deliveryCollectionEntries.forEach((dc) => {
        if (ho.collectionEntryIds.includes(dc.id)) {
          dc.handoverStatus = nextStatus;
          if (nextStatus === 'VERIFIED' || nextStatus === 'CLOSED') {
            dc.verificationStatus = 'VERIFIED';
            dc.verifiedById = actor.id;
            dc.verifiedByName = actor.name;
            dc.verifiedAt = now;
            const linkedPay = state.payments.find(
              (p) =>
                p.receiptNumber === dc.receiptNumber &&
                p.retailerId === dc.retailerId &&
                p.status !== 'VERIFIED'
            );
            if (linkedPay) {
              const prevBal = calculateShopkeeperOutstanding(state, linkedPay.retailerId).currentOutstanding;
              if (linkedPay.previousOutstandingSnapshot === undefined) linkedPay.previousOutstandingSnapshot = prevBal;
              linkedPay.status = 'VERIFIED';
              linkedPay.verificationStatus = 'VERIFIED';
              linkedPay.verifiedById = actor.id;
              linkedPay.verifiedByName = actor.name;
              linkedPay.verifiedAt = now;
              verifiedRetailerIds.add(linkedPay.retailerId);
            }
          }
        }
      });
      verifiedRetailerIds.forEach((rid) => {
        const rem = syncRetailerOutstandingFromLedger(state, rid);
        state.payments.forEach((p) => {
          if (p.retailerId === rid && p.verifiedAt === now) {
            p.remainingOutstandingSnapshot = rem;
          }
        });
      });
    }

    pushAudit(
      state,
      actor,
      'CASH_HANDOVER',
      `Cash Handover ${nextStatus}: ${ho.handoverNumber}`,
      `${ho.employeeName} · Received ₹${receivedCashAmount} / Expected ₹${ho.expectedCashAmount}${discrepancyReason ? ` · Note: ${discrepancyReason}` : ''}`,
      { amount: receivedCashAmount, relatedId: ho.id }
    );
    saveState(state);
    res.json({ handover: ho, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // BUSY Voucher Reconciliation (Strictly requires verified collection!)
  app.post('/api/busy-reconciliation', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const sourceType = String(b.sourceType || '').toUpperCase() as 'SALESMAN' | 'DELIVERY' | 'PAYMENT';
    const collectionEntryId = String(b.collectionEntryId || '').trim();
    const busyVoucherNumber = String(b.busyVoucherNumber || '').trim();
    const busyEntryDate = String(b.busyEntryDate || new Date().toISOString().slice(0, 10)).trim();
    if (!collectionEntryId || !busyVoucherNumber) {
      res.status(400).json({ error: 'Collection ID और BUSY Receipt / Voucher Number अनिवार्य हैं।' });
      return;
    }

    let receiptNumber = '';
    let retailerId = '';
    let retailerName = '';
    let amount = 0;

    if (sourceType === 'SALESMAN') {
      const sc = state.salesmanCollectionEntries.find((x) => x.id === collectionEntryId);
      if (!sc) {
        res.status(404).json({ error: 'Salesman collection entry not found.' });
        return;
      }
      if (sc.verificationStatus !== 'VERIFIED') {
        res.status(400).json({
          error: 'केवल VERIFIED Collection ही BUSY में Reconcile की जा सकती है। कृपया पहले Collection Verify करें।',
        });
        return;
      }
      sc.busyReconciled = true;
      sc.busyVoucherNumber = busyVoucherNumber;
      sc.busyEntryDate = busyEntryDate;
      sc.busyReconciledBy = actor.name;
      sc.busyReconciledAt = new Date().toISOString();
      receiptNumber = sc.receiptNumber;
      retailerId = sc.retailerId;
      retailerName = sc.retailerName;
      amount = sc.amount;
    } else if (sourceType === 'DELIVERY') {
      const dc = state.deliveryCollectionEntries.find((x) => x.id === collectionEntryId);
      if (!dc) {
        res.status(404).json({ error: 'Delivery collection entry not found.' });
        return;
      }
      if (dc.verificationStatus !== 'VERIFIED') {
        res.status(400).json({
          error: 'केवल VERIFIED Delivery Collection ही BUSY में Reconcile की जा सकती है। कृपया पहले Verify करें।',
        });
        return;
      }
      dc.busyReconciled = true;
      dc.busyVoucherRef = busyVoucherNumber;
      dc.busyReconciledBy = actor.name;
      dc.busyReconciledAt = new Date().toISOString();
      receiptNumber = dc.receiptNumber || dc.orderNumber || dc.id;
      retailerId = dc.retailerId;
      retailerName = dc.retailerName;
      amount = dc.amountCollected;
    } else if (sourceType === 'PAYMENT') {
      const pay = state.payments.find((x) => x.id === collectionEntryId);
      if (!pay) {
        res.status(404).json({ error: 'Payment record not found.' });
        return;
      }
      if (pay.status !== 'VERIFIED') {
        res.status(400).json({ error: 'केवल VERIFIED Payment ही BUSY में Reconcile किया जा सकता है।' });
        return;
      }
      receiptNumber = pay.receiptNumber;
      retailerId = pay.retailerId;
      retailerName = pay.retailerName;
      amount = pay.amount;
    } else {
      res.status(400).json({ error: 'Invalid sourceType.' });
      return;
    }

    const now = new Date().toISOString();
    const rec: BusyReconciliationRecord = {
      id: `brec-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      sourceType,
      collectionEntryId,
      receiptNumber,
      retailerId,
      retailerName,
      amount,
      busyVoucherNumber,
      busyEntryDate,
      reconciledById: actor.id,
      reconciledByName: actor.name,
      reconciledAt: now,
      remarks: b.remarks ? String(b.remarks).trim() : undefined,
    };
    state.busyReconciliationRecords.unshift(rec);
    pushAudit(
      state,
      actor,
      'BUSY_RECONCILE',
      `BUSY Reconciled: ${busyVoucherNumber}`,
      `${receiptNumber} · ${retailerName} · ₹${amount} (Entry Date: ${busyEntryDate})`,
      { amount, relatedId: rec.id }
    );
    saveState(state);
    res.status(201).json({ record: rec, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Admin: Toggle Employee / Role Collection Permission
  app.patch('/api/admin/employees/:id/collection-permission', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const emp = state.users.find((u) => u.id === req.params.id);
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const enabled = Boolean(req.body?.enabled);
    if (state.companySettings.rolePermissions) {
      if (emp.role === 'SALESMAN') {
        state.companySettings.rolePermissions.salesmanCanCollectCash = enabled;
      } else if (emp.role === 'DELIVERY_BOY') {
        state.companySettings.rolePermissions.deliveryCanCollectPayment = enabled;
      }
    }
    if (emp.role === 'SALESMAN' || emp.role === 'DELIVERY_BOY') {
      emp.collectionEntryEnabled = enabled;
    } else if (emp.role === 'BILLER') {
      emp.billerPermissions = {
        ...getEffectiveBillerPerms(emp),
        paymentCollectionEntry: enabled,
        updatedById: actor.id,
        updatedBy: actor.name,
        updatedAt: new Date().toISOString(),
      };
    }
    pushAudit(
      state,
      actor,
      'STAFF_UPDATE',
      `Collection Permission ${enabled ? 'Enabled' : 'Disabled'} (${emp.name})`,
      `Role ${emp.role} collection entry toggled to ${enabled}`,
      { relatedId: emp.id }
    );
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  // =========================================================================
  // 14-SECTION ERP UPGRADE ENDPOINTS
  // =========================================================================

  // Section 11: Real-time SSE Live Activity & Targeted Notifications Stream (All Authenticated Roles, Strictly Scoped)
  app.get('/api/events/stream', (req: Request, res: Response) => {
    const authHeader = String(req.headers.authorization || '');
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : String(req.query.token || '').trim();
    const user = token ? getSessionUser(token) : null;
    if (!user) {
      res.status(401).json({ error: 'Unauthorized SSE connection.' });
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`data: ${JSON.stringify({ type: 'CONNECTED', role: user.role, timestamp: new Date().toISOString() })}\n\n`);

    const onActivity = (entry: AuditLogEntry) => {
      if (!isAdminRole(user.role)) return;
      try {
        res.write(`event: activity\ndata: ${JSON.stringify(entry)}\n\n`);
      } catch {
        // Ignore broken pipe
      }
    };

    const onRealtime = (evt: { eventName: string; payload: Record<string, unknown> }) => {
      const p = evt.payload || {};
      const targetRole = p.targetRole as string | undefined;
      const targetRoles = Array.isArray(p.targetRoles) ? (p.targetRoles as string[]) : [];
      const targetUserId = p.targetUserId as string | undefined;
      const retailerId = p.retailerId as string | undefined;

      // Strictly prevent Delivery Boy or other staff from receiving OTP events
      if (evt.eventName === 'otp') {
        if (user.role !== 'RETAILER') return;
        if (retailerId && user.retailerId !== retailerId) return;
        if (targetUserId && user.id !== targetUserId) return;
      } else {
        const roleMatch =
          (targetRole && targetRole === user.role) ||
          targetRoles.includes(user.role) ||
          (isAdminRole(user.role) && targetRoles.some((r) => r === 'ADMIN' || r === 'SUPER_ADMIN'));
        if (!roleMatch) return;
        if (user.role === 'RETAILER' && retailerId && user.retailerId !== retailerId) return;
        if (targetUserId && !isAdminRole(user.role) && user.id !== targetUserId) return;
      }

      try {
        res.write(`event: ${evt.eventName}\ndata: ${JSON.stringify(p)}\n\n`);
      } catch {
        // Ignore broken pipe
      }
    };

    erpEvents.on('activity', onActivity);
    erpEvents.on('realtime', onRealtime);
    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        // Ignore
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      erpEvents.off('activity', onActivity);
      erpEvents.off('realtime', onRealtime);
    });
  });

  // Section 1D: Biller Packing Verification / Mismatch / Reopen
  app.post('/api/orders/:id/self-pack/verify', requireAuth, requireRoles('BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const decision = String(req.body?.decision || 'VERIFY') as 'VERIFY' | 'MISMATCH' | 'CORRECTION_REQUIRED';
    const remarks = String(req.body?.remarks || '').trim();
    if (decision !== 'VERIFY' && !remarks) {
      res.status(400).json({ error: 'पैकिंग में सुधार या कमी दर्ज करने के लिए स्पष्ट कारण (Remarks) अनिवार्य है।' });
      return;
    }
    const now = new Date().toISOString();
    order.packingVerificationStatus = decision === 'VERIFY' ? 'VERIFIED' : 'MISMATCH_FOUND';
    order.packingVerifiedById = actor.id;
    order.packingVerifiedBy = actor.name;
    order.packingVerifiedByEmployeeId = actor.employeeId;
    order.packingVerifiedAt = now;
    if (remarks) order.packingMismatchNote = remarks;

    if (decision !== 'VERIFY') {
      order.status = 'PACKING_CORRECTION_PENDING';
      if (order.packerId) {
        pushNotif(state, {
          title: `Packing Correction Required: ${order.orderNumber}`,
          message: `${actor.name} (${actor.employeeId || actor.role}) flagged packing mismatch: ${remarks}`,
          hindiMessage: `ऑर्डर ${order.orderNumber} की पैकिंग में सुधार आवश्यक है (${remarks})।`,
          type: 'EMERGENCY',
          targetRole: 'PACKER',
          targetUserId: order.packerId,
          relatedId: order.id,
        });
      }
    } else if (order.status === 'PACKING_CORRECTION_PENDING') {
      order.status = order.busyInvoiceNumber ? 'BILLED_DISPATCHED' : 'PACKED';
    }

    state.packingActivityLogs.unshift({
      id: `plog-${Date.now()}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      workflowMode: order.workflowMode || 'NORMAL',
      action: decision === 'VERIFY' ? 'SELF_PACK_SUBMIT' : 'POST_BILL_CORRECTION',
      actorId: actor.id,
      actorName: actor.name,
      actorEmployeeId: actor.employeeId,
      actorRole: actor.role,
      orderedTotalQty: order.items.reduce((s, i) => s + (i.originalQuantity ?? i.quantity), 0),
      packedTotalQty: order.items.reduce((s, i) => s + (i.packedQuantity ?? i.quantity), 0),
      shortTotalQty: order.items.reduce((s, i) => s + (i.shortQuantity || 0), 0),
      totalPackages: order.totalNagCount || 0,
      details: `${decision}: ${remarks || 'Packing verified cleanly'}`,
      timestamp: now,
    });
    pushAudit(state, actor, 'PACKING_VERIFY', `Packing ${decision}: ${order.orderNumber}`, remarks || 'Packing verified', {
      module: 'PACKING',
      relatedId: order.id,
      shopkeeperName: order.retailerName,
      village: order.village,
      status: order.packingVerificationStatus,
    });
    saveState(state);
    res.json({ order, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/orders/:id/packing-reopen', requireAuth, requireRoles('BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (!isAdminRole(actor.role) && (!hasBillerWorkPerm(actor, 'packingCorrectionRequest').allowed || state.companySettings.billingPackingSettings?.billerCanReopenPacking === false)) {
      res.status(403).json({ error: 'पैकिंग को पुनः खोलने (Reopen Packing) की अनुमति आपके पास नहीं है।' });
      return;
    }
    const reason = String(req.body?.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'पैकिंग पुनः खोलने का कारण अनिवार्य है।' });
      return;
    }
    const now = new Date().toISOString();
    order.packingVerificationStatus = 'MISMATCH_FOUND';
    order.packingMismatchNote = reason;
    order.status = 'PACKING_IN_PROGRESS';
    order.packedAt = undefined;
    order.packingCompletedAt = undefined;
    if (Array.isArray(order.packingVersions) && order.packingVersions.length > 0) {
      const latestIdx = order.packingVersions.length - 1;
      order.packingVersions[latestIdx] = {
        ...order.packingVersions[latestIdx],
        reopenedAt: now,
        reopenedBy: actor.name,
        reopenedReason: reason,
      };
    }
    order.statusTimeline = [
      ...(order.statusTimeline || []),
      {
        step: 'PACKING_REOPENED',
        label: `Packing Reopened by ${actor.name} (${actor.employeeId || actor.role})`,
        timestamp: now,
        actorName: actor.name,
        note: reason,
      },
    ];
    pushAudit(state, actor, 'PACKING_CORRECTION', `Reopened Packing ${order.orderNumber}`, reason, {
      module: 'PACKING',
      relatedId: order.id,
      shopkeeperName: order.retailerName,
      reason,
      changeType: 'RESTRICTED_CORRECTION',
    });
    saveState(state);
    res.json({ order, bootstrap: buildUserBootstrap(state, actor, req.authToken) });
  });

  // Section 3: Order Modification Lock (Shopkeeper & Salesman pre-lock edit + Admin controlled unlock)
  app.put('/api/orders/:id/edit', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const isCreatorOrRetailer =
      (actor.role === 'RETAILER' && order.retailerId === actor.retailerId) ||
      (actor.role === 'SALESMAN' && (order.salesmanId === actor.id || actor.assignedShopIds?.includes(order.retailerId)));
    const wfOrders = state.companySettings.orderWorkflowSettings;
    const roleAllowedEdit =
      isAdminRole(actor.role) ||
      (actor.role === 'RETAILER' && isCreatorOrRetailer) ||
      (wfOrders?.whoCanEditBeforeLock
        ? wfOrders.whoCanEditBeforeLock.includes(actor.role as 'SALESMAN' | 'BILLER' | 'ADMIN')
        : isCreatorOrRetailer || actor.role === 'BILLER');
    if (!roleAllowedEdit || (!isAdminRole(actor.role) && actor.role === 'SALESMAN' && !isCreatorOrRetailer)) {
      res.status(403).json({ error: 'इस ऑर्डर को संपादित करने का अधिकार नहीं है।' });
      return;
    }

    const latestUnlock = order.unlockHistory?.[order.unlockHistory.length - 1];
    const latestMod = order.revisionHistory?.[order.revisionHistory.length - 1];
    const isUnlockedAfterLock = Boolean(
      latestUnlock && (!latestMod || Date.parse(latestUnlock.unlockedAt) > Date.parse(latestMod.timestamp))
    );

    if (isOrderLockedForCreatorEdit(order, wfOrders) && !isUnlockedAfterLock) {
      res.status(423).json({
        error: 'आपका Order Packing में चला गया है। अब Order में बदलाव के लिए Biller/Admin से संपर्क करें।',
        locked: true,
      });
      return;
    }

    // Strict Module 1 Photo Order Lock: Salesman CANNOT delete or replace submitted handwritten order photos
    if (order.orderMode === 'PHOTO' && actor.role === 'SALESMAN' && req.body?.photoPages !== undefined && !isUnlockedAfterLock) {
      res.status(403).json({
        error: 'सबमिट की गई हस्तलिखित ऑर्डर फोटो को सेल्समैन बिना अधिकृत अनुमति के बदल या हटा नहीं सकता।',
      });
      return;
    }

    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
    if (order.orderMode !== 'PHOTO' && rawItems.length === 0) {
      res.status(400).json({ error: 'कम से कम 1 उत्पाद होना आवश्यक है।' });
      return;
    }
    const prevItems = order.items.map((x) => ({ ...x }));
    const prevSnapshot = order.orderMode === 'PHOTO' ? `${order.photoPages?.length || 0} photos` : `${order.items.length} items`;
    const updatedItems: OrderItem[] = [];
    for (const ri of rawItems) {
      const prod = state.products.find((p) => p.id === ri.productId);
      if (!prod) {
        res.status(400).json({ error: `Invalid product: ${ri.productId}` });
        return;
      }
      const cartons = Math.max(0, Number(ri.cartons || 0));
      const pieces = Math.max(0, Number(ri.pieces || 0));
      const qty = cartons > 0 || pieces > 0 ? cartons * (prod.casePack || 1) + pieces : Math.max(1, Number(ri.quantity || 1));
      updatedItems.push({
        productId: prod.id,
        productName: prod.name,
        company: prod.company,
        unit: prod.unit,
        casePack: prod.casePack,
        cartons,
        pieces,
        originalCartons: cartons,
        originalPieces: pieces,
        originalQuantity: qty,
        quantity: qty,
        rate: 0,
        total: 0,
      });
    }

    const now = new Date().toISOString();
    if (order.orderMode !== 'PHOTO' || updatedItems.length > 0) {
      order.items = updatedItems;
    }
    if (req.body?.orderRemarks !== undefined) order.orderRemarks = String(req.body.orderRemarks);
    if (req.body?.remarks !== undefined) order.billRemarks = String(req.body.remarks);
    if (req.body?.notes !== undefined) order.billRemarks = String(req.body.notes);
    order.subtotal = 0;
    order.schemeDiscount = 0;
    order.taxAmount = 0;
    order.totalAmount = 0;

    const newSnapshot = `${order.items.length} items`;
    order.revisionHistory = [
      ...(order.revisionHistory || []),
      {
        id: `rev-${Date.now()}`,
        timestamp: now,
        actorId: actor.id,
        actorName: actor.name,
        actorEmployeeId: actor.employeeId,
        actorRole: actor.role,
        action: 'MODIFIED',
        reason: String(req.body?.reason || 'Pre-lock order update'),
        previousTotal: 0,
        newTotal: 0,
        previousItems: prevItems,
        newItems: updatedItems,
        invoiceImpactNote: order.busyInvoiceNumber ? 'BUSY Amendment / Credit-Debit Note Required' : undefined,
      },
    ];
    pushAudit(state, actor, 'ORDER_MODIFY', `Modified Order ${order.orderNumber}`, `${prevSnapshot} → ${newSnapshot}`, {
      module: 'ORDERS',
      relatedId: order.id,
      oldValue: prevSnapshot,
      newValue: newSnapshot,
      shopkeeperName: order.retailerName,
      village: order.village,
    });
    saveState(state);
    res.json({ order, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/orders/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const isCreatorOrRetailer =
      (actor.role === 'RETAILER' && order.retailerId === actor.retailerId) ||
      (actor.role === 'SALESMAN' && (order.salesmanId === actor.id || actor.assignedShopIds?.includes(order.retailerId)));
    if (!isAdminRole(actor.role) && actor.role !== 'BILLER' && !isCreatorOrRetailer) {
      res.status(403).json({ error: 'इस ऑर्डर को रद्द करने की अनुमति नहीं है।' });
      return;
    }
    if (actor.role === 'BILLER' && !state.companySettings.rolePermissions?.billerCanCancelOrder) {
      res.status(403).json({ error: 'Biller cannot cancel orders.' });
      return;
    }
    const latestUnlock = order.unlockHistory?.[order.unlockHistory.length - 1];
    const latestMod = order.revisionHistory?.[order.revisionHistory.length - 1];
    const isUnlockedAfterLock = Boolean(
      latestUnlock && (!latestMod || Date.parse(latestUnlock.unlockedAt) > Date.parse(latestMod.timestamp))
    );
    if (
      !isAdminRole(actor.role) &&
      actor.role !== 'BILLER' &&
      isOrderLockedForCreatorEdit(order, state.companySettings.orderWorkflowSettings) &&
      !isUnlockedAfterLock
    ) {
      res.status(423).json({
        error: 'आपका Order Packing में चला गया है। अब Order में बदलाव के लिए Biller/Admin से संपर्क करें।',
        locked: true,
      });
      return;
    }
    if (order.status === 'CANCELLED') {
      res.status(400).json({ error: 'Order is already cancelled.' });
      return;
    }
    const now = new Date().toISOString();
    const reason = String(req.body?.reason || `Cancelled by ${actor.name}`).trim();
    order.status = 'CANCELLED';
    order.deliveryNotes = reason;
    order.statusTimeline = [
      ...(order.statusTimeline || []),
      { step: 'CANCELLED', label: `Cancelled by ${actor.name} (${reason})`, timestamp: now, actorName: actor.name },
    ];
    pushAudit(state, actor, 'ORDER_MODIFY', `Order Cancelled: ${order.orderNumber}`, reason, {
      module: 'ORDERS',
      relatedId: order.id,
      shopkeeperName: order.retailerName,
    });
    saveState(state);
    res.json({ order, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/orders/:id/admin-unlock', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const whoCanUnlock = state.companySettings.orderWorkflowSettings?.whoCanUnlockOrders;
    if (actor.role !== 'SUPER_ADMIN' && Array.isArray(whoCanUnlock) && !whoCanUnlock.includes('ADMIN')) {
      res.status(403).json({ error: 'Only Super Admin is permitted to unlock locked orders under current Order Workflow Settings.' });
      return;
    }
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const reason = String(req.body?.reason || '').trim();
    const invoiceImpact = String(req.body?.invoiceImpact || (order.busyInvoiceNumber ? 'BUSY_AMENDMENT_REQUIRED' : 'PRE_INVOICE')).trim();
    if (!reason) {
      res.status(400).json({ error: 'ऑर्डर अनलॉक करने का स्पष्ट कारण दर्ज करना अनिवार्य है।' });
      return;
    }
    const now = new Date().toISOString();
    order.unlockHistory = [
      ...(order.unlockHistory || []),
      {
        id: `unl-${Date.now()}`,
        unlockedById: actor.id,
        unlockedByName: actor.name,
        unlockedByEmployeeId: actor.employeeId,
        unlockedAt: now,
        reason,
        invoiceImpactNote: invoiceImpact,
        previousStatus: order.status,
      },
    ];
    if (order.busyInvoiceNumber) {
      order.invoiceStatus = 'AMENDMENT_REQUIRED';
      order.busyAdjustmentStatus = 'PENDING_BUSY_AMENDMENT';
      order.postBillCorrectionPending = true;
    }
    order.statusTimeline = [
      ...(order.statusTimeline || []),
      {
        step: 'ADMIN_UNLOCK_OVERRIDE',
        label: `Admin Unlock by ${actor.name} (${invoiceImpact})`,
        timestamp: now,
        actorName: actor.name,
        note: reason,
      },
    ];
    pushAudit(state, actor, 'ORDER_UNLOCK', `Unlocked Order ${order.orderNumber}`, `Reason: ${reason} · Impact: ${invoiceImpact}`, {
      module: 'ORDERS',
      relatedId: order.id,
      reason,
      oldValue: order.status,
      newValue: `UNLOCKED (${invoiceImpact})`,
      changeType: 'RESTRICTED_CORRECTION',
      shopkeeperName: order.retailerName,
      village: order.village,
    });
    saveState(state);
    res.json({ order, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Section 2: Village & Route Management + Duplicate Guard + Salesman Market Plan
  app.get('/api/villages', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const villages = isAdminRole(actor.role) || actor.role === 'BILLER'
      ? state.villages
      : actor.role === 'SALESMAN'
      ? state.villages.filter((v) => v.assignedSalesmanId === actor.id)
      : [];
    res.json({
      villages,
      history: isAdminRole(actor.role) || actor.role === 'BILLER' ? state.villageAssignmentHistory : [],
    });
  });

  app.post('/api/villages', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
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
    const name = String(b.name || '').trim();
    if (!name) {
      res.status(400).json({ error: 'गाँव / क्षेत्र का नाम अनिवार्य है।' });
      return;
    }
    const reqAreaId = b.areaId ? String(b.areaId) : undefined;
    const reqBeatId = b.beatId ? String(b.beatId) : undefined;
    if (
      state.villages.some(
        (v) =>
          v.name.toLowerCase() === name.toLowerCase() &&
          v.isActive &&
          (!reqAreaId || !v.areaId || v.areaId === reqAreaId) &&
          (!reqBeatId || !v.beatId || v.beatId === reqBeatId)
      )
    ) {
      res.status(409).json({ error: `गाँव "${name}" पहले से इस Area / Beat की सक्रिय सूची में मौजूद है (Duplicate Prevented)।` });
      return;
    }
    const now = new Date().toISOString();
    const areaObj = reqAreaId ? state.areas.find((a) => a.id === reqAreaId) : undefined;
    const beatObj = reqBeatId ? state.beats.find((bt) => bt.id === reqBeatId) : undefined;
    const salesman = b.assignedSalesmanId ? state.users.find((u) => u.id === String(b.assignedSalesmanId)) : undefined;
    const reqVillageCode = b.villageCode ? String(b.villageCode).trim().toUpperCase() : `VIL-${String(state.villages.length + 1).padStart(3, '0')}`;
    if (b.villageCode && state.villages.some((v) => (v.villageCode || '').toUpperCase() === reqVillageCode)) {
      res.status(409).json({ error: `Village Code "${reqVillageCode}" पहले से मौजूद है।` });
      return;
    }
    const village: VillageRecord = {
      id: `vil-${Date.now()}`,
      villageCode: reqVillageCode,
      areaId: areaObj?.id || beatObj?.areaId || reqAreaId,
      areaName: areaObj?.areaName || beatObj?.areaName,
      beatId: beatObj?.id || reqBeatId,
      beatName: beatObj?.name,
      name,
      hindiName: b.hindiName ? String(b.hindiName).trim() : undefined,
      tehsil: b.tehsil ? String(b.tehsil).trim() : undefined,
      district: b.district ? String(b.district).trim() : areaObj?.district,
      pincode: b.pincode ? String(b.pincode).trim() : undefined,
      routeName: b.routeName ? String(b.routeName).trim() : beatObj?.name,
      routePriority: Number(b.routePriority || 2),
      scheduleType: b.scheduleType || 'WEEKLY',
      frequencyDays: b.frequencyDays ? Number(b.frequencyDays) : 7,
      visitDays: Array.isArray(b.visitDays) ? b.visitDays.map(String) : ['Mon', 'Thu'],
      assignedSalesmanId: salesman?.id || beatObj?.assignedSalesmanId,
      assignedSalesmanName: salesman?.name || beatObj?.assignedSalesmanName,
      assignedSalesmanEmployeeId: salesman?.employeeId,
      assignedShopIds: Array.isArray(b.assignedShopIds) ? b.assignedShopIds.map(String) : [],
      notes: b.notes ? String(b.notes) : undefined,
      remarks: b.remarks ? String(b.remarks).trim() : undefined,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    state.villages.unshift(village);
    if (beatObj && !beatObj.villageList.includes(village.name)) {
      beatObj.villageList.push(village.name);
    }
    state.villageAssignmentHistory.unshift({
      id: `vh-${Date.now()}`,
      villageId: village.id,
      villageName: village.name,
      action: 'CREATED',
      newSalesmanId: village.assignedSalesmanId,
      newSalesmanName: village.assignedSalesmanName,
      shopIdsSnapshot: village.assignedShopIds,
      actorId: actor.id,
      actorName: actor.name,
      actorEmployeeId: actor.employeeId,
      timestamp: now,
      reason: 'Initial Village Master Creation',
    });
    pushAudit(state, actor, 'VILLAGE_MGMT', `Added Village: ${village.name}`, `Code: ${village.villageCode} · Area: ${village.areaName || '-'} · PIN: ${village.pincode || '-'}`, {
      module: 'VILLAGES',
      relatedId: village.id,
      village: village.name,
    });
    saveState(state);
    res.status(201).json({ village, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/villages/bulk-import', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageAreasBeatsVillages');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const b = req.body || {};
    const rows = Array.isArray(b.rows) ? b.rows : [];
    const updateExisting = Boolean(b.updateExisting);
    const filename = b.filename ? String(b.filename) : undefined;
    if (rows.length === 0) {
      res.status(400).json({ error: 'Provide a non-empty rows array for Bulk Village Import.' });
      return;
    }
    const state = loadState();
    const now = new Date().toISOString();
    let created = 0;
    let updated = 0;
    let skipped = 0;
    const errors: Array<{ row: number; identifier?: string; error: string }> = [];

    rows.forEach((raw: Record<string, unknown>, idx: number) => {
      const rowNum = idx + 1;
      const name = String(raw.name || '').trim();
      const pincode = String(raw.pincode || '').replace(/\D/g, '').slice(0, 6);
      if (!name) {
        errors.push({ row: rowNum, error: 'Village Name is required.' });
        return;
      }
      if (pincode && !/^\d{6}$/.test(pincode)) {
        errors.push({ row: rowNum, identifier: name, error: 'PIN Code must be 6 digits.' });
        return;
      }
      const areaNameRaw = String(raw.areaName || '').trim().toLowerCase();
      const areaObj = raw.areaId
        ? state.areas.find((a) => a.id === String(raw.areaId))
        : areaNameRaw
        ? state.areas.find((a) => a.areaName.toLowerCase() === areaNameRaw)
        : undefined;
      const codeRaw = raw.villageCode ? String(raw.villageCode).trim().toUpperCase() : undefined;

      const existing = state.villages.find(
        (v) =>
          (codeRaw && (v.villageCode || '').toUpperCase() === codeRaw) ||
          (v.name.toLowerCase() === name.toLowerCase() && (!areaObj || !v.areaId || v.areaId === areaObj.id))
      );
      if (existing) {
        if (!updateExisting) {
          skipped += 1;
          errors.push({ row: rowNum, identifier: name, error: `Duplicate village "${name}" already exists.` });
          return;
        }
        existing.name = name;
        if (raw.hindiName) existing.hindiName = String(raw.hindiName).trim();
        if (pincode) existing.pincode = pincode;
        if (raw.district) existing.district = String(raw.district).trim();
        if (raw.tehsil) existing.tehsil = String(raw.tehsil).trim();
        if (raw.remarks) existing.remarks = String(raw.remarks).trim();
        if (areaObj) {
          existing.areaId = areaObj.id;
          existing.areaName = areaObj.areaName;
        }
        existing.updatedAt = now;
        updated += 1;
        return;
      }

      const vCode = codeRaw || `VIL-${String(state.villages.length + created + 1).padStart(3, '0')}`;
      const vil: VillageRecord = {
        id: `vil-${Date.now()}-${rowNum}`,
        villageCode: vCode,
        areaId: areaObj?.id,
        areaName: areaObj?.areaName,
        name,
        hindiName: raw.hindiName ? String(raw.hindiName).trim() : undefined,
        tehsil: raw.tehsil ? String(raw.tehsil).trim() : undefined,
        district: raw.district ? String(raw.district).trim() : areaObj?.district,
        pincode: pincode || undefined,
        routePriority: Number(raw.routePriority || 2),
        scheduleType: 'WEEKLY',
        frequencyDays: 7,
        visitDays: ['Mon', 'Thu'],
        assignedShopIds: [],
        remarks: raw.remarks ? String(raw.remarks).trim() : undefined,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      };
      state.villages.unshift(vil);
      state.villageAssignmentHistory.unshift({
        id: `vh-${Date.now()}-${rowNum}`,
        villageId: vil.id,
        villageName: vil.name,
        action: 'CREATED',
        shopIdsSnapshot: [],
        actorId: actor.id,
        actorName: actor.name,
        actorEmployeeId: actor.employeeId,
        timestamp: now,
        reason: `Bulk Village Import (${filename || 'sheet'})`,
      });
      created += 1;
    });

    const importLog: ImportHistoryRecord = {
      id: `imp-${Date.now()}`,
      importType: 'VILLAGES',
      filename,
      totalRows: rows.length,
      createdCount: created,
      updatedCount: updated,
      skippedCount: skipped,
      failedCount: errors.length,
      errorsSummary: errors.slice(0, 50),
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      timestamp: now,
    };
    state.importHistoryLogs.unshift(importLog);
    pushAudit(state, actor, 'VILLAGE_MGMT', `Bulk Village Import (${created} created, ${updated} updated)`, `Failed: ${errors.length}`, {
      module: 'VILLAGES',
      relatedId: importLog.id,
    });
    saveState(state);
    res.json({ created, updated, skipped, failed: errors.length, errors, importLog, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.patch('/api/villages/:id', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageAreasBeatsVillages');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const village = state.villages.find((v) => v.id === req.params.id);
    if (!village) {
      res.status(404).json({ error: 'Village not found.' });
      return;
    }
    const b = req.body || {};
    const prevName = village.name;
    if (b.villageCode !== undefined) {
      const nextCode = String(b.villageCode).trim().toUpperCase();
      if (nextCode && state.villages.some((v) => v.id !== village.id && (v.villageCode || '').toUpperCase() === nextCode)) {
        res.status(409).json({ error: `Village Code "${nextCode}" पहले से मौजूद है।` });
        return;
      }
      village.villageCode = nextCode || village.villageCode;
    }
    if (b.name !== undefined) {
      const nextName = String(b.name).trim();
      const targetArea = b.areaId !== undefined ? b.areaId : village.areaId;
      const targetBeat = b.beatId !== undefined ? b.beatId : village.beatId;
      if (
        state.villages.some(
          (v) =>
            v.id !== village.id &&
            v.isActive &&
            v.name.toLowerCase() === nextName.toLowerCase() &&
            (!targetArea || !v.areaId || v.areaId === targetArea) &&
            (!targetBeat || !v.beatId || v.beatId === targetBeat)
        )
      ) {
        res.status(409).json({ error: `गाँव "${nextName}" पहले से इस Area / Beat में मौजूद है।` });
        return;
      }
      village.name = nextName;
      // Preserve linked shopkeepers when village is renamed
      state.retailers.forEach((r) => {
        if (r.villageId === village.id || r.village.toLowerCase() === prevName.toLowerCase()) {
          r.village = nextName;
          r.villageId = village.id;
        }
      });
    }
    if (b.areaId !== undefined) {
      const areaObj = state.areas.find((a) => a.id === String(b.areaId));
      village.areaId = areaObj?.id || (b.areaId ? String(b.areaId) : undefined);
      village.areaName = areaObj?.areaName;
    }
    if (b.beatId !== undefined) {
      const beatObj = state.beats.find((bt) => bt.id === String(b.beatId));
      village.beatId = beatObj?.id || (b.beatId ? String(b.beatId) : undefined);
      village.beatName = beatObj?.name;
      if (beatObj?.areaId && !b.areaId) {
        village.areaId = beatObj.areaId;
        village.areaName = beatObj.areaName;
      }
    }
    if (b.hindiName !== undefined) village.hindiName = String(b.hindiName).trim();
    if (b.tehsil !== undefined) village.tehsil = String(b.tehsil).trim();
    if (b.district !== undefined) village.district = String(b.district).trim();
    if (b.pincode !== undefined) village.pincode = String(b.pincode).replace(/\D/g, '').slice(0, 6);
    if (b.routeName !== undefined) village.routeName = String(b.routeName).trim();
    if (b.routePriority !== undefined) village.routePriority = Number(b.routePriority);
    if (b.scheduleType !== undefined) village.scheduleType = b.scheduleType;
    if (b.frequencyDays !== undefined) village.frequencyDays = Number(b.frequencyDays);
    if (Array.isArray(b.visitDays)) village.visitDays = b.visitDays.map(String);
    if (b.notes !== undefined) village.notes = String(b.notes);
    if (b.remarks !== undefined) village.remarks = String(b.remarks).trim();
    if (typeof b.isActive === 'boolean') village.isActive = b.isActive;
    village.updatedAt = new Date().toISOString();

    state.villageAssignmentHistory.unshift({
      id: `vh-${Date.now()}`,
      villageId: village.id,
      villageName: village.name,
      action: 'EDITED',
      newSalesmanId: village.assignedSalesmanId,
      newSalesmanName: village.assignedSalesmanName,
      actorId: actor.id,
      actorName: actor.name,
      actorEmployeeId: actor.employeeId,
      timestamp: village.updatedAt,
      reason: String(b.reason || 'Updated village schedule/details'),
    });
    pushAudit(state, actor, 'VILLAGE_MGMT', `Updated Village: ${village.name}`, `Area: ${village.areaName || '-'} · PIN: ${village.pincode || '-'} · Active: ${village.isActive}`, {
      module: 'VILLAGES',
      relatedId: village.id,
      village: village.name,
      oldValue: prevName !== village.name ? prevName : undefined,
      newValue: prevName !== village.name ? village.name : undefined,
    });
    saveState(state);
    res.json({ village, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.delete('/api/villages/:id', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageAreasBeatsVillages');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const village = state.villages.find((v) => v.id === req.params.id);
    if (!village) {
      res.status(404).json({ error: 'Village not found.' });
      return;
    }
    const now = new Date().toISOString();
    village.isActive = false;
    village.deactivatedAt = now;
    village.deactivatedBy = actor.name;
    village.updatedAt = now;
    state.villageAssignmentHistory.unshift({
      id: `vh-${Date.now()}`,
      villageId: village.id,
      villageName: village.name,
      action: 'DEACTIVATED',
      previousSalesmanId: village.assignedSalesmanId,
      previousSalesmanName: village.assignedSalesmanName,
      actorId: actor.id,
      actorName: actor.name,
      actorEmployeeId: actor.employeeId,
      timestamp: now,
      reason: 'Deactivated while preserving visit & order history',
    });
    pushAudit(state, actor, 'VILLAGE_MGMT', `Deactivated Village: ${village.name}`, 'Deactivated cleanly while preserving all visit & order history', {
      module: 'VILLAGES',
      relatedId: village.id,
      village: village.name,
    });
    saveState(state);
    res.json({ village, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/villages/:id/assign', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageAreasBeatsVillages');
      const p2 = hasBillerWorkPerm(actor, 'assignSalesmanArea');
      if (!p.allowed && !p2.allowed) {
        res.status(403).json({ error: p.reason || p2.reason });
        return;
      }
    }
    const village = state.villages.find((v) => v.id === req.params.id);
    if (!village) {
      res.status(404).json({ error: 'Village not found.' });
      return;
    }
    const salesmanId = String(req.body?.salesmanId || '');
    const salesman = state.users.find((u) => u.id === salesmanId && u.role === 'SALESMAN');
    if (!salesman) {
      res.status(404).json({ error: 'Target Salesman not found.' });
      return;
    }
    const confirmOverride = Boolean(req.body?.confirmOverride);
    if (village.assignedSalesmanId && village.assignedSalesmanId !== salesman.id && !confirmOverride) {
      res.status(409).json({
        error: `चेतावनी: "${village.name}" पहले से ${village.assignedSalesmanName || village.assignedSalesmanId} को असाइन है। Reassign करने के लिए Confirmation दें।`,
        duplicateConflict: true,
        existingSalesmanName: village.assignedSalesmanName,
      });
      return;
    }
    const reason = String(req.body?.reason || '').trim();
    if (village.assignedSalesmanId && village.assignedSalesmanId !== salesman.id && !reason) {
      res.status(400).json({ error: 'सेल्समैन बदलने (Reassignment) का कारण दर्ज करना अनिवार्य है।' });
      return;
    }
    const now = new Date().toISOString();
    const prevId = village.assignedSalesmanId;
    const prevName = village.assignedSalesmanName;
    village.assignedSalesmanId = salesman.id;
    village.assignedSalesmanName = salesman.name;
    village.assignedSalesmanEmployeeId = salesman.employeeId;
    village.updatedAt = now;

    // Sync village shops' assignedSalesmanId
    state.retailers.forEach((r) => {
      if ((village.assignedShopIds || []).includes(r.id) || r.village.toLowerCase() === village.name.toLowerCase()) {
        r.assignedSalesmanId = salesman.id;
      }
    });

    state.villageAssignmentHistory.unshift({
      id: `vh-${Date.now()}`,
      villageId: village.id,
      villageName: village.name,
      action: prevId ? 'REASSIGNED' : 'ASSIGNED',
      previousSalesmanId: prevId,
      previousSalesmanName: prevName,
      newSalesmanId: salesman.id,
      newSalesmanName: salesman.name,
      shopIdsSnapshot: village.assignedShopIds,
      actorId: actor.id,
      actorName: actor.name,
      actorEmployeeId: actor.employeeId,
      timestamp: now,
      reason: reason || `Assigned by ${actor.name}`,
    });
    pushNotif(state, {
      title: `Village Assigned: ${village.name}`,
      message: `${actor.name} assigned ${village.name} (${village.scheduleType}) to you.`,
      hindiMessage: `आपको नया गाँव "${village.name}" (${village.scheduleType}) असाइन किया गया है।`,
      type: 'SYSTEM',
      targetRole: 'SALESMAN',
      targetUserId: salesman.id,
      relatedId: village.id,
    });
    pushAudit(state, actor, 'VILLAGE_MGMT', `Assigned ${village.name} → ${salesman.name}`, reason || 'Village assignment updated', {
      module: 'VILLAGES',
      relatedId: village.id,
      oldValue: prevName || 'Unassigned',
      newValue: salesman.name,
      village: village.name,
    });
    saveState(state);
    res.json({ village, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/villages/:id/shops', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'manageAreasBeatsVillages');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const village = state.villages.find((v) => v.id === req.params.id);
    if (!village) {
      res.status(404).json({ error: 'Village not found.' });
      return;
    }
    const shopIds: string[] = Array.isArray(req.body?.shopIds) ? req.body.shopIds.map(String) : [];
    const confirmOverride = Boolean(req.body?.confirmOverride);
    if (!confirmOverride) {
      const conflicts = state.villages.filter(
        (v) => v.id !== village.id && v.isActive && v.assignedSalesmanId && v.assignedSalesmanId !== village.assignedSalesmanId && (v.assignedShopIds || []).some((sid) => shopIds.includes(sid))
      );
      if (conflicts.length > 0) {
        res.status(409).json({
          error: `चयनित दुकानें पहले से अन्य गाँव/सेल्समैन (${conflicts.map((c) => `${c.name}: ${c.assignedSalesmanName}`).join(', ')}) को असाइन हैं।`,
          duplicateConflict: true,
        });
        return;
      }
    }
    const now = new Date().toISOString();
    village.assignedShopIds = Array.from(new Set(shopIds));
    village.updatedAt = now;
    if (village.assignedSalesmanId) {
      state.retailers.forEach((r) => {
        if (village.assignedShopIds.includes(r.id)) {
          r.assignedSalesmanId = village.assignedSalesmanId;
        }
      });
    }
    state.villageAssignmentHistory.unshift({
      id: `vh-${Date.now()}`,
      villageId: village.id,
      villageName: village.name,
      action: 'SHOPS_UPDATED',
      newSalesmanId: village.assignedSalesmanId,
      newSalesmanName: village.assignedSalesmanName,
      shopIdsSnapshot: village.assignedShopIds,
      actorId: actor.id,
      actorName: actor.name,
      actorEmployeeId: actor.employeeId,
      timestamp: now,
      reason: `${village.assignedShopIds.length} shops linked`,
    });
    pushAudit(state, actor, 'VILLAGE_MGMT', `Updated Shops in ${village.name}`, `${village.assignedShopIds.length} shops linked`, {
      module: 'VILLAGES',
      relatedId: village.id,
      village: village.name,
    });
    saveState(state);
    res.json({ village, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.get('/api/salesman/market-plan', requireAuth, requireRoles('SALESMAN', 'ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const targetSalesmanId =
      actor.role === 'SALESMAN' ? actor.id : String(req.query.salesmanId || state.users.find((u) => u.role === 'SALESMAN')?.id || '');
    const salesman = state.users.find((u) => u.id === targetSalesmanId && u.role === 'SALESMAN');
    if (!salesman) {
      res.status(404).json({ error: 'Salesman not found.' });
      return;
    }
    const targetDate = String(req.query.date || new Date().toISOString().slice(0, 10));
    res.json(computeSalesmanMarketPlan(state, salesman, targetDate));
  });

  app.get('/api/admin/salesman-market-plans', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const state = loadState();
    const targetDate = String(req.query.date || new Date().toISOString().slice(0, 10));
    const salesmen = state.users.filter((u) => u.role === 'SALESMAN' && u.employmentStatus !== 'INACTIVE');
    const plans = salesmen.map((s) => computeSalesmanMarketPlan(state, s, targetDate));
    res.json({ date: targetDate, plans });
  });

  // Section 6: Biller Salesman-wise Daily Payment Closing & Separate Verification
  app.get('/api/collection-closings', requireAuth, requireRoles('SALESMAN', 'DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const list = isAdminRole(actor.role) || actor.role === 'BILLER'
      ? state.employeeCollectionClosings
      : state.employeeCollectionClosings.filter((c) => c.employeeId === actor.id);
    res.json({ closings: list });
  });

  app.post('/api/collection-closings', requireAuth, requireAcceptedEmployeeTerms, requireRoles('SALESMAN', 'DELIVERY_BOY', 'BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const date = String(b.date || b.closingDate || new Date().toISOString().slice(0, 10));
    const targetEmpId = isAdminRole(actor.role) || actor.role === 'BILLER' ? String(b.employeeId || actor.id) : actor.id;
    const emp = state.users.find((u) => u.id === targetEmpId);
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const cashTotal = Math.max(0, Number(b.cashTotal ?? b.cashCollected ?? 0));
    const upiTotal = Math.max(0, Number(b.upiTotal ?? b.upiCollected ?? 0));
    const bankTransferTotal = Math.max(0, Number(b.bankTransferTotal ?? b.bankTransferCollected ?? 0));
    const chequeTotal = Math.max(0, Number(b.chequeTotal ?? b.chequeCollected ?? 0));
    const totalCollected = Number((cashTotal + upiTotal + bankTransferTotal + chequeTotal).toFixed(2));
    const cashSubmitted = Math.max(0, Number(b.cashSubmitted ?? cashTotal));
    const pendingCashAmount = Math.max(0, Number((cashTotal - cashSubmitted).toFixed(2)));
    const now = new Date().toISOString();

    const existing = state.employeeCollectionClosings.find(
      (c) => c.employeeId === emp.id && c.closingDate === date && c.status !== 'CLOSED'
    );
    if (existing) {
      if (existing.status === 'CLOSED') {
        res.status(423).json({ error: 'यह कलेक्शन क्लोजिंग बंद (Locked) हो चुकी है। बदलाव के लिए Admin Reopen आवश्यक है।' });
        return;
      }
      existing.cashTotal = cashTotal;
      existing.upiTotal = upiTotal;
      existing.bankTransferTotal = bankTransferTotal;
      existing.chequeTotal = chequeTotal;
      existing.totalCollected = totalCollected;
      existing.cashSubmitted = cashSubmitted;
      existing.pendingCashAmount = pendingCashAmount;
      existing.paymentRefsSummary = Array.isArray(b.paymentReferences) ? b.paymentReferences.map(String) : existing.paymentRefsSummary;
      existing.salesmanRemarks = b.remarks ? String(b.remarks) : existing.salesmanRemarks;
      existing.submittedAt = now;
      existing.status = 'PENDING_BILLER_VERIFICATION';
      existing.auditHistory = [
        ...(existing.auditHistory || []),
        { timestamp: now, actorName: actor.name, actorRole: actor.role, action: 'RESUBMITTED', note: `Total ₹${totalCollected}` },
      ];
      pushAudit(state, actor, 'COLLECTION_CLOSING', `Updated Collection Closing (${emp.name} · ${date})`, `Total ₹${totalCollected} (Cash ₹${cashTotal}, UPI ₹${upiTotal})`, {
        module: 'COLLECTIONS',
        relatedId: existing.id,
        amount: totalCollected,
      });
      saveState(state);
      res.json({ closing: existing, bootstrap: buildBootstrapForUser(state, actor) });
      return;
    }

    const closing: EmployeeCollectionClosing = {
      id: `ecc-${Date.now()}`,
      closingNumber: `CLS-${date.replace(/-/g, '')}-${String(state.employeeCollectionClosings.length + 1).padStart(3, '0')}`,
      closingDate: date,
      employeeId: emp.id,
      employeeCode: emp.employeeId,
      employeeName: emp.name,
      employeeRole: emp.role === 'DELIVERY_BOY' ? 'DELIVERY_BOY' : 'SALESMAN',
      orderValueTotal: Number(b.orderValueTotal || 0),
      invoiceAmountTotal: Number(b.invoiceAmountTotal || 0),
      cashTotal,
      upiTotal,
      bankTransferTotal,
      chequeTotal,
      totalCollected,
      cashSubmitted,
      pendingCashAmount,
      actualCashReceived: 0,
      discrepancyAmount: 0,
      paymentRefsSummary: Array.isArray(b.paymentReferences) ? b.paymentReferences.map(String) : [],
      collectionEntryIds: Array.isArray(b.collectionEntryIds) ? b.collectionEntryIds.map(String) : [],
      modeVerifications: { cashVerified: false, upiVerified: false, bankVerified: false, chequeVerified: false },
      status: 'PENDING_BILLER_VERIFICATION',
      salesmanRemarks: b.remarks ? String(b.remarks) : undefined,
      submittedAt: now,
      auditHistory: [
        { timestamp: now, actorName: actor.name, actorRole: actor.role, action: 'SUBMITTED', note: `Total ₹${totalCollected} · Cash Submitted ₹${cashSubmitted}` },
      ],
    };
    state.employeeCollectionClosings.unshift(closing);
    pushNotif(state, {
      title: `Daily Collection Closing: ${emp.name}`,
      message: `${emp.name} submitted ₹${totalCollected.toLocaleString('en-IN')} closing for ${date}.`,
      hindiMessage: `${emp.name} ने ${date} की ₹${totalCollected.toLocaleString('en-IN')} कलेक्शन क्लोजिंग सत्यापन हेतु भेजी है।`,
      type: 'SYSTEM',
      targetRole: 'BILLER',
      relatedId: closing.id,
    });
    pushAudit(state, actor, 'COLLECTION_CLOSING', `Submitted Collection Closing (${emp.name} · ${date})`, `Total ₹${totalCollected} · Cash Submitted ₹${cashSubmitted}`, {
      module: 'COLLECTIONS',
      relatedId: closing.id,
      amount: totalCollected,
    });
    saveState(state);
    res.status(201).json({ closing, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/collection-closings/:id/verify', requireAuth, requireRoles('BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const closing = state.employeeCollectionClosings.find((c) => c.id === req.params.id);
    if (!closing) {
      res.status(404).json({ error: 'Collection closing record not found.' });
      return;
    }
    if (closing.status === 'CLOSED' && !isAdminRole(actor.role)) {
      res.status(423).json({ error: 'यह क्लोजिंग लॉक/बंद हो चुकी है। सुधार केवल Admin अनुमति से संभव है।' });
      return;
    }
    const b = req.body || {};
    const action = String(b.action || 'VERIFY') as 'VERIFY' | 'REJECT' | 'CLARIFICATION' | 'CLOSE';
    const now = new Date().toISOString();

    if (action === 'REJECT' || action === 'CLARIFICATION') {
      const reason = String(b.discrepancyRemarks || b.remarks || '').trim();
      if (!reason) {
        res.status(400).json({ error: 'अस्वीकृति या स्पष्टीकरण मांगने का कारण दर्ज करें।' });
        return;
      }
      closing.discrepancyRemarks = reason;
      closing.status = action === 'REJECT' ? 'DISCREPANCY_FOUND' : 'RECONCILIATION_PENDING';
      closing.verifiedById = actor.id;
      closing.verifiedByName = actor.name;
      closing.verifiedAt = now;
      closing.auditHistory.unshift({ timestamp: now, actorName: actor.name, actorRole: actor.role, action, note: reason });
      pushNotif(state, {
        title: `Closing ${action === 'REJECT' ? 'Rejected' : 'Clarification Needed'}: ${closing.closingDate}`,
        message: `${actor.name}: ${reason}`,
        hindiMessage: `आपकी ${closing.closingDate} की कलेक्शन क्लोजिंग पर बिलर की टिप्पणी: ${reason}`,
        type: 'EMERGENCY',
        targetRole: closing.employeeRole,
        targetUserId: closing.employeeId,
        relatedId: closing.id,
      });
    } else {
      const actualCash = Math.max(0, Number(b.actualCashReceived ?? closing.cashSubmitted));
      const diff = Number((actualCash - closing.cashSubmitted).toFixed(2));
      closing.actualCashReceived = actualCash;
      closing.discrepancyAmount = diff;
      const mv = {
        cashVerified: b.cashVerified !== undefined ? Boolean(b.cashVerified) : true,
        upiVerified: b.upiVerified !== undefined ? Boolean(b.upiVerified) : true,
        bankVerified: b.bankVerified !== undefined ? Boolean(b.bankVerified) : true,
        chequeVerified: b.chequeVerified !== undefined ? Boolean(b.chequeVerified) : true,
        note: b.discrepancyRemarks ? String(b.discrepancyRemarks) : undefined,
      };
      closing.modeVerifications = mv;
      closing.discrepancyRemarks = b.discrepancyRemarks ? String(b.discrepancyRemarks) : closing.discrepancyRemarks;
      closing.verifiedById = actor.id;
      closing.verifiedByName = actor.name;
      closing.verifiedAt = now;

      const allVerified = mv.cashVerified && mv.upiVerified && mv.bankVerified && mv.chequeVerified;
      if (diff !== 0) {
        closing.status = 'DISCREPANCY_FOUND';
      } else if (action === 'CLOSE' && allVerified) {
        closing.status = 'CLOSED';
        closing.closedById = actor.id;
        closing.closedByName = actor.name;
        closing.closedAt = now;
      } else if (allVerified) {
        closing.status = 'VERIFIED';
      } else {
        closing.status = 'PARTIALLY_VERIFIED';
      }
      closing.auditHistory.unshift({
        timestamp: now,
        actorName: actor.name,
        actorRole: actor.role,
        action: closing.status,
        note: `Actual Cash ₹${actualCash} (Diff: ₹${diff})`,
      });

      // Settle pending Salesman CASH collections linked to this closing or same-day salesman when cashVerified is true & closing verified/closed
      if (mv.cashVerified && (closing.status === 'VERIFIED' || closing.status === 'CLOSED')) {
        const entryIdSet = new Set(closing.collectionEntryIds || []);
        const settledRetailerIds = new Set<string>();
        state.salesmanCollectionEntries.forEach((sc) => {
          const matchesId = entryIdSet.size > 0 && entryIdSet.has(sc.id);
          const matchesDaySalesman =
            entryIdSet.size === 0 &&
            sc.salesmanId === closing.employeeId &&
            sc.collectionDate === closing.closingDate &&
            sc.mode === 'CASH';
          if ((matchesId || matchesDaySalesman) && sc.mode === 'CASH' && sc.verificationStatus !== 'VERIFIED') {
            sc.verificationStatus = 'VERIFIED';
            sc.handoverStatus = 'VERIFIED';
            sc.verifiedById = actor.id;
            sc.verifiedByName = actor.name;
            sc.verifiedAt = now;
            const linkedPay = state.payments.find(
              (p) =>
                p.receiptNumber === sc.receiptNumber ||
                (sc.systemCollectionReceiptNumber && p.systemCollectionReceiptNumber === sc.systemCollectionReceiptNumber)
            );
            if (linkedPay && linkedPay.status !== 'VERIFIED') {
              const prevBal = calculateShopkeeperOutstanding(state, linkedPay.retailerId).currentOutstanding;
              if (linkedPay.previousOutstandingSnapshot === undefined) linkedPay.previousOutstandingSnapshot = prevBal;
              const officialRcpt = nextFinancialYearReceiptNumber('MI/RCPT');
              linkedPay.receiptNumber = officialRcpt;
              sc.receiptNumber = officialRcpt;
              linkedPay.status = 'VERIFIED';
              linkedPay.verificationStatus = 'VERIFIED';
              linkedPay.verifiedById = actor.id;
              linkedPay.verifiedByName = actor.name;
              linkedPay.verifiedAt = now;
              settledRetailerIds.add(linkedPay.retailerId);
              state.paymentVerificationHistory.unshift({
                id: `pvh-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                paymentId: linkedPay.id,
                receiptNumber: officialRcpt,
                retailerId: linkedPay.retailerId,
                retailerName: linkedPay.retailerName,
                previousStatus: 'PENDING_CLOSING',
                newStatus: 'VERIFIED',
                action: 'VERIFY',
                remarks: `Settled via Daily Collection Closing ${closing.closingNumber}`,
                actorId: actor.id,
                actorName: actor.name,
                actorRole: actor.role,
                timestamp: now,
              });
            }
          }
        });
        settledRetailerIds.forEach((rid) => {
          const rem = syncRetailerOutstandingFromLedger(state, rid);
          state.payments.forEach((p) => {
            if (p.retailerId === rid && p.verifiedAt === now) {
              p.remainingOutstandingSnapshot = rem;
              pushNotif(state, {
                title: `Cash Payment Verified: ${p.receiptNumber}`,
                message: `Your cash payment of ₹${p.amount} has been verified (${p.receiptNumber}). Current Balance: ₹${rem}.`,
                hindiMessage: `आपका ₹${p.amount} नकद भुगतान क्लोजिंग में सत्यापित हो गया (रसीद: ${p.receiptNumber})।`,
                type: 'PAYMENT',
                targetRole: 'RETAILER',
                targetUserId: state.users.find((u) => u.retailerId === rid)?.id,
                relatedId: p.id,
              });
            }
          });
        });
      }
    }

    pushAudit(state, actor, 'COLLECTION_CLOSING', `${action} Closing (${closing.employeeName} · ${closing.closingDate})`, `Actual Cash: ₹${closing.actualCashReceived} · Diff: ₹${closing.discrepancyAmount || 0}`, {
      module: 'COLLECTIONS',
      relatedId: closing.id,
      status: closing.status,
      amount: closing.actualCashReceived,
    });
    saveState(state);
    res.json({ closing, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/collection-closings/:id/reopen', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const allowedRoles = state.companySettings.collectionClosingSettings?.reopenClosedAccountRoles || ['ADMIN', 'SUPER_ADMIN'];
    if (actor.role !== 'SUPER_ADMIN') {
      if (actor.role === 'ADMIN' && !allowedRoles.includes('ADMIN')) {
        res.status(403).json({ error: 'Only Super Admin may reopen closed daily accounts under current Collection Settings.' });
        return;
      }
      if (actor.role === 'BILLER') {
        if (!allowedRoles.includes('BILLER') || !hasBillerWorkPerm(actor, 'reopenClosedDayClosing').allowed) {
          res.status(403).json({ error: 'Biller is not authorized to reopen closed collection accounts.' });
          return;
        }
      }
    }
    const closing = state.employeeCollectionClosings.find((c) => c.id === req.params.id);
    if (!closing) {
      res.status(404).json({ error: 'Collection closing record not found.' });
      return;
    }
    const reason = String(req.body?.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'लॉक की गई क्लोजिंग को पुनः खोलने के लिए कारण दर्ज करना अनिवार्य है।' });
      return;
    }
    const prevStatus = closing.status;
    const now = new Date().toISOString();
    closing.status = 'RECONCILIATION_PENDING';
    closing.reopenHistory = [
      ...(closing.reopenHistory || []),
      { timestamp: now, actorName: actor.name, reason },
    ];
    closing.auditHistory.unshift({ timestamp: now, actorName: actor.name, actorRole: actor.role, action: 'REOPENED', note: reason });
    pushAudit(state, actor, 'COLLECTION_CLOSING', `Reopened Closing (${closing.employeeName} · ${closing.closingDate})`, reason, {
      module: 'COLLECTIONS',
      relatedId: closing.id,
      reason,
      oldValue: prevStatus,
      newValue: 'RECONCILIATION_PENDING',
      changeType: 'RESTRICTED_CORRECTION',
    });
    saveState(state);
    res.json({ closing, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Section 7E: Delivery Discrepancy Resolution
  app.post('/api/delivery-discrepancies/:id/resolve', requireAuth, requireRoles('BILLER', 'ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const disc = state.deliveryDiscrepancies.find((d) => d.id === req.params.id);
    if (!disc) {
      res.status(404).json({ error: 'Discrepancy record not found.' });
      return;
    }
    const resolutionNote = String(req.body?.resolutionNote || '').trim();
    const nextStatus = String(req.body?.status || 'RESOLVED') as DeliveryDiscrepancyRecord['status'];
    if (!resolutionNote) {
      res.status(400).json({ error: 'Resolution note is required.' });
      return;
    }
    disc.status = nextStatus;
    disc.resolutionNote = resolutionNote;
    disc.resolvedById = actor.id;
    disc.resolvedByName = actor.name;
    disc.resolvedAt = new Date().toISOString();
    pushAudit(state, actor, 'DELIVERY_DISCREPANCY', `Resolved Discrepancy ${disc.orderNumber}`, resolutionNote, {
      module: 'DELIVERY',
      relatedId: disc.id,
      status: disc.status,
      shopkeeperName: disc.retailerName,
    });
    saveState(state);
    res.json({ discrepancy: disc, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Section 8B: Credit Agreements & Written Acknowledgments (Never OTP alone)
  app.get('/api/credit-agreements', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const billerCreditAllowed = actor.role !== 'BILLER' || hasBillerWorkPerm(actor, 'creditOrderHandling').allowed;
    const list =
      isAdminRole(actor.role) || (actor.role === 'BILLER' && billerCreditAllowed)
        ? state.creditAgreements
        : actor.role === 'BILLER'
        ? state.creditAgreements.map((ca) => ({ ...ca, creditLimit: 0 }))
        : actor.role === 'RETAILER'
        ? state.creditAgreements
            .filter((ca) => ca.retailerId === actor.retailerId)
            .map((ca) => ({ ...ca, creditLimit: 0 }))
        : actor.role === 'SALESMAN'
        ? state.creditAgreements.filter((ca) => state.retailers.some((r) => r.id === ca.retailerId && r.assignedSalesmanId === actor.id))
        : [];
    res.json({ agreements: list });
  });

  app.post('/api/credit-agreements', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'creditOrderHandling');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const b = req.body || {};
    const retailer = state.retailers.find((r) => r.id === String(b.retailerId || ''));
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    const now = new Date().toISOString();
    const existingForRet = state.creditAgreements.filter((ca) => ca.retailerId === retailer.id);
    const verNum = `v${existingForRet.length + 1}.0`;
    existingForRet.forEach((ca) => {
      if (ca.status === 'ACTIVE') ca.status = 'RENEWED';
    });

    const agreement: CreditAgreementRecord = {
      id: `ca-${Date.now()}`,
      agreementNumber: `CRD-${new Date().getFullYear()}-${String(state.creditAgreements.length + 1).padStart(4, '0')}`,
      retailerId: retailer.id,
      retailerCode: retailer.retailerCode,
      shopName: retailer.shopName,
      ownerName: String(b.ownerName || retailer.ownerName),
      authorizedPerson: b.authorizedPerson ? String(b.authorizedPerson) : retailer.ownerName,
      address: String(b.address || `${retailer.address}, ${retailer.village}`),
      mobile: String(b.mobile || retailer.phone),
      gstNumber: b.gstin ? String(b.gstin) : retailer.gstNumber,
      creditLimit: Number(b.creditLimit ?? retailer.creditLimit),
      allowedCreditDays: Number(b.creditPeriodDays ?? retailer.allowedCreditDays ?? 30),
      dueTerms: String(b.paymentDueTerms || 'Payment due strictly within agreed credit days against BUSY Tax Invoice.'),
      latePaymentTerms: String(b.latePaymentTerms || 'Subject to mutually agreed commercial terms and applicable law.'),
      disputeResolution: String(b.disputeResolutionProcess || 'Written notice within 48 hours of delivery; subject to local jurisdiction.'),
      agreementDate: String(b.agreementDate || now.slice(0, 10)),
      versionNumber: verNum,
      status: 'ACTIVE',
      digitalAcknowledged: Boolean(b.digitalAcknowledged),
      acknowledgedAt: b.digitalAcknowledged ? now : undefined,
      acknowledgedByName: b.digitalAcknowledged ? String(b.acknowledgedByName || retailer.ownerName) : undefined,
      signatureImageUrl: b.signatureDataUrl ? String(b.signatureDataUrl) : undefined,
      authorizedSignatoryName: String(b.authorizedSignatory || actor.name),
      pdfGeneratedAt: now,
      renewalHistory: existingForRet.length > 0 ? [{ versionNumber: verNum, renewedAt: now, renewedBy: actor.name, note: b.renewalNote ? String(b.renewalNote) : 'Renewed agreement' }] : undefined,
      createdById: actor.id,
      createdByName: actor.name,
      createdAt: now,
    };
    state.creditAgreements.unshift(agreement);
    retailer.allowedCreditDays = agreement.allowedCreditDays;
    retailer.creditStartDate = agreement.agreementDate;
    retailer.specialCreditInstructions = `Agreement ${verNum} (${agreement.digitalAcknowledged ? 'Signed' : 'Pending Signature'})`;

    pushNotif(state, {
      title: `Payment Terms Agreement ${verNum} Ready`,
      message: `Written Payment Terms Agreement (${agreement.allowedCreditDays} days payment terms) is ready for your confirmation.`,
      hindiMessage: `आपकी भुगतान शर्तों का लिखित अनुबंध (${agreement.allowedCreditDays} दिन) तैयार है। कृपया समीक्षा कर स्वीकृति दें।`,
      type: 'SYSTEM',
      targetRole: 'RETAILER',
      targetUserId: state.users.find((u) => u.retailerId === retailer.id)?.id,
      relatedId: agreement.id,
    });
    pushAudit(state, actor, 'CREDIT_AGREEMENT', `Created Credit Agreement ${verNum} (${retailer.shopName})`, `Limit ₹${agreement.creditLimit} · ${agreement.allowedCreditDays} days`, {
      module: 'CREDIT',
      relatedId: agreement.id,
      shopkeeperName: retailer.shopName,
      village: retailer.village,
    });
    saveState(state);
    res.status(201).json({ agreement, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/credit-agreements/:id/acknowledge', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const agreement = state.creditAgreements.find((ca) => ca.id === req.params.id);
    if (!agreement) {
      res.status(404).json({ error: 'Credit agreement not found.' });
      return;
    }
    if (actor.role === 'RETAILER' && actor.retailerId !== agreement.retailerId) {
      res.status(403).json({ error: 'Unauthorized.' });
      return;
    }
    const sig = req.body?.signatureDataUrl ? String(req.body.signatureDataUrl) : agreement.signatureImageUrl;
    const ackName = String(req.body?.acknowledgedByName || actor.name).trim();
    if (!sig && !req.body?.writtenConfirmationChecked) {
      res.status(400).json({ error: 'लिखित क्रेडिट समझौते की पुष्टि या हस्ताक्षर (Signature) आवश्यक है।' });
      return;
    }
    const now = new Date().toISOString();
    agreement.signatureImageUrl = sig;
    agreement.digitalAcknowledged = true;
    agreement.acknowledgedAt = now;
    agreement.acknowledgedByName = ackName;
    agreement.status = 'ACTIVE';
    const ret = state.retailers.find((r) => r.id === agreement.retailerId);
    if (ret) ret.specialCreditInstructions = `Agreement ${agreement.versionNumber} Signed by ${ackName}`;

    pushAudit(state, actor, 'CREDIT_AGREEMENT', `Signed Credit Agreement ${agreement.versionNumber} (${agreement.shopName})`, `Acknowledged by ${ackName}`, {
      module: 'CREDIT',
      relatedId: agreement.id,
      shopkeeperName: agreement.shopName,
    });
    saveState(state);
    res.json({ agreement, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Section 8D & 8F: Payment Reminders & Recovery Follow-ups
  app.get('/api/payment-reminders', requireAuth, (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const list =
      isAdminRole(actor.role) || actor.role === 'BILLER'
        ? state.paymentReminders
        : actor.role === 'SALESMAN'
        ? state.paymentReminders.filter((pr) => state.retailers.some((r) => r.id === pr.retailerId && r.assignedSalesmanId === actor.id))
        : [];
    res.json({ reminders: list });
  });

  app.post('/api/payment-reminders', requireAuth, requireRoles('ADMIN', 'BILLER', 'SALESMAN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const b = req.body || {};
    const retailer = state.retailers.find((r) => r.id === String(b.retailerId || ''));
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    const channel = String(b.channel || 'CALL_FOLLOWUP') as PaymentReminderRecord['channel'];
    const notes = String(b.notes || b.messageSummary || '').trim();
    if (!notes) {
      res.status(400).json({ error: 'रिमाइंडर / फॉलो-अप विवरण दर्ज करना अनिवार्य है।' });
      return;
    }
    const overdueDays = Number(b.overdueDays ?? 0);
    const tier: OverdueTierKey = b.overdueTier || computeOverdueTier(overdueDays);
    const now = new Date().toISOString();
    const rec: PaymentReminderRecord = {
      id: `prem-${Date.now()}`,
      retailerId: retailer.id,
      shopName: retailer.shopName,
      orderId: b.orderId ? String(b.orderId) : undefined,
      invoiceNumber: b.busyInvoiceNumber ? String(b.busyInvoiceNumber) : b.invoiceNumber ? String(b.invoiceNumber) : undefined,
      overdueTier: tier,
      overdueDays,
      outstandingAmount: Number(b.outstandingAmount ?? retailer.busyOutstandingAmount ?? retailer.currentDue ?? 0),
      channel,
      messageSummary: notes,
      promiseDate: b.promiseToPayDate ? String(b.promiseToPayDate) : b.promiseDate ? String(b.promiseDate) : undefined,
      promiseAmount: b.commitmentAmount ? Number(b.commitmentAmount) : b.promiseAmount ? Number(b.promiseAmount) : undefined,
      disputeReason: b.disputeReason ? String(b.disputeReason) : undefined,
      settlementNote: b.settlementNote ? String(b.settlementNote) : undefined,
      nextFollowUpDate: b.nextFollowUpDate ? String(b.nextFollowUpDate) : undefined,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      createdAt: now,
    };
    state.paymentReminders.unshift(rec);
    pushAudit(state, actor, 'CREDIT_REMINDER', `${channel} Reminder (${retailer.shopName})`, notes, {
      module: 'CREDIT',
      relatedId: rec.id,
      shopkeeperName: retailer.shopName,
      village: retailer.village,
      amount: rec.outstandingAmount,
    });
    saveState(state);
    res.status(201).json({ reminder: rec, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/payment-reminders/:id/resolve', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const rec = state.paymentReminders.find((r) => r.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Reminder record not found.' });
      return;
    }
    rec.settlementNote = req.body?.resolutionNotes ? String(req.body.resolutionNotes) : String(req.body?.settlementNote || 'Settled');
    pushAudit(state, actor, 'CREDIT_REMINDER', `Settled Reminder (${rec.shopName})`, rec.settlementNote, {
      module: 'CREDIT',
      relatedId: rec.id,
      shopkeeperName: rec.shopName,
    });
    saveState(state);
    res.json({ reminder: rec, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Section 8G: Exportable Shopkeeper Credit File (with official BUSY ledger disclaimer)
  app.get('/api/retailers/:id/credit-file', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const p = hasBillerWorkPerm(actor, 'creditOrderHandling');
      if (!p.allowed) {
        res.status(403).json({ error: p.reason });
        return;
      }
    }
    const retailer = state.retailers.find((r) => r.id === req.params.id);
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }
    const orders = state.orders.filter((o) => o.retailerId === retailer.id);
    const payments = state.payments.filter((p) => p.retailerId === retailer.id);
    const agreements = state.creditAgreements.filter((ca) => ca.retailerId === retailer.id);
    const deliveryProofs = state.deliveryProofs.filter((dp) => dp.retailerId === retailer.id);
    const reminders = state.paymentReminders.filter((pr) => pr.retailerId === retailer.id);
    const discrepancies = state.deliveryDiscrepancies.filter((dd) => dd.retailerId === retailer.id);
    res.json({
      generatedAt: new Date().toISOString(),
      busyDisclaimer:
        'OFFICIAL ACCOUNTING NOTICE: Monika Industries uses BUSY Enterprises 21 for official GST accounting and party ledger balances. Only BUSY-verified outstanding balances are treated as final.',
      retailer: sanitizeRetailerForViewer(retailer, actor.role, req.effectivePermissions, actor),
      agreements,
      orders: orders.map((o) => ({
        orderNumber: o.orderNumber,
        createdAt: o.createdAt,
        busyInvoiceNumber: o.busyInvoiceNumber,
        busyInvoiceDate: o.busyInvoiceDate,
        busyInvoiceAmount: o.busyInvoiceAmount ?? o.totalAmount,
        paymentType: o.paymentType,
        status: o.status,
        deliveredAt: o.deliveredAt,
        deliveryOtpVerified: o.deliveryOtpVerified,
        receiverName: o.receiverName,
        acknowledgementPhoto: o.acknowledgementPhoto,
      })),
      deliveryProofs,
      payments,
      reminders,
      discrepancies,
    });
  });

  // Section 9B: CMS Policy Documents Manager (Privacy, Return/Damage, Delivery, Credit Terms, Help/Support)
  app.get('/api/cms-policies', (_req, res) => {
    const state = loadState();
    res.json({ policies: state.cmsPolicyDocuments.filter((p) => p.status === 'PUBLISHED') });
  });

  app.put('/api/cms-policies/:key', requireAuth, requireRoles('ADMIN', 'DESIGN_MANAGER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (actor.role === 'DESIGN_MANAGER' && actor.designPermissions?.editContactFooterInfo === false && actor.designPermissions?.publishContent === false) {
      res.status(403).json({ error: 'CMS Policy संपादित करने की अनुमति नहीं है।' });
      return;
    }
    const state = loadState();
    const key = String(req.params.key || '').toUpperCase() as CmsPolicyKey;
    const validKeys: CmsPolicyKey[] = ['PRIVACY_POLICY', 'RETURN_DAMAGE_POLICY', 'DELIVERY_POLICY', 'CREDIT_TERMS_DISPLAY', 'SHOPKEEPER_HELP_SUPPORT'];
    if (!validKeys.includes(key)) {
      res.status(400).json({ error: 'Invalid policy key.' });
      return;
    }
    const b = req.body || {};
    const now = new Date().toISOString();
    let doc = state.cmsPolicyDocuments.find((p) => p.key === key);
    const prevStatus = doc?.status || 'NONE';
    const prevVersion = doc?.versionNumber || 'v0.0';
    if (!doc) {
      doc = {
        id: `pol-${Date.now()}`,
        key,
        title: String(b.title || key),
        titleHi: String(b.titleHi || key),
        content: String(b.content || ''),
        contentHi: String(b.contentHi || b.content || ''),
        versionNumber: String(b.versionNumber || 'v1.0'),
        status: b.status === 'DRAFT' || b.status === 'UNPUBLISHED' ? b.status : 'PUBLISHED',
        visibleOnWebsite: b.visibleOnWebsite !== false,
        visibleInShopkeeperPortal: b.visibleInShopkeeperPortal !== false,
        updatedBy: actor.name,
        updatedAt: now,
        versionHistory: [],
      };
      state.cmsPolicyDocuments.unshift(doc);
    } else {
      const snapshot = {
        id: `polv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        versionNumber: doc.versionNumber,
        title: doc.title,
        titleHi: doc.titleHi,
        content: doc.content,
        contentHi: doc.contentHi,
        status: doc.status,
        savedAt: doc.updatedAt || now,
        savedBy: doc.updatedBy || actor.name,
      };
      doc.versionHistory = [snapshot, ...(doc.versionHistory || [])].slice(0, 15);
      if (b.title !== undefined) doc.title = String(b.title);
      if (b.titleHi !== undefined) doc.titleHi = String(b.titleHi);
      if (b.content !== undefined) doc.content = String(b.content);
      if (b.contentHi !== undefined) doc.contentHi = String(b.contentHi);
      if (b.versionNumber !== undefined) doc.versionNumber = String(b.versionNumber);
      if (b.status !== undefined) doc.status = b.status;
      if (typeof b.visibleOnWebsite === 'boolean') doc.visibleOnWebsite = b.visibleOnWebsite;
      if (typeof b.visibleInShopkeeperPortal === 'boolean') doc.visibleInShopkeeperPortal = b.visibleInShopkeeperPortal;
      doc.updatedBy = actor.name;
      doc.updatedAt = now;
    }
    pushAudit(state, actor, 'POLICY_UPDATE', `Updated Policy ${doc.title}`, `Status: ${prevStatus} → ${doc.status} (${prevVersion} → ${doc.versionNumber}) · Portal Visible: ${doc.visibleInShopkeeperPortal}`, {
      module: 'CMS',
      relatedId: doc.id,
      status: doc.status,
      oldValue: `${prevVersion} (${prevStatus})`,
      newValue: `${doc.versionNumber} (${doc.status})`,
      reason: String(b.reason || 'Policy update'),
      changeType: 'CONFIG_CHANGE',
    });
    saveState(state);
    res.json({ policy: doc, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/cms-policies/:key/restore', requireAuth, requireRoles('ADMIN', 'DESIGN_MANAGER'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    if (actor.role === 'DESIGN_MANAGER' && actor.designPermissions?.editContactFooterInfo === false && actor.designPermissions?.publishContent === false) {
      res.status(403).json({ error: 'CMS Policy रिस्टोर करने की अनुमति नहीं है।' });
      return;
    }
    const state = loadState();
    const key = String(req.params.key || '').toUpperCase() as CmsPolicyKey;
    const versionId = String(req.body?.versionId || '').trim();
    const doc = state.cmsPolicyDocuments.find((p) => p.key === key);
    if (!doc) {
      res.status(404).json({ error: 'Policy document not found.' });
      return;
    }
    const ver = (doc.versionHistory || []).find((v) => v.id === versionId);
    if (!ver) {
      res.status(404).json({ error: 'Requested policy version not found.' });
      return;
    }
    const now = new Date().toISOString();
    const currentSnap = {
      id: `polv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      versionNumber: doc.versionNumber,
      title: doc.title,
      titleHi: doc.titleHi,
      content: doc.content,
      contentHi: doc.contentHi,
      status: doc.status,
      savedAt: doc.updatedAt || now,
      savedBy: doc.updatedBy || actor.name,
    };
    const oldVer = doc.versionNumber;
    doc.versionHistory = [currentSnap, ...(doc.versionHistory || [])].slice(0, 15);
    doc.title = ver.title;
    doc.titleHi = ver.titleHi;
    doc.content = ver.content;
    doc.contentHi = ver.contentHi;
    doc.versionNumber = ver.versionNumber;
    doc.status = ver.status;
    doc.updatedAt = now;
    doc.updatedBy = actor.name;

    pushAudit(state, actor, 'POLICY_UPDATE', `Restored Policy ${doc.title}`, `Restored ${oldVer} → ${ver.versionNumber}`, {
      module: 'CMS',
      relatedId: doc.id,
      oldValue: oldVer,
      newValue: ver.versionNumber,
      reason: String(req.body?.reason || `Restored version ${ver.versionNumber}`),
      changeType: 'CONFIG_CHANGE',
    });
    saveState(state);
    res.json({ policy: doc, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Section 10: Per-Salesman Stock Visibility Toggle
  app.patch('/api/admin/employees/:id/stock-permission', requireAuth, requireRoles('ADMIN'), (req: AuthedRequest, res) => {
    const actor = req.authUser!;
    const state = loadState();
    const emp = state.users.find((u) => u.id === req.params.id);
    if (!emp) {
      res.status(404).json({ error: 'Employee not found.' });
      return;
    }
    const enabled = Boolean(req.body?.enabled);
    emp.viewStockEnabled = enabled;
    pushAudit(state, actor, 'PERMISSION_UPDATE', `Stock Visibility ${enabled ? 'Enabled' : 'Disabled'} (${emp.name})`, `viewStockEnabled=${enabled}`, {
      module: 'PERMISSIONS',
      relatedId: emp.id,
      oldValue: String(!enabled),
      newValue: String(enabled),
    });
    saveState(state);
    res.json({ employee: sanitizeUser(emp, actor.role, actor.id), bootstrap: buildBootstrapForUser(state, actor) });
  });

  // Section 12: Master Operational Report Centre (20 Unified Reports)
  app.get('/api/admin/master-reports', requireAuth, requireRoles('ADMIN', 'BILLER'), (req: AuthedRequest, res) => {
    const state = loadState();
    const fromDate = String(req.query.fromDate || '');
    const toDate = String(req.query.toDate || '');
    const employeeId = String(req.query.employeeId || '');
    const village = String(req.query.village || '').toLowerCase();
    const retailerId = String(req.query.retailerId || '');
    const status = String(req.query.status || '');

    const inDateRange = (iso?: string) => {
      if (!iso) return true;
      const d = iso.slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    };

    const filteredOrders = state.orders.filter(
      (o) =>
        inDateRange(o.createdAt) &&
        (!employeeId || o.salesmanId === employeeId || o.billerId === employeeId || o.packerId === employeeId || o.deliveryBoyId === employeeId) &&
        (!village || o.village.toLowerCase().includes(village)) &&
        (!retailerId || o.retailerId === retailerId) &&
        (!status || o.status === status)
    );
    const filteredVisits = state.shopVisits.filter(
      (v) => inDateRange(v.visitDate) && (!employeeId || v.salesmanId === employeeId) && (!village || v.village.toLowerCase().includes(village)) && (!retailerId || v.retailerId === retailerId)
    );
    const filteredExpenses = state.staffExpenses.filter(
      (e) => inDateRange(e.date) && (!employeeId || e.userId === employeeId) && (!status || e.status === status)
    );
    const filteredClosings = state.employeeCollectionClosings.filter(
      (c) => inDateRange(c.closingDate) && (!employeeId || c.employeeId === employeeId) && (!status || c.status === status)
    );
    const filteredSalesCollections = state.salesmanCollectionEntries.filter(
      (sc) => inDateRange(sc.collectedAt) && (!employeeId || sc.salesmanId === employeeId) && (!village || sc.village.toLowerCase().includes(village)) && (!retailerId || sc.retailerId === retailerId)
    );
    const filteredDiscrepancies = state.deliveryDiscrepancies.filter(
      (dd) => inDateRange(dd.createdAt) && (!employeeId || dd.deliveryBoyId === employeeId) && (!village || dd.village.toLowerCase().includes(village)) && (!retailerId || dd.retailerId === retailerId)
    );
    const filteredReminders = state.paymentReminders.filter(
      (pr) => inDateRange(pr.createdAt) && (!employeeId || pr.actorId === employeeId) && (!retailerId || pr.retailerId === retailerId)
    );

    res.json({
      generatedAt: new Date().toISOString(),
      summary: {
        totalOrders: filteredOrders.length,
        photoOrdersCount: filteredOrders.filter((o) => o.orderMode === 'PHOTO').length,
        manualOrdersCount: filteredOrders.filter((o) => o.orderMode !== 'PHOTO' && o.placedByRole !== 'RETAILER').length,
        shopkeeperSelfOrders: filteredOrders.filter((o) => o.placedByRole === 'RETAILER').length,
        packedOrdersCount: filteredOrders.filter((o) => Boolean(o.packedAt || o.packingCompletedAt)).length,
        pendingPackingOrders: filteredOrders.filter((o) => !o.packedAt && !o.packingCompletedAt && o.status !== 'CANCELLED').length,
        busyInvoicesUploadedCount: filteredOrders.filter((o) => Boolean(o.busyInvoiceNumber)).length,
        pendingBillingOrders: filteredOrders.filter((o) => !o.busyInvoiceNumber && o.status !== 'CANCELLED').length,
        deliveredOrdersCount: filteredOrders.filter((o) => o.status === 'DELIVERED').length,
        partialDeliveredOrdersCount: filteredOrders.filter((o) => o.status === 'PARTIALLY_DELIVERED').length,
        failedDeliveryCount: filteredOrders.filter((o) => o.status === 'FAILED_DELIVERY').length,
        totalVisits: filteredVisits.length,
        totalDiscrepancies: filteredDiscrepancies.length,
        totalReminders: filteredReminders.length,
        pendingApprovalSchemes: state.schemeTemplates.filter((s) => s.status === 'PENDING_APPROVAL').length,
        publishedSchemesCount: state.schemeTemplates.filter((s) => s.status === 'PUBLISHED').length,
        activeWebsiteBannersCount: state.websiteBanners.filter((b) => b.isActive && b.approvalStatus === 'PUBLISHED').length,
        pendingProfileRequestsCount: state.profileUpdateRequests.filter((r) => r.status === 'PENDING').length,
      },
      orders: filteredOrders,
      visits: filteredVisits,
      expenses: filteredExpenses,
      collectionClosings: filteredClosings,
      salesmanCollections: filteredSalesCollections,
      deliveryOtpAttempts: state.deliveryOtpAttempts.filter((a) => inDateRange(a.timestamp)),
      deliveryDiscrepancies: filteredDiscrepancies,
      creditRetailers: state.retailers.filter((r) => r.creditFacilityEnabled || r.paymentType === 'CREDIT'),
      paymentReminders: filteredReminders,
      schemeTemplates: state.schemeTemplates,
      profileUpdateRequests: state.profileUpdateRequests,
      websiteBanners: state.websiteBanners,
      auditLogs: state.auditLogs.filter((a) => inDateRange(a.serverTime || '')),
    });
  });

  registerEnterpriseRoutes(app, {
    requireAuth,
    requireRoles,
    getTokenFromReq,
    pushAudit,
    pushNotif,
    hasBillerWorkPerm,
  });

  registerTerritoryDeliveryRoutes(app, {
    requireAuth,
    requireRoles,
    pushAudit,
    pushNotif,
    hasBillerWorkPerm,
    isUtrDuplicate,
  });

  registerErpUpgradeRoutes(app, {
    requireAuth,
    requireRoles,
    pushAudit,
    pushNotif,
    emitRealtimeEvent,
  });

  registerKycAndTrackingRoutes(app, {
    requireAuth,
    requireRoles,
    pushAudit,
    pushNotif,
    hasBillerWorkPerm,
    emitRealtimeEvent,
  });

  registerPaymentGatewayAndClosingRoutes(app, {
    requireAuth,
    requireRoles,
    pushAudit,
    pushNotif,
    hasBillerWorkPerm,
    isShopAssignedToSalesman: isShopAssignedToSalesmanServer,
  });

  registerEmployeeKycAndTermsRoutes(app, {
    requireAuth,
    requireRoles,
    pushAudit,
    pushNotif,
    hasBillerWorkPerm,
  });

  registerStockPnlDaybookRoutes(app, {
    requireAuth,
    requireRoles,
    pushAudit,
    pushNotif,
    hasBillerWorkPerm,
  });

  registerPackingEnhancedRoutes(app, {
    requireAuth,
    requireRoles,
    pushAudit,
    pushNotif,
    emitRealtimeEvent,
  });

  registerTeamChatRoutes(app, {
    requireAuth,
    getTokenFromReq,
    pushAudit,
    pushNotif,
  });

  registerRetailerAnnouncementsRoutes(app, {
    requireAuth,
    pushAudit,
    pushNotif,
    emitRealtimeEvent,
  });

  registerOfflineSyncRoutes(app, {
    requireAuth,
    requireRoles,
    pushAudit,
    pushNotif,
    emitRealtimeEvent,
    isShopAssignedToSalesman: isShopAssignedToSalesmanServer,
  });

  registerDeliveryReportsRoutes(app, {
    requireAuth,
    requireRoles,
    hasBillerWorkPerm,
    pushAudit,
  });

  registerBillerWorkflowRoutes(app, {
    requireAuth,
    requireRoles,
    pushAudit,
    pushNotif,
    hasBillerWorkPerm,
  });

  const server = http.createServer(app);
  initTeamChatWsServer(server);

  // Frontend Hosting (Vite dev middlewares in development, static dist in production)
  const isProd = process.env.NODE_ENV === 'production';
  if (isProd && fs.existsSync(path.resolve(process.cwd(), 'dist'))) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || /\.[a-zA-Z0-9]+$/.test(req.path)) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server },
        hmr: process.env.DISABLE_HMR === 'true' ? false : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Monika Industries ERP Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
