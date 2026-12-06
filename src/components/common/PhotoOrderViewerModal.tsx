import React, { useState } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Download,
  Printer,
  ChevronLeft,
  ChevronRight,
  Lock,
  FileImage,
} from 'lucide-react';
import { Order } from '../../types';

interface PhotoOrderViewerModalProps {
  order: Order;
  onClose: () => void;
  allowPrint?: boolean;
  allowDownload?: boolean;
}

export const PhotoOrderViewerModal: React.FC<PhotoOrderViewerModalProps> = ({
  order,
  onClose,
  allowPrint = true,
  allowDownload = true,
}) => {
  const pages = order.photoPages || [];
  const [pageIdx, setPageIdx] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);

  const currentPage = pages[pageIdx];

  const handlePrintSheet = () => {
    window.print();
  };

  const handleDownload = () => {
    if (!currentPage) return;
    const link = document.createElement('a');
    link.href = currentPage.imageDataUrl;
    link.download = `${order.orderNumber}-page-${currentPage.pageNumber}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 flex flex-col print:bg-white print:text-black">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-900 border-b border-slate-800 text-white print:hidden">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-semibold truncate">
            <FileImage className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="truncate">{order.orderNumber} · {order.retailerName}</span>
          </div>
          <p className="text-xs text-slate-300 mt-0.5 truncate">
            {order.village} · Salesman: {order.salesmanName} · {new Date(order.createdAt).toLocaleString('en-IN')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
            title="Zoom Out"
            className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono tabular-nums px-1.5">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
            title="Zoom In"
            className="min-h-[40px] min-w-[40px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            title="Rotate Preview"
            className="min-h-[40px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
          >
            <RotateCw className="w-4 h-4" /> Rotate
          </button>
          {allowDownload && currentPage && (
            <button
              type="button"
              onClick={handleDownload}
              className="min-h-[40px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4" /> Download
            </button>
          )}
          {allowPrint && (
            <button
              type="button"
              onClick={handlePrintSheet}
              className="min-h-[40px] px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" /> Print
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] px-3 rounded-lg bg-red-600/90 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1"
          >
            <X className="w-4 h-4" /> Close
          </button>
        </div>
      </div>

      {/* Order Context Strip */}
      <div className="px-4 py-2 bg-slate-900/70 border-b border-slate-800 text-xs text-slate-200 flex flex-wrap items-center justify-between gap-2 print:bg-white print:text-black print:border-b print:border-slate-300">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span><strong>Shop:</strong> {order.retailerName} ({order.retailerPhone})</span>
          <span><strong>Village:</strong> {order.village}</span>
          <span><strong>Salesman:</strong> {order.salesmanName}</span>
          {order.assignedPackerName && <span><strong>Packer:</strong> {order.assignedPackerName}</span>}
          {order.orderRemarks && <span><strong>Remarks:</strong> {order.orderRemarks}</span>}
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] text-amber-300 print:hidden">
          <Lock className="w-3.5 h-3.5" /> Original Handwritten Order Record (Locked against alteration)
        </span>
      </div>

      {/* Main Viewer Canvas */}
      <div className="flex-1 overflow-auto p-4 flex items-center justify-center print:overflow-visible print:block">
        {currentPage ? (
          <div className="flex flex-col items-center gap-3 print:hidden">
            <img
              src={currentPage.imageDataUrl}
              alt={`Order ${order.orderNumber} page ${currentPage.pageNumber}`}
              style={{
                transform: `scale(${zoom}) rotate(${rotation}deg)`,
                transformOrigin: 'center center',
              }}
              className="max-w-full max-h-[72vh] object-contain transition-transform duration-150 rounded-lg shadow-xl"
            />
            {currentPage.caption && (
              <p className="text-xs text-slate-300 bg-slate-900/80 px-3 py-1.5 rounded-lg">
                Page {currentPage.pageNumber} Note: {currentPage.caption}
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-400">No photo pages attached to this order.</p>
        )}

        {/* Print-only render of all pages cleanly */}
        <div className="hidden print:block space-y-6 p-4">
          {pages.map((pg) => (
            <div key={pg.id} className="break-after-page">
              <p className="text-xs font-semibold mb-2">
                {order.orderNumber} — Page {pg.pageNumber} of {pages.length} {pg.caption ? `(${pg.caption})` : ''}
              </p>
              <img src={pg.imageDataUrl} alt={`Print page ${pg.pageNumber}`} className="max-w-full object-contain" />
            </div>
          ))}
        </div>
      </div>

      {/* Multi-Page Thumbnails & Navigation */}
      {pages.length > 0 && (
        <div className="px-4 py-2.5 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-3 overflow-x-auto print:hidden">
          <button
            type="button"
            disabled={pageIdx === 0}
            onClick={() => {
              setPageIdx((i) => Math.max(0, i - 1));
              setZoom(1);
              setRotation(0);
            }}
            className="min-h-[40px] px-3 rounded-lg bg-slate-800 text-white text-xs font-medium disabled:opacity-40 inline-flex items-center gap-1 shrink-0"
          >
            <ChevronLeft className="w-4 h-4" /> Prev
          </button>

          <div className="flex items-center gap-2 overflow-x-auto py-0.5">
            {pages.map((pg, idx) => (
              <button
                key={pg.id}
                type="button"
                onClick={() => {
                  setPageIdx(idx);
                  setZoom(1);
                  setRotation(0);
                }}
                className={`min-h-[44px] px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-2 shrink-0 transition-colors ${
                  idx === pageIdx
                    ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <img
                  src={pg.imageDataUrl}
                  alt={`Thumb ${pg.pageNumber}`}
                  className="w-7 h-7 object-cover rounded"
                />
                <span className="tabular-nums">Pg {pg.pageNumber}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={pageIdx === pages.length - 1}
            onClick={() => {
              setPageIdx((i) => Math.min(pages.length - 1, i + 1));
              setZoom(1);
              setRotation(0);
            }}
            className="min-h-[40px] px-3 rounded-lg bg-slate-800 text-white text-xs font-medium disabled:opacity-40 inline-flex items-center gap-1 shrink-0"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
