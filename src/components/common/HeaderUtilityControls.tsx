import React, { useEffect, useRef, useState } from 'react';
import { Check, Globe, Monitor, Moon, Sun } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface UtilityControlProps {
  /** 'surface' blends onto light/dark page header; 'navy' blends onto dark midnight navy top bars */
  tone?: 'surface' | 'navy';
}

export const ThemeIconMenu: React.FC<UtilityControlProps> = ({ tone = 'surface' }) => {
  const { themePreference, setUserThemePreference, resolvedThemeMode, language } = useApp();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const isHindi = language === 'hi';
  const isDark = resolvedThemeMode === 'DARK';

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const triggerClass =
    tone === 'navy'
      ? 'w-9 h-9 rounded-lg border border-white/12 bg-white/6 hover:bg-white/12 text-[#F7F5F0] flex items-center justify-center transition cursor-pointer'
      : 'w-9 h-9 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] hover:border-[var(--erp-gold)] text-[var(--erp-text)] flex items-center justify-center transition cursor-pointer';

  const options = [
    {
      key: 'LIGHT' as const,
      label: isHindi ? 'लाइट थीम' : 'Light',
      icon: Sun,
    },
    {
      key: 'DARK' as const,
      label: isHindi ? 'डार्क थीम' : 'Dark',
      icon: Moon,
    },
    {
      key: 'SYSTEM' as const,
      label: isHindi ? 'सिस्टम डिफ़ॉल्ट' : 'System Default',
      icon: Monitor,
    },
  ];

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={triggerClass}
        aria-label="Theme preference"
        aria-expanded={open}
        title={isHindi ? 'थीम चुनें' : 'Appearance'}
      >
        {themePreference === 'SYSTEM' ? (
          <Monitor className="w-4 h-4 text-[var(--erp-gold)]" />
        ) : isDark ? (
          <Sun className="w-4 h-4 text-[#D8B774]" />
        ) : (
          <Moon className="w-4 h-4 text-current" />
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-44 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] shadow-xl p-1.5 z-50 mi-animate-in"
        >
          {options.map((opt) => {
            const Icon = opt.icon;
            const active = themePreference === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setUserThemePreference(opt.key);
                  setOpen(false);
                }}
                className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-2 transition cursor-pointer ${
                  active
                    ? 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] font-semibold'
                    : 'text-[var(--erp-muted)] hover:bg-[var(--erp-surface-2)]/70 hover:text-[var(--erp-text)]'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5 text-[var(--erp-gold)]" />
                  <span>{opt.label}</span>
                </span>
                {active && <Check className="w-3.5 h-3.5 text-[var(--erp-teal)]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const LanguageIconMenu: React.FC<UtilityControlProps> = ({ tone = 'surface' }) => {
  const { language, setLanguage } = useApp();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const triggerClass =
    tone === 'navy'
      ? 'h-9 px-2.5 rounded-lg border border-white/12 bg-white/6 hover:bg-white/12 text-[#F7F5F0] flex items-center gap-1.5 text-xs font-semibold transition cursor-pointer'
      : 'h-9 px-2.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] hover:border-[var(--erp-gold)] text-[var(--erp-text)] flex items-center gap-1.5 text-xs font-semibold transition cursor-pointer';

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={triggerClass}
        aria-label="Language"
        aria-expanded={open}
        title={language === 'hi' ? 'भाषा बदलें' : 'Select language'}
      >
        <Globe className="w-3.5 h-3.5 text-[var(--erp-gold)]" />
        <span className="uppercase tracking-wider text-[11px]">{language === 'hi' ? 'HI' : 'EN'}</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-40 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] shadow-xl p-1.5 z-50 mi-animate-in"
        >
          {[
            { code: 'en' as const, label: 'English', sub: 'EN' },
            { code: 'hi' as const, label: 'हिन्दी', sub: 'HI' },
          ].map((item) => {
            const active = language === item.code;
            return (
              <button
                key={item.code}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setLanguage(item.code);
                  setOpen(false);
                }}
                className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-2 transition cursor-pointer ${
                  active
                    ? 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] font-semibold'
                    : 'text-[var(--erp-muted)] hover:bg-[var(--erp-surface-2)]/70 hover:text-[var(--erp-text)]'
                }`}
              >
                <span>{item.label}</span>
                {active ? (
                  <Check className="w-3.5 h-3.5 text-[var(--erp-teal)]" />
                ) : (
                  <span className="text-[10px] font-mono opacity-60">{item.sub}</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
