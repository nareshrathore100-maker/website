import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldAlert,
  Building2,
  Briefcase,
  Truck,
  Bell,
  Sparkles,
  RotateCcw,
  LogOut,
  ChevronDown,
  FileText,
  Store,
  KeyRound,
  Package,
  Search,
  UserCheck,
  Globe,
  Sun,
  Moon,
  Monitor,
  HelpCircle,
  MessageSquare,
  ShieldCheck,
  BookOpen,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserRole, isAdminRole } from '../../types';
import { generateFeaturesPdf } from '../../utils/generateFeaturesPdf';
import { SafeImage } from '../common/SafeImage';
import { CatalogueViewerModal } from '../common/CatalogueViewerModal';
import { ForcePasswordChangeModal } from '../auth/ForcePasswordChangeModal';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { PWAInstallButton } from '../../pwa/PWAInstallButton';
import { LanguageIconMenu, ThemeIconMenu } from '../common/HeaderUtilityControls';
import { t, tx } from '../../utils/i18n';

interface HeaderProps {
  onOpenLogin: () => void;
  onOpenNotifications: () => void;
  onOpenSchemes: () => void;
  onOpenGlobalSearch: () => void;
  activeView: string;
  setActiveView: (view: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenNotifications,
  onOpenSchemes,
  onOpenGlobalSearch,
  activeView,
  setActiveView,
}) => {
  const {
    currentUser,
    impersonationSession,
    switchRole,
    chatUnreadCount,
    unreadNotifCount,
    schemes,
    resetDemoData,
    logout,
    language,
    setLanguage,
    companySettings,
    cataloguePdfs,
    themePreference,
    setUserThemePreference,
    resolvedThemeMode,
  } = useApp();
  const [showRoleMenu, setShowRoleMenu] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showCatalogueModal, setShowCatalogueModal] = useState(false);
  const [confirmResetModal, setConfirmResetModal] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showRoleMenu) return;
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowRoleMenu(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowRoleMenu(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('touchstart', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('touchstart', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [showRoleMenu]);

  const isHindi = language === 'hi';
  const activeSchemesCount = schemes.filter((s) => s.isActive).length;
  const isDark = resolvedThemeMode === 'DARK';

  const roleMeta: Record<UserRole, { label: string; hindi: string; icon: React.ComponentType<{ className?: string }> }> = {
    SUPER_ADMIN: { label: t('en', 'roles.SUPER_ADMIN'), hindi: t('hi', 'roles.SUPER_ADMIN'), icon: ShieldAlert },
    ADMIN: { label: t('en', 'roles.ADMIN'), hindi: t('hi', 'roles.ADMIN'), icon: ShieldAlert },
    BILLER: { label: t('en', 'roles.BILLER'), hindi: t('hi', 'roles.BILLER'), icon: Building2 },
    PACKER: { label: t('en', 'roles.PACKER'), hindi: t('hi', 'roles.PACKER'), icon: Package },
    SALESMAN: { label: t('en', 'roles.SALESMAN'), hindi: t('hi', 'roles.SALESMAN'), icon: Briefcase },
    DELIVERY_BOY: { label: t('en', 'roles.DELIVERY_BOY'), hindi: t('hi', 'roles.DELIVERY_BOY'), icon: Truck },
    DESIGN_MANAGER: { label: t('en', 'roles.DESIGN_MANAGER'), hindi: t('hi', 'roles.DESIGN_MANAGER'), icon: Building2 },
    CUSTOM_EMPLOYEE: { label: t('en', 'roles.CUSTOM_EMPLOYEE'), hindi: t('hi', 'roles.CUSTOM_EMPLOYEE'), icon: UserCheck },
    RETAILER: { label: t('en', 'roles.RETAILER'), hindi: t('hi', 'roles.RETAILER'), icon: Store },
  };

  const defaultDeskForRole = (r: UserRole): string => {
    if (r === 'SUPER_ADMIN' || r === 'ADMIN') return 'admin';
    if (r === 'BILLER') return 'biller';
    if (r === 'SALESMAN') return 'salesman';
    if (r === 'DELIVERY_BOY') return 'delivery';
    if (r === 'PACKER') return 'packer';
    if (r === 'DESIGN_MANAGER') return 'design_manager';
    if (r === 'RETAILER') return 'retailer';
    return 'staff_portal';
  };

  const isStaffMember = currentUser.role !== 'RETAILER';
  const showReturnToSuperAdmin =
    Boolean(impersonationSession) &&
    impersonationSession?.originalRole === 'SUPER_ADMIN' &&
    currentUser.role !== 'SUPER_ADMIN';

  const cycleThemeMode = () => {
    const next = themePreference === 'LIGHT' ? 'DARK' : themePreference === 'DARK' ? 'SYSTEM' : 'LIGHT';
    setUserThemePreference(next);
  };

  return (
    <>
      <header className="mi-app-header sticky top-0 z-40 bg-[#0B1528] text-[#FAF8F4] pt-[env(safe-area-inset-top)] border-b border-[#C8A258]/20 shadow-sm">
        <div className="max-w-[1680px] mx-auto px-2.5 sm:px-5 lg:px-6 h-14 flex items-center justify-between gap-1.5 sm:gap-3">
          {/* Existing MI Brand Lockup */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <img
              src="/icon.svg"
              alt="Monika Industries Logo"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover border border-[#C8A258]/40 bg-[#0B1528] shrink-0 shadow-sm"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs sm:text-sm font-bold tracking-[0.06em] text-[#FAF8F4] uppercase leading-none truncate">
                  {companySettings.companyName || 'MONIKA INDUSTRIES'}
                </span>
                <span className="hidden lg:inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#C8A258]/15 text-[#C8A258] border border-[#C8A258]/30 leading-none">
                  ERP
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-[#9FB0CC] mt-0.5 truncate">
                {isHindi ? roleMeta[currentUser.role]?.hindi : roleMeta[currentUser.role]?.label}
                <span className="hidden sm:inline"> · Sojat City</span>
              </p>
            </div>
          </div>

          {/* Global Search Bar */}
          <button
            type="button"
            onClick={onOpenGlobalSearch}
            className="hidden md:flex items-center justify-between gap-4 px-3.5 py-1.5 w-60 lg:w-80 rounded-xl bg-[#132340] hover:bg-[#192F54] border border-white/10 text-xs text-[#C7D2E2] transition cursor-pointer"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-[#C8A258] shrink-0" />
              <span className="truncate">{t(language, 'common.searchPlaceholder')}</span>
            </span>
            <kbd className="px-1.5 py-0.5 rounded bg-[#0B1528] text-[10px] font-mono text-[#9FB0CC] border border-white/10">Ctrl K</kbd>
          </button>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenGlobalSearch}
              className="md:hidden w-9 h-9 rounded-lg bg-white/6 hover:bg-white/12 border border-white/12 text-white cursor-pointer flex items-center justify-center"
              title="Search"
              aria-label="Quick search"
            >
              <Search className="w-4 h-4 text-[#C8A258]" />
            </button>

            <div className="hidden xl:flex items-center">
              <PWAInstallButton compact />
            </div>

            {showReturnToSuperAdmin && (
              <button
                type="button"
                onClick={async () => {
                  await switchRole('SUPER_ADMIN');
                }}
                className="px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-xl bg-[#13A89E] hover:bg-[#0F9188] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition shadow-xs"
                title={t(language, 'common.returnToSuperAdmin')}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{t(language, 'common.returnToSuperAdmin')}</span>
                <span className="sm:hidden">Super Admin</span>
              </button>
            )}

            {isStaffMember && (
              <button
                type="button"
                onClick={() =>
                  setActiveView(activeView === 'team_chat' ? defaultDeskForRole(currentUser.role) : 'team_chat')
                }
                className={`relative px-2.5 h-9 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition ${
                  activeView === 'team_chat'
                    ? 'bg-[#0D7A6F] text-white border-[#0D7A6F]'
                    : 'bg-white/6 border-white/12 text-[#E6E2D8] hover:bg-white/12'
                }`}
                title="Monika Team Chat"
              >
                <MessageSquare className="w-4 h-4 text-[#C8A258] shrink-0" />
                <span className="hidden lg:inline">
                  {activeView === 'team_chat' ? (isHindi ? 'डेस्क पर लौटें' : 'Back to Desk') : 'Team Chat'}
                </span>
                {chatUnreadCount > 0 && (
                  <span className="min-w-[17px] h-4 px-1 rounded-full bg-[#0D7A6F] text-white text-[10px] font-bold flex items-center justify-center tabular-nums border border-[#0B1528]">
                    {chatUnreadCount}
                  </span>
                )}
              </button>
            )}

            {isStaffMember && currentUser.role !== 'SUPER_ADMIN' && (
              <button
                type="button"
                onClick={() =>
                  setActiveView(activeView === 'staff_portal' ? defaultDeskForRole(currentUser.role) : 'staff_portal')
                }
                className={`hidden sm:flex px-2.5 h-9 rounded-lg border text-xs font-semibold items-center gap-1.5 cursor-pointer whitespace-nowrap transition ${
                  activeView === 'staff_portal'
                    ? 'bg-[#0D7A6F] text-white border-[#0D7A6F]'
                    : 'bg-white/6 border-white/12 text-[#E6E2D8] hover:bg-white/12'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5 text-[#C8A258]" />
                <span>
                  {activeView === 'staff_portal'
                    ? t(language, 'common.backToWorkDesk')
                    : t(language, 'common.myHrSalary')}
                </span>
              </button>
            )}

            {/* Minimal Language & Theme Icon Menus */}
            <LanguageIconMenu tone="navy" />
            <ThemeIconMenu tone="navy" />

            {currentUser.role !== 'RETAILER' && (
              <button
                type="button"
                onClick={onOpenSchemes}
                className="hidden sm:flex px-2.5 h-9 rounded-lg bg-white/6 border border-[#C8A258]/30 hover:bg-white/12 text-[#D8B774] text-xs font-semibold items-center gap-1.5 cursor-pointer whitespace-nowrap transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">{isHindi ? 'स्कीम्स' : 'Schemes'}</span>
                <span className="tabular-nums text-[11px] font-bold">({activeSchemesCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowHelpModal(true)}
              className="hidden lg:flex w-9 h-9 rounded-lg bg-white/6 hover:bg-white/12 border border-white/12 text-[#E6E2D8] cursor-pointer items-center justify-center transition"
              title={isHindi ? 'सहायता और गाइड' : 'Help & Support'}
              aria-label="Help & Support"
            >
              <HelpCircle className="w-4 h-4 text-[#C8A258]" />
            </button>

            <button
              type="button"
              onClick={onOpenNotifications}
              className="relative w-9 h-9 rounded-lg bg-white/6 hover:bg-white/12 border border-white/12 text-white cursor-pointer flex items-center justify-center transition"
              title="Notifications"
              aria-label="Open notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[17px] h-4 px-1 rounded-full bg-[#C53030] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow">
                  {unreadNotifCount}
                </span>
              )}
            </button>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setShowRoleMenu((prev) => !prev)}
                className="flex items-center gap-1.5 sm:gap-2 p-1 pr-2 h-9 rounded-lg bg-white/6 hover:bg-white/12 border border-white/12 text-left cursor-pointer transition"
                aria-expanded={showRoleMenu}
                aria-label="User profile and quick actions"
              >
                <SafeImage
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  fallbackText={currentUser.name}
                  className="w-7 h-7 rounded-md object-cover border border-[#C8A258]/35"
                />
                <div className="hidden md:block">
                  <p className="text-xs font-bold leading-none text-white truncate max-w-[100px]">
                    {currentUser.name.split(' ')[0]}
                  </p>
                  <p className="text-[10px] text-[#9FB0CC] mt-0.5 uppercase">
                    {currentUser.role.replace('_', ' ')}
                  </p>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[#9FB0CC]" />
              </button>

              {showRoleMenu && (
                <div className="absolute right-0 mt-2 w-72 max-w-[90vw] rounded-2xl bg-[var(--erp-surface)] text-[var(--erp-text)] shadow-2xl border border-[var(--erp-border)] p-2 z-50">
                  <div className="px-3 py-2.5 border-b border-[var(--erp-border)]">
                    <p className="text-xs font-bold text-[var(--erp-text)] truncate">{currentUser.name}</p>
                    <p className="text-[11px] text-[var(--erp-muted)] truncate mt-0.5">
                      ID: {currentUser.username || currentUser.phone} · {currentUser.role.replace('_', ' ')}
                    </p>
                  </div>

                  {/* Theme 3-Mode Quick Selector (Light / Dark / System) */}
                  <div className="px-2 pt-2 pb-2 space-y-2 border-b border-[var(--erp-border)]">
                    <div className="grid grid-cols-3 gap-1 p-0.5 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                      {([
                        { key: 'LIGHT', label: t(language, 'theme.light'), icon: Sun },
                        { key: 'DARK', label: t(language, 'theme.dark'), icon: Moon },
                        { key: 'SYSTEM', label: isHindi ? 'ऑटो' : 'Auto', icon: Monitor },
                      ] as const).map((opt) => {
                        const Icon = opt.icon;
                        const active = themePreference === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setUserThemePreference(opt.key)}
                            className={`px-2 py-1.5 rounded-md text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition ${
                              active
                                ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                                : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                            }`}
                          >
                            <Icon className="w-3 h-3 shrink-0" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Mobile-only Language + Install controls */}
                    <div className="sm:hidden space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[var(--erp-muted)] flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5" /> {t(language, 'common.language')}
                        </span>
                        <div className="flex items-center bg-[var(--erp-surface-2)] rounded-lg p-0.5 border border-[var(--erp-border)] text-xs">
                          <button
                            type="button"
                            onClick={() => setLanguage('hi')}
                            className={`px-2.5 py-1 rounded-md font-bold text-[11px] cursor-pointer ${
                              language === 'hi' ? 'bg-[#13A89E] text-white' : 'text-[var(--erp-muted)]'
                            }`}
                          >
                            हिन्दी
                          </button>
                          <button
                            type="button"
                            onClick={() => setLanguage('en')}
                            className={`px-2.5 py-1 rounded-md font-bold text-[11px] cursor-pointer ${
                              language === 'en' ? 'bg-[#13A89E] text-white' : 'text-[var(--erp-muted)]'
                            }`}
                          >
                            EN
                          </button>
                        </div>
                      </div>
                      <PWAInstallButton className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#E5B86B] text-[#142B3B] font-bold text-xs py-2.5 min-h-[40px]" />
                    </div>
                  </div>

                  <div className="pt-1.5 space-y-1">
                    {isStaffMember && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowRoleMenu(false);
                          setActiveView(
                            activeView === 'staff_portal' ? defaultDeskForRole(currentUser.role) : 'staff_portal'
                          );
                        }}
                        className="w-full px-3 py-2.5 min-h-[42px] rounded-xl text-left text-xs font-semibold text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] flex items-center gap-2 cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5 text-[#13A89E]" />
                        <span>
                          {activeView === 'staff_portal'
                            ? t(language, 'common.backToWorkDesk')
                            : t(language, 'common.myHrSalary')}
                        </span>
                      </button>
                    )}

                    {currentUser.role !== 'RETAILER' && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowRoleMenu(false);
                          onOpenSchemes();
                        }}
                        className="sm:hidden w-full px-3 py-2.5 min-h-[42px] rounded-xl text-left text-xs font-semibold text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <Sparkles className="w-3.5 h-3.5 text-[#E5B86B]" />
                          <span>{isHindi ? 'ट्रेड स्कीम्स' : 'Trade Schemes'}</span>
                        </span>
                        <span className="font-mono font-bold text-[11px]">{activeSchemesCount}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoleMenu(false);
                        setShowHelpModal(true);
                      }}
                      className="w-full px-3 py-2.5 min-h-[42px] rounded-xl text-left text-xs font-semibold text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] flex items-center gap-2 cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-[#13A89E]" />
                      <span>{isHindi ? 'सहायता और सपोर्ट' : 'Help & Support'}</span>
                    </button>

                    {currentUser.role === 'RETAILER' || currentUser.role === 'SALESMAN' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setShowRoleMenu(false);
                          setShowCatalogueModal(true);
                        }}
                        className="w-full px-3 py-2.5 min-h-[44px] rounded-xl text-left text-xs font-semibold text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] flex items-center gap-2 cursor-pointer"
                      >
                        <BookOpen className="w-4 h-4 text-[#13A89E]" />
                        <span>{t(language, 'common.catalogue')}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setShowRoleMenu(false);
                          generateFeaturesPdf();
                        }}
                        className="w-full px-3 py-2.5 min-h-[44px] rounded-xl text-left text-xs font-semibold text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] flex items-center gap-2 cursor-pointer"
                      >
                        <FileText className="w-4 h-4 text-[#21966F]" />
                        <span>{t(language, 'common.featuresPdf')}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoleMenu(false);
                        setPasswordModalOpen(true);
                      }}
                      className="w-full px-3 py-2.5 min-h-[42px] rounded-xl text-left text-xs font-semibold text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] flex items-center gap-2 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-[#13A89E]" />
                      <span>{isHindi ? 'पासवर्ड बदलें (Change Password)' : 'Change Password'}</span>
                    </button>

                    {isAdminRole(currentUser.role) && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowRoleMenu(false);
                          setConfirmResetModal(true);
                        }}
                        className="w-full px-3 py-2.5 min-h-[42px] rounded-xl text-left text-xs font-semibold text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] flex items-center gap-2 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-[#E6A23C]" />
                        <span>{isHindi ? 'डेटाबेस फैक्टरी रीसेट' : 'Reset Demo DB'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setShowRoleMenu(false);
                        logout();
                      }}
                      className="w-full px-3 py-2.5 min-h-[42px] rounded-xl text-left text-xs font-bold text-[#D95757] hover:bg-rose-500/10 flex items-center gap-2 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{isHindi ? 'लॉगआउट (Sign Out)' : 'Sign Out'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B3B]/70 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)] shadow-2xl overflow-hidden text-xs">
            <div className="bg-[#142B3B] px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <HelpCircle className="w-5 h-5 text-[#13A89E]" />
                <div>
                  <h3 className="font-bold text-sm">Monika Industries ERP Support</h3>
                  <p className="text-[11px] text-[#9EB3C0]">Sojat City, Pali (Rajasthan)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="px-2.5 py-1 rounded-lg bg-[#203F52] text-white font-semibold cursor-pointer"
              >
                {isHindi ? 'बंद करें' : 'Close'}
              </button>
            </div>
            <div className="p-5 space-y-3 text-[var(--erp-text)]">
              <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <p className="font-bold text-xs">Admin / Order Support Desk</p>
                <p className="text-[var(--erp-muted)] mt-0.5">
                  {companySettings.ownerName} · +91 {companySettings.adminPhone}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <p className="font-bold text-xs">BUSY Billing & Invoice Helpdesk</p>
                <p className="text-[var(--erp-muted)] mt-0.5">
                  {companySettings.billerName} · +91 {companySettings.billerPhone}
                </p>
              </div>
              <p className="text-[11px] text-[var(--erp-muted)]">
                {tx(
                  language,
                  'Tip: Press Ctrl + K anywhere to quickly jump to orders, shops, or products. Official accounting & GST invoices remain synced via BUSY Enterprises 21.',
                  'सुझाव: ऑर्डर, दुकान या उत्पाद तुरंत खोजने के लिए Ctrl + K दबाएं। आधिकारिक GST चालान और लेखा रिकॉर्ड BUSY Enterprises 21 से सिंक रहते हैं।'
                )}
              </p>
              <div className="flex justify-end gap-2 pt-1">
                {currentUser.role === 'RETAILER' || currentUser.role === 'SALESMAN' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowHelpModal(false);
                      setShowCatalogueModal(true);
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#13A89E] text-white font-bold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <BookOpen className="w-4 h-4" />
                    {t(language, 'common.openCatalogue')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowHelpModal(false);
                      generateFeaturesPdf();
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#13A89E] text-white font-bold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <FileText className="w-4 h-4" />
                    {t(language, 'common.erpGuidePdf')}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <CatalogueViewerModal
        isOpen={showCatalogueModal}
        onClose={() => setShowCatalogueModal(false)}
        catalogues={cataloguePdfs || []}
        language={language}
      />

      <ForcePasswordChangeModal
        isOpen={passwordModalOpen || Boolean(currentUser.mustChangePassword)}
        isForced={Boolean(currentUser.mustChangePassword)}
        onClose={() => setPasswordModalOpen(false)}
      />

      <ConfirmDialog
        isOpen={confirmResetModal}
        title={isHindi ? 'डेटाबेस फैक्टरी रीसेट की पुष्टि करें' : 'Confirm Database Factory Reset'}
        message={tx(
          language,
          'This will restore the SQLite database to the initial Monika Industries seed snapshot. Take a backup first if you want to keep recent changes.',
          'यह SQLite डेटाबेस को प्रारंभिक Monika Industries अवस्था में रीसेट कर देगा। हाल के बदलाव सुरक्षित रखने के लिए पहले बैकअप लें।'
        )}
        confirmLabel={isHindi ? 'हाँ, रीसेट करें' : 'Yes, Reset Database'}
        tone="danger"
        onCancel={() => setConfirmResetModal(false)}
        onConfirm={async () => {
          await resetDemoData();
          setConfirmResetModal(false);
        }}
      />
    </>
  );
};
