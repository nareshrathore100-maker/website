import crypto from 'node:crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import {
  db,
  loadState,
  saveState,
  buildBootstrapForUser,
  nextFinancialYearReceiptNumber,
  calculateShopkeeperOutstanding,
  syncRetailerOutstandingFromLedger,
  syncCompanyRow,
  syncBillRegisterForState,
  upsertBillRegisterFromOrder,
  insertStockAdjustmentRow,
  listStockAdjustments,
  insertAccountAdjustmentRow,
  updateAccountAdjustmentRow,
  listAccountAdjustments,
  type DbState,
} from './db.ts';
import { isAdminRole } from './rbac.ts';
import { recalcProductStockFields, upsertSavedReport } from './stockPnlDaybookRoutes.ts';
import { ensureOriginalOrderSnapshot } from './packingEnhancedRoutes.ts';
import { registerBillerOrderWorkflowEngineRoutes } from './billerOrderWorkflowEngine.ts';
import type { StoredUser } from './seedData.ts';
import type {
  UserRole,
  AuditLogEntry,
  AppNotification,
  BillerPermissionKey,
  AccountAdjustmentRecord,
  AccountAdjustmentType,
  StockAdjustmentRecord,
  BillerReportKey,
  CreditDebitNote,
} from '../src/types/index.ts';

type AuthedRequest = Request & { authUser?: StoredUser };

export interface BillerWorkflowRouteContext {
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

function round2(n: number): number {
  return Number((Number(n) || 0).toFixed(2));
}

function getBillerReportTitle(key: BillerReportKey): string {
  const titles: Record<BillerReportKey, string> = {
    DAILY_SALES_BILLING: 'Daily Sales & Billing Report',
    ORDER_SOURCE: 'Order Source Report (Shopkeeper vs Salesman vs Biller)',
    PENDING_ORDERS: 'Pending Orders Report',
    PACKING_PROGRESS_PACKED: 'Packing Progress & Packed Orders Report',
    PACKER_WORK: 'Packer Work Report',
    SELF_PACKING: 'Self-Packing Report',
    DELIVERY_ASSIGNED_DISPATCH: 'Delivery Assigned & Dispatch Report',
    DELIVERY_BOY_WISE: 'Delivery Boy-wise Report',
    DELIVERED_ORDERS: 'Delivered Orders Report',
    RETURNED_FAILED_PARTIAL: 'Returned / Failed / Partial Delivery Report',
    SALESMAN_ORDERS: 'Salesman-wise Order Report',
    SALESMAN_COLLECTIONS: 'Salesman Collection Report',
    DELIVERY_COLLECTIONS: 'Delivery Collection Report',
    MODE_WISE_COLLECTIONS: 'Cash vs Online vs UPI vs Cheque Collection Report',
    PAYMENT_PENDING_VERIFICATION: 'Payment Pending Verification Report',
    CASH_HANDOVER: 'Cash Handover Report',
    DAILY_CLOSING: 'Daily Closing Report',
    OUTSTANDING_ADJUSTMENTS: 'Shopkeeper Outstanding & Adjustment Report',
    PRODUCT_STOCK_MOVEMENT: 'Product Stock Movement Report',
    DAYBOOK_FINANCIAL_SUMMARY: 'Daybook Financial Summary Report',
  };
  return titles[key] || key;
}

function buildBillerSuiteReportData(
  state: DbState,
  actor: StoredUser,
  params: {
    reportKey: BillerReportKey;
    date?: string;
    dateFrom?: string;
    dateTo?: string;
    employeeId?: string;
    village?: string;
    shopkeeperQuery?: string;
    status?: string;
  }
): {
  reportKey: BillerReportKey;
  title: string;
  generatedAt: string;
  filters: Record<string, string>;
  summaryCards: Array<{ label: string; value: string | number }>;
  columns: Array<{ key: string; label: string; align?: 'left' | 'right' }>;
  rows: Array<Record<string, string | number>>;
} {
  const nowIso = new Date().toISOString();
  const reportKey = params.reportKey;
  const dateFilter = (params.date || '').trim();
  const from = (params.dateFrom || dateFilter || '').trim();
  const to = (params.dateTo || dateFilter || '').trim();
  const empFilter = (params.employeeId || '').trim();
  const villageFilter = (params.village || '').trim().toLowerCase();
  const shopFilter = (params.shopkeeperQuery || '').trim().toLowerCase();
  const statusFilter = (params.status || '').trim().toUpperCase();

  const canSeeCost =
    isAdminRole(actor.role) || (actor.role === 'BILLER' && actor.billerPermissions?.viewProfitAndLoss === true);

  const inRange = (iso?: string) => {
    if (!iso) return true;
    const d = iso.slice(0, 10);
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  };

  const matchShopAndVillage = (shop?: string, village?: string) => {
    if (villageFilter && !(village || '').toLowerCase().includes(villageFilter)) return false;
    if (shopFilter && !(shop || '').toLowerCase().includes(shopFilter)) return false;
    return true;
  };

  const filterOrders = () =>
    state.orders.filter(
      (o) =>
        inRange(o.busyInvoiceDate || o.createdAt) &&
        matchShopAndVillage(o.retailerName, o.village) &&
        (!empFilter ||
          o.salesmanId === empFilter ||
          o.packerId === empFilter ||
          o.selfPackingById === empFilter ||
          o.billerId === empFilter ||
          o.deliveryBoyId === empFilter) &&
        (!statusFilter || statusFilter === 'ALL' || o.status === statusFilter)
    );

  const bills = syncBillRegisterForState(state);
  const accountAdj = listAccountAdjustments();
  const stockAdj = listStockAdjustments(500);

  let columns: Array<{ key: string; label: string; align?: 'left' | 'right' }> = [];
  let rows: Array<Record<string, string | number>> = [];
  let summaryCards: Array<{ label: string; value: string | number }> = [];

  switch (reportKey) {
    case 'DAILY_SALES_BILLING': {
      const filteredBills = bills.filter(
        (b) =>
          inRange(b.invoiceDate) &&
          matchShopAndVillage(b.shopName, b.village) &&
          (!empFilter || b.salesmanId === empFilter || b.packerId === empFilter || b.billerId === empFilter) &&
          (!statusFilter || statusFilter === 'ALL' || b.deliveryStatus === statusFilter || b.paymentStatus === statusFilter)
      );
      const totalBilled = round2(filteredBills.reduce((s, b) => s + b.invoiceAmount, 0));
      const totalOutstanding = round2(filteredBills.reduce((s, b) => s + b.outstandingAmount, 0));
      summaryCards = [
        { label: 'Total Bills', value: filteredBills.length },
        { label: 'Total Billed Amount', value: `₹${totalBilled.toLocaleString('en-IN')}` },
        { label: 'Invoice Outstanding', value: `₹${totalOutstanding.toLocaleString('en-IN')}` },
      ];
      columns = [
        { key: 'invoiceDate', label: 'Bill Date' },
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'orderNumber', label: 'Order #' },
        { key: 'shopName', label: 'Shopkeeper' },
        { key: 'village', label: 'Village' },
        { key: 'orderSource', label: 'Source' },
        { key: 'billerName', label: 'Biller' },
        { key: 'invoiceAmount', label: 'Amount (₹)', align: 'right' },
        { key: 'paymentStatus', label: 'Payment' },
        { key: 'deliveryStatus', label: 'Delivery Status' },
      ];
      rows = filteredBills.map((b) => ({
        invoiceDate: b.invoiceDate,
        invoiceNumber: b.invoiceNumber,
        orderNumber: b.orderNumber,
        shopName: b.shopName,
        village: b.village,
        orderSource: b.orderSource,
        billerName: b.billerName || '-',
        invoiceAmount: b.invoiceAmount,
        paymentStatus: b.paymentStatus,
        deliveryStatus: b.deliveryStatus,
      }));
      break;
    }

    case 'ORDER_SOURCE': {
      const orders = filterOrders();
      const shopCount = orders.filter((o) => o.placedByRole === 'RETAILER' || o.placedByRole === 'REORDER').length;
      const salesCount = orders.filter((o) => !['RETAILER', 'REORDER', 'BILLER'].includes(o.placedByRole || '')).length;
      const billerCount = orders.filter((o) => o.placedByRole === 'BILLER').length;
      summaryCards = [
        { label: 'Shopkeeper Self Orders', value: shopCount },
        { label: 'Salesman Orders', value: salesCount },
        { label: 'Biller Created Orders', value: billerCount },
        { label: 'Total Value', value: `₹${round2(orders.reduce((s, o) => s + (o.busyInvoiceAmount ?? o.totalAmount), 0)).toLocaleString('en-IN')}` },
      ];
      columns = [
        { key: 'date', label: 'Order Date' },
        { key: 'orderNumber', label: 'Order #' },
        { key: 'sourceLabel', label: 'Order Source' },
        { key: 'shopName', label: 'Shopkeeper' },
        { key: 'village', label: 'Village' },
        { key: 'createdBy', label: 'Salesman / Biller' },
        { key: 'status', label: 'Status' },
        { key: 'amount', label: 'Amount (₹)', align: 'right' },
      ];
      rows = orders.map((o) => ({
        date: o.createdAt.slice(0, 10),
        orderNumber: o.orderNumber,
        sourceLabel:
          o.orderSourceLabel ||
          (o.placedByRole === 'BILLER'
            ? 'Biller Created Order'
            : o.placedByRole === 'RETAILER' || o.placedByRole === 'REORDER'
            ? 'Shopkeeper Self Order'
            : 'Salesman Order'),
        shopName: o.retailerName,
        village: o.village,
        createdBy: o.placedByRole === 'BILLER' ? o.billerName || '-' : o.salesmanName || '-',
        status: o.status,
        amount: round2(o.busyInvoiceAmount ?? o.totalAmount),
      }));
      break;
    }

    case 'PENDING_ORDERS': {
      const pending = filterOrders().filter(
        (o) => !['DELIVERED', 'CANCELLED', 'REJECTED'].includes(o.status)
      );
      summaryCards = [
        { label: 'Pending Orders', value: pending.length },
        { label: 'Pending Packing', value: pending.filter((o) => o.status === 'PENDING_PACKING' || o.status === 'PACKING_IN_PROGRESS').length },
        { label: 'Packed – Bill Pending', value: pending.filter((o) => !o.busyInvoiceNumber && (o.status === 'PACKED' || Boolean(o.packedAt))).length },
      ];
      columns = [
        { key: 'date', label: 'Order Date' },
        { key: 'orderNumber', label: 'Order #' },
        { key: 'shopName', label: 'Shopkeeper' },
        { key: 'village', label: 'Village' },
        { key: 'status', label: 'Current Stage' },
        { key: 'packer', label: 'Packer' },
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'amount', label: 'Amount (₹)', align: 'right' },
      ];
      rows = pending.map((o) => ({
        date: o.createdAt.slice(0, 10),
        orderNumber: o.orderNumber,
        shopName: o.retailerName,
        village: o.village,
        status: o.status,
        packer: o.selfPackingByName ? `${o.selfPackingByName} (Self)` : o.packerName || 'Common Inbox',
        invoiceNumber: o.busyInvoiceNumber || 'Pending Bill',
        amount: round2(o.busyInvoiceAmount ?? o.totalAmount),
      }));
      break;
    }

