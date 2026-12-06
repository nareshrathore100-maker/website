import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import type {
  ProfitAndLossReport,
  DayBookSummary,
  StaffDailyClosingReport,
  EmployeeCashHandoverV2,
  OfficeDailyClosingReport,
  SavedReportRecord,
} from '../types/index';

function money(val: number | undefined): string {
  const n = Number(val || 0);
  return `Rs. ${n.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function addPdfHeader(
  doc: jsPDF,
  title: string,
  subTitle: string,
  reportNo?: string
): number {
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, w, 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('MONIKA INDUSTRIES', 14, 10);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(title, 14, 16);
  doc.text(subTitle, 14, 20.5);

  if (reportNo) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(reportNo, w - 14, 11, { align: 'right' });
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, w - 14, 18, {
    align: 'right',
  });
  doc.setTextColor(15, 23, 42);
  return 31;
}

function ensureSpace(doc: jsPDF, y: number, needed = 18): number {
  const h = doc.internal.pageSize.getHeight();
  if (y + needed > h - 16) {
    doc.addPage();
    return 16;
  }
  return y;
}

function drawKeyValRow(
  doc: jsPDF,
  y: number,
  label: string,
  value: string,
  bold = false
): number {
  const w = doc.internal.pageSize.getWidth();
  y = ensureSpace(doc, y, 7);
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setFontSize(9.5);
  doc.text(label, 14, y);
  doc.text(value, w - 14, y, { align: 'right' });
  doc.setDrawColor(226, 232, 240);
  doc.line(14, y + 1.8, w - 14, y + 1.8);
  return y + 6.5;
}

function drawSignatureFooter(doc: jsPDF, y: number, preparedBy: string, verifiedBy?: string) {
  const w = doc.internal.pageSize.getWidth();
  y = ensureSpace(doc, y + 10, 26);
  doc.setDrawColor(148, 163, 184);
  doc.line(14, y + 12, 65, y + 12);
  doc.line(78, y + 12, 130, y + 12);
  doc.line(w - 65, y + 12, w - 14, y + 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Prepared By: ${preparedBy}`, 14, y + 16.5);
  doc.text(`Verified By: ${verifiedBy || 'Biller / Accounts'}`, 78, y + 16.5);
  doc.text('Authorized Admin Sign', w - 65, y + 16.5);
}

// ============================================================================
// 1. PROFIT & LOSS EXPORT (PDF + EXCEL)
// ============================================================================

