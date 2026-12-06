import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  History,
  KeyRound,
  Lock,
  Mail,
  Power,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Unlock,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Retailer } from '../../types';
import { isAdminRole } from '../../types';

type AccountFilterTab =
  | 'ALL'
  | 'NEW_REGISTRATIONS'
  | 'PENDING_APPROVAL'
  | 'KYC_PENDING'
  | 'KYC_APPROVED'
  | 'ACTIVE_ACCOUNTS'
  | 'INACTIVE_ACCOUNTS'
  | 'REJECTED_ACCOUNTS'
  | 'RESET_REQUESTS';

interface AdminShopkeeperAccountRow extends Retailer {
  userId?: string;
  accountDisabled?: boolean;
}

export const ShopkeeperAccountLoginManager: React.FC = () => {
  const {
    currentUser,
    retailers,
    welcomeEmailLogs,
    passwordResetRequests,
    passwordResetLogs,
    fetchShopkeeperAccountsAdmin,
    adminResetShopkeeperPassword,
    toggleShopkeeperAccountStatus,
    resendWelcomeEmail,
  } = useApp();

  const isAdmin = isAdminRole(currentUser.role);
  const [activeTab, setActiveTab] = useState<AccountFilterTab>('ALL');
  const [logView, setLogView] = useState<'ACCOUNTS' | 'WELCOME_LOGS' | 'RESET_LOGS'>('ACCOUNTS');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadedData, setLoadedData] = useState<Awaited<ReturnType<typeof fetchShopkeeperAccountsAdmin>>>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Reset Password Modal State
  const [resetTarget, setResetTarget] = useState<AdminShopkeeperAccountRow | null>(null);
  const [resetMethod, setResetMethod] = useState<'RESET_LINK' | 'TEMP_PASSWORD'>('TEMP_PASSWORD');
  const [customLoginId, setCustomLoginId] = useState('');
  const [customTempPassword, setCustomTempPassword] = useState('');
  const [expiryHours, setExpiryHours] = useState('24');
  const [resetRemarks, setResetRemarks] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [issuedResult, setIssuedResult] = useState<{
    loginId?: string;
    tempPassword?: string;
    resetUrl?: string;
    expiresAt?: string;
    emailStatus?: string;
    emailError?: string;
  } | null>(null);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    const data = await fetchShopkeeperAccountsAdmin();
    setLoading(false);
    if (data) setLoadedData(data);
  }, [fetchShopkeeperAccountsAdmin]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const accounts: AdminShopkeeperAccountRow[] = useMemo(() => {
    if (loadedData?.accounts) return loadedData.accounts;
    return retailers.map((r) => ({
      ...r,
      accountDisabled: r.status === 'BLOCKED' || Boolean(r.fullLoginLocked),
    }));
  }, [loadedData?.accounts, retailers]);

  const effectiveWelcomeLogs = loadedData?.welcomeEmailLogs || welcomeEmailLogs || [];
  const effectiveResetRequests = loadedData?.passwordResetRequests || passwordResetRequests || [];
  const effectiveResetLogs = loadedData?.passwordResetLogs || passwordResetLogs || [];

  const pendingResetCount = useMemo(
    () => effectiveResetRequests.filter((pr) => pr.status === 'PENDING').length,
    [effectiveResetRequests]
  );

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts.filter((r) => {
      switch (activeTab) {
        case 'NEW_REGISTRATIONS':
          if (r.kycStatus !== 'NEW_REGISTRATION' && r.status !== 'PENDING_APPROVAL') return false;
          break;
        case 'PENDING_APPROVAL':
          if (r.status !== 'PENDING_APPROVAL') return false;
          break;
        case 'KYC_PENDING':
          if (!['NEW_REGISTRATION', 'PENDING_KYC', 'UNDER_VERIFICATION', 'INCOMPLETE_DOCUMENTS'].includes(r.kycStatus || 'PENDING_KYC')) {
            return false;
          }
          break;
        case 'KYC_APPROVED':
          if (r.kycStatus !== 'APPROVED') return false;
          break;
        case 'ACTIVE_ACCOUNTS':
          if (r.status !== 'APPROVED' || r.accountDisabled) return false;
          break;
        case 'INACTIVE_ACCOUNTS':
          if (!r.accountDisabled && r.status !== 'BLOCKED') return false;
          break;
        case 'REJECTED_ACCOUNTS':
          if (r.kycStatus !== 'REJECTED' && r.applicationStatus !== 'REJECTED') return false;
          break;
        case 'RESET_REQUESTS':
          return effectiveResetRequests.some(
            (pr) => pr.status === 'PENDING' && (pr.retailerId === r.id || (r.loginId && pr.identifier.toLowerCase() === r.loginId.toLowerCase()))
          );
        default:
          break;
      }
      if (!q) return true;
      return (
        r.shopName.toLowerCase().includes(q) ||
        r.ownerName.toLowerCase().includes(q) ||
        r.phone.includes(q) ||
        (r.village || '').toLowerCase().includes(q) ||
        (r.email || '').toLowerCase().includes(q) ||
        (r.loginId || '').toLowerCase().includes(q)
      );
    });
  }, [accounts, activeTab, searchQuery, effectiveResetRequests]);

  const openResetModal = (acc: AdminShopkeeperAccountRow) => {
    setResetTarget(acc);
    setCustomLoginId(acc.loginId || `ret_${acc.phone.slice(-6)}`);
    setCustomTempPassword('');
    setExpiryHours('24');
    setResetRemarks('');
    setIssuedResult(null);
  };

  const handleSubmitReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetBusy(true);
    setFeedback(null);
    const res = await adminResetShopkeeperPassword(resetTarget.id, {
      method: resetMethod,
      loginId: isAdmin && customLoginId.trim() ? customLoginId.trim() : undefined,
      tempPassword: resetMethod === 'TEMP_PASSWORD' && customTempPassword.trim() ? customTempPassword.trim() : undefined,
      expiryHours: Number(expiryHours || 24),
      remarks: resetRemarks.trim() || undefined,
    });
    setResetBusy(false);
    if (!res.success) {
      setFeedback({ ok: false, msg: res.error || 'Password reset failed' });
      return;
    }
    setIssuedResult({
      loginId: res.loginId,
      tempPassword: res.tempPassword,
      resetUrl: res.resetUrl,
      expiresAt: res.expiresAt,
      emailStatus: res.emailStatus,
      emailError: res.emailError,
    });
    void loadAccounts();
  };

  const handleToggleAccountStatus = async (acc: AdminShopkeeperAccountRow, makeActive: boolean) => {
    const reason = makeActive
      ? 'Reactivated by Admin/Biller'
      : 'Disabled from Shopkeeper Account Management';
    const res = await toggleShopkeeperAccountStatus(acc.id, makeActive, reason);
    if (!res.success) {
      setFeedback({ ok: false, msg: res.error || 'Failed to toggle status' });
      return;
    }
    setFeedback({
      ok: true,
      msg: `${acc.shopName} account ${makeActive ? 'reactivated' : 'disabled & sessions revoked'}.`,
    });
    void loadAccounts();
  };

  const handleResendWelcome = async (acc: AdminShopkeeperAccountRow) => {
    const res = await resendWelcomeEmail(acc.id);
    if (!res.success) {
      setFeedback({ ok: false, msg: res.error || 'Failed to resend welcome email' });
      return;
    }
    setFeedback({
      ok: true,
      msg: `Welcome Email for ${acc.shopName}: ${res.welcomeEmailLog?.status} (${res.welcomeEmailLog?.toEmail})`,
    });
    void loadAccounts();
  };

  const copyText = async (text?: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setFeedback({ ok: true, msg: 'Copied to clipboard.' });
    } catch {
      // ignore clipboard fallback
    }
  };

  const tabs: Array<{ id: AccountFilterTab; label: string; count?: number }> = [
    { id: 'ALL', label: 'All Shopkeepers', count: accounts.length },
    { id: 'NEW_REGISTRATIONS', label: 'New Registrations' },
    { id: 'PENDING_APPROVAL', label: 'Pending Approval' },
    { id: 'KYC_PENDING', label: 'KYC Pending' },
    { id: 'KYC_APPROVED', label: 'KYC Approved' },
    { id: 'ACTIVE_ACCOUNTS', label: 'Active Accounts' },
    { id: 'INACTIVE_ACCOUNTS', label: 'Inactive Accounts' },
    { id: 'REJECTED_ACCOUNTS', label: 'Rejected Accounts' },
    { id: 'RESET_REQUESTS', label: 'Password Reset Requests', count: pendingResetCount },
  ];

  return (
    <div className="space-y-4 text-xs">
      <div className="mi-card p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-black text-[var(--erp-text)] flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-[#13A89E]" />
              <span>Shopkeeper Login IDs, Passwords &amp; Account Control</span>
            </h3>
            <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
              पासवर्ड रीसेट लिंक / अस्थायी पासवर्ड जारी करें, खाता Active/Disable करें व Welcome Email / Reset Logs देखें।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-[var(--erp-border)] overflow-hidden">
              {(
                [
                  { id: 'ACCOUNTS', label: 'Accounts' },
                  { id: 'WELCOME_LOGS', label: `Welcome Emails (${effectiveWelcomeLogs.length})` },
                  { id: 'RESET_LOGS', label: `Reset Audit Logs (${effectiveResetLogs.length})` },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setLogView(v.id)}
                  className={`px-3 py-1.5 font-bold cursor-pointer ${
                    logView === v.id
                      ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                      : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)]'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void loadAccounts()}
              disabled={loading}
              className="mi-btn-outline px-3 py-1.5 inline-flex items-center gap-1"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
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

        {logView === 'ACCOUNTS' && (
          <>
            {/* Pending Reset Requests Alert Banner */}
            {pendingResetCount > 0 && (
              <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200">
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  <span>{pendingResetCount} Shopkeeper Password Reset Request(s) pending review</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('RESET_REQUESTS')}
                  className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold text-[11px] cursor-pointer"
                >
                  View Requests
                </button>
              </div>
            )}

            {/* 9 Filter Tabs + Search */}
            <div className="flex flex-wrap gap-1.5">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                    activeTab === t.id
                      ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                      : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border border-[var(--erp-border)] hover:text-[var(--erp-text)]'
                  }`}
                >
                  <span>{t.label}</span>
                  {t.count !== undefined && (
                    <span className="px-1.5 py-0.5 rounded bg-black/15 dark:bg-white/15 text-[10px]">{t.count}</span>
                  )}
                </button>
              ))}
            </div>

            <div className="relative max-w-md">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--erp-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Shopkeeper, Shop, Village, Login ID, Email, Mobile..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
              />
            </div>

            {activeTab === 'RESET_REQUESTS' && effectiveResetRequests.length > 0 && (
              <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-2">
                <div className="font-bold text-[11px] uppercase text-[var(--erp-muted)]">
                  Submitted Reset Requests ({effectiveResetRequests.length})
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {effectiveResetRequests.map((pr) => (
                    <div
                      key={pr.id}
                      className="p-2.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold">{pr.shopName || pr.identifier}</span>
                        <span className="text-[var(--erp-muted)] ml-2">
                          ({pr.identifier}) · {pr.phone || pr.email || '—'}
                        </span>
                        {pr.reason && <div className="text-[10px] text-[var(--erp-muted)]">{pr.reason}</div>}
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            pr.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {pr.status}
                        </span>
                        {pr.retailerId && pr.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => {
                              const target = accounts.find((a) => a.id === pr.retailerId);
                              if (target) openResetModal(target);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#13A89E] text-white font-bold text-[10px] cursor-pointer"
                          >
                            Reset Password Now
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Required Table Columns */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--erp-border)] text-[10px] font-bold uppercase text-[var(--erp-muted)]">
                    <th className="py-2 pr-3">Shopkeeper &amp; Shop</th>
                    <th className="py-2 px-3">Village</th>
                    <th className="py-2 px-3">Mobile &amp; Email</th>
                    <th className="py-2 px-3">Login ID</th>
                    <th className="py-2 px-3">Reg Date</th>
                    <th className="py-2 px-3">KYC / Account Status</th>
                    <th className="py-2 px-3">Last Login / Password Reset</th>
                    <th className="py-2 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--erp-border)]">
                  {filteredAccounts.map((acc) => {
                    const isActive = acc.status === 'APPROVED' && !acc.accountDisabled;
                    return (
                      <tr key={acc.id} className="hover:bg-[var(--erp-surface-2)]/50">
                        <td className="py-2.5 pr-3">
                          <div className="font-bold text-[var(--erp-text)]">{acc.ownerName}</div>
                          <div className="text-[11px] text-[var(--erp-muted)]">{acc.shopName}</div>
                        </td>
                        <td className="py-2.5 px-3">{acc.village || '—'}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-mono">{acc.phone}</div>
                          <div className="text-[10px] text-[var(--erp-muted)]">{acc.email || 'No Email'}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-[#13A89E]">
                          {acc.loginId || 'Pending Approval'}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[10px] text-[var(--erp-muted)]">
                          {acc.createdAt ? new Date(acc.createdAt).toLocaleDateString('en-IN') : '—'}
                        </td>
                        <td className="py-2.5 px-3 space-y-1">
                          <div>
                            <span className="px-2 py-0.5 rounded bg-[var(--erp-surface-2)] border border-[var(--erp-border)] text-[10px] font-bold">
                              KYC: {(acc.kycStatus || 'PENDING').replace(/_/g, ' ')}
                            </span>
                          </div>
                          <div>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {isActive ? 'ACTIVE' : acc.status}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-[10px] font-mono text-[var(--erp-muted)]">
                          <div>Login: {acc.lastLoginAt ? new Date(acc.lastLoginAt).toLocaleString('en-IN') : 'Never'}</div>
                          <div>Reset: {acc.lastPasswordResetAt ? new Date(acc.lastPasswordResetAt).toLocaleString('en-IN') : '—'}</div>
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {acc.userId && (
                              <button
                                type="button"
                                onClick={() => openResetModal(acc)}
                                className="px-2.5 py-1 rounded-lg bg-[#142B3B] hover:bg-[#13A89E] text-white font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <KeyRound className="w-3 h-3" /> Reset Password
                              </button>
                            )}
                            {acc.status === 'APPROVED' && (
                              <button
                                type="button"
                                onClick={() => void handleResendWelcome(acc)}
                                className="px-2 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                                title="Resend Welcome Email"
                              >
                                <Mail className="w-3 h-3 text-[#13A89E]" /> Welcome Email
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleToggleAccountStatus(acc, !isActive)}
                              className={`px-2 py-1 rounded-lg font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer ${
                                isActive
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                              }`}
                            >
                              {isActive ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                              <span>{isActive ? 'Disable' : 'Activate'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredAccounts.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-[var(--erp-muted)]">
                        चयनित फ़िल्टर में कोई दुकानदार खाता नहीं मिला।
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Welcome Email Logs Subview */}
        {logView === 'WELCOME_LOGS' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--erp-border)] text-[10px] font-bold uppercase text-[var(--erp-muted)]">
                  <th className="py-2 pr-3">Sent Time</th>
                  <th className="py-2 px-3">Shop &amp; Owner</th>
                  <th className="py-2 px-3">To Email &amp; Login ID</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Triggered By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--erp-border)]">
                {effectiveWelcomeLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3 font-mono text-[10px] text-[var(--erp-muted)]">
                      {new Date(log.timestamp).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2 px-3">
                      <div className="font-bold">{log.retailerName}</div>
                      <div className="text-[10px] text-[var(--erp-muted)]">{log.ownerName}</div>
                    </td>
                    <td className="py-2 px-3 font-mono text-[11px]">
                      <div>{log.toEmail}</div>
                      <div className="text-[10px] text-[#13A89E]">{log.loginId}</div>
                    </td>
                    <td className="py-2 px-3 text-[10px] font-bold">
                      {log.isResend ? 'Manual Resend' : 'Auto Approval'}
                    </td>
                    <td className="py-2 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          log.status === 'SENT'
                            ? 'bg-emerald-100 text-emerald-800'
                            : log.status === 'PENDING'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {log.status}
                      </span>
                      {log.errorReason && <div className="text-[10px] text-rose-600 mt-0.5">{log.errorReason}</div>}
                    </td>
                    <td className="py-2 px-3 text-[11px]">
                      {log.triggeredByName} ({log.triggeredByRole})
                    </td>
                  </tr>
                ))}
                {effectiveWelcomeLogs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-[var(--erp-muted)]">
                      कोई Welcome Email लॉग अभी दर्ज नहीं है।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Password Reset Audit Logs Subview */}
        {logView === 'RESET_LOGS' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--erp-border)] text-[10px] font-bold uppercase text-[var(--erp-muted)]">
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 px-3">Shop &amp; Login ID</th>
                  <th className="py-2 px-3">Method</th>
                  <th className="py-2 px-3">Email Status</th>
                  <th className="py-2 px-3">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--erp-border)]">
                {effectiveResetLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 pr-3 font-mono text-[10px] text-[var(--erp-muted)]">
                      {new Date(l.timestamp).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2 px-3">
                      <div className="font-bold">{l.shopName}</div>
                      <div className="text-[10px] font-mono text-[#13A89E]">{l.loginId}</div>
                    </td>
                    <td className="py-2 px-3 font-bold text-[10px]">{l.method.replace(/_/g, ' ')}</td>
                    <td className="py-2 px-3 text-[10px] font-bold">{l.emailStatus || '—'}</td>
                    <td className="py-2 px-3 text-[11px]">
                      {l.actorName} ({l.actorRole})
                    </td>
                  </tr>
                ))}
                {effectiveResetLogs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[var(--erp-muted)]">
                      कोई Password Reset ऑडिट लॉग उपलब्ध नहीं है।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Password Reset Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-[#0C1B26]/80 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-lg mi-card p-5 space-y-4 text-xs">
            <div className="flex items-start justify-between border-b border-[var(--erp-border)] pb-3">
              <div>
                <h4 className="font-black text-sm text-[var(--erp-text)]">
                  Reset Password — {resetTarget.shopName}
                </h4>
                <div className="text-[11px] text-[var(--erp-muted)]">
                  {resetTarget.ownerName} · {resetTarget.phone} · {resetTarget.email || 'No Email'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1.5 rounded-lg border border-[var(--erp-border)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {issuedResult ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200 space-y-1.5">
                  <div className="font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Password Reset Completed &amp; Active Sessions Revoked</span>
                  </div>
                  <div className="font-mono text-[11px]">Login ID: <strong>{issuedResult.loginId}</strong></div>
                  {issuedResult.tempPassword && (
                    <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white/80 dark:bg-black/30">
                      <span className="font-mono font-black text-sm">{issuedResult.tempPassword}</span>
                      <button
                        type="button"
                        onClick={() => void copyText(issuedResult.tempPassword)}
                        className="px-2 py-1 rounded bg-[#142B3B] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" /> Copy Temp Password
                      </button>
                    </div>
                  )}
                  {issuedResult.resetUrl && (
                    <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white/80 dark:bg-black/30">
                      <span className="font-mono text-[10px] truncate">{issuedResult.resetUrl}</span>
                      <button
                        type="button"
                        onClick={() => void copyText(issuedResult.resetUrl)}
                        className="px-2 py-1 rounded bg-[#142B3B] text-white text-[10px] font-bold shrink-0 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" /> Copy Link
                      </button>
                    </div>
                  )}
                  <div className="text-[10px]">
                    Email Status: <strong>{issuedResult.emailStatus}</strong>
                    {issuedResult.emailError ? ` (${issuedResult.emailError})` : ''}
                    {issuedResult.expiresAt ? ` · Expires: ${new Date(issuedResult.expiresAt).toLocaleString('en-IN')}` : ''}
                  </div>
                </div>
                <p className="text-[11px] text-[var(--erp-muted)]">
                  सुरक्षा के लिए यह अस्थायी पासवर्ड केवल इसी स्क्रीन पर एक बार दिखाया जाता है। अगली लॉगिन पर दुकानदार को नया पासवर्ड सेट करना होगा।
                </p>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="mi-btn-primary px-4 py-2 text-xs"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitReset} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setResetMethod('TEMP_PASSWORD')}
                    className={`p-2.5 rounded-xl border text-left font-bold cursor-pointer ${
                      resetMethod === 'TEMP_PASSWORD'
                        ? 'border-[#13A89E] bg-[#13A89E]/10 text-[var(--erp-text)]'
                        : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-muted)]'
                    }`}
                  >
                    <Power className="w-4 h-4 mb-1 text-[#13A89E]" />
                    Temporary Password
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetMethod('RESET_LINK')}
                    className={`p-2.5 rounded-xl border text-left font-bold cursor-pointer ${
                      resetMethod === 'RESET_LINK'
                        ? 'border-[#13A89E] bg-[#13A89E]/10 text-[var(--erp-text)]'
                        : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-muted)]'
                    }`}
                  >
                    <Send className="w-4 h-4 mb-1 text-[#13A89E]" />
                    One-Time Reset Link
                  </button>
                </div>

                {isAdmin && (
                  <div>
                    <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1">
                      Login ID (Admin Editable)
                    </label>
                    <input
                      type="text"
                      value={customLoginId}
                      onChange={(e) => setCustomLoginId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
                    />
                  </div>
                )}

                {resetMethod === 'TEMP_PASSWORD' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1">
                        Custom Temp Password (Optional)
                      </label>
                      <input
                        type="text"
                        value={customTempPassword}
                        onChange={(e) => setCustomTempPassword(e.target.value)}
                        placeholder="Auto-generate secure"
                        className="w-full px-3 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1">
                        Expiry (Hours)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={72}
                        value={expiryHours}
                        onChange={(e) => setExpiryHours(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1">
                    Audit Remarks (Optional)
                  </label>
                  <input
                    type="text"
                    value={resetRemarks}
                    onChange={(e) => setResetRemarks(e.target.value)}
                    placeholder="e.g. Shopkeeper requested via phone call"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setResetTarget(null)}
                    className="mi-btn-outline px-4 py-2 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={resetBusy}
                    className="mi-btn-primary px-4 py-2 text-xs"
                  >
                    {resetBusy ? 'Processing...' : 'Issue Password Reset'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
