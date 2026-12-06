import React, { useMemo, useState } from 'react';
import {
  User as UserIcon,
  KeyRound,
  CalendarClock,
  Activity,
  Bell,
  PhoneCall,
  LogOut,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Sun,
  Moon,
  Monitor,
  Globe,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { EmployeeKycSubmissionModal } from './EmployeeKycSubmissionModal';
import { t } from '../../utils/i18n';

export type AccountSectionTab =
  | 'PROFILE'
  | 'PASSWORD'
  | 'ATTENDANCE'
  | 'ACTIVITY'
  | 'NOTIFICATIONS'
  | 'SUPPORT';

interface AccountCenterPanelProps {
  initialTab?: AccountSectionTab;
}

export const AccountCenterPanel: React.FC<AccountCenterPanelProps> = ({ initialTab = 'PROFILE' }) => {
  const {
    currentUser,
    attendance,
    auditLogs,
    notifications,
    contactSettings,
    language,
    setLanguage,
    themePreference,
    setUserThemePreference,
    themeSyncToAccount,
    setThemeSyncToAccount,
    changePassword,
    myCheckIn,
    myCheckOut,
    markNotificationRead,
    markAllNotificationsRead,
    logout,
  } = useApp();

  const [subTab, setSubTab] = useState<AccountSectionTab>(initialTab);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdFeedback, setPwdFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [attNote, setAttNote] = useState('');
  const [attMsg, setAttMsg] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [kycModalOpen, setKycModalOpen] = useState(false);

  const isKycEligibleStaff = ['SALESMAN', 'BILLER', 'PACKER', 'DELIVERY_BOY'].includes(currentUser.role);

  const today = new Date().toISOString().slice(0, 10);

  const myAttendance = useMemo(
    () =>
      attendance
        .filter((a) => a.userId === currentUser.id)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [attendance, currentUser.id]
  );

  const todayAtt = myAttendance.find((a) => a.date === today);

  const myActivities = useMemo(
    () =>
      auditLogs
        .filter((l) => l.actorId === currentUser.id || l.actorName === currentUser.name)
        .slice(0, 60),
    [auditLogs, currentUser.id, currentUser.name]
  );

  const myNotifs = useMemo(
    () =>
      notifications.filter(
        (n) =>
          (!n.targetUserId || n.targetUserId === currentUser.id) &&
          (!n.targetRole || n.targetRole === currentUser.role)
      ),
    [notifications, currentUser.id, currentUser.role]
  );

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdFeedback(null);
    if (!currentPwd || !newPwd) {
      setPwdFeedback({
        type: 'err',
        msg: language === 'hi' ? 'पुराना और नया पासवर्ड दोनों दर्ज करें।' : 'Enter current and new password.',
      });
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdFeedback({
        type: 'err',
        msg: language === 'hi' ? 'नया पासवर्ड और पुष्टि मेल नहीं खाते।' : 'New password and confirmation do not match.',
      });
      return;
    }
    const res = await changePassword(currentPwd, newPwd);
    if (res.success) {
      setPwdFeedback({
        type: 'ok',
        msg: language === 'hi' ? 'पासवर्ड सफलतापूर्वक बदल दिया गया।' : 'Password updated successfully.',
      });
      setCurrentPwd('');
      setNewPwd('');
      setConfirmPwd('');
    } else {
      setPwdFeedback({ type: 'err', msg: res.error || 'Password update failed' });
    }
  };

  const handleCheckIn = async () => {
    const res = await myCheckIn(attNote);
    setAttMsg(
      res.success
        ? { type: 'ok', msg: language === 'hi' ? 'आज की उपस्थिति (Check-in) दर्ज हो गई।' : 'Checked in successfully.' }
        : { type: 'err', msg: res.error || 'Check-in failed' }
    );
  };

  const handleCheckOut = async () => {
    const res = await myCheckOut();
    setAttMsg(
      res.success
        ? { type: 'ok', msg: language === 'hi' ? 'चेक-आउट (Check-out) दर्ज हो गया।' : 'Checked out successfully.' }
        : { type: 'err', msg: res.error || 'Check-out failed' }
    );
  };

  const isStaff = currentUser.role !== 'RETAILER';

  const navItems: { id: AccountSectionTab; label: string; hi: string; icon: React.ReactNode; show: boolean }[] = [
    { id: 'PROFILE', label: 'My Profile', hi: 'मेरी प्रोफ़ाइल', icon: <UserIcon className="w-4 h-4" />, show: true },
    { id: 'PASSWORD', label: 'Change Password', hi: 'पासवर्ड बदलें', icon: <KeyRound className="w-4 h-4" />, show: true },
    { id: 'ATTENDANCE', label: 'Attendance', hi: 'मेरी उपस्थिति', icon: <CalendarClock className="w-4 h-4" />, show: isStaff },
    { id: 'ACTIVITY', label: 'My Activity', hi: 'मेरी गतिविधियाँ', icon: <Activity className="w-4 h-4" />, show: true },
    { id: 'NOTIFICATIONS', label: 'Notifications', hi: 'सूचनाएं', icon: <Bell className="w-4 h-4" />, show: true },
    { id: 'SUPPORT', label: 'Support Contacts', hi: 'सहायता संपर्क', icon: <PhoneCall className="w-4 h-4" />, show: true },
  ];

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar + Logout */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {navItems
            .filter((item) => item.show)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  subTab === item.id
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.icon}
                <span>{language === 'hi' ? item.hi : item.label}</span>
              </button>
            ))}
        </div>
        <button
          type="button"
          onClick={() => setShowLogoutConfirm(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap"
        >
          <LogOut className="w-4 h-4" />
          <span>{language === 'hi' ? 'लॉगआउट करें' : 'Logout'}</span>
        </button>
      </div>

      {subTab === 'PROFILE' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
            {language === 'hi' ? 'खाता एवं कर्मचारी विवरण' : 'Profile & Account Details'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">{language === 'hi' ? 'पूरा नाम' : 'Full Name'}</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{currentUser.name}</p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">{language === 'hi' ? 'रोल व कोड' : 'Role & Employee ID'}</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 font-mono">
                {currentUser.role} · {currentUser.employeeId || currentUser.id}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">{language === 'hi' ? 'लॉगिन ID / यूज़रनेम' : 'Login ID / Username'}</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 font-mono">
                {currentUser.username || '-'}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">{language === 'hi' ? 'मोबाइल नंबर' : 'Mobile Phone'}</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5 font-mono tabular-nums">
                {currentUser.phone || '-'}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">{language === 'hi' ? 'ईमेल' : 'Email Address'}</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{currentUser.email || '-'}</p>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70">
              <p className="text-xs text-slate-500 dark:text-slate-400">{language === 'hi' ? 'पद व क्षेत्र' : 'Designation & Area'}</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {currentUser.role === 'RETAILER'
                  ? 'Shopkeeper Account'
                  : currentUser.designation || currentUser.department || currentUser.assignedBeat || currentUser.role}
              </p>
            </div>
          </div>

          {isKycEligibleStaff && (
            <div className="mt-5 p-4 rounded-xl bg-teal-50/70 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800/60 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <ShieldCheck className="w-4 h-4 text-teal-600" />
                  <span>{language === 'hi' ? 'कर्मचारी KYC एवं दस्तावेज़ (Encrypted Vault)' : 'My KYC Documents (AES-256 Encrypted)'}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Status: <span className="font-mono font-bold text-teal-700 dark:text-teal-300">{currentUser.employeeKycStatus || 'NOT_SUBMITTED'}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setKycModalOpen(true)}
                className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer"
              >
                {language === 'hi' ? 'My KYC Documents / अपलोड करें' : 'My KYC Documents'}
              </button>
            </div>
          )}

          {/* Display, Theme & Language Preferences */}
          <div className="mt-5 p-4 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] space-y-4">
            <div>
              <h4 className="text-sm font-bold text-[var(--erp-text)]">
                {t(language, 'theme.appearanceTitle')}
              </h4>
              <p className="text-xs text-[var(--erp-muted)] mt-0.5">
                {t(language, 'theme.appearanceDesc')}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Theme Mode */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[var(--erp-muted)]">
                  {t(language, 'theme.label')}
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                  {([
                    { key: 'LIGHT', label: t(language, 'theme.light'), icon: Sun },
                    { key: 'DARK', label: t(language, 'theme.dark'), icon: Moon },
                    { key: 'SYSTEM', label: t(language, 'theme.system'), icon: Monitor },
                  ] as const).map((opt) => {
                    const Icon = opt.icon;
                    const active = themePreference === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setUserThemePreference(opt.key)}
                        className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition ${
                          active
                            ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                            : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setThemeSyncToAccount(false)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                      !themeSyncToAccount
                        ? 'border-[#13A89E] bg-[#13A89E]/12 text-[#0F8C84] dark:text-[#7EE6DE]'
                        : 'border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-muted)]'
                    }`}
                  >
                    {t(language, 'theme.deviceOnly')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setThemeSyncToAccount(true)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                      themeSyncToAccount
                        ? 'border-[#13A89E] bg-[#13A89E]/12 text-[#0F8C84] dark:text-[#7EE6DE]'
                        : 'border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-muted)]'
                    }`}
                  >
                    {t(language, 'theme.syncAccount')}
                  </button>
                </div>
              </div>

              {/* Language Mode */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[var(--erp-muted)]">
                  {t(language, 'common.language')}
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                  <button
                    type="button"
                    onClick={() => setLanguage('hi')}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                      language === 'hi'
                        ? 'bg-[#13A89E] text-white'
                        : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    <span>हिन्दी (Hindi)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLanguage('en')}
                    className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                      language === 'en'
                        ? 'bg-[#13A89E] text-white'
                        : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    <span>English</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {isKycEligibleStaff && (
        <EmployeeKycSubmissionModal isOpen={kycModalOpen} onClose={() => setKycModalOpen(false)} />
      )}

      {subTab === 'PASSWORD' && (
        <form
          onSubmit={handlePasswordChange}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 max-w-lg space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {language === 'hi' ? 'पासवर्ड बदलें' : 'Change Password'}
          </h3>
          {pwdFeedback && (
            <div
              className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
                pwdFeedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                  : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
              }`}
            >
              {pwdFeedback.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{pwdFeedback.msg}</span>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {language === 'hi' ? 'वर्तमान पासवर्ड' : 'Current Password'}
            </label>
            <input
              type="password"
              value={currentPwd}
              onChange={(e) => setCurrentPwd(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {language === 'hi' ? 'नया पासवर्ड' : 'New Password'}
            </label>
            <input
              type="password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {language === 'hi' ? 'नए पासवर्ड की पुष्टि करें' : 'Confirm New Password'}
            </label>
            <input
              type="password"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              required
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-700"
          >
            {language === 'hi' ? 'पासवर्ड अपडेट करें' : 'Update Password'}
          </button>
        </form>
      )}

      {subTab === 'ATTENDANCE' && isStaff && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {language === 'hi' ? 'आज की उपस्थिति (Check-In / Check-Out)' : "Today's Attendance"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
                {today} · {todayAtt ? `${todayAtt.status} · In: ${todayAtt.checkInTime || '-'} · Out: ${todayAtt.checkOutTime || '-'}` : 'Not checked in yet'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={attNote}
                onChange={(e) => setAttNote(e.target.value)}
                placeholder={language === 'hi' ? 'उपस्थिति टिप्पणी (वैकल्पिक)' : 'Optional note'}
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleCheckIn}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                {language === 'hi' ? 'चेक-इन करें' : 'Check In'}
              </button>
              <button
                type="button"
                onClick={handleCheckOut}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold hover:bg-slate-800"
              >
                {language === 'hi' ? 'चेक-आउट करें' : 'Check Out'}
              </button>
            </div>
          </div>

          {attMsg && (
            <div
              className={`p-3 rounded-lg border text-xs ${
                attMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {attMsg.msg}
            </div>
          )}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">{language === 'hi' ? 'दिनांक' : 'Date'}</th>
                    <th className="px-4 py-2.5 font-semibold">{language === 'hi' ? 'स्थिति' : 'Status'}</th>
                    <th className="px-4 py-2.5 font-semibold">{language === 'hi' ? 'चेक-इन' : 'Check In'}</th>
                    <th className="px-4 py-2.5 font-semibold">{language === 'hi' ? 'चेक-आउट' : 'Check Out'}</th>
                    <th className="px-4 py-2.5 font-semibold">{language === 'hi' ? 'टिप्पणी' : 'Note'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {myAttendance.slice(0, 30).map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono tabular-nums">{row.date}</td>
                      <td className="px-4 py-2.5 font-medium">{row.status}</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">{row.checkInTime || '-'}</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">{row.checkOutTime || '-'}</td>
                      <td className="px-4 py-2.5 text-slate-500">{row.note || '-'}</td>
                    </tr>
                  ))}
                  {myAttendance.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        {language === 'hi' ? 'कोई उपस्थिति रिकॉर्ड उपलब्ध नहीं है।' : 'No attendance records found.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'ACTIVITY' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {language === 'hi' ? 'मेरी हाल की गतिविधियाँ (Audit History)' : 'My Recent Activity'}
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500">{myActivities.length} entries</span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {myActivities.map((act) => (
              <div key={act.id} className="px-5 py-3 flex flex-wrap items-start justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">{act.targetTitle}</p>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">{act.description}</p>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">{act.timestamp}</span>
              </div>
            ))}
            {myActivities.length === 0 && (
              <div className="px-5 py-8 text-center text-xs text-slate-500">
                {language === 'hi' ? 'अभी तक कोई गतिविधि दर्ज नहीं है।' : 'No activity logs recorded yet.'}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'NOTIFICATIONS' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {language === 'hi' ? 'मेरी सूचनाएं' : 'My Notifications'}
            </h3>
            <button
              type="button"
              onClick={() => markAllNotificationsRead()}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              {language === 'hi' ? 'सभी पढ़ी हुई चिह्नित करें' : 'Mark all read'}
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {myNotifs.map((n) => (
              <div key={n.id} className="px-5 py-3 flex items-start justify-between gap-3 text-xs">
                <div>
                  <p className={`font-semibold ${n.isRead ? 'text-slate-600 dark:text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                    {n.title}
                  </p>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                    {language === 'hi' && n.hindiMessage ? n.hindiMessage : n.message}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">{n.timestamp}</p>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                  >
                    {language === 'hi' ? 'पढ़ा गया' : 'Mark Read'}
                  </button>
                )}
              </div>
            ))}
            {myNotifs.length === 0 && (
              <div className="px-5 py-8 text-center text-xs text-slate-500">
                {language === 'hi' ? 'कोई नई सूचना नहीं है।' : 'No notifications found.'}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'SUPPORT' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {language === 'hi' ? 'मोनिका इंडस्ट्रीज — सहायता व संपर्क निर्देशिका' : 'Support & Escalation Contacts'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <p className="text-slate-500">{language === 'hi' ? 'हेल्पलाइन व ऑफिस फोन' : 'Primary Office & Support'}</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1 font-mono tabular-nums">
                {contactSettings.companyPhone}
              </p>
              <p className="text-slate-500 mt-1">{contactSettings.businessHours}</p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <p className="text-slate-500">{language === 'hi' ? 'बिलिंग व डिस्पैच डेस्क' : 'Billing & Dispatch Desk'}</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1 font-mono tabular-nums">
                {contactSettings.orderBookingHelpPhone || contactSettings.companyPhone}
              </p>
              <p className="text-slate-500 mt-1">WhatsApp: {contactSettings.whatsappNumber}</p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <p className="text-slate-500">{language === 'hi' ? 'आपातकालीन / मालिक सहायता' : 'Emergency & Accounts Escalation'}</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1 font-mono tabular-nums">
                {contactSettings.paymentSupportPhone || contactSettings.customerSupportPhone || contactSettings.companyPhone}
              </p>
              <p className="text-slate-500 mt-1">{contactSettings.officeAddress}</p>
            </div>
          </div>
        </div>
      )}

      {/* Logout confirmation modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-sm w-full p-5 space-y-4">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {language === 'hi' ? 'लॉगआउट की पुष्टि करें' : 'Confirm Logout'}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {language === 'hi'
                ? 'क्या आप वाकई वर्तमान सत्र से लॉगआउट करना चाहते हैं?'
                : 'Are you sure you want to end your current ERP session?'}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
              >
                {language === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => logout()}
                className="px-3.5 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
              >
                {language === 'hi' ? 'हाँ, लॉगआउट करें' : 'Yes, Logout'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
