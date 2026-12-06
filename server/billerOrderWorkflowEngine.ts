import crypto from 'node:crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import {
  db,
  loadState,
  saveState,
  buildBootstrapForUser,
  listExternalUpiSubmissions,
  type DbState,
} from './db.ts';
import type { StoredUser } from './seedData.ts';
import type {
  Order,
  OrderStatus,
  OrderPrimaryWorkflowStage,
  BillerWorkflowSectionId,
  OrderSourceFilter,
  OrderIssueHoldType,
  OrderWorkflowHistoryEntry,
  BillerWorkflowOrderRow,
  BillerWorkflowPaymentPendingItem,
  BillerWorkflowDiscussionItem,
  BillerWorkflowCounts,
  BillerWorkflowQueryResponse,
  UserRole,
  AuditLogEntry,
  AppNotification,
} from '../src/types/index.ts';

type AuthedRequest = Request & { authUser?: StoredUser };

export interface BillerOrderWorkflowEngineContext {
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
}

const PRIMARY_STAGES: OrderPrimaryWorkflowStage[] = [
  'NEW_PENDING',
  'PACKING_IN_PROGRESS',
  'PACKED_BILL_PENDING',
  'BILLING_IN_PROGRESS',
  'READY_FOR_DELIVERY',
  'DELIVERY_ASSIGNED',
  'OUT_FOR_DELIVERY',
  'DELIVERED_COMPLETED',
  'ISSUES_HOLD',
  'CANCELLED_RETURNED',
];

const ACTIVE_WORKFLOW_STAGES = new Set<OrderPrimaryWorkflowStage>([
  'NEW_PENDING',
  'PACKING_IN_PROGRESS',
  'PACKED_BILL_PENDING',
  'BILLING_IN_PROGRESS',
  'READY_FOR_DELIVERY',
  'DELIVERY_ASSIGNED',
  'OUT_FOR_DELIVERY',
  'ISSUES_HOLD',
]);

/**
 * Normalizes order creation source into one of 3 clean filter buckets.
 * Source is strictly a filter attribute — never a mixed status queue.
 */
export function normalizeOrderSource(order: Order): 'SHOPKEEPER' | 'SALESMAN' | 'BILLER' {
  if (
    order.placedByRole === 'RETAILER' ||
    order.placedByRole === 'REORDER' ||
    order.orderSource === 'SHOPKEEPER_SELF'
  ) {
    return 'SHOPKEEPER';
  }
  if (
    order.placedByRole === 'BILLER' ||
    order.placedByRole === 'ADMIN' ||
    order.orderSource === 'BILLER_DIRECT' ||
    order.orderSource === 'ADMIN'
  ) {
    return 'BILLER';
  }
  return 'SALESMAN';
}

/**
 * SINGLE AUTHORITATIVE CLASSIFIER — ONE ORDER, ONE PRIMARY WORKFLOW SECTION.
 * Every order maps to EXACTLY ONE primary workflow stage in strict precedence order.
 * It is mathematically impossible for an order to appear in two primary stages simultaneously.
 */
export function classifyOrderPrimaryWorkflowStage(order: Order): OrderPrimaryWorkflowStage {
  const statusStr = String(order.status || '').toUpperCase();

  // 1. Cancelled / Returned (permanent terminal history)
  if (statusStr === 'CANCELLED' || statusStr === 'REJECTED' || statusStr === 'RETURNED') {
    return 'CANCELLED_RETURNED';
  }

  // 2. Blocking Issues / Hold / Exceptions
  const hasOpenClarification = (order.packingClarifications || []).some((c) => c.status === 'OPEN');
  if (
    Boolean(order.issueHoldState?.isBlocked) ||
    order.packingPriority === 'HOLD' ||
    Boolean(order.deliveryOnHold) ||
    Boolean(order.isHoldOrder) ||
    statusStr === 'PACKING_CORRECTION_PENDING' ||
    statusStr === 'FAILED_DELIVERY' ||
    statusStr === 'PARTIALLY_DELIVERED' ||
    order.packingVerificationStatus === 'MISMATCH_FOUND' ||
    Boolean(order.postBillCorrectionPending) ||
    hasOpenClarification
  ) {
    return 'ISSUES_HOLD';
  }

  // 3. Delivered / Completed (strictly separated from all active orders)
  if (statusStr === 'DELIVERED') {
    return 'DELIVERED_COMPLETED';
  }

  // 4. Out for Delivery
  if (statusStr === 'OUT_FOR_DELIVERY') {
    return 'OUT_FOR_DELIVERY';
  }

  // 5. Delivery Assigned (assigned to Delivery Boy, not yet out for delivery)
  if (
    statusStr === 'DELIVERY_SCHEDULED' ||
    (Boolean(order.busyInvoiceNumber) && Boolean(order.deliveryBoyId))
  ) {
    return 'DELIVERY_ASSIGNED';
  }

  // 6. Bills Generated – Ready for Delivery (bill generated, Delivery Boy NOT yet assigned)
  if (Boolean(order.busyInvoiceNumber) || statusStr === 'BILLED_DISPATCHED') {
    return 'READY_FOR_DELIVERY';
  }

  // 7. Billing In Progress (Biller actively processing bill, not yet finalized)
  if (statusStr === 'BILLING_IN_PROGRESS' || Boolean(order.billingInProgressAt)) {
    return 'BILLING_IN_PROGRESS';
  }

  // 8. Packed – Bill Pending (packing completed, bill NOT yet started or generated)
  if (
    statusStr === 'PACKED' ||
    statusStr === 'PENDING_BILLING' ||
    Boolean(order.packedAt) ||
    Boolean(order.packingCompletedAt)
  ) {
    return 'PACKED_BILL_PENDING';
  }

  // 9. Packing In Progress (only orders whose packing has actually started)
  if (statusStr === 'PACKING_IN_PROGRESS') {
    return 'PACKING_IN_PROGRESS';
  }

  // 10. New / Pending Orders (newly received Shopkeeper, Salesman, or Biller orders not yet started by Packer)
  return 'NEW_PENDING';
}

export function getOrderLastUpdatedAt(order: Order): string {
  const candidates = [
    order.updatedAt,
    order.deliveredAt,
    order.deliveryStartedAt,
    order.assignedAt,
    order.billingCompletedAt,
    order.billingInProgressAt,
    order.packingCompletedAt,
    order.packedAt,
    order.packingStartedAt,
    order.issueHoldState?.resolvedAt,
    order.issueHoldState?.raisedAt,
    order.statusTimeline && order.statusTimeline.length > 0
      ? order.statusTimeline[order.statusTimeline.length - 1]?.timestamp
      : undefined,
    order.createdAt,
  ].filter((x): x is string => Boolean(x));

  if (candidates.length === 0) return new Date().toISOString();
  return candidates.sort((a, b) => b.localeCompare(a))[0];
}

