import React, { useEffect, useState } from 'react';
import {
  Bell,
  Building2,
  CheckCircle2,
  CreditCard,
  Database,
  Palette,
  RotateCcw,
  Save,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CompanySettings, ThemeId } from '../../types';

interface AdminGlobalSettingsTabProps {
  onNavigateTab?: (tabKey: string) => void;
}

const THEME_PRESETS: {
  id: ThemeId;
  name: string;
  desc: string;
  bgPreview: string;
  primaryPreview: string;
  accentPreview: string;
}[] = [
  {
    id: 'LIGHT',
    name: 'Monika Signature (Light)',
    desc: 'Midnight Navy साइडबार, Peacock Teal एक्शन और Warm Ivory सतह',
    bgPreview: '#f5f4ef',
    primaryPreview: '#142b3b',
    accentPreview: '#13a89e',
  },
  {
    id: 'MODERN_BLUE',
    name: 'Ocean Teal Corporate',
    desc: 'Deep Ocean Blue व Peacock Teal प्रीमियम कॉर्पोरेट लुक',
    bgPreview: '#f5f4ef',
    primaryPreview: '#203f52',
    accentPreview: '#13a89e',
  },
  {
    id: 'NAVY_GREY',
    name: 'Midnight Gold Accent',
    desc: 'Midnight Navy हेडर और Champagne Gold हाइलाइट टोन',
    bgPreview: '#efede6',
    primaryPreview: '#142b3b',
    accentPreview: '#e5b86b',
  },
  {
    id: 'GREEN_WHITE',
    name: 'Emerald Wholesale',
    desc: 'ताज़गी भरा हरा FMCG व्यापारिक लुक',
    bgPreview: '#f4f7f5',
    primaryPreview: '#142b3b',
    accentPreview: '#21966f',
  },
  {
    id: 'DARK_PRO',
    name: 'Dark Midnight Navy',
    desc: 'कम रोशनी के लिए प्रोफेशनल Midnight Navy डार्क मोड',
    bgPreview: '#0c1b26',
    primaryPreview: '#142b3b',
    accentPreview: '#13a89e',
  },
  {
    id: 'CUSTOM',
    name: 'Custom Brand Color',
    desc: 'अपनी पसंद का प्राइमरी व एक्सेंट रंग चुनें',
    bgPreview: '#f5f4ef',
    primaryPreview: '#142b3b',
    accentPreview: '#13a89e',
  },
];

