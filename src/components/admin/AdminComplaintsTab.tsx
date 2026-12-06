import React, { useState, useMemo } from 'react';
import {
  MessageSquareWarning,
  CheckCircle2,
  Send,
  UserCheck,
  Search,
  Clock,
  XCircle,
  Package,
  Image as ImageIcon,
  X,
  Video,
  Timer,
  BadgeIndianRupee,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ComplaintEntry, ComplaintStatus, ReturnWorkflowStatus, ShopkeeperDeliveryQuery } from '../../types';
import { SafeImage } from '../common/SafeImage';

const COMPLAINT_STATUS_OPTIONS: ComplaintStatus[] = [
  'SUBMITTED',
  'PENDING_REVIEW',
  'ASSIGNED',
  'UNDER_INVESTIGATION',
  'AWAITING_INFORMATION',
  'RESOLVED',
  'REJECTED',
  'REOPENED',
];

const RETURN_STAGE_OPTIONS: { value: ReturnWorkflowStatus; label: string }[] = [
  { value: 'PENDING_APPROVAL', label: '1. लंबित स्वीकृति (Pending)' },
  { value: 'UNDER_REVIEW', label: '2. जांच जारी (Under Review)' },
  { value: 'APPROVED', label: '3. स्वीकृत (Approved)' },
  { value: 'PICKUP_PENDING', label: '4. पिकअप बाकी (Pickup Pending)' },
  { value: 'RECEIVED', label: '5. गोदाम प्राप्त (Received)' },
  { value: 'REPLACEMENT_ISSUED', label: '6. रिप्लेसमेंट जारी (Replaced)' },
  { value: 'CREDIT_NOTE_COMPLETED', label: '7. क्रेडिट नोट पूर्ण (Credit Issued)' },
  { value: 'REJECTED', label: '8. अस्वीकृत (Rejected)' },
];

type QuickFilterTab = 'ALL' | 'PENDING' | 'UNDER_REVIEW' | 'RESOLVED' | 'REJECTED';

function matchesQuickTab(status: ComplaintStatus, tab: QuickFilterTab): boolean {
  if (tab === 'ALL') return true;
  if (tab === 'PENDING') {
    return ['SUBMITTED', 'PENDING_REVIEW', 'REOPENED', 'OPEN'].includes(status);
  }
  if (tab === 'UNDER_REVIEW') {
    return ['ASSIGNED', 'UNDER_INVESTIGATION', 'AWAITING_INFORMATION', 'IN_PROGRESS', 'ESCALATED'].includes(status);
  }
  if (tab === 'RESOLVED') {
    return ['RESOLVED', 'CLOSED'].includes(status);
  }
  if (tab === 'REJECTED') {
    return status === 'REJECTED';
  }
  return true;
}

type DeliveryQueryTab = 'PENDING' | 'UNDER_REVIEW' | 'WAITING_FOR_SHOPKEEPER' | 'RESOLVED' | 'REJECTED' | 'EXPIRED';

