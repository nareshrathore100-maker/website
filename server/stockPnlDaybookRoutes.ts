import crypto from 'node:crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import {
  db,
  loadState,
  saveState,
  withDbTransaction,
  nextFinancialYearReceiptNumber,
  getIndianFinancialYearLabel,
  buildBootstrapForUser,
  type DbState,
} from './db.ts';
import type { StoredUser } from './seedData.ts';
import { isAdminRole } from './rbac.ts';
import type {
  UserRole,
  AuditLogEntry,
  AppNotification,
  BillerPermissionKey,
  Product,
  StaffExpenseEntry,
  StockInwardSession,
  StockInwardItem,
  StockInwardCorrectionEntry,
  ProductRateHistoryEntry,
  ProductStockUnitLedgerEntry,
  ProfitAndLossReport,
  ProfitAndLossBreakdownRow,
  ProfitAndLossTimeRow,
  DayBookOpening,
  DayBookEntry,
  DayBookSummary,
  DayBookDirection,
  DayBookPaymentMode,
  StaffDailyClosingReport,
  WorkflowClosingStatus,
  EmployeeCashHandoverV2,
  OfficeDailyClosingReport,
  SavedReportRecord,
  SavedReportType,
} from '../src/types/index.ts';

type AuthedRequest = Request & { authUser?: StoredUser };

export interface StockPnlDaybookRouteContext {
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
}

const APPROVED_EXPENSE_STATUSES = new Set([
  'APPROVED',
  'PARTIALLY_APPROVED',
  'REIMBURSEMENT_PENDING',
  'PAID',
  'CLOSED',
]);

const VALID_DAY_BOOK_MODES: DayBookPaymentMode[] = [
  'CASH',
  'UPI',
  'PHONEPE',
  'BANK_TRANSFER',
  'OTHER_ONLINE',
];

function round2(n: number): number {
  return Number((Number(n) || 0).toFixed(2));
}

function classifyPaymentMode(rawMode: string | undefined): DayBookPaymentMode {
  const m = String(rawMode || 'CASH').toUpperCase();
  if (m === 'CASH') return 'CASH';
  if (m === 'PHONEPE' || m === 'PHONEPE_QR') return 'PHONEPE';
  if (m === 'UPI' || m === 'GPAY' || m === 'PAYTM') return 'UPI';
  if (m === 'BANK_TRANSFER' || m === 'NEFT' || m === 'IMPS' || m === 'RTGS' || m === 'NETBANKING') return 'BANK_TRANSFER';
  return 'OTHER_ONLINE';
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ============================================================================
// PRODUCT UNIT STOCK & WEIGHTED-AVERAGE COST SYNC HELPERS
// ============================================================================

export function recalcProductStockFields(p: Product): Product {
  const cp = Math.max(1, Number(p.casePack || 1));
  const opening = Number(p.openingStockUnits ?? Number(p.stockCases ?? 0) * cp);
  const received = Number(p.stockReceivedUnits ?? 0);
  const returns = Number(p.returnedUnits ?? 0);
  const sold = Number(p.soldUnits ?? 0);
  const adjusted = Number(p.adjustedUnits ?? 0);
  const damaged = Number(p.damagedWastageUnits ?? 0);
  const currentAvailable = Math.max(
    0,
    round2(opening + received + returns - sold - adjusted - damaged)
  );
  const avgCost = round2(Number(p.weightedAvgPurchaseRate ?? p.purchaseRate ?? 0));
  const lastCost = round2(Number(p.lastPurchaseRate ?? avgCost));
  const stockCases = Number((currentAvailable / cp).toFixed(4));
  return {
    ...p,
    openingStockUnits: opening,
    stockReceivedUnits: received,
    returnedUnits: returns,
    soldUnits: sold,
    adjustedUnits: adjusted,
    damagedWastageUnits: damaged,
    currentAvailableUnits: currentAvailable,
    stockCases,
    weightedAvgPurchaseRate: avgCost,
    lastPurchaseRate: lastCost,
    purchaseRate: avgCost > 0 ? avgCost : p.purchaseRate,
    stockValuation: round2(currentAvailable * avgCost),
  };
}

export function syncApprovedCashExpenseToDayBook(
  exp: StaffExpenseEntry,
  actor: { id: string; name: string }
): DayBookEntry | null {
  if (!APPROVED_EXPENSE_STATUSES.has(exp.status)) return null;
  const approvedAmt = round2(Number(exp.approvedAmount ?? exp.amount ?? 0));
  if (approvedAmt <= 0) return null;
  const modeRaw = String(exp.reimbursementMode || 'CASH').toUpperCase();
  if (modeRaw !== 'CASH' && exp.reimbursementMode !== undefined) {
    // Only deduct cash balance when paid in cash
    return null;
  }
  const idempKey = `exp-db-${exp.id}`;
  const existing = db
    .prepare('SELECT id FROM day_book_entries WHERE idempotency_key = ?')
    .get(idempKey) as { id: string } | undefined;
  if (existing) return null;

  const entryDate = (exp.date || exp.approvedAt || new Date().toISOString()).slice(0, 10);
  const nowIso = new Date().toISOString();
  const txnNumber = nextFinancialYearReceiptNumber('MI/DB');
  const id = `db-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const categoryLabel = exp.categoryLabel || exp.category || 'Approved Expense';
  db.prepare(
    `INSERT INTO day_book_entries (
      id, txn_number, idempotency_key, entry_date, entry_datetime,
      direction, category, amount, payment_mode, party_name, employee_id,
      reason, utr_ref, attachment_url, entered_by_id, entered_by_name,
      approval_status, source_type, source_ref_id, is_internal_transfer, created_at
    ) VALUES (?, ?, ?, ?, ?, 'MONEY_PAID', ?, ?, 'CASH', ?, ?, ?, NULL, ?, ?, ?, 'APPROVED', 'APPROVED_EXPENSE', ?, 0, ?)`
  ).run(
    id,
    txnNumber,
    idempKey,
    entryDate,
    exp.approvedAt || nowIso,
    categoryLabel,
    approvedAmt,
    exp.userName,
    exp.userId,
    `${exp.expenseNumber || exp.id} · ${exp.description || categoryLabel}`,
    exp.receiptPhotoUrl || null,
    actor.id,
    actor.name,
    exp.id,
    nowIso
  );

  return {
    id,
    txnNumber,
    idempotencyKey: idempKey,
    entryDate,
    entryDateTime: exp.approvedAt || nowIso,
    direction: 'MONEY_PAID',
    category: categoryLabel,
    amount: approvedAmt,
    paymentMode: 'CASH',
    partyName: exp.userName,
    employeeId: exp.userId,
    reason: `${exp.expenseNumber || exp.id} · ${exp.description || categoryLabel}`,
    attachmentUrl: exp.receiptPhotoUrl,
    enteredById: actor.id,
    enteredByName: actor.name,
    approvalStatus: 'APPROVED',
    sourceType: 'APPROVED_EXPENSE',
    sourceRefId: exp.id,
    isInternalTransfer: false,
    createdAt: nowIso,
  };
}

// ============================================================================
// PERMANENT REPORT SNAPSHOT HELPER
// ============================================================================

export function upsertSavedReport(params: {
  reportNumber?: string;
  reportType: SavedReportType;
  title: string;
  reportDate: string;
  employeeId?: string;
  employeeName?: string;
  generatedById: string;
  generatedByName: string;
  totalCash: number;
  totalOnline: number;
  totalExpenses: number;
  closingBalance: number;
  verificationStatus: string;
  payload: Record<string, unknown>;
  isLocked?: boolean;
  reopenReason?: string;
}): SavedReportRecord {
  const nowIso = new Date().toISOString();
  const reportNumber = params.reportNumber || nextFinancialYearReceiptNumber('MI/RPT');
  const existing = db
    .prepare('SELECT * FROM saved_reports WHERE report_number = ?')
    .get(reportNumber) as Record<string, unknown> | undefined;

  if (existing) {
    const prevVersion = Number(existing.version_number || 1);
    const nextVersion = prevVersion + 1;
    const prevHistory = safeJsonParse<SavedReportRecord['versionHistory']>(
      String(existing.version_history_json || '[]'),
      []
    );
    const updatedHistory = [
      ...prevHistory,
      {
        versionNumber: prevVersion,
        reason: params.reopenReason || 'Report updated / verified',
        actorName: params.generatedByName,
        timestamp: nowIso,
        previousStatus: String(existing.verification_status || ''),
      },
    ];
    db.prepare(
      `UPDATE saved_reports SET
        title = ?, report_date = ?, employee_id = ?, employee_name = ?,
        generated_by_id = ?, generated_by_name = ?, generated_at = ?,
        total_cash = ?, total_online = ?, total_expenses = ?, closing_balance = ?,
        verification_status = ?, payload_json = ?, version_number = ?,
        version_history_json = ?, is_locked = ?
       WHERE report_number = ?`
    ).run(
      params.title,
      params.reportDate,
      params.employeeId || null,
      params.employeeName || null,
      params.generatedById,
      params.generatedByName,
      nowIso,
      round2(params.totalCash),
      round2(params.totalOnline),
      round2(params.totalExpenses),
      round2(params.closingBalance),
      params.verificationStatus,
      JSON.stringify(params.payload),
      nextVersion,
      JSON.stringify(updatedHistory),
      params.isLocked === false ? 0 : 1,
      reportNumber
    );
    return mapSavedReportRow(
      db.prepare('SELECT * FROM saved_reports WHERE report_number = ?').get(reportNumber) as Record<string, unknown>
    );
  }

  const id = `sr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  db.prepare(
    `INSERT INTO saved_reports (
      id, report_number, report_type, title, business_name, report_date,
      employee_id, employee_name, generated_by_id, generated_by_name, generated_at,
      total_cash, total_online, total_expenses, closing_balance,
      verification_status, payload_json, version_number, version_history_json, is_locked
    ) VALUES (?, ?, ?, ?, 'Monika Industries', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, '[]', ?)`
  ).run(
    id,
    reportNumber,
    params.reportType,
    params.title,
    params.reportDate,
    params.employeeId || null,
    params.employeeName || null,
    params.generatedById,
    params.generatedByName,
    nowIso,
    round2(params.totalCash),
    round2(params.totalOnline),
    round2(params.totalExpenses),
    round2(params.closingBalance),
    params.verificationStatus,
    JSON.stringify(params.payload),
    params.isLocked === false ? 0 : 1
  );
  return mapSavedReportRow(
    db.prepare('SELECT * FROM saved_reports WHERE id = ?').get(id) as Record<string, unknown>
  );
}

function mapSavedReportRow(r: Record<string, unknown>): SavedReportRecord {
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
    payload: safeJsonParse<Record<string, unknown>>(String(r.payload_json || '{}'), {}),
    versionNumber: Number(r.version_number || 1),
    versionHistory: safeJsonParse(String(r.version_history_json || '[]'), []),
    isLocked: Boolean(r.is_locked),
  };
}

