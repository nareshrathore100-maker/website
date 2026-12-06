import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from './usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
  label?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  className = '',
  label = 'Install App',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          className ||
          `inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition cursor-pointer ${
            compact ? 'px-2.5 py-1.5 min-h-[36px]' : 'px-3.5 py-2 min-h-[44px]'
          }`
        }
        title="Install Monika Industries ERP App"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            className ||
            `inline-flex items-center justify-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-white font-semibold text-xs transition cursor-pointer ${
              compact ? 'px-2.5 py-1.5 min-h-[36px]' : 'px-3 py-2 min-h-[44px]'
            }`
          }
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>Install iOS</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-2xl bg-[var(--erp-surface)] text-[var(--erp-text)] border border-[var(--erp-border)] p-5 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold">iPhone / iPad पर ऐप इंस्टॉल करें</h3>
                  <p className="text-xs text-[var(--erp-muted)] mt-0.5">Add Monika Industries ERP to Home Screen</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg hover:bg-[var(--erp-surface-2)] text-[var(--erp-muted)] cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-xs space-y-2.5 text-[var(--erp-text)] leading-relaxed bg-[var(--erp-surface-2)] p-3.5 rounded-xl border border-[var(--erp-border)]">
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-amber-600">1.</span>
                  <span>
                    Safari टूलबार में नीचे/ऊपर <Share className="inline w-3.5 h-3.5 mx-0.5 text-blue-600" />{' '}
                    <strong>Share</strong> आइकन पर टैप करें।
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-amber-600">2.</span>
                  <span>
                    नीचे स्क्रॉल करें और <strong>Add to Home Screen</strong> चुनें।
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-mono font-bold text-amber-600">3.</span>
                  <span>
                    ऊपर दाईं ओर <strong>Add</strong> पर टैप करें — ऐप होम स्क्रीन पर जुड़ जाएगा।
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                समझ गया (Close)
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
