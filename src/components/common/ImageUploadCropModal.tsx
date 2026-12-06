import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Camera,
  Image as ImageIcon,
  Upload,
  RotateCw,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Check,
  X,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export type MediaCategory =
  | 'PRODUCT'
  | 'PRODUCT_GALLERY'
  | 'UPI_QR'
  | 'PAYMENT_PROOF'
  | 'CATALOGUE_COVER'
  | 'CMS_BANNER'
  | 'PHOTO_ORDER'
  | 'GENERAL';

interface ImageUploadCropModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploaded: (url: string) => void;
  category: MediaCategory;
  title?: string;
  initialImageUrl?: string;
  defaultAspect?: 'FREE' | '1:1' | '4:3' | '16:9';
  onRemove?: () => void;
}

export const ImageUploadCropModal: React.FC<ImageUploadCropModalProps> = ({
  isOpen,
  onClose,
  onUploaded,
  category,
  title = 'Upload & Edit Image',
  initialImageUrl,
  defaultAspect = '4:3',
  onRemove,
}) => {
  const { uploadMediaFile } = useApp();
  const [sourceSrc, setSourceSrc] = useState<string>(initialImageUrl || '');
  const [fileName, setFileName] = useState<string>('image.jpg');
  const [rotation, setRotation] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [aspect, setAspect] = useState<'FREE' | '1:1' | '4:3' | '16:9'>(defaultAspect);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSourceSrc(initialImageUrl || '');
      setRotation(0);
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
      setErrorMsg('');
      setAspect(defaultAspect);
    }
  }, [isOpen, initialImageUrl, defaultAspect]);

  const drawPreview = useCallback(() => {
    const canvas = canvasRef.current;
    const img = loadedImgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const targetW = aspect === '16:9' ? 960 : aspect === '1:1' ? 720 : 800;
    const targetH =
      aspect === '16:9'
        ? 540
        : aspect === '1:1'
        ? 720
        : aspect === '4:3'
        ? 600
        : Math.max(420, Math.min(800, Math.round((img.height / Math.max(1, img.width)) * 800)));

    canvas.width = targetW;
    canvas.height = targetH;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);

    ctx.save();
    ctx.translate(targetW / 2 + offsetX, targetH / 2 + offsetY);
    ctx.rotate((rotation * Math.PI) / 180);

    const isRotatedOdd = Math.abs(rotation % 180) === 90;
    const drawBaseW = isRotatedOdd ? img.height : img.width;
    const drawBaseH = isRotatedOdd ? img.width : img.height;
    const fitScale = Math.min(targetW / Math.max(1, drawBaseW), targetH / Math.max(1, drawBaseH));
    const finalScale = fitScale * zoom;

    ctx.scale(finalScale, finalScale);
    ctx.drawImage(img, -img.width / 2, -img.height / 2);
    ctx.restore();
  }, [aspect, offsetX, offsetY, rotation, zoom]);

  useEffect(() => {
    if (!sourceSrc) {
      loadedImgRef.current = null;
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImgRef.current = img;
      drawPreview();
    };
    img.onerror = () => {
      setErrorMsg('Unable to render image preview for editing. Upload a fresh PNG/JPEG/WEBP file.');
    };
    img.src = sourceSrc;
  }, [sourceSrc, drawPreview]);

  useEffect(() => {
    drawPreview();
  }, [drawPreview]);

  if (!isOpen) return null;

  const handleFileSelected = (file?: File) => {
    if (!file) return;
    setErrorMsg('');
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid PNG, JPEG, or WEBP image file.');
      return;
    }
    setFileName(file.name || `upload-${Date.now()}.jpg`);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSourceSrc(reader.result);
        setRotation(0);
        setZoom(1);
        setOffsetX(0);
        setOffsetY(0);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, ox: offsetX, oy: offsetY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDragging || !dragStartRef.current) return;
    setOffsetX(dragStartRef.current.ox + (e.clientX - dragStartRef.current.x) * 1.4);
    setOffsetY(dragStartRef.current.oy + (e.clientY - dragStartRef.current.y) * 1.4);
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleSaveUpload = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !sourceSrc) {
      setErrorMsg('Please select or capture an image first.');
      return;
    }
    setUploading(true);
    setErrorMsg('');
    try {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      const safeName = fileName.replace(/\.[a-z0-9]+$/i, '') + '.jpg';
      const resp = await uploadMediaFile(dataUrl, safeName, category);
      if (!resp.success || !resp.url) {
        setErrorMsg(resp.error || 'Image upload failed');
        setUploading(false);
        return;
      }
      onUploaded(resp.url);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to process image');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#102230] border border-[#E4E8E7] dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 bg-[#142B3B] text-white border-b border-white/10">
          <div>
            <h3 className="text-base font-semibold tracking-tight">{title}</h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Camera, Gallery or Desktop · Crop, Rotate & Permanent Server Save
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {/* Source Pickers */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-[#13A89E] bg-[#13A89E]/10 text-[#142B3B] dark:text-[#13A89E] font-medium text-sm px-3 hover:bg-[#13A89E]/20 transition-colors"
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Mobile Camera</span>
            </button>
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-[#E4E8E7] dark:border-slate-700 bg-[#F5F4EF] dark:bg-slate-800 text-[#24323A] dark:text-slate-100 font-medium text-sm px-3 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
            >
              <ImageIcon className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Mobile Gallery</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-[#E4E8E7] dark:border-slate-700 bg-[#F5F4EF] dark:bg-slate-800 text-[#24323A] dark:text-slate-100 font-medium text-sm px-3 hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
            >
              <Upload className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Desktop File</span>
            </button>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                handleFileSelected(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                handleFileSelected(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                handleFileSelected(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 px-4 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {/* Canvas Crop & Preview Area */}
          {sourceSrc ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-[#E4E8E7] dark:border-slate-700 bg-[#F5F4EF] dark:bg-slate-900 p-3 flex flex-col items-center">
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                  className="max-h-[320px] w-auto max-w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white cursor-grab active:cursor-grabbing touch-none"
                />
                <p className="text-[11px] text-[#74828A] dark:text-slate-400 mt-2">
                  Drag image to crop/reposition · Use Zoom & Rotate controls below
                </p>
              </div>

              {/* Aspect, Rotate & Zoom Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4E8E7] dark:border-slate-700 bg-white dark:bg-slate-900/60 p-3">
                <div className="flex items-center gap-1.5">
                  {(['FREE', '1:1', '4:3', '16:9'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setAspect(ratio)}
                      className={`min-h-[36px] px-2.5 rounded-lg text-xs font-medium transition-colors ${
                        aspect === ratio
                          ? 'bg-[#142B3B] text-white'
                          : 'bg-[#F5F4EF] dark:bg-slate-800 text-[#24323A] dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRotation((r) => r - 90)}
                    className="min-h-[36px] px-2.5 rounded-lg bg-[#F5F4EF] dark:bg-slate-800 text-[#24323A] dark:text-slate-200 hover:bg-slate-200 text-xs font-medium flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>-90°</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRotation((r) => r + 90)}
                    className="min-h-[36px] px-2.5 rounded-lg bg-[#F5F4EF] dark:bg-slate-800 text-[#24323A] dark:text-slate-200 hover:bg-slate-200 text-xs font-medium flex items-center gap-1"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>+90°</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                    className="min-h-[36px] px-2 rounded-lg bg-[#F5F4EF] dark:bg-slate-800 text-[#24323A] dark:text-slate-200"
                    aria-label="Zoom out"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-mono tabular-nums px-1 text-[#24323A] dark:text-slate-200">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
                    className="min-h-[36px] px-2 rounded-lg bg-[#F5F4EF] dark:bg-slate-800 text-[#24323A] dark:text-slate-200"
                    aria-label="Zoom in"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRotation(0);
                      setZoom(1);
                      setOffsetX(0);
                      setOffsetY(0);
                    }}
                    className="min-h-[36px] px-2.5 rounded-lg bg-[#F5F4EF] dark:bg-slate-800 text-[#74828A] dark:text-slate-300 text-xs font-medium flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border-2 border-dashed border-[#E4E8E7] dark:border-slate-700 bg-[#F5F4EF]/60 dark:bg-slate-900/40 py-12 px-4 text-center">
              <ImageIcon className="w-10 h-10 mx-auto text-[#74828A] mb-2" />
              <p className="text-sm font-medium text-[#24323A] dark:text-slate-200">
                Choose Camera, Gallery, or Desktop File above
              </p>
              <p className="text-xs text-[#74828A] dark:text-slate-400 mt-1">
                Supported formats: PNG, JPEG, WEBP (saved permanently on server)
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3.5 bg-[#F5F4EF] dark:bg-slate-900/80 border-t border-[#E4E8E7] dark:border-slate-700">
          <div>
            {onRemove && initialImageUrl && (
              <button
                type="button"
                onClick={() => {
                  onRemove();
                  onClose();
                }}
                className="min-h-[42px] px-3.5 rounded-xl border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 className="w-4 h-4" />
                <span>Remove Image</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl border border-[#E4E8E7] dark:border-slate-700 bg-white dark:bg-slate-800 text-[#24323A] dark:text-slate-200 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!sourceSrc || uploading}
              onClick={handleSaveUpload}
              className="min-h-[42px] px-5 rounded-xl bg-[#13A89E] hover:bg-[#0f8c84] disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 transition-colors"
            >
              <Check className="w-4 h-4" />
              <span>{uploading ? 'Saving to Server...' : 'Save & Attach Image'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
