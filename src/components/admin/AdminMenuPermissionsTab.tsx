import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Shield,
  Save,
  RotateCcw,
  Users,
  Layers,
  CheckCheck,
  XCircle,
  CopyCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ALL_GRANULAR_ACTIONS,
  ROLE_MENU_REGISTRY,
  getApplicableActionsForMenu,
} from '../../utils/menuRegistry';
import type { PermissionAction, RoleMenuPermissionMap, UserRole } from '../../types';
import { AdminChangeConfirmModal, ConfigDiffItem } from './AdminChangeConfirmModal';

const CONFIGURABLE_ROLES: Exclude<UserRole, 'CUSTOM_EMPLOYEE'>[] = [
  'ADMIN',
  'BILLER',
  'SALESMAN',
  'PACKER',
  'DELIVERY_BOY',
  'RETAILER',
];

function buildDefaultMenuMap(
  role: Exclude<UserRole, 'CUSTOM_EMPLOYEE'>,
  packerExpenseEnabled = false
): RoleMenuPermissionMap {
  const defs = ROLE_MENU_REGISTRY[role] || [];
  const map: RoleMenuPermissionMap = {};
  for (const m of defs) {
    const enabled = m.key === 'PK_EXPENSES' ? packerExpenseEnabled : true;
    const submenus: Record<string, boolean> = {};
    for (const s of m.submenus) submenus[s.key] = enabled;
    const actions: Partial<Record<PermissionAction, boolean>> = {};
    const applicable = getApplicableActionsForMenu(m.key, m);
    for (const a of applicable) actions[a] = enabled;
    map[m.key] = { enabled, submenus, actions };
  }
  return map;
}

