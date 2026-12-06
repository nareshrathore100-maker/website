import React, { useState } from 'react';
import {
  Users,
  Store,
  Briefcase,
  FileText,
  Truck,
  Package,
  Edit,
  Lock,
  Unlock,
  Key,
  Search,
  CheckCircle2,
  X,
  Eye,
  Copy,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { User, Retailer, UserRole } from '../../types';
import { SafeImage } from '../common/SafeImage';

interface AdminMasterRolesTabProps {
  onSimulateRole: (role: UserRole) => void;
}

export const AdminMasterRolesTab: React.FC<AdminMasterRolesTabProps> = ({
  onSimulateRole,
}) => {
  const {
    users,
    retailers,
    beats,
    updateRetailer,
    toggleRetailerBlock,
    updateUser,
    resetEmployeePassword,
    resetRetailerPassword,
  } = useApp();

  const [activeRoleCategory, setActiveRoleCategory] = useState<
    'RETAILER' | 'SALESMAN' | 'BILLER' | 'DELIVERY_BOY' | 'PACKER'
  >('RETAILER');

  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editingRetailer, setEditingRetailer] = useState<Retailer | null>(null);
  const [resetResultBanner, setResetResultBanner] = useState<{
    label: string;
    loginId: string;
    tempPassword: string;
  } | null>(null);

  // User form state (no plaintext default password)
  const [userFormData, setUserFormData] = useState({
    name: '',
    phone: '',
    username: '',
    newPassword: '',
    role: 'SALESMAN' as UserRole,
    assignedBeat: beats[0]?.id || 'beat-1',
    assignedVehicle: 'Tata Ace (DL-1LM-4081)',
    status: 'ACTIVE' as 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE',
  });

  // Retailer edit form state (no plaintext password stored or prefilled)
  const [retailerFormData, setRetailerFormData] = useState<Partial<Retailer>>({});

  // Filtered users by current role category
  const roleUsers = users.filter(u => u.role === activeRoleCategory);

  const openEditUserModal = (u: User) => {
    setEditingUser(u);
    setUserFormData({
      name: u.name,
      phone: u.phone,
      username: u.username || u.phone,
      newPassword: '',
      role: u.role,
      assignedBeat: u.assignedBeat || beats[0]?.id || 'beat-1',
      assignedVehicle: u.assignedVehicle || 'Tata Ace (DL-1LM-4081)',
      status: u.status,
    });
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    await updateUser(editingUser.id, {
      name: userFormData.name.trim(),
      phone: userFormData.phone.trim(),
      username: userFormData.username.trim(),
      ...(userFormData.newPassword.trim() ? { password: userFormData.newPassword.trim() } : {}),
      assignedBeat: userFormData.role === 'SALESMAN' ? userFormData.assignedBeat : undefined,
      assignedVehicle: userFormData.role === 'DELIVERY_BOY' ? userFormData.assignedVehicle : undefined,
      status: userFormData.status,
    });
    setEditingUser(null);
  };

  const openEditRetailerModal = (r: Retailer) => {
    setEditingRetailer(r);
    setRetailerFormData({ ...r });
  };

  const handleSaveRetailer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRetailer) return;
    await updateRetailer(editingRetailer.id, retailerFormData);
    setEditingRetailer(null);
  };

  // Server-enforced one-time Temp Password Reset
  const handleQuickPasswordReset = async (u: User) => {
    const res = await resetEmployeePassword(u.id, 'TEMP_PASSWORD');
    if (res.success && res.tempPassword) {
      setResetResultBanner({
        label: `${u.name} (${u.role})`,
        loginId: res.loginId || u.username || u.phone,
        tempPassword: res.tempPassword,
      });
    }
  };

  const handleRetailerPasswordReset = async (r: Retailer) => {
    const res = await resetRetailerPassword(r.id);
    if (res?.tempPassword) {
      setResetResultBanner({
        label: `${r.shopName} (${r.ownerName})`,
        loginId: res.loginId || r.phone,
        tempPassword: res.tempPassword,
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-900 rounded-2xl p-5 text-white border border-slate-800 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-indigo-300 tracking-wide mb-1">
              सभी रोल्स का पूर्ण नियंत्रण (Full Master Control Over All 5 Roles)
            </div>
            <h2 className="text-lg font-black tracking-tight">
              दुकानदार, सेल्समैन, बिलर, डिलीवरी व पैकर - सबका एडमिन एक्सेस
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              प्रत्येक रोल का अलग-अलग डेस्क कंट्रोल, वन-टाइम पासवर्ड रीसेट, प्रोफाइल एडिट व डायरेक्ट डेस्क प्रीव्यू एक्सेस
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSimulateRole(activeRoleCategory)}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-xs transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-4 h-4" />
              <span>
                {activeRoleCategory === 'RETAILER'
                  ? 'दुकानदार पोर्टल खोलें'
                  : activeRoleCategory === 'SALESMAN'
                  ? 'सेल्समैन डेस्क खोलें'
                  : activeRoleCategory === 'BILLER'
                  ? 'बिलर डेस्क खोलें'
                  : activeRoleCategory === 'DELIVERY_BOY'
                  ? 'डिलीवरी डेस्क खोलें'
                  : 'पैकर डेस्क खोलें'}
              </span>
            </button>
          </div>
        </div>

        {/* 5 Master Role Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-5 pt-4 border-t border-slate-800 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveRoleCategory('RETAILER')}
            className={`p-2.5 rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
              activeRoleCategory === 'RETAILER'
                ? 'bg-amber-400 text-slate-950 shadow-xs'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>दुकानदार ({retailers.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveRoleCategory('SALESMAN')}
            className={`p-2.5 rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
              activeRoleCategory === 'SALESMAN'
                ? 'bg-amber-400 text-slate-950 shadow-xs'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>सेल्समैन ({users.filter(u => u.role === 'SALESMAN').length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveRoleCategory('BILLER')}
            className={`p-2.5 rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
              activeRoleCategory === 'BILLER'
                ? 'bg-amber-400 text-slate-950 shadow-xs'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>बिलर ({users.filter(u => u.role === 'BILLER').length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveRoleCategory('DELIVERY_BOY')}
            className={`p-2.5 rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
              activeRoleCategory === 'DELIVERY_BOY'
                ? 'bg-amber-400 text-slate-950 shadow-xs'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Truck className="w-4 h-4" />
            <span>डिलीवरी ({users.filter(u => u.role === 'DELIVERY_BOY').length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveRoleCategory('PACKER')}
            className={`p-2.5 rounded-xl transition flex flex-col items-center justify-center gap-1 cursor-pointer ${
              activeRoleCategory === 'PACKER'
                ? 'bg-amber-400 text-slate-950 shadow-xs'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>पैकर ({users.filter(u => u.role === 'PACKER').length})</span>
          </button>
        </div>
      </div>

      {resetResultBanner && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              <strong>{resetResultBanner.label}</strong> का नया अस्थायी पासवर्ड (केवल एक बार दिख रहा है): ID{' '}
              <strong className="font-mono">{resetResultBanner.loginId}</strong> · Temp Pass:{' '}
              <strong className="font-mono">{resetResultBanner.tempPassword}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(
                  `लॉगिन ID: ${resetResultBanner.loginId}, अस्थायी पासवर्ड: ${resetResultBanner.tempPassword}`
                );
              }}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" /> कॉपी
            </button>
            <button
              type="button"
              onClick={() => setResetResultBanner(null)}
              className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-slate-700 font-bold cursor-pointer"
            >
              बंद
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ROLE 1: RETAILER MASTER CONTROL                                           */}
      {/* ========================================================================= */}
      {activeRoleCategory === 'RETAILER' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Store className="w-4 h-4 text-teal-600" />
                <span>दुकानदार मास्टर कंट्रोल ({retailers.length} दुकानें)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                दुकानदार का नाम, फोन, अस्थायी पासवर्ड रीसेट, बीट, क्रेडिट सीमा, जीएसटी संशोधित करें या ब्लॉक/अनब्लॉक करें
              </p>
            </div>

            <div className="relative min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="दुकान / मालिक / फोन खोजें..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                  <th className="py-3 px-3">दुकान व मालिक</th>
                  <th className="py-3 px-3">लॉगिन ID व सुरक्षा</th>
                  <th className="py-3 px-3">बीट / रूट</th>
                  <th className="py-3 px-3 text-right">क्रेडिट सीमा व उधारी</th>
                  <th className="py-3 px-3 text-center">स्थिति</th>
                  <th className="py-3 px-3 text-center">एडमिन कंट्रोल</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {retailers
                  .filter(r => {
                    const q = searchQuery.toLowerCase();
                    return (
                      r.shopName.toLowerCase().includes(q) ||
                      r.ownerName.toLowerCase().includes(q) ||
                      r.phone.includes(q) ||
                      r.village.toLowerCase().includes(q)
                    );
                  })
                  .map(r => {
                    const beat = beats.find(b => b.id === r.beatId);
                    return (
                      <tr key={r.id} className="hover:bg-slate-50 transition">
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{r.shopName}</div>
                          <div className="text-[11px] text-slate-500">
                            {r.ownerName} · {r.village}
                          </div>
                          {r.gstNumber && (
                            <span className="text-[10px] text-slate-400 font-mono">
                              GST: {r.gstNumber}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-700 font-mono">
                          <div className="font-bold text-slate-900">ID: {r.phone}</div>
                          <div className="text-[11px] text-slate-500">
                            Pass: ******** (Hashed)
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-600">
                          <span className="font-semibold text-slate-800">
                            {beat?.name.split(':')[0] || 'बीट'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          <div className="text-slate-700">सीमा: ₹{(r.creditLimit ?? 0).toLocaleString('en-IN')}</div>
                          <div className="font-bold text-rose-700">
                            उधारी: ₹{r.currentDue.toLocaleString('en-IN')}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`text-[11px] font-bold ${
                              r.status === 'APPROVED'
                                ? 'text-emerald-700'
                                : r.status === 'BLOCKED'
                                ? 'text-rose-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditRetailerModal(r)}
                              className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition cursor-pointer"
                              title="दुकानदार विवरण एडिट करें"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRetailerPasswordReset(r)}
                              className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 transition cursor-pointer"
                              title="नया अस्थायी पासवर्ड बनाएं"
                            >
                              <Key className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleRetailerBlock(r.id)}
                              className={`p-1.5 rounded-lg border transition cursor-pointer ${
                                r.status === 'BLOCKED'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                              }`}
                              title={r.status === 'BLOCKED' ? 'अनब्लॉक करें' : 'अकाउंट ब्लॉक करें'}
                            >
                              {r.status === 'BLOCKED' ? (
                                <Unlock className="w-3.5 h-3.5" />
                              ) : (
                                <Lock className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onSimulateRole('RETAILER')}
                              className="px-2 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold border border-teal-200 text-[10px] transition cursor-pointer whitespace-nowrap"
                              title="दुकानदार पोर्टल खोलें"
                            >
                              पोर्टल देखें
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ROLES 2-5: SALESMAN / BILLER / DELIVERY / PACKER STAFF MASTER             */}
      {/* ========================================================================= */}
      {activeRoleCategory !== 'RETAILER' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-600" />
                <span>
                  {activeRoleCategory === 'SALESMAN'
                    ? 'सेल्समैन टीम कंट्रोल'
                    : activeRoleCategory === 'BILLER'
                    ? 'बिलर व अकाउंट्स कंट्रोल'
                    : activeRoleCategory === 'DELIVERY_BOY'
                    ? 'डिलीवरी व टेम्पो ड्राइवर कंट्रोल'
                    : 'वेयरहाउस माल पैकर कंट्रोल'}
                  {' · '}
                  <span className="font-mono text-slate-600">{roleUsers.length} सदस्य</span>
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                यूज़र आईडी, वन-टाइम पासवर्ड रीसेट, फोन नंबर, असाइन बीट/गाड़ी व स्टेटस को पूर्ण रूप से बदलें
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSimulateRole(activeRoleCategory)}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5 text-amber-400" />
                <span>लाइव डेस्क टेस्ट करें</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {roleUsers.map(u => (
              <div
                key={u.id}
                className="p-4 rounded-xl border border-slate-200 hover:border-slate-300 bg-slate-50/50 space-y-3 transition"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <SafeImage
                      src={u.avatar}
                      alt={u.name}
                      fallbackText={u.name}
                      className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                    />
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{u.name}</h4>
                      <p className="text-xs text-slate-500 font-mono">+91 {u.phone}</p>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold ${
                      u.status === 'ACTIVE' ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {u.status}
                  </span>
                </div>

                {/* Login Credentials Box */}
                <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs font-mono space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">लॉगिन यूज़र आईडी:</span>
                    <strong className="text-indigo-700">{u.username || u.phone}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">पासवर्ड सुरक्षा:</span>
                    <span className="text-slate-700">******** (Hashed)</span>
                  </div>
                  {u.assignedBeat && (
                    <div className="flex justify-between text-[11px] pt-1 border-t border-slate-100">
                      <span className="text-slate-500">असाइन बीट:</span>
                      <span className="font-sans font-bold text-slate-800">{u.assignedBeat}</span>
                    </div>
                  )}
                  {u.assignedVehicle && (
                    <div className="flex justify-between text-[11px] pt-1 border-t border-slate-100">
                      <span className="text-slate-500">असाइन वाहन:</span>
                      <span className="font-sans font-bold text-slate-800">{u.assignedVehicle}</span>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => handleQuickPasswordReset(u)}
                    className="text-xs text-indigo-700 hover:text-indigo-900 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Key className="w-3.5 h-3.5" />
                    <span>नया अस्थायी पासवर्ड जनरेट करें</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditUserModal(u)}
                      className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs border border-indigo-200 transition cursor-pointer"
                    >
                      संशोधित करें (Edit)
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL 1: EDIT RETAILER DETAILS */}
      {editingRetailer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 p-4 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">दुकानदार प्रोफाइल व सेटिंग्स एडिट करें</h3>
                <p className="text-xs text-slate-300">{editingRetailer.shopName}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRetailer(null)}
                className="p-1 rounded-full text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRetailer} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">दुकान का नाम *</label>
                  <input
                    type="text"
                    required
                    value={retailerFormData.shopName || ''}
                    onChange={e => setRetailerFormData(prev => ({ ...prev, shopName: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">मालिक का नाम *</label>
                  <input
                    type="text"
                    required
                    value={retailerFormData.ownerName || ''}
                    onChange={e => setRetailerFormData(prev => ({ ...prev, ownerName: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">मोबाइल नंबर (लॉगिन ID) *</label>
                  <input
                    type="text"
                    required
                    value={retailerFormData.phone || ''}
                    onChange={e => setRetailerFormData(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">क्रेडिट लिमिट (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={retailerFormData.creditLimit || 0}
                    onChange={e => setRetailerFormData(prev => ({ ...prev, creditLimit: parseInt(e.target.value, 10) || 0 }))}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">असाइन बीट / रूट</label>
                  <select
                    value={retailerFormData.beatId || ''}
                    onChange={e => setRetailerFormData(prev => ({ ...prev, beatId: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    {beats.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">गाँव / कस्बा</label>
                  <input
                    type="text"
                    value={retailerFormData.village || ''}
                    onChange={e => setRetailerFormData(prev => ({ ...prev, village: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs text-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">GSTIN नंबर</label>
                  <input
                    type="text"
                    value={retailerFormData.gstNumber || ''}
                    onChange={e => setRetailerFormData(prev => ({ ...prev, gstNumber: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-mono uppercase"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingRetailer(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600 cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-xs transition cursor-pointer"
                >
                  सेव व अपडेट करें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: EDIT STAFF DETAILS */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 p-4 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">स्टाफ क्रेडेंशियल व विवरण एडिट करें</h3>
                <p className="text-xs text-slate-300">{editingUser.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1 rounded-full text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">पूरा नाम *</label>
                <input
                  type="text"
                  required
                  value={userFormData.name}
                  onChange={e => setUserFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">मोबाइल नंबर *</label>
                  <input
                    type="text"
                    required
                    value={userFormData.phone}
                    onChange={e => setUserFormData(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">लॉगिन यूज़र आईडी *</label>
                  <input
                    type="text"
                    required
                    value={userFormData.username}
                    onChange={e => setUserFormData(prev => ({ ...prev, username: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  नया पासवर्ड सेट करें (वैकल्पिक — खाली छोड़ें यदि न बदलना हो)
                </label>
                <input
                  type="password"
                  placeholder="नया पासवर्ड लिखें या खाली छोड़ें"
                  value={userFormData.newPassword}
                  onChange={e => setUserFormData(prev => ({ ...prev, newPassword: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-mono font-bold text-indigo-700"
                />
              </div>

              {editingUser.role === 'SALESMAN' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">असाइन बीट</label>
                  <select
                    value={userFormData.assignedBeat}
                    onChange={e => setUserFormData(prev => ({ ...prev, assignedBeat: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    {beats.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {editingUser.role === 'DELIVERY_BOY' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">असाइन वाहन</label>
                  <input
                    type="text"
                    value={userFormData.assignedVehicle}
                    onChange={e => setUserFormData(prev => ({ ...prev, assignedVehicle: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600 cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-xs transition cursor-pointer"
                >
                  सेव व अपडेट करें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