export function exportProfitAndLossPdf(report: ProfitAndLossReport): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addPdfHeader(
    doc,
    'ESTIMATED OPERATIONAL PROFIT & LOSS STATEMENT',
    `Period: ${report.dateFrom} to ${report.dateTo} | FY ${report.financialYear}`,
    `PNL-${report.dateTo}`
  );

  doc.setFillColor(254, 243, 199);
  doc.rect(14, y - 3, 182, 10, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(146, 64, 14);
  doc.text(
    'NOTICE: Estimated Operational Profit calculated from ERP Stock Rates & Approved Expenses. BUSY 21 remains official GST book.',
    16,
    y + 3
  );
  doc.setTextColor(15, 23, 42);
  y += 12;

  const s = report.summary;
  y = drawKeyValRow(doc, y, 'Gross Sales Value', money(s.grossSales));
  y = drawKeyValRow(doc, y, 'Less: Sales Returns & Discounts', money(s.salesReturnsAndDiscounts));
  y = drawKeyValRow(doc, y, 'Net Sales Value', money(s.netSalesValue), true);
  y = drawKeyValRow(doc, y, 'Less: Cost of Goods Sold (Weighted Avg Purchase Cost)', money(s.costOfGoodsSold));
  y = drawKeyValRow(
    doc,
    y,
    `Gross Profit (${s.grossMarginPercent.toFixed(2)}% Margin)`,
    money(s.grossProfit),
    true
  );
  y = drawKeyValRow(doc, y, 'Less: Approved Business Expenses', money(s.approvedBusinessExpenses));
  y = drawKeyValRow(
    doc,
    y,
    `Estimated Net Profit (${s.netMarginPercent.toFixed(2)}% Margin)`,
    money(s.netProfit),
    true
  );
  y = drawKeyValRow(doc, y, 'Closing Inventory Valuation (Weighted Avg)', money(s.currentInventoryValuation));

  y = ensureSpace(doc, y + 6, 16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Product-wise Gross Profit Breakdown (Top 40)', 14, y);
  y += 5;

  doc.setFontSize(8);
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y - 3.5, 182, 6, 'F');
  doc.text('Product Name', 15, y);
  doc.text('Net Qty', 96, y, { align: 'right' });
  doc.text('Net Sales', 124, y, { align: 'right' });
  doc.text('COGS', 150, y, { align: 'right' });
  doc.text('Gross Profit', 178, y, { align: 'right' });
  doc.text('Margin%', 195, y, { align: 'right' });
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  for (const row of report.byProduct.slice(0, 40)) {
    y = ensureSpace(doc, y, 6);
    doc.text(row.label.slice(0, 42), 15, y);
    doc.text(String(row.netSoldQty), 96, y, { align: 'right' });
    doc.text(money(row.netSales), 124, y, { align: 'right' });
    doc.text(money(row.cogs), 150, y, { align: 'right' });
    doc.text(money(row.grossProfit), 178, y, { align: 'right' });
    doc.text(`${row.marginPercent.toFixed(1)}%`, 195, y, { align: 'right' });
    y += 5;
  }

  drawSignatureFooter(doc, y, 'ERP Report Engine');
  doc.save(`Monika_PnL_${report.dateFrom}_to_${report.dateTo}.pdf`);
}

export function exportProfitAndLossExcel(report: ProfitAndLossReport): void {
  const wb = XLSX.utils.book_new();
  const s = report.summary;
  const summarySheet = XLSX.utils.json_to_sheet([
    { Metric: 'Period', Value: `${report.dateFrom} to ${report.dateTo}` },
    { Metric: 'Notice', Value: 'Estimated Operational Profit (BUSY 21 remains official GST accounting)' },
    { Metric: 'Gross Sales', Value: s.grossSales },
    { Metric: 'Sales Returns & Discounts', Value: s.salesReturnsAndDiscounts },
    { Metric: 'Net Sales Value', Value: s.netSalesValue },
    { Metric: 'Cost of Goods Sold (Weighted Avg)', Value: s.costOfGoodsSold },
    { Metric: 'Gross Profit', Value: s.grossProfit },
    { Metric: 'Gross Margin %', Value: s.grossMarginPercent },
    { Metric: 'Approved Business Expenses', Value: s.approvedBusinessExpenses },
    { Metric: 'Pending/Rejected Expenses Excluded', Value: s.pendingOrRejectedExpensesExcluded },
    { Metric: 'Estimated Net Profit', Value: s.netProfit },
    { Metric: 'Net Margin %', Value: s.netMarginPercent },
    { Metric: 'Current Inventory Valuation', Value: s.currentInventoryValuation },
  ]);
  XLSX.utils.book_append_sheet(wb, summarySheet, 'P&L Summary');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(report.byProduct), 'Product Breakdown');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(report.byBrand), 'Brand Breakdown');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(report.byCategory), 'Category Breakdown');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(report.byMonthly), 'Monthly Trend');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(report.expenseByCategory), 'Approved Expenses');
  XLSX.writeFile(wb, `Monika_PnL_${report.dateFrom}_to_${report.dateTo}.xlsx`);
}

// ============================================================================
// 2. BILLER DAY BOOK EXPORT
// ============================================================================

