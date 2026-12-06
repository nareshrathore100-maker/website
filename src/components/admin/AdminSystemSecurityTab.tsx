import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Database,
  Download,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  HardDrive,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DatabaseBackupRecord, SecurityPolicy } from '../../types';

export const AdminSystemSecurityTab: React.FC = () => {
  const {
    securityPolicy,
    backups,
    dbHealth,
    updateSecurityPolicy,
    createDbBackup,
    restoreDbBackup,
    fetchDbHealth,
  } = useApp();

  const [policyForm, setPolicyForm] = useState<Partial<SecurityPolicy>>(
    securityPolicy || {
      minPasswordLength: 6,
      requireUppercase: false,
      requireNumber: true,
      requireSpecialChar: false,
      passwordExpiryDays: 90,
      sessionExpiryHours: 24,
      maxLoginAttempts: 5,
      lockoutMinutes: 15,
      require2FaForAdmins: false,
    }
  );

  const [backupNote, setBackupNote] = useState('');
  const [restoreTarget, setRestoreTarget] = useState<DatabaseBackupRecord | null>(null);
  const [confirmPhrase, setConfirmPhrase] = useState('');
  const [busyAction, setBusyAction] = useState(false);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (securityPolicy) {
      setPolicyForm(securityPolicy);
    }
  }, [securityPolicy]);

  useEffect(() => {
    void fetchDbHealth();
  }, [fetchDbHealth]);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const res = await updateSecurityPolicy(policyForm);
    if (!res.success) {
      setErrorMsg(res.error || 'Security policy update failed');
      return;
    }
    notify('सुरक्षा नीति (Password, Lockout, Session Expiry) सर्वर पर लागू हो गई!');
  };

  const handleCreateBackup = async () => {
    setBusyAction(true);
    setErrorMsg(null);
    const res = await createDbBackup(backupNote.trim() || undefined);
    setBusyAction(false);
    if (!res.success) {
      setErrorMsg(res.error || 'Backup creation failed');
      return;
    }
    setBackupNote('');
    await fetchDbHealth();
    notify(`SQLite बैकअप तैयार: ${res.backup?.filename}`);
  };

  const handleDownloadBackup = async (filename: string) => {
    try {
      const token = localStorage.getItem('vyapar_token');
      const res = await fetch(`/api/admin/backups/${encodeURIComponent(filename)}/download`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        setErrorMsg('Backup download failed (unauthorized or missing file)');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setErrorMsg('Backup download failed');
    }
  };

  const handleRestoreConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreTarget) return;
    setErrorMsg(null);
    setBusyAction(true);
    const res = await restoreDbBackup(restoreTarget.id, confirmPhrase.trim());
    setBusyAction(false);
    if (!res.success) {
      setErrorMsg(res.error || 'Restore failed');
      return;
    }
    setRestoreTarget(null);
    setConfirmPhrase('');
    await fetchDbHealth();
    notify('डेटाबेस सफलतापूर्वक रिस्टोर किया गया (Pre-restore सुरक्षा स्नैपशॉट सेव है)!');
  };

  return (
    <div className="space-y-5">
      {/* Header & Honest Gateway Status */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-blue-700" />
              <span>सिस्टम सुरक्षा, SQLite बैकअप, रिस्टोर व डेटाबेस स्वास्थ्य (System Security & Backups)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              पासवर्ड नीति, लॉगिन लॉकआउट, वास्तविक SQLite <span className="font-mono">VACUUM INTO</span> बैकअप व सत्यापित रिस्टोर
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchDbHealth()}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>DB Health रिफ्रेश</span>
          </button>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
          <strong>इंटीग्रेशन स्थिति:</strong>{' '}
          {securityPolicy?.smtpStatusNote || 'SMTP Relay अभी कॉन्फ़िगर नहीं है — Email OTP एवं Password Reset Link सुरक्षित सर्वर टोकन जनरेट कर Admin को कॉपी के लिए दिखाते हैं।'}
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* DB Health Metrics */}
      {dbHealth && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-emerald-700" />
            <span>डेटाबेस स्वास्थ्य व रियल-टाइम रिकॉर्ड संख्या (SQLite Integrity Check)</span>
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs font-mono tabular-nums">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="font-sans text-slate-500 block text-[11px]">Integrity Check</span>
              <strong className={dbHealth.integrityCheck === 'ok' ? 'text-emerald-700' : 'text-rose-700'}>
                {dbHealth.integrityCheck.toUpperCase()}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="font-sans text-slate-500 block text-[11px]">DB Size / WAL</span>
              <strong className="text-slate-900">
                {(dbHealth.dbSizeBytes / 1024).toFixed(1)} KB / {(dbHealth.walSizeBytes / 1024).toFixed(1)} KB
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="font-sans text-slate-500 block text-[11px]">Journal Mode</span>
              <strong className="text-blue-700">{dbHealth.journalMode.toUpperCase()}</strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="font-sans text-slate-500 block text-[11px]">Active Sessions</span>
              <strong className="text-slate-900">{dbHealth.activeSessionsCount}</strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
              <span className="font-sans text-slate-500 block text-[11px]">Last Backup</span>
              <strong className="text-slate-900 text-[11px]">
                {dbHealth.lastBackupAt ? new Date(dbHealth.lastBackupAt).toLocaleString('en-IN') : 'None yet'}
              </strong>
            </div>
          </div>
          {dbHealth.tableCounts && (
            <div className="flex flex-wrap gap-3 text-[11px] font-mono text-slate-600 pt-1">
              {Object.entries(dbHealth.tableCounts).map(([tbl, cnt]) => (
                <span key={tbl} className="bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                  {tbl}: <strong className="text-slate-900">{cnt}</strong>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Security Policy + Real SQLite Backup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handleSavePolicy} className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
          <h3 className="font-bold text-slate-900 text-sm border-b border-slate-100 pb-2">
            सुरक्षा नीति सेटिंग्स (Security Policy)
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">न्यूनतम पासवर्ड लंबाई</label>
              <input
                type="number"
                min={6}
                max={32}
                value={policyForm.minPasswordLength ?? 6}
                onChange={e => setPolicyForm(p => ({ ...p, minPasswordLength: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">सेशन समाप्ति (Hours)</label>
              <input
                type="number"
                min={1}
                max={720}
                value={policyForm.sessionExpiryHours ?? 24}
                onChange={e => setPolicyForm(p => ({ ...p, sessionExpiryHours: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">अधिकतम विफल लॉगिन</label>
              <input
                type="number"
                min={2}
                max={20}
                value={policyForm.maxLoginAttempts ?? 5}
                onChange={e => setPolicyForm(p => ({ ...p, maxLoginAttempts: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">लॉकआउट अवधि (Minutes)</label>
              <input
                type="number"
                min={1}
                max={240}
                value={policyForm.lockoutMinutes ?? 15}
                onChange={e => setPolicyForm(p => ({ ...p, lockoutMinutes: Number(e.target.value) }))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
              />
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(policyForm.requireUppercase)}
                onChange={e => setPolicyForm(p => ({ ...p, requireUppercase: e.target.checked }))}
              />
              <span>पासवर्ड में कम से कम 1 Uppercase अक्षर अनिवार्य</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(policyForm.requireNumber)}
                onChange={e => setPolicyForm(p => ({ ...p, requireNumber: e.target.checked }))}
              />
              <span>पासवर्ड में कम से कम 1 संख्या (Digit) अनिवार्य</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(policyForm.requireSpecialChar)}
                onChange={e => setPolicyForm(p => ({ ...p, requireSpecialChar: e.target.checked }))}
              />
              <span>पासवर्ड में Special Character (@, #, !, $) अनिवार्य</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(policyForm.require2FaForAdmins)}
                onChange={e => setPolicyForm(p => ({ ...p, require2FaForAdmins: e.target.checked }))}
              />
              <span>Admin लॉगिन पर अतिरिक्त 2FA / Email OTP सत्यापन नीति चिह्नित करें</span>
            </label>
          </div>

          <button type="submit" className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-blue-800 text-white font-bold cursor-pointer">
            सुरक्षा नीति सेव करें
          </button>
        </form>

        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Database className="w-4 h-4 text-blue-700" />
                <span>वास्तविक SQLite डेटाबेस बैकअप व रिस्टोर ({backups.length})</span>
              </h3>
              <p className="text-slate-500">हर बैकअप SQLite <span className="font-mono">VACUUM INTO</span> से .db फ़ाइल बनाता है</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Backup note (optional)..."
                value={backupNote}
                onChange={e => setBackupNote(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 w-44"
              />
              <button
                type="button"
                disabled={busyAction}
                onClick={handleCreateBackup}
                className="px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white font-bold cursor-pointer whitespace-nowrap"
              >
                + नया बैकअप बनाएं
              </button>
            </div>
          </div>

          {backups.length === 0 ? (
            <p className="text-slate-400 text-center py-8 border border-dashed border-slate-200 rounded-xl">
              अभी कोई मैन्युअल SQLite बैकअप नहीं बना है। ऊपर क्लिक कर तुरंत पहला बैकअप बनाएं।
            </p>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                  <tr>
                    <th className="p-2.5">फ़ाइल नाम / नोट</th>
                    <th className="p-2.5 text-right">आकार</th>
                    <th className="p-2.5">समय</th>
                    <th className="p-2.5 text-center">डाउनलोड / रिस्टोर</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {backups.map(b => (
                    <tr key={b.id}>
                      <td className="p-2.5">
                        <div className="font-mono font-bold text-slate-900">{b.filename}</div>
                        <div className="text-[11px] text-slate-500">{b.type} · {b.note || b.createdBy}</div>
                      </td>
                      <td className="p-2.5 text-right font-mono tabular-nums">
                        {(b.sizeBytes / 1024).toFixed(1)} KB
                      </td>
                      <td className="p-2.5 font-mono text-[11px] text-slate-500">
                        {new Date(b.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="p-2.5 text-center">
                        <div className="flex justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDownloadBackup(b.filename)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>.db</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRestoreTarget(b);
                              setConfirmPhrase('');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* RESTORE CONFIRM MODAL */}
      {restoreTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-rose-900 px-6 py-4 text-white">
              <h3 className="font-bold text-sm">डेटाबेस रिस्टोर सत्यापन (Verified Restore)</h3>
              <p className="text-[11px] text-rose-200">{restoreTarget.filename}</p>
            </div>
            <form onSubmit={handleRestoreConfirm} className="p-6 space-y-4 text-xs">
              <p className="text-slate-700">
                रिस्टोर से पहले वर्तमान डेटाबेस का एक Pre-Restore Safety Backup स्वतः लिया जाएगा। पुष्टि करने के लिए ठीक यही टाइप करें: <strong className="font-mono text-rose-700">RESTORE DATABASE</strong>
              </p>
              <input
                type="text"
                required
                value={confirmPhrase}
                onChange={e => setConfirmPhrase(e.target.value)}
                placeholder="RESTORE DATABASE"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRestoreTarget(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={busyAction || confirmPhrase.trim() !== 'RESTORE DATABASE'}
                  className="px-5 py-2 rounded-xl bg-rose-700 disabled:opacity-40 text-white font-bold cursor-pointer"
                >
                  Confirm Restore
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