export function getOrderResponsibleEmployee(order: Order, stage: OrderPrimaryWorkflowStage): string {
  switch (stage) {
    case 'NEW_PENDING':
      return order.salesmanName || (normalizeOrderSource(order) === 'SHOPKEEPER' ? 'Shopkeeper Self' : 'Biller Desk');
    case 'PACKING_IN_PROGRESS':
      return order.packerName || order.assignedPackerName || order.selfPackingByName || 'Packer Active';
    case 'PACKED_BILL_PENDING':
      return order.selfPackingByName || order.packerName || 'Packer Completed';
    case 'BILLING_IN_PROGRESS':
      return order.billingStartedByName || order.billerName || 'Biller Active';
    case 'READY_FOR_DELIVERY':
      return order.billerName || 'Biller (Assign Delivery)';
    case 'DELIVERY_ASSIGNED':
    case 'OUT_FOR_DELIVERY':
    case 'DELIVERED_COMPLETED':
      return order.deliveryBoyName || order.billerName || 'Delivery Desk';
    case 'ISSUES_HOLD':
      return (
        order.issueHoldState?.responsibleEmployeeName ||
        order.packingHoldInfo?.heldByName ||
        order.deliveryBoyName ||
        order.packerName ||
        order.billerName ||
        'Biller Review'
      );
    case 'CANCELLED_RETURNED':
    default:
      return order.billerName || order.salesmanName || 'Office';
  }
}

export function getOrderIssueSummary(
  order: Order,
  stage: OrderPrimaryWorkflowStage
): BillerWorkflowOrderRow['issueSummary'] {
  if (stage !== 'ISSUES_HOLD') return undefined;

  if (order.issueHoldState?.isBlocked) {
    return {
      issueType: order.issueHoldState.issueType,
      reason: order.issueHoldState.reason,
      responsibleEmployeeName:
        order.issueHoldState.responsibleEmployeeName || order.issueHoldState.raisedByName || 'Assigned Staff',
      raisedAt: order.issueHoldState.raisedAt,
      actionRequired: order.issueHoldState.actionRequired || 'Review issue & restore to workflow',
      previousWorkflowStage: order.issueHoldState.previousWorkflowStage,
    };
  }

  const openClar = (order.packingClarifications || []).find((c) => c.status === 'OPEN');
  if (openClar) {
    return {
      issueType: 'QUANTITY_MISMATCH',
      reason: openClar.issueDescription || openClar.requiredClarification || 'Packing clarification requested',
      responsibleEmployeeName: openClar.submittedByName || order.packerName || 'Packer',
      raisedAt: openClar.submittedAt || getOrderLastUpdatedAt(order),
      actionRequired: 'Respond to clarification & resume packing',
      previousWorkflowStage: order.packedAt ? 'PACKED_BILL_PENDING' : 'PACKING_IN_PROGRESS',
    };
  }

  if (order.packingPriority === 'HOLD' || order.isHoldOrder) {
    return {
      issueType: 'PACKING_PROBLEM',
      reason: order.holdReason || order.packingHoldInfo?.holdReason || 'Packing put on hold',
      responsibleEmployeeName: order.packingHoldInfo?.heldByName || order.packerName || 'Packer',
      raisedAt: order.packingHoldInfo?.heldAt || getOrderLastUpdatedAt(order),
      actionRequired: 'Resolve packing hold or reassign packer',
      previousWorkflowStage: order.packingStartedAt ? 'PACKING_IN_PROGRESS' : 'NEW_PENDING',
    };
  }

  if (order.deliveryOnHold) {
    return {
      issueType: 'DELIVERY_FAILURE',
      reason: order.deliveryHoldReason || 'Delivery placed on hold',
      responsibleEmployeeName: order.deliveryBoyName || order.billerName || 'Delivery Desk',
      raisedAt: getOrderLastUpdatedAt(order),
      actionRequired: 'Release delivery hold & reschedule',
      previousWorkflowStage: order.deliveryBoyId ? 'DELIVERY_ASSIGNED' : 'READY_FOR_DELIVERY',
    };
  }

  if (order.status === 'FAILED_DELIVERY') {
    return {
      issueType: 'DELIVERY_FAILURE',
      reason: order.failedDeliveryReason || 'Delivery failed at shop',
      responsibleEmployeeName: order.deliveryBoyName || 'Delivery Boy',
      raisedAt: getOrderLastUpdatedAt(order),
      actionRequired: 'Reassign delivery or process return',
      previousWorkflowStage: 'DELIVERY_ASSIGNED',
    };
  }

  if (order.status === 'PARTIALLY_DELIVERED') {
    return {
      issueType: 'SHORT_PARTIAL_DELIVERY',
      reason: order.partialDeliveredReason || 'Partial / short delivery recorded',
      responsibleEmployeeName: order.deliveryBoyName || 'Delivery Boy',
      raisedAt: getOrderLastUpdatedAt(order),
      actionRequired: 'Reconcile short items & close or redispatch',
      previousWorkflowStage: 'DELIVERY_ASSIGNED',
    };
  }

  if (order.status === 'PACKING_CORRECTION_PENDING' || order.packingVerificationStatus === 'MISMATCH_FOUND') {
    return {
      issueType: 'QUANTITY_MISMATCH',
      reason: order.packingMismatchNote || 'Packing mismatch / correction required',
      responsibleEmployeeName: order.packerName || order.selfPackingByName || 'Packer',
      raisedAt: getOrderLastUpdatedAt(order),
      actionRequired: 'Verify mismatch & approve or return for packing',
      previousWorkflowStage: order.packedAt ? 'PACKED_BILL_PENDING' : 'PACKING_IN_PROGRESS',
    };
  }

  if (order.postBillCorrectionPending) {
    return {
      issueType: 'BILLING_ERROR',
      reason: 'Post-bill correction / BUSY amendment pending',
      responsibleEmployeeName: order.billerName || 'Biller',
      raisedAt: getOrderLastUpdatedAt(order),
      actionRequired: 'Complete bill amendment in BUSY & resolve',
      previousWorkflowStage: order.deliveryBoyId ? 'DELIVERY_ASSIGNED' : 'READY_FOR_DELIVERY',
    };
  }

  return {
    issueType: 'OTHER',
    reason: order.holdReason || 'Order requires Biller review',
    responsibleEmployeeName: order.billerName || 'Biller',
    raisedAt: getOrderLastUpdatedAt(order),
    actionRequired: 'Review & resolve exception',
    previousWorkflowStage: 'NEW_PENDING',
  };
}

function getPackingProgressPercent(order: Order): number | undefined {
  const totalItems = order.items?.length || 0;
  if (totalItems === 0) return undefined;
  if (order.packedAt || order.packingCompletedAt || order.status === 'PACKED') return 100;
  const draftItems = order.packingProgressDraft?.itemsDraft || [];
  if (draftItems.length > 0) {
    const doneCount = draftItems.filter(
      (d) => d.packingStatus && d.packingStatus !== 'PENDING'
    ).length;
    return Math.min(99, Math.round((doneCount / totalItems) * 100));
  }
  const itemDone = order.items.filter(
    (it) => it.packingStatus && it.packingStatus !== 'PENDING'
  ).length;
  if (itemDone > 0) {
    return Math.min(99, Math.round((itemDone / totalItems) * 100));
  }
  return order.status === 'PACKING_IN_PROGRESS' ? 10 : 0;
}

function deriveOrderPaymentStatus(
  order: Order,
  billByOrderId: Map<string, { paymentStatus?: string }>,
  pendingPaymentOrderIds: Set<string>
): 'PAID' | 'PARTIAL' | 'UNPAID' | 'PENDING_VERIFICATION' {
  if (pendingPaymentOrderIds.has(order.id)) return 'PENDING_VERIFICATION';
  const bill = billByOrderId.get(order.id);
  const raw = String(bill?.paymentStatus || order.paymentStatus || '').toUpperCase();
  if (raw === 'PAID') return 'PAID';
  if (raw === 'PARTIAL') return 'PARTIAL';
  return 'UNPAID';
}

