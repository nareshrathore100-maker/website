import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  History,
  Mail,
  MapPin,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { KycDocType, KycDocumentSummary, KycStatus, Retailer } from '../../types';
import { isAdminRole } from '../../types';

type KycTab =
  | 'NEW_REGISTRATION'
  | 'PENDING_KYC'
  | 'UNDER_VERIFICATION'
  | 'APPROVED'
  | 'REJECTED'
  | 'INCOMPLETE_DOCUMENTS';

const KYC_DOC_LABELS: Record<KycDocType, string> = {
  SHOP_PHOTO: 'Shop Photo (दुकान की फोटो)',
  OWNER_PHOTO: 'Shopkeeper Photo (मालिक की फोटो)',
  AADHAAR_FRONT: 'Aadhaar Front (आधार फ्रंट)',
  AADHAAR_BACK: 'Aadhaar Back (आधार बैक)',
  PAN_CARD: 'PAN Card (पैन कार्ड)',
  GST_CERTIFICATE: 'GST Certificate (वैकल्पिक)',
};

const ALL_DOC_TYPES: KycDocType[] = [
  'SHOP_PHOTO',
  'OWNER_PHOTO',
  'AADHAAR_FRONT',
  'AADHAAR_BACK',
  'PAN_CARD',
  'GST_CERTIFICATE',
];

function resolveKycTabForRetailer(r: Retailer): KycTab {
  if (r.kycStatus) return r.kycStatus;
  if (r.status === 'APPROVED') return 'APPROVED';
  if (r.status === 'BLOCKED' || r.applicationStatus === 'REJECTED') return 'REJECTED';
  if (r.applicationStatus === 'MORE_INFO_REQUIRED') return 'INCOMPLETE_DOCUMENTS';
  if (r.applicationStatus === 'UNDER_REVIEW') return 'UNDER_VERIFICATION';
  if (r.kycDocuments && r.kycDocuments.length > 0) return 'PENDING_KYC';
  return 'NEW_REGISTRATION';
}

function getKycBadgeStyle(status: KycTab): string {
  switch (status) {
    case 'APPROVED':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800';
    case 'UNDER_VERIFICATION':
      return 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/30 dark:text-sky-300 dark:border-sky-800';
    case 'INCOMPLETE_DOCUMENTS':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800';
    case 'REJECTED':
      return 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-800';
    default:
      return 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/30 dark:text-teal-300 dark:border-teal-800';
  }
}

