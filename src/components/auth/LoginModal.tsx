import React, { useState } from 'react';
import {
  Mail,
  Lock,
  User as UserIcon,
  ArrowRight,
  Shield,
  CheckCircle,
  AlertCircle,
  X,
  Eye,
  EyeOff,
  KeyRound,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LanguageIconMenu, ThemeIconMenu } from '../common/HeaderUtilityControls';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSelfRegister?: () => void;
  initialResetToken?: string | null;
  onResetTokenConsumed?: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onOpenSelfRegister,
  initialResetToken,
  onResetTokenConsumed,
}) => {
  const {
    requestOtp,
    loginWithPhone,
    loginWithPassword,
    forgotPasswordReset,
    submitPublicResetRequest,
    language,
  } = useApp();
  const isHindi = language === 'hi';

  const [authMode, setAuthMode] = useState<'PASSWORD' | 'OTP' | 'FORGOT' | 'RESET_TOKEN'>(
    initialResetToken ? 'RESET_TOKEN' : 'PASSWORD'
  );
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Supports Email ID (for Salesmen/Staff) or 10-digit Mobile (for Shopkeepers)
  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otp, setOtp] = useState('');
  const [newPass, setNewPass] = useState('');
  const [tokenNewPass, setTokenNewPass] = useState('');
  const [tokenConfirmPass, setTokenConfirmPass] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [resetReqReason, setResetReqReason] = useState('');
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    if (initialResetToken) {
      setAuthMode('RESET_TOKEN');
      setError(null);
      setInfoMsg(
        isHindi
          ? 'सत्यापित रीसेट लिंक प्राप्त हुआ। कृपया अपना नया पासवर्ड सेट करें।'
          : 'Secure password reset link detected. Enter your new password below.'
      );
    }
  }, [initialResetToken, isHindi]);

  if (!isOpen) return null;

  const isEmailInput = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
  const isPhoneInput = (val: string) => val.replace(/\D/g, '').length >= 10;

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    if (!identifier.trim() || !password.trim()) {
      setError(isHindi ? 'कृपया Employee ID / Login ID और पासवर्ड दर्ज करें' : 'Enter User ID and Password');
      return;
    }
    setLoading(true);
    const res = await loginWithPassword(identifier.trim(), password);
    setLoading(false);
    if (res.success) {
      setIdentifier('');
      setPassword('');
      onClose();
    } else {
      setError(res.error || 'अमान्य आईडी या पासवर्ड!');
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    const cleaned = otpIdentifier.trim();
    if (!isEmailInput(cleaned) && !isPhoneInput(cleaned)) {
      setError(
        isHindi
          ? 'सही पंजीकृत Email ID (सेल्समैन) या 10 अंकों का मोबाइल नंबर (दुकानदार) दर्ज करें'
          : 'Enter a valid Registered Email ID or 10-digit Mobile Number'
      );
      return;
    }
    setLoading(true);
    const res = await requestOtp(cleaned, authMode === 'FORGOT' ? 'RESET' : 'LOGIN');
    setLoading(false);
    if (!res.success) {
      setError(res.error || 'OTP भेजने में समस्या');
      return;
    }
    setOtpSent(true);
    setInfoMsg(res.message || 'Verification OTP sent to your registered email.');
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleaned = otpIdentifier.trim();
    setLoading(true);
    if (authMode === 'FORGOT') {
      const res = await forgotPasswordReset(cleaned, otp, newPass);
      setLoading(false);
      if (res.success) {
        setAuthMode('PASSWORD');
        setOtpSent(false);
        setOtp('');
        setNewPass('');
        setInfoMsg(isHindi ? 'पासवर्ड बदल गया! अब नए पासवर्ड से लॉगिन करें।' : 'Password updated. Please sign in.');
      } else {
        setError(res.error || 'Password reset failed.');
      }
      return;
    }

    const res = await loginWithPhone(cleaned, otp);
    setLoading(false);
    if (res.success) {
      setOtpSent(false);
      setOtp('');
      onClose();
    } else {
      setError(res.error || 'अमान्य OTP।');
    }
  };

  const handleResetByToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    if (!initialResetToken) {
      setError('Reset token missing.');
      return;
    }
    if (tokenNewPass.length < 6) {
      setError(isHindi ? 'नया पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।' : 'Password must be at least 6 characters.');
      return;
    }
    if (tokenNewPass !== tokenConfirmPass) {
      setError(isHindi ? 'दोनों पासवर्ड मेल नहीं खा रहे हैं।' : 'Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/reset-by-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: initialResetToken, newPassword: tokenNewPass }),
      });
      const data = await resp.json().catch(() => ({}));
      setLoading(false);
      if (!resp.ok) {
        setError(data?.error || 'Reset token expired or invalid.');
        return;
      }
      onResetTokenConsumed?.();
      setTokenNewPass('');
      setTokenConfirmPass('');
      setAuthMode('PASSWORD');
      setInfoMsg(
        data?.message ||
          (isHindi ? 'पासवर्ड सफलतापूर्वक बदल गया! अब नए पासवर्ड से लॉगिन करें।' : 'Password updated cleanly. Please log in.')
      );
    } catch {
      setLoading(false);
      setError('Network error while resetting password.');
    }
  };

  const handleRequestAdminReset = async () => {
    setError(null);
    setInfoMsg(null);
    const cleaned = otpIdentifier.trim();
    if (!cleaned) {
      setError(
        isHindi
          ? 'कृपया अपना Login ID, मोबाइल नंबर या Email दर्ज करें।'
          : 'Enter your Login ID, Mobile Number, or Email first.'
      );
      return;
    }
    setLoading(true);
    const res = await submitPublicResetRequest(cleaned, resetReqReason.trim() || undefined);
    setLoading(false);
    if (!res.success) {
      setError(res.error || 'Could not submit reset request.');
      return;
    }
    setInfoMsg(
      res.message ||
        'आपका पासवर्ड रीसेट अनुरोध Admin और Billing Desk को भेज दिया गया है।'
    );
    setResetReqReason('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#091120]/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-[var(--erp-surface)] text-[var(--erp-text)] shadow-2xl border border-[var(--erp-border)] overflow-hidden mi-animate-in">
        <div className="bg-[#0B1528] p-5 text-[#FAF8F4] relative border-b border-[#C8A258]/20">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/icon.svg"
                alt="Monika Industries Logo"
                className="w-10 h-10 rounded-xl border border-[#C8A258]/40 bg-[#0B1528] shrink-0"
              />
              <div className="min-w-0">
                <h2 className="font-editorial text-lg font-semibold text-[#FAF8F4] leading-tight">
                  {isHindi ? 'मोनिका इंडस्ट्रीज लॉगिन' : 'Partner & Staff Login'}
                </h2>
                <p className="text-xs text-[#9FB0CC] truncate">
                  {isHindi ? 'Employee ID, Email OTP या मोबाइल' : 'Employee ID, Email OTP or Mobile'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <LanguageIconMenu tone="navy" />
              <ThemeIconMenu tone="navy" />
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-lg text-[#9FB0CC] hover:text-white hover:bg-white/10 flex items-center justify-center transition cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex rounded-xl bg-[#132340] p-1 mt-4 text-[11px] font-semibold border border-white/10">
            <button
              type="button"
              onClick={() => {
                setAuthMode('PASSWORD');
                setError(null);
                setInfoMsg(null);
              }}
              className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${
                authMode === 'PASSWORD' ? 'bg-[#0D7A6F] text-white' : 'text-[#9FB0CC] hover:text-white'
              }`}
            >
              ID &amp; Password
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('OTP');
                setOtpSent(false);
                setError(null);
                setInfoMsg(null);
              }}
              className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${
                authMode === 'OTP' ? 'bg-[#0D7A6F] text-white' : 'text-[#9FB0CC] hover:text-white'
              }`}
            >
              Email / Mobile OTP
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('FORGOT');
                setOtpSent(false);
                setError(null);
                setInfoMsg(null);
              }}
              className={`flex-1 py-1.5 rounded-lg transition cursor-pointer ${
                authMode === 'FORGOT' ? 'bg-[#0D7A6F] text-white' : 'text-[#9FB0CC] hover:text-white'
              }`}
            >
              Forgot Password
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="p-3 bg-rose-500/10 border border-[#D95757]/30 rounded-xl text-xs text-[#D95757] flex items-center gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {infoMsg && (
            <div className="p-3 bg-emerald-500/10 border border-[#21966F]/30 rounded-xl text-xs text-[#21966F] flex items-center gap-2 font-semibold">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>{infoMsg}</span>
            </div>
          )}

          {authMode === 'PASSWORD' && (
            <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[var(--erp-text)] mb-1">
                  {isHindi
                    ? 'Employee ID / Login ID / Email या मोबाइल'
                    : 'Employee ID / Login ID / Email or Mobile'}
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-[var(--erp-muted)] absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="EMP-SL-001 / Login ID / Email / Mobile"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-sm focus:outline-hidden focus:ring-2 focus:ring-[#13A89E]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--erp-text)] mb-1">
                  {isHindi ? 'पासवर्ड (Password)' : 'Password'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--erp-muted)] absolute left-3 top-2.5" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-10 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-sm focus:outline-hidden focus:ring-2 focus:ring-[#13A89E]"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-[#13A89E] hover:bg-[#0F9188] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
              >
                <span>{loading ? 'Signing in...' : isHindi ? 'लॉगिन करें' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {authMode === 'RESET_TOKEN' && (
            <form onSubmit={handleResetByToken} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[var(--erp-text)] mb-1">
                  {isHindi ? 'नया पासवर्ड (New Password)' : 'New Password'}
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={tokenNewPass}
                  onChange={(e) => setTokenNewPass(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-sm focus:outline-hidden focus:ring-2 focus:ring-[#13A89E]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--erp-text)] mb-1">
                  {isHindi ? 'नया पासवर्ड दोहराएं (Confirm Password)' : 'Confirm New Password'}
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={tokenConfirmPass}
                  onChange={(e) => setTokenConfirmPass(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-sm focus:outline-hidden focus:ring-2 focus:ring-[#13A89E]"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-[#21966F] hover:opacity-90 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
              >
                <CheckCircle className="w-4 h-4" />
                <span>{loading ? 'Updating...' : isHindi ? 'नया पासवर्ड सेट करें' : 'Set New Password'}</span>
              </button>
            </form>
          )}

          {(authMode === 'OTP' || authMode === 'FORGOT') && (
            <>
              <div className="p-2.5 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/25 text-[11px] text-[var(--erp-text)] font-semibold">
                {isHindi
                  ? 'सेल्समैन अपनी पंजीकृत Email ID दर्ज करें (सेल्समैन के लिए Mobile OTP नहीं है)। दुकानदार मोबाइल नंबर भी उपयोग कर सकते हैं।'
                  : 'Salesmen enter Registered Email ID (Email OTP / Password only). Shopkeepers may use Mobile or Email.'}
              </div>

              {!otpSent ? (
                <form onSubmit={handleSendOtp} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[var(--erp-text)] mb-1">
                      {isHindi
                        ? 'पंजीकृत Email ID (सेल्समैन) / मोबाइल नंबर (दुकानदार)'
                        : 'Registered Email ID or Mobile Number'}
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[var(--erp-muted)] absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={otpIdentifier}
                        onChange={(e) => setOtpIdentifier(e.target.value)}
                        placeholder="rahul.sales@monikaindustries.in or 98XXXXXXXX"
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-sm focus:outline-hidden focus:ring-2 focus:ring-[#13A89E]"
                        required
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 bg-[#13A89E] hover:bg-[#0F9188] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>{loading ? 'Sending...' : isHindi ? 'OTP भेजें' : 'Send OTP'}</span>
                  </button>

                  {authMode === 'FORGOT' && (
                    <div className="pt-3 border-t border-[var(--erp-border)] space-y-2">
                      <div className="text-[11px] font-bold text-[var(--erp-muted)]">
                        {isHindi
                          ? 'अथवा दुकानदार पासवर्ड रीसेट अनुरोध सीधे Admin / Billing Desk को भेजें:'
                          : 'Or send Shopkeeper Password Reset Request directly to Admin / Billing Desk:'}
                      </div>
                      <input
                        type="text"
                        value={resetReqReason}
                        onChange={(e) => setResetReqReason(e.target.value)}
                        placeholder={isHindi ? 'वैकल्पिक कारण (जैसे पासवर्ड भूल गए)' : 'Optional note (e.g. Forgot portal password)'}
                        className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs"
                      />
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => void handleRequestAdminReset()}
                        className="w-full py-2 rounded-xl border border-[#13A89E]/50 text-[#13A89E] hover:bg-[#13A89E]/10 text-xs font-bold cursor-pointer disabled:opacity-60"
                      >
                        {isHindi ? 'Admin / Biller को पासवर्ड रीसेट अनुरोध भेजें' : 'Request Password Reset from Admin / Biller'}
                      </button>
                    </div>
                  )}
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-[var(--erp-text)] mb-1">
                      {isHindi ? '6 अंकों का OTP दर्ज करें' : 'Enter 6-Digit OTP'}
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-center tracking-[0.4em] font-mono text-base font-bold focus:outline-hidden focus:ring-2 focus:ring-[#13A89E]"
                      required
                    />
                  </div>
                  {authMode === 'FORGOT' && (
                    <div>
                      <label className="block text-xs font-bold text-[var(--erp-text)] mb-1">
                        {isHindi ? 'नया पासवर्ड चुनें (कम से कम 6 अक्षर)' : 'New Password (min 6 chars)'}
                      </label>
                      <input
                        type="password"
                        minLength={6}
                        value={newPass}
                        onChange={(e) => setNewPass(e.target.value)}
                        placeholder="••••••••"
                        className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-sm focus:outline-hidden focus:ring-2 focus:ring-[#13A89E]"
                        required
                      />
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 bg-[#21966F] hover:opacity-90 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle className="w-4 h-4" />
                    <span>
                      {authMode === 'FORGOT'
                        ? isHindi
                          ? 'पासवर्ड अपडेट करें'
                          : 'Reset Password'
                        : isHindi
                        ? 'सत्यापित कर लॉगिन करें'
                        : 'Verify & Sign In'}
                    </span>
                  </button>
                </form>
              )}
            </>
          )}

          {onOpenSelfRegister && (
            <div className="pt-3 border-t border-[var(--erp-border)] text-center flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSelfRegister();
                }}
                className="text-xs font-bold text-[#13A89E] hover:underline cursor-pointer"
              >
                {isHindi ? 'नई दुकान जोड़ें / सेल्फ रजिस्ट्रेशन →' : 'New Shopkeeper Self Registration →'}
              </button>
              <span className="text-[10px] text-[var(--erp-muted)] flex items-center gap-1">
                <Shield className="w-3 h-3 text-[#E5B86B]" /> RBAC Protected
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
