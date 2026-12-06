import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DeliveryDiscrepancyRecord } from '../../types';
import { SafeImage } from '../common/SafeImage';

export const DeliveryDiscrepancySection: React.FC = () => {
  const { deliveryDiscrepancies, resolveDeliveryDiscrepancy } = useApp();
  const [target, setTarget] = useState<DeliveryDiscrepancyRecord | null>(null);
  const [statusChoice, setStatusChoice] = useState<DeliveryDiscrepancyRecord['status']>('CREDIT_NOTE_ISSUED');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  if (!deliveryDiscrepancies || deliveryDiscrepancies.length === 0) {
    return (
      <div className="mi-card p-4 text-xs text-[var(--erp-muted)]">
        कोई डिलीवरी विसंगति / आंशिक डिलीवरी क्लेम लंबित नहीं है।
      </div>
    );
  }

  return (
    <div className="mi-card p-4 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-[var(--erp-text)] flex items-center gap-1.5">
          <ShieldAlert className="w-4 h-4 text-[#D95757]" />
          <span>Partial &amp; Disputed Delivery Discrepancies ({deliveryDiscrepancies.length})</span>
        </h3>
        <span className="text-[11px] font-semibold text-[#21966F]">
          Shopkeeper Legal Rights Always Preserved
        </span>
      </div>

      <div className="space-y-2.5">
        {deliveryDiscrepancies.map(d => (
          <div key={d.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong className="font-mono text-[var(--erp-text)]">{d.orderNumber}</strong> ·{' '}
                <strong className="text-[var(--erp-text)]">{d.retailerName}</strong>{' '}
                <span className="text-[var(--erp-muted)]">({d.village})</span>
                <div className="text-[11px] text-[var(--erp-muted)]">
                  Reported by: {d.deliveryBoyName} · Missing Pkgs: {d.missingPackagesCount}
                  {d.damagedPackagesCount > 0 ? ` · Damaged: ${d.damagedPackagesCount}` : ''}
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded font-bold text-[11px] border ${
                  d.status === 'OPEN' || d.status === 'UNDER_REVIEW'
                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                }`}
              >
                {d.status}
              </span>
            </div>
            <p className="text-[var(--erp-text)] font-medium">Remarks: {d.remarks}</p>
            {d.items && d.items.length > 0 && (
              <div className="text-[11px] text-[var(--erp-muted)] space-y-0.5">
                {d.items.map((it, idx) => (
                  <div key={idx}>
                    {it.productName}: Delivered {it.deliveredQty}/{it.orderedQty}, Missing {it.missingQty}, Damaged {it.damagedQty}
                  </div>
                ))}
              </div>
            )}
            {d.photoUrl && (
              <div className="flex gap-2">
                <SafeImage
                  src={d.photoUrl}
                  alt="Delivery Discrepancy Proof"
                  fallbackText="Proof"
                  className="w-12 h-12 rounded-lg object-cover border border-[var(--erp-border)]"
                />
              </div>
            )}
            {d.status === 'OPEN' || d.status === 'UNDER_REVIEW' ? (
              <button
                type="button"
                onClick={() => {
                  setTarget(d);
                  setNote('');
                }}
                className="mi-btn-primary px-3 py-1.5 text-xs"
              >
                Resolve / Issue BUSY Credit Note Reference
              </button>
            ) : (
              <div className="text-[11px] text-[#21966F] font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  Resolved by {d.resolvedByName}: {d.resolutionNote || d.status}
                </span>
              </div>
            )}
          </div>
        ))}
      </div>

      {target && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md mi-card overflow-hidden">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white">
              <h3 className="font-bold text-sm text-white">Resolve Discrepancy — {target.orderNumber}</h3>
            </div>
            <div className="p-5 space-y-3">
              <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-950 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                <span>Original BUSY invoice will not be overwritten silently. Create official Credit Note / Replacement in BUSY.</span>
              </div>
              <select
                value={statusChoice}
                onChange={e => setStatusChoice(e.target.value as DeliveryDiscrepancyRecord['status'])}
                className="mi-input w-full font-bold"
              >
                <option value="CREDIT_NOTE_ISSUED">BUSY Credit Note Issued</option>
                <option value="RESOLVED">Resolved — Dispute Settled</option>
                <option value="UNDER_REVIEW">Mark Under Review</option>
              </select>
              <textarea
                rows={2}
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Credit Note number / resolution remarks *..."
                className="mi-input w-full"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setTarget(null)} className="mi-btn-outline px-3 py-1.5 text-xs">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!note.trim() || busy}
                  onClick={async () => {
                    setBusy(true);
                    await resolveDeliveryDiscrepancy(target.id, {
                      status: statusChoice,
                      resolutionNote: note.trim(),
                    });
                    setBusy(false);
                    setTarget(null);
                  }}
                  className="mi-btn-primary px-4 py-1.5 text-xs disabled:opacity-50"
                >
                  Confirm Resolution
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