    case 'PACKING_PROGRESS_PACKED': {
      const relevant = filterOrders().filter((o) =>
        ['PENDING_PACKING', 'PACKING_IN_PROGRESS', 'PACKED', 'PENDING_BILLING', 'BILLED_DISPATCHED'].includes(o.status) ||
        Boolean(o.packingCompletedAt || o.packedAt)
      );
      summaryCards = [
        { label: 'Total Tracked', value: relevant.length },
        { label: 'In Progress', value: relevant.filter((o) => o.status === 'PACKING_IN_PROGRESS').length },
        { label: 'Packed', value: relevant.filter((o) => Boolean(o.packedAt || o.packingCompletedAt)).length },
      ];
      columns = [
        { key: 'orderNumber', label: 'Order #' },
        { key: 'shopName', label: 'Shopkeeper' },
        { key: 'packer', label: 'Packed By' },
        { key: 'status', label: 'Status' },
        { key: 'cartons', label: 'Cartons', align: 'right' },
        { key: 'thailas', label: 'Thailas', align: 'right' },
        { key: 'kattas', label: 'Kattas', align: 'right' },
        { key: 'loose', label: 'Loose', align: 'right' },
        { key: 'totalPackages', label: 'Total Nag', align: 'right' },
      ];
      rows = relevant.map((o) => ({
        orderNumber: o.orderNumber,
        shopName: o.retailerName,
        packer: o.selfPackingByName ? `${o.selfPackingByName} (Self)` : o.packerName || '-',
        status: o.status,
        cartons: o.cartonPackageCount ?? o.packedBoxesCount ?? 0,
        thailas: o.thailaPackageCount ?? o.packedTheliCount ?? 0,
        kattas: o.kattaPackageCount ?? o.packedKattaCount ?? 0,
        loose: o.loosePackageCount ?? o.otherPackageCount ?? 0,
        totalPackages: o.totalNagCount ?? 0,
      }));
      break;
    }

    case 'PACKER_WORK': {
      const packed = filterOrders().filter((o) => Boolean(o.packerId || o.packedAt || o.packingCompletedAt));
      const byPacker = new Map<string, { name: string; orders: number; totalNag: number; itemsCount: number; returned: number }>();
      for (const o of packed) {
        const key = o.packerId || o.selfPackingById || 'unknown';
        const name = o.selfPackingByName ? `${o.selfPackingByName} (Self)` : o.packerName || 'Packer';
        const cur = byPacker.get(key) || { name, orders: 0, totalNag: 0, itemsCount: 0, returned: 0 };
        cur.orders += 1;
        cur.totalNag += Number(o.totalNagCount || 0);
        cur.itemsCount += o.items.length;
        cur.returned += o.returnedForPackingHistory?.length || 0;
        byPacker.set(key, cur);
      }
      summaryCards = [
        { label: 'Active Packers', value: byPacker.size },
        { label: 'Total Orders Packed', value: packed.length },
      ];
      columns = [
        { key: 'packerName', label: 'Packer' },
        { key: 'ordersPacked', label: 'Orders Handled', align: 'right' },
        { key: 'totalItems', label: 'Total Line Items', align: 'right' },
        { key: 'totalNag', label: 'Total Nag', align: 'right' },
        { key: 'returnedCount', label: 'Returned Revisions', align: 'right' },
      ];
      rows = Array.from(byPacker.values()).map((v) => ({
        packerName: v.name,
        ordersPacked: v.orders,
        totalItems: v.itemsCount,
        totalNag: v.totalNag,
        returnedCount: v.returned,
      }));
      break;
    }