export function appendWorkflowHistory(
  order: Order,
  entry: Omit<OrderWorkflowHistoryEntry, 'id' | 'timestamp'> & { timestamp?: string }
): void {
  const ts = entry.timestamp || new Date().toISOString();
  const rec: OrderWorkflowHistoryEntry = {
    id: `wfh-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    timestamp: ts,
    fromStage: entry.fromStage,
    toStage: entry.toStage,
    action: entry.action,
    actorId: entry.actorId,
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    note: entry.note,
  };
  order.workflowHistory = [...(order.workflowHistory || []), rec];
  order.primaryWorkflowStage = entry.toStage;
  order.updatedAt = ts;
}

function computeNaturalTargetStatusForStage(
  order: Order,
  stage: OrderPrimaryWorkflowStage
): OrderStatus {
  switch (stage) {
    case 'DELIVERED_COMPLETED':
      return 'DELIVERED';
    case 'OUT_FOR_DELIVERY':
      return 'OUT_FOR_DELIVERY';
    case 'DELIVERY_ASSIGNED':
      return 'DELIVERY_SCHEDULED';
    case 'READY_FOR_DELIVERY':
      return 'BILLED_DISPATCHED';
    case 'BILLING_IN_PROGRESS':
      return 'BILLING_IN_PROGRESS';
    case 'PACKED_BILL_PENDING':
      return 'PACKED';
    case 'PACKING_IN_PROGRESS':
      return 'PACKING_IN_PROGRESS';
    case 'CANCELLED_RETURNED':
      return 'CANCELLED';
    case 'NEW_PENDING':
    default:
      return order.approvedAt ? 'PENDING_PACKING' : 'PENDING_APPROVAL';
  }
}

function buildPendingVerificationItems(state: DbState): BillerWorkflowPaymentPendingItem[] {
  const rows: BillerWorkflowPaymentPendingItem[] = [];
  const retailerMap = new Map(state.retailers.map((r) => [r.id, r]));

  // 1. Cash handovers awaiting verification
  (state.cashHandoverRecords || [])
    .filter((h) => !['VERIFIED', 'APPROVED', 'REJECTED'].includes(String(h.status || '').toUpperCase()))
    .forEach((h) => {
      rows.push({
        id: `ho-${h.id}`,
        sourceId: h.id,
        kind: 'CASH_HANDOVER',
        ref: h.handoverNumber || h.id,
        shopName: `${h.employeeName} Cash Handover`,
        village: h.employeeRole || 'Staff',
        collectorName: h.employeeName,
        mode: 'CASH',
        amount: Number(h.submittedCashAmount ?? h.expectedCashAmount ?? 0),
        date: String(h.date || h.handoverDate || h.submittedAt || '').slice(0, 10),
        status: String(h.status || 'PENDING_VERIFICATION'),
      });
    });

  // 2. Shopkeeper payments (Online/UPI/Cheques awaiting verification/clearance)
  (state.payments || [])
    .filter((p) => {
      const vs = String(p.verificationStatus || p.status || '').toUpperCase();
      return ['PENDING', 'PENDING_APPROVAL', 'PENDING_VERIFICATION', 'UNDER_VERIFICATION', 'INITIATED', 'CHEQUE_PENDING'].includes(vs);
    })
    .forEach((p) => {
      const modeUp = String(p.mode || '').toUpperCase();
      const isCheque = modeUp.includes('CHEQUE');
      rows.push({
        id: `pay-${p.id}`,
        sourceId: p.id,
        kind: isCheque ? 'CHEQUE_CLEARANCE' : 'ONLINE_UPI',
        ref: p.receiptNumber || p.upiTxnId || p.chequeNumber || p.id,
        shopName: p.retailerName,
        retailerId: p.retailerId,
        village: p.village || retailerMap.get(p.retailerId)?.village || '',
        collectorName: p.collectorName || 'Shopkeeper',
        mode: p.mode,
        amount: Number(p.amount || 0),
        date: String(p.paymentDate || p.timestamp || '').slice(0, 10),
        status: String(p.verificationStatus || p.status || 'PENDING_VERIFICATION'),
      });
    });

  // 3. External UPI submissions awaiting verification
  (listExternalUpiSubmissions() || [])
    .filter((u) => u.verificationStatus === 'PENDING_VERIFICATION')
    .forEach((u) => {
      rows.push({
        id: `eupi-${u.id}`,
        sourceId: u.id,
        kind: 'EXTERNAL_UPI',
        ref: u.utrNumber || u.receiptRef || u.id,
        shopName: u.retailerName,
        retailerId: u.retailerId,
        village: retailerMap.get(u.retailerId)?.village || '',
        collectorName: u.deliveryBoyName || 'Delivery Boy',
        mode: 'EXTERNAL_UPI',
        amount: Number(u.amount || 0),
        date: String(u.paymentTimestamp || u.createdAt || '').slice(0, 10),
        status: u.verificationStatus,
      });
    });

  // 4. Salesman collection entries awaiting verification
  (state.salesmanCollectionEntries || [])
    .filter((s) => s.verificationStatus === 'PENDING_VERIFICATION')
    .forEach((s) => {
      const modeUp = String(s.mode || '').toUpperCase();
      rows.push({
        id: `sm-${s.id}`,
        sourceId: s.id,
        kind: modeUp.includes('CHEQUE') ? 'CHEQUE_CLEARANCE' : 'SALESMAN_COLLECTION',
        ref: s.receiptNumber || s.id,
        shopName: s.retailerName,
        retailerId: s.retailerId,
        village: s.village || retailerMap.get(s.retailerId)?.village || '',
        collectorName: s.salesmanName,
        mode: s.mode,
        amount: Number(s.amount || 0),
        date: String(s.collectedAt || s.serverTimestamp || '').slice(0, 10),
        status: s.verificationStatus,
      });
    });

  // 5. Delivery collection entries awaiting verification
  (state.deliveryCollectionEntries || [])
    .filter((d) => (d.verificationStatus || 'PENDING_VERIFICATION') === 'PENDING_VERIFICATION')
    .forEach((d) => {
      const modeUp = String(d.method || '').toUpperCase();
      rows.push({
        id: `dl-${d.id}`,
        sourceId: d.id,
        kind: modeUp.includes('CHEQUE') ? 'CHEQUE_CLEARANCE' : 'DELIVERY_COLLECTION',
        ref: d.receiptNumber || d.busyInvoiceNumber || d.orderNumber || d.id,
        shopName: d.retailerName,
        retailerId: d.retailerId,
        village: retailerMap.get(d.retailerId)?.village || '',
        collectorName: d.deliveryBoyName,
        mode: d.method,
        amount: Number(d.amountCollected || 0),
        date: String(d.collectedAt || '').slice(0, 10),
        status: d.verificationStatus || 'PENDING_VERIFICATION',
        orderNumber: d.orderNumber,
      });
    });

  return rows.sort((a, b) => b.date.localeCompare(a.date));
}

function buildOrderDiscussionItems(state: DbState): {
  pending: BillerWorkflowDiscussionItem[];
  resolved: BillerWorkflowDiscussionItem[];
} {
  const orderMap = new Map(state.orders.map((o) => [o.id, o]));
  const nowMs = Date.now();
  const pending: BillerWorkflowDiscussionItem[] = [];
  const resolved: BillerWorkflowDiscussionItem[] = [];
  const seenOrderThreadIds = new Set<string>();

  try {
    const threadRows = db
      .prepare('SELECT * FROM chat_order_threads ORDER BY COALESCE(last_message_at, updated_at, created_at) DESC')
      .all() as any[];

    const latestMsgStmt = db.prepare(
      'SELECT sender_name, content, created_at FROM chat_messages WHERE thread_type = ? AND thread_id = ? ORDER BY created_at DESC LIMIT 1'
    );

    for (const tr of threadRows) {
      const ord = orderMap.get(tr.order_id);
      const lastMsg = latestMsgStmt.get('ORDER', tr.id) as
        | { sender_name?: string; content?: string; created_at?: string }
        | undefined;
      const statusRaw = String(tr.discussion_status || 'PENDING').toUpperCase();
      const status: 'PENDING' | 'IN_PROGRESS' | 'SOLVED' =
        statusRaw === 'SOLVED' ? 'SOLVED' : statusRaw === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'PENDING';
      const createdAt = String(tr.created_at || new Date().toISOString());
      const lastMessageAt = String(lastMsg?.created_at || tr.last_message_at || createdAt);
      const baseMs = Date.parse(createdAt) || nowMs;
      const pendingMinutes = status === 'SOLVED' ? 0 : Math.max(1, Math.round((nowMs - baseMs) / 60000));

      let recipientLabel = tr.assigned_to_name || '';
      if (!recipientLabel && tr.target_roles_json) {
        try {
          const roles = JSON.parse(tr.target_roles_json);
          if (Array.isArray(roles) && roles.length > 0) recipientLabel = roles.join(', ');
        } catch {
          // ignore
        }
      }
      if (!recipientLabel) {
        recipientLabel = ord?.packerName || ord?.deliveryBoyName || ord?.salesmanName || 'Team';
      }

      const item: BillerWorkflowDiscussionItem = {
        id: tr.id,
        orderId: tr.order_id,
        orderNumber: ord?.orderNumber || tr.order_number || tr.order_id,
        retailerName: ord?.retailerName || tr.retailer_name || 'Shopkeeper',
        village: ord?.village || '',
        recipientLabel,
        latestMessage: lastMsg?.content || tr.topic || 'Order discussion opened',
        latestSenderName: lastMsg?.sender_name || tr.created_by_name || 'Staff',
        status,
        createdAt,
        lastMessageAt,
        pendingMinutes,
        resolvedAt: tr.solved_at || undefined,
        resolvedByName: tr.solved_by_name || undefined,
        orderPrimaryStage: ord ? classifyOrderPrimaryWorkflowStage(ord) : undefined,
      };
      seenOrderThreadIds.add(tr.order_id);
      if (status === 'SOLVED') resolved.push(item);
      else pending.push(item);
    }
  } catch {
    // chat_order_threads table may not exist in older minimal DB fixtures
  }

  // Also include open packing clarifications on orders without an active chat_order_thread
  for (const ord of state.orders) {
    if (seenOrderThreadIds.has(ord.id)) continue;
    const openClar = (ord.packingClarifications || []).find((c) => c.status === 'OPEN');
    if (openClar) {
      const askedAt = openClar.submittedAt || ord.createdAt;
      pending.push({
        id: `clar-${ord.id}-${openClar.id}`,
        orderId: ord.id,
        orderNumber: ord.orderNumber,
        retailerName: ord.retailerName,
        village: ord.village,
        recipientLabel: openClar.submittedByName || ord.packerName || 'Packer',
        latestMessage: openClar.issueDescription || openClar.requiredClarification || 'Packing clarification requested',
        latestSenderName: openClar.submittedByName || 'Packer',
        status: 'PENDING',
        createdAt: askedAt,
        lastMessageAt: askedAt,
        pendingMinutes: Math.max(1, Math.round((nowMs - (Date.parse(askedAt) || nowMs)) / 60000)),
        orderPrimaryStage: classifyOrderPrimaryWorkflowStage(ord),
      });
    }
  }

  return { pending, resolved };
}

function getOrderPriorityRank(order: Order): number {
  if (order.isEmergency || order.packingPriority === 'URGENT' || order.deliveryPriority === 'URGENT') return 3;
  if (order.packingPriority === 'TODAY_DELIVERY') return 2;
  return 1;
}

export function registerBillerOrderWorkflowEngineRoutes(
  app: Express,
  ctx: BillerOrderWorkflowEngineContext
): void {
  const { requireAuth, requireRoles, pushAudit, pushNotif } = ctx;

  // =========================================================================
  // 1. SERVER-SIDE PAGINATED WORKFLOW QUERY ENGINE (100+ DAILY ORDERS)
  // =========================================================================
  app.get(
    '/api/biller/orders/workflow',
    requireAuth,
    requireRoles('BILLER', 'ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const state = loadState();
      const todayDate = new Date().toISOString().slice(0, 10);

      const sectionRaw = String(req.query.section || 'NEW_PENDING').toUpperCase();
      const validSections = new Set<BillerWorkflowSectionId>([
        ...PRIMARY_STAGES,
        'PAYMENT_PENDING_VERIFICATION',
        'PENDING_DISCUSSIONS',
        'ALL_ORDERS',
      ]);
      const section: BillerWorkflowSectionId = validSections.has(sectionRaw as BillerWorkflowSectionId)
        ? (sectionRaw as BillerWorkflowSectionId)
        : 'NEW_PENDING';

      const sourceRaw = String(req.query.source || 'ALL').toUpperCase();
      const source: OrderSourceFilter = ['ALL', 'SHOPKEEPER', 'SALESMAN', 'BILLER'].includes(sourceRaw)
        ? (sourceRaw as OrderSourceFilter)
        : 'ALL';

      const exactDate = String(req.query.exactDate || '').trim();
      const dateFrom = String(req.query.dateFrom || '').trim();
      const dateTo = String(req.query.dateTo || '').trim();
      const hasExplicitDate = Boolean(exactDate || dateFrom || dateTo);

      const dateScopeRaw = String(req.query.dateScope || 'TODAY_ACTIVE').toUpperCase();
      const dateScope: 'TODAY_ACTIVE' | 'HISTORY' | 'ALL' =
        hasExplicitDate
          ? 'ALL'
          : dateScopeRaw === 'HISTORY'
          ? 'HISTORY'
          : dateScopeRaw === 'ALL'
          ? 'ALL'
          : 'TODAY_ACTIVE';

      const search = String(req.query.search || '').trim().toLowerCase();
      const village = String(req.query.village || 'ALL').trim();
      const salesmanId = String(req.query.salesmanId || 'ALL').trim();
      const packerId = String(req.query.packerId || 'ALL').trim();
      const deliveryBoyId = String(req.query.deliveryBoyId || 'ALL').trim();
      const workflowStatus = String(req.query.workflowStatus || 'ALL').toUpperCase().trim();
      const paymentStatus = String(req.query.paymentStatus || 'ALL').toUpperCase().trim();
      const sortRaw = String(req.query.sort || 'NEWEST').toUpperCase();
      const sort = ['NEWEST', 'OLDEST', 'PRIORITY', 'AMOUNT_DESC', 'AMOUNT_ASC'].includes(sortRaw)
        ? sortRaw
        : 'NEWEST';

      const pageSizeRaw = Number(req.query.pageSize || 25);
      const pageSize = [25, 50, 100].includes(pageSizeRaw)
        ? pageSizeRaw
        : Math.max(1, Math.min(100, Number.isFinite(pageSizeRaw) ? pageSizeRaw : 25));
      const page = Math.max(1, Number.isFinite(Number(req.query.page)) ? Math.floor(Number(req.query.page)) : 1);

      const billByOrderId = new Map<string, { paymentStatus?: string }>();
      try {
        const billRows = db
          .prepare('SELECT order_id, payment_status FROM bill_register')
          .all() as Array<{ order_id?: string; payment_status?: string }>;
        billRows.forEach((b) => {
          if (b.order_id) billByOrderId.set(String(b.order_id), { paymentStatus: b.payment_status });
        });
      } catch {
        // bill_register may not exist in minimal DB fixture
      }

      const pendingPayments = buildPendingVerificationItems(state);
      const pendingPaymentOrderIds = new Set<string>();
      (state.deliveryCollectionEntries || [])
        .filter((d) => (d.verificationStatus || 'PENDING_VERIFICATION') === 'PENDING_VERIFICATION' && d.orderId)
        .forEach((d) => pendingPaymentOrderIds.add(d.orderId!));

      const discussions = buildOrderDiscussionItems(state);

      // Classify EVERY order into EXACTLY ONE primary workflow stage
      const allTimePrimaryCounts: Record<OrderPrimaryWorkflowStage, number> = {
        NEW_PENDING: 0,
        PACKING_IN_PROGRESS: 0,
        PACKED_BILL_PENDING: 0,
        BILLING_IN_PROGRESS: 0,
        READY_FOR_DELIVERY: 0,
        DELIVERY_ASSIGNED: 0,
        OUT_FOR_DELIVERY: 0,
        DELIVERED_COMPLETED: 0,
        ISSUES_HOLD: 0,
        CANCELLED_RETURNED: 0,
      };

      const scopePrimaryCounts: Record<OrderPrimaryWorkflowStage, number> = { ...allTimePrimaryCounts };
      let deliveredToday = 0;

      const enrichedOrders: BillerWorkflowOrderRow[] = state.orders.map((order) => {
        const primaryWorkflowStage = classifyOrderPrimaryWorkflowStage(order);
        const normalizedSource = normalizeOrderSource(order);
        const lastUpdatedAt = getOrderLastUpdatedAt(order);
        const responsibleEmployeeName = getOrderResponsibleEmployee(order, primaryWorkflowStage);
        const derivedPaymentStatus = deriveOrderPaymentStatus(order, billByOrderId, pendingPaymentOrderIds);
        const issueSummary = getOrderIssueSummary(order, primaryWorkflowStage);
        const packingProgressPercent =
          primaryWorkflowStage === 'PACKING_IN_PROGRESS' || primaryWorkflowStage === 'PACKED_BILL_PENDING'
            ? getPackingProgressPercent(order)
            : undefined;

        allTimePrimaryCounts[primaryWorkflowStage] += 1;

        const deliveredDate = String(order.deliveredAt || order.updatedAt || order.createdAt || '').slice(0, 10);
        if (primaryWorkflowStage === 'DELIVERED_COMPLETED' && deliveredDate === todayDate) {
          deliveredToday += 1;
        }

        const orderDateForScope =
          primaryWorkflowStage === 'DELIVERED_COMPLETED'
            ? deliveredDate
            : String(order.createdAt || '').slice(0, 10);

        const inDateScope =
          dateScope === 'ALL'
            ? true
            : dateScope === 'HISTORY'
            ? orderDateForScope < todayDate || !ACTIVE_WORKFLOW_STAGES.has(primaryWorkflowStage)
            : ACTIVE_WORKFLOW_STAGES.has(primaryWorkflowStage) || orderDateForScope === todayDate;

        if (inDateScope) {
          scopePrimaryCounts[primaryWorkflowStage] += 1;
        }

        return {
          ...order,
          primaryWorkflowStage,
          normalizedSource,
          responsibleEmployeeName,
          lastUpdatedAt,
          derivedPaymentStatus,
          packingProgressPercent,
          issueSummary,
        };
      });

      const counts: BillerWorkflowCounts = {
        NEW_PENDING: allTimePrimaryCounts.NEW_PENDING,
        PACKING_IN_PROGRESS: allTimePrimaryCounts.PACKING_IN_PROGRESS,
        PACKED_BILL_PENDING: allTimePrimaryCounts.PACKED_BILL_PENDING,
        BILLING_IN_PROGRESS: allTimePrimaryCounts.BILLING_IN_PROGRESS,
        READY_FOR_DELIVERY: allTimePrimaryCounts.READY_FOR_DELIVERY,
        DELIVERY_ASSIGNED: allTimePrimaryCounts.DELIVERY_ASSIGNED,
        OUT_FOR_DELIVERY: allTimePrimaryCounts.OUT_FOR_DELIVERY,
        DELIVERED_COMPLETED:
          dateScope === 'TODAY_ACTIVE' ? deliveredToday : allTimePrimaryCounts.DELIVERED_COMPLETED,
        ISSUES_HOLD: allTimePrimaryCounts.ISSUES_HOLD,
        CANCELLED_RETURNED: allTimePrimaryCounts.CANCELLED_RETURNED,
        PAYMENT_PENDING_VERIFICATION: pendingPayments.length,
        PENDING_DISCUSSIONS: discussions.pending.length,
        ALL_ORDERS:
          dateScope === 'TODAY_ACTIVE'
            ? Object.values(scopePrimaryCounts).reduce((a, b) => a + b, 0)
            : state.orders.length,
        deliveredToday,
        deliveredTotal: allTimePrimaryCounts.DELIVERED_COMPLETED,
        cancelledTotal: allTimePrimaryCounts.CANCELLED_RETURNED,
        resolvedDiscussions: discussions.resolved.length,
        allTimePrimaryCounts,
        totalDbOrders: state.orders.length,
      };

      // Filter options from live DB
      const villages = Array.from(
        new Set([...state.orders.map((o) => o.village), ...state.retailers.map((r) => r.village)].filter(Boolean))
      ).sort();
      const salesmen = state.users
        .filter((u) => u.role === 'SALESMAN' && !u.isDisabled)
        .map((u) => ({ id: u.id, name: u.name }))
        .sort((a, b) => a.name.localeCompare(b.name));
      const packers = state.users
        .filter((u) => u.role === 'PACKER' && !u.isDisabled)
        .map((u) => ({ id: u.id, name: u.name }))
        .sort((a, b) => a.name.localeCompare(b.name));
      const deliveryBoys = state.users
        .filter((u) => u.role === 'DELIVERY_BOY' && !u.isDisabled)
        .map((u) => ({ id: u.id, name: u.name }))
        .sort((a, b) => a.name.localeCompare(b.name));

      // Section 11: Payment Pending Verification
      if (section === 'PAYMENT_PENDING_VERIFICATION') {
        const filteredPay = pendingPayments.filter((item) => {
          if (exactDate && item.date !== exactDate) return false;
          if (dateFrom && item.date < dateFrom) return false;
          if (dateTo && item.date > dateTo) return false;
          if (village !== 'ALL' && item.village !== village) return false;
          if (search) {
            const hay = `${item.ref} ${item.shopName} ${item.village} ${item.collectorName} ${item.mode} ${item.orderNumber || ''}`.toLowerCase();
            if (!hay.includes(search)) return false;
          }
          return true;
        });

        const totalCount = filteredPay.length;
        const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
        const safePage = Math.min(page, totalPages);
        const start = (safePage - 1) * pageSize;

        const resp: BillerWorkflowQueryResponse = {
          section,
          dateScope,
          todayDate,
          totalCount,
          page: safePage,
          pageSize,
          totalPages,
          counts,
          filterOptions: { villages, salesmen, packers, deliveryBoys },
          orders: [],
          paymentPendingItems: filteredPay.slice(start, start + pageSize),
          pendingDiscussions: [],
          resolvedDiscussions: [],
        };
        res.json(resp);
        return;
      }

      // Section 12: Pending Discussions (+ Discussion History)
      if (section === 'PENDING_DISCUSSIONS') {
        const filterDisc = (list: BillerWorkflowDiscussionItem[]) =>
          list.filter((d) => {
            const dDate = String(d.lastMessageAt || d.createdAt || '').slice(0, 10);
            if (exactDate && dDate !== exactDate) return false;
            if (dateFrom && dDate < dateFrom) return false;
            if (dateTo && dDate > dateTo) return false;
            if (village !== 'ALL' && d.village !== village) return false;
            if (search) {
              const hay = `${d.orderNumber} ${d.retailerName} ${d.village} ${d.recipientLabel} ${d.latestMessage} ${d.latestSenderName}`.toLowerCase();
              if (!hay.includes(search)) return false;
            }
            return true;
          });

        const filteredPending = filterDisc(discussions.pending);
        const filteredResolved = filterDisc(discussions.resolved);
        const totalCount = filteredPending.length;
        const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
        const safePage = Math.min(page, totalPages);
        const start = (safePage - 1) * pageSize;

        const resp: BillerWorkflowQueryResponse = {
          section,
          dateScope,
          todayDate,
          totalCount,
          page: safePage,
          pageSize,
          totalPages,
          counts,
          filterOptions: { villages, salesmen, packers, deliveryBoys },
          orders: [],
          paymentPendingItems: [],
          pendingDiscussions: filteredPending.slice(start, start + pageSize),
          resolvedDiscussions: filteredResolved.slice(0, 100),
        };
        res.json(resp);
        return;
      }

      // Primary Workflow Sections (1–10) & ALL_ORDERS overview
      const filteredOrders = enrichedOrders.filter((o) => {
        // 1. Strict section partitioning
        if (section !== 'ALL_ORDERS' && o.primaryWorkflowStage !== section) {
          return false;
        }

        // 2. Date scope & date range filtering
        const relevantDate =
          o.primaryWorkflowStage === 'DELIVERED_COMPLETED'
            ? String(o.deliveredAt || o.updatedAt || o.createdAt || '').slice(0, 10)
            : String(o.createdAt || '').slice(0, 10);

        if (exactDate && relevantDate !== exactDate) return false;
        if (dateFrom && relevantDate < dateFrom) return false;
        if (dateTo && relevantDate > dateTo) return false;

        if (!hasExplicitDate && dateScope === 'TODAY_ACTIVE') {
          // Active workflow queues ALWAYS show all open active orders; completed/cancelled/all-orders default to today's active scope
          if (!ACTIVE_WORKFLOW_STAGES.has(o.primaryWorkflowStage) && relevantDate !== todayDate) {
            return false;
          }
        } else if (!hasExplicitDate && dateScope === 'HISTORY') {
          if (ACTIVE_WORKFLOW_STAGES.has(o.primaryWorkflowStage) && relevantDate === todayDate) {
            return false;
          }
        }

        // 3. Order Source filter (works inside EVERY section without mixing stages)
        if (source !== 'ALL' && o.normalizedSource !== source) return false;

        // 4. Dropdown filters
        if (village !== 'ALL' && o.village !== village) return false;
        if (salesmanId !== 'ALL' && o.salesmanId !== salesmanId) return false;
        if (
          packerId !== 'ALL' &&
          o.packerId !== packerId &&
          o.assignedPackerId !== packerId &&
          o.selfPackingById !== packerId
        ) {
          return false;
        }
        if (deliveryBoyId !== 'ALL' && o.deliveryBoyId !== deliveryBoyId) return false;
        if (
          workflowStatus !== 'ALL' &&
          o.primaryWorkflowStage !== workflowStatus &&
          String(o.status).toUpperCase() !== workflowStatus
        ) {
          return false;
        }
        if (paymentStatus !== 'ALL' && o.derivedPaymentStatus !== paymentStatus) return false;

        // 5. Unified search across all key attributes
        if (search) {
          const hay = [
            o.orderNumber,
            o.id,
            o.busyInvoiceNumber || '',
            o.retailerName,
            o.retailerPhone || '',
            o.village,
            o.salesmanName || '',
            o.packerName || '',
            o.selfPackingByName || '',
            o.assignedPackerName || '',
            o.deliveryBoyName || '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(search)) return false;
        }

        return true;
      });

      // Sorting
      filteredOrders.sort((a, b) => {
        if (sort === 'OLDEST') {
          return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
        }
        if (sort === 'PRIORITY') {
          const diff = getOrderPriorityRank(b) - getOrderPriorityRank(a);
          if (diff !== 0) return diff;
          return String(b.lastUpdatedAt).localeCompare(String(a.lastUpdatedAt));
        }
        if (sort === 'AMOUNT_DESC') {
          return (b.busyInvoiceAmount ?? b.totalAmount ?? 0) - (a.busyInvoiceAmount ?? a.totalAmount ?? 0);
        }
        if (sort === 'AMOUNT_ASC') {
          return (a.busyInvoiceAmount ?? a.totalAmount ?? 0) - (b.busyInvoiceAmount ?? b.totalAmount ?? 0);
        }
        // NEWEST default (also honor deliverySequence when viewing Delivery Assigned / Out for Delivery)
        if (section === 'DELIVERY_ASSIGNED' || section === 'OUT_FOR_DELIVERY') {
          const seqA = a.deliverySequence ?? 999999;
          const seqB = b.deliverySequence ?? 999999;
          if (seqA !== seqB) return seqA - seqB;
        }
        return String(b.lastUpdatedAt || b.createdAt || '').localeCompare(
          String(a.lastUpdatedAt || a.createdAt || '')
        );
      });

      const totalCount = filteredOrders.length;
      const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
      const safePage = Math.min(page, totalPages);
      const start = (safePage - 1) * pageSize;
      const pageOrders = filteredOrders.slice(start, start + pageSize);

      const resp: BillerWorkflowQueryResponse = {
        section,
        dateScope,
        todayDate,
        totalCount,
        page: safePage,
        pageSize,
        totalPages,
        counts,
        filterOptions: { villages, salesmen, packers, deliveryBoys },
        orders: pageOrders,
        paymentPendingItems: [],
        pendingDiscussions: [],
        resolvedDiscussions: [],
      };
      res.json(resp);
    }
  );

  // =========================================================================
  // 2. START BILLING (PACKED_BILL_PENDING -> BILLING_IN_PROGRESS)
  // =========================================================================
  app.post(
    '/api/biller/orders/:id/start-billing',
    requireAuth,
    requireRoles('BILLER', 'ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const state = loadState();
      const order = state.orders.find((o) => o.id === req.params.id);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const currentStage = classifyOrderPrimaryWorkflowStage(order);

      // Idempotent guard against double-clicks
      if (currentStage === 'BILLING_IN_PROGRESS') {
        res.json({
          order,
          primaryWorkflowStage: currentStage,
          alreadyInProgress: true,
          bootstrap: buildBootstrapForUser(state, actor),
        });
        return;
      }

      if (currentStage !== 'PACKED_BILL_PENDING') {
        res.status(400).json({
          error: `Billing can only be started for Packed – Bill Pending orders (current stage: ${currentStage}).`,
        });
        return;
      }

      const now = new Date().toISOString();
      order.status = 'BILLING_IN_PROGRESS';
      order.billingInProgressAt = now;
      order.billingStartedById = actor.id;
      order.billingStartedByName = actor.name;
      order.billerId = actor.id;
      order.billerName = actor.name;
      order.billerEmployeeId = actor.employeeId;

      appendWorkflowHistory(order, {
        fromStage: currentStage,
        toStage: 'BILLING_IN_PROGRESS',
        action: 'BILLING_STARTED',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: 'Biller started BUSY billing preparation',
        timestamp: now,
      });

      order.statusTimeline = [
        ...(order.statusTimeline || []),
        {
          step: 'BILLING_IN_PROGRESS',
          label: `Billing Started by ${actor.name}`,
          timestamp: now,
          actorName: actor.name,
        },
      ];

      pushAudit(
        state,
        actor,
        'BILLING_SYNC',
        `Started Billing: ${order.orderNumber}`,
        `Moved ${order.orderNumber} from PACKED_BILL_PENDING → BILLING_IN_PROGRESS`,
        { relatedId: order.id }
      );
      saveState(state);

      res.json({
        order,
        primaryWorkflowStage: classifyOrderPrimaryWorkflowStage(order),
        bootstrap: buildBootstrapForUser(state, actor),
      });
    }
  );

  // =========================================================================
  // 3. CANCEL BILLING IN PROGRESS (BILLING_IN_PROGRESS -> PACKED_BILL_PENDING)
  // =========================================================================
  app.post(
    '/api/biller/orders/:id/cancel-billing',
    requireAuth,
    requireRoles('BILLER', 'ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const state = loadState();
      const order = state.orders.find((o) => o.id === req.params.id);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const currentStage = classifyOrderPrimaryWorkflowStage(order);
      if (currentStage === 'PACKED_BILL_PENDING') {
        res.json({
          order,
          primaryWorkflowStage: currentStage,
          bootstrap: buildBootstrapForUser(state, actor),
        });
        return;
      }
      if (currentStage !== 'BILLING_IN_PROGRESS') {
        res.status(400).json({ error: `Order is not in Billing In Progress (current stage: ${currentStage}).` });
        return;
      }

      const now = new Date().toISOString();
      order.status = 'PACKED';
      order.billingInProgressAt = undefined;
      order.billingStartedById = undefined;
      order.billingStartedByName = undefined;

      appendWorkflowHistory(order, {
        fromStage: 'BILLING_IN_PROGRESS',
        toStage: 'PACKED_BILL_PENDING',
        action: 'BILLING_PAUSED',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: req.body?.note ? String(req.body.note).trim() : 'Returned to Packed – Bill Pending',
        timestamp: now,
      });

      pushAudit(
        state,
        actor,
        'BILLING_SYNC',
        `Paused Billing: ${order.orderNumber}`,
        `Moved ${order.orderNumber} from BILLING_IN_PROGRESS → PACKED_BILL_PENDING`,
        { relatedId: order.id }
      );
      saveState(state);

      res.json({
        order,
        primaryWorkflowStage: classifyOrderPrimaryWorkflowStage(order),
        bootstrap: buildBootstrapForUser(state, actor),
      });
    }
  );

  // =========================================================================
  // 4. FLAG BLOCKING ISSUE / HOLD (ANY ACTIVE STAGE -> ISSUES_HOLD)
  // =========================================================================
  app.post(
    '/api/biller/orders/:id/flag-issue',
    requireAuth,
    requireRoles('BILLER', 'ADMIN', 'SUPER_ADMIN', 'PACKER', 'DELIVERY_BOY'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const state = loadState();
      const order = state.orders.find((o) => o.id === req.params.id);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const currentStage = classifyOrderPrimaryWorkflowStage(order);
      if (currentStage === 'CANCELLED_RETURNED') {
        res.status(400).json({ error: 'Cannot flag a cancelled/returned order.' });
        return;
      }

      const b = req.body || {};
      const reason = String(b.reason || '').trim();
      if (!reason) {
        res.status(400).json({ error: 'Issue reason is mandatory.' });
        return;
      }

      const validTypes: OrderIssueHoldType[] = [
        'PACKING_PROBLEM',
        'PRODUCT_UNAVAILABLE',
        'QUANTITY_MISMATCH',
        'BILLING_ERROR',
        'DELIVERY_FAILURE',
        'SHORT_PARTIAL_DELIVERY',
        'PAYMENT_VERIFICATION_ISSUE',
        'DISPUTE',
        'OTHER',
      ];
      const issueTypeRaw = String(b.issueType || 'OTHER').toUpperCase() as OrderIssueHoldType;
      const issueType: OrderIssueHoldType = validTypes.includes(issueTypeRaw) ? issueTypeRaw : 'OTHER';
      const actionRequired = String(b.actionRequired || 'Review issue & resolve to resume workflow').trim();
      const respUser = b.responsibleEmployeeId
        ? state.users.find((u) => u.id === String(b.responsibleEmployeeId))
        : undefined;
      const responsibleEmployeeId = respUser?.id || (b.responsibleEmployeeId ? String(b.responsibleEmployeeId) : actor.id);
      const responsibleEmployeeName =
        respUser?.name ||
        (b.responsibleEmployeeName ? String(b.responsibleEmployeeName).trim() : '') ||
        getOrderResponsibleEmployee(order, currentStage);

      const now = new Date().toISOString();
      const previousStage: OrderPrimaryWorkflowStage =
        currentStage === 'ISSUES_HOLD'
          ? order.issueHoldState?.previousWorkflowStage || 'NEW_PENDING'
          : currentStage;

      order.issueHoldState = {
        isBlocked: true,
        issueType,
        reason,
        actionRequired,
        responsibleEmployeeId,
        responsibleEmployeeName,
        previousWorkflowStage: previousStage,
        previousStatus: order.issueHoldState?.previousStatus || order.status,
        raisedAt: now,
        raisedById: actor.id,
        raisedByName: actor.name,
      };
      order.holdReason = reason;

      appendWorkflowHistory(order, {
        fromStage: currentStage,
        toStage: 'ISSUES_HOLD',
        action: `ISSUE_FLAGGED:${issueType}`,
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: `${reason} (Previous stage preserved: ${previousStage})`,
        timestamp: now,
      });

      order.statusTimeline = [
        ...(order.statusTimeline || []),
        {
          step: 'ISSUES_HOLD',
          label: `Moved to Issues / Hold (${issueType.replace(/_/g, ' ')}) by ${actor.name}`,
          timestamp: now,
          actorName: actor.name,
          note: reason,
        },
      ];

      pushNotif(state, {
        title: `Order Issue / Hold: ${order.orderNumber}`,
        message: `${order.retailerName} (${issueType.replace(/_/g, ' ')}): ${reason}`,
        hindiMessage: `ऑर्डर ${order.orderNumber} में समस्या/होल्ड दर्ज किया गया: ${reason}`,
        type: 'ORDER',
        targetRole: 'BILLER',
        relatedId: order.id,
      });

      pushAudit(
        state,
        actor,
        'ORDER_MODIFY',
        `Flagged Issue/Hold: ${order.orderNumber}`,
        `${currentStage} → ISSUES_HOLD | ${issueType} | ${reason}`,
        { relatedId: order.id, reason }
      );
      saveState(state);

      res.json({
        order,
        primaryWorkflowStage: classifyOrderPrimaryWorkflowStage(order),
        previousWorkflowStage: previousStage,
        bootstrap: buildBootstrapForUser(state, actor),
      });
    }
  );

  // =========================================================================
  // 5. RESOLVE ISSUE / HOLD (ISSUES_HOLD -> EXACT PREVIOUS / NEXT WORKFLOW STAGE)
  // =========================================================================
  app.post(
    '/api/biller/orders/:id/resolve-issue',
    requireAuth,
    requireRoles('BILLER', 'ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const state = loadState();
      const order = state.orders.find((o) => o.id === req.params.id);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      const currentStage = classifyOrderPrimaryWorkflowStage(order);
      if (currentStage !== 'ISSUES_HOLD') {
        // Idempotent guard if already resolved
        res.json({
          order,
          primaryWorkflowStage: currentStage,
          alreadyResolved: true,
          bootstrap: buildBootstrapForUser(state, actor),
        });
        return;
      }

      const b = req.body || {};
      const resolutionNote = String(b.resolutionNote || '').trim();
      if (!resolutionNote) {
        res.status(400).json({ error: 'Resolution note is required to resolve an issue.' });
        return;
      }

      const now = new Date().toISOString();
      const explicitTarget = String(b.targetStage || '').toUpperCase() as OrderPrimaryWorkflowStage;
      const storedPrev = order.issueHoldState?.previousWorkflowStage;
      const fallbackDerived: OrderPrimaryWorkflowStage = order.deliveredAt
        ? 'DELIVERED_COMPLETED'
        : order.deliveryStartedAt
        ? 'OUT_FOR_DELIVERY'
        : order.deliveryBoyId && order.busyInvoiceNumber
        ? 'DELIVERY_ASSIGNED'
        : order.busyInvoiceNumber
        ? 'READY_FOR_DELIVERY'
        : order.billingInProgressAt
        ? 'BILLING_IN_PROGRESS'
        : order.packedAt || order.packingCompletedAt
        ? 'PACKED_BILL_PENDING'
        : order.packingStartedAt
        ? 'PACKING_IN_PROGRESS'
        : 'NEW_PENDING';

      const allowedRestoreStages: OrderPrimaryWorkflowStage[] = [
        'NEW_PENDING',
        'PACKING_IN_PROGRESS',
        'PACKED_BILL_PENDING',
        'BILLING_IN_PROGRESS',
        'READY_FOR_DELIVERY',
        'DELIVERY_ASSIGNED',
        'OUT_FOR_DELIVERY',
        'DELIVERED_COMPLETED',
        'CANCELLED_RETURNED',
      ];

      const targetStage: OrderPrimaryWorkflowStage = allowedRestoreStages.includes(explicitTarget)
        ? explicitTarget
        : storedPrev && storedPrev !== 'ISSUES_HOLD'
        ? storedPrev
        : fallbackDerived;

      // Clear all blocking issue flags cleanly while preserving complete audit history
      if (order.issueHoldState) {
        order.issueHoldState = {
          ...order.issueHoldState,
          isBlocked: false,
          resolvedAt: now,
          resolvedById: actor.id,
          resolvedByName: actor.name,
          resolutionNote,
        };
      }
      if (order.packingPriority === 'HOLD') {
        order.packingPriority = order.isEmergency ? 'URGENT' : 'NORMAL';
      }
      order.holdReason = undefined;
      order.isHoldOrder = false;
      order.deliveryOnHold = false;
      order.deliveryHoldReason = undefined;
      order.postBillCorrectionPending = false;
      if (order.packingVerificationStatus === 'MISMATCH_FOUND') {
        order.packingVerificationStatus = 'VERIFIED';
        order.packingVerifiedById = actor.id;
        order.packingVerifiedBy = actor.name;
        order.packingVerifiedAt = now;
      }
      if (order.packingClarifications && order.packingClarifications.length > 0) {
        order.packingClarifications = order.packingClarifications.map((c) =>
          c.status === 'OPEN'
            ? {
                ...c,
                status: 'RESOLVED' as const,
                billerResponse: c.billerResponse || resolutionNote,
                resolvedById: actor.id,
                resolvedByName: actor.name,
                resolvedAt: now,
              }
            : c
        );
      }

      // Optional reassignment during resolution
      if (b.reassignDeliveryBoyId && targetStage === 'DELIVERY_ASSIGNED') {
        const dbUser = state.users.find(
          (u) => u.id === String(b.reassignDeliveryBoyId) && u.role === 'DELIVERY_BOY'
        );
        if (dbUser) {
          order.deliveryBoyId = dbUser.id;
          order.deliveryBoyName = dbUser.name;
          order.deliveryBoyPhone = dbUser.phone;
          order.assignedVehicle = dbUser.assignedVehicle;
          order.assignedAt = now;
          order.assignedByName = actor.name;
        }
      }
      if (b.reassignPackerId && targetStage === 'PACKING_IN_PROGRESS') {
        const pkUser = state.users.find(
          (u) => u.id === String(b.reassignPackerId) && u.role === 'PACKER'
        );
        if (pkUser) {
          order.packerId = pkUser.id;
          order.packerName = pkUser.name;
          order.packerEmployeeId = pkUser.employeeId;
        }
      }

      // Adjust status fields so classifyOrderPrimaryWorkflowStage matches targetStage deterministically
      if (targetStage === 'PACKED_BILL_PENDING') {
        order.billingInProgressAt = undefined;
        order.billingStartedById = undefined;
        order.billingStartedByName = undefined;
        if (!order.packedAt && !order.packingCompletedAt) order.packedAt = now;
      } else if (targetStage === 'BILLING_IN_PROGRESS') {
        order.billingInProgressAt = order.billingInProgressAt || now;
        order.billingStartedById = order.billingStartedById || actor.id;
        order.billingStartedByName = order.billingStartedByName || actor.name;
      } else if (targetStage === 'READY_FOR_DELIVERY') {
        order.deliveryBoyId = undefined;
        order.deliveryBoyName = undefined;
        order.deliveryBoyPhone = undefined;
      } else if (targetStage === 'NEW_PENDING') {
        order.packingStartedAt = undefined;
        order.packedAt = undefined;
        order.packingCompletedAt = undefined;
        order.packerId = undefined;
        order.packerName = undefined;
      }

      order.status = computeNaturalTargetStatusForStage(order, targetStage);
      const finalStage = classifyOrderPrimaryWorkflowStage(order);

      appendWorkflowHistory(order, {
        fromStage: 'ISSUES_HOLD',
        toStage: finalStage,
        action: 'ISSUE_RESOLVED',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        note: resolutionNote,
        timestamp: now,
      });

      order.statusTimeline = [
        ...(order.statusTimeline || []),
        {
          step: 'ISSUE_RESOLVED',
          label: `Issue Resolved by ${actor.name} → Returned to ${finalStage.replace(/_/g, ' ')}`,
          timestamp: now,
          actorName: actor.name,
          note: resolutionNote,
        },
      ];

      pushAudit(
        state,
        actor,
        'ORDER_MODIFY',
        `Resolved Issue/Hold: ${order.orderNumber}`,
        `ISSUES_HOLD → ${finalStage} | Resolution: ${resolutionNote}`,
        { relatedId: order.id, reason: resolutionNote }
      );
      saveState(state);

      res.json({
        order,
        primaryWorkflowStage: finalStage,
        bootstrap: buildBootstrapForUser(state, actor),
      });
    }
  );
}
