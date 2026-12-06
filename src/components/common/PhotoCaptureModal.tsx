import React, { useState, useRef } from 'react';
import { Camera, Upload, Check, X, RefreshCw, Image as ImageIcon, Smartphone } from 'lucide-react';

interface PhotoCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (photoUrl: string) => void;
  title: string;
  subtitle?: string;
  samplePhotos?: string[];
}

const makeProofPlaceholder = (label: string, accent: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="400" height="300" fill="${accent}"/><rect x="20" y="20" width="360" height="260" rx="16" fill="none" stroke="#ffffff" stroke-opacity="0.4" stroke-width="2" stroke-dasharray="8 6"/><text x="200" y="140" font-family="sans-serif" font-size="20" font-weight="bold" fill="#ffffff" text-anchor="middle">${label}</text><text x="200" y="172" font-family="monospace" font-size="12" fill="#e2e8f0" text-anchor="middle">VERIFIED PROOF SAMPLE</text></svg>`
  )}`;

const DEFAULT_SAMPLES = [
  makeProofPlaceholder('दुकान बोर्ड / फ्रंट फोटो', '#0f172a'),
  makeProofPlaceholder('दुकान बिल व माल पावती', '#1e3a8a'),
  makeProofPlaceholder('दुकान माल स्टॉक फोटो', '#065f46'),
];

async function compressImageFile(file: File, maxDim = 1280, quality = 0.78): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('केवल छवि (JPG/PNG/WebP) फाइलें ही अपलोड करें।');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('फाइल 10MB से बड़ी है। कृपया छोटी फोटो चुनें।');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('फोटो पढ़ने में समस्या आई।'));
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || 800;
        const h = img.naturalHeight || 600;
        const ratio = Math.min(1, maxDim / Math.max(w, h));
        const targetW = Math.max(1, Math.round(w * ratio));
        const targetH = Math.max(1, Math.round(h * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const PhotoCaptureModal: React.FC<PhotoCaptureModalProps> = ({
  isOpen,
  onClose,
  onCapture,
  title,
  subtitle,
  samplePhotos = DEFAULT_SAMPLES,
}) => {
  const [activeTab, setActiveTab] = useState<'camera' | 'upload' | 'sample'>('upload');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  if (!isOpen) return null;

  const startCamera = async () => {
    setActiveTab('camera');
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('लाइव ब्राउज़र कैमरा उपलब्ध नहीं है। नीचे "मोबाइल कैमरा खोलें" या गैलरी अपलोड का उपयोग करें।');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      console.warn('Camera access issue:', err);
      setCameraError('लाइव कैमरा एक्सेस नहीं मिला। मोबाइल कैमरा बटन (Capture) या गैलरी अपलोड का उपयोग करें।');
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const captureFromVideo = () => {
    if (!videoRef.current) return;
    const rawW = videoRef.current.videoWidth || 640;
    const rawH = videoRef.current.videoHeight || 480;
    const scale = Math.min(1, 1280 / Math.max(rawW, rawH));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(rawW * scale);
    canvas.height = Math.round(rawH * scale);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      setPreviewUrl(dataUrl);
      stopCamera();
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const compressed = await compressImageFile(file);
      setPreviewUrl(compressed);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'फोटो अपलोड नहीं हो सकी।');
    }
  };

  const handleConfirm = () => {
    if (previewUrl) {
      onCapture(previewUrl);
      stopCamera();
      onClose();
    }
  };

  const handleClose = () => {
    stopCamera();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/75 p-0 sm:p-4 backdrop-blur-xs" role="dialog" aria-modal="true">
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-[var(--erp-surface)] text-[var(--erp-text)] shadow-2xl border border-[var(--erp-border)] overflow-hidden max-h-[92dvh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--erp-border)] px-4 sm:px-5 py-3.5 bg-[var(--erp-surface-2)]">
          <div className="min-w-0 pr-2">
            <h3 className="text-sm sm:text-base font-bold text-[var(--erp-text)] flex items-center gap-2 truncate">
              <Camera className="w-5 h-5 text-indigo-600 shrink-0" />
              <span className="truncate">{title}</span>
            </h3>
            {subtitle && <p className="text-xs text-[var(--erp-muted)] mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[var(--erp-muted)] hover:bg-[var(--erp-border)]/40 hover:text-[var(--erp-text)] transition cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {previewUrl ? (
            <div className="space-y-4">
              <div className="relative rounded-xl overflow-hidden border-2 border-emerald-500 bg-slate-100 max-h-64 flex items-center justify-center">
                <img src={previewUrl} alt="Captured" className="w-full h-60 sm:h-64 object-cover" />
                <div className="absolute top-2 right-2 bg-emerald-600 text-white text-xs px-2.5 py-1 rounded-full font-medium flex items-center gap-1 shadow-sm">
                  <Check className="w-3.5 h-3.5" /> फोटो तैयार (Ready)
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => setPreviewUrl(null)}
                  className="flex-1 min-h-[44px] rounded-xl border border-[var(--erp-border)] py-2.5 text-xs sm:text-sm font-semibold text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" /> दूसरी फोटो लें (Retake)
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-emerald-700 flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <Check className="w-4 h-4" /> पुष्टि करें (Confirm)
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Option Selector Tabs */}
              <div className="grid grid-cols-3 rounded-xl bg-[var(--erp-surface-2)] p-1 text-[11px] sm:text-xs font-semibold gap-1">
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setActiveTab('upload');
                  }}
                  className={`min-h-[40px] rounded-lg py-1.5 px-2 transition flex items-center justify-center gap-1 cursor-pointer ${
                    activeTab === 'upload' ? 'bg-[var(--erp-surface)] text-indigo-600 shadow-xs' : 'text-[var(--erp-muted)]'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">कैमरा / फाइल</span>
                </button>
                <button
                  type="button"
                  onClick={startCamera}
                  className={`min-h-[40px] rounded-lg py-1.5 px-2 transition flex items-center justify-center gap-1 cursor-pointer ${
                    activeTab === 'camera' ? 'bg-[var(--erp-surface)] text-indigo-600 shadow-xs' : 'text-[var(--erp-muted)]'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">लाइव व्यू</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    setActiveTab('sample');
                  }}
                  className={`min-h-[40px] rounded-lg py-1.5 px-2 transition flex items-center justify-center gap-1 cursor-pointer ${
                    activeTab === 'sample' ? 'bg-[var(--erp-surface)] text-indigo-600 shadow-xs' : 'text-[var(--erp-muted)]'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">सैंपल प्रूफ</span>
                </button>
              </div>

              {uploadError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 font-semibold">
                  {uploadError}
                </div>
              )}

              {activeTab === 'upload' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="cursor-pointer rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50/40 hover:bg-indigo-50 p-4 text-center flex flex-col items-center justify-center gap-2 min-h-[112px] transition">
                      <Smartphone className="w-7 h-7 text-indigo-600" />
                      <span className="text-xs font-bold text-indigo-700">मोबाइल कैमरा से फोटो खींचें</span>
                      <span className="text-[11px] text-slate-500">Rear Camera (Auto-Compressed)</span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        onChange={handleFileUpload}
                      />
                    </label>

                    <label className="cursor-pointer rounded-xl border-2 border-dashed border-[var(--erp-border)] bg-[var(--erp-surface-2)] hover:border-indigo-400 p-4 text-center flex flex-col items-center justify-center gap-2 min-h-[112px] transition">
                      <Upload className="w-7 h-7 text-[var(--erp-muted)]" />
                      <span className="text-xs font-bold text-[var(--erp-text)]">गैलरी / फाइल चुनें</span>
                      <span className="text-[11px] text-[var(--erp-muted)]">PNG, JPG, WebP (Max 10MB)</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleFileUpload}
                      />
                    </label>
                  </div>
                </div>
              )}

              {activeTab === 'camera' && (
                <div className="space-y-3">
                  {cameraError ? (
                    <div className="space-y-3">
                      <div className="rounded-xl bg-amber-50 p-3.5 border border-amber-200 text-xs text-amber-800">
                        {cameraError}
                      </div>
                      <label className="w-full min-h-[44px] cursor-pointer rounded-xl bg-indigo-600 text-white font-bold text-xs flex items-center justify-center gap-2 py-2.5">
                        <Camera className="w-4 h-4" /> मोबाइल नेटिव कैमरा खोलें
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="hidden"
                          onChange={handleFileUpload}
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="relative rounded-xl overflow-hidden bg-black aspect-4/3 flex items-center justify-center">
                      <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
                      {cameraActive && (
                        <button
                          type="button"
                          onClick={captureFromVideo}
                          className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-white text-slate-900 font-bold px-5 min-h-[44px] py-2 rounded-full shadow-lg flex items-center gap-2 hover:bg-slate-100 transition active:scale-95 cursor-pointer"
                        >
                          <Camera className="w-4 h-4 text-indigo-600" /> फोटो क्लिक करें
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'sample' && (
                <div className="space-y-3">
                  <p className="text-xs text-[var(--erp-muted)] font-medium">
                    त्वरित टेस्टिंग के लिए नीचे से सैंपल फोटो चुनें:
                  </p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {samplePhotos.map((url, idx) => (
                      <button
                        type="button"
                        key={idx}
                        onClick={() => setPreviewUrl(url)}
                        className="group relative cursor-pointer rounded-xl overflow-hidden border border-[var(--erp-border)] hover:border-indigo-500 transition hover:shadow-md aspect-4/3"
                      >
                        <img src={url} alt={`Sample ${idx + 1}`} className="w-full h-full object-cover group-hover:scale-105 transition" />
                        <div className="absolute inset-0 bg-indigo-900/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white text-xs font-bold transition">
                          चुनें
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
