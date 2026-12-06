import React, { useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  X,
  Download,
  Printer,
  Share2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Ban,
  Edit3,
  Copy,
  Check,
  History,
  Phone,
  FileText,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PaymentCollection, Retailer, isAdminRole } from '../../types';

interface PaymentReceiptModalProps {
  payment: PaymentCollection;
  retailer?: Retailer;
  onClose: () => void;
  onReceiptUpdated?: () => void;
}

const fmtCurrency = (val?: number) =>
  `Rs. ${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtInr = (val?: number) =>
  `₹${Number(val || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDateTime = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const PaymentReceiptModal: React.FC<PaymentReceiptModalProps> = ({
  payment,
  retailer,
  onClose,
  onReceiptUpdated,
}) => {
  const { currentUser, companySettings, editPaymentReceiptNumber } = useApp();
  const isAdmin = isAdminRole(currentUser.role);

  const [editingReceipt, setEditingReceipt] = useState(false);
  const [nextReceiptNumber, setNextReceiptNumber] = useState(payment.receiptNumber || '');
  const [editReason, setEditReason] = useState('');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const vStatus = String(payment.verificationStatus || payment.status || 'UNDER_VERIFICATION').toUpperCase();
  const isVerified = vStatus === 'VERIFIED';
  const isVoidOrRejected =
    Boolean(payment.voidedAt) ||
    vStatus === 'REJECTED' ||
    vStatus === 'FAILED' ||
    vStatus === 'REVERSED' ||
    vStatus === 'REFUNDED' ||
    payment.status === 'REJECTED' ||
    payment.status === 'FAILED' ||
    payment.status === 'REVERSED';

  const statusBannerTitle = isVoidOrRejected
    ? `VOID / ${vStatus.replace(/_/g, ' ')}`
    : isVerified
      ? 'PAYMENT RECEIVED AND VERIFIED'
      : 'PAYMENT SUBMITTED – UNDER VERIFICATION. THIS IS NOT A VERIFIED PAYMENT RECEIPT.';

  const shopName = retailer?.shopName || payment.retailerName;
  const ownerName = retailer?.ownerName || '—';
  const shopPhone = retailer?.phone || '—';
  const villageName = payment.village || retailer?.village || '—';
  const companyTitle = companySettings.companyName || 'MONIKA INDUSTRIES';
  const companyAddress = 'Kewal Aashram ke samne, Mela Chowk, Sojat City';
  const txnReference =
    payment.upiTxnId ||
    payment.gatewayPaymentId ||
    payment.gatewayOrderId ||
    payment.chequeNumber ||
    payment.hardReceiptNumber ||
    '—';

  const shareSummaryText = [
    `*${companyTitle} — Payment Receipt*`,
    `Receipt No: ${payment.receiptNumber}`,
    payment.systemCollectionReceiptNumber ? `Collection Receipt: ${payment.systemCollectionReceiptNumber}` : '',
    payment.hardReceiptNumber ? `Hard Receipt: ${payment.hardReceiptNumber}` : '',
    `Date: ${fmtDateTime(payment.paymentDate || payment.timestamp)}`,
    `Shop: ${shopName} (${villageName})`,
    `Amount: ${fmtInr(payment.amount)} (${payment.mode})`,
    txnReference !== '—' ? `Ref/UTR: ${txnReference}` : '',
    payment.submittedFromAlternatePhone
      ? `Paid via Alternate Phone: ${payment.payerName || ''} ${payment.payerPhone || ''}`.trim()
      : '',
    `Status: ${isVerified ? 'VERIFIED RECEIPT' : isVoidOrRejected ? 'VOID / REJECTED' : 'UNDER VERIFICATION (Provisional)'}`,
  ]
    .filter(Boolean)
    .join('\n');

  const handleDownloadPdf = () => {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageW = 210;
    let y = 16;

    // Header band
    doc.setFillColor(20, 43, 59);
    doc.rect(12, 10, pageW - 24, 24, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(companyTitle.toUpperCase(), 18, 20);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(companyAddress, 18, 26);
    if (companySettings.gstNumber) {
      doc.text(`GSTIN: ${companySettings.gstNumber}  |  Ph: ${companySettings.adminPhone || ''}`, 18, 31);
    }

    y = 42;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('OFFICIAL PAYMENT RECEIPT', 14, y);
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'normal');
    doc.text(`Generated: ${fmtDateTime(new Date().toISOString())}`, pageW - 14, y, { align: 'right' });

    y += 6;
    // Status banner
    if (isVoidOrRejected) {
      doc.setFillColor(254, 226, 226);
      doc.setTextColor(153, 27, 27);
    } else if (isVerified) {
      doc.setFillColor(209, 250, 229);
      doc.setTextColor(6, 95, 70);
    } else {
      doc.setFillColor(254, 243, 199);
      doc.setTextColor(146, 64, 14);
    }
    doc.rect(14, y, pageW - 28, 11, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(statusBannerTitle, pageW / 2, y + 7, { align: 'center', maxWidth: pageW - 34 });

    y += 17;
    doc.setTextColor(15, 23, 42);

    const rows: Array<[string, string]> = [
      ['Primary Receipt Number', payment.receiptNumber || '—'],
      ['Collection Receipt (MI/SC)', payment.systemCollectionReceiptNumber || '—'],
      [
        'Receipt Source / Hard Copy',
        payment.receiptSourceType === 'HARD_COPY'
          ? `Hard Copy #${payment.hardReceiptNumber || '—'} (Book: ${payment.receiptBookNumber || '—'})`
          : 'System Generated',
      ],
      ['Payment Date & Time', fmtDateTime(payment.paymentDate || payment.timestamp)],
      ['Shopkeeper / Shop Name', `${shopName} (${ownerName})`],
      ['Village / Shop Mobile', `${villageName} · ${shopPhone}`],
      ['Collected / Submitted By', `${payment.collectedByRole} — ${payment.collectorName}`],
      ['Payment Mode', `${payment.mode}${payment.gatewayProvider ? ` via ${payment.gatewayProvider} (${payment.gatewayMode || 'TEST'})` : ''}`],
      ['UTR / Cheque / Txn Ref', txnReference],
      [
        'Alternate Phone Payer',
        payment.submittedFromAlternatePhone
          ? `${payment.payerName || 'Third Party'} (${payment.payerPhone || 'No number'})`
          : 'Registered Shopkeeper Phone',
      ],
      ['Payment Purpose', payment.paymentPurpose === 'INVOICE_WISE' ? 'Invoice-Wise Allocation' : 'Manual / On-Account'],
      ['Amount Paid', fmtCurrency(payment.amount)],
      [
        'Previous Outstanding Snapshot',
        payment.previousOutstandingSnapshot !== undefined ? fmtCurrency(payment.previousOutstandingSnapshot) : 'Pending Verification Snapshot',
      ],
      [
        'Remaining Balance Snapshot',
        payment.remainingOutstandingSnapshot !== undefined ? fmtCurrency(payment.remainingOutstandingSnapshot) : 'Pending Verification Snapshot',
      ],
      ['Verified / Actioned By', payment.verifiedByName ? `${payment.verifiedByName} (${fmtDateTime(payment.verifiedAt)})` : 'Awaiting Verification'],
    ];

    if (isVoidOrRejected && (payment.voidReason || payment.verificationRemarks || payment.reversedReason)) {
      rows.push(['Void / Rejection Reason', payment.voidReason || payment.verificationRemarks || payment.reversedReason || '—']);
    }

    doc.setDrawColor(226, 232, 240);
    rows.forEach(([label, value], idx) => {
      if (idx % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(14, y - 4, pageW - 28, 7.2, 'F');
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      doc.text(label, 17, y + 0.8);
      doc.setFont('helvetica', label === 'Amount Paid' ? 'bold' : 'normal');
      doc.text(String(value).slice(0, 75), 88, y + 0.8);
      y += 7.2;
    });

    if (payment.allocatedInvoices && payment.allocatedInvoices.length > 0) {
      y += 5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('Allocated Invoices / Bills', 14, y);
      y += 4;
      doc.setFillColor(241, 245, 249);
      doc.rect(14, y, pageW - 28, 7, 'F');
      doc.setFontSize(8.5);
      doc.text('Invoice / Order #', 17, y + 4.8);
      doc.text('Allocated Amount', pageW - 17, y + 4.8, { align: 'right' });
      y += 7;
      payment.allocatedInvoices.forEach((alloc) => {
        doc.setFont('helvetica', 'normal');
        doc.text(`${alloc.invoiceNumber}${alloc.orderNumber ? ` (${alloc.orderNumber})` : ''}`, 17, y + 4.5);
        doc.text(fmtCurrency(alloc.amount), pageW - 17, y + 4.5, { align: 'right' });
        doc.line(14, y + 6.5, pageW - 14, y + 6.5);
        y += 6.5;
      });
    }

    y += 10;
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Official Accounting & GST Billing Authority: BUSY Enterprises 21 · Monika Industries Sojat City',
      14,
      Math.min(y, 282)
    );

    doc.save(`${(payment.receiptNumber || 'receipt').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${companyTitle} Receipt ${payment.receiptNumber}`,
          text: shareSummaryText,
        });
        return;
      }
      await navigator.clipboard.writeText(shareSummaryText);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2500);
    } catch {
      try {
        await navigator.clipboard.writeText(shareSummaryText);
        setCopiedShare(true);
        setTimeout(() => setCopiedShare(false), 2500);
      } catch {
        // Ignore clipboard denial
      }
    }
  };

  const handleSaveReceiptEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError('');
    if (!nextReceiptNumber.trim() || !editReason.trim()) {
      setEditError('Please provide both the updated Receipt Number and an audit reason.');
      return;
    }
    setSavingEdit(true);
    const res = await editPaymentReceiptNumber(payment.id, nextReceiptNumber.trim(), editReason.trim());
    setSavingEdit(false);
    if (!res.success) {
      setEditError(res.error || 'Failed to update receipt number');
      return;
    }
    setEditingReceipt(false);
    setEditReason('');
    onReceiptUpdated?.();
  };

  const whatsappHref = `https://wa.me/${String(retailer?.whatsappNumber || retailer?.phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(shareSummaryText)}`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl w-full max-w-3xl max-h-[92vh] overflow-y-auto shadow-2xl mi-print-sheet">
        {/* Top Action Bar (Hidden in Print) */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)] mi-no-print sticky top-0 z-10">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#13A89E]" />
            <span className="text-sm font-bold text-[var(--erp-text)]">Payment Receipt · {payment.receiptNumber}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="px-3 py-1.5 rounded-lg bg-[#142B3B] hover:bg-[#203F52] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] hover:bg-[var(--erp-surface-2)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print A4
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] hover:bg-[var(--erp-surface-2)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedShare ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
              {copiedShare ? 'Copied' : 'Share'}
            </button>
            {retailer?.phone && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                WhatsApp
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-[var(--erp-surface)] text-[var(--erp-muted)] cursor-pointer"
              aria-label="Close receipt modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 Receipt Body */}
        <div className="p-5 sm:p-7 space-y-5">
          {/* Official Brand Header */}
          <div className="bg-[#142B3B] text-white rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white">{companyTitle.toUpperCase()}</h2>
              <p className="text-xs text-[#D5E1E8] mt-0.5">{companyAddress}</p>
              <p className="text-[11px] text-[#9EB3C0] mt-1">
                {companySettings.gstNumber ? `GSTIN: ${companySettings.gstNumber} · ` : ''}
                Ph: {companySettings.adminPhone || '—'} · BUSY Enterprises 21 Linked
              </p>
            </div>
            <div className="sm:text-right">
              <div className="text-[11px] text-[#E5B86B] font-semibold tracking-wide">PAYMENT RECEIPT</div>
              <div className="text-base font-mono font-bold text-white tabular-nums mt-0.5">{payment.receiptNumber}</div>
              {payment.systemCollectionReceiptNumber && payment.systemCollectionReceiptNumber !== payment.receiptNumber && (
                <div className="text-[11px] text-[#9EB3C0] font-mono mt-0.5">
                  Collection Ref: {payment.systemCollectionReceiptNumber}
                </div>
              )}
            </div>
          </div>

          {/* Mandatory Verification / Status Banner */}
          <div
            className={`rounded-xl px-4 py-3 border flex items-start gap-3 ${
              isVoidOrRejected
                ? 'bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
                : isVerified
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                  : 'bg-amber-50 border-amber-300 text-amber-950 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-200'
            }`}
          >
            {isVoidOrRejected ? (
              <Ban className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
            ) : isVerified ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-600" />
            ) : (
              <Clock className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
            )}
            <div className="text-xs leading-relaxed">
              <div className="font-bold">{statusBannerTitle}</div>
              {!isVerified && !isVoidOrRejected && (
                <div className="mt-0.5 opacity-90">
                  Note: Shopkeeper Current Outstanding decreases only after Biller/Admin verification
                  {payment.verificationDueAt ? ` (Verification SLA Due: ${fmtDateTime(payment.verificationDueAt)})` : ''}.
                </div>
              )}
              {isVoidOrRejected && (payment.voidReason || payment.verificationRemarks || payment.reversedReason) && (
                <div className="mt-0.5 font-medium">
                  Reason: {payment.voidReason || payment.verificationRemarks || payment.reversedReason}
                </div>
              )}
              {isVerified && payment.verifiedByName && (
                <div className="mt-0.5 opacity-90">
                  Verified by {payment.verifiedByName} on {fmtDateTime(payment.verifiedAt)}
                </div>
              )}
            </div>
          </div>

          {/* Key-Value Receipt Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border border-[var(--erp-border)] rounded-xl p-4 bg-[var(--erp-bg)]/40">
            <div className="space-y-2.5 text-xs">
              <div>
                <div className="text-[11px] text-[var(--erp-muted)]">Shopkeeper &amp; Village</div>
                <div className="font-bold text-sm text-[var(--erp-text)]">{shopName}</div>
                <div className="text-[var(--erp-muted)]">
                  {ownerName} · {villageName} · {shopPhone}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--erp-muted)]">Payment Date &amp; Time</div>
                <div className="font-semibold text-[var(--erp-text)] tabular-nums">
                  {fmtDateTime(payment.paymentDate || payment.timestamp)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--erp-muted)]">Collected / Submitted By</div>
                <div className="font-semibold text-[var(--erp-text)]">
                  {payment.collectorName} · {payment.collectedByRole}
                </div>
              </div>
              {payment.submittedFromAlternatePhone && (
                <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-800">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-200">
                    <Phone className="w-3.5 h-3.5" />
                    Paid Using Another Person&apos;s Phone
                  </div>
                  <div className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                    Payer: {payment.payerName || '—'} · Phone: {payment.payerPhone || '—'}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <div className="text-[11px] text-[var(--erp-muted)]">Amount Received / Submitted</div>
                <div className="text-2xl font-bold text-[#13A89E] tabular-nums">{fmtInr(payment.amount)}</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="text-[11px] text-[var(--erp-muted)]">Payment Mode</div>
                  <div className="font-semibold text-[var(--erp-text)]">
                    {payment.mode}
                    {payment.gatewayProvider ? ` (${payment.gatewayProvider})` : ''}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--erp-muted)]">Reference / UTR / Cheque</div>
                  <div className="font-mono font-semibold text-[var(--erp-text)] break-all">{txnReference}</div>
                </div>
              </div>
              {payment.receiptSourceType === 'HARD_COPY' && (
                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-[var(--erp-surface)]">
                  <div className="font-semibold text-[var(--erp-text)]">
                    Hard Copy Receipt #{payment.hardReceiptNumber || '—'}
                  </div>
                  <div className="text-[11px] text-[var(--erp-muted)]">
                    Receipt Book: {payment.receiptBookNumber || '—'}
                  </div>
                  {payment.duplicateHardReceiptWarning && (
                    <div className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold mt-1 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> Duplicate Hard Copy Number Flagged
                    </div>
                  )}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[var(--erp-border)]">
                <div>
                  <div className="text-[11px] text-[var(--erp-muted)]">Previous Outstanding</div>
                  <div className="font-semibold tabular-nums">
                    {payment.previousOutstandingSnapshot !== undefined ? fmtInr(payment.previousOutstandingSnapshot) : 'Pending'}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--erp-muted)]">Remaining Balance</div>
                  <div className="font-semibold tabular-nums">
                    {payment.remainingOutstandingSnapshot !== undefined ? fmtInr(payment.remainingOutstandingSnapshot) : 'Pending'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Invoice Allocation Table */}
          <div className="border border-[var(--erp-border)] rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 bg-[var(--erp-surface-2)] border-b border-[var(--erp-border)] flex items-center justify-between text-xs font-bold">
              <span>
                Invoice Allocation ({payment.paymentPurpose === 'INVOICE_WISE' ? 'Invoice-Wise' : 'Manual / On-Account'})
              </span>
              <span className="tabular-nums">{fmtInr(payment.amount)}</span>
            </div>
            {payment.allocatedInvoices && payment.allocatedInvoices.length > 0 ? (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[var(--erp-border)] text-[var(--erp-muted)]">
                    <th className="py-2 px-4 text-left">Invoice / Order Number</th>
                    <th className="py-2 px-4 text-right">Allocated Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {payment.allocatedInvoices.map((inv, idx) => (
                    <tr key={`${inv.invoiceNumber}-${idx}`} className="border-b border-[var(--erp-border)] last:border-b-0">
                      <td className="py-2 px-4 font-medium">
                        {inv.invoiceNumber}
                        {inv.orderNumber ? <span className="text-[var(--erp-muted)]"> · {inv.orderNumber}</span> : null}
                      </td>
                      <td className="py-2 px-4 text-right font-semibold tabular-nums">{fmtInr(inv.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="px-4 py-3 text-xs text-[var(--erp-muted)]">
                Recorded as Manual / On-Account against shopkeeper ledger
                {payment.invoiceNumber ? ` (Ref: ${payment.invoiceNumber})` : ''}.
              </div>
            )}
          </div>

          {payment.notes && (
            <div className="text-xs text-[var(--erp-muted)] border border-[var(--erp-border)] rounded-xl px-4 py-2.5">
              <span className="font-semibold text-[var(--erp-text)]">Notes: </span>
              {payment.notes}
            </div>
          )}

          {/* Admin Receipt Edit & Audit Trail */}
          {isAdmin && (
            <div className="border border-[var(--erp-border)] rounded-xl p-4 space-y-3 mi-no-print">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Edit3 className="w-3.5 h-3.5 text-[#13A89E]" />
                  Admin Sequential Receipt Correction (Audited)
                </div>
                <button
                  type="button"
                  onClick={() => setEditingReceipt((v) => !v)}
                  className="text-xs font-semibold text-[#13A89E] hover:underline cursor-pointer"
                >
                  {editingReceipt ? 'Cancel Edit' : 'Edit Receipt Number'}
                </button>
              </div>
              {editingReceipt && (
                <form onSubmit={handleSaveReceiptEdit} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={nextReceiptNumber}
                    onChange={(e) => setNextReceiptNumber(e.target.value)}
                    placeholder="e.g. MI/RCPT/2026-27/000012"
                    className="mi-input"
                  />
                  <input
                    type="text"
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    placeholder="Mandatory audit reason"
                    className="mi-input"
                  />
                  <button type="submit" disabled={savingEdit} className="mi-btn-primary px-3 py-2 text-xs">
                    {savingEdit ? 'Saving...' : 'Save Receipt #'}
                  </button>
                  {editError && <p className="sm:col-span-3 text-xs text-red-600 font-medium">{editError}</p>}
                </form>
              )}
              {payment.receiptEditHistory && payment.receiptEditHistory.length > 0 && (
                <div className="space-y-1 pt-2 border-t border-[var(--erp-border)]">
                  <div className="text-[11px] font-semibold text-[var(--erp-muted)] flex items-center gap-1">
                    <History className="w-3 h-3" /> Receipt Edit History
                  </div>
                  {payment.receiptEditHistory.map((h) => (
                    <div key={h.id} className="text-[11px] text-[var(--erp-muted)]">
                      {h.previousReceiptNumber} → <span className="font-mono font-semibold text-[var(--erp-text)]">{h.newReceiptNumber}</span> ·{' '}
                      {h.reason} · by {h.actorName} ({fmtDateTime(h.timestamp)})
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
