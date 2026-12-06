import React, { useState } from 'react';
import {
  Store,
  Plus,
  Edit,
  Trash2,
  History,
  Search,
  X,
  Save,
  AlertTriangle,
  Lock,
  Unlock,
  Filter,
  KeyRound,
  Copy,
  CheckCircle2,
  IndianRupee,
  Upload,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Retailer, CustomerCategory, isAdminRole } from '../../types';
import { RetailerHistoryModal } from './RetailerHistoryModal';
import { BulkImportModal } from '../common/BulkImportModal';

interface AdminRetailersTabProps {
  onViewOrderInvoice: (order: any) => void;
  initialFilter?: 'ALL' | 'ACTIVE' | 'HOLD' | 'PENDING_APPROVAL';
}

const HOLD_MODE_LABELS: Record<string, string> = {
  ACTIVE: 'Active (सामान्य)',
  ORDER_HOLD: 'Order Hold (नया ऑर्डर बंद)',
  TEMPORARY_HOLD: 'Temporary Hold (तिथि-सीमित होल्ड)',
  PAYMENT_HOLD: 'Payment Hold (बकाया होल्ड)',
  CREDIT_HOLD: 'Credit Hold (क्रेडिट बंद)',
  LOGIN_BLOCK: 'Login Blocked (लॉगिन बंद)',
  INACTIVE_CLOSED: 'Inactive / Closed (स्थायी बंद)',
};

