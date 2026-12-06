import React, { useRef, useState } from 'react';
import {
  Camera,
  ImagePlus,
  RotateCw,
  Crop,
  ZoomIn,
  ZoomOut,
  Trash2,
  Check,
  X,
  FileImage,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { PhotoOrderPage } from '../../types';

interface HandwrittenPhotoOrderCaptureProps {
  pages: PhotoOrderPage[];
  onChange: (pages: PhotoOrderPage[]) => void;
  remarks: string;
  onRemarksChange: (val: string) => void;
  disabled?: boolean;
}

function readAndCompressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const maxDim = 1800;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > maxDim || h > maxDim) {
          const scale = maxDim / Math.max(w, h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => reject(new Error('Could not decode selected image.'));
      img.src = src;
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function transformDataUrl(
  dataUrl: string,
  rotateDeg: number,
  cropPct?: { top: number; right: number; bottom: number; left: number }
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;

      const leftPx = cropPct ? Math.round((cropPct.left / 100) * w) : 0;
      const topPx = cropPct ? Math.round((cropPct.top / 100) * h) : 0;
      const rightPx = cropPct ? Math.round((cropPct.right / 100) * w) : 0;
      const bottomPx = cropPct ? Math.round((cropPct.bottom / 100) * h) : 0;
      const cw = Math.max(40, w - leftPx - rightPx);
      const ch = Math.max(40, h - topPx - bottomPx);

      const normRot = ((rotateDeg % 360) + 360) % 360;
      const swap = normRot === 90 || normRot === 270;
      const canvas = document.createElement('canvas');
      canvas.width = swap ? ch : cw;
      canvas.height = swap ? cw : ch;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((normRot * Math.PI) / 180);
      ctx.drawImage(img, leftPx, topPx, cw, ch, -cw / 2, -ch / 2, cw, ch);
      resolve(canvas.toDataURL('image/jpeg', 0.9));
    };
    img.onerror = () => reject(new Error('Failed to edit image'));
    img.src = dataUrl;
  });
}

