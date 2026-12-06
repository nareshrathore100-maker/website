import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Lock,
  Mail,
  User as UserIcon,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  Phone,
  MessageCircle,
  MapPin,
  X,
  RefreshCw,
  Clock,
  Store,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ERP_VISUALS } from '../../utils/visualAssets';
import { LanguageIconMenu, ThemeIconMenu } from '../common/HeaderUtilityControls';
import {
  AuthPasswordPolicy,
  ShopkeeperRegistrationFlow,
  evaluatePasswordStrength,
} from './ShopkeeperRegistrationFlow';

export type AuthPortalMode = 'PASSWORD' | 'EMAIL_OTP' | 'FORGOT' | 'RESET_TOKEN' | 'REGISTER';

interface AuthPortalPageProps {
  initialMode?: AuthPortalMode;
  initialResetToken?: string | null;
  onResetTokenConsumed?: () => void;
  onBackToWebsite: () => void;
}

const DEFAULT_POLICY: AuthPasswordPolicy = {
  minLength: 6,
  requireUppercase: false,
  requireNumber: false,
  requireSpecial: false,
};

export const AuthPortalPage: React.FC<AuthPortalPageProps> = ({
  initialMode = 'PASSWORD',
  initialResetToken = null,
  onResetTokenConsumed,
  onBackToWebsite,
}) => {
  const {
    loginWithPassword,
    requestOtp,
    loginWithPhone,
    submitPublicResetRequest,
    companySettings,
    contactSettings,
    language,
  } = useApp();
  const isHindi = language === 'hi';

  const [mode, setMode] = useState<AuthPortalMode>(initialResetToken ? 'RESET_TOKEN' : initialMode);

  // Server Auth Config (SMTP availability for Email OTP & Reset Links + Password Policy)
  const [authConfig, setAuthConfig] = useState<{
    loaded: boolean;
    emailOtpEnabled: boolean;
    passwordResetEmailEnabled: boolean;
    passwordPolicy: AuthPasswordPolicy;
  }>({
    loaded: false,
    emailOtpEnabled: false,
    passwordResetEmailEnabled: false,
    passwordPolicy: DEFAULT_POLICY,
  });

  // Shared form states preserved cleanly across view transitions
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // Email OTP state
  const [otpEmail, setOtpEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);

  // Forgot Password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotCooldown, setForgotCooldown] = useState(0);
  const [showDeskResetHelp, setShowDeskResetHelp] = useState(false);
  const [deskResetIdentifier, setDeskResetIdentifier] = useState('');
  const [deskResetReason, setDeskResetReason] = useState('');

  // Reset Token state
  const [tokenState, setTokenState] = useState<'CHECKING' | 'VALID' | 'INVALID' | 'DONE'>('CHECKING');
  const [tokenErrorMsg, setTokenErrorMsg] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);

  // Feedback & Support modal
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);

  useEffect(() => {
    if (initialResetToken) {
      setMode('RESET_TOKEN');
    } else if (initialMode) {
      setMode(initialMode);
    }
  }, [initialMode, initialResetToken]);

  // Fetch non-sensitive server auth capabilities
  useEffect(() => {
    let active = true;
    fetch('/api/auth/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setAuthConfig({
          loaded: true,
          emailOtpEnabled: Boolean(data.emailOtpEnabled),
          passwordResetEmailEnabled: Boolean(data.passwordResetEmailEnabled),
          passwordPolicy: data.passwordPolicy || DEFAULT_POLICY,
        });
      })
      .catch(() => {
        if (!active) return;
        setAuthConfig((prev) => ({ ...prev, loaded: true }));
      });
    return () => {
      active = false;
    };
  }, []);

  // Validate reset/setup token immediately when present
  useEffect(() => {
    if (mode !== 'RESET_TOKEN' || !initialResetToken) return;
    let active = true;
    setTokenState('CHECKING');
    setTokenErrorMsg('');
    fetch(`/api/auth/verify-reset-token?token=${encodeURIComponent(initialResetToken)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (data?.valid) {
          setTokenState('VALID');
        } else {
          setTokenState('INVALID');
          setTokenErrorMsg(
            data?.message ||
              (isHindi
                ? 'यह पासवर्ड रीसेट लिंक समाप्त या अमान्य हो चुका है।'
                : 'This password reset link is invalid or has expired.')
          );
        }
      })
      .catch(() => {
        if (!active) return;
        setTokenState('INVALID');
        setTokenErrorMsg(
          isHindi
            ? 'लिंक सत्यापित करने में नेटवर्क त्रुटि हुई।'
            : 'Unable to verify reset link right now.'
        );
      });
    return () => {
      active = false;
    };
  }, [mode, initialResetToken, isHindi]);

  // Cooldown timers
  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = window.setInterval(() => {
      setOtpCooldown((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [otpCooldown]);

  useEffect(() => {
    if (forgotCooldown <= 0) return;
    const t = window.setInterval(() => {
      setForgotCooldown((s) => (s > 1 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [forgotCooldown]);

  const switchMode = (next: AuthPortalMode) => {
    setError(null);
    setInfoMsg(null);
    if (next === 'EMAIL_OTP' && !otpEmail && identifier.includes('@')) {
      setOtpEmail(identifier.trim());
    }
    if (next === 'FORGOT' && !forgotEmail && (identifier.includes('@') || otpEmail.includes('@'))) {
      setForgotEmail((otpEmail || identifier).trim());
    }
    setMode(next);
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    if (!identifier.trim() || !password) {
      setError(
        isHindi
          ? 'कृपया अपना User ID / Email / मोबाइल नंबर और पासवर्ड दर्ज करें।'
          : 'Please enter your User ID / Email / Mobile and Password.'
      );
      return;
    }
    setLoading(true);
    const res = await loginWithPassword(identifier.trim(), password, rememberMe);
    setLoading(false);
    if (!res.success) {
      setError(
        res.error || (isHindi ? 'अमान्य आईडी या पासवर्ड। कृपया पुनः जांचें।' : 'Invalid credentials. Please try again.')
      );
    }
  };

  const handleSendEmailOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError(null);
    setInfoMsg(null);
    const clean = otpEmail.trim().toLowerCase();
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setError(
        isHindi
          ? 'कृपया सही पंजीकृत ईमेल पता दर्ज करें।'
          : 'Please enter a valid registered email address.'
      );
      return;
    }
    setLoading(true);
    const res = await requestOtp(clean, 'LOGIN');
    setLoading(false);
    if (!res.success) {
      setError(res.error || (isHindi ? 'OTP भेजने में समस्या हुई।' : 'Could not send Email OTP.'));
      if (res.retryAfterSeconds) setOtpCooldown(res.retryAfterSeconds);
      return;
    }
    setOtpSent(true);
    setOtpCooldown(res.cooldownSeconds || 60);
    setInfoMsg(
      isHindi
        ? 'यदि यह ईमेल पंजीकृत है, तो 6 अंकों का सत्यापन कोड आपके इनबॉक्स में भेज दिया गया है।'
        : res.message || 'If this email is registered, a 6-digit verification OTP has been sent to your inbox.'
    );
  };

  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError(isHindi ? 'कृपया 6 अंकों का मान्य OTP दर्ज करें।' : 'Please enter the 6-digit verification OTP.');
      return;
    }
    setLoading(true);
    const res = await loginWithPhone(otpEmail.trim().toLowerCase(), otpCode.trim(), rememberMe);
    setLoading(false);
    if (!res.success) {
      setError(res.error || (isHindi ? 'अमान्य या समय-समाप्त OTP।' : 'Invalid or expired OTP.'));
    }
  };

  const handleRequestResetLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    const clean = forgotEmail.trim().toLowerCase();
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setError(
        isHindi ? 'कृपया अपना पंजीकृत ईमेल पता दर्ज करें।' : 'Please enter your registered email address.'
      );
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/request-reset-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: clean }),
      });
      const data = await resp.json().catch(() => ({}));
      setLoading(false);
      if (!resp.ok) {
        setError(data?.error || (isHindi ? 'रीसेट लिंक भेजने में समस्या हुई।' : 'Could not send reset link.'));
        if (data?.retryAfterSeconds) setForgotCooldown(Number(data.retryAfterSeconds));
        return;
      }
      setForgotSent(true);
      setForgotCooldown(Number(data?.cooldownSeconds || 60));
      setInfoMsg(
        isHindi
          ? 'यदि यह ईमेल हमारे सिस्टम में पंजीकृत है, तो पासवर्ड रीसेट लिंक आपके इनबॉक्स में भेज दिया गया है।'
          : data?.message || 'If an account matches this email, a secure one-time password reset link has been sent.'
      );
    } catch {
      setLoading(false);
      setError(isHindi ? 'नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।' : 'Network error. Please try again.');
    }
  };

  const handleSubmitDeskReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    const target = (deskResetIdentifier || forgotEmail).trim();
    if (!target) {
      setError(
        isHindi
          ? 'कृपया अपना Login ID, मोबाइल नंबर या ईमेल दर्ज करें।'
          : 'Enter your Login ID, registered Mobile Number, or Email.'
      );
      return;
    }
    setLoading(true);
    const res = await submitPublicResetRequest(target, deskResetReason.trim() || undefined);
    setLoading(false);
    if (!res.success) {
      setError(res.error || (isHindi ? 'अनुरोध सबमिट नहीं हो सका।' : 'Could not submit reset request.'));
      return;
    }
    setInfoMsg(
      res.message ||
        (isHindi
          ? 'आपका पासवर्ड रीसेट अनुरोध Admin व Billing Desk को भेज दिया गया है।'
          : 'Your password reset request has been sent to Monika Industries Admin & Billing Desk.')
    );
    setDeskResetReason('');
  };

  const resetStrength = evaluatePasswordStrength(newPassword, authConfig.passwordPolicy);

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!initialResetToken) {
      setError('Reset link token is missing.');
      return;
    }
    if (!resetStrength.meetsPolicy) {
      setError(
        isHindi
          ? `कृपया कम से कम ${authConfig.passwordPolicy.minLength} अक्षरों का मजबूत पासवर्ड चुनें।`
          : `Password must meet all policy requirements (minimum ${authConfig.passwordPolicy.minLength} characters).`
      );
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError(isHindi ? 'दोनों पासवर्ड मेल नहीं खा रहे हैं।' : 'New Password and Confirm Password do not match.');
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/reset-by-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: initialResetToken, newPassword }),
      });
      const data = await resp.json().catch(() => ({}));
      setLoading(false);
      if (!resp.ok) {
        setError(data?.error || (isHindi ? 'रीसेट लिंक समाप्त या अमान्य है।' : 'Reset link is invalid or expired.'));
        return;
      }
      onResetTokenConsumed?.();
      setNewPassword('');
      setConfirmNewPassword('');
      setTokenState('DONE');
    } catch {
      setLoading(false);
      setError(isHindi ? 'नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।' : 'Network error. Please try again.');
    }
  };

  const supportPhone =
    contactSettings?.customerSupportPhone ||
    contactSettings?.companyPhone ||
    companySettings?.adminPhone ||
    '9649094777';
  const supportWhatsapp = (
    contactSettings?.whatsappNumber ||
    companySettings?.whatsappSupportNumber ||
    supportPhone
  ).replace(/\D/g, '');
  const supportEmail = contactSettings?.email || 'care.monikaindustries@gmail.com';
  const supportAddress =
    (isHindi ? contactSettings?.officeAddressHi : contactSettings?.officeAddress) ||
    companySettings?.address ||
    'Sojat City, Pali, Rajasthan - 306104';

  const isRegisterMode = mode === 'REGISTER';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--erp-bg)] text-[var(--erp-text)] overflow-x-clip">
      {/* ===================================================================== */}
      {/* LEFT BRAND PANEL — DEEP MIDNIGHT NAVY ROYAL SHOWCASE                  */}
      {/* ===================================================================== */}
      <aside className="relative bg-[#0B1528] text-[#FAF8F4] lg:w-[45%] xl:w-[46%] lg:min-h-screen lg:sticky lg:top-0 flex flex-col justify-between overflow-hidden border-b lg:border-b-0 lg:border-r border-[#C8A258]/20">
        {/* Subtle Architectural Background Image & Navy Vignette */}
        <div className="absolute inset-0 pointer-events-none select-none">
          <img
            src={ERP_VISUALS.royalHero}
            alt=""
            className="w-full h-full object-cover opacity-22 mix-blend-luminosity scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#0B1528]/95 via-[#0B1528]/88 to-[#16366B]/85" />
          <div className="absolute -bottom-32 -left-24 w-96 h-96 rounded-full bg-[#C8A258]/10 blur-3xl" />
          <div className="absolute top-12 right-0 w-72 h-72 rounded-full bg-[#0D7A6F]/12 blur-3xl" />
        </div>

        {/* Mobile Compact Header vs Desktop Full Editorial Composition */}
        <div className="relative z-10 px-5 py-4 sm:px-8 sm:py-6 lg:p-10 xl:p-12 flex flex-col h-full justify-between gap-6">
          {/* Top Brand Lockup (Original Logo Unmodified) */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBackToWebsite}
              className="flex items-center gap-3.5 text-left group cursor-pointer"
            >
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl border border-[#C8A258]/45 bg-[#0B1528]/90 p-1 flex items-center justify-center shadow-lg shrink-0">
                <img
                  src="/icon.svg"
                  alt="Monika Industries"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="font-editorial text-lg sm:text-xl font-semibold tracking-wide text-[#FAF8F4] group-hover:text-[#C8A258] transition">
                  MONIKA INDUSTRIES
                </div>
                <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#C8A258]">
                  {isHindi ? 'सोजत सिटी · राजस्थान' : 'Sojat City · Rajasthan'}
                </div>
              </div>
            </button>

            {/* Mobile-only compact utility icons inside Navy Header */}
            <div className="flex lg:hidden items-center gap-1.5">
              <LanguageIconMenu tone="navy" />
              <ThemeIconMenu tone="navy" />
            </div>
          </div>

          {/* Editorial Headline & Visual Composition */}
          <div className="space-y-5 lg:my-auto py-1 lg:py-6">
            <div className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-[#C8A258] font-semibold">
              <span className="w-6 h-px bg-[#C8A258]" />
              <span>{isHindi ? 'अधिकृत व्यापार पोर्टल' : 'Official Trade Portal'}</span>
            </div>

            <div className="space-y-2.5">
              <h1 className="font-editorial text-2xl sm:text-3xl lg:text-4xl xl:text-[42px] font-semibold leading-[1.15] text-[#FAF8F4]">
                {isHindi ? 'मोनिका इंडस्ट्रीज में आपका स्वागत है' : 'Welcome to Monika Industries'}
              </h1>
              <p className="text-sm sm:text-base text-[#C2CFE3] max-w-md leading-relaxed">
                {isHindi
                  ? 'आपका व्यवसाय। आपके ऑर्डर। एक जुड़ा हुआ प्लेटफॉर्म।'
                  : 'Your Business. Your Orders. One Connected Platform.'}
              </p>
            </div>

            {/* Curated FMCG & Distribution Photography Strip (Desktop / Tablet) */}
            <div className="hidden lg:grid grid-cols-2 gap-3.5 pt-2 max-w-md">
              <div className="rounded-2xl overflow-hidden border border-[#C8A258]/25 bg-[#101E38]/80 shadow-xl group">
                <div className="aspect-[16/10] overflow-hidden">
                  <img
                    src={ERP_VISUALS.paperCups}
                    alt="Monika Paper Cups"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                </div>
                <div className="px-3.5 py-2.5">
                  <div className="text-[11px] font-semibold text-[#FAF8F4]">
                    {isHindi ? 'इन-हाउस पेपर कप निर्माण' : 'In-House Paper Cups'}
                  </div>
                  <div className="text-[10px] text-[#9FB0CC]">
                    {isHindi ? 'खाद्य-ग्रेड व बल्क सप्लाई' : 'Food-grade bulk manufacturing'}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl overflow-hidden border border-[#C8A258]/25 bg-[#101E38]/80 shadow-xl group">
                <div className="aspect-[16/10] overflow-hidden">
                  <img
                    src={ERP_VISUALS.edibleOilGhee}
                    alt="FMCG Distribution"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                </div>
                <div className="px-3.5 py-2.5">
                  <div className="text-[11px] font-semibold text-[#FAF8F4]">
                    {isHindi ? 'प्रमुख FMCG वितरण' : 'Premier FMCG Supply'}
                  </div>
                  <div className="text-[10px] text-[#9FB0CC]">
                    {isHindi ? 'तेल, किराना व दैनिक उत्पाद' : 'Oils, staples & daily essentials'}
                  </div>
                </div>
              </div>
            </div>

            {/* Subtle Value Pillars (Desktop) */}
            <div className="hidden lg:grid grid-cols-3 gap-3 pt-2 max-w-md border-t border-white/10">
              <div>
                <div className="text-xs font-semibold text-[#FAF8F4]">
                  {isHindi ? 'सीधा ऑर्डर' : 'Direct Ordering'}
                </div>
                <div className="text-[11px] text-[#9FB0CC] mt-0.5">
                  {isHindi ? '24×7 डिजिटल कैटलॉग' : '24×7 wholesale catalog'}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#FAF8F4]">
                  {isHindi ? 'सटीक बिलिंग' : 'Live Ledger'}
                </div>
                <div className="text-[11px] text-[#9FB0CC] mt-0.5">
                  {isHindi ? 'GST इनवॉइस व रसीदें' : 'GST invoices & receipts'}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#FAF8F4]">
                  {isHindi ? 'सुरक्षित लॉगिन' : 'Role-Protected'}
                </div>
                <div className="text-[11px] text-[#9FB0CC] mt-0.5">
                  {isHindi ? 'एन्क्रिप्टेड एक्सेस' : 'Encrypted ERP access'}
                </div>
              </div>
            </div>
          </div>

          {/* Left Footer (Desktop) */}
          <div className="hidden lg:flex items-center justify-between text-[11px] text-[#8EA2C2] pt-4 border-t border-white/10">
            <span>© {new Date().getFullYear()} Monika Industries</span>
            <span className="flex items-center gap-1.5 text-[#C8A258]">
              <ShieldCheck className="w-3.5 h-3.5" />
              {isHindi ? 'सुरक्षित एंटरप्राइज पोर्टल' : 'Secured Enterprise Access'}
            </span>
          </div>
        </div>
      </aside>

      {/* ===================================================================== */}
      {/* RIGHT PANEL — WARM IVORY / DARK NAVY AUTHENTICATION SUITE             */}
      {/* ===================================================================== */}
      <main className="flex-1 flex flex-col min-w-0 bg-[var(--erp-bg)]">
        {/* Top Utility Bar */}
        <header className="px-4 sm:px-8 py-3.5 sm:py-4 flex items-center justify-between gap-3 border-b border-[var(--erp-border)]/70 bg-[var(--erp-surface)]/70 backdrop-blur-xs sticky top-0 z-20">
          <button
            type="button"
            onClick={onBackToWebsite}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[var(--erp-text)] hover:text-[#16366B] dark:hover:text-[#C8A258] transition cursor-pointer min-h-[38px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isHindi ? 'वेबसाइट पर वापस जाएं' : 'Back to Website'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSupportOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--erp-muted)] hover:text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] transition cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{isHindi ? 'सहायता' : 'Support'}</span>
            </button>
            <div className="hidden lg:flex items-center gap-1.5">
              <LanguageIconMenu tone="surface" />
              <ThemeIconMenu tone="surface" />
            </div>
          </div>
        </header>

        {/* Centered Form Area */}
        <div className="flex-1 flex items-center justify-center px-4 py-6 sm:px-8 sm:py-10">
          <div
            className={`w-full transition-all duration-300 ${
              isRegisterMode ? 'max-w-[680px]' : 'max-w-[460px]'
            }`}
          >
            <div className="rounded-3xl bg-[var(--erp-surface)] border border-[var(--erp-border)] shadow-xl shadow-[#0B1528]/5 dark:shadow-black/30 p-5 sm:p-8">
              {/* ============================================================= */}
              {/* MODE 1 & 2: PASSWORD LOGIN & EMAIL OTP LOGIN                  */}
              {/* ============================================================= */}
              {(mode === 'PASSWORD' || mode === 'EMAIL_OTP') && (
                <div className="space-y-6 mi-animate-in">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C8A258]">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{isHindi ? 'सदस्य व पार्टनर लॉगिन' : 'Partner & Staff Sign In'}</span>
                    </div>
                    <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--erp-text)] mt-1">
                      {isHindi ? 'अपने खाते में लॉगिन करें' : 'Sign In to Your Account'}
                    </h2>
                    <p className="text-sm text-[var(--erp-muted)] mt-1">
                      {isHindi
                        ? 'लॉगिन के बाद सिस्टम स्वतः आपको आपके डैशबोर्ड पर ले जाएगा।'
                        : 'Your workspace dashboard loads automatically based on your verified role.'}
                    </p>
                  </div>

                  {/* Clean Two-Option Login Method Switcher */}
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                    <button
                      type="button"
                      onClick={() => switchMode('PASSWORD')}
                      className={`py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                        mode === 'PASSWORD'
                          ? 'bg-[#0B1528] text-[#FAF8F4] shadow-xs'
                          : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>{isHindi ? 'पासवर्ड से लॉगिन' : 'Password Login'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('EMAIL_OTP')}
                      className={`py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                        mode === 'EMAIL_OTP'
                          ? 'bg-[#0B1528] text-[#FAF8F4] shadow-xs'
                          : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                      }`}
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{isHindi ? 'ईमेल OTP लॉगिन' : 'Email OTP Login'}</span>
                    </button>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs sm:text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2.5 font-medium"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  {infoMsg && (
                    <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 flex items-start gap-2.5 font-medium">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{infoMsg}</span>
                    </div>
                  )}

                  {/* PASSWORD FORM */}
                  {mode === 'PASSWORD' && (
                    <form onSubmit={handlePasswordLogin} className="space-y-4">
                      <div>
                        <label
                          htmlFor="mi-auth-id"
                          className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5"
                        >
                          {isHindi ? 'User ID / ईमेल / मोबाइल नंबर' : 'User ID / Email / Mobile'}
                        </label>
                        <div className="relative">
                          <UserIcon className="w-4 h-4 text-[var(--erp-muted)] absolute left-3.5 top-3.5" />
                          <input
                            id="mi-auth-id"
                            type="text"
                            autoComplete="username"
                            value={identifier}
                            onChange={(e) => setIdentifier(e.target.value)}
                            placeholder={
                              isHindi ? 'Login ID, ईमेल या 10 अंकों का मोबाइल' : 'Login ID, Email, or Mobile Number'
                            }
                            className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-[var(--erp-text)] text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258] transition"
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label
                            htmlFor="mi-auth-password"
                            className="block text-xs font-semibold text-[var(--erp-text)]"
                          >
                            {isHindi ? 'पासवर्ड' : 'Password'}
                          </label>
                          <button
                            type="button"
                            onClick={() => switchMode('FORGOT')}
                            className="text-xs font-semibold text-[#16366B] dark:text-[#C8A258] hover:underline cursor-pointer"
                          >
                            {isHindi ? 'पासवर्ड भूल गए?' : 'Forgot Password?'}
                          </button>
                        </div>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-[var(--erp-muted)] absolute left-3.5 top-3.5" />
                          <input
                            id="mi-auth-password"
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full min-h-[46px] pl-10 pr-12 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-[var(--erp-text)] text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258] transition"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-2 top-1.5 w-9 h-9 rounded-lg flex items-center justify-center text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <label className="flex items-center gap-2.5 text-xs text-[var(--erp-muted)] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="w-4 h-4 accent-[#0B1528] rounded cursor-pointer"
                        />
                        <span>
                          {isHindi
                            ? 'इस डिवाइस पर मुझे लॉगिन रखें (Remember Me)'
                            : 'Keep me signed in on this device (Remember Me)'}
                        </span>
                      </label>

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full min-h-[48px] py-3 px-5 rounded-xl bg-[#0B1528] hover:bg-[#16366B] text-[#FAF8F4] text-sm font-semibold flex items-center justify-center gap-2 shadow-md shadow-[#0B1528]/15 transition cursor-pointer disabled:opacity-60"
                      >
                        <span>
                          {loading
                            ? isHindi
                              ? 'सत्यापन हो रहा है...'
                              : 'Signing In...'
                            : isHindi
                            ? 'सुरक्षित लॉगिन करें'
                            : 'Login Securely'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </form>
                  )}

                  {/* EMAIL OTP FORM (STRICTLY BACKEND SMTP-GATED — ZERO FAKE OTP) */}
                  {mode === 'EMAIL_OTP' && (
                    <div className="space-y-4">
                      {authConfig.loaded && !authConfig.emailOtpEnabled ? (
                        <div className="rounded-2xl border border-[#C8A258]/35 bg-[#C8A258]/8 p-5 space-y-3">
                          <div className="flex items-start gap-3">
                            <Mail className="w-5 h-5 text-[#C8A258] shrink-0 mt-0.5" />
                            <div className="space-y-1">
                              <h3 className="text-sm font-bold text-[var(--erp-text)]">
                                {isHindi
                                  ? 'ईमेल OTP सेवा अभी सक्रिय नहीं है'
                                  : 'Email OTP Service Not Configured'}
                              </h3>
                              <p className="text-xs text-[var(--erp-muted)] leading-relaxed">
                                {isHindi
                                  ? 'सुरक्षा कारणों से ईमेल OTP लॉगिन केवल तभी उपलब्ध होता है जब सर्वर पर आधिकारिक SMTP ईमेल सेवा कॉन्फ़िगर की गई हो। कृपया पासवर्ड से लॉगिन करें।'
                                  : 'For account security, Email OTP login activates only when the backend SMTP email service is configured. Please sign in using Password Login.'}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => switchMode('PASSWORD')}
                            className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-[#0B1528] hover:bg-[#16366B] text-[#FAF8F4] text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>{isHindi ? 'पासवर्ड लॉगिन पर जाएं' : 'Continue with Password Login'}</span>
                          </button>
                        </div>
                      ) : !otpSent ? (
                        <form onSubmit={handleSendEmailOtp} className="space-y-4">
                          <div>
                            <label
                              htmlFor="mi-otp-email"
                              className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5"
                            >
                              {isHindi ? 'पंजीकृत ईमेल पता' : 'Registered Email Address'}
                            </label>
                            <div className="relative">
                              <Mail className="w-4 h-4 text-[var(--erp-muted)] absolute left-3.5 top-3.5" />
                              <input
                                id="mi-otp-email"
                                type="email"
                                autoComplete="email"
                                value={otpEmail}
                                onChange={(e) => setOtpEmail(e.target.value)}
                                placeholder="name@monikaindustries.in"
                                className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-[var(--erp-text)] text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258]"
                                required
                              />
                            </div>
                            <p className="text-[11px] text-[var(--erp-muted)] mt-1.5">
                              {isHindi
                                ? 'आपके पंजीकृत ईमेल पर 6 अंकों का एक बार उपयोग होने वाला कोड भेजा जाएगा।'
                                : 'We will send a single-use 6-digit verification code valid for 10 minutes.'}
                            </p>
                          </div>

                          <button
                            type="submit"
                            disabled={loading || otpCooldown > 0}
                            className="w-full min-h-[48px] py-3 px-5 rounded-xl bg-[#0B1528] hover:bg-[#16366B] text-[#FAF8F4] text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                          >
                            <KeyRound className="w-4 h-4" />
                            <span>
                              {loading
                                ? isHindi
                                  ? 'OTP भेजा जा रहा है...'
                                  : 'Sending OTP...'
                                : otpCooldown > 0
                                ? `${isHindi ? 'प्रतीक्षा करें' : 'Wait'} (${otpCooldown}s)`
                                : isHindi
                                ? 'ईमेल OTP भेजें'
                                : 'Send Verification OTP'}
                            </span>
                          </button>
                        </form>
                      ) : (
                        <form onSubmit={handleVerifyEmailOtp} className="space-y-4">
                          <div className="flex items-center justify-between text-xs bg-[var(--erp-surface-2)] rounded-xl px-3.5 py-2.5 border border-[var(--erp-border)]">
                            <span className="truncate font-medium text-[var(--erp-text)]">{otpEmail}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setOtpSent(false);
                                setOtpCode('');
                                setError(null);
                              }}
                              className="text-[#16366B] dark:text-[#C8A258] font-semibold hover:underline shrink-0 ml-2 cursor-pointer"
                            >
                              {isHindi ? 'बदलें' : 'Change'}
                            </button>
                          </div>

                          <div>
                            <label
                              htmlFor="mi-otp-code"
                              className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5"
                            >
                              {isHindi ? '6 अंकों का OTP दर्ज करें' : 'Enter 6-Digit Email OTP'}
                            </label>
                            <input
                              id="mi-otp-code"
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              autoComplete="one-time-code"
                              value={otpCode}
                              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                              placeholder="• • • • • •"
                              className="w-full min-h-[50px] px-4 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-[var(--erp-text)] text-center font-mono text-xl font-bold tracking-[0.45em] focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258]"
                              required
                            />
                          </div>

                          <label className="flex items-center gap-2.5 text-xs text-[var(--erp-muted)] cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={rememberMe}
                              onChange={(e) => setRememberMe(e.target.checked)}
                              className="w-4 h-4 accent-[#0B1528] rounded cursor-pointer"
                            />
                            <span>
                              {isHindi ? 'इस डिवाइस पर मुझे लॉगिन रखें' : 'Keep me signed in on this device'}
                            </span>
                          </label>

                          <button
                            type="submit"
                            disabled={loading || otpCode.length < 6}
                            className="w-full min-h-[48px] py-3 px-5 rounded-xl bg-[#0D7A6F] hover:bg-[#0B665D] text-white text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                              {loading
                                ? isHindi
                                  ? 'सत्यापन हो रहा है...'
                                  : 'Verifying...'
                                : isHindi
                                ? 'OTP सत्यापित कर लॉगिन करें'
                                : 'Verify & Login Securely'}
                            </span>
                          </button>

                          <div className="flex items-center justify-between text-xs pt-1">
                            <span className="text-[var(--erp-muted)]">
                              {isHindi ? 'OTP नहीं मिला?' : "Didn't receive the code?"}
                            </span>
                            <button
                              type="button"
                              disabled={otpCooldown > 0 || loading}
                              onClick={() => void handleSendEmailOtp()}
                              className="font-semibold text-[#16366B] dark:text-[#C8A258] hover:underline disabled:opacity-50 disabled:no-underline cursor-pointer"
                            >
                              {otpCooldown > 0
                                ? isHindi
                                  ? `${otpCooldown}s में पुनः भेजें`
                                  : `Resend in ${otpCooldown}s`
                                : isHindi
                                ? 'OTP पुनः भेजें'
                                : 'Resend OTP'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}

                  {/* Bottom Utility Actions on Login Card */}
                  <div className="pt-5 border-t border-[var(--erp-border)] space-y-3.5">
                    <button
                      type="button"
                      onClick={() => switchMode('REGISTER')}
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl border border-[#C8A258]/50 bg-[#C8A258]/8 hover:bg-[#C8A258]/16 text-[var(--erp-text)] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <Store className="w-4 h-4 text-[#C8A258]" />
                      <span>
                        {isHindi
                          ? 'नए दुकानदार हैं? अपनी दुकान रजिस्टर करें'
                          : 'New Shopkeeper? Register Your Shop'}
                      </span>
                    </button>

                    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-[var(--erp-muted)]">
                      <button
                        type="button"
                        onClick={() => switchMode('FORGOT')}
                        className="hover:text-[var(--erp-text)] font-medium cursor-pointer"
                      >
                        {isHindi ? 'पासवर्ड भूल गए?' : 'Forgot Password?'}
                      </button>
                      <span className="opacity-35">•</span>
                      <button
                        type="button"
                        onClick={() => switchMode(mode === 'PASSWORD' ? 'EMAIL_OTP' : 'PASSWORD')}
                        className="hover:text-[var(--erp-text)] font-medium cursor-pointer"
                      >
                        {mode === 'PASSWORD'
                          ? isHindi
                            ? 'ईमेल OTP लॉगिन'
                            : 'Login with Email OTP'
                          : isHindi
                          ? 'पासवर्ड लॉगिन'
                          : 'Login with Password'}
                      </button>
                      <span className="opacity-35">•</span>
                      <button
                        type="button"
                        onClick={() => setSupportOpen(true)}
                        className="hover:text-[var(--erp-text)] font-medium cursor-pointer"
                      >
                        {isHindi ? 'सपोर्ट से संपर्क करें' : 'Contact Support'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================= */}
              {/* MODE 3: FORGOT PASSWORD                                       */}
              {/* ============================================================= */}
              {mode === 'FORGOT' && (
                <div className="space-y-5 mi-animate-in">
                  <div>
                    <button
                      type="button"
                      onClick={() => switchMode('PASSWORD')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--erp-muted)] hover:text-[var(--erp-text)] mb-3 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>{isHindi ? 'लॉगिन पर वापस जाएं' : 'Back to Login'}</span>
                    </button>
                    <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--erp-text)]">
                      {isHindi ? 'पासवर्ड रीसेट करें' : 'Forgot Password'}
                    </h2>
                    <p className="text-sm text-[var(--erp-muted)] mt-1">
                      {isHindi
                        ? 'अपना पंजीकृत ईमेल दर्ज करें। हम आपको एक सुरक्षित एक बार उपयोग होने वाला रीसेट लिंक भेजेंगे।'
                        : 'Enter your registered email address to receive a secure, single-use password reset link.'}
                    </p>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs sm:text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2.5 font-medium"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}

                  {infoMsg && (
                    <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 flex items-start gap-2.5 font-medium">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{infoMsg}</span>
                    </div>
                  )}

                  {authConfig.loaded && !authConfig.passwordResetEmailEnabled ? (
                    <div className="rounded-2xl border border-[#C8A258]/35 bg-[#C8A258]/8 p-4 text-xs text-[var(--erp-text)] leading-relaxed space-y-1.5">
                      <p className="font-bold">
                        {isHindi
                          ? 'स्वचालित ईमेल रीसेट सेवा अभी कॉन्फ़िगर नहीं है'
                          : 'Automatic Reset Email Not Configured'}
                      </p>
                      <p className="text-[var(--erp-muted)]">
                        {isHindi
                          ? 'नीचे दिए गए फॉर्म से सीधे मोनिका इंडस्ट्रीज एडमिन / बिलिंग डेस्क को पासवर्ड रीसेट अनुरोध भेजें या सपोर्ट नंबर पर संपर्क करें।'
                          : 'Submit a verified reset request to Monika Industries Admin / Billing Desk below, or reach out to our support team.'}
                      </p>
                    </div>
                  ) : !forgotSent ? (
                    <form onSubmit={handleRequestResetLink} className="space-y-4">
                      <div>
                        <label
                          htmlFor="mi-forgot-email"
                          className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5"
                        >
                          {isHindi ? 'पंजीकृत ईमेल पता' : 'Registered Email Address'}
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-[var(--erp-muted)] absolute left-3.5 top-3.5" />
                          <input
                            id="mi-forgot-email"
                            type="email"
                            autoComplete="email"
                            value={forgotEmail}
                            onChange={(e) => setForgotEmail(e.target.value)}
                            placeholder="name@example.com"
                            className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-[var(--erp-text)] text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258]"
                            required
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={loading || forgotCooldown > 0}
                        className="w-full min-h-[48px] py-3 px-5 rounded-xl bg-[#0B1528] hover:bg-[#16366B] text-[#FAF8F4] text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                      >
                        <Mail className="w-4 h-4" />
                        <span>
                          {loading
                            ? isHindi
                              ? 'भेजा जा रहा है...'
                              : 'Sending Link...'
                            : isHindi
                            ? 'पासवर्ड रीसेट लिंक भेजें'
                            : 'Send Password Reset Link'}
                        </span>
                      </button>
                    </form>
                  ) : (
                    <div className="rounded-2xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/60 p-5 text-center space-y-3">
                      <div className="w-11 h-11 rounded-full bg-[#0D7A6F]/15 text-[#0D7A6F] flex items-center justify-center mx-auto">
                        <Mail className="w-5 h-5" />
                      </div>
                      <h3 className="text-base font-bold text-[var(--erp-text)]">
                        {isHindi ? 'अपना ईमेल इनबॉक्स जांचें' : 'Check Your Email Inbox'}
                      </h3>
                      <p className="text-xs text-[var(--erp-muted)] leading-relaxed">
                        {isHindi
                          ? 'रीसेट लिंक 60 मिनट तक मान्य रहेगा और केवल एक बार उपयोग किया जा सकता है।'
                          : 'The one-time password reset link stays valid for 60 minutes. Check spam/junk if you do not see it.'}
                      </p>
                      <div className="flex items-center justify-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setForgotSent(false);
                            setInfoMsg(null);
                          }}
                          disabled={forgotCooldown > 0}
                          className="text-xs font-semibold text-[#16366B] dark:text-[#C8A258] hover:underline disabled:opacity-50 cursor-pointer"
                        >
                          {forgotCooldown > 0
                            ? `${isHindi ? 'पुनः भेजें' : 'Resend in'} ${forgotCooldown}s`
                            : isHindi
                            ? 'लिंक पुनः भेजें'
                            : 'Send Again'}
                        </button>
                        <span className="opacity-35">•</span>
                        <button
                          type="button"
                          onClick={() => switchMode('PASSWORD')}
                          className="text-xs font-semibold text-[var(--erp-text)] hover:underline cursor-pointer"
                        >
                          {isHindi ? 'लॉगिन पर लौटें' : 'Return to Login'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Admin / Billing Desk Reset Request Assist (for shopkeepers without SMTP / email access) */}
                  <div className="pt-4 border-t border-[var(--erp-border)] space-y-3">
                    <button
                      type="button"
                      onClick={() => setShowDeskResetHelp((v) => !v)}
                      className="w-full flex items-center justify-between text-xs font-semibold text-[var(--erp-text)] cursor-pointer"
                    >
                      <span>
                        {isHindi
                          ? 'ईमेल उपलब्ध नहीं? Admin / Billing Desk से रीसेट अनुरोध करें'
                          : 'Need Desk Assistance? Request Reset from Admin / Biller'}
                      </span>
                      <span className="text-[#C8A258]">
                        {showDeskResetHelp || !authConfig.passwordResetEmailEnabled ? '−' : '+'}
                      </span>
                    </button>

                    {(showDeskResetHelp || (authConfig.loaded && !authConfig.passwordResetEmailEnabled)) && (
                      <form onSubmit={handleSubmitDeskReset} className="space-y-3 pt-1">
                        <input
                          type="text"
                          value={deskResetIdentifier}
                          onChange={(e) => setDeskResetIdentifier(e.target.value)}
                          placeholder={
                            isHindi
                              ? 'Login ID, मोबाइल नंबर या पंजीकृत ईमेल'
                              : 'Login ID, 10-digit Mobile, or Registered Email'
                          }
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-sm text-[var(--erp-text)] focus:outline-hidden focus:ring-2 focus:ring-[#16366B]"
                        />
                        <input
                          type="text"
                          value={deskResetReason}
                          onChange={(e) => setDeskResetReason(e.target.value)}
                          placeholder={
                            isHindi ? 'वैकल्पिक टिप्पणी (जैसे पासवर्ड भूल गए)' : 'Optional note (e.g. Forgot portal password)'
                          }
                          className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-xs text-[var(--erp-text)] focus:outline-hidden focus:ring-2 focus:ring-[#16366B]"
                        />
                        <button
                          type="submit"
                          disabled={loading}
                          className="w-full min-h-[44px] py-2.5 px-4 rounded-xl border border-[#16366B]/40 dark:border-[#C8A258]/40 text-[#16366B] dark:text-[#C8A258] hover:bg-[#16366B]/8 text-xs font-semibold transition cursor-pointer disabled:opacity-60"
                        >
                          {isHindi
                            ? 'Admin / Billing Desk को अनुरोध भेजें'
                            : 'Submit Reset Request to Admin / Billing Desk'}
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              )}

              {/* ============================================================= */}
              {/* MODE 4: PASSWORD RESET / SETUP LINK SCREEN                    */}
              {/* ============================================================= */}
              {mode === 'RESET_TOKEN' && (
                <div className="space-y-5 mi-animate-in">
                  {tokenState === 'CHECKING' && (
                    <div className="py-10 text-center space-y-3">
                      <RefreshCw className="w-7 h-7 text-[#C8A258] animate-spin mx-auto" />
                      <p className="text-sm font-semibold text-[var(--erp-text)]">
                        {isHindi ? 'सुरक्षित रीसेट लिंक की जांच हो रही है...' : 'Verifying secure reset link...'}
                      </p>
                    </div>
                  )}

                  {tokenState === 'INVALID' && (
                    <div className="py-4 text-center space-y-4">
                      <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center mx-auto">
                        <Clock className="w-6 h-6" />
                      </div>
                      <div className="space-y-1.5">
                        <h2 className="font-editorial text-2xl font-semibold text-[var(--erp-text)]">
                          {isHindi ? 'लिंक समाप्त या अमान्य है' : 'Reset Link Expired or Invalid'}
                        </h2>
                        <p className="text-sm text-[var(--erp-muted)] leading-relaxed">{tokenErrorMsg}</p>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            onResetTokenConsumed?.();
                            switchMode('FORGOT');
                          }}
                          className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0B1528] hover:bg-[#16366B] text-[#FAF8F4] text-xs font-semibold cursor-pointer"
                        >
                          {isHindi ? 'नया रीसेट लिंक मांगें' : 'Request New Reset Link'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onResetTokenConsumed?.();
                            switchMode('PASSWORD');
                          }}
                          className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl border border-[var(--erp-border)] text-[var(--erp-text)] text-xs font-semibold cursor-pointer"
                        >
                          {isHindi ? 'लॉगिन पर वापस जाएं' : 'Back to Login'}
                        </button>
                      </div>
                    </div>
                  )}

                  {tokenState === 'DONE' && (
                    <div className="py-4 text-center space-y-4">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <div className="space-y-1.5">
                        <h2 className="font-editorial text-2xl font-semibold text-[var(--erp-text)]">
                          {isHindi ? 'पासवर्ड सफलतापूर्वक बदल गया' : 'Password Updated Successfully'}
                        </h2>
                        <p className="text-sm text-[var(--erp-muted)]">
                          {isHindi
                            ? 'आपका नया पासवर्ड सुरक्षित रूप से सहेजा गया है। अब नए पासवर्ड से लॉगिन करें।'
                            : 'Your new password has been saved securely and previous sessions were signed out.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => switchMode('PASSWORD')}
                        className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0B1528] hover:bg-[#16366B] text-[#FAF8F4] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>{isHindi ? 'लॉगिन पेज पर लौटें' : 'Return to Login'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {tokenState === 'VALID' && (
                    <form onSubmit={handleConfirmResetPassword} className="space-y-4">
                      <div>
                        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#0D7A6F]">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{isHindi ? 'सत्यापित सुरक्षित लिंक' : 'Verified Recovery Link'}</span>
                        </div>
                        <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--erp-text)] mt-1">
                          {isHindi ? 'नया पासवर्ड सेट करें' : 'Set a New Password'}
                        </h2>
                        <p className="text-sm text-[var(--erp-muted)] mt-1">
                          {isHindi
                            ? 'अपने खाते के लिए एक मजबूत और निजी पासवर्ड चुनें।'
                            : 'Choose a strong private password for your Monika Industries account.'}
                        </p>
                      </div>

                      {error && (
                        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2.5 font-medium">
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{error}</span>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                          {isHindi ? 'नया पासवर्ड *' : 'New Password *'}
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-[var(--erp-muted)] absolute left-3.5 top-3.5" />
                          <input
                            type={showNewPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full min-h-[46px] pl-10 pr-12 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-[var(--erp-text)] text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B]"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPassword((v) => !v)}
                            aria-label="Toggle new password visibility"
                            className="absolute right-2 top-1.5 w-9 h-9 rounded-lg flex items-center justify-center text-[var(--erp-muted)] cursor-pointer"
                          >
                            {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {newPassword.length > 0 && (
                        <div className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/70 p-3 space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[var(--erp-muted)] font-semibold">
                              {isHindi ? 'पासवर्ड सुरक्षा स्तर' : 'Password Strength'}
                            </span>
                            <span className="font-bold text-[var(--erp-text)]">
                              {isHindi ? resetStrength.labelHi : resetStrength.labelEn}
                            </span>
                          </div>
                          <div className="grid grid-cols-4 gap-1.5 h-1.5">
                            {[1, 2, 3, 4].map((n) => (
                              <div
                                key={n}
                                className={`rounded-full ${
                                  resetStrength.score >= n ? resetStrength.barColor : 'bg-[var(--erp-border)]'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                          {isHindi ? 'नया पासवर्ड दोहराएं *' : 'Confirm New Password *'}
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-[var(--erp-muted)] absolute left-3.5 top-3.5" />
                          <input
                            type={showConfirmNewPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            value={confirmNewPassword}
                            onChange={(e) => setConfirmNewPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full min-h-[46px] pl-10 pr-12 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-[var(--erp-text)] text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B]"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmNewPassword((v) => !v)}
                            aria-label="Toggle confirm password visibility"
                            className="absolute right-2 top-1.5 w-9 h-9 rounded-lg flex items-center justify-center text-[var(--erp-muted)] cursor-pointer"
                          >
                            {showConfirmNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full min-h-[48px] py-3 px-5 rounded-xl bg-[#0D7A6F] hover:bg-[#0B665D] text-white text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {loading
                            ? isHindi
                              ? 'अपडेट हो रहा है...'
                              : 'Updating Password...'
                            : isHindi
                            ? 'नया पासवर्ड सेव करें'
                            : 'Save New Password'}
                        </span>
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* ============================================================= */}
              {/* MODE 5: NEW SHOPKEEPER REGISTRATION FLOW                      */}
              {/* ============================================================= */}
              {mode === 'REGISTER' && (
                <ShopkeeperRegistrationFlow
                  passwordPolicy={authConfig.passwordPolicy}
                  onGoToLogin={() => switchMode('PASSWORD')}
                  onBackToWebsite={onBackToWebsite}
                />
              )}
            </div>

            {/* Subtle Below-Card Back Link */}
            <div className="mt-5 text-center text-xs text-[var(--erp-muted)]">
              <button
                type="button"
                onClick={onBackToWebsite}
                className="hover:text-[var(--erp-text)] font-medium transition cursor-pointer"
              >
                ← {isHindi ? 'मोनिका इंडस्ट्रीज मुख्य वेबसाइट पर लौटें' : 'Back to Monika Industries Website'}
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* ===================================================================== */}
      {/* CONTACT SUPPORT MODAL                                                 */}
      {/* ===================================================================== */}
      {supportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#091120]/70 backdrop-blur-xs p-4"
          onClick={() => setSupportOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)] shadow-2xl overflow-hidden mi-animate-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0B1528] text-[#FAF8F4] px-5 py-4 flex items-center justify-between border-b border-[#C8A258]/25">
              <div>
                <h3 className="font-editorial text-lg font-semibold">
                  {isHindi ? 'मोनिका इंडस्ट्रीज सहायता डेस्क' : 'Monika Industries Support'}
                </h3>
                <p className="text-xs text-[#9FB0CC]">
                  {isHindi ? 'लॉगिन, पंजीकरण या KYC सहायता के लिए संपर्क करें' : 'Login, Registration & KYC Assistance'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSupportOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-[#9FB0CC] hover:text-white cursor-pointer"
                aria-label="Close support dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-sm">
              <a
                href={`tel:${supportPhone}`}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-[var(--erp-border)] hover:border-[#C8A258] bg-[var(--erp-surface-2)]/50 transition"
              >
                <div className="w-10 h-10 rounded-xl bg-[#0B1528] text-[#C8A258] flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs text-[var(--erp-muted)]">
                    {isHindi ? 'कॉल सपोर्ट' : 'Call Support'}
                  </div>
                  <div className="font-mono font-bold text-[var(--erp-text)]">{supportPhone}</div>
                </div>
              </a>

              <a
                href={`https://wa.me/91${supportWhatsapp.slice(-10)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3.5 rounded-xl border border-[var(--erp-border)] hover:border-[#0D7A6F] bg-[var(--erp-surface-2)]/50 transition"
              >
                <div className="w-10 h-10 rounded-xl bg-[#0D7A6F] text-white flex items-center justify-center shrink-0">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs text-[var(--erp-muted)]">WhatsApp</div>
                  <div className="font-mono font-bold text-[var(--erp-text)]">+91 {supportWhatsapp.slice(-10)}</div>
                </div>
              </a>

              <a
                href={`mailto:${supportEmail}`}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-[var(--erp-border)] hover:border-[#16366B] bg-[var(--erp-surface-2)]/50 transition"
              >
                <div className="w-10 h-10 rounded-xl bg-[#16366B] text-white flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-[var(--erp-muted)]">{isHindi ? 'ईमेल' : 'Email'}</div>
                  <div className="font-semibold text-[var(--erp-text)] truncate">{supportEmail}</div>
                </div>
              </a>

              <div className="flex items-start gap-2.5 pt-2 text-xs text-[var(--erp-muted)]">
                <MapPin className="w-4 h-4 text-[#C8A258] shrink-0 mt-0.5" />
                <span>{supportAddress}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
