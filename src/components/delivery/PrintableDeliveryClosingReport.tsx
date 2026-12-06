import React from 'react';
import { Printer, Download, X } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { DeliveryDayClosing, DeliveryClosingShopStatement } from '../../types';

interface Props {
  closing: DeliveryDayClosing;
  onClose?: () => void;
  embedded?: boolean;
  hideInvoiceAmounts?: boolean;
}

const fmt = (n: number | undefined) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function downloadDeliveryClosingPdf(closing: DeliveryDayClosing, hideInvoiceAmounts = false) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const statements = closing.shopStatements || [];

  const drawHeader = (pageNum: number, totalPages: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('MONIKA INDUSTRIES', pageW / 2, 11, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text('Kewal Aashram ke samne, Mela Chowk, Sojat City', pageW / 2, 15.5, { align: 'center' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('Daily Delivery & Collection Closing Report', pageW / 2, 20.5, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(
      `Report ID: ${closing.reportNumber || closing.id}   |   Date: ${closing.date}   |   Status: ${
        closing.closingStatus || closing.status
      }`,
      10,
      26
    );
    doc.text(
      `Delivery Boy: ${closing.deliveryBoyName} (${closing.deliveryBoyEmployeeId || closing.deliveryBoyId})   |   Route: ${
        closing.assignedRoute || '-'
      }   |   Vehicle: ${closing.vehicleNumber || '-'}`,
      10,
      30.5
    );
    doc.text(`Page ${pageNum} of ${totalPages}`, pageW - 10, 11, { align: 'right' });
    doc.setDrawColor(160, 175, 190);
    doc.line(10, 33, pageW - 10, 33);
  };

  // Estimate pagination: ~14 rows per page on A4 landscape
  const rowsPerPage = 14;
  const totalPages = Math.max(1, Math.ceil(Math.max(1, statements.length) / rowsPerPage) + 1);
  let y = 38;
  drawHeader(1, totalPages);

  // Section 2: Delivery Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('1. Delivery Performance & Collection Summary', 10, y);
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    `Assigned: ${closing.assignedOrdersCount}  |  Delivered: ${closing.deliveredOrdersCount}  |  Partial: ${
      closing.partialOrdersCount
    }  |  Failed: ${closing.failedOrdersCount}  |  Rescheduled: ${
      closing.rescheduledOrdersCount || 0
    }  |  Pending: ${closing.pendingOrdersCount || 0}  |  Returned Nag: ${closing.returnedPackagesCount}`,
    10,
    y
  );
  y += 4.5;
  doc.text(
    `Cash: Rs ${fmt(closing.cashCollected)}  |  UPI/Online: Rs ${fmt(closing.upiCollected)}  |  Bank: Rs ${fmt(
      closing.bankTransferCollected
    )}  |  Cheque: Rs ${fmt(closing.chequeCollected)}  |  TOTAL COLLECTED: Rs ${fmt(
      closing.totalCollected
    )}${hideInvoiceAmounts ? '' : `  |  Credit/Unpaid: Rs ${fmt(closing.creditUnpaidAmount)}`}  |  No-Collection Orders: ${
      closing.noCollectionRequiredCount || 0
    }`,
    10,
    y
  );
  y += 6;

  // Section 3: Shop-wise Statement Table
  const cols = [
    { label: 'Sr', w: 7 },
    { label: 'Order#', w: 17 },
    { label: 'BUSY Inv', w: 17 },
    { label: 'Shop Name', w: 28 },
    { label: 'Area', w: 18 },
    { label: 'Beat', w: 15 },
    { label: 'Village', w: 16 },
    { label: 'Del Status', w: 18 },
    ...(hideInvoiceAmounts ? [] : [{ label: 'Inv Amt', w: 14 }]),
    { label: 'Pay Status', w: 20 },
    { label: 'Cash', w: 13 },
    { label: 'UPI', w: 13 },
    { label: 'Bank', w: 13 },
    { label: 'Chq', w: 12 },
    ...(hideInvoiceAmounts ? [] : [{ label: 'Pend', w: 13 }]),
    { label: 'Ref/UTR', w: 20 },
    { label: 'Remarks', w: hideInvoiceAmounts ? 38 : 25 },
  ];

  const drawTableHead = (startY: number) => {
    doc.setFillColor(235, 240, 245);
    doc.rect(10, startY - 3.5, cols.reduce((s, c) => s + c.w, 0), 5.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    let x = 10.5;
    cols.forEach((c) => {
      doc.text(c.label, x, startY);
      x += c.w;
    });
    return startY + 4;
  };

  let currentPage = 1;
  y = drawTableHead(y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);

  if (statements.length === 0) {
    doc.text('No shop statements recorded on this closing date.', 12, y + 3);
    y += 8;
  } else {
    statements.forEach((st: DeliveryClosingShopStatement) => {
      if (y > pageH - 22) {
        doc.addPage();
        currentPage += 1;
        drawHeader(currentPage, totalPages);
        y = drawTableHead(38);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
      }
      const vals = [
        String(st.srNo),
        st.orderNumber.slice(0, 12),
        (st.busyInvoiceNumber || '-').slice(0, 12),
        st.shopName.slice(0, 20),
        (st.areaName || '-').slice(0, 13),
        (st.beatName || '-').slice(0, 11),
        (st.villageName || '-').slice(0, 12),
        st.deliveryStatus.slice(0, 14),
        ...(hideInvoiceAmounts ? [] : [fmt(st.invoiceAmount)]),
        st.paymentStatus.slice(0, 15),
        fmt(st.cashCollected),
        fmt(st.upiCollected),
        fmt(st.bankTransferCollected),
        fmt(st.chequeCollected),
        ...(hideInvoiceAmounts ? [] : [fmt(st.pendingBalance)]),
        (st.referenceNo || '-').slice(0, 15),
        (st.reasonRemarks || '-').slice(0, 20),
      ];
      let x = 10.5;
      vals.forEach((v, idx) => {
        doc.text(String(v), x, y);
        x += cols[idx].w;
      });
      y += 4.5;
    });
  }

  // Final Handover & Signatures block
  if (y > pageH - 42) {
    doc.addPage();
    currentPage += 1;
    drawHeader(currentPage, totalPages);
    y = 40;
  } else {
    y += 4;
  }
  doc.setDrawColor(160, 175, 190);
  doc.line(10, y, pageW - 10, y);
  y += 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('Cash Handover & Verification Details', 10, y);
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const ch = closing.cashHandover;
  doc.text(
    `Expected Cash: Rs ${fmt(ch?.expectedCash ?? closing.cashCollected)}   |   Actual Handed Over: Rs ${fmt(
      ch?.actualCashHandedOver ?? closing.cashCollected
    )}   |   Difference: Rs ${fmt(ch?.cashDifference ?? 0)}   |   Handed To: ${
      ch?.handedOverToName || '-'
    }   |   Cheque Status: ${ch?.chequeStatus || 'NONE'}`,
    10,
    y
  );
  y += 4.5;
  if (ch?.differenceReason) {
    doc.text(`Cash Difference Explanation: ${ch.differenceReason}`, 10, y);
    y += 4.5;
  }
  doc.text(
    `Verified By: ${closing.verifiedBy || 'Pending'} (${closing.verifiedByRole || '-'})   |   Verified At: ${
      closing.verifiedAt ? new Date(closing.verifiedAt).toLocaleString('en-IN') : '-'
    }`,
    10,
    y
  );
  y += 12;
  doc.line(12, y, 75, y);
  doc.line(110, y, 180, y);
  doc.line(210, y, 280, y);
  y += 4;
  doc.setFontSize(7.5);
  doc.text('Delivery Boy Signature', 25, y);
  doc.text('Cash Receiver / Biller Signature', 120, y);
  doc.text('Admin Verification Signature', 222, y);

  doc.save(`Monika-Delivery-Closing-${closing.reportNumber || closing.date}.pdf`);
}

export const PrintableDeliveryClosingReport: React.FC<Props> = ({
  closing,
  onClose,
  embedded = false,
  hideInvoiceAmounts = false,
}) => {
  const statements = closing.shopStatements || [];
  const ch = closing.cashHandover;

  const sheet = (
    <div className="mi-print-sheet bg-white text-slate-900 p-5 sm:p-7 rounded-2xl border border-slate-200 space-y-4">
      {/* Screen-only toolbar */}
      {!embedded && (
        <div className="mi-no-print flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div>
            <span className="text-xs font-bold text-[#142B3B]">
              A4 Print Preview — {closing.reportNumber || closing.id}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadDeliveryClosingPdf(closing, hideInvoiceAmounts)}
              className="mi-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="mi-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print A4 Report</span>
            </button>
            {onClose && (
              <button type="button" onClick={onClose} className="mi-btn-outline p-2" title="Close">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Section 1: Formal Company Letterhead */}
      <div className="text-center border-b-2 border-slate-800 pb-3">
        <h1 className="text-lg font-extrabold tracking-wide text-slate-900">MONIKA INDUSTRIES</h1>
        <p className="text-xs text-slate-700">Kewal Aashram ke samne, Mela Chowk, Sojat City</p>
        <p className="text-sm font-bold text-slate-900 mt-1 underline underline-offset-4">
          Daily Delivery &amp; Collection Closing Report
        </p>
      </div>

      {/* Report Metadata */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div>
          <span className="text-slate-500 block">Report ID / Closing Status</span>
          <strong className="font-mono">{closing.reportNumber || closing.id}</strong>
          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-200 text-[10px] font-bold">
            {closing.closingStatus || closing.status}
          </span>
        </div>
        <div>
          <span className="text-slate-500 block">Delivery Date &amp; Boy</span>
          <strong>{closing.date}</strong> · {closing.deliveryBoyName} ({closing.deliveryBoyEmployeeId || closing.deliveryBoyId})
        </div>
        <div>
          <span className="text-slate-500 block">Route / Vehicle</span>
          <strong>{closing.assignedRoute || '-'}</strong> · {closing.vehicleNumber || '-'}
        </div>
        <div>
          <span className="text-slate-500 block">Covered Areas / Villages</span>
          <strong>{(closing.areaNames || []).join(', ') || 'All Assigned'}</strong>
          {closing.villageNames && closing.villageNames.length > 0 && (
            <span className="block text-[10px] text-slate-600">{closing.villageNames.join(', ')}</span>
          )}
        </div>
      </div>

      {/* Section 2: Delivery Performance Summary */}
      <div className="space-y-1.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
          Section 2 — Delivery Performance Summary
        </h2>
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 text-center text-[11px] tabular-nums">
          {[
            { label: 'Assigned', val: closing.assignedOrdersCount },
            { label: 'Delivered', val: closing.deliveredOrdersCount },
            { label: 'Partial', val: closing.partialOrdersCount },
            { label: 'Failed', val: closing.failedOrdersCount },
            { label: 'Rescheduled', val: closing.rescheduledOrdersCount || 0 },
            { label: 'Pending', val: closing.pendingOrdersCount || 0 },
            { label: 'Return Nag', val: closing.returnedPackagesCount },
          ].map((b) => (
            <div key={b.label} className="border border-slate-300 rounded-lg p-2">
              <span className="block text-[10px] text-slate-500">{b.label}</span>
              <strong className="text-sm text-slate-900">{b.val}</strong>
            </div>
          ))}
        </div>
      </div>

      {/* Section 3: Payment Mode Summary */}
      <div className="space-y-1.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
          Section 3 — Daily Payment Collection Summary
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-center text-[11px] tabular-nums">
          <div className="border border-slate-300 rounded-lg p-2">
            <span className="block text-[10px] text-slate-500">Cash Collected</span>
            <strong>₹{fmt(closing.cashCollected)}</strong>
          </div>
          <div className="border border-slate-300 rounded-lg p-2">
            <span className="block text-[10px] text-slate-500">UPI / Online</span>
            <strong>₹{fmt(closing.upiCollected)}</strong>
          </div>
          <div className="border border-slate-300 rounded-lg p-2">
            <span className="block text-[10px] text-slate-500">Bank Transfer</span>
            <strong>₹{fmt(closing.bankTransferCollected)}</strong>
          </div>
          <div className="border border-slate-300 rounded-lg p-2">
            <span className="block text-[10px] text-slate-500">Cheque</span>
            <strong>₹{fmt(closing.chequeCollected)}</strong>
          </div>
          <div className="border-2 border-slate-900 rounded-lg p-2 bg-slate-100">
            <span className="block text-[10px] font-bold text-slate-700">TOTAL COLLECTED</span>
            <strong className="text-sm">₹{fmt(closing.totalCollected)}</strong>
          </div>
          {!hideInvoiceAmounts && (
            <div className="border border-slate-300 rounded-lg p-2">
              <span className="block text-[10px] text-slate-500">Credit / Unpaid</span>
              <strong>₹{fmt(closing.creditUnpaidAmount)}</strong>
            </div>
          )}
          <div className="border border-slate-300 rounded-lg p-2">
            <span className="block text-[10px] text-slate-500">No Collection Req.</span>
            <strong>{closing.noCollectionRequiredCount || 0} Orders</strong>
          </div>
        </div>
      </div>

      {/* Section 4: Shop-wise Statement */}
      <div className="space-y-1.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
          Section 4 — Shop-Wise Detailed Statement ({statements.length} Entries)
        </h2>
        <div className="erp-table-wrap">
          <table className="mi-print-table w-full text-[10px] border border-slate-300 tabular-nums">
            <thead>
              <tr className="bg-slate-100 text-slate-900">
                <th className="p-1.5 border border-slate-300">Sr</th>
                <th className="p-1.5 border border-slate-300">Order #</th>
                <th className="p-1.5 border border-slate-300">BUSY Inv #</th>
                <th className="p-1.5 border border-slate-300">Shop Name</th>
                <th className="p-1.5 border border-slate-300">Area</th>
                <th className="p-1.5 border border-slate-300">Beat</th>
                <th className="p-1.5 border border-slate-300">Village</th>
                <th className="p-1.5 border border-slate-300">Delivery Status</th>
                {!hideInvoiceAmounts && <th className="p-1.5 border border-slate-300 text-right">Inv Amt</th>}
                <th className="p-1.5 border border-slate-300">Payment Status</th>
                <th className="p-1.5 border border-slate-300 text-right">Cash</th>
                <th className="p-1.5 border border-slate-300 text-right">UPI</th>
                <th className="p-1.5 border border-slate-300 text-right">Bank</th>
                <th className="p-1.5 border border-slate-300 text-right">Cheque</th>
                {!hideInvoiceAmounts && <th className="p-1.5 border border-slate-300 text-right">Pending</th>}
                <th className="p-1.5 border border-slate-300">UTR / Ref #</th>
                <th className="p-1.5 border border-slate-300">Remarks / Reason</th>
              </tr>
            </thead>
            <tbody>
              {statements.length === 0 ? (
                <tr>
                  <td colSpan={hideInvoiceAmounts ? 15 : 17} className="p-3 text-center text-slate-500 border border-slate-300">
                    No shop statements found for this closing.
                  </td>
                </tr>
              ) : (
                statements.map((st) => (
                  <tr key={`${st.srNo}-${st.orderId}`}>
                    <td className="p-1 border border-slate-300 text-center">{st.srNo}</td>
                    <td className="p-1 border border-slate-300 font-mono">{st.orderNumber}</td>
                    <td className="p-1 border border-slate-300 font-mono">{st.busyInvoiceNumber || '-'}</td>
                    <td className="p-1 border border-slate-300 font-semibold">{st.shopName}</td>
                    <td className="p-1 border border-slate-300">{st.areaName}</td>
                    <td className="p-1 border border-slate-300">{st.beatName}</td>
                    <td className="p-1 border border-slate-300">{st.villageName}</td>
                    <td className="p-1 border border-slate-300">{st.deliveryStatus}</td>
                    {!hideInvoiceAmounts && (
                      <td className="p-1 border border-slate-300 text-right">₹{fmt(st.invoiceAmount)}</td>
                    )}
                    <td className="p-1 border border-slate-300 font-semibold">{st.paymentStatus}</td>
                    <td className="p-1 border border-slate-300 text-right">{fmt(st.cashCollected)}</td>
                    <td className="p-1 border border-slate-300 text-right">{fmt(st.upiCollected)}</td>
                    <td className="p-1 border border-slate-300 text-right">{fmt(st.bankTransferCollected)}</td>
                    <td className="p-1 border border-slate-300 text-right">{fmt(st.chequeCollected)}</td>
                    {!hideInvoiceAmounts && (
                      <td className="p-1 border border-slate-300 text-right">{fmt(st.pendingBalance)}</td>
                    )}
                    <td className="p-1 border border-slate-300 font-mono">{st.referenceNo || '-'}</td>
                    <td className="p-1 border border-slate-300">{st.reasonRemarks || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 5: Cash Handover Details & Verification */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
        <div className="border border-slate-300 rounded-xl p-3 space-y-1 text-[11px]">
          <h3 className="font-bold text-slate-900">Section 5 — Cash &amp; Cheque Handover Details</h3>
          <p>Expected Cash: <strong>₹{fmt(ch?.expectedCash ?? closing.cashCollected)}</strong></p>
          <p>Actual Cash Handed Over: <strong>₹{fmt(ch?.actualCashHandedOver ?? closing.cashCollected)}</strong></p>
          <p>
            Short / Excess Difference:{' '}
            <strong className={Math.abs(ch?.cashDifference || 0) > 0.01 ? 'text-rose-700' : 'text-emerald-700'}>
              ₹{fmt(ch?.cashDifference || 0)}
            </strong>
          </p>
          {ch?.differenceReason && <p>Difference Explanation: <em>{ch.differenceReason}</em></p>}
          <p>Handed Over To: <strong>{ch?.handedOverToName || '-'}</strong></p>
          <p>Cheque Count &amp; Status: <strong>{ch?.chequeCount || 0}</strong> ({ch?.chequeStatus || 'NONE'})</p>
        </div>

        <div className="border border-slate-300 rounded-xl p-3 space-y-1 text-[11px]">
          <h3 className="font-bold text-slate-900">Section 6 — Verification &amp; Audit Sign-off</h3>
          <p>Submitted At: <strong>{new Date(closing.submittedAt).toLocaleString('en-IN')}</strong></p>
          <p>Verified By: <strong>{closing.verifiedBy || 'Pending Verification'}</strong> {closing.verifiedByRole ? `(${closing.verifiedByRole})` : ''}</p>
          <p>Verified At: <strong>{closing.verifiedAt ? new Date(closing.verifiedAt).toLocaleString('en-IN') : '-'}</strong></p>
          {closing.verificationNote && <p>Verification Note: {closing.verificationNote}</p>}
          {closing.rejectedReason && <p className="text-rose-700">Correction Reason: {closing.rejectedReason}</p>}
          {closing.reopenedReason && <p className="text-amber-700">Reopened Reason: {closing.reopenedReason}</p>}
        </div>
      </div>

      {/* Signatures */}
      <div className="grid grid-cols-3 gap-6 pt-8 text-center text-[11px]">
        <div className="border-t border-slate-500 pt-1.5 font-semibold">
          Delivery Boy Signature ({closing.deliveryBoyName})
        </div>
        <div className="border-t border-slate-500 pt-1.5 font-semibold">
          Cash Receiver / Biller Signature
        </div>
        <div className="border-t border-slate-500 pt-1.5 font-semibold">
          Admin Verification Signature
        </div>
      </div>
    </div>
  );

  if (embedded) return sheet;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/70 p-2 sm:p-5 overflow-y-auto backdrop-blur-xs">
      <div className="w-full max-w-6xl">{sheet}</div>
    </div>
  );
};
