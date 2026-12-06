import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldAlert,
  ClipboardCheck,
  CheckCircle2,
  AlertTriangle,
  Download,
  RefreshCw,
  Search,
  Eye,
  X,
  Flag,
  Sliders,
  Save,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { EmergencyDeliveryOverride, ShortageComparisonRow } from '../../types';
import { exportRowsToExcel } from '../../utils/excelImportExport';

interface Props {
  isAdminOverride?: boolean;
}

type PanelTab = 'OVERRIDES' | 'SHORTAGES' | 'POLICY';

export const OverriddenDeliveriesAndShortagePanel: React.FC<Props> = ({ isAdminOverride }) => {
  const {
    currentUser,
    retailers,
    companySettings,
    emergencyDeliveryOverrides,
    reviewDeliveryOverride,
    fetchShortageComparison,
    saveWorkflowSettings,
  } = useApp();

  const isAdmin =
    isAdminOverride ??
    (currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN');

  const [activeTab, setActiveTab] = useState<PanelTab>('OVERRIDES');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Overridden Deliveries state
  const [overrideFilter, setOverrideFilter] = useState<'ALL' | 'PENDING_REVIEW' | 'REVIEWED' | 'FLAGGED'>('ALL');
  const [overrideSearch, setOverrideSearch] = useState('');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [previewProof, setPreviewProof] = useState<EmergencyDeliveryOverride | null>(null);

  // 5-Stage Shortage state
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [retailerFilter, setRetailerFilter] = useState('');
  const [varianceOnly, setVarianceOnly] = useState(true);
  const [shortageRows, setShortageRows] = useState<ShortageComparisonRow[]>([]);
  const [shortageSummary, setShortageSummary] = useState({
    totalRows: 0,
    varianceRows: 0,
    totalPackingShortage: 0,
    totalDeliveryShortage: 0,
    totalQueryShortage: 0,
  });
  const [loadingShortage, setLoadingShortage] = useState(false);

  // Admin Policy Quick Settings
  const deliveryCfg = companySettings.deliverySettings;
  const [allowOverride, setAllowOverride] = useState<boolean>(
    deliveryCfg?.allowEmergencyOtpOverrideByDeliveryBoy !== false
  );
  const [liveTrackingOn, setLiveTrackingOn] = useState<boolean>(
    deliveryCfg?.liveTrackingEnabled !== false
  );
  const [dutyStartHour, setDutyStartHour] = useState<number>(deliveryCfg?.dutyStartHour ?? 8);
  const [dutyEndHour, setDutyEndHour] = useState<number>(deliveryCfg?.dutyEndHour ?? 21);
  const [savingPolicy, setSavingPolicy] = useState(false);

  useEffect(() => {
    setAllowOverride(deliveryCfg?.allowEmergencyOtpOverrideByDeliveryBoy !== false);
    setLiveTrackingOn(deliveryCfg?.liveTrackingEnabled !== false);
    setDutyStartHour(deliveryCfg?.dutyStartHour ?? 8);
    setDutyEndHour(deliveryCfg?.dutyEndHour ?? 21);
  }, [deliveryCfg]);

  const notify = (text: string, type: 'ok' | 'err' = 'ok') => {
    setBanner({ type, text });
    window.setTimeout(() => setBanner(null), 4500);
  };

  const loadShortages = useCallback(async () => {
    setLoadingShortage(true);
    try {
      const res = await fetchShortageComparison({
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        retailerId: retailerFilter || undefined,
        varianceOnly,
      });
      if (res) {
        setShortageRows(res.rows);
        setShortageSummary(res.summary);
      }
    } finally {
      setLoadingShortage(false);
    }
  }, [fetchShortageComparison, fromDate, toDate, retailerFilter, varianceOnly]);

  useEffect(() => {
    if (activeTab === 'SHORTAGES') {
      void loadShortages();
    }
  }, [activeTab, loadShortages]);

  const filteredOverrides = useMemo(() => {
    return emergencyDeliveryOverrides.filter((ov) => {
      if (overrideFilter !== 'ALL' && ov.reviewStatus !== overrideFilter) return false;
      if (overrideSearch.trim()) {
        const q = overrideSearch.toLowerCase();
        const hit =
          ov.orderNumber.toLowerCase().includes(q) ||
          (ov.busyInvoiceNumber || '').toLowerCase().includes(q) ||
          ov.retailerName.toLowerCase().includes(q) ||
          ov.deliveryBoyName.toLowerCase().includes(q) ||
          ov.receiverName.toLowerCase().includes(q) ||
          ov.overrideReason.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [emergencyDeliveryOverrides, overrideFilter, overrideSearch]);

  const overrideCounts = useMemo(() => {
    return {
      total: emergencyDeliveryOverrides.length,
      pending: emergencyDeliveryOverrides.filter((o) => o.reviewStatus === 'PENDING_REVIEW').length,
      reviewed: emergencyDeliveryOverrides.filter((o) => o.reviewStatus === 'REVIEWED').length,
      flagged: emergencyDeliveryOverrides.filter((o) => o.reviewStatus === 'FLAGGED').length,
    };
  }, [emergencyDeliveryOverrides]);

  const handleReviewOverride = async (
    ov: EmergencyDeliveryOverride,
    reviewStatus: 'REVIEWED' | 'FLAGGED'
  ) => {
    setSubmittingId(ov.id);
    try {
      const res = await reviewDeliveryOverride(ov.id, {
        reviewStatus,
        reviewNote: (reviewNotes[ov.id] || '').trim() || undefined,
      });
      if (res.success) {
        notify(`${ov.orderNumber} override ${reviewStatus === 'REVIEWED' ? 'Reviewed' : 'Flagged'} चिह्नित!`);
      } else {
        notify(res.error || 'Review update failed', 'err');
      }
    } finally {
      setSubmittingId(null);
    }
  };

  const handleExportOverrides = () => {
    const rows = filteredOverrides.map((ov) => ({
      'Order #': ov.orderNumber,
      'BUSY Invoice': ov.busyInvoiceNumber || '-',
      Shopkeeper: ov.retailerName,
      Village: ov.village,
      'Delivery Boy': ov.deliveryBoyName,
      'Employee ID': ov.deliveryBoyEmployeeId || ov.deliveryBoyId,
      'Receiver Name': ov.receiverName,
      'Override Reason': ov.overrideReason,
      'Overridden At': ov.overriddenAt,
      'Review Status': ov.reviewStatus,
      'Reviewed By': ov.reviewedByName || '-',
      'Review Note': ov.reviewNote || '-',
    }));
    exportRowsToExcel(
      `monika-overridden-deliveries-${new Date().toISOString().slice(0, 10)}`,
      'OTP_OVERRIDES',
      rows,
      'xlsx'
    );
  };

  const handleExportShortage = (format: 'xlsx' | 'csv') => {
    const rows = shortageRows.map((r) => ({
      'Order #': r.orderNumber,
      'BUSY Invoice': r.busyInvoiceNumber || '-',
      'Order Date': r.orderDate,
      Shopkeeper: r.retailerName,
      Village: r.village,
      Company: r.company || '-',
      Product: r.productName,
      Ordered: r.orderedQty,
      Packed: r.packedQty,
      Invoiced: r.invoicedQty,
      Delivered: r.deliveredQty,
      '24h Query Short': r.queryShortQty,
      'Pack Var': r.packingVariance,
      'Delivery Var': r.deliveryVariance,
      'Query Var': r.queryVariance,
      'Variance Stage': r.varianceStage,
    }));
    exportRowsToExcel(
      `monika-5stage-shortage-report-${new Date().toISOString().slice(0, 10)}`,
      'SHORTAGE_5STAGE',
      rows,
      format
    );
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingPolicy(true);
    try {
      const nextDeliverySettings = {
        otpEnabled: deliveryCfg?.otpEnabled ?? true,
        otpExpiryMinutes: deliveryCfg?.otpExpiryMinutes ?? 5,
        otpRetryLimit: deliveryCfg?.otpRetryLimit ?? 5,
        otpResendCooldownSeconds: deliveryCfg?.otpResendCooldownSeconds ?? 60,
        photoProofRule: deliveryCfg?.photoProofRule ?? 'OPTIONAL',
        signatureRule: deliveryCfg?.signatureRule ?? 'OPTIONAL',
        receiverNameRule: deliveryCfg?.receiverNameRule ?? 'MANDATORY',
        gpsRule: deliveryCfg?.gpsRule ?? 'OPTIONAL',
        partialDeliveryAllowed: deliveryCfg?.partialDeliveryAllowed ?? true,
        rescheduleRequiresApproval: deliveryCfg?.rescheduleRequiresApproval ?? true,
        cashCollectionOnDeliveryAllowed: deliveryCfg?.cashCollectionOnDeliveryAllowed ?? true,
        allowEmergencyOtpOverrideByDeliveryBoy: allowOverride,
        liveTrackingEnabled: liveTrackingOn,
        dutyStartHour: Math.max(0, Math.min(23, Number(dutyStartHour) || 8)),
        dutyEndHour: Math.max(1, Math.min(23, Number(dutyEndHour) || 21)),
      };
      const res = await saveWorkflowSettings({
        section: 'DELIVERY',
        reason: 'Admin updated emergency OTP override & live GPS tracking policy',
        deliverySettings: nextDeliverySettings,
      });
      if (res.success) {
        notify('Emergency OTP Override व Live Tracking नीति सेव हो गई!');
      } else {
        notify(res.error || 'Failed to save policy', 'err');
      }
    } finally {
      setSavingPolicy(false);
    }
  };

  const stageBadgeClass = (stage: ShortageComparisonRow['varianceStage']) => {
    switch (stage) {
      case 'PACKING_SHORTAGE':
        return 'bg-amber-100 text-amber-900 border-amber-300';
      case 'BILLING_VARIANCE':
        return 'bg-indigo-100 text-indigo-900 border-indigo-300';
      case 'DELIVERY_SHORTAGE':
        return 'bg-orange-100 text-orange-900 border-orange-300';
      case 'SHOPKEEPER_QUERY':
        return 'bg-rose-100 text-rose-900 border-rose-300';
      case 'MULTI_STAGE':
        return 'bg-purple-100 text-purple-900 border-purple-300';
      default:
        return 'bg-emerald-100 text-emerald-900 border-emerald-300';
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Header & Sub-Navigation */}
      <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <span>Emergency OTP Overrides &amp; 5-Stage Shortage Reconciliation</span>
            </h3>
            <p className="text-[11px] text-[var(--erp-muted)]">
              बिना OTP (Signature + Photo) ओवरराइड डिलीवरी ऑडिट और Order → Pack → Bill → Delivery → 24h Query तुलना रिपोर्ट
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('OVERRIDES')}
              className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer transition ${
                activeTab === 'OVERRIDES'
                  ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                  : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border border-[var(--erp-border)]'
              }`}
            >
              Overridden Deliveries ({emergencyDeliveryOverrides.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('SHORTAGES')}
              className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer transition ${
                activeTab === 'SHORTAGES'
                  ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                  : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border border-[var(--erp-border)]'
              }`}
            >
              5-Stage Shortage Report ({shortageSummary.varianceRows || shortageRows.length})
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('POLICY')}
                className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                  activeTab === 'POLICY'
                    ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                    : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border border-[var(--erp-border)]'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" /> Policy Controls
              </button>
            )}
          </div>
        </div>

        {banner && (
          <div
            className={`p-3 rounded-xl border font-bold flex items-center gap-2 ${
              banner.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-200'
            }`}
          >
            {banner.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
        )}
      </div>

      {/* TAB 1: OVERRIDDEN DELIVERIES REPORT */}
      {activeTab === 'OVERRIDES' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)]">
              <span className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block">Total Overrides</span>
              <strong className="text-lg font-black tabular-nums">{overrideCounts.total}</strong>
            </div>
            <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800">
              <span className="text-[10px] font-bold uppercase text-amber-800 dark:text-amber-300 block">Pending Review</span>
              <strong className="text-lg font-black tabular-nums text-amber-900 dark:text-amber-200">{overrideCounts.pending}</strong>
            </div>
            <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-800">
              <span className="text-[10px] font-bold uppercase text-emerald-800 dark:text-emerald-300 block">Reviewed OK</span>
              <strong className="text-lg font-black tabular-nums text-emerald-900 dark:text-emerald-200">{overrideCounts.reviewed}</strong>
            </div>
            <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800">
              <span className="text-[10px] font-bold uppercase text-rose-800 dark:text-rose-300 block">Flagged Incident</span>
              <strong className="text-lg font-black tabular-nums text-rose-900 dark:text-rose-200">{overrideCounts.flagged}</strong>
            </div>
          </div>

          <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', 'PENDING_REVIEW', 'REVIEWED', 'FLAGGED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOverrideFilter(st)}
                    className={`px-3 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer ${
                      overrideFilter === st
                        ? 'bg-[#142B3B] text-white'
                        : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border border-[var(--erp-border)]'
                    }`}
                  >
                    {st.replace('_', ' ')}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--erp-muted)]" />
                  <input
                    type="text"
                    value={overrideSearch}
                    onChange={(e) => setOverrideSearch(e.target.value)}
                    placeholder="Order, shop, delivery boy..."
                    className="pl-8 pr-3 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs w-56"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleExportOverrides}
                  className="px-3 py-1.5 rounded-xl bg-[#142B3B] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Excel Export
                </button>
              </div>
            </div>

            {filteredOverrides.length === 0 ? (
              <div className="p-8 text-center text-[var(--erp-muted)] bg-[var(--erp-surface-2)] rounded-xl">
                कोई Emergency OTP Override डिलीवरी रिकॉर्ड नहीं है।
              </div>
            ) : (
              <div className="space-y-3">
                {filteredOverrides.map((ov) => (
                  <div
                    key={ov.id}
                    className="p-4 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-black text-sm text-[var(--erp-text)]">
                            {ov.orderNumber}
                          </span>
                          {ov.busyInvoiceNumber && (
                            <span className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800 font-mono font-bold text-[10px]">
                              BUSY: {ov.busyInvoiceNumber}
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                              ov.reviewStatus === 'REVIEWED'
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                : ov.reviewStatus === 'FLAGGED'
                                ? 'bg-rose-100 text-rose-800 border-rose-300'
                                : 'bg-amber-100 text-amber-800 border-amber-300'
                            }`}
                          >
                            {ov.reviewStatus.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="font-bold text-[var(--erp-text)]">
                          {ov.retailerName} ({ov.village})
                        </div>
                        <div className="text-[11px] text-[var(--erp-muted)]">
                          Delivery Boy: <strong>{ov.deliveryBoyName}</strong> ({ov.deliveryBoyEmployeeId || ov.deliveryBoyId}) · Receiver: <strong>{ov.receiverName}</strong> ·{' '}
                          {new Date(ov.overriddenAt).toLocaleString('en-IN')}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPreviewProof(ov)}
                          className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> Photo &amp; Sign
                        </button>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200 text-[11px]">
                      <strong>Override Reason:</strong> {ov.overrideReason}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {ov.proofPhotoUrl && (
                        <div className="border border-[var(--erp-border)] rounded-xl p-2 bg-[var(--erp-surface)]">
                          <span className="text-[10px] font-bold text-[var(--erp-muted)] block mb-1">Delivery Proof Photo</span>
                          <img
                            src={ov.proofPhotoUrl}
                            alt={`Proof for ${ov.orderNumber}`}
                            onClick={() => setPreviewProof(ov)}
                            className="h-28 w-full object-cover rounded-lg cursor-pointer"
                          />
                        </div>
                      )}
                      {ov.signatureDataUrl && (
                        <div className="border border-[var(--erp-border)] rounded-xl p-2 bg-white">
                          <span className="text-[10px] font-bold text-slate-500 block mb-1">Shopkeeper Digital Signature</span>
                          <img
                            src={ov.signatureDataUrl}
                            alt={`Signature for ${ov.orderNumber}`}
                            className="h-28 w-full object-contain rounded-lg"
                          />
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1 border-t border-[var(--erp-border)]">
                      <input
                        type="text"
                        value={reviewNotes[ov.id] ?? ov.reviewNote ?? ''}
                        onChange={(e) => setReviewNotes((p) => ({ ...p, [ov.id]: e.target.value }))}
                        placeholder="Review / audit note (optional)..."
                        className="flex-1 px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] text-xs"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={submittingId === ov.id}
                          onClick={() => void handleReviewOverride(ov, 'REVIEWED')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" /> Mark Reviewed
                        </button>
                        <button
                          type="button"
                          disabled={submittingId === ov.id}
                          onClick={() => void handleReviewOverride(ov, 'FLAGGED')}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Flag className="w-3.5 h-3.5" /> Flag Incident
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: 5-STAGE SHORTAGE COMPARISON */}
      {activeTab === 'SHORTAGES' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)]">
              <span className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block">Items Checked</span>
              <strong className="text-lg font-black tabular-nums">{shortageSummary.totalRows}</strong>
            </div>
            <div className="p-3 rounded-xl border border-indigo-200 bg-indigo-50 dark:bg-indigo-950/30 dark:border-indigo-800">
              <span className="text-[10px] font-bold uppercase text-indigo-800 dark:text-indigo-300 block">Variance Rows</span>
              <strong className="text-lg font-black tabular-nums text-indigo-900 dark:text-indigo-200">{shortageSummary.varianceRows}</strong>
            </div>
            <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800">
              <span className="text-[10px] font-bold uppercase text-amber-800 dark:text-amber-300 block">Packing Short</span>
              <strong className="text-lg font-black tabular-nums text-amber-900 dark:text-amber-200">{shortageSummary.totalPackingShortage}</strong>
            </div>
            <div className="p-3 rounded-xl border border-orange-200 bg-orange-50 dark:bg-orange-950/30 dark:border-orange-800">
              <span className="text-[10px] font-bold uppercase text-orange-800 dark:text-orange-300 block">Delivery Short</span>
              <strong className="text-lg font-black tabular-nums text-orange-900 dark:text-orange-200">{shortageSummary.totalDeliveryShortage}</strong>
            </div>
            <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800">
              <span className="text-[10px] font-bold uppercase text-rose-800 dark:text-rose-300 block">24h Query Short</span>
              <strong className="text-lg font-black tabular-nums text-rose-900 dark:text-rose-200">{shortageSummary.totalQueryShortage}</strong>
            </div>
          </div>

          <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2 items-end">
              <div>
                <label className="block text-[10px] font-bold text-[var(--erp-muted)] mb-1">From Date</label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[var(--erp-muted)] mb-1">To Date</label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
                />
              </div>
              <div className="lg:col-span-2">
                <label className="block text-[10px] font-bold text-[var(--erp-muted)] mb-1">Shopkeeper Filter</label>
                <select
                  value={retailerFilter}
                  onChange={(e) => setRetailerFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-semibold"
                >
                  <option value="">All Shopkeepers</option>
                  {retailers.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.shopName} ({r.village})
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={varianceOnly}
                  onChange={(e) => setVarianceOnly(e.target.checked)}
                  className="w-4 h-4 rounded"
                />
                <span>Variances Only</span>
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void loadShortages()}
                  disabled={loadingShortage}
                  className="px-3 py-2 rounded-xl bg-[#142B3B] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingShortage ? 'animate-spin' : ''}`} />
                  <span>Load</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleExportShortage('xlsx')}
                  className="px-3 py-2 rounded-xl bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> .xlsx
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--erp-border)] text-[10px] text-[var(--erp-muted)] uppercase">
                    <th className="py-2 pr-2">Order / Date</th>
                    <th className="py-2 px-2">Shopkeeper</th>
                    <th className="py-2 px-2">Product</th>
                    <th className="py-2 px-2 text-right">Ord</th>
                    <th className="py-2 px-2 text-right">Pack</th>
                    <th className="py-2 px-2 text-right">Inv</th>
                    <th className="py-2 px-2 text-right">Deliv</th>
                    <th className="py-2 px-2 text-right">24h Qry</th>
                    <th className="py-2 px-2 text-right">Pack Var</th>
                    <th className="py-2 px-2 text-right">Deliv Var</th>
                    <th className="py-2 px-2 text-right">Qry Var</th>
                    <th className="py-2 pl-2">Stage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--erp-border)]">
                  {shortageRows.map((row) => (
                    <tr key={row.id} className="hover:bg-[var(--erp-surface-2)]/50">
                      <td className="py-2 pr-2">
                        <div className="font-mono font-bold">{row.orderNumber}</div>
                        <div className="text-[10px] text-[var(--erp-muted)]">
                          {row.orderDate} {row.busyInvoiceNumber ? `· ${row.busyInvoiceNumber}` : ''}
                        </div>
                      </td>
                      <td className="py-2 px-2">
                        <div className="font-semibold">{row.retailerName}</div>
                        <div className="text-[10px] text-[var(--erp-muted)]">{row.village}</div>
                      </td>
                      <td className="py-2 px-2">
                        <div className="font-semibold">{row.productName}</div>
                        {row.company && <div className="text-[10px] text-[var(--erp-muted)]">{row.company}</div>}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{row.orderedQty}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{row.packedQty}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{row.invoicedQty}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{row.deliveredQty}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums text-rose-700 font-bold">
                        {row.queryShortQty}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-amber-700">
                        {row.packingVariance}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-orange-700">
                        {row.deliveryVariance}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums font-bold text-rose-700">
                        {row.queryVariance}
                      </td>
                      <td className="py-2 pl-2">
                        <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${stageBadgeClass(row.varianceStage)}`}>
                          {row.varianceStage.replace(/_/g, ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {shortageRows.length === 0 && !loadingShortage && (
                    <tr>
                      <td colSpan={12} className="py-8 text-center text-[var(--erp-muted)]">
                        चयनित फ़िल्टर में कोई shortage discrepancy नहीं मिली।
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ADMIN POLICY QUICK CONTROLS */}
      {activeTab === 'POLICY' && isAdmin && (
        <form
          onSubmit={handleSavePolicy}
          className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 space-y-4"
        >
          <div>
            <h4 className="font-bold text-sm text-[var(--erp-text)]">
              Emergency OTP Override &amp; Live GPS Tracking Controls (Admin)
            </h4>
            <p className="text-[11px] text-[var(--erp-muted)]">
              Delivery Boy Emergency OTP Override और Salesman/Delivery Boy Live Tracking के नियम यहाँ से तुरंत नियंत्रित करें।
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={allowOverride}
                onChange={(e) => setAllowOverride(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded"
              />
              <div>
                <div className="font-bold text-[var(--erp-text)]">
                  Allow Emergency OTP Override by Delivery Boy
                </div>
                <div className="text-[11px] text-[var(--erp-muted)]">
                  जब ग्राहक को OTP न मिले तो Delivery Boy Signature + Proof Photo + Reason से डिलीवरी पूर्ण कर सकता है।
                </div>
              </div>
            </label>
            <label className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={liveTrackingOn}
                onChange={(e) => setLiveTrackingOn(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded"
              />
              <div>
                <div className="font-bold text-[var(--erp-text)]">Enable Live GPS Tracking (Consent + Duty ON)</div>
                <div className="text-[11px] text-[var(--erp-muted)]">
                  Salesman और Delivery Boy के Duty ON रहने पर कार्य समय (IST) में live location अपडेट चालू रखें।
                </div>
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
            <div>
              <label className="block font-bold mb-1">Duty Tracking Start Hour (IST 0–23)</label>
              <input
                type="number"
                min={0}
                max={23}
                value={dutyStartHour}
                onChange={(e) => setDutyStartHour(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Duty Tracking End Hour (IST 1–23)</label>
              <input
                type="number"
                min={1}
                max={23}
                value={dutyEndHour}
                onChange={(e) => setDutyEndHour(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingPolicy}
            className="px-4 py-2 rounded-xl bg-[#142B3B] hover:bg-[#13A89E] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{savingPolicy ? 'Saving...' : 'Save Policy Controls'}</span>
          </button>
        </form>
      )}

      {/* Proof Modal */}
      {previewProof && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-2xl bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-3">
              <div>
                <h4 className="font-bold text-sm">
                  Override Evidence — {previewProof.orderNumber} ({previewProof.retailerName})
                </h4>
                <p className="text-[11px] text-[var(--erp-muted)]">
                  Delivery Boy: {previewProof.deliveryBoyName} · Receiver: {previewProof.receiverName}
                </p>
              </div>
              <button type="button" onClick={() => setPreviewProof(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs">
              <strong>Override Reason:</strong> {previewProof.overrideReason}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="text-[11px] font-bold block mb-1">Delivery Proof Photo</span>
                <img
                  src={previewProof.proofPhotoUrl}
                  alt="Override Delivery Proof"
                  className="w-full max-h-72 object-contain rounded-xl border border-[var(--erp-border)]"
                />
              </div>
              <div>
                <span className="text-[11px] font-bold block mb-1">Shopkeeper Digital Signature</span>
                <img
                  src={previewProof.signatureDataUrl}
                  alt="Shopkeeper Signature"
                  className="w-full max-h-72 object-contain rounded-xl border border-[var(--erp-border)] bg-white"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