export const HandwrittenPhotoOrderCapture: React.FC<HandwrittenPhotoOrderCaptureProps> = ({
  pages,
  onChange,
  remarks,
  onRemarksChange,
  disabled,
}) => {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [cropMode, setCropMode] = useState(false);
  const [cropInsets, setCropInsets] = useState({ top: 4, right: 4, bottom: 4, left: 4 });
  const [zoomPageIdx, setZoomPageIdx] = useState<number | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1.25);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || disabled) return;
    setBusyMsg('Processing photo...');
    try {
      const additions: PhotoOrderPage[] = [];
      for (let i = 0; i < fileList.length; i++) {
        const f = fileList[i];
        if (!f.type.startsWith('image/')) continue;
        const dataUrl = await readAndCompressImageFile(f);
        additions.push({
          id: `pg-${Date.now()}-${Math.floor(Math.random() * 10000)}-${i}`,
          pageNumber: pages.length + additions.length + 1,
          imageDataUrl: dataUrl,
          capturedAt: new Date().toISOString(),
        });
      }
      if (additions.length > 0) {
        const merged = [...pages, ...additions].map((p, idx) => ({ ...p, pageNumber: idx + 1 }));
        onChange(merged);
      }
    } finally {
      setBusyMsg(null);
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const handleRotatePage = async (pageId: string) => {
    const pg = pages.find((p) => p.id === pageId);
    if (!pg) return;
    setBusyMsg('Rotating...');
    try {
      const nextUrl = await transformDataUrl(pg.imageDataUrl, 90);
      onChange(pages.map((p) => (p.id === pageId ? { ...p, imageDataUrl: nextUrl } : p)));
    } finally {
      setBusyMsg(null);
    }
  };

  const handleApplyCrop = async () => {
    if (!editingPageId) return;
    const pg = pages.find((p) => p.id === editingPageId);
    if (!pg) return;
    setBusyMsg('Cropping...');
    try {
      const nextUrl = await transformDataUrl(pg.imageDataUrl, 0, cropInsets);
      onChange(pages.map((p) => (p.id === editingPageId ? { ...p, imageDataUrl: nextUrl } : p)));
      setEditingPageId(null);
      setCropMode(false);
    } finally {
      setBusyMsg(null);
    }
  };

  const handleDeletePage = (pageId: string) => {
    const next = pages
      .filter((p) => p.id !== pageId)
      .map((p, idx) => ({ ...p, pageNumber: idx + 1 }));
    onChange(next);
    if (editingPageId === pageId) {
      setEditingPageId(null);
      setCropMode(false);
    }
  };

  const editingPage = editingPageId ? pages.find((p) => p.id === editingPageId) : undefined;
  const zoomingPage = zoomPageIdx !== null ? pages[zoomPageIdx] : undefined;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <FileImage className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              Handwritten Order Photo Upload · हस्तलिखित पर्चा फोटो
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Original order photo is sent directly to Biller &amp; Packer without any AI/OCR or manual product typing.
            </p>
          </div>
          <div className="text-xs font-medium text-slate-700 dark:text-slate-200 tabular-nums shrink-0">
            {pages.length} Page{pages.length === 1 ? '' : 's'} Attached
          </div>
        </div>

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => handleFilesSelected(e.target.files)}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => handleFilesSelected(e.target.files)}
        />

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={disabled}
            onClick={() => cameraInputRef.current?.click()}
            className="min-h-[48px] px-4 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <Camera className="w-5 h-5 shrink-0" />
            <span>Take Photo (Camera) · कैमरा से फोटो</span>
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => galleryInputRef.current?.click()}
            className="min-h-[48px] px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <ImagePlus className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>Upload from Gallery · गैलरी से चुनें</span>
          </button>
        </div>

        {busyMsg && (
          <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">{busyMsg}</p>
        )}
      </div>

      {/* Inline Crop Modal for Selected Page */}
      {editingPage && cropMode && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h5 className="text-sm font-semibold text-slate-900 dark:text-white">
              Crop Page {editingPage.pageNumber}
            </h5>
            <button
              type="button"
              onClick={() => {
                setEditingPageId(null);
                setCropMode(false);
              }}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="relative mx-auto max-w-md rounded-lg overflow-hidden bg-slate-950 border border-slate-300 dark:border-slate-700">
            <img
              src={editingPage.imageDataUrl}
              alt={`Crop preview page ${editingPage.pageNumber}`}
              className="w-full max-h-80 object-contain mx-auto"
            />
            <div
              className="pointer-events-none absolute border-2 border-amber-400 bg-amber-400/10"
              style={{
                top: `${cropInsets.top}%`,
                right: `${cropInsets.right}%`,
                bottom: `${cropInsets.bottom}%`,
                left: `${cropInsets.left}%`,
              }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {(['top', 'bottom', 'left', 'right'] as const).map((side) => (
              <label key={side} className="block text-slate-700 dark:text-slate-300 font-medium capitalize">
                {side} trim ({cropInsets[side]}%)
                <input
                  type="range"
                  min={0}
                  max={35}
                  value={cropInsets[side]}
                  onChange={(e) =>
                    setCropInsets((prev) => ({ ...prev, [side]: Number(e.target.value) }))
                  }
                  className="w-full accent-amber-600 mt-1"
                />
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingPageId(null);
                setCropMode(false);
              }}
              className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApplyCrop}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              Apply Crop
            </button>
          </div>
        </div>
      )}

      {/* Pages Grid */}
      {pages.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {pages.map((pg, idx) => (
            <div
              key={pg.id}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
            >
              <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                  Page {pg.pageNumber} of {pages.length}
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  {pg.capturedAt
                    ? new Date(pg.capturedAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'Saved'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setZoomPageIdx(idx);
                  setZoomLevel(1.25);
                }}
                className="relative bg-slate-100 dark:bg-slate-950 h-48 w-full overflow-hidden flex items-center justify-center group"
              >
                <img
                  src={pg.imageDataUrl}
                  alt={`Handwritten order page ${pg.pageNumber}`}
                  className="max-h-full max-w-full object-contain"
                />
                <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-md bg-slate-900/80 text-white text-[11px] font-medium inline-flex items-center gap-1">
                  <ZoomIn className="w-3.5 h-3.5" /> Zoom
                </span>
              </button>

              <div className="p-2.5 space-y-2">
                <input
                  type="text"
                  value={pg.caption || ''}
                  onChange={(e) =>
                    onChange(
                      pages.map((p) => (p.id === pg.id ? { ...p, caption: e.target.value } : p))
                    )
                  }
                  placeholder="Optional page note (e.g. Back side / Urgent)"
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleRotatePage(pg.id)}
                    className="min-h-[40px] px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1"
                  >
                    <RotateCw className="w-3.5 h-3.5" /> Rotate
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPageId(pg.id);
                      setCropInsets({ top: 4, right: 4, bottom: 4, left: 4 });
                      setCropMode(true);
                    }}
                    className="min-h-[40px] px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1"
                  >
                    <Crop className="w-3.5 h-3.5" /> Crop
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePage(pg.id)}
                    className="min-h-[40px] px-2 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-medium text-red-700 dark:text-red-300 flex items-center justify-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Optional Order Remarks */}
      <div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
          Optional Order Remarks · अतिरिक्त निर्देश (वैकल्पिक)
        </label>
        <textarea
          rows={2}
          value={remarks}
          onChange={(e) => onRemarksChange(e.target.value)}
          placeholder="e.g. Urgent evening dispatch, Pack Ashoka cartons separately..."
          className="w-full px-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
        />
      </div>

      {/* Full Zoom Check Modal */}
      {zoomingPage && zoomPageIdx !== null && (
        <div className="fixed inset-0 z-50 bg-black/85 flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 bg-slate-950 border-b border-slate-800 text-white">
            <span className="text-sm font-semibold tabular-nums">
              Handwritten Order Preview — Page {zoomingPage.pageNumber} of {pages.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                className="min-h-[40px] min-w-[40px] rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums w-12 text-center">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoomLevel((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                className="min-h-[40px] min-w-[40px] rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomPageIdx(null)}
                className="min-h-[40px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium"
              >
                Close
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-4 flex items-center justify-center">
            <img
              src={zoomingPage.imageDataUrl}
              alt={`Zoom page ${zoomingPage.pageNumber}`}
              style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
              className="max-w-full max-h-full object-contain transition-transform duration-150"
            />
          </div>

          {pages.length > 1 && (
            <div className="flex items-center justify-center gap-3 p-3 bg-slate-950 border-t border-slate-800">
              <button
                type="button"
                disabled={zoomPageIdx === 0}
                onClick={() => setZoomPageIdx((i) => (i !== null && i > 0 ? i - 1 : i))}
                className="min-h-[40px] px-4 rounded-lg bg-slate-800 text-white text-xs font-medium disabled:opacity-40 flex items-center gap-1"
              >
                <ChevronLeft className="w-4 h-4" /> Prev Page
              </button>
              <button
                type="button"
                disabled={zoomPageIdx === pages.length - 1}
                onClick={() => setZoomPageIdx((i) => (i !== null && i < pages.length - 1 ? i + 1 : i))}
                className="min-h-[40px] px-4 rounded-lg bg-slate-800 text-white text-xs font-medium disabled:opacity-40 flex items-center gap-1"
              >
                Next Page <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
