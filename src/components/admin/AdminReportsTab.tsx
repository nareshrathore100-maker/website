import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  RefreshCw,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { useApp } from '../../context/AppContext';
import { exportRowsToExcel } from '../../utils/excelImportExport';

type ReportKey =
  | 'ORDER_REGISTER'
  | 'ORDER_SOURCE_BREAKDOWN'
  | 'PACKER_PACKING_REPORT'
  | 'BUSY_INVOICE_REPORT'
  | 'DELIVERY_OTP_DISCREPANCY'
  | 'WEBSITE_SCHEME_ANALYTICS'
  | 'SHOP_ORDER_HISTORY'
  | 'PAYMENT_COLLECTION'
  | 'OUTSTANDING_AGING'
  | 'SALESMAN_PERFORMANCE'
  | 'FOLLOWUPS'
  | 'PACKING_SHORTAGE'
  | 'DELIVERY_PERFORMANCE'
  | 'ATTENDANCE_SHEET'
  | 'LEAVE_HOLIDAY_LEDGER'
  | 'PAYROLL_ADVANCES'
  | 'STOCK_STATUS'
  | 'AUDIT_COMPLAINTS'
  | 'SALESMAN_COLLECTION_COMPARE'
  | 'DELIVERY_COLLECTION_REPORT'
  | 'CASH_HANDOVER_DISCREPANCY'
  | 'PENDING_BUSY_RECONCILIATION'
  | 'SHOPKEEPER_SELF_ORDERS'
  | 'COLLECTION_CLOSINGS_MASTER'
  | 'CREDIT_REMINDERS_LOG'
  | 'AREA_BEAT_VILLAGE_VISIT'
  | 'DELIVERY_CLOSING_STATEMENT';

const REPORT_CATALOG: { key: ReportKey; title: string; hindi: string }[] = [
  { key: 'ORDER_REGISTER', title: '1. Daily & Monthly Order Register', hindi: 'दैनिक व मासिक ऑर्डर रजिस्टर' },
  { key: 'ORDER_SOURCE_BREAKDOWN', title: '2. Photo vs Manual vs Self Orders', hindi: 'फोटो, मैनुअल व सेल्फ ऑर्डर रिपोर्ट' },
  { key: 'PACKER_PACKING_REPORT', title: '3. Packer-wise Packing & Pending', hindi: 'पैकर-वार पैकिंग व लंबित रिपोर्ट' },
  { key: 'BUSY_INVOICE_REPORT', title: '4. BUSY Invoice Upload Report', hindi: 'BUSY 21 बिल अपलोड रिपोर्ट' },
  { key: 'DELIVERY_PERFORMANCE', title: '5. Delivery Status & Fleet Report', hindi: 'डिलीवरी स्थिति व स्टाफ प्रदर्शन' },
  { key: 'DELIVERY_OTP_DISCREPANCY', title: '6. OTP, Partial & Failed Delivery', hindi: 'डिलीवरी OTP, आंशिक व असफल रिपोर्ट' },
  { key: 'WEBSITE_SCHEME_ANALYTICS', title: '7. Website & Scheme Engagement', hindi: 'वेबसाइट व स्कीम एनालिटिक्स' },
  { key: 'SHOP_ORDER_HISTORY', title: '8. Shopkeeper Order Volume', hindi: 'दुकानदार ऑर्डर सारांश' },
  { key: 'PAYMENT_COLLECTION', title: '9. Payment Collection Ledger', hindi: 'पेमेंट वसूली रजिस्टर' },
  { key: 'OUTSTANDING_AGING', title: '10. Internal Credit Control Ledger', hindi: 'आंतरिक क्रेडिट व बकाया नियंत्रण' },
  { key: 'SALESMAN_PERFORMANCE', title: '11. Salesman Visits & Bookings', hindi: 'सेल्समैन विजिट व ऑर्डर रिपोर्ट' },
  { key: 'FOLLOWUPS', title: '12. Follow-ups & Callbacks', hindi: 'फॉलो-अप व कॉलबैक' },
  { key: 'PACKING_SHORTAGE', title: '13. Packing Shortage & Damage', hindi: 'पैकिंग शॉर्टेज व डैमेज' },
  { key: 'ATTENDANCE_SHEET', title: '14. Attendance Sheet', hindi: 'कर्मचारी हाजिरी रिपोर्ट' },
  { key: 'LEAVE_HOLIDAY_LEDGER', title: '15. Leave & Holiday Ledger', hindi: 'छुट्टी व अवकाश रिपोर्ट' },
  { key: 'PAYROLL_ADVANCES', title: '16. Payroll & Advances Sheet', hindi: 'वेतन व एडवांस रजिस्टर' },
  { key: 'STOCK_STATUS', title: '17. Godown Stock Cases & Alerts', hindi: 'गोदाम स्टॉक व लो-स्टॉक अलर्ट' },
  { key: 'AUDIT_COMPLAINTS', title: '18. Audit Logs & Complaints', hindi: 'ऑडिट व शिकायत रिपोर्ट' },
  { key: 'SALESMAN_COLLECTION_COMPARE', title: '19. Salesman Orders vs Collection', hindi: 'सेल्समैन ऑर्डर बनाम कलेक्शन' },
  { key: 'DELIVERY_COLLECTION_REPORT', title: '20. Delivery Boy Collection Report', hindi: 'डिलीवरी बॉय कलेक्शन रिपोर्ट' },
  { key: 'CASH_HANDOVER_DISCREPANCY', title: '21. Cash Handover & Discrepancy', hindi: 'कैश हैंडओवर व अंतर रिपोर्ट' },
  { key: 'PENDING_BUSY_RECONCILIATION', title: '22. Pending BUSY Reconciliation', hindi: 'लंबित BUSY मिलान रिपोर्ट' },
  { key: 'SHOPKEEPER_SELF_ORDERS', title: '23. Shopkeeper Self Orders', hindi: 'दुकानदार सेल्फ ऑर्डर रिपोर्ट' },
  { key: 'COLLECTION_CLOSINGS_MASTER', title: '24. Daily Collection Closings', hindi: 'दैनिक कलेक्शन क्लोजिंग रिपोर्ट' },
  { key: 'CREDIT_REMINDERS_LOG', title: '25. Credit Overdue & Reminders', hindi: 'क्रेडिट व तगादा फॉलो-अप' },
  { key: 'AREA_BEAT_VILLAGE_VISIT', title: '26. Area / Beat / Village Visits', hindi: 'एरिया, बीट व ग्राम विज़िट रिपोर्ट' },
  { key: 'DELIVERY_CLOSING_STATEMENT', title: '27. Daily Delivery Closing Statement', hindi: 'दैनिक डिलीवरी क्लोजिंग स्टेटमेंट' },
];

