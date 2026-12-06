import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  Eye,
  Download,
  CheckCircle2,
  XCircle,
  RefreshCw,
  FileWarning,
  Settings,
  Trash2,
  History,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { EmployeeKycDocType, EmployeeKycDocumentSummary, EmployeeKycRuleConfig, User, UserRole, isAdminRole } from '../../types';

const EMPLOYEE_ROLES: Array<Extract<UserRole, 'SALESMAN' | 'BILLER' | 'PACKER' | 'DELIVERY_BOY'>> = [
  'SALESMAN',
  'BILLER',
  'PACKER',
  'DELIVERY_BOY',
];

const ALL_DOC_TYPES: Array<{ key: EmployeeKycDocType; label: string }> = [
  { key: 'AADHAAR_FRONT', label: 'Aadhaar Front' },
  { key: 'AADHAAR_BACK', label: 'Aadhaar Back' },
  { key: 'PAN_CARD', label: 'PAN Card' },
  { key: 'DRIVING_LICENCE', label: 'Driving Licence' },
  { key: 'PASSPORT_PHOTO', label: 'Passport Photo' },
  { key: 'POLICE_VERIFICATION', label: 'Police Verification' },
  { key: 'CANCELLED_CHEQUE', label: 'Cancelled Cheque / Bank Passbook' },
  { key: 'OTHER_ID', label: 'Other ID Proof' },
];