export function exportDayBookPdf(summary: DayBookSummary): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addPdfHeader(
    doc,
    'DAILY OFFICE CASH & PAYMENT DAY BOOK',
    `Date: ${summary.date}`,
    `DB-${summary.date}`
  );

  y = drawKeyValRow(doc, y, 'Opening Cash Balance', money(summary.openingCash));
  y = drawKeyValRow(doc, y, 'Cash Received (+)', money(summary.cashReceived));
  y = drawKeyValRow(doc, y, 'Cash Paid / Expenses (-)', money(summary.cashPaid));
  y = drawKeyValRow(doc, y, 'Closing Cash in Hand', money(summary.closingCashInHand), true);
  y = drawKeyValRow(doc, y, 'UPI Balance (Separate)', money(summary.upiNet));
  y = drawKeyValRow(doc, y, 'PhonePe Balance (Separate)', money(summary.phonepeNet));
  y = drawKeyValRow(doc, y, 'Bank Transfer Balance (Separate)', money(summary.bankNet));
  y = drawKeyValRow(doc, y, 'Other Online Balance (Separate)', money(summary.otherOnlineNet));
  y = drawKeyValRow(doc, y, 'Total Online Net Balance', money(summary.totalOnlineBalance), true);

  y = ensureSpace(doc, y + 6, 16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('Chronological Day Book Ledger', 14, y);
  y += 5;

  doc.setFontSize(8);
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y - 3.5, 182, 6, 'F');
  doc.text('Txn No', 15, y);
  doc.text('Category / Party', 44, y);
  doc.text('Mode', 112, y);
  doc.text('Type', 138, y);
  doc.text('Amount', 194, y, { align: 'right' });
  y += 5.5;

  doc.setFont('helvetica', 'normal');
  for (const e of summary.entries) {
    y = ensureSpace(doc, y, 7);
    doc.text(e.txnNumber.slice(0, 18), 15, y);
    doc.text(`${e.category} · ${e.partyName}`.slice(0, 38), 44, y);
    doc.text(e.paymentMode, 112, y);
    doc.text(e.direction === 'MONEY_RECEIVED' ? 'IN' : 'OUT', 138, y);
    doc.text(money(e.amount), 194, y, { align: 'right' });
    y += 5.2;
  }

  drawSignatureFooter(doc, y, summary.openingRecord?.confirmedByName || 'Office Biller');
  doc.save(`Monika_DayBook_${summary.date}.pdf`);
}

export function exportDayBookExcel(summary: DayBookSummary): void {
  const wb = XLSX.utils.book_new();
  const sheet1 = XLSX.utils.json_to_sheet([
    { Account: 'Opening Cash Balance', Amount: summary.openingCash },
    { Account: 'Cash Received', Amount: summary.cashReceived },
    { Account: 'Cash Paid', Amount: summary.cashPaid },
    { Account: 'Closing Cash in Hand', Amount: summary.closingCashInHand },
    { Account: 'UPI Net Balance', Amount: summary.upiNet },
    { Account: 'PhonePe Net Balance', Amount: summary.phonepeNet },
    { Account: 'Bank Transfer Net Balance', Amount: summary.bankNet },
    { Account: 'Other Online Net Balance', Amount: summary.otherOnlineNet },
    { Account: 'Total Online Balance', Amount: summary.totalOnlineBalance },
  ]);
  XLSX.utils.book_append_sheet(wb, sheet1, 'Balances');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary.entries), 'Ledger Entries');
  XLSX.writeFile(wb, `Monika_DayBook_${summary.date}.xlsx`);
}

// ============================================================================
// 3. STAFF DAILY CLOSING REPORT PDF
// ============================================================================

