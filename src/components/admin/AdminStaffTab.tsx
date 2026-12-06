import React, { useState } from 'react';
import {
  Users,
  Plus,
  Edit,
  Trash2,
  Search,
  X,
  Save,
  AlertTriangle,
  CheckCircle2,
  Copy,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { User, UserRole } from '../../types';
import { SafeImage } from '../common/SafeImage';

export const AdminStaffTab: React.FC = () => {
  const { currentUser, users, beats, createEmployee, updateUser, deleteUser } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deleteTargetUser, setDeleteTargetUser] = useState<User | null>(null);
  const [createdCreds, setCreatedCreds] = useState<{ name: string; username: string; tempPassword: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Form State (no hardcoded default plaintext password)
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    role: 'SALESMAN' as UserRole,
    password: '',
    assignedBeat: beats[0]?.id || 'BEAT-MON',
    assignedVehicle: 'Loading Auto MP-20-EA-4122',
    status: 'ACTIVE' as 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE',
    salary: 15000,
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
  });

  const openAddModal = () => {
    setFormError(null);
    setFormData({
      name: '',
      phone: '',
      role: 'SALESMAN',
      password: '',
      assignedBeat: beats[0]?.id || 'BEAT-MON',
      assignedVehicle: 'Loading Auto MP-20-EA-4122',
      status: 'ACTIVE',
      salary: 15000,
      salaryType: 'FIXED_MONTHLY',
      bankName: '',
      bankAccountNumber: '',
      bankIfsc: '',
      bankBranch: '',
      upiId: '',
      weeklyOffDay: 0,
      allowedPaidLeavesPerMonth: 1,
      allowedPaidLeavesPerYear: 12,
      carryForwardLeaves: 0,
    });
    setShowAddModal(true);
  };

  const openEditModal = (u: User) => {
    setFormError(null);
    setEditingUser(u);
    setFormData({
      name: u.name,
      phone: u.phone,
      role: u.role,
      password: '',
      assignedBeat: u.assignedBeat || beats[0]?.id || '',
      assignedVehicle: u.assignedVehicle || '',
      status: u.status || 'ACTIVE',
      salary: u.salary ?? 0,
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
    });
  };

  const handleSaveNew = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const res = await createEmployee({
      name: formData.name.trim(),
      phone: formData.phone.trim(),
      role: formData.role,
      ...(formData.password.trim() ? { password: formData.password.trim() } : {}),
      assignedBeat: formData.role === 'SALESMAN' ? formData.assignedBeat : undefined,
      assignedVehicle: formData.role === 'DELIVERY_BOY' ? formData.assignedVehicle : undefined,
      status: formData.status,
      salary: Number(formData.salary) || 0,
      salaryType: formData.salaryType,
      bankName: formData.bankName.trim() || undefined,
      bankAccountNumber: formData.bankAccountNumber.trim() || undefined,
      bankIfsc: formData.bankIfsc.trim().toUpperCase() || undefined,
      bankBranch: formData.bankBranch.trim() || undefined,
      upiId: formData.upiId.trim() || undefined,
      weeklyOffDay: Number(formData.weeklyOffDay) || 0,
      allowedPaidLeavesPerMonth: Number(formData.allowedPaidLeavesPerMonth) || 1,
      allowedPaidLeavesPerYear: Number(formData.allowedPaidLeavesPerYear) || 12,
      carryForwardLeaves: Number(formData.carryForwardLeaves) || 0,
    });
    if (!res.success) {
      setFormError(res.error || 'स्टाफ जोड़ने में त्रुटि हुई');
      return;
    }
    if (res.tempPassword) {
      setCreatedCreds({
        name: formData.name.trim(),
        username: res.user?.username || formData.phone.trim(),
        tempPassword: res.tempPassword,
      });
    }
    setShowAddModal(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (editingUser.role === 'SUPER_ADMIN' && currentUser.role !== 'SUPER_ADMIN') {
      setFormError('Super Admin प्रोफाइल में बदलाव केवल Super Admin द्वारा ही संभव है।');
      return;
    }

    await updateUser(editingUser.id, {
      name: formData.name.trim(),
      phone: formData.phone.trim(),
      role: formData.role,
      ...(formData.password.trim() ? { password: formData.password.trim() } : {}),
      assignedBeat: formData.role === 'SALESMAN' ? formData.assignedBeat : undefined,
      assignedVehicle: formData.role === 'DELIVERY_BOY' ? formData.assignedVehicle : undefined,
      status: formData.status,
      salary: Number(formData.salary) || 0,
      salaryType: formData.salaryType,
      bankName: formData.bankName === '***REDACTED***' ? undefined : (formData.bankName.trim() || undefined),
      bankAccountNumber:
        formData.bankAccountNumber === '***REDACTED***' ? undefined : (formData.bankAccountNumber.trim() || undefined),
      bankIfsc:
        formData.bankIfsc === '***REDACTED***' ? undefined : (formData.bankIfsc.trim().toUpperCase() || undefined),
      bankBranch: formData.bankBranch === '***REDACTED***' ? undefined : (formData.bankBranch.trim() || undefined),
      upiId: formData.upiId === '***REDACTED***' ? undefined : (formData.upiId.trim() || undefined),
      weeklyOffDay: Number(formData.weeklyOffDay) || 0,
      allowedPaidLeavesPerMonth: Number(formData.allowedPaidLeavesPerMonth) || 1,
      allowedPaidLeavesPerYear: Number(formData.allowedPaidLeavesPerYear) || 12,
      carryForwardLeaves: Number(formData.carryForwardLeaves) || 0,
    });
    setEditingUser(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetUser) return;
    await deleteUser(deleteTargetUser.id);
    setDeleteTargetUser(null);
  };

  const staffMembers = users.filter(u => u.role !== 'RETAILER');
  const filteredStaff = staffMembers.filter(u => {
    const q = searchQuery.toLowerCase();
    const matchQuery = u.name.toLowerCase().includes(q) || u.phone.includes(q);
    const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
    return matchQuery && matchRole;
  });

  const getRoleLabel = (role: UserRole) => {
    switch (role) {
      case 'SUPER_ADMIN':
        return <span className="font-bold text-rose-800 text-[11px]">सुपर एडमिन (मालिक)</span>;
      case 'ADMIN':
        return <span className="font-bold text-rose-700 text-[11px]">एडमिन</span>;
      case 'BILLER':
        return <span className="font-bold text-amber-800 text-[11px]">बिलर / ऑफिस</span>;
      case 'SALESMAN':
        return <span className="font-bold text-indigo-800 text-[11px]">फील्ड सेल्समैन</span>;
      case 'DELIVERY_BOY':
        return <span className="font-bold text-emerald-800 text-[11px]">डिलीवरी बॉय</span>;
      case 'PACKER':
        return <span className="font-bold text-purple-800 text-[11px]">वेयरहाउस पैकर</span>;
      default:
        return <span className="font-bold text-slate-700 text-[11px]">{role}</span>;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600" />
            <span>स्टाफ व फील्ड टीम प्रबंधन (Staff & User Management)</span>
          </h3>
          <p className="text-xs text-slate-500">
            सेल्समैन, बिलर, पैकर, डिलीवरी बॉय जोड़ें, अस्थायी पासवर्ड बनाएं व बीट/वाहन आवंटन बदलें
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>नया स्टाफ सदस्य जोड़ें</span>
        </button>
      </div>

      {createdCreds && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              <strong>{createdCreds.name}</strong> जोड़े गए · लॉगिन ID:{' '}
              <strong className="font-mono">{createdCreds.username}</strong> · वन-टाइम अस्थायी पासवर्ड:{' '}
              <strong className="font-mono">{createdCreds.tempPassword}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                navigator.clipboard?.writeText(
                  `लॉगिन ID: ${createdCreds.username}, अस्थायी पासवर्ड: ${createdCreds.tempPassword}`
                )
              }
              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" /> कॉपी
            </button>
            <button
              type="button"
              onClick={() => setCreatedCreds(null)}
              className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-slate-700 font-bold cursor-pointer"
            >
              बंद
            </button>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="नाम, फोन खोजें..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">सभी रोल्स (All Staff)</option>
            <option value="SALESMAN">सेल्समैन (Salesman)</option>
            <option value="BILLER">बिलर (Biller)</option>
            <option value="PACKER">पैकर (Packer)</option>
            <option value="DELIVERY_BOY">डिलीवरी बॉय (Delivery Boy)</option>
            <option value="ADMIN">एडमिन (Admin)</option>
            <option value="CUSTOM_EMPLOYEE">कस्टम कर्मचारी</option>
          </select>
          <span className="text-xs font-mono font-bold text-slate-500 ml-2 tabular-nums">
            कुल: {filteredStaff.length} सदस्य
          </span>
        </div>
      </div>

      {/* Mobile Staff Cards (< md) */}
      <div className="md:hidden space-y-2.5">
        {filteredStaff.map(u => {
          const beat = beats.find(b => b.id === u.assignedBeat);
          return (
            <div key={u.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <SafeImage
                    src={u.avatar}
                    alt={u.name}
                    fallbackText={u.name}
                    className="w-9 h-9 rounded-full object-cover ring-1 ring-slate-300 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{u.name}</div>
                    <div className="text-[11px] text-slate-500">{getRoleLabel(u.role)}</div>
                  </div>
                </div>
                <span className={`text-[11px] font-bold shrink-0 ${u.status === 'ACTIVE' ? 'text-emerald-700' : 'text-slate-500'}`}>
                  {u.status}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                <a href={`tel:${u.phone}`} className="font-mono font-semibold text-indigo-700">+91 {u.phone}</a>
                <span className="font-mono">ID: {u.username || u.phone}</span>
              </div>

              {(u.role === 'SALESMAN' || u.role === 'DELIVERY_BOY') && (
                <div className="text-[11px] text-slate-600">
                  {u.role === 'SALESMAN'
                    ? beat ? `${beat.name} (${beat.dayOfWeek})` : u.assignedBeat || '-'
                    : u.assignedVehicle || 'Loading Auto'}
                </div>
              )}

              {!(u.role === 'SUPER_ADMIN' && currentUser.role !== 'SUPER_ADMIN') && (
                <div className="flex items-center justify-end gap-2 pt-1.5 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => openEditModal(u)}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5" /> एडिट
                  </button>
                  {u.role !== 'SUPER_ADMIN' && (
                    <button
                      type="button"
                      onClick={() => setDeleteTargetUser(u)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> हटाएं
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Staff Table */}
      <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
            <tr>
              <th className="p-3">कर्मचारी नाम व फोटो</th>
              <th className="p-3">रोल (Role)</th>
              <th className="p-3">मोबाइल नंबर (Login Phone)</th>
              <th className="p-3">लॉगिन ID व सुरक्षा</th>
              <th className="p-3">असाइंड बीट / वाहन</th>
              <th className="p-3 text-center">स्थिति</th>
              <th className="p-3 text-center">कार्रवाई (Actions)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredStaff.map(u => {
              const beat = beats.find(b => b.id === u.assignedBeat);
              return (
                <tr key={u.id} className="hover:bg-slate-50/80 transition">
                  <td className="p-3">
                    <div className="flex items-center gap-2.5">
                      <SafeImage
                        src={u.avatar}
                        alt={u.name}
                        fallbackText={u.name}
                        className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-300 shrink-0"
                      />
                      <span className="font-bold text-slate-900">{u.name}</span>
                    </div>
                  </td>
                  <td className="p-3">{getRoleLabel(u.role)}</td>
                  <td className="p-3 font-mono text-slate-700 font-semibold">+91 {u.phone}</td>
                  <td className="p-3 font-mono text-slate-500">{u.username || u.phone} · ********</td>
                  <td className="p-3 text-slate-600">
                    {u.role === 'SALESMAN' && (
                      <div>{beat ? `${beat.name} (${beat.dayOfWeek})` : u.assignedBeat || '-'}</div>
                    )}
                    {u.role === 'DELIVERY_BOY' && <div>{u.assignedVehicle || 'Loading Auto'}</div>}
                    {u.role === 'BILLER' && <div className="text-slate-400">Head Office ERP</div>}
                    {(u.role === 'ADMIN' || u.role === 'SUPER_ADMIN') && (
                      <div className="text-slate-400">Owner / Admin Access</div>
                    )}
                  </td>
                  <td className="p-3 text-center">
                    <span
                      className={`text-[11px] font-bold ${
                        u.status === 'ACTIVE' ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {u.status}
                    </span>
                  </td>
                  <td className="p-3 text-center">
                    {u.role === 'SUPER_ADMIN' && currentUser.role !== 'SUPER_ADMIN' ? (
                      <span className="text-[11px] font-bold text-slate-500">Super Admin Protected</span>
                    ) : (
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 transition cursor-pointer"
                          title="एडिट करें"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        {u.role !== 'SUPER_ADMIN' && (
                          <button
                            type="button"
                            onClick={() => setDeleteTargetUser(u)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                            title="हटाएं"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {/* MODAL 1: ADD STAFF */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-sm">नया स्टाफ सदस्य जोड़ें (Add Staff Member)</h3>
              </div>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNew} className="p-6 space-y-4 text-xs">
              {formError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold">
                  {formError}
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">कर्मचारी का नाम *</label>
                <input
                  type="text"
                  required
                  placeholder="उदा. अमित शर्मा"
                  value={formData.name}
                  onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-900 focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">मोबाइल नंबर (लॉगिन फोन) *</label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    placeholder="9876543210"
                    value={formData.phone}
                    onChange={e => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    अस्थायी पासवर्ड (वैकल्पिक — खाली छोड़ने पर स्वतः बनेगा)
                  </label>
                  <input
                    type="password"
                    placeholder="खाली छोड़ें या नया लिखें"
                    value={formData.password}
                    onChange={e => setFormData(prev => ({ ...prev, password: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">रोल (Staff Role) *</label>
                  <select
                    value={formData.role}
                    onChange={e => setFormData(prev => ({ ...prev, role: e.target.value as UserRole }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="SALESMAN">SALESMAN (फील्ड सेल्समैन)</option>
                    <option value="BILLER">BILLER (बिलर / डिस्पैच)</option>
                    <option value="PACKER">PACKER (वेयरहाउस / माल पैकर)</option>
                    <option value="DELIVERY_BOY">DELIVERY_BOY (डिलीवरी बॉय)</option>
                    <option value="ADMIN">ADMIN (सीमित / ऑपरेशन एडमिन)</option>
                    <option value="CUSTOM_EMPLOYEE">CUSTOM_EMPLOYEE (कस्टम)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">स्थिति (Status)</label>
                  <select
                    value={formData.status}
                    onChange={e => setFormData(prev => ({ ...prev, status: e.target.value as 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE' }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="ACTIVE">ACTIVE (सक्रिय)</option>
                    <option value="INACTIVE">INACTIVE (निष्क्रिय)</option>
                  </select>
                </div>
              </div>

              {formData.role === 'SALESMAN' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">असाइंड बीट (Assigned Beat)</label>
                  <select
                    value={formData.assignedBeat}
                    onChange={e => setFormData(prev => ({ ...prev, assignedBeat: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-indigo-500"
                  >
                    {beats.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.dayOfWeek})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {formData.role === 'DELIVERY_BOY' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">वाहन नंबर (Vehicle Number)</label>
                  <input
                    type="text"
                    placeholder="उदा. Loading Auto MP-20-EA-4122"
                    value={formData.assignedVehicle}
                    onChange={e => setFormData(prev => ({ ...prev, assignedVehicle: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              )}

              <div className="border-t border-slate-200 pt-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">वेतन प्रकार (Salary Type)</label>
                  <select
                    value={formData.salaryType}
                    onChange={e => setFormData(p => ({ ...p, salaryType: e.target.value as NonNullable<User['salaryType']> }))}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="FIXED_MONTHLY">Fixed Monthly</option>
                    <option value="DAILY_WAGE">Daily Wage</option>
                    <option value="PER_DAY_PLUS_INCENTIVE">Per Day + Incentive</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">वेतन (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.salary}
                    onChange={e => setFormData(p => ({ ...p, salary: Number(e.target.value) }))}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Weekly Off Day</label>
                  <select
                    value={formData.weeklyOffDay}
                    onChange={e => setFormData(p => ({ ...p, weeklyOffDay: Number(e.target.value) }))}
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
                  <label className="block font-bold text-slate-700 mb-1">Bank Name</label>
                  <input
                    type="text"
                    value={formData.bankName}
                    onChange={e => setFormData(p => ({ ...p, bankName: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Account Number</label>
                  <input
                    type="text"
                    value={formData.bankAccountNumber}
                    onChange={e => setFormData(p => ({ ...p, bankAccountNumber: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">IFSC / UPI</label>
                  <input
                    type="text"
                    placeholder="IFSC Code"
                    value={formData.bankIfsc}
                    onChange={e => setFormData(p => ({ ...p, bankIfsc: e.target.value.toUpperCase() }))}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-mono uppercase"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>स्टाफ सुरक्षित करें</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: EDIT STAFF */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <Edit className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-sm">स्टाफ विवरण संपादित करें (Edit Staff)</h3>
              </div>
              <button type="button" onClick={() => setEditingUser(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">कर्मचारी का नाम *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={e => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-900 focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">मोबाइल नंबर *</label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={formData.phone}
                    onChange={e => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    नया पासवर्ड (खाली छोड़ें यदि न बदलना हो)
                  </label>
                  <input
                    type="password"
                    placeholder="वैकल्पिक"
                    value={formData.password}
                    onChange={e => setFormData(prev => ({ ...prev, password: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">रोल</label>
                  <select
                    value={formData.role}
                    onChange={e => setFormData(prev => ({ ...prev, role: e.target.value as UserRole }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="SALESMAN">SALESMAN</option>
                    <option value="BILLER">BILLER</option>
                    <option value="PACKER">PACKER</option>
                    <option value="DELIVERY_BOY">DELIVERY_BOY</option>
                    <option value="ADMIN">ADMIN</option>
                    <option value="CUSTOM_EMPLOYEE">CUSTOM_EMPLOYEE</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">स्थिति</label>
                  <select
                    value={formData.status}
                    onChange={e => setFormData(prev => ({ ...prev, status: e.target.value as 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE' }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                    <option value="ON_LEAVE">ON_LEAVE</option>
                  </select>
                </div>
              </div>

              {formData.role === 'SALESMAN' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">असाइंड बीट</label>
                  <select
                    value={formData.assignedBeat}
                    onChange={e => setFormData(prev => ({ ...prev, assignedBeat: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-amber-500"
                  >
                    {beats.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.dayOfWeek})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {formData.role === 'DELIVERY_BOY' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">वाहन नंबर</label>
                  <input
                    type="text"
                    value={formData.assignedVehicle}
                    onChange={e => setFormData(prev => ({ ...prev, assignedVehicle: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              )}

              <div className="border-t border-slate-200 pt-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {formData.bankAccountNumber === '***REDACTED***' && (
                  <div className="col-span-full text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    बैंक विवरण आपकी वर्तमान अनुमति के कारण सुरक्षित (Redacted) हैं।
                  </div>
                )}
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Salary Type</label>
                  <select
                    value={formData.salaryType}
                    onChange={e => setFormData(p => ({ ...p, salaryType: e.target.value as NonNullable<User['salaryType']> }))}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="FIXED_MONTHLY">Fixed Monthly</option>
                    <option value="DAILY_WAGE">Daily Wage</option>
                    <option value="PER_DAY_PLUS_INCENTIVE">Per Day + Incentive</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">वेतन (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={formData.salary}
                    onChange={e => setFormData(p => ({ ...p, salary: Number(e.target.value) }))}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Weekly Off / Paid Leave Yr</label>
                  <div className="grid grid-cols-2 gap-1">
                    <select
                      value={formData.weeklyOffDay}
                      onChange={e => setFormData(p => ({ ...p, weeklyOffDay: Number(e.target.value) }))}
                      className="px-1.5 py-1.5 rounded-xl border border-slate-300 bg-white"
                    >
                      <option value={0}>Sun</option>
                      <option value={1}>Mon</option>
                      <option value={2}>Tue</option>
                      <option value={3}>Wed</option>
                      <option value={4}>Thu</option>
                      <option value={5}>Fri</option>
                      <option value={6}>Sat</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      title="Allowed Paid Leaves / Year"
                      value={formData.allowedPaidLeavesPerYear}
                      onChange={e => setFormData(p => ({ ...p, allowedPaidLeavesPerYear: Number(e.target.value) }))}
                      className="px-2 py-1.5 rounded-xl border border-slate-300 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bank Name</label>
                  <input
                    type="text"
                    disabled={formData.bankName === '***REDACTED***'}
                    value={formData.bankName}
                    onChange={e => setFormData(p => ({ ...p, bankName: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Account No</label>
                  <input
                    type="text"
                    disabled={formData.bankAccountNumber === '***REDACTED***'}
                    value={formData.bankAccountNumber}
                    onChange={e => setFormData(p => ({ ...p, bankAccountNumber: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">IFSC / UPI</label>
                  <input
                    type="text"
                    disabled={formData.bankIfsc === '***REDACTED***'}
                    value={formData.bankIfsc}
                    onChange={e => setFormData(p => ({ ...p, bankIfsc: e.target.value.toUpperCase() }))}
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 font-mono uppercase"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>अपडेट सुरक्षित करें</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: DELETE CONFIRMATION */}
      {deleteTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-bold text-base text-slate-900">स्टाफ सदस्य हटाने की पुष्टि</h3>
            </div>
            <p className="text-xs text-slate-600">
              क्या आप सचमुच <strong>"{deleteTargetUser.name}"</strong> ({deleteTargetUser.role}) को हटाना चाहते हैं?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTargetUser(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs cursor-pointer"
              >
                हाँ, हटाएं
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
