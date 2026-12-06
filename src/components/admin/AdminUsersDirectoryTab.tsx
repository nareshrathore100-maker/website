import React, { useEffect, useState } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Shield,
  KeyRound,
  Lock,
  Unlock,
  LogOut,
  History,
  Edit3,
  Copy,
  CheckCircle2,
  AlertTriangle,
  Monitor,
  Mail,
  X,
  Save,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PermissionTemplateKey, User, UserRole } from '../../types';
import { ALL_USER_ROLES, ROLE_TEMPLATE_OPTIONS, isAdminRole } from '../../utils/rbac';
import { SafeImage } from '../common/SafeImage';

interface AdminUsersDirectoryTabProps {
  initialRoleFilter?: string;
  initialSubView?: 'DIRECTORY' | 'LOGIN_SECURITY';
  onOpenPermissionsForUser?: (userId: string) => void;
}

type LoginPrefMode = 'BOTH' | 'PASSWORD' | 'EMAIL_OTP';

type LifecycleAction =
  | 'ACTIVATE'
  | 'DEACTIVATE'
  | 'TEMP_BLOCK'
  | 'PERM_DISABLE'
  | 'SUSPEND'
  | 'PUT_LEAVE'
  | 'DISABLE_LOGIN'
  | 'ENABLE_LOGIN'
  | 'ASSIGN_ROLE'
  | 'CHANGE_LOGIN_ID';

const STATUS_LABEL_COLORS: Record<string, string> = {
  ACTIVE: 'text-emerald-700',
  INACTIVE: 'text-slate-500',
  ON_LEAVE: 'text-amber-700',
  SUSPENDED: 'text-rose-700',
  RESIGNED: 'text-rose-800',
};

function toLoginPref(methods?: ('PASSWORD' | 'EMAIL_OTP')[]): LoginPrefMode {
  if (!methods || methods.length === 0) return 'BOTH';
  if (methods.includes('PASSWORD') && methods.includes('EMAIL_OTP')) return 'BOTH';
  if (methods.includes('EMAIL_OTP')) return 'EMAIL_OTP';
  return 'PASSWORD';
}

function fromLoginPref(pref: LoginPrefMode): ('PASSWORD' | 'EMAIL_OTP')[] {
  if (pref === 'PASSWORD') return ['PASSWORD'];
  if (pref === 'EMAIL_OTP') return ['EMAIL_OTP'];
  return ['PASSWORD', 'EMAIL_OTP'];
}