export const EmployeeKycVerificationPanel: React.FC = () => {
  const {
    currentUser,
    employeeKycRules,
    employeeKycAccessLogs,
    fetchProtectedEmployeeKycBlobUrl,
    verifyEmployeeKyc,
    saveEmployeeKycRules,
    overrideEmployeeKyc,
    purgeEmployeeKycRetention,
  } = useApp();

  const isAdmin = isAdminRole(currentUser.role);
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [remarksInput, setRemarksInput] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ doc: EmployeeKycDocumentSummary; url: string; mimeType: string } | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [rulesDraft, setRulesDraft] = useState<EmployeeKycRuleConfig>(
    employeeKycRules || {
      requireKycForActivation: false,
      rolesConfig: {
        SALESMAN: { requiredDocs: ['AADHAAR_FRONT', 'PAN_CARD', 'PASSPORT_PHOTO'], optionalDocs: ['DRIVING_LICENCE'], requireConsent: true },
        DELIVERY_BOY: { requiredDocs: ['AADHAAR_FRONT', 'DRIVING_LICENCE', 'PASSPORT_PHOTO'], optionalDocs: ['PAN_CARD', 'POLICE_VERIFICATION'], requireConsent: true },
        PACKER: { requiredDocs: ['AADHAAR_FRONT', 'PASSPORT_PHOTO'], optionalDocs: ['PAN_CARD'], requireConsent: true },
        BILLER: { requiredDocs: ['AADHAAR_FRONT', 'PAN_CARD', 'PASSPORT_PHOTO'], optionalDocs: ['CANCELLED_CHEQUE'], requireConsent: true },
      },
      retentionDaysAfterExit: 365,
      autoPurgeExpiredDocs: false,
    }
  );

  const loadList = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('vyapar_token') || '';
      const resp = await fetch('/api/admin/employee-kyc/list', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (resp.ok) {
        const data = (await resp.json()) as { employees?: User[]; rules?: EmployeeKycRuleConfig };
        if (data.employees) setEmployees(data.employees);
        if (data.rules) setRulesDraft(data.rules);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadList();
  }, []);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees.filter((emp) => {
      if (roleFilter !== 'ALL' && emp.role !== roleFilter) return false;
      const st = emp.employeeKycStatus || 'NOT_SUBMITTED';
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (q) {
        const hay = `${emp.name} ${emp.employeeId || ''} ${emp.phone} ${emp.role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [employees, roleFilter, statusFilter, searchQuery]);

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === selectedUserId) || filteredEmployees[0] || null,
    [employees, selectedUserId, filteredEmployees]
  );

  const handlePreviewDoc = async (doc: EmployeeKycDocumentSummary, download?: boolean) => {
    const res = await fetchProtectedEmployeeKycBlobUrl(doc.id, download);
    if (!res) {
      setFeedback({ type: 'err', text: 'Failed to decrypt KYC document or unauthorized.' });
      return;
    }
    if (download) {
      const a = document.createElement('a');
      a.href = res.url;
      a.download = doc.originalName || `${doc.docType}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(res.url), 3000);
      return;
    }
    if (previewDoc?.url) URL.revokeObjectURL(previewDoc.url);
    setPreviewDoc({ doc, url: res.url, mimeType: res.mimeType });
  };

  const handleDecision = async (action: 'APPROVED' | 'REJECTED' | 'RESUBMISSION_REQUIRED', docId?: string) => {
    if (!selectedEmployee) return;
    if ((action === 'REJECTED' || action === 'RESUBMISSION_REQUIRED') && !remarksInput.trim()) {
      setFeedback({ type: 'err', text: 'Please enter remarks explaining the rejection or resubmission request.' });
      return;
    }
    const res = await verifyEmployeeKyc(selectedEmployee.id, {
      action,
      docType: docId as EmployeeKycDocType | undefined,
      remarks: remarksInput.trim() || undefined,
    });
    if (res.success) {
      setFeedback({ type: 'ok', text: `KYC updated for ${selectedEmployee.name} (${action}).` });
      setRemarksInput('');
      await loadList();
    } else {
      setFeedback({ type: 'err', text: res.error || 'Failed to update KYC status' });
    }
  };

  const handleOverride = async (active: boolean) => {
    if (!selectedEmployee) return;
    const reason = active ? window.prompt('Reason for granting Admin KYC Override:') || '' : 'Override revoked';
    if (active && !reason.trim()) return;
    const res = await overrideEmployeeKyc(selectedEmployee.id, active, reason);
    if (res.success) {
      setFeedback({ type: 'ok', text: `KYC override ${active ? 'enabled' : 'disabled'} for ${selectedEmployee.name}.` });
      await loadList();
    } else {
      setFeedback({ type: 'err', text: res.error || 'Failed to update KYC override' });
    }
  };

  const handleSaveRules = async () => {
    const res = await saveEmployeeKycRules(rulesDraft);
    if (res.success) {
      setFeedback({ type: 'ok', text: 'Employee KYC verification & retention policy saved.' });
      setShowRulesModal(false);
      await loadList();
    } else {
      setFeedback({ type: 'err', text: res.error || 'Failed to save rules' });
    }
  };

  const handlePurge = async () => {
    const res = await purgeEmployeeKycRetention();
    if (res.success) {
      setFeedback({ type: 'ok', text: `Retention cleanup completed. Purged ${res.purgedCount || 0} expired records.` });
      await loadList();
    } else {
      setFeedback({ type: 'err', text: res.error || 'Retention purge failed' });
    }
  };

  const toggleRoleDoc = (role: UserRole, docType: EmployeeKycDocType, kind: 'requiredDocs' | 'optionalDocs') => {
    setRulesDraft((prev) => {
      const current = prev.rolesConfig[role] || { requiredDocs: [], optionalDocs: [], requireConsent: true };
      const otherKind = kind === 'requiredDocs' ? 'optionalDocs' : 'requiredDocs';
      const exists = current[kind].includes(docType);
      const nextKind = exists ? current[kind].filter((d) => d !== docType) : [...current[kind], docType];
      const nextOther = current[otherKind].filter((d) => d !== docType);
      return {
        ...prev,
        rolesConfig: {
          ...prev.rolesConfig,
          [role]: { ...current, [kind]: nextKind, [otherKind]: nextOther },
        },
      };
    });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="mi-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#13A89E]">
            <ShieldCheck className="w-4 h-4" />
            <span>Encrypted Employee KYC Vault</span>
            <span aria-hidden="true">·</span>
            <span>AES-256-GCM Protected</span>
          </div>
          <h2 className="text-xl font-bold mt-1">Employee KYC &amp; Document Verification</h2>
          <p className="text-xs text-[var(--erp-muted)] mt-0.5">
            Verify Aadhaar, PAN, Driving Licence, Police Verification &amp; Bank documents for Salesman, Biller, Packer and Delivery Boy.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={loadList} disabled={loading} className="mi-btn-outline px-3 py-2 text-xs flex items-center gap-1.5">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          {isAdmin && (
            <>
              <button type="button" onClick={() => setShowRulesModal(true)} className="mi-btn-secondary px-3 py-2 text-xs flex items-center gap-1.5">
                <Settings className="w-3.5 h-3.5" /> Role KYC Policy Rules
              </button>
              <button type="button" onClick={handlePurge} className="mi-btn-outline px-3 py-2 text-xs flex items-center gap-1.5 text-red-600">
                <Trash2 className="w-3.5 h-3.5" /> Purge Retention
              </button>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="font-bold cursor-pointer">✕</button>
        </div>
      )}

      {/* Filters & Two-column Vault Explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 mi-card p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="mi-input">
              <option value="ALL">All Employee Roles</option>
              {EMPLOYEE_ROLES.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="mi-input">
              <option value="ALL">All KYC Statuses</option>
              <option value="NOT_SUBMITTED">Not Submitted</option>
              <option value="PENDING_VERIFICATION">Pending Verification</option>
              <option value="APPROVED">Approved</option>
              <option value="RESUBMISSION_REQUIRED">Resubmission Required</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search employee name, ID or phone..."
            className="mi-input w-full"
          />

          <div className="max-h-[460px] overflow-y-auto divide-y divide-[var(--erp-border)]">
            {filteredEmployees.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--erp-muted)]">No employees matching filter.</div>
            ) : (
              filteredEmployees.map((emp) => {
                const active = selectedEmployee?.id === emp.id;
                const docsCount = (emp.employeeKycDocuments || []).length;
                const status = emp.employeeKycStatus || 'NOT_SUBMITTED';
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => setSelectedUserId(emp.id)}
                    className={`w-full text-left p-3 transition cursor-pointer flex items-center justify-between gap-2 ${
                      active ? 'bg-[#13A89E]/10' : 'hover:bg-[var(--erp-surface-2)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--erp-text)] truncate">{emp.name}</div>
                      <div className="text-[11px] text-[var(--erp-muted)]">
                        {emp.role} · {emp.employeeId || emp.phone} · {docsCount} docs
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                        status === 'APPROVED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : status === 'REJECTED' || status === 'RESUBMISSION_REQUIRED'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {status.replace(/_/g, ' ')}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Selected Employee KYC Documents & Actions */}
        <div className="lg:col-span-7 mi-card p-5 space-y-4">
          {selectedEmployee ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[var(--erp-border)]">
                <div>
                  <h3 className="text-base font-bold">{selectedEmployee.name}</h3>
                  <div className="text-xs text-[var(--erp-muted)]">
                    {selectedEmployee.role} · ID: {selectedEmployee.employeeId || '—'} · Ph: {selectedEmployee.phone}
                  </div>
                  {selectedEmployee.employeeKycOverrideActive && (
                    <div className="text-xs font-semibold text-amber-700 mt-1">
                      Admin Override Active: {selectedEmployee.employeeKycOverrideReason}
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleOverride(!selectedEmployee.employeeKycOverrideActive)}
                      className="mi-btn-outline px-3 py-1.5 text-xs flex items-center gap-1"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      {selectedEmployee.employeeKycOverrideActive ? 'Revoke Override' : 'Admin Override'}
                    </button>
                  )}
                </div>
              </div>

              {/* Documents List */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold">Uploaded Encrypted Documents</div>
                {(selectedEmployee.employeeKycDocuments || []).length === 0 ? (
                  <div className="p-6 border border-dashed border-[var(--erp-border)] rounded-xl text-center text-xs text-[var(--erp-muted)]">
                    Employee has not uploaded any KYC documents yet.
                  </div>
                ) : (
                  (selectedEmployee.employeeKycDocuments || []).map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3 rounded-xl border border-[var(--erp-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="text-xs">
                        <div className="font-bold text-[var(--erp-text)]">
                          {ALL_DOC_TYPES.find((d) => d.key === doc.docType)?.label || doc.docType}
                          {doc.docNumberMasked ? <span className="font-mono text-[var(--erp-muted)]"> · {doc.docNumberMasked}</span> : null}
                        </div>
                        <div className="text-[11px] text-[var(--erp-muted)]">
                          {doc.originalName} · {(doc.sizeBytes / 1024).toFixed(1)} KB · Status: <strong>{doc.status}</strong>
                        </div>
                        {doc.remarks && <div className="text-[11px] text-amber-700 mt-0.5">Remark: {doc.remarks}</div>}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePreviewDoc(doc, false)}
                          className="mi-btn-outline px-2.5 py-1 text-[11px] flex items-center gap-1"
                        >
                          <Eye className="w-3 h-3" /> View
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePreviewDoc(doc, true)}
                          className="mi-btn-outline px-2.5 py-1 text-[11px] flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" /> Download
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecision('APPROVED', doc.docType)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Approve Doc
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecision('REJECTED', doc.docType)}
                          className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Reject Doc
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Overall KYC Review Controls */}
              <div className="pt-3 border-t border-[var(--erp-border)] space-y-2.5">
                <label className="block text-xs font-semibold">Verification Remarks / Reason (Required for Reject / Resubmit)</label>
                <input
                  type="text"
                  value={remarksInput}
                  onChange={(e) => setRemarksInput(e.target.value)}
                  placeholder="Enter verification note or missing document details..."
                  className="mi-input w-full"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDecision('APPROVED')}
                    className="mi-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve Full KYC
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision('RESUBMISSION_REQUIRED')}
                    className="mi-btn-outline px-3.5 py-2 text-xs flex items-center gap-1.5 text-amber-700"
                  >
                    <FileWarning className="w-3.5 h-3.5" /> Request Resubmission
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDecision('REJECTED')}
                    className="mi-btn-danger px-3.5 py-2 text-xs flex items-center gap-1.5"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject KYC
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs text-[var(--erp-muted)]">Select an employee from the left panel to review KYC documents.</div>
          )}
        </div>
      </div>

      {/* Employee KYC Access Audit Log */}
      <div className="mi-card p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold">
          <History className="w-4 h-4 text-[#13A89E]" />
          <span>KYC Access &amp; Verification Audit Log</span>
        </div>
        <div className="erp-table-wrap max-h-60 overflow-y-auto">
          <table className="w-full mi-table text-xs">
            <thead>
              <tr>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Target Employee</th>
                <th>Document ID</th>
              </tr>
            </thead>
            <tbody>
              {employeeKycAccessLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-5 text-[var(--erp-muted)]">No KYC access events recorded yet.</td>
                </tr>
              ) : (
                employeeKycAccessLogs.slice(0, 40).map((log) => (
                  <tr key={log.id}>
                    <td className="tabular-nums">{new Date(log.timestamp).toLocaleString('en-IN')}</td>
                    <td>{log.actorName} ({log.actorRole})</td>
                    <td className="font-semibold">{log.action}</td>
                    <td>{employees.find((e) => e.id === log.targetUserId)?.name || log.targetUserId}</td>
                    <td className="font-mono text-[11px]">{log.documentId}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Protected Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl w-full max-w-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold">{previewDoc.doc.docType} — {previewDoc.doc.originalName}</div>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(previewDoc.url);
                  setPreviewDoc(null);
                }}
                className="p-1 rounded-lg hover:bg-[var(--erp-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-[70vh] overflow-auto flex items-center justify-center bg-slate-900/5 rounded-xl p-2">
              {previewDoc.mimeType.includes('pdf') ? (
                <iframe src={previewDoc.url} title={previewDoc.doc.originalName} className="w-full h-[65vh] rounded-lg" />
              ) : (
                <img src={previewDoc.url} alt={previewDoc.doc.originalName} className="max-h-[65vh] object-contain rounded-lg" />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Admin KYC Policy Rules Modal */}
      {showRulesModal && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-3">
              <h3 className="text-base font-bold">Employee KYC Policy Rules &amp; Retention</h3>
              <button type="button" onClick={() => setShowRulesModal(false)} className="font-bold cursor-pointer">✕</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={rulesDraft.requireKycForActivation}
                  onChange={(e) => setRulesDraft((p) => ({ ...p, requireKycForActivation: e.target.checked }))}
                  className="w-4 h-4 accent-[#13A89E]"
                />
                Require KYC Approval before Full Activation
              </label>
              <div>
                <label className="block text-[11px] text-[var(--erp-muted)] mb-1">Retention Days After Employee Exit</label>
                <input
                  type="number"
                  min={30}
                  value={rulesDraft.retentionDaysAfterExit}
                  onChange={(e) => setRulesDraft((p) => ({ ...p, retentionDaysAfterExit: Number(e.target.value || 365) }))}
                  className="mi-input w-full"
                />
              </div>
            </div>
            <div className="space-y-3">
              {EMPLOYEE_ROLES.map((role) => {
                const cfg = rulesDraft.rolesConfig[role] || { requiredDocs: [], optionalDocs: [], requireConsent: true };
                return (
                  <div key={role} className="p-3 rounded-xl border border-[var(--erp-border)] space-y-2">
                    <div className="text-xs font-bold">{role}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                      {ALL_DOC_TYPES.map((dt) => {
                        const isReq = cfg.requiredDocs.includes(dt.key);
                        const isOpt = cfg.optionalDocs.includes(dt.key);
                        return (
                          <div key={dt.key} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[var(--erp-surface-2)]">
                            <span>{dt.label}</span>
                            <div className="flex items-center gap-2">
                              <label className="flex items-center gap-1 cursor-pointer">
                                <input type="checkbox" checked={isReq} onChange={() => toggleRoleDoc(role, dt.key, 'requiredDocs')} />
                                Req
                              </label>
                              <label className="flex items-center gap-1 cursor-pointer">
                                <input type="checkbox" checked={isOpt} onChange={() => toggleRoleDoc(role, dt.key, 'optionalDocs')} />
                                Opt
                              </label>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--erp-border)]">
              <button type="button" onClick={() => setShowRulesModal(false)} className="mi-btn-outline px-4 py-2 text-xs">Cancel</button>
              <button type="button" onClick={handleSaveRules} className="mi-btn-primary px-4 py-2 text-xs">Save Policy Rules</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
