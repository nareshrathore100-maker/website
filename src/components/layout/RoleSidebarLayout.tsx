import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Menu,
  Search,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutGrid,
  Sparkles,
} from 'lucide-react';
import type { MainMenuDef } from '../../utils/menuRegistry';
import { hasClientMenuAccess } from '../../utils/rbac';
import { useApp } from '../../context/AppContext';

export interface SidebarMenuNode extends MainMenuDef {
  icon?: React.ReactNode;
  badgeCount?: number;
  subBadges?: Record<string, number>;
}

export interface BottomNavQuickItem {
  key: string;
  label: string;
  hindi: string;
  menuKey: string;
  submenuKey: string;
  icon?: React.ReactNode;
  badgeCount?: number;
}

interface RoleSidebarLayoutProps {
  roleTitle: string;
  roleTitleHi?: string;
  userName?: string;
  employeeId?: string;
  menus: SidebarMenuNode[];
  activeMenuKey: string;
  activeSubmenuKey: string;
  onSelect: (menuKey: string, submenuKey: string) => void;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
  hideRestricted?: boolean;
  bottomNavOverride?: BottomNavQuickItem[];
}

export const RoleSidebarLayout: React.FC<RoleSidebarLayoutProps> = ({
  roleTitle,
  roleTitleHi,
  userName,
  employeeId,
  menus,
  activeMenuKey,
  activeSubmenuKey,
  onSelect,
  headerActions,
  children,
  hideRestricted = true,
  bottomNavOverride,
}) => {
  const { currentUser, effectivePermissions, language } = useApp();
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({
    [activeMenuKey]: true,
  });
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [collapsedDesktop, setCollapsedDesktop] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mi_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  const toggleDesktopSidebar = () => {
    setCollapsedDesktop((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('mi_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    setExpandedMenus((prev) => ({ ...prev, [activeMenuKey]: true }));
  }, [activeMenuKey]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [mobileOpen]);

  const filteredMenus = useMemo(() => {
    const q = sidebarQuery.trim().toLowerCase();
    return menus
      .map((menu) => {
        const menuAllowed = hasClientMenuAccess(effectivePermissions, currentUser.role, menu.key);
        if (hideRestricted && !menuAllowed) return null;
        const visibleSubs = menu.submenus.filter((sub) => {
          const subAllowed = hasClientMenuAccess(effectivePermissions, currentUser.role, menu.key, sub.key);
          if (hideRestricted && !subAllowed) return false;
          if (!q) return true;
          return (
            menu.label.toLowerCase().includes(q) ||
            menu.hindi.toLowerCase().includes(q) ||
            sub.label.toLowerCase().includes(q) ||
            sub.hindi.toLowerCase().includes(q)
          );
        });
        if (visibleSubs.length === 0 && q) return null;
        return {
          ...menu,
          submenus: visibleSubs,
          allowed: menuAllowed,
        };
      })
      .filter((m): m is SidebarMenuNode & { allowed: boolean } => Boolean(m));
  }, [menus, effectivePermissions, currentUser.role, hideRestricted, sidebarQuery]);

  const activeMenuObj =
    filteredMenus.find((m) => m.key === activeMenuKey) ||
    menus.find((m) => m.key === activeMenuKey) ||
    menus[0];
  const activeSubObj =
    activeMenuObj?.submenus.find((s) => s.key === activeSubmenuKey) || activeMenuObj?.submenus[0];

  const handleMainClick = (menu: SidebarMenuNode) => {
    const isAlreadyActive = activeMenuKey === menu.key;
    const isExpanded = Boolean(expandedMenus[menu.key]);
    if (menu.submenus.length <= 1) {
      const targetSub = menu.submenus[0]?.key || '';
      onSelect(menu.key, targetSub);
      setMobileOpen(false);
      return;
    }
    setExpandedMenus((prev) => ({
      ...prev,
      [menu.key]: isAlreadyActive ? !isExpanded : true,
    }));
    if (!isAlreadyActive && menu.submenus[0]) {
      onSelect(menu.key, menu.submenus[0].key);
    }
  };

  const bottomQuickItems: BottomNavQuickItem[] = useMemo(() => {
    if (bottomNavOverride && bottomNavOverride.length > 0) {
      return bottomNavOverride;
    }
    return filteredMenus.slice(0, 4).map((m) => ({
      key: m.key,
      label: (m.label || '').split(/[\s/]+/)[0],
      hindi: (m.hindi || '').split(/[\s/]+/)[0],
      menuKey: m.key,
      submenuKey: m.submenus[0]?.key || '',
      icon: m.icon,
      badgeCount: m.badgeCount,
    }));
  }, [bottomNavOverride, filteredMenus]);

  const renderSidebarBody = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[#0B1528] text-[#FAF8F4] border-r border-[#C8A258]/15">
      {/* Sidebar Role Header */}
      <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2 pt-[max(0.875rem,env(safe-area-inset-top))]">
        {(!collapsedDesktop || isMobile) && (
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C8A258] truncate">
              {language === 'hi' && roleTitleHi ? roleTitleHi : roleTitle}
            </p>
            <p className="text-sm font-bold text-[#FAF8F4] truncate mt-0.5">
              {userName || currentUser.name}
            </p>
            {(employeeId || currentUser.employeeId) && (
              <p className="text-[11px] font-mono tabular-nums text-[#9FB0CC] truncate">
                {employeeId || currentUser.employeeId}
              </p>
            )}
          </div>
        )}
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="min-w-[40px] min-h-[40px] p-2 rounded-xl text-[#9FB0CC] hover:text-white hover:bg-[#132340] flex items-center justify-center cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleDesktopSidebar}
            className="p-2 rounded-xl text-[#9FB0CC] hover:text-white hover:bg-[#132340] shrink-0 cursor-pointer transition"
            title={
              collapsedDesktop
                ? language === 'hi'
                  ? 'साइडबार खोलें'
                  : 'Expand sidebar'
                : language === 'hi'
                ? 'साइडबार छोटा करें'
                : 'Collapse sidebar'
            }
            aria-label={collapsedDesktop ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsedDesktop ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Menu Filter */}
      {(!collapsedDesktop || isMobile) && (
        <div className="px-3 py-2.5 border-b border-white/10">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#9FB0CC] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={sidebarQuery}
              onChange={(e) => setSidebarQuery(e.target.value)}
              placeholder={language === 'hi' ? 'मेनू खोजें...' : 'Filter menus...'}
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-white/10 bg-[#132340] text-xs text-white placeholder:text-[#9FB0CC] focus:outline-none focus:ring-2 focus:ring-[#0D7A6F]"
            />
          </div>
        </div>
      )}

      {/* Navigation Tree */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-1" aria-label={roleTitle}>
        {filteredMenus.map((menu, idx) => {
          const prevGroup = idx > 0 ? filteredMenus[idx - 1]?.group : undefined;
          const showGroupHeader = Boolean(menu.group && menu.group !== prevGroup && (!collapsedDesktop || isMobile));
          const isMainActive = activeMenuKey === menu.key;
          const isExpanded = Boolean(expandedMenus[menu.key]) || Boolean(sidebarQuery.trim());
          const hasSubs = menu.submenus.length > 0;
          const menuLabel = language === 'hi' ? menu.hindi : menu.label;

          return (
            <div key={menu.key} className="space-y-0.5">
              {showGroupHeader && (
                <div className={`${idx > 0 ? 'pt-3 mt-2 border-t border-white/10' : 'pt-1'} px-3 pb-1`}>
                  <p className="text-[10px] font-bold tracking-wider uppercase text-[#8FB0C2]">
                    {language === 'hi' && menu.groupHi ? menu.groupHi : menu.group}
                  </p>
                </div>
              )}
              <button
                type="button"
                onClick={() => handleMainClick(menu)}
                title={collapsedDesktop && !isMobile ? menuLabel : undefined}
                className={`w-full flex items-center justify-between gap-2 px-3 min-h-[42px] lg:min-h-[38px] py-2 rounded-xl text-left text-[13px] transition-colors cursor-pointer ${
                  isMainActive
                    ? 'bg-[#0D7A6F] text-white font-semibold shadow-sm'
                    : 'text-[#DCE5EA] hover:bg-[#132340] hover:text-white font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  {menu.icon && (
                    <span className={`shrink-0 ${isMainActive ? 'text-white' : 'text-[#9FB0CC]'}`}>
                      {menu.icon}
                    </span>
                  )}
                  {(!collapsedDesktop || isMobile) && (
                    <span className="truncate">{menuLabel}</span>
                  )}
                </span>
                {(!collapsedDesktop || isMobile) && (
                  <span className="flex items-center gap-1.5 shrink-0">
                    {typeof menu.badgeCount === 'number' && menu.badgeCount > 0 && (
                      <span
                        className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-md ${
                          isMainActive
                            ? 'bg-[#0B1528]/35 text-white'
                            : 'bg-[#132340] text-[#C8A258]'
                        }`}
                      >
                        {menu.badgeCount}
                      </span>
                    )}
                    {menu.submenus.length > 1 &&
                      (isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5 opacity-80" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 opacity-80" />
                      ))}
                  </span>
                )}
              </button>

              {(!collapsedDesktop || isMobile) && hasSubs && (isExpanded || (menu.submenus.length === 1 && isMainActive)) && (
                <div className="pl-4 pr-1 py-0.5 space-y-0.5 border-l border-white/10 ml-3">
                  {menu.submenus.map((sub) => {
                    const isSubActive = isMainActive && activeSubmenuKey === sub.key;
                    const subBadge = menu.subBadges?.[sub.key];
                    return (
                      <button
                        key={sub.key}
                        type="button"
                        onClick={() => {
                          onSelect(menu.key, sub.key);
                          setMobileOpen(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 min-h-[38px] lg:min-h-[34px] py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                          isSubActive
                            ? 'bg-[#132340] text-white font-semibold border border-[#C8A258]/40'
                            : 'text-[#9FB0CC] hover:text-white hover:bg-[#132340]/60'
                        }`}
                      >
                        <span className="truncate">{language === 'hi' ? sub.hindi : sub.label}</span>
                        {typeof subBadge === 'number' && subBadge > 0 && (
                          <span className="text-[11px] font-mono tabular-nums text-[#C8A258] shrink-0">
                            {subBadge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {filteredMenus.length === 0 && (
          <div className="px-3 py-6 text-center text-xs text-[#9FB0CC]">
            {language === 'hi' ? 'कोई मेनू नहीं मिला' : 'No matching menus'}
          </div>
        )}
      </nav>

      {/* Subtle Bottom Brand Card */}
      {(!collapsedDesktop || isMobile) && (
        <div className="p-3 border-t border-white/10">
          <div className="rounded-xl bg-[#11203B] border border-[#C8A258]/25 p-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-[#C8A258] shrink-0" />
              <p className="text-[11px] font-semibold italic text-[#C8A258] leading-tight">
                Growing Together...
              </p>
            </div>
            <p className="text-xs font-bold text-[#FAF8F4] mt-1">Monika Industries</p>
            <p className="text-[10px] text-[#9FB0CC]">Sojat City · B2B Distribution</p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex flex-col lg:flex-row bg-[var(--erp-bg)]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-150 ${
          collapsedDesktop ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className="sticky top-14 h-[calc(100vh-3.5rem)]">{renderSidebarBody(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Role Navigation">
          <div
            className="fixed inset-0 bg-[#0C1B26]/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-80 max-w-[88vw] h-full shadow-2xl">{renderSidebarBody(true)}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Workspace Header */}
        <div className="bg-[var(--erp-surface)] border-b border-[var(--erp-border)] px-3 sm:px-6 py-2.5 sm:py-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden min-w-[40px] min-h-[40px] p-2 rounded-xl border border-[var(--erp-border)] text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] flex items-center justify-center shrink-0 cursor-pointer"
                aria-label="Open navigation menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-[var(--erp-muted)] truncate">
                  <span className="truncate">{language === 'hi' && roleTitleHi ? roleTitleHi : roleTitle}</span>
                  {activeMenuObj && (
                    <>
                      <span aria-hidden="true">/</span>
                      <span className="truncate">{language === 'hi' ? activeMenuObj.hindi : activeMenuObj.label}</span>
                    </>
                  )}
                </div>
                <h2 className="text-sm sm:text-base font-bold text-[var(--erp-text)] truncate">
                  {activeSubObj
                    ? language === 'hi'
                      ? activeSubObj.hindi
                      : activeSubObj.label
                    : activeMenuObj
                    ? language === 'hi'
                      ? activeMenuObj.hindi
                      : activeMenuObj.label
                    : roleTitle}
                </h2>
              </div>
            </div>

            {headerActions && (
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end max-w-full">
                {headerActions}
              </div>
            )}
          </div>

          {/* Mobile Quick Submenu Switcher */}
          {activeMenuObj && activeMenuObj.submenus.length > 1 && (
            <div className="lg:hidden -mx-1 px-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {activeMenuObj.submenus.map((sub) => {
                const isSubActive = activeSubmenuKey === sub.key;
                const subBadge = activeMenuObj.subBadges?.[sub.key];
                return (
                  <button
                    key={sub.key}
                    type="button"
                    onClick={() => onSelect(activeMenuObj.key, sub.key)}
                    className={`shrink-0 px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-semibold border transition cursor-pointer inline-flex items-center gap-1.5 ${
                      isSubActive
                        ? 'bg-[#13A89E] text-white border-[#13A89E]'
                        : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border-[var(--erp-border)]'
                    }`}
                  >
                    <span>{language === 'hi' ? sub.hindi : sub.label}</span>
                    {typeof subBadge === 'number' && subBadge > 0 && (
                      <span className="font-mono text-[10px] opacity-90">({subBadge})</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex-1 p-2.5 sm:p-5 lg:p-6 pb-20 lg:pb-6 max-w-[1680px] w-full mx-auto min-w-0">
          {children}
        </div>
      </div>

      {/* Mobile Bottom Thumb-Zone Navigation Bar */}
      <nav
        aria-label="Quick Role Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--erp-surface)]/95 backdrop-blur-md border-t border-[var(--erp-border)] pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(20,43,59,0.08)]"
      >
        <div
          className="grid gap-0.5 px-1 py-1"
          style={{
            gridTemplateColumns: `repeat(${bottomNavOverride ? bottomQuickItems.length : bottomQuickItems.length + 1}, minmax(0, 1fr))`,
          }}
        >
          {bottomQuickItems.map((item) => {
            const active =
              activeMenuKey === item.menuKey &&
              (!item.submenuKey || activeSubmenuKey === item.submenuKey || !bottomNavOverride);
            const label = language === 'hi' ? item.hindi : item.label;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelect(item.menuKey, item.submenuKey)}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[46px] px-1 py-1 rounded-xl transition cursor-pointer ${
                  active
                    ? 'text-[#13A89E] bg-[#13A89E]/10 font-bold'
                    : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)] font-medium'
                }`}
              >
                <span className="relative">
                  {item.icon || <LayoutGrid className="w-4 h-4" />}
                  {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                    <span className="absolute -top-1.5 -right-2 min-w-[14px] h-3.5 px-1 rounded-full bg-[#D95757] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                      {item.badgeCount > 99 ? '99+' : item.badgeCount}
                    </span>
                  )}
                </span>
                <span className="text-[10px] leading-tight truncate max-w-full">{label}</span>
              </button>
            );
          })}

          {!bottomNavOverride && (
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex flex-col items-center justify-center gap-0.5 min-h-[46px] px-1 py-1 rounded-xl text-[var(--erp-muted)] hover:text-[var(--erp-text)] font-medium cursor-pointer"
            >
              <Menu className="w-4 h-4" />
              <span className="text-[10px] leading-tight">{language === 'hi' ? 'मेनू' : 'More'}</span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );
};