export function exportStaffClosingPdf(report: StaffDailyClosingReport): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const roleLabel = report.employeeRole === 'DELIVERY_BOY' ? 'DELIVERY BOY' : 'SALESMAN';
  let y = addPdfHeader(
    doc,
    `${roleLabel} DAILY COLLECTION & CLOSING REPORT`,
    `Employee: ${report.employeeName} (${report.employeeCode || report.employeeId}) | Date: ${report.date}`,
    report.reportNumber
  );

  y = drawKeyValRow(doc, y, 'Status', report.status, true);
  y = drawKeyValRow(doc, y, 'Territory / Route', report.assignedSummary.assignedTerritoryOrRoute || '—');
  y = drawKeyValRow(doc, y, 'Opening Cash', money(report.openingCash));
  y = drawKeyValRow(doc, y, 'Cash Collected from Shops', money(report.cashCollected));
  y = drawKeyValRow(doc, y, 'Other Cash Received', money(report.otherCashReceived));
  y = drawKeyValRow(doc, y, 'Less: Approved Cash Expenses', money(report.approvedCashExpenses));
  y = drawKeyValRow(doc, y, 'Pending / Unapproved Expenses (Excluded)', money(report.pendingExpensesExcluded));
  y = drawKeyValRow(doc, y, 'Cash Handed Over to Biller', money(report.cashHandedOver));
  y = drawKeyValRow(doc, y, 'Expected Closing Cash Balance', money(report.expectedClosingCash), true);

  y += 3;
  y = drawKeyValRow(doc, y, 'UPI Collected', money(report.onlineUpi));
  y = drawKeyValRow(doc, y, 'PhonePe Collected', money(report.onlinePhonePe));
  y = drawKeyValRow(doc, y, 'Bank Transfer Collected', money(report.onlineBank));
  y = drawKeyValRow(doc, y, 'Other Online Collected', money(report.onlineOther));
  y = drawKeyValRow(doc, y, 'Total Online Collected (Separate)', money(report.totalOnlineCollected), true);

  if (report.actualCashReceived !== undefined) {
    y = drawKeyValRow(doc, y, 'Biller Physical Verified Cash', money(report.actualCashReceived), true);
    y = drawKeyValRow(doc, y, 'Difference', money(report.cashDifference || 0));
  }

  drawSignatureFooter(doc, y, report.employeeName, report.verifiedByName);
  doc.save(`${report.reportNumber.replace(/\//g, '_')}_${report.employeeName}.pdf`);
}

// ============================================================================
// 4. CASH HANDOVER RECEIPT PDF
// ============================================================================

export function exportCashHandoverReceiptPdf(ho: EmployeeCashHandoverV2): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addPdfHeader(
    doc,
    'EMPLOYEE CASH HANDOVER & VERIFICATION RECEIPT',
    `Date: ${ho.date} | Employee: ${ho.employeeName} (${ho.employeeRole})`,
    ho.handoverNumber
  );

  y = drawKeyValRow(doc, y, 'Verification Status', ho.status, true);
  y = drawKeyValRow(doc, y, 'Submitted Cash Amount', money(ho.submittedAmount));
  y = drawKeyValRow(doc, y, 'Expected Closing Cash', money(ho.expectedCashFromClosing));
  y = drawKeyValRow(
    doc,
    y,
    'Actual Physical Cash Received by Biller',
    ho.actualReceivedAmount !== undefined ? money(ho.actualReceivedAmount) : 'Pending Verification',
    true
  );
  y = drawKeyValRow(doc, y, 'Difference Amount', money(ho.differenceAmount));
  if (ho.differenceReason) {
    y = drawKeyValRow(doc, y, 'Difference / Verification Note', ho.differenceReason);
  }
  drawSignatureFooter(doc, y, ho.employeeName, ho.verifiedByName);
  doc.save(`Handover_${ho.handoverNumber.replace(/\//g, '_')}.pdf`);
}

// ============================================================================
// 5. DAILY CONSOLIDATED OFFICE CLOSING PDF
// ============================================================================

