import React, { useEffect, useState } from 'react';
import {
  Shield,
  Copy,
  Clock,
  Eye,
  Save,
  CheckCircle2,
  AlertTriangle,
  History,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  FieldPermissionMap,
  ModulePermissionMap,
  PermissionAction,
  PermissionModule,
  PermissionTemplateKey,
  SensitiveFieldKey,
  User,
} from '../../types';
import {
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  ROLE_TEMPLATE_OPTIONS,
  SENSITIVE_FIELDS,
  isAdminRole,
} from '../../utils/rbac';

interface AdminGranularPermissionsTabProps {
  initialUserId?: string;
}

export const AdminGranularPermissionsTab: React.FC<AdminGranularPermissionsTabProps> = ({
  initialUserId,
}) => {
  const {
    users,
    retailers,
    temporaryPermissions,
    accessHistory,
    updateUserPermissions,
    copyUserPermissions,
    previewUserPermissions,
    grantTemporaryPermission,
    revokeTemporaryPermission,
    switchRole,
  } = useApp();

  const configurableUsers = users.filter(u => u.role !== 'RETAILER');
  const [selectedUserId, setSelectedUserId] = useState<string>(
    initialUserId || configurableUsers.find(u => !isAdminRole(u.role))?.id || configurableUsers[0]?.id || ''
  );

  const [selectedTemplateKey, setSelectedTemplateKey] = useState<PermissionTemplateKey>('SALESMAN');
  const [moduleMatrix, setModuleMatrix] = useState<ModulePermissionMap>({});
  const [fieldMatrix, setFieldMatrix] = useState<FieldPermissionMap>({});
  const [saveReason, setSaveReason] = useState('');

  // Copy From User
  const [copySourceUserId, setCopySourceUserId] = useState<string>('');

  // Temporary Permission Form
  const [tempModule, setTempModule] = useState<PermissionModule>('FINANCE');
  const [tempAction, setTempAction] = useState<PermissionAction>('EDIT');
  const [tempShopId, setTempShopId] = useState<string>('');
  const [tempHours, setTempHours] = useState<number>(24);
  const [tempReason, setTempReason] = useState<string>('');

  // Preview Result
  const [previewInfo, setPreviewInfo] = useState<{
    userName: string;
    activeModules: number;
    activeTempCount: number;
  } | null>(null);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialUserId) setSelectedUserId(initialUserId);
  }, [initialUserId]);

  const selectedUser: User | undefined = configurableUsers.find(u => u.id === selectedUserId);

  const loadPreviewForUser = async (userId: string) => {
    if (!userId) return;
    const res = await previewUserPermissions(userId);
    if (!res) return;
    setSelectedTemplateKey(res.effectivePermissions.templateKey || 'CUSTOM_ROLE');
    setModuleMatrix(res.effectivePermissions.modules || {});
    setFieldMatrix(res.effectivePermissions.fields || {});
    const modCount = Object.values(res.effectivePermissions.modules || {}).filter(
      acts => acts && Object.values(acts).some(Boolean)
    ).length;
    setPreviewInfo({
      userName: res.user.name,
      activeModules: modCount,
      activeTempCount: (res.effectivePermissions.activeTemporaryGrants || []).length,
    });
  };

  useEffect(() => {
    if (selectedUserId) {
      void loadPreviewForUser(selectedUserId);
    }
  }, [selectedUserId]);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const toggleModuleAction = (mod: PermissionModule, act: PermissionAction) => {
    setModuleMatrix(prev => {
      const current = prev[mod] || {};
      return {
        ...prev,
        [mod]: {
          ...current,
          [act]: !current[act],
        },
      };
    });
  };

  const toggleAllForModule = (mod: PermissionModule) => {
    setModuleMatrix(prev => {
      const current = prev[mod] || {};
      const allTrue = PERMISSION_ACTIONS.every(a => Boolean(current[a.key]));
      const nextMod: Partial<Record<PermissionAction, boolean>> = {};
      for (const act of PERMISSION_ACTIONS) {
        nextMod[act.key] = !allTrue;
      }
      return { ...prev, [mod]: nextMod };
    });
  };

  const toggleFieldPerm = (field: SensitiveFieldKey, mode: 'view' | 'edit') => {
    setFieldMatrix(prev => {
      const cur = prev[field] || { view: false, edit: false };
      if (mode === 'edit') {
        const nextEdit = !cur.edit;
        return { ...prev, [field]: { view: nextEdit ? true : cur.view, edit: nextEdit } };
      }
      const nextView = !cur.view;
      return { ...prev, [field]: { view: nextView, edit: nextView ? cur.edit : false } };
    });
  };

  const handleApplyTemplateOnly = async () => {
    if (!selectedUser) return;
    setErrorMsg(null);
    const res = await updateUserPermissions(selectedUser.id, {
      templateKey: selectedTemplateKey,
      reason: saveReason.trim() || `Applied template ${selectedTemplateKey}`,
    });
    if (!res.success) {
      setErrorMsg(res.error || 'Failed to apply template');
      return;
    }
    await loadPreviewForUser(selectedUser.id);
    notify(`${selectedUser.name} पर ${selectedTemplateKey} टेम्पलेट लागू हो गया!`);
  };

  const handleSaveFullMatrix = async () => {
    if (!selectedUser) return;
    setErrorMsg(null);
    const res = await updateUserPermissions(selectedUser.id, {
      templateKey: selectedTemplateKey,
      modules: moduleMatrix,
      fields: fieldMatrix,
      reason: saveReason.trim() || 'Updated granular permission & field matrix',
    });
    if (!res.success) {
      setErrorMsg(res.error || 'Permission save failed');
      return;
    }
    setSaveReason('');
    await loadPreviewForUser(selectedUser.id);
    notify(`${selectedUser.name} की सभी मॉड्यूल व फ़ील्ड परमिशन सर्वर पर सेव हो गईं!`);
  };

  const handleCopyFromUser = async () => {
    if (!selectedUser || !copySourceUserId) return;
    setErrorMsg(null);
    const res = await copyUserPermissions(
      copySourceUserId,
      selectedUser.id,
      `Copied permissions from user ${copySourceUserId}`
    );
    if (!res.success) {
      setErrorMsg(res.error || 'Copy permissions failed');
      return;
    }
    await loadPreviewForUser(selectedUser.id);
    notify(`परमिशन सफलतापूर्वक ${selectedUser.name} में कॉपी हो गईं!`);
  };

  const handleGrantTemporary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser || !tempReason.trim()) return;
    setErrorMsg(null);
    const expiresAt = new Date(Date.now() + Math.max(1, tempHours) * 3600 * 1000).toISOString();
    const res = await grantTemporaryPermission({
      userId: selectedUser.id,
      module: tempModule,
      actions: [tempAction],
      durationHours: Math.max(1, tempHours),
      expiresAt,
      shopId: tempShopId || undefined,
      reason: tempReason.trim(),
    });
    if (!res.success) {
      setErrorMsg(res.error || 'Failed to grant temporary permission');
      return;
    }
    setTempReason('');
    await loadPreviewForUser(selectedUser.id);
    notify(`${selectedUser.name} को ${tempHours} घंटे की अस्थायी अनुमति दी गई!`);
  };

  const userTempGrants = temporaryPermissions.filter(g => g.userId === selectedUserId);

  return (
    <div className="space-y-5">
      {/* Header & User Picker */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Shield className="w-5 h-5 text-blue-700" />
              <span>एडवांस्ड रोल, परमिशन मैट्रिक्स एवं अस्थायी अधिकार (Server-Enforced RBAC)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              13 एक्शन × 20 मॉड्यूल मैट्रिक्स, 9 प्री-बिल्ट टेम्पलेट्स, 10 संवेदनशील फ़ील्ड (View/Edit) और ऑटो-एक्सपायर होने वाली अस्थायी अनुमतियां
            </p>
          </div>

          {selectedUser && !isAdminRole(selectedUser.role) && (
            <button
              type="button"
              onClick={() => switchRole(selectedUser.role, selectedUser.id)}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-blue-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Eye className="w-4 h-4 text-amber-400" />
              <span>Live Desk Preview ({selectedUser.name})</span>
            </button>
          )}
        </div>

        {/* User + Template + Copy Selector Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">1. कर्मचारी चुनें (Target Employee)</label>
            <select
              value={selectedUserId}
              onChange={e => setSelectedUserId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
            >
              {configurableUsers.map(u => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role} · {u.employeeId || u.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">2. रोल टेम्पलेट लागू करें (9 Templates)</label>
            <div className="flex gap-1.5">
              <select
                value={selectedTemplateKey}
                onChange={e => setSelectedTemplateKey(e.target.value as PermissionTemplateKey)}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                {ROLE_TEMPLATE_OPTIONS.map(t => (
                  <option key={t.key} value={t.key}>
                    {t.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleApplyTemplateOnly}
                className="px-3 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold cursor-pointer whitespace-nowrap"
              >
                Apply
              </button>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">3. दूसरे यूज़र से कॉपी करें (Clone Rights)</label>
            <div className="flex gap-1.5">
              <select
                value={copySourceUserId}
                onChange={e => setCopySourceUserId(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="">Source Employee चुनें...</option>
                {configurableUsers
                  .filter(u => u.id !== selectedUserId)
                  .map(u => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
              </select>
              <button
                type="button"
                disabled={!copySourceUserId}
                onClick={handleCopyFromUser}
                className="px-3 py-2 rounded-xl bg-slate-900 disabled:opacity-40 text-white font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
            </div>
          </div>
        </div>

        {previewInfo && (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>प्रभावी परमिशन सारांश ({previewInfo.userName}):</strong>{' '}
              <span className="font-mono font-bold text-blue-700">{previewInfo.activeModules}</span> मॉड्यूल सक्रिय ·{' '}
              <span className="font-mono font-bold text-emerald-700">{previewInfo.activeTempCount}</span> अस्थायी अनुमतियां
            </span>
            <span className="text-slate-500">सभी अनुमतियां सर्वर API द्वारा सत्यापित होती हैं</span>
          </div>
        )}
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

      {/* 13 x 20 MODULE/ACTION MATRIX */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">मॉड्यूल-वार परमिशन मैट्रिक्स (20 Modules × 13 Actions)</h3>
            <p className="text-xs text-slate-500">मॉड्यूल नाम पर क्लिक कर सभी 13 अधिकार एक साथ टॉगल करें</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <input
              type="text"
              placeholder="बदलाव कारण (Audit Reason)..."
              value={saveReason}
              onChange={e => setSaveReason(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 w-56"
            />
            <button
              type="button"
              onClick={handleSaveFullMatrix}
              className="px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>मैट्रिक्स सेव करें</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-[11px]">
            <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
              <tr>
                <th className="p-2.5 sticky left-0 bg-slate-50 z-10 min-w-[160px]">Module</th>
                {PERMISSION_ACTIONS.map(act => (
                  <th key={act.key} className="p-2 text-center whitespace-nowrap">
                    {act.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PERMISSION_MODULES.map(mod => {
                const modPerms = moduleMatrix[mod.key] || {};
                const enabledCount = PERMISSION_ACTIONS.filter(a => Boolean(modPerms[a.key])).length;
                return (
                  <tr key={mod.key} className="hover:bg-slate-50/70">
                    <td className="p-2.5 sticky left-0 bg-white font-bold text-slate-900 border-r border-slate-100">
                      <button
                        type="button"
                        onClick={() => toggleAllForModule(mod.key)}
                        className="text-left hover:text-blue-700 cursor-pointer"
                        title="सभी टॉगल करें"
                      >
                        {mod.label}
                        <span className="block text-[10px] font-mono font-normal text-slate-400">
                          {enabledCount}/{PERMISSION_ACTIONS.length}
                        </span>
                      </button>
                    </td>
                    {PERMISSION_ACTIONS.map(act => {
                      const checked = Boolean(modPerms[act.key]);
                      return (
                        <td key={act.key} className="p-2 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleModuleAction(mod.key, act.key)}
                            className="w-3.5 h-3.5 rounded border-slate-300 text-blue-700 cursor-pointer"
                          />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 10 SENSITIVE FIELD PERMISSIONS + TEMPORARY GRANTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">संवेदनशील फ़ील्ड नियंत्रण (10 Field-Level Controls)</h3>
              <p className="text-xs text-slate-500">Purchase Rate, Profit Margin, Salary, KYC आदि की दृश्यता रोकें</p>
            </div>
            <button
              type="button"
              onClick={handleSaveFullMatrix}
              className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
            >
              फ़ील्ड नियम सेव करें
            </button>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {SENSITIVE_FIELDS.map(f => {
              const cur = fieldMatrix[f.key] || { view: false, edit: false };
              return (
                <div key={f.key} className="py-2.5 flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800">{f.label}</span>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cur.view}
                        onChange={() => toggleFieldPerm(f.key, 'view')}
                      />
                      <span>View</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cur.edit}
                        onChange={() => toggleFieldPerm(f.key, 'edit')}
                      />
                      <span>Edit</span>
                    </label>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-600" />
              <span>अस्थायी समयबद्ध अनुमति (Temporary Auto-Expiring Access)</span>
            </h3>
            <p className="text-xs text-slate-500">समय सीमा समाप्त होते ही बैकएंड स्वतः अनुमति बंद कर देगा</p>
          </div>

          <form onSubmit={handleGrantTemporary} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">मॉड्यूल</label>
                <select
                  value={tempModule}
                  onChange={e => setTempModule(e.target.value as PermissionModule)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  {PERMISSION_MODULES.map(m => (
                    <option key={m.key} value={m.key}>{m.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">एक्शन</label>
                <select
                  value={tempAction}
                  onChange={e => setTempAction(e.target.value as PermissionAction)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  {PERMISSION_ACTIONS.map(a => (
                    <option key={a.key} value={a.key}>{a.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">अवधि (Hours)</label>
                <input
                  type="number"
                  min={1}
                  max={720}
                  value={tempHours}
                  onChange={e => setTempHours(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">विशेष दुकान स्कोप (Optional)</label>
                <select
                  value={tempShopId}
                  onChange={e => setTempShopId(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="">All Shops</option>
                  {retailers.map(r => (
                    <option key={r.id} value={r.id}>{r.shopName}</option>
                  ))}
                </select>
              </div>
            </div>

            <input
              type="text"
              required
              placeholder="अस्थायी अनुमति का कारण लिखें..."
              value={tempReason}
              onChange={e => setTempReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />

            <button
              type="submit"
              className="w-full py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
            >
              अस्थायी अनुमति प्रदान करें
            </button>
          </form>

          <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
            <h4 className="font-bold text-slate-700">सक्रिय व पिछली अस्थायी अनुमतियां ({userTempGrants.length})</h4>
            {userTempGrants.length === 0 ? (
              <p className="text-slate-400">इस कर्मचारी के लिए कोई अस्थायी अनुमति नहीं है।</p>
            ) : (
              userTempGrants.map(g => {
                const isExpired = new Date(g.expiresAt).getTime() <= Date.now();
                const isActive = !g.revoked && !isExpired;
                return (
                  <div key={g.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900">
                        {g.module} · {(g.actions || []).join(', ')} {g.shopId ? `(Shop: ${g.shopId})` : ''}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Expires: {new Date(g.expiresAt).toLocaleString('en-IN')} · {g.revoked ? 'REVOKED' : isExpired ? 'EXPIRED' : 'ACTIVE'}
                      </div>
                    </div>
                    {isActive && (
                      <button
                        type="button"
                        onClick={() => revokeTemporaryPermission(g.id)}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Revoke</span>
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* ACCESS HISTORY */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
          <History className="w-4 h-4 text-slate-600" />
          <span>परमिशन बदलाव इतिहास (Access Control History · {accessHistory.length})</span>
        </h3>
        {accessHistory.length === 0 ? (
          <p className="text-xs text-slate-400">कोई परमिशन बदलाव इतिहास अभी तक दर्ज नहीं हुआ है।</p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="p-2.5">यूज़र</th>
                  <th className="p-2.5">बदलाव प्रकार</th>
                  <th className="p-2.5">विवरण / कारण</th>
                  <th className="p-2.5">किया गया</th>
                  <th className="p-2.5">समय</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accessHistory.slice(0, 25).map(h => (
                  <tr key={h.id}>
                    <td className="p-2.5 font-bold text-slate-900">{h.targetUserName || h.userName || '—'}</td>
                    <td className="p-2.5 font-mono text-[11px] text-blue-700">{h.changeType || h.action || 'UPDATED'}</td>
                    <td className="p-2.5 text-slate-600">{h.reason || h.summary || 'Updated'}</td>
                    <td className="p-2.5 text-slate-700">{h.actorName || h.changedBy || 'Admin'}</td>
                    <td className="p-2.5 font-mono text-[11px] text-slate-500">
                      {new Date(h.timestamp).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