export const AdminGlobalSettingsTab: React.FC<AdminGlobalSettingsTabProps> = ({ onNavigateTab }) => {
  const {
    companySettings,
    themeSettings,
    securityPolicy,
    attendancePolicy,
    backups,
    dbHealth,
    updateCompanySettings,
    updateThemeSettings,
    updateSecurityPolicy,
    updateAttendancePolicy,
    adminBroadcastNotice,
    createDbBackup,
    fetchDbHealth,
  } = useApp();

  const [subTab, setSubTab] = useState<
    'COMPANY' | 'BUSINESS' | 'HR_RULES' | 'RBAC' | 'BANKING' | 'THEME' | 'NOTICES' | 'BACKUP'
  >('COMPANY');

  const [companyForm, setCompanyForm] = useState<CompanySettings>(companySettings);
  const [customPrimary, setCustomPrimary] = useState(themeSettings.customPrimaryColor || '#1d4ed8');
  const [customAccent, setCustomAccent] = useState(themeSettings.customAccentColor || '#0ea5e9');
  const [sidebarStyle, setSidebarStyle] = useState<'LIGHT' | 'DARK' | 'GRADIENT'>(
    themeSettings.sidebarStyle || 'LIGHT'
  );

  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [broadcastAudience, setBroadcastAudience] = useState('ALL_SHOPKEEPERS_AND_STAFF');
  const [backupNote, setBackupNote] = useState('');

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setCompanyForm(companySettings);
  }, [companySettings]);

  const notify = (msg: string) => {
    setErrorMsg(null);
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateCompanySettings(companyForm);
      notify('कंपनी और व्यापार नियम सफलतापूर्वक अपडेट हो गए।');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyTheme = async (themeId: ThemeId) => {
    setBusy(true);
    try {
      const res = await updateThemeSettings({
        activeTheme: themeId,
        customPrimaryColor: customPrimary,
        customAccentColor: customAccent,
        sidebarStyle,
      });
      if (!res.success) {
        setErrorMsg(res.error || 'Theme update failed');
        return;
      }
      notify(`ERP थीम "${themeId}" सभी पोर्टल्स पर लागू हो गई।`);
    } finally {
      setBusy(false);
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMsg.trim()) return;
    setBusy(true);
    try {
      await adminBroadcastNotice(broadcastTitle.trim(), broadcastMsg.trim(), broadcastAudience);
      setBroadcastTitle('');
      setBroadcastMsg('');
      notify('ब्रॉडकास्ट सूचना सभी चयनित यूजर्स को भेज दी गई।');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickBackup = async () => {
    setBusy(true);
    try {
      const res = await createDbBackup(backupNote || 'Manual Admin Global Settings Backup');
      if (!res.success) {
        setErrorMsg(res.error || 'Backup failed');
        return;
      }
      await fetchDbHealth();
      setBackupNote('');
      notify('डेटाबेस स्नैपशॉट बैकअप सफलतापूर्वक बन गया।');
    } finally {
      setBusy(false);
    }
  };

  const tabs = [
    { key: 'COMPANY', label: '1. कंपनी जानकारी', icon: Building2 },
    { key: 'BUSINESS', label: '2. बिजनेस नियम', icon: Sliders },
    { key: 'HR_RULES', label: '3. हाजिरी/पेरोल नियम', icon: Users },
    { key: 'RBAC', label: '4. सुरक्षा व लॉगिन', icon: ShieldCheck },
    { key: 'BANKING', label: '5. बैंकिंग व बिलिंग', icon: CreditCard },
    { key: 'THEME', label: '6. पोर्टल थीम व रंग', icon: Palette },
    { key: 'NOTICES', label: '7. अलर्ट व नोटिस', icon: Bell },
    { key: 'BACKUP', label: '8. डेटाबेस बैकअप', icon: Database },
  ] as const;

  return (
    <div className="space-y-4">
      <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-4">
        <h2 className="text-lg font-bold text-[var(--erp-text)] flex items-center gap-2">
          <Settings className="w-5 h-5 text-[var(--erp-primary)]" />
          ग्लोबल ERP कंट्रोल व थीम स्टूडियो (Global Settings — 8 Sections)
        </h2>
        <p className="text-xs text-[var(--erp-muted)]">
          Monika Industries, Sojat City (Rajasthan) · कंपनी प्रोफ़ाइल, बैंकिंग, सुरक्षा, 5-थीम स्विचर व बैकअप
        </p>

        <div className="flex flex-wrap gap-2 mt-4">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.key}
                onClick={() => setSubTab(t.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  subTab === t.key
                    ? 'bg-[var(--erp-primary)] text-white'
                    : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] hover:opacity-80'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 rounded-lg px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{feedback}</span>
        </div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 rounded-lg px-4 py-2.5 text-xs font-semibold flex items-center justify-between">
          <span className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" />
            {errorMsg}
          </span>
          <button onClick={() => setErrorMsg(null)} className="underline">बंद करें</button>
        </div>
      )}

      {/* 1. COMPANY PROFILE */}
      {subTab === 'COMPANY' && (
        <form
          onSubmit={handleSaveCompany}
          className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-5 space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">कंपनी का नाम</label>
              <input
                type="text"
                value={companyForm.companyName}
                onChange={(e) => setCompanyForm((f) => ({ ...f, companyName: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">टैगलाइन</label>
              <input
                type="text"
                value={companyForm.tagline}
                onChange={(e) => setCompanyForm((f) => ({ ...f, tagline: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">संचालक (Owner Name)</label>
              <input
                type="text"
                value={companyForm.ownerName}
                onChange={(e) => setCompanyForm((f) => ({ ...f, ownerName: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Admin / Order Phone</label>
              <input
                type="text"
                value={companyForm.adminPhone}
                onChange={(e) => setCompanyForm((f) => ({ ...f, adminPhone: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">WhatsApp Support No.</label>
              <input
                type="text"
                value={companyForm.whatsappSupportNumber}
                onChange={(e) => setCompanyForm((f) => ({ ...f, whatsappSupportNumber: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">GSTIN Number</label>
              <input
                type="text"
                value={companyForm.gstNumber}
                onChange={(e) => setCompanyForm((f) => ({ ...f, gstNumber: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">पता (Address)</label>
              <input
                type="text"
                value={companyForm.address}
                onChange={(e) => setCompanyForm((f) => ({ ...f, address: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">शहर, राज्य व पिनकोड</label>
              <input
                type="text"
                value={companyForm.cityStatePin}
                onChange={(e) => setCompanyForm((f) => ({ ...f, cityStatePin: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">FSSAI License No.</label>
              <input
                type="text"
                value={companyForm.fssaiNumber || ''}
                onChange={(e) => setCompanyForm((f) => ({ ...f, fssaiNumber: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-[var(--erp-primary)] text-white font-semibold inline-flex items-center gap-1.5">
              <Save className="w-3.5 h-3.5" /> कंपनी प्रोफ़ाइल सेव करें
            </button>
          </div>
        </form>
      )}

      {/* 2. BUSINESS RULES */}
      {subTab === 'BUSINESS' && (
        <form
          onSubmit={handleSaveCompany}
          className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-5 space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">न्यूनतम ऑर्डर मूल्य (₹)</label>
              <input
                type="number"
                min={0}
                value={companyForm.minOrderValue ?? 1000}
                onChange={(e) => setCompanyForm((f) => ({ ...f, minOrderValue: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Loyalty Points प्रति ₹1000 बिल</label>
              <input
                type="number"
                min={0}
                value={companyForm.loyaltyPointsPer1000 ?? 10}
                onChange={(e) => setCompanyForm((f) => ({ ...f, loyaltyPointsPer1000: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">हाइलाइट उत्पाद श्रेणी</label>
              <input
                type="text"
                value={companyForm.highlightCategory || ''}
                onChange={(e) => setCompanyForm((f) => ({ ...f, highlightCategory: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-6 pt-1">
            <label className="flex items-center gap-2 font-semibold text-[var(--erp-text)]">
              <input
                type="checkbox"
                checked={Boolean(companyForm.loyaltyEnabled)}
                onChange={(e) => setCompanyForm((f) => ({ ...f, loyaltyEnabled: e.target.checked }))}
              />
              दुकानदार लॉयल्टी पॉइंट्स सक्रिय करें
            </label>
            <label className="flex items-center gap-2 font-semibold text-[var(--erp-text)]">
              <input
                type="checkbox"
                checked={companyForm.manufacturingEnabled !== false}
                onChange={(e) => setCompanyForm((f) => ({ ...f, manufacturingEnabled: e.target.checked }))}
              />
              पेपर कप मैन्युफैक्चरिंग मॉड्यूल सक्रिय रखें
            </label>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-[var(--erp-primary)] text-white font-semibold">
              बिजनेस नियम सेव करें
            </button>
          </div>
        </form>
      )}

      {/* 3. HR & PAYROLL SUMMARY */}
      {subTab === 'HR_RULES' && (
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm text-[var(--erp-text)]">वर्तमान हाजिरी, लेट कटौती व लीव नियम</h3>
              <p className="text-[var(--erp-muted)]">सैलरी कैलकुलेशन में सीधे उपयोग होने वाले नियम</p>
            </div>
            {onNavigateTab && (
              <button
                onClick={() => onNavigateTab('PAYROLL')}
                className="px-3 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-semibold"
              >
                पूरा पेरोल नियम संपादक खोलें
              </button>
            )}
          </div>
          {attendancePolicy && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-[var(--erp-surface-2)]">
                <div className="text-[var(--erp-muted)]">Shift Timing</div>
                <div className="font-bold text-[var(--erp-text)] tabular-nums">
                  {attendancePolicy.shiftStartTime} – {attendancePolicy.shiftEndTime}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[var(--erp-surface-2)]">
                <div className="text-[var(--erp-muted)]">Grace (Office / Field)</div>
                <div className="font-bold text-[var(--erp-text)] tabular-nums">
                  {attendancePolicy.officeGraceMinutes}m / {attendancePolicy.fieldGraceMinutes}m
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[var(--erp-surface-2)]">
                <div className="text-[var(--erp-muted)]">Free Lates / Mode</div>
                <div className="font-bold text-[var(--erp-text)]">
                  {attendancePolicy.maxFreeLatePerMonth} · {attendancePolicy.lateDeductionType}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[var(--erp-surface-2)]">
                <div className="text-[var(--erp-muted)]">Divisor / OT Rate</div>
                <div className="font-bold text-[var(--erp-text)] tabular-nums">
                  {attendancePolicy.payrollDivisorMode} · ₹{attendancePolicy.overtimeRatePerHour}/hr
                </div>
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={async () => {
                await updateAttendancePolicy({ carryForwardEnabled: !(attendancePolicy?.carryForwardEnabled ?? true) });
                notify('Carry Forward नियम बदला गया।');
              }}
              className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-semibold"
            >
              Toggle Carry Forward ({attendancePolicy?.carryForwardEnabled ? 'ON' : 'OFF'})
            </button>
          </div>
        </div>
      )}

      {/* 4. RBAC & SECURITY */}
      {subTab === 'RBAC' && (
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm text-[var(--erp-text)]">पासवर्ड, सेशन व लॉगिन सुरक्षा नीति</h3>
              <p className="text-[var(--erp-muted)]">
                SMTP Email OTP Status: {securityPolicy?.smtpConfigured ? 'Configured' : 'Simulated / Console OTP Mode'}
              </p>
            </div>
            {onNavigateTab && (
              <button
                onClick={() => onNavigateTab('GRANULAR_PERMISSIONS')}
                className="px-3 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-semibold"
              >
                Granular RBAC मैट्रिक्स खोलें
              </button>
            )}
          </div>
          {securityPolicy && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-[var(--erp-surface-2)]">
                <div className="text-[var(--erp-muted)]">Min Password Len</div>
                <div className="font-bold tabular-nums">{securityPolicy.minPasswordLength} chars</div>
              </div>
              <div className="p-3 rounded-lg bg-[var(--erp-surface-2)]">
                <div className="text-[var(--erp-muted)]">Max Failed Logins</div>
                <div className="font-bold tabular-nums">{securityPolicy.maxLoginAttempts} attempts</div>
              </div>
              <div className="p-3 rounded-lg bg-[var(--erp-surface-2)]">
                <div className="text-[var(--erp-muted)]">Session Expiry</div>
                <div className="font-bold tabular-nums">{securityPolicy.sessionExpiryHours} hrs</div>
              </div>
              <div className="p-3 rounded-lg bg-[var(--erp-surface-2)]">
                <div className="text-[var(--erp-muted)]">Suspicious Login Alert</div>
                <div className="font-bold">{securityPolicy.alertOnSuspiciousLogin ? 'ENABLED' : 'OFF'}</div>
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={async () => {
                await updateSecurityPolicy({
                  alertOnSuspiciousLogin: !(securityPolicy?.alertOnSuspiciousLogin ?? true),
                });
                notify('Suspicious Login Alert सेटिंग अपडेट हुई।');
              }}
              className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-semibold"
            >
              Toggle Login Alert ({securityPolicy?.alertOnSuspiciousLogin ? 'ON' : 'OFF'})
            </button>
          </div>
        </div>
      )}

      {/* 5. BANKING & BILLING */}
      {subTab === 'BANKING' && (
        <form
          onSubmit={handleSaveCompany}
          className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-5 space-y-4 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Bank Name</label>
              <input
                type="text"
                value={companyForm.bankName || ''}
                onChange={(e) => setCompanyForm((f) => ({ ...f, bankName: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Account Number</label>
              <input
                type="text"
                value={companyForm.bankAccountNumber || ''}
                onChange={(e) => setCompanyForm((f) => ({ ...f, bankAccountNumber: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">IFSC Code</label>
              <input
                type="text"
                value={companyForm.bankIfsc || ''}
                onChange={(e) => setCompanyForm((f) => ({ ...f, bankIfsc: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Bank Branch</label>
              <input
                type="text"
                value={companyForm.bankBranch || ''}
                onChange={(e) => setCompanyForm((f) => ({ ...f, bankBranch: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Company UPI ID</label>
              <input
                type="text"
                value={companyForm.upiId || ''}
                onChange={(e) => setCompanyForm((f) => ({ ...f, upiId: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Biller Desk Name / Phone</label>
              <input
                type="text"
                value={`${companyForm.billerName} (${companyForm.billerPhone})`}
                onChange={(e) => setCompanyForm((f) => ({ ...f, billerName: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-[var(--erp-primary)] text-white font-semibold">
              बैंकिंग विवरण सेव करें
            </button>
          </div>
        </form>
      )}

      {/* 6. WEBSITE & ERP THEME SWITCHER */}
      {subTab === 'THEME' && (
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-5 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm text-[var(--erp-text)]">
                संपूर्ण ERP पोर्टल थीम चुनें (Admin + सभी 5 स्टाफ/दुकानदार पोर्टल पर लाइव लागू)
              </h3>
              <p className="text-[var(--erp-muted)]">
                वर्तमान सक्रिय थीम: <strong>{themeSettings.activeTheme}</strong>
              </p>
            </div>
            <button
              onClick={() => handleApplyTheme('MODERN_BLUE')}
              disabled={busy}
              className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] font-semibold inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Default
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            {THEME_PRESETS.map((preset) => {
              const isActive = themeSettings.activeTheme === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyTheme(preset.id)}
                  className={`text-left rounded-xl border p-3.5 transition-all ${
                    isActive
                      ? 'border-[var(--erp-primary)] ring-2 ring-[var(--erp-primary)]/30 bg-[var(--erp-surface-2)]'
                      : 'border-[var(--erp-border)] bg-[var(--erp-surface)] hover:border-[var(--erp-primary)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-[var(--erp-text)]">{preset.name}</span>
                    {isActive && <CheckCircle2 className="w-4 h-4 text-[var(--erp-primary)]" />}
                  </div>
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className="w-6 h-4 rounded border border-black/10" style={{ backgroundColor: preset.bgPreview }} />
                    <span className="w-6 h-4 rounded" style={{ backgroundColor: preset.primaryPreview }} />
                    <span className="w-6 h-4 rounded" style={{ backgroundColor: preset.accentPreview }} />
                  </div>
                  <p className="text-[11px] text-[var(--erp-muted)] leading-snug">{preset.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="border-t border-[var(--erp-border)] pt-4 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Custom Primary Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={customPrimary}
                  onChange={(e) => setCustomPrimary(e.target.value)}
                  className="w-10 h-8 rounded cursor-pointer border border-[var(--erp-border)]"
                />
                <input
                  type="text"
                  value={customPrimary}
                  onChange={(e) => setCustomPrimary(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Custom Accent Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={customAccent}
                  onChange={(e) => setCustomAccent(e.target.value)}
                  className="w-10 h-8 rounded cursor-pointer border border-[var(--erp-border)]"
                />
                <input
                  type="text"
                  value={customAccent}
                  onChange={(e) => setCustomAccent(e.target.value)}
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Sidebar Style</label>
              <select
                value={sidebarStyle}
                onChange={(e) => setSidebarStyle(e.target.value as 'LIGHT' | 'DARK' | 'GRADIENT')}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              >
                <option value="LIGHT">Clean Light Surface</option>
                <option value="DARK">Deep Navy Dark</option>
                <option value="GRADIENT">Brand Gradient</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => handleApplyTheme('CUSTOM')}
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[var(--erp-primary)] text-white font-semibold"
            >
              Custom Color लागू करें
            </button>
          </div>
        </div>
      )}

      {/* 7. ALERTS & BROADCAST NOTICES */}
      {subTab === 'NOTICES' && (
        <form
          onSubmit={handleBroadcast}
          className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-5 space-y-4 text-xs"
        >
          <h3 className="font-bold text-sm text-[var(--erp-text)]">तुरंत सभी यूजर्स को ब्रॉडकास्ट अलर्ट भेजें</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="सूचना शीर्षक (Title)"
              value={broadcastTitle}
              onChange={(e) => setBroadcastTitle(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
            />
            <select
              value={broadcastAudience}
              onChange={(e) => setBroadcastAudience(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
            >
              <option value="ALL_SHOPKEEPERS_AND_STAFF">सभी दुकानदार व स्टाफ</option>
              <option value="ALL_STAFF">केवल कर्मचारी व फील्ड टीम</option>
              <option value="ALL_SHOPKEEPERS">केवल दुकानदार</option>
            </select>
          </div>
          <textarea
            rows={3}
            required
            placeholder="संदेश लिखें..."
            value={broadcastMsg}
            onChange={(e) => setBroadcastMsg(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          />
          <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-[var(--erp-primary)] text-white font-semibold">
            सूचना प्रसारित करें
          </button>
        </form>
      )}

      {/* 8. DATABASE BACKUP & HEALTH */}
      {subTab === 'BACKUP' && (
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm text-[var(--erp-text)]">SQLite डेटाबेस स्वास्थ्य व स्नैपशॉट बैकअप</h3>
              <p className="text-[var(--erp-muted)]">
                Integrity: <strong>{dbHealth?.integrityCheck || 'ok'}</strong> · Total Backups:{' '}
                <strong className="tabular-nums">{backups.length}</strong>
              </p>
            </div>
            {onNavigateTab && (
              <button
                onClick={() => onNavigateTab('SYSTEM_SECURITY')}
                className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-semibold"
              >
                फुल बैकअप व रिस्टोर कंसोल खोलें
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="बैकअप नोट (वैकल्पिक)"
              value={backupNote}
              onChange={(e) => setBackupNote(e.target.value)}
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
            />
            <button
              onClick={handleQuickBackup}
              disabled={busy}
              className="px-4 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-semibold"
            >
              अभी बैकअप बनाएं
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
