import React from 'react';
import {
  LogIn,
  ArrowRight,
  Store,
  Sun,
  Moon,
  Monitor,
  ShieldCheck,
  Truck,
  Package,
  FileText,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { t, tx } from '../../utils/i18n';

interface WelcomeOnboardingScreenProps {
  onSignIn: () => void;
  onSkip: () => void;
  onRegisterShop?: () => void;
}

export const WelcomeOnboardingScreen: React.FC<WelcomeOnboardingScreenProps> = ({
  onSignIn,
  onSkip,
  onRegisterShop,
}) => {
  const {
    companySettings,
    language,
    setLanguage,
    themePreference,
    setUserThemePreference,
  } = useApp();

  const themeOptions: Array<{
    key: 'LIGHT' | 'DARK' | 'SYSTEM';
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: 'LIGHT', label: t(language, 'theme.light'), icon: Sun },
    { key: 'DARK', label: t(language, 'theme.dark'), icon: Moon },
    { key: 'SYSTEM', label: t(language, 'theme.system'), icon: Monitor },
  ];

  const capabilities = [
    {
      icon: Store,
      title: tx(language, 'Shopkeeper Ordering & Digital Ledger', 'दुकानदार ऑर्डर व डिजिटल खाता'),
      desc: tx(
        language,
        'Browse permitted catalogues, place orders, track deliveries & pay securely.',
        'उत्पाद कैटलॉग देखें, ऑनलाइन ऑर्डर करें, डिलीवरी ट्रैक करें व भुगतान करें।'
      ),
    },
    {
      icon: Package,
      title: tx(language, 'Warehouse Packing & BUSY Billing', 'वेयरहाउस पैकिंग व BUSY बिलिंग'),
      desc: tx(
        language,
        'Live common packer inbox, structured workflow stages & official GST invoices.',
        'लाइव पैकर इनबॉक्स, चरणबद्ध ऑर्डर वर्कफ़्लो और आधिकारिक GST बिल।'
      ),
    },
    {
      icon: Truck,
      title: tx(language, 'Field Sales, Beat Delivery & Closing', 'सेल्स, बीट डिलीवरी व डे क्लोज़िंग'),
      desc: tx(
        language,
        'Route dispatch, collections, proof of delivery & unified cross-device sync.',
        'रूट डिस्पैच, पेमेंट कलेक्शन, POD प्रमाण व सभी डिवाइस में लाइव सिंक।'
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-[var(--erp-bg)] text-[var(--erp-text)] flex flex-col justify-between px-4 py-5 sm:px-8 sm:py-8 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      {/* Compact Top Preferences Bar */}
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/icon.svg"
            alt="Monika Industries Logo"
            className="w-9 h-9 rounded-xl object-cover border border-[#E5B86B]/40 bg-[#142B3B] shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-[var(--erp-text)] truncate">
              {companySettings.companyName || 'MONIKA INDUSTRIES'}
            </p>
            <p className="text-[11px] text-[var(--erp-muted)] truncate">
              {t(language, 'welcome.tagline')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Language Switcher */}
          <div
            role="group"
            aria-label={t(language, 'common.language')}
            className="flex items-center rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] p-0.5"
          >
            <button
              type="button"
              onClick={() => setLanguage('hi')}
              className={`px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition ${
                language === 'hi'
                  ? 'bg-[#13A89E] text-white'
                  : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
              }`}
            >
              हिन्दी
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition ${
                language === 'en'
                  ? 'bg-[#13A89E] text-white'
                  : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </div>

      {/* Main Responsive Content: 2-Column on Desktop, Single Touch-First Card on Mobile */}
      <div className="max-w-6xl w-full mx-auto my-6 sm:my-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
        {/* Left Corporate Identity Panel (Visible on Desktop & Compact Intro on Mobile) */}
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#13A89E]">
              {tx(language, 'Official B2B Distribution & ERP Portal', 'आधिकारिक B2B डिस्ट्रीब्यूशन एवं ERP पोर्टल')}
            </p>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[var(--erp-text)] leading-tight [text-wrap:balance]">
              {t(language, 'welcome.title')}
            </h1>
            <p className="text-sm sm:text-base text-[var(--erp-muted)] leading-relaxed max-w-2xl">
              {t(language, 'welcome.subtitle')}
            </p>
          </div>

          <div className="hidden sm:grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            {capabilities.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.title}
                  className="p-4 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] space-y-2"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#142B3B] text-[#E5B86B] flex items-center justify-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h2 className="text-xs font-bold text-[var(--erp-text)] leading-snug">
                    {cap.title}
                  </h2>
                  <p className="text-[11px] text-[var(--erp-muted)] leading-relaxed">
                    {cap.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Action Card */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)] p-5 sm:p-6 shadow-sm space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-[var(--erp-border)]">
              <img
                src="/icon.svg"
                alt="Monika Industries"
                className="w-12 h-12 rounded-xl object-cover border border-[#E5B86B]/40 bg-[#142B3B] shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-[var(--erp-text)] truncate">
                  {companySettings.companyName || 'Monika Industries'}
                </p>
                <p className="text-xs text-[var(--erp-muted)] truncate">
                  {companySettings.cityStatePin || 'Sojat City, Rajasthan'}
                </p>
              </div>
            </div>

            {/* Theme Selector (Light / Dark / System Default) */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[var(--erp-muted)]">
                {t(language, 'theme.label')}
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                {themeOptions.map((opt) => {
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
            </div>

            {/* Primary & Secondary Onboarding Actions */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={onSignIn}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#13A89E] hover:bg-[#0e8e85] text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>{t(language, 'welcome.signInCta')}</span>
              </button>

              <button
                type="button"
                onClick={onSkip}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[var(--erp-surface-2)] hover:border-[#13A89E] border border-[var(--erp-border)] text-[var(--erp-text)] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <span>{t(language, 'welcome.skipCta')}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              {onRegisterShop && (
                <button
                  type="button"
                  onClick={onRegisterShop}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-[#13A89E] hover:bg-[#13A89E]/8 flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Store className="w-3.5 h-3.5 shrink-0" />
                  <span>{t(language, 'welcome.registerShop')}</span>
                </button>
              )}
            </div>

            <p className="text-[11px] text-[var(--erp-muted)] leading-relaxed pt-2 border-t border-[var(--erp-border)]">
              {t(language, 'welcome.skipHint')}
            </p>
          </div>
        </div>
      </div>

      {/* Quiet Footer Note */}
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--erp-muted)] border-t border-[var(--erp-border)] pt-3">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#13A89E]" />
          <span>{t(language, 'welcome.secureNote')}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-[var(--erp-muted)]" />
          <span>BUSY Enterprises 21 Integrated</span>
        </span>
      </div>
    </div>
  );
};