export function exportOfficeClosingPdf(closing: OfficeDailyClosingReport): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addPdfHeader(
    doc,
    'DAILY CONSOLIDATED OFFICE COLLECTION & CLOSING REPORT',
    `Date: ${closing.date} | Status: ${closing.status}`,
    closing.reportNumber
  );

  y = drawKeyValRow(doc, y, 'Opening Office Cash', money(closing.openingCash));
  y = drawKeyValRow(doc, y, 'Direct Shopkeeper Cash Received', money(closing.directShopCash));
  y = drawKeyValRow(doc, y, 'Verified Employee Cash Handovers', money(closing.employeeHandoverCash));
  y = drawKeyValRow(doc, y, 'Other Office Cash Received', money(closing.otherCashIn));
  y = drawKeyValRow(doc, y, 'Less: Approved Cash Expenses', money(closing.approvedCashExpenses));
  y = drawKeyValRow(doc, y, 'Less: Other Cash Paid / Bank Deposits', money(closing.otherCashOut));
  y = drawKeyValRow(doc, y, 'Expected Office Closing Cash', money(closing.expectedClosingCash), true);
  y = drawKeyValRow(doc, y, 'Actual Physical Cash Count', money(closing.actualPhysicalCash), true);
  y = drawKeyValRow(doc, y, 'Cash Difference', money(closing.cashDifference));

  y += 4;
  y = drawKeyValRow(doc, y, 'Total Online Collection (Separate)', money(closing.totalOnlineCollection), true);
  y = drawKeyValRow(
    doc,
    y,
    'UPI / PhonePe / Bank / Other',
    `${money(closing.onlineBreakdown.upi)} | ${money(closing.onlineBreakdown.phonePe)} | ${money(closing.onlineBreakdown.bankTransfer)} | ${money(closing.onlineBreakdown.otherOnline)}`
  );
  y = drawKeyValRow(doc, y, 'Total Approved Expenses (All Modes)', money(closing.totalApprovedExpenses));

  drawSignatureFooter(
    doc,
    y,
    closing.submittedByName || 'Office Biller',
    closing.reviewedByName || 'Admin Approval'
  );
  doc.save(`OfficeClosing_${closing.reportNumber.replace(/\//g, '_')}_${closing.date}.pdf`);
}

// ============================================================================
// 6. GENERIC PERMANENT SAVED REPORT PDF
// ============================================================================

export function exportSavedReportPdf(rec: SavedReportRecord): void {
  if (rec.reportType === 'PROFIT_LOSS_REPORT') {
    exportProfitAndLossPdf(rec.payload as unknown as ProfitAndLossReport);
    return;
  }
  if (rec.reportType === 'DAY_BOOK_REPORT') {
    exportDayBookPdf(rec.payload as unknown as DayBookSummary);
    return;
  }
  if (
    rec.reportType === 'SALESMAN_DAILY_REPORT' ||
    rec.reportType === 'DELIVERY_DAILY_REPORT'
  ) {
    exportStaffClosingPdf(rec.payload as unknown as StaffDailyClosingReport);
    return;
  }
  if (rec.reportType === 'CASH_HANDOVER_RECEIPT') {
    exportCashHandoverReceiptPdf(rec.payload as unknown as EmployeeCashHandoverV2);
    return;
  }
  if (rec.reportType === 'DAILY_OFFICE_CLOSING') {
    exportOfficeClosingPdf(rec.payload as unknown as OfficeDailyClosingReport);
    return;
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addPdfHeader(
    doc,
    rec.title.toUpperCase(),
    `Date: ${rec.reportDate} | Type: ${rec.reportType} | Status: ${rec.verificationStatus}`,
    rec.reportNumber
  );
  y = drawKeyValRow(doc, y, 'Generated By', rec.generatedByName);
  y = drawKeyValRow(doc, y, 'Total Cash / Receipts', money(rec.totalCash));
  y = drawKeyValRow(doc, y, 'Total Online', money(rec.totalOnline));
  y = drawKeyValRow(doc, y, 'Total Expenses / Cost', money(rec.totalExpenses));
  y = drawKeyValRow(doc, y, 'Closing Balance / Units', money(rec.closingBalance), true);
  drawSignatureFooter(doc, y, rec.generatedByName);
  doc.save(`${rec.reportNumber.replace(/\//g, '_')}.pdf`);
}
