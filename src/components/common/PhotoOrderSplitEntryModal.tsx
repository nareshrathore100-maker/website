import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Download,
  Printer,
  Search,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FileImage,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Order, Product } from '../../types';

interface PhotoOrderSplitEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order;
  mode: 'PACKER' | 'BILLER';
}

interface DraftRow {
  productId: string;
  productName: string;
  company?: string;
  unit: string;
  casePack: number;
  cartons: number;
  pieces: number;
  packedQuantity: number;
  shortQuantity: number;
  extraQuantity: number;
  damagedQuantity: number;
  packingNote: string;
}

export const PhotoOrderSplitEntryModal: React.FC<PhotoOrderSplitEntryModalProps> = ({
  isOpen,
  onClose,
  order,
  mode,
}) => {
  const { products, savePhotoOrderItems } = useApp();
  const [pageIdx, setPageIdx] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [packerRemarks, setPackerRemarks] = useState('');
  const [editReason, setEditReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const pages = order.photoPages || [];
  const activePage = pages[pageIdx] || pages[0];
  const wasEnteredByPacker = mode === 'BILLER' && order.itemsEnteredByRole === 'PACKER' && (order.items?.length || 0) > 0;

  useEffect(() => {
    if (!isOpen) return;
    setPageIdx(0);
    setZoom(1);
    setRotation(0);
    setSearchQuery('');
    setPackerRemarks(order.packerRemarks || order.packingNotes || '');
    setEditReason('');
    setErrorMsg('');
    setRows(
      (order.items || []).map((it) => ({
        productId: it.productId,
        productName: it.productName,
        company: it.company,
        unit: it.unit,
        casePack: it.casePack || 1,
        cartons: it.cartons ?? 0,
        pieces: it.pieces ?? (it.cartons ? 0 : it.quantity),
        packedQuantity: it.packedQuantity ?? it.quantity,
        shortQuantity: it.shortQuantity ?? 0,
        extraQuantity: it.extraQuantity ?? 0,
        damagedQuantity: it.damagedQuantity ?? it.damageQuantity ?? 0,
        packingNote: it.packingNote || it.packerNotes || '',
      }))
    );
  }, [isOpen, order]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => !p.isArchived && p.isActive !== false)
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.hindiName || '').toLowerCase().includes(q) ||
          (p.company || '').toLowerCase().includes(q) ||
          (p.productCode || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 24);
  }, [products, searchQuery]);

  if (!isOpen) return null;

  const addProductRow = (prod: Product) => {
    setRows((prev) => {
      const existingIdx = prev.findIndex((r) => r.productId === prod.id);
      if (existingIdx >= 0) {
        return prev.map((r, i) =>
          i === existingIdx
            ? {
                ...r,
                cartons: r.cartons + 1,
                packedQuantity: (r.cartons + 1) * r.casePack + r.pieces,
              }
            : r
        );
      }
      const initialQty = prod.casePack || 1;
      return [
        ...prev,
        {
          productId: prod.id,
          productName: prod.name,
          company: prod.company,
          unit: prod.unit,
          casePack: prod.casePack || 1,
          cartons: 1,
          pieces: 0,
          packedQuantity: initialQty,
          shortQuantity: 0,
          extraQuantity: 0,
          damagedQuantity: 0,
          packingNote: '',
        },
      ];
    });
  };

  const updateRow = (idx: number, patch: Partial<DraftRow>) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const next = { ...r, ...patch };
        const calcTotal = next.cartons * next.casePack + next.pieces;
        if (patch.cartons !== undefined || patch.pieces !== undefined) {
          next.packedQuantity = Math.max(0, calcTotal - next.shortQuantity);
        }
        return next;
      })
    );
  };

  const removeRow = (idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handlePrintPhoto = () => {
    if (!activePage?.imageDataUrl) return;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(`
        <html><head><title>Order ${order.orderNumber} Photo</title></head>
        <body style="margin:0;padding:16px;font-family:sans-serif;">
          <h3 style="margin:0 0 8px;">Monika Industries — Photo Order ${order.orderNumber}</h3>
          <p style="margin:0 0 12px;font-size:12px;">Shopkeeper: ${order.retailerName} | Village: ${order.village} | Salesman: ${order.salesmanName}</p>
          <img src="${activePage.imageDataUrl}" style="max-width:100%;height:auto;border:1px solid #ddd;" />
        </body></html>
      `);
      doc.close();
      setTimeout(() => {
        iframe.contentWindow?.print();
        setTimeout(() => iframe.remove(), 1000);
      }, 250);
    }
  };

  const handleSave = async () => {
    if (rows.length === 0) {
      setErrorMsg('Select at least one product from Product Master to save.');
      return;
    }
    if (wasEnteredByPacker && !editReason.trim()) {
      setErrorMsg('Packer already recorded items. Please enter an audit reason before modifying them.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    const resp = await savePhotoOrderItems(order.id, {
      items: rows.map((r) => ({
        productId: r.productId,
        cartons: r.cartons,
        pieces: r.pieces,
        quantity: r.cartons * r.casePack + r.pieces,
        packedQuantity: r.packedQuantity,
        shortQuantity: r.shortQuantity,
        extraQuantity: r.extraQuantity,
        damagedQuantity: r.damagedQuantity,
        packingNote: r.packingNote,
      })),
      packerRemarks: mode === 'PACKER' ? packerRemarks : undefined,
      reason: editReason.trim() || undefined,
      requireReasonOnEdit: wasEnteredByPacker,
    });
    setSaving(false);
    if (!resp.success) {
      setErrorMsg(resp.error || 'Failed to save photo order items');
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-2 sm:p-4">
      <div className="w-full max-w-7xl h-[94vh] rounded-2xl bg-white dark:bg-[#0F1F2D] border border-[#E4E8E7] dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#142B3B] text-white border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-semibold">
                Photo Order Split Workspace — {order.orderNumber}
              </h3>
              <span className="text-xs text-[#E5B86B] font-medium">
                {mode === 'PACKER' ? 'Packer Mode (No Prices)' : 'Biller Mode'}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              {order.retailerName} · {order.village} · Booked by {order.salesmanName} · Manual Product Selection (No AI/OCR)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Split Content */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 min-h-0 overflow-hidden">
          {/* LEFT: Handwritten Photo Viewer */}
          <div className="flex flex-col border-b lg:border-b-0 lg:border-r border-[#E4E8E7] dark:border-slate-700 bg-[#F5F4EF] dark:bg-slate-900/60 min-h-[260px] lg:min-h-0">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-white dark:bg-[#102230] border-b border-[#E4E8E7] dark:border-slate-700">
              <div className="flex items-center gap-1.5">
                <FileImage className="w-4 h-4 text-[#13A89E]" />
                <span className="text-xs font-semibold text-[#142B3B] dark:text-slate-100">
                  Handwritten Page {pages.length > 0 ? pageIdx + 1 : 0} of {pages.length}
                </span>
                {pages.length > 1 && (
                  <div className="flex items-center gap-1 ml-2">
                    <button
                      type="button"
                      disabled={pageIdx <= 0}
                      onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
                      className="min-w-[32px] min-h-[32px] rounded-lg border border-[#E4E8E7] dark:border-slate-700 flex items-center justify-center disabled:opacity-40"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={pageIdx >= pages.length - 1}
                      onClick={() => setPageIdx((i) => Math.min(pages.length - 1, i + 1))}
                      className="min-w-[32px] min-h-[32px] rounded-lg border border-[#E4E8E7] dark:border-slate-700 flex items-center justify-center disabled:opacity-40"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.2).toFixed(2))))}
                  className="min-h-[34px] px-2 rounded-lg border border-[#E4E8E7] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  title="Zoom out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-mono tabular-nums text-[#24323A] dark:text-slate-200 px-1">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.2).toFixed(2))))}
                  className="min-h-[34px] px-2 rounded-lg border border-[#E4E8E7] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  title="Zoom in"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="min-h-[34px] px-2 rounded-lg border border-[#E4E8E7] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  title="Rotate 90°"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
                {activePage?.imageDataUrl && (
                  <>
                    <a
                      href={activePage.imageDataUrl}
                      download={`${order.orderNumber}-page-${pageIdx + 1}.jpg`}
                      className="min-h-[34px] px-2 rounded-lg border border-[#E4E8E7] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs flex items-center"
                      title="Download original photo"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={handlePrintPhoto}
                      className="min-h-[34px] px-2 rounded-lg border border-[#E4E8E7] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      title="Print photo"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 flex items-center justify-center">
              {activePage?.imageDataUrl ? (
                <img
                  src={activePage.imageDataUrl}
                  alt={`Handwritten order ${order.orderNumber} page ${pageIdx + 1}`}
                  referrerPolicy="no-referrer"
                  style={{
                    transform: `scale(${zoom}) rotate(${rotation}deg)`,
                    transformOrigin: 'center center',
                    transition: 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                  className="max-w-full max-h-[540px] object-contain rounded-lg shadow border border-slate-300 dark:border-slate-700 bg-white"
                />
              ) : (
                <div className="text-center text-sm text-[#74828A] dark:text-slate-400">
                  No photo attachment found on this order.
                </div>
              )}
            </div>

            {order.orderRemarks && (
              <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/30 border-t border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                <span className="font-semibold">Salesman Remarks:</span> {order.orderRemarks}
              </div>
            )}
          </div>

          {/* RIGHT: Manual Product Selection Form */}
          <div className="flex flex-col min-h-0 overflow-hidden bg-white dark:bg-[#0F1F2D]">
            <div className="p-4 border-b border-[#E4E8E7] dark:border-slate-700 space-y-2.5">
              {wasEnteredByPacker && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      Packer-Entered Items Ready ({order.itemsEnteredByName || order.packerName})
                    </p>
                    <p className="text-[11px] opacity-90">
                      Review below without re-entering. To edit quantities, enter a modification reason below.
                    </p>
                  </div>
                </div>
              )}

              <div className="relative">
                <Search className="w-4 h-4 text-[#74828A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Product Master (Name, Brand, SKU)..."
                  className="w-full min-h-[42px] pl-10 pr-4 rounded-xl border border-[#E4E8E7] dark:border-slate-700 bg-[#F5F4EF] dark:bg-slate-800 text-sm text-[#24323A] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#13A89E]"
                />
              </div>

              {/* Quick Product Picker Chips */}
              <div className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                {filteredProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addProductRow(p)}
                    className="min-h-[40px] flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border border-[#E4E8E7] dark:border-slate-700 hover:border-[#13A89E] bg-[#F5F4EF]/70 dark:bg-slate-800/80 text-left transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#142B3B] dark:text-slate-100 truncate">
                        {p.name}
                      </p>
                      <p className="text-[11px] text-[#74828A] dark:text-slate-400 truncate">
                        {p.company || p.brand} · 1 Ctn = {p.casePack} {p.unit}
                      </p>
                    </div>
                    <Plus className="w-4 h-4 text-[#13A89E] shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            {/* Selected Items Entry Table */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {errorMsg && (
                <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {rows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E4E8E7] dark:border-slate-700 py-10 px-4 text-center text-xs text-[#74828A] dark:text-slate-400">
                  Click products above while reading the handwritten order photo on the left.
                </div>
              ) : (
                rows.map((row, idx) => (
                  <div
                    key={row.productId}
                    className="rounded-xl border border-[#E4E8E7] dark:border-slate-700 bg-[#F5F4EF]/50 dark:bg-slate-800/40 p-3 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#142B3B] dark:text-slate-100">
                          {row.productName}
                        </p>
                        <p className="text-[11px] text-[#74828A] dark:text-slate-400">
                          {row.company} · Pack: {row.casePack} {row.unit} · Total Qty:{' '}
                          <span className="font-mono tabular-nums font-semibold text-[#142B3B] dark:text-white">
                            {row.cartons * row.casePack + row.pieces}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeRow(idx)}
                        className="min-w-[34px] min-h-[34px] rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                      <div>
                        <label className="block text-[10px] font-semibold text-[#74828A] dark:text-slate-400 mb-1">
                          Cartons
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={row.cartons}
                          onChange={(e) => updateRow(idx, { cartons: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#E4E8E7] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-[#74828A] dark:text-slate-400 mb-1">
                          Loose Pcs
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={row.pieces}
                          onChange={(e) => updateRow(idx, { pieces: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#E4E8E7] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-[#74828A] dark:text-slate-400 mb-1">
                          Packed Qty
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={row.packedQuantity}
                          onChange={(e) => updateRow(idx, { packedQuantity: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#E4E8E7] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-[#74828A] dark:text-slate-400 mb-1">
                          Short
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={row.shortQuantity}
                          onChange={(e) => updateRow(idx, { shortQuantity: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#E4E8E7] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-[#74828A] dark:text-slate-400 mb-1">
                          Extra
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={row.extraQuantity}
                          onChange={(e) => updateRow(idx, { extraQuantity: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#E4E8E7] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-[#74828A] dark:text-slate-400 mb-1">
                          Damaged
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={row.damagedQuantity}
                          onChange={(e) => updateRow(idx, { damagedQuantity: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#E4E8E7] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono tabular-nums"
                        />
                      </div>
                    </div>

                    <input
                      type="text"
                      value={row.packingNote}
                      onChange={(e) => updateRow(idx, { packingNote: e.target.value })}
                      placeholder="Item note (shortage/extra/substitute remark)..."
                      className="w-full min-h-[34px] px-3 rounded-lg border border-[#E4E8E7] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                ))
              )}

              {mode === 'PACKER' && (
                <div>
                  <label className="block text-xs font-semibold text-[#142B3B] dark:text-slate-200 mb-1">
                    Packing Remarks
                  </label>
                  <input
                    type="text"
                    value={packerRemarks}
                    onChange={(e) => setPackerRemarks(e.target.value)}
                    placeholder="Overall packing remarks..."
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[#E4E8E7] dark:border-slate-700 bg-[#F5F4EF] dark:bg-slate-800 text-xs"
                  />
                </div>
              )}

              {wasEnteredByPacker && (
                <div>
                  <label className="block text-xs font-semibold text-[#142B3B] dark:text-slate-200 mb-1">
                    Reason for Editing Packer-Entered Items *
                  </label>
                  <input
                    type="text"
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    placeholder="e.g. Verified against original photo / shortage adjusted..."
                    className="w-full min-h-[40px] px-3 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-slate-800 text-xs"
                  />
                </div>
              )}
            </div>

            <div className="px-4 py-3.5 bg-[#F5F4EF] dark:bg-slate-900 border-t border-[#E4E8E7] dark:border-slate-700 flex items-center justify-between gap-3">
              <span className="text-xs text-[#74828A] dark:text-slate-400">
                Selected Items: <strong className="font-mono tabular-nums text-[#142B3B] dark:text-white">{rows.length}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[42px] px-4 rounded-xl border border-[#E4E8E7] dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-[#24323A] dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving || rows.length === 0}
                  onClick={handleSave}
                  className="min-h-[42px] px-5 rounded-xl bg-[#13A89E] hover:bg-[#0f8c84] disabled:opacity-50 text-white text-xs font-semibold"
                >
                  {saving ? 'Saving...' : 'Save Items to Order'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
