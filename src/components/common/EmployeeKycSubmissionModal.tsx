import React, { useEffect, useState } from 'react';
import { ShieldCheck, Upload, X, CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { EmployeeKycDocType, EmployeeKycDocumentSummary } from '../../types';

interface EmployeeKycSubmissionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const DOC_LABELS: Record<EmployeeKycDocType, string> = {
  AADHAAR_FRONT: 'Aadhaar Card (Front)',
  AADHAAR_BACK: 'Aadhaar Card (Back)',
  PAN_CARD: 'PAN Card',
  DRIVING_LICENCE: 'Driving Licence',
  PASSPORT_PHOTO: 'Passport Size Photo',
  POLICE_VERIFICATION: 'Police Verification Certificate',
  CANCELLED_CHEQUE: 'Cancelled Cheque / Bank Passbook',
  OTHER_ID: 'Other Identity Proof',
};

export const EmployeeKycSubmissionModal: React.FC<EmployeeKycSubmissionModalProps> = ({ isOpen, onClose }) => {
  const { currentUser, employeeKycRules, uploadEmployeeKycDoc } = useApp();
  const [docs, setDocs] = useState<EmployeeKycDocumentSummary[]>(currentUser.employeeKycDocuments || []);
  const [docType, setDocType] = useState<EmployeeKycDocType>('AADHAAR_FRONT');
  const [docNumber, setDocNumber] = useState('');
  const [consentGiven, setConsentGiven] = useState(true);
  const [fileInfo, setFileInfo] = useState<{ name: string; mimeType: string; sizeBytes: number; base64Data: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const loadMyKyc = async () => {
      try {
        const token = localStorage.getItem('vyapar_token') || '';
        const resp = await fetch('/api/employee-kyc/my', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          credentials: 'include',
        });
        if (resp.ok) {
          const data = (await resp.json()) as { documents?: EmployeeKycDocumentSummary[] };
          if (data.documents) setDocs(data.documents);
        }
      } catch {
        // fallback to bootstrap docs
      }
    };
    void loadMyKyc();
  }, [isOpen]);

  if (!isOpen) return null;

  const roleConfig = employeeKycRules?.rolesConfig?.[currentUser.role] || {
    requiredDocs: ['AADHAAR_FRONT', 'PAN_CARD', 'PASSPORT_PHOTO'] as EmployeeKycDocType[],
    optionalDocs: ['DRIVING_LICENCE'] as EmployeeKycDocType[],
    requireConsent: true,
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setMsg({ type: 'err', text: 'File size must be 4 MB or less (PNG, JPG, PDF).' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setFileInfo({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        base64Data: base64,
      });
      setMsg(null);
    };
    reader.readAsDataURL(file);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileInfo) {
      setMsg({ type: 'err', text: 'Please select a document image or PDF first.' });
      return;
    }
    if (roleConfig.requireConsent && !consentGiven) {
      setMsg({ type: 'err', text: 'Please confirm KYC storage consent before uploading.' });
      return;
    }
    setSubmitting(true);
    const res = await uploadEmployeeKycDoc({
      docType,
      docNumber: docNumber.trim() || undefined,
      originalName: fileInfo.name,
      fileDataUrl: `data:${fileInfo.mimeType};base64,${fileInfo.base64Data}`,
      consentGiven,
    });
    setSubmitting(false);
    if (res.success) {
      if (res.documents) setDocs(res.documents);
      setFileInfo(null);
      setDocNumber('');
      setMsg({ type: 'ok', text: `${DOC_LABELS[docType]} uploaded & encrypted successfully.` });
    } else {
      setMsg({ type: 'err', text: res.error || 'Upload failed' });
    }
  };

  const status = currentUser.employeeKycStatus || 'NOT_SUBMITTED';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#13A89E]" />
            <div>
              <h3 className="text-base font-bold">My Employee KYC Vault</h3>
              <p className="text-[11px] text-[var(--erp-muted)]">
                {currentUser.name} · {currentUser.role} · Encrypted AES-256-GCM Storage
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--erp-surface-2)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Summary */}
        <div className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/60 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            {status === 'APPROVED' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : status === 'REJECTED' || status === 'RESUBMISSION_REQUIRED' ? (
              <AlertTriangle className="w-4 h-4 text-red-600" />
            ) : (
              <Clock className="w-4 h-4 text-amber-600" />
            )}
            <span>
              Overall Status: <strong>{status.replace(/_/g, ' ')}</strong>
            </span>
          </div>
          {currentUser.employeeKycRemarks && (
            <span className="text-[11px] text-amber-700 font-medium">Note: {currentUser.employeeKycRemarks}</span>
          )}
        </div>

        {/* Required vs Uploaded Checklist */}
        <div className="space-y-1.5 text-xs">
          <div className="font-semibold text-[var(--erp-muted)]">Required Documents for {currentUser.role}:</div>
          <div className="flex flex-wrap gap-2">
            {roleConfig.requiredDocs.map((reqDoc) => {
              const found = docs.find((d) => d.docType === reqDoc);
              return (
                <span
                  key={reqDoc}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                    found?.status === 'APPROVED'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : found
                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  {DOC_LABELS[reqDoc]} ({found ? found.status.replace(/_/g, ' ') : 'MISSING'})
                </span>
              );
            })}
          </div>
        </div>

        {msg && (
          <div
            className={`px-3 py-2 rounded-xl border text-xs font-medium ${
              msg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {msg.text}
          </div>
        )}

        <form onSubmit={handleUpload} className="space-y-3 border border-[var(--erp-border)] rounded-xl p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Document Type</label>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as EmployeeKycDocType)}
                className="mi-input w-full"
              >
                {(Object.keys(DOC_LABELS) as EmployeeKycDocType[]).map((k) => (
                  <option key={k} value={k}>{DOC_LABELS[k]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Document / ID Number (Masked after upload)</label>
              <input
                type="text"
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                placeholder="Optional Aadhaar / PAN / DL number"
                className="mi-input w-full"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Select File (PNG / JPG / PDF · Max 4 MB)</label>
            <input type="file" accept="image/png,image/jpeg,application/pdf" onChange={handleFileChange} className="mi-input w-full" />
            {fileInfo && (
              <div className="text-[11px] text-[#13A89E] font-medium mt-1">
                Ready: {fileInfo.name} ({(fileInfo.sizeBytes / 1024).toFixed(1)} KB)
              </div>
            )}
          </div>

          <label className="flex items-start gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(e) => setConsentGiven(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#13A89E]"
            />
            <span>
              I consent to Monika Industries securely encrypting, storing, and verifying my KYC identity documents for internal employment compliance.
            </span>
          </label>

          <button type="submit" disabled={submitting} className="mi-btn-primary px-4 py-2 text-xs flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5" />
            {submitting ? 'Encrypting & Uploading...' : 'Upload Encrypted Document'}
          </button>
        </form>

        {/* Uploaded List */}
        {docs.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-bold">My Uploaded Documents</div>
            {docs.map((d) => (
              <div key={d.id} className="p-2.5 rounded-lg border border-[var(--erp-border)] flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold">{DOC_LABELS[d.docType] || d.docType}</div>
                  <div className="text-[11px] text-[var(--erp-muted)]">
                    {d.originalName} {d.docNumberMasked ? `· ${d.docNumberMasked}` : ''} · Uploaded {new Date(d.uploadedAt).toLocaleDateString('en-IN')}
                  </div>
                </div>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded border border-[var(--erp-border)]">
                  {d.status.replace(/_/g, ' ')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
