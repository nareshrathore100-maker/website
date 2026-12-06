import React, { useEffect, useState } from 'react';
import { X, Printer, Download, ShieldCheck, FileText, Share2, Eye, Paperclip, Camera } from 'lucide-react';
import { Order } from '../../types';
import { useApp } from '../../context/AppContext';
import { PhotoOrderViewerModal } from './PhotoOrderViewerModal';
import { getProductFlags } from '../../utils/productVisibility';

interface InvoiceViewModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
}

export const InvoiceViewModal: React.FC<InvoiceViewModalProps> = ({ order, isOpen, onClose }) => {
  const { currentUser, companySettings, effectiveProductVisibility } = useApp();
  const [downloading, setDownloading] = useState(false);
  const [activeTab, setActiveTab] = useState<'SUMMARY' | 'PDF'>('SUMMARY');
  const [hasUploadedPdf, setHasUploadedPdf] = useState(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [viewingPhotos, setViewingPhotos] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    if (!isOpen || !order) {
      setPdfBlobUrl(null);
      setHasUploadedPdf(false);
      setActiveTab('SUMMARY');
      return;
    }

    const token = localStorage.getItem('vyapar_token');
    const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

    void (async () => {
      try {
        const metaResp = await fetch(`/api/invoices/${order.id}/pdf/meta`, {
          headers,
          credentials: 'include',
        });
        if (!metaResp.ok || cancelled) return;
        const meta = await metaResp.json();
        if (!cancelled) setHasUploadedPdf(Boolean(meta.hasUploadedPdf));

        setLoadingPdf(true);
        const pdfResp = await fetch(`/api/invoices/${order.id}/pdf`, {
          headers,
          credentials: 'include',
        });
        if (!pdfResp.ok || cancelled) return;
        const blob = await pdfResp.blob();
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setPdfBlobUrl(objectUrl);
          if (meta.hasUploadedPdf) {
            setActiveTab('PDF');
          }
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      } catch {
        // fallback cleanly to SUMMARY view
      } finally {
        if (!cancelled) setLoadingPdf(false);
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [isOpen, order?.id]);

  if (!isOpen || !order) return null;

  const isShopkeeper = currentUser.role === 'RETAILER';
  const showPackageCount =
    !isShopkeeper || companySettings.rolePermissions?.retailerShowPackageCount !== false;
  const invoiceNo =
    order.busyInvoiceNumber || 'PENDING BUSY BILL';
  const invoiceDate = order.busyInvoiceDate || order.busyBilledDate || order.createdAt.split('T')[0];
  const isDeliveredStatus = order.status === 'DELIVERED' || order.status === 'PARTIALLY_DELIVERED';
  const showBusyAmountRef = getProductFlags(effectiveProductVisibility).showBusyInvoiceAmountRef;
  const busyRefAmount = showBusyAmountRef ? order.busyInvoiceAmount : undefined;

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const token = localStorage.getItem('vyapar_token');
      const resp = await fetch(`/api/invoices/${order.id}/pdf`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!resp.ok) throw new Error('PDF fetch failed');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoiceNo}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  const whatsappSummary = encodeURIComponent(
    `${companySettings.companyName}\nBUSY Invoice Ref: ${invoiceNo}\nOrder: ${order.orderNumber}\nShop: ${order.retailerName}${
      busyRefAmount ? `\nBUSY Invoice Ref Amount: ₹${busyRefAmount.toLocaleString('en-IN')}` : ''
    }\nDelivery Date: ${order.expectedDeliveryDate || 'Scheduled'}`
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-3xl my-8 rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 bg-slate-900 text-white print:hidden">
          <div className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-amber-400" />
            <span className="text-sm font-bold">
              BUSY Enterprises 21 Reference · {invoiceNo}
            </span>
            {hasUploadedPdf && (
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                Original BUSY PDF Attached
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('SUMMARY')}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                activeTab === 'SUMMARY' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              Reference Sheet
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('PDF')}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer ${
                activeTab === 'PDF' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              <Eye className="w-3.5 h-3.5" /> Original BUSY PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="rounded-lg bg-blue-700 hover:bg-blue-600 px-3 py-1.5 text-xs font-bold text-white flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{downloading ? 'Loading...' : 'Download PDF'}</span>
            </button>
            <a
              href={`https://wa.me/?text=${whatsappSummary}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg bg-emerald-700 hover:bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white flex items-center gap-1.5 transition"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg bg-slate-700 hover:bg-slate-600 px-3 py-1.5 text-xs font-semibold text-white flex items-center gap-1.5 transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {activeTab === 'PDF' ? (
          <div className="p-4 bg-slate-100 space-y-3 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 bg-white px-3 py-2 rounded-xl border border-slate-200">
              <div>
                <strong>BUSY Invoice No:</strong> {invoiceNo} · <strong>Dated:</strong> {invoiceDate} ·{' '}
                {busyRefAmount ? (
                  <>
                    <strong>BUSY Ref Amount:</strong> ₹{busyRefAmount.toLocaleString('en-IN')}{' '}
                    <span className="text-[10px] text-slate-500">(Reference Only)</span> ·{' '}
                  </>
                ) : null}
                <strong>Order:</strong> {order.orderNumber}
              </div>
              <div>
                <strong>Exp Delivery:</strong> {order.expectedDeliveryDate || 'Scheduled'}
                {isDeliveredStatus && order.deliveredAt && (
                  <span className="ml-2 text-emerald-700 font-bold">
                    · Delivered: {new Date(order.deliveredAt).toLocaleString('en-IN')}
                  </span>
                )}
              </div>
            </div>
            {loadingPdf ? (
              <div className="h-[520px] flex items-center justify-center bg-white rounded-xl border border-slate-200 text-xs text-slate-500">
                Loading BUSY Enterprises 21 Invoice PDF...
              </div>
            ) : pdfBlobUrl ? (
              <iframe
                src={pdfBlobUrl}
                title={`BUSY Invoice ${invoiceNo}`}
                className="w-full h-[520px] rounded-xl border border-slate-300 bg-white"
              />
            ) : (
              <div className="p-8 text-center bg-white rounded-xl border border-slate-200 text-xs text-slate-600">
                PDF preview unavailable on this device — tap <strong>Download PDF</strong> above to open directly.
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 sm:p-8 bg-white text-slate-900 text-xs">
            <div className="border-b-2 border-slate-900 pb-4 mb-4 flex flex-col sm:flex-row justify-between gap-4">
              <div>
                <h1 className="text-lg font-bold tracking-tight text-slate-900 uppercase">
                  {companySettings.companyName}
                </h1>
                <p className="text-xs text-slate-600">{companySettings.tagline}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {companySettings.address}, {companySettings.cityStatePin}
                </p>
                <p className="text-[11px] text-slate-700 font-semibold mt-1">
                  GSTIN: <span className="font-mono">{companySettings.gstNumber}</span> | FSSAI:{' '}
                  {companySettings.fssaiNumber || '12721004000189'}
                </p>
              </div>
              <div className="sm:text-right">
                <div className="flex sm:justify-end items-center gap-1.5 mb-1.5">
                  <span className="inline-block px-2.5 py-1 bg-slate-900 text-white font-bold text-[11px] uppercase tracking-wider rounded">
                    BUSY 21 BILL REFERENCE
                  </span>
                  {order.invoiceStatus && order.invoiceStatus !== 'GENERATED' && (
                    <span
                      className={`inline-block px-2 py-1 rounded font-bold text-[10px] uppercase ${
                        order.invoiceStatus === 'AMENDED'
                          ? 'bg-indigo-100 text-indigo-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {order.invoiceStatus.replace(/_/g, ' ')}
                    </span>
                  )}
                </div>
                <p className="font-bold text-slate-900 text-sm">BUSY Invoice No: {invoiceNo}</p>
                <p className="text-slate-600">Invoice Date: {invoiceDate}</p>
                <p className="text-slate-500 text-[11px]">Order Ref: {order.orderNumber}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border border-slate-200 rounded-xl p-3.5 mb-4 bg-slate-50">
              <div>
                <p className="font-bold uppercase tracking-wider text-[10px] text-slate-500 mb-1">
                  Billed To (खरीदार):
                </p>
                <p className="font-bold text-sm text-slate-900">{order.retailerName}</p>
                <p className="text-slate-600">Village / Route: {order.village}</p>
                <p className="text-slate-600">Mobile: {order.retailerPhone}</p>
              </div>
              <div className="sm:border-l sm:border-slate-200 sm:pl-4 space-y-1">
                <p className="font-bold uppercase tracking-wider text-[10px] text-slate-500">
                  Dispatch &amp; Packing Summary:
                </p>
                <p>
                  <span className="font-semibold">Delivery Agent:</span>{' '}
                  {order.deliveryBoyName || 'Pending Dispatch'}
                </p>
                {order.packerName && showPackageCount && (
                  <p>
                    <span className="font-semibold">Packing Nag:</span>{' '}
                    {order.totalNagCount || order.packedBoxesCount || 1} Nag (Carton:{' '}
                    {order.packedBoxesCount || 0}, Theli: {order.packedTheliCount || 0}, Katta:{' '}
                    {order.packedKattaCount || 0}
                    {order.otherPackageCount ? `, Other: ${order.otherPackageCount}` : ''})
                  </p>
                )}
                <p>
                  <span className="font-semibold">Expected Delivery:</span>{' '}
                  {order.expectedDeliveryDate || 'Scheduled'}
                </p>
                {isDeliveredStatus && order.deliveredAt && (
                  <p className="text-emerald-700 font-semibold">
                    <span>Actual Delivery Time:</span>{' '}
                    {new Date(order.deliveredAt).toLocaleString('en-IN')}
                  </p>
                )}
              </div>
            </div>

            {order.orderMode === 'PHOTO' ? (
              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-amber-950 flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-amber-700" />
                    <span>Handwritten Photo Order ({order.photoPages?.length || 0} Pages)</span>
                  </p>
                  <p className="text-[11px] text-amber-900 mt-0.5">
                    आधिकारिक GST बिल व दरें संलग्न मूल BUSY Enterprises 21 PDF चालान में देखें।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingPhotos(true)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold cursor-pointer"
                >
                  Open Photo Pages
                </button>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden mb-4">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 text-[11px] font-bold border-b border-slate-200">
                      <th className="py-2 px-3 w-8">#</th>
                      <th className="py-2 px-3">Product Description</th>
                      <th className="py-2 px-3 text-center">Packing</th>
                      <th className="py-2 px-3 text-right">Ordered Qty</th>
                      <th className="py-2 px-3 text-right">Packed / Dispatch Qty</th>
                      <th className="py-2 px-3 text-right">Free</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {order.items.map((item, idx) => {
                      const billedQty =
                        item.packedQuantity !== undefined ? item.packedQuantity : item.quantity;
                      const isZero = billedQty === 0;
                      return (
                        <tr key={idx} className={isZero ? 'bg-rose-50/70 text-slate-400' : ''}>
                          <td className="py-2 px-3 text-slate-500">{idx + 1}</td>
                          <td className="py-2 px-3 font-semibold text-slate-800">
                            <span className={isZero ? 'line-through text-rose-700' : ''}>
                              {item.productName}
                            </span>
                            {isZero && (
                              <span className="block text-[10px] text-rose-600 font-bold">
                                Out of stock during packing
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center text-slate-600">
                            {item.cartons ? `${item.cartons} Ctn + ` : ''}
                            {item.pieces ?? billedQty} {item.unit}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">{item.quantity}</td>
                          <td className="py-2 px-3 text-right font-bold font-mono tabular-nums">{billedQty}</td>
                          <td className="py-2 px-3 text-right font-bold font-mono text-emerald-700 tabular-nums">
                            {item.freeQuantity || 0}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <ShieldCheck className="w-4 h-4 text-blue-800" />
                  <span>BUSY Enterprises 21 Billing &amp; Payment Details</span>
                </div>
                {order.paymentTerms && (
                  <p className="text-[11px] font-bold text-slate-800">
                    Payment Instructions: {order.paymentTerms}
                  </p>
                )}
                {(order.busyBillingRemarks || order.billRemarks) && (
                  <p className="text-[11px] text-slate-700">
                    <span className="font-semibold">Billing Remarks:</span>{' '}
                    {order.busyBillingRemarks || order.billRemarks}
                  </p>
                )}
                {order.busySupportingDocUrl && (
                  <p className="text-[11px] pt-1">
                    <a
                      href={order.busySupportingDocUrl}
                      download={order.busySupportingDocName || `Supporting-${invoiceNo}`}
                      className="inline-flex items-center gap-1 text-indigo-700 font-bold hover:underline"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>Download Supporting Document ({order.busySupportingDocName || 'Attachment'})</span>
                    </a>
                  </p>
                )}
                <p className="text-[11px] text-slate-600">
                  UPI ID: {companySettings.upiId || 'monikaindustries@sbi'}
                </p>
                <p className="text-[11px] text-slate-600">
                  Bank: {companySettings.bankName} | A/C: {companySettings.bankAccountNumber} | IFSC:{' '}
                  {companySettings.bankIfsc}
                </p>
              </div>

              <div className="border border-slate-200 rounded-xl p-3 space-y-2 bg-slate-50">
                <div className="font-bold text-slate-900">Official Tax Billing Source</div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  सभी GST दरें, छूट व कर गणना आधिकारिक रूप से <strong>BUSY Enterprises 21</strong> में तैयार की गई हैं। सटीक दर व बिल राशि के लिए संलग्न मूल BUSY PDF चालान देखें।
                </p>
                {busyRefAmount !== undefined && busyRefAmount > 0 && (
                  <div className="border-t border-slate-300 pt-2 flex justify-between items-baseline text-sm font-bold text-slate-900 font-mono tabular-nums">
                    <span className="font-sans text-xs">
                      BUSY Invoice Amount{' '}
                      <span className="text-[10px] font-normal text-slate-500">(Reference Only)</span>:
                    </span>
                    <span className="text-blue-900">₹{busyRefAmount.toLocaleString('en-IN')}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {viewingPhotos && (
        <PhotoOrderViewerModal
          order={order}
          onClose={() => setViewingPhotos(false)}
        />
      )}
    </div>
  );
};