function mapStockInwardRow(r: Record<string, unknown>): StockInwardSession {
  return {
    id: String(r.id),
    inwardNumber: String(r.inward_number),
    status: String(r.status) as StockInwardSession['status'],
    entryDateTime: String(r.entry_datetime),
    dateTimeEdited: Boolean(r.date_edited_flag),
    enteredById: String(r.entered_by_id),
    enteredByName: String(r.entered_by_name),
    enteredByRole: String(r.entered_by_role) as UserRole,
    items: safeJsonParse<StockInwardItem[]>(String(r.items_json || '[]'), []),
    totalUnits: Number(r.total_units || 0),
    totalCostValue: Number(r.total_cost_value || 0),
    notes: r.notes ? String(r.notes) : undefined,
    reviewedById: r.reviewed_by_id ? String(r.reviewed_by_id) : undefined,
    reviewedByName: r.reviewed_by_name ? String(r.reviewed_by_name) : undefined,
    reviewedAt: r.reviewed_at ? String(r.reviewed_at) : undefined,
    reviewReason: r.review_reason ? String(r.review_reason) : undefined,
    correctionHistory: safeJsonParse<StockInwardCorrectionEntry[]>(
      String(r.correction_history_json || '[]'),
      []
    ),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapDayBookEntryRow(r: Record<string, unknown>): DayBookEntry {
  return {
    id: String(r.id),
    txnNumber: String(r.txn_number),
    idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : undefined,
    entryDate: String(r.entry_date),
    entryDateTime: String(r.entry_datetime),
    direction: String(r.direction) as DayBookDirection,
    category: String(r.category),
    amount: Number(r.amount || 0),
    paymentMode: String(r.payment_mode) as DayBookPaymentMode,
    partyName: String(r.party_name),
    employeeId: r.employee_id ? String(r.employee_id) : undefined,
    reason: String(r.reason),
    utrRef: r.utr_ref ? String(r.utr_ref) : undefined,
    attachmentUrl: r.attachment_url ? String(r.attachment_url) : undefined,
    enteredById: String(r.entered_by_id),
    enteredByName: String(r.entered_by_name),
    approvalStatus: String(r.approval_status || 'APPROVED') as DayBookEntry['approvalStatus'],
    sourceType: String(r.source_type || 'MANUAL') as DayBookEntry['sourceType'],
    sourceRefId: r.source_ref_id ? String(r.source_ref_id) : undefined,
    isInternalTransfer: Boolean(r.is_internal_transfer),
    createdAt: String(r.created_at),
  };
}

function computeDayBookSummary(date: string): DayBookSummary {
  const openingRow = db
    .prepare('SELECT * FROM day_book_openings WHERE date = ?')
    .get(date) as Record<string, unknown> | undefined;

  // Carry-forward: find latest verified office closing BEFORE `date`, else latest day_book closing BEFORE `date`
  const prevOffice = db
    .prepare(
      `SELECT actual_physical_cash, expected_closing_cash FROM office_daily_closings
       WHERE date < ? AND status IN ('APPROVED', 'VERIFIED', 'SUBMITTED')
       ORDER BY date DESC LIMIT 1`
    )
    .get(date) as { actual_physical_cash?: number; expected_closing_cash?: number } | undefined;

  let prevVerifiedClosing = 0;
  if (prevOffice) {
    prevVerifiedClosing = round2(
      Number(prevOffice.actual_physical_cash ?? prevOffice.expected_closing_cash ?? 0)
    );
  } else {
    const prevOpen = db
      .prepare('SELECT date, opening_cash FROM day_book_openings WHERE date < ? ORDER BY date DESC LIMIT 1')
      .get(date) as { date: string; opening_cash: number } | undefined;
    if (prevOpen) {
      const prevMovements = db
        .prepare(
          `SELECT direction, amount FROM day_book_entries
           WHERE entry_date = ? AND payment_mode = 'CASH' AND approval_status = 'APPROVED'`
        )
        .all(prevOpen.date) as Array<{ direction: string; amount: number }>;
      const netCash = prevMovements.reduce(
        (s, m) => s + (m.direction === 'MONEY_RECEIVED' ? Number(m.amount) : -Number(m.amount)),
        0
      );
      prevVerifiedClosing = round2(Number(prevOpen.opening_cash || 0) + netCash);
    }
  }

  const openingRecord: DayBookOpening | null = openingRow
    ? {
        date: String(openingRow.date),
        openingCash: Number(openingRow.opening_cash || 0),
        previousVerifiedClosingCash: Number(openingRow.previous_verified_closing_cash || 0),
        differenceFromCarryForward: Number(openingRow.difference_from_carry_forward || 0),
        remarks: openingRow.remarks ? String(openingRow.remarks) : undefined,
        confirmedById: String(openingRow.confirmed_by_id),
        confirmedByName: String(openingRow.confirmed_by_name),
        confirmedAt: String(openingRow.confirmed_at),
        status: String(openingRow.status || 'CONFIRMED') as DayBookOpening['status'],
      }
    : null;

  const openingCash = openingRecord ? openingRecord.openingCash : prevVerifiedClosing;

  const rawEntries = db
    .prepare(
      `SELECT * FROM day_book_entries WHERE entry_date = ?
       ORDER BY entry_datetime ASC, created_at ASC`
    )
    .all(date) as Array<Record<string, unknown>>;
  const entries = rawEntries.map(mapDayBookEntryRow);

  let cashReceived = 0;
  let cashPaid = 0;
  let upiReceived = 0;
  let upiPaid = 0;
  let phonepeReceived = 0;
  let phonepePaid = 0;
  let bankReceived = 0;
  let bankPaid = 0;
  let otherOnlineReceived = 0;
  let otherOnlinePaid = 0;

  entries.forEach((e) => {
    if (e.approvalStatus !== 'APPROVED') return;
    const isIn = e.direction === 'MONEY_RECEIVED';
    const amt = Number(e.amount || 0);
    if (e.paymentMode === 'CASH') {
      if (isIn) cashReceived += amt;
      else cashPaid += amt;
    } else if (e.paymentMode === 'UPI') {
      if (isIn) upiReceived += amt;
      else upiPaid += amt;
    } else if (e.paymentMode === 'PHONEPE') {
      if (isIn) phonepeReceived += amt;
      else phonepePaid += amt;
    } else if (e.paymentMode === 'BANK_TRANSFER') {
      if (isIn) bankReceived += amt;
      else bankPaid += amt;
    } else {
      if (isIn) otherOnlineReceived += amt;
      else otherOnlinePaid += amt;
    }
  });

  const closingCashInHand = round2(openingCash + cashReceived - cashPaid);
  const upiNet = round2(upiReceived - upiPaid);
  const phonepeNet = round2(phonepeReceived - phonepePaid);
  const bankNet = round2(bankReceived - bankPaid);
  const otherOnlineNet = round2(otherOnlineReceived - otherOnlinePaid);
  const totalOnlineBalance = round2(upiNet + phonepeNet + bankNet + otherOnlineNet);

  return {
    date,
    openingCash: round2(openingCash),
    previousVerifiedClosingCash: round2(prevVerifiedClosing),
    openingConfirmed: Boolean(openingRecord),
    openingRecord,
    cashReceived: round2(cashReceived),
    cashPaid: round2(cashPaid),
    closingCashInHand,
    upiNet,
    upiReceived: round2(upiReceived),
    upiPaid: round2(upiPaid),
    phonepeNet,
    phonepeReceived: round2(phonepeReceived),
    phonepePaid: round2(phonepePaid),
    bankNet,
    bankReceived: round2(bankReceived),
    bankPaid: round2(bankPaid),
    otherOnlineNet,
    otherOnlineReceived: round2(otherOnlineReceived),
    otherOnlinePaid: round2(otherOnlinePaid),
    totalOnlineBalance,
    entries,
  };
}

// ============================================================================
// EMPLOYEE LIVE DAILY CLOSING CALCULATOR (SALESMAN & DELIVERY BOY)
// ============================================================================

function computeEmployeeDailyPreview(
  state: DbState,
  employee: StoredUser,
  date: string
): StaffDailyClosingReport {
  const empRole: 'SALESMAN' | 'DELIVERY_BOY' =
    employee.role === 'DELIVERY_BOY' ? 'DELIVERY_BOY' : 'SALESMAN';

  // Existing persisted closing if any
  const savedRow = db
    .prepare('SELECT * FROM employee_daily_closings_v2 WHERE date = ? AND employee_id = ?')
    .get(date, employee.id) as Record<string, unknown> | undefined;

  // Previous closing cash in hand to carry forward (if not handed over)
  const prevRow = db
    .prepare(
      `SELECT expected_closing_cash, cash_handed_over FROM employee_daily_closings_v2
       WHERE employee_id = ? AND date < ? ORDER BY date DESC LIMIT 1`
    )
    .get(employee.id, date) as { expected_closing_cash?: number; cash_handed_over?: number } | undefined;

  const carryForwardOpening = prevRow
    ? Math.max(0, round2(Number(prevRow.expected_closing_cash || 0) - Number(prevRow.cash_handed_over || 0)))
    : 0;

  const openingCash = savedRow ? Number(savedRow.opening_cash || 0) : carryForwardOpening;
  const otherCashReceived = savedRow ? Number(savedRow.other_cash_received || 0) : 0;

  // Collections by employee on `date`
  const seenReceipts = new Set<string>();
  const collections: NonNullable<StaffDailyClosingReport['collections']> = [];

  if (empRole === 'SALESMAN') {
    state.salesmanCollectionEntries
      .filter(
        (c) =>
          c.salesmanId === employee.id &&
          (c.collectedAt || '').slice(0, 10) === date &&
          c.verificationStatus !== 'REJECTED' &&
          c.verificationStatus !== 'REVERSED'
      )
      .forEach((c) => {
        if (c.receiptNumber) seenReceipts.add(c.receiptNumber);
        collections.push({
          id: c.id,
          receiptNumber: c.receiptNumber,
          shopName: c.retailerName,
          mode: c.mode,
          amount: Number(c.amount || 0),
          utrRef: c.utrRef,
          verificationStatus: c.verificationStatus,
          collectedAt: c.collectedAt,
        });
      });
  } else {
    state.deliveryCollectionEntries
      .filter(
        (d) =>
          d.deliveryBoyId === employee.id &&
          (d.collectedAt || '').slice(0, 10) === date &&
          d.verificationStatus !== 'REJECTED' &&
          d.verificationStatus !== 'REVERSED'
      )
      .forEach((d) => {
        if (d.receiptNumber) seenReceipts.add(d.receiptNumber);
        collections.push({
          id: d.id,
          receiptNumber: d.receiptNumber || d.orderNumber || d.id,
          shopName: d.retailerName,
          mode: d.method,
          amount: Number(d.amountCollected || 0),
          utrRef: d.utrRef,
          verificationStatus: d.verificationStatus || 'PENDING',
          collectedAt: d.collectedAt,
        });
      });
  }

  // Also check `state.payments` collected by this employee on `date` not already represented
  state.payments
    .filter(
      (p) =>
        p.collectorId === employee.id &&
        (p.paymentDate || p.timestamp || '').slice(0, 10) === date &&
        p.status !== 'REJECTED' &&
        p.status !== 'REVERSED' &&
        p.verificationStatus !== 'REJECTED' &&
        p.verificationStatus !== 'REVERSED' &&
        !seenReceipts.has(p.receiptNumber) &&
        !(p.systemCollectionReceiptNumber && seenReceipts.has(p.systemCollectionReceiptNumber))
    )
    .forEach((p) => {
      seenReceipts.add(p.receiptNumber);
      collections.push({
        id: p.id,
        receiptNumber: p.receiptNumber,
        shopName: p.retailerName,
        mode: p.mode,
        amount: Number(p.amount || 0),
        utrRef: p.upiTxnId || p.gatewayPaymentId,
        verificationStatus: p.verificationStatus || p.status,
        collectedAt: p.timestamp,
      });
    });

  let cashCollected = 0;
  let onlineUpi = 0;
  let onlinePhonePe = 0;
  let onlineBank = 0;
  let onlineOther = 0;

  collections.forEach((c) => {
    const bucket = classifyPaymentMode(c.mode);
    if (bucket === 'CASH') cashCollected += c.amount;
    else if (bucket === 'UPI') onlineUpi += c.amount;
    else if (bucket === 'PHONEPE') onlinePhonePe += c.amount;
    else if (bucket === 'BANK_TRANSFER') onlineBank += c.amount;
    else onlineOther += c.amount;
  });

  const totalOnlineCollected = round2(onlineUpi + onlinePhonePe + onlineBank + onlineOther);

  // Expenses for this employee on `date`
  const empExpenses = state.staffExpenses.filter(
    (e) =>
      e.userId === employee.id &&
      (e.date || e.submittedAt || '').slice(0, 10) === date &&
      e.status !== 'DRAFT'
  );

  let approvedCashExpenses = 0;
  let pendingExpensesExcluded = 0;
  empExpenses.forEach((e) => {
    if (APPROVED_EXPENSE_STATUSES.has(e.status)) {
      const mode = String(e.reimbursementMode || 'CASH').toUpperCase();
      if (mode === 'CASH') {
        approvedCashExpenses += Number(e.approvedAmount ?? e.amount ?? 0);
      }
    } else if (e.status !== 'REJECTED') {
      pendingExpensesExcluded += Number(e.amount || 0);
    }
  });

  const cashHandedOver = savedRow ? Number(savedRow.cash_handed_over || 0) : 0;
  const expectedClosingCash = round2(
    openingCash + cashCollected + otherCashReceived - approvedCashExpenses - cashHandedOver
  );

  // Assigned summary
  let assignedSummary: StaffDailyClosingReport['assignedSummary'];
  if (empRole === 'SALESMAN') {
    const todayOrders = state.orders.filter(
      (o) => o.salesmanId === employee.id && (o.createdAt || '').slice(0, 10) === date
    );
    const todayVisits = state.shopVisits.filter(
      (v) => v.salesmanId === employee.id && (v.visitDate || '').slice(0, 10) === date
    );
    const areas = (state.salesmanAreaAssignments || [])
      .filter((a) => a.status === 'ACTIVE' && a.salesmanId === employee.id)
      .map((a) => a.notes || a.areaIds.join(', '))
      .filter(Boolean);
    assignedSummary = {
      assignedTerritoryOrRoute:
        areas.join(' · ') || employee.assignedRoute || employee.assignedBeat || 'Assigned Beat',
      totalOrdersOrDeliveries: todayOrders.length,
      completedCount: todayOrders.filter((o) => o.status !== 'CANCELLED').length,
      pendingOrFailedCount: todayOrders.filter((o) => o.status === 'PENDING_APPROVAL').length,
      visitsCount: todayVisits.length,
    };
  } else {
    const assignedDeliveries = state.orders.filter(
      (o) =>
        o.deliveryBoyId === employee.id &&
        ((o.expectedDeliveryDate || '').slice(0, 10) === date ||
          (o.deliveredAt || '').slice(0, 10) === date ||
          ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status))
    );
    assignedSummary = {
      assignedTerritoryOrRoute: employee.assignedRoute || employee.assignedVehicle || 'Delivery Route',
      totalOrdersOrDeliveries: assignedDeliveries.length,
      completedCount: assignedDeliveries.filter(
        (o) => o.status === 'DELIVERED' || o.status === 'PARTIALLY_DELIVERED'
      ).length,
      pendingOrFailedCount: assignedDeliveries.filter(
        (o) => !['DELIVERED', 'PARTIALLY_DELIVERED', 'CANCELLED'].includes(o.status)
      ).length,
    };
  }

  // Live status calculation
  const hasActivity = collections.length > 0 || empExpenses.length > 0 || assignedSummary.completedCount > 0;
  const status: WorkflowClosingStatus = savedRow
    ? (String(savedRow.status) as WorkflowClosingStatus)
    : hasActivity
    ? 'IN_PROGRESS'
    : 'NOT_STARTED';

  return {
    id: savedRow ? String(savedRow.id) : `edc-${employee.id}-${date}`,
    reportNumber: savedRow ? String(savedRow.report_number) : `DRAFT-${date}-${employee.employeeId || employee.id}`,
    date,
    employeeId: employee.id,
    employeeCode: employee.employeeId,
    employeeName: employee.name,
    employeeRole: empRole,
    assignedSummary,
    openingCash: round2(openingCash),
    cashCollected: round2(cashCollected),
    otherCashReceived: round2(otherCashReceived),
    approvedCashExpenses: round2(approvedCashExpenses),
    pendingExpensesExcluded: round2(pendingExpensesExcluded),
    onlineUpi: round2(onlineUpi),
    onlinePhonePe: round2(onlinePhonePe),
    onlineBank: round2(onlineBank),
    onlineOther: round2(onlineOther),
    totalOnlineCollected,
    expectedClosingCash,
    cashHandedOver: round2(cashHandedOver),
    denominations: savedRow ? safeJsonParse(String(savedRow.denomination_json || 'null'), undefined) : undefined,
    handedOverToId: savedRow?.handed_over_to_id ? String(savedRow.handed_over_to_id) : undefined,
    handedOverToName: savedRow?.handed_over_to_name ? String(savedRow.handed_over_to_name) : undefined,
    handedOverAt: savedRow?.handed_over_at ? String(savedRow.handed_over_at) : undefined,
    actualCashReceived: savedRow?.actual_cash_received != null ? Number(savedRow.actual_cash_received) : undefined,
    cashDifference: savedRow ? Number(savedRow.cash_difference || 0) : 0,
    cashDifferenceReason: savedRow?.cash_difference_reason ? String(savedRow.cash_difference_reason) : undefined,
    status,
    locked: savedRow ? Boolean(savedRow.locked) : false,
    remarks: savedRow?.remarks ? String(savedRow.remarks) : undefined,
    submittedAt: savedRow?.submitted_at ? String(savedRow.submitted_at) : undefined,
    verifiedByName: savedRow?.verified_by_name ? String(savedRow.verified_by_name) : undefined,
    verifiedAt: savedRow?.verified_at ? String(savedRow.verified_at) : undefined,
    auditHistory: savedRow ? safeJsonParse(String(savedRow.audit_history_json || '[]'), []) : [],
    collections,
    expenses: empExpenses.map((e) => ({
      id: e.id,
      expenseNumber: e.expenseNumber,
      category: e.categoryLabel || e.category,
      amount: e.amount,
      approvedAmount: e.approvedAmount,
      status: e.status,
      paymentSource: e.reimbursementMode || 'CASH',
    })),
  };
}

// ============================================================================
// CONSOLIDATED OFFICE DAILY CLOSING PREVIEW BUILDER
// ============================================================================

function computeOfficeClosingPreview(state: DbState, date: string): OfficeDailyClosingReport {
  const existingRow = db
    .prepare('SELECT * FROM office_daily_closings WHERE date = ?')
    .get(date) as Record<string, unknown> | undefined;

  const dayBook = computeDayBookSummary(date);

  const salesmen = state.users.filter((u) => u.role === 'SALESMAN' && !u.isBlocked && !u.isDisabled);
  const deliveryBoys = state.users.filter((u) => u.role === 'DELIVERY_BOY' && !u.isBlocked && !u.isDisabled);

  const salesmanPreviews = salesmen.map((s) => computeEmployeeDailyPreview(state, s, date));
  const deliveryPreviews = deliveryBoys.map((d) => computeEmployeeDailyPreview(state, d, date));

  const unsubmittedEmployees: OfficeDailyClosingReport['consolidatedSnapshot']['unsubmittedEmployees'] = [
    ...salesmanPreviews,
    ...deliveryPreviews,
  ]
    .filter((p) => p.status === 'NOT_STARTED' || p.status === 'IN_PROGRESS' || p.status === 'REOPENED')
    .map((p) => ({
      employeeId: p.employeeId,
      employeeName: p.employeeName,
      employeeRole: p.employeeRole,
      status: p.status,
    }));

  // Employee Handover cash verified in Day Book vs pending
  const employeeHandoverCash = round2(
    dayBook.entries
      .filter((e) => e.approvalStatus === 'APPROVED' && e.direction === 'MONEY_RECEIVED' && e.paymentMode === 'CASH' && e.sourceType === 'CASH_HANDOVER')
      .reduce((s, e) => s + e.amount, 0)
  );

  // Direct shop cash (not employee handover)
  const directShopCash = round2(
    dayBook.entries
      .filter(
        (e) =>
          e.approvalStatus === 'APPROVED' &&
          e.direction === 'MONEY_RECEIVED' &&
          e.paymentMode === 'CASH' &&
          e.sourceType !== 'CASH_HANDOVER' &&
          (e.category.toLowerCase().includes('shop') || e.sourceType === 'CUSTOMER_RECEIPT')
      )
      .reduce((s, e) => s + e.amount, 0)
  );

  const otherCashIn = round2(Math.max(0, dayBook.cashReceived - employeeHandoverCash - directShopCash));

  const approvedCashExpenses = round2(
    dayBook.entries
      .filter((e) => e.approvalStatus === 'APPROVED' && e.direction === 'MONEY_PAID' && e.paymentMode === 'CASH' && !e.isInternalTransfer)
      .reduce((s, e) => s + e.amount, 0)
  );

  const otherCashOut = round2(Math.max(0, dayBook.cashPaid - approvedCashExpenses));

  // Online collections across Day Book + Customer Payments + Salesman/Delivery verified online collections
  // Deduplicate carefully by receipt/utr/id, never counting pending in verified receipts!
  let upiTotal = dayBook.upiReceived;
  let phonePeTotal = dayBook.phonepeReceived;
  let bankTotal = dayBook.bankReceived;
  let otherOnlineTotal = dayBook.otherOnlineReceived;
  let gatewayVerified = 0;
  let pendingVerification = 0;
  let failedOrReversed = 0;

  const seenOnlineRefs = new Set<string>(
    dayBook.entries
      .filter((e) => e.paymentMode !== 'CASH' && e.utrRef)
      .map((e) => String(e.utrRef).toUpperCase())
  );

  state.payments
    .filter((p) => (p.paymentDate || p.timestamp || '').slice(0, 10) === date)
    .forEach((p) => {
      const ref = (p.upiTxnId || p.gatewayPaymentId || p.receiptNumber || p.id).toUpperCase();
      if (p.status === 'REJECTED' || p.status === 'REVERSED' || p.verificationStatus === 'REVERSED') {
        failedOrReversed += Number(p.amount || 0);
        return;
      }
      if (p.status !== 'VERIFIED') {
        pendingVerification += Number(p.amount || 0);
        return;
      }
      if (p.gatewayProvider) {
        gatewayVerified += Number(p.amount || 0);
      }
      if (seenOnlineRefs.has(ref)) return;
      seenOnlineRefs.add(ref);
      const bucket = classifyPaymentMode(p.mode);
      if (bucket === 'UPI') upiTotal += Number(p.amount || 0);
      else if (bucket === 'PHONEPE') phonePeTotal += Number(p.amount || 0);
      else if (bucket === 'BANK_TRANSFER') bankTotal += Number(p.amount || 0);
      else if (bucket === 'OTHER_ONLINE') otherOnlineTotal += Number(p.amount || 0);
    });

  // Also include verified Salesman/Delivery online entries not yet in state.payments
  [...state.salesmanCollectionEntries, ...state.deliveryCollectionEntries].forEach((entry) => {
    const dt = (entry.collectedAt || '').slice(0, 10);
    if (dt !== date) return;
    const rawMode = 'mode' in entry ? entry.mode : entry.method;
    const bucket = classifyPaymentMode(rawMode);
    if (bucket === 'CASH') return;
    const amt = 'amount' in entry ? Number(entry.amount || 0) : Number(entry.amountCollected || 0);
    const vStatus = entry.verificationStatus || 'PENDING';
    if (vStatus === 'REJECTED' || vStatus === 'REVERSED') {
      return;
    }
    const ref = (entry.utrRef || entry.receiptNumber || entry.id).toUpperCase();
    if (vStatus !== 'VERIFIED') {
      // Only add if not already counted in payments
      if (!state.payments.some((p) => p.receiptNumber === entry.receiptNumber)) {
        pendingVerification += amt;
      }
      return;
    }
    if (seenOnlineRefs.has(ref)) return;
    seenOnlineRefs.add(ref);
    if (bucket === 'UPI') upiTotal += amt;
    else if (bucket === 'PHONEPE') phonePeTotal += amt;
    else if (bucket === 'BANK_TRANSFER') bankTotal += amt;
    else otherOnlineTotal += amt;
  });

  const totalOnlineCollection = round2(upiTotal + phonePeTotal + bankTotal + otherOnlineTotal);

  const dayApprovedExpenses = state.staffExpenses.filter(
    (e) =>
      (e.date || e.approvedAt || '').slice(0, 10) === date &&
      APPROVED_EXPENSE_STATUSES.has(e.status)
  );
  const totalApprovedExpenses = round2(
    dayApprovedExpenses.reduce((s, e) => s + Number(e.approvedAmount ?? e.amount ?? 0), 0)
  );

  const expectedClosingCash = dayBook.closingCashInHand;
  const actualPhysicalCash = existingRow ? Number(existingRow.actual_physical_cash || expectedClosingCash) : expectedClosingCash;
  const cashDifference = round2(expectedClosingCash - actualPhysicalCash);

  return {
    id: existingRow ? String(existingRow.id) : `oc-${date}`,
    reportNumber: existingRow ? String(existingRow.report_number) : `PREVIEW-${date}`,
    date,
    openingCash: dayBook.openingCash,
    directShopCash,
    employeeHandoverCash,
    otherCashIn,
    approvedCashExpenses,
    otherCashOut,
    expectedClosingCash,
    actualPhysicalCash,
    cashDifference,
    cashDifferenceReason: existingRow?.cash_difference_reason ? String(existingRow.cash_difference_reason) : undefined,
    totalOnlineCollection,
    onlineBreakdown: {
      upi: round2(upiTotal),
      phonePe: round2(phonePeTotal),
      bankTransfer: round2(bankTotal),
      otherOnline: round2(otherOnlineTotal),
      gatewayVerified: round2(gatewayVerified),
      pendingVerification: round2(pendingVerification),
      failedOrReversed: round2(failedOrReversed),
    },
    totalApprovedExpenses,
    status: existingRow ? (String(existingRow.status) as WorkflowClosingStatus) : 'NOT_STARTED',
    submittedById: existingRow?.submitted_by_id ? String(existingRow.submitted_by_id) : undefined,
    submittedByName: existingRow?.submitted_by_name ? String(existingRow.submitted_by_name) : undefined,
    submittedAt: existingRow?.submitted_at ? String(existingRow.submitted_at) : undefined,
    reviewedById: existingRow?.reviewed_by_id ? String(existingRow.reviewed_by_id) : undefined,
    reviewedByName: existingRow?.reviewed_by_name ? String(existingRow.reviewed_by_name) : undefined,
    reviewedAt: existingRow?.reviewed_at ? String(existingRow.reviewed_at) : undefined,
    reviewReason: existingRow?.review_reason ? String(existingRow.review_reason) : undefined,
    consolidatedSnapshot: {
      salesmanSummaries: salesmanPreviews.map((p) => ({
        employeeId: p.employeeId,
        employeeName: p.employeeName,
        openingCash: p.openingCash,
        cashCollected: p.cashCollected,
        onlineCollected: p.totalOnlineCollected,
        approvedExpenses: p.approvedCashExpenses,
        cashHandedOver: p.cashHandedOver,
        status: p.status,
        difference: p.cashDifference || 0,
      })),
      deliverySummaries: deliveryPreviews.map((p) => ({
        employeeId: p.employeeId,
        employeeName: p.employeeName,
        assignedCount: p.assignedSummary.totalOrdersOrDeliveries,
        deliveredCount: p.assignedSummary.completedCount,
        failedOrPendingCount: p.assignedSummary.pendingOrFailedCount,
        cashCollected: p.cashCollected,
        onlineCollected: p.totalOnlineCollected,
        approvedExpenses: p.approvedCashExpenses,
        cashHandedOver: p.cashHandedOver,
        status: p.status,
        difference: p.cashDifference || 0,
      })),
      unsubmittedEmployees,
      expenseRows: dayApprovedExpenses.map((e) => ({
        id: e.id,
        expenseNumber: e.expenseNumber,
        employeeName: e.userName,
        category: e.categoryLabel || e.category,
        amount: round2(Number(e.approvedAmount ?? e.amount ?? 0)),
        paymentMode: e.reimbursementMode || 'CASH',
        approvedBy: e.approverName || 'Office',
        status: e.status,
      })),
      dayBookSummary: {
        cashReceived: dayBook.cashReceived,
        cashPaid: dayBook.cashPaid,
        closingCashInHand: dayBook.closingCashInHand,
        totalOnlineBalance: dayBook.totalOnlineBalance,
      },
    },
    versionHistory: existingRow
      ? safeJsonParse(String(existingRow.version_history_json || '[]'), [])
      : [],
  };
}

// ============================================================================
// DATE PRESET & PROFIT & LOSS COMPUTATION ENGINE
// ============================================================================

function resolveDatePresetRange(
  preset: string,
  customFrom?: string,
  customTo?: string
): { dateFrom: string; dateTo: string } {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const p = (preset || 'THIS_MONTH').toUpperCase();

  if (p === 'TODAY') return { dateFrom: today, dateTo: today };
  if (p === 'YESTERDAY') {
    const d = new Date(now);
    d.setDate(d.getDate() - 1);
    const y = d.toISOString().slice(0, 10);
    return { dateFrom: y, dateTo: y };
  }
  if (p === 'THIS_WEEK') {
    const d = new Date(now);
    const day = d.getDay();
    const diff = day === 0 ? 6 : day - 1;
    d.setDate(d.getDate() - diff);
    return { dateFrom: d.toISOString().slice(0, 10), dateTo: today };
  }
  if (p === 'PREVIOUS_MONTH' || p === 'LAST_MONTH') {
    const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const last = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
    return {
      dateFrom: first.toISOString().slice(0, 10),
      dateTo: last.toISOString().slice(0, 10),
    };
  }
  if (p === 'FINANCIAL_YEAR') {
    const yr = now.getUTCMonth() >= 3 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
    return { dateFrom: `${yr}-04-01`, dateTo: today };
  }
  if (p === 'CUSTOM' && customFrom && customTo) {
    return {
      dateFrom: customFrom <= customTo ? customFrom : customTo,
      dateTo: customFrom <= customTo ? customTo : customFrom,
    };
  }
  // Default THIS_MONTH
  return { dateFrom: `${today.slice(0, 7)}-01`, dateTo: today };
}

function getPreviousPeriodRange(dateFrom: string, dateTo: string): { dateFrom: string; dateTo: string } {
  const start = new Date(`${dateFrom}T00:00:00Z`);
  const end = new Date(`${dateTo}T00:00:00Z`);
  const spanDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
  const prevEnd = new Date(start.getTime() - 86400000);
  const prevStart = new Date(prevEnd.getTime() - (spanDays - 1) * 86400000);
  return {
    dateFrom: prevStart.toISOString().slice(0, 10),
    dateTo: prevEnd.toISOString().slice(0, 10),
  };
}

function computePeriodPnl(
  state: DbState,
  dateFrom: string,
  dateTo: string
): Omit<ProfitAndLossReport, 'preset' | 'previousPeriod'> {
  const prodMap = new Map<string, Product>();
  state.products.forEach((p) => prodMap.set(p.id, p));

  const estimateReasons: string[] = [];
  let missingCostCount = 0;
  let unbilledOrderCount = 0;

  const ordersInWindow = state.orders.filter((o) => {
    if (o.status === 'CANCELLED') return false;
    const d = (o.busyInvoiceDate || o.createdAt || '').slice(0, 10);
    return d >= dateFrom && d <= dateTo;
  });

  // Approved returns inside window
  const returnsInWindow = state.returns.filter((r) => {
    if (!['APPROVED', 'RECEIVED', 'REPLACEMENT_ISSUED', 'CREDIT_NOTE_COMPLETED'].includes(r.status)) return false;
    const d = (r.timestamp || '').slice(0, 10);
    return d >= dateFrom && d <= dateTo;
  });

  // Applied Credit/Debit notes inside window
  const notesInWindow = (state.creditDebitNotes || []).filter((n) => {
    if (n.status !== 'APPLIED') return false;
    const d = (n.approvedAt || n.createdAt || '').slice(0, 10);
    return d >= dateFrom && d <= dateTo;
  });

  const productAgg = new Map<
    string,
    {
      key: string;
      label: string;
      subLabel?: string;
      brand: string;
      category: string;
      soldQty: number;
      returnedQty: number;
      grossSales: number;
      discountsAndReturns: number;
      cogs: number;
      avgPurchaseCost: number;
    }
  >();

  const dailyMap = new Map<string, { ordersCount: number; netSales: number; cogs: number; expenses: number }>();

  let totalGrossSales = 0;
  let totalDiscountsAndReturns = 0;
  let totalCogs = 0;
  let totalNetUnitsSold = 0;

  ordersInWindow.forEach((ord) => {
    const ordDate = (ord.busyInvoiceDate || ord.createdAt || '').slice(0, 10);
    if (!ord.busyInvoiceNumber) unbilledOrderCount += 1;

    const itemTotalsRaw = ord.items.map((it) => {
      const qty = Number(it.packedQuantity ?? it.quantity ?? 0);
      const p = prodMap.get(it.productId);
      const rate = Number(it.rate || p?.sellingRate || p?.ratePerUnit || 0);
      const lineAmt = Number(it.total || qty * rate || 0);
      return { it, qty, p, rate, lineAmt };
    });

    const sumItemRaw = itemTotalsRaw.reduce((s, r) => s + r.lineAmt, 0);
    const actualInvoiceTotal = Number(ord.busyInvoiceAmount ?? ord.totalAmount ?? sumItemRaw);
    const orderLevelDiscount = Number(ord.schemeDiscount || 0);

    let ordNetSales = 0;
    let ordCogs = 0;

    itemTotalsRaw.forEach(({ it, qty, p, rate, lineAmt }) => {
      if (qty <= 0) return;
      const share = sumItemRaw > 0 ? lineAmt / sumItemRaw : 1 / Math.max(1, itemTotalsRaw.length);
      const netLine = actualInvoiceTotal > 0 ? actualInvoiceTotal * share : Math.max(0, lineAmt - orderLevelDiscount * share);
      const grossLine = Math.max(lineAmt, netLine);
      const discountPart = Math.max(0, grossLine - netLine);

      const avgCost = Number(p?.weightedAvgPurchaseRate ?? p?.purchaseRate ?? 0);
      if (avgCost <= 0) missingCostCount += 1;
      const lineCogs = round2(qty * avgCost);

      totalGrossSales += grossLine;
      totalDiscountsAndReturns += discountPart;
      totalCogs += lineCogs;
      totalNetUnitsSold += qty;

      ordNetSales += netLine;
      ordCogs += lineCogs;

      const brand = p?.brand || p?.company || 'Monika Industries';
      const category = p?.category || 'OTHER';
      const existing = productAgg.get(it.productId) || {
        key: it.productId,
        label: p?.name || it.productName,
        subLabel: brand,
        brand,
        category,
        soldQty: 0,
        returnedQty: 0,
        grossSales: 0,
        discountsAndReturns: 0,
        cogs: 0,
        avgPurchaseCost: avgCost,
      };
      existing.soldQty += qty;
      existing.grossSales += grossLine;
      existing.discountsAndReturns += discountPart;
      existing.cogs += lineCogs;
      existing.avgPurchaseCost = avgCost;
      productAgg.set(it.productId, existing);
    });

    const dEntry = dailyMap.get(ordDate) || { ordersCount: 0, netSales: 0, cogs: 0, expenses: 0 };
    dEntry.ordersCount += 1;
    dEntry.netSales += ordNetSales;
    dEntry.cogs += ordCogs;
    dailyMap.set(ordDate, dEntry);
  });

  // Apply approved returns in window (reduce netSales and recover returned COGS at avg cost)
  returnsInWindow.forEach((ret) => {
    const retDate = (ret.timestamp || '').slice(0, 10);
    const p = ret.productId ? prodMap.get(ret.productId) : undefined;
    const avgCost = Number(p?.weightedAvgPurchaseRate ?? p?.purchaseRate ?? 0);
    const retVal = Number(ret.creditAmount || 0);
    const retQty = Number(ret.quantity || 0);
    const recoveredCogs = round2(retQty * avgCost);

    totalDiscountsAndReturns += retVal;
    totalCogs = Math.max(0, totalCogs - recoveredCogs);
    totalNetUnitsSold = Math.max(0, totalNetUnitsSold - retQty);

    if (ret.productId && productAgg.has(ret.productId)) {
      const agg = productAgg.get(ret.productId)!;
      agg.returnedQty += retQty;
      agg.discountsAndReturns += retVal;
      agg.cogs = Math.max(0, agg.cogs - recoveredCogs);
    }

    const dEntry = dailyMap.get(retDate) || { ordersCount: 0, netSales: 0, cogs: 0, expenses: 0 };
    dEntry.netSales -= retVal;
    dEntry.cogs = Math.max(0, dEntry.cogs - recoveredCogs);
    dailyMap.set(retDate, dEntry);
  });

  notesInWindow.forEach((n) => {
    const amt = Number(n.amount || 0);
    if (n.type === 'CREDIT_NOTE') {
      totalDiscountsAndReturns += amt;
    } else if (n.type === 'DEBIT_NOTE') {
      totalGrossSales += amt;
    }
  });

  // Business Expenses (ONLY approved / reimbursed — never stock purchases!)
  const expensesInWindow = state.staffExpenses.filter((e) => {
    const d = (e.date || e.approvedAt || e.submittedAt || '').slice(0, 10);
    return d >= dateFrom && d <= dateTo;
  });

  let approvedBusinessExpenses = 0;
  let pendingOrRejectedExpensesExcluded = 0;
  const expCatMap = new Map<string, { category: string; amount: number; count: number }>();

  expensesInWindow.forEach((e) => {
    if (APPROVED_EXPENSE_STATUSES.has(e.status)) {
      const amt = Number(e.approvedAmount ?? e.amount ?? 0);
      approvedBusinessExpenses += amt;
      const cat = e.categoryLabel || e.category || 'Other Expense';
      const cur = expCatMap.get(cat) || { category: cat, amount: 0, count: 0 };
      cur.amount += amt;
      cur.count += 1;
      expCatMap.set(cat, cur);

      const expDate = (e.date || e.approvedAt || '').slice(0, 10);
      const dEntry = dailyMap.get(expDate) || { ordersCount: 0, netSales: 0, cogs: 0, expenses: 0 };
      dEntry.expenses += amt;
      dailyMap.set(expDate, dEntry);
    } else {
      pendingOrRejectedExpensesExcluded += Number(e.amount || 0);
    }
  });

  if (missingCostCount > 0) {
    estimateReasons.push(
      `${missingCostCount} sold line item(s) lack recorded weighted purchase cost.`
    );
  }
  if (unbilledOrderCount > 0) {
    estimateReasons.push(
      `${unbilledOrderCount} order(s) have no final BUSY invoice amount linked yet (operational estimate used).`
    );
  }
  if (pendingOrRejectedExpensesExcluded > 0) {
    estimateReasons.push(
      `₹${round2(pendingOrRejectedExpensesExcluded).toLocaleString('en-IN')} in pending/unapproved expense claims are excluded.`
    );
  }

  const netSalesValue = round2(totalGrossSales - totalDiscountsAndReturns);
  const cogs = round2(totalCogs);
  const grossProfit = round2(netSalesValue - cogs);
  const grossMarginPercent = netSalesValue > 0 ? round2((grossProfit / netSalesValue) * 100) : 0;
  const netProfit = round2(grossProfit - approvedBusinessExpenses);
  const netMarginPercent = netSalesValue > 0 ? round2((netProfit / netSalesValue) * 100) : 0;

  const currentInventoryValuation = round2(
    state.products
      .filter((p) => !p.isArchived)
      .reduce((s, p) => {
        const calc = recalcProductStockFields(p);
        return s + Number(calc.stockValuation || 0);
      }, 0)
  );

  const finalizeBreakdown = (
    items: Array<{
      key: string;
      label: string;
      subLabel?: string;
      soldQty: number;
      returnedQty: number;
      grossSales: number;
      discountsAndReturns: number;
      cogs: number;
      avgPurchaseCost: number;
    }>
  ): ProfitAndLossBreakdownRow[] =>
    items
      .map((r) => {
        const netSales = round2(r.grossSales - r.discountsAndReturns);
        const gp = round2(netSales - r.cogs);
        return {
          key: r.key,
          label: r.label,
          subLabel: r.subLabel,
          soldQty: round2(r.soldQty),
          returnedQty: round2(r.returnedQty),
          netSoldQty: round2(Math.max(0, r.soldQty - r.returnedQty)),
          grossSales: round2(r.grossSales),
          discountsAndReturns: round2(r.discountsAndReturns),
          netSales,
          avgPurchaseCost: round2(r.avgPurchaseCost),
          cogs: round2(r.cogs),
          grossProfit: gp,
          marginPercent: netSales > 0 ? round2((gp / netSales) * 100) : 0,
        };
      })
      .sort((a, b) => b.netSales - a.netSales);

  const byProduct = finalizeBreakdown(Array.from(productAgg.values()));

  const brandAgg = new Map<string, any>();
  const catAgg = new Map<string, any>();
  productAgg.forEach((row) => {
    const b = brandAgg.get(row.brand) || {
      key: row.brand,
      label: row.brand,
      soldQty: 0,
      returnedQty: 0,
      grossSales: 0,
      discountsAndReturns: 0,
      cogs: 0,
      avgPurchaseCost: 0,
    };
    b.soldQty += row.soldQty;
    b.returnedQty += row.returnedQty;
    b.grossSales += row.grossSales;
    b.discountsAndReturns += row.discountsAndReturns;
    b.cogs += row.cogs;
    brandAgg.set(row.brand, b);

    const c = catAgg.get(row.category) || {
      key: row.category,
      label: row.category.replace(/_/g, ' '),
      soldQty: 0,
      returnedQty: 0,
      grossSales: 0,
      discountsAndReturns: 0,
      cogs: 0,
      avgPurchaseCost: 0,
    };
    c.soldQty += row.soldQty;
    c.returnedQty += row.returnedQty;
    c.grossSales += row.grossSales;
    c.discountsAndReturns += row.discountsAndReturns;
    c.cogs += row.cogs;
    catAgg.set(row.category, c);
  });

  const byDaily: ProfitAndLossTimeRow[] = Array.from(dailyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dt, v]) => {
      const gp = round2(v.netSales - v.cogs);
      return {
        periodKey: dt,
        label: dt,
        ordersCount: v.ordersCount,
        netSales: round2(v.netSales),
        cogs: round2(v.cogs),
        grossProfit: gp,
        approvedExpenses: round2(v.expenses),
        netProfit: round2(gp - v.expenses),
      };
    });

  // Group weekly & monthly
  const weekMap = new Map<string, ProfitAndLossTimeRow>();
  const monthMap = new Map<string, ProfitAndLossTimeRow>();

  byDaily.forEach((d) => {
    const dtObj = new Date(`${d.periodKey}T00:00:00Z`);
    const dayOfWeek = dtObj.getUTCDay();
    const monOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const weekStart = new Date(dtObj.getTime() + monOffset * 86400000).toISOString().slice(0, 10);
    const wCur = weekMap.get(weekStart) || {
      periodKey: weekStart,
      label: `Wk of ${weekStart}`,
      ordersCount: 0,
      netSales: 0,
      cogs: 0,
      grossProfit: 0,
      approvedExpenses: 0,
      netProfit: 0,
    };
    wCur.ordersCount += d.ordersCount;
    wCur.netSales = round2(wCur.netSales + d.netSales);
    wCur.cogs = round2(wCur.cogs + d.cogs);
    wCur.grossProfit = round2(wCur.grossProfit + d.grossProfit);
    wCur.approvedExpenses = round2(wCur.approvedExpenses + d.approvedExpenses);
    wCur.netProfit = round2(wCur.netProfit + d.netProfit);
    weekMap.set(weekStart, wCur);

    const mKey = d.periodKey.slice(0, 7);
    const mCur = monthMap.get(mKey) || {
      periodKey: mKey,
      label: mKey,
      ordersCount: 0,
      netSales: 0,
      cogs: 0,
      grossProfit: 0,
      approvedExpenses: 0,
      netProfit: 0,
    };
    mCur.ordersCount += d.ordersCount;
    mCur.netSales = round2(mCur.netSales + d.netSales);
    mCur.cogs = round2(mCur.cogs + d.cogs);
    mCur.grossProfit = round2(mCur.grossProfit + d.grossProfit);
    mCur.approvedExpenses = round2(mCur.approvedExpenses + d.approvedExpenses);
    mCur.netProfit = round2(mCur.netProfit + d.netProfit);
    monthMap.set(mKey, mCur);
  });

  return {
    dateFrom,
    dateTo,
    financialYear: getIndianFinancialYearLabel(new Date(`${dateTo}T00:00:00Z`)),
    estimatedOperationalNotice: true, // Always mark as operational estimate alongside BUSY official GST books
    estimateReasons:
      estimateReasons.length > 0
        ? estimateReasons
        : ['Estimated Operational Profit based on recorded BUSY invoice values, weighted-average purchase cost, and approved operational expenses. Official GST accounts remain in BUSY 21.'],
    summary: {
      grossSales: round2(totalGrossSales),
      salesReturnsAndDiscounts: round2(totalDiscountsAndReturns),
      netSalesValue,
      costOfGoodsSold: cogs,
      grossProfit,
      grossMarginPercent,
      approvedBusinessExpenses: round2(approvedBusinessExpenses),
      pendingOrRejectedExpensesExcluded: round2(pendingOrRejectedExpensesExcluded),
      netProfit,
      netMarginPercent,
      currentInventoryValuation,
      ordersCount: ordersInWindow.length,
      netUnitsSold: round2(totalNetUnitsSold),
    },
    byProduct,
    byBrand: finalizeBreakdown(Array.from(brandAgg.values())),
    byCategory: finalizeBreakdown(Array.from(catAgg.values())),
    byDaily,
    byWeekly: Array.from(weekMap.values()),
    byMonthly: Array.from(monthMap.values()),
    expenseByCategory: Array.from(expCatMap.values()).sort((a, b) => b.amount - a.amount),
  };
}