export const AdminRetailersTab: React.FC<AdminRetailersTabProps> = ({
  onViewOrderInvoice,
  initialFilter = 'ALL',
}) => {
  const {
    currentUser,
    retailers,
    beats,
    villages,
    orders,
    payments,
    returns,
    openingBalanceHistory,
    addRetailer,
    updateRetailer,
    updateRetailerStatus,
    updateRetailerOpeningBalance,
    resetRetailerPassword,
    deleteRetailer,
    setRetailerRestriction,
    updateRetailerCreditSettings,
    updateBusyOutstanding,
  } = useApp();

  const canBulkShopImport =
    isAdminRole(currentUser.role) || (currentUser.role === 'BILLER' && currentUser.billerPermissions?.bulkShopImport === true);
  const canManageOpeningBalance =
    isAdminRole(currentUser.role) || (currentUser.role === 'BILLER' && currentUser.billerPermissions?.openingBalanceManage === true);
  const activeVillages = villages.filter((v) => v.isActive !== false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBeatFilter, setSelectedBeatFilter] = useState('ALL');
  const [holdFilter, setHoldFilter] = useState<string>(initialFilter);
  const [resetBanner, setResetBanner] = useState<{ shopName: string; loginId: string; tempPassword: string } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkShopModal, setShowBulkShopModal] = useState(false);
  const [editingRetailer, setEditingRetailer] = useState<Retailer | null>(null);
  const [historyRetailer, setHistoryRetailer] = useState<Retailer | null>(null);
  const [deleteTargetRetailer, setDeleteTargetRetailer] = useState<Retailer | null>(null);

  // Opening Balance modal
  const [obTarget, setObTarget] = useState<Retailer | null>(null);
  const [obForm, setObForm] = useState({
    openingBalance: 0,
    openingBalanceType: 'DEBIT' as 'DEBIT' | 'CREDIT' | 'NONE',
    asOnDate: new Date().toISOString().slice(0, 10),
    remarks: '',
  });
  const [savingOb, setSavingOb] = useState(false);

  // Credit Customer Management & Manual BUSY Sync
  const [creditTarget, setCreditTarget] = useState<Retailer | null>(null);
  const [creditForm, setCreditForm] = useState({
    paymentType: 'CREDIT' as 'CASH' | 'CREDIT' | 'PARTIAL',
    creditFacilityEnabled: true,
    creditLimit: 25000,
    allowedCreditDays: 15,
    creditOrderPermission: true,
    allowAdvancePayment: false,
    creditStartDate: '',
    creditReviewDate: '',
    specialCreditInstructions: '',
    temporaryCreditHold: false,
    temporaryCreditHoldReason: '',
    busyOutstandingAmount: 0,
    busySyncNote: '',
  });

  // 7-Mode Hold Restriction Modal & Hold History Modal
  const [holdTarget, setHoldTarget] = useState<Retailer | null>(null);
  const [holdHistoryTarget, setHoldHistoryTarget] = useState<Retailer | null>(null);
  const [holdForm, setHoldForm] = useState({
    mode: 'ORDER_HOLD' as NonNullable<Retailer['holdMode']>,
    reason: '',
    releaseCondition: '',
    holdStartDate: new Date().toISOString().slice(0, 10),
    holdEndDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    allowCashOnlyOverride: false,
    creditLimit: 25000,
  });

  const [formData, setFormData] = useState({
    shopName: '',
    ownerName: '',
    phone: '',
    alternatePhone: '',
    whatsappNumber: '',
    email: '',
    villageId: '',
    village: '',
    pincode: '',
    district: '',
    tehsil: '',
    address: '',
    beatId: beats[0]?.id || '',
    category: 'RETAILER' as CustomerCategory,
    creditLimit: 25000,
    gstNumber: '',
    panCard: '',
    aadharCard: '',
    remarks: '',
  });

  const openAddModal = () => {
    const firstVil = activeVillages[0];
    setFormData({
      shopName: '',
      ownerName: '',
      phone: '',
      alternatePhone: '',
      whatsappNumber: '',
      email: '',
      villageId: firstVil?.id || '',
      village: firstVil?.name || '',
      pincode: firstVil?.pincode || '',
      district: firstVil?.district || '',
      tehsil: firstVil?.tehsil || '',
      address: '',
      beatId: firstVil?.beatId || beats[0]?.id || '',
      category: 'RETAILER',
      creditLimit: 25000,
      gstNumber: '',
      panCard: '',
      aadharCard: '',
      remarks: '',
    });
    setShowAddModal(true);
  };

  const openEditModal = (r: Retailer) => {
    const matchedVil =
      activeVillages.find((v) => v.id === r.villageId) ||
      activeVillages.find((v) => v.name.toLowerCase() === (r.village || '').toLowerCase());
    setEditingRetailer(r);
    setFormData({
      shopName: r.shopName,
      ownerName: r.ownerName,
      phone: r.phone,
      alternatePhone: r.alternatePhone || '',
      whatsappNumber: r.whatsappNumber || r.phone,
      email: r.email || '',
      villageId: matchedVil?.id || r.villageId || '',
      village: matchedVil?.name || r.village,
      pincode: r.pincode || matchedVil?.pincode || '',
      district: r.district || matchedVil?.district || '',
      tehsil: r.tehsil || matchedVil?.tehsil || '',
      address: r.address,
      beatId: r.beatId || '',
      category: r.category,
      creditLimit: r.creditLimit,
      gstNumber: r.gstNumber || '',
      panCard: r.panCard || r.panNumber || '',
      aadharCard: r.aadharCard || r.aadharNumber || '',
      remarks: r.remarks || '',
    });
  };

  const handleSaveNew = async (e: React.FormEvent) => {
    e.preventDefault();
    const matchedVil = activeVillages.find((v) => v.id === formData.villageId);
    const res = await addRetailer({
      shopName: formData.shopName.trim(),
      ownerName: formData.ownerName.trim(),
      phone: formData.phone.trim(),
      alternatePhone: formData.alternatePhone.trim() || undefined,
      whatsappNumber: formData.whatsappNumber.trim() || formData.phone.trim(),
      email: formData.email.trim() || undefined,
      villageId: matchedVil?.id || formData.villageId || undefined,
      village: matchedVil?.name || formData.village.trim(),
      pincode: formData.pincode.replace(/\D/g, '').slice(0, 6) || matchedVil?.pincode || undefined,
      district: formData.district.trim() || matchedVil?.district || undefined,
      tehsil: formData.tehsil.trim() || matchedVil?.tehsil || undefined,
      address: formData.address.trim(),
      beatId: formData.beatId || matchedVil?.beatId || '',
      category: formData.category,
      creditLimit: Number(formData.creditLimit) || 0,
      currentDue: 0,
      lat: 23.1815,
      lng: 79.9864,
      gstNumber: formData.gstNumber.trim() || undefined,
      panCard: formData.panCard.trim() || undefined,
      aadharCard: formData.aadharCard.trim() || undefined,
      remarks: formData.remarks.trim() || undefined,
      status: 'APPROVED',
      applicationStatus: 'APPROVED',
      registrationSource: isAdminRole(currentUser.role) ? 'ADMIN' : 'BILLER',
    });
    if (!res.success) {
      setFeedback(res.error || 'Failed to add shopkeeper');
      return;
    }
    setShowAddModal(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRetailer) return;
    const matchedVil = activeVillages.find((v) => v.id === formData.villageId);

    await updateRetailer(editingRetailer.id, {
      shopName: formData.shopName.trim(),
      ownerName: formData.ownerName.trim(),
      phone: formData.phone.trim(),
      alternatePhone: formData.alternatePhone.trim() || undefined,
      whatsappNumber: formData.whatsappNumber.trim(),
      email: formData.email.trim() || undefined,
      villageId: matchedVil?.id || formData.villageId || undefined,
      village: matchedVil?.name || formData.village.trim(),
      pincode: formData.pincode.replace(/\D/g, '').slice(0, 6) || matchedVil?.pincode || undefined,
      district: formData.district.trim() || matchedVil?.district || undefined,
      tehsil: formData.tehsil.trim() || matchedVil?.tehsil || undefined,
      address: formData.address.trim(),
      beatId: formData.beatId,
      category: formData.category,
      creditLimit: Number(formData.creditLimit) || 0,
      gstNumber: formData.gstNumber.trim() || undefined,
      panCard: formData.panCard.trim() || undefined,
      aadharCard: formData.aadharCard.trim() || undefined,
      remarks: formData.remarks.trim() || undefined,
    });
    setEditingRetailer(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetRetailer) return;
    await deleteRetailer(deleteTargetRetailer.id);
    setDeleteTargetRetailer(null);
  };

  const handleResetPassword = async (r: Retailer) => {
    const res = await resetRetailerPassword(r.id);
    if (res) {
      setResetBanner({
        shopName: r.shopName,
        loginId: res.loginId,
        tempPassword: res.tempPassword,
      });
    }
  };

  const openHoldModal = (r: Retailer) => {
    setHoldTarget(r);
    setHoldForm({
      mode: r.holdMode || (r.status === 'BLOCKED' ? 'LOGIN_BLOCK' : r.orderLocked ? 'ORDER_HOLD' : 'ACTIVE'),
      reason: r.manualHoldReason || r.orderLockReason || r.fullLockReason || '',
      releaseCondition: r.manualHoldReleaseCondition || r.orderUnlockCondition || '',
      holdStartDate: r.holdStartDate || new Date().toISOString().slice(0, 10),
      holdEndDate: r.holdEndDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      allowCashOnlyOverride: Boolean(r.allowCashOnlyOverride),
      creditLimit: r.creditLimit,
    });
  };

  const handleApplyHold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holdTarget) return;
    if (holdForm.mode !== 'ACTIVE' && !holdForm.reason.trim()) {
      return;
    }
    const res = await setRetailerRestriction(holdTarget.id, {
      mode: holdForm.mode,
      active: holdForm.mode !== 'ACTIVE',
      reason: holdForm.reason.trim() || 'Restored to Active',
      releaseCondition: holdForm.releaseCondition.trim() || undefined,
      holdStartDate: holdForm.mode === 'TEMPORARY_HOLD' ? holdForm.holdStartDate : undefined,
      holdEndDate: holdForm.mode === 'TEMPORARY_HOLD' ? holdForm.holdEndDate : undefined,
      allowCashOnlyOverride: holdForm.mode === 'CREDIT_HOLD' ? holdForm.allowCashOnlyOverride : undefined,
      creditLimit: holdForm.creditLimit,
    });
    if (res.success) {
      setFeedback(`${holdTarget.shopName} की होल्ड स्थिति (${HOLD_MODE_LABELS[holdForm.mode]}) अपडेट हो गई।`);
      setTimeout(() => setFeedback(null), 4000);
      setHoldTarget(null);
    }
  };

  const filteredRetailers = retailers.filter(r => {
    const q = searchQuery.toLowerCase();
    const matchQuery =
      r.shopName.toLowerCase().includes(q) ||
      r.ownerName.toLowerCase().includes(q) ||
      r.phone.includes(q) ||
      r.village.toLowerCase().includes(q) ||
      (r.retailerCode && r.retailerCode.toLowerCase().includes(q));
    const matchBeat = selectedBeatFilter === 'ALL' || r.beatId === selectedBeatFilter;
    const effHold = r.holdMode || (r.status === 'BLOCKED' ? 'LOGIN_BLOCK' : r.orderLocked ? 'ORDER_HOLD' : 'ACTIVE');
    let matchHold = true;
    if (holdFilter === 'PENDING_APPROVAL') matchHold = r.status === 'PENDING_APPROVAL';
    else if (holdFilter === 'HOLD') matchHold = effHold !== 'ACTIVE' || r.status === 'BLOCKED' || Boolean(r.manualHold) || Boolean(r.orderLocked);
    else if (holdFilter === 'ACTIVE') matchHold = r.status === 'APPROVED' && effHold === 'ACTIVE' && !r.manualHold && !r.orderLocked;
    else if (holdFilter !== 'ALL') matchHold = effHold === holdFilter;
    return matchQuery && matchBeat && matchHold;
  });

  const maskDoc = (val?: string) => {
    if (!val) return '';
    if (val.length <= 4) return val;
    return `${'*'.repeat(Math.max(0, val.length - 4))}${val.slice(-4)}`;
  };

  const renderFormFields = (isEdit: boolean) => (
    <>
      <div>
        <label className="block font-bold text-slate-700 mb-1">दुकान / स्टोर का नाम *</label>
        <input
          type="text"
          required
          placeholder="उदा. माँ भवानी किराना स्टोर्स"
          value={formData.shopName}
          onChange={e => setFormData(prev => ({ ...prev, shopName: e.target.value }))}
          className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-900"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block font-bold text-slate-700 mb-1">मालिक / प्रोपराइटर का नाम *</label>
          <input
            type="text"
            required
            placeholder="उदा. रमेश कुमार"
            value={formData.ownerName}
            onChange={e => setFormData(prev => ({ ...prev, ownerName: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">ग्राहक श्रेणी (Category)</label>
          <select
            value={formData.category}
            onChange={e => setFormData(prev => ({ ...prev, category: e.target.value as CustomerCategory }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
          >
            <option value="RETAILER">RETAILER (रिटेलर)</option>
            <option value="WHOLESALER">WHOLESALER (थोक व्यापारी)</option>
            <option value="SUPER_STOCKIST">SUPER_STOCKIST (सुपर स्टॉकिस्ट)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block font-bold text-slate-700 mb-1">कॉलिंग मोबाइल नंबर *</label>
          <input
            type="tel"
            required
            maxLength={10}
            value={formData.phone}
            onChange={e => setFormData(prev => ({ ...prev, phone: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">व्हाट्सएप नंबर</label>
          <input
            type="tel"
            maxLength={10}
            value={formData.whatsappNumber}
            onChange={e => setFormData(prev => ({ ...prev, whatsappNumber: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block font-bold text-slate-700 mb-1">गाँव (Village Master Dropdown) *</label>
          <select
            required
            value={formData.villageId}
            onChange={e => {
              const vid = e.target.value;
              const v = activeVillages.find((item) => item.id === vid);
              setFormData(prev => ({
                ...prev,
                villageId: vid,
                village: v?.name || prev.village,
                pincode: v?.pincode || prev.pincode,
                district: v?.district || prev.district,
                tehsil: v?.tehsil || prev.tehsil,
                beatId: v?.beatId || prev.beatId,
              }));
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
          >
            <option value="">-- Village Master से चुनें --</option>
            {activeVillages.map(v => (
              <option key={v.id} value={v.id}>
                {v.name}{v.pincode ? ` (${v.pincode})` : ''}{v.tehsil ? ` · ${v.tehsil}` : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">PIN Code (6-Digit) *</label>
          <input
            type="text"
            required
            maxLength={6}
            value={formData.pincode}
            onChange={e => setFormData(prev => ({ ...prev, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
            placeholder="261001"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block font-bold text-slate-700 mb-1">आंतरिक बीट (Internal Beat - Optional)</label>
          <select
            value={formData.beatId}
            onChange={e => setFormData(prev => ({ ...prev, beatId: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
          >
            <option value="">-- Optional / Auto --</option>
            {beats.map(b => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.dayOfWeek})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">क्रेडिट लिमिट (₹)</label>
          <input
            type="number"
            value={formData.creditLimit}
            onChange={e => setFormData(prev => ({ ...prev, creditLimit: Number(e.target.value) || 0 }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
          />
        </div>
      </div>

      <div>
        <label className="block font-bold text-slate-700 mb-1">पूरा पता *</label>
        <input
          type="text"
          required
          value={formData.address}
          onChange={e => setFormData(prev => ({ ...prev, address: e.target.value }))}
          className="w-full px-3 py-2 rounded-xl border border-slate-300"
        />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="block font-bold text-slate-700 mb-1">GSTIN</label>
          <input
            type="text"
            value={formData.gstNumber}
            onChange={e => setFormData(prev => ({ ...prev, gstNumber: e.target.value }))}
            placeholder="23XXXXX..."
            className="w-full px-2.5 py-2 rounded-xl border border-slate-300 font-mono uppercase"
          />
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">PAN Card</label>
          <input
            type="text"
            value={formData.panCard}
            onChange={e => setFormData(prev => ({ ...prev, panCard: e.target.value }))}
            placeholder="ABCDE1234F"
            className="w-full px-2.5 py-2 rounded-xl border border-slate-300 font-mono uppercase"
          />
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">Aadhaar</label>
          <input
            type="text"
            value={formData.aadharCard}
            onChange={e => setFormData(prev => ({ ...prev, aadharCard: e.target.value }))}
            placeholder="XXXX-XXXX-1234"
            className="w-full px-2.5 py-2 rounded-xl border border-slate-300 font-mono"
          />
        </div>
      </div>

      <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => (isEdit ? setEditingRetailer(null) : setShowAddModal(false))}
          className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
        >
          रद्द करें
        </button>
        <button
          type="submit"
          className={`px-5 py-2 rounded-xl font-black shadow-xs transition flex items-center gap-1.5 cursor-pointer ${
            isEdit ? 'bg-amber-500 hover:bg-amber-600 text-slate-950' : 'bg-slate-900 hover:bg-slate-800 text-white'
          }`}
        >
          {isEdit ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{isEdit ? 'अपडेट सुरक्षित करें' : 'दुकानदार सुरक्षित करें'}</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
            <Store className="w-5 h-5 text-indigo-600" />
            <span>दुकानदार मास्टर व KYC प्रबंधन (Retailers & Passwords)</span>
          </h3>
          <p className="text-xs text-slate-500">
            दुकानदार जोड़ें, आवेदन स्थिति बदलें, पासवर्ड रीसेट करें, KYC व खाता-बही इतिहास देखें
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canBulkShopImport && (
            <button
              type="button"
              onClick={() => setShowBulkShopModal(true)}
              className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Bulk Shop Import</span>
            </button>
          )}
          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ नया दुकानदार जोड़ें</span>
          </button>
        </div>
      </div>

      {resetBanner && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              <strong>{resetBanner.shopName}</strong> का अस्थायी पासवर्ड तैयार: लॉगिन ID{' '}
              <strong className="font-mono">{resetBanner.loginId}</strong> · नया पासवर्ड{' '}
              <strong className="font-mono">{resetBanner.tempPassword}</strong> (लॉगिन पर बदलना अनिवार्य)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(
                  `लॉगिन ID: ${resetBanner.loginId}, अस्थायी पासवर्ड: ${resetBanner.tempPassword}`
                );
              }}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" /> कॉपी
            </button>
            <button
              type="button"
              onClick={() => setResetBanner(null)}
              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 font-bold cursor-pointer"
            >
              बंद
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
          {feedback}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="दुकान, कोड, मालिक, फोन, गाँव खोजें..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={holdFilter}
            onChange={e => setHoldFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">सभी होल्ड स्टेटस</option>
            <option value="ACTIVE">केवल Active</option>
            <option value="HOLD">कोई भी Hold / Lock</option>
            <option value="PENDING_APPROVAL">Pending Registrations</option>
            <option value="ORDER_HOLD">Order Hold</option>
            <option value="TEMPORARY_HOLD">Temporary Hold</option>
            <option value="PAYMENT_HOLD">Payment Hold</option>
            <option value="CREDIT_HOLD">Credit Hold</option>
            <option value="LOGIN_BLOCK">Login Blocked</option>
            <option value="INACTIVE_CLOSED">Inactive / Closed</option>
          </select>
          <select
            value={selectedBeatFilter}
            onChange={e => setSelectedBeatFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium text-slate-700"
          >
            <option value="ALL">सभी बीट्स (All Beats)</option>
            {beats.map(b => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.dayOfWeek})
              </option>
            ))}
          </select>
          <span className="text-xs font-mono font-bold text-slate-500 ml-2 tabular-nums">
            कुल: {filteredRetailers.length} स्टोर्स
          </span>
        </div>
      </div>

      {/* Mobile Card List (< md) */}
      <div className="md:hidden space-y-2.5">
        {filteredRetailers.map(r => (
          <div key={r.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-slate-900 truncate">
                  {r.shopName}{' '}
                  {r.retailerCode && (
                    <span className="font-mono text-[10px] text-indigo-600">({r.retailerCode})</span>
                  )}
                </div>
                <div className="text-[11px] text-slate-600">{r.ownerName} · {r.village}</div>
                <div className="text-[10px] text-slate-500 font-mono">{r.beatId}</div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                  r.status === 'APPROVED' && (!r.holdMode || r.holdMode === 'ACTIVE')
                    ? 'bg-emerald-100 text-emerald-800'
                    : r.status === 'BLOCKED' || (r.holdMode && r.holdMode !== 'ACTIVE')
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {r.holdMode && r.holdMode !== 'ACTIVE' ? r.holdMode : r.status}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-white border border-slate-200 font-mono tabular-nums">
              <div>
                <span className="text-[10px] font-sans text-slate-500 block">बकाया</span>
                <span className="font-bold text-rose-600">₹{r.currentDue.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-[10px] font-sans text-slate-500 block">लिमिट</span>
                <span className="font-bold text-slate-800">₹{(r.creditLimit ?? 0).toLocaleString('en-IN')}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`tel:${r.phone}`}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-mono font-bold text-slate-700 inline-flex items-center gap-1"
              >
                +91 {r.phone}
              </a>
              <select
                value={r.applicationStatus || (r.status === 'APPROVED' ? 'APPROVED' : 'PENDING')}
                onChange={e =>
                  updateRetailerStatus(r.id, e.target.value as Retailer['applicationStatus'])
                }
                className="min-h-[38px] px-2 py-1 rounded-lg border border-slate-300 text-[11px] bg-white font-semibold"
              >
                <option value="PENDING">PENDING</option>
                <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                <option value="MORE_INFO_REQUIRED">MORE_INFO_REQUIRED</option>
                <option value="APPROVED">APPROVED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/80">
              <button
                type="button"
                onClick={() => setHistoryRetailer(r)}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <History className="w-3.5 h-3.5" /> इतिहास
              </button>
              <button
                type="button"
                onClick={() => openEditModal(r)}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Edit className="w-3.5 h-3.5" /> एडिट
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreditTarget(r);
                  setCreditForm({
                    paymentType: r.paymentType || 'CREDIT',
                    creditFacilityEnabled: r.creditFacilityEnabled !== false,
                    creditLimit: r.creditLimit || 25000,
                    allowedCreditDays: r.allowedCreditDays ?? 15,
                    creditOrderPermission: r.creditOrderPermission !== false,
                    allowAdvancePayment: Boolean(r.allowAdvancePayment),
                    creditStartDate: r.creditStartDate || '',
                    creditReviewDate: r.creditReviewDate || '',
                    specialCreditInstructions: r.specialCreditInstructions || '',
                    temporaryCreditHold: Boolean(r.temporaryCreditHold),
                    temporaryCreditHoldReason: r.temporaryCreditHoldReason || '',
                    busyOutstandingAmount: r.busyOutstandingAmount ?? r.currentDue ?? 0,
                    busySyncNote: '',
                  });
                }}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-indigo-50 text-indigo-800 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <IndianRupee className="w-3.5 h-3.5" /> क्रेडिट/BUSY
              </button>
              {canManageOpeningBalance && (
                <button
                  type="button"
                  onClick={() => {
                    setObTarget(r);
                    setObForm({
                      openingBalance: r.openingBalance ?? 0,
                      openingBalanceType: r.openingBalanceType || 'DEBIT',
                      asOnDate: r.openingBalanceAsOnDate || new Date().toISOString().slice(0, 10),
                      remarks: r.openingBalanceRemarks || '',
                    });
                  }}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Wallet className="w-3.5 h-3.5" /> OB
                </button>
              )}
              <button
                type="button"
                onClick={() => handleResetPassword(r)}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-purple-50 text-purple-700 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" /> पासवर्ड
              </button>
              <button
                type="button"
                onClick={() => openHoldModal(r)}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-slate-200 text-slate-800 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                {r.holdMode && r.holdMode !== 'ACTIVE' ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />} Hold
              </button>
              <button
                type="button"
                onClick={() => setDeleteTargetRetailer(r)}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
            <tr>
              <th className="p-3">दुकान व KYC</th>
              <th className="p-3">प्रोपराइटर व फोन</th>
              <th className="p-3">गाँव / बीट</th>
              <th className="p-3 text-right">लिमिट / बकाया</th>
              <th className="p-3 text-center">आवेदन / खाता स्थिति</th>
              <th className="p-3 text-center">कार्रवाई (Actions)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredRetailers.map(r => (
              <tr key={r.id} className="hover:bg-slate-50/80 transition">
                <td className="p-3">
                  <div className="font-bold text-slate-900">
                    {r.shopName}{' '}
                    {r.retailerCode && (
                      <span className="font-mono text-[10px] text-indigo-600">({r.retailerCode})</span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate max-w-xs">{r.address}</div>
                  <div className="flex flex-wrap gap-1 mt-1 text-[10px] font-mono text-slate-500">
                    {r.gstNumber && <span>GST: {r.gstNumber}</span>}
                    {(r.panCard || r.panNumber) && <span>· PAN: {maskDoc(r.panCard || r.panNumber)}</span>}
                    {(r.aadharCard || r.aadharNumber) && <span>· UID: {maskDoc(r.aadharCard || r.aadharNumber)}</span>}
                  </div>
                </td>
                <td className="p-3">
                  <div className="font-semibold text-slate-800">{r.ownerName}</div>
                  <div className="text-[11px] text-slate-500 font-mono">+91 {r.phone}</div>
                  <span className="text-[10px] text-slate-400">{r.category}</span>
                </td>
                <td className="p-3 text-slate-600">
                  <div>{r.village}{r.pincode ? ` (${r.pincode})` : ''}</div>
                  <div className="text-[10px] text-indigo-600 font-semibold">{r.beatId || 'Unassigned Beat'}</div>
                </td>
                <td className="p-3 text-right font-mono tabular-nums">
                  <div className="font-bold text-rose-600">बकाया: ₹{r.currentDue.toLocaleString('en-IN')}</div>
                  <div className="text-[10px] text-slate-500">लिमिट: ₹{(r.creditLimit ?? 0).toLocaleString('en-IN')}</div>
                  {(r.openingBalance ?? 0) > 0 && (
                    <div className="text-[10px] font-bold text-teal-700">
                      OB: ₹{(r.openingBalance ?? 0).toLocaleString('en-IN')} ({r.openingBalanceType === 'CREDIT' ? 'Cr' : 'Dr'})
                    </div>
                  )}
                </td>
                <td className="p-3 text-center space-y-1">
                  <div className="font-bold text-[11px]">
                    <span
                      className={
                        r.status === 'APPROVED' && (!r.holdMode || r.holdMode === 'ACTIVE')
                          ? 'text-emerald-700'
                          : r.status === 'BLOCKED' || (r.holdMode && r.holdMode !== 'ACTIVE')
                          ? 'text-rose-700'
                          : 'text-amber-700'
                      }
                    >
                      {r.holdMode && r.holdMode !== 'ACTIVE' ? r.holdMode : r.status}
                    </span>
                  </div>
                  {r.holdMode === 'TEMPORARY_HOLD' && r.holdStartDate && (
                    <div className="text-[10px] text-amber-700 tabular-nums">
                      {r.holdStartDate} → {r.holdEndDate}
                    </div>
                  )}
                  {r.holdMode === 'CREDIT_HOLD' && r.allowCashOnlyOverride && (
                    <div className="text-[10px] text-blue-700 font-semibold">Cash/Prepaid Allowed</div>
                  )}
                  <select
                    value={r.applicationStatus || (r.status === 'APPROVED' ? 'APPROVED' : 'PENDING')}
                    onChange={e =>
                      updateRetailerStatus(r.id, e.target.value as Retailer['applicationStatus'])
                    }
                    className="px-1.5 py-0.5 rounded border border-slate-300 text-[10px] bg-white font-semibold"
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                    <option value="MORE_INFO_REQUIRED">MORE_INFO_REQUIRED</option>
                    <option value="APPROVED">APPROVED</option>
                    <option value="REJECTED">REJECTED</option>
                  </select>
                </td>
                <td className="p-3 text-center">
                  <div className="flex items-center justify-center gap-1">
                    <button
                      type="button"
                      onClick={() => setHistoryRetailer(r)}
                      className="p-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition cursor-pointer"
                      title="खाता बही व आर्डर इतिहास देखें"
                    >
                      <History className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(r)}
                      className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 transition cursor-pointer"
                      title="दुकानदार विवरण एडिट करें"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreditTarget(r);
                        setCreditForm({
                          paymentType: r.paymentType || 'CREDIT',
                          creditFacilityEnabled: r.creditFacilityEnabled !== false,
                          creditLimit: r.creditLimit || 25000,
                          allowedCreditDays: r.allowedCreditDays ?? 15,
                          creditOrderPermission: r.creditOrderPermission !== false,
                          allowAdvancePayment: Boolean(r.allowAdvancePayment),
                          creditStartDate: r.creditStartDate || '',
                          creditReviewDate: r.creditReviewDate || '',
                          specialCreditInstructions: r.specialCreditInstructions || '',
                          temporaryCreditHold: Boolean(r.temporaryCreditHold),
                          temporaryCreditHoldReason: r.temporaryCreditHoldReason || '',
                          busyOutstandingAmount: r.busyOutstandingAmount ?? r.currentDue ?? 0,
                          busySyncNote: '',
                        });
                      }}
                      className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      title="क्रेडिट सुविधा व BUSY बकाया नियंत्रण"
                    >
                      <IndianRupee className="w-3 h-3" /> क्रेडिट / BUSY
                    </button>
                    {canManageOpeningBalance && (
                      <button
                        type="button"
                        onClick={() => {
                          setObTarget(r);
                          setObForm({
                            openingBalance: r.openingBalance ?? 0,
                            openingBalanceType: r.openingBalanceType || 'DEBIT',
                            asOnDate: r.openingBalanceAsOnDate || new Date().toISOString().slice(0, 10),
                            remarks: r.openingBalanceRemarks || '',
                          });
                        }}
                        className="px-2 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        title="Manage Opening Balance & History"
                      >
                        <Wallet className="w-3 h-3" /> OB
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleResetPassword(r)}
                      className="p-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 transition cursor-pointer"
                      title="पासवर्ड रीसेट करें (Temp Password)"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openHoldModal(r)}
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        r.holdMode && r.holdMode !== 'ACTIVE'
                          ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                      title="7-Mode Hold & Restriction Manager"
                    >
                      {r.holdMode && r.holdMode !== 'ACTIVE' ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                    </button>
                    {r.holdHistory && r.holdHistory.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setHoldHistoryTarget(r)}
                        className="px-1.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                        title="Hold History देखें"
                      >
                        H({r.holdHistory.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTargetRetailer(r)}
                      className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                      title="दुकानदार हटाएं"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <Store className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-sm">नया दुकानदार पंजीकृत करें (Add New Retailer)</h3>
              </div>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveNew} className="p-6 space-y-4 text-xs">
              {renderFormFields(false)}
            </form>
          </div>
        </div>
      )}

      {editingRetailer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <Edit className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-sm">दुकानदार विवरण संपादित करें (Edit Retailer)</h3>
              </div>
              <button type="button" onClick={() => setEditingRetailer(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-6 space-y-4 text-xs">
              {renderFormFields(true)}
            </form>
          </div>
        </div>
      )}

      {deleteTargetRetailer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-bold text-base text-slate-900">दुकानदार हटाने की पुष्टि</h3>
            </div>
            <p className="text-xs text-slate-600">
              क्या आप सचमुच <strong>"{deleteTargetRetailer.shopName}"</strong> (मालिक:{' '}
              {deleteTargetRetailer.ownerName}) को डेटाबेस से हटाना चाहते हैं?
            </p>
            {deleteTargetRetailer.currentDue > 0 && (
              <p className="text-xs font-bold text-rose-600 bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                चेतावनी: इस दुकानदार पर ₹{deleteTargetRetailer.currentDue.toLocaleString('en-IN')} का बकाया है!
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTargetRetailer(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs cursor-pointer"
              >
                हाँ, स्थायी रूप से हटाएं
              </button>
            </div>
          </div>
        </div>
      )}

      <RetailerHistoryModal
        retailer={historyRetailer}
        isOpen={!!historyRetailer}
        onClose={() => setHistoryRetailer(null)}
        orders={orders}
        payments={payments}
        returns={returns}
        onViewOrderInvoice={onViewOrderInvoice}
      />

      {/* MODAL: 7-MODE HOLD & RESTRICTION MANAGER */}
      {holdTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleApplyHold}
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">7-Mode Shopkeeper Hold Control</h3>
                <p className="text-[11px] text-slate-300">
                  {holdTarget.shopName} ({holdTarget.village}) · बकाया: ₹{holdTarget.currentDue.toLocaleString('en-IN')}
                </p>
              </div>
              <button type="button" onClick={() => setHoldTarget(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Hold / Account Mode चुनें *</label>
                <select
                  value={holdForm.mode}
                  onChange={e => setHoldForm(f => ({ ...f, mode: e.target.value as NonNullable<Retailer['holdMode']> }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-900"
                >
                  {Object.entries(HOLD_MODE_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>

              {holdForm.mode === 'TEMPORARY_HOLD' && (
                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Hold Start Date</label>
                    <input
                      type="date"
                      required
                      value={holdForm.holdStartDate}
                      onChange={e => setHoldForm(f => ({ ...f, holdStartDate: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Hold End Date</label>
                    <input
                      type="date"
                      required
                      value={holdForm.holdEndDate}
                      onChange={e => setHoldForm(f => ({ ...f, holdEndDate: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white"
                    />
                  </div>
                </div>
              )}

              {holdForm.mode === 'CREDIT_HOLD' && (
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
                  <label className="flex items-center gap-2 font-bold text-blue-950">
                    <input
                      type="checkbox"
                      checked={holdForm.allowCashOnlyOverride}
                      onChange={e => setHoldForm(f => ({ ...f, allowCashOnlyOverride: e.target.checked }))}
                    />
                    Allow Cash / Prepaid Orders Only (Prepaid/Emergency ऑर्डर की अनुमति दें)
                  </label>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Credit Limit (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={holdForm.creditLimit}
                      onChange={e => setHoldForm(f => ({ ...f, creditLimit: Number(e.target.value) }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white font-mono"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  कारण (Reason){holdForm.mode !== 'ACTIVE' ? ' *' : ''}
                </label>
                <input
                  type="text"
                  required={holdForm.mode !== 'ACTIVE'}
                  value={holdForm.reason}
                  onChange={e => setHoldForm(f => ({ ...f, reason: e.target.value }))}
                  placeholder="जैसे: 45 दिनों से अधिक बकाया / दुकान अस्थायी बंद"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Unlock / Release Condition (वैकल्पिक)</label>
                <input
                  type="text"
                  value={holdForm.releaseCondition}
                  onChange={e => setHoldForm(f => ({ ...f, releaseCondition: e.target.value }))}
                  placeholder="जैसे: न्यूनतम ₹10,000 जमा होने पर खुल जाएगा"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button type="button" onClick={() => setHoldTarget(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold">
                  रद्द करें
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-slate-900 text-white font-bold">
                  स्थिति लागू करें
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: HOLD HISTORY */}
      {holdHistoryTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Hold History: {holdHistoryTarget.shopName}</h3>
              <button type="button" onClick={() => setHoldHistoryTarget(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 max-h-[65vh] overflow-y-auto space-y-2.5 text-xs">
              {(holdHistoryTarget.holdHistory || []).map(h => (
                <div key={h.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>{h.mode}</span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {new Date(h.timestamp).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="text-slate-700">{h.reason}</div>
                  <div className="text-[11px] text-slate-500">
                    By: {h.actorName}
                    {h.startDate ? ` · ${h.startDate} → ${h.endDate}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREDIT FACILITY & BUSY SYNC */}
      {creditTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] overflow-y-auto text-xs">
            <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">क्रेडिट ग्राहक प्रबंधन — {creditTarget.shopName}</h3>
                <p className="text-[11px] text-slate-300">आधिकारिक लेखांकन व GST BUSY ERP में ही रहेगा (Reference Credit Control)</p>
              </div>
              <button type="button" onClick={() => setCreditTarget(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <form
                onSubmit={async e => {
                  e.preventDefault();
                  const r = await updateRetailerCreditSettings(creditTarget.id, {
                    paymentType: creditForm.paymentType,
                    creditFacilityEnabled: creditForm.creditFacilityEnabled,
                    creditLimit: Number(creditForm.creditLimit) || 0,
                    allowedCreditDays: Number(creditForm.allowedCreditDays) || 0,
                    creditOrderPermission: creditForm.creditOrderPermission,
                    allowAdvancePayment: creditForm.allowAdvancePayment,
                    creditStartDate: creditForm.creditStartDate || undefined,
                    creditReviewDate: creditForm.creditReviewDate || undefined,
                    specialCreditInstructions: creditForm.specialCreditInstructions.trim() || undefined,
                    temporaryCreditHold: creditForm.temporaryCreditHold,
                    temporaryCreditHoldReason: creditForm.temporaryCreditHold ? creditForm.temporaryCreditHoldReason.trim() : undefined,
                  });
                  setFeedback(r.success ? `${creditTarget.shopName} की क्रेडिट सेटिंग्स अपडेट हो गईं!` : r.error || 'Credit update failed');
                  setCreditTarget(null);
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Payment Type</label>
                    <select value={creditForm.paymentType} onChange={e => setCreditForm(p => ({ ...p, paymentType: e.target.value as 'CASH' | 'CREDIT' | 'PARTIAL' }))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold">
                      <option value="CASH">CASH ONLY</option>
                      <option value="CREDIT">CREDIT</option>
                      <option value="PARTIAL">PARTIAL</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Credit Limit (₹)</label>
                    <input type="number" value={creditForm.creditLimit} onChange={e => setCreditForm(p => ({ ...p, creditLimit: Number(e.target.value) || 0 }))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-bold" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Allowed Credit Days</label>
                    <input type="number" value={creditForm.allowedCreditDays} onChange={e => setCreditForm(p => ({ ...p, allowedCreditDays: Number(e.target.value) || 0 }))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-bold" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Credit Start Date</label>
                    <input type="date" value={creditForm.creditStartDate} onChange={e => setCreditForm(p => ({ ...p, creditStartDate: e.target.value }))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Credit Review Date</label>
                    <input type="date" value={creditForm.creditReviewDate} onChange={e => setCreditForm(p => ({ ...p, creditReviewDate: e.target.value }))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300" />
                  </div>
                </div>
                <div className="flex flex-wrap gap-4">
                  <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={creditForm.creditFacilityEnabled} onChange={e => setCreditForm(p => ({ ...p, creditFacilityEnabled: e.target.checked }))} />
                    <span>Credit Facility Enabled</span>
                  </label>
                  <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={creditForm.creditOrderPermission} onChange={e => setCreditForm(p => ({ ...p, creditOrderPermission: e.target.checked }))} />
                    <span>Credit Order Permission</span>
                  </label>
                  <label className="flex items-center gap-2 font-bold text-emerald-700 cursor-pointer">
                    <input type="checkbox" checked={creditForm.allowAdvancePayment} onChange={e => setCreditForm(p => ({ ...p, allowAdvancePayment: e.target.checked }))} />
                    <span>Allow Advance Payment / Overpayment</span>
                  </label>
                  <label className="flex items-center gap-2 font-bold text-rose-700 cursor-pointer">
                    <input type="checkbox" checked={creditForm.temporaryCreditHold} onChange={e => setCreditForm(p => ({ ...p, temporaryCreditHold: e.target.checked }))} />
                    <span>Temporary Credit Hold</span>
                  </label>
                </div>
                {creditForm.temporaryCreditHold && (
                  <input type="text" required value={creditForm.temporaryCreditHoldReason} onChange={e => setCreditForm(p => ({ ...p, temporaryCreditHoldReason: e.target.value }))} placeholder="Reason for Credit Hold *" className="w-full px-3 py-2 rounded-xl border border-rose-300" />
                )}
                <input type="text" value={creditForm.specialCreditInstructions} onChange={e => setCreditForm(p => ({ ...p, specialCreditInstructions: e.target.value }))} placeholder="Special Credit Instructions..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setCreditTarget(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold">Cancel</button>
                  <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-bold cursor-pointer">Save Credit Settings</button>
                </div>
              </form>
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <p className="font-bold text-slate-800">Manual BUSY Outstanding Sync (Reference Only)</p>
                <div className="flex flex-wrap items-center gap-2">
                  <input type="number" value={creditForm.busyOutstandingAmount} onChange={e => setCreditForm(p => ({ ...p, busyOutstandingAmount: Number(e.target.value) || 0 }))} className="w-36 px-3 py-1.5 rounded-xl border border-slate-300 font-mono font-bold" />
                  <input type="text" value={creditForm.busySyncNote} onChange={e => setCreditForm(p => ({ ...p, busySyncNote: e.target.value }))} placeholder="BUSY Ledger Note..." className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300" />
                  <button
                    type="button"
                    onClick={async () => {
                      const r = await updateBusyOutstanding(creditTarget.id, Number(creditForm.busyOutstandingAmount) || 0, creditForm.busySyncNote || undefined);
                      setFeedback(r.success ? `BUSY बकाया ₹${creditForm.busyOutstandingAmount.toLocaleString('en-IN')} अपडेट हो गया!` : r.error || 'Sync failed');
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-indigo-700 text-white font-bold cursor-pointer"
                  >
                    Sync BUSY Due
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: OPENING BALANCE & HISTORY */}
      {obTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] overflow-y-auto text-xs">
            <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Opening Balance — {obTarget.shopName}</h3>
                <p className="text-[11px] text-slate-300">{obTarget.village} · Permanent Ledger Audit Trail</p>
              </div>
              <button type="button" onClick={() => setObTarget(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSavingOb(true);
                  const res = await updateRetailerOpeningBalance(obTarget.id, obForm);
                  setSavingOb(false);
                  if (res.success) {
                    setFeedback(`Opening Balance updated for ${obTarget.shopName}.`);
                    setObTarget(null);
                  } else {
                    setFeedback(res.error || 'Failed to update opening balance');
                  }
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Opening Balance (₹)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={obForm.openingBalance}
                      onChange={(e) => setObForm((p) => ({ ...p, openingBalance: Math.max(0, Number(e.target.value) || 0) }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Balance Type</label>
                    <select
                      value={obForm.openingBalanceType}
                      onChange={(e) => setObForm((p) => ({ ...p, openingBalanceType: e.target.value as 'DEBIT' | 'CREDIT' | 'NONE' }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
                    >
                      <option value="DEBIT">DEBIT (Receivable / बकाया)</option>
                      <option value="CREDIT">CREDIT (Advance / जमा)</option>
                      <option value="NONE">NONE (Zero)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">As On Date</label>
                    <input
                      type="date"
                      value={obForm.asOnDate}
                      onChange={(e) => setObForm((p) => ({ ...p, asOnDate: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Remarks</label>
                  <input
                    type="text"
                    value={obForm.remarks}
                    onChange={(e) => setObForm((p) => ({ ...p, remarks: e.target.value }))}
                    placeholder="Opening balance note from BUSY / previous ledger..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setObTarget(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" disabled={savingOb} className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold cursor-pointer">
                    {savingOb ? 'Saving...' : 'Save Opening Balance'}
                  </button>
                </div>
              </form>

              <div className="pt-3 border-t border-slate-200 space-y-2">
                <h4 className="font-bold text-slate-800">Opening Balance Change History</h4>
                {openingBalanceHistory.filter((h) => h.retailerId === obTarget.id).length === 0 ? (
                  <p className="text-slate-400 py-2">No previous opening balance updates recorded.</p>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {openingBalanceHistory
                      .filter((h) => h.retailerId === obTarget.id)
                      .map((h) => (
                        <div key={h.id} className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-slate-800">
                              ₹{(h.previousBalance ?? 0).toLocaleString('en-IN')} ({h.previousType || 'NONE'}) → ₹{h.newBalance.toLocaleString('en-IN')} ({h.newType})
                            </div>
                            <div className="text-[11px] text-slate-500">
                              As On: {h.asOnDate} · By: {h.actorName} ({h.actorRole})
                              {h.remarks ? ` · ${h.remarks}` : ''}
                            </div>
                          </div>
                          <span className="font-mono text-[10px] text-slate-400 shrink-0">
                            {new Date(h.timestamp).toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <BulkImportModal
        isOpen={showBulkShopModal}
        onClose={() => setShowBulkShopModal(false)}
        entityType="SHOPS"
        title="Bulk Shopkeeper Import (with Village & Opening Balance)"
      />
    </div>
  );
};