    case 'SELF_PACKING': {
      const selfPacked = filterOrders().filter(
        (o) => Boolean(o.workflowMode === 'DIRECT_SELF_PACKING' || o.selfPackingById || o.packingType === 'SELF_PACK')
      );
      summaryCards = [
        { label: 'Self-Packed Orders', value: selfPacked.length },
        { label: 'Total Self-Pack Nag', value: selfPacked.reduce((s, o) => s + Number(o.totalNagCount || 0), 0) },
      ];
      columns = [
        { key: 'date', label: 'Packed Date' },
        { key: 'orderNumber', label: 'Order #' },
        { key: 'refNumber', label: 'Self-Pack Ref' },
        { key: 'shopName', label: 'Shopkeeper' },
        { key: 'billerName', label: 'Self-Packed By' },
        { key: 'packages', label: 'Carton/Thaila/Katta/Loose' },
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'status', label: 'Status' },
      ];
      rows = selfPacked.map((o) => ({
        date: (o.packedAt || o.packingCompletedAt || o.createdAt).slice(0, 10),
        orderNumber: o.orderNumber,
        refNumber: o.activePackingRefNumber || '-',
        shopName: o.retailerName,
        billerName: o.selfPackingByName || o.billerName || '-',
        packages: `${o.cartonPackageCount ?? o.packedBoxesCount ?? 0}C / ${o.thailaPackageCount ?? o.packedTheliCount ?? 0}T / ${o.kattaPackageCount ?? o.packedKattaCount ?? 0}K / ${o.loosePackageCount ?? o.otherPackageCount ?? 0}L`,
        invoiceNumber: o.busyInvoiceNumber || 'Bill Pending',
        status: o.status,
      }));
      break;
    }

    case 'DELIVERY_ASSIGNED_DISPATCH': {
      const assigned = filterOrders().filter((o) => Boolean(o.deliveryBoyId));
      summaryCards = [
        { label: 'Total Assigned/Dispatched', value: assigned.length },
        { label: 'Scheduled', value: assigned.filter((o) => o.status === 'DELIVERY_SCHEDULED').length },
        { label: 'Out For Delivery', value: assigned.filter((o) => o.status === 'OUT_FOR_DELIVERY').length },
      ];
      columns = [
        { key: 'sequence', label: 'Seq #', align: 'right' },
        { key: 'orderNumber', label: 'Order #' },
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'shopName', label: 'Shopkeeper' },
        { key: 'village', label: 'Village' },
        { key: 'deliveryBoyName', label: 'Delivery Boy' },
        { key: 'expectedDeliveryDate', label: 'Exp Date' },
        { key: 'status', label: 'Status' },
      ];
      rows = assigned.map((o) => ({
        sequence: o.deliverySequence ?? '-',
        orderNumber: o.orderNumber,
        invoiceNumber: o.busyInvoiceNumber || '-',
        shopName: o.retailerName,
        village: o.village,
        deliveryBoyName: o.deliveryBoyName || '-',
        expectedDeliveryDate: o.expectedDeliveryDate || '-',
        status: o.status,
      }));
      break;
    }

    case 'DELIVERY_BOY_WISE': {
      const assigned = filterOrders().filter((o) => Boolean(o.deliveryBoyId));
      const grouped = new Map<string, { name: string; assigned: number; delivered: number; failed: number; amount: number }>();
      for (const o of assigned) {
        const key = o.deliveryBoyId!;
        const cur = grouped.get(key) || { name: o.deliveryBoyName || 'Delivery Boy', assigned: 0, delivered: 0, failed: 0, amount: 0 };
        cur.assigned += 1;
        if (o.status === 'DELIVERED') cur.delivered += 1;
        if (['FAILED_DELIVERY', 'PARTIALLY_DELIVERED', 'RETURNED'].includes(o.status)) cur.failed += 1;
        cur.amount = round2(cur.amount + Number(o.busyInvoiceAmount ?? o.totalAmount ?? 0));
        grouped.set(key, cur);
      }
      summaryCards = [
        { label: 'Delivery Boys Active', value: grouped.size },
        { label: 'Total Trips/Stops', value: assigned.length },
      ];
      columns = [
        { key: 'deliveryBoyName', label: 'Delivery Boy' },
        { key: 'assigned', label: 'Assigned', align: 'right' },
        { key: 'delivered', label: 'Delivered', align: 'right' },
        { key: 'failed', label: 'Failed/Partial', align: 'right' },
        { key: 'amount', label: 'Bill Value (₹)', align: 'right' },
      ];
      rows = Array.from(grouped.values());
      break;
    }

    case 'DELIVERED_ORDERS': {
      const delivered = filterOrders().filter((o) => o.status === 'DELIVERED');
      summaryCards = [
        { label: 'Delivered Orders', value: delivered.length },
        { label: 'Total Delivered Value', value: `₹${round2(delivered.reduce((s, o) => s + Number(o.busyInvoiceAmount ?? o.totalAmount ?? 0), 0)).toLocaleString('en-IN')}` },
      ];
      columns = [
        { key: 'deliveredDate', label: 'Delivered Date' },
        { key: 'orderNumber', label: 'Order #' },
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'shopName', label: 'Shopkeeper' },
        { key: 'village', label: 'Village' },
        { key: 'deliveryBoyName', label: 'Delivered By' },
        { key: 'amount', label: 'Bill Amount (₹)', align: 'right' },
      ];
      rows = delivered.map((o) => ({
        deliveredDate: (o.deliveredAt || o.createdAt).slice(0, 10),
        orderNumber: o.orderNumber,
        invoiceNumber: o.busyInvoiceNumber || '-',
        shopName: o.retailerName,
        village: o.village,
        deliveryBoyName: o.deliveryBoyName || '-',
        amount: round2(o.busyInvoiceAmount ?? o.totalAmount),
      }));
      break;
    }

    case 'RETURNED_FAILED_PARTIAL': {
      const issues = filterOrders().filter((o) =>
        ['CANCELLED', 'REJECTED', 'FAILED_DELIVERY', 'PARTIALLY_DELIVERED', 'RETURNED'].includes(o.status)
      );
      summaryCards = [
        { label: 'Cancelled / Returned / Failed', value: issues.length },
        { label: 'Failed Delivery', value: issues.filter((o) => o.status === 'FAILED_DELIVERY').length },
        { label: 'Partial Delivery', value: issues.filter((o) => o.status === 'PARTIALLY_DELIVERED').length },
      ];
      columns = [
        { key: 'date', label: 'Date' },
        { key: 'orderNumber', label: 'Order #' },
        { key: 'invoiceNumber', label: 'Invoice #' },
        { key: 'shopName', label: 'Shopkeeper' },
        { key: 'status', label: 'Status' },
        { key: 'deliveryBoyName', label: 'Delivery Boy' },
        { key: 'reason', label: 'Reason / Remarks' },
      ];
      rows = issues.map((o) => ({
        date: (o.deliveryProofCompletedAt || o.deliveredAt || o.createdAt).slice(0, 10),
        orderNumber: o.orderNumber,
        invoiceNumber: o.busyInvoiceNumber || '-',
        shopName: o.retailerName,
        status: o.status,
        deliveryBoyName: o.deliveryBoyName || '-',
        reason: o.failedDeliveryReason || o.partialDeliveredReason || o.deliveryRemarks || '-',
      }));
      break;
    }

    case 'SALESMAN_ORDERS': {
      const orders = filterOrders().filter((o) => o.placedByRole === 'SALESMAN' || Boolean(o.salesmanId));
      const grouped = new Map<string, { salesmanName: string; count: number; totalValue: number; billedCount: number }>();
      for (const o of orders) {
        const key = o.salesmanId || 'unassigned';
        const cur = grouped.get(key) || { salesmanName: o.salesmanName || 'Salesman', count: 0, totalValue: 0, billedCount: 0 };
        cur.count += 1;
        cur.totalValue = round2(cur.totalValue + Number(o.busyInvoiceAmount ?? o.totalAmount ?? 0));
        if (o.busyInvoiceNumber) cur.billedCount += 1;
        grouped.set(key, cur);
      }
      summaryCards = [
        { label: 'Salesmen', value: grouped.size },
        { label: 'Total Orders', value: orders.length },
      ];
      columns = [
        { key: 'salesmanName', label: 'Salesman' },
        { key: 'count', label: 'Orders', align: 'right' },
        { key: 'billedCount', label: 'Billed Orders', align: 'right' },
        { key: 'totalValue', label: 'Total Value (₹)', align: 'right' },
      ];
      rows = Array.from(grouped.values());
      break;
    }

    case 'SALESMAN_COLLECTIONS': {
      const entries = state.salesmanCollectionEntries.filter(
        (c) =>
          inRange(c.collectedAt) &&
          matchShopAndVillage(c.retailerName, c.village) &&
          (!empFilter || c.salesmanId === empFilter) &&
          (!statusFilter || statusFilter === 'ALL' || (c.verificationStatus || 'PENDING') === statusFilter)
      );
      summaryCards = [
        { label: 'Entries', value: entries.length },
        { label: 'Total Collected', value: `₹${round2(entries.reduce((s, e) => s + Number(e.amount || 0), 0)).toLocaleString('en-IN')}` },
      ];
      columns = [
        { key: 'date', label: 'Date' },
        { key: 'receiptNumber', label: 'Receipt #' },
        { key: 'salesmanName', label: 'Salesman' },
        { key: 'shopName', label: 'Shopkeeper' },
        { key: 'mode', label: 'Mode' },
        { key: 'status', label: 'Verification' },
        { key: 'amount', label: 'Amount (₹)', align: 'right' },
      ];
      rows = entries.map((e) => ({
        date: e.collectedAt.slice(0, 10),
        receiptNumber: e.receiptNumber || e.id,
        salesmanName: e.salesmanName,
        shopName: e.retailerName,
        mode: e.mode,
        status: e.verificationStatus || 'PENDING',
        amount: round2(e.amount),
      }));
      break;
    }

    case 'DELIVERY_COLLECTIONS': {
      const entries = state.deliveryCollectionEntries.filter(
        (c) =>
          inRange(c.collectedAt) &&
          matchShopAndVillage(c.retailerName, c.village) &&
          (!empFilter || c.deliveryBoyId === empFilter) &&
          (!statusFilter || statusFilter === 'ALL' || (c.verificationStatus || 'PENDING') === statusFilter)
      );
      summaryCards = [
        { label: 'Entries', value: entries.length },
        { label: 'Total Delivery Collection', value: `₹${round2(entries.reduce((s, e) => s + Number(e.amountCollected || 0), 0)).toLocaleString('en-IN')}` },
      ];
      columns = [
        { key: 'date', label: 'Date' },
        { key: 'receiptNumber', label: 'Receipt #' },
        { key: 'deliveryBoyName', label: 'Delivery Boy' },
        { key: 'shopName', label: 'Shopkeeper' },
        { key: 'mode', label: 'Mode' },
        { key: 'status', label: 'Verification' },
        { key: 'amount', label: 'Amount (₹)', align: 'right' },
      ];
      rows = entries.map((e) => ({
        date: e.collectedAt.slice(0, 10),
        receiptNumber: e.receiptNumber || e.id,
        deliveryBoyName: e.deliveryBoyName,
        shopName: e.retailerName,
        mode: e.method,
        status: e.verificationStatus || 'PENDING',
        amount: round2(e.amountCollected),
      }));
      break;
    }

    case 'MODE_WISE_COLLECTIONS': {
      const payments = state.payments.filter(
        (p) =>
          inRange(p.paymentDate || p.timestamp) &&
          matchShopAndVillage(p.retailerName, '') &&
          (!empFilter || p.collectorId === empFilter) &&
          (!statusFilter || statusFilter === 'ALL' || p.status === statusFilter)
      );
      const byMode = new Map<string, { mode: string; count: number; verified: number; pending: number; total: number }>();
      for (const p of payments) {
        const mode = String(p.mode || 'OTHER').toUpperCase();
        const cur = byMode.get(mode) || { mode, count: 0, verified: 0, pending: 0, total: 0 };
        cur.count += 1;
        if (p.status === 'VERIFIED') cur.verified = round2(cur.verified + p.amount);
        else if (p.status === 'PENDING_APPROVAL') cur.pending = round2(cur.pending + p.amount);
        cur.total = round2(cur.total + p.amount);
        byMode.set(mode, cur);
      }
      summaryCards = [
        { label: 'Payment Modes', value: byMode.size },
        { label: 'Total Verified', value: `₹${round2(payments.filter((p) => p.status === 'VERIFIED').reduce((s, p) => s + p.amount, 0)).toLocaleString('en-IN')}` },
      ];
      columns = [
        { key: 'mode', label: 'Payment Mode' },
        { key: 'count', label: 'Count', align: 'right' },
        { key: 'verified', label: 'Verified (₹)', align: 'right' },
        { key: 'pending', label: 'Pending (₹)', align: 'right' },
        { key: 'total', label: 'Total (₹)', align: 'right' },
      ];
      rows = Array.from(byMode.values());
      break;
    }

    case 'PAYMENT_PENDING_VERIFICATION': {
      const pending = state.payments.filter(
        (p) =>
          p.status === 'PENDING_APPROVAL' &&
          inRange(p.paymentDate || p.timestamp) &&
          (!empFilter || p.collectorId === empFilter)
      );
      summaryCards = [
        { label: 'Pending Count', value: pending.length },
        { label: 'Pending Amount', value: `₹${round2(pending.reduce((s, p) => s + p.amount, 0)).toLocaleString('en-IN')}` },
      ];
      columns = [
        { key: 'date', label: 'Date' },
        { key: 'receiptNumber', label: 'Receipt / Ref' },
        { key: 'shopName', label: 'Shopkeeper' },
        { key: 'collector', label: 'Collector' },
        { key: 'mode', label: 'Mode' },
        { key: 'utr', label: 'UTR / Cheque #' },
        { key: 'amount', label: 'Amount (₹)', align: 'right' },
      ];
      rows = pending.map((p) => ({
        date: (p.paymentDate || p.timestamp).slice(0, 10),
        receiptNumber: p.receiptNumber || p.id,
        shopName: p.retailerName,
        collector: `${p.collectorName || '-'} (${p.collectedByRole || '-'})`,
        mode: p.mode,
        utr: p.upiTxnId || p.chequeNumber || '-',
        amount: round2(p.amount),
      }));
      break;
    }

    case 'CASH_HANDOVER': {
      const handovers = state.cashHandoverRecords.filter(
        (h) => inRange(h.date || h.submittedAt) && (!empFilter || h.employeeId === empFilter)
      );
      summaryCards = [
        { label: 'Handover Records', value: handovers.length },
        { label: 'Total Handed Over Cash', value: `₹${round2(handovers.reduce((s, h) => s + Number(h.receivedCashAmount ?? h.submittedCashAmount ?? 0), 0)).toLocaleString('en-IN')}` },
      ];
      columns = [
        { key: 'date', label: 'Date' },
        { key: 'employeeName', label: 'Employee' },
        { key: 'role', label: 'Role' },
        { key: 'declaredCash', label: 'Declared Cash (₹)', align: 'right' },
        { key: 'receivedCash', label: 'Actual Received (₹)', align: 'right' },
        { key: 'difference', label: 'Diff (₹)', align: 'right' },
        { key: 'status', label: 'Status' },
      ];
      rows = handovers.map((h) => ({
        date: h.date || h.submittedAt.slice(0, 10),
        employeeName: h.employeeName,
        role: h.employeeRole,
        declaredCash: round2(h.submittedCashAmount),
        receivedCash: round2(h.receivedCashAmount ?? h.submittedCashAmount),
        difference: round2(h.discrepancyAmount ?? 0),
        status: h.status,
      }));
      break;
    }

    case 'DAILY_CLOSING': {
      const closings = state.employeeCollectionClosings.filter(
        (c) => inRange(c.closingDate) && (!empFilter || c.employeeId === empFilter)
      );
      summaryCards = [
        { label: 'Closing Submissions', value: closings.length },
        { label: 'Verified Closings', value: closings.filter((c) => c.status === 'VERIFIED').length },
        { label: 'Total Cash Closed', value: `₹${round2(closings.reduce((s, c) => s + Number(c.cashTotal || 0), 0)).toLocaleString('en-IN')}` },
      ];
      columns = [
        { key: 'closingDate', label: 'Closing Date' },
        { key: 'employeeName', label: 'Employee' },
        { key: 'role', label: 'Role' },
        { key: 'cashCollected', label: 'Cash (₹)', align: 'right' },
        { key: 'onlineCollected', label: 'Online (₹)', align: 'right' },
        { key: 'totalCollected', label: 'Total (₹)', align: 'right' },
        { key: 'status', label: 'Status' },
      ];
      rows = closings.map((c) => ({
        closingDate: c.closingDate,
        employeeName: c.employeeName,
        role: c.employeeRole,
        cashCollected: round2(c.cashTotal),
        onlineCollected: round2((c.upiTotal || 0) + (c.bankTransferTotal || 0)),
        totalCollected: round2(c.totalCollected),
        status: c.status,
      }));
      break;
    }

    case 'OUTSTANDING_ADJUSTMENTS': {
      const filteredAdj = accountAdj.filter(
        (a) =>
          inRange(a.createdAt) &&
          matchShopAndVillage(a.shopName, '') &&
          (!statusFilter || statusFilter === 'ALL' || a.approvalStatus === statusFilter)
      );
      const totalOutstanding = round2(state.retailers.reduce((s, r) => s + Number(r.currentDue || 0), 0));
      summaryCards = [
        { label: 'Total Shopkeeper Outstanding', value: `₹${totalOutstanding.toLocaleString('en-IN')}` },
        { label: 'Account Adjustments', value: filteredAdj.length },
        { label: 'Pending Admin Approval', value: filteredAdj.filter((a) => a.approvalStatus === 'PENDING_ADMIN_APPROVAL').length },
      ];
      columns = [
        { key: 'date', label: 'Date' },
        { key: 'adjustmentNumber', label: 'Adj #' },
        { key: 'shopName', label: 'Shopkeeper' },
        { key: 'adjustmentType', label: 'Type' },
        { key: 'previousOutstanding', label: 'Prev Due (₹)', align: 'right' },
        { key: 'amount', label: 'Adjustment (₹)', align: 'right' },
        { key: 'newOutstanding', label: 'New Due (₹)', align: 'right' },
        { key: 'approvalStatus', label: 'Status' },
        { key: 'reason', label: 'Reason' },
      ];
      rows = filteredAdj.map((a) => ({
        date: a.createdAt.slice(0, 10),
        adjustmentNumber: a.adjustmentNumber,
        shopName: a.shopName,
        adjustmentType: a.adjustmentType,
        previousOutstanding: a.previousOutstanding,
        amount: a.amount,
        newOutstanding: a.newOutstanding,
        approvalStatus: a.approvalStatus,
        reason: a.reason,
      }));
      break;
    }

    case 'PRODUCT_STOCK_MOVEMENT': {
      const prods = state.products.filter((p) => !p.isArchived);
      summaryCards = [
        { label: 'Active Products', value: prods.length },
        { label: 'Out of Stock / Unavailable', value: prods.filter((p) => (p.currentAvailableUnits ?? 0) <= 0 || p.availability === 'TEMPORARILY_UNAVAILABLE').length },
        { label: 'Stock Adjustments', value: stockAdj.filter((s) => inRange(s.createdAt)).length },
      ];
      columns = [
        { key: 'productCode', label: 'Code' },
        { key: 'name', label: 'Product Name' },
        { key: 'company', label: 'Company' },
        { key: 'opening', label: 'Opening', align: 'right' },
        { key: 'received', label: 'Inward', align: 'right' },
        { key: 'sold', label: 'Sold', align: 'right' },
        { key: 'adjusted', label: 'Net Adj', align: 'right' },
        { key: 'available', label: 'Available Units', align: 'right' },
      ];
      if (canSeeCost) {
        columns.push({ key: 'stockValuation', label: 'Stock Valuation (₹)', align: 'right' });
      }
      rows = prods.map((p) => {
        const base: Record<string, string | number> = {
          productCode: p.productCode || p.id,
          name: p.name,
          company: p.company || p.brand || '-',
          opening: round2(p.openingStockUnits ?? 0),
          received: round2(p.stockReceivedUnits ?? 0),
          sold: round2(p.soldUnits ?? 0),
          adjusted: round2(-(p.adjustedUnits ?? 0)),
          available: round2(p.currentAvailableUnits ?? 0),
        };
        if (canSeeCost) {
          base.stockValuation = round2(p.stockValuation ?? 0);
        }
        return base;
      });
      break;
    }

    case 'DAYBOOK_FINANCIAL_SUMMARY': {
      const dbRows = db
        .prepare('SELECT * FROM day_book_entries ORDER BY entry_date DESC, entry_datetime DESC LIMIT 500')
        .all() as Array<Record<string, unknown>>;
      const filteredDb = dbRows.filter((r) => inRange(String(r.entry_date || '')));
      const totalIn = round2(filteredDb.filter((r) => r.direction === 'IN').reduce((s, r) => s + Number(r.amount || 0), 0));
      const totalOut = round2(filteredDb.filter((r) => r.direction === 'OUT').reduce((s, r) => s + Number(r.amount || 0), 0));
      summaryCards = [
        { label: 'Total Entries', value: filteredDb.length },
        { label: 'Total Inflow', value: `₹${totalIn.toLocaleString('en-IN')}` },
        { label: 'Total Outflow', value: `₹${totalOut.toLocaleString('en-IN')}` },
        { label: 'Net Position', value: `₹${round2(totalIn - totalOut).toLocaleString('en-IN')}` },
      ];
      columns = [
        { key: 'entryDate', label: 'Date' },
        { key: 'txnNumber', label: 'Txn #' },
        { key: 'direction', label: 'IN/OUT' },
        { key: 'category', label: 'Category' },
        { key: 'paymentMode', label: 'Mode' },
        { key: 'partyName', label: 'Party' },
        { key: 'amount', label: 'Amount (₹)', align: 'right' },
      ];
      rows = filteredDb.map((r) => ({
        entryDate: String(r.entry_date || ''),
        txnNumber: String(r.txn_number || ''),
        direction: String(r.direction || ''),
        category: String(r.category || ''),
        paymentMode: String(r.payment_mode || ''),
        partyName: String(r.party_name || r.employee_name || '-'),
        amount: round2(Number(r.amount || 0)),
      }));
      break;
    }
  }

  return {
    reportKey,
    title: getBillerReportTitle(reportKey),
    generatedAt: nowIso,
    filters: {
      date: dateFilter,
      dateFrom: from,
      dateTo: to,
      employeeId: empFilter,
      village: params.village || '',
      shopkeeperQuery: params.shopkeeperQuery || '',
      status: statusFilter,
    },
    summaryCards,
    columns,
    rows,
  };
}