export const AdminReportsTab: React.FC<{ initialReport?: string }> = ({
  initialReport = 'ORDER_REGISTER',
}) => {
  const {
    orders,
    products,
    retailers,
    users,
    payments,
    shopVisits,
    followUps,
    shortageReports,
    warehouseDamageReports,
    attendance,
    leaveRequests,
    payrollRecords,
    salaryAdvances,
    complaints,
    auditLogs,
    companySettings,
    salesmanCollectionEntries,
    deliveryCollectionEntries,
    cashHandoverRecords,
    employeeCollectionClosings,
    deliveryOtpAttempts,
    deliveryDiscrepancies,
    paymentReminders,
    schemeTemplates,
    websiteBanners,
    areas,
    beats,
    villages,
    deliveryDayClosings,
    fetchMasterReports,
  } = useApp();

  const resolvedInitial = REPORT_CATALOG.some((r) => r.key === initialReport)
    ? (initialReport as ReportKey)
    : 'ORDER_REGISTER';

  const [activeReport, setActiveReport] = useState<ReportKey>(resolvedInitial);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('ALL');
  const [villageFilter, setVillageFilter] = useState('ALL');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [orderCategoryFilter, setOrderCategoryFilter] = useState<'ALL' | 'BEAT_ORDER' | 'OUTSIDE_BEAT' | 'DIRECT_CALL'>('ALL');
  const [shopStatusFilter, setShopStatusFilter] = useState<'ALL' | 'APPROVED' | 'PENDING_APPROVAL' | 'BLOCKED'>('ALL');
  const [masterSummary, setMasterSummary] = useState<Record<string, number> | null>(null);
  const [syncingMaster, setSyncingMaster] = useState(false);

  const loadMasterSummary = async () => {
    setSyncingMaster(true);
    const data = await fetchMasterReports({
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
      employeeId: employeeFilter !== 'ALL' ? employeeFilter : undefined,
      village: villageFilter !== 'ALL' ? villageFilter : undefined,
    });
    setSyncingMaster(false);
    if (data && typeof data.summary === 'object' && data.summary) {
      setMasterSummary(data.summary as Record<string, number>);
    }
  };

  useEffect(() => {
    void loadMasterSummary();
  }, [fromDate, toDate, employeeFilter, villageFilter]);

  const inDateRange = (iso?: string) => {
    if (!iso) return true;
    const d = iso.slice(0, 10);
    if (fromDate && d < fromDate) return false;
    if (toDate && d > toDate) return false;
    return true;
  };

  const reportData = useMemo<{ headers: string[]; rows: (string | number)[][] }>(() => {
    switch (activeReport) {
      case 'ORDER_REGISTER':
        return {
          headers: ['Order No', 'Date', 'Shopkeeper', 'Village', 'Source', 'Category', 'Mode', 'Items / Pages', 'Packer', 'BUSY Inv #', 'Status'],
          rows: orders
            .filter(
              (o) =>
                inDateRange(o.createdAt) &&
                (villageFilter === 'ALL' || o.village === villageFilter) &&
                (orderCategoryFilter === 'ALL' || (o.orderCategory || 'BEAT_ORDER') === orderCategoryFilter)
            )
            .map((o) => [
              o.orderNumber,
              o.createdAt.slice(0, 10),
              o.retailerName,
              o.village,
              o.placedByRole || 'SALESMAN',
              o.orderCategory || (o.placedByRole === 'ADMIN' || o.placedByRole === 'BILLER' ? 'DIRECT_CALL' : 'BEAT_ORDER'),
              o.orderMode === 'PHOTO' ? 'PHOTO (No AI)' : 'MANUAL',
              o.orderMode === 'PHOTO' ? `${o.photoPages?.length || 1} Page(s)` : `${o.items.length} SKU`,
              o.packerName || 'Unassigned',
              o.busyInvoiceNumber || 'PENDING',
              o.status,
            ]),
        };

      case 'ORDER_SOURCE_BREAKDOWN': {
        const filtered = orders.filter(
          (o) =>
            inDateRange(o.createdAt) &&
            (villageFilter === 'ALL' || o.village === villageFilter) &&
            (orderCategoryFilter === 'ALL' || (o.orderCategory || 'BEAT_ORDER') === orderCategoryFilter)
        );
        const photoOrders = filtered.filter((o) => o.orderMode === 'PHOTO');
        const manualSalesman = filtered.filter((o) => o.orderMode !== 'PHOTO' && o.placedByRole !== 'RETAILER' && o.placedByRole !== 'ADMIN' && o.placedByRole !== 'BILLER');
        const selfOrders = filtered.filter((o) => o.placedByRole === 'RETAILER');
        const phoneAdmin = filtered.filter((o) => o.placedByRole === 'ADMIN' || o.placedByRole === 'BILLER');
        const beatOrders = filtered.filter((o) => (o.orderCategory || 'BEAT_ORDER') === 'BEAT_ORDER');
        const outsideBeatOrders = filtered.filter((o) => o.orderCategory === 'OUTSIDE_BEAT');
        const directCallOrders = filtered.filter((o) => o.orderCategory === 'DIRECT_CALL');
        return {
          headers: ['Order Channel / Category', 'Total Orders', 'Pending Packing', 'Packed / Billed', 'Delivered'],
          rows: [
            ['1. Salesman Handwritten Photo Orders (Zero AI)', photoOrders.length, photoOrders.filter(o => o.status === 'PENDING_PACKING').length, photoOrders.filter(o => ['PACKED', 'BILLED_DISPATCHED', 'OUT_FOR_DELIVERY'].includes(o.status)).length, photoOrders.filter(o => o.status === 'DELIVERED').length],
            ['2. Salesman Manual Item Orders', manualSalesman.length, manualSalesman.filter(o => o.status === 'PENDING_PACKING').length, manualSalesman.filter(o => ['PACKED', 'BILLED_DISPATCHED', 'OUT_FOR_DELIVERY'].includes(o.status)).length, manualSalesman.filter(o => o.status === 'DELIVERED').length],
            ['3. Shopkeeper Self App Orders', selfOrders.length, selfOrders.filter(o => o.status === 'PENDING_PACKING').length, selfOrders.filter(o => ['PACKED', 'BILLED_DISPATCHED', 'OUT_FOR_DELIVERY'].includes(o.status)).length, selfOrders.filter(o => o.status === 'DELIVERED').length],
            ['4. Admin / Biller Phone Desk Orders', phoneAdmin.length, phoneAdmin.filter(o => o.status === 'PENDING_PACKING').length, phoneAdmin.filter(o => ['PACKED', 'BILLED_DISPATCHED', 'OUT_FOR_DELIVERY'].includes(o.status)).length, phoneAdmin.filter(o => o.status === 'DELIVERED').length],
            ['5. Category: Scheduled Beat Orders (BEAT_ORDER)', beatOrders.length, beatOrders.filter(o => o.status === 'PENDING_PACKING').length, beatOrders.filter(o => ['PACKED', 'BILLED_DISPATCHED', 'OUT_FOR_DELIVERY'].includes(o.status)).length, beatOrders.filter(o => o.status === 'DELIVERED').length],
            ['6. Category: Outside-Beat Orders (OUTSIDE_BEAT)', outsideBeatOrders.length, outsideBeatOrders.filter(o => o.status === 'PENDING_PACKING').length, outsideBeatOrders.filter(o => ['PACKED', 'BILLED_DISPATCHED', 'OUT_FOR_DELIVERY'].includes(o.status)).length, outsideBeatOrders.filter(o => o.status === 'DELIVERED').length],
            ['7. Category: Direct Call / Counter Orders (DIRECT_CALL)', directCallOrders.length, directCallOrders.filter(o => o.status === 'PENDING_PACKING').length, directCallOrders.filter(o => ['PACKED', 'BILLED_DISPATCHED', 'OUT_FOR_DELIVERY'].includes(o.status)).length, directCallOrders.filter(o => o.status === 'DELIVERED').length],
          ],
        };
      }

      case 'PACKER_PACKING_REPORT': {
        const packers = users.filter((u) => u.role === 'PACKER');
        return {
          headers: ['Packer Name', 'Assigned Total', 'Pending Packing', 'In Progress', 'Packed / Ready', 'Photo Orders Packed', 'Total Nag (Boxes/Thali)'],
          rows: packers.map((pk) => {
            const pOrders = orders.filter(
              (o) => (o.packerId === pk.id || o.assignedPackerId === pk.id) && inDateRange(o.createdAt)
            );
            const packed = pOrders.filter((o) => Boolean(o.packedAt || o.packingCompletedAt || o.status === 'PACKED' || o.status === 'DELIVERED'));
            const totalNag = packed.reduce((s, o) => s + (o.totalNagCount || o.packedBoxesCount || 0), 0);
            return [
              pk.name,
              pOrders.length,
              pOrders.filter((o) => o.status === 'PENDING_PACKING').length,
              pOrders.filter((o) => o.status === 'PACKING_IN_PROGRESS').length,
              packed.length,
              packed.filter((o) => o.orderMode === 'PHOTO').length,
              totalNag,
            ];
          }),
        };
      }

      case 'BUSY_INVOICE_REPORT':
        return {
          headers: ['Order #', 'Shopkeeper', 'BUSY Invoice #', 'Invoice Date', 'BUSY Ref Amount (₹)', 'PDF Attached', 'Supporting Doc', 'Remarks'],
          rows: orders
            .filter((o) => inDateRange(o.createdAt))
            .map((o) => [
              o.orderNumber,
              o.retailerName,
              o.busyInvoiceNumber || 'PENDING',
              o.busyInvoiceDate || '-',
              typeof o.busyInvoiceAmount === 'number' && o.busyInvoiceAmount > 0 ? o.busyInvoiceAmount : 'Not Entered',
              o.invoicePdfUrl ? 'YES' : 'NO',
              o.busySupportingDocUrl ? 'YES' : 'NO',
              o.busyBillingRemarks || '-',
            ]),
        };

      case 'WEBSITE_SCHEME_ANALYTICS':
        return {
          headers: ['Content Type', 'Title', 'Style / Placement', 'Status', 'Published Website', 'Seen', 'Read', 'Clicks'],
          rows: [
            ...schemeTemplates.map((st) => [
              'SCHEME_TEMPLATE',
              st.titleEn,
              `${st.templateKey} (${st.targetMode})`,
              st.status,
              st.publishToWebsite ? 'YES' : 'NO',
              st.seenCount || 0,
              st.readCount || 0,
              st.clickCount || 0,
            ]),
            ...websiteBanners.map((bn) => [
              'WEBSITE_BANNER',
              bn.titleEn,
              bn.placement,
              bn.approvalStatus,
              bn.approvalStatus === 'PUBLISHED' ? 'YES' : 'NO',
              '-',
              '-',
              '-',
            ]),
          ],
        };

      case 'SHOP_ORDER_HISTORY':
        return {
          headers: ['Shopkeeper', 'Village', 'PIN', 'Approval Status', 'Opening Bal (₹)', 'Total Orders', 'Photo Orders', 'Delivered Orders', 'Current Due (₹)'],
          rows: retailers
            .filter(
              (r) =>
                (villageFilter === 'ALL' || r.village === villageFilter) &&
                (shopStatusFilter === 'ALL' || r.status === shopStatusFilter)
            )
            .map((r) => {
              const shopOrders = orders.filter((o) => o.retailerId === r.id && o.status !== 'CANCELLED' && inDateRange(o.createdAt));
              const obText = r.openingBalance && r.openingBalance > 0 ? `${r.openingBalance} (${r.openingBalanceType || 'DEBIT'})` : '0';
              return [
                r.shopName,
                r.village,
                r.pincode || '-',
                r.applicationStatus || r.status,
                obText,
                shopOrders.length,
                shopOrders.filter((o) => o.orderMode === 'PHOTO').length,
                shopOrders.filter((o) => o.status === 'DELIVERED').length,
                r.currentDue,
              ];
            }),
        };

      case 'PAYMENT_COLLECTION':
        return {
          headers: ['Receipt No', 'Date', 'Shopkeeper', 'Mode', 'Collected By', 'Amount (₹)', 'Status'],
          rows: payments
            .filter((p) => inDateRange(p.timestamp))
            .map((p) => [
              p.receiptNumber,
              p.timestamp.slice(0, 10),
              p.retailerName,
              p.mode,
              p.collectorName,
              p.amount,
              p.status,
            ]),
        };

      case 'OUTSTANDING_AGING':
        return {
          headers: ['Shopkeeper', 'Village', 'Payment Type', 'Credit Limit (Internal ₹)', 'Current Due (₹)', 'Hold Mode'],
          rows: retailers
            .filter((r) => r.currentDue > 0 || (r.holdMode && r.holdMode !== 'ACTIVE'))
            .map((r) => [
              r.shopName,
              r.village,
              r.paymentType || (r.creditFacilityEnabled ? 'CREDIT' : 'CASH'),
              r.creditLimit,
              r.currentDue,
              r.holdMode || r.status,
            ]),
        };

      case 'SALESMAN_PERFORMANCE': {
        const salesmen = users.filter((u) => u.role === 'SALESMAN');
        return {
          headers: ['Salesman', 'Visits Logged', 'Total Orders', 'Photo Orders', 'Manual Orders', 'Collections Count'],
          rows: salesmen.map((s) => {
            const sOrders = orders.filter((o) => o.salesmanId === s.id && o.status !== 'CANCELLED' && inDateRange(o.createdAt));
            const visits = shopVisits.filter((v) => v.salesmanId === s.id && inDateRange(v.visitDate)).length;
            const cols = salesmanCollectionEntries.filter((c) => c.salesmanId === s.id).length;
            return [
              s.name,
              visits,
              sOrders.length,
              sOrders.filter((o) => o.orderMode === 'PHOTO').length,
              sOrders.filter((o) => o.orderMode !== 'PHOTO').length,
              cols,
            ];
          }),
        };
      }

      case 'FOLLOWUPS':
        return {
          headers: ['Shopkeeper', 'Salesman', 'Follow-up Date', 'Method', 'Priority', 'Status', 'Reason'],
          rows: followUps
            .filter((f) => inDateRange(f.followUpDate))
            .map((f) => [f.retailerName, f.salesmanName, f.followUpDate, f.method, f.priority, f.status, f.reason]),
        };

      case 'PACKING_SHORTAGE':
        return {
          headers: ['Type', 'Order / Ref', 'Product', 'Qty Short/Damaged', 'Actor', 'Reason', 'Date'],
          rows: [
            ...shortageReports
              .filter((sr) => inDateRange(sr.timestamp))
              .map((sr) => ['SHORTAGE', sr.orderNumber, sr.productName, sr.shortQty, sr.packerName, sr.reason, sr.timestamp.slice(0, 10)]),
            ...warehouseDamageReports
              .filter((wd) => inDateRange(wd.timestamp))
              .map((wd) => ['DAMAGE', wd.orderNumber || 'GODOWN', wd.productName, wd.totalUnits, wd.reportedByName, wd.reason, wd.timestamp.slice(0, 10)]),
          ],
        };

      case 'SALESMAN_COLLECTION_COMPARE': {
        const salesmen = users.filter((u) => u.role === 'SALESMAN' && (employeeFilter === 'ALL' || u.id === employeeFilter));
        return {
          headers: ['Salesman', 'Total Orders', 'Photo Orders', 'Cash Collected (₹)', 'Digital / Bank (₹)', 'Cheque (₹)', 'Total Collected (₹)', 'Pending Handover (₹)'],
          rows: salesmen.map((s) => {
            const sOrd = orders.filter((o) => o.salesmanId === s.id && o.status !== 'CANCELLED' && inDateRange(o.createdAt));
            const sCol = salesmanCollectionEntries.filter(
              (c) =>
                c.salesmanId === s.id &&
                c.verificationStatus !== 'REVERSED' &&
                c.verificationStatus !== 'REJECTED' &&
                inDateRange(c.collectionDate || (c.collectedAt || '').slice(0, 10)) &&
                (villageFilter === 'ALL' || c.village === villageFilter) &&
                (modeFilter === 'ALL' || c.mode === modeFilter)
            );
            const cash = sCol.filter((c) => c.mode === 'CASH').reduce((acc, c) => acc + c.amount, 0);
            const dig = sCol.filter((c) => ['UPI', 'GPAY', 'PHONEPE', 'PAYTM', 'BANK_TRANSFER'].includes(c.mode)).reduce((acc, c) => acc + c.amount, 0);
            const chq = sCol.filter((c) => c.mode === 'CHEQUE').reduce((acc, c) => acc + c.amount, 0);
            const pend = sCol.filter((c) => c.mode === 'CASH' && (!c.handoverStatus || c.handoverStatus === 'PENDING')).reduce((acc, c) => acc + c.amount, 0);
            return [s.name, sOrd.length, sOrd.filter((o) => o.orderMode === 'PHOTO').length, cash, dig, chq, cash + dig + chq, pend];
          }),
        };
      }

      case 'DELIVERY_COLLECTION_REPORT': {
        const dBoys = users.filter((u) => u.role === 'DELIVERY_BOY' && (employeeFilter === 'ALL' || u.id === employeeFilter));
        return {
          headers: ['Delivery Boy', 'Entries', 'Cash (₹)', 'UPI / Bank (₹)', 'Cheque (₹)', 'Total Collected (₹)', 'Verified (₹)', 'Pending Handover (₹)'],
          rows: dBoys.map((d) => {
            const dCol = deliveryCollectionEntries.filter(
              (c) =>
                c.deliveryBoyId === d.id &&
                c.verificationStatus !== 'REVERSED' &&
                c.verificationStatus !== 'REJECTED' &&
                inDateRange(c.collectedAt) &&
                (villageFilter === 'ALL' || c.village === villageFilter) &&
                (modeFilter === 'ALL' || c.method === modeFilter)
            );
            const cash = dCol.filter((c) => c.method === 'CASH').reduce((acc, c) => acc + c.amountCollected, 0);
            const dig = dCol.filter((c) => ['UPI', 'GPAY', 'PHONEPE', 'PAYTM', 'BANK_TRANSFER'].includes(c.method)).reduce((acc, c) => acc + c.amountCollected, 0);
            const chq = dCol.filter((c) => c.method === 'CHEQUE').reduce((acc, c) => acc + c.amountCollected, 0);
            const ver = dCol.filter((c) => c.verificationStatus === 'VERIFIED').reduce((acc, c) => acc + c.amountCollected, 0);
            const pend = dCol.filter((c) => c.method === 'CASH' && (!c.handoverStatus || c.handoverStatus === 'PENDING')).reduce((acc, c) => acc + c.amountCollected, 0);
            return [d.name, dCol.length, cash, dig, chq, cash + dig + chq, ver, pend];
          }),
        };
      }

      case 'CASH_HANDOVER_DISCREPANCY':
        return {
          headers: ['Handover #', 'Employee', 'Role', 'Date', 'Expected (₹)', 'Submitted (₹)', 'Received (₹)', 'Discrepancy (₹)', 'Status', 'Reason'],
          rows: cashHandoverRecords
            .filter((h) => inDateRange(h.handoverDate || h.date || '') && (employeeFilter === 'ALL' || h.employeeId === employeeFilter))
            .map((h) => [
              h.handoverNumber,
              h.employeeName,
              h.employeeRole,
              h.handoverDate || h.date || '-',
              h.expectedCashAmount,
              h.submittedCashAmount,
              h.receivedCashAmount ?? '-',
              h.discrepancyAmount || 0,
              h.status,
              h.discrepancyReason || h.remarks || '-',
            ]),
        };

      case 'PENDING_BUSY_RECONCILIATION':
        return {
          headers: ['Source', 'Receipt / Order', 'Collector', 'Shopkeeper', 'Mode', 'Amount (₹)', 'Verification', 'Date'],
          rows: [
            ...salesmanCollectionEntries
              .filter((c) => !c.busyReconciled && c.verificationStatus !== 'REVERSED' && inDateRange(c.collectionDate || (c.collectedAt || '').slice(0, 10)))
              .map((c) => ['SALESMAN', c.receiptNumber, c.salesmanName, c.retailerName, c.mode, c.amount, c.verificationStatus, c.collectionDate || (c.collectedAt || '').slice(0, 10)]),
            ...deliveryCollectionEntries
              .filter((c) => !c.busyReconciled && c.verificationStatus !== 'REVERSED' && inDateRange(c.collectedAt))
              .map((c) => ['DELIVERY', c.receiptNumber || c.orderNumber || c.id, c.deliveryBoyName, c.retailerName, c.method, c.amountCollected, c.verificationStatus || 'PENDING', c.collectedAt.slice(0, 10)]),
          ],
        };

      case 'DELIVERY_PERFORMANCE': {
        const delStaff = users.filter((u) => u.role === 'DELIVERY_BOY');
        return {
          headers: ['Delivery Staff', 'Vehicle', 'Assigned Active', 'Out For Delivery', 'Delivered', 'Partial', 'Failed'],
          rows: delStaff.map((d) => {
            const dOrders = orders.filter((o) => o.deliveryBoyId === d.id && inDateRange(o.createdAt));
            return [
              d.name,
              d.assignedVehicle || '-',
              dOrders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status)).length,
              dOrders.filter((o) => o.status === 'OUT_FOR_DELIVERY').length,
              dOrders.filter((o) => o.status === 'DELIVERED').length,
              dOrders.filter((o) => o.status === 'PARTIALLY_DELIVERED').length,
              dOrders.filter((o) => o.status === 'FAILED_DELIVERY').length,
            ];
          }),
        };
      }

      case 'ATTENDANCE_SHEET':
        return {
          headers: ['Date', 'Employee', 'Role', 'Status', 'In / Out', 'Late Mins', 'OT Mins', 'Note'],
          rows: attendance
            .filter((a) => inDateRange(a.date))
            .map((a) => [
              a.date,
              a.userName,
              a.role,
              a.status,
              `${a.checkInTime || '-'} / ${a.checkOutTime || '-'}`,
              a.lateMinutes || 0,
              a.overtimeMinutes || 0,
              a.modificationReason || a.note || '-',
            ]),
        };

      case 'LEAVE_HOLIDAY_LEDGER':
        return {
          headers: ['Employee', 'From Date', 'To Date', 'Type', 'Converted', 'Status', 'Review Note'],
          rows: leaveRequests
            .filter((l) => inDateRange(l.fromDate))
            .map((l) => [l.userName, l.fromDate, l.toDate, l.leaveType, l.convertedLeaveType || '-', l.status, l.reviewNote || l.reason]),
        };

      case 'PAYROLL_ADVANCES':
        return {
          headers: ['Month', 'Employee', 'Role', 'Base (₹)', 'Deductions (₹)', 'Advance EMI (₹)', 'Net Payable (₹)', 'Status'],
          rows: [
            ...payrollRecords.map((p) => [
              p.month,
              p.userName,
              p.role,
              p.baseSalary,
              p.lateDeductionAmount + p.unpaidLeaveDeduction,
              p.advanceRecoveryAmount,
              p.netPayable,
              p.status,
            ]),
            ...salaryAdvances.map((a) => [
              a.date.slice(0, 7),
              `${a.userName} (ADVANCE)`,
              a.role,
              a.amount,
              a.recoveredAmount,
              a.monthlyRecoveryAmount,
              a.balanceAmount,
              a.status,
            ]),
          ],
        };

      case 'STOCK_STATUS':
        return {
          headers: ['Product', 'SKU', 'Company', 'Godown', 'Stock Cases', 'Min Stock', 'Status'],
          rows: products.map((p) => {
            const cases = p.stockCases ?? 0;
            const minC = p.minStockCases ?? 10;
            return [
              p.name,
              p.productCode || '-',
              p.company || '-',
              p.godownLocation || 'Main Godown',
              cases,
              minC,
              cases <= minC ? 'LOW STOCK' : p.availability || 'AVAILABLE',
            ];
          }),
        };

      case 'AUDIT_COMPLAINTS':
        return {
          headers: ['Type', 'Date', 'Title / Complaint', 'Actor / Shop', 'Detail', 'Status/Role'],
          rows: [
            ...complaints
              .filter((c) => inDateRange(c.createdAt))
              .map((c) => ['COMPLAINT', c.createdAt.slice(0, 10), c.complaintNumber, c.retailerName, c.description, c.status]),
            ...auditLogs
              .filter((a) => inDateRange(a.timestamp))
              .slice(0, 100)
              .map((a) => ['AUDIT', a.timestamp.slice(0, 10), a.actionType, a.actorName, a.description, a.actorRole]),
          ],
        };

      case 'SHOPKEEPER_SELF_ORDERS':
        return {
          headers: ['Order #', 'Date', 'Shopkeeper', 'Village', 'Items', 'BUSY Invoice', 'Status'],
          rows: orders
            .filter((o) => o.placedByRole === 'RETAILER' && inDateRange(o.createdAt) && (villageFilter === 'ALL' || o.village === villageFilter))
            .map((o) => [o.orderNumber, o.createdAt.slice(0, 10), o.retailerName, o.village, o.items.length, o.busyInvoiceNumber || 'PENDING', o.status]),
        };

      case 'COLLECTION_CLOSINGS_MASTER':
        return {
          headers: ['Closing #', 'Date', 'Employee', 'Role', 'Cash (₹)', 'UPI/Bank (₹)', 'Cheque (₹)', 'Total (₹)', 'Submitted (₹)', 'Status'],
          rows: employeeCollectionClosings
            .filter((c) => inDateRange(c.closingDate) && (employeeFilter === 'ALL' || c.employeeId === employeeFilter))
            .map((c) => [c.closingNumber, c.closingDate, c.employeeName, c.employeeRole, c.cashTotal, c.upiTotal + c.bankTransferTotal, c.chequeTotal, c.totalCollected, c.cashSubmitted, c.status]),
        };

      case 'DELIVERY_OTP_DISCREPANCY':
        return {
          headers: ['Type', 'Order #', 'Shopkeeper', 'Staff / Channel', 'Details', 'Status', 'Timestamp'],
          rows: [
            ...deliveryOtpAttempts
              .filter((a) => inDateRange(a.timestamp))
              .map((a) => ['OTP', a.orderNumber, a.retailerName, a.channel || 'SMS', `Attempt #${a.attemptNumber}`, a.status, a.timestamp.slice(0, 16)]),
            ...deliveryDiscrepancies
              .filter((d) => inDateRange(d.createdAt))
              .map((d) => ['DISCREPANCY', d.orderNumber, d.retailerName, d.deliveryBoyName, `Missing: ${d.missingPackagesCount}, Damaged: ${d.damagedPackagesCount} (${d.remarks})`, d.status, d.createdAt.slice(0, 16)]),
          ],
        };

      case 'CREDIT_REMINDERS_LOG':
        return {
          headers: ['Shopkeeper', 'Channel', 'Tier', 'Overdue Days', 'Due (₹)', 'Promise Date', 'Summary'],
          rows: paymentReminders
            .filter((pr) => inDateRange(pr.createdAt))
            .map((pr) => [pr.shopName, pr.channel, pr.overdueTier, pr.overdueDays, pr.outstandingAmount, pr.promiseDate || '-', pr.messageSummary]),
        };

      case 'AREA_BEAT_VILLAGE_VISIT':
        return {
          headers: ['Date', 'Area', 'Beat', 'Village', 'Shopkeeper', 'Salesman', 'Status', 'Remarks'],
          rows: shopVisits
            .filter((v) => inDateRange(v.startTime || v.visitDate) && (employeeFilter === 'ALL' || v.salesmanId === employeeFilter) && (villageFilter === 'ALL' || v.village === villageFilter))
            .map((v) => {
              const vil = villages.find((vl) => vl.name.toLowerCase() === (v.village || '').toLowerCase());
              const beat = beats.find((b) => b.id === (v.beatId || vil?.beatId));
              const area = areas.find((a) => a.id === (vil?.areaId || beat?.areaId));
              return [
                (v.startTime || v.visitDate || '').slice(0, 10),
                area?.areaName || '-',
                beat?.name || '-',
                v.village,
                v.retailerName,
                v.salesmanName,
                v.result || (v.isProductive ? 'VISITED' : 'NO_ORDER'),
                v.notes || '-',
              ];
            }),
        };

      case 'DELIVERY_CLOSING_STATEMENT':
        return {
          headers: ['Date', 'Delivery Boy', 'Route / Area', 'Assigned', 'Delivered', 'Pending', 'Failed', 'Cash (₹)', 'UPI/Bank (₹)', 'Cheque (₹)', 'Credit (₹)', 'Total Collected (₹)', 'Cash Handover (₹)', 'Status'],
          rows: deliveryDayClosings
            .filter((c) => inDateRange(c.date) && (employeeFilter === 'ALL' || c.deliveryBoyId === employeeFilter))
            .map((c) => [
              c.date,
              c.deliveryBoyName,
              c.assignedRoute || (c.areaNames && c.areaNames.length > 0 ? c.areaNames.join(', ') : '-'),
              c.assignedOrdersCount ?? 0,
              c.deliveredOrdersCount,
              c.pendingOrdersCount ?? 0,
              c.failedOrdersCount,
              c.cashCollected || 0,
              (c.upiCollected || 0) + (c.bankTransferCollected || 0),
              c.chequeCollected || 0,
              c.creditUnpaidAmount || 0,
              c.totalCollected || 0,
              c.cashHandover?.actualCashHandedOver ?? 0,
              c.closingStatus || c.status,
            ]),
        };
    }
  }, [
    activeReport,
    fromDate,
    toDate,
    employeeFilter,
    villageFilter,
    modeFilter,
    orderCategoryFilter,
    shopStatusFilter,
    orders,
    products,
    retailers,
    payments,
    users,
    shopVisits,
    followUps,
    shortageReports,
    warehouseDamageReports,
    attendance,
    leaveRequests,
    payrollRecords,
    salaryAdvances,
    complaints,
    auditLogs,
    salesmanCollectionEntries,
    deliveryCollectionEntries,
    cashHandoverRecords,
    employeeCollectionClosings,
    deliveryOtpAttempts,
    deliveryDiscrepancies,
    paymentReminders,
    schemeTemplates,
    websiteBanners,
    areas,
    beats,
    villages,
    deliveryDayClosings,
  ]);

  const downloadCsv = () => {
    const csvContent = [
      reportData.headers.join(','),
      ...reportData.rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeReport.toLowerCase()}_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadExcel = () => {
    const mapped = reportData.rows.map((r) => {
      const obj: Record<string, unknown> = {};
      reportData.headers.forEach((h, i) => {
        obj[h] = r[i] ?? '';
      });
      return obj;
    });
    exportRowsToExcel(
      `${activeReport.toLowerCase()}_${new Date().toISOString().slice(0, 10)}`,
      activeReport,
      mapped,
      'xlsx'
    );
  };

  const downloadPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    const meta = REPORT_CATALOG.find((r) => r.key === activeReport);
    doc.setFontSize(14);
    doc.text(`${companySettings.companyName} — ${meta?.title || activeReport}`, 14, 15);
    doc.setFontSize(9);
    doc.text(`Range: ${fromDate || 'Start'} to ${toDate || 'Today'} · Rows: ${reportData.rows.length}`, 14, 21);

    let y = 30;
    doc.setFontSize(8);
    const colWidth = Math.floor(265 / Math.max(1, reportData.headers.length));
    reportData.headers.forEach((h, idx) => doc.text(String(h).slice(0, 18), 14 + idx * colWidth, y));
    y += 4;
    doc.line(14, y, 282, y);
    y += 5;

    for (const row of reportData.rows.slice(0, 150)) {
      if (y > 192) {
        doc.addPage();
        y = 18;
      }
      row.forEach((cell, idx) => doc.text(String(cell ?? '-').slice(0, 20), 14 + idx * colWidth, y));
      y += 6;
    }
    doc.save(`${activeReport.toLowerCase()}.pdf`);
  };

  return (
    <div className="space-y-4">
      <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--erp-text)] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[var(--erp-primary)]" />
            एंटरप्राइज़ मास्टर रिपोर्ट्स व एनालिटिक्स (Operational, Workflow & Website Reports)
          </h2>
          <p className="text-xs text-[var(--erp-muted)]">
            ऑर्डर, फोटो ऑर्डर, पैकिंग, BUSY रेफरेंस, डिलीवरी व वेबसाइट स्कीम एनालिटिक्स (GST व रेट रिपोर्ट केवल BUSY 21 में)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => void loadMasterSummary()}
            disabled={syncingMaster}
            className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingMaster ? 'animate-spin' : ''}`} /> Master Sync
          </button>
          <button
            type="button"
            onClick={downloadCsv}
            className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" /> Export CSV
          </button>
          <button
            type="button"
            onClick={downloadExcel}
            className="px-3 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" /> Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={downloadPdf}
            className="px-3 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" /> Export PDF
          </button>
          <a
            href="/api/admin/backup"
            download
            className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> JSON Backup
          </a>
        </div>
      </div>

      {masterSummary && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
            <div className="text-[10px] text-[var(--erp-muted)] font-bold">Total Orders</div>
            <div className="font-mono font-black text-base tabular-nums">{masterSummary.totalOrders ?? 0}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
            <div className="text-[10px] text-[var(--erp-muted)] font-bold">Photo / Self Orders</div>
            <div className="font-mono font-black text-base tabular-nums text-indigo-600">
              {orders.filter((o) => o.orderMode === 'PHOTO').length} / {masterSummary.shopkeeperSelfOrders ?? 0}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
            <div className="text-[10px] text-[var(--erp-muted)] font-bold">Pending Billing / Pack</div>
            <div className="font-mono font-black text-base tabular-nums text-amber-600">
              {masterSummary.pendingBillingOrders ?? 0} / {masterSummary.pendingPackingOrders ?? 0}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
            <div className="text-[10px] text-[var(--erp-muted)] font-bold">Collection Closings (₹)</div>
            <div className="font-mono font-black text-base tabular-nums text-emerald-600">
              ₹{Number(masterSummary.totalCollectionClosings || 0).toLocaleString('en-IN')}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
            <div className="text-[10px] text-[var(--erp-muted)] font-bold">Discrepancies / Reminders</div>
            <div className="font-mono font-black text-base tabular-nums text-rose-600">
              {masterSummary.totalDiscrepancies ?? 0} / {masterSummary.totalReminders ?? 0}
            </div>
          </div>
        </div>
      )}

      {/* Report Picker Grid */}
      <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-3 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-xs">
          {REPORT_CATALOG.map((rep) => (
            <button
              type="button"
              key={rep.key}
              onClick={() => setActiveReport(rep.key)}
              className={`text-left p-2.5 rounded-lg border transition-all cursor-pointer ${
                activeReport === rep.key
                  ? 'bg-[var(--erp-primary)] text-white border-transparent'
                  : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border-[var(--erp-border)] hover:border-[var(--erp-primary)]'
              }`}
            >
              <div className="font-bold truncate">{rep.title}</div>
              <div className={`text-[10px] truncate ${activeReport === rep.key ? 'text-white/80' : 'text-[var(--erp-muted)]'}`}>
                {rep.hindi}
              </div>
            </button>
          ))}
        </div>

        {/* Date Filter */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--erp-border)] text-xs">
          <span className="font-semibold text-[var(--erp-muted)] flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" /> दिनांक फ़िल्टर:
          </span>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-2.5 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          />
          <span className="text-[var(--erp-muted)]">से</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-2.5 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          />
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
              className="text-xs underline text-[var(--erp-primary)] cursor-pointer"
            >
              फ़िल्टर हटाएं
            </button>
          )}
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: 'Today', fn: () => { const t = new Date().toISOString().slice(0, 10); setFromDate(t); setToDate(t); } },
              { label: 'This Month', fn: () => { const d = new Date(); setFromDate(`${d.toISOString().slice(0, 7)}-01`); setToDate(d.toISOString().slice(0, 10)); } },
              { label: 'This Year', fn: () => { const d = new Date(); setFromDate(`${d.getFullYear()}-01-01`); setToDate(d.toISOString().slice(0, 10)); } },
              { label: 'All Time', fn: () => { setFromDate(''); setToDate(''); } },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={p.fn}
                className="px-2 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[11px] font-bold hover:opacity-80 cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
          <select
            value={employeeFilter}
            onChange={(e) => setEmployeeFilter(e.target.value)}
            className="px-2.5 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          >
            <option value="ALL">All Employees</option>
            {users
              .filter((u) => ['SALESMAN', 'DELIVERY_BOY', 'BILLER', 'PACKER'].includes(u.role))
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role})
                </option>
              ))}
          </select>
          <select
            value={villageFilter}
            onChange={(e) => setVillageFilter(e.target.value)}
            className="px-2.5 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          >
            <option value="ALL">All Villages</option>
            {Array.from(new Set(retailers.map((r) => r.village).filter(Boolean))).map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="px-2.5 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          >
            <option value="ALL">All Modes</option>
            <option value="CASH">Cash</option>
            <option value="UPI">UPI</option>
            <option value="GPAY">GPay</option>
            <option value="PHONEPE">PhonePe</option>
            <option value="PAYTM">Paytm</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="CHEQUE">Cheque</option>
          </select>
          <select
            value={orderCategoryFilter}
            onChange={(e) => setOrderCategoryFilter(e.target.value as 'ALL' | 'BEAT_ORDER' | 'OUTSIDE_BEAT' | 'DIRECT_CALL')}
            className="px-2.5 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          >
            <option value="ALL">All Order Categories</option>
            <option value="BEAT_ORDER">Beat Order</option>
            <option value="OUTSIDE_BEAT">Outside-Beat Order</option>
            <option value="DIRECT_CALL">Direct Call / Counter</option>
          </select>
          <select
            value={shopStatusFilter}
            onChange={(e) => setShopStatusFilter(e.target.value as 'ALL' | 'APPROVED' | 'PENDING_APPROVAL' | 'BLOCKED')}
            className="px-2.5 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          >
            <option value="ALL">All Shop Statuses</option>
            <option value="APPROVED">Approved Shops</option>
            <option value="PENDING_APPROVAL">Pending Approval</option>
            <option value="BLOCKED">Blocked</option>
          </select>
          <span className="ml-auto font-bold tabular-nums text-[var(--erp-text)]">
            कुल रिकॉर्ड: {reportData.rows.length}
          </span>
        </div>
      </div>

      {/* Live Report Table */}
      <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-muted)]">
                {reportData.headers.map((h) => (
                  <th key={h} className="p-3 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--erp-border)]">
              {reportData.rows.length === 0 ? (
                <tr>
                  <td colSpan={reportData.headers.length} className="p-8 text-center text-[var(--erp-muted)]">
                    चयनित तिथि सीमा में इस रिपोर्ट के लिए कोई रिकॉर्ड नहीं मिला।
                  </td>
                </tr>
              ) : (
                reportData.rows.slice(0, 120).map((row, idx) => (
                  <tr key={idx} className="hover:bg-[var(--erp-surface-2)]/50">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="p-2.5 tabular-nums text-[var(--erp-text)] whitespace-nowrap">
                        {typeof cell === 'number' ? cell.toLocaleString('en-IN') : cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
