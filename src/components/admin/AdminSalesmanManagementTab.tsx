import React, { useState, useMemo } from 'react';
import {
  UserCheck,
  UserPlus,
  Users,
  CheckCircle2,
  XCircle,
  KeyRound,
  Eye,
  EyeOff,
  ArrowLeftRight,
  MapPin,
  Store,
  IndianRupee,
  ShoppingBag,
  PhoneCall,
  Calendar,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Edit,
  X,
  Check,
  Upload,
  MonitorSmartphone,
  BarChart3,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { EmploymentStatus, User } from '../../types';
import { SafeImage } from '../common/SafeImage';

export const AdminSalesmanManagementTab: React.FC = () => {
  const {
    users,
    retailers,
    beats,
    orders,
    payments,
    nilVisits,
    shopVisits,
    followUps,
    missedVisits,
    dayClosings,
    staffExpenses,
    createSalesman,
    updateSalesmanProfile,
    approveSalesmanAction,
    resetSalesmanPassword,
    transferSalesmanShops,
    verifyDayClosing,
  } = useApp();

  const salesmen = useMemo(() => users.filter((u) => u.role === 'SALESMAN'), [users]);
  const [selectedId, setSelectedId] = useState<string>(salesmen[0]?.id || '');
  const [drillTab, setDrillTab] = useState<
    'PROFILE' | 'SHOPS_TRANSFER' | 'VISITS' | 'ORDERS_PAYMENTS' | 'CLOSINGS_LOGINS' | 'COMPARISON'
  >('PROFILE');
  const [searchTerm, setSearchTerm] = useState('');
  const [revealSensitive, setRevealSensitive] = useState<Record<string, boolean>>({});
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [tempPasswordBanner, setTempPasswordBanner] = useState<{
    name: string;
    empId: string;
    pass: string;
  } | null>(null);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    employeeId: '',
    username: '',
    password: '',
    name: '',
    fatherName: '',
    phone: '',
    alternatePhone: '',
    email: '',
    dob: '',
    address: '',
    village: '',
    tehsil: '',
    district: '',
    state: 'उत्तर प्रदेश',
    pincode: '',
    panCard: '',
    aadharCard: '',
    panDocUrl: '',
    aadharDocUrl: '',
    avatar: '',
    joiningDate: new Date().toISOString().split('T')[0],
    designation: 'Territory Sales Executive',
    salary: 18000,
    assignedBeat: beats[0]?.id || 'beat-1',
    assignedVillagesText: '',
    assignedShopIds: [] as string[],
    villageFrequencies: {} as Record<string, number>,
    dailyVisitTarget: 12,
    dailySalesTarget: 25000,
    weeklySalesTarget: 150000,
    monthlyTarget: 450000,
    dailyCollectionTarget: 18000,
    monthlyCollectionTarget: 320000,
    newRetailerTarget: 6,
    employmentStatus: 'ACTIVE' as EmploymentStatus,
    allowedLoginMethods: ['PASSWORD', 'EMAIL_OTP'] as ('PASSWORD' | 'EMAIL_OTP')[],
  });

  // Transfer Shops Modal
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferTargetId, setTransferTargetId] = useState('');
  const [transferShopIds, setTransferShopIds] = useState<string[]>([]);

  const showMsg = (text: string, type: 'ok' | 'err' = 'ok') => {
    setBanner({ type, text });
    setTimeout(() => setBanner(null), 4500);
  };

  const selectedSalesman = salesmen.find((s) => s.id === selectedId) || salesmen[0] || null;
  const pendingApprovalSalesmen = salesmen.filter((s) => s.isApproved === false);
  const pendingEditSalesmen = salesmen.filter((s) => Boolean(s.pendingProfileEdit));

  // Overview KPIs across all salesmen
  const activeSalesmenCount = salesmen.filter(
    (s) => s.status === 'ACTIVE' && (s.employmentStatus || 'ACTIVE') === 'ACTIVE' && s.isApproved !== false
  ).length;
  const totalAssignedShops = retailers.filter((r) => Boolean(r.assignedSalesmanId)).length;
  const todayIso = new Date().toISOString().split('T')[0];
  const todayVisits = shopVisits.filter((v) => (v.startTime || '').startsWith(todayIso));
  const totalOrdersBooked = orders.filter((o) => Boolean(o.salesmanId)).length;
  const totalPhotoOrdersBooked = orders.filter((o) => Boolean(o.salesmanId) && o.orderMode === 'PHOTO').length;
  const totalSalesAll = orders
    .filter((o) => Boolean(o.salesmanId) && o.status !== 'CANCELLED')
    .reduce((s, o) => s + (o.totalAmount || o.busyInvoiceAmount || 0), 0);
  void totalOrdersBooked;
  void totalPhotoOrdersBooked;
  const totalCollectionAll = payments
    .filter((p) => p.collectedByRole === 'SALESMAN' && p.status !== 'REJECTED' && p.status !== 'REVERSED')
    .reduce((s, p) => s + p.amount, 0);
  const pendingFollowUpsCount = followUps.filter((f) => f.status === 'PENDING').length;

  const filteredSalesmen = salesmen.filter((s) => {
    const q = searchTerm.toLowerCase().trim();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      (s.employeeId || '').toLowerCase().includes(q) ||
      (s.email || '').toLowerCase().includes(q) ||
      s.phone.includes(q)
    );
  });

  const openCreateModal = () => {
    setEditingId(null);
    const nextNum = salesmen.length + 1;
    setForm({
      employeeId: `EMP-SL-00${nextNum}`,
      username: `salesman${nextNum}`,
      password: 'sales123',
      name: '',
      fatherName: '',
      phone: '',
      alternatePhone: '',
      email: '',
      dob: '',
      address: '',
      village: '',
      tehsil: '',
      district: 'Sitapur',
      state: 'Uttar Pradesh',
      pincode: '261001',
      panCard: '',
      aadharCard: '',
      panDocUrl: '',
      aadharDocUrl: '',
      avatar: '',
      joiningDate: new Date().toISOString().split('T')[0],
      designation: 'Territory Sales Executive',
      salary: 18000,
      assignedBeat: beats[0]?.id || 'beat-1',
      assignedVillagesText: beats[0]?.villageList.join(', ') || '',
      assignedShopIds: [],
      villageFrequencies: {},
      dailyVisitTarget: 12,
      dailySalesTarget: 25000,
      weeklySalesTarget: 150000,
      monthlyTarget: 450000,
      dailyCollectionTarget: 18000,
      monthlyCollectionTarget: 320000,
      newRetailerTarget: 6,
      employmentStatus: 'ACTIVE',
      allowedLoginMethods: ['PASSWORD', 'EMAIL_OTP'],
    });
    setFormOpen(true);
  };

  const openEditModal = (s: User) => {
    setEditingId(s.id);
    const assignedShopIds =
      s.assignedShopIds && s.assignedShopIds.length > 0
        ? s.assignedShopIds
        : retailers.filter((r) => r.assignedSalesmanId === s.id).map((r) => r.id);
    setForm({
      employeeId: s.employeeId || '',
      username: s.username || '',
      password: '',
      name: s.name || '',
      fatherName: s.fatherName || '',
      phone: s.phone || '',
      alternatePhone: s.alternatePhone || '',
      email: s.email || '',
      dob: s.dob || '',
      address: s.address || '',
      village: s.village || '',
      tehsil: s.tehsil || '',
      district: s.district || '',
      state: s.state || 'Uttar Pradesh',
      pincode: s.pincode || '',
      panCard: s.panCard || '',
      aadharCard: s.aadharCard || '',
      panDocUrl: s.panDocUrl || '',
      aadharDocUrl: s.aadharDocUrl || '',
      avatar: s.avatar || '',
      joiningDate: s.joiningDate || '',
      designation: s.designation || 'Sales Executive',
      salary: s.salary || 18000,
      assignedBeat: s.assignedBeat || beats[0]?.id || 'beat-1',
      assignedVillagesText: (s.assignedVillages || []).join(', '),
      assignedShopIds,
      villageFrequencies: s.villageFrequencies || {},
      dailyVisitTarget: s.dailyVisitTarget || 12,
      dailySalesTarget: s.dailySalesTarget || 25000,
      weeklySalesTarget: s.weeklySalesTarget || 150000,
      monthlyTarget: s.monthlyTarget || 450000,
      dailyCollectionTarget: s.dailyCollectionTarget || 18000,
      monthlyCollectionTarget: s.monthlyCollectionTarget || 320000,
      newRetailerTarget: s.newRetailerTarget || 6,
      employmentStatus: s.employmentStatus || 'ACTIVE',
      allowedLoginMethods: s.allowedLoginMethods || ['PASSWORD', 'EMAIL_OTP'],
    });
    setFormOpen(true);
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'avatar' | 'panDocUrl' | 'aadharDocUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, [field]: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const assignedVillages = form.assignedVillagesText
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);

    const payload: Partial<User> & { password?: string } = {
      employeeId: form.employeeId.trim(),
      username: form.username.trim(),
      name: form.name.trim(),
      fatherName: form.fatherName.trim(),
      phone: form.phone.trim(),
      alternatePhone: form.alternatePhone.trim() || undefined,
      email: form.email.trim(),
      dob: form.dob || undefined,
      address: form.address.trim(),
      village: form.village.trim(),
      tehsil: form.tehsil.trim(),
      district: form.district.trim(),
      state: form.state.trim(),
      pincode: form.pincode.trim(),
      panCard: form.panCard.trim().toUpperCase(),
      aadharCard: form.aadharCard.trim(),
      panDocUrl: form.panDocUrl || undefined,
      aadharDocUrl: form.aadharDocUrl || undefined,
      avatar: form.avatar || undefined,
      joiningDate: form.joiningDate,
      designation: form.designation,
      salary: Number(form.salary) || 0,
      assignedBeat: form.assignedBeat,
      assignedVillages,
      assignedShopIds: form.assignedShopIds,
      villageFrequencies: form.villageFrequencies,
      dailyVisitTarget: Number(form.dailyVisitTarget) || 0,
      dailySalesTarget: Number(form.dailySalesTarget) || 0,
      weeklySalesTarget: Number(form.weeklySalesTarget) || 0,
      monthlyTarget: Number(form.monthlyTarget) || 0,
      dailyCollectionTarget: Number(form.dailyCollectionTarget) || 0,
      monthlyCollectionTarget: Number(form.monthlyCollectionTarget) || 0,
      newRetailerTarget: Number(form.newRetailerTarget) || 0,
      employmentStatus: form.employmentStatus,
      allowedLoginMethods:
        form.allowedLoginMethods.length > 0 ? form.allowedLoginMethods : ['PASSWORD'],
    };
    if (form.password.trim()) payload.password = form.password.trim();

    if (editingId) {
      const res = await updateSalesmanProfile(editingId, payload);
      if (res.success) {
        showMsg('सेल्समैन प्रोफाइल सफलतापूर्वक अपडेट हो गई!');
        setFormOpen(false);
      } else {
        showMsg(res.error || 'अपडेट में त्रुटि', 'err');
      }
    } else {
      const res = await createSalesman(payload);
      if (res.success) {
        showMsg('नया सेल्समैन सफलतापूर्वक पंजीकृत और सक्रिय किया गया!');
        setFormOpen(false);
      } else {
        showMsg(res.error || 'निर्माण में त्रुटि', 'err');
      }
    }
  };

  const handleStatusChange = async (s: User, nextStatus: EmploymentStatus) => {
    const res = await updateSalesmanProfile(s.id, {
      employmentStatus: nextStatus,
      status: nextStatus === 'ACTIVE' ? 'ACTIVE' : nextStatus === 'ON_LEAVE' ? 'ON_LEAVE' : 'INACTIVE',
    });
    if (res.success) {
      showMsg(`${s.name} की स्थिति अब ${nextStatus} कर दी गई है`);
    } else {
      showMsg(res.error || 'स्थिति अपडेट नहीं हो सकी', 'err');
    }
  };

  const handleResetPassword = async (s: User) => {
    const out = await resetSalesmanPassword(s.id);
    if (out) {
      setTempPasswordBanner({
        name: s.name,
        empId: s.employeeId || s.username || s.id,
        pass: out.tempPassword,
      });
    }
  };

  const toggleLoginMethod = async (s: User, method: 'PASSWORD' | 'EMAIL_OTP') => {
    const current = s.allowedLoginMethods || ['PASSWORD', 'EMAIL_OTP'];
    const next = current.includes(method)
      ? current.filter((m) => m !== method)
      : [...current, method];
    if (next.length === 0) {
      showMsg('कम से कम एक लॉगिन विधि सक्रिय रहना जरूरी है', 'err');
      return;
    }
    await updateSalesmanProfile(s.id, { allowedLoginMethods: next });
    showMsg(`${s.name} की लॉगिन विधि अपडेट की गई`);
  };

  const handleOpenTransfer = (s: User) => {
    const others = salesmen.filter((o) => o.id !== s.id);
    setTransferTargetId(others[0]?.id || '');
    const assigned = retailers
      .filter((r) => r.assignedSalesmanId === s.id || s.assignedShopIds?.includes(r.id))
      .map((r) => r.id);
    setTransferShopIds(assigned);
    setTransferModalOpen(true);
  };

  const handleConfirmTransfer = async () => {
    if (!selectedSalesman || !transferTargetId) return;
    const count = await transferSalesmanShops(
      selectedSalesman.id,
      transferTargetId,
      transferShopIds.length > 0 ? transferShopIds : undefined
    );
    setTransferModalOpen(false);
    showMsg(`${count} दुकानें नए सेल्समैन को स्थानांतरित हो गईं (पुराने ऑर्डर और इतिहास सुरक्षित रहे)`);
  };

  // Per-salesman helpers
  const getSalesmanShops = (s: User) =>
    retailers.filter(
      (r) =>
        r.assignedSalesmanId === s.id ||
        s.assignedShopIds?.includes(r.id) ||
        (s.assignedBeat && r.beatId === s.assignedBeat)
    );

  const selectedShops = selectedSalesman ? getSalesmanShops(selectedSalesman) : [];
  const selectedVisits = selectedSalesman
    ? shopVisits.filter((v) => v.salesmanId === selectedSalesman.id)
    : [];
  const selectedNilVisits = selectedSalesman
    ? nilVisits.filter((n) => n.salesmanId === selectedSalesman.id)
    : [];
  const selectedMissedVisits = selectedSalesman
    ? missedVisits.filter((m) => m.salesmanId === selectedSalesman.id)
    : [];
  const selectedOrders = selectedSalesman
    ? orders.filter((o) => o.salesmanId === selectedSalesman.id)
    : [];
  const selectedPayments = selectedSalesman
    ? payments.filter((p) => p.collectorId === selectedSalesman.id)
    : [];
  const selectedFollowUps = selectedSalesman
    ? followUps.filter((f) => f.salesmanId === selectedSalesman.id)
    : [];
  const selectedClosings = selectedSalesman
    ? dayClosings.filter((c) => c.salesmanId === selectedSalesman.id)
    : [];
  const selectedExpenses = selectedSalesman
    ? staffExpenses.filter((e) => e.userId === selectedSalesman.id)
    : [];

  return (
    <div className="space-y-5">
      {/* Header & Top Action */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-indigo-600" />
            <span>सेल्समैन प्रोफाइल, KYC, बीट, टारगेट व 360° कंट्रोल (Salesman Management)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            प्रत्येक सेल्समैन की KYC, गांव-वार दुकानें, विज़िट प्लान, फॉलो-अप, लॉगिन विधि व शॉप ट्रांसफर प्रबंधन
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDrillTab('COMPARISON')}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <BarChart3 className="w-4 h-4 text-indigo-600" />
            <span>सेल्समैन तुलनात्मक रिपोर्ट</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>नया सेल्समैन जोड़ें</span>
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            banner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {banner.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {tempPasswordBanner && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-black text-amber-900">
              ✓ {tempPasswordBanner.name} का अस्थायी पासवर्ड रीसेट हो गया!
            </p>
            <p className="font-mono text-amber-800 mt-0.5">
              Employee ID: <strong>{tempPasswordBanner.empId}</strong> · Temp Password:{' '}
              <strong>{tempPasswordBanner.pass}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTempPasswordBanner(null)}
            className="text-amber-900 font-bold underline cursor-pointer"
          >
            बंद करें
          </button>
        </div>
      )}

      {/* Pending Approvals Banner (New Salesmen + Profile Edit Requests) */}
      {(pendingApprovalSalesmen.length > 0 || pendingEditSalesmen.length > 0) && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-amber-900 font-black text-xs">
            <ShieldCheck className="w-4 h-4 text-amber-700" />
            <span>
              एडमिन स्वीकृति लंबित: {pendingApprovalSalesmen.length} नए सेल्समैन अकाउंट ·{' '}
              {pendingEditSalesmen.length} प्रोफाइल संशोधन अनुरोध
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingApprovalSalesmen.map((s) => (
              <div
                key={`app-${s.id}`}
                className="bg-white rounded-xl border border-amber-200 p-3 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {s.name} ({s.employeeId || s.username})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {s.email || s.phone} · नया अकाउंट अप्रूवल बाकी
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await approveSalesmanAction(s.id, 'ACCOUNT', false);
                      showMsg(`${s.name} का अकाउंट स्वीकृत व सक्रिय हो गया`);
                    }}
                    className="px-2.5 py-1.5 bg-emerald-600 text-white rounded-lg font-bold cursor-pointer"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await approveSalesmanAction(s.id, 'ACCOUNT', true);
                      showMsg(`${s.name} का अकाउंट अस्वीकृत रहा`);
                    }}
                    className="px-2.5 py-1.5 bg-rose-100 text-rose-700 rounded-lg font-bold cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}

            {pendingEditSalesmen.map((s) => (
              <div
                key={`edit-${s.id}`}
                className="bg-white rounded-xl border border-amber-200 p-3 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">{s.name} — प्रोफाइल बदलाव अनुरोध</p>
                  <p className="text-[11px] text-slate-500">
                    कारण: {s.pendingProfileEdit?.reason || 'Personal update request'}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await approveSalesmanAction(s.id, 'PROFILE_EDIT', false);
                      showMsg(`${s.name} का प्रोफाइल संशोधन स्वीकृत हुआ`);
                    }}
                    className="px-2.5 py-1.5 bg-emerald-600 text-white rounded-lg font-bold cursor-pointer"
                  >
                    पास करें
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await approveSalesmanAction(s.id, 'PROFILE_EDIT', true);
                      showMsg(`${s.name} का संशोधन खारिज किया गया`);
                    }}
                    className="px-2.5 py-1.5 bg-rose-100 text-rose-700 rounded-lg font-bold cursor-pointer"
                  >
                    खारिज
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Company-wide Field Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <span className="text-[11px] text-slate-500 block">कुल सेल्समैन</span>
          <span className="font-mono font-black text-lg text-slate-900 tabular-nums">{salesmen.length}</span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <span className="text-[11px] text-slate-500 block">सक्रिय सेल्समैन</span>
          <span className="font-mono font-black text-lg text-emerald-700 tabular-nums">
            {activeSalesmenCount}
          </span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <span className="text-[11px] text-slate-500 block">असाइंड दुकानें</span>
          <span className="font-mono font-black text-lg text-indigo-700 tabular-nums">
            {totalAssignedShops}
          </span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <span className="text-[11px] text-slate-500 block">आज विज़िट्स</span>
          <span className="font-mono font-black text-lg text-slate-900 tabular-nums">
            {todayVisits.length}
          </span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <span className="text-[11px] text-slate-500 block">कुल सेल ऑर्डर्स</span>
          <span className="font-mono font-black text-lg text-slate-900 tabular-nums">
            ₹{totalSalesAll.toLocaleString('en-IN')}
          </span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <span className="text-[11px] text-slate-500 block">सेल्समैन वसूली</span>
          <span className="font-mono font-black text-lg text-emerald-700 tabular-nums">
            ₹{totalCollectionAll.toLocaleString('en-IN')}
          </span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <span className="text-[11px] text-slate-500 block">लंबित फॉलो-अप</span>
          <span className="font-mono font-black text-lg text-amber-700 tabular-nums">
            {pendingFollowUpsCount}
          </span>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-3">
          <span className="text-[11px] text-slate-500 block">छूटी विज़िट्स</span>
          <span className="font-mono font-black text-lg text-rose-700 tabular-nums">
            {missedVisits.length}
          </span>
        </div>
      </div>

      {/* Main Layout: Left Salesman List + Right 360 Detail */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left List */}
        <div className="xl:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="नाम, Employee ID, Email या फोन खोजें..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
          />

          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {filteredSalesmen.map((s) => {
              const isSelected = selectedSalesman?.id === s.id;
              const sStatus = s.employmentStatus || (s.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE');
              const sShops = getSalesmanShops(s).length;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(s.id);
                    if (drillTab === 'COMPARISON') setDrillTab('PROFILE');
                  }}
                  className={`w-full text-left p-3 rounded-xl border transition cursor-pointer flex items-center gap-3 ${
                    isSelected
                      ? 'bg-indigo-50 border-indigo-400'
                      : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <SafeImage
                    src={s.avatar}
                    alt={s.name}
                    fallbackText={s.name}
                    className="w-11 h-11 rounded-xl object-cover ring-1 ring-slate-300 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-bold text-slate-900 text-xs truncate">{s.name}</h4>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          sStatus === 'ACTIVE' && s.isApproved !== false
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {s.isApproved === false ? 'PENDING' : sStatus}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-indigo-700 truncate">
                      {s.employeeId || s.username} · {s.email || s.phone}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {sShops} दुकानें · {s.assignedVillages?.length || 0} गांव · बीट:{' '}
                      {beats.find((b) => b.id === s.assignedBeat)?.name || '-'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Detail Panel */}
        <div className="xl:col-span-8 space-y-4">
          {selectedSalesman && (
            <>
              {/* Selected Sub-Navigation */}
              <div className="bg-white rounded-2xl border border-slate-200 p-2 flex flex-wrap gap-1.5 shadow-xs text-xs font-bold">
                {(
                  [
                    { key: 'PROFILE', label: 'प्रोफाइल, KYC व लॉगिन कंट्रोल' },
                    { key: 'SHOPS_TRANSFER', label: `गांव व शॉप ट्रांसफर (${selectedShops.length})` },
                    {
                      key: 'VISITS',
                      label: `विज़िट्स, निल व छूटी विज़िट (${selectedVisits.length})`,
                    },
                    {
                      key: 'ORDERS_PAYMENTS',
                      label: `ऑर्डर्स व वसूली (${selectedOrders.length})`,
                    },
                    { key: 'CLOSINGS_LOGINS', label: 'डे क्लोजिंग व लॉगिन हिस्ट्री' },
                    { key: 'COMPARISON', label: 'सभी सेल्समैन तुलना' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setDrillTab(t.key)}
                    className={`px-3 py-2 rounded-xl transition cursor-pointer ${
                      drillTab === t.key
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* TAB 1: FULL PROFILE & KYC */}
              {drillTab === 'PROFILE' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3.5">
                      <SafeImage
                        src={selectedSalesman.avatar}
                        alt={selectedSalesman.name}
                        fallbackText={selectedSalesman.name}
                        className="w-16 h-16 rounded-2xl object-cover ring-1 ring-slate-300 shrink-0"
                      />
                      <div>
                        <h4 className="font-black text-slate-900 text-base">{selectedSalesman.name}</h4>
                        <p className="text-indigo-700 font-bold">
                          {selectedSalesman.designation || 'Sales Executive'} ·{' '}
                          <span className="font-mono">{selectedSalesman.employeeId || selectedSalesman.username}</span>
                        </p>
                        <p className="text-slate-500 text-[11px]">
                          Email: {selectedSalesman.email || '-'} · Mobile: {selectedSalesman.phone}
                          {selectedSalesman.alternatePhone ? ` / ${selectedSalesman.alternatePhone}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(selectedSalesman)}
                        className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>प्रोफाइल एडिट</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResetPassword(selectedSalesman)}
                        className="px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>पासवर्ड रीसेट</span>
                      </button>
                    </div>
                  </div>

                  {/* Status + Allowed Login Methods Controls */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1.5">
                        रोजगार स्थिति नियंत्रण (Employment Status)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            'ACTIVE',
                            'INACTIVE',
                            'ON_LEAVE',
                            'SUSPENDED',
                            'RESIGNED',
                          ] as EmploymentStatus[]
                        ).map((st) => {
                          const cur =
                            selectedSalesman.employmentStatus ||
                            (selectedSalesman.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE');
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => handleStatusChange(selectedSalesman, st)}
                              className={`px-2.5 py-1.5 rounded-lg font-bold border text-[11px] cursor-pointer ${
                                cur === st
                                  ? st === 'ACTIVE'
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-rose-600 text-white border-rose-600'
                                  : 'bg-white text-slate-600 border-slate-300'
                              }`}
                            >
                              {st}
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1.5">
                        Inactive, Suspended, On Leave या Resigned सेल्समैन लॉगिन नहीं कर पाएंगे। पुराना डेटा सुरक्षित रहेगा।
                      </p>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1.5">
                        अनुमत लॉगिन विधि (Admin Controlled Login Methods)
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {(['PASSWORD', 'EMAIL_OTP'] as const).map((method) => {
                          const active = (
                            selectedSalesman.allowedLoginMethods || ['PASSWORD', 'EMAIL_OTP']
                          ).includes(method);
                          return (
                            <button
                              key={method}
                              type="button"
                              onClick={() => toggleLoginMethod(selectedSalesman, method)}
                              className={`px-3 py-1.5 rounded-lg font-bold border text-[11px] flex items-center gap-1.5 cursor-pointer ${
                                active
                                  ? 'bg-indigo-600 text-white border-indigo-600'
                                  : 'bg-white text-slate-500 border-slate-300'
                              }`}
                            >
                              {active ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                              <span>
                                {method === 'PASSWORD' ? 'Employee ID & Password' : 'Registered Email OTP'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1.5">
                        नियम: सेल्समैन के लिए Mobile OTP निष्क्रिय है — केवल ID/Password व Email OTP सक्रिय हैं।
                      </p>
                    </div>
                  </div>

                  {/* Personal Details Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">पिता का नाम</span>
                      <span className="font-bold text-slate-900">{selectedSalesman.fatherName || '-'}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">जन्म तिथि / जॉइनिंग</span>
                      <span className="font-bold text-slate-900">
                        {selectedSalesman.dob || '-'} / {selectedSalesman.joiningDate || '-'}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">मासिक वेतन (Salary)</span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        ₹{(selectedSalesman.salary || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 col-span-2 sm:col-span-3">
                      <span className="text-[10px] text-slate-500 block">पूरा पता (Address)</span>
                      <span className="font-semibold text-slate-800">
                        {[
                          selectedSalesman.address,
                          selectedSalesman.village,
                          selectedSalesman.tehsil,
                          selectedSalesman.district,
                          selectedSalesman.state,
                          selectedSalesman.pincode,
                        ]
                          .filter(Boolean)
                          .join(', ') || '-'}
                      </span>
                    </div>
                  </div>

                  {/* Sensitive KYC Section (Masked by Default + Admin Reveal) */}
                  <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-3">
                    <div className="flex items-center justify-between">
                      <h5 className="font-black text-indigo-950 text-xs">
                        गोपनीय KYC विवरण व दस्तावेज़ (Admin Authorized Vault)
                      </h5>
                      <button
                        type="button"
                        onClick={() =>
                          setRevealSensitive((p) => ({
                            ...p,
                            [selectedSalesman.id]: !p[selectedSalesman.id],
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-800 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        {revealSensitive[selectedSalesman.id] ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>मास्क करें</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>दस्तावेज़ व नंबर देखें</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="bg-white rounded-xl p-3 border border-indigo-100 space-y-2">
                        <div className="flex justify-between">
                          <span className="text-slate-500 font-semibold">PAN नंबर:</span>
                          <span className="font-mono font-bold text-slate-900">
                            {revealSensitive[selectedSalesman.id]
                              ? selectedSalesman.panCard || '-'
                              : selectedSalesman.panCard
                              ? `${selectedSalesman.panCard.slice(0, 2)}XXXXX${selectedSalesman.panCard.slice(-2)}`
                              : 'Not Uploaded'}
                          </span>
                        </div>
                        {selectedSalesman.panDocUrl && (
                          <SafeImage
                            src={selectedSalesman.panDocUrl}
                            alt="PAN Card"
                            fallbackText="PAN"
                            className={`w-full h-32 object-cover rounded-lg border border-slate-200 ${
                              revealSensitive[selectedSalesman.id] ? '' : 'blur-xs opacity-60'
                            }`}
                          />
                        )}
                      </div>

                      <div className="bg-white rounded-xl p-3 border border-indigo-100 space-y-2">
                        <div className="flex justify-between">
                          <span className="text-slate-500 font-semibold">Aadhaar नंबर:</span>
                          <span className="font-mono font-bold text-slate-900">
                            {revealSensitive[selectedSalesman.id]
                              ? selectedSalesman.aadharCard || '-'
                              : selectedSalesman.aadharCard
                              ? `XXXX-XXXX-${selectedSalesman.aadharCard.replace(/\s/g, '').slice(-4)}`
                              : 'Not Uploaded'}
                          </span>
                        </div>
                        {selectedSalesman.aadharDocUrl && (
                          <SafeImage
                            src={selectedSalesman.aadharDocUrl}
                            alt="Aadhaar Card"
                            fallbackText="Aadhaar"
                            className={`w-full h-32 object-cover rounded-lg border border-slate-200 ${
                              revealSensitive[selectedSalesman.id] ? '' : 'blur-xs opacity-60'
                            }`}
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Targets Summary */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
                    <div className="p-3 rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-500 block font-sans">दैनिक विज़िट लक्ष्य</span>
                      <span className="font-bold text-slate-900">
                        {selectedSalesman.dailyVisitTarget || 12} दुकानें
                      </span>
                    </div>
                    <div className="p-3 rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-500 block font-sans">मासिक बिक्री लक्ष्य</span>
                      <span className="font-bold text-indigo-700">
                        ₹{(selectedSalesman.monthlyTarget || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-500 block font-sans">मासिक वसूली लक्ष्य</span>
                      <span className="font-bold text-emerald-700">
                        ₹{(selectedSalesman.monthlyCollectionTarget || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-500 block font-sans">नए दुकानदार लक्ष्य</span>
                      <span className="font-bold text-slate-900">
                        {selectedSalesman.newRetailerTarget || 6} / माह
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: VILLAGES & SHOP TRANSFER */}
              {drillTab === 'SHOPS_TRANSFER' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <h4 className="font-black text-slate-900 text-sm">
                        असाइंड गांव, विज़िट फ्रीक्वेंसी व दुकानें ({selectedShops.length})
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        सेल्समैन बदलने पर दुकानें बिना ऑर्डर/इतिहास डिलीट हुए दूसरे सेल्समैन को स्थानांतरित करें
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenTransfer(selectedSalesman)}
                      className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeftRight className="w-4 h-4" />
                      <span>दुकानें ट्रांसफर करें (Transfer)</span>
                    </button>
                  </div>

                  {/* Villages & Visit Frequency */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {(selectedSalesman.assignedVillages || []).map((v) => {
                      const freq = selectedSalesman.villageFrequencies?.[v] || 7;
                      const shopCount = selectedShops.filter((r) =>
                        r.village.toLowerCase().includes(v.toLowerCase())
                      ).length;
                      return (
                        <div
                          key={v}
                          className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
                        >
                          <div>
                            <p className="font-bold text-slate-900 flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                              <span>{v}</span>
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {shopCount} दुकानें · हर {freq} दिन में विज़िट
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                        <tr>
                          <th className="py-2.5 px-3">कोड / दुकान</th>
                          <th className="py-2.5 px-3">मालिक व फोन</th>
                          <th className="py-2.5 px-3">गांव</th>
                          <th className="py-2.5 px-3 text-right">बकाया (₹)</th>
                          <th className="py-2.5 px-3 text-right">क्रेडिट लिमिट</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedShops.map((r) => (
                          <tr key={r.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-900">{r.shopName}</div>
                              <div className="text-[10px] font-mono text-indigo-600">{r.retailerCode || r.id}</div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">
                              {r.ownerName} · {r.phone}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">{r.village}</td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-700 tabular-nums">
                              ₹{r.currentDue.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-600 tabular-nums">
                              ₹{(r.creditLimit ?? 0).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 3: VISITS, NIL VISITS & MISSED VISITS */}
              {drillTab === 'VISITS' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 text-xs">
                  <h4 className="font-black text-slate-900 text-sm">
                    विज़िट लॉग ({selectedVisits.length}) · निल विज़िट ({selectedNilVisits.length}) · छूटी विज़िट ({selectedMissedVisits.length})
                  </h4>

                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {selectedVisits.map((v) => (
                      <div
                        key={v.id}
                        className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">{v.retailerName}</span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-bold">
                              {(v.result || 'OTHER').replace(/_/g, ' ')}
                            </span>
                            {v.isProductive && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                                PRODUCTIVE
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {v.village} · समय: {new Date(v.startTime).toLocaleString()} ({v.durationMinutes || 0} मिनट)
                            {v.gpsLocation?.lat
                              ? ` · GPS: ${v.gpsLocation.lat.toFixed(4)}, ${v.gpsLocation.lng.toFixed(4)}`
                              : ''}
                          </p>
                          {v.notes && <p className="text-slate-700 mt-1">नोट्स: {v.notes}</p>}
                        </div>
                      </div>
                    ))}
                  </div>

                  {selectedMissedVisits.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <h5 className="font-bold text-rose-800">छूटी हुई विज़िट कारण (Missed Visits)</h5>
                      {selectedMissedVisits.map((m) => (
                        <div key={m.id} className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 flex justify-between">
                          <span>
                            <strong>{m.retailerName}</strong> ({m.village}) — {m.reason}
                          </span>
                          <span className="text-slate-500 font-mono text-[10px]">
                            {new Date(m.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: ORDERS, COLLECTIONS & FOLLOW-UPS */}
              {drillTab === 'ORDERS_PAYMENTS' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5 text-xs">
                  <div>
                    <h4 className="font-black text-slate-900 text-sm mb-2">
                      सेल ऑर्डर्स ({selectedOrders.length}) · फोटो ऑर्डर: {selectedOrders.filter(o => o.orderMode === 'PHOTO').length}
                    </h4>
                    <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-60 overflow-y-auto">
                      <table className="w-full text-left">
                        <thead className="bg-slate-50 font-bold text-[11px] text-slate-600 border-b border-slate-200">
                          <tr>
                            <th className="py-2 px-3">ऑर्डर सं.</th>
                            <th className="py-2 px-3">दुकान</th>
                            <th className="py-2 px-3">मोड / आइटम्स</th>
                            <th className="py-2 px-3">स्थिति</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selectedOrders.map((o) => (
                            <tr key={o.id}>
                              <td className="py-2 px-3 font-mono font-bold">{o.orderNumber}</td>
                              <td className="py-2 px-3">{o.retailerName}</td>
                              <td className="py-2 px-3 font-mono tabular-nums">
                                {o.orderMode === 'PHOTO' ? `Photo (${o.photoPages?.length || 1}p)` : `${o.items.length} SKU`}
                              </td>
                              <td className="py-2 px-3 font-bold text-indigo-700">{o.status}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-black text-slate-900 text-sm mb-2">
                      वसूली रसीदें ({selectedPayments.length}) · कुल ₹
                      {selectedPayments
                        .filter((p) => p.status !== 'REJECTED' && p.status !== 'REVERSED')
                        .reduce((s, p) => s + p.amount, 0)
                        .toLocaleString('en-IN')}
                    </h4>
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {selectedPayments.map((p) => (
                        <div
                          key={p.id}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between"
                        >
                          <span>
                            <strong className="font-mono">{p.receiptNumber}</strong> · {p.retailerName} ({p.mode})
                          </span>
                          <span className="font-mono font-bold text-emerald-700 tabular-nums">
                            ₹{p.amount.toLocaleString('en-IN')} · {p.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-black text-slate-900 text-sm mb-2">
                      फॉलो-अप इतिहास ({selectedFollowUps.length})
                    </h4>
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {selectedFollowUps.map((f) => (
                        <div
                          key={f.id}
                          className="p-2.5 rounded-xl bg-amber-50/50 border border-amber-200 flex justify-between"
                        >
                          <span>
                            <strong>{f.retailerName}</strong> ({f.method}) · {f.reason}
                          </span>
                          <span className="font-mono font-bold text-slate-700">
                            {f.followUpDate} {f.followUpTime} · {f.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: DAY CLOSINGS, EXPENSES & LOGIN SESSION HISTORY */}
              {drillTab === 'CLOSINGS_LOGINS' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5 text-xs">
                  <div>
                    <h4 className="font-black text-slate-900 text-sm mb-2">
                      डे क्लोजिंग व कैश हैंडओवर ({selectedClosings.length})
                    </h4>
                    <div className="space-y-2">
                      {selectedClosings.map((c) => (
                        <div
                          key={c.id}
                          className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <p className="font-bold text-slate-900">
                              {c.date} · {c.visitedShops}/{c.totalAssignedShops} विज़िट · {c.ordersCount} ऑर्डर (₹
                              {c.totalOrderValue.toLocaleString('en-IN')})
                            </p>
                            <p className="text-slate-600">
                              Cash: ₹{c.cashCollected.toLocaleString('en-IN')} · UPI: ₹
                              {c.upiCollected.toLocaleString('en-IN')} · KM: {c.kmTravelled || 0}
                            </p>
                          </div>
                          {c.status !== 'VERIFIED_BY_ADMIN' ? (
                            <button
                              type="button"
                              onClick={() => verifyDayClosing(c.id)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                            >
                              Verify Handover
                            </button>
                          ) : (
                            <span className="text-emerald-700 font-bold">✓ Verified</span>
                          )}
                        </div>
                      ))}
                      {selectedClosings.length === 0 && (
                        <p className="text-slate-400">कोई डे क्लोजिंग रिपोर्ट नहीं मिली।</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-black text-slate-900 text-sm mb-2">
                      फ्यूल व दैनिक खर्च ({selectedExpenses.length})
                    </h4>
                    <div className="space-y-1.5">
                      {selectedExpenses.map((ex) => (
                        <div key={ex.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between">
                          <span>
                            {ex.date} · {ex.category} ({ex.kmDriven || 0} KM) — {ex.description}
                          </span>
                          <span className="font-mono font-bold tabular-nums">
                            ₹{ex.amount.toLocaleString('en-IN')} ({ex.status})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-black text-slate-900 text-sm mb-2 flex items-center gap-1.5">
                      <MonitorSmartphone className="w-4 h-4 text-indigo-600" />
                      <span>लॉगिन सेशन व डिवाइस इतिहास ({selectedSalesman.loginHistory?.length || 0})</span>
                    </h4>
                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left">
                        <thead className="bg-slate-50 font-bold text-[11px] text-slate-600 border-b border-slate-200">
                          <tr>
                            <th className="py-2 px-3">तारीख व समय</th>
                            <th className="py-2 px-3">लॉगिन विधि</th>
                            <th className="py-2 px-3">डिवाइस / ब्राउज़र</th>
                            <th className="py-2 px-3">IP</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {(selectedSalesman.loginHistory || []).map((log, idx) => (
                            <tr key={`${log.timestamp}-${idx}`}>
                              <td className="py-2 px-3 font-mono">
                                {new Date(log.timestamp).toLocaleString()}
                              </td>
                              <td className="py-2 px-3 font-bold text-indigo-700">{log.method}</td>
                              <td className="py-2 px-3 text-slate-600 truncate max-w-xs">{log.device}</td>
                              <td className="py-2 px-3 font-mono text-slate-500">{log.ip || '-'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 6: SALESMAN COMPARISON REPORT */}
              {drillTab === 'COMPARISON' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 text-xs">
                  <h4 className="font-black text-slate-900 text-sm">
                    सेल्समैन प्रदर्शन तुलनात्मक रिपोर्ट (Salesman Comparison Report)
                  </h4>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 font-bold text-[11px] text-slate-600 border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">सेल्समैन</th>
                          <th className="py-2.5 px-3 text-right">दुकानें</th>
                          <th className="py-2.5 px-3 text-right">विज़िट / प्रोडक्टिव</th>
                          <th className="py-2.5 px-3 text-right">ऑर्डर्स (फोटो)</th>
                          <th className="py-2.5 px-3 text-right">डिलीवर</th>
                          <th className="py-2.5 px-3 text-right">वसूली (₹)</th>
                          <th className="py-2.5 px-3 text-right">विज़िट %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                        {salesmen.map((s) => {
                          const sShops = getSalesmanShops(s).length;
                          const sVisits = shopVisits.filter((v) => v.salesmanId === s.id);
                          const prodVisits = sVisits.filter((v) => v.isProductive).length;
                          const sOrders = orders.filter((o) => o.salesmanId === s.id);
                          const photoCount = sOrders.filter((o) => o.orderMode === 'PHOTO').length;
                          const delivCount = sOrders.filter((o) => o.status === 'DELIVERED').length;
                          const collAmt = payments
                            .filter(
                              (p) =>
                                p.collectorId === s.id &&
                                p.status !== 'REJECTED' &&
                                p.status !== 'REVERSED'
                            )
                            .reduce((sum, p) => sum + p.amount, 0);
                          const targetPct = Math.round(
                            (sVisits.length / Math.max(1, s.dailyVisitTarget || 12)) * 100
                          );
                          return (
                            <tr key={s.id} className="hover:bg-slate-50">
                              <td className="py-2.5 px-3 font-sans">
                                <div className="font-bold text-slate-900">{s.name}</div>
                                <div className="text-[10px] text-slate-500">{s.employeeId}</div>
                              </td>
                              <td className="py-2.5 px-3 text-right">{sShops}</td>
                              <td className="py-2.5 px-3 text-right">
                                {sVisits.length} / <span className="text-emerald-700 font-bold">{prodVisits}</span>
                              </td>
                              <td className="py-2.5 px-3 text-right">{sOrders.length} ({photoCount})</td>
                              <td className="py-2.5 px-3 text-right font-bold text-indigo-700">
                                {delivCount}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold text-emerald-700">
                                ₹{collAmt.toLocaleString('en-IN')}
                              </td>
                              <td className="py-2.5 px-3 text-right font-bold">{targetPct}%</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* CREATE / EDIT SALESMAN FULL PROFILE MODAL */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-4xl max-h-[92vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden text-xs">
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-black text-base">
                  {editingId ? 'सेल्समैन प्रोफाइल व KYC एडिट' : 'नया सेल्समैन पंजीकरण (Complete Profile & KYC)'}
                </h3>
                <p className="text-[11px] text-slate-300">
                  Employee ID, Email OTP लॉगिन, गांव-वार दुकानें व मासिक टारगेट निर्धारित करें
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-5 overflow-y-auto space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Employee ID *</label>
                  <input
                    type="text"
                    required
                    value={form.employeeId}
                    onChange={(e) => setForm((f) => ({ ...f, employeeId: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Login Username *</label>
                  <input
                    type="text"
                    required
                    value={form.username}
                    onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {editingId ? 'नया पासवर्ड (खाली छोड़ें यदि न बदलना हो)' : 'पासवर्ड *'}
                  </label>
                  <input
                    type="text"
                    required={!editingId}
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    placeholder="Min 6 chars"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">पूरा नाम (Full Name) *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">पिता का नाम (Father Name)</label>
                  <input
                    type="text"
                    value={form.fatherName}
                    onChange={(e) => setForm((f) => ({ ...f, fatherName: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">जन्म तिथि (DOB Optional)</label>
                  <input
                    type="date"
                    value={form.dob}
                    onChange={(e) => setForm((f) => ({ ...f, dob: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">मोबाइल नंबर (संपर्क) *</label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value.replace(/\D/g, '') }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">वैकल्पिक मोबाइल नंबर</label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={form.alternatePhone}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, alternatePhone: e.target.value.replace(/\D/g, '') }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">पंजीकृत Email ID (OTP लॉगिन) *</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              {/* Address Block */}
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 border-t border-slate-100 pt-4">
                <div className="col-span-2 sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">पूरा पता</label>
                  <input
                    type="text"
                    value={form.address}
                    onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">गांव / शहर</label>
                  <input
                    type="text"
                    value={form.village}
                    onChange={(e) => setForm((f) => ({ ...f, village: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">तहसील</label>
                  <input
                    type="text"
                    value={form.tehsil}
                    onChange={(e) => setForm((f) => ({ ...f, tehsil: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">जिला / राज्य</label>
                  <input
                    type="text"
                    value={form.district}
                    onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PIN Code</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={form.pincode}
                    onChange={(e) => setForm((f) => ({ ...f, pincode: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              </div>

              {/* KYC & Employment */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-slate-100 pt-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">PAN नंबर व दस्तावेज़</label>
                  <input
                    type="text"
                    maxLength={10}
                    placeholder="ABCDE1234F"
                    value={form.panCard}
                    onChange={(e) => setForm((f) => ({ ...f, panCard: e.target.value.toUpperCase() }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono uppercase mb-1.5"
                  />
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 cursor-pointer font-bold">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{form.panDocUrl ? 'PAN अपलोडेड ✓' : 'PAN अपलोड करें'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'panDocUrl')}
                    />
                  </label>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Aadhaar नंबर व दस्तावेज़</label>
                  <input
                    type="text"
                    placeholder="XXXX XXXX 1234"
                    value={form.aadharCard}
                    onChange={(e) => setForm((f) => ({ ...f, aadharCard: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono mb-1.5"
                  />
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 cursor-pointer font-bold">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{form.aadharDocUrl ? 'Aadhaar अपलोडेड ✓' : 'Aadhaar अपलोड करें'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e, 'aadharDocUrl')}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">जॉइनिंग</label>
                    <input
                      type="date"
                      value={form.joiningDate}
                      onChange={(e) => setForm((f) => ({ ...f, joiningDate: e.target.value }))}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">वेतन (₹)</label>
                    <input
                      type="number"
                      value={form.salary}
                      onChange={(e) => setForm((f) => ({ ...f, salary: Number(e.target.value) }))}
                      className="w-full px-2.5 py-2 rounded-xl border border-slate-300 font-mono"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">पद (Designation)</label>
                    <input
                      type="text"
                      value={form.designation}
                      onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300"
                    />
                  </div>
                </div>
              </div>

              {/* Beat, Villages & Assigned Shops */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-100 pt-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">असाइंड बीट (Beat)</label>
                  <select
                    value={form.assignedBeat}
                    onChange={(e) => setForm((f) => ({ ...f, assignedBeat: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                  >
                    {beats.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <label className="block font-bold text-slate-700 mt-3 mb-1">
                    असाइंड गांव (कौमा से अलग करें — जैसे Sitapur Market, Ramnagar, Hardua)
                  </label>
                  <input
                    type="text"
                    value={form.assignedVillagesText}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, assignedVillagesText: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    असाइंड दुकानें चुनें ({form.assignedShopIds.length} चयनित)
                  </label>
                  <div className="max-h-36 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1">
                    {retailers.map((r) => {
                      const checked = form.assignedShopIds.includes(r.id);
                      return (
                        <label
                          key={r.id}
                          className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setForm((f) => ({
                                ...f,
                                assignedShopIds: checked
                                  ? f.assignedShopIds.filter((id) => id !== r.id)
                                  : [...f.assignedShopIds, r.id],
                              }))
                            }
                          />
                          <span className="font-semibold text-slate-800">{r.shopName}</span>
                          <span className="text-slate-400">({r.village})</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Targets Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 border-t border-slate-100 pt-4 font-mono">
                <div>
                  <label className="block font-bold text-slate-700 mb-1 font-sans">दैनिक विज़िट</label>
                  <input
                    type="number"
                    value={form.dailyVisitTarget}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, dailyVisitTarget: Number(e.target.value) }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1 font-sans">दैनिक सेल</label>
                  <input
                    type="number"
                    value={form.dailySalesTarget}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, dailySalesTarget: Number(e.target.value) }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1 font-sans">साप्ताहिक सेल</label>
                  <input
                    type="number"
                    value={form.weeklySalesTarget}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, weeklySalesTarget: Number(e.target.value) }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1 font-sans">मासिक सेल</label>
                  <input
                    type="number"
                    value={form.monthlyTarget}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, monthlyTarget: Number(e.target.value) }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1 font-sans">मासिक वसूली</label>
                  <input
                    type="number"
                    value={form.monthlyCollectionTarget}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, monthlyCollectionTarget: Number(e.target.value) }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1 font-sans">नई दुकानें</label>
                  <input
                    type="number"
                    value={form.newRetailerTarget}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, newRetailerTarget: Number(e.target.value) }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-xs cursor-pointer"
                >
                  {editingId ? 'बदलाव सेव करें' : 'सेल्समैन जोड़ें'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TRANSFER SHOPS MODAL */}
      {transferModalOpen && selectedSalesman && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4 text-xs">
            <h3 className="font-black text-slate-900 text-sm">
              {selectedSalesman.name} की दुकानें दूसरे सेल्समैन को स्थानांतरित करें
            </h3>
            <p className="text-slate-500">
              ध्यान दें: पुराने सभी ऑर्डर्स, विज़िट्स और पेमेंट्स रिकॉर्ड सुरक्षित रहेंगे — केवल आगे की दुकान असाइनमेंट बदलेगी।
            </p>
            <div>
              <label className="block font-bold text-slate-700 mb-1">नया सेल्समैन चुनें:</label>
              <select
                value={transferTargetId}
                onChange={(e) => setTransferTargetId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
              >
                {salesmen
                  .filter((o) => o.id !== selectedSalesman.id)
                  .map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.employeeId || o.username})
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTransferModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                disabled={!transferTargetId}
                onClick={handleConfirmTransfer}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                स्थानांतरित करें ({transferShopIds.length} दुकानें)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
