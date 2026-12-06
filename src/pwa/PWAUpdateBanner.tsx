import React, { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';

export const PWAUpdateBanner: React.FC = () => {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [updateFn, setUpdateFn] = useState<((reloadPage?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setNeedRefresh(true);
      },
      onOfflineReady() {
        // App shell precached cleanly; no sensitive data stored in SW
      },
    });
    setUpdateFn(() => updateSW);
  }, []);

  if (!needRefresh || !updateFn) return null;

  return (
    <div className="fixed bottom-16 lg:bottom-4 right-4 left-4 sm:left-auto sm:max-w-sm z-50 rounded-xl bg-slate-900 text-white border border-slate-700 p-3 shadow-2xl flex items-center justify-between gap-3 text-xs">
      <div className="min-w-0">
        <p className="font-bold">नया ऐप अपडेट उपलब्ध है</p>
        <p className="text-[11px] text-slate-300 truncate">बेहतर सुरक्षा व नवीनतम फीचर्स के लिए रीलोड करें</p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => updateFn(true)}
          className="px-3 py-1.5 min-h-[36px] rounded-lg bg-amber-500 text-slate-950 font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Update</span>
        </button>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          className="p-1.5 min-w-[36px] min-h-[36px] rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer flex items-center justify-center"
          aria-label="Dismiss update"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