export const AdminUsersDirectoryTab: React.FC<AdminUsersDirectoryTabProps> = ({
  initialRoleFilter = 'ALL',
  initialSubView = 'DIRECTORY',
  onOpenPermissionsForUser,
}) => {
  const {
    currentUser,
    users,
    retailers,
    beats,
    warehouses,
    branches,
    orders,
    activeSessions,
    securityPolicy,
    createEmployee,
    updateUser,
    updateUserLifecycle,
    resetEmployeePassword,
    forceLogoutUser,
    revokeSession,
    fetchSessions,
    switchRole,
  } = useApp();

  const [subView, setSubView] = useState<'DIRECTORY' | 'LOGIN_SECURITY'>(initialSubView);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>(initialRoleFilter);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const [banner, setBanner] = useState<{
    title: string;
    detail: string;
    copyText?: string;
    isWarning?: boolean;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create Employee Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    fatherName: '',
    role: 'SALESMAN' as UserRole,
    templateKey: 'SALESMAN' as PermissionTemplateKey,
    phone: '',
    alternatePhone: '',
    email: '',
    address: '',
    village: '',
    tehsil: '',
    district: '',
    state: 'Uttar Pradesh',
    pincode: '',
    panCard: '',
    aadharCard: '',
    joiningDate: new Date().toISOString().slice(0, 10),
    designation: 'Field Executive',
    department: 'Sales',
    salary: 18000,
    reportingManagerId: '',
    assignedBeat: beats[0]?.id || '',
    assignedWarehouseId: warehouses[0]?.id || '',
    assignedBranchId: branches[0]?.id || '',
    assignedVehicle: '',
    loginPref: 'BOTH' as LoginPrefMode,
    passwordMode: 'TEMP_PASSWORD' as 'TEMP_PASSWORD' | 'RESET_LINK',
  });

  // Edit Profile Modal
  const [editUser, setEditUser] = useState<User | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    designation: '',
    department: '',
    assignedBeat: '',
    assignedWarehouseId: '',
    assignedBranchId: '',
    reportingManagerId: '',
    joiningDate: '',
    salary: 0,
    salaryType: 'FIXED_MONTHLY' as NonNullable<User['salaryType']>,
    bankName: '',
    bankAccountNumber: '',
    bankIfsc: '',
    bankBranch: '',
    upiId: '',
    weeklyOffDay: 0,
    allowedPaidLeavesPerMonth: 1,
    allowedPaidLeavesPerYear: 12,
    carryForwardLeaves: 0,
    loginPref: 'BOTH' as LoginPrefMode,
    reason: '',
  });

  // Lifecycle Action Modal
  const [lifecycleUser, setLifecycleUser] = useState<User | null>(null);
  const [lifecycleAction, setLifecycleAction] = useState<LifecycleAction>('TEMP_BLOCK');
  const [lifecycleReason, setLifecycleReason] = useState('');
  const [lifecycleNewRole, setLifecycleNewRole] = useState<UserRole>('SALESMAN');
  const [lifecycleNewLoginId, setLifecycleNewLoginId] = useState('');

  // Reset Password Modal
  const [resetUser, setResetUser] = useState<User | null>(null);
  const [resetMode, setResetMode] = useState<'TEMP_PASSWORD' | 'RESET_LINK'>('TEMP_PASSWORD');
  const [customTempPass, setCustomTempPass] = useState('');

  // History Drawer Modal
  const [historyUser, setHistoryUser] = useState<User | null>(null);

  useEffect(() => {
    setRoleFilter(initialRoleFilter);
  }, [initialRoleFilter]);

  useEffect(() => {
    setSubView(initialSubView);
  }, [initialSubView]);

  useEffect(() => {
    if (subView === 'LOGIN_SECURITY') {
      void fetchSessions();
    }
  }, [subView, fetchSessions]);

  const computePendingWorkCount = (u: User): number => {
    if (u.role === 'PACKER') {
      return orders.filter(
        o =>
          (o.packerId === u.id || !o.packerId) &&
          (o.status === 'PENDING_PACKING' || o.status === 'PACKING_IN_PROGRESS' || o.status === 'APPROVED')
      ).length;
    }
    if (u.role === 'BILLER') {
      return orders.filter(
        o =>
          (o.billerId === u.id || !o.billerId) &&
          (o.status === 'PACKED' || o.status === 'PENDING_BILLING')
      ).length;
    }
    if (u.role === 'DELIVERY_BOY') {
      return orders.filter(
        o =>
          o.deliveryBoyId === u.id &&
          (o.status === 'BILLED_DISPATCHED' || o.status === 'OUT_FOR_DELIVERY')
      ).length;
    }
    if (u.role === 'SALESMAN') {
      return retailers.filter(r => r.assignedSalesmanId === u.id && r.status === 'APPROVED').length;
    }
    return 0;
  };

  const filteredUsers = users.filter(u => {
    if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
    const effectiveStatus = u.isBlocked ? 'BLOCKED' : u.employmentStatus || u.status || 'ACTIVE';
    if (statusFilter !== 'ALL' && effectiveStatus !== statusFilter && u.status !== statusFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      (u.employeeId || '').toLowerCase().includes(q) ||
      (u.username || '').toLowerCase().includes(q) ||
      u.phone.toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const res = await createEmployee({
      name: createForm.name,
      fatherName: createForm.fatherName || undefined,
      role: createForm.role,
      templateKey: createForm.templateKey,
      phone: createForm.phone,
      alternatePhone: createForm.alternatePhone || undefined,
      email: createForm.email || undefined,
      address: createForm.address || undefined,
      village: createForm.village || undefined,
      tehsil: createForm.tehsil || undefined,
      district: createForm.district || undefined,
      state: createForm.state || undefined,
      pincode: createForm.pincode || undefined,
      panCard: createForm.panCard || undefined,
      aadharCard: createForm.aadharCard || undefined,
      joiningDate: createForm.joiningDate,
      designation: createForm.designation || undefined,
      department: createForm.department || undefined,
      salary: Number(createForm.salary) || 0,
      reportingManagerId: createForm.reportingManagerId || undefined,
      assignedBeat: createForm.assignedBeat || undefined,
      assignedWarehouseId: createForm.assignedWarehouseId || undefined,
      assignedBranchId: createForm.assignedBranchId || undefined,
      assignedVehicle: createForm.assignedVehicle || undefined,
      allowedLoginMethods: fromLoginPref(createForm.loginPref),
      issueResetLink: createForm.passwordMode === 'RESET_LINK',
    });
    if (!res.success) {
      setErrorMsg(res.error || 'Failed to create employee');
      return;
    }
    setShowCreateModal(false);
    const createdId = res.user?.employeeId || res.user?.username || res.user?.id || '';
    if (res.tempPassword) {
      setBanner({
        title: `नया कर्मचारी बनाया गया: ${res.user?.name} (${createdId})`,
        detail: `लॉगिन ID: ${res.user?.username || createdId} · एक-बार का अस्थायी पासवर्ड: ${res.tempPassword} (पहली लॉगिन पर पासवर्ड बदलना अनिवार्य है; यह दोबारा नहीं दिखेगा)`,
        copyText: `Employee ID: ${createdId}\nLogin ID: ${res.user?.username || createdId}\nTemp Password: ${res.tempPassword}`,
      });
    } else if (res.resetUrl) {
      setBanner({
        title: `नया कर्मचारी बनाया गया: ${res.user?.name} (${createdId})`,
        detail: `${res.smtpConfigured ? 'ईमेल द्वारा रीसेट लिंक भेजा गया।' : 'SMTP कॉन्फ़िगर नहीं है — यह सुरक्षित वन-टाइम रीसेट लिंक कॉपी कर साझा करें:'} ${res.resetUrl}`,
        copyText: `${window.location.origin}${res.resetUrl}`,
        isWarning: !res.smtpConfigured,
      });
    } else {
      setBanner({
        title: `नया कर्मचारी बनाया गया: ${res.user?.name}`,
        detail: `Employee ID: ${createdId}`,
      });
    }
  };

  const openEditProfile = (u: User) => {
    setEditUser(u);
    setEditForm({
      name: u.name,
      phone: u.phone,
      email: u.email || '',
      address: u.address || '',
      designation: u.designation || '',
      department: u.department || '',
      assignedBeat: u.assignedBeat || '',
      assignedWarehouseId: u.assignedWarehouseId || '',
      assignedBranchId: u.assignedBranchId || '',
      reportingManagerId: u.reportingManagerId || '',
      joiningDate: u.joiningDate || '',
      salary: u.salary || 0,
      salaryType: u.salaryType || 'FIXED_MONTHLY',
      bankName: u.bankName || '',
      bankAccountNumber: u.bankAccountNumber || '',
      bankIfsc: u.bankIfsc || '',
      bankBranch: u.bankBranch || '',
      upiId: u.upiId || '',
      weeklyOffDay: u.weeklyOffDay ?? 0,
      allowedPaidLeavesPerMonth: u.allowedPaidLeavesPerMonth ?? 1,
      allowedPaidLeavesPerYear: u.allowedPaidLeavesPerYear ?? 12,
      carryForwardLeaves: u.carryForwardLeaves ?? 0,
      loginPref: toLoginPref(u.allowedLoginMethods),
      reason: '',
    });
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    setErrorMsg(null);
    if (editUser.role === 'SUPER_ADMIN' && currentUser.role !== 'SUPER_ADMIN') {
      setErrorMsg('Super Admin खाते में बदलाव केवल Super Admin कर सकते हैं।');
      return;
    }
    await updateUser(editUser.id, {
      name: editForm.name,
      phone: editForm.phone,
      email: editForm.email || undefined,
      address: editForm.address || undefined,
      designation: editForm.designation || undefined,
      department: editForm.department || undefined,
      assignedBeat: editForm.assignedBeat || undefined,
      assignedWarehouseId: editForm.assignedWarehouseId || undefined,
      assignedBranchId: editForm.assignedBranchId || undefined,
      reportingManagerId: editForm.reportingManagerId || undefined,
      joiningDate: editForm.joiningDate || undefined,
      salary: Number(editForm.salary) || 0,
      salaryType: editForm.salaryType,
      bankName: editForm.bankName === '***REDACTED***' ? undefined : (editForm.bankName || undefined),
      bankAccountNumber: editForm.bankAccountNumber === '***REDACTED***' ? undefined : (editForm.bankAccountNumber || undefined),
      bankIfsc: editForm.bankIfsc === '***REDACTED***' ? undefined : (editForm.bankIfsc || undefined),
      bankBranch: editForm.bankBranch === '***REDACTED***' ? undefined : (editForm.bankBranch || undefined),
      upiId: editForm.upiId === '***REDACTED***' ? undefined : (editForm.upiId || undefined),
      weeklyOffDay: Number(editForm.weeklyOffDay) || 0,
      allowedPaidLeavesPerMonth: Number(editForm.allowedPaidLeavesPerMonth) || 1,
      allowedPaidLeavesPerYear: Number(editForm.allowedPaidLeavesPerYear) || 12,
      carryForwardLeaves: Number(editForm.carryForwardLeaves) || 0,
      allowedLoginMethods: fromLoginPref(editForm.loginPref),
    });
    setEditUser(null);
    setBanner({
      title: `${editUser.name} की प्रोफाइल अपडेट हुई`,
      detail: 'संवेदनशील बदलाव ऑडिट लॉग व एडिट हिस्ट्री में दर्ज किए गए हैं।',
    });
  };

  const handleLifecycleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lifecycleUser || !lifecycleReason.trim()) return;
    setErrorMsg(null);
    const res = await updateUserLifecycle(lifecycleUser.id, {
      action: lifecycleAction,
      reason: lifecycleReason.trim(),
      role: lifecycleAction === 'ASSIGN_ROLE' ? lifecycleNewRole : undefined,
      username: lifecycleAction === 'CHANGE_LOGIN_ID' ? lifecycleNewLoginId.trim() : undefined,
    });
    if (!res.success) {
      setErrorMsg(res.error || 'Lifecycle update failed');
      return;
    }
    setLifecycleUser(null);
    setLifecycleReason('');
    setBanner({
      title: `${lifecycleUser.name} — ${lifecycleAction} लागू किया गया`,
      detail: 'सक्रिय सत्र व लॉगिन अनुमतियां तत्काल सर्वर पर अपडेट हो गई हैं।',
    });
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUser) return;
    setErrorMsg(null);
    const res = await resetEmployeePassword(
      resetUser.id,
      resetMode,
      resetMode === 'TEMP_PASSWORD' && customTempPass.trim() ? customTempPass.trim() : undefined
    );
    if (!res.success) {
      setErrorMsg(res.error || 'Password reset failed');
      return;
    }
    setResetUser(null);
    setCustomTempPass('');
    if (res.tempPassword) {
      setBanner({
        title: `${resetUser.name} के लिए अस्थायी पासवर्ड जारी`,
        detail: `लॉगिन ID: ${res.loginId || resetUser.username || resetUser.phone} · नया वन-टाइम पासवर्ड: ${res.tempPassword} (लॉगिन पर पासवर्ड बदलना अनिवार्य)`,
        copyText: `Login ID: ${res.loginId || resetUser.username}\nTemp Password: ${res.tempPassword}`,
      });
    } else if (res.resetUrl) {
      setBanner({
        title: `${resetUser.name} के लिए रीसेट लिंक तैयार`,
        detail: `${res.smtpConfigured ? 'ईमेल पर भेजा गया।' : 'SMTP कॉन्फ़िगर नहीं है — लिंक साझा करें:'} ${res.resetUrl}`,
        copyText: `${window.location.origin}${res.resetUrl}`,
        isWarning: !res.smtpConfigured,
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Sub-View Toggle */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-700" />
            <span>सभी यूज़र्स, कर्मचारी निर्माण एवं लॉगिन सुरक्षा (User & Account Control)</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Admin, Salesman, Biller, Packer, Delivery Boy, Shopkeeper व Custom Roles — हैश्ड पासवर्ड, वन-टाइम रीसेट व सत्र नियंत्रण
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setSubView('DIRECTORY')}
            className={`px-3 py-2 rounded-xl font-bold cursor-pointer whitespace-nowrap shrink-0 ${
              subView === 'DIRECTORY' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            कर्मचारी डायरेक्टरी ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('LOGIN_SECURITY')}
            className={`px-3 py-2 rounded-xl font-bold cursor-pointer whitespace-nowrap shrink-0 ${
              subView === 'LOGIN_SECURITY' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            सक्रिय सेशन व लॉगिन सुरक्षा ({activeSessions.length})
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ नया कर्मचारी जोड़ें</span>
          </button>
        </div>
      </div>

      {/* Policy Notice */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>लॉगिन नीति:</strong> स्टाफ के लिए केवल <strong>Email OTP</strong> और <strong>Login ID + Password</strong> मान्य हैं (कर्मचारियों के लिए Mobile OTP निष्क्रिय है)। कोई भी पासवर्ड Plain Text में सेव या प्रदर्शित नहीं होता।
        </span>
        <span className="font-mono text-[11px] text-slate-500">
          SMTP: {securityPolicy?.smtpConfigured ? 'Configured' : 'Not Configured (Manual Reset Link Share)'}
        </span>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => setErrorMsg(null)} className="text-rose-700 font-bold cursor-pointer">
            बंद
          </button>
        </div>
      )}

      {banner && (
        <div
          className={`p-4 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            banner.isWarning
              ? 'bg-amber-50 border-amber-200 text-amber-950'
              : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}
        >
          <div className="space-y-0.5 min-w-0">
            <p className="font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{banner.title}</span>
            </p>
            <p className="font-mono text-[11px] break-all">{banner.detail}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {banner.copyText && (
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(banner.copyText!)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>कॉपी करें</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 font-bold cursor-pointer"
            >
              बंद
            </button>
          </div>
        </div>
      )}

      {/* VIEW 1: DIRECTORY */}
      {subView === 'DIRECTORY' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="नाम, Employee ID, Login ID, मोबाइल, ईमेल..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto text-xs">
              <select
                value={roleFilter}
                onChange={e => setRoleFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 font-semibold text-slate-800 bg-white"
              >
                <option value="ALL">सभी 8 यूज़र श्रेणियां</option>
                {ALL_USER_ROLES.map(r => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 font-semibold text-slate-800 bg-white"
              >
                <option value="ALL">सभी स्टेटस</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
                <option value="BLOCKED">Blocked</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="ON_LEAVE">On Leave</option>
                <option value="RESIGNED">Resigned / Disabled</option>
              </select>

              <span className="font-mono font-bold text-slate-600 tabular-nums">
                परिणाम: {filteredUsers.length}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase text-[11px]">
                <tr>
                  <th className="p-3">कर्मचारी / ID</th>
                  <th className="p-3">रोल व लॉगिन मेथड</th>
                  <th className="p-3">संपर्क व ईमेल</th>
                  <th className="p-3">क्षेत्र / गोदाम / ब्रांच</th>
                  <th className="p-3 text-right">लंबित कार्य</th>
                  <th className="p-3">स्थिति व अंतिम लॉगिन</th>
                  <th className="p-3 text-center">कार्रवाई (Controls)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map(u => {
                  const beatName = beats.find(b => b.id === u.assignedBeat)?.name;
                  const whName = warehouses.find(w => w.id === u.assignedWarehouseId)?.name;
                  const brName = branches.find(b => b.id === u.assignedBranchId)?.name;
                  const pendingCount = computePendingWorkCount(u);
                  const loginDisabled = Array.isArray(u.allowedLoginMethods) && u.allowedLoginMethods.length === 0;
                  const displayStatus = u.isBlocked ? 'BLOCKED' : u.employmentStatus || u.status;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="p-3">
                        <div className="flex items-center gap-2.5">
                          <SafeImage
                            src={u.avatar}
                            alt={u.name}
                            fallbackText={u.name}
                            className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                          <div>
                            <div className="font-bold text-slate-900">{u.name}</div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {u.employeeId || u.id} · ID: {u.username || u.phone}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-slate-800">{u.role}</div>
                        <div className="text-[11px] text-slate-500">
                          {u.designation || 'Staff'} · Login: {(u.allowedLoginMethods || ['PASSWORD', 'EMAIL_OTP']).join('+')}
                        </div>
                        {loginDisabled && (
                          <div className="text-[10px] font-bold text-rose-600">Login Disabled</div>
                        )}
                      </td>
                      <td className="p-3 font-mono text-[11px] text-slate-700">
                        <div>+91 {u.phone}</div>
                        <div className="font-sans text-slate-500 truncate max-w-[180px]">{u.email || '—'}</div>
                      </td>
                      <td className="p-3 text-[11px] text-slate-600">
                        <div>{beatName || u.village || '—'}</div>
                        <div className="text-slate-400">
                          {[whName, brName].filter(Boolean).join(' · ') || 'Main'}
                        </div>
                      </td>
                      <td className="p-3 text-right font-mono font-bold tabular-nums text-slate-900">
                        {pendingCount}
                      </td>
                      <td className="p-3">
                        <div className={`font-bold text-[11px] ${STATUS_LABEL_COLORS[displayStatus] || 'text-slate-700'}`}>
                          {displayStatus}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('en-IN') : 'Never logged in'}
                        </div>
                      </td>
                      <td className="p-3 text-center">
                        {u.role === 'SUPER_ADMIN' && currentUser.role !== 'SUPER_ADMIN' ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
                            <Lock className="w-3 h-3" /> Super Admin Protected
                          </span>
                        ) : (
                        <div className="flex flex-wrap items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditProfile(u)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer"
                            title="प्रोफाइल एडिट करें"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetUser(u);
                              setResetMode('TEMP_PASSWORD');
                              setCustomTempPass('');
                            }}
                            className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 cursor-pointer"
                            title="पासवर्ड रीसेट / लिंक"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setLifecycleUser(u);
                              setLifecycleAction(u.status === 'ACTIVE' && !u.isBlocked ? 'TEMP_BLOCK' : 'ACTIVATE');
                              setLifecycleNewRole(u.role);
                              setLifecycleNewLoginId(u.username || u.phone);
                              setLifecycleReason('');
                            }}
                            className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 cursor-pointer"
                            title="अकाउंट कंट्रोल (Block / Suspend / Role)"
                          >
                            {u.status === 'ACTIVE' && !u.isBlocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                          </button>
                          {onOpenPermissionsForUser && !isAdminRole(u.role) && (
                            <button
                              type="button"
                              onClick={() => onOpenPermissionsForUser(u.id)}
                              className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer"
                              title="परमिशन मैट्रिक्स खोलें"
                            >
                              <Shield className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setHistoryUser(u)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                            title="लॉगिन व एडिट हिस्ट्री देखें"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                          {!isAdminRole(u.role) && (
                            <button
                              type="button"
                              onClick={() => switchRole(u.role, u.id)}
                              className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-blue-800 text-white text-[10px] font-bold cursor-pointer whitespace-nowrap"
                              title="इस यूज़र के रूप में डेस्क प्रीव्यू करें"
                            >
                              Desk
                            </button>
                          )}
                        </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 2: LOGIN SECURITY & ACTIVE SESSIONS */}
      {subView === 'LOGIN_SECURITY' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-blue-700" />
                  <span>सक्रिय सेशंस व डिवाइस लॉग (Active Sessions — Instant Server Revocation)</span>
                </h3>
                <p className="text-xs text-slate-500">
                  किसी भी सत्र को समाप्त (Revoke) या Force Logout करते ही वह डिवाइस अगली रिक्वेस्ट पर 401 से बाहर हो जाएगा
                </p>
              </div>
              <button
                type="button"
                onClick={() => void fetchSessions()}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
              >
                सेशंस रिफ्रेश करें
              </button>
            </div>

            {activeSessions.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                कोई सक्रिय सेशन रिकॉर्ड नहीं मिला।
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                    <tr>
                      <th className="p-3">यूज़र / रोल</th>
                      <th className="p-3">डिवाइस / ब्राउज़र व IP</th>
                      <th className="p-3">सत्र प्रारंभ / समाप्ति</th>
                      <th className="p-3 text-center">कार्रवाई</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {activeSessions.map(sess => (
                      <tr key={sess.sessionId}>
                        <td className="p-3 font-sans">
                          <div className="font-bold text-slate-900">{sess.userName || sess.userId}</div>
                          <div className="text-[11px] text-slate-500">{sess.role} · {sess.loginMethod}</div>
                        </td>
                        <td className="p-3 text-[11px] text-slate-600">
                          <div>{sess.deviceInfo || 'Web Client'}</div>
                          <div className="text-slate-400">IP: {sess.ipAddress || 'Local'}</div>
                        </td>
                        <td className="p-3 text-[11px] text-slate-600">
                          <div>Start: {new Date(sess.createdAt).toLocaleString('en-IN')}</div>
                          <div className="text-slate-400">Expires: {new Date(sess.expiresAt).toLocaleString('en-IN')}</div>
                        </td>
                        <td className="p-3 text-center font-sans">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await revokeSession(sess.sessionId);
                                await fetchSessions();
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer"
                            >
                              Revoke
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await forceLogoutUser(sess.userId);
                                await fetchSessions();
                              }}
                              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-rose-700 text-white font-bold cursor-pointer flex items-center gap-1"
                            >
                              <LogOut className="w-3 h-3" />
                              <span>Force Logout</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-bold text-slate-900 text-sm">लॉगिन सुरक्षा सारांश (All Accounts)</h3>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                  <tr>
                    <th className="p-3">कर्मचारी / Login ID</th>
                    <th className="p-3">रोल</th>
                    <th className="p-3">लॉगिन मेथड</th>
                    <th className="p-3 text-right">विफल प्रयास</th>
                    <th className="p-3">अंतिम पासवर्ड बदलाव</th>
                    <th className="p-3 text-center">सुरक्षा एक्शन</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map(u => (
                    <tr key={u.id}>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{u.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">{u.username || u.phone}</div>
                      </td>
                      <td className="p-3 font-semibold text-slate-700">{u.role}</td>
                      <td className="p-3 font-mono text-[11px] text-slate-600">
                        {(u.allowedLoginMethods || ['PASSWORD', 'EMAIL_OTP']).join('+')} {u.mustChangePassword ? '· Force Change' : ''}
                      </td>
                      <td className="p-3 text-right font-mono font-bold tabular-nums text-rose-700">
                        {u.failedLoginAttempts ?? 0}
                      </td>
                      <td className="p-3 font-mono text-[11px] text-slate-500">
                        {u.passwordLastChangedAt ? new Date(u.passwordLastChangedAt).toLocaleDateString('en-IN') : 'Initial'}
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setResetUser(u);
                              setResetMode('RESET_LINK');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold cursor-pointer"
                          >
                            Reset Link
                          </button>
                          <button
                            type="button"
                            onClick={() => forceLogoutUser(u.id)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-100 hover:text-rose-700 text-slate-700 font-bold cursor-pointer"
                          >
                            Logout All
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE EMPLOYEE */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between sticky top-0 z-10">
              <div>
                <h3 className="font-bold text-sm">नया कर्मचारी बनाएं (Auto EMP-ID & Secure Onboarding)</h3>
                <p className="text-[11px] text-slate-300">
                  Mobile OTP कर्मचारियों के लिए बंद है — केवल Email OTP या Login ID + Password
                </p>
              </div>
              <button type="button" onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">पूरा नाम *</label>
                  <input
                    type="text"
                    required
                    value={createForm.name}
                    onChange={e => setCreateForm(p => ({ ...p, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">पिता का नाम (Optional)</label>
                  <input
                    type="text"
                    value={createForm.fatherName}
                    onChange={e => setCreateForm(p => ({ ...p, fatherName: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">रोल (User Role) *</label>
                  <select
                    value={createForm.role}
                    onChange={e => setCreateForm(p => ({ ...p, role: e.target.value as UserRole }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                  >
                    {ALL_USER_ROLES.filter(r => r.value !== 'RETAILER').map(r => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">मोबाइल नंबर *</label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={createForm.phone}
                    onChange={e => setCreateForm(p => ({ ...p, phone: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">वैकल्पिक मोबाइल</label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={createForm.alternatePhone}
                    onChange={e => setCreateForm(p => ({ ...p, alternatePhone: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email ID *</label>
                  <input
                    type="email"
                    required
                    value={createForm.email}
                    onChange={e => setCreateForm(p => ({ ...p, email: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">पद (Designation)</label>
                  <input
                    type="text"
                    value={createForm.designation}
                    onChange={e => setCreateForm(p => ({ ...p, designation: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">विभाग (Department)</label>
                  <input
                    type="text"
                    value={createForm.department}
                    onChange={e => setCreateForm(p => ({ ...p, department: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">मासिक वेतन (Restricted ₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={createForm.salary}
                    onChange={e => setCreateForm(p => ({ ...p, salary: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">असाइंड बीट</label>
                  <select
                    value={createForm.assignedBeat}
                    onChange={e => setCreateForm(p => ({ ...p, assignedBeat: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">None</option>
                    {beats.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">गोदाम (Warehouse)</label>
                  <select
                    value={createForm.assignedWarehouseId}
                    onChange={e => setCreateForm(p => ({ ...p, assignedWarehouseId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">Main Warehouse</option>
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ब्रांच (Branch)</label>
                  <select
                    value={createForm.assignedBranchId}
                    onChange={e => setCreateForm(p => ({ ...p, assignedBranchId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">Head Office</option>
                    {branches.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PAN Card</label>
                  <input
                    type="text"
                    value={createForm.panCard}
                    onChange={e => setCreateForm(p => ({ ...p, panCard: e.target.value.toUpperCase() }))}
                    placeholder="ABCDE1234F"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Aadhaar (Last 4 / Masked)</label>
                  <input
                    type="text"
                    value={createForm.aadharCard}
                    onChange={e => setCreateForm(p => ({ ...p, aadharCard: e.target.value }))}
                    placeholder="XXXX-XXXX-1234"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">परमिशन टेम्पलेट</label>
                  <select
                    value={createForm.templateKey}
                    onChange={e => setCreateForm(p => ({ ...p, templateKey: e.target.value as PermissionTemplateKey }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                  >
                    {ROLE_TEMPLATE_OPTIONS.map(t => (
                      <option key={t.key} value={t.key}>{t.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">लॉगिन मेथड (No Staff Mobile OTP)</label>
                  <select
                    value={createForm.loginPref}
                    onChange={e => setCreateForm(p => ({ ...p, loginPref: e.target.value as LoginPrefMode }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                  >
                    <option value="BOTH">Email OTP + Login ID/Password</option>
                    <option value="PASSWORD">Login ID + Password Only</option>
                    <option value="EMAIL_OTP">Email OTP Only</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">प्रारंभिक पासवर्ड सेटअप</label>
                  <select
                    value={createForm.passwordMode}
                    onChange={e => setCreateForm(p => ({ ...p, passwordMode: e.target.value as 'TEMP_PASSWORD' | 'RESET_LINK' }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                  >
                    <option value="TEMP_PASSWORD">Generate One-Time Temp Password</option>
                    <option value="RESET_LINK">Generate Secure Password Reset Link</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">पूरा पता / गाँव / शहर</label>
                <input
                  type="text"
                  value={createForm.address}
                  onChange={e => setCreateForm(p => ({ ...p, address: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>कर्मचारी सुरक्षित बनाएं</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT PROFILE */}
      {editUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">प्रोफाइल एडिट करें: {editUser.name}</h3>
              <button type="button" onClick={() => setEditUser(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-6 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">नाम *</label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">मोबाइल *</label>
                  <input
                    type="tel"
                    required
                    value={editForm.phone}
                    onChange={e => setEditForm(p => ({ ...p, phone: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email ID</label>
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={e => setEditForm(p => ({ ...p, email: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">लॉगिन मेथड</label>
                  <select
                    value={editForm.loginPref}
                    onChange={e => setEditForm(p => ({ ...p, loginPref: e.target.value as LoginPrefMode }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="BOTH">Email OTP + Password</option>
                    <option value="PASSWORD">Password Only</option>
                    <option value="EMAIL_OTP">Email OTP Only</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">पद (Designation)</label>
                  <input
                    type="text"
                    value={editForm.designation}
                    onChange={e => setEditForm(p => ({ ...p, designation: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">वेतन (₹)</label>
                  <input
                    type="number"
                    value={editForm.salary}
                    onChange={e => setEditForm(p => ({ ...p, salary: Number(e.target.value) }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">पता</label>
                <input
                  type="text"
                  value={editForm.address}
                  onChange={e => setEditForm(p => ({ ...p, address: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              {/* Bank & Leave Quota Section */}
              <div className="border-t border-slate-200 pt-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {editForm.bankAccountNumber === '***REDACTED***' && (
                  <div className="col-span-full text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    बैंक खाता व वेतन जानकारी आपकी अनुमति के अनुसार Redacted है।
                  </div>
                )}
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Salary Type</label>
                  <select
                    value={editForm.salaryType}
                    onChange={e => setEditForm(p => ({ ...p, salaryType: e.target.value as NonNullable<User['salaryType']> }))}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="FIXED_MONTHLY">Fixed Monthly</option>
                    <option value="DAILY_WAGE">Daily Wage</option>
                    <option value="PER_DAY_PLUS_INCENTIVE">Per Day + Incentive</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Weekly Off Day</label>
                  <select
                    value={editForm.weeklyOffDay}
                    onChange={e => setEditForm(p => ({ ...p, weeklyOffDay: Number(e.target.value) }))}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value={0}>Sunday</option>
                    <option value={1}>Monday</option>
                    <option value={2}>Tuesday</option>
                    <option value={3}>Wednesday</option>
                    <option value={4}>Thursday</option>
                    <option value={5}>Friday</option>
                    <option value={6}>Saturday</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Paid Leave (Yr / Mo)</label>
                  <div className="grid grid-cols-2 gap-1">
                    <input
                      type="number"
                      min={0}
                      value={editForm.allowedPaidLeavesPerYear}
                      onChange={e => setEditForm(p => ({ ...p, allowedPaidLeavesPerYear: Number(e.target.value) }))}
                      className="px-2 py-1.5 rounded-xl border border-slate-300 font-mono"
                    />
                    <input
                      type="number"
                      min={0}
                      value={editForm.allowedPaidLeavesPerMonth}
                      onChange={e => setEditForm(p => ({ ...p, allowedPaidLeavesPerMonth: Number(e.target.value) }))}
                      className="px-2 py-1.5 rounded-xl border border-slate-300 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bank Name</label>
                  <input
                    type="text"
                    disabled={editForm.bankName === '***REDACTED***'}
                    value={editForm.bankName}
                    onChange={e => setEditForm(p => ({ ...p, bankName: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Account Number</label>
                  <input
                    type="text"
                    disabled={editForm.bankAccountNumber === '***REDACTED***'}
                    value={editForm.bankAccountNumber}
                    onChange={e => setEditForm(p => ({ ...p, bankAccountNumber: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">IFSC / Branch / UPI</label>
                  <input
                    type="text"
                    disabled={editForm.bankIfsc === '***REDACTED***'}
                    value={editForm.bankIfsc}
                    onChange={e => setEditForm(p => ({ ...p, bankIfsc: e.target.value.toUpperCase() }))}
                    placeholder="IFSC Code"
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-mono uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">बदलाव का कारण (Audit Log Reason) *</label>
                <input
                  type="text"
                  required
                  placeholder="उदा. वेतन संशोधन / क्षेत्र बदलाव"
                  value={editForm.reason}
                  onChange={e => setEditForm(p => ({ ...p, reason: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-end gap-2">
                <button type="button" onClick={() => setEditUser(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
                  रद्द करें
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-slate-900 text-white font-bold flex items-center gap-1.5 cursor-pointer">
                  <Save className="w-4 h-4" />
                  <span>सुरक्षित अपडेट करें</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: LIFECYCLE CONTROL */}
      {lifecycleUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">अकाउंट कंट्रोल: {lifecycleUser.name}</h3>
              <button type="button" onClick={() => setLifecycleUser(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleLifecycleSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">कार्रवाई चुनें *</label>
                <select
                  value={lifecycleAction}
                  onChange={e => setLifecycleAction(e.target.value as LifecycleAction)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                >
                  <option value="ACTIVATE">Activate Account (सक्रिय करें)</option>
                  <option value="DEACTIVATE">Deactivate Account (निष्क्रिय करें)</option>
                  <option value="TEMP_BLOCK">Temporarily Block (अस्थायी ब्लॉक + सेशन रद्द)</option>
                  <option value="PERM_DISABLE">Permanently Disable (स्थायी बंद)</option>
                  <option value="SUSPEND">Suspend Employee (निलंबित करें)</option>
                  <option value="PUT_LEAVE">Put on Leave (अवकाश पर रखें)</option>
                  <option value="DISABLE_LOGIN">Disable Login Only (लॉगिन रोकें)</option>
                  <option value="ENABLE_LOGIN">Enable Login (लॉगिन चालू करें)</option>
                  <option value="ASSIGN_ROLE">Assign New Role (नया रोल दें)</option>
                  <option value="CHANGE_LOGIN_ID">Change Login ID (यूज़रनेम बदलें)</option>
                </select>
              </div>

              {lifecycleAction === 'ASSIGN_ROLE' && (
                <div className="space-y-2">
                  <label className="block font-bold text-slate-700 mb-1">नया रोल चुनें (Role Change Confirmation)</label>
                  <select
                    value={lifecycleNewRole}
                    onChange={e => setLifecycleNewRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold"
                  >
                    {ALL_USER_ROLES.filter(r => r.value !== 'RETAILER').map(r => (
                      <option key={r.value} value={r.value}>{r.label}</option>
                    ))}
                  </select>
                  <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                    पुष्टि: {lifecycleUser.name} का रोल{' '}
                    <span className="font-mono text-rose-700">{lifecycleUser.role}</span> →{' '}
                    <span className="font-mono text-emerald-700">{lifecycleNewRole}</span> किया जा रहा है। सक्रिय सत्र स्वतः अपडेट होंगे।
                  </div>
                </div>
              )}

              {(lifecycleAction === 'DEACTIVATE' || lifecycleAction === 'PERM_DISABLE' || lifecycleAction === 'SUSPEND') && (
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-medium">
                  नोट: कर्मचारी निष्क्रिय होने पर भी उनके पुराने ऑर्डर्स, कलेक्शंस, खर्च व ऑडिट इतिहास सुरक्षित रहेंगे (कोई डेटा डिलीट नहीं होगा)।
                </div>
              )}

              {lifecycleAction === 'CHANGE_LOGIN_ID' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">नया Login ID</label>
                  <input
                    type="text"
                    required
                    value={lifecycleNewLoginId}
                    onChange={e => setLifecycleNewLoginId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">अनिवार्य कारण (Mandatory Reason) *</label>
                <input
                  type="text"
                  required
                  placeholder="ऑडिट लॉग हेतु स्पष्ट कारण लिखें..."
                  value={lifecycleReason}
                  onChange={e => setLifecycleReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 flex justify-end gap-2">
                <button type="button" onClick={() => setLifecycleUser(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
                  रद्द करें
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-bold cursor-pointer">
                  {lifecycleAction === 'ASSIGN_ROLE' ? 'रोल परिवर्तन की पुष्टि करें' : 'कार्रवाई लागू करें'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: RESET PASSWORD */}
      {resetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">पासवर्ड रीसेट: {resetUser.name}</h3>
              <button type="button" onClick={() => setResetUser(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handlePasswordResetSubmit} className="p-6 space-y-4 text-xs">
              <div className="space-y-2">
                <label className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 cursor-pointer">
                  <input
                    type="radio"
                    checked={resetMode === 'TEMP_PASSWORD'}
                    onChange={() => setResetMode('TEMP_PASSWORD')}
                  />
                  <div>
                    <div className="font-bold text-slate-900">Generate One-Time Temporary Password</div>
                    <div className="text-[11px] text-slate-500">हैश्ड पासवर्ड बनेगा व अगली लॉगिन पर पासवर्ड बदलना अनिवार्य होगा</div>
                  </div>
                </label>
                <label className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 cursor-pointer">
                  <input
                    type="radio"
                    checked={resetMode === 'RESET_LINK'}
                    onChange={() => setResetMode('RESET_LINK')}
                  />
                  <div>
                    <div className="font-bold text-slate-900 flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-blue-700" />
                      <span>Generate Secure One-Time Reset Link</span>
                    </div>
                    <div className="text-[11px] text-slate-500">सिर्फ 1 बार उपयोग होने वाला सुरक्षित टोकन लिंक जनरेट होगा</div>
                  </div>
                </label>
              </div>

              {resetMode === 'TEMP_PASSWORD' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">कस्टम टेम्प पासवर्ड (खाली छोड़ें तो ऑटो बनेगा)</label>
                  <input
                    type="text"
                    value={customTempPass}
                    onChange={e => setCustomTempPass(e.target.value)}
                    placeholder="Auto-generate secure temp password"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              )}

              <div className="pt-2 border-t border-slate-200 flex justify-end gap-2">
                <button type="button" onClick={() => setResetUser(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
                  रद्द करें
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold cursor-pointer">
                  जनरेट करें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: HISTORY DRAWER */}
      {historyUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[88vh] flex flex-col">
            <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">लॉगिन व प्रोफाइल एडिट हिस्ट्री: {historyUser.name}</h3>
              <button type="button" onClick={() => setHistoryUser(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              <div>
                <h4 className="font-bold text-slate-900 mb-2">प्रोफाइल एडिट हिस्ट्री ({historyUser.editHistory?.length || 0})</h4>
                {!historyUser.editHistory || historyUser.editHistory.length === 0 ? (
                  <p className="text-slate-400">कोई प्रोफाइल एडिट रिकॉर्ड नहीं है।</p>
                ) : (
                  <div className="space-y-2">
                    {historyUser.editHistory.map(ev => (
                      <div key={ev.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="flex justify-between font-bold text-slate-800">
                          <span>{ev.editedBy || ev.changedByName || 'Admin'}</span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {new Date(ev.timestamp).toLocaleString('en-IN')}
                          </span>
                        </div>
                        {ev.reason && <div className="text-slate-600 mt-0.5">कारण: {ev.reason}</div>}
                        <div className="mt-1 font-mono text-[11px]">
                          {ev.field}: <span className="text-rose-600">{String(ev.oldValue ?? '—')}</span> →{' '}
                          <span className="text-emerald-700">{String(ev.newValue ?? '—')}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-bold text-slate-900 mb-2">लॉगिन रिकॉर्ड्स ({historyUser.loginHistory?.length || 0})</h4>
                {!historyUser.loginHistory || historyUser.loginHistory.length === 0 ? (
                  <p className="text-slate-400">कोई लॉगिन इतिहास उपलब्ध नहीं है।</p>
                ) : (
                  <div className="space-y-1.5 font-mono text-[11px]">
                    {historyUser.loginHistory.map((rec, idx) => (
                      <div key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex justify-between gap-2">
                        <span>
                          {rec.method} · {rec.device || 'Web'} {rec.ip ? `· IP: ${rec.ip}` : ''}
                        </span>
                        <span className="text-slate-500">{new Date(rec.timestamp).toLocaleString('en-IN')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