export function registerBillerWorkflowRoutes(app: Express, ctx: BillerWorkflowRouteContext): void {
  const { requireAuth, requireRoles, pushAudit, pushNotif, hasBillerWorkPerm } = ctx;

  // Mount server-side paginated Biller Order Workflow Engine & transition APIs
  registerBillerOrderWorkflowEngineRoutes(app, {
    requireAuth,
    requireRoles,
    pushAudit,
    pushNotif,
  });

  // =========================================================================
  // 1. PACKER HELD/STUCK REASSIGNMENT & RETURN FOR PACKING CORRECTION
  // =========================================================================

  app.post('/api/orders/:id/reassign-packer', requireAuth, requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const perm = hasBillerWorkPerm(actor, 'reassignStuckPacking');
      if (!perm.allowed) {
        res.status(403).json({ error: perm.reason });
        return;
      }
    }
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.packedAt || order.packingCompletedAt || ['DELIVERED', 'CANCELLED'].includes(order.status)) {
      res.status(400).json({ error: 'पूर्ण या रद्द ऑर्डर पर पैकर री-असाइन नहीं किया जा सकता।' });
      return;
    }
    const currentPacker = order.packerId ? state.users.find((u) => u.id === order.packerId) : undefined;
    const isHeldOrStuck =
      order.packingPriority === 'HOLD' ||
      order.status === 'PACKING_IN_PROGRESS' ||
      Boolean(currentPacker && (!currentPacker.status || currentPacker.status !== 'ACTIVE' || currentPacker.isBlocked));
    if (!isHeldOrStuck) {
      res.status(400).json({
        error: 'सामान्य ऑर्डर के लिए मैन्युअल पैकर असाइनमेंट बंद है — केवल Hold या Stuck पैकिंग ऑर्डर ही री-असाइन किए जा सकते हैं।',
      });
      return;
    }

    const targetPackerId = String(req.body?.packerId || '').trim();
    const reason = String(req.body?.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'Stuck/Held पैकिंग री-असाइन करने के लिए कारण (Reason) अनिवार्य है।' });
      return;
    }

    const newPacker = targetPackerId
      ? state.users.find((u) => u.id === targetPackerId && u.role === 'PACKER' && u.status === 'ACTIVE' && !u.isBlocked)
      : undefined;
    if (targetPackerId && !newPacker) {
      res.status(404).json({ error: 'चयनित नया पैकर सक्रिय नहीं है।' });
      return;
    }

    const now = new Date().toISOString();
    const prevName = order.packerName || 'Unassigned';
    const prevId = order.packerId;

    if (newPacker) {
      order.assignedPackerId = newPacker.id;
      order.assignedPackerName = newPacker.name;
      order.packerId = newPacker.id;
      order.packerName = newPacker.name;
      order.packerEmployeeId = newPacker.employeeId;
      order.packerLoginId = newPacker.username;
    } else {
      // Release back to common Packer Inbox
      order.assignedPackerId = undefined;
      order.assignedPackerName = undefined;
      order.packerId = undefined;
      order.packerName = undefined;
      order.packerEmployeeId = undefined;
      order.packerLoginId = undefined;
      order.status = 'PENDING_PACKING';
    }
    if (order.packingPriority === 'HOLD') order.packingPriority = 'NORMAL';

    order.statusTimeline = [
      ...(order.statusTimeline || []),
      {
        step: 'PACKER_REASSIGNED',
        label: newPacker
          ? `Held/Stuck Packing Reassigned: ${prevName} → ${newPacker.name}`
          : `Held/Stuck Packing Released Back to Common Packer Inbox (from ${prevName})`,
        timestamp: now,
        actorName: actor.name,
        note: reason,
      },
    ];

    if (prevId) {
      pushNotif(state, {
        title: `Packing Reassigned: ${order.orderNumber}`,
        message: `${actor.name} reassigned order ${order.orderNumber} (${reason}).`,
        hindiMessage: `ऑर्डर ${order.orderNumber} की पैकिंग री-असाइन की गई: ${reason}`,
        type: 'ORDER',
        targetRole: 'PACKER',
        targetUserId: prevId,
        relatedId: order.id,
      });
    }
    if (newPacker) {
      pushNotif(state, {
        title: `Held Packing Assigned: ${order.orderNumber}`,
        message: `${order.retailerName} reassigned to you by ${actor.name}: ${reason}`,
        hindiMessage: `होल्ड ऑर्डर ${order.orderNumber} (${order.retailerName}) की पैकिंग आपको सौंपी गई।`,
        type: 'ORDER',
        targetRole: 'PACKER',
        targetUserId: newPacker.id,
        relatedId: order.id,
      });
    }

    pushAudit(
      state,
      actor,
      'PACKER_ASSIGNED',
      `Reassigned Stuck Packing ${order.orderNumber}`,
      `${prevName} → ${newPacker ? newPacker.name : 'Common Inbox'} | Reason: ${reason}`,
      { relatedId: order.id, reason }
    );
    saveState(state);
    res.json({ order, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/orders/:id/return-for-packing', requireAuth, requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const perm = hasBillerWorkPerm(actor, 'packingCorrectionRequest');
      if (!perm.allowed) {
        res.status(403).json({ error: perm.reason });
        return;
      }
    }
    const order = state.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.busyInvoiceNumber && !isAdminRole(actor.role)) {
      res.status(409).json({
        error: `बिल ${order.busyInvoiceNumber} पहले से बन चुका है — पैकिंग सुधार के लिए Admin Approval या Post-Bill Correction का उपयोग करें।`,
      });
      return;
    }
    if (!order.packedAt && !order.packingCompletedAt && order.status !== 'PACKED' && order.status !== 'PENDING_BILLING') {
      res.status(400).json({ error: 'केवल पैक हो चुके ऑर्डर को पैकिंग सुधार के लिए वापस भेजा जा सकता है।' });
      return;
    }
    const reason = String(req.body?.reason || '').trim();
    if (!reason) {
      res.status(400).json({ error: 'पैकिंग सुधार के लिए वापस भेजने का कारण दर्ज करना अनिवार्य है।' });
      return;
    }

    ensureOriginalOrderSnapshot(order);
    const now = new Date().toISOString();
    const prevPackerId = order.packerId;
    const prevPackerName = order.selfPackingByName ? `${order.selfPackingByName} (Self)` : order.packerName;
    const nextVersion = (order.currentOrderVersion || 1) + 1;

    const prevStatus = order.status;
    order.returnedForPackingHistory = [
      ...(order.returnedForPackingHistory || []),
      {
        id: `ret-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        returnedAt: now,
        returnedById: actor.id,
        returnedByName: actor.name,
        reason: prevPackerName ? `${reason} (Previous Packer: ${prevPackerName})` : reason,
        previousStatus: prevStatus,
        packingVersion: nextVersion,
      },
    ];
    order.currentOrderVersion = nextVersion;
    order.status = 'PENDING_PACKING';
    order.packedAt = undefined;
    order.packingCompletedAt = undefined;
    order.packingNotes = `${order.packingNotes ? `${order.packingNotes} | ` : ''}[Returned v${nextVersion}: ${reason}]`;
    order.statusTimeline = [
      ...(order.statusTimeline || []),
      {
        step: 'RETURNED_FOR_PACKING_CORRECTION',
        label: `Returned to Packing for Correction by ${actor.name} (v${nextVersion})`,
        timestamp: now,
        actorName: actor.name,
        note: reason,
      },
    ];

    pushNotif(state, {
      title: `Returned for Packing Correction: ${order.orderNumber}`,
      message: `${actor.name} returned ${order.orderNumber} (${order.retailerName}) for packing correction: ${reason}`,
      hindiMessage: `ऑर्डर ${order.orderNumber} पैकिंग सुधार हेतु वापस भेजा गया: ${reason}`,
      type: 'EMERGENCY',
      targetRole: 'PACKER',
      targetUserId: prevPackerId || undefined,
      relatedId: order.id,
    });
    pushAudit(state, actor, 'PACKING_CORRECTION', `Returned for Packing: ${order.orderNumber}`, reason, {
      relatedId: order.id,
      reason,
      version: nextVersion,
    });
    saveState(state);
    res.json({ order, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // =========================================================================
  // 2. PERMANENT BILL REGISTER QUERY
  // =========================================================================

  app.get('/api/biller/bills', requireAuth, requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const state = loadState();
    const bills = syncBillRegisterForState(state);
    const q = String(req.query.search || '').trim().toLowerCase();
    const date = String(req.query.date || '').trim();
    const from = String(req.query.from || '').trim();
    const to = String(req.query.to || '').trim();
    const retailerId = String(req.query.retailerId || '').trim();
    const village = String(req.query.village || '').trim().toLowerCase();
    const invoiceNumber = String(req.query.invoiceNumber || '').trim().toLowerCase();
    const salesmanId = String(req.query.salesmanId || '').trim();
    const packerId = String(req.query.packerId || '').trim();
    const paymentStatus = String(req.query.paymentStatus || '').trim().toUpperCase();
    const deliveryStatus = String(req.query.deliveryStatus || '').trim().toUpperCase();
    const minAmount = req.query.minAmount !== undefined && req.query.minAmount !== '' ? Number(req.query.minAmount) : undefined;
    const maxAmount = req.query.maxAmount !== undefined && req.query.maxAmount !== '' ? Number(req.query.maxAmount) : undefined;

    const filtered = bills.filter((b) => {
      if (date && b.invoiceDate !== date) return false;
      if (from && b.invoiceDate < from) return false;
      if (to && b.invoiceDate > to) return false;
      if (retailerId && b.retailerId !== retailerId) return false;
      if (village && !b.village.toLowerCase().includes(village)) return false;
      if (invoiceNumber && !b.invoiceNumber.toLowerCase().includes(invoiceNumber)) return false;
      if (salesmanId && b.salesmanId !== salesmanId) return false;
      if (packerId && b.packerId !== packerId) return false;
      if (paymentStatus && paymentStatus !== 'ALL' && b.paymentStatus !== paymentStatus) return false;
      if (deliveryStatus && deliveryStatus !== 'ALL' && b.deliveryStatus !== deliveryStatus) return false;
      if (minAmount !== undefined && Number.isFinite(minAmount) && b.invoiceAmount < minAmount) return false;
      if (maxAmount !== undefined && Number.isFinite(maxAmount) && b.invoiceAmount > maxAmount) return false;
      if (
        q &&
        !b.invoiceNumber.toLowerCase().includes(q) &&
        !b.orderNumber.toLowerCase().includes(q) &&
        !b.shopName.toLowerCase().includes(q) &&
        !b.village.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    res.json({
      bills: filtered,
      summary: {
        count: filtered.length,
        totalAmount: round2(filtered.reduce((s, b) => s + b.invoiceAmount, 0)),
        totalOutstanding: round2(filtered.reduce((s, b) => s + b.outstandingAmount, 0)),
      },
    });
  });

  // =========================================================================
  // 3. SHOPKEEPER ACCOUNT ADJUSTMENTS (DISCOUNT / CREDIT / DEBIT / LESS-ADD)
  // =========================================================================

  app.get('/api/biller/account-adjustments', requireAuth, requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const retailerId = req.query.retailerId ? String(req.query.retailerId) : undefined;
    res.json({ adjustments: listAccountAdjustments(retailerId) });
  });

  app.post('/api/biller/account-adjustments', requireAuth, requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const perm = hasBillerWorkPerm(actor, 'createAccountAdjustment');
      if (!perm.allowed) {
        res.status(403).json({ error: perm.reason });
        return;
      }
    }

    const b = req.body || {};
    const retailerId = String(b.retailerId || '').trim();
    const adjustmentType = String(b.adjustmentType || '').toUpperCase() as AccountAdjustmentType;
    const amount = round2(Number(b.amount || 0));
    const reason = String(b.reason || '').trim();
    const referenceInvoice = b.referenceInvoice ? String(b.referenceInvoice).trim() : undefined;
    const idempotencyKey = b.idempotencyKey ? String(b.idempotencyKey).trim() : undefined;
    const validTypes: AccountAdjustmentType[] = ['DISCOUNT', 'CREDIT_NOTE', 'AMOUNT_LESS', 'AMOUNT_ADD', 'APPROVED_CORRECTION', 'OTHER'];

    if (!retailerId || !validTypes.includes(adjustmentType)) {
      res.status(400).json({ error: 'दुकानदार और सही समायोजन प्रकार चुनना अनिवार्य है।' });
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'समायोजन राशि 0 से अधिक होनी चाहिए।' });
      return;
    }
    if (!reason) {
      res.status(400).json({ error: 'खाता समायोजन के लिए कारण (Reason) अनिवार्य है।' });
      return;
    }
    const retailer = state.retailers.find((r) => r.id === retailerId);
    if (!retailer) {
      res.status(404).json({ error: 'Shopkeeper not found.' });
      return;
    }

    const existing = listAccountAdjustments(retailerId);
    if (idempotencyKey && existing.some((e) => e.idempotencyKey === idempotencyKey)) {
      res.status(409).json({ error: 'यह समायोजन अनुरोध पहले ही सबमिट हो चुका है (Duplicate Blocked)।' });
      return;
    }
    const nowMs = Date.now();
    const dupRecent = existing.find(
      (e) =>
        e.adjustmentType === adjustmentType &&
        e.amount === amount &&
        e.reason.toLowerCase() === reason.toLowerCase() &&
        nowMs - Date.parse(e.createdAt) < 60_000
    );
    if (dupRecent) {
      res.status(409).json({ error: `समान राशि ₹${amount} और कारण का समायोजन कुछ सेकंड पहले दर्ज हुआ है।` });
      return;
    }

    const summary = calculateShopkeeperOutstanding(state, retailerId);
    const previousOutstanding = summary.currentOutstanding;
    const direction =
      adjustmentType === 'AMOUNT_ADD' ||
      ((adjustmentType === 'APPROVED_CORRECTION' || adjustmentType === 'OTHER') && String(b.direction || '').toUpperCase() === 'ADD')
        ? 'ADD'
        : 'LESS';
    const newOutstanding = round2(
      direction === 'ADD' ? previousOutstanding + amount : Math.max(0, previousOutstanding - amount)
    );

    const limit = Number(state.companySettings.accountAdjustmentApprovalLimit ?? 2000);
    const needsAdminApproval = !isAdminRole(actor.role) && amount > limit;
    const now = new Date().toISOString();
    const adjNumber = nextFinancialYearReceiptNumber('MI/DLR');

    const record: AccountAdjustmentRecord = {
      id: `aadj-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      adjustmentNumber: adjNumber,
      idempotencyKey,
      retailerId: retailer.id,
      shopName: retailer.shopName,
      adjustmentType,
      amount,
      previousOutstanding,
      newOutstanding: needsAdminApproval ? previousOutstanding : newOutstanding,
      reason,
      referenceInvoice,
      approvalStatus: needsAdminApproval ? 'PENDING_ADMIN_APPROVAL' : 'AUTO_APPLIED',
      createdById: actor.id,
      createdByName: actor.name,
      createdByRole: actor.role,
      createdAt: now,
    };

    if (!needsAdminApproval) {
      const noteType: CreditDebitNote['type'] = direction === 'ADD' ? 'DEBIT_NOTE' : 'CREDIT_NOTE';
      const note: CreditDebitNote = {
        id: `cdn-${record.id}`,
        noteNumber: adjNumber,
        type: noteType,
        noteType,
        retailerId: retailer.id,
        retailerName: retailer.shopName,
        invoiceNumber: referenceInvoice,
        amount,
        reason: `[${adjustmentType}] ${reason}`,
        status: 'APPLIED',
        createdBy: actor.name,
        createdById: actor.id,
        createdByName: actor.name,
        approvedBy: actor.name,
        approvedAt: now,
        createdAt: now,
      };
      state.creditDebitNotes.unshift(note);
      record.newOutstanding = syncRetailerOutstandingFromLedger(state, retailer.id);
      syncBillRegisterForState(state);
    }

    insertAccountAdjustmentRow(record);

    const shopUser = state.users.find((u) => u.role === 'RETAILER' && u.retailerId === retailer.id);
    if (needsAdminApproval) {
      pushNotif(state, {
        title: `Account Adjustment Approval Needed: ${retailer.shopName}`,
        message: `${actor.name} submitted ${adjustmentType} ₹${amount} (> ₹${limit} limit): ${reason}`,
        hindiMessage: `${retailer.shopName} पर ₹${amount} खाता समायोजन Admin अनुमोदन हेतु लंबित है।`,
        type: 'PAYMENT',
        targetRole: 'ADMIN',
        relatedId: record.id,
      });
    } else if (shopUser) {
      pushNotif(state, {
        title: `Account Adjusted (${adjNumber}): ₹${amount}`,
        message: `${adjustmentType} ₹${amount} applied. Updated Outstanding: ₹${record.newOutstanding.toLocaleString('en-IN')}.`,
        hindiMessage: `आपके खाते में ${adjustmentType} ₹${amount} का समायोजन हुआ। नया बकाया: ₹${record.newOutstanding.toLocaleString('en-IN')}।`,
        type: 'PAYMENT',
        targetRole: 'RETAILER',
        targetUserId: shopUser.id,
        relatedId: record.id,
      });
    }

    pushAudit(
      state,
      actor,
      'BALANCE_ADJUST',
      `Account Adjustment ${adjNumber}: ${retailer.shopName}`,
      `${adjustmentType} ₹${amount} (${previousOutstanding} → ${record.newOutstanding}) | ${record.approvalStatus} | ${reason}`,
      { relatedId: record.id, amount, reason }
    );
    saveState(state);
    res.status(201).json({ adjustment: record, previewNewOutstanding: newOutstanding, bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/biller/account-adjustments/:id/review', requireAuth, requireRoles('ADMIN', 'SUPER_ADMIN'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const record = listAccountAdjustments().find((a) => a.id === req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Account adjustment record not found.' });
      return;
    }
    if (record.approvalStatus !== 'PENDING_ADMIN_APPROVAL') {
      res.status(409).json({ error: `Adjustment already finalized (${record.approvalStatus}).` });
      return;
    }
    const action = String(req.body?.action || '').toUpperCase() === 'REJECT' ? 'REJECT' : 'APPROVE';
    const reviewReason = String(req.body?.reason || '').trim();
    if (action === 'REJECT' && !reviewReason) {
      res.status(400).json({ error: 'Reject करने के लिए कारण अनिवार्य है।' });
      return;
    }

    const now = new Date().toISOString();
    record.reviewedById = actor.id;
    record.reviewedByName = actor.name;
    record.reviewedAt = now;
    record.reviewReason = reviewReason || (action === 'APPROVE' ? 'Approved by Admin' : 'Rejected');

    if (action === 'APPROVE') {
      const currentDue = calculateShopkeeperOutstanding(state, record.retailerId).currentOutstanding;
      record.previousOutstanding = currentDue;
      const isAdd = record.adjustmentType === 'AMOUNT_ADD';
      const noteType: CreditDebitNote['type'] = isAdd ? 'DEBIT_NOTE' : 'CREDIT_NOTE';
      const note: CreditDebitNote = {
        id: `cdn-${record.id}`,
        noteNumber: record.adjustmentNumber,
        type: noteType,
        noteType,
        retailerId: record.retailerId,
        retailerName: record.shopName,
        invoiceNumber: record.referenceInvoice,
        amount: record.amount,
        reason: `[${record.adjustmentType}] ${record.reason}`,
        status: 'APPLIED',
        createdBy: record.createdByName,
        createdById: record.createdById,
        createdByName: record.createdByName,
        approvedBy: actor.name,
        approvedAt: now,
        createdAt: now,
      };
      state.creditDebitNotes.unshift(note);
      record.newOutstanding = syncRetailerOutstandingFromLedger(state, record.retailerId);
      record.approvalStatus = 'APPROVED';
      syncBillRegisterForState(state);

      const shopUser = state.users.find((u) => u.role === 'RETAILER' && u.retailerId === record.retailerId);
      if (shopUser) {
        pushNotif(state, {
          title: `Account Adjustment Approved: ₹${record.amount}`,
          message: `Updated Outstanding: ₹${record.newOutstanding.toLocaleString('en-IN')}.`,
          hindiMessage: `आपका ₹${record.amount} खाता समायोजन स्वीकृत हो गया। नया बकाया: ₹${record.newOutstanding.toLocaleString('en-IN')}।`,
          type: 'PAYMENT',
          targetRole: 'RETAILER',
          targetUserId: shopUser.id,
          relatedId: record.id,
        });
      }
    } else {
      record.approvalStatus = 'REJECTED';
    }

    updateAccountAdjustmentRow(record);
    pushAudit(
      state,
      actor,
      'ADMIN_APPROVAL',
      `Account Adjustment ${action}: ${record.adjustmentNumber}`,
      `${record.shopName} ₹${record.amount} — ${record.reviewReason}`,
      { relatedId: record.id }
    );
    saveState(state);
    res.json({ adjustment: record, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // =========================================================================
  // 4. PRODUCT STOCK ADJUSTMENTS (IMMUTABLE AUDIT + SIGN CONVENTION)
  // =========================================================================

  app.get('/api/biller/stock-adjustments', requireAuth, requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'), (_req: AuthedRequest, res: Response) => {
    res.json({ stockAdjustments: listStockAdjustments(250) });
  });

  app.post('/api/biller/stock-adjustments', requireAuth, requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    if (actor.role === 'BILLER') {
      const perm = hasBillerWorkPerm(actor, 'adjustStock');
      if (!perm.allowed) {
        res.status(403).json({ error: perm.reason });
        return;
      }
    }

    const b = req.body || {};
    const productId = String(b.productId || '').trim();
    const adjustmentType = String(b.adjustmentType || '').toUpperCase() === 'ADD' ? 'ADD' : 'LESS';
    const quantityUnits = round2(Number(b.quantityUnits || 0));
    const reason = String(b.reason || '').trim();
    const referenceNote = b.referenceNote ? String(b.referenceNote).trim() : undefined;

    if (!productId || !Number.isFinite(quantityUnits) || quantityUnits <= 0 || !reason) {
      res.status(400).json({ error: 'प्रोडक्ट, मात्रा (> 0) और कारण (Reason) अनिवार्य हैं।' });
      return;
    }

    const prod = state.products.find((p) => p.id === productId);
    if (!prod) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const beforeRecalc = recalcProductStockFields(prod);
    const previousUnits = Number(beforeRecalc.currentAvailableUnits ?? 0);
    if (adjustmentType === 'LESS' && previousUnits - quantityUnits < 0 && !isAdminRole(actor.role)) {
      res.status(400).json({
        error: `स्टॉक 0 से कम नहीं हो सकता (उपलब्ध स्टॉक: ${previousUnits} ${prod.unit}, घटाने की मात्रा: ${quantityUnits})।`,
      });
      return;
    }

    // IMPORTANT sign convention in recalcProductStockFields:
    // currentAvailable = opening + received + returns - sold - adjusted - damaged
    // So LESS adds +quantityUnits to adjustedUnits; ADD subtracts quantityUnits from adjustedUnits.
    prod.adjustedUnits = round2(
      Number(prod.adjustedUnits ?? 0) + (adjustmentType === 'LESS' ? quantityUnits : -quantityUnits)
    );
    Object.assign(prod, recalcProductStockFields(prod));
    const newUnits = Number(prod.currentAvailableUnits ?? 0);
    const now = new Date().toISOString();
    const adjNumber = nextFinancialYearReceiptNumber('MI/SI');

    const record: StockAdjustmentRecord = {
      id: `sadj-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      adjustmentNumber: adjNumber,
      productId: prod.id,
      productName: prod.name,
      adjustmentType,
      quantityUnits,
      previousUnits,
      newUnits,
      reason,
      referenceNote,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      createdAt: now,
    };
    insertStockAdjustmentRow(record);

    const cp = Math.max(1, Number(prod.casePack || 1));
    state.stockLedger.unshift({
      id: `sl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      productId: prod.id,
      productName: prod.name,
      changeType: 'ADJUSTMENT',
      deltaCases: Number(((adjustmentType === 'ADD' ? quantityUnits : -quantityUnits) / cp).toFixed(2)),
      balanceAfterCases: Number(prod.stockCases ?? 0),
      godown: prod.godownLocation || 'Main Godown',
      referenceId: adjNumber,
      actorName: actor.name,
      reason: `[${adjustmentType} ${quantityUnits} ${prod.unit}] ${reason}`,
      timestamp: now,
    });

    pushAudit(
      state,
      actor,
      'STOCK_ADJUST',
      `Stock ${adjustmentType}: ${prod.name}`,
      `${adjNumber}: ${previousUnits} → ${newUnits} ${prod.unit} | Reason: ${reason}`,
      { relatedId: prod.id, reason }
    );
    saveState(state);

    const canSeeCost =
      isAdminRole(actor.role) || (actor.role === 'BILLER' && actor.billerPermissions?.viewProfitAndLoss === true);
    const safeProd = canSeeCost
      ? prod
      : { ...prod, purchaseRate: 0, weightedAvgPurchaseRate: undefined, lastPurchaseRate: undefined, stockValuation: undefined };

    res.status(201).json({ adjustment: record, product: safeProd, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // =========================================================================
  // 5. COMPANY-WISE & PRODUCT-WISE CUSTOM SORTING
  // =========================================================================

  app.put('/api/sorting/companies', requireAuth, requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    if (state.companySettings.sortSequenceLocked && !isAdminRole(actor.role)) {
      const ov = hasBillerWorkPerm(actor, 'overrideSortLock');
      if (!ov.allowed) {
        res.status(403).json({ error: 'Admin ने Company/Product Sort Order को लॉक किया हुआ है (Override Lock आवश्यक)।' });
        return;
      }
    }

    const orderedIds: string[] = Array.isArray(req.body?.orderedCompanyIds)
      ? req.body.orderedCompanyIds.map(String)
      : [];
    const items: Array<{ id: string; displayOrder: number }> = Array.isArray(req.body?.items)
      ? req.body.items
      : orderedIds.map((id, idx) => ({ id, displayOrder: idx + 1 }));

    if (items.length === 0) {
      res.status(400).json({ error: 'Sorting order list is required.' });
      return;
    }

    const orderMap = new Map<string, number>();
    items.forEach((it, idx) => {
      orderMap.set(String(it.id), Number.isFinite(Number(it.displayOrder)) ? Number(it.displayOrder) : idx + 1);
    });

    const now = new Date().toISOString();
    (state.companies || []).forEach((c) => {
      if (orderMap.has(c.id)) {
        c.displayOrder = orderMap.get(c.id)!;
        c.updatedAt = now;
        c.updatedBy = actor.name;
        syncCompanyRow(c);
        state.companyDisplaySettings.forEach((cd) => {
          if (cd.companyName.trim().toLowerCase() === c.name.trim().toLowerCase()) {
            cd.displayOrder = c.displayOrder!;
          }
        });
      }
    });

    pushAudit(state, actor, 'PRODUCT_MASTER', 'Updated Company Custom Sort Order', `${items.length} companies reordered`, {
      module: 'SORTING',
    });
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.put('/api/sorting/products', requireAuth, requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    if (state.companySettings.sortSequenceLocked && !isAdminRole(actor.role)) {
      const ov = hasBillerWorkPerm(actor, 'overrideSortLock');
      if (!ov.allowed) {
        res.status(403).json({ error: 'Admin ने Company/Product Sort Order को लॉक किया हुआ है (Override Lock आवश्यक)।' });
        return;
      }
    }

    const orderedIds: string[] = Array.isArray(req.body?.orderedProductIds)
      ? req.body.orderedProductIds.map(String)
      : [];
    const items: Array<{ id: string; displayOrder: number }> = Array.isArray(req.body?.items)
      ? req.body.items
      : orderedIds.map((id, idx) => ({ id, displayOrder: idx + 1 }));

    if (items.length === 0) {
      res.status(400).json({ error: 'Product sorting list is required.' });
      return;
    }

    const orderMap = new Map<string, number>();
    items.forEach((it, idx) => {
      orderMap.set(String(it.id), Number.isFinite(Number(it.displayOrder)) ? Number(it.displayOrder) : idx + 1);
    });

    // Pure displayOrder update — never modifies SKU, stock, prices, or invoices
    state.products.forEach((p) => {
      if (orderMap.has(p.id)) {
        p.displayOrder = orderMap.get(p.id)!;
      }
    });

    pushAudit(
      state,
      actor,
      'PRODUCT_MASTER',
      `Updated Product Sort Order${req.body?.companyName ? ` (${req.body.companyName})` : ''}`,
      `${items.length} products reordered without altering SKU/stock/rates`,
      { module: 'SORTING' }
    );
    saveState(state);
    res.json({ bootstrap: buildBootstrapForUser(state, actor) });
  });

  app.post('/api/sorting/lock', requireAuth, requireRoles('ADMIN', 'SUPER_ADMIN'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const locked = Boolean(req.body?.locked);
    state.companySettings.sortSequenceLocked = locked;
    pushAudit(state, actor, 'PERMISSION_UPDATE', `Company/Product Sort Sequence ${locked ? 'Locked' : 'Unlocked'}`, `sortSequenceLocked=${locked}`);
    saveState(state);
    res.json({ sortSequenceLocked: locked, bootstrap: buildBootstrapForUser(state, actor) });
  });

  // =========================================================================
  // 6. ALL 20 NAMED BILLER REPORTS + PERMANENT REPORT HISTORY ARCHIVE
  // =========================================================================

  app.get('/api/reports/biller-suite', requireAuth, requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    const state = loadState();
    const reportKey = String(req.query.reportKey || 'DAILY_SALES_BILLING').toUpperCase() as BillerReportKey;
    const data = buildBillerSuiteReportData(state, actor, {
      reportKey,
      date: req.query.date ? String(req.query.date) : undefined,
      dateFrom: req.query.dateFrom ? String(req.query.dateFrom) : undefined,
      dateTo: req.query.dateTo ? String(req.query.dateTo) : undefined,
      employeeId: req.query.employeeId ? String(req.query.employeeId) : undefined,
      village: req.query.village ? String(req.query.village) : undefined,
      shopkeeperQuery: req.query.shopkeeperQuery ? String(req.query.shopkeeperQuery) : undefined,
      status: req.query.status ? String(req.query.status) : undefined,
    });
    res.json({ report: data });
  });

  app.post('/api/reports/biller-suite/archive', requireAuth, requireRoles('ADMIN', 'SUPER_ADMIN', 'BILLER'), (req: AuthedRequest, res: Response) => {
    const actor = req.authUser!;
    if (actor.role === 'BILLER' && actor.billerPermissions?.viewReportHistory === false) {
      res.status(403).json({ error: 'Report History permission is disabled by Admin.' });
      return;
    }
    const state = loadState();
    const b = req.body || {};
    const reportKey = String(b.reportKey || 'DAILY_SALES_BILLING').toUpperCase() as BillerReportKey;
    const reportDate = String(b.date || b.dateTo || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const data = buildBillerSuiteReportData(state, actor, {
      reportKey,
      date: b.date ? String(b.date) : undefined,
      dateFrom: b.dateFrom ? String(b.dateFrom) : undefined,
      dateTo: b.dateTo ? String(b.dateTo) : undefined,
      employeeId: b.employeeId ? String(b.employeeId) : undefined,
      village: b.village ? String(b.village) : undefined,
      shopkeeperQuery: b.shopkeeperQuery ? String(b.shopkeeperQuery) : undefined,
      status: b.status ? String(b.status) : undefined,
    });

    const totalCash = round2(
      state.payments
        .filter((p) => p.status === 'VERIFIED' && p.mode === 'CASH' && (p.paymentDate || p.timestamp).slice(0, 10) === reportDate)
        .reduce((s, p) => s + p.amount, 0)
    );
    const totalOnline = round2(
      state.payments
        .filter((p) => p.status === 'VERIFIED' && p.mode !== 'CASH' && (p.paymentDate || p.timestamp).slice(0, 10) === reportDate)
        .reduce((s, p) => s + p.amount, 0)
    );

    const saved = upsertSavedReport({
      reportType: 'BILLER_SUITE_REPORT',
      title: `${data.title} — ${reportDate}`,
      reportDate,
      employeeId: b.employeeId ? String(b.employeeId) : actor.id,
      employeeName: actor.name,
      generatedById: actor.id,
      generatedByName: actor.name,
      totalCash,
      totalOnline,
      totalExpenses: 0,
      closingBalance: totalCash,
      verificationStatus: 'VERIFIED',
      payload: data as unknown as Record<string, unknown>,
      isLocked: true,
    });

    pushAudit(state, actor, 'BULK_ACTION', `Archived Report: ${data.title}`, `Ref: ${saved.reportNumber} (${data.rows.length} rows)`, {
      relatedId: saved.id,
    });
    saveState(state);
    res.status(201).json({ savedReport: saved, report: data });
  });
}