// ============================================================================
// REGISTER ROUTES
// ============================================================================

export function registerStockPnlDaybookRoutes(
  app: Express,
  ctx: StockPnlDaybookRouteContext
): void {
  const { requireAuth, requireRoles, pushAudit, pushNotif, hasBillerWorkPerm } = ctx;

  // ==========================================================================
  // 1. BILLER STOCK INWARD & ADMIN APPROVAL + PRODUCT RATE/STOCK LEDGER
  // ==========================================================================

  app.get(
    '/api/stock-inward',
    requireAuth,
    requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      if (actor.role === 'BILLER') {
        const perm = hasBillerWorkPerm(actor, 'manageStockInward');
        if (!perm.allowed) {
          res.status(403).json({ error: perm.reason || 'Stock Inward permission is disabled.' });
          return;
        }
      }
      const statusFilter = req.query.status ? String(req.query.status).toUpperCase() : '';
      const rows = statusFilter
        ? (db
            .prepare('SELECT * FROM stock_inward_sessions WHERE status = ? ORDER BY created_at DESC')
            .all(statusFilter) as Array<Record<string, unknown>>)
        : (db
            .prepare('SELECT * FROM stock_inward_sessions ORDER BY created_at DESC')
            .all() as Array<Record<string, unknown>>);

      res.json({
        sessions: rows.map(mapStockInwardRow),
        canEditDateTime:
          isAdminRole(actor.role) || actor.billerPermissions?.editStockInwardDateTime === true,
      });
    }
  );

  app.post(
    '/api/stock-inward',
    requireAuth,
    requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      if (actor.role === 'BILLER') {
        const perm = hasBillerWorkPerm(actor, 'manageStockInward');
        if (!perm.allowed) {
          res.status(403).json({ error: perm.reason || 'Stock Inward entry disabled by Admin.' });
          return;
        }
      }

      const b = req.body || {};
      const rawItems = Array.isArray(b.items) ? b.items : [];
      if (rawItems.length === 0) {
        res.status(400).json({ error: 'At least one product entry is required in Stock Inward.' });
        return;
      }

      const canEditDt =
        isAdminRole(actor.role) || actor.billerPermissions?.editStockInwardDateTime === true;
      const nowIso = new Date().toISOString();
      const requestedDt = b.entryDateTime ? String(b.entryDateTime).trim() : '';
      if (requestedDt && !canEditDt && requestedDt.slice(0, 16) !== nowIso.slice(0, 16)) {
        res.status(403).json({
          error: 'Permission denied: You are not authorized to edit Stock Inward Entry Date/Time.',
        });
        return;
      }
      const sessionDt = canEditDt && requestedDt ? requestedDt : nowIso;

      const state = loadState();
      const prodMap = new Map(state.products.map((p) => [p.id, p]));
      const items: StockInwardItem[] = [];

      for (const raw of rawItems) {
        const p = prodMap.get(String(raw.productId || ''));
        if (!p) {
          res.status(400).json({ error: `Product "${raw.productId}" not found in Product Master.` });
          return;
        }
        const purchaseRate = Number(raw.purchaseRate);
        const saleRate = Number(raw.saleRate);
        const quantity = Number(raw.quantity);
        if (!Number.isFinite(purchaseRate) || purchaseRate <= 0) {
          res.status(400).json({ error: `Purchase Rate must be greater than 0 for "${p.name}".` });
          return;
        }
        if (!Number.isFinite(saleRate) || saleRate <= 0) {
          res.status(400).json({ error: `Sale Rate must be greater than 0 for "${p.name}".` });
          return;
        }
        if (!Number.isFinite(quantity) || quantity <= 0) {
          res.status(400).json({ error: `Stock Received Quantity must be greater than 0 for "${p.name}".` });
          return;
        }
        const itemDt = canEditDt && raw.entryDateTime ? String(raw.entryDateTime) : sessionDt;
        items.push({
          id: `sii-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          productId: p.id,
          productName: p.name,
          brand: p.brand || p.company,
          category: p.category,
          unit: p.looseUnit || p.unit || 'Pcs',
          purchaseRate: round2(purchaseRate),
          saleRate: round2(saleRate),
          quantity: round2(quantity),
          entryDateTime: itemDt,
          lineTotalCost: round2(purchaseRate * quantity),
        });
      }

      const submitNow = Boolean(b.submit);
      const status: StockInwardSession['status'] = submitNow ? 'SUBMITTED' : 'DRAFT';
      const totalUnits = round2(items.reduce((s, i) => s + i.quantity, 0));
      const totalCostValue = round2(items.reduce((s, i) => s + i.lineTotalCost, 0));
      const id = `si-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const inwardNumber = nextFinancialYearReceiptNumber('MI/SI');

      const history: StockInwardCorrectionEntry[] = [
        {
          id: `sih-${Date.now()}`,
          action: submitNow ? 'SUBMITTED' : 'CREATED',
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          reason: b.notes ? String(b.notes).trim() : undefined,
          newSummary: `${items.length} item(s), ${totalUnits} units`,
          timestamp: nowIso,
        },
      ];

      db.prepare(
        `INSERT INTO stock_inward_sessions (
          id, inward_number, status, entry_datetime, date_edited_flag,
          entered_by_id, entered_by_name, entered_by_role, items_json,
          total_units, total_cost_value, notes, correction_history_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        inwardNumber,
        status,
        sessionDt,
        canEditDt && requestedDt ? 1 : 0,
        actor.id,
        actor.name,
        actor.role,
        JSON.stringify(items),
        totalUnits,
        totalCostValue,
        b.notes ? String(b.notes).trim() : null,
        JSON.stringify(history),
        nowIso,
        nowIso
      );

      if (submitNow) {
        pushNotif(state, {
          title: `Stock Inward Submitted: ${inwardNumber}`,
          message: `${actor.name} submitted Stock Inward ${inwardNumber} (${items.length} item(s), ${totalUnits} units) for Admin approval.`,
          hindiMessage: `${actor.name} ने स्टॉक आवक ${inwardNumber} (${items.length} आइटम, ${totalUnits} यूनिट) एडमिन स्वीकृति हेतु जमा किया।`,
          type: 'SYSTEM',
          targetRole: 'ADMIN',
          relatedId: id,
        });
      }
      pushAudit(
        state,
        actor,
        'STOCK_ADJUST',
        `Stock Inward ${status}: ${inwardNumber}`,
        `${items.length} items · ${totalUnits} units · Cost ₹${totalCostValue}`,
        { amount: totalCostValue, relatedId: id, module: 'INVENTORY' }
      );
      saveState(state);

      const created = db.prepare('SELECT * FROM stock_inward_sessions WHERE id = ?').get(id) as Record<string, unknown>;
      res.status(201).json({ session: mapStockInwardRow(created), bootstrap: buildBootstrapForUser(state, actor) });
    }
  );

  app.patch(
    '/api/stock-inward/:id',
    requireAuth,
    requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const row = db
        .prepare('SELECT * FROM stock_inward_sessions WHERE id = ?')
        .get(req.params.id) as Record<string, unknown> | undefined;
      if (!row) {
        res.status(404).json({ error: 'Stock Inward session not found.' });
        return;
      }
      const existing = mapStockInwardRow(row);
      if (existing.status !== 'DRAFT' && !isAdminRole(actor.role)) {
        res.status(403).json({
          error: `Only Draft entries can be edited by Biller. Current status: ${existing.status}.`,
        });
        return;
      }
      if (existing.status === 'APPROVED') {
        res.status(403).json({
          error: 'Approved Stock Inward sessions cannot be modified directly.',
        });
        return;
      }

      const b = req.body || {};
      const state = loadState();
      const prodMap = new Map(state.products.map((p) => [p.id, p]));
      const rawItems = Array.isArray(b.items) ? b.items : existing.items;
      if (rawItems.length === 0) {
        res.status(400).json({ error: 'Stock Inward must contain at least one item.' });
        return;
      }

      const items: StockInwardItem[] = [];
      for (const raw of rawItems) {
        const p = prodMap.get(String(raw.productId || ''));
        if (!p) {
          res.status(400).json({ error: `Invalid product "${raw.productId}".` });
          return;
        }
        const purchaseRate = Number(raw.purchaseRate);
        const saleRate = Number(raw.saleRate);
        const quantity = Number(raw.quantity);
        if (!Number.isFinite(purchaseRate) || purchaseRate <= 0 || !Number.isFinite(saleRate) || saleRate <= 0 || !Number.isFinite(quantity) || quantity <= 0) {
          res.status(400).json({ error: `Invalid positive rates/quantity for "${p.name}".` });
          return;
        }
        items.push({
          id: raw.id || `sii-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          productId: p.id,
          productName: p.name,
          brand: p.brand || p.company,
          category: p.category,
          unit: p.looseUnit || p.unit || 'Pcs',
          purchaseRate: round2(purchaseRate),
          saleRate: round2(saleRate),
          quantity: round2(quantity),
          entryDateTime: raw.entryDateTime || existing.entryDateTime,
          lineTotalCost: round2(purchaseRate * quantity),
        });
      }

      const nowIso = new Date().toISOString();
      const totalUnits = round2(items.reduce((s, i) => s + i.quantity, 0));
      const totalCostValue = round2(items.reduce((s, i) => s + i.lineTotalCost, 0));
      const nextHistory: StockInwardCorrectionEntry[] = [
        ...existing.correctionHistory,
        {
          id: `sih-${Date.now()}`,
          action: 'EDITED',
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          reason: b.reason ? String(b.reason).trim() : 'Draft updated',
          oldSummary: `${existing.items.length} item(s), ${existing.totalUnits} units, ₹${existing.totalCostValue}`,
          newSummary: `${items.length} item(s), ${totalUnits} units, ₹${totalCostValue}`,
          timestamp: nowIso,
        },
      ];

      db.prepare(
        `UPDATE stock_inward_sessions SET
          items_json = ?, total_units = ?, total_cost_value = ?,
          notes = COALESCE(?, notes), correction_history_json = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        JSON.stringify(items),
        totalUnits,
        totalCostValue,
        b.notes ? String(b.notes).trim() : null,
        JSON.stringify(nextHistory),
        nowIso,
        existing.id
      );

      const updated = db.prepare('SELECT * FROM stock_inward_sessions WHERE id = ?').get(existing.id) as Record<string, unknown>;
      res.json({ session: mapStockInwardRow(updated) });
    }
  );

  app.post(
    '/api/stock-inward/:id/submit',
    requireAuth,
    requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const row = db
        .prepare('SELECT * FROM stock_inward_sessions WHERE id = ?')
        .get(req.params.id) as Record<string, unknown> | undefined;
      if (!row) {
        res.status(404).json({ error: 'Stock Inward session not found.' });
        return;
      }
      const existing = mapStockInwardRow(row);
      if (existing.status !== 'DRAFT') {
        res.status(400).json({ error: `Session is already in status "${existing.status}".` });
        return;
      }
      const nowIso = new Date().toISOString();
      const history: StockInwardCorrectionEntry[] = [
        ...existing.correctionHistory,
        {
          id: `sih-${Date.now()}`,
          action: 'SUBMITTED',
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          timestamp: nowIso,
        },
      ];
      db.prepare(
        `UPDATE stock_inward_sessions SET status = 'SUBMITTED', correction_history_json = ?, updated_at = ? WHERE id = ?`
      ).run(JSON.stringify(history), nowIso, existing.id);

      const state = loadState();
      pushNotif(state, {
        title: `Stock Inward Awaiting Approval: ${existing.inwardNumber}`,
        message: `${actor.name} submitted Stock Inward ${existing.inwardNumber} (${existing.totalUnits} units) for approval.`,
        hindiMessage: `स्टॉक आवक ${existing.inwardNumber} (${existing.totalUnits} यूनिट) स्वीकृति हेतु लंबित है।`,
        type: 'SYSTEM',
        targetRole: 'ADMIN',
        relatedId: existing.id,
      });
      saveState(state);
      const updated = db.prepare('SELECT * FROM stock_inward_sessions WHERE id = ?').get(existing.id) as Record<string, unknown>;
      res.json({ session: mapStockInwardRow(updated) });
    }
  );

  app.post(
    '/api/stock-inward/:id/review',
    requireAuth,
    requireRoles('ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const b = req.body || {};
      const action = String(b.action || '').toUpperCase();
      if (!['APPROVE', 'REJECT', 'CORRECT'].includes(action)) {
        res.status(400).json({ error: 'Action must be APPROVE, REJECT, or CORRECT.' });
        return;
      }
      const reason = String(b.reason || '').trim();
      if ((action === 'REJECT' || action === 'CORRECT') && !reason) {
        res.status(400).json({ error: 'Mandatory reason is required when rejecting or correcting Stock Inward.' });
        return;
      }

      try {
        const result = withDbTransaction(() => {
          const row = db
            .prepare('SELECT * FROM stock_inward_sessions WHERE id = ?')
            .get(req.params.id) as Record<string, unknown> | undefined;
          if (!row) return { error: 404 as const, msg: 'Stock Inward session not found.' };
          const session = mapStockInwardRow(row);
          if (session.status === 'APPROVED') {
            return { error: 400 as const, msg: 'Stock Inward session is already approved.' };
          }
          if (session.status === 'REJECTED' && action === 'REJECT') {
            return { error: 400 as const, msg: 'Stock Inward session is already rejected.' };
          }

          const nowIso = new Date().toISOString();
          const state = loadState();
          const prodMap = new Map(state.products.map((p) => [p.id, p]));

          let itemsToUse = session.items;
          if (action === 'CORRECT' || (action === 'APPROVE' && Array.isArray(b.correctedItems))) {
            const rawCorrected = Array.isArray(b.correctedItems) ? b.correctedItems : session.items;
            const nextItems: StockInwardItem[] = [];
            for (const raw of rawCorrected) {
              const p = prodMap.get(String(raw.productId || ''));
              if (!p) return { error: 400 as const, msg: `Product ${raw.productId} not found.` };
              const pr = Number(raw.purchaseRate);
              const sr = Number(raw.saleRate);
              const qty = Number(raw.quantity);
              if (!Number.isFinite(pr) || pr <= 0 || !Number.isFinite(sr) || sr <= 0 || !Number.isFinite(qty) || qty <= 0) {
                return { error: 400 as const, msg: `Positive rates & quantity required for ${p.name}.` };
              }
              nextItems.push({
                id: raw.id || `sii-${Date.now()}`,
                productId: p.id,
                productName: p.name,
                brand: p.brand || p.company,
                category: p.category,
                unit: p.looseUnit || p.unit || 'Pcs',
                purchaseRate: round2(pr),
                saleRate: round2(sr),
                quantity: round2(qty),
                entryDateTime: raw.entryDateTime || session.entryDateTime,
                lineTotalCost: round2(pr * qty),
              });
            }
            itemsToUse = nextItems;
          }

          const totalUnits = round2(itemsToUse.reduce((s, i) => s + i.quantity, 0));
          const totalCostValue = round2(itemsToUse.reduce((s, i) => s + i.lineTotalCost, 0));

          if (action === 'REJECT') {
            const nextHist: StockInwardCorrectionEntry[] = [
              ...session.correctionHistory,
              {
                id: `sih-${Date.now()}`,
                action: 'REJECTED',
                actorId: actor.id,
                actorName: actor.name,
                actorRole: actor.role,
                reason,
                timestamp: nowIso,
              },
            ];
            db.prepare(
              `UPDATE stock_inward_sessions SET
                status = 'REJECTED', reviewed_by_id = ?, reviewed_by_name = ?, reviewed_at = ?,
                review_reason = ?, correction_history_json = ?, updated_at = ?
               WHERE id = ?`
            ).run(actor.id, actor.name, nowIso, reason, JSON.stringify(nextHist), nowIso, session.id);

            pushNotif(state, {
              title: `Stock Inward Rejected: ${session.inwardNumber}`,
              message: `Admin ${actor.name} rejected ${session.inwardNumber}. Reason: ${reason}`,
              hindiMessage: `एडमिन ने स्टॉक आवक ${session.inwardNumber} अस्वीकृत किया। कारण: ${reason}`,
              type: 'SYSTEM',
              targetUserId: session.enteredById,
              relatedId: session.id,
            });
            pushAudit(state, actor, 'STOCK_ADJUST', `Rejected Stock Inward ${session.inwardNumber}`, reason, {
              relatedId: session.id,
              reason,
              module: 'INVENTORY',
            });
            saveState(state);
            const updated = db.prepare('SELECT * FROM stock_inward_sessions WHERE id = ?').get(session.id) as Record<string, unknown>;
            return { session: mapStockInwardRow(updated), state };
          }

          if (action === 'CORRECT' && !b.approveImmediately) {
            const nextHist: StockInwardCorrectionEntry[] = [
              ...session.correctionHistory,
              {
                id: `sih-${Date.now()}`,
                action: 'CORRECTED',
                actorId: actor.id,
                actorName: actor.name,
                actorRole: actor.role,
                reason,
                oldSummary: `${session.totalUnits} units · ₹${session.totalCostValue}`,
                newSummary: `${totalUnits} units · ₹${totalCostValue}`,
                timestamp: nowIso,
              },
            ];
            db.prepare(
              `UPDATE stock_inward_sessions SET
                items_json = ?, total_units = ?, total_cost_value = ?,
                review_reason = ?, correction_history_json = ?, updated_at = ?
               WHERE id = ?`
            ).run(
              JSON.stringify(itemsToUse),
              totalUnits,
              totalCostValue,
              reason,
              JSON.stringify(nextHist),
              nowIso,
              session.id
            );
            pushAudit(state, actor, 'STOCK_ADJUST', `Corrected Stock Inward ${session.inwardNumber}`, reason, {
              relatedId: session.id,
              reason,
              module: 'INVENTORY',
            });
            saveState(state);
            const updated = db.prepare('SELECT * FROM stock_inward_sessions WHERE id = ?').get(session.id) as Record<string, unknown>;
            return { session: mapStockInwardRow(updated), state };
          }

          // APPROVE: Atomic Stock + Weighted Average Purchase Cost + Historical Rate Ledger update
          const nextHist: StockInwardCorrectionEntry[] = [
            ...session.correctionHistory,
            {
              id: `sih-${Date.now()}`,
              action: 'APPROVED',
              actorId: actor.id,
              actorName: actor.name,
              actorRole: actor.role,
              reason: reason || 'Approved by Admin',
              oldSummary: `${session.totalUnits} units`,
              newSummary: `${totalUnits} units · Cost ₹${totalCostValue}`,
              timestamp: nowIso,
            },
          ];

          for (const item of itemsToUse) {
            const idx = state.products.findIndex((p) => p.id === item.productId);
            if (idx === -1) continue;
            const currentProd = recalcProductStockFields(state.products[idx]);
            const prevUnits = Number(currentProd.currentAvailableUnits || 0);
            const prevAvgCost = Number(currentProd.weightedAvgPurchaseRate ?? currentProd.purchaseRate ?? 0);
            const prevSaleRate = Number(currentProd.sellingRate ?? currentProd.ratePerUnit ?? 0);

            const denom = prevUnits + item.quantity;
            const newWeightedAvg =
              denom > 0
                ? round2((prevUnits * prevAvgCost + item.quantity * item.purchaseRate) / denom)
                : round2(item.purchaseRate);

            const updatedProd = recalcProductStockFields({
              ...currentProd,
              stockReceivedUnits: round2(Number(currentProd.stockReceivedUnits || 0) + item.quantity),
              lastPurchaseRate: round2(item.purchaseRate),
              weightedAvgPurchaseRate: newWeightedAvg,
              purchaseRate: newWeightedAvg,
              sellingRate: round2(item.saleRate),
              ratePerUnit: round2(item.saleRate),
              rateUpdatedAt: nowIso,
              availability:
                Number(currentProd.currentAvailableUnits || 0) + item.quantity > 0 &&
                currentProd.availability === 'TEMPORARILY_UNAVAILABLE'
                  ? 'AVAILABLE'
                  : currentProd.availability,
            });
            state.products[idx] = updatedProd;

            // Historical rate record (never overwrites history)
            db.prepare(
              `INSERT INTO product_rate_history (
                id, product_id, product_name, purchase_rate, sale_rate, qty_added,
                prev_weighted_avg, new_weighted_avg, source_type, source_ref, actor_name, recorded_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'STOCK_INWARD', ?, ?, ?)`
            ).run(
              `prh-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
              updatedProd.id,
              updatedProd.name,
              item.purchaseRate,
              item.saleRate,
              item.quantity,
              prevAvgCost,
              newWeightedAvg,
              session.inwardNumber,
              actor.name,
              item.entryDateTime || nowIso
            );

            // Unit stock ledger
            db.prepare(
              `INSERT INTO product_stock_ledger_units (
                id, product_id, movement_type, qty_delta_units, balance_units_after,
                unit_cost, total_cost, unit_sale_rate, source_ref, actor_name, reason, timestamp
              ) VALUES (?, ?, 'STOCK_INWARD', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(
              `pslu-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
              updatedProd.id,
              item.quantity,
              updatedProd.currentAvailableUnits || 0,
              item.purchaseRate,
              item.lineTotalCost,
              item.saleRate,
              session.inwardNumber,
              actor.name,
              reason || `Stock Inward approved (${session.inwardNumber})`,
              item.entryDateTime || nowIso
            );

            // Legacy case ledger sync
            const cp = Math.max(1, Number(updatedProd.casePack || 1));
            state.stockLedger.unshift({
              id: `sl-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
              productId: updatedProd.id,
              productName: updatedProd.name,
              changeType: 'PURCHASE',
              deltaCases: Number((item.quantity / cp).toFixed(3)),
              balanceAfterCases: Number(updatedProd.stockCases || 0),
              godown: updatedProd.godownLocation || 'Main Godown',
              reason: `Stock Inward ${session.inwardNumber}: +${item.quantity} ${item.unit} @ ₹${item.purchaseRate}`,
              actorName: actor.name,
              timestamp: nowIso,
            });

            pushAudit(
              state,
              actor,
              'STOCK_ADJUST',
              `Stock & Rate Updated: ${updatedProd.name}`,
              `Qty +${item.quantity} ${item.unit} | Purch ₹${item.purchaseRate} (Avg ${prevAvgCost} -> ${newWeightedAvg}) | Sale ${prevSaleRate} -> ${item.saleRate}`,
              {
                oldValue: `Units:${prevUnits},Avg:${prevAvgCost},Sale:${prevSaleRate}`,
                newValue: `Units:${updatedProd.currentAvailableUnits},Avg:${newWeightedAvg},Sale:${item.saleRate}`,
                relatedId: updatedProd.id,
                reason: reason || session.inwardNumber,
                module: 'INVENTORY',
              }
            );
          }

          db.prepare(
            `UPDATE stock_inward_sessions SET
              status = 'APPROVED', items_json = ?, total_units = ?, total_cost_value = ?,
              reviewed_by_id = ?, reviewed_by_name = ?, reviewed_at = ?,
              review_reason = ?, correction_history_json = ?, updated_at = ?
             WHERE id = ?`
          ).run(
            JSON.stringify(itemsToUse),
            totalUnits,
            totalCostValue,
            actor.id,
            actor.name,
            nowIso,
            reason || 'Approved',
            JSON.stringify(nextHist),
            nowIso,
            session.id
          );

          // Low stock check
          const lowStock = state.products.filter(
            (p) => !p.isArchived && (p.stockCases ?? 0) <= (p.minStockCases ?? 10)
          );
          if (lowStock.length > 0) {
            pushNotif(state, {
              title: `Low Stock Alert (${lowStock.length} Products)`,
              message: `Low stock detected: ${lowStock.slice(0, 4).map((p) => p.name).join(', ')}`,
              hindiMessage: `कम स्टॉक अलर्ट: ${lowStock.slice(0, 4).map((p) => p.name).join(', ')}`,
              type: 'SYSTEM',
              targetRole: 'ADMIN',
            });
          }

          pushNotif(state, {
            title: `Stock Inward Approved: ${session.inwardNumber}`,
            message: `Admin ${actor.name} approved Stock Inward ${session.inwardNumber} (+${totalUnits} units). Available stock updated.`,
            hindiMessage: `एडमिन ने स्टॉक आवक ${session.inwardNumber} (+${totalUnits} यूनिट) स्वीकृत कर दी। स्टॉक अपडेट हो गया है।`,
            type: 'SYSTEM',
            targetUserId: session.enteredById,
            relatedId: session.id,
          });

          const updatedRow = db.prepare('SELECT * FROM stock_inward_sessions WHERE id = ?').get(session.id) as Record<string, unknown>;
          const updatedSession = mapStockInwardRow(updatedRow);

          upsertSavedReport({
            reportNumber: session.inwardNumber,
            reportType: 'STOCK_INWARD_REPORT',
            title: `Stock Inward & Rate Record — ${session.inwardNumber}`,
            reportDate: session.entryDateTime.slice(0, 10),
            employeeId: session.enteredById,
            employeeName: session.enteredByName,
            generatedById: actor.id,
            generatedByName: actor.name,
            totalCash: 0,
            totalOnline: 0,
            totalExpenses: totalCostValue,
            closingBalance: totalUnits,
            verificationStatus: 'APPROVED',
            payload: updatedSession as unknown as Record<string, unknown>,
            isLocked: true,
          });

          saveState(state);
          return { session: updatedSession, state };
        });

        if ('error' in result && typeof result.error === 'number') {
          res.status(result.error).json({ error: result.msg });
          return;
        }
        res.json({ session: result.session, bootstrap: buildBootstrapForUser(result.state, actor) });
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Stock inward review failed.' });
      }
    }
  );

  app.get(
    '/api/products/:id/rate-stock-ledger',
    requireAuth,
    requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      if (actor.role === 'BILLER' && actor.billerPermissions?.viewProfitAndLoss !== true) {
        res.status(403).json({
          error: 'Permission denied: Viewing purchase rate history and stock valuation requires Admin grant.',
        });
        return;
      }
      const state = loadState();
      const prod = state.products.find((p) => p.id === req.params.id);
      if (!prod) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      const rateHistory = (
        db
          .prepare('SELECT * FROM product_rate_history WHERE product_id = ? ORDER BY recorded_at DESC')
          .all(prod.id) as Array<Record<string, unknown>>
      ).map(
        (r): ProductRateHistoryEntry => ({
          id: String(r.id),
          productId: String(r.product_id),
          productName: String(r.product_name),
          purchaseRate: Number(r.purchase_rate),
          saleRate: Number(r.sale_rate),
          qtyAdded: Number(r.qty_added),
          prevWeightedAvg: Number(r.prev_weighted_avg),
          newWeightedAvg: Number(r.new_weighted_avg),
          sourceType: String(r.source_type) as ProductRateHistoryEntry['sourceType'],
          sourceRef: String(r.source_ref),
          actorName: String(r.actor_name),
          recordedAt: String(r.recorded_at),
        })
      );

      const unitLedger = (
        db
          .prepare('SELECT * FROM product_stock_ledger_units WHERE product_id = ? ORDER BY timestamp DESC')
          .all(prod.id) as Array<Record<string, unknown>>
      ).map(
        (r): ProductStockUnitLedgerEntry => ({
          id: String(r.id),
          productId: String(r.product_id),
          movementType: String(r.movement_type) as ProductStockUnitLedgerEntry['movementType'],
          qtyDeltaUnits: Number(r.qty_delta_units),
          balanceUnitsAfter: Number(r.balance_units_after),
          unitCost: Number(r.unit_cost),
          totalCost: Number(r.total_cost),
          unitSaleRate: Number(r.unit_sale_rate),
          sourceRef: String(r.source_ref),
          actorName: String(r.actor_name),
          reason: r.reason ? String(r.reason) : undefined,
          timestamp: String(r.timestamp),
        })
      );

      res.json({
        product: recalcProductStockFields(prod),
        rateHistory,
        unitLedger,
      });
    }
  );

  // ==========================================================================
  // 2. PROFIT & LOSS REPORT (ADMIN + PERMISSION-GRANTED BILLER ONLY)
  // ==========================================================================

  app.get(
    '/api/reports/profit-loss',
    requireAuth,
    requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      if (actor.role === 'BILLER') {
        const perm = hasBillerWorkPerm(actor, 'viewProfitAndLoss');
        if (!perm.allowed || actor.billerPermissions?.viewProfitAndLoss !== true) {
          res.status(403).json({
            error: 'Access denied: Profit & Loss viewing is restricted to Admin or explicitly authorized Billers.',
          });
          return;
        }
      }

      const preset = String(req.query.preset || 'THIS_MONTH').toUpperCase();
      const { dateFrom, dateTo } = resolveDatePresetRange(
        preset,
        req.query.dateFrom ? String(req.query.dateFrom) : undefined,
        req.query.dateTo ? String(req.query.dateTo) : undefined
      );
      const prevRange = getPreviousPeriodRange(dateFrom, dateTo);
      const state = loadState();

      const current = computePeriodPnl(state, dateFrom, dateTo);
      const prev = computePeriodPnl(state, prevRange.dateFrom, prevRange.dateTo);

      const salesChangePct =
        prev.summary.netSalesValue > 0
          ? round2(((current.summary.netSalesValue - prev.summary.netSalesValue) / prev.summary.netSalesValue) * 100)
          : 0;
      const netProfitChangePct =
        Math.abs(prev.summary.netProfit) > 0
          ? round2(((current.summary.netProfit - prev.summary.netProfit) / Math.abs(prev.summary.netProfit)) * 100)
          : 0;

      const report: ProfitAndLossReport = {
        ...current,
        preset,
        previousPeriod: {
          dateFrom: prevRange.dateFrom,
          dateTo: prevRange.dateTo,
          netSalesValue: prev.summary.netSalesValue,
          cogs: prev.summary.costOfGoodsSold,
          grossProfit: prev.summary.grossProfit,
          approvedExpenses: prev.summary.approvedBusinessExpenses,
          netProfit: prev.summary.netProfit,
          salesChangePct,
          netProfitChangePct,
        },
      };
      res.json({ report });
    }
  );

  app.post(
    '/api/reports/profit-loss/save-snapshot',
    requireAuth,
    requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      if (actor.role === 'BILLER' && actor.billerPermissions?.viewProfitAndLoss !== true) {
        res.status(403).json({ error: 'Access denied: Profit & Loss permission required.' });
        return;
      }
      const b = req.body || {};
      const preset = String(b.preset || 'THIS_MONTH').toUpperCase();
      const { dateFrom, dateTo } = resolveDatePresetRange(preset, b.dateFrom, b.dateTo);
      const state = loadState();
      const current = computePeriodPnl(state, dateFrom, dateTo);
      const prevRange = getPreviousPeriodRange(dateFrom, dateTo);
      const prev = computePeriodPnl(state, prevRange.dateFrom, prevRange.dateTo);

      const saved = upsertSavedReport({
        reportType: 'PROFIT_LOSS_REPORT',
        title: `Profit & Loss Statement (${dateFrom} to ${dateTo})`,
        reportDate: dateTo,
        generatedById: actor.id,
        generatedByName: actor.name,
        totalCash: current.summary.netSalesValue,
        totalOnline: current.summary.grossProfit,
        totalExpenses: current.summary.approvedBusinessExpenses,
        closingBalance: current.summary.netProfit,
        verificationStatus: 'APPROVED',
        payload: {
          ...current,
          preset,
          previousPeriod: prev.summary,
        },
      });
      res.status(201).json({ savedReport: saved });
    }
  );

  // ==========================================================================
  // 3. BILLER DAY BOOK (OPENING CASH + CASH / UPI / PHONEPE / BANK LEDGER)
  // ==========================================================================

  app.get(
    '/api/day-book',
    requireAuth,
    requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      if (actor.role === 'BILLER') {
        const perm = hasBillerWorkPerm(actor, 'manageDayBook');
        if (!perm.allowed) {
          res.status(403).json({ error: perm.reason || 'Day Book permission disabled.' });
          return;
        }
      }
      const date = String(req.query.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
      res.json({ summary: computeDayBookSummary(date) });
    }
  );

  app.post(
    '/api/day-book/opening',
    requireAuth,
    requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      if (actor.role === 'BILLER') {
        const perm = hasBillerWorkPerm(actor, 'manageDayBook');
        if (!perm.allowed) {
          res.status(403).json({ error: perm.reason || 'Day Book permission disabled.' });
          return;
        }
      }
      const b = req.body || {};
      const date = String(b.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const openingCash = Number(b.openingCash);
      if (!Number.isFinite(openingCash) || openingCash < 0) {
        res.status(400).json({ error: 'Valid non-negative Opening Cash is required.' });
        return;
      }

      const currentSummary = computeDayBookSummary(date);
      const prevClosing = currentSummary.previousVerifiedClosingCash;
      const diff = round2(openingCash - prevClosing);
      const remarks = b.remarks ? String(b.remarks).trim() : '';
      if (Math.abs(diff) > 0.01 && prevClosing > 0 && !remarks) {
        res.status(400).json({
          error: `Opening Cash differs from carry-forward ₹${prevClosing} by ₹${diff}. Reason remark is mandatory.`,
        });
        return;
      }

      const nowIso = new Date().toISOString();
      db.prepare(
        `INSERT INTO day_book_openings (
          date, opening_cash, previous_verified_closing_cash, difference_from_carry_forward,
          remarks, confirmed_by_id, confirmed_by_name, confirmed_at, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'CONFIRMED')
        ON CONFLICT(date) DO UPDATE SET
          opening_cash = excluded.opening_cash,
          difference_from_carry_forward = excluded.difference_from_carry_forward,
          remarks = excluded.remarks,
          confirmed_by_id = excluded.confirmed_by_id,
          confirmed_by_name = excluded.confirmed_by_name,
          confirmed_at = excluded.confirmed_at`
      ).run(date, round2(openingCash), prevClosing, diff, remarks || null, actor.id, actor.name, nowIso);

      const state = loadState();
      pushAudit(
        state,
        actor,
        'COLLECTION_CLOSING',
        `Day Book Opening Confirmed (${date})`,
        `Opening Cash ₹${round2(openingCash)} (Carry-forward ₹${prevClosing})${remarks ? ` · ${remarks}` : ''}`,
        { amount: openingCash, module: 'FINANCE' }
      );
      saveState(state);
      res.json({ summary: computeDayBookSummary(date) });
    }
  );

  app.post(
    '/api/day-book/entries',
    requireAuth,
    requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      if (actor.role === 'BILLER') {
        const perm = hasBillerWorkPerm(actor, 'manageDayBook');
        if (!perm.allowed) {
          res.status(403).json({ error: perm.reason || 'Day Book entry permission disabled.' });
          return;
        }
      }
      const b = req.body || {};
      const idempotencyKey = b.idempotencyKey ? String(b.idempotencyKey).trim() : '';
      if (idempotencyKey) {
        const dup = db
          .prepare('SELECT * FROM day_book_entries WHERE idempotency_key = ?')
          .get(idempotencyKey) as Record<string, unknown> | undefined;
        if (dup) {
          const entry = mapDayBookEntryRow(dup);
          res.json({ entry, deduplicated: true, summary: computeDayBookSummary(entry.entryDate) });
          return;
        }
      }

      const direction = String(b.direction || 'MONEY_RECEIVED').toUpperCase() as DayBookDirection;
      if (direction !== 'MONEY_RECEIVED' && direction !== 'MONEY_PAID') {
        res.status(400).json({ error: 'Direction must be MONEY_RECEIVED or MONEY_PAID.' });
        return;
      }
      const paymentMode = String(b.paymentMode || 'CASH').toUpperCase() as DayBookPaymentMode;
      if (!VALID_DAY_BOOK_MODES.includes(paymentMode)) {
        res.status(400).json({ error: 'Invalid Payment Mode.' });
        return;
      }
      const amount = Number(b.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        res.status(400).json({ error: 'Valid positive Amount (> 0) is required.' });
        return;
      }
      const category = String(b.category || '').trim();
      const partyName = String(b.partyName || '').trim();
      const reason = String(b.reason || '').trim();
      if (!category || !partyName || !reason) {
        res.status(400).json({ error: 'Category, Person/Party Name, and Reason are mandatory.' });
        return;
      }
      if (paymentMode !== 'CASH' && !String(b.utrRef || '').trim() && !b.isInternalTransfer) {
        res.status(400).json({ error: 'UTR / Transaction Reference number is required for online entries.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const entryDate = String(b.entryDate || nowIso.slice(0, 10)).slice(0, 10);
      const entryDateTime = b.entryDateTime ? String(b.entryDateTime) : nowIso;
      const txnNumber = nextFinancialYearReceiptNumber('MI/DB');
      const id = `db-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

      db.prepare(
        `INSERT INTO day_book_entries (
          id, txn_number, idempotency_key, entry_date, entry_datetime,
          direction, category, amount, payment_mode, party_name, employee_id,
          reason, utr_ref, attachment_url, entered_by_id, entered_by_name,
          approval_status, source_type, source_ref_id, is_internal_transfer, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'APPROVED', ?, ?, ?, ?)`
      ).run(
        id,
        txnNumber,
        idempotencyKey || null,
        entryDate,
        entryDateTime,
        direction,
        category,
        round2(amount),
        paymentMode,
        partyName,
        b.employeeId ? String(b.employeeId) : null,
        reason,
        b.utrRef ? String(b.utrRef).trim() : null,
        b.attachmentUrl ? String(b.attachmentUrl) : null,
        actor.id,
        actor.name,
        b.sourceType ? String(b.sourceType) : 'MANUAL',
        b.sourceRefId ? String(b.sourceRefId) : null,
        b.isInternalTransfer ? 1 : 0,
        nowIso
      );

      const state = loadState();
      pushAudit(
        state,
        actor,
        'PAYMENT_COLLECT',
        `Day Book ${direction}: ${txnNumber}`,
        `${category} · ₹${round2(amount)} (${paymentMode}) · Party: ${partyName} · ${reason}`,
        { amount: round2(amount), relatedId: id, module: 'FINANCE' }
      );
      saveState(state);

      const created = db.prepare('SELECT * FROM day_book_entries WHERE id = ?').get(id) as Record<string, unknown>;
      res.status(201).json({
        entry: mapDayBookEntryRow(created),
        summary: computeDayBookSummary(entryDate),
      });
    }
  );

  // ==========================================================================
  // 4. SALESMAN & DELIVERY BOY DAILY REPORT / DAY CLOSING
  // ==========================================================================

  app.get(
    '/api/daily-closings/staff-preview',
    requireAuth,
    requireRoles('SALESMAN', 'DELIVERY_BOY', 'BILLER', 'ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const date = String(req.query.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const targetEmpId =
        actor.role === 'SALESMAN' || actor.role === 'DELIVERY_BOY'
          ? actor.id
          : String(req.query.employeeId || '');
      const state = loadState();
      const targetEmp = state.users.find((u) => u.id === targetEmpId);
      if (!targetEmp) {
        res.status(404).json({ error: 'Employee not found.' });
        return;
      }
      res.json({ report: computeEmployeeDailyPreview(state, targetEmp, date) });
    }
  );

  app.get(
    '/api/daily-closings/list',
    requireAuth,
    requireRoles('SALESMAN', 'DELIVERY_BOY', 'BILLER', 'ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const state = loadState();
      const date = req.query.date ? String(req.query.date).slice(0, 10) : '';
      const roleFilter = req.query.role ? String(req.query.role).toUpperCase() : '';

      if (actor.role === 'SALESMAN' || actor.role === 'DELIVERY_BOY') {
        const rows = db
          .prepare('SELECT * FROM employee_daily_closings_v2 WHERE employee_id = ? ORDER BY date DESC')
          .all(actor.id) as Array<Record<string, unknown>>;
        res.json({
          reports: rows.map((r) => safeJsonParse<StaffDailyClosingReport>(String(r.snapshot_json), {} as StaffDailyClosingReport)),
        });
        return;
      }

      if (date) {
        const targets = state.users.filter(
          (u) =>
            (u.role === 'SALESMAN' || u.role === 'DELIVERY_BOY') &&
            !u.isBlocked &&
            !u.isDisabled &&
            (!roleFilter || u.role === roleFilter)
        );
        const reports = targets.map((emp) => computeEmployeeDailyPreview(state, emp, date));
        res.json({ reports });
        return;
      }

      const rows = roleFilter
        ? (db
            .prepare('SELECT * FROM employee_daily_closings_v2 WHERE employee_role = ? ORDER BY date DESC LIMIT 100')
            .all(roleFilter) as Array<Record<string, unknown>>)
        : (db
            .prepare('SELECT * FROM employee_daily_closings_v2 ORDER BY date DESC LIMIT 100')
            .all() as Array<Record<string, unknown>>);
      res.json({
        reports: rows.map((r) => safeJsonParse<StaffDailyClosingReport>(String(r.snapshot_json), {} as StaffDailyClosingReport)),
      });
    }
  );

  app.post(
    '/api/daily-closings/staff-submit',
    requireAuth,
    requireRoles('SALESMAN', 'DELIVERY_BOY', 'BILLER', 'ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const b = req.body || {};
      const date = String(b.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const state = loadState();
      const targetEmpId =
        actor.role === 'SALESMAN' || actor.role === 'DELIVERY_BOY'
          ? actor.id
          : String(b.employeeId || '');
      const targetEmp = state.users.find((u) => u.id === targetEmpId);
      if (!targetEmp || (targetEmp.role !== 'SALESMAN' && targetEmp.role !== 'DELIVERY_BOY')) {
        res.status(404).json({ error: 'Salesman or Delivery Boy not found.' });
        return;
      }

      try {
        const result = withDbTransaction(() => {
          const existingRow = db
            .prepare('SELECT * FROM employee_daily_closings_v2 WHERE date = ? AND employee_id = ?')
            .get(date, targetEmp.id) as Record<string, unknown> | undefined;

          if (existingRow && Boolean(existingRow.locked) && String(existingRow.status) !== 'REOPENED') {
            return {
              error: 423 as const,
              msg: 'Daily closing report is already submitted and locked. Ask Admin/Biller to reopen with a reason.',
            };
          }

          const preview = computeEmployeeDailyPreview(state, targetEmp, date);
          const openingCash = b.openingCash !== undefined ? Number(b.openingCash) : preview.openingCash;
          const otherCashReceived =
            b.otherCashReceived !== undefined ? Number(b.otherCashReceived) : preview.otherCashReceived;
          const cashHandedOver = Number(b.cashHandedOver ?? 0);
          if (!Number.isFinite(openingCash) || openingCash < 0 || !Number.isFinite(otherCashReceived) || otherCashReceived < 0 || !Number.isFinite(cashHandedOver) || cashHandedOver < 0) {
            return { error: 400 as const, msg: 'Opening Cash, Other Cash, and Handover Cash must be non-negative.' };
          }

          const expectedClosingCash = round2(
            openingCash +
              preview.cashCollected +
              otherCashReceived -
              preview.approvedCashExpenses -
              cashHandedOver
          );

          const nowIso = new Date().toISOString();
          const reportNumber = existingRow
            ? String(existingRow.report_number)
            : nextFinancialYearReceiptNumber('MI/RPT');
          const id = existingRow ? String(existingRow.id) : `edc-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
          const prevHist = existingRow
            ? safeJsonParse<StaffDailyClosingReport['auditHistory']>(String(existingRow.audit_history_json || '[]'), [])
            : [];
          const auditHistory = [
            ...prevHist,
            {
              action: existingRow ? 'RESUBMITTED' : 'SUBMITTED',
              actorId: actor.id,
              actorName: actor.name,
              actorRole: actor.role,
              reason: b.remarks ? String(b.remarks).trim() : undefined,
              timestamp: nowIso,
            },
          ];

          const handedOverToId = b.handedOverToId ? String(b.handedOverToId) : 'u-biller-1';
          const billerUser = state.users.find((u) => u.id === handedOverToId) || state.users.find((u) => u.role === 'BILLER');
          const handedOverToName = b.handedOverToName ? String(b.handedOverToName) : billerUser?.name || 'Office Biller';

          const finalReport: StaffDailyClosingReport = {
            ...preview,
            id,
            reportNumber,
            openingCash: round2(openingCash),
            otherCashReceived: round2(otherCashReceived),
            expectedClosingCash,
            cashHandedOver: round2(cashHandedOver),
            denominations: b.denominations || preview.denominations,
            handedOverToId: cashHandedOver > 0 ? handedOverToId : undefined,
            handedOverToName: cashHandedOver > 0 ? handedOverToName : undefined,
            handedOverAt: cashHandedOver > 0 ? nowIso : undefined,
            status: 'SUBMITTED',
            locked: true,
            remarks: b.remarks ? String(b.remarks).trim() : preview.remarks,
            submittedAt: nowIso,
            auditHistory,
          };

          if (existingRow) {
            db.prepare(
              `UPDATE employee_daily_closings_v2 SET
                opening_cash = ?, cash_collected = ?, other_cash_received = ?, cash_expenses_approved = ?,
                online_upi = ?, online_phonepe = ?, online_bank = ?, online_other = ?, total_online = ?,
                expected_closing_cash = ?, cash_handed_over = ?, denomination_json = ?,
                handed_over_to_id = ?, handed_over_to_name = ?, handed_over_at = ?,
                status = 'SUBMITTED', locked = 1, remarks = ?, snapshot_json = ?, audit_history_json = ?, submitted_at = ?
               WHERE id = ?`
            ).run(
              finalReport.openingCash,
              finalReport.cashCollected,
              finalReport.otherCashReceived,
              finalReport.approvedCashExpenses,
              finalReport.onlineUpi,
              finalReport.onlinePhonePe,
              finalReport.onlineBank,
              finalReport.onlineOther,
              finalReport.totalOnlineCollected,
              finalReport.expectedClosingCash,
              finalReport.cashHandedOver,
              finalReport.denominations ? JSON.stringify(finalReport.denominations) : null,
              finalReport.handedOverToId || null,
              finalReport.handedOverToName || null,
              finalReport.handedOverAt || null,
              finalReport.remarks || null,
              JSON.stringify(finalReport),
              JSON.stringify(auditHistory),
              nowIso,
              id
            );
          } else {
            db.prepare(
              `INSERT INTO employee_daily_closings_v2 (
                id, report_number, date, employee_id, employee_code, employee_name, employee_role,
                opening_cash, cash_collected, other_cash_received, cash_expenses_approved,
                online_upi, online_phonepe, online_bank, online_other, total_online,
                expected_closing_cash, cash_handed_over, denomination_json,
                handed_over_to_id, handed_over_to_name, handed_over_at,
                status, locked, remarks, snapshot_json, audit_history_json, submitted_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED', 1, ?, ?, ?, ?)`
            ).run(
              id,
              reportNumber,
              date,
              targetEmp.id,
              targetEmp.employeeId || null,
              targetEmp.name,
              finalReport.employeeRole,
              finalReport.openingCash,
              finalReport.cashCollected,
              finalReport.otherCashReceived,
              finalReport.approvedCashExpenses,
              finalReport.onlineUpi,
              finalReport.onlinePhonePe,
              finalReport.onlineBank,
              finalReport.onlineOther,
              finalReport.totalOnlineCollected,
              finalReport.expectedClosingCash,
              finalReport.cashHandedOver,
              finalReport.denominations ? JSON.stringify(finalReport.denominations) : null,
              finalReport.handedOverToId || null,
              finalReport.handedOverToName || null,
              finalReport.handedOverAt || null,
              finalReport.remarks || null,
              JSON.stringify(finalReport),
              JSON.stringify(auditHistory),
              nowIso
            );
          }

          // Create pending Employee Cash Handover v2 entry if cashHandedOver > 0
          let handoverRecord: EmployeeCashHandoverV2 | null = null;
          if (cashHandedOver > 0) {
            const hoIdemp = `ho-close-${id}`;
            const existingHo = db
              .prepare('SELECT * FROM employee_cash_handovers_v2 WHERE idempotency_key = ?')
              .get(hoIdemp) as Record<string, unknown> | undefined;
            if (!existingHo) {
              const hoId = `ho2-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
              const hoNumber = nextFinancialYearReceiptNumber('MI/HO');
              const expectedFromClosing = round2(openingCash + preview.cashCollected + otherCashReceived - preview.approvedCashExpenses);
              const hoHist = [
                {
                  action: 'SUBMITTED',
                  actorName: actor.name,
                  actorRole: actor.role,
                  note: `Auto-created from Daily Closing ${reportNumber}`,
                  timestamp: nowIso,
                },
              ];
              db.prepare(
                `INSERT INTO employee_cash_handovers_v2 (
                  id, handover_number, idempotency_key, date, employee_id, employee_name, employee_role,
                  submitted_amount, denomination_json, expected_cash_from_closing, difference_amount,
                  status, remarks, submitted_at, history_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'PENDING', ?, ?, ?)`
              ).run(
                hoId,
                hoNumber,
                hoIdemp,
                date,
                targetEmp.id,
                targetEmp.name,
                finalReport.employeeRole,
                round2(cashHandedOver),
                finalReport.denominations ? JSON.stringify(finalReport.denominations) : null,
                expectedFromClosing,
                finalReport.remarks || null,
                nowIso,
                JSON.stringify(hoHist)
              );
              const createdHo = db.prepare('SELECT * FROM employee_cash_handovers_v2 WHERE id = ?').get(hoId) as Record<string, unknown>;
              handoverRecord = mapHandoverV2Row(createdHo);
            }
          }

          // Save permanently in saved_reports
          upsertSavedReport({
            reportNumber,
            reportType:
              finalReport.employeeRole === 'DELIVERY_BOY'
                ? 'DELIVERY_DAILY_REPORT'
                : 'SALESMAN_DAILY_REPORT',
            title: `${finalReport.employeeRole === 'DELIVERY_BOY' ? 'Delivery Boy' : 'Salesman'} Daily Closing — ${targetEmp.name}`,
            reportDate: date,
            employeeId: targetEmp.id,
            employeeName: targetEmp.name,
            generatedById: actor.id,
            generatedByName: actor.name,
            totalCash: round2(preview.cashCollected),
            totalOnline: preview.totalOnlineCollected,
            totalExpenses: preview.approvedCashExpenses,
            closingBalance: expectedClosingCash,
            verificationStatus: 'SUBMITTED',
            payload: finalReport as unknown as Record<string, unknown>,
            isLocked: true,
          });

          pushNotif(state, {
            title: `Daily Closing Submitted: ${targetEmp.name}`,
            message: `${targetEmp.name} (${finalReport.employeeRole}) submitted ${reportNumber}. Cash ₹${preview.cashCollected} · Handover ₹${cashHandedOver} · Online ₹${preview.totalOnlineCollected}.`,
            hindiMessage: `${targetEmp.name} ने दैनिक क्लोज़िंग ${reportNumber} जमा की (नकद ₹${preview.cashCollected}, हैंडओवर ₹${cashHandedOver})।`,
            type: 'PAYMENT',
            targetRole: 'BILLER',
            relatedId: id,
          });
          pushAudit(
            state,
            actor,
            'COLLECTION_CLOSING',
            `Daily Closing Submitted: ${reportNumber}`,
            `${targetEmp.name} (${date}) · Cash ₹${preview.cashCollected} · Handover ₹${cashHandedOver} · Online ₹${preview.totalOnlineCollected}`,
            { amount: cashHandedOver || preview.cashCollected, relatedId: id, module: 'FINANCE' }
          );
          saveState(state);
          return { report: finalReport, handover: handoverRecord };
        });

        if ('error' in result && typeof result.error === 'number') {
          res.status(result.error).json({ error: result.msg });
          return;
        }
        res.status(201).json(result);
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Daily closing submit failed.' });
      }
    }
  );

  app.post(
    '/api/daily-closings/:id/reopen',
    requireAuth,
    requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      if (actor.role === 'BILLER') {
        const perm = hasBillerWorkPerm(actor, 'reopenClosedDayClosing');
        if (!perm.allowed) {
          res.status(403).json({ error: perm.reason || 'Permission denied to reopen daily closing.' });
          return;
        }
      }
      const reason = String(req.body?.reason || '').trim();
      if (!reason) {
        res.status(400).json({ error: 'Mandatory reason is required to reopen a closed report.' });
        return;
      }

      const row = db
        .prepare('SELECT * FROM employee_daily_closings_v2 WHERE id = ?')
        .get(req.params.id) as Record<string, unknown> | undefined;
      if (!row) {
        res.status(404).json({ error: 'Daily closing report not found.' });
        return;
      }
      const nowIso = new Date().toISOString();
      const snapshot = safeJsonParse<StaffDailyClosingReport>(String(row.snapshot_json), {} as StaffDailyClosingReport);
      const history = safeJsonParse<StaffDailyClosingReport['auditHistory']>(String(row.audit_history_json || '[]'), []);
      history.push({
        action: 'REOPENED',
        actorId: actor.id,
        actorName: actor.name,
        actorRole: actor.role,
        reason,
        timestamp: nowIso,
      });
      snapshot.status = 'REOPENED';
      snapshot.locked = false;
      snapshot.auditHistory = history;

      db.prepare(
        `UPDATE employee_daily_closings_v2 SET status = 'REOPENED', locked = 0, snapshot_json = ?, audit_history_json = ? WHERE id = ?`
      ).run(JSON.stringify(snapshot), JSON.stringify(history), String(row.id));

      upsertSavedReport({
        reportNumber: String(row.report_number),
        reportType:
          String(row.employee_role) === 'DELIVERY_BOY'
            ? 'DELIVERY_DAILY_REPORT'
            : 'SALESMAN_DAILY_REPORT',
        title: `${String(row.employee_role) === 'DELIVERY_BOY' ? 'Delivery Boy' : 'Salesman'} Daily Closing — ${String(row.employee_name)}`,
        reportDate: String(row.date),
        employeeId: String(row.employee_id),
        employeeName: String(row.employee_name),
        generatedById: actor.id,
        generatedByName: actor.name,
        totalCash: Number(row.cash_collected || 0),
        totalOnline: Number(row.total_online || 0),
        totalExpenses: Number(row.cash_expenses_approved || 0),
        closingBalance: Number(row.expected_closing_cash || 0),
        verificationStatus: 'REOPENED',
        payload: snapshot as unknown as Record<string, unknown>,
        isLocked: false,
        reopenReason: reason,
      });

      const state = loadState();
      pushNotif(state, {
        title: `Daily Closing Reopened: ${String(row.report_number)}`,
        message: `${actor.name} reopened your daily closing (${String(row.date)}). Reason: ${reason}`,
        hindiMessage: `${actor.name} ने आपकी दैनिक रिपोर्ट (${String(row.date)}) सुधार हेतु पुनः खोली। कारण: ${reason}`,
        type: 'PAYMENT',
        targetUserId: String(row.employee_id),
        relatedId: String(row.id),
      });
      pushAudit(state, actor, 'COLLECTION_CLOSING', `Reopened Closing ${String(row.report_number)}`, reason, {
        relatedId: String(row.id),
        reason,
        module: 'FINANCE',
      });
      saveState(state);
      res.json({ report: snapshot });
    }
  );

  // ==========================================================================
  // 5. EMPLOYEE CASH HANDOVER CENTRE V2 -> ATOMIC VERIFY + AUTO DAY BOOK
  // ==========================================================================

  app.get(
    '/api/handovers-v2',
    requireAuth,
    requireRoles('SALESMAN', 'DELIVERY_BOY', 'BILLER', 'ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const roleFilter = req.query.role ? String(req.query.role).toUpperCase() : '';
      const statusFilter = req.query.status ? String(req.query.status).toUpperCase() : '';

      let sql = 'SELECT * FROM employee_cash_handovers_v2 WHERE 1=1';
      const args: string[] = [];
      if (actor.role === 'SALESMAN' || actor.role === 'DELIVERY_BOY') {
        sql += ' AND employee_id = ?';
        args.push(actor.id);
      } else if (roleFilter) {
        sql += ' AND employee_role = ?';
        args.push(roleFilter);
      }
      if (statusFilter) {
        sql += ' AND status = ?';
        args.push(statusFilter);
      }
      sql += ' ORDER BY submitted_at DESC LIMIT 200';

      const rows = db.prepare(sql).all(...args) as Array<Record<string, unknown>>;
      res.json({ handovers: rows.map(mapHandoverV2Row) });
    }
  );

  app.post(
    '/api/handovers-v2',
    requireAuth,
    requireRoles('SALESMAN', 'DELIVERY_BOY', 'BILLER', 'ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const b = req.body || {};
      const idempKey = b.idempotencyKey ? String(b.idempotencyKey).trim() : '';
      if (idempKey) {
        const dup = db
          .prepare('SELECT * FROM employee_cash_handovers_v2 WHERE idempotency_key = ?')
          .get(idempKey) as Record<string, unknown> | undefined;
        if (dup) {
          res.json({ handover: mapHandoverV2Row(dup), deduplicated: true });
          return;
        }
      }

      const submittedAmount = Number(b.submittedAmount);
      if (!Number.isFinite(submittedAmount) || submittedAmount <= 0) {
        res.status(400).json({ error: 'Valid positive Cash Handover amount is required.' });
        return;
      }

      const state = loadState();
      const targetEmpId =
        actor.role === 'SALESMAN' || actor.role === 'DELIVERY_BOY'
          ? actor.id
          : String(b.employeeId || '');
      const emp = state.users.find((u) => u.id === targetEmpId);
      if (!emp || (emp.role !== 'SALESMAN' && emp.role !== 'DELIVERY_BOY')) {
        res.status(404).json({ error: 'Salesman or Delivery Boy not found.' });
        return;
      }

      const date = String(b.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const preview = computeEmployeeDailyPreview(state, emp, date);
      const nowIso = new Date().toISOString();
      const id = `ho2-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      const handoverNumber = nextFinancialYearReceiptNumber('MI/HO');
      const history = [
        {
          action: 'SUBMITTED',
          actorName: actor.name,
          actorRole: actor.role,
          note: b.remarks ? String(b.remarks).trim() : undefined,
          timestamp: nowIso,
        },
      ];

      db.prepare(
        `INSERT INTO employee_cash_handovers_v2 (
          id, handover_number, idempotency_key, date, employee_id, employee_name, employee_role,
          submitted_amount, denomination_json, expected_cash_from_closing, difference_amount,
          status, remarks, submitted_at, history_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'PENDING', ?, ?, ?)`
      ).run(
        id,
        handoverNumber,
        idempKey || null,
        date,
        emp.id,
        emp.name,
        emp.role,
        round2(submittedAmount),
        b.denominations ? JSON.stringify(b.denominations) : null,
        round2(preview.expectedClosingCash),
        b.remarks ? String(b.remarks).trim() : null,
        nowIso,
        JSON.stringify(history)
      );

      pushNotif(state, {
        title: `Cash Handover Pending: ${emp.name}`,
        message: `${emp.name} submitted ₹${round2(submittedAmount)} cash (${handoverNumber}) for physical verification.`,
        hindiMessage: `${emp.name} ने ₹${round2(submittedAmount)} कैश हैंडओवर (${handoverNumber}) सत्यापन हेतु जमा किया।`,
        type: 'PAYMENT',
        targetRole: 'BILLER',
        relatedId: id,
      });
      saveState(state);

      const created = db.prepare('SELECT * FROM employee_cash_handovers_v2 WHERE id = ?').get(id) as Record<string, unknown>;
      res.status(201).json({ handover: mapHandoverV2Row(created) });
    }
  );

  app.post(
    '/api/handovers-v2/:id/verify',
    requireAuth,
    requireRoles('BILLER', 'ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      if (actor.role === 'BILLER') {
        const permA = hasBillerWorkPerm(actor, 'verifyCashHandover');
        const permB = hasBillerWorkPerm(actor, 'verifyCollections');
        if (!permA.allowed && !permB.allowed) {
          res.status(403).json({ error: permA.reason || 'Cash handover verification permission disabled.' });
          return;
        }
      }

      const b = req.body || {};
      const actualReceived = Number(b.actualReceivedAmount);
      if (!Number.isFinite(actualReceived) || actualReceived < 0) {
        res.status(400).json({ error: 'Valid non-negative Actual Cash Received amount is required.' });
        return;
      }

      try {
        const result = withDbTransaction(() => {
          const row = db
            .prepare('SELECT * FROM employee_cash_handovers_v2 WHERE id = ?')
            .get(req.params.id) as Record<string, unknown> | undefined;
          if (!row) return { error: 404 as const, msg: 'Cash handover record not found.' };
          const ho = mapHandoverV2Row(row);
          if (ho.dayBookEntryId || ho.status === 'VERIFIED') {
            return {
              error: 400 as const,
              msg: 'Cash handover is already verified and posted to Day Book (double entry prevented).',
            };
          }

          const diff = round2(ho.submittedAmount - actualReceived);
          const diffReason = String(b.differenceReason || b.reason || '').trim();
          if (Math.abs(diff) > 0.01 && !diffReason) {
            return {
              error: 400 as const,
              msg: `Difference of ₹${diff} found between Submitted (₹${ho.submittedAmount}) and Received (₹${actualReceived}). Mandatory reason required.`,
            };
          }

          const nowIso = new Date().toISOString();
          const nextStatus: EmployeeCashHandoverV2['status'] =
            Math.abs(diff) > 0.01 ? 'DIFFERENCE_FOUND' : 'VERIFIED';

          // Atomic Day Book Entry (ONE entry per handover via idempotency_key)
          const dbIdempKey = `ho-db-${ho.id}`;
          let dayBookEntryId = '';
          const existingDb = db
            .prepare('SELECT id FROM day_book_entries WHERE idempotency_key = ?')
            .get(dbIdempKey) as { id: string } | undefined;
          if (existingDb) {
            dayBookEntryId = existingDb.id;
          } else if (actualReceived > 0) {
            dayBookEntryId = `db-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
            const txnNumber = nextFinancialYearReceiptNumber('MI/DB');
            db.prepare(
              `INSERT INTO day_book_entries (
                id, txn_number, idempotency_key, entry_date, entry_datetime,
                direction, category, amount, payment_mode, party_name, employee_id,
                reason, utr_ref, attachment_url, entered_by_id, entered_by_name,
                approval_status, source_type, source_ref_id, is_internal_transfer, created_at
              ) VALUES (?, ?, ?, ?, ?, 'MONEY_RECEIVED', 'Cash Received from Employee', ?, 'CASH', ?, ?, ?, NULL, NULL, ?, ?, 'APPROVED', 'CASH_HANDOVER', ?, 0, ?)`
            ).run(
              dayBookEntryId,
              txnNumber,
              dbIdempKey,
              ho.date,
              nowIso,
              round2(actualReceived),
              `${ho.employeeName} (${ho.employeeRole})`,
              ho.employeeId,
              `Handover ${ho.handoverNumber} verified${diffReason ? ` · Diff Note: ${diffReason}` : ''}`,
              actor.id,
              actor.name,
              ho.id,
              nowIso
            );
          }

          const nextHist = [
            ...ho.history,
            {
              action: nextStatus,
              actorName: actor.name,
              actorRole: actor.role,
              note: `Received ₹${round2(actualReceived)} / Submitted ₹${ho.submittedAmount}${diffReason ? ` · ${diffReason}` : ''}`,
              timestamp: nowIso,
            },
          ];

          db.prepare(
            `UPDATE employee_cash_handovers_v2 SET
              actual_received_amount = ?, difference_amount = ?, difference_reason = ?,
              status = ?, day_book_entry_id = ?, verified_by_id = ?, verified_by_name = ?,
              verified_at = ?, history_json = ?
             WHERE id = ?`
          ).run(
            round2(actualReceived),
            diff,
            diffReason || null,
            nextStatus,
            dayBookEntryId || null,
            actor.id,
            actor.name,
            nowIso,
            JSON.stringify(nextHist),
            ho.id
          );

          // Update employee daily closing record if present for this date
          const closingRow = db
            .prepare('SELECT * FROM employee_daily_closings_v2 WHERE date = ? AND employee_id = ?')
            .get(ho.date, ho.employeeId) as Record<string, unknown> | undefined;
          if (closingRow) {
            const snap = safeJsonParse<StaffDailyClosingReport>(String(closingRow.snapshot_json), {} as StaffDailyClosingReport);
            snap.actualCashReceived = round2(actualReceived);
            snap.cashDifference = diff;
            snap.cashDifferenceReason = diffReason || undefined;
            snap.status = nextStatus;
            snap.verifiedByName = actor.name;
            snap.verifiedAt = nowIso;
            db.prepare(
              `UPDATE employee_daily_closings_v2 SET
                actual_cash_received = ?, cash_difference = ?, cash_difference_reason = ?,
                status = ?, verified_by_name = ?, verified_at = ?, snapshot_json = ?
               WHERE id = ?`
            ).run(
              round2(actualReceived),
              diff,
              diffReason || null,
              nextStatus,
              actor.name,
              nowIso,
              JSON.stringify(snap),
              String(closingRow.id)
            );
          }

          const updatedHo = mapHandoverV2Row(
            db.prepare('SELECT * FROM employee_cash_handovers_v2 WHERE id = ?').get(ho.id) as Record<string, unknown>
          );

          upsertSavedReport({
            reportNumber: ho.handoverNumber,
            reportType: 'CASH_HANDOVER_RECEIPT',
            title: `Cash Handover Verification Receipt — ${ho.employeeName}`,
            reportDate: ho.date,
            employeeId: ho.employeeId,
            employeeName: ho.employeeName,
            generatedById: actor.id,
            generatedByName: actor.name,
            totalCash: round2(actualReceived),
            totalOnline: 0,
            totalExpenses: Math.abs(diff),
            closingBalance: round2(actualReceived),
            verificationStatus: nextStatus,
            payload: updatedHo as unknown as Record<string, unknown>,
            isLocked: true,
          });

          const state = loadState();
          if (Math.abs(diff) > 0.01) {
            pushNotif(state, {
              title: `ALERT: Cash Handover Difference (${ho.handoverNumber})`,
              message: `${ho.employeeName}: Submitted ₹${ho.submittedAmount}, Biller Received ₹${round2(actualReceived)} (Diff ₹${diff}). Reason: ${diffReason}`,
              hindiMessage: `कैश अंतर अलर्ट (${ho.handoverNumber}): ${ho.employeeName} ने ₹${ho.submittedAmount} जमा किए, प्राप्त ₹${round2(actualReceived)} (अंतर ₹${diff})।`,
              type: 'EMERGENCY',
              targetRole: 'ADMIN',
              relatedId: ho.id,
            });
          } else {
            pushNotif(state, {
              title: `Cash Handover Verified: ${ho.handoverNumber}`,
              message: `Your cash handover of ₹${round2(actualReceived)} was verified by ${actor.name}.`,
              hindiMessage: `आपका ₹${round2(actualReceived)} कैश हैंडओवर (${ho.handoverNumber}) सत्यापित हो गया।`,
              type: 'PAYMENT',
              targetUserId: ho.employeeId,
              relatedId: ho.id,
            });
          }
          pushAudit(
            state,
            actor,
            'CASH_HANDOVER',
            `Handover ${nextStatus}: ${ho.handoverNumber}`,
            `${ho.employeeName} · Submitted ₹${ho.submittedAmount} · Actual ₹${round2(actualReceived)} · Diff ₹${diff}`,
            { amount: actualReceived, relatedId: ho.id, reason: diffReason, module: 'FINANCE' }
          );
          saveState(state);
          return { handover: updatedHo, dayBookEntryId };
        });

        if ('error' in result && typeof result.error === 'number') {
          res.status(result.error).json({ error: result.msg });
          return;
        }
        res.json(result);
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Cash handover verification failed.' });
      }
    }
  );

  // ==========================================================================
  // 6. DAILY CONSOLIDATED OFFICE CLOSING + ADMIN APPROVAL / REOPEN
  // ==========================================================================

  app.get(
    '/api/office-closing/preview',
    requireAuth,
    requireRoles('BILLER', 'ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const date = String(req.query.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const state = loadState();
      const historyRows = db
        .prepare('SELECT * FROM office_daily_closings ORDER BY date DESC LIMIT 30')
        .all() as Array<Record<string, unknown>>;
      res.json({
        closing: computeOfficeClosingPreview(state, date),
        recentClosings: historyRows.map(mapOfficeClosingRow),
      });
    }
  );

  app.post(
    '/api/office-closing/remind-unsubmitted',
    requireAuth,
    requireRoles('BILLER', 'ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const date = String(req.body?.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const state = loadState();
      const preview = computeOfficeClosingPreview(state, date);
      const pendingList = preview.consolidatedSnapshot.unsubmittedEmployees;

      pendingList.forEach((emp) => {
        pushNotif(state, {
          title: `Daily Closing Pending (${date})`,
          message: `${actor.name} reminds you to submit your Daily Report & Cash Handover for ${date}.`,
          hindiMessage: `कृपया ${date} की अपनी दैनिक रिपोर्ट व कैश हैंडओवर तुरंत जमा करें।`,
          type: 'PAYMENT',
          targetUserId: emp.employeeId,
        });
      });
      saveState(state);
      res.json({ remindedCount: pendingList.length, reminded: pendingList });
    }
  );

  app.post(
    '/api/office-closing/submit',
    requireAuth,
    requireRoles('BILLER', 'ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      if (actor.role === 'BILLER') {
        const perm = hasBillerWorkPerm(actor, 'submitOfficeClosing');
        if (!perm.allowed) {
          res.status(403).json({ error: perm.reason || 'Office closing submission permission disabled.' });
          return;
        }
      }
      const b = req.body || {};
      const date = String(b.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const state = loadState();

      try {
        const result = withDbTransaction(() => {
          const existing = db
            .prepare('SELECT * FROM office_daily_closings WHERE date = ?')
            .get(date) as Record<string, unknown> | undefined;

          if (existing && String(existing.status) === 'APPROVED') {
            return {
              error: 423 as const,
              msg: 'Office closing for this date is already Approved by Admin. Ask Admin to Reopen first.',
            };
          }

          const preview = computeOfficeClosingPreview(state, date);
          const actualPhysicalCash =
            b.actualPhysicalCash !== undefined
              ? Number(b.actualPhysicalCash)
              : preview.expectedClosingCash;
          if (!Number.isFinite(actualPhysicalCash) || actualPhysicalCash < 0) {
            return { error: 400 as const, msg: 'Actual Physical Cash must be non-negative.' };
          }
          const cashDiff = round2(preview.expectedClosingCash - actualPhysicalCash);
          const diffReason = String(b.cashDifferenceReason || b.reason || '').trim();
          if (Math.abs(cashDiff) > 0.01 && !diffReason) {
            return {
              error: 400 as const,
              msg: `Physical Cash difference of ₹${cashDiff} found. Mandatory explanation required.`,
            };
          }

          const nowIso = new Date().toISOString();
          const reportNumber = existing
            ? String(existing.report_number)
            : nextFinancialYearReceiptNumber('MI/OC');
          const id = existing ? String(existing.id) : `oc-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
          const prevHist = existing
            ? safeJsonParse<OfficeDailyClosingReport['versionHistory']>(String(existing.version_history_json || '[]'), [])
            : [];
          const nextHist = [
            ...prevHist,
            {
              version: prevHist.length + 1,
              status: 'SUBMITTED',
              actorName: actor.name,
              reason: diffReason || 'Consolidated Office Closing Submitted',
              timestamp: nowIso,
            },
          ];

          if (existing) {
            db.prepare(
              `UPDATE office_daily_closings SET
                opening_cash = ?, direct_shop_cash = ?, employee_handover_cash = ?, other_cash_in = ?,
                approved_cash_expenses = ?, other_cash_out = ?, expected_closing_cash = ?,
                actual_physical_cash = ?, cash_difference = ?, cash_difference_reason = ?,
                total_online_collection = ?, online_breakdown_json = ?, total_approved_expenses = ?,
                status = 'SUBMITTED', submitted_by_id = ?, submitted_by_name = ?, submitted_at = ?,
                consolidated_snapshot_json = ?, version_history_json = ?
               WHERE id = ?`
            ).run(
              preview.openingCash,
              preview.directShopCash,
              preview.employeeHandoverCash,
              preview.otherCashIn,
              preview.approvedCashExpenses,
              preview.otherCashOut,
              preview.expectedClosingCash,
              round2(actualPhysicalCash),
              cashDiff,
              diffReason || null,
              preview.totalOnlineCollection,
              JSON.stringify(preview.onlineBreakdown),
              preview.totalApprovedExpenses,
              actor.id,
              actor.name,
              nowIso,
              JSON.stringify(preview.consolidatedSnapshot),
              JSON.stringify(nextHist),
              id
            );
          } else {
            db.prepare(
              `INSERT INTO office_daily_closings (
                id, report_number, date, opening_cash, direct_shop_cash, employee_handover_cash,
                other_cash_in, approved_cash_expenses, other_cash_out, expected_closing_cash,
                actual_physical_cash, cash_difference, cash_difference_reason,
                total_online_collection, online_breakdown_json, total_approved_expenses,
                status, submitted_by_id, submitted_by_name, submitted_at,
                consolidated_snapshot_json, version_history_json
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED', ?, ?, ?, ?, ?)`
            ).run(
              id,
              reportNumber,
              date,
              preview.openingCash,
              preview.directShopCash,
              preview.employeeHandoverCash,
              preview.otherCashIn,
              preview.approvedCashExpenses,
              preview.otherCashOut,
              preview.expectedClosingCash,
              round2(actualPhysicalCash),
              cashDiff,
              diffReason || null,
              preview.totalOnlineCollection,
              JSON.stringify(preview.onlineBreakdown),
              preview.totalApprovedExpenses,
              actor.id,
              actor.name,
              nowIso,
              JSON.stringify(preview.consolidatedSnapshot),
              JSON.stringify(nextHist)
            );
          }

          const updatedClosing = mapOfficeClosingRow(
            db.prepare('SELECT * FROM office_daily_closings WHERE id = ?').get(id) as Record<string, unknown>
          );

          upsertSavedReport({
            reportNumber,
            reportType: 'DAILY_OFFICE_CLOSING',
            title: `Daily Consolidated Office Closing — ${date}`,
            reportDate: date,
            generatedById: actor.id,
            generatedByName: actor.name,
            totalCash: round2(actualPhysicalCash),
            totalOnline: preview.totalOnlineCollection,
            totalExpenses: preview.totalApprovedExpenses,
            closingBalance: round2(actualPhysicalCash),
            verificationStatus: 'SUBMITTED',
            payload: updatedClosing as unknown as Record<string, unknown>,
            isLocked: true,
          });

          pushNotif(state, {
            title: `Office Closing Submitted: ${reportNumber}`,
            message: `${actor.name} submitted Daily Office Closing for ${date}. Physical Cash: ₹${round2(actualPhysicalCash)}, Online: ₹${preview.totalOnlineCollection}.`,
            hindiMessage: `${actor.name} ने ${date} की समेकित कार्यालय क्लोज़िंग (${reportNumber}) एडमिन स्वीकृति हेतु जमा की।`,
            type: 'PAYMENT',
            targetRole: 'ADMIN',
            relatedId: id,
          });
          pushAudit(
            state,
            actor,
            'COLLECTION_CLOSING',
            `Office Closing Submitted: ${reportNumber}`,
            `Date ${date} · Cash ₹${round2(actualPhysicalCash)} · Online ₹${preview.totalOnlineCollection} · Diff ₹${cashDiff}`,
            { amount: actualPhysicalCash, relatedId: id, module: 'FINANCE' }
          );
          saveState(state);
          return { closing: updatedClosing };
        });

        if ('error' in result && typeof result.error === 'number') {
          res.status(result.error).json({ error: result.msg });
          return;
        }
        res.status(201).json(result);
      } catch (err) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Office closing submission failed.' });
      }
    }
  );

  app.post(
    '/api/office-closing/:id/review',
    requireAuth,
    requireRoles('ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const b = req.body || {};
      const action = String(b.action || '').toUpperCase();
      if (!['APPROVE', 'REJECT', 'REOPEN'].includes(action)) {
        res.status(400).json({ error: 'Action must be APPROVE, REJECT, or REOPEN.' });
        return;
      }
      const reason = String(b.reason || '').trim();
      if ((action === 'REJECT' || action === 'REOPEN') && !reason) {
        res.status(400).json({ error: 'Mandatory reason is required when rejecting or reopening Office Closing.' });
        return;
      }

      const row = db
        .prepare('SELECT * FROM office_daily_closings WHERE id = ?')
        .get(req.params.id) as Record<string, unknown> | undefined;
      if (!row) {
        res.status(404).json({ error: 'Office closing report not found.' });
        return;
      }

      const nextStatus: WorkflowClosingStatus =
        action === 'APPROVE' ? 'APPROVED' : action === 'REOPEN' ? 'REOPENED' : 'DIFFERENCE_FOUND';
      const nowIso = new Date().toISOString();
      const prevHist = safeJsonParse<OfficeDailyClosingReport['versionHistory']>(String(row.version_history_json || '[]'), []);
      const nextHist = [
        ...prevHist,
        {
          version: prevHist.length + 1,
          status: nextStatus,
          actorName: actor.name,
          reason: reason || `Admin ${action}`,
          timestamp: nowIso,
        },
      ];

      db.prepare(
        `UPDATE office_daily_closings SET
          status = ?, reviewed_by_id = ?, reviewed_by_name = ?, reviewed_at = ?,
          review_reason = ?, version_history_json = ?
         WHERE id = ?`
      ).run(nextStatus, actor.id, actor.name, nowIso, reason || 'Approved', JSON.stringify(nextHist), String(row.id));

      const updated = mapOfficeClosingRow(
        db.prepare('SELECT * FROM office_daily_closings WHERE id = ?').get(String(row.id)) as Record<string, unknown>
      );

      upsertSavedReport({
        reportNumber: updated.reportNumber,
        reportType: 'DAILY_OFFICE_CLOSING',
        title: `Daily Consolidated Office Closing — ${updated.date}`,
        reportDate: updated.date,
        generatedById: actor.id,
        generatedByName: actor.name,
        totalCash: updated.actualPhysicalCash,
        totalOnline: updated.totalOnlineCollection,
        totalExpenses: updated.totalApprovedExpenses,
        closingBalance: updated.actualPhysicalCash,
        verificationStatus: nextStatus,
        payload: updated as unknown as Record<string, unknown>,
        isLocked: nextStatus === 'APPROVED',
        reopenReason: action === 'REOPEN' || action === 'REJECT' ? reason : undefined,
      });

      const state = loadState();
      pushNotif(state, {
        title: `Office Closing ${nextStatus}: ${updated.reportNumber}`,
        message: `Admin ${actor.name} marked ${updated.reportNumber} as ${nextStatus}${reason ? ` (${reason})` : ''}.`,
        hindiMessage: `एडमिन ने समेकित कार्यालय क्लोज़िंग ${updated.reportNumber} को ${nextStatus} किया।`,
        type: 'PAYMENT',
        targetRole: 'BILLER',
        relatedId: updated.id,
      });
      pushAudit(state, actor, 'COLLECTION_CLOSING', `Office Closing ${nextStatus}: ${updated.reportNumber}`, reason || nextStatus, {
        relatedId: updated.id,
        reason,
        module: 'FINANCE',
      });
      saveState(state);

      res.json({ closing: updated });
    }
  );

  // ==========================================================================
  // 7. PERMANENT SAVED REPORTS HISTORY (LOCKED AGAINST SILENT DELETION)
  // ==========================================================================

  app.get(
    '/api/saved-reports',
    requireAuth,
    requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER', 'SALESMAN', 'DELIVERY_BOY'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      if (actor.role === 'BILLER' && actor.billerPermissions?.viewReportHistory === false) {
        res.status(403).json({ error: 'Report History permission is disabled by Admin.' });
        return;
      }

      const q = String(req.query.q || '').trim().toLowerCase();
      const reportType = String(req.query.reportType || '').trim().toUpperCase();
      const dateFrom = String(req.query.dateFrom || '').trim();
      const dateTo = String(req.query.dateTo || '').trim();
      const empId = String(req.query.employeeId || '').trim();

      let sql = 'SELECT * FROM saved_reports WHERE 1=1';
      const args: string[] = [];

      if (actor.role === 'SALESMAN' || actor.role === 'DELIVERY_BOY') {
        sql += ' AND employee_id = ?';
        args.push(actor.id);
      } else if (empId) {
        sql += ' AND employee_id = ?';
        args.push(empId);
      }

      if (reportType && reportType !== 'ALL') {
        sql += ' AND report_type = ?';
        args.push(reportType);
      }
      if (dateFrom) {
        sql += ' AND report_date >= ?';
        args.push(dateFrom);
      }
      if (dateTo) {
        sql += ' AND report_date <= ?';
        args.push(dateTo);
      }
      if (actor.role === 'BILLER' && actor.billerPermissions?.viewProfitAndLoss !== true) {
        sql += " AND report_type != 'PROFIT_LOSS_REPORT'";
      }

      sql += ' ORDER BY report_date DESC, generated_at DESC LIMIT 300';
      let rows = (db.prepare(sql).all(...args) as Array<Record<string, unknown>>).map(mapSavedReportRow);
      if (q) {
        rows = rows.filter(
          (r) =>
            r.reportNumber.toLowerCase().includes(q) ||
            r.title.toLowerCase().includes(q) ||
            (r.employeeName || '').toLowerCase().includes(q) ||
            r.generatedByName.toLowerCase().includes(q)
        );
      }
      res.json({ reports: rows });
    }
  );

  app.post(
    '/api/saved-reports/day-book-snapshot',
    requireAuth,
    requireRoles('BILLER', 'ADMIN', 'SUPER_ADMIN'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const date = String(req.body?.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const summary = computeDayBookSummary(date);
      const saved = upsertSavedReport({
        reportType: 'DAY_BOOK_REPORT',
        title: `Biller Day Book Ledger — ${date}`,
        reportDate: date,
        generatedById: actor.id,
        generatedByName: actor.name,
        totalCash: summary.cashReceived,
        totalOnline: summary.totalOnlineBalance,
        totalExpenses: summary.cashPaid,
        closingBalance: summary.closingCashInHand,
        verificationStatus: summary.openingConfirmed ? 'VERIFIED' : 'SUBMITTED',
        payload: summary as unknown as Record<string, unknown>,
      });
      res.status(201).json({ savedReport: saved });
    }
  );

  app.get(
    '/api/saved-reports/:id',
    requireAuth,
    requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER', 'SALESMAN', 'DELIVERY_BOY'),
    (req: AuthedRequest, res: Response) => {
      const actor = req.authUser!;
      const row = db
        .prepare('SELECT * FROM saved_reports WHERE id = ?')
        .get(req.params.id) as Record<string, unknown> | undefined;
      if (!row) {
        res.status(404).json({ error: 'Saved report not found.' });
        return;
      }
      const rep = mapSavedReportRow(row);
      if ((actor.role === 'SALESMAN' || actor.role === 'DELIVERY_BOY') && rep.employeeId !== actor.id) {
        res.status(403).json({ error: 'Access denied.' });
        return;
      }
      if (
        actor.role === 'BILLER' &&
        rep.reportType === 'PROFIT_LOSS_REPORT' &&
        actor.billerPermissions?.viewProfitAndLoss !== true
      ) {
        res.status(403).json({ error: 'Access denied: Profit & Loss permission required.' });
        return;
      }
      res.json({ report: rep });
    }
  );

  app.delete(
    '/api/saved-reports/:id',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const row = db
        .prepare('SELECT * FROM saved_reports WHERE id = ?')
        .get(req.params.id) as Record<string, unknown> | undefined;
      if (!row) {
        res.status(404).json({ error: 'Report not found.' });
        return;
      }
      // Permanent historical archive: verified / locked / approved reports cannot be deleted!
      res.status(423).json({
        error: 'Permanent Report History records are locked and cannot be deleted. Use Reopen workflow with audit reason if revisions are needed.',
      });
    }
  );
}

function mapHandoverV2Row(r: Record<string, unknown>): EmployeeCashHandoverV2 {
  return {
    id: String(r.id),
    handoverNumber: String(r.handover_number),
    idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : undefined,
    date: String(r.date),
    employeeId: String(r.employee_id),
    employeeName: String(r.employee_name),
    employeeRole: String(r.employee_role) as 'SALESMAN' | 'DELIVERY_BOY',
    submittedAmount: Number(r.submitted_amount || 0),
    denominations: safeJsonParse(String(r.denomination_json || 'null'), undefined),
    expectedCashFromClosing: Number(r.expected_cash_from_closing || 0),
    actualReceivedAmount: r.actual_received_amount != null ? Number(r.actual_received_amount) : undefined,
    differenceAmount: Number(r.difference_amount || 0),
    differenceReason: r.difference_reason ? String(r.difference_reason) : undefined,
    status: String(r.status) as EmployeeCashHandoverV2['status'],
    dayBookEntryId: r.day_book_entry_id ? String(r.day_book_entry_id) : undefined,
    remarks: r.remarks ? String(r.remarks) : undefined,
    submittedAt: String(r.submitted_at),
    verifiedById: r.verified_by_id ? String(r.verified_by_id) : undefined,
    verifiedByName: r.verified_by_name ? String(r.verified_by_name) : undefined,
    verifiedAt: r.verified_at ? String(r.verified_at) : undefined,
    history: safeJsonParse(String(r.history_json || '[]'), []),
  };
}

function mapOfficeClosingRow(r: Record<string, unknown>): OfficeDailyClosingReport {
  return {
    id: String(r.id),
    reportNumber: String(r.report_number),
    date: String(r.date),
    openingCash: Number(r.opening_cash || 0),
    directShopCash: Number(r.direct_shop_cash || 0),
    employeeHandoverCash: Number(r.employee_handover_cash || 0),
    otherCashIn: Number(r.other_cash_in || 0),
    approvedCashExpenses: Number(r.approved_cash_expenses || 0),
    otherCashOut: Number(r.other_cash_out || 0),
    expectedClosingCash: Number(r.expected_closing_cash || 0),
    actualPhysicalCash: Number(r.actual_physical_cash || 0),
    cashDifference: Number(r.cash_difference || 0),
    cashDifferenceReason: r.cash_difference_reason ? String(r.cash_difference_reason) : undefined,
    totalOnlineCollection: Number(r.total_online_collection || 0),
    onlineBreakdown: safeJsonParse(String(r.online_breakdown_json || '{}'), {
      upi: 0,
      phonePe: 0,
      bankTransfer: 0,
      otherOnline: 0,
      gatewayVerified: 0,
      pendingVerification: 0,
      failedOrReversed: 0,
    }),
    totalApprovedExpenses: Number(r.total_approved_expenses || 0),
    status: String(r.status) as WorkflowClosingStatus,
    submittedById: r.submitted_by_id ? String(r.submitted_by_id) : undefined,
    submittedByName: r.submitted_by_name ? String(r.submitted_by_name) : undefined,
    submittedAt: r.submitted_at ? String(r.submitted_at) : undefined,
    reviewedById: r.reviewed_by_id ? String(r.reviewed_by_id) : undefined,
    reviewedByName: r.reviewed_by_name ? String(r.reviewed_by_name) : undefined,
    reviewedAt: r.reviewed_at ? String(r.reviewed_at) : undefined,
    reviewReason: r.review_reason ? String(r.review_reason) : undefined,
    consolidatedSnapshot: safeJsonParse(String(r.consolidated_snapshot_json || '{}'), {
      salesmanSummaries: [],
      deliverySummaries: [],
      unsubmittedEmployees: [],
      expenseRows: [],
      dayBookSummary: {
        cashReceived: 0,
        cashPaid: 0,
        closingCashInHand: 0,
        totalOnlineBalance: 0,
      },
    }),
    versionHistory: safeJsonParse(String(r.version_history_json || '[]'), []),
  };
}