export const AdminMenuPermissionsTab: React.FC = () => {
  const {
    currentUser,
    users,
    menuPermissionSettings,
    expensePolicySettings,
    saveMenuPermissions,
    resetMenuPermissionsToDefault,
    language,
  } = useApp();

  const [targetType, setTargetType] = useState<'ROLE' | 'USER'>('ROLE');
  const [selectedRole, setSelectedRole] =
    useState<Exclude<UserRole, 'CUSTOM_EMPLOYEE'>>('SALESMAN');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [draftMap, setDraftMap] = useState<RoleMenuPermissionMap>({});
  const [saving, setSaving] = useState(false);
  const [confirmMode, setConfirmMode] = useState<'NONE' | 'SAVE' | 'RESET_OVERRIDE'>('NONE');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const selectableUsers = useMemo(
    () =>
      users.filter((u) => {
        if (u.role === 'SUPER_ADMIN') return false;
        if (u.role === 'ADMIN' && currentUser.role !== 'SUPER_ADMIN') return false;
        return u.role !== 'CUSTOM_EMPLOYEE';
      }),
    [users, currentUser.role]
  );

  useEffect(() => {
    if (targetType === 'USER' && !selectedUserId && selectableUsers.length > 0) {
      setSelectedUserId(selectableUsers[0].id);
    }
  }, [targetType, selectedUserId, selectableUsers]);

  const activeUser = useMemo(
    () => selectableUsers.find((u) => u.id === selectedUserId),
    [selectableUsers, selectedUserId]
  );

  const activeRoleForDefs: Exclude<UserRole, 'CUSTOM_EMPLOYEE'> =
    targetType === 'ROLE'
      ? selectedRole
      : activeUser && activeUser.role !== 'CUSTOM_EMPLOYEE'
      ? activeUser.role
      : 'SALESMAN';

  const roleDefs = useMemo(
    () => ROLE_MENU_REGISTRY[activeRoleForDefs] || [],
    [activeRoleForDefs]
  );

  const savedRoleMap = useMemo(
    () => menuPermissionSettings?.roleDefaults?.[activeRoleForDefs] || {},
    [menuPermissionSettings, activeRoleForDefs]
  );

  const savedUserMap = useMemo(
    () =>
      targetType === 'USER' && selectedUserId
        ? menuPermissionSettings?.userOverrides?.[selectedUserId] ||
          activeUser?.permissionProfile?.menuPermissions ||
          {}
        : {},
    [targetType, selectedUserId, menuPermissionSettings, activeUser]
  );

  const hasUserOverride = targetType === 'USER' && Object.keys(savedUserMap).length > 0;

  useEffect(() => {
    const base = buildDefaultMenuMap(
      activeRoleForDefs,
      Boolean(expensePolicySettings?.packerExpenseEnabled)
    );

    const merged: RoleMenuPermissionMap = {};
    for (const m of roleDefs) {
      const bNode = base[m.key];
      const rNode = savedRoleMap[m.key];
      const uNode = savedUserMap[m.key];
      const enabled =
        uNode && typeof uNode.enabled === 'boolean'
          ? uNode.enabled
          : rNode && typeof rNode.enabled === 'boolean'
          ? rNode.enabled
          : bNode.enabled;
      const submenus: Record<string, boolean> = {};
      for (const s of m.submenus) {
        submenus[s.key] =
          uNode?.submenus && typeof uNode.submenus[s.key] === 'boolean'
            ? uNode.submenus[s.key]
            : rNode?.submenus && typeof rNode.submenus[s.key] === 'boolean'
            ? rNode.submenus[s.key]
            : enabled;
      }
      const actions: Partial<Record<PermissionAction, boolean>> = {};
      const applicable = getApplicableActionsForMenu(m.key, m);
      for (const actKey of applicable) {
        actions[actKey] =
          uNode?.actions && typeof uNode.actions[actKey] === 'boolean'
            ? Boolean(uNode.actions[actKey])
            : rNode?.actions && typeof rNode.actions[actKey] === 'boolean'
            ? Boolean(rNode.actions[actKey])
            : enabled;
      }
      merged[m.key] = { enabled, submenus, actions };
    }
    setDraftMap(merged);
  }, [
    activeRoleForDefs,
    targetType,
    selectedUserId,
    savedRoleMap,
    savedUserMap,
    expensePolicySettings?.packerExpenseEnabled,
    roleDefs,
  ]);

  const isMenuFromOverride = (menuKey: string): boolean => {
    if (targetType !== 'USER') return false;
    const uNode = savedUserMap[menuKey];
    return Boolean(uNode);
  };

  const toggleMainMenu = (menuKey: string) => {
    const mDef = roleDefs.find((m) => m.key === menuKey);
    if (!mDef) return;
    const applicable = getApplicableActionsForMenu(mDef.key, mDef);
    setDraftMap((prev) => {
      const curr = prev[menuKey] || { enabled: true, submenus: {}, actions: {} };
      const nextEnabled = !curr.enabled;
      const nextSubs: Record<string, boolean> = {};
      for (const s of mDef.submenus) nextSubs[s.key] = nextEnabled;
      const nextActs: Partial<Record<PermissionAction, boolean>> = {};
      for (const actKey of applicable) nextActs[actKey] = nextEnabled;
      return {
        ...prev,
        [menuKey]: { enabled: nextEnabled, submenus: nextSubs, actions: nextActs },
      };
    });
  };

  const toggleSubmenu = (menuKey: string, subKey: string) => {
    setDraftMap((prev) => {
      const curr = prev[menuKey] || { enabled: true, submenus: {}, actions: {} };
      const nextVal = !curr.submenus?.[subKey];
      return {
        ...prev,
        [menuKey]: {
          ...curr,
          enabled: nextVal ? true : curr.enabled,
          submenus: { ...curr.submenus, [subKey]: nextVal },
        },
      };
    });
  };

  const toggleAction = (menuKey: string, actKey: PermissionAction) => {
    setDraftMap((prev) => {
      const curr = prev[menuKey] || { enabled: true, submenus: {}, actions: {} };
      const nextVal = !(curr.actions?.[actKey] ?? curr.enabled);
      return {
        ...prev,
        [menuKey]: {
          ...curr,
          actions: { ...curr.actions, [actKey]: nextVal },
        },
      };
    });
  };

  const handleEnableDisableAll = (enableAll: boolean) => {
    const next: RoleMenuPermissionMap = {};
    for (const m of roleDefs) {
      const submenus: Record<string, boolean> = {};
      for (const s of m.submenus) submenus[s.key] = enableAll;
      const actions: Partial<Record<PermissionAction, boolean>> = {};
      for (const a of getApplicableActionsForMenu(m.key, m)) actions[a] = enableAll;
      next[m.key] = { enabled: enableAll, submenus, actions };
    }
    setDraftMap(next);
  };

  const handleApplyRoleTemplateToDraft = () => {
    const base = buildDefaultMenuMap(
      activeRoleForDefs,
      Boolean(expensePolicySettings?.packerExpenseEnabled)
    );
    const next: RoleMenuPermissionMap = {};
    for (const m of roleDefs) {
      const rNode = savedRoleMap[m.key] || base[m.key];
      const submenus: Record<string, boolean> = {};
      for (const s of m.submenus) {
        submenus[s.key] =
          rNode?.submenus && typeof rNode.submenus[s.key] === 'boolean'
            ? rNode.submenus[s.key]
            : Boolean(rNode?.enabled);
      }
      const actions: Partial<Record<PermissionAction, boolean>> = {};
      for (const a of getApplicableActionsForMenu(m.key, m)) {
        actions[a] =
          rNode?.actions && typeof rNode.actions[a] === 'boolean'
            ? Boolean(rNode.actions[a])
            : Boolean(rNode?.enabled);
      }
      next[m.key] = { enabled: Boolean(rNode?.enabled), submenus, actions };
    }
    setDraftMap(next);
    setFeedback({
      type: 'ok',
      msg: 'रोल टेम्पलेट ड्राफ्ट में लोड किया गया — लागू करने के लिए Save Changes दबाएं।',
    });
  };

  const buildSaveDiffs = (): ConfigDiffItem[] => {
    const base = buildDefaultMenuMap(
      activeRoleForDefs,
      Boolean(expensePolicySettings?.packerExpenseEnabled)
    );
    const baseline = targetType === 'USER' && Object.keys(savedUserMap).length > 0 ? savedUserMap : savedRoleMap;
    const diffs: ConfigDiffItem[] = [];
    for (const m of roleDefs) {
      const prevEnabled = baseline[m.key]?.enabled ?? base[m.key].enabled;
      const nextEnabled = draftMap[m.key]?.enabled ?? base[m.key].enabled;
      if (prevEnabled !== nextEnabled) {
        diffs.push({
          settingLabel: `${m.label} (${m.key})`,
          previousValue: prevEnabled ? 'ENABLED' : 'HIDDEN (403)',
          newValue: nextEnabled ? 'ENABLED' : 'HIDDEN (403)',
        });
      }
    }
    return diffs;
  };

  const handleConfirmSave = async (reason: string) => {
    const targetId = targetType === 'ROLE' ? selectedRole : selectedUserId;
    if (!targetId) return;
    setSaving(true);
    setFeedback(null);
    const res = await saveMenuPermissions({
      targetType,
      targetId,
      menuMap: draftMap,
      action: 'SAVE',
      reason,
    });
    setSaving(false);
    setConfirmMode('NONE');
    if (res.success) {
      setFeedback({
        type: 'ok',
        msg:
          language === 'hi'
            ? 'मेनू, सबमेनू व एक्शन परमिशन सेव हो गईं (UI व API दोनों पर तत्काल लागू)।'
            : 'Menu, submenu & action permissions saved (enforced on UI & backend API).',
      });
    } else {
      setFeedback({ type: 'err', msg: res.error || 'Failed to save permissions' });
    }
  };

  const handleConfirmResetToRoleDefault = async (reason: string) => {
    if (!selectedUserId) return;
    setSaving(true);
    setFeedback(null);
    const res = await resetMenuPermissionsToDefault(selectedUserId, reason);
    setSaving(false);
    setConfirmMode('NONE');
    if (res.success) {
      setFeedback({
        type: 'ok',
        msg: 'व्यक्तिगत ओवरराइड हटा दिया गया — कर्मचारी अब Role Default के अनुसार चलेगा।',
      });
    } else {
      setFeedback({ type: 'err', msg: res.error || 'Failed to reset to role default' });
    }
  };

  const isLockedAdminTarget =
    targetType === 'ROLE' && selectedRole === 'ADMIN' && currentUser.role !== 'SUPER_ADMIN';

  return (
    <div className="space-y-5">
      <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[var(--erp-text)] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[var(--erp-primary)]" />
              <span>
                {language === 'hi'
                  ? 'मेनू व परमिशन नियंत्रण (Menu & Action Permission Control)'
                  : 'Structured Menu & Action Permission Control'}
              </span>
            </h3>
            <p className="text-xs text-[var(--erp-muted)] mt-0.5">
              प्रत्येक मेनू के लिए केवल उपयुक्त अधिकार (View, Add, Edit, Approve, Reject, Assign, Verify, Export, Print) · छिपाया गया मेनू सर्वर API पर 403 से ब्लॉक होता है
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleEnableDisableAll(true)}
              disabled={isLockedAdminTarget}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--erp-border)] text-xs font-bold hover:bg-[var(--erp-surface-2)] disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
            >
              <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Enable All</span>
            </button>
            <button
              type="button"
              onClick={() => handleEnableDisableAll(false)}
              disabled={isLockedAdminTarget}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--erp-border)] text-xs font-bold hover:bg-[var(--erp-surface-2)] disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
            >
              <XCircle className="w-3.5 h-3.5 text-rose-600" />
              <span>Disable All</span>
            </button>
            {targetType === 'USER' && (
              <>
                <button
                  type="button"
                  onClick={handleApplyRoleTemplateToDraft}
                  disabled={isLockedAdminTarget}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--erp-border)] text-xs font-bold hover:bg-[var(--erp-surface-2)] disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <CopyCheck className="w-3.5 h-3.5 text-blue-600" />
                  <span>Apply Role Template</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmMode('RESET_OVERRIDE')}
                  disabled={saving || isLockedAdminTarget || !hasUserOverride}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-bold hover:bg-amber-500/10 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset to Role Default</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setConfirmMode('SAVE')}
              disabled={saving || isLockedAdminTarget}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--erp-primary)] text-white text-xs font-bold hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Changes</span>
            </button>
          </div>
        </div>

        {/* Target Switcher */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[var(--erp-border)]">
          <div>
            <label className="block text-xs font-bold text-[var(--erp-muted)] mb-1.5">
              लक्ष्य चुनें (Permission Target)
            </label>
            <div className="inline-flex p-1 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] gap-1">
              <button
                type="button"
                onClick={() => setTargetType('ROLE')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  targetType === 'ROLE'
                    ? 'bg-[var(--erp-surface)] text-[var(--erp-text)] shadow-xs'
                    : 'text-[var(--erp-muted)]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Role Default</span>
              </button>
              <button
                type="button"
                onClick={() => setTargetType('USER')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  targetType === 'USER'
                    ? 'bg-[var(--erp-surface)] text-[var(--erp-text)] shadow-xs'
                    : 'text-[var(--erp-muted)]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Individual Employee Override</span>
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-[var(--erp-muted)]">
                {targetType === 'ROLE' ? 'रोल चुनें (Select Role)' : 'कर्मचारी चुनें (Select Employee)'}
              </label>
              {targetType === 'USER' && activeUser && (
                <span
                  className={`text-[11px] font-bold ${
                    hasUserOverride ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  Source: {hasUserOverride ? 'Individual Employee Override' : `Role Default (${activeUser.role})`}
                </span>
              )}
            </div>
            {targetType === 'ROLE' ? (
              <select
                value={selectedRole}
                onChange={(e) =>
                  setSelectedRole(e.target.value as Exclude<UserRole, 'CUSTOM_EMPLOYEE'>)
                }
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-bold"
              >
                {CONFIGURABLE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-bold"
              >
                {selectableUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.employeeId || u.role}) · {u.role}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {isLockedAdminTarget && (
          <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs font-semibold text-amber-800 dark:text-amber-200">
            केवल Super Admin ही Admin रोल के मेनू व अधिकार बदल सकते हैं।
          </div>
        )}

        {feedback && (
          <div
            className={`p-3 rounded-xl border text-xs font-semibold ${
              feedback.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
            }`}
          >
            {feedback.msg}
          </div>
        )}
      </div>

      {/* Menu, Submenu & Relevant Applicable Actions Tree */}
      <div className="space-y-3">
        {roleDefs.map((menu) => {
          const node = draftMap[menu.key] || { enabled: true, submenus: {}, actions: {} };
          const applicableActionKeys = getApplicableActionsForMenu(menu.key, menu);
          const applicableActions = ALL_GRANULAR_ACTIONS.filter((a) =>
            applicableActionKeys.includes(a.key)
          );
          const fromOverride = isMenuFromOverride(menu.key);

          return (
            <div
              key={menu.key}
              className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(node.enabled)}
                    disabled={isLockedAdminTarget}
                    onChange={() => toggleMainMenu(menu.key)}
                    className="w-4 h-4 rounded border-[var(--erp-border)] text-blue-600 focus:ring-blue-600"
                  />
                  <span className="text-sm font-bold text-[var(--erp-text)]">
                    {language === 'hi' ? menu.hindi : menu.label}
                  </span>
                  <span className="text-[11px] font-mono text-[var(--erp-muted)]">{menu.key}</span>
                </label>
                <div className="flex items-center gap-3 text-[11px]">
                  {targetType === 'USER' && (
                    <span
                      className={`font-bold ${
                        fromOverride
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {fromOverride ? 'Individual Employee Override' : 'Role Default'}
                    </span>
                  )}
                  <span className="text-[var(--erp-muted)] font-mono">Module: {menu.module}</span>
                </div>
              </div>

              {/* Submenus */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-[var(--erp-border)]">
                {menu.submenus.map((sub) => (
                  <label
                    key={sub.key}
                    className="flex items-center gap-2 p-2 rounded-xl bg-[var(--erp-surface-2)] text-xs cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(node.enabled && node.submenus?.[sub.key] !== false)}
                      disabled={isLockedAdminTarget || !node.enabled}
                      onChange={() => toggleSubmenu(menu.key, sub.key)}
                      className="w-3.5 h-3.5 rounded text-blue-600"
                    />
                    <span className="text-[var(--erp-text)] truncate">
                      {language === 'hi' ? sub.hindi : sub.label}
                    </span>
                  </label>
                ))}
              </div>

              {/* Relevant Applicable Actions ONLY */}
              <div className="pt-2 border-t border-[var(--erp-border)]">
                <p className="text-[11px] font-semibold text-[var(--erp-muted)] mb-2 flex items-center gap-1.5">
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>
                    संबंधित क्रिया अधिकार ({applicableActions.length} applicable actions)
                  </span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {applicableActions.map((act) => {
                    const checked = Boolean(
                      node.enabled && (node.actions?.[act.key] ?? node.enabled)
                    );
                    return (
                      <label
                        key={act.key}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          checked
                            ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                            : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border-[var(--erp-border)]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isLockedAdminTarget || !node.enabled}
                          onChange={() => toggleAction(menu.key, act.key)}
                          className="sr-only"
                        />
                        <span>{language === 'hi' ? act.hindi : act.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Type 2 Confirmation for Saving Permissions */}
      <AdminChangeConfirmModal
        isOpen={confirmMode === 'SAVE'}
        title={
          targetType === 'ROLE'
            ? `Save Role Default Permissions: ${selectedRole}`
            : `Save Employee Override: ${activeUser?.name || selectedUserId}`
        }
        subtitle="Hidden menus & disabled actions are immediately blocked on both UI and API (HTTP 403)."
        diffs={buildSaveDiffs()}
        affectedRoles={[targetType === 'ROLE' ? selectedRole : activeUser?.role || 'STAFF']}
        affectedModules={['Navigation', 'API Route RBAC']}
        busy={saving}
        onCancel={() => setConfirmMode('NONE')}
        onConfirm={handleConfirmSave}
      />

      {/* Type 2 Confirmation for Resetting Employee Override */}
      <AdminChangeConfirmModal
        isOpen={confirmMode === 'RESET_OVERRIDE'}
        title={`Reset ${activeUser?.name || 'Employee'} to Role Default`}
        subtitle="सभी व्यक्तिगत ओवरराइड हटाकर Role Default अनुमतियां पुनः लागू की जाएंगी"
        diffs={[
          {
            settingLabel: 'Permission Source',
            previousValue: 'Individual Employee Override',
            newValue: `Role Default (${activeUser?.role || activeRoleForDefs})`,
          },
        ]}
        affectedRoles={[activeUser?.role || activeRoleForDefs]}
        affectedModules={['Sidebar & Submenus', 'API Access']}
        confirmButtonLabel="Reset to Role Default"
        busy={saving}
        onCancel={() => setConfirmMode('NONE')}
        onConfirm={handleConfirmResetToRoleDefault}
      />
    </div>
  );
};
