import React, { useEffect, useState } from 'react';
import { ShieldAlert, ArrowRight, X, CheckCircle2, AlertTriangle } from 'lucide-react';

export interface ConfigDiffItem {
  settingLabel: string;
  previousValue: string;
  newValue: string;
}

interface AdminChangeConfirmModalProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  diffs: ConfigDiffItem[];
  affectedRoles: string[];
  affectedModules: string[];
  effectiveLabel?: string;
  confirmButtonLabel?: string;
  busy?: boolean;
  error?: string | null;
  onCancel: () => void;
  onConfirm: (reason: string) => void | Promise<void>;
}

export const AdminChangeConfirmModal: React.FC<AdminChangeConfirmModalProps> = ({
  isOpen,
  title,
  subtitle,
  diffs,
  affectedRoles,
  affectedModules,
  effectiveLabel = 'Immediate (तत्काल लागू)',
  confirmButtonLabel = 'Confirm & Save Changes',
  busy = false,
  error = null,
  onCancel,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setLocalError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setLocalError('कृपया ऑडिट लॉग के लिए स्पष्ट कारण (कम से कम 3 अक्षर) दर्ज करें।');
      return;
    }
    setLocalError(null);
    void onConfirm(reason.trim());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-2xl bg-[var(--erp-surface)] text-[var(--erp-text)] rounded-2xl border border-[var(--erp-border)] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold truncate">{title}</h3>
              {subtitle && <p className="text-[11px] text-slate-300 truncate">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-white cursor-pointer shrink-0"
            aria-label="Close confirmation modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto text-xs">
          {(error || localError) && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error || localError}</span>
            </div>
          )}

          {/* Impact Metadata Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--erp-muted)] block">
                प्रभावित रोल्स (Affected Roles)
              </span>
              <span className="font-bold text-[var(--erp-text)]">
                {affectedRoles.length > 0 ? affectedRoles.join(' · ') : 'All Roles'}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--erp-muted)] block">
                प्रभावित मॉड्यूल्स
              </span>
              <span className="font-bold text-[var(--erp-text)]">
                {affectedModules.length > 0 ? affectedModules.join(' · ') : 'Core ERP'}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--erp-muted)] block">
                प्रभावी तिथि (Effective)
              </span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {effectiveLabel}
              </span>
            </div>
          </div>

          {/* Previous vs New Diff Table */}
          <div className="border border-[var(--erp-border)] rounded-xl overflow-hidden">
            <div className="px-3 py-2 bg-[var(--erp-surface-2)] border-b border-[var(--erp-border)] font-bold text-[11px] flex items-center justify-between">
              <span>परिवर्तन सारांश (Change Preview)</span>
              <span className="font-mono tabular-nums text-[var(--erp-muted)]">
                {diffs.length} {diffs.length === 1 ? 'change' : 'changes'}
              </span>
            </div>
            {diffs.length === 0 ? (
              <div className="p-4 text-center text-[var(--erp-muted)]">
                कोई प्रत्यक्ष मूल्य अंतर नहीं चुना गया — केवल पुष्टि के साथ सहेजें।
              </div>
            ) : (
              <div className="divide-y divide-[var(--erp-border)] max-h-56 overflow-y-auto">
                {diffs.map((d, idx) => (
                  <div
                    key={`${d.settingLabel}-${idx}`}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <span className="font-semibold text-[var(--erp-text)] sm:w-2/5">
                      {d.settingLabel}
                    </span>
                    <div className="flex items-center gap-2 font-mono text-[11px] sm:w-3/5 sm:justify-end flex-wrap">
                      <span className="text-rose-600 dark:text-rose-400 line-through break-all">
                        {d.previousValue || '—'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-[var(--erp-muted)] shrink-0" />
                      <span className="font-bold text-emerald-700 dark:text-emerald-400 break-all">
                        {d.newValue || '—'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Mandatory Reason */}
          <div>
            <label className="block font-bold text-[var(--erp-text)] mb-1">
              बदलाव का कारण (Mandatory Audit Reason) *
            </label>
            <textarea
              rows={2}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="उदा. पैकर-ओनली नियम सक्रिय करने हेतु / ग्राहक शिकायत नीति अपडेट..."
              className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs focus:ring-2 focus:ring-[var(--erp-primary)] focus:outline-hidden"
            />
            <p className="text-[11px] text-[var(--erp-muted)] mt-1">
              यह बदलाव एडमिन ID, दिनांक व कारण के साथ स्थायी ऑडिट इतिहास (System Activity &amp; Change History) में दर्ज होगा।
            </p>
          </div>

          <div className="pt-3 border-t border-[var(--erp-border)] flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--erp-border)] font-bold text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] cursor-pointer whitespace-nowrap shrink-0"
            >
              रद्द करें (Cancel)
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[var(--erp-primary)] hover:opacity-90 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{busy ? 'सहेज रहे हैं...' : confirmButtonLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