export const AdminComplaintsTab: React.FC = () => {
  const {
    currentUser,
    complaints,
    shopkeeperDeliveryQueries,
    returns,
    users,
    orders,
    updateComplaint,
    updateReturnStatus,
    replyDeliveryQuery,
    extendDeliveryQueryDeadline,
    reviewDeliveryQuery,
  } = useApp();

  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN';

  const [subView, setSubView] = useState<'DELIVERY_QUERIES' | 'COMPLAINTS' | 'RETURNS'>('DELIVERY_QUERIES');
  const [dqTab, setDqTab] = useState<DeliveryQueryTab>('PENDING');
  const [dqReplyMap, setDqReplyMap] = useState<Record<string, string>>({});
  const [dqExtendHoursMap, setDqExtendHoursMap] = useState<Record<string, number>>({});
  const [dqExtendReasonMap, setDqExtendReasonMap] = useState<Record<string, string>>({});
  const [dqRemarksMap, setDqRemarksMap] = useState<Record<string, string>>({});
  const [dqAssignMap, setDqAssignMap] = useState<Record<string, string>>({});
  const [dqCreditMap, setDqCreditMap] = useState<Record<string, string>>({});
  const [dqBusyId, setDqBusyId] = useState<string | null>(null);

  const [quickTab, setQuickTab] = useState<QuickFilterTab>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [internalNoteMap, setInternalNoteMap] = useState<Record<string, string>>({});
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});
  const [resolutionRemarksMap, setResolutionRemarksMap] = useState<Record<string, string>>({});
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const notify = (msg: string) => {
    setErrorBanner(null);
    setFeedbackMsg(msg);
    setTimeout(() => setFeedbackMsg(null), 3500);
  };

  const isQueryExpired = (q: ShopkeeperDeliveryQuery) => {
    if (q.status === 'RESOLVED' || q.status === 'REJECTED') return false;
    const deadlineMs = Date.parse(q.extendedUntil || q.expiresAt);
    return Number.isFinite(deadlineMs) && deadlineMs < Date.now();
  };

  const getQueryEffectiveBucket = (q: ShopkeeperDeliveryQuery): DeliveryQueryTab => {
    if (isQueryExpired(q)) return 'EXPIRED';
    return q.status;
  };

  const dqCounts: Record<DeliveryQueryTab, number> = {
    PENDING: shopkeeperDeliveryQueries.filter((q) => getQueryEffectiveBucket(q) === 'PENDING').length,
    UNDER_REVIEW: shopkeeperDeliveryQueries.filter((q) => getQueryEffectiveBucket(q) === 'UNDER_REVIEW').length,
    WAITING_FOR_SHOPKEEPER: shopkeeperDeliveryQueries.filter((q) => getQueryEffectiveBucket(q) === 'WAITING_FOR_SHOPKEEPER').length,
    RESOLVED: shopkeeperDeliveryQueries.filter((q) => getQueryEffectiveBucket(q) === 'RESOLVED').length,
    REJECTED: shopkeeperDeliveryQueries.filter((q) => getQueryEffectiveBucket(q) === 'REJECTED').length,
    EXPIRED: shopkeeperDeliveryQueries.filter((q) => getQueryEffectiveBucket(q) === 'EXPIRED').length,
  };

  const filteredDeliveryQueries = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return shopkeeperDeliveryQueries.filter((dq) => {
      if (getQueryEffectiveBucket(dq) !== dqTab) return false;
      if (!qLower) return true;
      return (
        dq.queryNumber.toLowerCase().includes(qLower) ||
        dq.orderNumber.toLowerCase().includes(qLower) ||
        dq.retailerName.toLowerCase().includes(qLower) ||
        (dq.busyInvoiceNumber || '').toLowerCase().includes(qLower) ||
        (dq.productName || '').toLowerCase().includes(qLower) ||
        dq.description.toLowerCase().includes(qLower)
      );
    });
  }, [shopkeeperDeliveryQueries, dqTab, searchQuery]);

  const pendingCount = complaints.filter((c) => matchesQuickTab(c.status, 'PENDING')).length;
  const underReviewCount = complaints.filter((c) => matchesQuickTab(c.status, 'UNDER_REVIEW')).length;
  const resolvedCount = complaints.filter((c) => matchesQuickTab(c.status, 'RESOLVED')).length;
  const rejectedCount = complaints.filter((c) => matchesQuickTab(c.status, 'REJECTED')).length;
  const openComplaints = pendingCount + underReviewCount;
  const pendingReturnsCount = returns.filter((r) => r.status === 'PENDING_APPROVAL').length;

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return complaints.filter((c) => {
      if (!matchesQuickTab(c.status, quickTab)) return false;
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      return (
        !q ||
        c.complaintNumber.toLowerCase().includes(q) ||
        c.retailerName.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        (c.productName && c.productName.toLowerCase().includes(q)) ||
        (c.relatedInvoiceNumber && c.relatedInvoiceNumber.toLowerCase().includes(q))
      );
    });
  }, [complaints, quickTab, statusFilter, searchQuery]);

  const handleAssignAndStatus = async (id: string, updates: Record<string, unknown>, label: string) => {
    await updateComplaint(id, updates);
    notify(label);
  };

  const getComplaintPhotos = (c: ComplaintEntry): string[] => {
    const list: string[] = [];
    if (Array.isArray(c.photoUrls)) list.push(...c.photoUrls);
    if (c.photoUrl && !list.includes(c.photoUrl)) list.unshift(c.photoUrl);
    return list.filter(Boolean);
  };

  return (
    <div className="space-y-5">
      {/* KPI Header */}
      <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-black text-[var(--erp-text)] text-base flex items-center gap-2">
            <MessageSquareWarning className="w-5 h-5 text-rose-600" />
            <span>शिकायत, 48h डिलीवरी क्वेरी व माल वापसी नियंत्रण (Support &amp; 48h Queries)</span>
          </h3>
          <p className="text-xs text-[var(--erp-muted)] mt-0.5">
            दुकानदार 48-घंटे डिलीवरी क्वेरी, पैकिंग/डिलीवरी फोटो व वीडियो प्रमाण, समय विस्तार, क्रेडिट नोट व समाधान
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setSubView('DELIVERY_QUERIES')}
            className={`px-3.5 py-2 rounded-xl cursor-pointer transition ${
              subView === 'DELIVERY_QUERIES'
                ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white'
                : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            48h Delivery Queries ({dqCounts.PENDING + dqCounts.UNDER_REVIEW} खुली / {shopkeeperDeliveryQueries.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('COMPLAINTS')}
            className={`px-3.5 py-2 rounded-xl cursor-pointer transition ${
              subView === 'COMPLAINTS'
                ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white'
                : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            शिकायतें ({openComplaints} खुली / {complaints.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('RETURNS')}
            className={`px-3.5 py-2 rounded-xl cursor-pointer transition ${
              subView === 'RETURNS'
                ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white'
                : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            माल वापसी व डैमेज ({pendingReturnsCount} लंबित / {returns.length})
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs tabular-nums">
        <div className="p-4 rounded-2xl bg-[#142B3B] text-white">
          <span className="text-slate-300 block">कुल शिकायतें (Total)</span>
          <strong className="text-xl font-black font-mono mt-1 block">{complaints.length}</strong>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
          <span className="text-[var(--erp-muted)] block">लंबित (Pending)</span>
          <strong className="text-xl font-black font-mono text-rose-600 mt-1 block">{pendingCount}</strong>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
          <span className="text-[var(--erp-muted)] block">जांच जारी (Under Review)</span>
          <strong className="text-xl font-black font-mono text-amber-600 mt-1 block">{underReviewCount}</strong>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
          <span className="text-[var(--erp-muted)] block">निस्तारित (Resolved)</span>
          <strong className="text-xl font-black font-mono text-emerald-600 mt-1 block">{resolvedCount}</strong>
        </div>
        <div className="p-4 rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
          <span className="text-[var(--erp-muted)] block">48h Delivery Queries</span>
          <strong className="text-xl font-black font-mono text-[#13A89E] mt-1 block">
            {shopkeeperDeliveryQueries.length}
          </strong>
        </div>
      </div>

      {feedbackMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {errorBanner && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
          <XCircle className="w-4 h-4 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* VIEW 0: 48H DELIVERY QUERIES */}
      {subView === 'DELIVERY_QUERIES' && (
        <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--erp-border)] pb-3 text-xs font-bold">
            {(
              [
                { key: 'PENDING', label: `Pending (${dqCounts.PENDING})` },
                { key: 'UNDER_REVIEW', label: `Under Review (${dqCounts.UNDER_REVIEW})` },
                { key: 'WAITING_FOR_SHOPKEEPER', label: `Waiting for Shopkeeper (${dqCounts.WAITING_FOR_SHOPKEEPER})` },
                { key: 'RESOLVED', label: `Resolved (${dqCounts.RESOLVED})` },
                { key: 'REJECTED', label: `Rejected (${dqCounts.REJECTED})` },
                { key: 'EXPIRED', label: `Expired (${dqCounts.EXPIRED})` },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setDqTab(t.key)}
                className={`px-3 py-1.5 rounded-xl cursor-pointer transition ${
                  dqTab === t.key
                    ? 'bg-[#13A89E] text-white'
                    : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] hover:opacity-80'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--erp-muted)]" />
            <input
              type="text"
              placeholder="Search Query #, Order #, Invoice #, Shopkeeper..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="mi-input w-full pl-9 pr-3 py-1.5 text-xs"
            />
          </div>

          {filteredDeliveryQueries.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--erp-muted)] border border-dashed border-[var(--erp-border)] rounded-xl">
              No 48-hour delivery queries in <strong>{dqTab.replace(/_/g, ' ')}</strong>.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredDeliveryQueries.map((dq) => {
                const deadlineIso = dq.extendedUntil || dq.expiresAt;
                const deadlineMs = Date.parse(deadlineIso);
                const hrsLeft = Number.isFinite(deadlineMs) ? Math.round((deadlineMs - Date.now()) / 3600000) : 0;
                const isClosed = dq.status === 'RESOLVED' || dq.status === 'REJECTED';
                const assignedEmp = dqAssignMap[dq.id] ?? dq.responsibleEmployeeId ?? '';
                return (
                  <div key={dq.id} className="p-4 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50 space-y-3 text-xs">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 flex-1 min-w-[260px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-black text-[var(--erp-text)]">{dq.queryNumber}</span>
                          <span className="px-2 py-0.5 rounded bg-[#142B3B] text-white dark:bg-[#13A89E]/25 dark:text-[#7EE6DE] font-bold text-[10px]">
                            {dq.status.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[var(--erp-muted)]">· {dq.category.replace(/_/g, ' ')}</span>
                          <span className={`inline-flex items-center gap-1 font-mono font-bold text-[11px] ${hrsLeft < 0 ? 'text-rose-600' : 'text-amber-600 dark:text-amber-300'}`}>
                            <Timer className="w-3.5 h-3.5" />
                            {hrsLeft >= 0 ? `${hrsLeft}h remaining` : `${Math.abs(hrsLeft)}h past deadline`}
                          </span>
                        </div>
                        <p className="font-bold text-sm text-[var(--erp-text)]">
                          {dq.retailerName} · Order #{dq.orderNumber}
                          {dq.busyInvoiceNumber ? ` · Bill ${dq.busyInvoiceNumber}` : ''}
                        </p>
                        <p className="text-[var(--erp-text)]">{dq.description}</p>
                        <div className="flex flex-wrap gap-3 text-[11px] font-mono text-[var(--erp-muted)]">
                          {dq.productName && <span className="text-[#13A89E] font-bold">Item: {dq.productName}</span>}
                          {dq.orderedQty !== undefined && <span>Ordered: {dq.orderedQty}</span>}
                          {dq.receivedQty !== undefined && <span>Received: {dq.receivedQty}</span>}
                          {dq.shortageQty > 0 && <span className="text-rose-600 font-bold">Shortage: {dq.shortageQty}</span>}
                          {dq.packerName && <span>Packer: {dq.packerName}</span>}
                          {dq.responsibleEmployeeName && <span className="text-[#13A89E]">Assigned: {dq.responsibleEmployeeName} ({dq.responsibleEmployeeRole})</span>}
                        </div>
                      </div>
                      <div className="text-[11px] text-[var(--erp-muted)] font-mono text-right">
                        <div>Delivered: {new Date(dq.deliveredAt).toLocaleString('en-IN')}</div>
                        <div>Deadline: {new Date(deadlineIso).toLocaleString('en-IN')}</div>
                      </div>
                    </div>

                    {/* Evidence Photos & Videos + Warehouse/Delivery Proof */}
                    {(dq.photoUrls?.length > 0 || (dq.videoUrls && dq.videoUrls.length > 0) || (dq.packingPhotoUrls && dq.packingPhotoUrls.length > 0) || (dq.deliveryProofPhotoUrls && dq.deliveryProofPhotoUrls.length > 0)) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                        {dq.photoUrls?.length > 0 && (
                          <div>
                            <p className="text-[10px] font-bold text-[var(--erp-muted)] mb-1 flex items-center gap-1">
                              <ImageIcon className="w-3 h-3" /> Shopkeeper Evidence Photos ({dq.photoUrls.length})
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {dq.photoUrls.map((url, idx) => (
                                <button key={`${dq.id}-p-${idx}`} type="button" onClick={() => setLightboxImage(url)} className="rounded-lg overflow-hidden border border-[var(--erp-border)] cursor-pointer">
                                  <SafeImage src={url} alt={`Query Proof ${idx + 1}`} fallbackText="IMG" className="w-16 h-16 object-cover" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                        {dq.videoUrls && dq.videoUrls.length > 0 && (
                          <div>
                            <p className="text-[10px] font-bold text-[var(--erp-muted)] mb-1 flex items-center gap-1">
                              <Video className="w-3 h-3" /> Evidence Videos ({dq.videoUrls.length})
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {dq.videoUrls.map((vurl, idx) => (
                                <video key={`${dq.id}-v-${idx}`} src={vurl} controls className="w-40 h-24 rounded-lg border border-[var(--erp-border)] bg-black" />
                              ))}
                            </div>
                          </div>
                        )}
                        {dq.packingPhotoUrls && dq.packingPhotoUrls.length > 0 && (
                          <div>
                            <p className="text-[10px] font-bold text-[var(--erp-muted)] mb-1">Warehouse Packing Proof ({dq.packingPhotoUrls.length})</p>
                            <div className="flex flex-wrap gap-2">
                              {dq.packingPhotoUrls.map((url, idx) => (
                                <button key={`${dq.id}-pk-${idx}`} type="button" onClick={() => setLightboxImage(url)} className="rounded-lg overflow-hidden border border-[var(--erp-border)] cursor-pointer">
                                  <SafeImage src={url} alt={`Pack Proof ${idx + 1}`} fallbackText="PACK" className="w-14 h-14 object-cover" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                        {dq.deliveryProofPhotoUrls && dq.deliveryProofPhotoUrls.length > 0 && (
                          <div>
                            <p className="text-[10px] font-bold text-[var(--erp-muted)] mb-1">Delivery Boy Proof ({dq.deliveryProofPhotoUrls.length})</p>
                            <div className="flex flex-wrap gap-2">
                              {dq.deliveryProofPhotoUrls.map((url, idx) => (
                                <button key={`${dq.id}-dp-${idx}`} type="button" onClick={() => setLightboxImage(url)} className="rounded-lg overflow-hidden border border-[var(--erp-border)] cursor-pointer">
                                  <SafeImage src={url} alt={`Delivery Proof ${idx + 1}`} fallbackText="DEL" className="w-14 h-14 object-cover" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Extension History */}
                    {dq.extensionHistory && dq.extensionHistory.length > 0 && (
                      <div className="p-2.5 rounded-lg bg-sky-500/10 border border-sky-500/25 text-[11px] space-y-0.5">
                        <div className="font-bold text-sky-700 dark:text-sky-300">Deadline Extension Log:</div>
                        {dq.extensionHistory.map((ext) => (
                          <div key={ext.id} className="text-[var(--erp-text)]">
                            {ext.extendedByName} extended until {new Date(ext.newExpiresAt).toLocaleString('en-IN')} · Reason: {ext.reason}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Reply Thread + Extend Window + Review / Credit Note */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <div className="p-3 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] space-y-2">
                        <span className="font-bold text-[var(--erp-text)] block">Shopkeeper Communication Thread ({dq.replies?.length || 0})</span>
                        <div className="space-y-1 max-h-36 overflow-y-auto">
                          {(dq.replies || []).map((rep) => (
                            <div key={rep.id} className="text-[11px] text-[var(--erp-text)]">
                              <strong>{rep.author} ({rep.role}):</strong> {rep.text}{' '}
                              <span className="text-[10px] text-[var(--erp-muted)]">({new Date(rep.timestamp).toLocaleString('en-IN')})</span>
                            </div>
                          ))}
                          {(!dq.replies || dq.replies.length === 0) && (
                            <p className="text-[11px] text-[var(--erp-muted)]">No replies posted yet.</p>
                          )}
                        </div>
                        <div className="flex gap-1.5 pt-1">
                          <input
                            type="text"
                            placeholder="Reply to shopkeeper..."
                            value={dqReplyMap[dq.id] || ''}
                            onChange={(e) => setDqReplyMap((p) => ({ ...p, [dq.id]: e.target.value }))}
                            className="mi-input flex-1"
                          />
                          <button
                            type="button"
                            disabled={dqBusyId === dq.id}
                            onClick={async () => {
                              const msg = (dqReplyMap[dq.id] || '').trim();
                              if (!msg) return;
                              setDqBusyId(dq.id);
                              const res = await replyDeliveryQuery(dq.id, msg);
                              setDqBusyId(null);
                              if (res.success) {
                                setDqReplyMap((p) => ({ ...p, [dq.id]: '' }));
                                notify(`Reply sent on ${dq.queryNumber}`);
                              } else {
                                setErrorBanner(res.error || 'Failed to reply');
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#13A89E] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Send className="w-3 h-3" /> Send
                          </button>
                        </div>

                        {isAdmin && !isClosed && (
                          <div className="pt-2 mt-2 border-t border-[var(--erp-border)] flex flex-wrap gap-1.5 items-center">
                            <select
                              value={dqExtendHoursMap[dq.id] ?? 24}
                              onChange={(e) => setDqExtendHoursMap((p) => ({ ...p, [dq.id]: Number(e.target.value) }))}
                              className="mi-input px-2 py-1"
                            >
                              <option value={24}>+24 Hours</option>
                              <option value={48}>+48 Hours</option>
                              <option value={72}>+72 Hours</option>
                            </select>
                            <input
                              type="text"
                              placeholder="Deadline extension reason..."
                              value={dqExtendReasonMap[dq.id] || ''}
                              onChange={(e) => setDqExtendReasonMap((p) => ({ ...p, [dq.id]: e.target.value }))}
                              className="mi-input flex-1 min-w-[140px]"
                            />
                            <button
                              type="button"
                              disabled={dqBusyId === dq.id}
                              onClick={async () => {
                                const reason = (dqExtendReasonMap[dq.id] || '').trim() || 'Additional verification requested by Admin';
                                setDqBusyId(dq.id);
                                const res = await extendDeliveryQueryDeadline(dq.id, {
                                  extendHours: dqExtendHoursMap[dq.id] ?? 24,
                                  reason,
                                });
                                setDqBusyId(null);
                                if (res.success) {
                                  setDqExtendReasonMap((p) => ({ ...p, [dq.id]: '' }));
                                  notify(`Extended deadline on ${dq.queryNumber}`);
                                } else {
                                  setErrorBanner(res.error || 'Extension failed');
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#142B3B] text-white font-bold cursor-pointer"
                            >
                              Extend Deadline
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="p-3 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] space-y-2">
                        <span className="font-bold text-[var(--erp-text)] block">Verification, Assignment &amp; Credit Note Resolution</span>
                        {dq.resolutionRemarks && (
                          <div className="p-2 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px]">
                            <strong>Resolution ({dq.resolutionDecision || dq.status}):</strong> {dq.resolutionRemarks}
                          </div>
                        )}
                        {!isClosed && (
                          <div className="space-y-2">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <select
                                value={assignedEmp}
                                onChange={(e) => setDqAssignMap((p) => ({ ...p, [dq.id]: e.target.value }))}
                                className="mi-input w-full"
                              >
                                <option value="">Assign Responsible Staff...</option>
                                {users
                                  .filter((u) => u.role !== 'RETAILER')
                                  .map((u) => (
                                    <option key={u.id} value={u.id}>
                                      {u.name} ({u.role})
                                    </option>
                                  ))}
                              </select>
                              <div className="relative">
                                <BadgeIndianRupee className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-[var(--erp-muted)]" />
                                <input
                                  type="number"
                                  min={0}
                                  placeholder="Optional Credit Note ₹"
                                  value={dqCreditMap[dq.id] || ''}
                                  onChange={(e) => setDqCreditMap((p) => ({ ...p, [dq.id]: e.target.value }))}
                                  className="mi-input w-full pl-8"
                                />
                              </div>
                            </div>
                            <input
                              type="text"
                              placeholder="Verification / Resolution remarks (mandatory on Resolve/Reject)..."
                              value={dqRemarksMap[dq.id] || ''}
                              onChange={(e) => setDqRemarksMap((p) => ({ ...p, [dq.id]: e.target.value }))}
                              className="mi-input w-full"
                            />
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                disabled={dqBusyId === dq.id}
                                onClick={async () => {
                                  setDqBusyId(dq.id);
                                  const res = await reviewDeliveryQuery(dq.id, {
                                    status: 'UNDER_REVIEW',
                                    responsibleEmployeeId: assignedEmp || undefined,
                                    resolutionRemarks: (dqRemarksMap[dq.id] || '').trim() || undefined,
                                  });
                                  setDqBusyId(null);
                                  if (res.success) notify(`${dq.queryNumber} moved to Under Review`);
                                  else setErrorBanner(res.error || 'Update failed');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 font-bold cursor-pointer"
                              >
                                Mark Under Review
                              </button>
                              <button
                                type="button"
                                disabled={dqBusyId === dq.id}
                                onClick={async () => {
                                  setDqBusyId(dq.id);
                                  const res = await reviewDeliveryQuery(dq.id, {
                                    status: 'WAITING_FOR_SHOPKEEPER',
                                    responsibleEmployeeId: assignedEmp || undefined,
                                    resolutionRemarks: (dqRemarksMap[dq.id] || '').trim() || undefined,
                                  });
                                  setDqBusyId(null);
                                  if (res.success) notify(`${dq.queryNumber} set Waiting for Shopkeeper`);
                                  else setErrorBanner(res.error || 'Update failed');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 font-bold cursor-pointer"
                              >
                                Wait Shopkeeper
                              </button>
                              <button
                                type="button"
                                disabled={dqBusyId === dq.id}
                                onClick={async () => {
                                  const rem = (dqRemarksMap[dq.id] || '').trim() || 'Verified and resolved by office.';
                                  const crnAmt = Number(dqCreditMap[dq.id] || 0);
                                  setDqBusyId(dq.id);
                                  const res = await reviewDeliveryQuery(dq.id, {
                                    status: 'RESOLVED',
                                    responsibleEmployeeId: assignedEmp || undefined,
                                    resolutionDecision: crnAmt > 0 ? 'CREDIT_NOTE_ISSUED' : 'APPROVED',
                                    resolutionRemarks: rem,
                                    creditNoteAmount: crnAmt > 0 ? crnAmt : undefined,
                                    creditNoteReason: crnAmt > 0 ? rem : undefined,
                                  });
                                  setDqBusyId(null);
                                  if (res.success) notify(`${dq.queryNumber} Resolved${crnAmt > 0 ? ` + Credit Note ₹${crnAmt}` : ''}`);
                                  else setErrorBanner(res.error || 'Failed to resolve');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Resolve {Number(dqCreditMap[dq.id] || 0) > 0 ? `& Credit Note` : ''}
                              </button>
                              <button
                                type="button"
                                disabled={dqBusyId === dq.id}
                                onClick={async () => {
                                  const rem = (dqRemarksMap[dq.id] || '').trim() || 'Rejected after packing & delivery photo audit.';
                                  setDqBusyId(dq.id);
                                  const res = await reviewDeliveryQuery(dq.id, {
                                    status: 'REJECTED',
                                    responsibleEmployeeId: assignedEmp || undefined,
                                    resolutionDecision: 'REJECTED',
                                    resolutionRemarks: rem,
                                  });
                                  setDqBusyId(null);
                                  if (res.success) notify(`${dq.queryNumber} Rejected`);
                                  else setErrorBanner(res.error || 'Failed to reject');
                                }}
                                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Reject
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 1: COMPLAINTS */}
      {subView === 'COMPLAINTS' && (
        <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs space-y-4">
          {/* Quick Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--erp-border)] pb-3 text-xs font-bold">
            {(
              [
                { key: 'ALL', label: `All (${complaints.length})` },
                { key: 'PENDING', label: `Pending (${pendingCount})` },
                { key: 'UNDER_REVIEW', label: `Under Review (${underReviewCount})` },
                { key: 'RESOLVED', label: `Resolved (${resolvedCount})` },
                { key: 'REJECTED', label: `Rejected (${rejectedCount})` },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setQuickTab(t.key)}
                className={`px-3 py-1.5 rounded-xl cursor-pointer transition ${
                  quickTab === t.key
                    ? 'bg-[#13A89E] text-white'
                    : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] hover:opacity-80'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--erp-muted)]" />
              <input
                type="text"
                placeholder="शिकायत नं., दुकानदार, प्रोडक्ट, ऑर्डर खोजें..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="mi-input w-full pl-9 pr-3 py-1.5 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="mi-input px-3 py-1.5 text-xs font-semibold"
            >
              <option value="ALL">सभी स्थितियां ({complaints.length})</option>
              {COMPLAINT_STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          {filteredComplaints.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--erp-muted)] border border-dashed border-[var(--erp-border)] rounded-xl">
              इस फ़िल्टर में कोई शिकायत नहीं मिली।
            </div>
          ) : (
            <div className="space-y-4">
              {filteredComplaints.map((c) => {
                const photos = getComplaintPhotos(c);
                const linkedOrder = c.relatedOrderId ? orders.find((o) => o.id === c.relatedOrderId) : undefined;
                const isClosed = c.status === 'RESOLVED' || c.status === 'REJECTED';
                return (
                  <div
                    key={c.id}
                    className="p-4 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/50 space-y-3 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 flex-1 min-w-[240px]">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-black text-[var(--erp-text)]">{c.complaintNumber}</span>
                          {c.deliveryQueryId && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold text-[10px]">
                              24h Delivery Query
                            </span>
                          )}
                          <span className="text-[var(--erp-muted)]">· {c.category.replace(/_/g, ' ')}</span>
                          <span
                            className={`font-bold ${
                              c.priority === 'URGENT' || c.priority === 'HIGH' ? 'text-rose-600' : 'text-amber-600'
                            }`}
                          >
                            · {c.priority}
                          </span>
                          <span className="text-[11px] text-[var(--erp-muted)] inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {new Date(c.createdAt).toLocaleString('en-IN')}
                          </span>
                        </div>

                        <p className="font-bold text-[var(--erp-text)] text-sm">
                          {c.retailerName} ({c.contactNumber})
                        </p>
                        <p className="text-[var(--erp-text)]">{c.description}</p>

                        <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-mono text-[var(--erp-muted)]">
                          {(linkedOrder?.orderNumber || c.relatedOrderId) && (
                            <span>Order: {linkedOrder?.orderNumber || c.relatedOrderId}</span>
                          )}
                          {c.relatedInvoiceNumber && <span>Bill: {c.relatedInvoiceNumber}</span>}
                          {c.productName && (
                            <span className="inline-flex items-center gap-1 text-[#13A89E] font-semibold">
                              <Package className="w-3 h-3" /> {c.productName}
                            </span>
                          )}
                          {(c.shortageQty ?? 0) > 0 && (
                            <span className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-600 font-bold">
                              Shortage Qty: {c.shortageQty}
                            </span>
                          )}
                        </div>

                        {photos.length > 0 && (
                          <div className="pt-2">
                            <span className="text-[10px] font-bold text-[var(--erp-muted)] inline-flex items-center gap-1 mb-1">
                              <ImageIcon className="w-3 h-3" /> Evidence Photos ({photos.length})
                            </span>
                            <div className="flex flex-wrap gap-2">
                              {photos.map((url, idx) => (
                                <button
                                  key={`${c.id}-img-${idx}`}
                                  type="button"
                                  onClick={() => setLightboxImage(url)}
                                  className="cursor-pointer rounded-lg overflow-hidden border border-[var(--erp-border)] hover:ring-2 hover:ring-[#13A89E]"
                                >
                                  <SafeImage
                                    src={url}
                                    alt={`Proof ${idx + 1}`}
                                    fallbackText="IMG"
                                    className="w-16 h-16 object-cover"
                                  />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {c.resolutionRemarks && (
                          <div className="mt-2 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px]">
                            <strong>Resolution Remarks:</strong> {c.resolutionRemarks}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={c.status}
                          onChange={(e) =>
                            handleAssignAndStatus(c.id, { status: e.target.value }, `स्थिति ${e.target.value} अपडेट!`)
                          }
                          className="mi-input px-2.5 py-1.5 font-bold"
                        >
                          {COMPLAINT_STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>

                        <select
                          value={c.assignedToUserId || ''}
                          onChange={(e) =>
                            handleAssignAndStatus(
                              c.id,
                              { assignedToUserId: e.target.value, status: 'ASSIGNED' },
                              'स्टाफ को शिकायत असाइन की गई!'
                            )
                          }
                          className="mi-input px-2.5 py-1.5 font-semibold"
                        >
                          <option value="">स्टाफ चुनें...</option>
                          {users
                            .filter((u) => u.role !== 'RETAILER')
                            .map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name} ({u.role})
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>

                    {/* Resolution Action Bar */}
                    {!isClosed && (
                      <div className="p-2.5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          placeholder="Resolution / Rejection Remarks (दुकानदार को दिखेगा)..."
                          value={resolutionRemarksMap[c.id] || ''}
                          onChange={(e) =>
                            setResolutionRemarksMap((p) => ({ ...p, [c.id]: e.target.value }))
                          }
                          className="mi-input flex-1 min-w-[200px]"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const remarks = (resolutionRemarksMap[c.id] || '').trim() || 'Query resolved by office.';
                            await handleAssignAndStatus(
                              c.id,
                              { status: 'RESOLVED', resolutionRemarks: remarks, customerReply: remarks },
                              `${c.complaintNumber} Resolved!`
                            );
                            setResolutionRemarksMap((p) => ({ ...p, [c.id]: '' }));
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const remarks =
                              (resolutionRemarksMap[c.id] || '').trim() || 'Rejected after delivery verification.';
                            await handleAssignAndStatus(
                              c.id,
                              { status: 'REJECTED', resolutionRemarks: remarks, customerReply: remarks },
                              `${c.complaintNumber} Rejected!`
                            );
                            setResolutionRemarksMap((p) => ({ ...p, [c.id]: '' }));
                          }}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    )}

                    {/* Internal Notes & Customer Replies */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--erp-border)]">
                      <div className="space-y-1.5 bg-[var(--erp-surface)] p-3 rounded-xl border border-[var(--erp-border)]">
                        <span className="font-bold text-[var(--erp-text)] block">आंतरिक जांच नोट (Internal Only)</span>
                        {c.internalNotes.map((n) => (
                          <div key={n.id} className="text-[11px] text-[var(--erp-muted)]">
                            <strong>{n.author}:</strong> {n.text}
                          </div>
                        ))}
                        <div className="flex gap-1.5 pt-1">
                          <input
                            type="text"
                            placeholder="टीम नोट लिखें..."
                            value={internalNoteMap[c.id] || ''}
                            onChange={(e) => setInternalNoteMap((p) => ({ ...p, [c.id]: e.target.value }))}
                            className="mi-input flex-1"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const txt = (internalNoteMap[c.id] || '').trim();
                              if (!txt) return;
                              await handleAssignAndStatus(c.id, { internalNote: txt }, 'आंतरिक नोट सेव!');
                              setInternalNoteMap((p) => ({ ...p, [c.id]: '' }));
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#142B3B] text-white font-bold cursor-pointer"
                          >
                            सेव
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5 bg-[var(--erp-surface)] p-3 rounded-xl border border-[var(--erp-border)]">
                        <span className="font-bold text-[var(--erp-text)] block">दुकानदार को उत्तर (Reply to Shopkeeper)</span>
                        {c.customerReplies.map((r) => (
                          <div key={r.id} className="text-[11px] text-[var(--erp-text)]">
                            <strong>
                              {r.author} ({r.role}):
                            </strong>{' '}
                            {r.text}
                          </div>
                        ))}
                        <div className="flex gap-1.5 pt-1">
                          <input
                            type="text"
                            placeholder="ग्राहक को जवाब भेजें..."
                            value={replyMap[c.id] || ''}
                            onChange={(e) => setReplyMap((p) => ({ ...p, [c.id]: e.target.value }))}
                            className="mi-input flex-1"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const txt = (replyMap[c.id] || '').trim();
                              if (!txt) return;
                              await handleAssignAndStatus(c.id, { customerReply: txt }, 'ग्राहक को उत्तर भेजा गया!');
                              setReplyMap((p) => ({ ...p, [c.id]: '' }));
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#13A89E] text-white font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            <span>भेजें</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: 8-STAGE RETURNS WORKFLOW */}
      {subView === 'RETURNS' && (
        <div className="bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] p-5 shadow-xs space-y-3">
          {returns.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--erp-muted)]">कोई वापसी प्रविष्टि नहीं है।</div>
          ) : (
            <div className="overflow-x-auto border border-[var(--erp-border)] rounded-xl">
              <table className="w-full mi-table text-left text-xs">
                <thead>
                  <tr>
                    <th className="p-3">दुकानदार व गाँव</th>
                    <th className="p-3">उत्पाद व मात्रा</th>
                    <th className="p-3">कारण / रिपोर्टर</th>
                    <th className="p-3 text-right">क्रेडिट राशि</th>
                    <th className="p-3">8-स्टेज वापसी स्थिति बदलें</th>
                  </tr>
                </thead>
                <tbody>
                  {returns.map((r) => (
                    <tr key={r.id}>
                      <td className="p-3">
                        <div className="font-bold text-[var(--erp-text)]">{r.retailerName}</div>
                        <div className="text-[11px] text-[var(--erp-muted)]">{r.village}</div>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-[var(--erp-text)]">{r.productName}</div>
                        <div className="text-[11px] font-mono text-[var(--erp-muted)]">मात्रा: {r.quantity}</div>
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-rose-600">{r.reason}</div>
                        <div className="text-[11px] text-[var(--erp-muted)]">
                          {r.reporterName} ({r.reportedByRole})
                        </div>
                      </td>
                      <td className="p-3 text-right font-mono font-bold tabular-nums">
                        ₹{r.creditAmount.toLocaleString('en-IN')}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <select
                            value={r.status}
                            onChange={async (e) => {
                              await updateReturnStatus(r.id, e.target.value as ReturnWorkflowStatus);
                              notify(`${r.retailerName} वापसी स्थिति ${e.target.value} पर अपडेट हुई!`);
                            }}
                            className="mi-input px-2.5 py-1.5 font-semibold"
                          >
                            {RETURN_STAGE_OPTIONS.map((st) => (
                              <option key={st.value} value={st.value}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                          {r.reviewedBy && (
                            <span className="text-[10px] text-[var(--erp-muted)] flex items-center gap-0.5">
                              <UserCheck className="w-3 h-3" /> {r.reviewedBy}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Photo Gallery Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div className="relative max-w-2xl w-full bg-[var(--erp-surface)] rounded-2xl p-3" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="absolute top-3 right-3 p-1.5 rounded-full bg-black/70 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img src={lightboxImage} alt="Complaint Proof" className="w-full max-h-[75vh] object-contain rounded-xl" />
          </div>
        </div>
      )}
    </div>
  );
};