export const ShopkeeperKycVerificationPanel: React.FC = () => {
  const {
    currentUser,
    retailers,
    villages,
    beats,
    users,
    verifyShopkeeperKyc,
    resendWelcomeEmail,
    fetchProtectedKycBlobUrl,
  } = useApp();

  const isAdmin = isAdminRole(currentUser.role);
  const [activeTab, setActiveTab] = useState<KycTab>('NEW_REGISTRATION');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRetailerId, setSelectedRetailerId] = useState<string>('');
  const [villageIdInput, setVillageIdInput] = useState('');
  const [creditLimitInput, setCreditLimitInput] = useState('50000');
  const [beatIdInput, setBeatIdInput] = useState('');
  const [salesmanIdInput, setSalesmanIdInput] = useState('');
  const [loginIdInput, setLoginIdInput] = useState('');
  const [remarksInput, setRemarksInput] = useState('');
  const [missingDocsSelected, setMissingDocsSelected] = useState<KycDocType[]>([]);
  const [actionBusy, setActionBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Authenticated Lightbox Preview
  const [previewDoc, setPreviewDoc] = useState<{
    doc: KycDocumentSummary;
    blobUrl: string;
    mimeType: string;
  } | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);

  const tabCounts = useMemo(() => {
    const counts: Record<KycTab, number> = {
      NEW_REGISTRATION: 0,
      PENDING_KYC: 0,
      UNDER_VERIFICATION: 0,
      APPROVED: 0,
      REJECTED: 0,
      INCOMPLETE_DOCUMENTS: 0,
    };
    retailers.forEach((r) => {
      counts[resolveKycTabForRetailer(r)] += 1;
    });
    return counts;
  }, [retailers]);

  const filteredRetailers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return retailers.filter((r) => {
      if (resolveKycTabForRetailer(r) !== activeTab) return false;
      if (!q) return true;
      return (
        r.shopName.toLowerCase().includes(q) ||
        r.ownerName.toLowerCase().includes(q) ||
        r.phone.includes(q) ||
        (r.village || '').toLowerCase().includes(q) ||
        (r.email || '').toLowerCase().includes(q) ||
        (r.retailerCode || '').toLowerCase().includes(q)
      );
    });
  }, [retailers, activeTab, searchQuery]);

  const selectedRetailer = useMemo(() => {
    return (
      filteredRetailers.find((r) => r.id === selectedRetailerId) ||
      retailers.find((r) => r.id === selectedRetailerId) ||
      filteredRetailers[0] ||
      null
    );
  }, [filteredRetailers, retailers, selectedRetailerId]);

  useEffect(() => {
    if (!selectedRetailer) return;
    setVillageIdInput(selectedRetailer.villageId || '');
    setCreditLimitInput(String(selectedRetailer.requestedCreditLimit || selectedRetailer.creditLimit || 50000));
    setBeatIdInput(selectedRetailer.beatId || '');
    setSalesmanIdInput(selectedRetailer.assignedSalesmanId || '');
    setLoginIdInput(selectedRetailer.loginId || `ret_${selectedRetailer.phone.slice(-6)}`);
    setRemarksInput('');
    setMissingDocsSelected((selectedRetailer.missingDocumentsRequested as KycDocType[]) || []);
  }, [selectedRetailer?.id]);

  useEffect(() => {
    return () => {
      if (previewDoc?.blobUrl) {
        URL.revokeObjectURL(previewDoc.blobUrl);
      }
    };
  }, [previewDoc]);

  const handleOpenPreview = async (doc: KycDocumentSummary) => {
    setLoadingPreviewId(doc.id);
    const res = await fetchProtectedKycBlobUrl(doc.id, false);
    setLoadingPreviewId(null);
    if (!res) {
      setFeedback({ ok: false, msg: 'KYC दस्तावेज़ डिक्रिप्ट/लोड करने में असमर्थ। कृपया अनुमति जाँचें।' });
      return;
    }
    if (previewDoc?.blobUrl) URL.revokeObjectURL(previewDoc.blobUrl);
    setPreviewDoc({ doc, blobUrl: res.url, mimeType: res.mimeType });
  };

  const handleDownloadDoc = async (doc: KycDocumentSummary) => {
    const res = await fetchProtectedKycBlobUrl(doc.id, true);
    if (!res) {
      setFeedback({ ok: false, msg: 'दस्तावेज डाउनलोड विफल रहा।' });
      return;
    }
    const a = document.createElement('a');
    a.href = res.url;
    a.download = doc.originalName || `${doc.docType}.bin`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(res.url), 1500);
  };

  const handleKycDecision = async (decision: 'UNDER_VERIFICATION' | 'APPROVE' | 'REJECT' | 'REQUEST_MISSING_DOCS') => {
    if (!selectedRetailer) return;
    if (decision === 'REJECT' && !remarksInput.trim()) {
      setFeedback({ ok: false, msg: 'Reject करने के लिए स्पष्ट कारण (Remarks) लिखना अनिवार्य है।' });
      return;
    }
    if (decision === 'REQUEST_MISSING_DOCS' && missingDocsSelected.length === 0 && !remarksInput.trim()) {
      setFeedback({ ok: false, msg: 'कृपया कम से कम एक आवश्यक दस्तावेज़ चुनें या Remarks लिखें।' });
      return;
    }

    setActionBusy(true);
    setFeedback(null);
    const res = await verifyShopkeeperKyc(selectedRetailer.id, {
      decision,
      remarks: remarksInput.trim() || undefined,
      missingDocs: decision === 'REQUEST_MISSING_DOCS' ? missingDocsSelected : undefined,
      villageId: villageIdInput || undefined,
      approvedCreditLimit: isAdmin ? Number(creditLimitInput || 50000) : undefined,
      loginId: loginIdInput.trim() || undefined,
      assignedBeatId: beatIdInput || undefined,
      assignedSalesmanId: salesmanIdInput || undefined,
    });
    setActionBusy(false);

    if (!res.success) {
      setFeedback({ ok: false, msg: res.error || 'KYC action failed' });
      return;
    }
    const emailMsg =
      decision === 'APPROVE' && res.welcomeEmailLog
        ? ` | Welcome Email: ${res.welcomeEmailLog.status} (${res.welcomeEmailLog.toEmail})`
        : '';
    setFeedback({
      ok: true,
      msg: `KYC ${decision.replace(/_/g, ' ')} सफलतापूर्वक सेव हो गया${emailMsg}`,
    });
  };

  const handleResendWelcome = async () => {
    if (!selectedRetailer) return;
    setActionBusy(true);
    const res = await resendWelcomeEmail(selectedRetailer.id);
    setActionBusy(false);
    if (!res.success) {
      setFeedback({ ok: false, msg: res.error || 'Failed to resend welcome email' });
      return;
    }
    setFeedback({
      ok: true,
      msg: `Welcome Email Status: ${res.welcomeEmailLog?.status} (${res.welcomeEmailLog?.toEmail})${
        res.welcomeEmailLog?.errorReason ? ` — ${res.welcomeEmailLog.errorReason}` : ''
      }`,
    });
  };

  const toggleMissingDoc = (dt: KycDocType) => {
    setMissingDocsSelected((prev) => (prev.includes(dt) ? prev.filter((x) => x !== dt) : [...prev, dt]));
  };

  const activeSalesmen = useMemo(() => users.filter((u) => u.role === 'SALESMAN' && !u.isDisabled), [users]);

  return (
    <div className="space-y-4 text-xs">
      {/* Header & Tabs */}
      <div className="mi-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-[var(--erp-text)] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#13A89E]" />
              <span>Shopkeeper KYC Verification &amp; Onboarding</span>
            </h2>
            <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
              AES-256 एन्क्रिप्टेड KYC दस्तावेज जांच, Master Village सत्यापन, स्वीकृति व स्वचालित Welcome Email।
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--erp-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search shop, owner, phone, village..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'NEW_REGISTRATION', label: 'New Registrations' },
              { id: 'PENDING_KYC', label: 'Pending KYC' },
              { id: 'UNDER_VERIFICATION', label: 'Under Verification' },
              { id: 'APPROVED', label: 'Approved' },
              { id: 'REJECTED', label: 'Rejected' },
              { id: 'INCOMPLETE_DOCUMENTS', label: 'Incomplete Documents' },
            ] as Array<{ id: KycTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setSelectedRetailerId('');
              }}
              className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                activeTab === t.id
                  ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                  : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border border-[var(--erp-border)] hover:text-[var(--erp-text)]'
              }`}
            >
              <span>{t.label}</span>
              <span className="px-1.5 py-0.5 rounded-md text-[10px] bg-black/15 dark:bg-white/15">
                {tabCounts[t.id]}
              </span>
            </button>
          ))}
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl border font-semibold ${
              feedback.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-200'
            }`}
          >
            {feedback.msg}
          </div>
        )}
      </div>

      {/* Master-Detail Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Queue */}
        <div className="lg:col-span-4 mi-card p-3 space-y-2 max-h-[680px] overflow-y-auto">
          <div className="px-1 py-1 font-bold text-[11px] uppercase text-[var(--erp-muted)]">
            Queue ({filteredRetailers.length})
          </div>
          {filteredRetailers.length === 0 ? (
            <div className="p-6 text-center text-[var(--erp-muted)] rounded-xl bg-[var(--erp-surface-2)]">
              इस श्रेणी में कोई दुकानदार उपलब्ध नहीं है।
            </div>
          ) : (
            filteredRetailers.map((r) => {
              const status = resolveKycTabForRetailer(r);
              const isSelected = selectedRetailer?.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRetailerId(r.id)}
                  className={`w-full text-left p-3 rounded-xl border transition cursor-pointer space-y-1 ${
                    isSelected
                      ? 'border-[#13A89E] bg-[#13A89E]/10'
                      : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)] hover:border-[#13A89E]/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-[var(--erp-text)] truncate">{r.shopName}</div>
                    <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold shrink-0 ${getKycBadgeStyle(status)}`}>
                      {status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--erp-muted)]">
                    {r.ownerName} · {r.phone}
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-[var(--erp-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#13A89E]" />
                      {r.village || 'No Village'}
                    </span>
                    <span>{(r.kycDocuments || []).length}/6 Docs</span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Detail Panel */}
        <div className="lg:col-span-8">
          {!selectedRetailer ? (
            <div className="mi-card p-10 text-center text-[var(--erp-muted)]">
              जांच और सत्यापन के लिए बाईं सूची से किसी दुकानदार को चुनें।
            </div>
          ) : (
            <div className="mi-card p-5 space-y-5">
              {/* Top Shopkeeper Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--erp-border)] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-black text-[var(--erp-text)]">{selectedRetailer.shopName}</h3>
                    {selectedRetailer.retailerCode && (
                      <span className="px-2 py-0.5 rounded bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-mono text-[10px] font-bold">
                        {selectedRetailer.retailerCode}
                      </span>
                    )}
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${getKycBadgeStyle(resolveKycTabForRetailer(selectedRetailer))}`}>
                      {resolveKycTabForRetailer(selectedRetailer).replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--erp-muted)] mt-1">
                    Owner: <strong className="text-[var(--erp-text)]">{selectedRetailer.ownerName}</strong> · Mobile:{' '}
                    <strong>{selectedRetailer.phone}</strong> · Email:{' '}
                    <strong>{selectedRetailer.email || 'Not Provided'}</strong>
                  </div>
                  <div className="text-[11px] text-[var(--erp-muted)] mt-0.5">
                    Address: {selectedRetailer.address} · Village: <strong>{selectedRetailer.village}</strong>
                    {selectedRetailer.pincode ? ` (${selectedRetailer.pincode})` : ''}
                  </div>
                </div>

                {selectedRetailer.status === 'APPROVED' && (
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleResendWelcome()}
                    className="mi-btn-outline px-3 py-2 text-xs inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5 text-[#13A89E]" />
                    <span>Resend Welcome Email</span>
                  </button>
                )}
              </div>

              {/* Masked IDs, Consent & Welcome Email Status */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                  <span className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block">Aadhaar (Masked)</span>
                  <strong className="font-mono">{selectedRetailer.aadharCard || selectedRetailer.aadharNumber || 'Not Provided'}</strong>
                </div>
                <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                  <span className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block">PAN (Masked)</span>
                  <strong className="font-mono">{selectedRetailer.panCard || selectedRetailer.panNumber || 'Not Provided'}</strong>
                </div>
                <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                  <span className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block">KYC Consent</span>
                  <strong className={selectedRetailer.kycConsentGiven ? 'text-emerald-600' : 'text-amber-600'}>
                    {selectedRetailer.kycConsentGiven ? 'Consent Given' : 'Legacy / Pending'}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                  <span className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block">Welcome Email</span>
                  <strong className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-[#13A89E]" />
                    <span>{selectedRetailer.welcomeEmailStatus || 'NOT_SENT'}</span>
                  </strong>
                </div>
              </div>

              {/* Uploaded KYC Documents Grid (AES-256 Encrypted) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs uppercase text-[var(--erp-muted)]">
                    Encrypted KYC Documents ({(selectedRetailer.kycDocuments || []).length})
                  </h4>
                  <span className="text-[10px] text-[#13A89E] font-bold">AES-256-GCM Encrypted at Rest</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {ALL_DOC_TYPES.map((dt) => {
                    const doc = (selectedRetailer.kycDocuments || []).find((d) => d.docType === dt);
                    return (
                      <div
                        key={dt}
                        className={`p-3 rounded-xl border space-y-2 ${
                          doc
                            ? 'border-[var(--erp-border)] bg-[var(--erp-surface-2)]'
                            : 'border-dashed border-[var(--erp-border)] bg-[var(--erp-surface)] opacity-75'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-bold text-[11px] text-[var(--erp-text)]">{KYC_DOC_LABELS[dt]}</div>
                          {doc ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                              {doc.status}
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-bold">
                              Missing
                            </span>
                          )}
                        </div>
                        {doc ? (
                          <>
                            <div className="text-[10px] text-[var(--erp-muted)] truncate">
                              {doc.originalName} · {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB
                            </div>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                disabled={loadingPreviewId === doc.id}
                                onClick={() => void handleOpenPreview(doc)}
                                className="flex-1 px-2 py-1.5 rounded-lg bg-[#142B3B] hover:bg-[#13A89E] text-white font-bold text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                <span>{loadingPreviewId === doc.id ? 'Decrypting...' : 'Preview'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDownloadDoc(doc)}
                                className="px-2 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] hover:bg-[var(--erp-surface-2)] font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                                title="Download Document"
                              >
                                <Download className="w-3 h-3" />
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="text-[10px] text-[var(--erp-muted)]">Not uploaded yet</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Verification Form Controls */}
              <div className="p-4 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-3">
                <h4 className="font-bold text-xs text-[var(--erp-text)] flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-[#13A89E]" />
                  <span>Village Verification &amp; Approval Configuration</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1">
                      Village Master *
                    </label>
                    <select
                      value={villageIdInput}
                      onChange={(e) => setVillageIdInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)]"
                    >
                      <option value="">-- Select Master Village --</option>
                      {villages
                        .filter((v) => v.isActive !== false)
                        .map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name} {v.pincode ? `(${v.pincode})` : ''}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1">
                      Login ID
                    </label>
                    <input
                      type="text"
                      value={loginIdInput}
                      onChange={(e) => setLoginIdInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1">
                      Assign Beat (Admin/Biller Only)
                    </label>
                    <select
                      value={beatIdInput}
                      onChange={(e) => setBeatIdInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)]"
                    >
                      <option value="">-- Select Beat --</option>
                      {beats.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1">
                      {isAdmin ? 'Approved Credit Limit (₹)' : 'Assigned Salesman'}
                    </label>
                    {isAdmin ? (
                      <input
                        type="number"
                        value={creditLimitInput}
                        onChange={(e) => setCreditLimitInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] font-mono"
                      />
                    ) : (
                      <select
                        value={salesmanIdInput}
                        onChange={(e) => setSalesmanIdInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)]"
                      >
                        <option value="">-- Select Salesman --</option>
                        {activeSalesmen.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                {/* Missing Documents Checklist */}
                <div>
                  <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1.5">
                    Select Missing / Re-upload Documents (for &quot;Request Missing Docs&quot;)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {ALL_DOC_TYPES.map((dt) => (
                      <label
                        key={dt}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] cursor-pointer text-[11px]"
                      >
                        <input
                          type="checkbox"
                          checked={missingDocsSelected.includes(dt)}
                          onChange={() => toggleMissingDoc(dt)}
                        />
                        <span>{dt.replace(/_/g, ' ')}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1">
                    Verification / Rejection / Missing Doc Remarks
                  </label>
                  <textarea
                    rows={2}
                    value={remarksInput}
                    onChange={(e) => setRemarksInput(e.target.value)}
                    placeholder="सत्यापन टिप्पणी या अस्वीकृति का कारण लिखें..."
                    className="w-full px-3 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)]"
                  />
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleKycDecision('UNDER_VERIFICATION')}
                    className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Mark Under Verification</span>
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleKycDecision('REQUEST_MISSING_DOCS')}
                    className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Request Missing Documents</span>
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleKycDecision('REJECT')}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Reject KYC</span>
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={() => void handleKycDecision('APPROVE')}
                    className="ml-auto px-4 py-2 rounded-xl bg-[#13A89E] hover:bg-[#0F8E85] text-white font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve KYC &amp; Send Welcome Email</span>
                  </button>
                </div>
              </div>

              {/* KYC Audit Trail */}
              <div className="space-y-2">
                <h4 className="font-bold text-xs uppercase text-[var(--erp-muted)] flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#13A89E]" />
                  <span>KYC Verification Audit History ({(selectedRetailer.kycHistory || []).length})</span>
                </h4>
                <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                  {(selectedRetailer.kycHistory || []).map((h) => (
                    <div
                      key={h.id}
                      className="p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-start justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold text-[var(--erp-text)]">{h.action.replace(/_/g, ' ')}</span>
                        <span className="text-[10px] text-[var(--erp-muted)] ml-2">
                          by {h.actorName} ({h.actorRole})
                        </span>
                        {h.remarks && <div className="text-[11px] text-[var(--erp-muted)] mt-0.5">{h.remarks}</div>}
                      </div>
                      <span className="font-mono text-[10px] text-[var(--erp-muted)] shrink-0">
                        {new Date(h.timestamp).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                  {(selectedRetailer.kycHistory || []).length === 0 && (
                    <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] text-[var(--erp-muted)]">
                      अभी कोई KYC audit history प्रविष्टि नहीं है।
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Secure Lightbox Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 p-4">
          <div className="w-full max-w-4xl bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-3.5 border-b border-[var(--erp-border)] flex items-center justify-between gap-2">
              <div>
                <div className="font-bold text-sm text-[var(--erp-text)]">
                  {KYC_DOC_LABELS[previewDoc.doc.docType]} — {previewDoc.doc.originalName}
                </div>
                <div className="text-[10px] text-[var(--erp-muted)]">
                  Decrypted in-memory session stream · Do not share publicly
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadDoc(previewDoc.doc)}
                  className="mi-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 rounded-lg border border-[var(--erp-border)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 flex-1 overflow-auto flex items-center justify-center bg-slate-950/60">
              {previewDoc.mimeType.includes('pdf') ? (
                <iframe
                  src={previewDoc.blobUrl}
                  title={previewDoc.doc.originalName}
                  className="w-full h-[70vh] rounded-lg bg-white"
                />
              ) : (
                <img
                  src={previewDoc.blobUrl}
                  alt={previewDoc.doc.originalName}
                  className="max-h-[72vh] max-w-full object-contain rounded-lg shadow-lg"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
